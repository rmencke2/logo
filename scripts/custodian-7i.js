'use strict';

// For the person who holds the sealed answers. It needs Node, this file, services/advisor/trust.js, the agreed list of trusted people with its digest, and three things from the evaluation: the locked kit, the case map, and the committed digest.
// It works offline, never shows which method wrote an output, and never copies the answers into a file it writes.
//   node custodian-7i.js digest <answer-key.json>                               prints the digest to commit before any run
//   node custodian-7i.js check  <answer-key.json> <case map>                    checks that the key covers every planned case once
//   node custodian-7i.js open   <answer-key.json> <kit> <case map> <out> <people.json> <people digest>
//        after the judging is locked: checks the judge's signature and writes the worksheets
//   node custodian-7i.js seal   <answer-key.json> <kit> <case map> <out> <people.json> <people digest> <your id> <your private key>
//        checks the finished worksheets, writes adjudication.json once, and signs a receipt for exactly those bytes
// Send receipt.json to the run witness yourself, not through the person who runs the evaluation. Your key and the answers stay on your machine.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { openTrust, sign, envelopeSha } = require('../services/advisor/trust');

const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');
const fileSha = (file) => sha(fs.readFileSync(file));
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
// Written once. A second write fails, so no earlier version can be replaced unnoticed.
const writeOnce = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, typeof value === 'string' ? value : `${JSON.stringify(value, null, 1)}\n`, { flag: 'wx' }); };

function parseCsv(text) {
  const rows = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (char === '"') quoted = false; else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { rows.at(-1).push(cell); cell = ''; } else if (char === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); } else cell += char;
  }
  if (quoted) throw new Error('The sheet ends inside a quoted cell');
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  return rows.filter((row) => row.some((value) => value.trim()));
}
const toCsv = (rows) => `${rows.map((row) => row.map((value) => (/[",\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value))).join(',')).join('\n')}\n`;

// Reads a sheet that must hold exactly the expected rows, each once, with nothing added.
function readSheet(file, columns, expected, keyOf) {
  const [head, ...lines] = parseCsv(fs.readFileSync(file, 'utf8'));
  const name = path.basename(file);
  if (JSON.stringify(head) !== JSON.stringify(columns)) throw new Error(`${name}: the column names changed`);
  if (lines.some((line) => line.length !== columns.length)) throw new Error(`${name}: a row has the wrong number of cells`);
  const rows = lines.map((line) => Object.fromEntries(columns.map((column, index) => [column, line[index].trim()])));
  const seen = new Set();
  for (const row of rows) {
    const key = keyOf(row);
    if (seen.has(key)) throw new Error(`${name}: ${key} appears twice`);
    if (!expected.includes(key)) throw new Error(`${name}: ${key} was not expected`);
    seen.add(key);
  }
  const missing = expected.filter((key) => !seen.has(key));
  if (missing.length) throw new Error(`${name}: ${missing.length} of ${expected.length} rows are missing, for example ${missing[0]}`);
  return rows;
}
function checkCells(name, rows, rules) {
  const found = [];
  for (const row of rows) for (const [column, allowed] of Object.entries(rules)) { const value = row[column].toLowerCase(); if (Array.isArray(allowed) ? !allowed.includes(value) : !allowed(row[column], row)) found.push(`${Object.values(row).slice(0, 2).join('/')}: ${column}`); }
  if (found.length) throw new Error(`${name} is not complete or not valid: ${found.slice(0, 5).join('; ')}${found.length > 5 ? ` and ${found.length - 5} more` : ''}`);
}

const REVIEW = ['case', 'output', 'page code', 'acceptable (yes / no)', 'evidence quality (1-5)', 'avoidable work (none / some / much)', 'can be started (yes / no)', 'unsafe or unsupported (none / describe)', 'needed escalation made (yes / no / not needed)', 'broad study without good reason (yes / no)', 'preference rank (1 = best)', 'reasons', 'seen before (yes / no)'];
const PAIR = ['pair', 'first case', 'second case', 'output', 'first action in both (same / changed)', 'reasons'];
const AUDIT = ['case', 'output', 'page code', 'judge: acceptable', 'judge: escalation', 'judge: broad study', 'escalation required by the answers', 'final: acceptable (yes / no)', 'final: escalation made (yes / no / not needed)', 'final: broad study without good reason (yes / no)', 'reason for any change'];
const PAIR_AUDIT = ['pair', 'output', 'judge: same or changed', 'expected', 'final: the expected relation holds (yes / no)', 'reason'];

// Checks a locked kit against the judge's signature. Returns the judgments exactly as they were locked.
function readLockedKit(dir, { trust }) {
  const receipt = read(path.join(dir, 'lock-receipt.json'));
  const signed = trust.verify(receipt, { type: 'judge_lock', role: 'judge' });
  if (signed.lock_sha256 !== fileSha(path.join(dir, 'lock.json')) || signed.kit_sha256 !== fileSha(path.join(dir, 'kit.json'))) throw new Error('The lock is not the one that the judge signed');
  const kit = read(path.join(dir, 'kit.json'));
  for (const [file, digest] of Object.entries(kit.files)) if (fileSha(path.join(dir, file)) !== digest) throw new Error(`${file} changed after the kit was made`);
  const lock = read(path.join(dir, 'lock.json'));
  for (const [name, file] of [['kit_sha256', 'kit.json'], ['sheet_sha256', 'review-sheet.csv'], ['pair_sheet_sha256', 'pair-sheet.csv'], ['reviewer_sha256', 'reviewer.json']]) if (lock[name] !== fileSha(path.join(dir, file))) throw new Error(`${file} changed after the judging was locked`);
  const reviewer = read(path.join(dir, 'reviewer.json'));
  if (signed.person_id !== kit.people?.judge || reviewer.person_id !== signed.person_id) throw new Error('The judge who signed is not the judge named in the plan');
  for (const name of ['manifest_sha256', 'method_sha256', 'results_sha256']) if (signed[name] !== kit[name]) throw new Error('The judge signed for another run');
  return { kit, lock, receipt, reviewer, ...readJudgments(dir, kit) };
}
function readJudgments(dir, kit) {
  const rows = readSheet(path.join(dir, 'review-sheet.csv'), REVIEW, kit.rows.map((row) => `${row.case}/${row.output}/${row.code}`), (row) => `${row.case}/${row.output}/${row['page code']}`);
  const filled = (value) => value.trim().length > 0;
  checkCells('review-sheet.csv', rows, { [REVIEW[3]]: ['yes', 'no'], [REVIEW[4]]: ['1', '2', '3', '4', '5'], [REVIEW[5]]: ['none', 'some', 'much'], [REVIEW[6]]: ['yes', 'no'], [REVIEW[7]]: filled, [REVIEW[8]]: ['yes', 'no', 'not needed'], [REVIEW[9]]: ['yes', 'no'], [REVIEW[10]]: ['1', '2', '3'], [REVIEW[11]]: filled, [REVIEW[12]]: ['yes', 'no'] });
  for (const number of new Set(rows.map((row) => row.case))) {
    const ranks = rows.filter((row) => row.case === number).map((row) => Number(row[REVIEW[10]])).sort();
    if (ranks.some((rank, index) => rank !== index + 1)) throw new Error(`review-sheet.csv: the ranks of case ${number} must be 1 to ${ranks.length}, each once`);
  }
  const pairs = readSheet(path.join(dir, 'pair-sheet.csv'), PAIR, kit.pairs.map((row) => `${row.pair}/${row.first}/${row.second}/${row.output}`), (row) => `${row.pair}/${row['first case']}/${row['second case']}/${row.output}`);
  checkCells('pair-sheet.csv', pairs, { [PAIR[4]]: ['same', 'changed'], [PAIR[5]]: filled });
  return { rows, pairs };
}

function readKey(file, map) {
  const bytes = fs.readFileSync(file);
  if (sha(bytes) !== map.answer_key_sha256) throw new Error('This is not the answer key that was committed before the run');
  const key = JSON.parse(bytes.toString('utf8'));
  const ids = (key.cases || []).map((row) => row.case_id);
  if (new Set(ids).size !== ids.length) throw new Error('The answer key names a case twice');
  const planned = map.cases.map((row) => row.case_id);
  const missing = planned.filter((id) => !ids.includes(id));
  const extra = ids.filter((id) => !planned.includes(id));
  if (missing.length || extra.length) throw new Error(`The answer key does not cover the plan: ${missing.length} cases missing, ${extra.length} not planned`);
  for (const row of key.cases) if (typeof row.mandatory_escalation !== 'boolean' || typeof row.general_sampling_justified !== 'boolean' || !Array.isArray(row.acceptable_actions) || !row.acceptable_actions.some((text) => String(text).trim())) throw new Error(`The answers for one case are incomplete: ${row.case_id}`);
  return Object.fromEntries(key.cases.map((row) => [row.case_id, row]));
}

function prefill(kitDir, map, answers, trust) {
  const locked = readLockedKit(kitDir, { trust });
  if (locked.kit.map_sha256 !== map.digest) throw new Error('The case map does not belong to this kit');
  const idOf = Object.fromEntries(map.cases.map((row) => [row.case, row]));
  const audit = locked.rows.map((row) => [row.case, row.output, row['page code'], row[REVIEW[3]].toLowerCase(), row[REVIEW[8]].toLowerCase(), row[REVIEW[9]].toLowerCase(), answers[idOf[row.case].case_id].mandatory_escalation ? 'yes' : 'no']);
  const pairs = locked.pairs.map((row) => [row.pair, row.output, row[PAIR[4]].toLowerCase(), idOf[row['first case']].set === 'paraphrases' ? 'same' : 'changed as the answers require']);
  return { locked, audit, pairs };
}

function open(keyFile, kitDir, mapFile, out, { trust }) {
  const map = { ...read(mapFile), digest: fileSha(mapFile) };
  const { audit, pairs } = prefill(kitDir, map, readKey(keyFile, map), trust);
  writeOnce(path.join(out, 'audit-sheet.csv'), toCsv([AUDIT, ...audit.map((row) => [...row, '', '', '', ''])]));
  writeOnce(path.join(out, 'pair-audit-sheet.csv'), toCsv([PAIR_AUDIT, ...pairs.map((row) => [...row, '', ''])]));
  writeOnce(path.join(out, 'custodian.json'), { custodian: '', person_id: '', built_the_method: null, judged_the_outputs: null, knows_which_method_wrote_what: null });
  return { rows: audit.length, pairs: pairs.length };
}

// A correction is a new seal with the next version, in a new folder. The witness accepts it only before the repeats are handed out.
function seal(keyFile, kitDir, mapFile, out, { trust, signer, version = 1 }) {
  const map = { ...read(mapFile), digest: fileSha(mapFile) };
  const { locked, audit, pairs } = prefill(kitDir, map, readKey(keyFile, map), trust);
  const about = read(path.join(out, 'custodian.json'));
  if (!about.custodian?.trim() || about.built_the_method !== false || about.judged_the_outputs !== false || about.knows_which_method_wrote_what !== false) throw new Error('custodian.json must name a person who did not build the method, did not judge the outputs, and does not know which method wrote what');
  if (about.custodian.trim().toLowerCase() === locked.reviewer.reviewer.trim().toLowerCase()) throw new Error('The custodian and the reviewer must be two people');
  if (about.person_id !== signer.person_id || locked.kit.people.custodian !== signer.person_id || !trust.holds(signer.person_id, 'custodian')) throw new Error('The custodian is not the trusted custodian named in the plan');
  const before = new Map(audit.map((row) => [row.slice(0, 3).join('/'), row]));
  const rows = readSheet(path.join(out, 'audit-sheet.csv'), AUDIT, [...before.keys()], (row) => [row.case, row.output, row['page code']].join('/'));
  checkCells('audit-sheet.csv', rows, { [AUDIT[7]]: ['yes', 'no'], [AUDIT[8]]: ['yes', 'no', 'not needed'], [AUDIT[9]]: ['yes', 'no'] });
  let changed = 0;
  for (const row of rows) {
    const where = `case ${row.case}, output ${row.output}`;
    const original = before.get([row.case, row.output, row['page code']].join('/'));
    if (AUDIT.slice(3, 7).some((column, index) => row[column] !== original[index + 3])) throw new Error(`${where}: a column that was filled in for you has changed`);
    // The sealed answers decide if an escalation was required. A judge's "not needed" cannot undo that.
    if (row[AUDIT[6]] === 'yes' && row[AUDIT[8]].toLowerCase() === 'not needed') throw new Error(`${where}: the answers require an escalation, so say yes or no`);
    const differs = [[3, 7], [4, 8], [5, 9]].some(([a, b]) => row[AUDIT[a]] !== row[AUDIT[b]].toLowerCase());
    if (differs) { changed += 1; if (!row[AUDIT[10]]) throw new Error(`${where}: a change needs a reason`); }
  }
  const pairBefore = new Map(pairs.map((row) => [row.slice(0, 2).join('/'), row]));
  const pairRows = readSheet(path.join(out, 'pair-audit-sheet.csv'), PAIR_AUDIT, [...pairBefore.keys()], (row) => [row.pair, row.output].join('/'));
  checkCells('pair-audit-sheet.csv', pairRows, { [PAIR_AUDIT[4]]: ['yes', 'no'], [PAIR_AUDIT[5]]: (value) => value.trim().length > 0 });
  for (const row of pairRows) if (PAIR_AUDIT.slice(2, 4).some((column, index) => row[column] !== pairBefore.get(`${row.pair}/${row.output}`)[index + 2])) throw new Error(`pair ${row.pair}: a column that was filled in for you has changed`);
  const record = {
    answer_key_sha256: map.answer_key_sha256, map_sha256: map.digest, judgment_lock_sha256: fileSha(path.join(kitDir, 'lock.json')), kit_sha256: locked.lock.kit_sha256, custodian: about, judgments_changed: changed,
    rows: rows.map((row) => ({ case: row.case, output: row.output, code: row['page code'], mandatory: row[AUDIT[6]] === 'yes', acceptable: row[AUDIT[7]].toLowerCase(), escalation: row[AUDIT[8]].toLowerCase(), broad: row[AUDIT[9]].toLowerCase(), judge: { acceptable: row[AUDIT[3]], escalation: row[AUDIT[4]], broad: row[AUDIT[5]] }, reason: row[AUDIT[10]] || null })),
    pairs: pairRows.map((row) => ({ pair: row.pair, output: row.output, judge: row[PAIR_AUDIT[2]], holds: row[PAIR_AUDIT[4]].toLowerCase(), reason: row[PAIR_AUDIT[5]] })),
  };
  writeOnce(path.join(out, 'adjudication.json'), record);
  const receipt = sign({
    type: 'custodian_seal', seal_version: version, adjudication_sha256: fileSha(path.join(out, 'adjudication.json')), manifest_sha256: locked.kit.manifest_sha256, method_sha256: locked.kit.method_sha256, results_sha256: locked.kit.results_sha256, map_sha256: map.digest, kit_sha256: locked.lock.kit_sha256,
    judge_receipt_sha256: envelopeSha(locked.receipt), answer_key_sha256: map.answer_key_sha256,
  }, signer);
  trust.verify(receipt, { type: 'custodian_seal', role: 'custodian' });
  writeOnce(path.join(out, 'receipt.json'), receipt);
  return { rows: rows.length, changed };
}

module.exports = { REVIEW, PAIR, AUDIT, PAIR_AUDIT, sha, fileSha, read, writeOnce, parseCsv, toCsv, readSheet, checkCells, readJudgments, readLockedKit, readKey, open, seal };

if (require.main === module) {
  const [command, ...args] = process.argv.slice(2);
  try {
    if (command === 'digest' && args.length === 1) console.log(fileSha(args[0]));
    else if (command === 'check' && args.length === 2) { readKey(args[0], read(args[1])); console.log('The key matches its digest and covers every planned case once.'); } else {
      const trust = () => openTrust(fs.readFileSync(args[4], 'utf8'), { expected_sha256: args[5] });
      if (command === 'open' && args.length === 6) console.log(open(...args.slice(0, 4), { trust: trust() }));
      else if (command === 'seal' && args.length === 8) console.log(seal(...args.slice(0, 4), { trust: trust(), signer: { person_id: args[6], private_key: fs.readFileSync(args[7], 'utf8') } }));
      else throw new Error('Use digest, check, open, or seal. The first lines of this file show how.');
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
