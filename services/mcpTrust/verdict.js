'use strict';

/**
 * Turns facts into a tier, with every reason, risk flag and unmet need written out.
 * Pure: no network, no files, no clock of its own. The rules are in config/mcp-trust-rules.js.
 */

const defaultRules = require('../../config/mcp-trust-rules');

const DAY = 24 * 60 * 60 * 1000;
const day = (at) => String(at).slice(0, 10);
const HEALTHY = new Set(['ok', 'auth_required']);

const LICENSE_ID = /^(MIT(-0)?|ISC|0BSD|Unlicense|WTFPL|Zlib|BSL-1\.0|BSD-[1-4]-Clause(-Clear|-Patent)?|Apache-[12]\.\d|[AL]?GPL-[1-3]\.\d(-only|-or-later|\+)?|MPL-[12]\.\d|EPL-[12]\.\d|EUPL-1\.[0-2]|CC0-1\.0|CC-BY(-NC)?(-SA|-ND)?-[1-4]\.\d|BUSL-1\.1|SSPL-1\.0|Elastic-2\.0|FSL-1\.1-(MIT|ALv2|Apache-2\.0)|PolyForm-[A-Z][a-z]+(-[A-Z][a-z]+)?-1\.0\.0|Artistic-2\.0|PSF-2\.0|Python-2\.0|BlueOak-1\.0\.0|OFL-1\.1|MS-PL|UPL-1\.0|(Classpath|LLVM)-exception(-2\.0)?|Proprietary)$/i;
const LICENSE_NAME = /^(The )?(MIT( License)?( \(MIT\))?|(New |Simplified )?BSD( [1-4]-Clause)?( License)?|Apache( Software)?( License)?,?( Version)?( v?2(\.0)?)?|[AL]?GPL ?v?[23](\.0)?\+?|ISC License|Mozilla Public License( 2\.0)?)$/i;
const NO_LICENSE = /^(UNLICENSED|UNKNOWN|NONE|N\/A)$/i;
const OTHER_LICENSE = 'other, see its source';

/**
 * Publishers can write any sentence in this field, and AI agents read our answers. So only names that we know are shown.
 * null: none. UNLICENSED means that nobody else may use it.
 */
function licenseName(value) {
  const name = String(value || '').trim();
  if (!name || NO_LICENSE.test(name)) return null;
  if (name.length > 120) return OTHER_LICENSE;
  const ids = name.replace(/[()]/g, ' ').trim().split(/ +(?:AND|OR|WITH) +| *\/ */);
  return LICENSE_NAME.test(name) || ids.every((id) => LICENSE_ID.test(id.trim())) ? name : OTHER_LICENSE;
}

/**
 * Daily checks and our own checks of one address, as one history.
 * @param {{ at: string, status: 'ok'|'auth_required'|'unreachable'|'tls_invalid' }[]} samples
 */
function summarizeHealth(samples, now, thresholds) {
  const list = samples.filter((s) => Date.parse(s.at) <= now && now - Date.parse(s.at) <= thresholds.uptimeWindowDays * DAY)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (!list.length) return null;
  const failed = [];
  for (let i = list.length - 1; i >= 0 && !HEALTHY.has(list[i].status); i -= 1) failed.push(list[i]);
  const healthy = list.filter((s) => HEALTHY.has(s.status));
  return {
    status: list.at(-1).status,
    checkedAt: list.at(-1).at,
    lastHealthyAt: healthy.at(-1)?.at || null,
    uptime: healthy.length / list.length,
    days: new Set(list.map((s) => day(s.at))).size,
    goodDays: (within) => new Set(samples.filter((s) => HEALTHY.has(s.status) && Date.parse(s.at) <= now && now - Date.parse(s.at) <= within * DAY).map((s) => day(s.at))).size,
    failedInARow: failed.length,
    failedHours: failed.length ? (Date.parse(failed[0].at) - Date.parse(failed.at(-1).at)) / 3600000 : 0,
    http: list.at(-1).http || null,
  };
}

/**
 * @param {object} facts
 *   provenance  from provenance.js
 *   registry    { name, status, missing, publishedAt, firstSeenAt } | null
 *   remote      { samples, tlsValidTo } | null when the listing has no address
 *   packages    [{ name, version, checked, exists, deprecated, latest, attested, license, vulns: { direct, dependencies, dependencyCount } | null }]
 *   repo        { name, owned, checked, exists, archived, lastCommitAt, latestReleaseAt, contributors90d, license, advisories } | null
 *   auth        'oauth' | 'api_key' | 'none' | 'unknown'   openHandshake  true: the first call worked without a login
 *   suspiciousText boolean
 */
function deriveVerdict(facts, { now = Date.now(), rules = defaultRules } = {}) {
  const t = rules.thresholds;
  const reasons = [];
  const flags = [];
  const reason = (id, text) => reasons.push({ id, text });
  const flag = (id, text) => {
    if (!rules.flags[id]) throw new Error(`No level for flag ${id}`);
    flags.push({ id, level: rules.flags[id], text });
  };
  const daysSince = (at) => (at ? Math.floor((now - Date.parse(at)) / DAY) : null);
  const { provenance, registry, packages, repo } = facts;

  // Publisher
  if (provenance.basis === 'confirmed') reason('official_confirmed', `The vendor writes about this server on its own page: ${provenance.source}`);
  if (provenance.basis === 'domain') reason('vendor_domain', `Published from the domain ${provenance.publisher}, which also runs the server or its site`);
  if (provenance.basis === 'vendor_address') reason('vendor_address', `Runs on the vendor's own address ${provenance.publisher}`);
  if (provenance.basis === 'vendor_github') reason('vendor_github', `Published by the GitHub organisation of ${provenance.publisher}`);
  if (provenance.basis === 'github') reason('repository_owner', `Published by ${provenance.publisher}, who owns the repository on GitHub`);
  if (provenance.borrowedName) flag('vendor_name', `Uses the name "${provenance.borrowedName}", but we have no proof that this vendor published it`);

  // Registry
  if (registry?.status === 'deleted') flag('registry_deleted', 'Deleted from the Official MCP Registry');
  else if (registry?.status === 'deprecated') flag('registry_deprecated', 'Marked as deprecated in the Official MCP Registry');
  else if (registry?.missing) flag('missing_from_registry', 'No longer listed in the Official MCP Registry');
  else if (registry) reason('registry_active', 'Active in the Official MCP Registry');

  // Address
  const health = facts.remote ? summarizeHealth(facts.remote.samples, now, t) : null;
  const healthFresh = Boolean(health && now - Date.parse(health.checkedAt) <= t.maxAgeDays.endpoint * DAY);
  const up = healthFresh ? HEALTHY.has(health.status) : null;
  if (up) reason('reachable', `Answered on ${day(health.checkedAt)}${health.status === 'auth_required' ? ' and asked for a login' : ''}`);
  // Only a good result is a reason. The number itself is always in facts.health.
  const good = rules.tiers.flatMap((tier) => tier.needs).filter((need) => need.uptime).sort((a, b) => a.uptime - b.uptime)[0];
  if (up !== null && health.days >= 2) {
    const often = `Answered ${Math.floor(health.uptime * 100)}% of checks on ${health.days} days in the last ${t.uptimeWindowDays}`;
    if (health.uptime >= good.uptime) reason('uptime', often);
    else if (up && health.days >= t.oftenDownAfterDays) flag('often_down', often);
  }
  if (up === false) {
    const last = health.lastHealthyAt ? `last worked on ${day(health.lastHealthyAt)}` : `and in no check of the last ${t.uptimeWindowDays} days`;
    const why = health.status === 'tls_invalid' ? 'Its certificate was not valid' : `Gave no working MCP answer${health.http ? ` (HTTP ${health.http})` : ''}`;
    if (health.failedInARow >= t.failedInARow && health.failedHours >= t.failedOverHours) flag('keeps_failing', `${why} in the last ${health.failedInARow} checks, ${last}`);
    else flag('not_reachable', `${why} on ${day(health.checkedAt)}, ${last}`);
  }
  const tlsLeft = facts.remote?.tlsValidTo ? Math.floor((Date.parse(facts.remote.tlsValidTo) - now) / DAY) : null;
  if (up && tlsLeft !== null && tlsLeft < t.tlsDaysLeft) flag('certificate_ending', `The certificate we saw ends on ${day(facts.remote.tlsValidTo)}`);

  // Packages. null: at least one could not be checked. A problem found still counts.
  let packagesClean = true;
  let packageExists = null;
  for (const pkg of packages) {
    const label = pkg.version ? `${pkg.name} ${pkg.version}` : pkg.name;
    if (!pkg.checked) { packagesClean = packagesClean && null; continue; }
    if (!pkg.exists) {
      flag('package_not_found', `Package ${label} was not found`);
      packageExists = packageExists || false;
      packagesClean = false;
      continue;
    }
    packageExists = true;
    reason('package_exists', `Package ${label} exists`);
    if (pkg.attested) reason('package_attested', `Package ${label} has a signed record of how it was built`);
    if (pkg.deprecated) { flag('package_deprecated', `Package ${label} is deprecated or withdrawn`); packagesClean = false; }
    if (pkg.latest && pkg.version && pkg.latest !== pkg.version) flag('package_outdated', `The listing uses ${label}; the latest version is ${pkg.latest}`);
    if (!pkg.vulns) { packagesClean = packagesClean && null; continue; }
    const serious = (v) => rules.seriousSeverities.includes(v.severity);
    const ids = (list) => [...new Set(list.map((v) => v.id))].slice(0, 3).join(', ');
    const direct = pkg.vulns.direct;
    const inside = pkg.vulns.dependencies || [];
    if (direct.some(serious)) { flag('serious_vulnerability', `Serious known vulnerability in ${label}: ${ids(direct.filter(serious))}`); packagesClean = false; }
    if (inside.some(serious)) flag('dependency_vulnerability', `Serious known vulnerability in what ${label} depends on: ${ids(inside.filter(serious))}`);
    // Not known to be harmless, so not clean. Not known to be serious either.
    if (direct.some((v) => !v.severity)) packagesClean = packagesClean && null;
    const unrated = [...direct, ...inside].filter((v) => !v.severity);
    if (unrated.length) flag('unrated_vulnerability', `Known vulnerability without a severity for ${label}: ${ids(unrated)}`);
    const minor = [...direct, ...inside].filter((v) => v.severity && !serious(v));
    if (minor.length) flag('minor_vulnerability', `Lower-severity known vulnerabilities for ${label}: ${ids(minor)}`);
    if (!direct.length && !inside.length) {
      reason('no_known_vulnerabilities', pkg.vulns.dependencies
        ? `No known vulnerability in ${label} or its ${pkg.vulns.dependencyCount} dependencies`
        : `No known vulnerability in ${label}. Its dependencies were not checked`);
    }
  }

  // Maintenance. Only what the publisher controls counts in its favour.
  const repoSeen = Boolean(repo?.checked && repo.exists);
  // A vendor's hosted server is often listed next to someone else's repository. What happens there is not about the server.
  const relies = Boolean(repo && (repo.owned || !facts.remote));
  if (repo?.checked && !repo.exists && relies) flag('repository_not_found', `Repository ${repo.name} was not found`);
  if (repoSeen && repo.archived) flag(relies ? 'repository_archived' : 'linked_repository_archived', `Repository ${repo.name} is archived`);
  if (repoSeen && relies && repo.advisories) flag('published_advisories', `${repo.advisories} published security ${repo.advisories === 1 ? 'advisory' : 'advisories'} for ${repo.name}. Fixed ones count too`);
  const commitDays = repoSeen && repo.owned ? daysSince(repo.lastCommitAt) : null;
  const releaseDays = daysSince(registry?.publishedAt);
  const ages = [commitDays, releaseDays].filter((n) => n !== null);
  const quietFor = ages.length ? Math.min(...ages) : null;
  if (commitDays !== null && commitDays <= t.activeWithinDays) reason('recent_commit', `Last commit on ${day(repo.lastCommitAt)}`);
  if (releaseDays !== null && releaseDays <= t.activeWithinDays) reason('recent_version', `This version was published in the registry on ${day(registry.publishedAt)}`);
  // An old registry date says little about a hosted server. It does about a package, and so do old commits.
  const newerPackage = packages.some((pkg) => pkg.latest && pkg.version && pkg.latest !== pkg.version);
  if (quietFor > t.quietAfterDays && (commitDays !== null || (packages.length && !newerPackage))) {
    flag('quiet', `${commitDays === null ? 'No new version in the registry' : 'No commit and no new version in the registry'} for ${quietFor} days`);
  }
  const active = quietFor === null ? null : quietFor <= t.activeWithinDays;

  if (facts.auth === 'unknown') flag('login_unknown', facts.openHandshake ? 'Connects without a login. Its tools may still ask for one' : 'We do not know which login it needs');
  else reason('login_known', { oauth: 'Login with OAuth', api_key: 'Needs an API key or token', none: 'Needs no login' }[facts.auth]);
  const license = [repoSeen && relies && repo.license, ...packages.map((pkg) => pkg.license)].map(licenseName).find(Boolean) || null;
  if (license) reason('license', `License: ${license}`);
  else if ((repoSeen && relies) || packages.some((pkg) => pkg.licenseLooked)) flag('license_unknown', 'No license found');
  if (facts.suspiciousText) flag('suspicious_text', 'Its texts contain hidden characters or instructions aimed at an AI');

  const known = [registry?.publishedAt, registry?.firstSeenAt].filter(Boolean).map(daysSince);
  const knownDays = known.length ? Math.max(...known) : null;
  if (knownDays !== null && knownDays >= t.trackRecordDays) reason('track_record', `Known in the registry for at least ${knownDays} days`);

  const has = (level) => flags.some((f) => f.level === level);
  const met = {
    official_publisher: provenance.class === 'official_vendor',
    known_publisher: provenance.class !== 'third_party_unverified',
    hosted: Boolean(facts.remote),
    available: facts.remote ? up : packageExists,
    certificate: facts.remote ? (tlsLeft === null ? null : tlsLeft >= t.tlsDaysLeft) : true,
    packages_clean: packagesClean,
    login_known: facts.auth === 'unknown' ? null : true,
    maintained: packages.length ? active : true,
    // A person put these vendors in the rules. For everyone else, time is the only proof.
    track_record: ['confirmed', 'vendor_address', 'vendor_github'].includes(provenance.basis) ? true
      : knownDays === null ? null : knownDays >= t.trackRecordDays,
    active,
    no_blocking_flags: !has('critical') && !has('blocking'),
  };
  /** true, false, or null for "not known". Only true counts. */
  const check = (need) => {
    if (typeof need === 'string') return met[need];
    if (!facts.remote) return true;
    if (!healthFresh) return null;
    if (health.uptime < need.uptime) return false;
    return health.goodDays(need.within) >= need.days ? true : null;
  };

  const reached = rules.tiers.findIndex((tier) => tier.needs.every((need) => check(need) === true));
  const tier = has('critical') ? rules.cautionTier : rules.tiers[reached] || rules.fallbackTier;
  // What keeps it from the next better tier. known: false when a check is still missing. Texts: rules.needLabels.
  const above = rules.tiers[(reached === -1 ? rules.tiers.length : reached) - 1];
  const needs = above ? above.needs.filter((need) => check(need) !== true).map((need) => {
    const id = typeof need === 'string' ? need : 'uptime';
    return { id, tier: above.id, known: check(need) === false };
  }) : [];

  return {
    tier: tier.id,
    provenance: provenance.class,
    trust_reasons: reasons,
    risk_flags: flags.sort((a, b) => ['critical', 'blocking', 'info'].indexOf(a.level) - ['critical', 'blocking', 'info'].indexOf(b.level)),
    unmet_needs: needs,
    facts: {
      auth: facts.auth,
      transport: facts.transport || 'unknown',
      publisher: { name: provenance.publisher, known_by: provenance.basis, uses_name: provenance.borrowedName, source: provenance.source || null },
      license,
      health: health && {
        status: healthFresh ? health.status : 'unknown',
        checked_at: health.checkedAt,
        last_healthy_at: health.lastHealthyAt,
        uptime_30d: health.days >= 2 ? Math.round(health.uptime * 1000) / 1000 : null,
        days_checked: health.days,
        latency_ms: facts.remote.latencyMs ?? null,
        tls_valid_to: facts.remote.tlsValidTo || null,
      },
      repository: repoSeen ? {
        name: repo.name,
        archived: repo.archived,
        last_commit_at: repo.lastCommitAt,
        latest_release_at: repo.latestReleaseAt,
        contributors_90d: repo.contributors90d,
        published_security_advisories: repo.advisories,
      } : null,
      registry: registry && { name: registry.name, version: registry.version, status: registry.status },
    },
  };
}

module.exports = { deriveVerdict, summarizeHealth };
