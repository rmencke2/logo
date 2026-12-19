'use strict';

const { semanticFailures } = require('./workflowSemantics');

const REQUIRED_HEADINGS = [
  ['executive', /executive/i],
  ['readiness', /readiness/i],
  ['opportunities', /opportunit/i],
  ['recommendations', /recommendation/i],
  ['workflow', /^##\s+.*workflow/im],
  ['finance', /financial|investment/i],
  ['roadmap', /^##\s+.*roadmap/im],
  ['playbook', /^##\s+.*(playbook|implementation)/im],
  ['security', /security|privacy/i],
  ['sources', /source/i],
];

const GENERIC_WORKFLOW = /a person, existing system|person keeps the system|person keeps the existing system/i;

function titleAppearsUnlabeled(markdown, title) {
  const text = String(markdown || '');
  const needle = String(title || '');
  if (!needle || !text.includes(needle)) return false;
  let from = 0;
  while (from < text.length) {
    const index = text.indexOf(needle, from);
    if (index === -1) return false;
    const window = text.slice(Math.max(0, index - 280), Math.min(text.length, index + needle.length + 280));
    if (!/hypothesis, not a confirmed customer fact|did not confirm/i.test(window)) return true;
    from = index + needle.length;
  }
  return false;
}

function checkReport(report, extras = {}) {
  const failures = [];
  const markdown = String(report?.markdown || '');
  const rendered = `${markdown}\n${extras.renderedText || ''}`;
  const words = markdown.split(/\s+/).filter(Boolean).length;

  if (!report || report.methodology?.model_called === false || report.methodology?.degraded_fallback === true) {
    failures.push({ code: 'degraded_fallback', detail: 'No model produced this report. A deterministic draft cannot be published as a premium assessment.' });
  }

  for (const [name, pattern] of REQUIRED_HEADINGS) {
    if (!pattern.test(markdown)) failures.push({ code: 'missing_section', detail: name });
  }

  if (GENERIC_WORKFLOW.test(rendered)) {
    failures.push({ code: 'generic_workflow', detail: 'The rendered workflow is a placeholder, not the operating steps.' });
  }

  const graphs = Array.isArray(report?.workflows) ? report.workflows : [];
  if (!graphs.length) {
    failures.push({ code: 'missing_workflow_graph', detail: 'No structured workflow graph is attached to the report.' });
  }
  for (const graph of graphs) {
    for (const detail of semanticFailures(graph)) {
      const code = /unreachable|dangling|reject path|exception path/.test(detail) ? 'invalid_workflow_connection' : 'incomplete_workflow';
      failures.push({ code, detail });
    }
  }

  const supplier = (report?.opportunities || []).find((item) => item.id === 'supplier-bills' || /supplier bill/i.test(item.title || ''));
  if (supplier) {
    const blob = JSON.stringify(graphs).toLowerCase();
    if (!graphs.length || !blob.includes('supplier') || !blob.includes('sales invoice') || !blob.includes('expense')) {
      failures.push({ code: 'supplier_bill_collapsed', detail: 'A supplier-bill workflow must keep supplier bills, sales invoices, and paid expenses distinct.' });
    }
  }

  for (const plan of report?.plans || []) {
    const steps = plan.steps || [];
    if (steps.length < 6) failures.push({ code: 'thin_playbook', detail: plan.opportunity_id || 'plan' });
  }
  if (!(report?.plans || []).length) failures.push({ code: 'thin_playbook', detail: 'no plan' });

  const vendors = (report?.research || []).flatMap((bundle) => bundle.vendors || []);
  if (!vendors.length) failures.push({ code: 'missing_vendor_research', detail: 'No vendor records.' });
  const priced = vendors.filter((vendor) => vendor.price != null || vendor.pricing_scenario);
  if (vendors.length && !priced.length) {
    failures.push({ code: 'pricing_not_modeled', detail: 'Every vendor price is empty and no labeled price scenario is stored.' });
  }
  for (const vendor of vendors) {
    if (vendor.price != null && !(vendor.claims || []).some((claim) => claim.state === 'verified_documentation' && claim.supports_price)) {
      failures.push({ code: 'unsupported_price', detail: vendor.slug || vendor.name });
    }
  }

  for (const bundle of report?.research || []) {
    const forbiddenPost = (report.profile?.forbidden || []).includes('auto_post_ledger');
    for (const tool of bundle.tool_policy?.allow || []) {
      if (forbiddenPost && /create_invoice|delete|refund|send/i.test(tool.name || '')) {
        failures.push({ code: 'constraint_violation', detail: `${tool.slug}.${tool.name} is allowed while ledger posting or sending is forbidden` });
      }
    }
  }

  for (const item of report?.opportunities || []) {
    if (!item || (item.kind !== 'discovered' && item.kind !== 'strategic')) continue;
    const blob = `${item.hypothesis || ''} ${item.problem || ''}`;
    const labeled = /hypothesis, not a confirmed customer fact/i.test(blob) || /did not confirm/i.test(blob);
    if (!labeled) {
      failures.push({ code: 'unconfirmed_as_fact', detail: item.id || item.title || 'discovered opportunity' });
    }
    if (item.title && titleAppearsUnlabeled(markdown, item.title)) {
      failures.push({ code: 'unconfirmed_as_fact', detail: `${item.id || item.title} is not labeled as a hypothesis in the report` });
    }
    if (item.title && extras.renderedText && titleAppearsUnlabeled(String(extras.renderedText).replace(/<[^>]+>/g, ' '), item.title)) {
      failures.push({ code: 'unconfirmed_as_fact', detail: `${item.id || item.title} is not labeled as a hypothesis in the rendered assessment` });
    }
    if (/the company already sends marketing mail|staff write similar status emails from the books/i.test(blob)
      && !/hypothesis|did not confirm/i.test(blob)) {
      failures.push({ code: 'unconfirmed_as_fact', detail: `${item.id || item.title} states an unconfirmed workflow as fact` });
    }
  }
  if (/(^|\n)[^\n]*(staff write similar status emails from the books|the company already sends marketing mail)/i.test(markdown)
    && !/hypothesis, not a confirmed customer fact:[^\n]*(staff write similar status emails from the books|the company already sends marketing mail)/i.test(markdown)) {
    failures.push({ code: 'unconfirmed_as_fact', detail: 'report states an unconfirmed workflow as fact' });
  }

  for (const record of report?.recommendations || []) {
    const gaps = (record.mandatory_gaps || record.intelligence_trace?.mandatory_gaps || []).filter((gap) => gap && gap !== 'human_approval');
    if (gaps.length && /next action: configure the current software/i.test(record.next_action || '')) {
      failures.push({ code: 'unverified_mandatory_recommendation', detail: record.opportunity_id });
    }
    if (gaps.length && record.path === 'configure_existing') {
      failures.push({ code: 'unverified_mandatory_recommendation', detail: `${record.opportunity_id} stored an unconditional path` });
    }
    if (gaps.length && (record.path === 'specialized_app' || record.path === 'nocode')
      && !/unresolved mandatory capabilities/i.test(record.next_action || '')) {
      failures.push({ code: 'unverified_mandatory_recommendation', detail: record.opportunity_id });
    }
    if (record.path === 'mcp_agent' && /do not start with an agent connection/i.test(record.next_action || '')) {
      failures.push({ code: 'recommendation_conflict', detail: record.opportunity_id });
    }
    for (const capability of record.verified_capabilities || []) {
      if (/win-rar\.com|cnn\.com|search\.yahoo\.com|invoice-generator\.com|invoicehome\.com/i.test(capability.url || '')) {
        failures.push({ code: 'irrelevant_evidence', detail: capability.url });
      }
    }
  }
  for (const record of report?.recommendations || []) {
    const gaps = (record.mandatory_gaps || record.intelligence_trace?.mandatory_gaps || []).filter((gap) => gap && gap !== 'human_approval');
    if (!gaps.length || !record.opportunity_id) continue;
    const conflict = new RegExp(`${record.opportunity_id}[^\\n]{0,240}configure the current software`, 'i');
    if (conflict.test(markdown) || /next action: configure the current software/i.test(record.next_action || '')) {
      failures.push({ code: 'recommendation_conflict', detail: `${record.opportunity_id} still tells the customer to configure current software while mandatory capabilities remain unverified` });
    }
  }

  for (const item of report?.finance || []) {
    for (const pool of item.pools || []) {
      const weekly = expectedWeekly(pool, report);
      if (weekly != null && pool.weekly_usd != null && Math.abs(weekly - pool.weekly_usd) > 0.02) {
        failures.push({ code: 'finance_mismatch', detail: `${item.opportunity_id} weekly ${pool.weekly_usd} does not match ${weekly}` });
      }
    }
  }

  return {
    acceptable: failures.length === 0,
    failures,
    word_count: words,
    word_count_is_not_the_gate: true,
  };
}

function expectedWeekly(pool, report) {
  const workflow = (report?.profile?.workflows || []).find((item) => item.id === pool.id);
  if (!workflow) return null;
  const hours = Number(workflow.hours_per_week);
  const rate = Number(workflow.hourly_rate_usd);
  const people = Number(workflow.people);
  if (!Number.isFinite(hours) || !Number.isFinite(rate)) return null;
  if (workflow.hours_are_total) return Math.round(hours * rate * 100) / 100;
  if (!Number.isFinite(people)) return null;
  return Math.round(people * hours * rate * 100) / 100;
}

function checkRenderedParity(report, renderedText) {
  const failures = [];
  const norm = String(renderedText || '').replace(/\s+/g, ' ');
  if (report?.company_name && !norm.includes(report.company_name)) {
    failures.push({ code: 'pdf_missing_content', detail: 'company name is not in the rendered assessment' });
  }
  for (const item of report?.opportunities || []) {
    if (item.title && !norm.includes(item.title)) {
      failures.push({ code: 'pdf_missing_content', detail: item.title });
    }
    if (item.title && (item.kind === 'discovered' || item.kind === 'strategic') && titleAppearsUnlabeled(norm, item.title)) {
      failures.push({ code: 'unconfirmed_as_fact', detail: `${item.id || item.title} is not labeled as a hypothesis in the rendered assessment` });
    }
  }
  const graphText = JSON.stringify(report?.workflows || []);
  if (GENERIC_WORKFLOW.test(norm) && !GENERIC_WORKFLOW.test(graphText)) {
    failures.push({ code: 'rendered_generic_workflow', detail: 'The render contains a placeholder workflow that the structured report does not.' });
  }
  return { ok: failures.length === 0, failures };
}

function assertPublishable(report, extras) {
  const result = checkReport(report, extras);
  if (!result.acceptable) {
    const error = new Error(`Assessment is not publishable: ${result.failures.map((item) => item.code).join(', ')}`);
    error.code = 'not_publishable';
    error.quality = result;
    throw error;
  }
  return result;
}

module.exports = { checkReport, checkRenderedParity, assertPublishable, REQUIRED_HEADINGS, GENERIC_WORKFLOW };
