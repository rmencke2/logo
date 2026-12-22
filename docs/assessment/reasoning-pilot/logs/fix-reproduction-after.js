'use strict';
// The same three situations against the fixed code. Offline, stubs only.
const root = process.argv[2];
require(`${root}/scripts/offline-guard`);
const pilot = require(`${root}/scripts/reasoning-pilot`);
const { openLedger } = require(`${root}/services/advisor/ledger`);
const crypto = require('crypto'); const fs = require('fs'); const os = require('os'); const path = require('path');
const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
const step = async (name, body) => { try { console.log(`${name}: ${await body()}`); } catch (e) { console.log(`${name}: REFUSED -> ${e.message}`); } };
(async () => {
  const plan = pilot.rehearsalPlan(root); const planSha = sha(JSON.stringify(plan)); const now = Date.parse('2026-12-22T12:00:00Z');
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'repro-'));
  for (const file of [...pilot.dependencies(root), 'docs/assessment/reasoning-pilot/plan.json', pilot.ALLOWED.dev]) { fs.mkdirSync(path.dirname(path.join(base, file)), { recursive: true }); fs.copyFileSync(path.join(root, file), path.join(base, file)); }
  const loaded = pilot.loadCases(path.join(base, pilot.ALLOWED.dev), { base });
  const approval = (cap) => ({ plan_sha256: planSha, approved_by: 'Stub Owner', owner_message: 'STUB', approved_at: '2026-12-22T10:00:00Z', expires_at: '2026-12-23T10:00:00Z', limits: structuredClone(plan.limits), independent_review: { by: 'Stub Reviewer', plan_sha256: planSha, verdict: 'no objection to this exact plan' }, provider_stop: { enforced: true, dedicated_project: true, checked_by: 'Stub Reviewer', checked_at: '2026-12-22T11:00:00Z', hard_limit_micros: cap, used_micros: 0 } });
  for (const cap of [200000000, 10000]) await step(`FINDING 1 provider limit $${cap / 1e6}`, () => JSON.stringify([...pilot.approvalProblems(approval(cap), { plan, planSha, now }), ...pilot.backstopProblems({ approval: approval(cap), plan, planSha, cases: loaded.cases, accounting: { rows: [] } })]));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'repro-run-'));
  const ledger = openLedger(path.join(dir, 'ledger'), { terms: planSha, limits: pilot.limitsOf(plan) });
  await pilot.runPilot({ cases: loaded.cases, plan, planSha, inputSha: loaded.sha256, mode: 'rehearsal', engine: pilot.stubEngine({ plan, ledger }), dir });
  const set = JSON.parse(fs.readFileSync(path.join(base, pilot.ALLOWED.dev), 'utf8')); set.cases[0].notes[0] = 'EDITED AFTER THE RUN.'; fs.writeFileSync(path.join(base, pilot.ALLOWED.dev), JSON.stringify(set));
  const edited = pilot.loadCases(path.join(base, pilot.ALLOWED.dev), { base });
  await step('FINDING 2 edited note, same id', () => JSON.stringify(pilot.exportBlind({ cases: edited.cases, dir, planSha, inputSha: edited.sha256 })));
  await step('FINDING 2 control, unchanged input', () => JSON.stringify(pilot.exportBlind({ cases: loaded.cases, dir, planSha, inputSha: loaded.sha256 })));
  const hdir = fs.mkdtempSync(path.join(os.tmpdir(), 'repro-halt-'));
  const hledger = openLedger(path.join(hdir, 'ledger'), { terms: planSha, limits: pilot.limitsOf(plan) });
  const run = await pilot.runPilot({ cases: loaded.cases, plan, planSha, inputSha: loaded.sha256, mode: 'rehearsal', engine: pilot.stubEngine({ plan, ledger: hledger, script: { 2: Object.assign(new Error('timeout'), { code: 'timeout' }) } }), dir: hdir });
  pilot.exportBlind({ cases: loaded.cases, dir: hdir, planSha, inputSha: loaded.sha256 });
  const blank = fs.readFileSync(path.join(hdir, 'export/judging-sheet.csv'), 'utf8').trim().split('\n');
  const sheet = path.join(hdir, 's.csv'); fs.writeFileSync(sheet, `${[blank[0], ...blank.slice(1).map((l) => `${l.split(',').slice(0, 2).join(',')},yes,yes,yes,0,0,no,none,,STUB`)].join('\n')}\n`);
  pilot.lockJudgments({ dir: hdir, sheetFile: sheet, evaluator: 'STUB', planSha, inputSha: loaded.sha256 });
  const r = pilot.scorePilot({ dir: hdir, plan, planSha, inputSha: loaded.sha256, mode: 'rehearsal', ledger: hledger, write: false });
  await step(`FINDING 3 halted run (${run.halted})`, () => `status=${r.status}; missing=${r.missing.length}; advance C=${r.decision.C.advance} D=${r.decision.D.advance}; verdict "${r.verdict}"; secondary eligible=${r.secondary.eligible_cases}`);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
