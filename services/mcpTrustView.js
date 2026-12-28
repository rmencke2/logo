'use strict';

/**
 * What the pages and the API say about trust. Reads data/mcp-trust-snapshot.json, which
 * scripts/enrich-mcp-trust.js writes, and only with MCP_TRUST_LAYER=1. Without the file, or when it
 * is too old, there is no trust data and everything looks as it did before.
 *
 * The file is large (about 1 KB per listing) and the site has little memory. So we keep a small index and
 * read the line of one listing when somebody asks for it.
 */

const fs = require('node:fs');
const path = require('node:path');
const rules = require('../config/mcp-trust-rules');
const { describePublisher } = require('./mcpPublisher');

const DEFAULT_PATH = path.join(__dirname, '../data/mcp-trust-snapshot.json');
const LOOK_AGAIN_MS = 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const REGISTRY = 'https://registry.modelcontextprotocol.io/v0.1/servers';
const NOTE = 'A tier lists checks that passed. It is not a safety promise.';

const TIERS = [...rules.tiers, rules.fallbackTier, rules.cautionTier];
/** Best first. "Production verified or better" works for these. */
const MIN_TIERS = rules.tiers.map((tier) => tier.id);
const tierLabel = (id) => TIERS.find((tier) => tier.id === id)?.label || id;

const PROVENANCE_LABELS = {
  official_vendor: 'Vendor, or own domain proven',
  verified_community: 'Publisher proved its GitHub account',
  third_party_unverified: 'Publisher not proven',
};
const LOGIN_LABELS = { oauth: 'OAuth', api_key: 'API key or token', none: 'No login needed', unknown: 'Not known' };

const isEnabled = () => process.env.MCP_TRUST_LAYER === '1';

let snapshotPath = DEFAULT_PATH;
/** { fd, mtimeMs, ino, generatedAt, lines: Map<slug, [offset, length, brief]> } */
let index = null;
let lookedAt = 0;

/** true: the server answered the last check. false: it did not, or none of its packages exists. null: we do not know. We run no packages. */
function worksNow(verdict) {
  const status = verdict.facts?.health?.status;
  if (status === 'ok' || status === 'auth_required') return true;
  if (status === 'unreachable' || status === 'tls_invalid') return false;
  if (status) return null;
  const has = (list, id) => (list || []).some((item) => item.id === id);
  return has(verdict.risk_flags, 'package_not_found') && !has(verdict.trust_reasons, 'package_exists') ? false : null;
}

function buildIndex(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const { mtimeMs, ino, size } = fs.fstatSync(fd);
    const data = Buffer.allocUnsafe(size);
    for (let at = 0; at < size;) {
      const read = fs.readSync(fd, data, at, size - at, at);
      if (!read) throw new Error('the file is shorter than expected');
      at += read;
    }
    const lines = new Map();
    // Most listings share the same few combinations, so they share one object.
    const briefs = new Map();
    const head = data.indexOf(10);
    const { generated_at: generatedAt } = JSON.parse(`${data.toString('utf8', 0, head)}}}`);
    if (Number.isNaN(Date.parse(generatedAt))) throw new Error('it has no date');
    for (let start = head + 1; start < size;) {
      let end = data.indexOf(10, start);
      if (end === -1) end = size;
      if (data[start] === 34) { // a quotation mark: "slug":{...}
        const length = (data[end - 1] === 44 ? end - 1 : end) - start;
        const [[slug, verdict]] = Object.entries(JSON.parse(`{${data.toString('utf8', start, start + length)}}`));
        const brief = { tier: verdict.tier, provenance: verdict.provenance, login: verdict.facts.auth, works: worksNow(verdict) };
        const key = Object.values(brief).join(' ');
        if (!briefs.has(key)) briefs.set(key, Object.freeze(brief));
        lines.set(slug, [start, length, briefs.get(key)]);
      }
      start = end + 1;
    }
    if (!lines.size) throw new Error('it has no listings');
    return { fd, mtimeMs, ino, generatedAt, lines };
  } catch (err) {
    fs.closeSync(fd);
    throw err;
  }
}

/** The current index, or null when there is no trust data to show. */
function current(now = Date.now()) {
  if (!isEnabled()) return null;
  if (now - lookedAt >= LOOK_AGAIN_MS || now < lookedAt) {
    lookedAt = now;
    let stat = null;
    try { stat = fs.statSync(snapshotPath); } catch { /* no file */ }
    if (!stat) {
      close();
    } else if (!index || stat.mtimeMs !== index.mtimeMs || stat.ino !== index.ino) {
      try {
        const next = buildIndex(snapshotPath);
        close();
        index = next;
      } catch (err) {
        // After a rename, the index we have still belongs to a complete file, and gets too old by itself.
        // Somebody who writes into the same file destroys that one too.
        if (index?.ino === stat.ino) close();
        console.error(`Trust snapshot not loaded: ${err.message}`);
      }
    }
  }
  if (!index) return null;
  return now - Date.parse(index.generatedAt) <= rules.display.snapshotMaxAgeDays * DAY ? index : null;
}

function close() {
  if (index) fs.closeSync(index.fd);
  index = null;
}

const isAvailable = () => Boolean(current());
const snapshotDate = () => current()?.generatedAt || null;
const keyOf = (server) => String(server?.slug || '').toLowerCase();

/** Small and shared, for lists and filters: { tier, provenance, login, works }. Null when nothing is known. */
function trustBrief(server) {
  return current()?.lines.get(keyOf(server))?.[2] || null;
}

function readVerdict(server) {
  const now = current();
  const line = now?.lines.get(keyOf(server));
  if (!line) return null;
  const [offset, length] = line;
  const data = Buffer.allocUnsafe(length);
  try {
    fs.readSync(now.fd, data, 0, length, offset);
    const [slug, verdict] = Object.entries(JSON.parse(`{${data.toString('utf8')}}`))[0];
    if (slug === keyOf(server)) return { asOf: now.generatedAt, verdict };
  } catch { /* the same as another slug */ }
  // Somebody wrote into the file. Load it again.
  close();
  lookedAt = 0;
  return null;
}

/** The same words as on the vendor pages. */
function provenanceLabel(server, verdict) {
  const { getSurface } = require('./vendorGraphService'); // here, because that file needs this one
  const { name, known_by: basis, uses_name: usesName } = verdict.facts.publisher;
  return describePublisher({ basis, publisher: name, uses_name: usesName }, { runsOn: getSurface('mcp', keyOf(server), server)?.runs_on }).label;
}

/** For answers with several servers. */
function trustSummary(server) {
  const found = readVerdict(server);
  return found && summaryOf(server, found);
}

function summaryOf(server, { verdict, asOf }) {
  return {
    tier: verdict.tier,
    tier_label: tierLabel(verdict.tier),
    provenance: verdict.provenance,
    provenance_label: provenanceLabel(server, verdict),
    works_now: worksNow(verdict),
    risk_flags: verdict.risk_flags,
    as_of: asOf,
    note: NOTE,
  };
}

/** "First seen" and not "since": the problem can be older than our first look at it. */
function newProblem({ new_problem: problem }) {
  if (!problem) return null;
  const before = problem.tier_before ? ` Tier before: ${tierLabel(problem.tier_before)}` : '';
  return { ...problem, text: `New problem, first seen on ${problem.since.slice(0, 10)}.${before}` };
}

/** For one server. */
function trustDetail(server) {
  const found = readVerdict(server);
  if (!found) return null;
  const { verdict } = found;
  const { registry } = verdict.facts;
  return {
    ...summaryOf(server, found),
    trust_reasons: verdict.trust_reasons,
    missing_for_next_tier: verdict.unmet_needs.map((need) => ({ ...need, tier_label: tierLabel(need.tier), text: rules.needLabels[need.id] || need.id })),
    facts: { ...verdict.facts, login_label: LOGIN_LABELS[verdict.facts.auth] || LOGIN_LABELS.unknown },
    new_problem: newProblem(verdict),
    registry_url: registry ? `${REGISTRY}/${encodeURIComponent(registry.name)}/versions/latest` : null,
    methodology_url: 'https://www.influzer.ai/methodology#trust',
  };
}

/** Why a server that a team already uses needs a look: { slug, name, tier, problems, new_problem }. Null when it does not. */
function trustAlert(server) {
  const found = readVerdict(server);
  if (!found) return null;
  const { verdict } = found;
  const problem = newProblem(verdict);
  const problems = verdict.risk_flags.filter((flag) => rules.display.alertFlags.includes(flag.id) || problem?.flags.includes(flag.id));
  if (!problems.length) return null;
  return {
    slug: server.slug,
    name: server.name,
    tier: verdict.tier,
    tier_label: tierLabel(verdict.tier),
    problems,
    new_problem: problem,
  };
}

/** @param {object} brief from trustBrief  @param {{ minTier?: string, provenance?: string, worksOnly?: boolean }} wanted */
function passesTrust(brief, { minTier, provenance, worksOnly }) {
  if (!brief) return false;
  if (minTier && !(MIN_TIERS.includes(brief.tier) && MIN_TIERS.indexOf(brief.tier) <= MIN_TIERS.indexOf(minTier))) return false;
  if (provenance && brief.provenance !== provenance) return false;
  return !worksOnly || brief.works === true;
}

/** For the methodology page. Null when no page shows tiers. */
function trustMethodology() {
  if (!isAvailable()) return null;
  const t = rules.thresholds;
  return {
    tiers: [
      ...rules.tiers.map((tier) => ({
        label: tier.label,
        key: tier.id,
        meaning: `${tier.needs.map((need) => (typeof need === 'string' ? rules.needLabels[need]
          : `A server on the web answered at least ${need.uptime * 100}% of checks in the last ${t.uptimeWindowDays} days, and worked on ${need.days} days or more in the last ${need.within}`)).join('. ')}.`,
      })),
      { label: rules.fallbackTier.label, key: rules.fallbackTier.id, meaning: 'It misses something for each tier above, or we do not know it yet. It is not a warning.' },
      { label: rules.cautionTier.label, key: rules.cautionTier.id, meaning: 'We found a serious problem, whatever else is true: deleted or deprecated in the Official MCP Registry, a deprecated package, an archived repository that it depends on, a serious known vulnerability, or checks that keep failing.' },
    ],
    facts: [
      'Something we do not know never counts as passed.',
      `A new publisher must be in the registry for ${t.trackRecordDays} days before it can be ${rules.tiers[0].label}.`,
      'A proven domain shows who published the listing. It does not mean that the company is well known.',
      'We run no packages. So "answered the last check" is known only for servers on the web.',
      'Many servers answer the first call without a login and ask for one later. We call no tools, so their login stays "Not known" unless they announce OAuth.',
      'We look up packages on npm, PyPI, Docker Hub and ghcr.io. Known vulnerabilities come from OSV, dependencies from deps.dev, and repository facts from GitHub.',
      'Nobody can pay for a tier, and tiers do not change the default order of any list.',
      `Results older than ${t.maxAgeDays.endpoint} days (repositories: ${t.maxAgeDays.repo}) count as not known.`,
      NOTE,
    ],
  };
}

/** For tests. */
function useSnapshot(file = DEFAULT_PATH) {
  close();
  snapshotPath = file;
  lookedAt = 0;
}

module.exports = {
  isEnabled, isAvailable, snapshotDate, trustBrief, trustSummary, trustDetail, trustAlert, passesTrust, trustMethodology, useSnapshot,
  tierLabel, TIERS, MIN_TIERS, PROVENANCE_LABELS, LOGIN_LABELS,
};
