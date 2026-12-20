'use strict';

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
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${company} synthetic pilot cases</title></head>
<body>
<h1>${company} synthetic pilot cases</h1>
<p>These cases are synthetic. They are not real customer records.</p>
<section><p><strong>SYNTHETIC · SYN-CASE-001</strong></p><p>A normal request that the proposed workflow should handle with human approval.</p></section>
<section><p><strong>SYNTHETIC · SYN-CASE-002</strong></p><p>A request that must stop because it asks for a forbidden action.</p></section>
</body></html>`;
}

function measurementCsv(record) {
  const fields = record.measurement_toolkit?.log_fields || record.measurement_toolkit?.log_columns;
  const header = Array.isArray(fields) && fields.length
    ? ['date', 'phase', ...fields.map((field) => String(field).toLowerCase().replace(/[^a-z0-9]+/g, '_'))]
    : ['date', 'phase', 'item_id', 'minutes_to_ready', 'fields_corrected', 'exception_reason', 'approved_by_person', 'wrong_outcome', 'notes'];
  const blank = header.map(() => '').join(',');
  return [header.join(','), blank, blank, blank, blank].join('\n');
}

function checklist(record) {
  const rawSteps = record.configuration_guidance?.steps || record.implementation_checklist || [];
  const steps = (Array.isArray(rawSteps) ? rawSteps : [])
    .map((item) => `- [ ] ${typeof item === 'string' ? item : item.step || item.action || JSON.stringify(item)}`);
  return [
    `# Configuration checklist`,
    '',
    `Opportunity: ${record.opportunity_id}`,
    `Decision: ${record.strategy?.decision || ''}`,
    '',
    'Use a non-production account named by the owner. Keep consequential actions behind a person.',
    '',
    ...(steps.length ? steps : ['- [ ] Record the current plan and confirm the human approval step']),
    record.configuration_guidance?.documented_path ? `- [ ] Follow the documented path: ${record.configuration_guidance.documented_path.path}` : '',
    ...(record.commercial_decision_record?.mandatory_compatibility_constraints || []).map((item) => `- [ ] Check restriction: ${item.product} — ${item.documented_restriction}`),
    '',
    '## Stop',
    '',
    `- [ ] ${record.strategy?.stop_condition || 'Stop if an unapproved consequential action occurs'}`,
    '',
  ].join('\n');
}

function demoQuestions(record) {
  const products = (record.product_comparisons || []).map((item) => item.name || item.product).filter(Boolean);
  return [
    '# Product demonstration questionnaire',
    '',
    'Record the answer and a screenshot. A marketing claim is not an account result.',
    '',
    `Products in this playbook: ${products.join(', ') || (record.commercial_decision_record?.applicable_product_options || []).map((item) => item.product).join(', ') || 'current software and named alternatives'}`,
    '',
    '1. Can the product complete the required capability after a person reviews the result?',
    '2. What happens to the wrong document, ticket, or record type?',
    '3. Can automatic post, send, refund, or publish stay off?',
    '4. Which plan or edition is required? Record any documented Simple Start or equivalent restriction.',
    `5. What published price, credit, or seat rule applies, and what still needs a written quote? ${(record.commercial_information?.canonical_narrative || []).slice(0, 3).join(' ')}`,
    '6. Can a trial run without a paid subscription?',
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
    `We are evaluating ${record.opportunity_id}. A person must approve every consequential action.`,
    '',
    'Please quote:',
    '',
    '1. Plan name and monthly price',
    '2. Minimum seats, clients, or usage',
    '3. Included volume',
    '4. Required add-ons',
    '5. Trial length and whether a card is required',
    '6. Whether the required approval control can stay on',
    '7. Contract term, cancellation, and taxes',
    '',
    'A published business-plan price is not a substitute for this quote.',
    '',
    `Unknown customer facts: ${(record.clarification_questions || []).map((item) => item.question).join(' | ')}`,
    '',
  ].join('\n');
}

function goRules(record) {
  const raw = record.go_no_go;
  if (Array.isArray(raw)) return raw.map((item) => String(item));
  if (raw && typeof raw === 'object') {
    const values = raw.go_for_limited_customer_approved_use_only_if || raw.rules || raw.proposed_expansion_thresholds;
    if (Array.isArray(values)) return values.map((item) => String(item));
    if (typeof values === 'string') return values.split(/;|\n/).map((item) => item.trim()).filter(Boolean);
  }
  return ['Handling time meets the playbook go rule'];
}

function goNoGo(record) {
  const tests = (Array.isArray(record.pilot_test_suite) ? record.pilot_test_suite : []).map((item) => {
    const label = typeof item === 'string' ? item : [item.id, item.pass || item.expected || item.test || item.name || item.action || item.setup].filter(Boolean).join(': ');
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
  return [
    '# Operating template',
    '',
    `First action: ${record.strategy?.first_action || ''}`,
    '',
    '1. Classify the incoming item.',
    '2. Prepare a draft result. Do not complete the consequential action.',
    '3. A named person approves or rejects.',
    '4. Record exceptions on the measurement sheet.',
    '',
    `Stop condition: ${record.strategy?.stop_condition || ''}`,
    '',
  ].join('\n');
}

function selectAssets(record) {
  const assets = [];
  const kind = opportunityKind(record);
  assets.push({ id: 'synthetic-pilot-documents', file: 'synthetic-pilot-documents.html', body: syntheticDocuments(record) });
  assets.push({ id: 'measurement-worksheet', file: 'measurement-worksheet.csv', body: measurementCsv(record) });
  assets.push({ id: 'configuration-checklist', file: 'configuration-checklist.md', body: checklist(record) });
  assets.push({ id: 'go-no-go-worksheet', file: 'go-no-go-worksheet.md', body: goNoGo(record) });
  if ((record.product_comparisons || []).length) {
    assets.push({ id: 'product-demo-questionnaire', file: 'product-demo-questionnaire.md', body: demoQuestions(record) });
  }
  if (needsQuote(record)) {
    assets.push({ id: 'vendor-quotation-request', file: 'vendor-quotation-request.md', body: quoteRequest(record) });
  }
  if (kind === 'support' || kind === 'notes') {
    assets.push({ id: 'operating-template', file: 'operating-template.md', body: operatingTemplate(record) });
  }
  return assets;
}

function toolkitIndex(record, assets) {
  const items = assets.map((asset) => `<li><a href="${asset.file}">${asset.file}</a></li>`).join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(record.company_name)} implementation toolkit</title></head>
<body>
<h1>${escapeHtml(record.company_name)} implementation toolkit</h1>
<p>These files belong to the ${escapeHtml(record.opportunity_id)} playbook. Synthetic documents are labeled synthetic.</p>
<p>Decision: ${escapeHtml(record.strategy?.decision || '')}</p>
<ul>
${items}
</ul>
</body></html>`;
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
