'use strict';

const HTTPS_URL_RE =
  /^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+(?::\d{1,5})?(?:\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]*)?$/i;

const NPM_NAME_RE = /^(?:@[a-z0-9-~][a-z0-9._~-]*\/)?[a-z0-9-~][a-z0-9._~-]*$/;
const PYPI_NAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/;

function validateHttpsUrl(raw) {
  const value = String(raw || '').trim();
  if (!HTTPS_URL_RE.test(value)) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function validatePackageName(raw) {
  const value = String(raw || '').trim();
  if (!value || value.length > 214) return null;
  if (NPM_NAME_RE.test(value) || PYPI_NAME_RE.test(value)) return value;
  return null;
}

function safeConfigKey(slug) {
  const raw = String(slug || 'mcp-server')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return raw.slice(0, 64) || 'mcp-server';
}

module.exports = {
  HTTPS_URL_RE,
  NPM_NAME_RE,
  PYPI_NAME_RE,
  validateHttpsUrl,
  validatePackageName,
  safeConfigKey,
};
