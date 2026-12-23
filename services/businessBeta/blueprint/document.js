'use strict';

// The Blueprint document: one structured version per save, from which the email, PDF and toolkit are all rendered.
//
// The engine draft fills every section it can from services/assessmentEngine (opportunities, compared paths, deterministic
// labor math, readiness, plan steps, prompts, stored evidence). Where the engine cannot write something responsibly, it
// leaves a marker of the form [[FOUNDER: ...]]. Approval is refused while any marker remains, so no section reaches a
// customer unwritten. Every founder version is stored, and changedFields() shows what the founder changed from the engine.
const crypto = require('crypto');
const { OFFER } = require('./offer');
const { INDUSTRIES, REGIONS, FREQUENCIES, teamHours } = require('./questionnaire');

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
  const hoursOf = (id) => (report.profile.workflows.find((workflow) => workflow.id === id) || {}).hours_per_week ?? null;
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
  const blockers = [...new Set((report.blockers || []).filter((blocker) => priority.some((item) => item.id === blocker.id)).map((blocker) => blocker.reason))];

  const opportunities = lines([
    ...priority.map((item, index) => {
      const design = byId(report.designs, item.id) || {};
      const hours = hoursOf(item.id);
      return lines([
        `${index + 1}. ${item.title}`,
        `- What you told us: ${item.hypothesis}`,
        design.recommended ? `- Recommended path from the comparison: ${design.recommended.replace(/_/g, ' ')}` : '',
        hours != null ? `- Time involved: about ${hours} hours a week (about ${Math.round(hours * 52 / 12)} a month), from your figures` : '- Time involved: not stated',
        item.risks && item.risks.length ? `- Risks: ${item.risks.join('; ')}` : '',
        `- Human checkpoint: ${item.human_gate || 'to agree with the team'}`,
        '',
      ]);
    }),
...other.map((workflow, index) => lines([
      `${priority.length + index + 1}. ${workflow.description}`,
      workflow.example ? `- The last time it happened: ${workflow.example}` : '',
      `- How often: ${label(FREQUENCIES, workflow.frequency).toLowerCase()}`,
      teamHours(workflow) != null ? `- Time involved: about ${teamHours(workflow)} hours a week (about ${monthly(teamHours(workflow))} a month), from your figures` : '- Time involved: not stated',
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
      return lines([`${item.title}`, paths.length ? '| Path | Status | Why |\n| --- | --- | --- |' : '', ...paths, ...alternatives, '']);
    }),
    ...other.map((workflow) => lines([workflow.description, '[[FOUNDER: the realistic ways to do this, including the simplest one, and what each needs]]', ''])),
    'No vendor price in this section is verified. Prices must be checked on the vendor\'s own pricing page before any purchase.',
    '[[FOUNDER: name the realistic options for this business and say which to reject and why]]',
  ]);

  const finance = lines([
    ...priority.map((item) => {
      const hours = hoursOf(item.id);
      const pool = poolsOf(item.id)[0];
      return lines([
        `${item.title}`,
        hours != null ? `- Staff time today: ${hours} hours a week` : '- Staff time today: not stated',
        pool && pool.weekly_usd != null ? `- Value of that time: about ${money(pool.weekly_usd * 52 / 12)} a month at the hourly cost you gave. This is time value, not cash saved.` : '- Value of that time: unknown, because the hours or the hourly cost were not given',
        pool && pool.scenarios ? `- If 25%, 40% or 55% of the time were freed (planning assumptions, not measurements): ${pool.scenarios.map((scenario) => `${Math.round(scenario.share * 100)}%: ${money(scenario.monthly_usd)} a month`).join('; ')}` : '',
        '- Setup cost: unknown until a path is chosen and priced',
        '- Recurring cost: unknown; no vendor price is verified',
        '',
      ]);
    }),
    ...other.map((workflow) => lines([
      workflow.description,
      teamHours(workflow) != null ? `- Staff time today: ${teamHours(workflow)} hours a week` : '- Staff time today: not stated',
      valueOf(workflow) != null ? `- Value of that time: about ${money(valueOf(workflow))} a month at the hourly cost you gave. This is time value, not cash saved.` : '- Value of that time: unknown, because the hours or the hourly cost were not given',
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
    '- Time one normal week of the work before changing anything, so you have a baseline.',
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
        `${item.title}`,
        ...(plan.steps || []).map((step, index) => `${index + 1}. ${typeof step === 'string' ? step : step.text || step.title}`),
        plan.prompt ? `Prompt to start from:\n${plan.prompt}` : '',
        `Rule that stays in place: ${item.human_gate || 'a person approves the result'}`,
        '',
      ]);
    }),
    ...other.map((workflow) => lines([workflow.description, '[[FOUNDER: the steps to put this in place, in order, and who does each one]]', ''])),
    '[[FOUNDER: check every step against this business and remove anything that does not apply]]',
  ]);

  const measurement = lines([
    ...priority.map((item) => `- ${item.title}: hours a week spent on it, measured the same way before and after. Keep the change only if the time falls and errors do not rise.`),
    ...other.map((workflow) => `- ${workflow.description}: hours a week spent on it, measured the same way before and after.`),
    '- Stop condition: if the hours have not fallen after four weeks, return to the baseline process.',
    '[[FOUNDER: set the target number for each measure]]',
  ]);

  const cited = [...new Map((report.research || []).filter((item) => priority.some((entry) => entry.id === item.opportunity_id)).flatMap((item) => (item.vendors || []).flatMap((vendor) => (vendor.claims || []).map((claim) => [claim.url, `- ${vendor.name}: ${claim.url} (${String(claim.state || '').replace(/_/g, ' ')}, retrieved ${String(claim.retrieved_at || 'date unknown').slice(0, 10)})`])))).values()].slice(0, 15);
  const sources = lines([
    cited.length ? 'Sources used (with the date each was retrieved):' : 'Sources used:',
    ...cited,
    other.length || !cited.length ? '[[FOUNDER: list the sources you used, with links and dates, or say that none were needed]]' : '',
    '',
    'What we do not know yet:',
    ...report.profile.gaps.map((gap) => `- ${gap}`),
    '',
    'Questions to answer before acting:',
    // "The software named here" makes no sense when the customer named none.
    ...report.profile.questions.filter((question) => report.profile.stack.length || !/software named here/.test(question)).map((question) => `- ${question}`),
  ]);

  const dimensions = Object.entries(report.readiness?.dimensions || {});
  const scored = dimensions.filter(([, value]) => value != null);
  const unscored = dimensions.filter(([, value]) => value == null);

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
      ...scored.map(([name, value]) => `- ${name}: ${value} of 3`),
      unscored.length ? `- Not assessed (not enough information): ${unscored.map(([name]) => name).join(', ')}` : '',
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
    `Your ${OFFER.name} is attached as a PDF, with an implementation toolkit (checklists, a measurement sheet and the prompts) as a zip file. A person at Influzer reviewed every section before it was sent.`,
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

module.exports = { KIND, SECTIONS, FIELDS, MARKER, SUBJECT, FEEDBACK_QUESTION, isBlueprint, shapeProblems, problems, fromEngine, blank, changedFields, coverNote, toText, sha };
