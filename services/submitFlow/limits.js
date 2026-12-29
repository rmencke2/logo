'use strict';

/** Limits for visitors without an account. Kept in memory: one process serves the site, and no address is written down. */

const net = require('node:net');

const HOUR = 60 * 60 * 1000;
const RULES = {
  check: { max: 20, windowMs: HOUR }, key: { max: 5, windowMs: HOUR }, scan: { max: 3, windowMs: HOUR }, draft: { max: 3, windowMs: HOUR }, draftEmail: { max: 2, windowMs: 24 * HOUR },
  allDrafts: { max: 100, windowMs: 24 * HOUR }, suggest: { max: 5, windowMs: 24 * HOUR }, unverified: { max: 2, windowMs: HOUR }, human: { max: 20, windowMs: HOUR }, pass: { max: 40, windowMs: HOUR }, event: { max: 60, windowMs: HOUR }, open: { max: 20, windowMs: HOUR }, complete: { max: 40, windowMs: HOUR },
};
const MAX_AT_ONCE = 6;
const hits = new Map();
let active = 0;

/** One home or office gets a whole IPv6 /64, so that counts as one visitor. */
function network(ip) {
  const text = String(ip || 'unknown').toLowerCase().replace(/^::ffff:/, '');
  if (!net.isIPv6(text)) return text;
  const [head, tail] = text.split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  return [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':');
}

/** Counts one use. @returns {boolean} false when the limit was reached */
function allow(rule, who, now = Date.now()) {
  const { max, windowMs } = RULES[rule];
  const id = `${rule}|${who}`;
  if (hits.size > 20000) for (const [name, times] of hits) if (times.at(-1) < now - 24 * HOUR) hits.delete(name);
  const recent = (hits.get(id) || []).filter((at) => at > now - windowMs);
  if (recent.length >= max) { hits.set(id, recent); return false; }
  recent.push(now);
  hits.set(id, recent);
  return true;
}

/** Runs one check when there is room. @returns {Promise<any>} throws { code: 'BUSY' } */
async function withSlot(work) {
  if (active >= MAX_AT_ONCE) throw Object.assign(new Error('Busy'), { code: 'BUSY' });
  active += 1;
  try { return await work(); } finally { active -= 1; }
}

module.exports = { allow, network, withSlot, RULES, reset: () => hits.clear() };
