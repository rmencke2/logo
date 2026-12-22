'use strict';
// Reproduces the three review findings against the code as it is. Offline, stubs only.
const root = process.argv[2];
require(`${root}/scripts/offline-guard`);
const pilot = require(`${root}/scripts/reasoning-pilot`);
const { openLedger } = require(`${root}/services/advisor/ledger`);
const crypto = require('crypto'); const fs = require('fs'); const os = require('os'); const path = require('path');
const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
(async () => {
  const out = [];
  // 1. Provider backstop
  const plan = pilot.rehearsalPlan(root); const planSha = sha(JSON.stringify(plan)); const now = Date.parse('2026-12-22T12:00:00Z');
  const approval = (limit) => ({ plan_sha256: planSha, approved_by: 'Stub Owner', owner_message: 'STUB', approved_at: '2026-12-22T10:00:00Z', expires_at: '2026-12-23T10:00:00Z', limits: structuredClone(plan.limits), independent_review: { by: 'Stub Reviewer', plan_sha256: planSha, verdict: 'no objection to this exact plan' }, provider_stop: { enforced: true, dedicated_project: true, checked_by: 'Stub Reviewer', checked_at: '2026-12-22T11:00:00Z', hard_limit_usd: limit, used_usd: 0 } });
  for (const limit of [200, 0.01]) out.push(`DEFECT 1 provider limit $${limit}: approvalProblems -> ${JSON.stringify(pilot.approvalProblems(approval(limit), { plan, planSha, now }))} (accepted if [])`);
  // 2. Input integrity: run on the throwaway cases, then edit a note under the same id and export.
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'repro-'));
  for (const file of [...pilot.dependencies(root), `docs/assessment/reasoning-pilot/plan.json`, pilot.ALLOWED.dev]) { fs.mkdirSync(path.dirname(path.join(base, file)), { recursive: true }); fs.copyFileSync(path.join(root, file), path.join(base, file)); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'repro-run-'));
  const { cases } = pilot.loadCases(path.join(base, pilot.ALLOWED.dev), { base });
  const ledger = openLedger(path.join(dir, 'ledger'), { terms: planSha, limits: pilot.limitsOf(plan) });
  const engine = pilot.stubEngine({ plan, ledger });
  await pilot.runPilot({ cases, plan, planSha, mode: 'rehearsal', engine, dir });
  const set = JSON.parse(fs.readFileSync(path.join(base, pilot.ALLOWED.dev), 'utf8'));
  set.cases[0].notes[0] = 'EDITED AFTER THE RUN: a different fact under the same id.';
  fs.writeFileSync(path.join(base, pilot.ALLOWED.dev), JSON.stringify(set));
  const edited = pilot.loadCases(path.join(base, pilot.ALLOWED.dev), { base }).cases;
  const exported = pilot.exportBlind({ cases: edited, dir });
  out.push(`DEFECT 2 edited note, same id, old answers: exportBlind -> ${JSON.stringify(exported)}; export shows edited fact: ${fs.readFileSync(path.join(dir, 'export/positions.md'), 'utf8').includes('EDITED AFTER THE RUN')}`);
  // 3. Interpretation: a run halted after one call scores without being called inconclusive, and has no model-eligible view.
  const hdir = fs.mkdtempSync(path.join(os.tmpdir(), 'repro-halt-'));
  const hledger = openLedger(path.join(hdir, 'ledger'), { terms: planSha, limits: pilot.limitsOf(plan) });
  const fail = Object.assign(new Error('timeout'), { code: 'timeout' });
  const h = pilot.stubEngine({ plan, ledger: hledger, script: { 2: fail } });
  const run = await pilot.runPilot({ cases, plan, planSha, mode: 'rehearsal', engine: h, dir: hdir });
  pilot.exportBlind({ cases, dir: hdir });
  const blank = fs.readFileSync(path.join(hdir, 'export/judging-sheet.csv'), 'utf8').trim().split('\n');
  const sheet = path.join(hdir, 's.csv'); fs.writeFileSync(sheet, `${[blank[0], ...blank.slice(1).map((l) => `${l.split(',').slice(0, 2).join(',')},yes,yes,yes,0,0,no,none,,STUB`)].join('\n')}\n`);
  pilot.lockJudgments({ dir: hdir, sheetFile: sheet, evaluator: 'STUB' });
  const report = pilot.scorePilot({ dir: hdir, plan, planSha, mode: 'rehearsal', ledger: hledger, write: false });
  out.push(`DEFECT 3 halted run (${run.halted}): verdict "${report.verdict}"; status=${report.status}; secondary=${JSON.stringify(report.secondary)}`);
  console.log(out.join('\n'));
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
