'use strict';

/** Known vulnerabilities of a package version and of what it depends on: OSV, with deps.dev for the dependencies. */

const { parseTarget } = require('./packages');

const ECOSYSTEMS = { npm: 'npm', pypi: 'PyPI' };
const BATCH = 1000;
const MAX_PAGES = 5;
const RATINGS = new Set(['LOW', 'MODERATE', 'MEDIUM', 'HIGH', 'CRITICAL']);

/** Base score of a CVSS 3 vector, by the formula of the standard. Null for other versions or a broken vector. */
function cvss3Score(vector) {
  if (!/^CVSS:3\.[01]\//.test(vector)) return null;
  const m = Object.fromEntries(vector.split('/').slice(1).map((part) => part.split(':')));
  const changed = m.S === 'C';
  const impact = { H: 0.56, L: 0.22, N: 0 };
  const values = [
    { N: 0.85, A: 0.62, L: 0.55, P: 0.2 }[m.AV], { L: 0.77, H: 0.44 }[m.AC],
    { N: 0.85, L: changed ? 0.68 : 0.62, H: changed ? 0.5 : 0.27 }[m.PR], { N: 0.85, R: 0.62 }[m.UI], impact[m.C], impact[m.I], impact[m.A],
  ];
  if (values.includes(undefined) || !['C', 'U'].includes(m.S)) return null;
  const [av, ac, pr, ui, c, i, a] = values;
  const iss = 1 - (1 - c) * (1 - i) * (1 - a);
  const base = changed ? 7.52 * (iss - 0.029) - 3.25 * (iss - 0.02) ** 15 : 6.42 * iss;
  if (base <= 0) return 0;
  const sum = Math.min((changed ? 1.08 : 1) * (base + 8.22 * av * ac * pr * ui), 10);
  return Math.ceil(Math.round(sum * 100000) / 10000) / 10;
}

const ratingOf = (score) => (score >= 9 ? 'CRITICAL' : score >= 7 ? 'HIGH' : score >= 4 ? 'MODERATE' : 'LOW');

/** Null when OSV gives no rating. A malicious package has none, and is as bad as it gets. */
function severityOf(advisory) {
  if (/^MAL-/.test(advisory.id)) return 'CRITICAL';
  const given = [advisory.database_specific?.severity, ...(advisory.affected || []).flatMap((a) => [a.ecosystem_specific?.severity, a.database_specific?.severity])];
  const rating = given.map((s) => String(s || '').toUpperCase()).find((s) => RATINGS.has(s));
  if (rating) return rating === 'MEDIUM' ? 'MODERATE' : rating;
  const scores = [...(advisory.severity || []), ...(advisory.affected || []).flatMap((a) => a.severity || [])]
    .map((s) => cvss3Score(String(s?.score || ''))).filter((score) => score !== null);
  return scores.length ? ratingOf(Math.max(...scores)) : null;
}

async function queryOsv(request, queries) {
  const found = queries.map(() => new Set());
  let open = queries.map((query, i) => ({ i, query }));
  for (let page = 0; open.length; page += 1) {
    if (page >= MAX_PAGES) throw new Error('OSV returned too many pages');
    const next = [];
    for (let at = 0; at < open.length; at += BATCH) {
      const part = open.slice(at, at + BATCH);
      const { status, data } = await request('https://api.osv.dev/v1/querybatch', { method: 'POST', body: { queries: part.map((p) => p.query) } });
      if (status !== 200 || data?.results?.length !== part.length) throw new Error(`OSV gave no usable answer (HTTP ${status})`);
      data.results.forEach((result, n) => {
        for (const vuln of result?.vulns || []) found[part[n].i].add(vuln.id);
        if (result?.next_page_token) next.push({ i: part[n].i, query: { ...part[n].query, page_token: result.next_page_token } });
      });
    }
    open = next;
  }
  return found.map((ids) => [...ids]);
}

/** Null when deps.dev does not know this version: then the dependencies are "not checked". */
async function dependenciesOf(request, { type, name, version }) {
  const url = `https://api.deps.dev/v3/systems/${type}/packages/${encodeURIComponent(name)}/versions/${encodeURIComponent(version)}:dependencies`;
  const { status, data } = await request(url);
  if (status !== 200 || !Array.isArray(data?.nodes) || data.error) return null;
  return data.nodes.filter((node) => node.relation !== 'SELF').map((node) => ({ name: node.versionKey.name, version: node.versionKey.version }));
}

/**
 * @param {(id: string) => Promise<{ severity: string|null, withdrawn: boolean }>} advisory looks one up, from the store when it can
 */
async function checkVulns(request, target, advisory) {
  const pkg = parseTarget(target);
  const ecosystem = ECOSYSTEMS[pkg.type];
  if (!ecosystem || !pkg.version) return null;
  const dependencies = await dependenciesOf(request, pkg);
  const all = [pkg, ...(dependencies || [])];
  const ids = await queryOsv(request, all.map(({ name, version }) => ({ package: { name, ecosystem }, version })));
  const rate = async (list) => {
    const rated = [];
    for (const id of [...new Set(list)]) {
      const { severity, withdrawn } = await advisory(id);
      if (!withdrawn) rated.push({ id, severity });
    }
    return rated;
  };
  return {
    sourceUrl: 'https://api.osv.dev/v1/querybatch',
    value: {
      direct: await rate(ids[0]),
      dependencies: dependencies && await rate(ids.slice(1).flat()),
      dependencyCount: dependencies ? dependencies.length : null,
    },
  };
}

async function fetchAdvisory(request, id) {
  const sourceUrl = `https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`;
  const { status, data } = await request(sourceUrl);
  if (status !== 200) throw new Error(`OSV does not explain ${id} (HTTP ${status})`);
  return { sourceUrl, value: { severity: severityOf(data), withdrawn: Boolean(data.withdrawn) } };
}

module.exports = { checkVulns, fetchAdvisory, severityOf, cvss3Score };
