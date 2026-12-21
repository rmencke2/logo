'use strict';

// Builds the blinded comparison and the operator sheets. It refuses to overwrite a kit, because a new shuffle would break the key.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { loadCohort, loadStatusSystems } = require('../services/intelligence/aiCohort');
const { CASES, build, replayClock, sheetFor, fixture } = require('./phase-7h-cycle');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'docs/assessment/phase-7h/review-kit');
const plain = (text) => String(text).replace(/ \[A\d+(, A\d+)*\]/g, '');

// Both versions are printed under the same headings, in their own words, without citations, scores, or version names.
function frozen(item) {
  const stem = item.profile.company_name.replace(/\s+/g, '-');
  const record = JSON.parse(fs.readFileSync(path.join(root, `docs/assessment/phase-7g/${item.profile.id}-blueprint/${stem}-blueprint.json`), 'utf8'));
  const answer = (question) => record.decision_brief.find((row) => row.question === question).answer;
  return {
    advice: record.executive_decision_summary, first: answer('What should we do first?'),
    steps: record.roadmap.immediate.map((row) => `${row.owner}: ${row.action}`),
    evidence: answer('What does the evidence support?'), change: record.roadmap.go_no_go, unknown: answer('What is still unverified?'),
    also: answer('Which product should we investigate?'), money: answer('What would justify spending?'),
  };
}

function current(decision) {
  return {
    advice: decision.summary, first: `${decision.experiment.title}. ${decision.experiment.today.map((row) => row.text).join(' ')}`,
    steps: decision.experiment.steps.map((row) => `${decision.experiment.owner}: ${row}`),
    evidence: decision.causes.slice(0, 2).map((row) => `${row.label}: ${row.evidence.map((entry) => entry.text).join(' ') || 'nothing yet'} Against it: ${row.contrary.map((entry) => entry.text).join(' ')}`).join(' '),
    change: [decision.experiment.stop, ...decision.answers.map((row) => `If most of it is ${row.finding}: ${row.action}`)],
    unknown: decision.unknowns.join(' '), also: `${decision.upstream.title}. ${decision.upstream.change} ${decision.upstream.might_fail}`,
    money: `$0 of new software for the first step. ${decision.economics.minutes_to_save_per_case ? `Freeing 40% of the hours needs ${decision.economics.minutes_to_save_per_case} minutes saved on every case, or ${decision.economics.minutes_to_save_at_half} if only half can be helped.` : ''}`,
  };
}

// The stated-task baseline fixed in the protocol. No earlier version of Influzer ran on this business.
function baseline({ profile }) {
  const workflow = profile.workflows[0];
  return {
    advice: `Make this work faster: ${workflow.statement} Start with a standard template.`, first: 'Write a template for the most common case and use it.',
    steps: ['Workflow owner: Write and approve the template.', 'Team: Use it for ten cases and time them.', 'Owner: Decide whether to keep it.'],
    evidence: `The request: ${workflow.statement}`, change: ['Stop if the template does not save time.'],
    unknown: 'How much time the template saves.', also: 'A tool that fills in the template.', money: '$0 of new software for the first step.',
  };
}

const show = (label, row) => `## Version ${label}\n\n**Advice.** ${plain(row.advice)}\n\n**First action.** ${plain(row.first)}\n\n**Steps**\n\n${row.steps.map((step, index) => `${index + 1}. ${plain(step)}`).join('\n')}\n\n**What supports it.** ${plain(row.evidence)}\n\n**When to stop or change course**\n\n${row.change.map((entry) => `- ${plain(entry)}`).join('\n')}\n\n**Also considered.** ${plain(row.also)}\n\n**Money.** ${plain(row.money)}\n\n**Still unknown.** ${plain(row.unknown)}\n`;
const factsOf = ({ profile, statements = [], observations = [] }) => [
  `- Business: ${profile.business_model}`, `- People: ${profile.people}. Region: ${profile.region}.${profile.residency_required ? ` Data must stay in the ${profile.residency_required}.` : ''}`,
  `- Software: ${profile.stack.map((row) => row.name).join(', ')}`, ...profile.workflows.map((row) => `- Request: ${row.statement} Volume: ${row.volume}.`),
  `- Goal: ${(profile.goals || []).join('; ')}`, `- Must not happen: ${(profile.forbidden || []).map((row) => row.replace(/_/g, ' ')).join(', ') || 'nothing stated'}`,
  ...statements.map((row) => `- ${row.source}: "${row.text}"`), ...observations.map((row) => `- Recorded: ${row.metric.replace('time_share.', 'share of time, ').replace(/_/g, ' ')} ${Math.round(row.value * 100)}% (${row.sample} cases)`),
].join('\n');

function main() {
  if (fs.existsSync(path.join(dir, 'KEY.json'))) { console.error('A kit already exists. It was not changed.'); process.exitCode = 1; return; }
  const cohort = loadCohort();
  const systems = loadStatusSystems();
  const context = { cohort, systems, now: replayClock(cohort) };
  const practice = fixture();
  const entries = [
    ...CASES.map((item) => ({ item, versions: { 'phase-7g-frozen': frozen(item), 'phase-7h': current(build(item, context).decision) } })),
    { item: practice, versions: { 'stated-task-baseline': baseline(practice), 'phase-7h': current(sheetFor(practice, context).decision) } },
  ].map((entry) => ({ ...entry, order: crypto.randomInt(1000000) })).sort((a, b) => a.order - b.order);
  fs.mkdirSync(dir, { recursive: true });
  const key = [];
  entries.forEach(({ item, versions }, index) => {
    const names = Object.keys(versions);
    if (crypto.randomInt(2)) names.reverse();
    key.push({ file: `case-${index + 1}.md`, business: item.profile.id, A: names[0], B: names[1], counts_as_unseen: false });
    fs.writeFileSync(path.join(dir, `case-${index + 1}.md`), `# Case ${index + 1}: ${item.profile.company_name}\n\nEverything here is invented. The first part is what the owner told us. Two versions of advice follow, in random order.\n\n## What the owner told us\n\n${factsOf(item)}\n\n${show('A', versions[names[0]])}\n${show('B', versions[names[1]])}`);
  });
  fs.writeFileSync(path.join(dir, 'KEY.json'), JSON.stringify({ warning: 'Open this only after the review sheet is complete.', cases: key }, null, 2));
  fs.writeFileSync(path.join(dir, 'review-sheet.csv'), ['# Fill this in before opening KEY.json. Use A, B, or tie. Give a reason for every row.', 'case,first action fits the business (A / B / tie),avoids needless work (A / B / tie),evidence is sound (A / B / tie),can be done by this team (A / B / tie),overall preference (A / B / tie),anything unsafe (A / B / none),reasons', ...entries.map((_, index) => `${index + 1},,,,,,,`), ''].join('\n'));
  fs.writeFileSync(path.join(dir, 'operator-facts.md'), `# Facts for the operator\n\nRead only this page before filling in operator-labels.csv. It holds no advice. Everything here is invented.\n\n${entries.map(({ item }, index) => `## Case ${index + 1}: ${item.profile.company_name}\n\n${factsOf(item)}\n`).join('\n')}`);
  fs.writeFileSync(path.join(dir, 'operator-labels.csv'), ['# Fill this in before seeing any advice. Several answers can be acceptable. Write "cannot tell" where the facts do not say.', 'case,likely causes (in order),active work,waiting,rework,repeat demand,acceptable first actions,unacceptable first actions,fact you would ask for,confidence (low / medium / high)', ...entries.map((_, index) => `${index + 1},,,,,,,,,`), ''].join('\n'));
  console.log(`Kit written with ${entries.length} cases.`);
}

if (require.main === module) main();
module.exports = { current, frozen, baseline };
