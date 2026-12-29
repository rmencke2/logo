'use strict';

/** Small signed values: who is in which variant, and who passed the human check. */

const crypto = require('node:crypto');
const { getSessionSecret } = require('../../utils/rateLimitBypass');

const key = () => crypto.createHash('sha256').update(`submit-flow:${getSessionSecret()}`).digest();
const mac = (text) => crypto.createHmac('sha256', key()).update(text).digest('base64url');

function sign(values, ttlMs) {
  const body = Buffer.from(JSON.stringify({ ...values, exp: Date.now() + ttlMs })).toString('base64url');
  return `${body}.${mac(body)}`;
}

/** @param {string} kind a value signed for one purpose is refused for another */
function verify(token, kind) {
  const [body, signature, extra] = String(token || '').slice(0, 1000).split('.');
  if (!body || !signature || extra !== undefined) return null;
  const wanted = Buffer.from(mac(body));
  const given = Buffer.from(signature);
  if (wanted.length !== given.length || !crypto.timingSafeEqual(wanted, given)) return null;
  try {
    const values = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return values.kind === kind && values.exp > Date.now() ? values : null;
  } catch { return null; }
}

const randomId = (bytes = 16) => crypto.randomBytes(bytes).toString('hex');
/** Keyed, so that a copy of the database does not give the value away. */
const hash = (value) => mac(`hash:${value}`);

module.exports = { sign, verify, randomId, hash };
