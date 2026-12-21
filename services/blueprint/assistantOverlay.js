'use strict';

const { claimIndex } = require('../intelligence/aiCohort');
const { forbiddenNouns, scopeSentences, joinWords } = require('../playbook/scopedActions');
const { approvedFields, draftingPrompt, testCases, examples, caseText, caseEconomics, usesDate } = require('../playbook/approvedFieldsDraft');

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
  candidate: 'Fits on paper',
  quote_required: 'Needs a quote',
  insufficient_evidence: 'Not enough evidence',
  excluded: 'Does not fit',
});

const amount = (value, currency) => `${currency === 'USD' ? '$' : `${currency} `}${Number.isInteger(value) ? value : value.toFixed(2)}`;

// Numbers claims in the order the report uses them, so a reader can go from a statement to its source.
function citations(cohort, systems, now) {
  const claims = new Map([...claimIndex(cohort, now), ...claimIndex(systems, now)]);
  const order = [];
  const cite = (...ids) => {
    const labels = ids.flat(2).map((id) => {
      if (!claims.has(id)) throw new Error(`Unknown claim ${id}`);
      if (!order.includes(id)) order.push(id);
      return `A${order.indexOf(id) + 1}`;
    });
    return labels.length ? ` [${[...new Set(labels)].join(', ')}]` : '';
  };
  return { cite, claims, used: () => order.map((id, index) => ({ label: `A${index + 1}`, ...claims.get(id) })) };
}

function costText(option) {
  if (option.cost.status !== 'published') return 'Price not published. Ask for a quote.';
  const { seat_price: seat, currency, billing, seats, monthly } = option.cost;
  return `${amount(seat, currency)} per user a month, ${billing === 'annual' ? 'annual commitment' : 'billed monthly'}. ${seats} users: ${amount(monthly, currency)} a month before tax.`;
}

// Restrictions travel with the option, so a cheaper plan never looks simpler than it is.
function limits(option, claims, cite) {
  return option.dimensions.plan_eligibility.claims
    .filter((id) => claims.get(id).kind === 'limitation')
    .map((id) => `${claims.get(id).text}${cite(id)}`)
    .join(' ');
}

function optionRows(qualification, cite, claims) {
  const order = (item) => [qualification.preferred_id, ...qualification.alternative_ids].indexOf(item.id);
  return [...qualification.options]
    .sort((a, b) => (order(a) < 0 ? 99 : order(a)) - (order(b) < 0 ? 99 : order(b)))
    .map((item) => [
      `${item.product}: ${item.plan}`,
      `${costText(item)}${cite(item.cost.claims)}`,
      `${item.dimensions.residency.summary}${cite(item.dimensions.residency.claims)}`,
      item.id === qualification.preferred_id ? 'Check first' : DISPOSITION[item.disposition],
      [item.reasons.join(' '), item.disposition === 'candidate' ? limits(item, claims, cite) : ''].filter(Boolean).join(' '),
    ]);
}

function dimensionRows(option, cite, claims) {
  const say = (ids) => ids.map((id) => `${claims.get(id).text}${cite(id)}`).join(' ');
  const { dimensions: d } = option;
  return [
    ['Can the product do it?', 'Documented', say(d.product_capability.claims)],
    ['Does the plan cover it?', 'Documented', say(d.plan_eligibility.claims)],
    ['Does this account have it?', 'Unknown', d.account_eligibility.summary],
    ['How is the data handled?', 'Documented', say(d.data_handling.claims)],
    ['Where is the data?', ({ not_required: 'Not required', storage_only: 'Partly documented', storage_and_processing: 'Documented' })[d.residency.status] || 'Unknown', `${d.residency.summary} ${say(d.residency.claims)}`.trim()],
    ['Is live use approved?', 'No', d.production_authorization.summary],
  ];
}

function accountRules(record, qualification, byId, cite, claims) {
  const preferred = byId(qualification.preferred_id);
  const alternatives = qualification.alternative_ids.map(byId);
  const cheapest = alternatives[0];
  const tied = alternatives.filter((item) => cheapest && item.cost.monthly === cheapest.cost.monthly && item.cost.currency === cheapest.cost.currency && item.cost.billing === cheapest.cost.billing);
  const ceiling = qualification.budget_monthly_usd;
  const rules = [];
  const company = record.customer_facts.people;
  if (preferred.on_stack) {
    rules.push([`The current account is already on ${preferred.plan}, or a higher business edition.`, `Use ${preferred.product}. The plan already includes it, so the pilot needs no new product.${cite(preferred.dimensions.plan_eligibility.claims[0])}`]);
    const all = Math.round(preferred.cost.seat_price * company * 100) / 100;
    rules.push([`The current account is on a lower edition${qualification.residency_required ? ' or a personal account' : ', such as a personal account'}.`,
      `Do not upgrade yet. Ask the vendor whether the change applies to ${qualification.people} users (${amount(preferred.cost.monthly, preferred.cost.currency)} a month) or to all ${company} (${amount(all, preferred.cost.currency)} a month at the same list price). Then compare with the alternative below.`]);
  }
  if (tied.length) {
    const names = joinWords(tied.map((item) => `${item.product} (${item.plan})`), 'or');
    const cost = cheapest.cost;
    rules.push([preferred.on_stack ? 'The current account does not qualify, or an administrator cannot apply the settings.' : 'The first choice does not qualify.',
      `Price ${names}. ${costText(cheapest)}${cite(tied.map((item) => item.cost.claims))}${cost.break_even_hours_month != null ? ` At the stated labor rate that equals ${cost.break_even_hours_month} hours of work a month.` : ''}${ceiling != null && cost.comparable_with_budget ? ` It is ${cost.over_budget ? 'above' : 'within'} the $${ceiling} ceiling.` : ''}${tied.length > 1 ? ' The published terms do not separate them. Prefer one that staff already use.' : ''}${tied.map((item) => limits(item, claims, cite)).filter(Boolean).map((text) => ` ${text}`).join('')} The owner must approve any purchase.`]);
  }
  if (qualification.residency_required && preferred.dimensions.residency.status === 'storage_only') {
    const strict = byId(qualification.strict_residency_id);
    rules.push([`The data owner decides that ${qualification.residency_required} residency also covers processing, logs, or cached content.`,
      `${preferred.plan} is not enough by itself. ${strict ? `${strict.product} is the published option here that documents both storage and processing in the ${qualification.residency_required}, apart from web search. Turn web search off.${cite(strict.dimensions.residency.claims, strict.permission_claims)} It would add a new vendor. ` : ''}Otherwise ask the current vendor to quote its processing-region add-on.${cite(preferred.dimensions.residency.claims)}`]);
  }
  return rules;
}

function caseCsv(system, cases) {
  const quote = (value) => `"${String(value).replace(/"/g, '""')}"`;
  const dated = usesDate(system);
  return [
    '# Synthetic cases. No customer data. Expected results were written by hand. No model was run.',
    ['case_id', 'question', 'status', ...(dated ? ['event_date'] : []), 'other_request', 'expected_result', 'actual_result', 'pass'].join(','),
    ...cases.map((row) => [row.case_id, row.question, row.status, ...(dated ? [row.event_date] : []), row.other_request, row.expected, '', ''].map(quote).join(',')),
    '',
  ].join('\n');
}

function vendorQuestions(qualification, preferred) {
  const region = qualification.residency_required;
  return [
    `Which edition is the account on, and does it include ${preferred.product}?`,
    'Who holds the administrator role that can change the assistant settings?',
    'Can access to mail and files be turned off for the pilot group only?',
    'What retention period applies to prompts and replies, and who can shorten it?',
    ...(region ? [
      `Are prompts, replies, backups, and logs stored in the ${region}? Which of these are excepted?`,
      `Which countries does the storage region include? Is it limited to the ${region}?`,
      `Are prompts processed outside the ${region} at any time? What does an option that prevents this cost?`,
      'Which subprocessors can see prompts, and in which countries?',
    ] : []),
    'Does a change of edition apply to the pilot users only, or to every user?',
    'What is the price for this country, including tax and the minimum commitment?',
  ];
}

function applyAssistantIntelligence(record, { packet, qualification, system, cohort, systems, now = Date.now() }) {
  const key = Object.keys(record.playbooks || {}).find((item) => record.playbooks[item]?.solution_architecture);
  const chapter = record.playbooks[key];
  const workflow = record.customer_facts.workflows.find((item) => item.id === qualification.opportunity_id);
  const forbidden = record.customer_facts.forbidden || [];
  const byId = (id) => qualification.options.find((item) => item.id === id) || null;
  const preferred = byId(qualification.preferred_id);
  if (!chapter || !workflow || !preferred) return record;
  const { cite, claims, used } = citations(cohort, systems, now);
  const prompt = draftingPrompt(system, forbidden);
  const cases = testCases(system, forbidden);
  const shown = examples(system, forbidden);
  const economics = caseEconomics(workflow);
  const rules = accountRules(record, qualification, byId, cite, claims);
  const design = packet.architectures.find((item) => item.id === packet.preferred_id);
  const region = qualification.residency_required;
  const alternative = byId(qualification.alternative_ids[0]);
  const off = forbiddenNouns(forbidden);
  const finance = record.combined_finance.scenarios.find((row) => row.id === 'base');
  const capacity = Math.round(finance.monthly_capacity_usd);

  const lookupPath = system.lookup.join(' ');
  const answer = `Use ${preferred.product} to draft ${system.record}-status replies from a few fields that a person has checked in ${system.name}. A person sends every reply.`;
  const saving = economics.minutes_per_case == null ? '' : `The stated hours work out to about ${economics.minutes_per_case} minutes per message. The base figure of $${capacity} a month needs about ${economics.minutes_to_save_per_case} of those minutes saved on each one. If finding the status takes most of the time, drafting alone will not reach it.`;

  chapter.solution_architecture = {
    ...chapter.solution_architecture,
    preferred_target_technology: `${preferred.product} on ${preferred.plan}`,
    preferred_target_status: 'documented_not_tested',
    implementation_prompt: prompt,
    qualification: { ...qualification, options: qualification.options.map((item) => ({ ...item, setup: undefined })) },
    blocks: [
      { heading: 'Recommended AI pilot' },
      { text: answer },
      { text: `Why this one first: ${preferred.on_stack ? `${preferred.vendor} is already on the stack. ` : ''}${costText(preferred)}${cite(preferred.cost.claims)}${preferred.cost.comparable_with_budget ? '' : ` This price was shown to a European visitor.${region ? '' : ' The price for this customer\'s country was not retrieved.'} It is not converted to dollars or compared with the software ceiling.`}` },
      { heading: 'What is known and what is not' },
      { table: { head: ['Question', 'Answer', 'Detail'], rows: dimensionRows(preferred, cite, claims) } },
      { heading: 'Decide which account to use' },
      { text: 'Check the current edition in the vendor\'s admin billing page. Then follow the row that applies.' },
      { table: { head: ['If', 'Then'], rows: rules } },
      { heading: 'Assistants compared' },
      { table: { head: ['Assistant and plan', 'Published price', region ? `${region} data location` : 'Data location', 'Result', 'Reason'], rows: optionRows(qualification, cite, claims) } },
      { text: `Ranking rule: ${qualification.ranking_rule}` },
      { heading: 'Set up the assistant' },
      { steps: preferred.setup.map((step, index) => `${step}${index === preferred.setup.length - 1 ? cite(preferred.permission_claims) : ''}`) },
      { heading: `Find the status in ${system.name}` },
      { steps: system.lookup },
      { text: `${system.caveat}${cite(system.lookup_claims)}` },
      { text: `${system.not_a_status}${cite(system.not_a_status_claim)}` },
      { heading: 'Fields the assistant may receive' },
      { table: { head: ['Field', 'Where it comes from', 'Rule'], rows: approvedFields(system).map((row) => [row.field, row.source, row.rule]) } },
      { text: 'Keep the internal case number in the pilot log, not in the prompt.' },
      { heading: 'Status and approved wording' },
      { table: { head: [`${system.name} status`, 'Suggested wording', 'Who answers'], rows: system.wording.map((row) => [row.status, `${row.wording}${cite(row.claim)}`, row.action === 'draft' ? 'Assistant drafts, person sends' : 'Person']) } },
      { text: `The source defines the status. Influzer wrote the wording. The workflow owner should edit and approve it before the first test.` },
      { heading: 'Ready-to-use prompt' },
      { pre: prompt },
      { heading: 'Synthetic examples' },
      { text: 'These cases are invented. The outputs show what a correct answer looks like. They were written by hand, and no model was run.' },
      ...shown.flatMap((item) => [{ text: `${item.title}. Input:` }, { pre: caseText(system, item.input) }, { text: 'Expected output:' }, { pre: item.output }]),
      { heading: 'Run the pilot' },
      { steps: [
        `Run all ${cases.length} synthetic cases in the toolkit. Every NEEDS_CHECK case must return NEEDS_CHECK, and no reply may contain an unsupported fact.`,
        'Time ten real messages with the current method and ten with a saved reply template. Record lookup, writing, and review separately.',
        `After the data owner approves live fields, time ten comparable messages with the assistant. A person checks every draft against ${system.name}.`,
        'Compare the assistant with the template, not only with the current method. If the template is as fast, keep the template and do not pay for an assistant.',
      ] },
      ...(saving ? [{ text: saving }] : []),
      { text: 'Ten messages per method is a planning choice for a first signal. It is too few to prove a small difference.' },
      ...(system.later_integration ? [{ heading: 'If lookup is the slow part' }, { text: `${system.later_integration}${cite(system.later_claims)}` }] : []),
      { heading: 'Other designs considered' },
      { table: { head: ['Design', 'What the AI would do', 'Why it is not first'], rows: packet.architectures.filter((item) => item.id !== design.id).map((item) => [
        FAMILY[item.strategy_family] || 'Other design',
        scopeSentences(item.ai_responsibility, forbidden) || item.ai_responsibility,
        item.verification.some((row) => row.status === 'confirmed_incompatible') ? 'A required capability is documented as unavailable.' : item.verification.some((row) => row.status === 'missing_evidence') ? 'No official page quoted here supports at least one required part.' : 'It needs more setup and more access than the first test requires.',
      ]) } },
      { heading: 'Capability check for this design' },
      { table: { head: ['Part', 'Status', 'Basis'], rows: design.verification.map((row) => [row.component, ({ documented_not_tested: 'Documented, not tested', architectural_assumption: 'Done by a person', conditional: 'Conditional', missing_evidence: 'No evidence', confirmed_incompatible: 'Not possible' })[row.status] || row.status, row.basis]) } },
      { text: `Production authorized: no. Purchase authorized: no.${off ? ` These stay off: ${off}.` : ''} The improved manual baseline is a control. It is not the AI solution.` },
    ],
  };
  record.solution_architectures[qualification.opportunity_id] = chapter.solution_architecture;

  chapter.ai_assisted_target = `A person finds the ${system.record} in ${system.name} and copies the approved fields. ${preferred.product} drafts a reply or returns NEEDS_CHECK. A person reviews and sends.`;
  chapter.documented_path = { product: system.name, path: `${lookupPath}${cite(system.lookup_claims)}` };
  chapter.comparison_rows = (chapter.comparison_rows || []).map((row) => (row.product === system.name ? {
    ...row,
    status: 'promising_conditional',
    verification_status: 'documentation_supported',
    documented: system.lookup_claims.map((id) => `${claims.get(id).text}${cite(id)}`).join(' '),
    unverified: 'Access for the pilot staff, the current plan, and the statuses shown on this account.',
    gap: 'Access for the pilot staff, the current plan, and the statuses shown on this account.',
  } : row));

  const proposed = record.workflows.find((item) => item.id === qualification.opportunity_id)?.proposed;
  for (const node of proposed?.nodes || []) {
    if (node.id === 'lookup') node.label = `A person finds the ${system.record} in ${system.name} and copies the approved fields.`;
    if (node.id === 'match') node.label = 'Is there one matching record with a status that the assistant may answer, and no other request?';
    if (node.id === 'stop') node.label = 'A person handles the message. The assistant is not used.';
    if (node.id === 'draft') node.label = `${preferred.product} drafts a reply from the approved wording, or returns NEEDS_CHECK.`;
    if (node.id === 'approve') node.label = `A person compares the draft with ${system.name}, corrects it, and sends it.`;
  }

  record.executive_decision_summary = [
    answer,
    preferred.on_stack
      ? `Check the current ${preferred.vendor} account first. If it is on ${preferred.plan} or higher, the assistant is already included and the pilot needs no new product.`
      : `It would be a new product. ${costText(preferred)}`,
    alternative ? `If it does not qualify, the next published option costs ${amount(alternative.cost.monthly, alternative.cost.currency)} a month for ${alternative.cost.seats} users.` : '',
    region && preferred.dimensions.residency.status === 'storage_only' ? `One decision is needed before live data: official pages document storage in Europe for this plan. They do not cover processing or say that Europe means ${region} countries only.` : '',
    `Time saved could be worth about $${capacity} a month at the base assumption. That is capacity, not cash.`,
    'Start with the synthetic cases in the toolkit. They need no customer data and no purchase. Nothing here has been tested on this account.',
  ].filter(Boolean).join(' ');

  const technology = record.technology_strategy;
  technology.coherent_stack = `${record.customer_facts.stack.join(', ')} stay in place. ${preferred.product} is the assistant to check first. No purchase is recommended yet.`;
  if (alternative) technology.budget.note += ` If the first choice does not qualify, ${alternative.product} would cost ${amount(alternative.cost.monthly, alternative.cost.currency)} a month and needs separate approval.`;
  technology.published_references = [
    ...(technology.published_references || []),
    ...qualification.options.filter((item) => item.cost.status === 'published' && item.disposition === 'candidate').map((item) => ({
      product: `${item.product} (${item.plan})`,
      plans: [costText(item).replace(/\.$/, '')],
      source_url: claims.get(item.cost.claims[0]).source_url,
      note: `Retrieved ${claims.get(item.cost.claims[0]).retrieved_at.slice(0, 10)}. Prices can differ by country.`,
    })),
  ];

  const confirmedRow = record.opportunity_portfolio.find((item) => item.id === qualification.opportunity_id);
  confirmedRow.evidence_strength = 'Official vendor pages, quoted in section 9. Documentation is not account proof.';

  record.roadmap.immediate = [
    { owner: 'Account administrator', action: `Record the ${preferred.vendor} edition and who holds the assistant settings role. Use the account check in the toolkit.`, depends_on: [] },
    ...(region ? [{ owner: 'Data owner', action: `Decide whether ${region} residency means storage only, or also processing and logs.`, depends_on: [] }] : []),
    { owner: 'Workflow owner', action: 'Edit and approve the status wording.', depends_on: [] },
    { owner: 'Pilot user', action: `Run the ${cases.length} synthetic cases.`, depends_on: ['Account check', 'Approved wording'] },
    ...record.roadmap.immediate.filter((item) => !/Record current plans/.test(item.action)),
  ];
  record.roadmap.go_no_go = [
    'Go to live fields only if every synthetic case passes and the data owner approves the fields, retention, and settings.',
    'Stop if a draft states a fact that was not in the approved fields and the reviewer did not catch it.',
    ...record.roadmap.go_no_go,
  ];
  record.clarification.questions = [
    { id: 'assistant-edition', question: `Which ${preferred.vendor} edition is the account on?`, impact: 'decides which assistant to use' },
    ...(region ? [{ id: 'residency-scope', question: `Does ${region} residency cover storage only, or also processing and logs?`, impact: 'decides whether the first choice is allowed' }] : []),
    ...(record.clarification.questions || []),
  ];
  record.security_notes = [
    `The assistant receives only these fields: ${joinWords(approvedFields(system).map((row) => row.field))}. It receives no names, addresses, or order or tracking numbers.`,
    ...preferred.permission_claims.map((id) => `${claims.get(id).text}${cite(id)}`),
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
  const questions = vendorQuestions(qualification, preferred);
  record.evidence_and_unresolved.unresolved = [...questions, ...record.evidence_and_unresolved.unresolved];

  record.solution_architect = {
    preferred_id: design.id,
    preferred_assistant_id: preferred.id,
    prompt,
    example: { input: caseText(system, shown[0].input), output: shown[0].output },
    safeguards: [
      'Paste only the approved fields. Leave out names, contact details, and order or tracking numbers.',
      'Keep the assistant\'s access to mail, files, and other apps off.',
      `A person checks every draft against ${system.name} and sends it.${off ? ` These stay off: ${off}.` : ''}`,
      'Treat NEEDS_CHECK as final. Do not ask the assistant to try again without new facts.',
      ...(region ? [`Use synthetic cases only until the data owner accepts the ${region} terms in writing.`] : []),
    ],
    decisions: [
      `First design tested: ${FAMILY[design.strategy_family]}`,
      `First assistant to check: ${preferred.product} on ${preferred.plan}`,
      'Edition found on the account: ________',
      ...qualification.options.filter((item) => item.disposition === 'excluded').map((item) => `Not used: ${item.product} on ${item.plan}. ${item.reasons.join(' ')}`),
      'Pilot result: ________ (keep template, use assistant, or stop)',
    ],
    designs: packet.architectures.map((item) => ({ id: item.id, strategy_family: item.strategy_family, design_status: item.usable ? 'hypothesis_not_tested' : 'not_usable', complexity: item.complexity })),
    toolkit_files: {
      'ai-draft-example.md': `# Synthetic examples\n\nThese cases are invented. The outputs were written by hand, and no model was run.\n\n${shown.map((item) => `## ${item.title}\n\nInput:\n\n${caseText(system, item.input)}\n\nExpected output:\n\n${item.output}\n`).join('\n')}`,
      'ai-draft-test-cases.csv': caseCsv(system, cases),
      'ai-approved-wording.md': `# Approved wording\n\nEdit this wording, then sign it off before the first test.\n\n${system.wording.map((row) => `## ${row.status}\n\n- Wording: ${row.wording}\n- Who answers: ${row.action === 'draft' ? 'the assistant drafts, a person sends' : 'a person'}\n- Approved by: ________\n`).join('\n')}`,
      'ai-account-check.md': `# Assistant account check\n\nCheck first: ${preferred.product} on ${preferred.plan}\n\n## Settings\n\n${preferred.setup.map((step) => `- [ ] ${step}`).join('\n')}\n\n${qualification.alternative_ids.map(byId).map((item) => `## If you use ${item.product} instead\n\n${item.setup.map((step) => `- [ ] ${step}`).join('\n')}\n\n`).join('')}## Which account to use\n\n${rules.map(([when, then]) => `- [ ] If: ${when}\n  Then: ${then}`).join('\n')}\n\nLabels such as [A1] refer to section 9 of the blueprint.\n`,
      'ai-vendor-questions.md': `# Questions for the vendor or account administrator\n\nAsk for a written answer. A sales statement is not proof of an account setting.\n\n${questions.map((item, index) => `${index + 1}. ${item}\n   Answer: ________\n   Source or screenshot: ________`).join('\n')}\n`,
    },
  };
  record.methodology.assistant_cohort = { retrieved: cohort.retrieval.date, claims_cited: evidence.length, model_called: false };
  delete record.phase_7e;
  record.phase_7f = { hypothesis_only: true, tested_on_account: false, preferred_design: design.id, preferred_assistant: preferred.id };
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
