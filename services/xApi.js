'use strict';

const crypto = require('crypto');

const TWEET_URL = 'https://api.x.com/2/tweets';

function xCredentialsFromEnv(env = process.env) {
  const consumerKey = String(env.X_API_KEY || '').trim();
  const consumerSecret = String(env.X_API_SECRET || '').trim();
  const token = String(env.X_ACCESS_TOKEN || '').trim();
  const tokenSecret = String(env.X_ACCESS_TOKEN_SECRET || '').trim();
  if (!consumerKey || !consumerSecret || !token || !tokenSecret) return null;
  return { consumerKey, consumerSecret, token, tokenSecret };
}

function percentEncode(value) {
  return encodeURIComponent(String(value)).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function oauthHeader({ method, url, credentials }) {
  const oauth = {
    oauth_consumer_key: credentials.consumerKey,
    oauth_nonce: crypto.randomBytes(16).toString('hex'),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: credentials.token,
    oauth_version: '1.0',
  };
  const paramString = Object.keys(oauth)
    .sort()
    .map((key) => `${percentEncode(key)}=${percentEncode(oauth[key])}`)
    .join('&');
  const base = [method.toUpperCase(), percentEncode(url), percentEncode(paramString)].join('&');
  const signingKey = `${percentEncode(credentials.consumerSecret)}&${percentEncode(credentials.tokenSecret)}`;
  oauth.oauth_signature = crypto.createHmac('sha1', signingKey).update(base).digest('base64');
  return `OAuth ${Object.keys(oauth)
    .sort()
    .map((key) => `${percentEncode(key)}="${percentEncode(oauth[key])}"`)
    .join(', ')}`;
}

async function createXPost({ text, replyTo, credentials, fetchImpl = fetch } = {}) {
  const creds = credentials || xCredentialsFromEnv();
  if (!creds) {
    const error = new Error('X API credentials are not configured');
    error.code = 'x_unconfigured';
    throw error;
  }
  const body = { text: String(text || '') };
  if (replyTo) body.reply = { in_reply_to_tweet_id: String(replyTo) };
  const response = await fetchImpl(TWEET_URL, {
    method: 'POST',
    headers: {
      Authorization: oauthHeader({ method: 'POST', url: TWEET_URL, credentials: creds }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.data?.id) {
    const detail = payload?.detail || payload?.title || `HTTP ${response.status}`;
    const error = new Error(`X post failed: ${detail}`);
    error.status = response.status;
    throw error;
  }
  return { id: String(payload.data.id) };
}

module.exports = {
  TWEET_URL,
  xCredentialsFromEnv,
  oauthHeader,
  createXPost,
};
