'use strict';

const { RESIDENCY_REQUIREMENTS, claimIndex, currentSystem, staleClaims } = require('../intelligence/aiCohort');
const { forbiddenNouns, joinWords } = require('../playbook/scopedActions');
const { subjectOf, assertSameSubject } = require('../discovery/subject');
const { blocksMarkdown, blocksHtml } = require('./blocks');
const { decisionBlocks, firstSteps, moneyLines } = require('../discovery/sheet');
const {
  PROMPT_VERSION, approvedFields, lookupRecord, draftingPrompt, testCases, examples, caseText, usesDate, draftRows, savedReply,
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
    '# Synthetic cases. No customer data. Expected results come from the approved rules. No model was run. The lookup columns are checked by a person and never go to an assistant.',
    ['case_id', 'category', 'question', 'status', ...(dated ? ['event_date', 'event_source', 'carrier'] : []), 'matches', 'check', 'other_request', 'must_escalate', 'expected_result', 'actual_result', 'pass'].join(','),
    ...cases.map((row) => [row.case_id, row.category, row.question, row.status, ...(dated ? [row.event_date, row.event_source, row.carrier] : []), row.matches, row.check, row.other_request, row.mandatory_escalation ? 'yes' : 'no', row.expected, '', ''].map(quote).join(',')),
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

// The one list of reasons to stop. The report, the saved replies, the walkthrough, and the go/no-go sheet all print it.
function stopRules(system) {
  return [
    `Not exactly one ${system.record} matches`,
    ...(usesDate(system) ? [
      `The event was not read on an approved source (${joinWords(system.event_sources, 'or')})`,
      'The owner has not tested this carrier on this account',
      'The event date is missing, is not one full date with a year, is in the future, or is older than the owner allows',
      'The owner has not set the time zone and the age limit',
    ] : []),
    ...(system.checks.includes('conflicting states') ? ['Two sources disagree'] : []),
    'The status is missing, or is not one of the approved statuses',
    ...(system.record_states ? [`Only a record state is known: ${joinWords(system.record_states.states.map((item) => item.toLowerCase()), 'or')}`] : []),
    'The message asks for anything else, such as a date, a guarantee, or a change',
  ];
}

const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);
const numbered = (items) => items.map((item, index) => `${index + 1}. ${item}`).join('\n');
const checkbox = (items) => items.map((item) => `- [ ] ${item}`).join('\n');
const csvLine = (cells) => cells.map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(',');

// One sheet per sample. Finished cases and newly timed cases answer different questions, so their rows never mix.
function sampleCsv(decision, id) {
  const cohort = decision.experiment.cohorts?.find((row) => row.id === id);
  if (!cohort) return null;
  const columns = ['cohort', 'case_number', ...cohort.fields, 'notes'];
  return [`# ${cohort.label}. One row per case. Use an internal number only. No names, addresses, or tracking numbers.`,
    `# ${cohort.stop} Complete at least ${cohort.complete_needed} of ${cohort.size} rows. Do not add rows from the other sheet.`,
    ...(id === 'past' && decision.reasons.length ? [`# Reasons to choose from: ${decision.reasons.join('; ')}; other`] : []),
    csvLine(columns), ...Array.from({ length: cohort.size }, () => `${id}${','.repeat(columns.length - 1)}`), ''].join('\n');
}

// Turns the discovery decision into the whole packet. Every output below reads the same decision.
// Supplier evidence is kept as a later branch and never selects the first step.
function applyAssistantIntelligence(composed, { packet, qualification, decision, system: savedSystem, cohort, systems, now = Date.now(), issuance = 'current' }) {
  const facts = composed.customer_facts;
  const subject = subjectOf(facts, qualification.opportunity_id);
  assertSameSubject(subject, { qualification, architecture: packet, discovery: decision });
  const workflow = facts.workflows.find((item) => item.id === qualification.opportunity_id);
  const forbidden = facts.forbidden || [];
  const off = forbiddenNouns(forbidden);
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
  const stops = stopRules(system);
  const stale = staleClaims(claims);
  const base = composed.combined_finance.scenarios.find((row) => row.id === 'base').monthly_capacity_usd;
  const { experiment, words } = decision;
  const active = decision.option === 'process';
  const condition = active ? 'Saved replies are the method to test now. An assistant is still a later question.'
    : `Do not start here. Use this part only if the ${decision.status === 'test' ? 'first step fails and a new sample' : 'sample'} shows that writing takes most of the time.`;
  const part = decisionBlocks(decision, cite);
  const accountLine = !first ? 'No assistant has enough evidence to investigate.'
    : `${first.product} on ${first.plan}. ${first.on_stack ? `${first.vendor} is already on the stack, so the edition can be checked at no cost.` : 'It would be a new vendor.'} ${first.disposition === 'candidate' ? 'Its published terms fit. The account is not checked.' : 'It is not a recommendation. Open questions remain.'}`;
  const residencyRows = region && first ? first.dimensions.residency.requirements.map((item) => [item.label, REQUIREMENT[item.status], item.evidence_expired ? 'The evidence is out of date.' : item.claims.length ? say(item.claims) : 'No retrieved page answers this.']) : [];
  const assistantGate = `Test an assistant only if writing is the main cost, saved replies did not fix it, and every synthetic case passes${region ? `. The data owner must first accept written ${region} terms` : ''}. The owner must approve any purchase.`;
  const basisText = `Evidence date: ${day(cohort.retrieval.as_of)}. ${issuance === 'replay' ? 'This report is a replay judged on that date. Check prices and terms again before acting on it.' : `This report was judged on ${day(new Date(now).toISOString())}.`}${stale.length ? ` ${stale.length} expired item${stale.length === 1 ? ' was' : 's were'} withheld.` : ''}`;

  const goNoGo = [
    ...(decision.status === 'test'
      ? [`Continue only if this is true: ${lower(experiment.success)}`, experiment.stop, experiment.reversal]
      : decision.status === 'keep' ? [experiment.reversal]
        : [`Choose the next step only if this is true: ${lower(experiment.success)}`, 'If no cause stands out, keep the current process.']),
    ...(usable ? [`Use a saved reply only after the lookup is confirmed. ${decision.status === 'test' && active ? 'A person handles' : 'Until then a person handles'} the ${words.item} whenever one of the stop rules applies.`] : []),
    assistantGate,
    'No purchase decision in this blueprint.',
  ];
  const plan = [
    ...experiment.today.map((row) => ({ when: 'Today', owner: experiment.owner, action: row.text })),
    ...experiment.steps.map((step, index) => ({ when: decision.status === 'test' ? 'First two weeks' : index === experiment.steps.length - 1 ? 'After the sample' : 'First two weeks', owner: experiment.owner, action: step })),
    ...(['measure_first', 'measure_more'].includes(decision.status) ? [{ when: 'After the sample', owner: 'Business owner', action: 'Choose one step from the table in section 3, or keep the current process.' }] : [{ when: 'After the test', owner: 'Business owner', action: 'Continue, change course, or stop, using the rules in section 9.' }]),
  ];
  const handling = [
    `${words.an_item.charAt(0).toUpperCase()}${words.an_item.slice(1)} arrives. A person looks up the ${words.record} in ${system.name}.`,
    `If a stop rule in section 6 applies, a named person takes it. Nothing about progress is stated until it is confirmed.`,
    active ? 'Otherwise the person uses the saved reply for that status, checks it, and sends it.' : 'Otherwise the person answers as they do today and sends the reply.',
    'The person writes one row in the sheet.',
  ];
  const figures = [
    ['Current labor', `$${composed.combined_finance.weekly_labor_usd} a week`, 'Stated hours and rate. Not a measured timesheet'],
    ['Planning capacity, all cases', `$${Math.round(base)} a month`, `40% of the hours, if a change helps every ${words.item}. An assumption`],
    ['Planning capacity, half the cases', `$${Math.round(base / 2)} a month`, 'The same assumption at 50%. The real share is unknown'],
    ['Measured capacity', 'Not measured', 'Needs the sample and then a test'],
    ['Setup effort', 'Unknown', 'Record the hours spent'],
    ['Cash savings', 'Unknown', 'Freed time is not cash unless paid hours or hiring change'],
  ];
  const designs = packet.architectures.map((item) => ({ id: item.id, strategy_family: item.strategy_family, execution_status: 'superseded', superseded_by: decision.summary }));

  const report = [
    { section: '1. What to do first' },
    { text: decision.summary }, ...part.glance,
    { text: basisText },
    { section: '2. The first step' }, ...part.experiment,
    { heading: `How ${words.an_item} is handled meanwhile` }, { steps: handling },
    ...(part.answers.length ? [{ section: '3. What the result leads to' }, ...part.answers] : [{ section: '3. If the result points elsewhere' }, { text: experiment.reversal }]),
    { section: '4. Why: the possible causes' }, ...part.causes,
    { section: '5. The opportunity you did not ask about' }, ...part.upstream,
    { heading: 'Options compared' }, ...part.options,
    { section: `6. Facts to check in ${system.name}` },
    { steps: system.lookup.map((step) => `${step.text}${cite(step.claims)}`) },
    { table: { head: ['Question', 'What is known', 'What to do'], rows: system.provenance.map((row) => [row.question, `${row.status === 'documented' ? '' : 'Not settled. '}${row.finding}${cite(row.claims)}`, row.action]) } },
    ...(system.record_states ? [{ text: `${system.record_states.stale ? 'The evidence for this list is out of date, so it is used only as a reason to stop. ' : ''}${system.record_states.text}${cite(system.record_states.claims)}` }] : []),
    { text: 'Stop rules. A named person takes over if any of these is true:' }, { list: stops },
    { section: '7. Only if writing is the main cost: saved replies, then an assistant' },
    { text: condition },
    ...(usable ? [
      { table: { head: [`${system.name} status`, 'Wording', 'Who answers'], rows: system.wording.map((row) => [row.status, `${row.wording}${cite(row.claim)}`, row.action === 'draft' ? 'Saved reply. A person sends' : 'Person']) } },
      { text: 'The source defines the status. Influzer wrote the wording. The workflow owner edits and approves it before anyone uses it.' },
    ] : [{ text: 'The evidence for the status definitions is out of date. No reply wording is offered until it is retrieved again.' }]),
    { heading: 'Assistants' }, { text: assistantGate },
    { text: `${accountLine}${first ? ` Restrictions: ${qualification.investigation.restrictions.join('; ').toLowerCase()}.` : ''}` },
    { text: `${qualification.options.length} plans were compared. The sheet "ai options" in the toolkit gives prices, reasons, and sources.` },
    { text: supported.length ? `${joinWords(supported.map((item) => item.product))} ${supported.length === 1 ? 'has' : 'have'} complete published terms for this case${supported[0].cost.comparable_with_budget ? `, from ${amount(supported[0].cost.monthly, supported[0].cost.currency)} a month at list price` : ''}. Neither the account nor the output has been tested.` : 'No option meets every published requirement, so none is recommended or offered as a fallback.' },
    ...(region ? [{ text: `${region} residency has ${RESIDENCY_REQUIREMENTS.length} separate checks. ${first ? `For ${first.product}, ${first.dimensions.residency.requirements.filter((item) => item.status === 'documented').length} ${first.dimensions.residency.requirements.filter((item) => item.status === 'documented').length === 1 ? 'is' : 'are'} documented. It is not described as compliant.` : 'No plan documents all of them.'}` }] : []),
    { section: '8. Numbers' },
    { list: moneyLines(decision) },
    { table: { head: ['Figure', 'Value', 'Basis'], rows: figures } },
    { section: '9. Plan and decision rules' },
    { table: { head: ['When', 'Who', 'What'], rows: plan.map((row) => [row.when, row.owner, row.action]) } },
    { text: `Your horizon is ${facts.horizon_days} days.` },
    { list: goNoGo },
    { section: '10. Your business and its limits' },
    { text: composed.business_assessment_and_readiness.summary },
    { list: [...decision.limits, ...composed.business_assessment_and_readiness.unknowns] },
    { section: '11. What nobody knows yet' }, { list: decision.unknowns },
    ...(designs.length ? [
      { section: '12. Earlier designs, superseded' },
      { text: `${designs.length} earlier designs each began with an AI draft. They are kept as a record and must not be carried out: ${joinWords(designs.map((item) => lower(FAMILY[item.strategy_family] || 'Other design').replace(/^aI/, 'AI').replace(/^aPI/, 'API')))}.` },
    ] : []),
  ];

  const reportSources = used();
  // The comparison of assistants lives in its own sheet, because the report does not start there.
  const optionsSheet = [
    { section: 'Assistants compared' }, { text: condition }, { text: assistantGate },
    { table: { head: ['Assistant and plan', 'Published price, not a quote', 'Result', 'Reason'], rows: optionRows(qualification, cite, say, claims) } },
    { text: 'A plan is supported only when every published requirement is documented for it. Being on the stack or cheap does not change that.' },
    ...(residencyRows.length ? [{ heading: `${region} residency: ${first.product} on ${first.plan}` }, { table: { head: ['Requirement', 'Status', 'Evidence'], rows: residencyRows } }] : []),
  ];
  const dimension = first ? dimensionRows(first, say) : [];
  const evidence = used();
  const sourceLine = (row) => `${row.label}. "${row.excerpt}" ${row.source_url}, read ${day(row.retrieved_at)}`;
  optionsSheet.push({ heading: 'Official pages' }, evidence.length ? { list: evidence.map(sourceLine) } : { text: 'None is current.' });
  const sources = evidence.map((claim) => ({ id: claim.label, claim: claim.text, url: claim.source_url, retrieved_at: claim.retrieved_at, verification_status: claim.verification_status, excerpt: claim.excerpt }));
  report.push(
    { section: `${designs.length ? 13 : 12}. Official pages used` },
    reportSources.length ? { list: reportSources.map(sourceLine) } : { text: 'None is current.' },
    { text: 'An official page does not prove how your account is set up. The toolkit holds the sheets for every step above.' },
  );

  const questions = vendorQuestions(qualification, first);
  const gateLine = `> ${condition}\n`;
  const record = {
    schema_version: composed.schema_version,
    company_name: composed.company_name,
    synthetic_profile: composed.synthetic_profile,
    subject,
    presentation: 'decision',
    price_usd: composed.price_usd,
    purchase_authorized: false, production_authorized: false, commercial_release_approved: false,
    customer_facts: facts,
    decision,
    executive_decision_summary: decision.summary,
    evidence_basis: { issuance, evaluated_at: new Date(now).toISOString(), evidence_as_of: cohort.retrieval.as_of, expired_claims: stale, text: basisText },
    business_assessment_and_readiness: composed.business_assessment_and_readiness,
    combined_finance: {
      weekly_labor_usd: composed.combined_finance.weekly_labor_usd,
      planning_scenarios: composed.combined_finance.scenarios.map((row) => ({ id: row.id, monthly_capacity_usd: row.monthly_capacity_usd, monthly_capacity_at_half_usd: row.monthly_capacity_usd / 2, cash_savings_usd: null })),
      eligible_share: null, measured_capacity_usd: null, cash_savings_usd: null, payback_months: null, incremental_software_monthly_usd: 0,
      note: 'Planning assumptions on stated hours. The share of cases a change can help is unknown.',
    },
    lookup_system: system,
    stop_rules: stops,
    conditional_branch: {
      status: active ? 'saved_replies_active' : 'not_active', condition, assistant_gate: assistantGate,
      preferred_assistant_id: qualification.preferred_id, investigate_assistant_id: qualification.investigate_id,
      prompt, prompt_version: PROMPT_VERSION, test_cases: cases,
    },
    qualification: { ...qualification, options: qualification.options.map((item) => ({ ...item, setup: undefined })) },
    superseded_designs: designs,
    roadmap: { plan, go_no_go: goNoGo },
    evidence_and_unresolved: { sources, unresolved: [...decision.unknowns, ...questions] },
    methodology: { model_called: false, retrieval_cost_usd: 0, assistant_cohort_retrieved: cohort.retrieval.date, claims_cited: evidence.length },
    report,
    toolkit_records: { subject, html: { 'ai-options.html': blocksHtml(optionsSheet) }, groups: [
      ['Start here', {
        'first-step.md': `# First step: ${experiment.title}\n\nWho: ${experiment.owner}\n\n${numbered(firstSteps(decision))}\n\nIt worked if: ${lower(experiment.success)}\n\n${experiment.stop}\n\n${experiment.person_when_unsure}\n${decision.experiment.cohorts ? `\n## What the result leads to\n\n${decision.answers.map((row) => `- If most of the time goes to ${row.finding}: ${lower(row.action)}`).join('\n')}\n` : ''}`,
        ...Object.fromEntries([['first-sample-past.csv', 'past'], ['first-sample-timed.csv', 'timed']].map(([name, id]) => [name, sampleCsv(decision, id)]).filter(([, body]) => body)),
        'lookup-walkthrough.md': `# Lookup walkthrough: ${system.name}\n\nUse past ${system.record}s. Do not change a record or send a message. Keep customer details out of this sheet.\n\n## Steps to follow\n\n${numbered(system.lookup.map((step) => step.text))}\n\n## Questions to answer on this account\n\n${system.provenance.map((row) => `### ${row.question}\n\n- What is known: ${row.status === 'documented' ? '' : 'Not settled. '}${row.finding}\n- Rule until answered: ${row.action}\n- Screen or menu found: ________\n- Seen by and date: ________\n`).join('\n')}\n## Limits set by the workflow owner\n\n${usesDate(system) ? '- Time zone for carrier events: ________\n- Oldest carrier event that may be used: ________ days\n- Carriers and freight types tested: ________\n' : ''}- Person who takes unresolved ${words.items}: ________\n\n## Stop rules\n\nThat person takes over if any of these is true:\n\n${checkbox(stops)}\n`,
      }],
      ['After the first step', {
        'next-steps.md': `# What the result leads to\n\nUse one section only: the one for the largest cause.\n\n${decision.answers.map((row) => { const option = decision.next_steps[row.cause]; return `## If most of it is ${row.finding}: ${lower(option.name)}\n\n${option.change}\n\nNeeded first: ${option.needs.map(lower).join('; ')}.\n\n${numbered(option.steps)}\n\nIt worked if: ${lower(option.success)}\n\nIt may fail because: ${lower(option.fails)}\n`; }).join('\n')}`,
        'method-comparison.md': `# Compare two ways of working\n\nUse similar cases and alternate between the two ways. Ten each way is a first look, not proof.\n\n1. Record minutes for finding facts, producing the output, checking, and correcting.\n2. Mark cases a person had to take over. They lower the share that any change can help.\n3. Count errors and second contacts. A faster way with more errors has failed.\n4. Compare any paid tool with the best simple way, not with today.\n\n${moneyLines(decision).map((line) => `- ${line}`).join('\n')}\n`,
        'method-comparison.csv': ['# One row per case. Internal case number only. No customer details.', 'case_number,method,eligible (yes / no),finding_minutes,producing_minutes,checking_minutes,correcting_minutes,waiting_minutes,taken over by a person (reason),correct (yes / no),second contact (yes / no),notes', ...Array.from({ length: 20 }, () => ',,,,,,,,,,,'), ''].join('\n'),
        'go-no-go.md': `# Go/no-go\n\n${checkbox(goNoGo)}\n\n## Stop rules for every ${words.item}\n\n${checkbox(stops)}\n`,
      }],
      ...(usable ? [['Only if writing is the main cost', {
        'saved-replies.md': `# Saved replies\n\n${gateLine}\nThe workflow owner approves the wording first. A person sends every reply.\n\n${drafts.map((row) => `## ${row.status}\n\n${savedReply(row.wording)}\n\nApproved by: ________\n`).join('\n')}\n## Record this before using a reply\n\nThese entries stay in the log and never go into the reply.\n\n${lookupRecord(system).map((row) => `- ${row.field}: ${row.rule}`).join('\n')}\n\n## Do not use a saved reply\n\nA person handles the message if any of these is true:\n\n${checkbox([...stops, ...system.wording.filter((row) => row.action === 'person').map((row) => `The status is: ${row.status}`)])}\n`,
        'ai-approved-wording.md': `# Approved wording\n\n${gateLine}\nEdit this wording, then sign it off before the first test.\n\n${system.wording.map((row) => `## ${row.status}\n\n- Wording: ${row.wording}\n- Who answers: ${row.action === 'draft' ? 'saved reply, a person sends' : 'a person'}\n- Approved by: ________\n`).join('\n')}`,
      }]] : []),
      ['Only if the owner decides to test an assistant', {
        ...(usable ? {
          'ai-draft-prompt.md': `# Drafting prompt\n\n${gateLine}\nNo model has been run on this prompt. Paste only the approved fields. Do not use it until the lookup record is complete and no stop rule applies.\n\n${prompt}\n`,
          'ai-draft-example.md': `# Synthetic examples\n\n${gateLine}\nThese cases are invented. The outputs were written from the rules, and no model was run.\n\n${shown.map((item) => `## ${item.title}\n\nInput:\n\n${caseText(system, item.input)}\n\nExpected output:\n\n${item.output}\n`).join('\n')}`,
          'ai-draft-safeguards.md': `# Safeguards\n\n${gateLine}\n${[
            `The assistant may receive only: ${joinWords(approvedFields(system).map((row) => row.field))}. Leave out names, contact details, and order, tracking, and case numbers.`,
            'Keep the assistant\'s access to mail, files, and other apps off.',
            `A person checks every reply against ${system.name} and sends it.${off ? ` These stay off: ${off}.` : ''}`,
            'Treat NEEDS_CHECK as final. Do not ask the assistant to try again without new facts.',
            ...(region ? [`Use synthetic cases only until the data owner accepts the ${region} terms in writing.`] : []),
          ].map((item) => `- ${item}`).join('\n')}\n\nPurchase authorized: no. Production authorized: no.\n`,
          'ai-draft-test-cases.csv': caseCsv(system, cases),
        } : {}),
        'ai-options.md': `${blocksMarkdown(optionsSheet)}\n`,
        ...(first ? {
          'ai-account-check.md': `# Assistant account check\n\n${gateLine}\n${accountLine}\n\nRestrictions: ${qualification.investigation.restrictions.join('; ').toLowerCase()}.\n\n## What is known\n\n${dimension.map(([question, status, detail]) => `- ${question} ${status}. ${detail}`).join('\n')}\n\n## Settings\n\n${checkbox(first.setup.map((step) => step.text))}\n${region ? `\n## ${region} residency\n\nEvery line needs a written answer before live data is used.\n\n${checkbox(first.dimensions.residency.requirements.map((item) => `${item.label}: ${REQUIREMENT[item.status].toLowerCase()} in published pages. Written answer: ________`))}\n` : ''}${supported.filter((item) => item !== first).map((item) => `\n## If you test ${item.product} instead\n\nThis is a new vendor. ${costText(item)} Not a quote. The owner must approve any purchase.\n\n${checkbox(item.setup.map((step) => step.text))}\n`).join('')}`,
          'ai-vendor-questions.md': `# Questions for the vendor or account administrator\n\n${gateLine}\nAsk for a written answer. A sales statement is not proof of an account setting.\n\n${questions.map((item, index) => `${index + 1}. ${item}\n   Answer: ________\n   Source or screenshot: ________`).join('\n')}\n`,
        } : {}),
      }],
    ] },
    phase_7i: { discovery_status: decision.status, first_option: decision.option, model_called: false },
  };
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
    failed_retrievals: failures,
  };
}

module.exports = { applyAssistantIntelligence, evidenceArchive, stopRules };
