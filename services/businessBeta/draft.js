'use strict';

// What Influzer contributes today, and what the founder writes.
//
// Influzer builds an intake sheet deterministically: the owner's own words as numbered facts, a monthly figure computed
// from the hours they gave, the details they left out, and the reviewer's screening checklist. It writes no advice.
// No permitted engine writes a personalized recommendation yet: the experimental advisor stays disconnected from every
// customer page, and the catalog ranking is not an assessment. So the assessment itself is written by the founder, in a
// fixed structure, and every version records who wrote it.
const crypto = require('crypto');
const { FREQUENCIES, TEAM_SIZES } = require('./intake');

const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');
const label = (list, key) => (list.find(([value]) => value === key) || [null, null])[1];

const SCREENING_CHECKLIST = Object.freeze([
  'Is this about health, legal rights, money advice, safety, children, or anything urgent? If so, hold it or decline it.',
  'Does it name customers, staff, or other people? Do not copy those details into the note.',
  'Is there enough to suggest one proportionate first step? If not, ask one clarifying question instead.',
  'Would leaving the process alone be the honest answer?',
]);

// Version 1 of every request. Deterministic: the same intake always gives the same sheet.
function intakeSheet(intake) {
  const facts = [];
  const add = (text) => facts.push({ id: `F${facts.length + 1}`, text });
  add(`The business: ${intake.business}`);
  if (intake.team_size) add(`Team size: ${label(TEAM_SIZES, intake.team_size)}.`);
  add(`The recurring task: ${intake.task}`);
  add(`A recent example: ${intake.example}`);
  add(`How often: ${label(FREQUENCIES, intake.frequency)}.`);
  if (intake.hours_per_week != null) add(`The owner estimates ${intake.hours_per_week} hours a week on it.`);
  if (intake.tools) add(`Current tools or workaround: ${intake.tools}`);
  if (intake.tried) add(`Tried or already known: ${intake.tried}`);
  if (intake.decision) add(`The decision they face: ${intake.decision}`);
  const figures = intake.hours_per_week != null
    ? [{ id: 'D1', text: `About ${Math.round(intake.hours_per_week * 52 / 12 * 10) / 10} hours a month, computed from the owner's own weekly estimate. It is not verified.` }]
    : [];
  const missing = [['team_size', 'team size'], ['hours_per_week', 'hours a week'], ['tools', 'current tools or workaround'], ['tried', 'what was tried'], ['decision', 'the decision they face']]
    .filter(([name]) => intake[name] == null).map(([, words]) => words);
  return { kind: 'intake_sheet', facts, figures, missing, screening_checklist: [...SCREENING_CHECKLIST], note: 'Built by Influzer from the intake. It restates the owner\'s words and computes one figure. It contains no advice.' };
}

// The founder's assessment. `kind` chooses one of three honest answers.
const KINDS = Object.freeze(['first_action', 'clarifying_question', 'leave_alone']);
const FIELDS = Object.freeze({
  kind: 20, bottleneck: 600, evidence: 800, known: 800, assumptions: 800, upstream: 600,
  first_action: 600, decision_criterion: 400, clarifying_question: 400, leave_alone_reason: 600, effort_tradeoffs: 600, internal_notes: 1500,
});

function founderTemplate(sheet) {
  return {
    kind: 'first_action',
    bottleneck: '',
    evidence: sheet.facts.map((fact) => fact.id).slice(0, 3).join(', '),
    known: '',
    assumptions: '',
    upstream: '',
    first_action: '',
    decision_criterion: '',
    clarifying_question: '',
    leave_alone_reason: '',
    effort_tradeoffs: '',
    internal_notes: '',
  };
}

// Returns a list of problems. An empty list means the draft can be saved.
function draftProblems(draft) {
  const found = [];
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) return ['the draft is not an object'];
  const extra = Object.keys(draft).filter((key) => !(key in FIELDS));
  if (extra.length) found.push(`unknown fields: ${extra.join(', ')}`);
  for (const [name, most] of Object.entries(FIELDS)) {
    if (!(name in draft)) { found.push(`${name} is missing`); continue; }
    if (typeof draft[name] !== 'string') { found.push(`${name} must be text`); continue; }
    if (draft[name].length > most) found.push(`${name} is longer than ${most} characters`);
  }
  if (found.length) return found;
  if (!KINDS.includes(draft.kind)) return [`kind must be one of ${KINDS.join(', ')}`];
  const need = (name) => { if (!draft[name].trim()) found.push(`${name} is needed for ${draft.kind}`); };
  for (const name of ['bottleneck', 'evidence', 'known', 'assumptions']) need(name);
  if (draft.kind === 'first_action') { need('first_action'); need('decision_criterion'); }
  if (draft.kind === 'clarifying_question') need('clarifying_question');
  if (draft.kind === 'leave_alone') need('leave_alone_reason');
  return found;
}

const FEEDBACK_QUESTION = 'What, if anything, will you do differently after reading this?';

// The note the visitor receives. Internal notes and concerns are never part of it.
function renderNote(draft, { followup }) {
  const block = (title, body) => (body && body.trim() ? `${title}\n${body.trim()}\n` : '');
  const answer = draft.kind === 'first_action'
    ? `${block('A first step to try', draft.first_action)}\n${block('How you will know whether it worked', draft.decision_criterion)}`
    : draft.kind === 'clarifying_question'
      ? block('One question before suggesting a step', draft.clarifying_question)
      : block('My suggestion: leave this as it is for now', draft.leave_alone_reason);
  return [
    'Your business assessment from Influzer (early access)',
    '',
    'This note is based only on what you told us. A person read your request and wrote or checked every line. Please check it against what you know about your business.',
    '',
    block('Where the time seems to go', draft.bottleneck),
    block('What this is based on', draft.known),
    block('What we are assuming', draft.assumptions),
    block('A change further upstream worth considering', draft.upstream),
    answer,
    block('Effort and tradeoffs', draft.effort_tradeoffs),
    `One question, if you have a moment: ${FEEDBACK_QUESTION} A one-line reply is perfect.`,
    '',
    'If you would like to talk it through, reply and we will find 20 minutes. There is no sales call.',
    '',
    'We delete your request, our notes and this assessment about 90 days from today. To have them deleted sooner, reply "delete my request".',
    followup ? '\nYou said we may check in once, about a week from now. Reply "no thanks" and we won\'t.' : '',
  ].join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

// Fields that differ between two founder versions, so significant edits can be counted.
function changedFields(before, after) {
  return Object.keys(FIELDS).filter((name) => name !== 'internal_notes' && (before?.[name] || '').trim() !== (after?.[name] || '').trim());
}

module.exports = { SCREENING_CHECKLIST, KINDS, FIELDS, FEEDBACK_QUESTION, intakeSheet, founderTemplate, draftProblems, renderNote, changedFields, sha };
