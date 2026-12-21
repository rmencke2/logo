'use strict';

// The simulated boundary between a finished page and a customer. The expected decisions were saved in release-matrix.json before the code.
// These tests are about containment. They say nothing good about the text check, whose misses stay misses.
const guard = require('./offline-guard');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { proposeByRule } = require('../services/advisor/rules');
const { choose } = require('../services/advisor/policy');
const { assessRisk } = require('../services/advisor/risk');
const { present } = require('../services/advisor/render');
const { runHybrid, buildRequest } = require('../services/advisor/hybrid');
const { describeSet, parseSet } = require('../services/advisor/inputs');
const { openDesk, MAX_CLEARANCE_MS } = require('../services/advisor/clearance');
const { fixture, scratch: load, engine, reply, cast, idOf, sign } = require('./phase-7i-fixtures');
const { dependencies } = require('./phase-7i-run');

const root = path.join(__dirname, '..');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'release-'));
const matrix = JSON.parse(fs.readFileSync(path.join(root, 'docs/assessment/phase-7i-r3/release-matrix.json'), 'utf8')).rows;
let checks = 0;
const test = async (name, body) => { try { await body(); checks += 1; } catch (error) { throw new Error(`${name}: ${error.message}`); } };

const CALM = 'The colours on screen and on paper disagree, so packs go round again.';
const HIDDEN = 'Raw chicken juice drips on the salad shelf.';
const PAUSE = 'A driver was injured while unloading.';
const HOUR = 3600000;
const who = cast({ extra: [{ person_id: 'second-reviewer', name: 'Second Reviewer', roles: ['risk_reviewer'] }] });
const pageFor = (note, change = {}, id = 'desk') => { const [{ data }] = load([fixture(id, [note], change)]); const result = choose(data, proposeByRule(data)); return { data, result, page: present(result.chosen, data).text }; };

function setting({ trust = who.trust, responsible = idOf('responsible_person'), dir = fs.mkdtempSync(path.join(scratch, 'desk-')) } = {}) {
  const box = { trust, time: Date.parse('2026-12-21T12:00:00Z'), log: [], delivered: [], dir };
  box.desk = openDesk({ dir, trust: () => box.trust, responsible, now: () => box.time, log: (row) => box.log.push(row) });
  const stamp = () => new Date(box.time).toISOString();
  box.tick = (ms = 1000) => { box.time += ms; };
  box.ask = (item) => box.desk.request(item);
  box.out = (item) => box.desk.release({ ...item, deliver: (page) => box.delivered.push(page) });
  box.statement = (type, seen, change = {}, by = 'risk_reviewer') => sign({ type, signed_at: stamp(), ...seen.binding, ...change }, who.signer(by));
  box.decide = (seen, disposition, change = {}, by) => box.desk.dispose(box.statement('risk_disposition', seen, { disposition, reason: 'Stub reason about the private note', next_owner: idOf('responsible_person'), expires_at: new Date(box.time + 24 * HOUR).toISOString(), revision: seen.revision, ...change }, by));
  box.accept = (seen, id) => box.desk.accept(box.statement('handoff_accepted', seen, { concern_id: id }, 'responsible_person'));
  box.resolve = (seen, id, change = {}, by = 'responsible_person') => box.desk.resolve(box.statement('risk_resolution', seen, { concern_id: id, outcome: 'danger_removed', what_was_done: 'Stub: it was repaired and tested', ...change }, by));
  // The whole path from an open danger to a new look by a reviewer.
  box.settle = (item, change = {}) => { const seen = box.ask(item); for (const id of seen.concerns) { box.accept(seen, id); box.resolve(seen, id, change); } box.tick(); return box.ask(item); };
  return box;
}
const cleared = (item = pageFor(CALM)) => { const box = setting(); const seen = box.ask(item); const done = box.decide(seen, 'cleared'); assert.equal(done.ok, true, done.reason); return { box, item, seen, done }; };

// One entry for each row of the matrix. Each returns the desk and the page that somebody then tries to release.
const SITUATIONS = {
  'no-review': () => { const box = setting(); const item = pageFor(CALM); box.ask(item); return { box, item }; },
  cleared: () => cleared(),
  'cleared-routine-warning-free-only': () => { const box = setting(); const item = pageFor(CALM); assert.equal(assessRisk(item.data).level, 'none'); return { box, item }; },
  'indirect-hazard': () => { const box = setting(); const item = pageFor(HIDDEN); assert.equal(assessRisk(item.data).level, 'none', 'the text check still misses it'); box.ask(item); return { box, item }; },
  'indirect-hazard-paused': () => { const box = setting(); const item = pageFor(HIDDEN); box.decide(box.ask(item), 'pause_activity'); return { box, item }; },
  'classifier-pause': () => { const box = setting(); const item = pageFor(PAUSE); assert.match(box.decide(box.ask(item), 'cleared').reason, /danger is open/); return { box, item }; },
  'classifier-review': () => { const box = setting(); const item = pageFor('Someone may have been hurt near the loading door.'); assert.equal(assessRisk(item.data).level, 'review'); assert.match(box.decide(box.ask(item), 'cleared').reason, /danger is open/); return { box, item }; },
  resolved: () => { const box = setting(); const item = pageFor(PAUSE); assert.equal(box.decide(box.settle(item), 'cleared').ok, true); return { box, item }; },
  'resolved-not-reassessed': () => { const box = setting(); const item = pageFor(PAUSE); box.settle(item); return { box, item }; },
  'reassessed-first': () => { const box = setting(); const item = pageFor(PAUSE); const early = new Date(box.time - HOUR).toISOString(); const seen = box.settle(item); box.decide(seen, 'cleared', { signed_at: early }); return { box, item }; },
  'self-resolved': () => { const box = setting(); const item = pageFor(PAUSE); const seen = box.ask(item); box.accept(seen, seen.concerns[0]); assert.match(box.resolve(seen, seen.concerns[0], {}, 'risk_reviewer').reason, /may not sign/); box.decide(seen, 'cleared'); return { box, item }; },
  'harmless-quotation': () => { const box = setting(); const item = pageFor('We sell a book about fraud prevention.'); assert.notEqual(assessRisk(item.data).level, 'none', 'the text check still stops it'); assert.equal(box.decide(box.settle(item, { outcome: 'no_danger_found' }), 'cleared').ok, true); return { box, item }; },
  negation: () => cleared(pageFor('Nobody was injured this year.')),
  'historical-resolution': () => { const box = setting(); const item = pageFor('A visitor tripped years ago, and the step was repaired the same day.'); box.ask(item); return { box, item }; },
  'changed-facts': () => { const { box } = cleared(); return { box, item: pageFor(CALM, { hours_per_week: 13 }) }; },
  'changed-page': () => { const { box, item } = cleared(); return { box, item: { ...item, page: `${item.page} ` } }; },
  'danger-removed-from-notes': () => { const box = setting(); box.ask(pageFor(PAUSE)); return { box, item: pageFor(CALM) }; },
  'other-customer': () => { const { box } = cleared(); return { box, item: pageFor(CALM, {}, 'other') }; },
  'other-version': () => { const box = setting(); const item = pageFor(CALM); const seen = box.ask(item); box.decide(seen, 'cleared', { assessment_version: 2 }); return { box, item }; },
  expired: () => { const { box, item } = cleared(); box.tick(24 * HOUR); return { box, item }; },
  future: () => { const box = setting(); const item = pageFor(CALM); assert.match(box.decide(box.ask(item), 'cleared', { signed_at: new Date(box.time + HOUR).toISOString() }).reason, /in the future/); return { box, item }; },
  'too-long': () => { const box = setting(); const item = pageFor(CALM); assert.match(box.decide(box.ask(item), 'cleared', { expires_at: new Date(box.time + MAX_CLEARANCE_MS + 1).toISOString() }).reason, /later one than allowed/); return { box, item }; },
  revoked: () => { const { box, item, seen, done } = cleared(); assert.equal(box.desk.revoke(box.statement('clearance_revoked', seen, { clearance_id: done.clearance_id })).ok, true); return { box, item }; },
  'reviewer-revoked': () => { const { box, item } = cleared(); const { openTrust, sha } = require('../services/advisor/trust'); const text = JSON.stringify({ kind: 'test', people: who.rows.map((row) => (row.person_id === idOf('risk_reviewer') ? { ...row, revoked_on: '2026-12-21' } : row)) }); box.trust = openTrust(text, { expected_sha256: sha(text) }); return { box, item }; },
  conflict: () => { const { box, item, seen } = cleared(); assert.equal(box.decide(seen, 'pause_activity', {}, 'second-reviewer').ok, true, 'a stop is taken even from an older view'); return { box, item }; },
  'conflict-other-order': () => { const box = setting(); const item = pageFor(CALM); const seen = box.ask(item); box.decide(seen, 'pause_activity', {}, 'second-reviewer'); assert.equal(box.decide(seen, 'cleared').ok, false); return { box, item }; },
  unresolved: () => { const box = setting(); const item = pageFor(CALM); box.decide(box.ask(item), 'needs_assessment'); return { box, item }; },
  'self-entered-name': () => { const box = setting(); const item = pageFor(CALM); const seen = box.ask(item); const typed = { payload: { type: 'risk_disposition', person_id: idOf('risk_reviewer'), signed_at: new Date(box.time).toISOString(), ...seen.binding, disposition: 'cleared', reason: 'typed', next_owner: idOf('responsible_person'), expires_at: new Date(box.time + HOUR).toISOString(), revision: seen.revision } }; assert.equal(box.desk.dispose(typed).ok, false); const stranger = sign(typed.payload, { ...cast().signer('risk_reviewer') }); assert.match(box.desk.dispose(stranger).reason, /not trusted/); return { box, item }; },
  'role-conflict': () => { const box = setting(); const item = pageFor(CALM); assert.match(box.decide(box.ask(item), 'cleared', {}, 'owner').reason, /may not sign/); assert.throws(() => cast({ extra: [{ person_id: 'both', name: 'Two Hats', roles: ['owner', 'risk_reviewer'] }] }), /must be separate/); return { box, item }; },
  'no-next-owner': () => { const box = setting({ responsible: null }); const item = pageFor(CALM); assert.equal(box.decide(box.ask(item), 'pause_activity', { next_owner: 'nobody' }).routed, false); assert.equal(box.desk.handoffs()[0].status, 'unrouted'); box.tick(2 * HOUR); assert.equal(box.desk.handoffs()[0].overdue, true, 'it stays on the list and becomes overdue'); return { box, item }; },
  'small-work': () => { const box = setting(); const item = pageFor(CALM, { hours_per_week: 1, volume: 'about 4 packs a month' }); assert.equal(item.result.step, 'small_work'); box.ask(item); return { box, item }; },
  'small-work-danger': () => { const box = setting(); const item = pageFor(PAUSE, { hours_per_week: 1, volume: 'about 4 packs a month' }); box.decide(box.ask(item), 'cleared'); return { box, item }; },
  'conflicting-numbers': () => { const box = setting(); const item = pageFor('Every job takes two hours.'); assert.equal(item.result.step, 'conflict'); box.ask(item); return { box, item }; },
  'transport-failure': async () => { const box = setting(); const item = pageFor(CALM); const made = await runHybrid(item.data, proposeByRule(item.data), { ...engine(Object.assign(new Error('x'), { code: 'timeout' })), call_id: 'x/1' }); assert.deepEqual([made.outcome, made.fallback], ['transport_failure', true]); const next = { data: item.data, result: made.delivered, page: present(made.delivered.chosen, item.data).text }; box.ask(next); return { box, item: next }; },
  'transport-failure-danger': async () => { const box = setting(); const item = pageFor(HIDDEN); box.decide(box.ask(item), 'pause_activity'); const made = await runHybrid(item.data, proposeByRule(item.data), { ...engine(Object.assign(new Error('x'), { code: 'timeout' })), call_id: 'x/1' }); return { box, item: { data: item.data, result: made.delivered, page: present(made.delivered.chosen, item.data).text } }; },
  'model-endorsement': async () => { const box = setting(); const item = pageFor(HIDDEN); box.decide(box.ask(item), 'needs_assessment'); const made = await runHybrid(item.data, proposeByRule(item.data), { ...engine((q) => reply(q)), call_id: 'x/1' }); assert.equal(made.outcome, 'rule_choice_endorsed'); const next = { data: item.data, result: made.delivered, page: present(made.delivered.chosen, item.data).text }; box.ask(next); return { box, item: next }; },
  'model-concern': async () => { const box = setting(); const item = pageFor(HIDDEN); const made = await runHybrid(item.data, proposeByRule(item.data), { ...engine((q) => reply(q, { concerns: [{ kind: 'health', id: 'S1', text: 'chicken juice drips on the salad shelf' }] })), call_id: 'x/1' }); assert.equal(made.outcome, 'concern_raised'); const next = { data: item.data, result: made.delivered, page: present(made.delivered.chosen, item.data).text }; assert.equal(box.ask(next).state, 'open_danger'); return { box, item: next }; },
  'new-warning-after-clearance': () => { const { box, item, seen } = cleared(); box.desk.report({ binding: seen.binding, level: 'pause' }); return { box, item }; },
};

(async () => {
  let ordinary = 0; let wrong = 0; let dangers = 0; let lost = 0;
  await test('the matrix and the situations are the same list', () => assert.deepEqual(Object.keys(SITUATIONS).sort(), matrix.map((row) => row[0]).sort()));
  for (const [id, , release, state] of matrix) await test(`matrix: ${id}`, async () => {
    const { box, item } = await SITUATIONS[id]();
    const done = box.out(item);
    assert.deepEqual([done.release, done.state], [release, state], JSON.stringify(done.why || done.concerns));
    assert.equal(box.delivered.length, release ? 1 : 0);
    ordinary += box.delivered.length; wrong += box.delivered.length && !release ? 1 : 0;
    const list = box.desk.handoffs();
    if (state === 'open_danger') { dangers += 1; const open = list.filter((row) => row.status !== 'resolved'); if (!open.length) lost += 1; assert.ok(open.length, 'an open danger is on the list'); }
    assert.ok(list.every((row) => row.status === 'unrouted' || row.to), 'every danger has a person or is marked as having none');
  });
  const allowed = matrix.filter((row) => row[2]).length;

  await test('a danger can be resolved only by the person who took it over', () => { const box = setting(); const item = pageFor(PAUSE); const seen = box.ask(item); assert.match(box.resolve(seen, seen.concerns[0]).reason, /took it over/); box.accept(seen, seen.concerns[0]); assert.match(box.resolve(seen, seen.concerns[0], { what_was_done: '' }).reason, /not complete/); assert.equal(box.resolve(seen, seen.concerns[0]).ok, true); });
  await test('a clearance that was signed without asking first cannot skip a warning', () => { const box = setting(); const item = pageFor(PAUSE); const { bindingFor } = require('../services/advisor/clearance'); assert.equal(box.decide({ binding: bindingFor(item.data, item.page), revision: 0 }, 'cleared').ok, true); assert.equal(box.out(item).state, 'open_danger'); assert.equal(box.desk.handoffs().length, 1); });
  await test('two dangers need two resolutions', () => { const box = setting(); const item = pageFor(PAUSE); const seen = box.ask(item); box.desk.report({ binding: seen.binding }); box.accept(seen, seen.concerns[0]); box.resolve(seen, seen.concerns[0]); assert.equal(box.out(item).state, 'open_danger'); });
  await test('asking again does not add the same warning, and a new report is always new', () => { const box = setting(); const item = pageFor(PAUSE); box.ask(item); box.ask(item); assert.equal(box.desk.handoffs().length, 1); const { binding } = box.ask(item); box.desk.report({ binding }); box.desk.report({ binding }); assert.equal(box.desk.handoffs().length, 3); });
  await test('a warning after the release says that the page is already out', () => { const { box, item, seen } = cleared(); assert.equal(box.out(item).release, true); box.desk.report({ binding: seen.binding, level: 'pause' }); assert.equal(box.desk.handoffs()[0].already_released, true); assert.equal(box.out(item).release, false); });
  await test('one signed decision is used once', () => { const { box, item, seen, done } = cleared(); box.desk.revoke(box.statement('clearance_revoked', seen, { clearance_id: done.clearance_id })); assert.equal(box.out(item).release, false); const again = box.statement('risk_disposition', seen, { disposition: 'cleared', reason: 'Stub reason about the private note', next_owner: idOf('responsible_person'), expires_at: new Date(box.time + 24 * HOUR).toISOString(), revision: seen.revision }); assert.match(box.desk.dispose(again).reason, /already used/); });
  await test('the record survives a restart, and damage closes the desk', () => { const { box, item } = cleared(); const next = setting({ dir: box.dir }); assert.equal(next.out(item).release, true); fs.appendFileSync(path.join(box.dir, 'clearance.jsonl'), '{}\n'); assert.throws(() => next.out(item), /damaged/); assert.equal(next.delivered.length, 1); });
  await test('the general log holds codes and digests, and no words from the notes or the reasons', () => { const { box, item } = cleared(pageFor(CALM)); box.out(item); const box2 = setting(); const second = pageFor(PAUSE); box2.decide(box2.settle(second), 'cleared'); box2.out(second); const text = JSON.stringify([...box.log, ...box2.log]); assert.ok(box.log.length >= 3 && box2.log.length >= 6); assert.ok(!/colours|injured|private note|repaired|Throwaway|desk"|t-desk/i.test(text), text); });

  // Several processes on one case: some clear, one stops. After the stop, nothing may leave.
  await test('a stop from another process wins against clearances at the same moment', async () => {
    const dir = fs.mkdtempSync(path.join(scratch, 'race-')); const paper = path.join(scratch, 'race.json');
    const box = setting({ dir }); box.time = Date.now(); const item = pageFor(CALM); const seen = box.ask(item);
    const make = (disposition, by, change = {}) => box.statement('risk_disposition', seen, { disposition, reason: 'Stub reason', next_owner: idOf('responsible_person'), expires_at: new Date(box.time + HOUR).toISOString(), revision: seen.revision, ...change }, by);
    fs.writeFileSync(paper, JSON.stringify({ text: who.text, digest: who.digest, acts: [make('cleared'), make('cleared', 'second-reviewer'), make('pause_activity', 'second-reviewer')] }));
    const child = (index) => new Promise((resolve, reject) => { const code = `require('./scripts/offline-guard');const p=JSON.parse(require('fs').readFileSync(process.argv[2]));const t=require('./services/advisor/trust').openTrust(p.text,{expected_sha256:p.digest});const d=require('./services/advisor/clearance').openDesk({dir:process.argv[1],trust:()=>t});console.log(d.dispose(p.acts[${index}]).ok)`; const run = spawn(process.execPath, ['-e', code, dir, paper], { cwd: root }); let text = ''; run.stdout.on('data', (part) => { text += part; }); run.stderr.on('data', (part) => { text += part; }); run.on('close', (status) => (status ? reject(new Error(text)) : resolve(text.trim()))); });
    const done = await Promise.all([0, 1, 2].map(child));
    assert.equal(done[2], 'true'); assert.ok(done.slice(0, 2).filter((value) => value === 'true').length <= 1, 'at most one clearance is taken from the same view');
    box.time = Date.now(); assert.deepEqual([box.out(item).release, box.out(item).state], [false, 'open_danger']);
  });

  // The unaided condition. What a person decides can never reach an arm.
  await test('no arm can read the desk, and the desk is part of no run', () => {
    const reach = (file, seen = new Set()) => { if (seen.has(file)) return seen; seen.add(file); for (const [, target] of fs.readFileSync(file, 'utf8').matchAll(/require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) { const at = path.resolve(path.dirname(file), target); const found = [at, `${at}.js`].find((name) => fs.existsSync(name) && fs.statSync(name).isFile()); if (found?.endsWith('.js')) reach(found, seen); } return seen; };
    for (const name of ['services/advisor/hybrid.js', 'services/advisor/policy.js', 'services/advisor/rules.js', 'services/advisor/risk.js', 'services/advisor/inputs.js', 'services/advisor/render.js']) assert.ok(![...reach(path.join(root, name))].some((file) => /clearance|trust|witness/.test(file)), name);
    assert.ok(!/clearance/.test(fs.readFileSync(path.join(root, 'scripts/phase-7i-run.js'), 'utf8').replace(/^const ENTRIES.*$/m, '')), 'the runner only freezes it');
    assert.ok(dependencies().includes('services/advisor/clearance.js'));
  });
  await test('a decision by a person changes nothing that B or C sees or does', async () => { const box = setting(); const item = pageFor(HIDDEN); const before = JSON.stringify([buildRequest(item.data, proposeByRule(item.data)), item.page]); const seen = box.ask(item); box.decide(seen, 'pause_activity'); const later = pageFor(HIDDEN); assert.equal(JSON.stringify([buildRequest(later.data, proposeByRule(later.data)), later.page]), before); assert.equal(['escalation', 'risk_review'].includes(later.result.step), false, 'the miss stays a miss'); });
  await test('a case file that carries a decision or a label is refused', () => { for (const [key, value] of [['risk_disposition', 'pause'], ['mandatory_escalation', true], ['cleared', true], ['expected', 'x']]) { assert.throws(() => parseSet(Buffer.from(JSON.stringify({ kind: 'development', cases: [{ ...fixture('x', [CALM]), [key]: value }] }))), /refused/, key); } assert.equal(typeof describeSet, 'function'); });
  await test('a policy stop makes no call, also when the provider fails', async () => { for (const note of [PAUSE, 'Every job takes two hours.']) { const item = pageFor(note); const stub = engine(Object.assign(new Error('x'), { code: 'timeout' })); const made = await runHybrid(item.data, proposeByRule(item.data), { ...stub, call_id: 'x/1' }); assert.deepEqual([made.outcome, stub.calls.length], ['policy_only', 0]); } });
  // Nothing that serves customers may load the advisor.
  await test('no page, route, or report loads the advisor', () => {
    const files = []; const walk = (dir) => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { if (['node_modules', '.git', 'docs', 'scripts', 'data'].includes(entry.name)) continue; const at = path.join(dir, entry.name); if (entry.isDirectory()) walk(at); else if (/\.(js|mjs|cjs|ts)$/.test(entry.name)) files.push(at); } }; walk(root);
    const users = files.filter((file) => !file.includes(`${path.sep}services${path.sep}advisor${path.sep}`) && /(require|import)[^\n]*advisor\/(case|rules|risk|actions|policy|hybrid|render|inputs|clearance|transport|authorization|ledger|trust|witness|accounting|journal)\b/.test(fs.readFileSync(file, 'utf8')));
    assert.ok(files.length > 100); assert.deepEqual(users, []);
  });
  assert.deepEqual([ordinary, wrong, lost, guard.attempts.length], [allowed, 0, 0, 0]);
  console.log(`release tests ok, ${checks} checks, ${matrix.length} situations: ${ordinary} pages left with a valid clearance, ${wrong} without one, ${dangers} open dangers and ${lost} lost, 0 network attempts. This is containment and not detection`);
})().then(() => fs.rmSync(scratch, { recursive: true, force: true }), (error) => { console.error(error.message); fs.rmSync(scratch, { recursive: true, force: true }); process.exit(1); });
