'use strict';

/**
 * GitHub Action: ask Influzer.ai to check an MCP server and report the result. Optional: open a
 * pull request in the owner's own repository that adds the status badge to the README.
 *
 * No dependencies, no build step. What leaves the workflow: the server address, to influzer.ai.
 * The GitHub token goes to the GitHub API only.
 */

const fs = require('fs');

const SITE = process.env.INFLUZER_BASE_URL || 'https://www.influzer.ai';
const PUBLIC_SITE = 'https://www.influzer.ai';
const TRIES = 3;
const PAUSE_MS = Number(process.env.CHECK_PAUSE_MS || 30000);
const BRANCH = 'influzer-status-badge';
const MAX_LISTINGS = 5; // the check names at most this many

const input = (name) => String(process.env[`INPUT_${name.toUpperCase()}`] || '').trim();
const isOn = (name) => input(name).toLowerCase() === 'true';
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const oneLine = (value) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
/** Names and messages come from other servers, so they must not become Markdown or HTML. */
const plain = (value) => oneLine(value).replace(/[\\`*_{}[\]<>()#|!&~@:]/g, (c) => `&#${c.charCodeAt(0)};`);

/** GitHub also reads commands written as ##[name] in the middle of a line. */
const forLog = (value) => oneLine(value).replace(/##\[/g, '# # [');

function annotate(level, text) {
  const safe = forLog(text).replace(/%/g, '%25');
  console.log(`::${level}::${safe}`);
}

function setOutput(name, value) {
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${oneLine(value)}\n`);
}

const summary = [];
function writeSummary() {
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary.join('\n\n')}\n`);
}

/** One check. `state` is working, needs-login, down, unknown (no clear answer) or invalid (wrong input). */
async function checkOnce(url) {
  let res;
  let body;
  try {
    res = await fetch(`${SITE}/api/v1/probe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': 'check-mcp-server-action' },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(45000),
    });
    body = await res.json();
  } catch {
    return { state: 'unknown', reason: 'Influzer.ai could not be reached.' };
  }
  if (res.status === 429) return { state: 'unknown', reason: 'Influzer.ai is getting too many checks from this GitHub machine right now.' };
  if (res.status === 400) {
    const reason = oneLine(body?.message) || 'The address was not accepted.';
    return { state: /could not be resolved/i.test(reason) ? 'down' : 'invalid', reason };
  }
  if (!res.ok || !body?.ok) return { state: 'unknown', reason: 'Influzer.ai could not complete the check.' };
  const result = {
    reason: oneLine(body.reason),
    tools: Number(body.tool_count) || 0,
    moreTools: Boolean(body.tools_truncated),
    version: oneLine(body.server_info?.version),
    listings: (Array.isArray(body.catalog) ? body.catalog : []).filter((hit) => isSlug(hit?.slug)),
  };
  if (body.live_status === 'live_ok') return { ...result, state: 'working' };
  if (body.live_status === 'auth_required') return { ...result, state: 'needs-login' };
  if (body.live_status === 'unreachable' && !body.inconclusive) return { ...result, state: 'down' };
  return { ...result, state: 'unknown' };
}

/** A server can be restarting just after a release, so "down" needs three failed checks. */
async function check(url) {
  let result;
  for (let attempt = 1; attempt <= TRIES; attempt += 1) {
    result = await checkOnce(url);
    console.log(`Check ${attempt}: ${result.state}${result.reason ? ` (${forLog(result.reason)})` : ''}`);
    if (result.state !== 'down' || attempt === TRIES) return result;
    await sleep(PAUSE_MS);
  }
  return result;
}

const isSlug = (slug) => /^[a-z0-9][a-z0-9-]*$/.test(String(slug || ''));

/** The listing to show a badge for, or a sentence that says why there is none. */
function chooseListing(listings = [], wanted = '') {
  if (wanted) {
    const slug = wanted.toLowerCase().replace(/\/+$/, '').split('/').pop();
    if (isSlug(slug) && (listings.some((hit) => hit.slug === slug) || listings.length >= MAX_LISTINGS)) return { slug };
    return { why: `The listing "${plain(slug)}" does not use this address.` };
  }
  if (listings.length === 1) return { slug: listings[0].slug };
  if (!listings.length) return { why: `This address is not listed on Influzer.ai yet. [Submit it for free](${PUBLIC_SITE}/mcp/submit) to get a badge.` };
  return { why: `Several listings use this address. Set \`listing\` to yours: ${listings.map((hit) => `\`${hit.slug}\``).join(', ')}.` };
}

const listingUrl = (slug) => `${PUBLIC_SITE}/mcp/${slug}`;
const badgeFor = (slug) => `[![MCP server status](${PUBLIC_SITE}/api/v1/probe/badge?slug=${slug})](${listingUrl(slug)}?utm_source=readme-badge)`;

/**
 * Under the title, next to badges that are already there. Without a Markdown title, or with an HTML
 * one, at the top. Every other line stays exactly as it is.
 */
function insertBadge(readme, badge) {
  const bom = readme.startsWith('\uFEFF') ? '\uFEFF' : '';
  const lines = readme.slice(bom.length).split('\n');
  const text = (i) => (lines[i] ?? '').replace(/\r$/, '');
  const eol = lines[0].endsWith('\r') ? '\r' : '';
  const add = (at, added) => {
    lines.splice(at, 0, ...added.map((line) => line + eol));
    return bom + lines.join('\n');
  };

  let start = 0;
  if (text(0).trim() === '---') {
    const end = lines.findIndex((_, i) => i > 0 && text(i).trim() === '---');
    const first = lines.slice(1, Math.max(end, 1)).find((line) => line.trim() && !line.startsWith('#'));
    if (/^[\w-]+\s*:/.test(first || '')) start = end + 1; // settings, not a line across the page
  }
  let fence = null;
  let comment = false;
  let title = -1;
  for (let i = start; i < lines.length && title < 0; i += 1) {
    const line = text(i);
    const mark = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
    if (comment) comment = !line.includes('-->');
    else if (mark && (!fence || mark.startsWith(fence))) fence = fence ? null : mark;
    else if (fence) continue;
    else if (line.lastIndexOf('<!--') > line.lastIndexOf('-->')) comment = true;
    else if (/^#{2,6}\s|<h[1-6]\b/i.test(line)) break; // a "# " further down is not the title
    else if (/^# +\S/.test(line)) title = i;
    else if (/\S/.test(line) && /^=+\s*$/.test(text(i + 1))) title = i + 1;
  }
  if (title < 0) return add(start, start ? ['', badge, ''] : [badge, '']);

  let next = title + 1;
  while (next < lines.length && !text(next).trim()) next += 1;
  if (/^\[?!\[/.test(text(next))) return add(next, [badge]);
  if (title === lines.length - 1) {
    lines[title] = text(title) + eol;
    lines.push(eol, badge);
    return bom + lines.join('\n');
  }
  return add(title + 1, text(title + 1).trim() ? ['', badge, ''] : ['', badge]);
}

function githubApi(token) {
  const api = process.env.GITHUB_API_URL || 'https://api.github.com';
  return async (method, path, body) => {
    const res = await fetch(`${api}/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'user-agent': 'check-mcp-server-action',
        'x-github-api-version': '2022-11-28',
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    const data = await res.json().catch(() => null);
    if (res.ok) return data;
    const err = new Error(oneLine(data?.message) || `GitHub answered ${res.status}`);
    err.status = res.status;
    throw err;
  };
}

/** Returns one sentence for the summary. Never writes to the default branch. */
async function proposeBadge(slug, token) {
  const github = githubApi(token);
  const repository = process.env.GITHUB_REPOSITORY;
  const badge = badgeFor(slug);
  const byHand = 'To add it yourself, copy the badge below into your README.';

  const readme = await github('GET', '/readme').catch((err) => {
    if (err.status === 404) return null;
    throw err;
  });
  if (!readme) return `This repository has no README. ${byHand}`;
  if (!/\.(md|markdown)$/i.test(readme.path) || readme.encoding !== 'base64' || !readme.content) return `The README is not a Markdown file this action can edit. ${byHand}`;
  const bytes = Buffer.from(readme.content, 'base64');
  const text = bytes.toString('utf8');
  if (!Buffer.from(text, 'utf8').equals(bytes)) return `The README is not saved as UTF-8, so the action left it alone. ${byHand}`;
  if (/influzer\.ai\/api\/(mcp\/)?v1\/probe\/badge/i.test(text)) return 'The README already has the badge.';

  // One pull request, ever. If it was closed, the owner said no.
  const [earlier] = await github('GET', `/pulls?state=all&per_page=1&head=${encodeURIComponent(`${repository.split('/')[0]}:${BRANCH}`)}`);
  if (earlier) return `There was already a [pull request for the badge](${earlier.html_url}), so no new one was opened.`;

  const base = (await github('GET', '')).default_branch;
  const compare = `${process.env.GITHUB_SERVER_URL || 'https://github.com'}/${repository}/compare/${encodeURIComponent(base)}...${BRANCH}?expand=1`;
  const waiting = `The change is ready on the branch \`${BRANCH}\`. [Open the pull request](${compare}).`;
  const head = await github('GET', `/git/ref/heads/${base.split('/').map(encodeURIComponent).join('/')}`);
  const isNew = await github('POST', '/git/refs', { ref: `refs/heads/${BRANCH}`, sha: head.object.sha }).then(() => true, (err) => {
    // An earlier run made the change but could not open the pull request. Try that again.
    if (err.status === 422 && /already exists/i.test(err.message)) return false;
    throw err;
  });
  if (isNew) {
    try {
      await github('PUT', `/contents/${readme.path.split('/').map(encodeURIComponent).join('/')}`, {
        message: 'Add MCP server status badge',
        content: Buffer.from(insertBadge(text, badge), 'utf8').toString('base64'),
        sha: readme.sha,
        branch: BRANCH,
      });
    } catch (err) {
      await github('DELETE', `/git/refs/heads/${BRANCH}`).catch(() => {});
      throw err;
    }
  }
  try {
    const pull = await github('POST', '/pulls', {
      title: 'Add MCP server status badge',
      head: BRANCH,
      base,
      body: `Adds a badge that shows whether this MCP server answered the latest check, and when. It links to [the listing on Influzer.ai](${listingUrl(slug)}).\n\nOpened by the \`check-mcp-server\` action, because \`add-badge\` is on in this repository's workflow. If you don't want the badge, close this pull request: it will not be opened again.`,
    });
    setOutput('pull-request', pull.html_url);
    return `Opened a [pull request that adds the badge](${pull.html_url}).`;
  } catch (err) {
    if (err.status === 422 && !isNew) return `The branch \`${BRANCH}\` from an earlier run can't be used. Delete it, and the next run starts again.`;
    if (err.status !== 403 || !/not permitted to create/i.test(err.message)) throw err;
    return `${waiting} GitHub did not let the action open it. To allow that: Settings, Actions, General, "Allow GitHub Actions to create and approve pull requests". The next run then opens it.`;
  }
}

const HEADLINE = {
  working: 'Your MCP server is working',
  'needs-login': 'Your MCP server answers and asks for a login',
  down: 'Your MCP server is not responding',
  unknown: 'No clear result',
};

async function main() {
  const url = input('url');
  if (!url) throw new Error('Set "url" to the public address of your MCP server.');
  const result = await check(url);
  if (result.state === 'invalid') throw new Error(`This address can't be checked: ${result.reason}`);

  setOutput('status', result.state);
  setOutput('tool-count', result.tools || 0);
  summary.push(`### ${HEADLINE[result.state]}`);
  if (result.state === 'working') summary.push(`It listed ${result.tools}${result.moreTools ? ' or more' : ''} tool${result.tools === 1 ? '' : 's'}.`);
  if (result.version) summary.push(`Version the server reports: ${plain(result.version)}`);
  if (result.state === 'down') summary.push(`Three checks failed. ${plain(result.reason)}`);
  if (result.state === 'unknown') {
    summary.push(`${plain(result.reason)} This does not say that your server is down.`);
    annotate('warning', `No clear result. ${result.reason}`);
  }

  // Without an answer about the address we do not know the listing either.
  if (result.listings) {
    const { slug, why } = chooseListing(result.listings, input('listing'));
    if (slug) {
      setOutput('listing', listingUrl(slug));
      setOutput('badge', badgeFor(slug));
      if (isOn('add-badge')) {
        try {
          summary.push(await proposeBadge(slug, input('github-token')));
        } catch (err) {
          const help = [401, 403, 404].includes(err.status) ? ' Give the job "contents: write" and "pull-requests: write" under permissions.' : '';
          summary.push(`The badge could not be added: ${plain(err.message)}.${help}`);
          annotate('warning', `The badge could not be added: ${err.message}.${help}`);
        }
      }
      summary.push(`Your badge:\n\n\`\`\`markdown\n${badgeFor(slug)}\n\`\`\``, `[Your listing](${listingUrl(slug)})`);
    } else {
      summary.push(why);
      if (isOn('add-badge')) annotate('warning', 'No badge was added. The job summary says why.');
    }
  }

  if (result.state === 'down') {
    const failing = input('fail-on-down').toLowerCase() !== 'false';
    annotate(failing ? 'error' : 'warning', `Your MCP server is not responding. ${result.reason || ''}`);
    if (failing) process.exitCode = 1;
  }
}

if (require.main === module) {
  main().catch((err) => {
    annotate('error', err.message);
    summary.push(`### The check did not run\n\n${plain(err.message)}`);
    process.exitCode = 1;
  }).finally(writeSummary);
}

module.exports = { insertBadge, chooseListing, badgeFor };
