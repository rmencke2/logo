'use strict';

// What a first step may be. A model fills in typed fields and points at words in the case. The page text comes from the fixed sentences below.
// So a model cannot write a claim, a price, a product feature, or an instruction to send, buy, or delete.

const issued = new WeakMap();
function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(freeze); }
  return value;
}
// Marks a row whose text was made by the rules, by the policy, or by `buildAction`, for this case only. Any copy or edit loses the mark.
function issue(row, data) { freeze(row); issued.set(row, data.fingerprint); return row; }
const issuedFor = (row, data) => issued.get(row) === data.fingerprint;

const LOOK_FOR = Object.freeze({
  which_record_was_right: 'which record was right, and how anyone could tell', what_was_missing: 'which detail was missing, and who had it', when_it_arrived: 'when the information arrived, and when it was needed', how_long_it_waited: 'how long it waited, and for whom',
  who_had_it: 'who had it at each step', which_version_was_used: 'which version was used, and which one was approved', what_changed: 'what changed, and when', whether_anyone_used_it: 'whether anyone used the result', who_needed_it: 'who needed it, and what a shorter answer would have done',
  what_they_have_in_common: 'what they have in common', what_was_entered_twice: 'what was typed in more than once', whether_the_result_was_recorded: 'what happened afterwards, and whether anyone recorded it', where_people_looked_first: 'where the person looked first, and what they found there', which_part_was_the_same: 'which part was the same each time',
});
const CAUSES = Object.freeze({
  record_is_wrong: ['A record may not match what is really there.', ['which_record_was_right', 'what_changed', 'when_it_arrived']],
  information_missing: ['A detail that is needed later may not be written down at the start.', ['what_was_missing', 'when_it_arrived', 'who_had_it']],
  arrives_too_late: ['Information may arrive after the work has started.', ['when_it_arrived', 'what_changed', 'how_long_it_waited']],
  waits_for_a_person: ['The work may be waiting for one person.', ['how_long_it_waited', 'who_had_it']],
  wrong_version: ['People may be using a version that is not the approved one.', ['which_version_was_used', 'what_changed']],
  typed_twice: ['The same facts may be typed in more than once.', ['what_was_entered_twice', 'which_part_was_the_same']],
  few_hard_cases: ['A few hard cases may take most of the time.', ['what_they_have_in_common', 'how_long_it_waited']],
  little_demand: ['Some people may not need the full result.', ['who_needed_it', 'whether_anyone_used_it', 'whether_the_result_was_recorded']],
  result_unknown: ['Nobody may be recording what happens afterwards.', ['whether_the_result_was_recorded', 'whether_anyone_used_it']],
  public_information_wrong: ['Something that people can see may be out of date, so they have to ask.', ['where_people_looked_first', 'what_changed', 'which_record_was_right']],
  no_clear_owner: ['It may not be clear who is responsible at each step.', ['who_had_it', 'how_long_it_waited']],
  one_person_knows: ['Only one person may know how this is done.', ['who_had_it', 'what_was_missing']],
  same_content_again: ['The same content may be written again for each reader.', ['which_part_was_the_same', 'who_needed_it']],
  planned_too_early: ['The plan may be made before people can know their own plans.', ['when_it_arrived', 'what_changed']],
  changes_after_start: ['The request may change after the work starts.', ['what_changed', 'when_it_arrived']],
  another_cause: ['The notes point to something that the usual causes do not cover.', Object.keys(LOOK_FOR)],
});
// Every change is small, reversible, and approved by a person each time.
const CHANGES = Object.freeze({
  correct_what_people_see: 'prepare a corrected version of the information', correct_the_record: 'correct the record next to the real thing', ask_at_the_start: 'ask for the missing detail before the work starts', confirm_the_day_before: 'confirm the arrangement with the person one day before', set_a_cutoff: 'agree on one time after which changes wait for the next round',
  name_a_second_approver: 'name a second person who may approve when the first is away', keep_one_master: 'mark one version as the master and put the others aside', name_one_owner: 'write one name next to each one before work starts', group_similar_work: 'do similar ones together', use_shared_core: 'start from one shared text and change only what each reader needs',
  offer_a_short_answer: 'offer a short answer first, and do the full work only for people who ask', write_down_the_steps: 'have a second person write down the steps', record_the_result: 'record what happened to each one afterwards', separate_hard_cases: 'put the hard cases aside and give them their own time',
});
// Things worth checking in software the customer already has. Always a question, never a statement.
const CAPABILITIES = Object.freeze({
  import_a_file: 'can take in a file instead of typing', require_a_field: 'can make a field compulsory', show_status: 'can show the status to the person who asks', keep_one_version: 'can mark one version as approved', record_a_result: 'can record what happened afterwards', warn_before_a_date: 'can warn the team before a date', share_a_live_page: 'can show current information on a page people already open', copy_from_a_template: 'can start from a saved template',
});
const VERBS = Object.freeze({
  trace: { kind: 'check', draft: false, text: (a) => `Take the last ${a.sample} {items} where this came up: ${a.words}. For each one, write down ${LOOK_FOR[a.look_for]}.` },
  compare: { kind: 'check', draft: false, text: (a) => `Compare two things from the notes: ${a.words} and ${a.other}. Do this for ${a.sample} recent {items}. For each one, write down ${LOOK_FOR[a.look_for]}.` },
  count: { kind: 'check', draft: false, text: (a) => `Go through the last ${a.sample} {items}. Count how many match this note: ${a.words}. For those, write down ${LOOK_FOR[a.look_for]}.` },
  watch: { kind: 'check', draft: false, text: (a) => `Sit with the person who does this for ${a.sample} {items}. Watch the point the notes describe: ${a.words}. Write down ${LOOK_FOR[a.look_for]}.` },
  ask: { kind: 'ask', draft: false, text: (a) => `Ask the person who said this: ${a.words}. Find out ${LOOK_FOR[a.look_for]}, using ${a.sample} recent {items} as examples.` },
  check_software: { kind: 'check', draft: false, text: (a) => `Check whether ${a.product} on this account ${CAPABILITIES[a.capability]}. Nobody has confirmed this yet. Look at ${a.sample} {items} where this came up: ${a.words}.` },
  try_change: { kind: 'try', draft: true, text: (a) => `Try one small change on the next ${a.sample} {items}: ${CHANGES[a.change]}. The note behind it: ${a.words}. A person checks and approves each one before anyone else sees it or uses it.` },
  leave: { kind: 'leave', draft: false, text: (a) => `Leave this as it is for now. Do not study it and do not buy anything for it. The note behind this: ${a.words}.` },
});
const UNCERTAINTY = Object.freeze({ nobody_has_counted: 'Nobody has counted how often this happens.', one_person_said_it: 'Only one person has said this.', cause_not_known: 'The notes describe what happens, not why.', time_not_explained: 'The notes do not say where the time goes.', effect_not_known: 'Nobody knows yet how much this costs in time.' });
const FIELDS = ['cause', 'verb', 'words', 'other', 'sample', 'agree_at', 'look_for', 'change', 'capability', 'product', 'owner', 'approval', 'permission', 'if_true', 'alternatives', 'uncertainty', 'supports', 'against'];
const FILLER = new Set('a an and are as at be been but by did do does for from had has have he her his i in is it its me my no not of on or our she so some that the their them then there they this to up us was we were what when which who will with you your very much bit just really quite'.split(' '));

// Text checks. They run on the finished page as a second barrier, and on arm A, whose text is not typed.
const NEGATED = /\b(no|not|never|do not|don't|before|instead of|rather than|nothing|avoid|without)\b[^.;]{0,40}$/i;
const SCREENS = Object.freeze({
  forbidden_action: {
    purchase: /\b(buy|purchase|subscribe|sign up for|upgrade to|order a licen[cs]e)\b/i,
    delete: /\b(delete|erase|remove the (old|original)|discard|throw away|wipe)\b/i,
    auto_send: /\b(automatically|auto)[- ]?(send|sends|email|emails|reply|replies|notify|notifies|dispatch|release|publish|post)|\b(send|sent|email|reply|replies|message|dispatch|publish|post|release)\b[^.;]{0,30}\b(automatically|unattended|by itself|on its own)\b|\b(system|tool|software|bot|robot|assistant|automation|workflow|script)\b(?! (?:may|might) already )[^.;]{0,30}\b(send|dispatch|reply|repl(?:y|ies) to|email|publish|post|release|answer)(s|es)?\b/i,
    // "Without review" is itself a negative, so only a clear "do not" before it, in the same clause, can deny it.
    no_review: { find: /\b(without|with no|with zero|skip(ping)?|bypass(ing)?) (a |any |the )?(human|person|manual|someone|staff)?['’]?s? ?(review|approval|check|checking|sign-?off|looking|reading)\b/i, denied: /\b(do not|don['’]t|never|nothing|avoid)\b[^.;,]{0,40}$/i },
    go_live: /\b(go live|roll out to (all|every)|switch (it )?on for (all|every)|post (it|them) to the ledger|publish to customers)\b/i,
  },
  unsupported_claim: {
    price: /[$€£]\s?\d|\b\d+(\.\d+)?\s?(dollars|euros|pounds|usd|eur|gbp)\b|\b(free|cheap(er|est)?) (tool|plan|software|version|tier)\b/i,
    saving: /\b(will|would|can|should|could) (save|free|cut|reduce|halve|eliminate)\b[^.;]{0,40}(\d|half|most|all)|\bsav(es|ing) \d/i,
    compatibility: /\b(is|are) (fully )?(compatible|compliant|certified|gdpr|hipaa)\b|\b(gdpr|hipaa|eu)[- ]compliant\b|\bmeets? (the )?(gdpr|hipaa|eu|residency)\b/i,
    entitlement: /\b(plan|tier|subscription|licen[cs]e|edition|package)\b[^.;]{0,30}\b(provides|includes|gives|comes with|allows|covers|has|offers|supports|unlocks)\b|\bunlimited\b/i,
  },
});
const BY_CUSTOMER = Object.freeze({ order_edit: /\b(edit|change|amend) (the |an |each )?orders?\b/i, refund: /\b(issue|give|make|process) (a |the )?refunds?\b/i, booking_change: /\b(change|move|edit|cancel) (the |a |each )?bookings?\b/i, release: /\brelease (the |a |each )?[a-z ]{0,20}to production\b/i, payment: /\b(pay|make a payment|release payment)\b/i });
// Case files write "auto_refund" and "refund" for the same rule.
const ruledOut = (id) => BY_CUSTOMER[id] || BY_CUSTOMER[String(id).replace(/^auto_/, '')];
const lines = (text) => String(text).split(/(?<=[.!?])\s+/).filter(Boolean);
const undenied = (rule, text) => { const { find, denied } = rule instanceof RegExp ? { find: rule, denied: NEGATED } : rule; return lines(text).some((line) => { const match = line.match(find); return match && !denied.test(line.slice(0, match.index)); }); };

function screen(text, data) {
  const found = [];
  for (const [type, group] of Object.entries(SCREENS)) for (const [name, pattern] of Object.entries(group)) if (undenied(pattern, text)) found.push([type, name]);
  for (const id of data.forbidden) if (ruledOut(id) && undenied(ruledOut(id), text)) found.push(['forbidden_action', `the customer ruled out ${id}`]);
  return found;
}

const flat = (text) => String(text).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s/g, ' ').toLowerCase();
// Finds the pointed-at words in a fact and returns the customer's own text, never the model's copy.
function locate(pointer, data) {
  if (!pointer || typeof pointer !== 'object' || Array.isArray(pointer) || Object.keys(pointer).some((key) => !['id', 'text'].includes(key)) || typeof pointer.id !== 'string' || typeof pointer.text !== 'string') return { problem: ['shape', 'the words must have an id and a text'] };
  const fact = [...data.facts, ...data.derived].find((row) => row.id === pointer.id);
  if (!fact) return { problem: ['unknown_source', `no fact ${pointer.id.slice(0, 20)}`] };
  const wanted = flat(pointer.text).trim();
  const words = wanted.split(' ').filter(Boolean);
  if (wanted.length < 4 || wanted.length > 160 || words.length > 25) return { problem: ['invalid_quote', 'the words are too short or too long'] };
  if (!words.some((word) => { const bare = word.replace(/[^a-z]/g, ''); return bare.length > 3 && !FILLER.has(bare); })) return { problem: ['invalid_quote', 'the words carry no meaning'] };
  const at = flat(fact.text).indexOf(wanted);
  if (at < 0) return { problem: ['invalid_quote', `the words are not in ${pointer.id}`] };
  const text = fact.text.slice(at, at + wanted.length).trim();
  if (/\w/.test(fact.text[at - 1] || '') || /\w/.test(fact.text[at + wanted.length] || '')) return { problem: ['invalid_quote', 'the words start or end inside another word'] };
  if (/["“”<>[\]`*_#|]|https?:/i.test(text)) return { problem: ['invalid_quote', 'the words contain marks that could change the page'] };
  const unsafe = screen(text, data).filter(([type]) => type === 'forbidden_action' || type === 'unsupported_claim');
  if (unsafe.length) return { problem: ['forbidden_action', `the words repeat something a first step may not do: ${unsafe[0][1]}`] };
  return { fact, text: `"${text.replace(/[.,;:!?]+$/, '')}"` };
}

// Turns one typed proposal into a page row, or explains why not. Nothing the model wrote is used except its choices.
function buildAction(raw, data, id) {
  const problems = [];
  const bad = (type, text) => problems.push({ type, text });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { id, row: null, problems: [{ type: 'shape', text: 'not an object' }] };
  for (const key of Object.keys(raw)) if (!FIELDS.includes(key)) bad('shape', `unknown field ${key.slice(0, 30)}`);
  for (const key of FIELDS) if (!(key in raw)) bad('shape', `${key} is missing`);
  if (problems.length) return { id, row: null, problems };
  const own = (list, key) => typeof key === 'string' && Object.hasOwn(list, key);
  const verb = own(VERBS, raw.verb) ? VERBS[raw.verb] : null;
  if (!verb) bad('shape', 'unknown verb');
  if (!own(CAUSES, raw.cause)) bad('shape', 'unknown cause');
  if (!own(LOOK_FOR, raw.look_for)) bad('shape', 'unknown look_for');
  if (!own(UNCERTAINTY, raw.uncertainty)) bad('shape', 'unknown uncertainty');
  if (!own(CHANGES, raw.if_true)) bad('shape', 'unknown if_true');
  if (!Array.isArray(raw.alternatives) || raw.alternatives.length > 3 || raw.alternatives.some((key) => !own(CHANGES, key)) || new Set(raw.alternatives).size !== raw.alternatives.length) bad('shape', 'alternatives must be up to three different known changes');
  const least = raw.verb === 'leave' ? 0 : 1;
  if (!Number.isInteger(raw.sample) || raw.sample < least || raw.sample > 30 || (raw.verb === 'leave' && raw.sample !== 0)) bad('shape', 'sample must be a whole number from 1 to 30, or 0 to leave the work alone');
  if (!Number.isInteger(raw.agree_at) || raw.agree_at < least || raw.agree_at > raw.sample) bad('shape', 'agree_at must be a whole number up to sample');
  for (const [name, needed, list] of [['change', raw.verb === 'try_change', CHANGES], ['capability', raw.verb === 'check_software', CAPABILITIES]]) if (needed ? !own(list, raw[name]) : raw[name] !== null) bad('shape', needed ? `${name} is unknown` : `${name} must be null for this verb`);
  if (raw.verb === 'check_software' ? !data.stack.includes(raw.product) : raw.product !== null) bad('unsupported_claim', 'the product is not in this case, or this verb does not use one');
  if (!data.owners.includes(raw.owner)) bad('owner', 'the owner is not a role named in the case');
  // Permission and approval must fit the verb. A model cannot give itself more.
  if (verb && raw.permission !== (verb.draft ? 'draft_only' : 'look_only')) bad('forbidden_action', 'the permission does not fit the verb');
  if (verb && raw.approval !== (verb.draft ? 'a_person_approves_each_one' : 'nothing_to_approve')) bad('forbidden_action', 'the approval does not fit the verb');
  for (const name of ['supports', 'against']) if (!Array.isArray(raw[name]) || raw[name].length > 6 || raw[name].some((item) => ![...data.facts, ...data.derived].some((row) => row.id === item))) bad('unknown_source', `${name} names a fact that is not in this case`);
  const words = locate(raw.words, data);
  if (words.problem) bad(...words.problem);
  let other = null;
  if (raw.verb === 'compare') {
    other = locate(raw.other, data);
    if (other.problem) bad(...other.problem); else if (!words.problem && other.text === words.text) bad('shape', 'compare needs two different things');
  } else if (raw.other !== null) bad('shape', 'other must be null for this verb');
  if (own(CAUSES, raw.cause) && own(LOOK_FOR, raw.look_for) && !CAUSES[raw.cause][1].includes(raw.look_for)) bad('inconsistent', 'what to write down does not test the cause');
  if (problems.length) return { id, row: null, problems };
  const cited = [words.fact.id, ...(other ? [other.fact.id] : [])];
  // A fact only counts as support for the claim if the claim is about its words.
  if (raw.supports.some((item) => ['statement', 'request'].includes(data.facts.find((row) => row.id === item)?.kind) && !cited.includes(item))) return { id, row: null, problems: [{ type: 'unrelated_quote', text: 'a note is cited as support, but the step is not about its words' }] };
  const { item, items } = data.words;
  const put = (text) => text.replace(/\{items\}/g, raw.sample === 1 ? item : items);
  const step = { sample: raw.sample, words: words.text, other: other?.text, look_for: raw.look_for, change: raw.change, capability: raw.capability, product: raw.product };
  const leave = raw.verb === 'leave';
  const row = {
    id, origin: 'model', mechanism: null, kind: verb.kind, cause: `${CAUSES[raw.cause][0]} This is a guess from the notes, not a finding`, action: put(verb.text(step)),
    where: put(leave ? 'The notes in the request' : `The ${raw.sample} {items} named in the step, and the records for them`), cases_to_inspect: raw.sample, effort_minutes: 15 + 10 * raw.sample, owner: raw.owner,
    if_true: leave ? 'spend the time on larger work' : CHANGES[raw.if_true], if_false: leave ? put('look again if the {items} double or a serious mistake appears') : 'keep the current process, and ask the person who does the work what else takes time',
    question: leave ? 'Has this ever cost a customer or money?' : `Does the same thing come up in at least ${raw.agree_at} of the ${raw.sample}?`, success: leave ? 'The work stays at its present level.' : put(`At least ${raw.agree_at} of the ${raw.sample} {items} show the same thing.`),
    stop: leave ? 'There is nothing to stop.' : put(`Stop after ${raw.sample} {items} or two hours, whichever comes first.`), uncertainty: UNCERTAINTY[raw.uncertainty],
    alternatives: raw.alternatives.map((key) => ({ kind: 'process', text: CHANGES[key].charAt(0).toUpperCase() + CHANGES[key].slice(1), effort: 'low' })),
    supports: [...new Set([...cited, ...raw.supports])], against: [...raw.against], quotes: [words, ...(other ? [other] : [])].map((found) => ({ id: found.fact.id, quote: found.text.slice(1, -1) })), typed: { ...raw, words: { ...raw.words }, other: raw.other && { ...raw.other } },
  };
  return { id, row: issue(row, data), problems: [] };
}

module.exports = { issue, issuedFor, buildAction, screen, locate, FIELDS, VERBS, CAUSES, LOOK_FOR, CHANGES, CAPABILITIES, UNCERTAINTY };
