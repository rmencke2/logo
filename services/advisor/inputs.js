'use strict';

// The only way a case can reach a model. A file is read once, and the same bytes are hashed, checked against a reviewed list, and parsed.
const crypto = require('crypto');
const fs = require('fs');
const { readCase, assertNoAnswers } = require('./case');
const { loadStatusSystems, claimIndex, currentSystem } = require('../intelligence/aiCohort');

const PURPOSES = Object.freeze(['trial', 'primary', 'paraphrases', 'changes', 'rehearsal']);
const accepted = new WeakSet();
const admitted = (data) => accepted.has(data);
const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

const TEXT = 'text'; const NUMBER = 'number'; const FLAG = 'flag'; const LIST = 'list';
// Every field a file may contain. Anything else is refused, so a label cannot ride along unnoticed.
const SHAPE = {
  set: { kind: TEXT, note: TEXT, author: TEXT, author_built_method: FLAG, answer_key_sha256: TEXT, repeat_ids: LIST, cases: LIST },
  case: { case_id: TEXT, family: TEXT, customer_replies: FLAG, pair: TEXT, exposed: TEXT, system: TEXT, profile: 'object', statements: LIST, observations: LIST },
  profile: { id: TEXT, assessment: 'object', synthetic: FLAG, company_name: TEXT, industry: TEXT, business_model: TEXT, people: NUMBER, region: TEXT, residency_required: TEXT, technical: TEXT, budget_monthly_usd: NUMBER, horizon_days: NUMBER, software_spend_monthly_usd: NUMBER, stack: LIST, workflows: LIST, forbidden: LIST, goals: LIST, frozen_before_generation: FLAG, frozen_at: TEXT, synthetic_facts_note: TEXT },
  assessment: { id: TEXT, version: NUMBER },
  stack: { name: TEXT, slug: TEXT },
  workflow: { id: TEXT, function: TEXT, statement: TEXT, people: NUMBER, hours_per_week: NUMBER, hours_are_total: FLAG, hourly_rate_usd: NUMBER, volume: TEXT, human_gate: TEXT },
  statement: { customer_id: TEXT, assessment_id: TEXT, assessment_version: NUMBER, text: TEXT, source: TEXT, synthetic: FLAG },
  observation: { customer_id: TEXT, assessment_id: TEXT, assessment_version: NUMBER, workflow_id: TEXT, metric: TEXT, value: NUMBER, sample: NUMBER, complete: NUMBER, cohort: TEXT, basis: TEXT, source: TEXT, reason: TEXT, minutes_per_case: 'object', synthetic: FLAG },
};
function shapeProblems(value, name, where) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [`${where} is not an object`];
  const found = [];
  for (const [key, item] of Object.entries(value)) {
    const type = SHAPE[name][key];
    if (!type) { found.push(`${where}.${key} is not an expected field`); continue; }
    if (item === null) continue;
    const ok = { text: typeof item === 'string' && item.length <= 1500, number: typeof item === 'number' && Number.isFinite(item), flag: typeof item === 'boolean', list: Array.isArray(item) && item.length <= 100, object: typeof item === 'object' && !Array.isArray(item) }[type];
    if (!ok) found.push(`${where}.${key} must be ${type}`);
  }
  return found;
}
// A synthetic mark cannot prove that nothing real is inside. These patterns catch the most obvious contact details.
const REAL_LOOKING = /[\w.+-]+@[\w-]+\.[a-z]{2,}|https?:\/\/|\bwww\.|\+\d[\d ()-]{8,}\d|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/i;

function caseProblems(item, index) {
  const where = `case ${index + 1}`;
  const found = shapeProblems(item, 'case', where);
  if (found.length) return found;
  const { profile } = item;
  found.push(...shapeProblems(profile, 'profile', `${where}.profile`));
  if (found.length) return found;
  if ([...(item.statements || []), ...(item.observations || [])].some((row) => row && 'synthetic' in row && row.synthetic !== true)) found.push(`${where}: a record is marked as not synthetic`);
  if (profile.synthetic !== true) found.push(`${where}: the profile is not marked synthetic`);
  if (typeof item.case_id !== 'string' || !/^[a-z0-9][a-z0-9-]{1,60}$/.test(item.case_id)) found.push(`${where}: the case id must be lowercase letters, digits, and hyphens`);
  found.push(...shapeProblems(profile.assessment, 'assessment', `${where}.assessment`));
  for (const [list, name] of [[profile.stack, 'stack'], [profile.workflows, 'workflow'], [item.statements, 'statement'], [item.observations, 'observation']]) for (const [at, row] of (list || []).entries()) found.push(...shapeProblems(row, name, `${where}.${name} ${at + 1}`));
  for (const list of [profile.forbidden, profile.goals]) if ((list || []).some((row) => typeof row !== 'string')) found.push(`${where}: a list holds something that is not text`);
  if (REAL_LOOKING.test(JSON.stringify(item))) found.push(`${where}: it contains something that looks like a real contact detail`);
  return found;
}

// Verified evidence about software the case names. Shared by every arm.
function evidenceFor(id) {
  if (!id) return [];
  const systems = loadStatusSystems();
  const saved = systems.systems.find((row) => row.id === id);
  if (!saved) throw new Error(`Unknown software record ${id}`);
  return currentSystem(saved, claimIndex(systems, Date.parse(systems.retrieval.as_of))).levers;
}
// Only these fields reach a method. The family, the author, and any pair id stay outside.
const facts = ({ case_id: id, profile, statements = [], observations = [], system = null }) => ({ case_id: id, profile, statements, observations, system });

function parseSet(bytes) {
  let set;
  try { set = JSON.parse(bytes.toString('utf8')); } catch { throw new Error('Input refused: the file is not JSON'); }
  assertNoAnswers({ ...set, answer_key_sha256: undefined }.cases, 'cases');
  const found = shapeProblems(set, 'set', 'set');
  if (!found.length) set.cases.forEach((item, index) => found.push(...caseProblems(item, index)));
  if (found.length) throw new Error(`Input refused: ${found.slice(0, 6).join('; ')}`);
  const ids = set.cases.map((row) => row.case_id);
  if (new Set(ids).size !== ids.length) throw new Error('Input refused: a case id appears twice');
  return set;
}

// `list` is the reviewed input list. A model run also needs a named reviewer on it.
function loadSet(file, { list, purpose, live = false }) {
  if (!PURPOSES.includes(purpose)) throw new Error(`Input refused: unknown purpose ${purpose}`);
  const bytes = fs.readFileSync(file);
  const digest = sha(bytes);
  const entry = (list?.entries || []).find((row) => row.sha256 === digest);
  if (!entry) throw new Error('Input refused: this exact file is not on the input list');
  if (entry.bytes !== bytes.length || entry.synthetic !== true || !Number.isInteger(entry.version) || entry.version < 1) throw new Error('Input refused: the entry on the input list is not complete');
  if (!Array.isArray(entry.purposes) || !entry.purposes.includes(purpose)) throw new Error(`Input refused: the file is not approved for ${purpose}`);
  if (live && (!list.reviewed_by || !/^\d{4}-\d{2}-\d{2}$/.test(list.reviewed_on || ''))) throw new Error('Input refused: nobody has reviewed the input list');
  const set = parseSet(bytes);
  const ids = set.cases.map((row) => row.case_id);
  if (JSON.stringify([...ids].sort()) !== JSON.stringify([...(entry.case_ids || [])].sort())) throw new Error('Input refused: the case ids differ from the input list');
  const cases = set.cases.map((record) => { const data = readCase(facts(record), { evidence: evidenceFor(record.system) }); accepted.add(data); return { record, input: facts(record), data }; });
  return { set, sha256: digest, bytes: bytes.length, version: entry.version, cases };
}

// Makes one entry for the list. A person must review the file before the list is signed.
function describeSet(file, { purposes, version }) {
  const bytes = fs.readFileSync(file);
  const set = parseSet(bytes);
  return { sha256: sha(bytes), bytes: bytes.length, version, purposes, synthetic: true, case_ids: set.cases.map((row) => row.case_id) };
}

module.exports = { PURPOSES, admitted, loadSet, describeSet, parseSet, facts, evidenceFor };
