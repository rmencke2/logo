'use strict';

/** Reads public facts about a package or repository. Files are read as text. Nothing is installed or run. */

const { packageServer } = require('./detect');
const { stripUrl, stripText } = require('./secrets');
const { line, toolsInReadme, readmeSummary } = require('./text');

const enc = encodeURIComponent;
const MAX_SERVERS = 12;
const MAX_READS = 14;
const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const asHttps = (value) => (/^https:\/\//i.test(value || '') && String(value).length < 500 ? stripUrl(value).url : '');

function githubUrl(raw) {
  const text = String((isObject(raw) ? raw.url : raw) || '').replace(/^github:/i, 'https://github.com/');
  const [, owner, repo] = text.match(/github\.com[/:]([a-z\d-]{1,39})\/([\w.-]{1,100}?)(?:\.git)?(?:[/#?]|$)/i) || [];
  return owner ? `https://github.com/${owner}/${repo}` : '';
}

/** "@acme/notes-mcp" becomes "Notes MCP" */
function niceName(raw) {
  const base = line(raw, 120).replace(/^@[^/]+\//, '').split('/').pop();
  if (/\s/.test(base) || /[a-z][A-Z]/.test(base)) return base;
  return base.split(/[-_.]+/).filter(Boolean).map((word) => (/^(?:mcp|api|ai|sql|aws|gcp|crm|seo|pdf|csv|ui|io|cli|llm|url|sdk)$/i.test(word) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1))).join(' ');
}

/** Whether npx finds one command to run: the only one, or the one with the name of the package. */
function npxRuns(data) {
  if (typeof data.bin === 'string') return Boolean(data.bin);
  const commands = isObject(data.bin) ? Object.keys(data.bin) : [];
  return commands.length === 1 || commands.includes(String(data.name || '').split('/').pop());
}

/** What in the package itself says that it is an MCP server. A name with "mcp" in it says nothing. */
function npmSign(data) {
  const sdk = Object.keys({ ...data.dependencies, ...data.peerDependencies }).find((name) => /^@modelcontextprotocol\/|^fastmcp$|^mcp-framework$/.test(name));
  return sdk ? `depends on ${line(sdk, 100)}` : typeof data.mcpName === 'string' && data.mcpName ? `declares the MCP name ${line(data.mcpName, 150)}` : '';
}
function pypiSign(info) {
  const sdk = (Array.isArray(info.requires_dist) ? info.requires_dist : []).map((item) => String(item).match(/^(?:mcp|fastmcp)(?![\w.-])/i)?.[0]).find(Boolean);
  return sdk ? `depends on ${sdk}` : '';
}

/** @returns {Promise<object|null>} null: there is no such public package. Throws when the service cannot be asked. */
async function readPackage(request, pkg) {
  if (pkg.type === 'npm') {
    const { status, data } = await request(`https://registry.npmjs.org/${enc(pkg.name)}/latest`);
    if (status !== 200 || !data?.version) return null;
    return {
      type: 'npm', name: pkg.name, version: line(data.version, 40), description: line(data.description, 500), license: line(typeof data.license === 'string' ? data.license : data.license?.type, 60),
      githubUrl: githubUrl(data.repository), docsUrl: asHttps(data.homepage), page: `https://www.npmjs.com/package/${pkg.name}`, tools: [], sign: npmSign(data), runs: npxRuns({ ...data, name: pkg.name }),
      folder: line(data.repository?.directory, 200).replace(/^[./]+|\/+$/g, ''),
    };
  }
  if (pkg.type === 'pypi') {
    const { status, data } = await request(`https://pypi.org/pypi/${enc(pkg.name)}/json`);
    if (status !== 200 || !data?.info?.version) return null;
    const { info } = data;
    const links = Object.values(isObject(info.project_urls) ? info.project_urls : {}).concat(info.home_page || []);
    return {
      type: 'pypi', name: pkg.name, version: line(info.version, 40), description: line(info.summary, 500), license: line(info.license_expression, 60) || (String(info.license || '').length <= 40 ? line(info.license, 40) : ''),
      githubUrl: links.map(githubUrl).find(Boolean) || '', docsUrl: asHttps(info.home_page), page: `https://pypi.org/project/${pkg.name}/`, tools: toolsInReadme(info.description), sign: pypiSign(info),
    };
  }
  return undefined; // an image: we do not look it up
}

/** What we can use from an MCP server.json. */
function readServerJson(data) {
  if (!isObject(data) || typeof data.name !== 'string') return null;
  const list = (value) => (Array.isArray(value) ? value.filter(isObject) : []);
  const remote = list(data.remotes).find((item) => asHttps(item.url) && !/[{}]/.test(item.url));
  const pkg = list(data.packages)[0];
  const type = pkg && ({ npm: 'npm', pypi: 'pypi', oci: 'oci' })[String(pkg.registryType || pkg.registry_type || pkg.registry_name || '').toLowerCase()];
  const identifier = line(pkg?.identifier || pkg?.name, 200);
  const env = list(pkg?.environmentVariables || pkg?.environment_variables).map((item) => String(item.name || '')).filter((name) => /^\w{1,80}$/.test(name));
  return {
    name: line(data.title, 120) || niceName(data.name), description: line(data.description, 500),
    remote: remote ? { url: stripUrl(remote.url).url, transport: /sse/i.test(remote.type || remote.transport_type || '') ? 'sse' : 'http' } : null,
    package: type && identifier ? { type, name: identifier } : null, env: env.slice(0, 20),
  };
}

/** A few fields of pyproject.toml. A full parser is not needed for them. */
function readPyproject(text) {
  const section = String(text || '').match(/^\[(?:project|tool\.poetry)\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/m)?.[1] || '';
  const field = (name) => section.match(new RegExp(`^${name}\\s*=\\s*(?:"([^"\\n]*)"|'([^'\\n]*)')`, 'm'))?.slice(1).find(Boolean) || '';
  const name = field('name');
  return name ? { name, description: line(field('description'), 500), mcp: /["'](?:mcp|fastmcp|mcp\[)/i.test(text) || /mcp/i.test(name) } : null;
}

const isMcpPackage = (data) => isObject(data) && typeof data.name === 'string' && (/mcp/i.test(data.name) || typeof data.mcpName === 'string'
  || Object.keys({ ...data.dependencies, ...data.devDependencies, ...data.peerDependencies }).some((name) => /^@modelcontextprotocol\/|^fastmcp$|^mcp-framework$/.test(name)));

/**
 * @param {(href: string, options?: object) => Promise<{ status: number, data: any }>} request from mcpTrust/http
 * @param {{ owner: string, repo: string, folder?: string }} repo
 * @returns {Promise<object|null>} null: not public, or not there. `servers` has more than one entry when the owner has to choose.
 */
async function readRepo(request, { owner, repo, folder: asked = '' }, { token = '' } = {}) {
  // A package can name the folder. With ".." in it, the request would go to another repository.
  const folder = asked.split(/[\\/]/).some((part) => /^\.{1,2}$/.test(part)) ? '' : asked;
  const base = `https://api.github.com/repos/${enc(owner)}/${enc(repo)}`;
  const headers = { 'X-GitHub-Api-Version': '2022-11-28', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const { status, data } = await request(base, { headers });
  // Our own token could read private repositories. Those are never shown.
  if (status !== 200 || !data || data.private !== false) return null;
  const url = githubUrl(data.html_url) || `https://github.com/${owner}/${repo}`;
  let reads = 0;
  const file = async (path) => {
    if (reads >= MAX_READS) return '';
    reads += 1;
    const res = await request(`${base}/contents/${path.split('/').map(enc).join('/')}`, { headers }).catch(() => null);
    return res?.status === 200 && res.data?.encoding === 'base64' && res.data.size < 1000000 ? Buffer.from(res.data.content, 'base64').toString('utf8') : '';
  };
  const json = async (path) => { try { return JSON.parse(await file(path)); } catch { return null; } };

  const tree = await request(`${base}/git/trees/${enc(data.default_branch || 'HEAD')}?recursive=1`, { headers }).catch(() => null);
  const files = tree?.status === 200 && Array.isArray(tree.data?.tree)
    ? tree.data.tree.filter((item) => item.type === 'blob' && typeof item.path === 'string').map((item) => item.path)
    : ['server.json', 'package.json', 'pyproject.toml', 'README.md'].map((name) => (folder ? `${folder}/${name}` : name));
  const dirOf = (path) => path.split('/').slice(0, -1).join('/');
  const wanted = (name) => files.filter((path) => path.split('/').pop() === name && !/(?:^|\/)(?:node_modules|vendor|dist|build|tests?|fixtures?|templates?|\.[^/]+)\//i.test(path))
    .sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));

  const servers = new Map(); // by folder
  const put = (dir, values) => { servers.set(dir, { folder: dir, ...servers.get(dir), ...Object.fromEntries(Object.entries(values).filter(([, value]) => value)) }); };
  const inFolder = (path) => !folder || dirOf(path) === folder;
  const cards = wanted('server.json').filter(inFolder).slice(0, MAX_SERVERS);
  for (const path of cards) { const card = readServerJson(await json(path)); if (card) put(dirOf(path), { ...card, card: true }); }
  const found = [...servers.keys()];
  const near = (path) => inFolder(path) && (found.length ? found.includes(dirOf(path)) : true);
  for (const path of wanted('package.json').filter(near).slice(0, MAX_SERVERS)) {
    const pack = await json(path);
    const dir = dirOf(path);
    if (!pack || (!servers.has(dir) && !isMcpPackage(pack))) continue;
    if (pack.workspaces && !servers.has(dir) && !pack.bin) continue; // the root of a monorepo is not a server
    const old = servers.get(dir) || {};
    put(dir, { name: old.name || niceName(pack.name), description: old.description || line(pack.description, 500), package: old.package || (pack.private ? null : { type: 'npm', name: String(pack.name) }), license: line(typeof pack.license === 'string' ? pack.license : '', 60), packageJson: true });
  }
  for (const path of wanted('pyproject.toml').filter(near).slice(0, MAX_SERVERS)) {
    const project = readPyproject(await file(path));
    const dir = dirOf(path);
    if (!project || (!servers.has(dir) && !project.mcp)) continue;
    const old = servers.get(dir) || {};
    put(dir, { name: old.name || niceName(project.name), description: old.description || project.description, package: old.package || { type: 'pypi', name: project.name }, pyproject: true });
  }

  const license = line(data.license?.spdx_id === 'NOASSERTION' ? '' : data.license?.spdx_id, 60);
  const facts = { url, stars: Number(data.stargazers_count) || 0, archived: Boolean(data.archived) };
  const folders = [...servers.values()];
  if (folders.length > 1 && !folder) return { ...facts, servers: folders.map((server) => ({ folder: server.folder, name: server.name })) };

  const server = folders[0] || { folder };
  const readmePath = files.filter((path) => /^readme(?:\.md|\.markdown|\.rst|\.txt)?$/i.test(path.split('/').pop()) && [server.folder, ''].includes(dirOf(path))).sort((a, b) => b.length - a.length)[0];
  const readme = readmePath ? stripText(String(await file(readmePath) || '').slice(0, 300000)) : '';
  let safePackage = null;
  if (server.package) safePackage = packageServer(server.package);
  return {
    ...facts, servers: [server], folder: server.folder || '', name: server.name || niceName(repo),
    description: server.description || line(data.description, 500) || readmeSummary(readme), license: license || server.license || '',
    docsUrl: asHttps(data.homepage), remote: server.remote || null, env: server.env || [], package: safePackage?.package || null, command: safePackage?.command || '',
    tools: toolsInReadme(readme), readmeFolder: readme ? dirOf(readmePath) : '',
    found: [
      readme && 'README', server.card && 'server.json', server.packageJson && 'package.json', server.pyproject && 'pyproject.toml',
    ].filter(Boolean),
  };
}

module.exports = { asHttps, readPackage, readRepo, readServerJson, readPyproject, niceName, githubUrl };
