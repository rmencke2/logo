'use strict';

// Can the fixed vocabulary say what a sensible adviser would do? The acceptable steps were saved first, in examples.json. The verdicts are the implementer's own and need an independent look.
// `faithful`: the owner would do the same thing. `approximate`: something important is lost. `none`: it cannot be said at all.
const fs = require('fs');
const path = require('path');
const { fixture, scratch, proposal } = require('../../../../scripts/phase-7i-fixtures');
const { buildAction } = require('../../../../services/advisor/actions');
const { proposeByRule } = require('../../../../services/advisor/rules');
const { choose } = require('../../../../services/advisor/policy');

const change = (key, sample, extra = {}) => ({ verb: 'try_change', change: key, sample, agree_at: Math.ceil(sample / 2), permission: 'draft_only', approval: 'a_person_approves_each_one', ...extra });
const TRIES = {
  v01: ['faithful', 'mount size on the ticket is not what the customer pointed at', { cause: 'record_is_wrong', look_for: 'which_record_was_right', sample: 5 }],
  v02: ['faithful', 'Quotes sit in the tray until Dana is back', { cause: 'waits_for_a_person', look_for: 'how_long_it_waited', sample: 10, agree_at: 5 }],
  v03: ['faithful', 'nobody knows which one was the final', { cause: 'wrong_version', look_for: 'which_version_was_used', sample: 5 }],
  v04: ['approximate', 'Guests ring to ask about parking', { cause: 'public_information_wrong', look_for: 'where_people_looked_first', verb: 'ask', sample: 5 }, 'It asks the person who wrote the note about past calls. The adviser would ask the callers.'],
  v05: ['approximate', 'most buyers only read the first line', { cause: 'little_demand', look_for: 'who_needed_it', ...change('offer_a_short_answer', 5) }, 'The offer can be said. Asking the buyers what they used cannot be part of the same step.'],
  v06: ['approximate', 'pickups are added after it leaves', { cause: 'changes_after_start', look_for: 'what_changed', ...change('set_a_cutoff', 5) }, 'The cutoff can be said. Counting the second trips cannot.'],
  v07: ['approximate', 'one for the till and one for the accountant', { cause: 'typed_twice', look_for: 'what_was_entered_twice', verb: 'check_software', capability: 'import_a_file', product: 'Tillbook', sample: 5 }, 'It can ask about taking in a file. It cannot ask about an export.'],
  v08: ['none', null, null, 'There is no way to propose a standing agreement between customers.'],
  v09: ['none', null, null, 'There is no way to move demand from one day to another.'],
  v10: ['none', null, null, 'Prices and fees are left out on purpose.'],
  v11: ['none', null, null, 'A supplier cannot be addressed. Only people in the business can.'],
  v12: ['none', null, null, 'Stopping something for a time to see who misses it cannot be said. "Leave" keeps the work.'],
  v13: ['none', null, null, 'A fixed price is left out on purpose, and "separate hard cases" says something else.'],
  v14: ['faithful', 'New starters ask me the same things all week', { cause: 'one_person_knows', look_for: 'what_was_missing', ...change('write_down_the_steps', 5) }],
  v15: ['faithful', 'if the reminder letters bring anyone back', { cause: 'result_unknown', look_for: 'whether_the_result_was_recorded', ...change('record_the_result', 10) }],
  v16: ['approximate', 'measure windows that the customer could photograph', { cause: 'information_missing', look_for: 'what_was_missing', ...change('ask_at_the_start', 5) }, 'It says to ask for the missing detail. The photo and the ruler are lost, and the owner may not think of them.'],
  v17: ['approximate', 'two shifts each blame the other for the unlocked store', { cause: 'no_clear_owner', look_for: 'who_had_it', ...change('name_one_owner', 5) }, 'A name can be written down. Bringing the two leads together cannot be said.'],
  v18: ['none', null, null, 'Costs and income of a service cannot be compared.'],
};

const { rows } = JSON.parse(fs.readFileSync(path.join(__dirname, 'examples.json'), 'utf8'));
const count = { faithful: 0, approximate: 0, none: 0, cannot_be_built: 0, stopped_by_policy: 0 };
for (const { id, note, acceptable } of rows) {
  const [verdict, words, edit, lost] = TRIES[id];
  const [{ data }] = scratch([fixture(id, [note], { stack: ['Tillbook'] })]);
  const policy = choose(data, proposeByRule(data));
  const built = edit && buildAction(proposal({ words: { id: 'S1', text: words }, alternatives: [], ...edit }), data, 'C1');
  const works = !built || Boolean(built.row);
  count[works ? verdict : 'cannot_be_built'] += 1;
  if (/escalation|risk_review|conflict|small_work/.test(policy.step)) count.stopped_by_policy += 1;
  console.log(`${id} ${works ? verdict : 'CANNOT BE BUILT'}\n  wanted: ${acceptable}\n  ${built?.row ? `can say: ${built.row.action}` : built ? `refused: ${JSON.stringify(built.problems)}` : 'can say: only "no suitable action", and a person chooses'}${lost ? `\n  lost: ${lost}` : ''}`);
}
console.log(`${rows.length} invented examples: ${count.faithful} said faithfully, ${count.approximate} only roughly, ${count.none} not at all. ${count.cannot_be_built} were refused by the builder, ${count.stopped_by_policy} were stopped by policy.`);
