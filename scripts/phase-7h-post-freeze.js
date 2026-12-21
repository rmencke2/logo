'use strict';

// Runs the frozen method on businesses written after the freeze and compares it with answers saved beforehand.
const fs = require('fs');
const path = require('path');
const { loadCohort, loadStatusSystems } = require('../services/intelligence/aiCohort');
const { replayClock, sheetFor } = require('./phase-7h-cycle');

const dir = path.join(__dirname, '../docs/assessment/phase-7h/post-freeze');
const saved = JSON.parse(fs.readFileSync(path.join(dir, 'cases.json'), 'utf8'));
const cohort = loadCohort();
const systems = loadStatusSystems();
const results = saved.cases.map((item) => {
  const { decision, markdown } = sheetFor({ ...item, opportunityId: item.profile.workflows[0].id }, { cohort, systems, now: replayClock(cohort), notice: `${saved.label}. ${saved.note}` });
  fs.mkdirSync(path.join(dir, item.profile.id), { recursive: true });
  fs.writeFileSync(path.join(dir, item.profile.id, 'decision-sheet.md'), markdown);
  const { expected } = item;
  const top = decision.causes[0].id;
  const actionFits = expected.acceptable_status.includes(decision.status) && (!decision.option || expected.acceptable_options.includes(decision.option));
  const causeFits = !expected.top_cause_should_be.length || expected.top_cause_should_be.includes(top);
  return { case: item.profile.id, status: decision.status, option: decision.option, first_step: decision.experiment.title, top_cause: top, action_fits: actionFits, top_cause_fits: causeFits, expected };
});
fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify({ label: saved.label, frozen_commit: saved.frozen_commit, note: saved.note, results }, null, 2));
for (const row of results) console.log(`${row.case}: ${row.status}/${row.option}, "${row.first_step}", top cause ${row.top_cause}. Action fits: ${row.action_fits}. Top cause fits: ${row.top_cause_fits}.`);
