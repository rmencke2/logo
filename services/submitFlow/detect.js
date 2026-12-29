'use strict';

/**
 * Says what an owner pasted: a remote server, a local server, a GitHub repository, a website or nothing we know.
 * Text goes in and a description comes out. Nothing is run and nothing is fetched here.
 */

const { stripUrl, stripText, stripArgs, joinArgs, words, looksRandom } = require('./secrets');

const MAX_INPUT = 20000;
const MAX_SERVERS = 30;

const NPM_NAME = /^(?:@[a-z\d~-][\w.~-]*\/)?[a-z\d~-][\w.~-]*$/i;
const PYPI_NAME = /^[a-z\d](?:[\w.-]*[a-z\d])?$/i;
const RUNNERS = /^(?:npx|bunx|pnpx|pnpm|yarn|npm|bun|uvx|uv|pipx|pip3?|python3?|py|node|deno|docker|podman|go|cargo|dotnet|java|ruby|php|bash|sh|cmd|powershell|env)(?:\.(?:cmd|exe))?$/i;
const TAKES_VALUE = /^(?:-p|--package|--from|--with|--python|--registry|--index-url|--directory|--cwd|-C)$/;
const URL_FIELDS = ['url', 'serverUrl', 'server_url', 'httpUrl', 'endpoint'];

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const clean = (value, max = 120) => stripText(value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

/** name and version of an npm or PyPI requirement */
function packageOf(type, raw) {
  let text = String(raw || '').trim();
  if (type === 'npm') {
    text = text.replace(/^npm:/, '');
    const at = text.lastIndexOf('@');
    const [name, version] = at > 0 ? [text.slice(0, at), text.slice(at + 1)] : [text, ''];
    return NPM_NAME.test(name) && name.length <= 214 && !name.startsWith('.') ? { type, name: name.toLowerCase(), version: /^\d[\w.+-]*$/.test(version) ? version : null } : null;
  }
  const [, name, version] = text.match(/^([\w.-]+)(?:\[[\w,.-]*\])?(?:[=@~<>!]=?=?\s*v?([\w.+-]*))?$/) || [];
  return name && PYPI_NAME.test(name) && name.length <= 200 ? { type: 'pypi', name: name.toLowerCase().replace(/[-_.]+/g, '-'), version: /^\d[\w.+-]*$/.test(version || '') ? version : null } : null;
}

/** First word that is not a flag, with the value of -p, --package or --from first. */
function target(args) {
  let named = null;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    const inline = arg.match(/^--(?:package|from)=(.+)$/);
    if (inline) { named ||= inline[1]; continue; }
    if (/^(?:-p|--package|--from)$/.test(arg)) { named ||= args[i + 1]; i += 1; continue; }
    if (TAKES_VALUE.test(arg)) { i += 1; continue; }
    if (arg.startsWith('-')) continue;
    return named || arg;
  }
  return named;
}

const DOCKER_FLAG = /^(?:-e|--env|-v|--volume|-p|--publish|--name|--network|--net|--mount|-w|--workdir|-u|--user|--entrypoint|--env-file|--platform|-l|--label|-m|--memory|--add-host|-h|--hostname)$/;

/** The public package behind a command, or null. */
function commandPackage(argv) {
  let args = argv.filter((arg, i) => !(i === argv.findIndex((a) => !/^\w+=/.test(a)) && arg === 'env'));
  while (args.length && /^[A-Za-z_]\w*=/.test(args[0])) args = args.slice(1);
  if (/^cmd(?:\.exe)?$/i.test(args[0] || '') && /^\/c$/i.test(args[1] || '')) args = args.slice(2);
  const program = String(args[0] || '').split(/[\\/]/).pop().replace(/\.(?:cmd|exe)$/i, '').toLowerCase();
  const rest = args.slice(1);
  const after = (...verbs) => (verbs.includes(rest[0]) ? target(rest.slice(1)) : null);
  if (['npx', 'bunx', 'pnpx'].includes(program)) return packageOf('npm', target(rest));
  if (program === 'npm') return packageOf('npm', after('exec', 'x', 'install', 'i', 'add'));
  if (['pnpm', 'yarn'].includes(program)) return packageOf('npm', after('dlx', 'add', 'exec'));
  if (program === 'bun') return packageOf('npm', after('x', 'add', 'install'));
  if (program === 'uvx') return packageOf('pypi', target(rest));
  if (program === 'uv') return packageOf('pypi', rest[0] === 'tool' && /^(?:run|install)$/.test(rest[1]) ? target(rest.slice(2)) : rest[0] === 'pip' && rest[1] === 'install' ? target(rest.slice(2)) : null);
  if (program === 'pipx') return packageOf('pypi', after('run', 'install'));
  if (/^pip3?$/.test(program)) return packageOf('pypi', after('install'));
  if (['docker', 'podman'].includes(program)) {
    for (let i = rest[0] === 'run' ? 1 : rest.length; i < rest.length; i += 1) {
      if (DOCKER_FLAG.test(rest[i])) { i += 1; continue; }
      if (rest[i].startsWith('-')) continue;
      return /^[a-z\d][\w.-]*(?:[/:][\w.-]+)*(?:@sha256:[\da-f]{64})?$/i.test(rest[i]) ? { type: 'oci', name: rest[i], version: null } : null;
    }
  }
  return null;
}

/** @param {string[]} argv @param {{ name?: string, env?: string[] }} [extra] */
function localServer(argv, { name = '', env = [] } = {}) {
  const pkg = commandPackage(argv);
  // The words that name the package. A strange version could be something else, so only the name stays.
  const known = new Map(pkg ? argv.flatMap((arg) => [arg, arg.replace(/^--(?:package|from)=/, '')]).filter((word) => !word.startsWith('-') && (pkg.type === 'oci' ? word === pkg.name : packageOf(pkg.type, word)?.name === pkg.name))
    .map((word) => [word, pkg.type === 'oci' || packageOf(pkg.type, word).version || /@(?:latest|next|beta)$/.test(word) ? word : pkg.name]) : []);
  const clean_ = stripArgs(argv, known);
  // The name of the package was read from the pasted words, so it gets the same treatment.
  const safePackage = pkg && stripText(pkg.name) === pkg.name && !pkg.name.split('/').some(looksRandom) ? pkg : null;
  return {
    type: 'local', name: clean(name), command: joinArgs(clean_.args).slice(0, 500), package: safePackage,
    env: [...new Set([...env, ...clean_.env])].filter((key) => /^[A-Za-z_]\w{0,80}$/.test(key)).slice(0, 20), removed: clean_.removed || env.length > 0,
  };
}

function githubRepo(url) {
  const [owner, rawRepo, kind, , ...path] = url.pathname.split('/').filter(Boolean);
  const repo = String(rawRepo || '').replace(/\.git$/i, '');
  if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(owner || '') || !/^[\w.-]{1,100}$/.test(repo) || /^\.+$/.test(repo)) return null;
  if (/^(?:orgs|settings|marketplace|topics|sponsors|features|search|login)$/i.test(owner)) return null;
  const folder = ['tree', 'blob'].includes(kind) ? path.map((part) => { try { return decodeURIComponent(part); } catch { return part; } }).join('/').replace(/\/?[^/]+\.(?:md|json|toml)$/i, '') : '';
  return { type: 'repo', owner, repo, folder: /^[\w./ @-]*$/.test(folder) && !folder.includes('..') ? folder.slice(0, 200) : '', url: `https://github.com/${owner}/${repo}`, removed: false };
}

/** @param {string} raw with http or https */
function fromUrl(raw, name = '') {
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (!/^https?:$/.test(url.protocol)) return null;
  const host = url.hostname.toLowerCase();
  if (/^(?:www\.)?github\.com$/.test(host)) return githubRepo(url) || { type: 'unknown', removed: false };
  const npm = /^(?:www\.)?npmjs\.com$/.test(host) && url.pathname.match(/^\/package\/((?:@[^/]+\/)?[^/]+)/);
  if (npm) { const pkg = packageOf('npm', decodeURIComponent(npm[1])); if (pkg) return packageServer(pkg); }
  const pypi = /^(?:www\.)?pypi\.org$/.test(host) && url.pathname.match(/^\/project\/([^/]+)/);
  if (pypi) { const pkg = packageOf('pypi', pypi[1]); if (pkg) return packageServer(pkg); }
  const safe = stripUrl(url.href);
  return { type: 'url', name: clean(name), address: url.href, url: safe.url, removed: safe.removed, upgraded: url.protocol === 'http:' };
}

function packageServer(pkg) {
  const command = pkg.type === 'npm' ? `npx -y ${pkg.name}` : pkg.type === 'pypi' ? `uvx ${pkg.name}` : `docker run -i --rm ${pkg.name}`;
  return { type: 'local', name: '', command, package: pkg, env: [], removed: false };
}

/** One entry of an mcp.json */
function fromEntry(name, entry) {
  if (!isObject(entry)) return null;
  const address = URL_FIELDS.map((field) => entry[field]).find((value) => typeof value === 'string' && value);
  if (address) {
    const found = fromUrl(address, name);
    if (!found) return null;
    const headers = isObject(entry.headers) && Object.keys(entry.headers).length > 0;
    return { ...found, name: clean(name), removed: found.removed || headers };
  }
  if (typeof entry.command !== 'string' || !entry.command.trim()) return null;
  const args = Array.isArray(entry.args) ? entry.args.filter((arg) => ['string', 'number'].includes(typeof arg)).map(String).slice(0, 60) : words(entry.args);
  return localServer([...words(entry.command), ...args], { name, env: isObject(entry.env) ? Object.keys(entry.env) : [] });
}

function parseJson(text) {
  // People also copy the inside of the object, a trailing comma or comments.
  const relaxed = text.replace(/^[ \t]{0,200}\/\/.*$/gm, '').replace(/,(\s{0,200}[}\]])/g, '$1');
  for (const candidate of [text, relaxed, `{${relaxed.trim().replace(/,$/, '')}}`]) {
    try { const value = JSON.parse(candidate); if (isObject(value)) return value; } catch { /* try the next one */ }
  }
  return null;
}

function fromJson(text) {
  const root = parseJson(text);
  if (!root) return null;
  const group = [root.mcpServers, root.servers, root.context_servers, root.mcp?.servers].find(isObject);
  const entries = group ? Object.entries(group) : fromEntry('', root) ? [['', root]] : Object.entries(root);
  return entries.slice(0, MAX_SERVERS).map(([name, entry]) => fromEntry(name, entry)).filter(Boolean);
}

/** claude mcp add [flags] name url | claude mcp add [flags] name [--] command */
function fromAddCommand(argv) {
  const rest = argv.slice(3);
  const env = [];
  const plain = [];
  let header = false;
  let i = 0;
  for (; i < rest.length; i += 1) {
    if (rest[i] === '--') { i += 1; break; }
    if (/^(?:-e|--env)$/.test(rest[i])) { env.push(String(rest[i + 1] || '').split('=')[0]); i += 1; continue; }
    if (/^(?:-H|--header)$/i.test(rest[i])) { header = true; i += 1; continue; }
    if (/^(?:-t|--transport|-s|--scope)$/.test(rest[i])) { i += 1; continue; }
    if (rest[i].startsWith('-') && plain.length < 2) continue;
    plain.push(rest[i]);
  }
  const [name = '', ...first] = plain;
  const command = [...first, ...rest.slice(i)];
  if (/^https?:\/\//i.test(command[0] || '')) { const found = fromUrl(command[0], name); return found && { ...found, removed: found.removed || header }; }
  return command.length ? localServer(command, { name, env }) : null;
}

/**
 * @param {unknown} raw
 * @returns {{ type: 'url'|'local'|'repo'|'several'|'unknown', shown: string, removed: boolean, servers?: object[] }}
 *   shown is safe to save and to show back. `address` can hold a key: use it for the check only.
 */
function detectInput(raw) {
  const text = (typeof raw === 'string' ? raw : '').slice(0, MAX_INPUT).replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim()
    .replace(/^```\w{0,20}|```$/g, '').trim().replace(/^\$\s+/, '').trim();
  const unknown = { type: 'unknown', shown: '', removed: false };
  if (!text) return unknown;
  const done = (found, shown) => (found ? { ...found, shown: String(shown || found.url || found.command || '').slice(0, 300) } : unknown);

  if (/^\{/.test(text) || /^"[^"]+"\s*:\s*\{/.test(text)) {
    const servers = fromJson(text) || [];
    if (!servers.length) return { ...unknown, shown: 'JSON' };
    if (servers.length === 1) return done(servers[0]);
    return { type: 'several', servers: servers.map((server) => ({ ...server, shown: server.url || server.command })), shown: `mcp.json with ${servers.length} servers`, removed: servers.some((server) => server.removed) };
  }

  const line = text.replace(/\\\r?\n/g, ' ');
  const argv = words(line);
  if (/^(?:claude|codex|gemini)$/.test(argv[0]) && argv[1] === 'mcp' && argv[2] === 'add') return done(fromAddCommand(argv));
  const program = argv.find((arg) => !/^[A-Za-z_]\w*=/.test(arg)) || '';
  if (argv.length > 1 && RUNNERS.test(program.split(/[\\/]/).pop())) return done(localServer(argv));
  if (/\s/.test(line)) return unknown;

  const address = line.replace(/^git\+/i, '').replace(/^<|>$/g, '');
  const ssh = address.match(/^(?:ssh:\/\/)?git@github\.com[:/](.+)$/i);
  if (ssh) return done(fromUrl(`https://github.com/${ssh[1]}`));
  if (/^https?:\/\//i.test(address)) return done(fromUrl(address));
  if (/^[a-z][\w+.-]*:\/\//i.test(address)) return unknown;
  if (/^@[\w.~-]+\/[\w.~-]+(?:@[\w.^~-]+)?$/.test(address)) { const pkg = packageOf('npm', address); return done(pkg && packageServer(pkg)); }
  if (/^(?:localhost|\[[\da-f:]+\]|[\w-]+(?:\.[\w-]+)+)(?::\d+)?(?:[/?#]|$)/i.test(address)) return done(fromUrl(`https://${address}`));
  if (/^[a-z\d](?:[a-z\d-]*[a-z\d])?\/[\w.-]+$/i.test(address)) return done(fromUrl(`https://github.com/${address}`));
  // One word such as mcp-server-notes. Whether it exists is asked later, on npm and then on PyPI.
  const pkg = /[-_]|mcp/i.test(address) && !looksRandom(address) ? packageOf('npm', address) : null;
  return pkg ? { ...done(packageServer(pkg)), guessed: true } : unknown;
}

module.exports = { detectInput, commandPackage, packageOf, packageServer, MAX_INPUT };
