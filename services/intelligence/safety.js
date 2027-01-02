'use strict';

const { assertSafePublicUrl } = require('../webmcp/ssrf');

const BLOCKED_HOSTS = Object.freeze([
  'localhost',
  'metadata.google.internal',
  'metadata.google.com',
]);

async function assertEnrichmentUrl(input) {
  const raw = String(input || '').trim();
  if (!raw) {
    const error = new Error('A documentation URL is required.');
    error.code = 'missing_url';
    throw error;
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    const error = new Error('Invalid URL');
    error.code = 'invalid_url';
    throw error;
  }
  if (parsed.protocol !== 'https:') {
    const error = new Error('Only https URLs are allowed');
    error.code = 'unsafe_url';
    throw error;
  }
  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTS.includes(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    const error = new Error('Private hosts are not allowed');
    error.code = 'unsafe_url';
    throw error;
  }
  return assertSafePublicUrl(raw);
}

function githubRawCandidates(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'github.com') return [];
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return [];
    const [owner, repo, kind, branch, ...rest] = parts;
    if (kind === 'blob' && branch && rest.length) {
      return [`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${rest.join('/')}`];
    }
    return [
      `https://raw.githubusercontent.com/${owner}/${repo}/main/README.md`,
      `https://raw.githubusercontent.com/${owner}/${repo}/master/README.md`,
    ];
  } catch {
    return [];
  }
}

module.exports = {
  assertEnrichmentUrl,
  githubRawCandidates,
};
