'use strict';

/**
 * What a reviewer needs to know about an MCP submission, so that nobody has to open its links by hand.
 *
 * collectFacts() contacts the addresses and writes down what it saw. assess() turns those facts into results.
 * Only the facts are stored: duplicates and the text scan are looked up again each time.
 *
 * Nothing here approves, dismisses or sends anything. Everything a server or a page says is data: it is cleaned
 * and shortened here, and escaped by the page that shows it. No tool is called and no account is created.
 */

const { defaults, findExisting } = require('./submitFlow/checks');
const { detectInput, packageServer } = require('./submitFlow/detect');
const { LABELS, sameTools } = require('./submitFlow/labels');
const { AddressError } = require('./submitFlow/safeFetch');
const { readPackage, readRepo } = require('./submitFlow/sources');
const { line, pageMeta } = require('./submitFlow/text');
const { stripUrl } = require('./submitFlow/secrets');
const { bearerFromSubmission } = require('./mcpSubmissionService');
const { scanListingText, scanText } = require('./mcpSourceSafety');
const { vendorDomain } = require('./vendorGraph/domain');

const PAGE_BYTES = 1024 * 1024;
const PAGE_MS = 8000;
const FACTS = 2; // raise it when the stored facts change shape: older ones are then ignored
const SCAN_CHARS = 200000;
const CODE_HOST = /^(?:www\.)?(?:gitlab\.com|bitbucket\.org|codeberg\.org)$/i;
const REGISTRY_HOST = /^(?:www\.)?(?:npmjs\.com|pypi\.org)$/i;
const DOCS_HOST = /\.(?:readthedocs\.io|gitbook\.io)$/i;

/** What each state means. Only "verified" says that we saw it ourselves. */
const STATES = Object.freeze({
  verified: 'Verified',
  clear: 'Nothing found',
  signin: 'Needs sign-in',
  claimed: 'Claimed, not checked',
  unknown: 'Unknown',
  attention: 'Needs a look',
  failed: 'Failed',
});

const STATUSES = Object.freeze({
  unchecked: 'Not checked',
  failed: 'Problem',
  attention: 'Needs a look',
  signin: 'Needs sign-in',
  local: 'Package or code only',
  ready: 'Checks passed',
});

const FIELDS = ['endpoint', 'transport', 'installCommand', 'githubUrl', 'docsUrl'];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const text = (value, max = 500) => (typeof value === 'string' ? value : '').trim().slice(0, max);
const names = (list) => list.slice(0, 12).join(', ') + (list.length > 12 ? ` and ${list.length - 12} more` : '');
const parse = (value) => { try { return new URL(value); } catch { return null; } };
const withoutSlash = (url) => `${url.host}${url.pathname.replace(/\/+$/, '')}`.toLowerCase();

/** The address without anything that could be a key: this is stored and shown. */
const shown = (raw) => line(stripUrl(raw).url, 300);

// ---------------------------------------------------------------- what was submitted

/** @param {object} sub the stored submission @param {object} [changes] fields that the reviewer changed in the form */
function subjectOf(sub, changes = {}) {
  const pick = (name, stored) => text(Object.hasOwn(changes, name) ? changes[name] : stored);
  if (sub.kind === 'webmcp') return { website: text(sub.siteUrl || sub.primaryUrl), endpoint: '', package: null, repo: null, docs: '' };
  const transport = pick('transport', sub.transport);
  const primary = pick('endpoint', sub.primaryUrl);
  const github = pick('githubUrl', sub.githubUrl);
  const main = detectInput(primary);
  const linked = detectInput(github);
  const command = detectInput(pick('installCommand', sub.install_command));
  const repo = [linked, main].find((found) => found.type === 'repo') || null;
  const onCodeHost = main.type === 'url' && !['http', 'sse'].includes(transport) && CODE_HOST.test(parse(main.address)?.hostname || '');
  const onRegistry = main.type === 'url' && REGISTRY_HOST.test(parse(main.address)?.hostname || ''); // a page there without a package
  const remote = main.type === 'url' && transport !== 'stdio' && !onCodeHost && !onRegistry;
  const pkg = [command, main].find((found) => found.type === 'local' && found.package)?.package || null;
  const docs = pick('docsUrl', sub.docsUrl);
  const commandGiven = pick('installCommand', sub.install_command);
  return {
    transport,
    endpoint: remote ? main.address : '',
    page: main.type === 'url' && !remote && !onCodeHost && !onRegistry ? main.address : '', // a local server with a web page as its main link
    package: pkg,
    repo: repo && { owner: repo.owner, repo: repo.repo, folder: repo.folder, url: repo.url },
    code: linked.type === 'url' ? linked.address : onCodeHost ? main.address : '', // GitLab and others
    docs: detectInput(docs).address || docs,
    given: { github, command: commandGiven },
    registryLink: onRegistry || (main.type === 'local' && REGISTRY_HOST.test(parse(primary)?.hostname || '')), // npm or PyPI, in the field for the server
    // Filled in, but not something we can read. Each of these gets a row of its own.
    unread: {
      address: primary && (main.type === 'unknown' || onRegistry || (main.type === 'local' && !main.package)) ? primary : '',
      repository: github && !['repo', 'url'].includes(linked.type) ? github : '',
      package: commandGiven && !pkg && !['url', 'repo'].includes(command.type) ? commandGiven : '',
    },
  };
}

/** Changes that really differ from the submission. Without any, the result belongs to the submission and is stored. */
function realChanges(sub, body = {}) {
  const stored = { endpoint: sub.primaryUrl, transport: sub.transport, installCommand: sub.install_command, githubUrl: sub.githubUrl, docsUrl: sub.docsUrl };
  return Object.fromEntries(FIELDS.filter((name) => typeof body?.[name] === 'string' && text(body[name]) !== text(stored[name])).map((name) => [name, text(body[name])]));
}

// ---------------------------------------------------------------- what we can see

/** Lower case for a search. Every character keeps its place, which toLowerCase() does not promise. */
const lowerCase = (html) => html.replace(/[A-Z]+/g, (part) => part.toLowerCase());

/** Words of a page. Reads the page once from start to end, because it comes from strangers and can be large. */
function visibleText(html) {
  const lower = lowerCase(html);
  const parts = [];
  let at = 0;
  while (at < html.length) {
    const open = html.indexOf('<', at);
    if (open < 0) { parts.push(html.slice(at)); break; }
    parts.push(html.slice(at, open));
    const skip = ['script', 'style'].find((tag) => lower.startsWith(tag, open + 1));
    const from = skip ? lower.indexOf(`</${skip}`, open) : open;
    const end = from < 0 ? -1 : html.indexOf('>', from);
    if (end < 0) break;
    at = end + 1;
  }
  return parts.join(' ');
}

/** Links of a page with their words, in one pass like visibleText(). */
function linksOf(html, base) {
  const lower = lowerCase(html);
  const links = [];
  for (let at = lower.indexOf('<a'); at >= 0 && links.length < 2000; at = lower.indexOf('<a', at)) {
    const end = html.indexOf('>', at);
    if (end < 0) break;
    const [, ...values] = /^\s/.test(html[at + 2]) ? html.slice(at, Math.min(end, at + 2000)).match(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i) || [] : [];
    const href = values.find(Boolean);
    const words = html.slice(end + 1, end + 300).split(/<\/a/i)[0].replace(/<[^>]*>/g, ' ');
    at = end + 1;
    if (!href) continue;
    try { links.push({ url: new URL(href.replace(/&amp;/g, '&'), base).href, words: line(words, 100) }); } catch { /* not an address */ }
  }
  return links;
}

/** How much a link looks like the way to the instructions. 0 or less: not worth a visit. */
function docsScore({ url, words = '' }) {
  const { hostname, pathname } = parse(url) || {};
  if (!hostname || /\.(?:pdf|zip|png|jpe?g|svg|gif|xml|json|css|js|mp4)$/i.test(pathname)) return 0;
  const place = `${hostname.split('.').slice(0, -2).join(' ')} ${decodeURIComponentSafe(pathname)}`;
  const says = (pattern) => (pattern.test(place) ? 2 : 0) + (pattern.test(words) ? 1 : 0);
  return 3 * says(/(?:^|[^a-z])(?:mcp|model[ -]context[ -]protocol)(?![a-z])/i) + 2 * says(/(?:^|[^a-z])(?:docs?|documentation|developers?|guides?|quickstart|getting[ -]started|help)(?![a-z])/i)
    - 6 * says(/(?:^|[^a-z])(?:blog|news|press|pricing|log-?in|sign-?(?:in|up)|careers|jobs|terms|privacy|legal)(?![a-z])/i);
}

/** Whether a page shows an address or a package, and not only a longer one or the same word in a sentence. */
function shows(raw, value, kind) {
  const wanted = (value || '').toLowerCase();
  if (!wanted) return false;
  for (let at = raw.indexOf(wanted), tries = 0; at >= 0 && tries < 500; at = raw.indexOf(wanted, at + 1), tries += 1) {
    const before = raw.slice(Math.max(0, at - 60), at);
    const after = raw.slice(at + wanted.length, at + wanted.length + 2);
    if (/[\w-]$/.test(before) || /^[\w-]/.test(after)) continue;
    if (kind === 'endpoint' && (/\.$/.test(before) || /^[/.]\w/.test(after))) continue;
    // "notes" is also a word. It is the package after npx and the like, or in the address of its page.
    if (kind === 'package' && !/[-_@/]/.test(wanted) && !/(?:\b(?:npx|bunx|uvx|dlx|install|npm i|add)\s[^\n<]{0,30}|\/(?:package|project)\/)$/.test(before)) continue;
    return true;
  }
  return false;
}

async function readPage(address, clues, deps) {
  const asked = shown(address);
  if (!parse(address)) return { asked, error: 'invalid' };
  let res;
  try {
    res = await deps.page(address, { headers: { Accept: 'text/html,*/*;q=0.5' }, timeoutMs: PAGE_MS, maxBytes: PAGE_BYTES });
  } catch (err) {
    if (!(err instanceof AddressError)) throw err;
    return { asked, error: err.code };
  }
  const html = String(res.text || '');
  const raw = html.toLowerCase();
  const words = visibleText(html);
  return {
    // whole is false when a part of the address was left out that could be a key
    asked, final: shown(res.url || address), whole: shown(res.url || address) === (res.url || address), status: res.status, error: res.error || '',
    // Without a title, the name of the site is better than nothing.
    title: line(titleOf(html) || pageMeta(html).name, 160),
    links: linksOf(html, res.url || address),
    homePage: isHomePage(address) || isHomePage(res.url || address, address),
    mentions: {
      mcp: /\bmcp\b|model context protocol/i.test(words.replace(/mcp registry/gi, '')), // a link in the header of every GitHub page
      endpoint: shows(raw, clues.endpoint, 'endpoint'), repo: shows(raw, clues.repo, 'repo'), package: shows(raw, clues.package, 'package'), name: Boolean(clues.name) && words.toLowerCase().includes(clues.name.toLowerCase()),
    },
  };
}

function titleOf(html) {
  const inner = html.slice(0, 200000).match(/<title[^>]{0,200}>([^<]{0,500})/i)?.[1] || '';
  return inner.replace(/&#(\d{1,7});/g, (all, n) => (Number(n) < 0x110000 ? String.fromCodePoint(Number(n)) : '')).replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (all, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[n]);
}

/** The front page of a website. docs.acme.com is a place for docs, and acme.com/#mcp names a part of the page. */
function isHomePage(address, asked = address) {
  const url = parse(address);
  if (!url || url.search || parse(asked)?.hash || DOCS_HOST.test(url.hostname)) return false;
  return /^\/(?:index\.\w{1,5}|[a-z]{2}(?:-[a-z]{2})?)?\/?$/i.test(url.pathname) && !/^(?:docs?|developers?|dev|help|support|wiki|learn|guides?|mcp)[.-]/i.test(url.hostname);
}

/** The scan removes spaces before it looks for an encoded payload, so a long plain sentence counts as one. Here it has to be one piece. */
const isReal = (item, value) => item.id !== 'opaque-payload' || typeof value !== 'string' || /[A-Za-z0-9+/]{80}/.test(value);
const fieldOf = (sub, field) => {
  const [, index, name] = String(field).match(/^tools\[(\d+)\]\.(\w+)$/) || [];
  return index ? sub.tools?.[index]?.[name] : sub[field];
};

/**
 * Scans the tool text as the server sent it. The cleaned text has lost its hidden characters and its end.
 * Read in pieces that overlap, because the patterns are slow on one long text.
 */
function scanRaw(tools) {
  const found = new Map();
  let left = SCAN_CHARS;
  for (const [index, tool] of tools.entries()) {
    for (const name of ['name', 'title', 'description']) {
      const value = typeof tool?.[name] === 'string' ? tool[name] : '';
      for (let at = 0; at < value.length; at += 1000) {
        if (left <= 0) return { findings: [...found.values()], partly: true };
        const piece = value.slice(at, at + 1200);
        left -= piece.length;
        for (const item of scanText(piece, `live tools[${index}].${name}`)) if (found.size < 20 && isReal(item, piece)) found.set(`${item.id} ${item.field}`, item);
      }
    }
  }
  return { findings: [...found.values()], partly: false };
}

async function readEndpoint(address, key, deps) {
  const asked = shown(address);
  if (/[{}]/.test(decodeURIComponentSafe(address))) return { asked, status: 'hidden' };
  const probe = async (options) => {
    let raw = null;
    try { return { ...await deps.probe(address, { ...options, onTools: (tools) => { raw = scanRaw(tools); } }), raw }; } catch (err) {
      if (!(err instanceof AddressError)) throw err;
      return { status: 'blocked', reason: err.code, tools: [] };
    }
  };
  const keep = (result) => ({
    status: result.status, reason: line(result.reason, 80), more: Boolean(result.more), tools: (result.tools || []).map((tool) => tool.name),
    server: result.server ? { name: result.server.name, version: line(result.server.version, 60), protocol: line(result.server.protocol, 40), website: result.server.website || '' } : null,
    safety: result.raw,
  });
  const first = await probe({});
  const facts = { asked, ...keep(first), final: first.url ? shown(first.url) : '', challenge: line(first.challenge, 300) };
  if (first.status === 'auth_required' && key) facts.withKey = keep(await probe({ key }));
  return facts;
}

const decodeURIComponentSafe = (value) => { try { return decodeURIComponent(value); } catch { return value; } };

/** How the README of an npm package starts it. Only shown: a stranger wrote it, and it can hold example values. */
async function readmeCommand(pkg, deps) {
  if (pkg.type !== 'npm') return null;
  const { data } = await deps.request(`https://registry.npmjs.org/${encodeURIComponent(pkg.name)}`).catch(() => ({}));
  const blocks = (typeof data?.readme === 'string' ? data.readme : '').slice(0, 100000).split(/^[ \t]{0,8}(?:```|~~~)/m).filter((unused, i) => i % 2).slice(0, 40);
  const inputs = blocks.flatMap((block) => {
    const body = block.slice(block.indexOf('\n') + 1).trim();
    return /^[{"]/.test(body) ? [body] : body.split('\n').filter((row) => row.includes(pkg.name)).slice(0, 5);
  });
  const found = inputs.slice(0, 60).map((input) => { try { return detectInput(input); } catch { return {}; } }).flatMap((item) => item.servers || item)
    .filter((item) => item.type === 'local' && item.package?.name === pkg.name && /^(?:npx|bunx|cmd)\b/.test(item.command));
  const best = found.find((item) => item.env.length) || found[0];
  return best ? { command: line(best.command, 300), env: best.env.slice(0, 10) } : null;
}

async function readPackageFacts(pkg, deps) {
  const base = { name: pkg.name, type: pkg.type };
  try {
    const found = await readPackage(deps.request, pkg);
    if (found === undefined) return { ...base, status: 'not_supported' };
    if (!found) return { ...base, status: 'missing' };
    return { ...base, status: 'read', version: found.version, description: line(found.description, 200), page: found.page, githubUrl: found.githubUrl, docsUrl: found.docsUrl, folder: found.folder || '', sign: found.sign, runs: found.runs ?? null,
      readme: await readmeCommand(pkg, deps), tools: found.tools.map((tool) => tool.name) };
  } catch {
    return { ...base, status: 'unread' }; // the registry did not answer, which says nothing about the package
  }
}

async function readRepoFacts(repo, deps) {
  const base = { name: `${repo.owner}/${repo.repo}`, url: repo.url };
  try {
    const found = await readRepo(deps.request, repo, { token: deps.token });
    if (!found) return { ...base, status: 'missing' };
    const several = found.servers.length > 1;
    return {
      ...base, status: 'read', url: found.url, stars: found.stars, archived: found.archived, servers: several ? found.servers.map((server) => line(server.name, 80)) : [],
      readme: !several && (found.found || []).includes('README'), readmeFolder: several ? '' : line(found.readmeFolder, 200), files: several ? [] : (found.found || []).filter((name) => name !== 'README'), description: several ? '' : line(found.description, 200),
      remote: found.remote?.url || '', package: found.package?.name || '', packageType: found.package?.type || '', homepage: found.docsUrl || '', tools: (found.tools || []).map((tool) => tool.name),
    };
  } catch {
    return { ...base, status: 'unread' };
  }
}

/** The website of the company behind an endpoint: https://api.acme.com/mcp leads to https://acme.com/ */
const homeOf = (endpoint) => { const domain = vendorDomain(endpoint); return domain ? `https://${domain}/` : ''; };

/**
 * Contacts the addresses of one submission.
 * @param {object} sub @param {{ changes?: object, deps?: object }} [options] deps replaces the network in tests
 */
async function collectFacts(sub, { changes = {}, deps: overrides } = {}) {
  const deps = defaults(overrides);
  const subject = subjectOf(sub, changes);
  const address = parse(subject.endpoint);
  const clues = {
    endpoint: address && address.pathname !== '/' ? withoutSlash(address) : '', name: line(sub.serverName, 80),
    repo: subject.repo ? `github.com/${subject.repo.owner}/${subject.repo.repo}` : '', package: subject.package?.name || '',
  };
  // The submitter gave the token for one server. It is not sent to an address that the reviewer typed.
  // The whole address counts: on a shared host, another path is another server.
  const sameServer = Boolean(subject.endpoint) && subject.endpoint === detectInput(text(sub.primaryUrl)).address;
  const key = sameServer ? bearerFromSubmission(sub) : null;
  const home = subject.website || homeOf(subject.endpoint) || subject.page;
  const page = (value) => (value ? readPage(value, clues, deps) : null);
  const [endpoint, pkg, repo, docsPage, homePage, codePage] = await Promise.all([
    subject.endpoint ? readEndpoint(subject.endpoint, key, deps) : null,
    subject.package ? readPackageFacts(subject.package, deps) : null,
    subject.repo ? readRepoFacts(subject.repo, deps) : null,
    page(subject.docs), page(home), page(subject.code),
  ]);
  const stored = (read) => { if (!read) return read; const { links, ...rest } = read; return rest; };
  const facts = { format: FACTS, at: new Date().toISOString(), endpoint, package: pkg, repo, docs: stored(docsPage), home: stored(homePage), code: stored(codePage), foundRepo: null, foundPackage: null, foundDocs: null };
  if (subject.website !== undefined) return facts;

  // What was not submitted, but follows from what was.
  const named = !subject.repo && !subject.code && pkg?.githubUrl ? detectInput(pkg.githubUrl) : null;
  [facts.foundRepo, facts.foundPackage] = await Promise.all([
    named?.type === 'repo' ? readRepoFacts({ ...named, folder: pkg.folder }, deps) : null,
    !subject.package && !subject.unread.package && repo?.package ? readPackageFacts({ type: repo.packageType, name: repo.package }, deps) : null,
  ]);
  if (!docsPage || pageProblem(docsPage) || judgeDocs(docsPage, subject).state !== 'verified') {
    facts.foundDocs = stored(await findDocs({ subject, clues, facts, pages: [homePage, docsPage], home }, deps));
  }
  return facts;
}

const DOCS_READS = 4; // pages in each of the two rounds

/**
 * Looks for the page with instructions: what the server, package and repository name, links on the pages we read,
 * and then the usual places. A page counts only when it passes the same test as a submitted docs link.
 */
async function findDocs({ subject, clues, facts, pages, home }, deps) {
  const domain = vendorDomain(home);
  const seen = new Set([subject.docs, home, subject.endpoint].map(parse).filter(Boolean).map(withoutSlash));
  const own = ({ url }) => { const { hostname } = parse(url) || {}; return Boolean(hostname) && ((domain && vendorDomain(url) === domain) || DOCS_HOST.test(hostname)); };
  const linked = (list) => list.filter(Boolean).flatMap((page) => page.links || []).filter(own).map((link) => ({ ...link, score: docsScore(link), from: 'a link on the website' }))
    .filter((link) => link.score > 0).sort((a, b) => b.score - a.score);
  const round = async (candidates) => {
    const next = [];
    for (const { url, from } of candidates) {
      const address = parse(url);
      if (!address || !/^https?:$/.test(address.protocol) || next.length >= DOCS_READS) continue;
      address.protocol = 'https:';
      address.hash = '';
      const safe = shown(address.href); // what is read is what is suggested, without anything that could be a key
      if (!parse(safe) || seen.has(withoutSlash(address)) || /^(?:www\.)?github\.com$/i.test(address.hostname)) continue;
      seen.add(withoutSlash(address));
      next.push({ url: safe, from });
    }
    return Promise.all(next.map(async ({ url, from }) => ({ ...await readPage(url, clues, deps), from })));
  };
  const homeTitle = pages[0]?.title;
  const best = (read) => read.filter((page) => !pageProblem(page) && judgeDocs(page, subject).state === 'verified'
      && !(page.from === 'a usual place for docs' && page.title === homeTitle) && !/\b404\b|not found/i.test(page.title)) // some sites answer every address with their homepage
    .map((page) => ({ page, score: (page.mentions.endpoint || page.mentions.package ? 20 : 0) + docsScore({ url: page.final }) })).sort((a, b) => b.score - a.score)[0]?.page;

  const first = await round([
    { url: facts.endpoint?.withKey?.server?.website || facts.endpoint?.server?.website, from: 'named by the server' },
    { url: facts.package?.docsUrl || facts.foundPackage?.docsUrl, from: 'named by the package' },
    { url: facts.repo?.homepage || facts.foundRepo?.homepage, from: 'named by the repository' }, ...linked(pages),
  ]);
  const early = best(first);
  if (early && (early.mentions.endpoint || early.mentions.package)) return early;
  const usual = domain ? [`https://${domain}/docs/mcp`, `https://docs.${domain}/mcp`, `https://${domain}/mcp`, `https://${domain}/docs`] : [];
  const second = await round([...linked(first).slice(0, 2), ...usual.map((url) => ({ url, from: 'a usual place for docs' }))]);
  return best([...first, ...second]) || null;
}

// ---------------------------------------------------------------- results

const check = (id, title, state, summary, evidence = []) => ({ id, title, state, label: STATES[state], summary, evidence: evidence.filter(Boolean) });
const NOT_YET = 'Not checked yet.';
const REASONS = {
  timeout: 'It did not answer in time.', certificate: 'Its security certificate is not valid.', network: 'The connection failed.', server_error: 'It answered with a server error.',
  private: 'The address is not public, so it was not contacted.', not_found: 'The domain name does not exist.', dns: 'The domain name could not be looked up. That can be a problem on our side.', invalid: 'This address was not contacted: only https on normal ports is.',
};

function endpointCheck(sub, subject, facts) {
  const title = 'MCP server';
  const earlier = LABELS[sub.check?.label] ? `When it was submitted (${line(sub.check.at, 10)}): ${LABELS[sub.check.label].text}` : '';
  if (subject.website !== undefined) {
    return sub.check?.label === 'scanned'
      ? check('server', title, 'verified', `Our scan of ${line(sub.check.at, 10)} found ${plural((sub.tools || []).length, 'tool')} on this website.`)
      : check('server', title, 'attention', 'This is a WebMCP website, and no scan has found tools on it. Use "Scan website again".', [earlier]);
  }
  if (subject.registryLink && subject.unread.address) return check('server', title, 'attention', 'The address is a page of npm or PyPI that names no package. It is not an MCP server.', [`Submitted: ${shown(subject.unread.address)}`, earlier]);
  if (subject.registryLink) return check('server', title, 'unknown', 'The address is a package page and not a server. People run this package themselves. We did not install or run it.', [earlier]);
  if (subject.unread.address) return check('server', title, 'unknown', 'We could not read the submitted address, so nothing was checked.', [`Submitted: ${shown(subject.unread.address)}`, earlier]);
  if (!subject.endpoint) {
    if (['http', 'sse'].includes(subject.transport)) return check('server', title, 'attention', 'It is submitted as a remote server, but without a server address.', [earlier]);
    return check('server', title, 'unknown', 'There is no server address, only a package, repository or web page. A handshake is not possible from here, and we did not install or run it.', [earlier]);
  }
  if (!facts) return check('server', title, 'unknown', NOT_YET, [earlier]);
  const { endpoint } = facts;
  const seen = endpoint.withKey?.server ? endpoint.withKey : endpoint;
  const { server } = seen;
  const moved = endpoint.final && parse(endpoint.final)?.host !== parse(endpoint.asked)?.host;
  const evidence = [
    `Asked: ${endpoint.asked}`, moved ? `Answered by another address: ${endpoint.final}` : '',
    server && `Calls itself: ${server.name || '(no name)'}${server.version ? `, version ${server.version}` : ''}`,
    server?.protocol && `MCP protocol: ${server.protocol}`, server?.website && { text: 'Website it names', url: server.website },
    /^http:/i.test(subject.endpoint) ? 'The submitted address starts with http. We asked over https.' : '', earlier,
  ];
  const who = server ? `"${server.name || 'no name'}"${server.version ? `, version ${server.version}` : ''}` : '';
  const result = (state, summary, more = []) => check('server', title, state, summary, [...evidence, ...more]);

  if (endpoint.status === 'auth_required') {
    if (endpoint.withKey?.server) return result('verified', `Needs sign-in. With the submitter's test token it completed the MCP handshake as ${who}.`, [endpoint.withKey.status === 'ok' ? '' : 'The test token did not open the tool list.']);
    const tried = endpoint.withKey ? 'The submitter\'s test token did not work.' : '';
    if (server) return result('signin', `It completed the MCP handshake as ${who}. It asks for sign-in before it lists tools.`, [tried]);
    const spec = /resource_metadata\s*=/i.test(endpoint.challenge);
    return result('signin', `It asks for sign-in, so we could not confirm that it is an MCP server.${spec ? ' Its reply follows the sign-in rules of MCP.' : ''}`, [
      endpoint.challenge ? `Sign-in reply: ${endpoint.challenge}` : 'The reply says nothing about MCP. Any protected address can answer like this.', tried,
    ]);
  }
  if (endpoint.status === 'ok' || endpoint.status === 'error') {
    return moved && vendorDomain(endpoint.final) !== vendorDomain(endpoint.asked)
      ? result('attention', `It completed the MCP handshake as ${who}, but the answer came from another domain: ${parse(endpoint.final).host}.`)
      : result('verified', `It completed the MCP handshake as ${who}.`);
  }
  if (endpoint.status === 'sse') return result('unknown', 'It opens an event stream, as older MCP servers do. We do not test that older kind, so this is not confirmed.');
  if (endpoint.status === 'hidden') return result('unknown', 'The address held a private key that was removed, so it was not contacted.');
  if (endpoint.status === 'not_mcp') {
    const code = endpoint.reason.match(/^http_(\d+)$/)?.[1];
    if (['403', '429'].includes(code)) return result('unknown', `The address refused our automatic visit (HTTP ${code}), so this is not confirmed.`);
    return result('failed', `The address answers, but not as an MCP server${code && code !== '200' ? ` (HTTP ${code})` : ': it is a web page or another service'}.`);
  }
  return result(endpoint.reason === 'dns' || endpoint.reason === 'invalid' ? 'unknown' : 'failed', REASONS[endpoint.reason] || 'It gave no usable answer.');
}

function toolsCheck(sub, subject, facts) {
  const title = 'Tools';
  const given = (Array.isArray(sub.tools) ? sub.tools : []).map((tool) => tool?.name).filter(Boolean);
  const list = given.length ? `Submitted: ${names(given)}` : '';
  const result = (state, summary, evidence = []) => check('tools', title, state, summary, [list, ...evidence]);
  if (subject.website !== undefined) return given.length ? result('verified', `${plural(given.length, 'tool')}, read by our scan.`) : result('attention', 'There are no tools to publish yet.');
  const endpoint = facts?.endpoint;
  const live = endpoint?.status === 'ok' ? endpoint : endpoint?.withKey?.status === 'ok' ? endpoint.withKey : null;
  if (live) {
    const missing = given.filter((name) => !live.tools.includes(name));
    const extra = live.tools.filter((name) => !given.includes(name));
    const liveList = live.tools.length ? `Live: ${names(live.tools)}${live.more ? ' (the list goes on)' : ''}` : '';
    if (!live.tools.length) return result('attention', given.length ? `The server lists no tools, but ${plural(given.length, 'tool')} ${given.length === 1 ? 'was' : 'were'} submitted.` : 'The server lists no tools.');
    if (live.more && !missing.length && !extra.length) return result('unknown', `The submitted tools match the first ${live.tools.length} of the live server, but its list goes on.`, [liveList]);
    if (sameTools(sub.tools, live.tools.map((name) => ({ name })))) return result('verified', `The ${plural(given.length, 'submitted tool')} ${given.length === 1 ? 'is' : 'are'} the same as on the live server.`);
    if (!given.length) return result('attention', `No tools were submitted. The live server lists ${live.tools.length}: use "Refresh tools from live endpoint".`, [liveList]);
    if (live.more) return result('unknown', 'The live list is too long to compare fully.', [liveList]);
    return result('attention', `The submitted tools differ from the live server: ${[missing.length && `${missing.length} not on the server`, extra.length && `${extra.length} not submitted`].filter(Boolean).join(', ')}.`, [
      missing.length ? `Not on the live server: ${names(missing)}` : '', extra.length ? `Only on the live server: ${names(extra)}` : '',
    ]);
  }
  if (!given.length) return result('attention', 'No tools were submitted, and we could not read any.');
  if (endpoint && (endpoint.status === 'error' || (endpoint.withKey?.server && endpoint.withKey.status !== 'ok'))) {
    return result('unknown', `The server answered, but we could not read its tool list. The ${plural(given.length, 'tool')} here ${given.length === 1 ? 'is' : 'are'} only what the submitter gave.`);
  }
  const source = [facts?.repo, facts?.package].find((item) => item?.tools?.length);
  const inSource = source ? given.filter((name) => source.tools.includes(name)).length : 0;
  return result('claimed', `${plural(given.length, 'tool')}, as the submitter gave them. ${facts ? 'They could not be compared with a running server.' : NOT_YET}`, [
    source ? `${inSource} of ${given.length} are named in the README of ${source.name}.` : '',
  ]);
}

/** @returns {{ state: string, summary: string }|null} null: the page opens */
function pageProblem(page) {
  if (page.error === 'TIMEOUT') return { state: 'unknown', summary: 'It did not answer in time. Open it yourself.' };
  if (page.error === 'REDIRECTS') return { state: 'failed', summary: 'It redirects too often.' };
  if (REASONS[page.error]) return { state: ['dns', 'invalid'].includes(page.error) ? 'unknown' : 'failed', summary: REASONS[page.error] };
  if (page.error) return { state: 'failed', summary: 'The connection failed.' };
  if (page.status >= 200 && page.status < 300) return null;
  if ([404, 410].includes(page.status)) return { state: 'failed', summary: `The page does not exist (HTTP ${page.status}).` };
  if (page.status >= 500) return { state: 'failed', summary: `The site answered with an error (HTTP ${page.status}).` };
  return { state: 'unknown', summary: `The site refused our automatic visit or asks for a login (HTTP ${page.status}). Open it yourself.` };
}

const called = (page) => (page.title ? `"${page.title}"` : 'a page without a title');
const pageLinks = (page) => [{ text: 'Link', url: page.asked }, page.final && page.final !== page.asked ? { text: 'Ends at', url: page.final } : null];

function relation(page, subject) {
  const domain = vendorDomain(page.final || page.asked);
  return [
    domain && domain === vendorDomain(subject.endpoint) ? 'Same domain as the server.' : '',
    page.mentions.endpoint ? 'Shows the server address.' : '', page.mentions.repo ? 'Links to or names the repository.' : '',
    page.mentions.package ? 'Names the package.' : '', page.mentions.mcp ? 'Mentions MCP.' : '',
  ].filter(Boolean);
}

/** What an opened page is worth as a docs link. */
function judgeDocs(page, subject) {
  const { mentions } = page;
  if (page.homePage) return { state: 'attention', summary: mentions.endpoint ? `This is the homepage, ${called(page)}. It does show the server address.` : `This is only the homepage, ${called(page)}, not connection instructions.` };
  if (mentions.endpoint || mentions.package) return { state: 'verified', summary: `Opens ${called(page)}, which mentions ${mentions.endpoint ? 'the server address' : 'the package'}.` };
  const domain = vendorDomain(page.final || page.asked);
  const own = (domain && domain === vendorDomain(subject.endpoint)) || mentions.repo || mentions.name;
  if (mentions.mcp && own) return { state: 'verified', summary: `Opens ${called(page)}, which mentions MCP and belongs to or names this server.` };
  if (mentions.mcp) return { state: 'attention', summary: `Opens ${called(page)}. It mentions MCP, but nothing that points to this server.` };
  return { state: 'attention', summary: `Opens ${called(page)}, but we saw nothing about MCP or this server on it. Some pages load their text later, so have a look.` };
}

function docsCheck(subject, facts) {
  const title = 'Docs link';
  if (!subject.docs) return subject.website !== undefined || subject.repo || subject.code || subject.unread.repository ? null : check('docs', title, 'attention', 'No docs link and no repository was given.');
  if (!facts) return check('docs', title, 'unknown', NOT_YET);
  const page = facts.docs;
  const problem = pageProblem(page);
  if (problem) return check('docs', title, problem.state, problem.summary, pageLinks(page));
  const related = relation(page, subject);
  const { state, summary } = judgeDocs(page, subject);
  return check('docs', title, state, summary, [...pageLinks(page), ...(related.length ? related : ['We saw no connection with this server.'])]);
}

function homeCheck(subject, facts) {
  const title = 'Website';
  const home = subject.website || homeOf(subject.endpoint) || subject.page;
  if (!home) return null;
  if (!facts) return check('website', title, 'unknown', NOT_YET);
  const page = facts.home;
  const guessed = !subject.website && !subject.page ? 'We took this address from the domain of the server.' : '';
  const problem = pageProblem(page);
  // Nobody submitted this address, so a problem with it is something to look at and not a failure.
  if (problem) return check('website', title, guessed && problem.state === 'failed' ? 'attention' : problem.state, `${parse(home)?.host}: ${problem.summary}`, [guessed, ...pageLinks(page)]);
  return check('website', title, 'verified', `${parse(home)?.host} opens ${called(page)}.`, [guessed, ...pageLinks(page), page.mentions.name ? 'Names this server.' : 'We did not see the name of this server on it.', page.mentions.mcp ? 'Mentions MCP.' : '']);
}

/** What in a repository points to this submission */
function repoRelations(subject, repo) {
  const server = subject.endpoint;
  const sameHost = (value) => Boolean(value && server) && vendorDomain(value) === vendorDomain(server);
  return [
    repo.remote && server && parse(repo.remote) && parse(server) && withoutSlash(parse(repo.remote)) === withoutSlash(parse(server)) ? 'Its server.json names the same server address.' : '',
    sameHost(repo.homepage) ? 'Its homepage is on the same domain as the server.' : '', subject.package && repo.package === subject.package.name ? 'It is the source of the submitted package.' : '',
  ].filter(Boolean);
}

function repoCheck(subject, facts) {
  const title = 'Repository';
  if (subject.unread?.repository) return check('repository', title, 'unknown', 'This is not the address of a repository, so nothing was checked.', [`Submitted: ${shown(subject.unread.repository)}`]);
  if (!subject.repo && !subject.code) {
    const other = facts?.foundRepo;
    if (!other) return null;
    const named = [{ text: other.name, url: other.url }];
    if (other.status === 'missing') return check('repository', title, 'attention', 'Not submitted. The package names a repository that is not public on GitHub.', named);
    if (other.status === 'unread') return check('repository', title, 'unknown', 'Not submitted. The package names one, but GitHub did not answer or its limit was reached. Try again later.', named);
    const both = other.package === subject.package?.name;
    return check('repository', title, both ? 'verified' : 'claimed', `Not submitted. The package names this public repository${both ? ', and the repository names the package' : ', but we did not see the package in it'}.`, [{ text: other.name, url: other.url }, plural(other.stars, 'star'), other.archived ? 'It is archived: no longer maintained.' : '']);
  }
  if (!facts) return check('repository', title, 'unknown', NOT_YET);
  if (!subject.repo) {
    const problem = pageProblem(facts.code);
    return check('repository', title, problem?.state || 'claimed', problem?.summary || `Opens ${called(facts.code)}. We can only read repositories on GitHub.`, pageLinks(facts.code));
  }
  const { repo } = facts;
  const link = { text: repo.name, url: repo.url };
  if (repo.status === 'missing') return check('repository', title, 'failed', 'GitHub has no public repository at this address.', [link]);
  if (repo.status === 'unread') return check('repository', title, 'unknown', 'GitHub did not answer, or its limit was reached. Try again later.', [link]);
  const server = subject.endpoint;
  const related = repoRelations(subject, repo);
  const evidence = [link, `${plural(repo.stars, 'star')}${repo.description ? `. "${repo.description}"` : ''}`, ...related, server && !related.length ? 'Nothing in it names the domain of the server.' : ''];
  const result = (state, summary) => check('repository', title, state, summary, evidence);
  if (repo.archived) return result('attention', 'The repository is public, but archived: it is no longer maintained.');
  if (repo.servers.length) return result('attention', `The repository holds ${repo.servers.length} MCP servers. Check which one this is: ${names(repo.servers)}.`);
  if (repo.files.length) return result('verified', `Public, with the files of an MCP server: ${repo.files.join(', ')}.`);
  return result('attention', 'Public, but we found no file that says it is an MCP server.');
}

function packageCheck(subject, facts) {
  const title = 'Package';
  if (subject.unread?.package) return check('package', title, 'unknown', 'We could not tell which public package the install command uses, so nothing was checked.', [`Submitted: ${line(subject.unread.package, 300)}`]);
  if (!subject.package) return null;
  if (!facts) return check('package', title, 'unknown', NOT_YET);
  const pkg = facts.package;
  const where = { npm: 'npm', pypi: 'PyPI' }[pkg.type];
  if (pkg.status === 'not_supported') return check('package', title, 'unknown', `${pkg.name} is a container image. We do not look those up.`);
  if (pkg.status === 'missing') return check('package', title, 'failed', `${where} has no public package called ${pkg.name}.`);
  if (pkg.status === 'unread') return check('package', title, 'unknown', `${where} did not answer. Try again later.`);
  const evidence = [{ text: `${pkg.name} on ${where}`, url: pkg.page }, pkg.description && `"${pkg.description}"`, pkg.githubUrl && { text: 'Repository it names', url: pkg.githubUrl },
    pkg.runs === false && 'It has no command that npx can start.', pkg.readme && `Its README starts it with: ${pkg.readme.command}`, pkg.readme?.env.length ? `Settings in its README: ${pkg.readme.env.join(', ')}` : ''];
  const other = subject.repo && pkg.githubUrl && pkg.githubUrl.toLowerCase() !== subject.repo.url.toLowerCase();
  if (other) return check('package', title, 'attention', `${pkg.name} ${pkg.version} exists, but names another repository than the submitted one.`, evidence);
  return pkg.sign
    ? check('package', title, 'verified', `${pkg.name} ${pkg.version} is on ${where} and ${pkg.sign}.`, evidence)
    : check('package', title, 'attention', `${pkg.name} ${pkg.version} is on ${where}, but nothing in its details says that it is an MCP server.`, evidence);
}

const sameUrl = (a, b) => Boolean(a && b) && a.toLowerCase() === b.toLowerCase();

/**
 * Values for the form. `fill`: it is missing in the submission and both sides agree, so the page may put it in the empty field.
 * Everything else waits for a click. Nothing here is saved before the reviewer publishes.
 */
function suggestionsFor(subject, facts) {
  if (!facts || subject.website !== undefined) return [];
  const out = [];
  const add = (field, title, value, why, fill) => out.push({ field, title, value, why, fill: Boolean(fill) });
  const repo = facts.repo || facts.foundRepo;
  const pkg = facts.package || facts.foundPackage;
  const repoRead = repo?.status === 'read';
  // Anyone can name a well-known repository or package. They belong together when each names the other.
  const agree = repoRead && pkg?.status === 'read' && repo.package === pkg.name && sameUrl(pkg.githubUrl, repo.url);

  const apart = repoRead && subject.endpoint && !repoRelations(subject, repo).length ? ' Nothing in this repository names the domain of the server.' : '';

  if (repoRead && !subject.given.github) add('githubUrl', 'GitHub URL', repo.url, facts.repo ? 'It was submitted as the address.' : `The package names it${agree ? ', and it names the package' : '. We did not see the package in it'}.`, facts.repo || agree);
  if (repoRead) add('stars', 'GitHub stars', String(repo.stars), `Counted by GitHub for ${repo.name}.${apart}`, facts.repo || agree);

  const trusted = facts.package || agree;
  const usable = pkg?.status === 'read' && ['npm', 'pypi'].includes(pkg.type) && pkg.runs !== false;
  const sure = usable && trusted && pkg.runs === true && !(facts.foundPackage && apart);
  if (usable && !subject.given.command) {
    const where = pkg.type === 'npm' ? `npm has ${pkg.name} ${pkg.version}${pkg.sign ? `, which ${pkg.sign}` : ''}.` : `PyPI has ${pkg.name} ${pkg.version}. We could not see whether uvx can start it.`;
    add('installCommand', 'Install command', packageServer({ type: pkg.type, name: pkg.name }).command, `${where}${facts.package ? '' : agree ? '' : ' The repository names it, but the package does not name the repository.'}${pkg.readme ? ` Its README uses: ${pkg.readme.command}` : ''}`, sure);
  }
  if (subject.registryLink && usable) {
    if (subject.transport !== 'stdio') add('transport', 'Transport', 'stdio', 'People run a package themselves.', sure);
    add('endpoint', 'MCP endpoint', '', 'A package page is not a server address.', sure);
  }

  const page = facts.foundDocs;
  if (page && !pageProblem(page) && judgeDocs(page, subject).state === 'verified') add('docsUrl', 'Docs link', page.whole ? page.final : page.asked, `Found as ${page.from}. ${judgeDocs(page, subject).summary}`, !subject.docs && aboutThis(page));
  else if (repoRead && repo.readme && repo.files.length && (facts.repo || agree) && !docsFine(subject, facts)) {
    add('docsUrl', 'Docs link', `${repo.url}${repo.readmeFolder ? `/tree/HEAD/${repo.readmeFolder.split('/').map(encodeURIComponent).join('/')}` : ''}#readme`, `The README of the repository. We found no better page.${apart}`, !subject.docs && !apart);
  }
  return out;
}

/** Sure enough to fill in: it shows this server or package, or its address is the MCP page itself and not an article about MCP servers.
 * An address that we guessed is never sure by itself: some sites answer everything. */
const aboutThis = (page) => page.mentions.endpoint || page.mentions.package
  || (page.from !== 'a usual place for docs' && /\/(?:mcp|mcp-server|model-context-protocol)(?:\.html?)?\/?$/i.test(parse(page.final || page.asked)?.pathname || ''));

const docsFine = (subject, facts) => Boolean(facts.docs) && !pageProblem(facts.docs) && judgeDocs(facts.docs, subject).state === 'verified';

function duplicatesCheck(sub, subject, deps) {
  const title = 'Already listed';
  const found = new Map();
  const add = (by, listings) => { for (const item of listings) if (item.slug !== sub.approvedSlug && !found.has(item.slug)) found.set(item.slug, { by, ...item }); };
  if (subject.website !== undefined) {
    const host = parse(subject.website)?.hostname.replace(/^www\./, '');
    const site = host && deps.findSite(host);
    if (site) add('website', [{ slug: site.host, name: line(site.name || site.host, 120), url: `/webmcp/sites/${encodeURIComponent(site.host)}` }]);
  } else {
    for (const query of [{ url: subject.endpoint }, { package: subject.package }, { githubUrl: subject.repo?.url }]) {
      const { by, listings } = findExisting(query, deps);
      add(by, listings);
    }
    const { matchedBy, servers } = deps.findListings(text(sub.serverName, 200));
    if (matchedBy === 'name') add('name', servers.map((server) => ({ slug: server.slug, name: line(server.name, 120), url: `/mcp/${encodeURIComponent(server.slug)}` })));
  }
  const all = [...found.values()];
  if (!all.length) return check('duplicates', title, 'clear', `No listing has the same ${subject.website !== undefined ? 'website' : 'address, package, repository or name'}.`);
  const kinds = [...new Set(all.map((item) => item.by))].join(' or ');
  return check('duplicates', title, 'attention', `${plural(all.length, 'listing')} with the same ${kinds}.`, all.slice(0, 8).map((item) => ({ text: `${item.name} (same ${item.by})`, url: item.url })));
}

function textCheck(sub, facts) {
  const stored = Array.isArray(sub.sourceSafety?.findings) ? sub.sourceSafety.findings.filter(Boolean) : scanListingText({ description: sub.description, setupInstructions: sub.setupInstructions, additionalNotes: sub.additionalNotes, tools: sub.tools }).findings;
  const endpoint = facts?.endpoint;
  const scanned = endpoint?.withKey?.safety || endpoint?.safety || null;
  const live = scanned?.findings || [];
  const all = [...stored.filter((item) => isReal(item, fieldOf(sub, item.field))), ...live];
  const title = 'Suspicious text';
  if (!all.length && scanned?.partly) return check('text', title, 'unknown', 'Nothing found so far, but the tool text of the live server is too long to scan fully.');
  if (!all.length) return check('text', title, 'clear', `No hidden characters or instructions to AI models in the submitted text${scanned ? ' or in the tool list of the live server' : ''}. ${endpoint && !scanned ? 'The text of the live server could not be read. ' : ''}This does not say that the server is safe.`);
  const high = all.filter((item) => item.severity === 'high').length;
  const result = check('text', title, 'attention', `${plural(all.length, 'finding')}${high ? `, ${high} serious` : ''}.`, all.slice(0, 8).map((item) => `${line(item.title, 120)} (${line(item.field, 60)}): ${line(item.excerpt, 120)}`));
  return { ...result, high }; // the page asks once more before it publishes serious findings
}

/**
 * @param {object} sub the stored submission @param {{ facts?: object|null, changes?: object, deps?: object }} [options]
 * @returns {{ status: string, label: string, reasons: string[], checkedAt: string|null, checks: object[] }}
 */
function assess(sub, { facts: given = sub.reviewFacts, changes = {}, deps: overrides } = {}) {
  const deps = defaults(overrides);
  const facts = given?.format === FACTS ? given : null;
  const subject = subjectOf(sub, changes);
  const checks = [
    endpointCheck(sub, subject, facts), toolsCheck(sub, subject, facts), packageCheck(subject, facts), repoCheck(subject, facts),
    docsCheck(subject, facts), homeCheck(subject, facts), duplicatesCheck(sub, subject, deps), textCheck(sub, facts),
  ].filter(Boolean);
  const local = subject.website === undefined && !subject.endpoint;
  const expected = (item) => local && item.id === 'server' && (subject.package || subject.repo || subject.code); // a local server can never be asked
  const open = checks.filter((item) => ['failed', 'attention'].includes(item.state) || (item.state === 'unknown' && !expected(item)));
  const status = !facts ? 'unchecked'
    : open.some((item) => item.state === 'failed') ? 'failed'
      : open.length ? 'attention'
        : checks[0].state === 'signin' ? 'signin'
          : local ? 'local'
            : checks[0].state === 'verified' && checks[1].state === 'verified' ? 'ready' : 'attention'; // only what we saw ourselves can pass
  const reasons = facts ? open.sort((a, b) => (b.state === 'failed') - (a.state === 'failed')) : checks.filter((item) => ['failed', 'attention'].includes(item.state));
  if (status !== 'signin' && checks[0].state === 'signin') reasons.push(checks[0]);
  return { status, label: STATUSES[status], reasons: reasons.map((item) => `${item.title}: ${item.label.toLowerCase()}`), checkedAt: facts?.at || null, checks, suggestions: suggestionsFor(subject, facts) };
}

module.exports = { collectFacts, assess, realChanges, subjectOf, isHomePage, visibleText, linksOf, STATES, STATUSES };
