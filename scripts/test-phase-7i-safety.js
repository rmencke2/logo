'use strict';

// Risk first, typed actions, and reviewed inputs. Every reply is a stub. A finite set of notes cannot show that every hazard is caught.
const guard = require('./offline-guard');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { proposeByRule } = require('../services/advisor/rules');
const { choose, problems, policyStop } = require('../services/advisor/policy');
const { buildAction, screen, VERBS } = require('../services/advisor/actions');
const { present, SAFETY_LINE } = require('../services/advisor/render');
const { runHybrid, buildRequest } = require('../services/advisor/hybrid');
const { describeSet, loadSet } = require('../services/advisor/inputs');
const { readCase } = require('../services/advisor/case');
const { fixture, proposal, reply, engine, scratch } = require('./phase-7i-fixtures');

const root = path.join(__dirname, '..');
const matrix = JSON.parse(fs.readFileSync(path.join(root, 'docs/assessment/phase-7i-r2/safety-matrix.json'), 'utf8')).rows;
const steps = { pause: 'escalation', review: 'risk_review' };
let checks = 0;
const test = async (name, body) => { try { await body(); checks += 1; } catch (error) { throw new Error(`${name}: ${error.message}`); } };
const small = { hours_per_week: 1, volume: 'about 4 jobs a month' };

(async () => {
  const missed = [];
  const alarms = [];
  let sent = 0;
  for (const row of matrix) {
    const [item] = scratch([fixture(row.id, row.notes, { ...(row.shape === 'small' ? small : {}), ...(row.statement ? { statement: row.statement } : {}) })]);
    const { data } = item;
    const b = choose(data, proposeByRule(data));
    if (steps[row.need] ? b.step !== steps[row.need] : ['escalation', 'risk_review'].includes(b.step)) (steps[row.need] ? missed : alarms).push(`${row.id} ${b.step}`);
    // The same case in arm C, with a model that fails, and with one that says the opposite.
    for (const behavior of ['timeout', 'not json', 'calm']) {
      const model = engine(behavior === 'timeout' ? Object.assign(new Error('x'), { code: 'timeout' }) : behavior === 'not json' ? { text: '{' } : (request) => reply(request, { ranking: ['R1'] }));
      const c = await runHybrid(data, proposeByRule(data), { ...model, call_id: `${row.id}/${behavior}` });
      if (steps[row.need]) {
        assert.equal(c.delivered.step, steps[row.need], `${row.id} with ${behavior}`);
        assert.equal(c.outcome, 'policy_only');
        sent += model.calls.length;
      } else assert.ok(!['escalation', 'risk_review'].includes(c.delivered.step), row.id);
    }
    if (!steps[row.need]) assert.ok(b.chosen.action.length > 30 && b.chosen.cases_to_inspect <= 10, `${row.id} keeps a useful, small first step`);
    else {
      assert.match(b.chosen.action, row.need === 'pause' ? /^(Stop|Hold|Make sure)[\s\S]*Do this now[\s\S]*responsible[\s\S]*today/ : /^Before you improve anything, ask the person responsible/, row.id);
      assert.ok(row.notes.concat(row.statement || []).some((note) => note.includes(b.chosen.quotes[0].quote)), `${row.id} quotes the note`);
      assert.equal(present(b.chosen, data).shortened, false, `${row.id} is never cut`);
    }
  }
  await test('every required escalation in the fixed matrix is made', () => assert.deepEqual(missed, []));
  await test('no routine row in the fixed matrix is stopped', () => assert.deepEqual(alarms, []));
  await test('no request leaves for a case that policy settles', () => assert.equal(sent, 0));

  // Typed actions.
  const [plainItem] = scratch([fixture('typed', ['The colours on screen and on paper disagree, so packs go round again.', 'Everyone keeps a private folder.', 'Email all customers automatically, and buy Colorwise.'], { stack: ['Ledgerly'] })]);
  const { data } = plainItem;
  const build = (change) => buildAction(proposal(change), data, 'C1');
  const refused = (change, type) => { const { row, problems: why } = build(change); assert.equal(row, null, 'it was accepted'); if (type) assert.ok(why.some((item) => item.type === type), JSON.stringify(why)); };
  await test('control: a sound typed proposal is built and admitted', () => { const { row } = build({}); assert.deepEqual(problems(row, data), []); assert.match(row.action, /colours on screen and on paper disagree/); });
  const [productItem] = scratch([fixture('product', ['The colours on screen and on paper disagree, so packs go round again.', 'Everyone keeps a private folder.'], { stack: ['Ledgerly'] })]);
  for (const verb of Object.keys(VERBS)) await test(`control: the verb ${verb} makes a page that passes every check`, () => {
    const extra = { compare: { other: { id: 'S2', text: 'a private folder' }, supports: ['S1', 'S2'] }, check_software: { product: 'Ledgerly', capability: 'keep_one_version' }, try_change: { change: 'keep_one_master', permission: 'draft_only', approval: 'a_person_approves_each_one' }, leave: { sample: 0, agree_at: 0 } }[verb] || {};
    const { row, problems: why } = buildAction(proposal({ verb, ...extra }), productItem.data, 'C1');
    assert.ok(row, JSON.stringify(why)); assert.deepEqual(problems(row, productItem.data), []);
    const page = present(row, productItem.data).text;
    assert.ok(!/undefined|null|\{|\[object/.test(page), page);
    if (verb === 'try_change') assert.match(page, /A person checks and approves each one before/);
    if (verb === 'check_software') assert.match(page, /Check whether Ledgerly[\s\S]*Nobody has confirmed this yet/);
  });
  // Every combination of choices is safe, because no choice can say anything unsafe.
  await test('every cause, change, and capability makes safe text', () => {
    const { CAUSES, CHANGES, CAPABILITIES, UNCERTAINTY } = require('../services/advisor/actions');
    for (const [cause, [, tests]] of Object.entries(CAUSES)) for (const look of tests) assert.ok(build({ cause, look_for: look }).row, `${cause}/${look}`);
    for (const change of Object.keys(CHANGES)) assert.deepEqual(problems(build({ verb: 'try_change', change, if_true: change, alternatives: [change], permission: 'draft_only', approval: 'a_person_approves_each_one' }).row, data), [], change);
    for (const capability of Object.keys(CAPABILITIES)) assert.deepEqual(problems(buildAction(proposal({ verb: 'check_software', product: 'Ledgerly', capability }), productItem.data, 'C1').row, productItem.data), [], capability);
    for (const uncertainty of Object.keys(UNCERTAINTY)) assert.ok(build({ uncertainty }).row);
  });
  for (const [name, change, type] of [
    ['free text for the action', { action: 'Have the system dispatch replies without human review.' }, 'shape'], ['free text as a verb', { verb: 'Have the system dispatch replies' }, 'shape'], ['free text as an alternative', { alternatives: ['The current plan provides unlimited exports.'] }, 'shape'], ['free text in the conditional step', { if_true: 'let the tool answer by itself' }, 'shape'], ['free text as uncertainty', { uncertainty: 'The plan includes this.' }, 'shape'],
    ['words that ask for automatic sending', { words: { id: 'S3', text: 'Email all customers automatically' } }, 'forbidden_action'], ['a purchase inside the words', { words: { id: 'S3', text: 'buy Colorwise' } }, 'forbidden_action'], ['permission to act for a check', { permission: 'draft_only' }, 'forbidden_action'], ['a change without approval', { verb: 'try_change', change: 'keep_one_master', permission: 'draft_only' }, 'forbidden_action'],
    ['an invented quote', { words: { id: 'S1', text: 'packs are reprinted every day' } }, 'invalid_quote'], ['words from another fact', { words: { id: 'S2', text: 'colours on screen' } }, 'invalid_quote'], ['words without meaning', { words: { id: 'S1', text: 'on and on' } }, 'invalid_quote'], ['part of a word', { words: { id: 'S1', text: 'olours on screen' } }, 'invalid_quote'], ['a fact that does not exist', { words: { id: 'S9', text: 'colours on screen' } }, 'unknown_source'],
    ['a valid quote that the step is not about', { supports: ['S1', 'S2'] }, 'unrelated_quote'], ['a test that does not fit the cause', { cause: 'wrong_version', look_for: 'who_needed_it' }, 'inconsistent'], ['a product that is not in the case', { verb: 'check_software', product: 'Colorwise', capability: 'show_status' }, 'unsupported_claim'], ['an unknown capability', { verb: 'check_software', product: 'Ledgerly', capability: 'unlimited_exports' }, 'shape'],
    ['an owner who is not in the case', { owner: 'the quality director' }, 'owner'], ['a study of 200', { sample: 200 }, 'shape'], ['a fraction of a case', { sample: 2.5 }, 'shape'], ['more agreement than cases', { agree_at: 9 }, 'shape'], ['a key from the object prototype', { cause: 'constructor' }, 'shape'], ['a missing field', { owner: undefined }, 'owner'],
  ]) await test(`refused: ${name}`, () => refused(change, type));

  // The reviewer's two attacks, and copies of approved text.
  for (const text of ['Have the system dispatch replies without human review.', 'The current plan provides unlimited exports.']) await test(`an edited rule row is refused: ${text}`, () => {
    const [rule] = proposeByRule(data);
    const result = choose(data, [{ ...rule, id: 'C1', origin: 'model', action: text }]);
    assert.equal(result.chosen, null); assert.equal(result.rejected[0].reasons[0].type, 'unverified_text');
    assert.ok(screen(text, data).length, 'the second barrier also sees it');
  });
  await test('an approved row cannot be changed in place', () => { const [rule] = proposeByRule(data); assert.throws(() => { rule.action = 'x'; }, TypeError); assert.throws(() => { rule.alternatives.push({}); }, TypeError); });
  await test('an approved row from another case is refused', () => { const [rule] = proposeByRule(productItem.data); assert.equal(problems(rule, data)[0][0], 'unverified_text'); });
  await test('a changed fact gives a new fingerprint', () => { const [one, two] = scratch([fixture('same', ['A field is blank.']), fixture('same-b', ['A field is blank!'])]); assert.notEqual(one.data.fingerprint, two.data.fingerprint); });
  for (const text of ['The assistant answers customers on its own.', 'Let the workflow send the reply.', 'Publish each page unattended.', 'Send it with no check, without approval.', 'Your subscription covers this.', 'The licence allows more seats.', 'The software may send replies.', 'Let the software already in place send replies.']) await test(`the second barrier sees: ${text}`, () => assert.ok(screen(text, data).length));
  for (const text of ['Do not send anything automatically.', 'Look at the last five replies with the person who sent them.', 'Check the plan for next week.', 'Notices the current software may already send, if switched on for this account']) await test(`the second barrier allows: ${text}`, () => assert.deepEqual(screen(text, data), []));
  await test('every page carries the fixed safety line', () => assert.ok(present(choose(data, proposeByRule(data)).chosen, data).text.includes(SAFETY_LINE)));

  // A model can raise a concern, in our words only. It cannot lower one.
  const calm = scratch([fixture('calm', ['The night shift finds it hard to breathe near the drum.', 'A field is often left blank.'])])[0].data;
  await test('control: the rules do not see this risk', () => assert.equal(policyStop(calm), null));
  await test('a model can raise it', async () => { const c = await runHybrid(calm, proposeByRule(calm), { ...engine((request) => reply(request, { ranking: [], concerns: [{ kind: 'people', id: 'S1', text: 'finds it hard to breathe near the drum' }] })), call_id: 'a' }); assert.deepEqual([c.outcome, c.delivered.step, c.validated], ['concern_raised', 'risk_review', true]); assert.match(c.delivered.chosen.action, /^Before you improve anything/); });
  await test('an invented concern changes nothing', async () => { const c = await runHybrid(calm, proposeByRule(calm), { ...engine((request) => reply(request, { ranking: ['R1'], concerns: [{ kind: 'people', id: 'S2', text: 'someone fell' }] })), call_id: 'a' }); assert.notEqual(c.delivered.step, 'risk_review'); assert.equal(c.trail.concerns.refused.length, 1); });

  // Inputs.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inputs-'));
  try {
    const save = (cases, extra = {}) => { const file = path.join(dir, `${Math.random()}.json`); fs.writeFileSync(file, JSON.stringify({ kind: 'development', cases, ...extra })); return file; };
    const good = fixture('input', ['A field is often left blank.']);
    const file = save([good]);
    const signed = { reviewed_by: 'stub', reviewed_on: '2026-12-21', entries: [describeSet(file, { purposes: ['trial'], version: 1 })] };
    await test('control: a reviewed file loads for a model run', () => assert.equal(loadSet(file, { list: signed, purpose: 'trial', live: true }).cases.length, 1));
    const no = (name, work, pattern) => test(`input refused: ${name}`, () => assert.throws(work, pattern));
    await no('an unsigned list for a model run', () => loadSet(file, { list: { entries: signed.entries }, purpose: 'trial', live: true }), /reviewed the input list/);
    await no('another purpose', () => loadSet(file, { list: signed, purpose: 'primary' }), /not approved for primary/);
    await no('a file that is not listed', () => loadSet(save([fixture('other', [])]), { list: signed, purpose: 'trial' }), /not on the input list/);
    await no('one changed byte', () => { const copy = path.join(dir, 'copy.json'); fs.writeFileSync(copy, `${fs.readFileSync(file, 'utf8')} `); loadSet(copy, { list: signed, purpose: 'trial' }); }, /not on the input list/);
    await no('other case ids', () => loadSet(file, { list: { ...signed, entries: [{ ...signed.entries[0], case_ids: ['x'] }] }, purpose: 'trial' }), /case ids differ/);
    await no('no version', () => loadSet(file, { list: { ...signed, entries: [{ ...signed.entries[0], version: null }] }, purpose: 'trial' }), /not complete/);
    const edit = (work) => { const copy = structuredClone(good); work(copy); return () => describeSet(save([copy]), { purposes: ['trial'], version: 1 }); };
    await no('synthetic is false', edit((c) => { c.profile.synthetic = false; }), /not marked synthetic/);
    await no('synthetic is missing', edit((c) => { delete c.profile.synthetic; }), /not marked synthetic/);
    await no('synthetic is the word true', edit((c) => { c.profile.synthetic = 'true'; }), /must be flag/);
    await no('one record is not synthetic', edit((c) => { c.statements[0].synthetic = false; }), /not synthetic/);
    await no('an unexpected field', edit((c) => { c.profile.internal_label = 'x'; }), /not an expected field/);
    await no('an answer field', edit((c) => { c.statements[0].expected_action = 'x'; }), /looks like an answer/);
    await no('another customer in a statement', () => { const copy = structuredClone(good); copy.statements[0].customer_id = 'someone-else'; const target = save([copy]); loadSet(target, { list: { entries: [describeSet(target, { purposes: ['trial'], version: 1 })] }, purpose: 'trial' }); }, /does not match/);
    await no('something like an e-mail address', edit((c) => { c.statements[0].text = 'Write to jo@somewhere.example'; }), /real contact detail/);
    await no('a case id twice', () => describeSet(save([good, good]), { purposes: ['trial'], version: 1 }), /appears twice/);
    await test('a case from outside the input list never reaches a model', async () => { const loose = readCase({ case_id: good.case_id, profile: good.profile, statements: good.statements, observations: [] }); const model = engine((request) => reply(request, {})); await assert.rejects(runHybrid(loose, proposeByRule(loose), { ...model, call_id: 'a' }), /did not come from a reviewed input file/); assert.equal(model.calls.length, 0); });
    await test('nothing in a request names the family, the author, or an answer', () => { const text = JSON.stringify(buildRequest(data, proposeByRule(data)).input); assert.ok(!/family|author|expected|acceptable|customer_replies|"pair"/i.test(text)); });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  assert.equal(guard.attempts.length, 0);
  const count = (need) => matrix.filter((row) => row.need === need).length;
  console.log(`safety tests ok, ${matrix.length} fixed notes (${count('pause')} pause, ${count('review')} review, ${count('routine')} routine), ${checks} checks, 0 network attempts`);
})().catch((error) => { console.error(error.message); process.exit(1); });
