'use strict';

// Who may say what. Every decision that lets money, a score, or a page move on is a signed statement, checked with Node's own Ed25519.
// The list of people and public keys (the anchor) comes from outside the material that it protects, together with a digest that was agreed separately.
// A name that someone typed proves nothing. This file cannot prove that a key belongs to a real person either. That has to be checked face to face.
const crypto = require('crypto');

const ROLES = Object.freeze(['owner', 'implementer', 'judge', 'custodian', 'independent_reviewer', 'run_witness', 'billing_verifier', 'risk_reviewer', 'responsible_person']);
// Roles that one person can never combine.
const APART = [['owner', 'implementer', 'judge', 'custodian', 'independent_reviewer'], ['run_witness', 'implementer', 'judge', 'custodian', 'owner'], ['billing_verifier', 'implementer', 'owner'], ['risk_reviewer', 'implementer', 'owner', 'responsible_person']];
const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');
const plainName = (value) => String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// One spelling for one value, so that a signature covers the meaning and not the layout.
function canonical(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') { if (!Number.isFinite(value)) throw new Error('Only finite numbers can be signed'); return JSON.stringify(value); }
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value === 'object') return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  throw new Error('This value cannot be signed');
}
const bytesOf = (payload) => Buffer.from(`influzer/7i-r3/${payload.type}\n${canonical(payload)}`, 'utf8');
const envelopeSha = (envelope) => sha(canonical(envelope));
const publicOf = (key) => crypto.createPublicKey(key).export({ type: 'spki', format: 'pem' }).toString();
const keyId = (publicKey) => sha(crypto.createPublicKey(publicKey).export({ type: 'spki', format: 'der' })).slice(0, 32);

// `signer` is { person_id, private_key }. The private key stays with that person.
function sign(payload, { person_id: person, private_key: key }) {
  if (!payload?.type) throw new Error('A statement needs a type');
  const full = { signed_at: new Date().toISOString(), ...payload, person_id: person };
  return { payload: full, alg: 'ed25519', key_id: keyId(publicOf(key)), signature: crypto.sign(null, bytesOf(full), key).toString('base64') };
}

// `anchor` is the text of the anchor file. Every problem in it closes everything that depends on it.
function openTrust(text, { expected_sha256: expected } = {}) {
  if (!/^[0-9a-f]{64}$/.test(expected || '')) throw new Error('Trust is BLOCKED: nobody has supplied the digest of the trusted people list separately');
  if (sha(text) !== expected) throw new Error('This is not the list of trusted people that was agreed');
  const { kind, people } = JSON.parse(text);
  if (!['test', 'operational'].includes(kind) || !Array.isArray(people) || !people.length) throw new Error('The list of trusted people is not complete');
  const byKey = new Map();
  const byId = new Map();
  const names = new Set();
  for (const row of people) {
    const name = plainName(row.name);
    if (!name || !/^[a-z0-9-]{2,60}$/.test(row.person_id || '')) throw new Error('A trusted person has no name or id');
    if (names.has(name) || byId.has(row.person_id)) throw new Error(`${row.person_id} is on the list twice`);
    const id = keyId(row.public_key);
    if (byKey.has(id)) throw new Error(`${row.person_id} shares a key with another person`);
    if (!Array.isArray(row.roles) || !row.roles.length || row.roles.some((role) => !ROLES.includes(role))) throw new Error(`${row.person_id} has no known role`);
    // The first role of a group may not be combined with the others. The first group is closed in both directions.
    for (const [index, group] of APART.entries()) { const held = group.filter((role) => row.roles.includes(role)); if (held.length > 1 && (index === 0 || held.includes(group[0]))) throw new Error(`${row.person_id} holds roles that must be separate: ${held.join(', ')}`); }
    if (![row.valid_from, row.valid_until].every((value) => Number.isFinite(Date.parse(value)))) throw new Error(`${row.person_id} has no dates`);
    const saved = Object.freeze({ ...row, key_id: id });
    names.add(name); byId.set(row.person_id, saved); byKey.set(id, saved);
  }
  return Object.freeze({
    kind, sha256: expected, person: (id) => byId.get(id) || null,
    holds: (id, role) => Boolean(byId.get(id)?.roles.includes(role) && !byId.get(id).revoked_on),
    // Returns the signed statement, or throws the reason to refuse it.
    verify(envelope, { type, role, now = Date.now() }) {
      const { payload, alg, key_id: id, signature } = envelope || {};
      if (!payload || alg !== 'ed25519' || typeof signature !== 'string') throw new Error(`There is no signed ${type}`);
      const person = byKey.get(id);
      if (!person) throw new Error(`The ${type} was signed by someone who is not trusted`);
      if (payload.type !== type) throw new Error(`This is a ${payload.type}, not a ${type}`);
      if (!crypto.verify(null, bytesOf(payload), person.public_key, Buffer.from(signature, 'base64'))) throw new Error(`The ${type} was changed after it was signed`);
      if (payload.person_id !== person.person_id) throw new Error(`The ${type} names another person than the one who signed it`);
      if (!person.roles.includes(role)) throw new Error(`${person.person_id} may not sign a ${type}`);
      if (person.revoked_on) throw new Error(`The authority of ${person.person_id} was withdrawn`);
      const at = Date.parse(payload.signed_at);
      if (!Number.isFinite(at) || at > now) throw new Error(`The ${type} has no date, or a date in the future`);
      if (at < Date.parse(person.valid_from) || at > Date.parse(person.valid_until)) throw new Error(`${person.person_id} had no authority on that date`);
      return payload;
    },
  });
}

module.exports = { ROLES, canonical, envelopeSha, sign, openTrust, keyId, plainName, sha };
