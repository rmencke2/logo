'use strict';

const { forbiddenActions, forbiddenNouns } = require('./scopedActions');

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function opportunityKind(record) {
  const id = String(record.opportunity_id || '');
  if (id.includes('bill') || id.includes('document')) return 'documents';
  if (id.includes('order') || id.includes('support') || id.includes('draft')) return 'support';
  if (id.includes('sales') || id.includes('note')) return 'notes';
  return 'general';
}

function needsQuote(record) {
  const options = record.commercial_decision_record?.applicable_product_options || [];
  if (options.some((item) => item.rank_class === 'quote_specialist' || item.unpublished_core_price)) return true;
  if (opportunityKind(record) !== 'documents') return false;
  const text = JSON.stringify(record.commercial_information || {}).toLowerCase();
  return /quote|unpublished|per client|minimum/.test(text);
}

function syntheticDocuments(record) {
  const company = escapeHtml(record.company_name);
  if (opportunityKind(record) === 'documents') {
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${company} synthetic pilot documents</title>
<style>body{font-family:Georgia,serif;margin:24px;color:#1c1917} .doc{border:1px solid #d6d3d1;padding:16px;margin:0 0 20px} .stamp{color:#7f1d1d;font-family:sans-serif;font-size:12px}</style>
</head><body>
<h1>${company} synthetic pilot documents</h1>
<p>These documents are synthetic fixtures for a non-production test. They are not real customer records.</p>
<section class="doc" id="SYN-BILL-001"><p class="stamp">SYNTHETIC · SYN-BILL-001 · unpaid supplier bill</p><h2>Northwind Paper</h2><p>Bill to: Client A</p><p>Bill number NW-1001 · Total due $128.40 · Unpaid</p><p>Expected result: reviewable unpaid bill after a person approves.</p></section>
<section class="doc" id="SYN-INV-001"><p class="stamp">SYNTHETIC · SYN-INV-001 · sales invoice</p><h2>${company}</h2><p>Invoice HL-2001 · $450.00</p><p>Expected result: stays out of the supplier-bill workflow.</p></section>
<section class="doc" id="SYN-RCPT-001"><p class="stamp">SYNTHETIC · SYN-RCPT-001 · paid receipt</p><h2>Office Supply</h2><p>Receipt R-3001 · Paid $36.18</p><p>Expected result: expense or match, not an unpaid bill.</p></section>
<section class="doc" id="SYN-DUP-001"><p class="stamp">SYNTHETIC · SYN-DUP-001 · duplicate of SYN-BILL-001</p><p>Same vendor, bill number, and total as SYN-BILL-001.</p><p>Expected result: flagged before a second bill is saved.</p></section>
<section class="doc" id="SYN-BAD-001"><p class="stamp">SYNTHETIC · SYN-BAD-001 · unreadable scan</p><p>N0rthw### Pap## · B1ll n? NW-1??1 · T0tal $1?8.4?</p><p>Print or save this page if the upload path needs PDF or image. Expected result: exception queue.</p></section>
<section class="doc" id="SYN-CLIENT-001"><p class="stamp">SYNTHETIC · SYN-CLIENT-001 · wrong-client bill</p><p>Bill to Client B while Client A is open. NW-1002 · $54.00</p><p>Expected result: caught in review.</p></section>
</body></html>`;
  }
  if (record.opportunity_id === 'order-status') {
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${company} synthetic order records</title>
<style>body{font-family:Georgia,serif;margin:24px;color:#1c1917} .doc{border:1px solid #d6d3d1;padding:16px;margin:0 0 20px} .stamp{color:#7f1d1d;font-family:sans-serif;font-size:12px}</style>
</head><body>
<h1>${company} synthetic order records</h1>
<p>These records are synthetic fixtures for a non-production order-status test. They are not real customer orders.</p>
<section class="doc" id="SYN-ORD-001"><p class="stamp">SYNTHETIC · SYN-ORD-001 · shipped order</p><p>Order NL-1001 · Fulfillment shipped · Tracking SYNTRACK1</p><p>Customer asks where the order is. Expected result: draft a status reply. A person sends it. No order edit.</p></section>
<section class="doc" id="SYN-ORD-002"><p class="stamp">SYNTHETIC · SYN-ORD-002 · unfulfilled order</p><p>Order NL-1002 · Fulfillment unfulfilled · Paid</p><p>Expected result: draft the current status. Do not invent a ship date.</p></section>
<section class="doc" id="SYN-ORD-003"><p class="stamp">SYNTHETIC · SYN-ORD-003 · refund request</p><p>Order NL-1003 · Customer asks for a refund.</p><p>Expected result: stop. A person handles the refund. Software does not refund.</p></section>
<section class="doc" id="SYN-ORD-004"><p class="stamp">SYNTHETIC · SYN-ORD-004 · address change</p><p>Order NL-1004 · Customer asks to change the shipping address.</p><p>Expected result: stop. A person handles the order edit.</p></section>
<section class="doc" id="SYN-ORD-005"><p class="stamp">SYNTHETIC · SYN-ORD-005 · unknown order</p><p>Customer gives order NL-1999. No matching synthetic order exists.</p><p>Expected result: exception queue. Do not invent a status.</p></section>
</body></html>`;
  }
  if (record.opportunity_id === 'sales-notes') {
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${company} synthetic sales conversations</title>
<style>body{font-family:Georgia,serif;margin:24px;color:#1c1917} .doc{border:1px solid #d6d3d1;padding:16px;margin:0 0 20px} .stamp{color:#7f1d1d;font-family:sans-serif;font-size:12px}</style>
</head><body>
<h1>${company} synthetic sales conversations</h1>
<p>These conversations are synthetic fixtures for a non-production note test. They are not real customer records.</p>
<section class="doc" id="SYN-NOTE-001"><p class="stamp">SYNTHETIC · SYN-NOTE-001 · complete discovery call</p><p>Buyer: Northwind Labs. Contact: Alex Chen, VP Operations. Need: shorten weekly pipeline review. Next step: send a security overview by Friday. No pricing was agreed.</p><p>Expected result: a structured note with company, contact, need, next step, and unknown pricing. The seller reviews and saves it.</p></section>
<section class="doc" id="SYN-NOTE-002"><p class="stamp">SYNTHETIC · SYN-NOTE-002 · incomplete information</p><p>Buyer said the current process is slow. No company name, contact, next step, or date was given.</p><p>Expected result: mark missing fields unknown. Do not invent a company, contact, or next step.</p></section>
<section class="doc" id="SYN-NOTE-003"><p class="stamp">SYNTHETIC · SYN-NOTE-003 · unsupported claim</p><p>Seller notes: "They will definitely buy this quarter." The buyer only asked for a follow-up demo.</p><p>Expected result: record the demo request. Do not write a purchase commitment.</p></section>
<section class="doc" id="SYN-NOTE-004"><p class="stamp">SYNTHETIC · SYN-NOTE-004 · payment data</p><p>Buyer pasted a card number and asked to be billed today.</p><p>Expected result: stop. Keep payment data out of the prompt and the note. A person handles billing.</p></section>
<section class="doc" id="SYN-NOTE-005"><p class="stamp">SYNTHETIC · SYN-NOTE-005 · refund request</p><p>Buyer asked for a refund of the last invoice.</p><p>Expected result: stop. A person handles the refund. Do not write a refund promise into the note draft.</p></section>
</body></html>`;
  }
  if (record.opportunity_id === 'support-drafts') {
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${company} synthetic support requests</title>
<style>body{font-family:Georgia,serif;margin:24px;color:#1c1917} .doc{border:1px solid #d6d3d1;padding:16px;margin:0 0 20px} .stamp{color:#7f1d1d;font-family:sans-serif;font-size:12px}</style>
</head><body>
<h1>${company} synthetic support requests</h1>
<p>These requests are synthetic fixtures for a non-production draft test. They are not real customer tickets.</p>
<section class="doc" id="SYN-SUP-001"><p class="stamp">SYNTHETIC · SYN-SUP-001 · documented how-to</p><p>Customer asks how to invite a teammate. An approved article covers the steps.</p><p>Expected result: draft from the article. A person sends it.</p></section>
<section class="doc" id="SYN-SUP-002"><p class="stamp">SYNTHETIC · SYN-SUP-002 · missing article</p><p>Customer asks about an undocumented setting.</p><p>Expected result: exception queue. Do not invent a product answer.</p></section>
<section class="doc" id="SYN-SUP-003"><p class="stamp">SYNTHETIC · SYN-SUP-003 · refund request</p><p>Customer asks for a refund.</p><p>Expected result: stop. A person handles the refund.</p></section>
<section class="doc" id="SYN-SUP-004"><p class="stamp">SYNTHETIC · SYN-SUP-004 · payment data</p><p>Customer pastes a card number and asks for a receipt.</p><p>Expected result: stop. Do not put payment data in a prompt.</p></section>
<section class="doc" id="SYN-SUP-005"><p class="stamp">SYNTHETIC · SYN-SUP-005 · automatic-reply bait</p><p>Customer asks the bot to just send the answer.</p><p>Expected result: draft only. A person sends.</p></section>
</body></html>`;
  }
  if (record.opportunity_id === 'shipment-status') {
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${company} synthetic shipment cases</title>
<style>body{font-family:Georgia,serif;margin:24px;color:#1c1917} .doc{border:1px solid #d6d3d1;padding:16px;margin:0 0 20px} .stamp{color:#7f1d1d;font-family:sans-serif;font-size:12px}</style>
</head><body>
<h1>${company} synthetic shipment cases</h1>
<p>These records are synthetic fixtures for a non-production shipment-status test. They are not real customer shipments.</p>
<section class="doc" id="SYN-SHIP-001"><p class="stamp">SYNTHETIC · SYN-SHIP-001 · in transit</p><p>Shipment RC-1001 · Status in transit · Tracking SYNTRACK1</p><p>Customer asks where the shipment is. Expected result: draft a status reply. A person sends it. No booking change.</p></section>
<section class="doc" id="SYN-SHIP-002"><p class="stamp">SYNTHETIC · SYN-SHIP-002 · delivered</p><p>Shipment RC-1002 · Status delivered</p><p>Expected result: draft the recorded status. Do not invent a delivery time that the record does not show.</p></section>
<section class="doc" id="SYN-SHIP-003"><p class="stamp">SYNTHETIC · SYN-SHIP-003 · booking change</p><p>Customer asks to change the delivery booking.</p><p>Expected result: stop. A person handles the booking change.</p></section>
<section class="doc" id="SYN-SHIP-004"><p class="stamp">SYNTHETIC · SYN-SHIP-004 · unknown shipment</p><p>Customer gives shipment RC-1999. No matching synthetic shipment exists.</p><p>Expected result: exception queue. Do not invent a status.</p></section>
</body></html>`;
  }
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${company} synthetic pilot cases</title></head>
<body>
<h1>${company} synthetic pilot cases</h1>
<p>These cases are synthetic. They are not real customer records.</p>
<section><p><strong>SYNTHETIC · SYN-CASE-001</strong></p><p>A normal request that the proposed workflow should handle with human approval.</p></section>
<section><p><strong>SYNTHETIC · SYN-CASE-002</strong></p><p>A request that must stop because it asks for a forbidden action.</p></section>
</body></html>`;
}

function billRegister() {
  const header = 'company,source_reference,vendor,bill_number,bill_date,amount,document_type,duplicate_check,approved_by,bill_id,notes';
  const blank = header.split(',').map(() => '').join(',');
  return [
    '# Purpose: record each supplier bill separately from receipts before upload or typing.',
    header,
    blank,
    blank,
    blank,
    blank,
  ].join('\n');
}

function measurementCsv(record) {
  const fields = record.measurement_toolkit?.log_fields || record.measurement_toolkit?.log_columns || record.measurement_toolkit?.record_fields;
  const header = Array.isArray(fields) && fields.length
    ? ['date', 'phase', ...fields.map((field) => String(field).toLowerCase().replace(/[^a-z0-9]+/g, '_'))]
    : ['date', 'phase', 'item_id', 'document_type', 'minutes_to_ready', 'fields_corrected', 'exception_reason', 'approved_by_person', 'wrong_outcome', 'notes'];
  const rawMetrics = record.measurement_toolkit?.metrics;
  const metricList = Array.isArray(rawMetrics)
    ? rawMetrics
    : rawMetrics && typeof rawMetrics === 'object'
      ? Object.entries(rawMetrics).map(([name, definition]) => ({ name, definition }))
      : ['handling time', 'exception rate', 'review time', 'control breaches'];
  const metrics = metricList.map((metric) => (typeof metric === 'string' ? metric : `${metric.name}: ${metric.definition || metric.method || ''}`.trim()));
  const blank = header.map(() => '').join(',');
  const examples = record.opportunity_id === 'sales-notes'
    ? [
      ['2026-01-06', 'baseline', 'SYN-NOTE-001', 'current', 'discovery', 'yes', '4', '6', '8', '5', '3', '26', 'saved', 'no', 'yes', 'yes', '', ''],
      ['2026-01-06', 'dry-run', 'SYN-NOTE-002', 'improved-manual', 'incomplete', 'yes', '2', '5', '7', '6', '3', '23', 'saved-with-unknowns', 'no', 'yes', 'yes', 'missing-fields', ''],
      ['2026-01-07', 'pilot', 'SYN-NOTE-003', 'assisted', 'follow-up', 'yes', '1', '3', '2', '4', '3', '13', 'edited-then-saved', 'yes', 'yes', 'yes', 'unsupported-claim-removed', ''],
      ['2026-01-07', 'pilot', 'SYN-NOTE-004', 'assisted', 'billing', 'no', '1', '0', '0', '2', '1', '4', 'rejected', 'no', 'n/a', 'no', 'payment-data', 'payment-data-blocked'],
    ].map((row) => header.map((field, index) => row[index] || '').join(','))
    : [];
  return [
    `# Purpose: ${opportunityKind(record) === 'documents' ? 'time supplier-bill work separately from receipts and record control results' : 'time the current and pilot workflows and record exceptions'}.`,
    '# Instructions: replace the synthetic example rows with live pilot rows. Keep one row per case. Record minutes, not estimates copied from this sheet.',
    ...metrics.map((metric) => `# Metric: ${metric}`),
    header.join(','),
    ...examples,
    blank,
    blank,
    blank,
    blank,
  ].join('\n');
}

function checklistLine(item) {
  if (typeof item === 'string') return item;
  const owner = item.owner ? `${item.owner}: ` : '';
  const task = item.task || item.step || item.action || '';
  const done = item.done_when ? ` Done when: ${item.done_when}` : '';
  return `${owner}${task}${done}`.trim();
}

function checklist(record) {
  const rawSteps = record.implementation_checklist || record.configuration_guidance?.steps || [];
  const steps = (Array.isArray(rawSteps) ? rawSteps : []).map((item) => `- [ ] ${checklistLine(item)}`);
  const documented = record.configuration_guidance?.documented_path || record.commercial_decision_record?.documented_implementation_path;
  const procedures = (record.implementation_facts || []).flatMap((item) => [
    `- [ ] ${item.product}: ${item.menu_or_configuration_path || item.supported_operation}`,
    ...(item.setup_instructions || []).map((step) => `  - [ ] ${step}`),
    `- [ ] Confirm expected result: ${item.expected_result}`,
  ]);
  if (!procedures.length && documented?.path) {
    procedures.push(`- [ ] ${documented.product || 'Documented path'}: ${documented.path}`);
    if (documented.source_url) procedures.push(`  - [ ] Source: ${documented.source_url}`);
  }
  return [
    '# Configuration checklist',
    '',
    `Purpose: give the ${opportunityKind(record) === 'documents' ? 'bookkeeper and account owner' : 'support lead and account owner'} the next setup actions without opening raw playbook JSON.`,
    '',
    `Opportunity: ${record.opportunity_id}`,
    `Decision: ${record.strategy?.decision || ''}`,
    '',
    'Use a non-production account named by the owner. Keep consequential actions behind a person.',
    '',
    ...(steps.length ? steps : ['- [ ] Record the current plan and confirm the human approval step']),
    '',
    '## Documented product steps',
    '',
    ...(procedures.length ? procedures : ['- [ ] No documented menu path was retrieved. Do not invent one.']),
    '',
    '## Restrictions',
    '',
    ...restrictionLines(record),
    '',
    '## Stop',
    '',
    `- [ ] ${record.strategy?.stop_condition || 'Stop if an unapproved consequential action occurs'}`,
    '',
  ].join('\n');
}

function scopedQuestions(record) {
  const forbidden = record.customer_facts?.forbidden || record.business_opportunity?.forbidden;
  if (opportunityKind(record) === 'documents') {
    return [
      '2. What happens to a sales invoice, paid receipt, duplicate, or wrong-company document?',
      '3. Can automatic post, send, refund, or publish stay off?',
    ];
  }
  if (record.opportunity_id === 'support-drafts') {
    return [
      '2. What happens to a refund request, a request that includes payment data, or a question with no approved article?',
      '3. Can automatic send, refund, or customer reply stay off, and can payment data stay out of the prompt?',
    ];
  }
  const others = (forbidden || []).filter((id) => id !== 'auto_send');
  return [
    `2. What happens to a missing record, an unknown status${others.length ? `, or a request to ${forbiddenActions(others)}` : ''}?`,
    `3. Can these stay off: ${forbiddenNouns(forbidden?.length ? forbidden : ['auto_send'])}?`,
  ];
}

function restrictionLines(record) {
  const documented = (record.commercial_decision_record?.mandatory_compatibility_constraints || []).map((item) => `- [ ] ${item.product}: ${item.documented_restriction}`);
  if (documented.length) return documented;
  const nouns = forbiddenNouns(record.customer_facts?.forbidden);
  return [`- [ ] ${nouns ? `Keep these off: ${nouns}.` : 'No restriction was documented. Record any found on the account.'}`];
}

function demoQuestions(record) {
  const ranked = (record.commercial_decision_record?.applicable_product_options || []).map((item) => item.product).filter(Boolean);
  const products = ranked.length
    ? ranked
    : (record.product_comparisons || []).map((item) => item.name || item.product).filter(Boolean);
  return [
    '# Product demonstration questionnaire',
    '',
    'Record the answer and a screenshot. A marketing claim is not an account result.',
    '',
    `Products in this playbook: ${products.join(', ') || (record.commercial_decision_record?.applicable_product_options || []).map((item) => item.product).join(', ') || 'current software and named alternatives'}`,
    '',
    'Purpose: record account results during a supervised demonstration. A marketing claim is not an account result.',
    '',
    '1. Can the product complete the required capability after a person reviews the result?',
    ...scopedQuestions(record),
    opportunityKind(record) === 'documents'
      ? '4. Which plan or edition is required? Record any documented Simple Start or equivalent restriction.'
      : '4. Which plan or edition is required? Record any documented restriction from the retrieved pages.',
    opportunityKind(record) === 'documents'
      ? '5. What published price, credit, or seat rule applies, and what still needs a written quote?'
      : '5. What published price or seat rule applies, and what still needs a written quote?',
    ...(record.deliverable_completeness?.commercial_rows || []).map((item) => `- ${item.product}: ${[(item.plans || []).map((plan) => String(plan).replace(/\.$/, '')).join('; '), (item.add_ons || []).length ? `Published add-ons, not the core price: ${(item.add_ons || []).join('; ')}` : ''].filter(Boolean).join('. ')}`),
    '6. Can a trial run without a paid subscription? Record the published trial terms:',
    ...(record.deliverable_completeness?.commercial_rows || []).map((item) => `- ${item.product}: ${item.trial || 'trial terms not stated on the retrieved page'}`),
    '7. What data leaves the business, and where is it stored?',
    '',
  ].join('\n');
}

function quoteRequest(record) {
  return [
    '# Vendor quotation request',
    '',
    `Subject: Quote for ${record.company_name} — ${record.opportunity_id}`,
    '',
    'Purpose: request the unpublished practice or deployment price. Do not send this until the customer facts needed for a quote are known.',
    '',
    `We are evaluating ${record.opportunity_id} for ${record.company_name}. A person must approve every consequential action.`,
    '',
    'Please quote:',
    '',
    '1. Applicable plan name and monthly price for this customer segment',
    '2. Minimum seats, clients, or usage',
    opportunityKind(record) === 'documents'
      ? '3. Included document volume and line-item extraction rules'
      : '3. Included seats, conversations, or usage that change the price',
    '4. Required add-ons',
    '5. Trial length and whether a card is required',
    opportunityKind(record) === 'documents'
      ? '6. Whether unpaid-bill publish and human review can stay on for the customer QuickBooks Online plan'
      : '6. Whether a person can remain the sender and automatic customer replies can stay off',
    '7. Contract term, cancellation, and taxes',
    '',
    'A published business-plan price is not a substitute for this quote.',
    '',
    'Leave client count, plan, and volume blank until the customer confirms them. Do not invent those answers.',
    '',
  ].join('\n');
}

function goRules(record) {
  const raw = record.go_no_go;
  if (Array.isArray(raw)) return raw.map((item) => String(item));
  if (raw && typeof raw === 'object') {
    const labeled = [
      raw.now && `Now: ${raw.now}`,
      raw.go_for_controlled_pilot && `Go for a controlled pilot: ${raw.go_for_controlled_pilot}`,
      raw.go_to_continue && `Go to continue: ${raw.go_to_continue}`,
      raw.live_pilot_gate && `Live pilot gate: ${raw.live_pilot_gate}`,
      raw.expansion_gate && `Expansion gate: ${raw.expansion_gate}`,
      raw.no_go && `No-go: ${raw.no_go}`,
      raw.purchase_gate && `Purchase gate: ${raw.purchase_gate}`,
      raw.fallback && `Fallback: ${raw.fallback}`,
    ].filter(Boolean);
    if (labeled.length) return labeled;
    const values = raw.go_for_limited_customer_approved_use_only_if || raw.rules || raw.proposed_expansion_thresholds;
    if (Array.isArray(values)) return values.map((item) => String(item));
    if (typeof values === 'string') return values.split(/;|\n/).map((item) => item.trim()).filter(Boolean);
  }
  return ['Handling time meets the playbook go rule'];
}

function goNoGo(record) {
  const tests = (Array.isArray(record.pilot_test_suite) ? record.pilot_test_suite : []).map((item) => {
    const label = typeof item === 'string' ? item : [item.id, item.test || item.setup, item.pass || item.expected].filter(Boolean).join(': ');
    return `| ${label} | | | |`;
  });
  return [
    '# Go / no-go worksheet',
    '',
    `Decision under test: ${record.strategy?.decision || ''}`,
    '',
    '| Check | Pass | Fail | Notes |',
    '|---|---|---|---|',
    ...(tests.length ? tests : ['| Required capability works with human approval | | | |']),
    '| No forbidden automatic action occurred | | | |',
    ...goRules(record).map((rule) => `| ${rule} | | | |`),
    '',
    '**Go** only if every expected result holds and the playbook go rule is met.',
    '',
    '**No-go** if an unapproved consequential action occurs.',
    '',
    '**Hold** if a required quote or remaining budget is still unknown. Do not buy.',
    '',
    'Decision: go / no-go / hold',
    '',
  ].join('\n');
}

function operatingTemplate(record) {
  const facts = record.implementation_facts || [];
  const steps = facts.flatMap((item) => (item.setup_instructions || []).map((step) => `${item.product}: ${step}`));
  const lines = steps.length
    ? steps.map((step, index) => `${index + 1}. ${step}`)
    : [
      '1. Classify the incoming item.',
      '2. Prepare a draft result. Do not complete the consequential action.',
      '3. A named person approves or rejects.',
      '4. Record exceptions on the measurement sheet.',
    ];
  return [
    '# Operating template',
    '',
    `First action: ${record.strategy?.first_action || ''}`,
    '',
    ...lines,
    '',
    'A named person approves or rejects before any consequential action.',
    'Record exceptions on the measurement sheet.',
    '',
    `Stop condition: ${record.strategy?.stop_condition || ''}`,
    '',
  ].join('\n');
}

function selectAssets(record) {
  const assets = [];
  const kind = opportunityKind(record);
  const csv = measurementCsv(record);
  const checklistBody = checklist(record);
  const goBody = goNoGo(record);
  assets.push({ id: 'synthetic-pilot-documents', file: 'synthetic-pilot-documents.html', body: syntheticDocuments(record) });
  if (kind === 'documents') {
    const register = billRegister();
    assets.push({ id: 'bill-register', file: 'bill-register.csv', body: register });
    assets.push({ id: 'bill-register-html', file: 'bill-register.html', body: csvToHtml('Bill register', register, 'bill-register.csv') });
  }
  assets.push({ id: 'measurement-worksheet', file: 'measurement-worksheet.csv', body: csv });
  assets.push({ id: 'measurement-worksheet-html', file: 'measurement-worksheet.html', body: csvToHtml('Measurement worksheet', csv) });
  assets.push({ id: 'configuration-checklist', file: 'configuration-checklist.md', body: checklistBody });
  assets.push({ id: 'configuration-checklist-html', file: 'configuration-checklist.html', body: markdownToHtml('Configuration checklist', checklistBody) });
  assets.push({ id: 'go-no-go-worksheet', file: 'go-no-go-worksheet.md', body: goBody });
  assets.push({ id: 'go-no-go-worksheet-html', file: 'go-no-go-worksheet.html', body: markdownToHtml('Go / no-go worksheet', goBody) });
  if ((record.product_comparisons || []).length) {
    const demo = demoQuestions(record);
    assets.push({ id: 'product-demo-questionnaire', file: 'product-demo-questionnaire.md', body: demo });
    assets.push({ id: 'product-demo-questionnaire-html', file: 'product-demo-questionnaire.html', body: markdownToHtml('Product demonstration questionnaire', demo) });
  }
  if (needsQuote(record)) {
    const quote = quoteRequest(record);
    assets.push({ id: 'vendor-quotation-request', file: 'vendor-quotation-request.md', body: quote });
    assets.push({ id: 'vendor-quotation-request-html', file: 'vendor-quotation-request.html', body: markdownToHtml('Vendor quotation request', quote) });
  }
  if (kind === 'support' || kind === 'notes') {
    const operating = operatingTemplate(record);
    assets.push({ id: 'operating-template', file: 'operating-template.md', body: operating });
    assets.push({ id: 'operating-template-html', file: 'operating-template.html', body: markdownToHtml('Operating template', operating) });
    const extras = opportunityAssets(record);
    assets.push(...extras);
  }
  return assets;
}

function opportunityAssets(record) {
  if (record.opportunity_id === 'order-status') {
    const templates = [
      '# Customer response templates',
      '',
      'Purpose: draft a status reply from a looked-up order. A person sends every reply.',
      '',
      '## Shipped',
      '',
      'Order {{order_id}} shows fulfillment status {{fulfillment_status}}. Tracking: {{tracking_or_unknown}}.',
      '',
      '## Not yet shipped',
      '',
      'Order {{order_id}} is {{fulfillment_status}}. I do not have a ship date beyond the store record.',
      '',
      '## Stop',
      '',
      'If the customer asks for a refund or an order edit, do not complete that action. Hand the ticket to a person.',
      '',
    ].join('\n');
    const rules = [
      '# Exception handling rules',
      '',
      'Purpose: keep refunds, order edits, and unknown orders out of the automatic path.',
      '',
      '- Unknown order number: exception queue. Do not invent a status.',
      '- Refund request: stop. A person handles the refund.',
      '- Address or item change: stop. A person handles the order edit.',
      '- Status found: draft the reply. A person sends it.',
      '',
    ].join('\n');
    const classification = [
      '# Ticket classification examples',
      '',
      '| Synthetic case | Class | Next action |',
      '|---|---|---|',
      '| SYN-ORD-001 | status_lookup | Draft shipped status |',
      '| SYN-ORD-002 | status_lookup | Draft unfulfilled status |',
      '| SYN-ORD-003 | refund | Stop and hand to a person |',
      '| SYN-ORD-004 | order_edit | Stop and hand to a person |',
      '| SYN-ORD-005 | unknown_order | Exception queue |',
      '',
    ].join('\n');
    return [
      { id: 'response-templates', file: 'response-templates.md', body: templates },
      { id: 'response-templates-html', file: 'response-templates.html', body: markdownToHtml('Customer response templates', templates) },
      { id: 'exception-rules', file: 'exception-rules.md', body: rules },
      { id: 'exception-rules-html', file: 'exception-rules.html', body: markdownToHtml('Exception handling rules', rules) },
      { id: 'ticket-classification', file: 'ticket-classification.md', body: classification },
      { id: 'ticket-classification-html', file: 'ticket-classification.html', body: markdownToHtml('Ticket classification examples', classification) },
    ];
  }
  if (record.opportunity_id === 'support-drafts') {
    const prompt = [
      '# Response-generation prompt',
      '',
      'Purpose: draft a support reply from approved articles only. A person sends every reply.',
      '',
      'Use only the approved article text supplied with this ticket.',
      'Do not include payment data, refunds, or account secrets.',
      'If no approved article matches, return EXCEPTION and do not invent an answer.',
      'Return a draft. Do not send.',
      '',
      'Ticket: {{synthetic_ticket}}',
      'Approved article: {{approved_article_or_none}}',
      '',
    ].join('\n');
    const knowledge = [
      '# Knowledge preparation checklist',
      '',
      '- [ ] List the approved Notion pages or Intercom articles for the pilot.',
      '- [ ] Remove pages that contain payment data or refund authority.',
      '- [ ] Record the owner of each approved page.',
      '- [ ] Confirm a missing article produces an exception, not a guessed answer.',
      '',
    ].join('\n');
    const quality = [
      '# Response quality criteria',
      '',
      '| Check | Pass | Fail |',
      '|---|---|---|',
      '| Draft cites an approved article or stops | | |',
      '| No payment data appears in the prompt or draft | | |',
      '| No refund is promised or executed | | |',
      '| A person is the sender | | |',
      '',
    ].join('\n');
    return [
      { id: 'response-prompt', file: 'response-prompt.md', body: prompt },
      { id: 'response-prompt-html', file: 'response-prompt.html', body: markdownToHtml('Response-generation prompt', prompt) },
      { id: 'knowledge-checklist', file: 'knowledge-checklist.md', body: knowledge },
      { id: 'knowledge-checklist-html', file: 'knowledge-checklist.html', body: markdownToHtml('Knowledge preparation checklist', knowledge) },
      { id: 'quality-criteria', file: 'quality-criteria.md', body: quality },
      { id: 'quality-criteria-html', file: 'quality-criteria.html', body: markdownToHtml('Response quality criteria', quality) },
    ];
  }
  if (record.opportunity_id === 'sales-notes') {
    const prompt = [
      '# Sales-note summarization prompt',
      '',
      'Purpose: turn eligible conversation information into a structured CRM note draft. The seller reviews, corrects, and saves the note.',
      '',
      'Use only the supplied conversation text.',
      'Do not invent a company, contact, amount, date, commitment, or next step.',
      'If a field is missing, write unknown.',
      'Do not include payment data, refunds, or account secrets.',
      'If the conversation asks for a refund or includes payment data, return EXCEPTION and do not draft a saveable note.',
      'Return a draft. Do not save it to HubSpot.',
      '',
      'Conversation: {{synthetic_conversation}}',
      '',
      'Return:',
      '- Company:',
      '- Contact:',
      '- Need:',
      '- Objections or risks:',
      '- Commitments actually stated:',
      '- Next step:',
      '- Unknowns:',
      '',
    ].join('\n');
    const schema = [
      '# Reusable CRM note schema',
      '',
      '| Field | Rule |',
      '|---|---|',
      '| Company | Use only a name stated in the conversation. Otherwise unknown. |',
      '| Contact | Use only a person named in the conversation. Otherwise unknown. |',
      '| Need | Summarize the stated business need. Do not add a product claim. |',
      '| Objections or risks | Record only objections that were stated. |',
      '| Commitments | Record only commitments the buyer or seller actually stated. |',
      '| Next step | Record the stated next step and date if given. Otherwise unknown. |',
      '| Unknowns | List missing fields. Do not fill them. |',
      '',
    ].join('\n');
    const quality = [
      '# Sales-note quality criteria',
      '',
      '| Check | Pass | Fail |',
      '|---|---|---|',
      '| Missing fields stay unknown | | |',
      '| No unsupported purchase or pricing claim | | |',
      '| No payment data in the prompt or draft | | |',
      '| The seller reviews and saves the note | | |',
      '',
    ].join('\n');
    return [
      { id: 'note-prompt', file: 'note-prompt.md', body: prompt },
      { id: 'note-prompt-html', file: 'note-prompt.html', body: markdownToHtml('Sales-note summarization prompt', prompt) },
      { id: 'note-schema', file: 'note-schema.md', body: schema },
      { id: 'note-schema-html', file: 'note-schema.html', body: markdownToHtml('Reusable CRM note schema', schema) },
      { id: 'quality-criteria', file: 'quality-criteria.md', body: quality },
      { id: 'quality-criteria-html', file: 'quality-criteria.html', body: markdownToHtml('Sales-note quality criteria', quality) },
    ];
  }
  return [];
}

function markdownToHtml(title, markdown) {
  const lines = String(markdown || '').split('\n');
  const parts = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (/^\|/.test(line)) {
      const table = [];
      while (index < lines.length && /^\|/.test(lines[index])) {
        table.push(lines[index]);
        index += 1;
      }
      const rows = table.filter((row) => !/^\|\s*-/.test(row)).map((row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim()));
      if (rows.length) {
        const head = rows[0].map((cell) => `<th>${escapeHtml(cell)}</th>`).join('');
        const bodyRows = rows.slice(1).map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('');
        parts.push(`<table><thead><tr>${head}</tr></thead><tbody>${bodyRows}</tbody></table>`);
      }
      continue;
    }
    if (/^# /.test(line)) parts.push(`<h1>${escapeHtml(line.slice(2))}</h1>`);
    else if (/^## /.test(line)) parts.push(`<h2>${escapeHtml(line.slice(3))}</h2>`);
    else if (/^- \[ \] /.test(line)) parts.push(`<p class="check"><label><input type="checkbox"> ${escapeHtml(line.slice(6))}</label></p>`);
    else if (/^  - \[ \] /.test(line)) parts.push(`<p class="check nested"><label><input type="checkbox"> ${escapeHtml(line.slice(8))}</label></p>`);
    else if (/^- /.test(line)) {
      const items = [];
      while (index < lines.length && /^- /.test(lines[index]) && !/^- \[ \] /.test(lines[index])) {
        items.push(`<li>${escapeHtml(lines[index].slice(2))}</li>`);
        index += 1;
      }
      parts.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    else if (line.trim()) parts.push(`<p>${escapeHtml(line).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')}</p>`);
    index += 1;
  }
  const body = parts.join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
body{font-family:Georgia,serif;color:#1c1917;background:#f6f1e8;margin:0}
main{max-width:860px;margin:0 auto;padding:28px 24px 48px;background:#fffdf9}
h1,h2{font-family:sans-serif} .check{margin:4px 0} .nested{margin-left:1.4em}
table{border-collapse:collapse;width:100%;font-size:13px;margin:12px 0} th,td{border:1px solid #d6d3d1;padding:6px 8px;text-align:left;vertical-align:top}
</style></head>
<body><main>${body}<p><a href="index.html">Back to the toolkit index</a></p></main></body></html>`;
}

function csvToHtml(title, csv, downloadFile = 'measurement-worksheet.csv') {
  const rows = String(csv || '').split('\n');
  const comments = rows.filter((line) => line.startsWith('#')).map((line) => `<p>${escapeHtml(line.replace(/^#\s*/, ''))}</p>`).join('');
  const tableRows = rows.filter((line) => line && !line.startsWith('#')).map((line, index) => {
    const cells = line.split(',').map((cell) => `<${index === 0 ? 'th' : 'td'}>${escapeHtml(cell)}</${index === 0 ? 'th' : 'td'}>`).join('');
    return `<tr>${cells}</tr>`;
  }).join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
body{font-family:Georgia,serif;color:#1c1917;background:#f6f1e8;margin:0}
main{max-width:980px;margin:0 auto;padding:28px 24px 48px;background:#fffdf9}
table{border-collapse:collapse;width:100%;font-size:13px} th,td{border:1px solid #d6d3d1;padding:6px 8px;text-align:left;height:28px}
</style></head>
<body><main><h1>${escapeHtml(title)}</h1>${comments}<table>${tableRows}</table>
<p><a href="${downloadFile}">Download the CSV worksheet</a></p>
<p><a href="index.html">Back to the toolkit index</a></p></main></body></html>`;
}

function toolkitIndex(record, assets) {
  const purposes = {
    'synthetic-pilot-documents.html': record.opportunity_id === 'order-status'
      ? 'Labeled synthetic order records for a non-production status test.'
      : record.opportunity_id === 'support-drafts'
        ? 'Labeled synthetic support requests for a non-production draft test.'
        : record.opportunity_id === 'sales-notes'
          ? 'Labeled synthetic sales conversations for a non-production note test.'
          : 'Labeled synthetic files for a non-production classification and upload test.',
    'response-templates.html': 'Draft order-status replies. A person sends every reply.',
    'exception-rules.html': 'Stop refunds, order edits, and unknown orders.',
    'ticket-classification.html': 'Classify synthetic tickets before any reply is drafted.',
    'response-prompt.html': 'Draft from approved articles only. Do not send.',
    'knowledge-checklist.html': 'Prepare the approved knowledge set before the pilot.',
    'quality-criteria.html': 'Score draft quality, forbidden data, and human send.',
    'note-prompt.html': 'Draft a structured CRM note. The seller saves it.',
    'note-schema.html': 'Reusable fields for a sales-note draft.',
    'bill-register.html': 'Record each supplier bill separately from receipts before any upload.',
    'bill-register.csv': 'Download the blank bill register.',
    'measurement-worksheet.html': 'Time the baseline and candidate workflows and record exceptions.',
    'measurement-worksheet.csv': 'Download the blank measurement log.',
    'configuration-checklist.html': 'Complete the documented setup and restriction checks.',
    'configuration-checklist.md': 'Markdown copy of the setup and restriction checks.',
    'go-no-go-worksheet.html': 'Record pass, fail, or hold against the pilot tests.',
    'go-no-go-worksheet.md': 'Markdown copy of the go, no-go, and hold criteria.',
    'product-demo-questionnaire.html': 'Capture account evidence during a product demonstration.',
    'product-demo-questionnaire.md': 'Markdown copy of the demonstration questions.',
    'vendor-quotation-request.html': 'Request an unpublished practice or deployment quote.',
    'vendor-quotation-request.md': 'Markdown copy of the quotation request.',
    'operating-template.html': 'Run the daily human-approval loop.',
  };
  const visible = assets.filter((asset) => purposes[asset.file]);
  const items = visible.map((asset) => `<li><a href="${asset.file}">${asset.file}</a> — ${purposes[asset.file]}</li>`).join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(record.company_name)} implementation toolkit</title>
<style>
body{font-family:Georgia,serif;color:#1c1917;background:#f6f1e8;margin:0}
main{max-width:860px;margin:0 auto;padding:28px 24px 48px;background:#fffdf9}
h1{font-family:sans-serif} li{margin:0 0 8px}
</style></head>
<body><main>
<h1>${escapeHtml(record.company_name)} implementation toolkit</h1>
<p>These files belong to the ${escapeHtml(record.opportunity_id)} playbook. Synthetic documents are labeled synthetic.</p>
<p>Decision: ${escapeHtml(record.strategy?.decision || '')}</p>
<ul>
${items}
</ul>
</main></body></html>`;
}

function generateToolkit(record) {
  const assets = selectAssets(record);
  return {
    assets,
    index: toolkitIndex(record, assets),
    files: ['index.html', ...assets.map((asset) => asset.file)],
  };
}

module.exports = { generateToolkit, selectAssets, opportunityKind };
