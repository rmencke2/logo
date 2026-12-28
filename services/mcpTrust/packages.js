'use strict';

/**
 * Does the package exist, is this version still offered, and is there a signed record of its build?
 * Checks npm, PyPI, Docker Hub and GitHub's container registry. Other kinds are not checked, and are
 * reported as "not checked", never as fine.
 */

const enc = encodeURIComponent;
const text = (value, max = 100) => (typeof value === 'string' && value.trim() && value.trim().length <= max ? value.trim() : null);

/** npm:@scope/name@1.2.3 -> { type, name, version }. A target without a version means the latest. */
function parseTarget(target) {
  const at = target.indexOf(':');
  const type = target.slice(0, at);
  const rest = target.slice(at + 1);
  if (type === 'oci') return { type, name: rest, version: null };
  const split = rest.lastIndexOf('@');
  return split > 0 ? { type, name: rest.slice(0, split), version: rest.slice(split + 1) } : { type, name: rest, version: null };
}

function packageTarget(type, identifier, version) {
  if (!['npm', 'pypi', 'oci'].includes(type)) return null;
  return type === 'oci' || !version || version === 'latest' ? `${type}:${identifier}` : `${type}:${identifier}@${version}`;
}

const missing = (sourceUrl) => ({ value: { exists: false }, sourceUrl });

async function checkNpm(request, { name, version }) {
  const base = `https://registry.npmjs.org/${enc(name)}`;
  const latest = await request(`${base}/latest`);
  const wanted = version && latest.data?.version !== version ? await request(`${base}/${enc(version)}`) : latest;
  const sourceUrl = `${base}/${enc(version || 'latest')}`;
  if (wanted.status !== 200 || !wanted.data?.version) return missing(sourceUrl);
  const { data } = wanted;
  return {
    sourceUrl,
    value: {
      exists: true,
      version: data.version,
      latest: latest.data?.version || null,
      deprecated: Boolean(data.deprecated),
      attested: Boolean(data.dist?.attestations?.provenance),
      license: text(data.license),
      license_looked: true,
    },
  };
}

async function checkPypi(request, { name, version }) {
  const base = `https://pypi.org/pypi/${enc(name)}`;
  const latest = await request(`${base}/json`);
  const wanted = version && latest.data?.info?.version !== version ? await request(`${base}/${enc(version)}/json`) : latest;
  const sourceUrl = version ? `${base}/${enc(version)}/json` : `${base}/json`;
  if (wanted.status !== 200 || !wanted.data?.info?.version) return missing(sourceUrl);
  const { info, urls } = wanted.data;
  let attested = false;
  if (urls?.[0]?.filename) {
    const proof = await request(`https://pypi.org/integrity/${enc(name)}/${enc(info.version)}/${enc(urls[0].filename)}/provenance`, { json: false });
    attested = proof.status === 200;
  }
  return {
    sourceUrl,
    value: {
      exists: true,
      version: info.version,
      latest: latest.data?.info?.version || null,
      deprecated: Boolean(info.yanked) || (info.classifiers || []).includes('Development Status :: 7 - Inactive'),
      attested,
      // `license` can hold a whole license text. Only a short name is a name.
      license: text(info.license_expression) || text(info.license, 40),
      license_looked: !(info.license || '').trim() || Boolean(text(info.license, 40)),
    },
  };
}

/** docker.io/owner/image:1.0 and ghcr.io/owner/image@sha256:... Null for any other host. */
function parseImage(identifier) {
  const found = /^(?:(docker\.io|ghcr\.io)\/)?([a-z0-9]+(?:[._/-][a-z0-9]+)*)(?::([\w][\w.-]{0,127}))?(?:@(sha256:[a-f0-9]{64}))?$/i.exec(identifier);
  if (!found) return null;
  const [, host = 'docker.io', path, tag, digest] = found;
  const parts = path.toLowerCase().split('/');
  if (parts[0].includes('.')) return null; // another registry, such as quay.io
  if (parts.length === 1 && host === 'docker.io') parts.unshift('library');
  return parts.length < 2 ? null : { host: host.toLowerCase(), path: parts.join('/'), ref: digest || tag || 'latest' };
}

async function checkImage(request, { name }) {
  const image = parseImage(name);
  if (!image) return null;
  const facts = { exists: true, version: image.ref, latest: null, deprecated: false, attested: false, license: null, license_looked: false };
  if (image.host === 'docker.io' && !image.ref.startsWith('sha256:')) {
    const sourceUrl = `https://hub.docker.com/v2/repositories/${image.path}/tags/${image.ref}`;
    const res = await request(sourceUrl, { json: false });
    return res.status === 200 ? { value: facts, sourceUrl } : missing(sourceUrl);
  }
  if (image.host !== 'ghcr.io') return null;
  const sourceUrl = `https://ghcr.io/v2/${image.path}/manifests/${image.ref}`;
  const token = await request(`https://ghcr.io/token?scope=${enc(`repository:${image.path}:pull`)}`);
  if (!token.data?.token) return missing(sourceUrl); // private or not there: nobody else can pull it either
  const res = await request(sourceUrl, {
    json: false,
    headers: {
      Authorization: `Bearer ${token.data.token}`,
      Accept: 'application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json',
    },
  });
  return res.status === 200 ? { value: facts, sourceUrl } : missing(sourceUrl);
}

/** @returns {Promise<{ value: object, sourceUrl: string }|null>} null: a kind or host we do not check */
function checkPackage(request, target) {
  const pkg = parseTarget(target);
  if (pkg.type === 'npm') return checkNpm(request, pkg);
  if (pkg.type === 'pypi') return checkPypi(request, pkg);
  return checkImage(request, pkg);
}

module.exports = { checkPackage, packageTarget, parseTarget, parseImage };
