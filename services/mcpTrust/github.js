'use strict';

/**
 * Maintenance facts of a public GitHub repository. Each of the four calls keeps its ETag: GitHub
 * answers "not changed" without using up quota. No names or addresses of contributors are stored.
 */

const { ServiceError } = require('./http');

const DAY = 24 * 60 * 60 * 1000;

function createGithub(request, { token = '', keepRemaining = 100 } = {}) {
  let remaining = Infinity;

  /** One call, or the earlier answer when nothing changed. `pick` keeps only what we store. */
  async function part(path, before, pick) {
    if (remaining <= keepRemaining) throw new ServiceError('GitHub quota is nearly used up', true);
    const res = await request(`https://api.github.com/repos/${path}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(before?.etag ? { 'If-None-Match': before.etag } : {}),
      },
    });
    const left = res.headers.get('x-ratelimit-remaining');
    if (left !== null) remaining = Number(left);
    if (res.status === 304) return before;
    return { etag: res.headers.get('etag'), status: res.status, data: res.status === 200 ? pick(res.data) : null };
  }

  /** A part we can do without. Only a refusal leaves it unknown (409: an empty repository). After a fault the old result stays. */
  async function optional(...args) {
    try {
      return await part(...args);
    } catch (err) {
      if (err.quota || ![403, 409, 451].includes(err.status)) throw err;
      return { etag: null, status: 0, data: null };
    }
  }

  /** @param {string} repo owner/name  @param {object|null} previous the value of the last check */
  return async function checkRepo(repo, previous, now = Date.now()) {
    const [owner, name] = repo.split('/');
    const path = `${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
    const sourceUrl = `https://api.github.com/repos/${path}`;
    const old = previous?.parts || {};
    const meta = await part(path, old.meta, (d) => ({ archived: Boolean(d.archived || d.disabled), license: d.license?.spdx_id || null, pushedAt: d.pushed_at || null }));
    if (meta.status !== 200) return { sourceUrl, value: { exists: false, parts: {} } };
    const release = await optional(`${path}/releases/latest`, old.release, (d) => ({ at: d.published_at || null }));
    const advisories = await optional(`${path}/security-advisories?state=published&per_page=100`, old.advisories, (d) => ({ count: d.length }));
    const commits = await optional(`${path}/commits?per_page=100`, old.commits, (d) => {
      const recent = (c) => { const age = now - Date.parse(c.commit?.committer?.date); return age >= 0 && age <= 90 * DAY; };
      const people = new Set(d.filter((c) => c.author?.type !== 'Bot' && recent(c))
        .map((c) => c.author?.login || c.commit?.author?.email).filter(Boolean));
      return { last: d[0]?.commit?.committer?.date || null, people: people.size };
    });
    // Whoever makes a commit chooses its date. GitHub itself sets the date of the last push, so nothing is newer.
    const { pushedAt } = meta.data;
    const last = commits.data?.last && pushedAt && Date.parse(commits.data.last) > Date.parse(pushedAt) ? pushedAt : commits.data?.last || null;
    return {
      sourceUrl,
      value: {
        exists: true,
        archived: meta.data.archived,
        license: meta.data.license === 'NOASSERTION' ? null : meta.data.license,
        latest_release_at: release.data?.at || null,
        published_security_advisories: advisories.data ? advisories.data.count : null,
        last_commit_at: last,
        // Unchanged commits keep the old count, which is wrong once they are all older than 90 days.
        contributors_90d: commits.data ? (last && now - Date.parse(last) <= 90 * DAY ? commits.data.people : 0) : null,
        parts: { meta, release, advisories, commits },
      },
    };
  };
}

module.exports = { createGithub };
