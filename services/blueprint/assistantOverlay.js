'use strict';

const { claimIndex, currentSystem, staleClaims } = require('../intelligence/aiCohort');
const { evaluateClaimFreshness } = require('../intelligence/freshness');
const { forbiddenNouns, scopeSentences, joinWords } = require('../playbook/scopedActions');
const {
  PROMPT_VERSION, approvedFields, draftingPrompt, testCases, examples, caseText, caseEconomics, breakEvenMinutes, usesDate, draftRows, blockedChecks, savedReply,
} = require('../playbook/approvedFieldsDraft');

const FAMILY = Object.freeze({
  general_purpose_assisted: 'Assistant with pasted fields',
  native_saas_ai: 'AI built into the current software',
  existing_plus_ai: 'Approved queue in the current tools plus AI',
  mcp_or_webmcp: 'Assistant connected through MCP',
  api_or_low_code: 'API or low-code integration',
  specialist: 'Specialist product',
  multi_product: 'Read-only lookup plus a drafting assistant',
});

const DISPOSITION = Object.freeze({
  candidate: 'Published terms fit. Account not checked',
  unresolved_constraint: 'Mandatory requirement open',
  quote_required: 'Needs a price',
  insufficient_evidence: 'Not enough evidence',
  excluded: 'Does not fit',
});

const amount = (value, currency) => `${currency === 'USD' ? '$' : `${currency} `}${Number.isInteger(value) ? value.toLocaleString('en-US') : value.toFixed(2)}`;
const day = (iso) => String(iso || '').slice(0, 10) || 'an unknown date';

// Numbers claims in the order the report uses them. Refuses expired evidence, so no caller can print it by accident.
function citations(cohort, systems, now) {
  const claims = new Map([...claimIndex(cohort, now), ...claimIndex(systems, now)]);
  const order = [];
  const cite = (...ids) => {
    const labels = ids.flat(2).filter(Boolean).map((id) => {
      if (!claims.has(id)) throw new Error(`Unknown claim ${id}`);
      if (claims.get(id).stale) throw new Error(`Expired claim ${id} cannot support a statement`);
      if (!order.includes(id)) order.push(id);
      return `A${order.indexOf(id) + 1}`;
    });
    return labels.length ? ` [${[...new Set(labels)].join(', ')}]` : '';
  };
  const say = (ids) => ids.map((id) => `${claims.get(id).text}${cite(id)}`).join(' ');
  return { cite, say, claims, used: () => order.map((id, index) => ({ label: `A${index + 1}`, ...claims.get(id) })) };
}

function costText(option) {
  const { cost } = option;
  if (cost.status === 'stale') return 'Price withheld. The evidence is out of date.';
  if (cost.status !== 'published') return 'Price not published. Ask for a quote.';
  const users = `${cost.seats} user${cost.seats === 1 ? '' : 's'}`;
  const terms = cost.billing === 'annual' ? 'paid yearly' : cost.commitment === 'annual' ? 'billed monthly with a one-year commitment' : 'billed monthly';
  return [
    `List price ${amount(cost.seat_price, cost.currency)} per user a month, ${terms}. ${users}: ${amount(cost.monthly, cost.currency)} a month before tax${cost.billing === 'annual' ? `, or ${amount(cost.first_payment, cost.currency)} for the year` : ''}.`,
    cost.promotion ? `Promotional price ${amount(cost.promotion.seat_price, cost.currency)}, or ${amount(cost.promotion.monthly, cost.currency)} a month for ${users}, until ${cost.promotion.valid_until}. Eligibility is not confirmed.` : '',
    cost.applies_to_customer_region ? '' : `This price is for another region (${cost.price_region}).`,
  ].filter(Boolean).join(' ');
}

const costClaims = (option) => (option.cost.status === 'published' ? [...option.cost.claims, ...(option.cost.promotion?.claims || [])] : []);

function optionRows(qualification, cite, say, claims) {
  const position = (item) => {
    const index = [qualification.investigate_id, qualification.preferred_id, ...qualification.alternative_ids].indexOf(item.id);
    return index < 0 ? 99 : index;
  };
  return [...qualification.options].sort((a, b) => position(a) - position(b)).map((item) => [
    `${item.product}: ${item.plan}`,
    `${costText(item)}${cite(costClaims(item))}`,
    `${DISPOSITION[item.disposition]}${item.id === qualification.investigate_id ? '. Investigate first' : ''}`,
    [`${item.reasons.join(' ')}${cite(item.dimensions.residency.claims)}`, say(item.dimensions.plan_eligibility.claims.filter((id) => claims.get(id).kind === 'limitation'))].filter(Boolean).join(' '),
  ]);
}

function dimensionRows(option, say) {
  const { dimensions: d } = option;
  const row = (question, dimension) => [question, dimension.status === 'documented' ? 'Documented' : 'Unknown', dimension.status === 'documented' ? say(dimension.claims) : dimension.summary];
  const data = row('How is the data handled?', d.data_handling);
  if (d.data_handling.status === 'documented' && d.data_handling.not_documented.length) data[2] += ` Not found on a retrieved page: ${joinWords(d.data_handling.not_documented.map((item) => ({ retention: 'retention', agreement: 'a data processing agreement' })[item]))}.`;
  return [
    row('Can the product draft text?', d.product_capability),
    row('What does the plan include?', d.plan_eligibility),
    ['Does this account have it?', 'Unknown', d.account_eligibility.summary],
    data,
    row('Can access to other apps be turned off?', d.access_control),
    ...(d.residency.status === 'not_required' ? [] : [['Is the residency requirement met?', ({ satisfied: 'Documented', conflict: 'No' })[d.residency.status] || 'Not shown', d.residency.summary]]),
    ['Is live use approved?', 'No', d.production_authorization.summary],
  ];
}

const REQUIREMENT = Object.freeze({ documented: 'Documented', not_covered: 'Excluded or limited', unresolved: 'Open', conflict: 'Conflict' });

function caseCsv(system, cases) {
  const quote = (value) => `"${String(value).replace(/"/g, '""')}"`;
  const dated = usesDate(system);
  return [
    '# Synthetic cases. No customer data. Expected results come from the approved rules. No model was run.',
    ['case_id', 'category', 'question', 'status', ...(dated ? ['event_date'] : []), 'check', 'other_request', 'must_escalate', 'expected_result', 'actual_result', 'pass'].join(','),
    ...cases.map((row) => [row.case_id, row.category, row.question, row.status, ...(dated ? [row.event_date] : []), row.check, row.other_request, row.mandatory_escalation ? 'yes' : 'no', row.expected, '', ''].map(quote).join(',')),
    '',
  ].join('\n');
}

function vendorQuestions(qualification, option) {
  const region = qualification.residency_required;
  return [
    ...(option ? [
      `Which edition is the ${option.vendor} account on, and does it include ${option.product}?`,
      'Who holds the administrator role that can change the assistant settings?',
      'Can access to mail and files be turned off for the pilot group only?',
      'What retention period applies to prompts and replies, and who can shorten it?',
    ] : []),
    ...(option && region ? [
      `Which countries does the storage region include? Is it limited to the ${region}?`,
      `Are prompts and replies processed outside the ${region} at any time? What does an option that prevents this cost?`,
      `Are logs, cached content, and backups kept in the ${region}? Which are excepted?`,
      'Which subprocessors can see prompts, and in which countries?',
      `Can web search be turned off, and does any other feature send data outside the ${region}?`,
      'Which of these answers will be written into our contract?',
    ] : []),
    ...(option ? ['What is the price for this country, including tax, minimum commitment, renewal price, and any promotion we qualify for?'] : []),
  ];
}

// Playbook text from earlier research carries its own retrieval dates. Expired parts are withdrawn too.
function expireEarlierResearch(record, chapter, now) {
  const dates = new Map((record.evidence_and_unresolved.sources || []).map((item) => [item.url, item.retrieved_at]));
  const old = (url, kind, note) => {
    const retrieved = dates.get(url) || (String(note || '').match(/retrieved (\d{4}-\d\d-\d\d[T\d:.Z]*)/i) || [])[1];
    return url && evaluateClaimFreshness({ kind, retrieved_at: retrieved }, now).stale ? day(retrieved) : null;
  };
  let withheld = 0;
  const price = (row) => {
    const date = old(row.source_url, 'pricing', row.note);
    if (!date) return row;
    withheld += 1;
    return { ...row, plans: ['Withheld'], trial: null, note: `The price evidence is dated ${date} and is out of date.` };
  };
  chapter.commercial_rows = (chapter.commercial_rows || []).map(price);
  record.technology_strategy.published_references = (record.technology_strategy.published_references || []).map(price);
  chapter.configuration_steps = (chapter.configuration_steps || []).map((step) => {
    const date = old(step.source_url, 'implementation');
    if (!date) return step;
    withheld += 1;
    return { ...step, setup_instructions: [`Withheld. The evidence is dated ${date} and is out of date.`], expected_result: 'Not stated.' };
  });
  record.evidence_and_unresolved.sources = (record.evidence_and_unresolved.sources || []).map((item) => {
    const date = old(item.url, 'documentation');
    return date ? { ...item, claim: `Out of date, not relied on. ${item.claim}`, stale: true } : item;
  });
  return withheld;
}

function applyAssistantIntelligence(record, { packet, qualification, system: savedSystem, cohort, systems, now = Date.now(), issuance = 'current' }) {
  const key = Object.keys(record.playbooks || {}).find((item) => record.playbooks[item]?.solution_architecture);
  const chapter = record.playbooks[key];
  const workflow = record.customer_facts.workflows.find((item) => item.id === qualification.opportunity_id);
  if (!chapter || !workflow) return record;
  const forbidden = record.customer_facts.forbidden || [];
  const { cite, say, claims, used } = citations(cohort, systems, now);
  const system = currentSystem(savedSystem, claims);
  const byId = (id) => qualification.options.find((item) => item.id === id) || null;
  const first = byId(qualification.investigate_id);
  const supported = [qualification.preferred_id, ...qualification.alternative_ids].map(byId).filter(Boolean);
  const region = qualification.residency_required;
  const drafts = draftRows(system);
  const usable = drafts.length > 0;
  const prompt = usable ? draftingPrompt(system, forbidden) : null;
  const cases = usable ? testCases(system, forbidden) : [];
  const shown = usable ? examples(system, forbidden) : [];
  const economics = caseEconomics(workflow);
  const off = forbiddenNouns(forbidden);
  const design = packet.architectures.find((item) => item.id === packet.preferred_id);
  const capacity = Math.round(record.combined_finance.scenarios.find((row) => row.id === 'base').monthly_capacity_usd);
  const expiredEarlier = expireEarlierResearch(record, chapter, now);
  const stale = staleClaims(claims);
  chapter.toolkit_withheld = expiredEarlier > 0;
  const openSteps = system.provenance.filter((row) => row.status === 'unresolved');

  // Prices are compared only for options whose published terms are complete.
  const priced = supported.filter((item) => item.cost.comparable_with_budget);
  const cheapest = priced[0] || null;
  const tied = priced.filter((item) => item.cost.monthly === cheapest.cost.monthly);
  const breakEven = cheapest ? breakEvenMinutes(cheapest.cost.monthly, workflow) : null;
  const need = economics.minutes_to_save_per_case;
  const spendTest = breakEven == null
    ? 'No supported option has a comparable price for this customer, so a break-even time cannot be calculated yet.'
    : `At ${amount(cheapest.cost.monthly, cheapest.cost.currency)} a month for ${cheapest.cost.seats} users, an assistant must save about ${breakEven} minute${breakEven === 1 ? '' : 's'} on every message beyond what a saved reply saves.`;
  const ceilingRule = need == null ? '' : `The base figure of $${capacity} a month needs about ${need} minutes saved on each message, out of about ${economics.minutes_per_case}. If writing takes less than ${need} minutes now, no drafting method can reach it. Work on the lookup instead.`;
  const accountLine = !first ? 'No assistant has enough evidence to investigate.'
    : `${first.product} on ${first.plan}. ${first.on_stack ? `${first.vendor} is already on the stack, so the edition can be checked at no cost.` : 'It would be a new vendor.'} ${first.disposition === 'candidate' ? 'Its published terms fit. The account is not checked.' : 'It is not a recommendation. Open questions remain.'}`;

  const walkthrough = system.walkthrough_required || system.lookup.some((step) => step.withheld);
  const firstAction = !usable ? 'Keep the current process. The status definitions are out of date and must be retrieved again before any reply wording is approved.'
    : `${walkthrough ? `Walk through ten past ${system.record}s in ${system.name} and record where each fact is shown. Then put` : 'Put'} the approved status replies in a shared file and time ten messages. Record lookup, writing, and review separately.`;
  const answer = usable
    ? `Start with saved replies, not with an assistant. Each approved ${system.name} status leads to one fixed sentence, so a saved reply gives the same wording at no software cost. Test an assistant only if staff still spend time adapting or translating replies.`
    : 'Keep the current process for now. The evidence for the status definitions is out of date.';
  const brief = [
    ['What should we do first?', firstAction],
    ['Which product should we investigate?', `${accountLine}${cheapest && !tied.includes(first) ? ` If that account cannot be used, ${joinWords(tied.map((item) => item.product), 'or')} ${tied.length > 1 ? 'have' : 'has'} complete published terms at ${amount(cheapest.cost.monthly, cheapest.cost.currency)} a month for ${cheapest.cost.seats} users. That is a list price, not a recommendation.` : ''}${region && !supported.length ? ' No option was shown to meet every residency requirement, so there is no fallback.' : ''}`],
    ['What does the evidence support?', [
      usable ? `${system.name} shows the statuses used here.${cite(drafts.map((row) => row.claim))}` : '',
      first && first.dimensions.product_capability.status === 'documented' ? `${first.product} can draft text.${cite(first.dimensions.product_capability.claims)}` : '',
      first && first.dimensions.plan_eligibility.status === 'documented' ? say(first.dimensions.plan_eligibility.claims.slice(0, 1)) : '',
    ].filter(Boolean).join(' ') || 'Nothing current.'],
    ['What is still unverified?', [
      first ? 'The account edition, administrator rights, and settings.' : '',
      region && first?.dimensions.residency.status === 'unresolved' ? first.dimensions.residency.summary : '',
      first?.disposition === 'quote_required' ? first.reasons.join(' ') : '',
      openSteps.length ? `${openSteps.length} of ${system.provenance.length} lookup questions in ${system.name}.` : '',
      'How the time splits between lookup, writing, and review. No model was run on this prompt.',
    ].filter(Boolean).join(' ')],
    ['What can we test without buying anything?', usable ? `The lookup, the saved replies, and the timing sheet.${first ? ` If the current account already includes an assistant, also the ${cases.length} synthetic cases. They hold no customer data.` : ''}` : 'The lookup walkthrough and the timing of current messages.'],
    ['When should we keep the current process?', `Keep it if saved replies do not save time or cause errors. Keep saved replies, without an assistant, if the assistant is not faster after review.${region ? ` Do not put live data in an assistant while any ${region} residency question is open.` : ''}`],
    ['What would justify spending?', `All of these: every synthetic case passes, ${region ? `the data owner accepts written ${region} terms, ` : ''}the timed comparison favors the assistant, and the owner approves. ${spendTest}`],
  ];

  const timing = [
    ['Current handling', 'Unknown', 'Not measured', '$0 new'],
    ['Saved replies', 'Wording is fixed in advance, one sentence per status', 'Not measured', '$0 new'],
    ['Assistant with review', 'No model was run', 'Not measured', cheapest ? `${amount(cheapest.cost.monthly, cheapest.cost.currency)} a month if a new product is needed` : 'Unknown'],
  ];
  const figures = [
    ['Theoretical capacity', `$${capacity} a month`, 'Stated hours and rate, with a 40% planning assumption'],
    ['Measured capacity', 'Not measured', 'Needs the timing sheet'],
    ['Gain over saved replies', 'Not measured', 'Compare the assistant with saved replies, not with today'],
    ['Setup effort', 'Unknown', 'Record the hours spent on the walkthrough and wording'],
    ['Cash savings', 'Unknown', 'Freed time is not cash unless paid hours or hiring change'],
  ];
  const residencyRows = region && first ? first.dimensions.residency.requirements.map((item) => [item.label, REQUIREMENT[item.status], item.evidence_expired ? 'The evidence is out of date.' : item.claims.length ? say(item.claims) : 'No retrieved page answers this.']) : [];

  chapter.solution_architecture = {
    ...chapter.solution_architecture,
    preferred_target_technology: usable ? 'Saved replies first. An assistant is a conditional second test.' : 'None',
    preferred_target_status: 'documented_not_tested',
    conditional_implementation_eligibility: accountLine,
    implementation_prompt: prompt,
    prompt_version: PROMPT_VERSION,
    synthetic_example: null,
    qualification: { ...qualification, options: qualification.options.map((item) => ({ ...item, setup: undefined })) },
    lookup_system: system,
    test_cases: cases,
    blocks: [
      { heading: 'Recommendation' },
      { text: answer },
      ...(ceilingRule ? [{ text: ceilingRule }] : []),
      { heading: `Step 1: find the status in ${system.name}` },
      { steps: system.lookup.map((step) => `${step.text}${cite(step.claims)}`) },
      ...(system.record_states ? [{ text: `Never use these as a carrier status: ${joinWords(system.record_states.states.map((item) => item.toLowerCase()))}. ${system.record_states.text}${cite(system.record_states.claims)}` }] : []),
      { table: { head: ['Question about the lookup', 'Status', 'What is known', 'What to do'], rows: system.provenance.map((row) => [row.question, row.status === 'documented' ? 'Documented' : 'Unresolved', `${row.finding}${cite(row.claims)}`, row.action]) } },
      ...(usable ? [
        { heading: 'Step 2: use saved replies' },
        { table: { head: [`${system.name} status`, 'Wording', 'Who answers'], rows: system.wording.map((row) => [row.status, `${row.wording}${cite(row.claim)}`, row.action === 'draft' ? 'Saved reply. A person sends' : 'Person']) } },
        { text: `The source defines the status. Influzer wrote the wording. The workflow owner edits and approves it first. A person also handles every message with: ${joinWords(blockedChecks(system), 'or')}, a missing status${usesDate(system) ? ' or date' : ''}, or any other request.` },
        { heading: 'Step 3: decide if an assistant is worth testing' },
        { table: { head: ['Method', 'Result so far', 'Time per message', 'Software cost'], rows: timing } },
        { text: spendTest },
        { steps: [
          'Time ten messages with the current method and ten similar ones with saved replies. Use the timing sheet in the toolkit.',
          'If saved replies are as good, stop here. Do not pay for an assistant.',
          `If adapting or translating replies still takes time, run the ${cases.length} synthetic cases on an account you already have. Every case marked "must escalate" must return NEEDS_CHECK. No reply may add a fact.`,
          `Time ten live messages only after the data owner approves the fields${region ? ` and the ${region} terms` : ''}. A person checks every draft against ${system.name}.`,
        ] },
        { text: 'Ten messages per method is a first signal. It is too few to prove a small difference.' },
      ] : []),
      { table: { head: ['Figure', 'Value', 'Basis'], rows: figures } },
      ...(first ? [
        { heading: 'Account to investigate first' },
        { text: `${accountLine} Restrictions: ${qualification.investigation.restrictions.join('; ').toLowerCase()}.` },
        { table: { head: ['Question', 'Answer', 'Detail'], rows: dimensionRows(first, say) } },
        ...(residencyRows.length ? [{ text: `${region} residency, requirement by requirement. ${first.product} is not described as compliant unless every row is documented.` }, { table: { head: ['Requirement', 'Status', 'Evidence'], rows: residencyRows } }] : []),
      ] : []),
      { heading: 'Assistants compared' },
      { table: { head: ['Assistant and plan', 'Published price, not a quote', 'Result', 'Reason'], rows: optionRows(qualification, cite, say, claims) } },
      { text: `${supported.length ? `${joinWords(supported.map((item) => item.product))} ${supported.length === 1 ? 'has' : 'have'} complete published terms for this case. Neither the account nor the output has been tested.${tied.length > 1 ? ' The published terms do not separate them.' : ''}` : 'No option meets every published requirement, so none is recommended or offered as a fallback.'} A plan is offered only when every published requirement is documented for it. Being on the stack or cheap does not change that.` },
      ...(first && usable ? [
        { heading: `Set up ${first.product} for the synthetic test` },
        { steps: first.setup.map((step) => `${step.text}${cite(step.claims)}`) },
      ] : []),
      ...(usable ? [
        { heading: 'Fields the assistant may receive' },
        { table: { head: ['Field', 'Where it comes from', 'Rule'], rows: approvedFields(system).map((row) => [row.field, row.source, row.rule]) } },
        { text: 'The internal case number goes in the pilot log only. It is never an assistant field.' },
        { heading: 'Ready-to-use prompt' },
        { pre: prompt },
        { heading: 'Synthetic examples' },
        { text: 'These cases are invented. The outputs were written from the rules, and no model was run.' },
        ...shown.flatMap((item) => [{ text: `${item.title}. Input:` }, { pre: caseText(system, item.input) }, { text: 'Expected output:' }, { pre: item.output }]),
      ] : []),
      ...(system.later_integration ? [{ heading: 'If lookup is the slow part' }, { text: `${system.later_integration}${cite(system.later_claims)}` }] : []),
      { heading: 'Other designs considered' },
      { table: { head: ['Design', 'What the AI would do', 'Why it is not first'], rows: packet.architectures.filter((item) => item.id !== design.id).map((item) => [
        FAMILY[item.strategy_family] || 'Other design',
        scopeSentences(item.ai_responsibility, forbidden) || item.ai_responsibility,
        item.verification.some((row) => row.status === 'confirmed_incompatible') ? 'A required capability is documented as unavailable.' : item.verification.some((row) => row.status === 'missing_evidence') ? 'No official page quoted here supports at least one required part.' : 'It needs more setup and more access than the first test requires.',
      ]) } },
      { text: `Production authorized: no. Purchase authorized: no.${off ? ` These stay off: ${off}.` : ''}` },
    ],
  };
  record.solution_architectures[qualification.opportunity_id] = chapter.solution_architecture;

  const drafter = first ? first.product : 'An assistant';
  chapter.strategy = { ...(chapter.strategy || {}), decision: answer };
  chapter.first_action = firstAction;
  chapter.technology_strategy = `${system.name} stays the source of the status. Saved replies need no new software. An assistant is a second test.`;
  chapter.implementation_path = firstAction;
  chapter.ai_assisted_target = usable ? `A person finds the ${system.record} in ${system.name} and fills in the approved fields. ${drafter} drafts a reply or returns NEEDS_CHECK. A person reviews and sends. This runs only if the saved replies leave work to do.` : 'Withheld until the status evidence is current.';
  chapter.documented_path = { product: system.name, path: system.lookup.map((step) => `${step.text}${cite(step.claims)}`).join(' ') };
  const shownFacts = [...new Set([...system.lookup.flatMap((step) => step.claims), ...drafts.map((row) => row.claim)])];
  chapter.comparison_rows = (chapter.comparison_rows || []).map((row) => (row.product === system.name ? {
    ...row,
    status: shownFacts.length ? 'promising_conditional' : 'insufficient_evidence',
    verification_status: 'documentation_supported',
    documented: say(shownFacts) || 'The evidence is out of date.',
    unverified: 'Access for the pilot staff, the current plan, and the statuses shown on this account.',
    gap: 'Access for the pilot staff, the current plan, and the statuses shown on this account.',
  } : row));

  const proposed = record.workflows.find((item) => item.id === qualification.opportunity_id)?.proposed;
  for (const node of proposed?.nodes || []) {
    if (node.id === 'lookup') node.label = `A person finds the ${system.record} in ${system.name}${usesDate(system) ? ', reads the latest carrier event,' : ''} and compares the facts.`;
    if (node.id === 'match') node.label = 'Is the check clear, is the status approved, and is there no other request?';
    if (node.id === 'stop') node.label = 'A person handles the message. No saved reply or assistant is used.';
    if (node.id === 'draft') node.label = `The person uses the saved reply for that status. In the second test, ${drafter} drafts from the approved fields or returns NEEDS_CHECK.`;
    if (node.id === 'approve') node.label = `A person compares the reply with ${system.name}, corrects it, and sends it.`;
  }

  record.executive_decision_summary = [answer, `Time saved could be worth about $${capacity} a month at the base assumption. That is capacity, not cash, and it has not been measured.`, 'Buy nothing now.'].join(' ');
  record.decision_brief = brief.map(([question, reply]) => ({ question, answer: reply }));
  record.presentation = 'concise';
  record.evidence_basis = {
    issuance,
    evaluated_at: new Date(now).toISOString(),
    evidence_as_of: cohort.retrieval.as_of,
    expired_claims: stale,
    earlier_research_expired: expiredEarlier,
    text: `Evidence date: ${day(cohort.retrieval.as_of)}. ${issuance === 'replay' ? 'This report is a replay judged on that date. Check prices and terms again before acting on it.' : `This report was judged on ${day(new Date(now).toISOString())}.`}${stale.length + expiredEarlier ? ` ${stale.length + expiredEarlier} expired item${stale.length + expiredEarlier === 1 ? ' was' : 's were'} withheld.` : ''}`,
  };

  const technology = record.technology_strategy;
  technology.coherent_stack = `${record.customer_facts.stack.join(', ')} stay in place. ${first ? `${first.product} is the account to investigate first. ` : ''}No purchase is recommended.`;
  if (cheapest) technology.budget.note += ` ${joinWords(tied.map((item) => item.product), 'or')} would cost ${amount(cheapest.cost.monthly, cheapest.cost.currency)} a month at list price and needs separate approval.`;

  const confirmedRow = record.opportunity_portfolio.find((item) => item.id === qualification.opportunity_id);
  confirmedRow.evidence_strength = 'Official vendor pages, quoted in section 9. Documentation is not account proof.';

  record.roadmap.immediate = [
    ...(usable ? [
      { owner: 'Pilot user', action: walkthrough ? `Do the ${system.name} lookup walkthrough on ten past ${system.record}s.` : `Confirm that the pilot staff can open the ${system.record} in ${system.name}.`, depends_on: [] },
      { owner: 'Workflow owner', action: `Edit and approve the saved replies${usesDate(system) ? ', and set how old a carrier event may be' : ''}.`, depends_on: [] },
      { owner: 'Pilot user', action: 'Time ten messages with the current method and ten with saved replies.', depends_on: ['Approved replies'] },
      { owner: 'Owner', action: 'Decide whether an assistant is worth testing.', depends_on: ['Timing sheet'] },
    ] : [{ owner: 'Owner', action: 'Have the status definitions retrieved again before approving any wording.', depends_on: [] }]),
    ...(first ? [{ owner: 'Account administrator', action: `Only if the owner says yes: record the ${first.vendor} edition and who holds the assistant settings role.`, depends_on: ['Owner decision'] }] : []),
    ...(first && region ? [{ owner: 'Data owner', action: `Get written answers to the ${region} residency questions.`, depends_on: ['Owner decision'] }] : []),
  ];
  record.roadmap.go_no_go = [
    'Keep saved replies and stop there if they are as fast and as accurate as an assistant.',
    `Go to live assistant fields only if every synthetic case passes and the data owner approves the fields, retention, and settings${region ? `, and accepts the ${region} terms in writing` : ''}.`,
    'Stop if a reply states a fact that was not in the approved wording and the reviewer did not catch it.',
    'No purchase decision in this blueprint.',
  ];
  record.clarification.questions = [
    { id: 'time-split', question: 'How many minutes go to lookup, writing, and review?', impact: 'decides whether drafting help can matter' },
    ...(first ? [{ id: 'assistant-edition', question: `Which ${first.vendor} edition is the account on?`, impact: 'decides whether an assistant can be tested without a purchase' }] : []),
    ...(region ? [{ id: 'residency-scope', question: `What does ${region} residency cover: storage, processing, logs, backups, subprocessors, and web search?`, impact: 'decides whether any assistant may receive live data' }] : []),
    ...(record.clarification.questions || []),
  ];
  record.security_notes = [
    ...(usable ? [`An assistant may receive only these fields: ${joinWords(approvedFields(system).map((row) => row.field))}. It receives no names, addresses, or order, tracking, or case numbers.`] : []),
    ...(first ? first.permission_claims.map((id) => `${claims.get(id).text}${cite(id)}`) : []),
    'If the assistant settings cannot be shown on the account, use synthetic cases only.',
  ];

  const evidence = used();
  record.evidence_and_unresolved.sources = [
    ...evidence.map((claim) => ({
      id: claim.label, claim: claim.text, url: claim.source_url, retrieved_at: claim.retrieved_at,
      verification_status: claim.verification_status, excerpt: claim.excerpt,
    })),
    ...(record.evidence_and_unresolved.sources || []),
  ];
  const questions = vendorQuestions(qualification, first);
  record.evidence_and_unresolved.unresolved = [...questions, ...record.evidence_and_unresolved.unresolved];

  const numbered = (items) => items.map((item, index) => `${index + 1}. ${item}`).join('\n');
  const checkbox = (items) => items.map((item) => `- [ ] ${item}`).join('\n');
  record.solution_architect = {
    preferred_id: design.id,
    preferred_assistant_id: qualification.preferred_id,
    investigate_assistant_id: qualification.investigate_id,
    prompt,
    prompt_version: PROMPT_VERSION,
    example: shown[0] ? { input: caseText(system, shown[0].input), output: shown[0].output } : null,
    safeguards: [
      'Fill in only the approved fields. Leave out names, contact details, and order, tracking, and case numbers.',
      'Keep the assistant\'s access to mail, files, and other apps off.',
      `A person checks every reply against ${system.name} and sends it.${off ? ` These stay off: ${off}.` : ''}`,
      'Treat NEEDS_CHECK as final. Do not ask the assistant to try again without new facts.',
      ...(region ? [`Use synthetic cases only until the data owner accepts the ${region} terms in writing.`] : []),
    ],
    decisions: [
      'First method tested: saved replies',
      ...(first ? [`Account to investigate: ${first.product} on ${first.plan}. Edition found: ________`] : []),
      ...qualification.options.filter((item) => item.disposition === 'excluded').map((item) => `Not used: ${item.product} on ${item.plan}. ${item.reasons[0]}`),
      'Result: ________ (keep current process, keep saved replies, or test an assistant)',
    ],
    designs: packet.architectures.map((item) => ({ id: item.id, strategy_family: item.strategy_family, design_status: item.usable ? 'hypothesis_not_tested' : 'not_usable', complexity: item.complexity })),
    toolkit_files: {
      'lookup-walkthrough.md': `# Lookup walkthrough: ${system.name}\n\nUse past ${system.record}s. Do not change a record or send a message. Keep customer details out of this sheet.\n\n## Steps to follow\n\n${numbered(system.lookup.map((step) => step.text))}\n\n## Questions to answer on this account\n\n${system.provenance.map((row) => `### ${row.question}\n\n- Status in the blueprint: ${row.status}\n- What is known: ${row.finding}\n- Rule until answered: ${row.action}\n- Screen or menu found: ________\n- Seen by and date: ________\n`).join('\n')}\n${system.record_states ? `## Record states that are not a carrier status\n\n${system.record_states.states.join(', ')}. ${system.record_states.text}\n\n` : ''}## Limits set by the workflow owner\n\n${usesDate(system) ? '- Oldest carrier event that may be used: ________ hours\n- Carriers tested and approved: ________\n' : ''}- Person who handles unresolved messages: ________\n`,
      'method-comparison.md': `# Compare the methods\n\nTime similar messages. Use at least ten per method. That is a first signal, not proof.\n\n1. Record minutes for lookup, writing, review, and correction in method-comparison.csv.\n2. Mark messages that a person had to handle. Count them, because they lower the share that any method can help.\n3. Compare saved replies with the current method.\n4. Compare an assistant with saved replies. Do not compare it only with the current method.\n5. Do not count the assistant's response time as time saved.\n\n## Decision\n\n${ceilingRule ? `- ${ceilingRule}\n` : ''}- ${spendTest}\n- If saved replies are as good, keep them and stop.\n- If lookup takes most of the time, work on the lookup first.\n`,
      'method-comparison.csv': ['# One row per message. Put only an internal case number here. No customer details.', 'case_number,method (current / saved reply / assistant),eligible (yes / no),lookup_minutes,writing_minutes,review_minutes,correction_minutes,exception (reason),total_active_minutes,correct (yes / no),rework (yes / no),notes', ...Array.from({ length: 10 }, () => ',,,,,,,,,,,'), ''].join('\n'),
      'ai-vendor-questions.md': `# Questions for the vendor or account administrator\n\nAsk for a written answer. A sales statement is not proof of an account setting.\n\n${questions.map((item, index) => `${index + 1}. ${item}\n   Answer: ________\n   Source or screenshot: ________`).join('\n')}\n`,
      ...(usable ? {
        'saved-replies.md': `# Saved replies\n\nThe workflow owner approves the wording first. A person sends every reply.\n\n${drafts.map((row) => `## ${row.status}\n\n${savedReply(row.wording)}\n\nApproved by: ________\n`).join('\n')}\n## Do not use a saved reply\n\nA person handles the message if any of these is true:\n\n${checkbox([...blockedChecks(system).map((item) => `Check result: ${item}`), ...system.wording.filter((row) => row.action === 'person').map((row) => `Status: ${row.status}`), ...(system.record_states ? system.record_states.states.map((item) => `Record state only: ${item}`) : []), 'The message asks for anything else, such as a date, a guarantee, or a change'])}\n`,
        'ai-draft-example.md': `# Synthetic examples\n\nThese cases are invented. The outputs were written from the rules, and no model was run.\n\n${shown.map((item) => `## ${item.title}\n\nInput:\n\n${caseText(system, item.input)}\n\nExpected output:\n\n${item.output}\n`).join('\n')}`,
        'ai-draft-test-cases.csv': caseCsv(system, cases),
        'ai-approved-wording.md': `# Approved wording\n\nEdit this wording, then sign it off before the first test.\n\n${system.wording.map((row) => `## ${row.status}\n\n- Wording: ${row.wording}\n- Who answers: ${row.action === 'draft' ? 'saved reply or assistant draft, a person sends' : 'a person'}\n- Approved by: ________\n`).join('\n')}`,
      } : {}),
      ...(first ? {
        'ai-account-check.md': `# Assistant account check\n\nDo this only after the saved-reply test, if the owner wants to test an assistant.\n\nInvestigate first: ${accountLine}\n\nRestrictions: ${qualification.investigation.restrictions.join('; ').toLowerCase()}.\n\n## Settings\n\n${checkbox(first.setup.map((step) => step.text))}\n${region ? `\n## ${region} residency\n\nEvery line needs a written answer before live data is used.\n\n${checkbox(first.dimensions.residency.requirements.map((item) => `${item.label}: ${REQUIREMENT[item.status].toLowerCase()} in published pages. Written answer: ________`))}\n` : ''}${supported.filter((item) => item !== first).map((item) => `\n## If you test ${item.product} instead\n\nThis is a new vendor. ${costText(item)} Not a quote. The owner must approve any purchase.\n\n${checkbox(item.setup.map((step) => step.text))}\n`).join('')}`,
      } : {}),
    },
  };
  record.methodology.assistant_cohort = { retrieved: cohort.retrieval.date, claims_cited: evidence.length, model_called: false };
  delete record.phase_7e;
  record.phase_7g = { hypothesis_only: true, tested_on_account: false, preferred_design: design.id, preferred_assistant: qualification.preferred_id, investigate_assistant: qualification.investigate_id, first_method: usable ? 'saved_replies' : 'current_process' };
  return record;
}

// Holds only what this packet cites.
function evidenceArchive(record, cohort, systems, failures = []) {
  const cited = new Set(record.evidence_and_unresolved.sources.map((item) => item.url));
  const sources = [...cohort.sources, ...systems.sources].filter((source) => cited.has(source.url));
  return {
    schema_version: 1,
    company_name: record.company_name,
    note: 'Sources cited by this packet. Passages are the parts of each page around the quoted text. The hash covers the full retrieved page text.',
    sources,
    playbook_sources: record.evidence_and_unresolved.sources.filter((item) => !sources.some((source) => source.url === item.url)),
    failed_retrievals: failures,
  };
}

module.exports = { applyAssistantIntelligence, evidenceArchive };
