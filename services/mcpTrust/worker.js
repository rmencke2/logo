'use strict';

/**
 * Checks what is due, works out every verdict again, and writes the snapshot file.
 * It changes no listing. A check that fails because of a fault keeps the earlier result, which
 * counts until it is too old.
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const defaultRules = require('../../config/mcp-trust-rules');
const { takeLock, keepLock, releaseLock } = require('../mcpRegistry/lock');
const { endpointKey } = require('../mcpRegistry/normalize');
const { runPoolByHost } = require('../../scripts/utils/catalog-endpoints');
const { scanText } = require('../mcpSourceSafety');
const { createHttp } = require('./http');
const { checkPackage } = require('./packages');
const { checkVulns, fetchAdvisory } = require('./vulns');
const { createGithub } = require('./github');
const { probeEndpoint } = require('./endpoint');
const { deriveVerdict } = require('./verdict');

const DAY = 24 * 60 * 60 * 1000;
/** Vulnerabilities come after packages: a listing without a version gets the version found there. */
const KINDS = ['package', 'vulns', 'repo', 'endpoint'];
const SNAPSHOT_PATH = path.join(__dirname, '..', '..', 'data', 'mcp-trust-snapshot.json');
/** A lock is renewed after this long, also while a slow batch is still running. */
const RENEW_MS = 60 * 1000;
const iso = (ms) => new Date(ms).toISOString();

async function loadSignals(db) {
  const signals = new Map();
  for (const row of await db.all('SELECT * FROM signals')) signals.set(`${row.kind} ${row.target}`, { ...row, value: row.value ? JSON.parse(row.value) : null });
  return signals;
}

function vulnTarget(pkg, signals) {
  if (!pkg.target || pkg.target.startsWith('oci:')) return null;
  if (pkg.version && pkg.version !== 'latest') return pkg.target;
  const version = signals.get(`package ${pkg.target}`)?.value?.version;
  return version ? `${pkg.target}@${version}` : null;
}

function targetsOf(subject, kind, signals) {
  if (kind === 'endpoint') return subject.endpoint ? [subject.endpoint] : [];
  if (kind === 'repo') return subject.repo ? [subject.repo] : [];
  if (kind === 'package') return subject.packages.map((p) => p.target).filter(Boolean);
  return subject.packages.map((p) => vulnTarget(p, signals)).filter(Boolean);
}

/** What to check now: never checked first, in the order of the subjects, then the longest overdue. */
function dueTargets(subjects, kind, signals, now, limit) {
  const fresh = [];
  const again = [];
  for (const target of new Set(subjects.flatMap((subject) => targetsOf(subject, kind, signals)))) {
    const signal = signals.get(`${kind} ${target}`);
    if (!signal) fresh.push(target);
    else if (Date.parse(signal.expires_at) <= now) again.push({ target, at: signal.expires_at });
  }
  again.sort((a, b) => (a.at < b.at ? -1 : 1));
  // Repeats get half, or a long first round would leave known servers unchecked for weeks.
  const kept = again.slice(0, Math.max(Math.ceil(limit / 2), limit - fresh.length)).map((r) => r.target);
  return [...kept, ...fresh].slice(0, limit);
}

function saveSignal(db, signals, kind, target, { value, sourceUrl }, now, ttl) {
  const row = { kind, target, value, source_url: sourceUrl, observed_at: iso(now), expires_at: iso(now + ttl), faults: 0, last_fault: null };
  signals.set(`${kind} ${target}`, row);
  return db.run(
    `INSERT INTO signals (kind, target, value, source_url, observed_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (kind, target) DO UPDATE SET value = excluded.value, source_url = excluded.source_url,
       observed_at = excluded.observed_at, expires_at = excluded.expires_at, faults = 0, last_fault = NULL`,
    [kind, target, JSON.stringify(value), sourceUrl, row.observed_at, row.expires_at],
  );
}

function saveFault(db, signals, kind, target, err, now, retryMs) {
  const before = signals.get(`${kind} ${target}`);
  return db.run(
    `INSERT INTO signals (kind, target, expires_at, faults, last_fault) VALUES (?, ?, ?, 1, ?)
     ON CONFLICT (kind, target) DO UPDATE SET expires_at = excluded.expires_at, faults = faults + 1, last_fault = excluded.last_fault`,
    [kind, target, iso(now + retryMs * 2 ** Math.min(before?.faults || 0, 5)), String(err.message).slice(0, 300)],
  );
}

/** Any HTTP answer shows that our network works. A failed certificate does not: ours can be at fault. */
const answered = (result) => Boolean(result.http);

/** Adds one check to what we knew. An unclear answer says nothing about health, so it is no sample. */
function mergeProbe(previous, result, now, keep) {
  const samples = [...(previous?.samples || [])];
  if (result.status !== 'inconclusive') samples.push({ at: iso(now), status: result.status, ...(result.http ? { http: result.http } : {}) });
  const healthy = ['ok', 'auth_required'].includes(result.status);
  return {
    status: result.status,
    http: result.http ?? null,
    reason: result.reason || null,
    latency_ms: result.latencyMs ?? null,
    // A failed connection shows neither of these. The last one we saw counts until it is too old.
    tls_valid_to: result.tlsValidTo || previous?.tls_valid_to || null,
    tls_seen_at: result.tlsValidTo ? iso(now) : previous?.tls_seen_at || null,
    auth: healthy ? result.auth || null : previous?.auth || null,
    auth_seen_at: healthy ? iso(now) : previous?.auth_seen_at || null,
    samples: samples.slice(-keep),
  };
}

/** Facts from stored results. A result that is too old is left out, so it counts as unknown. */
function factsFor(subject, signals, { now, rules, dailySamples }) {
  const fresh = (kind, target) => {
    const signal = target && signals.get(`${kind} ${target}`);
    return signal?.value && now - Date.parse(signal.observed_at) <= rules.thresholds.maxAgeDays[kind] * DAY ? signal.value : null;
  };
  const { record, repo } = subject;
  const probe = subject.endpoint ? signals.get(`endpoint ${subject.endpoint}`)?.value : null;
  const recent = (at) => Boolean(at) && now - Date.parse(at) <= rules.thresholds.maxAgeDays.endpoint * DAY;
  const probeAuth = probe && recent(probe.auth_seen_at) ? probe.auth : undefined;
  const daily = subject.endpoint ? dailySamples(subject.slug) : [];
  const repoValue = fresh('repo', repo);
  const packages = subject.packages.map((pkg) => {
    const value = fresh('package', pkg.target);
    return {
      name: pkg.name,
      version: pkg.version || value?.version || null,
      checked: Boolean(value) && !value.unsupported,
      exists: Boolean(value?.exists),
      licenseLooked: Boolean(value?.license_looked),
      deprecated: Boolean(value?.deprecated),
      latest: value?.latest || null,
      attested: Boolean(value?.attested),
      license: value?.license || null,
      vulns: fresh('vulns', vulnTarget(pkg, signals)),
    };
  });
  const lastDaily = recent(daily.at(-1)?.at) ? daily.at(-1).status : null;
  const auth = subject.endpoint && probeAuth === 'oauth' ? 'oauth' : subject.declaredAuth;
  // The first call worked for everyone. That does not show that no tool wants a login, so `auth` stays unknown.
  const openHandshake = Boolean(subject.endpoint) && (probeAuth === undefined ? lastDaily === 'ok' : probeAuth === 'none');
  const texts = [subject.listing.name, subject.listing.description, record?.title, record?.description, ...(subject.listing.tools || []).map((tool) => tool.description)];
  return {
    provenance: subject.provenance,
    registry: record && {
      name: record.registry_name, version: record.registry_version, status: record.registry_status,
      missing: Boolean(record.missing_since), publishedAt: record.registry_published_at, firstSeenAt: record.first_seen_at,
    },
    remote: subject.endpoint ? { samples: [...daily, ...(probe?.samples || [])], tlsValidTo: recent(probe?.tls_seen_at) ? probe.tls_valid_to : null, latencyMs: probe?.latency_ms } : null,
    packages,
    repo: repo ? {
      name: repo,
      owned: subject.ownsRepo,
      checked: Boolean(repoValue),
      exists: Boolean(repoValue?.exists),
      archived: Boolean(repoValue?.archived),
      license: repoValue?.license || null,
      lastCommitAt: repoValue?.last_commit_at || null,
      latestReleaseAt: repoValue?.latest_release_at || null,
      contributors90d: repoValue?.contributors_90d ?? null,
      advisories: repoValue?.published_security_advisories ?? null,
    } : null,
    auth,
    openHandshake,
    transport: subject.transport,
    suspiciousText: texts.some((value) => scanText(value, 'description').some((f) => f.severity === 'high')),
  };
}

/** One spelling of an address. One that cannot be read as a URL stays as it is. */
const addressOf = (endpoint) => endpointKey(endpoint) || endpoint;

/**
 * Copies new results of the daily check. The file does not say which address a result was for. When a listing
 * has moved, only the newest result counts for the new address: the others can be from before the move.
 */
async function saveDailyChecks(db, subjects, dailySamples, keepAfter) {
  await db.transaction(async () => {
    for (const { slug, endpoint } of subjects) {
      if (!endpoint) continue;
      const stored = await db.all('SELECT at, endpoint FROM daily_checks WHERE slug = ? ORDER BY at', [slug]);
      const known = new Set(stored.map((row) => row.at));
      const added = dailySamples(slug).filter(({ at }) => at > keepAfter && !known.has(at)).sort((a, b) => (a.at < b.at ? -1 : 1));
      const address = addressOf(endpoint);
      const before = stored.at(-1)?.endpoint ?? address;
      for (const [i, { at, status }] of added.entries()) {
        await db.run('INSERT OR IGNORE INTO daily_checks (slug, at, endpoint, status) VALUES (?, ?, ?, ?)', [slug, at, i === added.length - 1 ? address : before, status]);
      }
    }
    await db.run('DELETE FROM daily_checks WHERE at <= ?', [keepAfter]);
  });
}

/** Saves all verdicts, and an event for each listing whose tier or flags changed. */
async function saveVerdicts(db, verdicts, rules, at) {
  const before = new Map((await db.all('SELECT slug, tier, verdict, rules_version, tier_since FROM trust_verdicts')).map((row) => [row.slug, row]));
  const ids = (verdict) => new Set(verdict.risk_flags.map((flag) => flag.id));
  let changed = 0;
  await db.transaction(async () => {
    for (const [slug, verdict] of verdicts) {
      const old = before.get(slug);
      before.delete(slug);
      const text = JSON.stringify(verdict);
      if (old && old.verdict === text && old.rules_version === rules.version) continue;
      if (old) {
        const was = ids(JSON.parse(old.verdict));
        const is = ids(verdict);
        const added = [...is].filter((id) => !was.has(id));
        // An outage does not end because we stopped looking.
        const unseen = verdict.facts.health?.status === 'unknown';
        const removed = [...was].filter((id) => !is.has(id) && !(unseen && OUTAGES.has(id)));
        if (old.tier !== verdict.tier || added.length || removed.length) {
          changed += 1;
          await db.run(
            'INSERT INTO trust_events (slug, at, from_tier, to_tier, flags_added, flags_removed, rules_changed) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [slug, at, old.tier, verdict.tier, JSON.stringify(added), JSON.stringify(removed), Number(old.rules_version !== rules.version)],
          );
        }
      }
      await db.run(
        `INSERT INTO trust_verdicts (slug, tier, provenance, verdict, rules_version, computed_at, tier_since) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (slug) DO UPDATE SET tier = excluded.tier, provenance = excluded.provenance, verdict = excluded.verdict,
           rules_version = excluded.rules_version, computed_at = excluded.computed_at, tier_since = excluded.tier_since`,
        [slug, verdict.tier, verdict.provenance, text, rules.version, at, old?.tier === verdict.tier ? old.tier_since : at],
      );
    }
    // Listings that are gone. Their events stay.
    for (const slug of before.keys()) await db.run('DELETE FROM trust_verdicts WHERE slug = ?', [slug]);
  });
  return changed;
}

/** These come and go. The same one after a recovery is a new problem. Others, such as a deprecated package, are not. */
const OUTAGES = new Set(['not_reachable', 'often_down', 'keeps_failing', 'certificate_ending']);
/** The same problem, one step further. It started with the earlier flag. */
const FOLLOWS = { keeps_failing: ['not_reachable', 'often_down'], registry_deleted: ['missing_from_registry'] };

/**
 * Problems that we first saw in the last days and that are still open: { since, flags, tier_before }. A lower tier
 * alone does not count. It can come from a check that we could not repeat, or from what we know about the publisher,
 * and then the server itself did not get worse. Neither does a flag that new rules added.
 * Reads all events, because the start of a problem can be older than the period.
 */
async function newProblems(db, verdicts, rules, now) {
  const order = [...rules.tiers, rules.fallbackTier, rules.cautionTier].map((tier) => tier.id);
  const wanted = new Set(rules.display.newProblemFlags);
  const history = new Map();
  for (const event of await db.all('SELECT * FROM trust_events ORDER BY id')) {
    if (!verdicts.has(event.slug)) continue;
    const seen = history.get(event.slug) || new Map();
    history.set(event.slug, seen);
    const wasOpen = new Set([...seen].filter(([, start]) => start.open).map(([id]) => id));
    // With other rules, the tier before says nothing about the server.
    if (event.rules_changed) for (const start of seen.values()) start.tier = null;
    for (const id of JSON.parse(event.flags_removed)) {
      // No start: it was there before the first event.
      seen.set(id, { since: null, tier: null, ...seen.get(id), open: false });
    }
    for (const id of JSON.parse(event.flags_added)) {
      const known = seen.get(id);
      if (known && (wasOpen.has(id) || !OUTAGES.has(id))) { known.open = true; continue; }
      const earlier = (FOLLOWS[id] || []).filter((other) => wasOpen.has(other)).map((other) => seen.get(other))[0];
      const start = earlier || { since: event.rules_changed ? null : event.at, tier: event.rules_changed ? null : event.from_tier };
      seen.set(id, { since: start.since, tier: start.tier, open: true });
    }
  }
  const from = iso(now - rules.display.newProblemDays * DAY);
  const found = new Map();
  for (const [slug, seen] of history) {
    const verdict = verdicts.get(slug);
    const ids = verdict.risk_flags.map((flag) => flag.id).filter((id) => wanted.has(id) && seen.get(id)?.since >= from);
    if (!ids.length) continue;
    const { since, tier } = ids.map((id) => seen.get(id)).sort((x, y) => x.since.localeCompare(y.since))[0];
    found.set(slug, { since, flags: ids, tier_before: tier && order.indexOf(verdict.tier) > order.indexOf(tier) ? tier : null });
  }
  return found;
}

/** One server per line, and replaced in one step so that a reader never sees half a file. */
function writeSnapshot(file, verdicts, problems, rules, at) {
  const lines = [...verdicts].map(([slug, verdict]) => {
    const problem = problems.get(slug);
    return `${JSON.stringify(slug)}:${JSON.stringify(problem ? { ...verdict, new_problem: problem } : verdict)}`;
  });
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `{"generated_at":${JSON.stringify(at)},"rules_version":${rules.version},"servers":{\n${lines.join(',\n')}\n}}\n`);
  fs.renameSync(temporary, file);
}

/**
 * @param {object} options
 * @param {object[]} options.subjects from subjects.js, most important first
 * @param {object[]} [options.candidates] registry servers that could become listings: { endpoint, packages }. Checked last, no verdict.
 * @param {(slug: string) => { at: string, status: string }[]} [options.dailySamples] results of the daily check
 * @param {string[]} [options.kinds] checks to run. Empty: only work out the verdicts again.
 * @param {string|null} [options.snapshotPath]
 */
async function runTrust(db, {
  subjects, candidates = [], dailySamples = () => [], kinds = KINDS, limits = {}, snapshotPath = SNAPSHOT_PATH,
  rules = defaultRules, request = createHttp(), probe = probeEndpoint, githubToken = '', now = Date.now, log = () => {},
}) {
  const settings = rules.worker;
  const holder = crypto.randomUUID();
  const counts = {};
  await takeLock(db, 'trust', holder, settings.lockMs, now());
  let renewed = now();
  const touch = async (force = false) => {
    if (!force && now() - renewed < RENEW_MS) return;
    renewed = now();
    await keepLock(db, 'trust', holder, settings.lockMs, renewed);
  };
  try {
    const signals = await loadSignals(db);
    // A server whose registry record changed is checked again now.
    const changed = new Set((await db.all('SELECT registry_name FROM registry_servers WHERE needs_enrichment = 1 AND matched_slug IS NOT NULL')).map((row) => row.registry_name));
    const recheck = subjects.filter((subject) => subject.record && changed.has(subject.record.registry_name));
    if (kinds.length === KINDS.length) {
      const due = iso(now());
      await db.transaction(async () => {
        for (const subject of recheck) {
          for (const kind of KINDS) {
            for (const target of targetsOf(subject, kind, signals)) {
              const signal = signals.get(`${kind} ${target}`);
              if (!signal || signal.expires_at <= due) continue;
              signal.expires_at = due;
              await db.run('UPDATE signals SET expires_at = ? WHERE kind = ? AND target = ?', [due, kind, target]);
            }
          }
          // Not when a sync has changed the record since we read it.
          await db.run('UPDATE registry_servers SET needs_enrichment = 0 WHERE registry_name = ? AND last_changed_at = ?', [subject.record.registry_name, subject.record.last_changed_at]);
        }
      });
    }

    const advisory = async (id) => {
      const known = signals.get(`advisory ${id}`);
      if (known?.value && Date.parse(known.expires_at) > now()) return known.value;
      const found = await fetchAdvisory(request, id);
      await saveSignal(db, signals, 'advisory', id, found, now(), settings.refreshMs.advisory);
      return found.value;
    };
    const checkRepo = createGithub(request, {
      token: githubToken,
      // Without a token GitHub allows 60 calls an hour.
      keepRemaining: githubToken ? settings.githubKeepRemaining : 4,
    });
    const checks = {
      package: (target) => checkPackage(request, target),
      vulns: (target) => checkVulns(request, target, advisory),
      repo: (target, previous) => checkRepo(target, previous, now()),
    };

    for (const kind of KINDS.filter((k) => kinds.includes(k))) {
      const pool = kind === 'package' || kind === 'endpoint' ? [...subjects, ...candidates] : subjects;
      const targets = dueTargets(pool, kind, signals, now(), limits[kind] ?? settings.limits[kind]);
      const count = { checked: 0, unsupported: 0, faults: 0, not_started: 0 };
      counts[kind] = count;
      if (kind === 'endpoint') {
        await checkEndpoints(targets, count);
      } else {
        let stopped = false;
        const queue = [...targets];
        // All of them end before an error goes on: none may work after the lock is given back.
        const lanes = await Promise.allSettled(Array.from({ length: settings.concurrency[kind] }, async () => {
          while (queue.length) {
            if (stopped) { count.not_started += queue.length; queue.length = 0; return; }
            const target = queue.shift();
            try {
              const found = await checks[kind](target, signals.get(`${kind} ${target}`)?.value || null);
              if (!found) {
                count.unsupported += 1;
                await saveSignal(db, signals, kind, target, { value: { unsupported: true }, sourceUrl: null }, now(), settings.unsupportedRefreshMs);
                continue;
              }
              await saveSignal(db, signals, kind, target, found, now(), settings.refreshMs[kind]);
              count.checked += 1;
            } catch (err) {
              if (err.quota) {
                if (!stopped) log(`${kind}: stopped, ${err.message}`);
                stopped = true;
                count.not_started += 1;
              } else {
                count.faults += 1;
                await saveFault(db, signals, kind, target, err, now(), settings.retryAfterFaultMs);
              }
            }
            await touch();
          }
        }));
        const broken = lanes.find((lane) => lane.status === 'rejected');
        if (broken) throw broken.reason;
      }
      log(`${kind}: ${targets.length} due, ${count.checked} checked, ${count.faults} faults, ${count.unsupported} not supported, ${count.not_started} left`);
      await touch(true);
    }

    async function checkEndpoints(targets, count) {
      const call = (url) => probe(url, { timeoutMs: settings.endpointTimeoutMs, retryMs: settings.endpointRetryMs, deadlineMs: settings.endpointDeadlineMs });
      const healthy = (url, slug) => ['ok', 'auth_required'].includes((signals.get(`endpoint ${url}`)?.value?.samples?.at(-1) || dailySamples(slug).at(-1))?.status);
      // Spread over many servers, so that no server gets a call with every batch.
      const working = subjects.filter((subject) => subject.endpoint && healthy(subject.endpoint, subject.slug)).map((subject) => subject.endpoint);
      const step = Math.max(1, Math.floor(working.length / settings.controls));
      // Others each day, so that a few that died cannot hold up every run.
      const today = Math.floor(now() / DAY);
      const controlsFor = (batchNo) => [...new Set(Array.from({ length: settings.controls }, (_, i) => working[(i * step + today + batchNo) % working.length]).filter(Boolean))];
      const ourFault = async (results, controls) => {
        const checked = await Promise.all(controls.map(call));
        const enough = controls.length >= settings.minControls;
        const all = enough ? checked : [...checked, ...results.values()];
        const good = all.filter(answered).length;
        return good < all.length * (enough ? 0.5 : settings.minAnsweredRatio) ? `only ${good} of ${all.length} ${enough ? 'servers that worked before' : 'servers'} answered` : null;
      };
      for (let at = 0; at < targets.length; at += settings.endpointBatch) {
        const batch = targets.slice(at, at + settings.endpointBatch);
        const results = new Map();
        const callAll = (urls) => runPoolByHost(urls, (url) => url, async (url) => {
          results.set(url, await call(url));
          await touch();
        }, { concurrency: settings.concurrency.endpoint });
        const controls = controlsFor(at / settings.endpointBatch);
        await callAll(batch);
        let fault = await ourFault(results, controls);
        const silent = batch.filter((url) => !answered(results.get(url)));
        if (!fault && silent.length) {
          // Our network can have been down for a part of the batch. It works now, so ask those again.
          await callAll(silent);
          fault = await ourFault(results, controls);
        }
        if (fault) {
          log(`endpoint: ${fault}. That is a fault on our side, so this batch was not saved`);
          count.not_started += targets.length - at;
          return;
        }
        for (const [url, result] of results) {
          const value = mergeProbe(signals.get(`endpoint ${url}`)?.value, result, now(), settings.keepSamples);
          await saveSignal(db, signals, 'endpoint', url, { value, sourceUrl: url }, now(), ['ok', 'auth_required'].includes(result.status) ? settings.refreshMs.endpoint : settings.unhealthyRefreshMs);
          count.checked += 1;
        }
        await touch(true);
      }
    }

    const at = now();
    await saveDailyChecks(db, subjects, dailySamples, iso(at - rules.thresholds.keepDailyChecksDays * DAY));
    const verdicts = new Map();
    for (const subject of subjects) {
      // One listing at a time: all of them together would take too much memory on the server.
      const kept = subject.endpoint ? await db.all('SELECT at, status FROM daily_checks WHERE slug = ? AND endpoint = ? ORDER BY at', [subject.slug, addressOf(subject.endpoint)]) : [];
      verdicts.set(subject.slug, deriveVerdict(factsFor(subject, signals, { now: at, rules, dailySamples: () => kept }), { now: at, rules }));
    }
    const changedVerdicts = await saveVerdicts(db, verdicts, rules, iso(at));
    if (snapshotPath) writeSnapshot(snapshotPath, verdicts, await newProblems(db, verdicts, rules, at), rules, iso(at));
    return { counts, verdicts, changed: changedVerdicts, signals };
  } finally {
    await releaseLock(db, 'trust', holder).catch(() => {});
  }
}

/** true: its address answered or its package exists. false: checked, and neither is there. null: not checked. */
function candidateCheck({ endpoint, packages }, signals, now, rules = defaultRules) {
  const seen = [];
  const fresh = (kind, target) => {
    const signal = signals.get(`${kind} ${target}`);
    return signal?.value && now - Date.parse(signal.observed_at) <= rules.thresholds.maxAgeDays[kind] * DAY ? signal.value : null;
  };
  const probe = endpoint && fresh('endpoint', endpoint);
  if (probe && probe.status !== 'inconclusive') seen.push(['ok', 'auth_required'].includes(probe.status));
  for (const pkg of packages) {
    const value = pkg.target && fresh('package', pkg.target);
    if (value && !value.unsupported) seen.push(value.exists && !value.deprecated);
  }
  return seen.length ? seen.includes(true) : null;
}

module.exports = { runTrust, newProblems, loadSignals, candidateCheck, dueTargets, factsFor, KINDS, SNAPSHOT_PATH };
