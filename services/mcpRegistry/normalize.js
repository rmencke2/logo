'use strict';

/**
 * Turns one registry row into what we store. Everything in a row is written by its publisher
 * and untrusted, except the name: the registry checks who may use a namespace.
 */

const crypto = require('crypto');

const META_KEY = 'io.modelcontextprotocol.registry/official';
/** Raise this when normalizeRow changes, so that the next backfill writes every row again. */
const NORMALIZER_VERSION = 2;
const STATUSES = new Set(['active', 'deprecated', 'deleted']);
const NAME_RE = /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/;

const text = (value, max) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null);

/** Same content, same text, whatever the key order. */
function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function httpUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

/** Comparison key of a server address. Null for templates such as https://{tenant}.example.com. */
function endpointKey(value) {
  if (/[{}<>]/.test(String(value || ''))) return null;
  const url = httpUrl(value);
  if (!url) return null;
  return `${url.host.toLowerCase()}${url.pathname.replace(/\/+$/, '')}${url.search}`;
}

/** owner/repo of a GitHub address, in lower case. */
function githubRepo(value) {
  const url = httpUrl(value);
  if (!url || !/^(www\.)?github\.com$/i.test(url.hostname)) return null;
  const [owner, repo] = url.pathname.split('/').filter(Boolean);
  return owner && repo ? `${owner}/${repo.replace(/\.git$/i, '')}`.toLowerCase() : null;
}

function packageKey(type, identifier) {
  const kind = String(type || '').toLowerCase();
  let id = String(identifier || '').trim();
  if (!kind || !id) return null;
  if (kind === 'pypi') id = id.toLowerCase().replace(/[-_.]+/g, '-');
  else if (kind === 'oci') id = id.replace(/@sha256:.*$/i, '').replace(/:[^/:]+$/, '').replace(/^docker\.io\//i, '').toLowerCase();
  else id = id.toLowerCase();
  return `${kind}:${id}`;
}

/** com.stripe/x -> { type: 'domain', domain: 'stripe.com' }, io.github.acme/x -> { type: 'github', owner: 'acme' } */
function namespaceOf(registryName) {
  const namespace = String(registryName).split('/')[0].toLowerCase();
  const labels = namespace.split('.');
  if (namespace.startsWith('io.github.') && labels.length === 3) return { type: 'github', owner: labels[2], domain: null };
  if (labels.length < 2) return { type: 'other', owner: null, domain: null };
  return { type: 'domain', owner: null, domain: labels.reverse().join('.') };
}

/**
 * True for the domain itself and what is below it. mcp.stripe.com is under stripe.com, and not the reverse.
 * www.stripe.com also stands for stripe.com, but not for its other subdomains: www.host.app must not own *.host.app.
 */
function isUnderDomain(value, domain) {
  const host = httpUrl(value)?.hostname.toLowerCase();
  return Boolean(host && domain && (host === domain || host.endsWith(`.${domain}`) || `www.${host}` === domain));
}

/**
 * What ties the publisher to the server. "domain" and "github" say who published it,
 * not that the publisher is a known vendor.
 */
function publisherProof(registryName, { websiteUrl, repositoryUrl, remotes }) {
  const namespace = namespaceOf(registryName);
  if (namespace.type === 'github') return githubRepo(repositoryUrl)?.split('/')[0] === namespace.owner ? 'github' : 'none';
  if (namespace.type !== 'domain') return 'none';
  return [...remotes.map((remote) => remote.url), websiteUrl].some((url) => isUnderDomain(url, namespace.domain)) ? 'domain' : 'none';
}

function transportOf(value) {
  const type = String(value || '').toLowerCase();
  return ['streamable-http', 'sse', 'stdio'].includes(type) ? type : 'unknown';
}

/** "unknown" when nothing is declared: a publisher that says nothing did not say "no login". */
function declaredAuth(inputs) {
  const named = (Array.isArray(inputs) ? inputs : []).filter((input) => input && typeof input === 'object');
  return named.some((input) => input.isSecret === true || /^authorization$|api[-_]?key|token|secret/i.test(String(input.name || '')))
    ? 'api_key' : 'unknown';
}

/** @throws when the row cannot be stored. The caller counts it and goes on. */
function normalizeRow(row) {
  const server = row?.server;
  const meta = row?._meta?.[META_KEY];
  const name = server?.name;
  if (typeof name !== 'string' || name.length > 300 || !NAME_RE.test(name)) throw new Error('no usable server name');
  if (!meta || !STATUSES.has(meta.status)) throw new Error(`unknown status "${String(meta?.status).slice(0, 40)}"`);
  const list = (value) => (Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : []);

  const remotes = list(server.remotes).filter((remote) => text(remote.url, 2000)).map((remote) => ({
    url: text(remote.url, 2000),
    transport: transportOf(remote.type),
    declaredAuth: declaredAuth(remote.headers),
  }));
  const packages = list(server.packages).filter((pkg) => text(pkg.registryType, 40) && text(pkg.identifier, 500)).map((pkg) => ({
    registryType: text(pkg.registryType, 40).toLowerCase(),
    identifier: text(pkg.identifier, 500),
    version: text(pkg.version, 200),
    transport: transportOf(pkg.transport?.type),
    declaredAuth: declaredAuth(pkg.environmentVariables),
  }));
  const websiteUrl = httpUrl(server.websiteUrl) ? text(server.websiteUrl, 2000) : null;
  const repositoryUrl = httpUrl(server.repository?.url) ? text(server.repository.url, 2000) : null;
  const payload = stableJson(server);
  return {
    name,
    version: text(server.version, 200),
    status: meta.status,
    updatedAt: text(meta.updatedAt, 40),
    publishedAt: text(meta.publishedAt, 40),
    title: text(server.title, 300),
    description: text(server.description, 2000),
    websiteUrl,
    repositoryUrl,
    namespaceType: namespaceOf(name).type,
    publisherProof: publisherProof(name, { websiteUrl, repositoryUrl, remotes }),
    remotes,
    packages,
    payload,
    payloadHash: crypto.createHash('sha256').update(`${NORMALIZER_VERSION}\n${payload}`).digest('hex'),
  };
}

module.exports = {
  META_KEY, normalizeRow, stableJson, endpointKey, githubRepo, packageKey, namespaceOf, isUnderDomain, publisherProof,
};
