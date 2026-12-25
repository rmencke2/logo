'use strict';

// The Blueprint document: one structured version per save, from which the email, PDF and toolkit are all rendered.
//
// The engine draft fills every section it can from services/assessmentEngine (opportunities, compared paths, deterministic
// labor math, readiness, plan steps, prompts, stored evidence). Where the engine cannot write something responsibly, it
// leaves a marker of the form [[FOUNDER: ...]]. Approval is refused while any marker remains, so no section reaches a
// customer unwritten. Every founder version is stored, and changedFields() shows what the founder changed from the engine.
const crypto = require('crypto');
const { OFFER } = require('./offer');
const { INDUSTRIES, REGIONS, FREQUENCIES, TECHNICAL, DATA, FORBIDDEN, teamHours, readiness } = require('./questionnaire');

const KIND = 'blueprint';
const SECTIONS = Object.freeze([
  ['executive_summary', 'Executive decision summary'],
  ['readiness', 'Business readiness'],
  ['opportunities', 'Prioritized opportunities'],
  ['stack_and_tools', 'Your current tools and realistic options'],
  ['investment', 'Investment, recurring cost and time value'],
  ['roadmap', '30/60/90-day roadmap'],
  ['playbooks', 'Implementation playbooks'],
  ['measurement', 'How to measure the results'],
  ['sources_and_unknowns', 'Sources, open questions and what to verify'],
]);
const FIELDS = Object.freeze({ kind: 20, ...Object.fromEntries(SECTIONS.map(([name]) => [name, 20000])), internal_notes: 4000 });
const MARKER = /\[\[FOUNDER:[^\]]*\]\]/;
const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');

// What a customer is told about a Blueprint that was delivered without a person reading it. It is part of the document, so
// the cover email can tell the two kinds apart.
const AUTOMATIC_NOTE = `How this Blueprint was made:
- AI wrote it from your answers. A second AI check and a set of automatic rules then went through it. No person reviewed it.
- No product was looked up. Before you pay for or connect anything, check on the product's own site what it does, what it costs and how it handles your data.
- You know your business best. If something here does not match how you work, trust that over this document.`;
const isAutomatic = (draft) => String(draft?.sources_and_unknowns || '').includes(AUTOMATIC_NOTE);

const isBlueprint = (draft) => Boolean(draft) && draft.kind === KIND;

// The structure of a saved Blueprint. A version may be saved with markers left in it; it cannot be approved with them.
function shapeProblems(draft) {
  const found = [];
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) return ['the Blueprint is not an object'];
  const extra = Object.keys(draft).filter((key) => !(key in FIELDS));
  if (extra.length) found.push(`unknown fields: ${extra.join(', ')}`);
  for (const [name, most] of Object.entries(FIELDS)) {
    if (!(name in draft)) { found.push(`${name} is missing`); continue; }
    if (typeof draft[name] !== 'string') { found.push(`${name} must be text`); continue; }
    if (draft[name].length > most) found.push(`${name} is longer than ${most} characters`);
  }
  return found;
}

// Everything the founder must finish before approval: no empty section and no [[FOUNDER: …]] marker left.
function problems(draft) {
  const found = shapeProblems(draft);
  if (found.length) return found;
  for (const [name, title] of SECTIONS) {
    if (!draft[name].trim()) found.push(`"${title}" is empty`);
    else if (MARKER.test(draft[name])) found.push(`"${title}" still has a [[FOUNDER: …]] marker to write`);
  }
  return found;
}

const money = (value) => (value == null ? 'unknown' : `$${Math.round(value).toLocaleString('en-US')}`);
const lines = (items) => items.filter(Boolean).join('\n');

// Seeds a Blueprint from a completed engine job and the customer's intake. Everything here comes from the engine or the
// customer's own answers; anything that needs judgment is a marker. Only work the customer described goes into the
// Blueprint. The engine also guesses tasks from the industry and tools; those stay in the internal notes as ideas.
function fromEngine(job, intake) {
  const report = job.report;
  const byId = (list, id) => (list || []).find((item) => item.opportunity_id === id || item.id === id);
  const poolsOf = (id) => (byId(report.finance, id) || {}).pools || [];
  const shortlisted = report.opportunities.filter((item) => report.priority_ids.includes(item.id));
  const priority = shortlisted.filter((item) => item.kind === 'confirmed');
  const guessed = shortlisted.filter((item) => item.kind !== 'confirmed');
  const covered = new Set(priority.map((item) => item.id));
  // Tasks the engine did not analyze: outside its patterns, or a second task of a kind it already has.
  const other = intake.workflows.filter((workflow) => !covered.delete(workflow.type));
  const label = (options, key) => (options.find(([value]) => value === key) || [null, key])[1];
  const monthly = (hours) => Math.round(hours * 52 / 12);
  const valueOf = (workflow) => (teamHours(workflow) != null && workflow.hourly_cost_usd != null ? teamHours(workflow) * workflow.hourly_cost_usd * 52 / 12 : null);
  const often = (workflow) => ['daily', 'weekly'].includes(workflow.frequency);
  // The customer's own words and number for a task. The engine's titles are internal wording.
  const taskOf = (item) => intake.workflows.find((workflow) => workflow.type === item.id);
  const named = (workflow) => `Task ${intake.workflows.indexOf(workflow) + 1}: ${workflow.description}`;
  const count = (hours) => `${hours} hour${hours === 1 ? '' : 's'}`;
  const time = (workflow) => {
    const hours = teamHours(workflow);
    if (hours == null) return 'not stated';
    return often(workflow) || monthly(hours) < 1 ? `about ${count(hours)} a week (about ${monthly(hours)} a month), from your figures` : `about ${count(monthly(hours))} a month, from your figures`;
  };
  const valueLine = (workflow) => {
    if (valueOf(workflow) != null) return `- Value of that time: about ${money(valueOf(workflow))} a month at the hourly cost you gave. This is time value, not cash saved.`;
    const missing = [workflow.hours == null ? 'the hours' : teamHours(workflow) == null ? 'how many people do it' : '', workflow.hourly_cost_usd == null ? 'the hourly cost' : ''].filter(Boolean).join(' or ');
    return `- Value of that time: unknown, because you did not give ${missing}`;
  };
  const blockers = [...new Set((report.blockers || []).filter((blocker) => priority.some((item) => item.id === blocker.id)).map((blocker) => blocker.reason))];

  const opportunities = lines([
    ...priority.map((item, index) => {
      const design = byId(report.designs, item.id) || {};
      return lines([
        `${index + 1}. ${taskOf(item).description}`,
        design.recommended ? `- Recommended path from the comparison: ${design.recommended.replace(/_/g, ' ')}` : '',
        `- Time involved: ${time(taskOf(item))}`,
        item.risks && item.risks.length ? `- Risks: ${item.risks.join('; ')}` : '',
        `- Human checkpoint: ${item.human_gate || 'to agree with the team'}`,
        '',
      ]);
    }),
...other.map((workflow, index) => lines([
      `${priority.length + index + 1}. ${workflow.description}`,
      workflow.example ? `- The last time it happened: ${workflow.example}` : '',
      `- How often: ${label(FREQUENCIES, workflow.frequency).toLowerCase()}`,
      `- Time involved: ${time(workflow)}`,
      workflow.system ? `- Where it is done today: ${workflow.system}` : '',
      workflow.handoffs ? `- Where it waits or changes hands: ${workflow.handoffs}` : '',
      workflow.problems ? `- What goes wrong: ${workflow.problems}` : '',
      '[[FOUNDER: what to do about this task, the risks, and what a person must still approve]]',
      '',
    ])),
    '[[FOUNDER: confirm the order of these opportunities, and add a "do nothing yet" or simpler alternative where it is the better answer]]',
  ]);

  const stack = lines([
    `You use: ${report.profile.stack.map((item) => item.name).join(', ') || 'no software was named'}.`,
    '',
    ...priority.map((item) => {
      const design = byId(report.designs, item.id) || {};
      const research = byId(report.research, item.id) || {};
      const paths = (design.paths || []).map((path) => `| ${String(path.id || '').replace(/_/g, ' ')} | ${String(path.status || '').replace(/_/g, ' ')} | ${String(path.reason || '').replace(/\|/g, '/')} |`);
      const alternatives = (research.vendors || []).slice(0, 5).map((vendor) => `- ${vendor.name}: ${vendor.in_stack ? 'already in your tools' : 'an alternative'}; evidence: ${((vendor.claims || [])[0] || {}).state ? String(vendor.claims[0].state).replace(/_/g, ' ') : 'none stored'}. Price: not verified.`);
      return lines([named(taskOf(item)), paths.length ? '| Path | Status | Why |\n| --- | --- | --- |' : '', ...paths, ...alternatives, '']);
    }),
    ...other.map((workflow) => lines([named(workflow), '[[FOUNDER: the realistic ways to do this, including the simplest one, and what each needs]]', ''])),
    'No vendor price in this section is verified. Prices must be checked on the vendor\'s own pricing page before any purchase.',
    '[[FOUNDER: name the realistic options for this business and say which to reject and why]]',
  ]);

  const finance = lines([
    intake.budget_monthly_usd == null ? '' : `Your monthly budget for improvements: ${intake.budget_monthly_usd === 0 ? 'none, so the first step must work without new spending' : money(intake.budget_monthly_usd)}`,
    ...priority.map((item) => {
      const pool = poolsOf(item.id)[0];
      return lines([
        named(taskOf(item)),
        `- Staff time today: ${time(taskOf(item))}`,
        valueLine(taskOf(item)),
        pool && pool.scenarios ? `- If 25%, 40% or 55% of the time were freed (planning assumptions, not measurements): ${pool.scenarios.map((scenario) => `${Math.round(scenario.share * 100)}%: ${money(scenario.monthly_usd)} a month`).join('; ')}` : '',
        '- Setup cost: unknown until a path is chosen and priced',
        '- Recurring cost: unknown; no vendor price is verified',
        '',
      ]);
    }),
    ...other.map((workflow) => lines([
      named(workflow),
      `- Staff time today: ${time(workflow)}`,
      valueLine(workflow),
      '- Setup cost: unknown until a path is chosen and priced',
      '- Recurring cost: unknown; no vendor price is verified',
      '',
    ])),
    'Time value from different tasks is not added together where the same people do both. Unknown costs are not treated as zero, and payback is not calculated while any cost is unknown.',
    '[[FOUNDER: add the setup effort and any verified price, with its source and date, or leave them as unknown]]',
  ]);

  const plans = report.plans || [];
  const roadmap = lines([
    'Days 1–30',
    ...priority.slice(0, 1).flatMap((item) => (byId(plans, item.id)?.steps || []).map((step) => `- ${typeof step === 'string' ? step : step.text || step.title}`)),
    intake.workflows.some(often) ? '- Time one normal week of the work before changing anything, so you have a baseline.' : '- Time the work once, the next time it comes round, before changing anything, so you have a baseline.',
    priority.length ? '' : '[[FOUNDER: the first step after the baseline, its owner and the effort]]',
    '',
    'Days 31–60',
    '[[FOUNDER: the second step, its owner, the effort and what it depends on]]',
    '',
    'Days 61–90',
    '[[FOUNDER: the third step, or the decision to stop, with the condition that triggers it]]',
  ]);

  const playbooks = lines([
    ...priority.map((item) => {
      const plan = byId(plans, item.id) || {};
      return lines([
        named(taskOf(item)),
        ...(plan.steps || []).map((step, index) => `${index + 1}. ${typeof step === 'string' ? step : step.text || step.title}`),
        plan.prompt ? `Prompt to start from:\n${plan.prompt.replace(item.title, () => taskOf(item).description.replace(/[.\s]+$/, ''))}` : '',
        `Rule that stays in place: ${item.human_gate || 'a person approves the result'}`,
        '',
      ]);
    }),
    ...other.map((workflow) => lines([named(workflow), '[[FOUNDER: the steps to put this in place, in order, and who does each one]]', ''])),
    '[[FOUNDER: check every step against this business and remove anything that does not apply]]',
  ]);

  const measurement = lines([
    ...intake.workflows.map((workflow) => `- ${named(workflow).replace(/[.\s]+$/, '')}: hours spent on it ${often(workflow) ? 'each week' : 'each time'}, measured the same way before and after. Keep the change only if the time falls and errors do not rise.`),
    `- Stop condition: if the hours have not fallen after ${[intake.workflows.some(often) ? 'four weeks' : '', intake.workflows.every(often) ? '' : `${intake.workflows.some(often) ? 'for work that is not weekly, ' : ''}three rounds the new way`].filter(Boolean).join(' (')}${intake.workflows.some(often) && !intake.workflows.every(often) ? ')' : ''}, return to the way you work now.`,
    '[[FOUNDER: set the target number for each measure]]',
  ]);

  const cited = [...new Map((report.research || []).filter((item) => priority.some((entry) => entry.id === item.opportunity_id)).flatMap((item) => (item.vendors || []).slice(0, 5).flatMap((vendor) => (vendor.claims || []).map((claim) => [claim.url, `- ${vendor.name}: ${claim.url} (${String(claim.state || '').replace(/_/g, ' ')}, retrieved ${String(claim.retrieved_at || 'date unknown').slice(0, 10)})`])))).values()].slice(0, 15);
  // From the customer's own answers: the engine's gaps and questions use its internal names.
  const gaps = readiness(intake).unknown.map((gap) => gap[0].toUpperCase() + gap.slice(1));
  const questions = [
    ...intake.workflows.flatMap((workflow, index) => [
      teamHours(workflow) == null ? `How many hours does task ${index + 1} take in total ${often(workflow) ? 'in a normal week' : 'each time'}?` : '',
      workflow.hourly_cost_usd == null ? `What does an hour cost for the people who do task ${index + 1}? It is needed to put a value on their time.` : '',
    ]),
    intake.software_spend_monthly_usd == null && report.profile.stack.length ? 'What do you pay each month for the software you use now?' : '',
  ].filter(Boolean);
  const sources = lines([
    cited.length ? 'Sources used (with the date each was retrieved):' : 'Sources used:',
    ...cited,
    other.length || !cited.length ? '[[FOUNDER: list the sources you used, with links and dates, or say that none were needed]]' : '',
    '',
    'What we do not know yet:',
    ...(gaps.length ? gaps.map((gap) => `- ${gap}`) : ['- Nothing you left empty changes this advice.']),
    questions.length ? '\nQuestions to answer before acting:' : '',
    ...questions.map((question) => `- ${question}`),
  ]);

  return {
    kind: KIND,
    executive_summary: lines([
      `${intake.company_name || 'Your business'}: ${intake.business}`,
      `Your goal: ${intake.goals}`,
      `${intake.people} people. Region: ${label(REGIONS, intake.region)}. Industry: ${label(INDUSTRIES, intake.industry)}. Customers: ${intake.customers.replace(/[.\s]+$/, '')}.`,
      ...blockers.slice(0, 1).map((reason) => `Blocker: ${reason}`),
      'Verified prices in this report: 0.',
      '[[FOUNDER: write the decision in three sentences: what to do first, why, and what not to do yet]]',
    ]),
    readiness: lines([
      // Facts, not scores: the engine's readiness numbers count which questions were answered.
      `- Setting up software: ${label(TECHNICAL, intake.technical)}`,
      `- Software you use: ${report.profile.stack.map((item) => item.name).join(', ') || 'none named'}`,
      `- Where the information is: ${intake.data ? label(DATA, intake.data) : 'not stated'}`,
      intake.constraints ? `- Limits you set: ${intake.constraints}` : '',
      ...intake.forbidden.map((key) => `- Your rule: ${label(FORBIDDEN, key)}`),
      intake.tried ? `- Already tried: ${intake.tried}` : '',
      ...blockers.map((reason) => `- Blocker: ${reason}`),
      '[[FOUNDER: one paragraph on whether this business is ready to change these processes now]]',
    ]),
    opportunities,
    stack_and_tools: stack,
    investment: finance,
    roadmap,
    playbooks,
    measurement,
    sources_and_unknowns: sources,
    internal_notes: `Engine draft generated ${new Date(job.finished_at || Date.now()).toISOString().slice(0, 10)}. No model was called. Prices are not verified.${other.length ? ` Not analyzed by the engine, so yours to write: ${other.length} of ${intake.workflows.length} tasks.` : ''}${guessed.length ? ` Ideas the engine guessed from the industry or tools, not described by the customer and left out: ${guessed.map((item) => item.title).join('; ')}.` : ''}`,
  };
}

// The blank Blueprint, when the engine could not run. Every section is a marker for the founder.
function blank() {
  return { kind: KIND, ...Object.fromEntries(SECTIONS.map(([name, title]) => [name, `[[FOUNDER: write "${title}"]]`])), internal_notes: 'The engine draft failed or was not run. Written by the founder.' };
}

function changedFields(before, after) {
  return Object.keys(FIELDS).filter((name) => name !== 'internal_notes' && (before?.[name] || '').trim() !== (after?.[name] || '').trim());
}

const FEEDBACK_QUESTION = 'Which part of the Blueprint will you act on first, and what is missing?';
const SUBJECT = `Your ${OFFER.name} from Influzer`;

// The cover email. The Blueprint itself goes as the attached PDF and toolkit, built from the same approved version.
function coverNote(draft, { followup }) {
  const first = draft.executive_summary.split('\n').map((line) => line.trim()).filter(Boolean).slice(-3).join(' ');
  return [
    'Hello,',
    '',
    `Your ${OFFER.name} is attached as a PDF, with an implementation toolkit (checklists, a measurement sheet and the ${isAutomatic(draft) ? 'playbooks' : 'prompts'}) as a zip file. ${isAutomatic(draft) ? 'AI wrote it from your answers, and it went through automatic checks. No person reviewed it, so check the important points before you act on them. You can also download it from your order page.' : 'A person at Influzer reviewed every section before it was sent.'}`,
    '',
    'In short:',
    first,
    '',
    'The Blueprint is based on what you told us. Figures are planning estimates from your own numbers, and no vendor price in it is verified unless it says so with a date and source.',
    '',
    `One question, if you have a moment: ${FEEDBACK_QUESTION} A one-line reply is perfect.`,
    '',
    'We delete your answers, our drafts and this Blueprint from our systems about 90 days from today. To have them deleted sooner, reply "delete my request".',
    followup ? '\nYou said we may check in once, about a week from now. Reply "no thanks" and we won\'t.' : '',
    '',
    'Influzer',
  ].join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

// The full text of one version, in reading order. The PDF, the toolkit and the parity check all use this.
function toText(draft, { reference, version, company } = {}) {
  const parts = [`# ${OFFER.name}${company ? ` — ${company}` : ''}`, `Reference ${reference || ''} · version ${version || ''}`];
  for (const [name, title] of SECTIONS) parts.push(`## ${title}`, draft[name].trim());
  return parts.join('\n\n') + '\n';
}

module.exports = { AUTOMATIC_NOTE, isAutomatic, KIND, SECTIONS, FIELDS, MARKER, SUBJECT, FEEDBACK_QUESTION, isBlueprint, shapeProblems, problems, fromEngine, blank, changedFields, coverNote, toText, sha };
