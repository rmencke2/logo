'use strict';

const fs = require('fs');
const path = require('path');
const { analyzeProfile } = require('../assessmentEngine/profile');
const { scoreReadiness } = require('../assessmentEngine/readiness');
const { portfolio } = require('./portfolio');
const { combinedFinance } = require('./finance');
const { technologyStrategy } = require('./technology');
const { roadmap } = require('./roadmap');
const { solutionArchitecture, preferredFromPlaybook } = require('./solution');
const { clarificationForBlueprint } = require('./clarify');
const { forbiddenNouns } = require('../playbook/scopedActions');

function preferredFromPlaybookSafe(playbook) {
  return preferredFromPlaybook(playbook, playbook?.configuration_guidance?.documented_path?.product);
}

const ROOT = path.join(__dirname, '..', '..');
const SUPPORT_PACKET = path.join(ROOT, 'docs/assessment/phase-6u/fieldnote-support-drafts/Fieldnote-support-drafts-playbook.json');
const SUPPORT_ARCHIVE = path.join(ROOT, 'docs/assessment/phase-6u/fieldnote-support-drafts/research-archive.json');
const SALES_PACKET = path.join(ROOT, 'docs/assessment/phase-7b/fieldnote-sales-notes/Fieldnote-sales-notes-playbook.json');
const SALES_ARCHIVE = path.join(ROOT, 'docs/assessment/phase-7b/fieldnote-sales-notes/research-archive.json');
const SALES_LEDGER = path.join(ROOT, 'docs/assessment/phase-7b/fieldnote-sales-notes/evidence-ledger.json');

const PLAYBOOK_SOURCES = Object.freeze({
  fieldnote: [
    {
      id: 'support-drafts',
      key: 'support_drafts',
      packet: SUPPORT_PACKET,
      archive: SUPPORT_ARCHIVE,
      source: 'docs/assessment/phase-6u/fieldnote-support-drafts/',
      toolkit: path.join(ROOT, 'docs/assessment/phase-6u/fieldnote-support-drafts/toolkit'),
      prefix: 'support-',
    },
    {
      id: 'sales-notes',
      key: 'sales_notes',
      packet: SALES_PACKET,
      archive: SALES_ARCHIVE,
      ledger: SALES_LEDGER,
      source: 'docs/assessment/phase-7b/fieldnote-sales-notes/',
      toolkit: path.join(ROOT, 'docs/assessment/phase-7b/fieldnote-sales-notes/toolkit'),
      prefix: 'sales-',
    },
  ],
  'harbor-ledger': [
    {
      id: 'supplier-bills',
      key: 'supplier_bills',
      packet: path.join(ROOT, 'docs/assessment/phase-6t2/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.json'),
      archive: path.join(ROOT, 'docs/assessment/phase-6t2/harbor-ledger-supplier-bills/research-archive.json'),
      ledger: path.join(ROOT, 'docs/assessment/phase-6t2/harbor-ledger-supplier-bills/evidence-ledger.json'),
      source: 'docs/assessment/phase-6t2/harbor-ledger-supplier-bills/',
      toolkit: path.join(ROOT, 'docs/assessment/phase-6t2/harbor-ledger-supplier-bills/toolkit'),
      prefix: 'bills-',
    },
  ],
  'northline-goods': [
    {
      id: 'order-status',
      key: 'order_status',
      packet: path.join(ROOT, 'docs/assessment/phase-6u/northline-goods-order-status/Northline-Goods-order-status-playbook.json'),
      archive: path.join(ROOT, 'docs/assessment/phase-6u/northline-goods-order-status/research-archive.json'),
      ledger: path.join(ROOT, 'docs/assessment/phase-6u/northline-goods-order-status/evidence-ledger.json'),
      source: 'docs/assessment/phase-6u/northline-goods-order-status/',
      toolkit: path.join(ROOT, 'docs/assessment/phase-6u/northline-goods-order-status/toolkit'),
      prefix: 'status-',
    },
  ],
  'redcedar-freight': [
    {
      id: 'shipment-status',
      key: 'shipment_status',
      packet: path.join(ROOT, 'docs/assessment/phase-7c/redcedar-freight-shipment-status/Redcedar-Freight-shipment-status-playbook.json'),
      archive: path.join(ROOT, 'docs/assessment/phase-7c/redcedar-freight-shipment-status/research-archive.json'),
      ledger: path.join(ROOT, 'docs/assessment/phase-7c/redcedar-freight-shipment-status/evidence-ledger.json'),
      source: 'docs/assessment/phase-7c/redcedar-freight-shipment-status/',
      toolkit: path.join(ROOT, 'docs/assessment/phase-7c/redcedar-freight-shipment-status/toolkit'),
      prefix: 'ship-',
    },
  ],
});

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function loadSupportPlaybook() {
  return readJson(SUPPORT_PACKET);
}

function loadSalesPlaybook() {
  return fs.existsSync(SALES_PACKET) ? readJson(SALES_PACKET) : null;
}

const EXCERPT_STOP = new Set(['this', 'that', 'with', 'from', 'your', 'have', 'will', 'into', 'then', 'than', 'when', 'what', 'which', 'their', 'about', 'after', 'before', 'using', 'used']);
const EXCERPT_CHROME = /skip to (main )?content|developers hub getting started|case study|start free trial|view demo|sign in|log in|cookie|all rights reserved|portugu[eê]s|fran[cç]ais|deutsch|search ⌘|hobby-abuse|copy for llm|written by |updated (this|last)|explore intuit|start for free|quickbookshelp|shopify protect|latest updates|all collections|knowledge base|documentation index|related articles|table of contents|outdated browser|no items found|last updated|available with any of the following|help center experience|disappointed reaction|meet the brands|discover what.?s new|user zone|register now|bestsellers|read the case study|watch video|get started free|navigation notes|learn more at the gmail help center/i;

function decodeEntities(value) {
  return String(value || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#x27;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

function sourcesFrom(playbook, archivePath, ledgerPath, prefix) {
  const archive = archivePath && fs.existsSync(archivePath) ? readJson(archivePath) : { pages: [] };
  const pages = new Map((archive.pages || []).map((page) => [page.url, page]));
  const ledger = ledgerPath && fs.existsSync(ledgerPath) ? readJson(ledgerPath) : null;
  const items = ledger?.pages || playbook?.evidence_ledger || [];
  return items.map((item, index) => {
    const page = pages.get(item.url) || {};
    const claim = item.claim || item.question || page.question || page.name || '';
    return {
      ...item,
      id: prefix ? `${prefix}${index + 1}` : (item.id || `E${index + 1}`),
      retrieved_at: item.retrieved_at || page.retrieved_at || null,
      verification_status: item.verification_status || 'documentation_retrieved',
      excerpt: readableExcerpt(page.text || item.excerpt || page.excerpt || '', claim),
    };
  });
}

function sentenceStart(text, index) {
  const slice = text.slice(0, index);
  const marks = [slice.lastIndexOf('. '), slice.lastIndexOf('? '), slice.lastIndexOf('! '), slice.lastIndexOf(': ')];
  const start = Math.max(...marks);
  return start >= 0 ? start + 2 : 0;
}

function readableExcerpt(value, claim) {
  const text = decodeEntities(String(value || ''))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#*_`]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return '';
  if (/pric|plan/i.test(claim || '')) {
    const priced = text.match(/Starter starts at \$[0-9]+(?:\.[0-9]+)?\s*\/\s*month[\s\S]{0,80}?Standard starts at \$[0-9]+(?:\.[0-9]+)?\s*\/\s*month[\s\S]{0,80}?Premium starts at \$[0-9]+(?:\.[0-9]+)?\s*\/\s*month/i)
      || text.match(/\$\s*[0-9]+(?:\.[0-9]+)?\s*Per Month[\s\S]{0,90}?billed annually/i)
      || text.match(/(?:Basic|Starter|Standard) \$[0-9]+(?:\.[0-9]+)? ?\/mo(?: \$[0-9]+(?:\.[0-9]+)? ?\/mo)?/)
      || text.match(/\$\s*(?!1\b)[0-9]+(?:\.[0-9]+)?\s*\/\s*month/)
      || text.match(/\$\s*[0-9]+(?:\.[0-9]+)?\s*\/\s*month/);
    if (priced) return priced[0].replace(/\s+/g, ' ').trim().slice(0, 280);
  }
  const keywords = String(claim || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 3 && !EXCERPT_STOP.has(word));
  const lower = text.toLowerCase();
  const aboutPrice = /pric|plan|seat|cost/i.test(claim || '');
  const prose = (sentence) => {
    const words = sentence.split(/\s+/).filter(Boolean);
    return sentence.length >= 50
      && words.length >= 8
      && /^[A-Z$]/.test(sentence)
      && !EXCERPT_CHROME.test(sentence)
      && !/[{}]/.test(sentence)
      && !/(?:\b\d+\b.*){12,}/.test(sentence)
      && /\b(can|is|are|use|click|select|save|saves|saved|saving|draft|drafts|publish|upload|search|note|order|bill|plan|price|month|review)\b/i.test(sentence);
  };
  let best = { score: -Infinity, excerpt: '' };
  const consider = (excerpt) => {
    const cleaned = excerpt.replace(/^[^A-Za-z0-9$]+/, '').trim();
    if (EXCERPT_CHROME.test(cleaned.slice(0, 90))) return;
    if (cleaned.length < 70 && /\?$/.test(cleaned)) return;
    if (/\|/.test(cleaned) && cleaned.split(/\s+/).length < 16) return;
    if (!prose(cleaned) && cleaned.length < 50) return;
    const excerptLower = cleaned.toLowerCase();
    const hits = keywords.reduce((sum, word) => sum + (excerptLower.includes(word) ? 1 : 0), 0);
    let score = hits * 6;
    if (prose(cleaned)) score += 6;
    if (/\$\d/.test(cleaned) && /\/mo|month|seat|credit|plan|price/i.test(cleaned) && (hits > 0 || /pric|plan|seat/i.test(claim || ''))) score += 5;
    if (/pric|plan|seat/i.test(claim || '') && !/\/mo|month|seat|plan|price|credit/i.test(cleaned)) score -= 6;
    if (!aboutPrice && /\$\d/.test(cleaned)) score -= 12;
    if (/automatically saves|per month|per seat|save note|orders page|click search|pay monthly|basic \$/i.test(cleaned)) score += 10;
    if (EXCERPT_CHROME.test(cleaned.slice(0, 90))) score -= 14;
    if (/(?:\b\d+\b.*){12,}/.test(cleaned)) score -= 12;
    if (keywords.length && hits === 0 && !/\$\d/.test(cleaned)) score -= 10;
    if (score > best.score) best = { score, excerpt: cleaned };
  };
  const sentences = text.split(/(?<=[.!?])\s+/).map((part) => part.trim()).filter(Boolean);
  for (const sentence of sentences) consider(sentence);
  for (const needle of ['automatically saves', 'pay monthly', 'basic $', 'starts at $', '$14.99', 'per month', 'per seat', 'orders page', 'save note', 'upload from computer', 'simple start', 'publish to', 'click search', 'bronze']) {
    const hit = lower.indexOf(needle);
    if (hit < 0) continue;
    const start = sentenceStart(text, hit);
    const excerpt = hit - start > 160 ? text.slice(Math.max(0, hit - 48), hit + 192) : text.slice(start, start + 240);
    consider(excerpt);
    if (best.excerpt && best.excerpt.toLowerCase().includes(needle)) best.score += 8;
  }
  if (best.excerpt && best.score >= 6 && !EXCERPT_CHROME.test(best.excerpt.slice(0, 90))) {
    return best.excerpt.replace(/\s+On this page[\s\S]*$/, '').slice(0, 280);
  }
  for (const word of keywords) {
    const hit = lower.indexOf(word);
    if (hit < 0) continue;
    const after = text.slice(hit).split(/(?<=[.!?])\s+/).find((part) => prose(part.trim()));
    if (after) return after.trim().slice(0, 280);
  }
  const fallback = sentences.find((part) => prose(part) && !EXCERPT_CHROME.test(part.slice(0, 90)))
    || sentences.find((part) => part.length >= 40 && /^[A-Z$]/.test(part) && !EXCERPT_CHROME.test(part.slice(0, 90)));
  return (fallback || 'The retrieved page did not yield a clean excerpt. Use the linked source.').slice(0, 280);
}

function normalizeComparisonRow(row) {
  const documented = row.documented
    || row.published_information
    || row.tradeoff
    || row.fit
    || [row.extract_document_data, row.create_unpaid_supplier_bill, row.human_approval, row.setup_and_constraints].filter(Boolean).join(' ')
    || row.rationale
    || row.role
    || '';
  const unverified = row.unverified
    || row.not_verified
    || row.gap
    || row.limits
    || (documented ? 'Account behavior is untested. Documentation is not account proof.' : (row.validation || ''));
  return {
    ...row,
    documented,
    unverified,
    gap: unverified,
  };
}

function joinGate(value) {
  if (Array.isArray(value)) return value.filter(Boolean).join(' ');
  return value || '';
}

function normalizeGoNoGo(gate) {
  if (!gate) return null;
  return {
    ...gate,
    now: gate.now || gate.go_now || gate.go_for_controlled_pilot || '',
    live_pilot_gate: joinGate(gate.live_pilot_gate || gate.go_to_limited_assisted_pilot || gate.go_to_limited_live_pilot_if || gate.go_to_continue || gate.go_for_limited_assisted_use),
    expansion_gate: joinGate(gate.expansion_gate || gate.go_to_expansion || gate.go_to_routine_use_if || gate.purchase_gate || gate.go_for_purchase),
    fallback: gate.fallback || gate.no_go || gate.no_go_for_assisted_use || '',
  };
}

function manualBaseline(playbook) {
  if (playbook?.workflows?.first_manual_dry_run) return playbook.workflows.first_manual_dry_run;
  if (playbook?.workflows?.improved_manual) return playbook.workflows.improved_manual;
  const manualAlt = (playbook?.alternatives || []).find((item) => /manual/i.test(item.option || item.path || ''));
  const text = manualAlt?.use || manualAlt?.tradeoff;
  return text ? { steps: [text] } : null;
}

function workflowView(id, playbook, fallbackCurrent) {
  return {
    id,
    current: (() => {
      const raw = playbook?.workflows?.current || fallbackCurrent;
      const text = typeof raw === 'string'
        ? raw
        : raw?.confirmed || raw?.inputs || raw?.description
          || playbook?.customer_facts?.workflows?.[0]?.statement
          || playbook?.business_opportunity?.scope
          || '';
      const statement = String(text).replace(/The commercial decision record identifies Intercom as the current support inbox\./, 'Intercom is the current support inbox.');
      const volume = playbook?.customer_facts?.workflows?.[0]?.volume;
      return volume && !statement.includes(volume) ? `${statement} Stated volume: ${volume}.` : statement;
    })(),
    improved_manual: playbook?.workflows?.first_manual_dry_run || (id === 'support-drafts'
      ? {
        steps: [
          'Build an approved article index and a reply template.',
          'Open a test conversation, find the approved article, and write the reply by hand.',
          'A person reviews and sends. Record minutes and whether anything was delivered early.',
        ],
      }
      : manualBaseline(playbook)),
    proposed: playbook?.workflows?.proposed || null,
  };
}

function playbookChapter(playbook, extras) {
  return {
    depth: 'detailed_playbook',
    source: extras.source,
    recommendation_status: playbook.recommendation_status,
    documented_path: playbook.configuration_guidance?.documented_path || playbook.commercial_decision_record?.documented_implementation_path,
    first_action: playbook.strategy?.first_action,
    human_gate: extras.human_gate,
    current_workflow: extras.current_workflow,
    improved_manual_baseline: extras.improved_manual_baseline,
    ai_assisted_target: extras.ai_assisted_target,
    technology_strategy: extras.technology_strategy,
    implementation_path: extras.implementation_path,
    expected_outcome: extras.expected_outcome,
    checklist: playbook.implementation_checklist || [],
    configuration_steps: (playbook.implementation_facts || []).length
      ? playbook.implementation_facts
      : (playbook.configuration_guidance?.documented_path
        ? [{
          product: playbook.configuration_guidance.documented_path.product,
          feature: 'Documented save path',
          menu_or_configuration_path: playbook.configuration_guidance.documented_path.path,
          setup_instructions: [playbook.configuration_guidance.documented_path.path],
          expected_result: extras.human_gate,
          source_url: playbook.configuration_guidance.documented_path.source_url,
        }]
        : []),
    configuration_guidance: playbook.configuration_guidance?.steps || [],
    comparison_rows: (playbook.product_comparisons || playbook.deliverable_completeness?.comparison_rows || []).map(normalizeComparisonRow),
    commercial_rows: playbook.deliverable_completeness?.commercial_rows || [],
    alternatives: playbook.alternatives || [],
    restrictions: playbook.deliverable_completeness?.restrictions || [],
    pilot_tests: playbook.pilot_test_suite || [],
    measurement: playbook.measurement_toolkit || null,
    go_no_go: normalizeGoNoGo(playbook.go_no_go),
    exceptions: playbook.human_approval_and_exceptions || null,
    conditional_branches: playbook.conditional_branches || [],
    strategy: playbook.strategy || null,
    target_outcome: playbook.target_outcome || null,
    excluded: extras.excluded,
    solution_architecture: extras.solution_architecture || null,
  };
}

function fieldnoteSolutions(supportPlaybook, salesPlaybook, profile) {
  return {
    'support-drafts': solutionArchitecture({
      opportunityId: 'support-drafts',
      playbook: supportPlaybook,
      profile,
      extras: {
        preferred_target_technology: 'Intercom Inbox drafting from approved Intercom and Notion sources, with Intercom Copilot as the preferred later conditional drafting product',
        fallback_product: 'Intercom',
        model_role: 'Search only approved Intercom and Notion sources and prepare an unsent reply with source references. Do not send, refund, or answer automatically.',
        tool_sources: ['Intercom Inbox', 'Approved Notion pages'],
        excluded_data: ['payment data', 'refunds', 'unapproved sources', 'GitHub', 'the whole Notion workspace'],
        human_controls: 'A person reviews, edits, and sends every reply. Copilot stays off for the first dry run.',
        immediate_pilot_actions: [
          'Run the Inbox composer dry run with Copilot off.',
          'Build the approved article allowlist.',
          'Test a restricted draft only after the human-send gate is shown.',
        ],
        conditional_implementation_eligibility: 'Copilot is the preferred later conditional drafting product. It is eligible only after approved-source isolation, payment-data exclusion, and human-only sending are shown. An unverified Fieldnote account does not erase that preferred target. Copilot is not represented as currently compatible, available, or safe for this account.',
      },
    }),
    'sales-notes': solutionArchitecture({
      opportunityId: 'sales-notes',
      playbook: salesPlaybook,
      profile,
      extras: {
        preferred_target_technology: 'HubSpot seller-saved note draft, with Breeze Assistant as the preferred later conditional drafting product',
        fallback_product: 'HubSpot',
        model_role: 'Turn eligible conversation information into a structured HubSpot note draft. Do not write to HubSpot, send, or receive payment data.',
        tool_sources: ['HubSpot record', 'Seller-supplied eligible conversation notes'],
        excluded_data: ['payment data', 'automatic CRM writes', 'a second CRM'],
        human_controls: 'The seller reviews, corrects, and intentionally saves every note.',
        immediate_pilot_actions: [
          'Time the manual note template.',
          'Verify seller permissions on a test record.',
          'Test a restricted draft that cannot write to HubSpot.',
        ],
        conditional_implementation_eligibility: 'Breeze Assistant is the preferred later conditional drafting product. HubSpot MCP stays a restricted lookup candidate. Neither is enabled for the first dry run. An unverified Fieldnote account does not erase the preferred HubSpot target. No product is represented as currently compatible, available, or safe for this account.',
      },
    }),
  };
}

function defaultSummary(finance) {
  const combinedBase = finance.scenarios.find((row) => row.id === 'base');
  const supportBase = finance.pools.find((pool) => pool.opportunity_id === 'support-drafts')?.recoverable_capacity?.find((row) => row.id === 'base');
  const salesBase = finance.pools.find((pool) => pool.opportunity_id === 'sales-notes')?.recoverable_capacity?.find((row) => row.id === 'base');
  return [
    'Start with two confirmed workloads. Support drafts are about 53% of combined base capacity. Sales notes are about 47%. Both receive a detailed playbook.',
    'Support target: an assistant searches approved Intercom and Notion sources and prepares an unsent reply. A person sends every reply. Copilot stays off until source isolation is shown.',
    'Sales-note target: eligible conversation information becomes a structured HubSpot note draft. The seller reviews, corrects, and intentionally saves it. The draft cannot write to HubSpot.',
    'Buy nothing. Fireflies, Otter, and Gong stay held comparison options. Billing lookup remains a hypothesis.',
    `Combined base recoverable capacity is $${Number(combinedBase.monthly_capacity_usd).toLocaleString('en-US')} a month, of which support is $${Number(supportBase.monthly_usd).toLocaleString('en-US')} and sales notes are $${Number(salesBase.monthly_usd).toLocaleString('en-US')}. That figure is capacity, not cash. It is not attributed to the improved manual process.`,
  ].join(' ');
}

function genericSummary(profile, items, finance, playbooks = {}) {
  const combinedBase = finance.scenarios.find((row) => row.id === 'base');
  const confirmed = items.filter((item) => item.kind === 'confirmed');
  const decisions = Object.values(playbooks).map((playbook) => playbook?.strategy?.decision).filter(Boolean);
  const lines = [
    `Start with the confirmed workloads for ${profile.company_name}.`,
    ...confirmed.map((item) => `${item.title} is ${item.modeled_value_share == null ? 'unmeasured' : `${Math.round(item.modeled_value_share * 100)}%`} of confirmed base capacity and receives ${item.depth === 'detailed_playbook' ? 'a detailed playbook' : 'exploratory guidance'}.`),
    ...decisions,
    'Buy nothing. Production and purchase stay unauthorized. The improved manual baseline is a control, not the AI solution.',
  ];
  if (combinedBase?.monthly_capacity_usd != null) {
    lines.push(`Combined base recoverable capacity is $${Number(combinedBase.monthly_capacity_usd).toLocaleString('en-US')} a month. That figure is capacity, not cash. It is not attributed to the improved manual process.`);
  }
  return lines.join(' ');
}

function businessSummary(profile, rawProfile) {
  const stack = (profile.stack || []).map((item) => item.name).join(', ');
  const workflows = (profile.workflows || []).map((item) => item.statement).join(' ');
  const volumes = (profile.workflows || []).map((item) => item.volume).filter(Boolean);
  const residency = rawProfile.residency_required || profile.residency_required;
  return `${profile.company_name} is a ${profile.people}-person ${profile.region} ${profile.industry} business. ${rawProfile.business_model || profile.business_model || ''} Stack: ${stack || 'none named'}. ${workflows}${volumes.length ? ` Stated volume: ${volumes.join('; ')}.` : ''}${residency ? ` Required residency: ${residency}.` : ''} Technical capacity: ${profile.technical || 'unknown'}. New-software ceiling: ${profile.budget_monthly_usd == null ? 'unknown' : `$${profile.budget_monthly_usd}`}. Horizon: ${rawProfile.horizon_days ?? profile.horizon_days ?? 'unknown'} days. Current software spend and current plans are unknown.`;
}

function chapterFromPlaybook(playbook, source, finance, opportunityId) {
  const base = finance.pools.find((pool) => pool.opportunity_id === opportunityId)?.recoverable_capacity?.find((row) => row.id === 'base');
  const current = typeof playbook.workflows?.current === 'string'
    ? playbook.workflows.current
    : playbook.workflows?.current?.confirmed
      || playbook.workflows?.current?.description
      || playbook.business_opportunity?.current_process
      || playbook.customer_facts?.workflows?.[0]?.statement
      || playbook.business_opportunity?.scope
      || '';
  const volume = playbook.customer_facts?.workflows?.[0]?.volume;
  const currentWithVolume = volume && !String(current).includes(volume) ? `${current} Stated volume: ${volume}.` : current;
  const manualRecord = manualBaseline(playbook);
  const manual = manualRecord?.steps
    ? manualRecord.steps.join(' ')
    : manualRecord?.description || manualRecord?.note
      || 'Use the documented manual path and keep a person on the consequential action.';
  const rawTarget = playbook.target_outcome?.deliverable || playbook.target_outcome?.operational || playbook.strategy?.decision || '';
  const target = /draft|assistant|extract/i.test(rawTarget)
    ? rawTarget
    : `${rawTarget} A drafting step prepares that unsent text from facts a person has already verified. The improved manual baseline is not that drafting step.`.trim();
  return playbookChapter(playbook, {
    source,
    human_gate: playbook.business_opportunity?.human_gate || playbook.human_approval_and_exceptions?.rule || 'A person keeps the consequential action.',
    current_workflow: currentWithVolume,
    improved_manual_baseline: `${manual} This is the comparator. It is not the AI solution.`,
    ai_assisted_target: target,
    technology_strategy: playbook.strategy?.decision || '',
    implementation_path: playbook.strategy?.first_action || '',
    expected_outcome: base?.monthly_usd != null
      ? `Base recoverable capacity is $${Math.round(base.monthly_usd).toLocaleString('en-US')} a month if the assisted target reduces eligible time. That figure is capacity, not cash, and it is not attributed to the improved manual baseline.`
      : 'Capacity is unknown until hours and rate are stated.',
    excluded: playbook.business_opportunity?.out_of_scope || [],
  });
}

function composeFieldnote({ profile: rawProfile, salesEvidence, narrative }) {
  const profile = analyzeProfile(rawProfile);
  profile.id = rawProfile.id;
  profile.budget_monthly_usd = rawProfile.budget_monthly_usd;
  profile.software_spend_monthly_usd = rawProfile.software_spend_monthly_usd ?? null;
  const supportPlaybook = loadSupportPlaybook();
  const salesPlaybook = loadSalesPlaybook();
  const items = portfolio(profile);
  const finance = combinedFinance(profile);
  const technology = technologyStrategy(profile, supportPlaybook, salesPlaybook);
  const plan = roadmap(profile, items);
  const readiness = scoreReadiness(profile, []);
  const supportBase = finance.pools.find((pool) => pool.opportunity_id === 'support-drafts')?.recoverable_capacity?.find((row) => row.id === 'base');
  const salesBase = finance.pools.find((pool) => pool.opportunity_id === 'sales-notes')?.recoverable_capacity?.find((row) => row.id === 'base');
  const combinedBase = finance.scenarios.find((row) => row.id === 'base');
  const salesSources = salesPlaybook
    ? sourcesFrom(salesPlaybook, SALES_ARCHIVE, SALES_LEDGER, 'N-E')
    : (salesEvidence?.pages || []);
  const solutions = fieldnoteSolutions(supportPlaybook, salesPlaybook, profile);
  const clarification = clarificationForBlueprint(profile);
  return {
    schema_version: 'blueprint-1',
    company_name: profile.company_name,
    synthetic_profile: true,
    purchase_authorized: false,
    commercial_release_approved: false,
    price_usd: 49,
    selection: {
      business: 'Fieldnote',
      reason: 'Fieldnote is the accepted complete-blueprint benchmark. Harbor Ledger, Northline Goods, and the unseen profile are composed with the same architecture.',
    },
    customer_facts: {
      ...(rawProfile.assessment ? { customer_id: rawProfile.id, assessment: rawProfile.assessment } : {}),
      company_name: profile.company_name,
      industry: profile.industry,
      people: profile.people,
      region: profile.region,
      technical: profile.technical,
      budget_monthly_usd: profile.budget_monthly_usd,
      horizon_days: rawProfile.horizon_days ?? profile.horizon_days ?? null,
      goals: rawProfile.goals || profile.goals || [],
      business_model: rawProfile.business_model || profile.business_model || null,
      stack: profile.stack.map((item) => item.name),
      forbidden: profile.forbidden,
      workflows: profile.workflows,
    },
    executive_decision_summary: narrative?.executive_decision_summary || defaultSummary(finance),
    business_assessment_and_readiness: {
      summary: 'Fieldnote is a 150-person US SaaS company that sells B2B software with a support team and a sales team. It has an engineering team, a $2,000 monthly new-software ceiling, and a 90-day horizon. The stated goal is to draft replies and notes without refunds or payment data in prompts. Support time is $80 an hour. Sales time is $90 an hour. Current software spend and current plans are unknown.',
      readiness,
      readiness_explanation: `Readiness scores stated business facts, named software, workflow statements, technical capacity, budget and horizon, and forbidden actions. The sum is ${readiness.assessed_sum} of ${readiness.assessed_max}. Evidence completeness is scored separately and is not added to this total.`,
      readiness_dimensions: readiness.dimensions,
      unknowns: [
        ...(profile.gaps || []),
        'Current Intercom, Notion, and HubSpot plans were not stated.',
        'Support ticket volume was not stated.',
        'Sales-note volume was not stated.',
        'Account permissions for Inbox send and HubSpot note save were not stated.',
      ],
    },
    opportunity_portfolio: items,
    technology_strategy: technology,
    solution_architectures: solutions,
    clarification,
    playbooks: {
      support_drafts: playbookChapter(supportPlaybook, {
        source: 'docs/assessment/phase-6u/fieldnote-support-drafts/',
        human_gate: 'A person sends every reply.',
        current_workflow: 'Six support people each spend five hours a week drafting replies in Intercom. Current search, review, and sending habits have not been measured.',
        improved_manual_baseline: 'Build an approved article index, use a reply template, and keep a person on every send. This reduces search waste. It is not the AI solution.',
        ai_assisted_target: 'The assistant reads the inbound message, searches only approved Intercom and Notion sources, and prepares an unsent draft with source references. A person reviews, edits, and sends. If sources do not support a reply, the case routes to a person.',
        technology_strategy: 'Reuse Intercom Inbox and Notion search. Leave Copilot off for the first dry run. Evaluate Copilot later only if approved-source isolation, payment-data exclusion, and human-only sending can be shown. Fin automatic answers stay off.',
        implementation_path: 'Dry-run the Inbox composer, validate the allowlist, then test a restricted draft. If those gates fail, stay with the improved manual process.',
        expected_outcome: `Base recoverable capacity is $${Number(supportBase?.monthly_usd).toLocaleString('en-US')} a month if the assisted draft reduces eligible drafting time. That figure is capacity, not cash, and it is not attributed to the manual index.`,
        excluded: ['Sales notes', 'Refunds', 'Payment data in prompts', 'Automatic customer replies', 'Copilot on the first dry run'],
        solution_architecture: solutions['support-drafts'],
      }),
      sales_notes: salesPlaybook
        ? playbookChapter(salesPlaybook, {
          source: 'docs/assessment/phase-7b/fieldnote-sales-notes/',
          human_gate: 'The seller reviews, corrects, and saves every note.',
          current_workflow: 'Eight account executives each spend three hours a week rewriting notes. Capture method, lookup steps, and note volume were not stated.',
          improved_manual_baseline: 'The seller fills the note template by hand, selects the HubSpot record, and clicks Save note. This is the comparator. It is not the AI solution.',
          ai_assisted_target: 'Eligible conversation information becomes a structured CRM note draft with company, contact, need, commitments, next step, and unknowns. The seller reviews, corrects, and intentionally saves. The draft cannot write to HubSpot.',
          technology_strategy: 'Start with HubSpot because it is already the CRM and the Save note path is documented. Breeze Assistant and HubSpot MCP stay conditional. Fireflies, Otter, and Gong stay held. Do not invent a new vendor recommendation.',
          implementation_path: 'Time the manual template, verify seller permissions on a test record, then test a restricted draft that cannot write, send, or receive payment data.',
          expected_outcome: `Base recoverable capacity is $${Number(salesBase?.monthly_usd).toLocaleString('en-US')} a month if the assisted draft reduces eligible rewriting time. That figure is capacity, not cash, and it is not attributed to the manual template.`,
          excluded: ['Automatic CRM writes', 'Payment data in prompts', 'Refunds', 'A second CRM', 'A new meeting-note purchase'],
          solution_architecture: solutions['sales-notes'],
        })
        : {
          depth: 'exploratory',
          status: 'sales_playbook_missing',
          guidance: ['The detailed sales-note playbook was not available. Do not invent HubSpot capabilities.'],
        },
      billing_lookup: {
        depth: 'held_hypothesis',
        label: 'Hypothesis, not a confirmed customer fact',
        guidance: [
          'Hypothesis, not a confirmed customer fact: support or finance staff might leave Intercom to check a Stripe plan.',
          'The profile did not confirm that workload, hours, or rate.',
          'Do not call Stripe refund tools. Keep payment data out of prompts.',
        ],
      },
    },
    workflows: [
      workflowView('support-drafts', supportPlaybook, supportPlaybook.workflows?.current),
      workflowView('sales-notes', salesPlaybook, salesPlaybook?.workflows?.current),
    ],
    combined_finance: finance,
    roadmap: plan,
    evidence_and_unresolved: {
      support_sources: sourcesFrom(supportPlaybook, SUPPORT_ARCHIVE, null, 'S-E'),
      sales_sources: salesSources,
      sales_retrieval_failures: salesEvidence?.failures || [],
      unresolved: [
        'Current Intercom, Notion, and HubSpot plans are unknown.',
        'Current software spend is unknown.',
        'Support volume is unknown.',
        'Sales-note volume is unknown.',
        'Sales-note HubSpot path is not account-verified.',
        'Breeze Assistant, HubSpot MCP, and seller permissions are documentation, not Fieldnote account proof.',
        'Hypothesis, not a confirmed customer fact: billing lookup is unconfirmed.',
      ],
    },
    planning_figures: {
      support_base_monthly_capacity_usd: supportBase?.monthly_usd ?? null,
      sales_base_monthly_capacity_usd: salesBase?.monthly_usd ?? null,
      combined_base_monthly_capacity_usd: combinedBase?.monthly_capacity_usd ?? null,
    },
    methodology: {
      model_called: Boolean(narrative?.model_called),
      degraded_fallback: !narrative?.model_called,
      reused_playbook: 'docs/assessment/phase-6u/fieldnote-support-drafts/',
      reused_sales_playbook: salesPlaybook ? 'docs/assessment/phase-7b/fieldnote-sales-notes/' : null,
      retrieval_cost_usd: 0,
      presentation_repair: true,
    },
    playbook_sources: PLAYBOOK_SOURCES.fieldnote,
  };
}

function composeGeneric({ profile: rawProfile, narrative }) {
  const profile = analyzeProfile(rawProfile);
  profile.id = rawProfile.id;
  profile.budget_monthly_usd = rawProfile.budget_monthly_usd;
  profile.software_spend_monthly_usd = rawProfile.software_spend_monthly_usd ?? null;
  profile.residency_required = rawProfile.residency_required || null;
  const sources = PLAYBOOK_SOURCES[rawProfile.id] || [];
  const loaded = {};
  for (const source of sources) {
    if (fs.existsSync(source.packet)) loaded[source.id] = readJson(source.packet);
  }
  const items = portfolio(profile, { playbooks: loaded, detailedIds: sources.map((item) => item.id) });
  const finance = combinedFinance(profile);
  const technology = technologyStrategy(profile, loaded);
  const plan = roadmap(profile, items, loaded);
  const readiness = scoreReadiness(profile, []);
  const clarification = clarificationForBlueprint(profile);
  const playbooks = {};
  const workflows = [];
  const evidence = { sources: [], unresolved: [...(profile.gaps || [])] };
  const solutions = {};
  for (const source of sources) {
    const playbook = loaded[source.id];
    if (!playbook) {
      playbooks[source.key] = {
        depth: 'exploratory',
        status: 'playbook_missing',
        guidance: [`The detailed ${source.id} playbook was not available. Do not invent product capabilities.`],
      };
      continue;
    }
    const chapter = chapterFromPlaybook(playbook, source.source, finance, source.id);
    const failedHelp = source.archive && fs.existsSync(source.archive)
      ? (readJson(source.archive).pages || []).filter((page) => page.refresh_failed && /help\.shipstation\.com/i.test(page.url || ''))
      : [];
    if (failedHelp.length) {
      chapter.comparison_rows = (chapter.comparison_rows || []).map((row) => row.product === 'ShipStation' ? {
        ...row,
        documented: 'ShipStation is already on the customer stack. Official help pages for shipment tracking, order status, and shipment records were not retrieved. This packet does not document a click path.',
        unverified: row.unverified || row.limits || 'Account behavior, carrier coverage, and the current plan remain unverified.',
        gap: row.unverified || row.limits || 'Account behavior, carrier coverage, and the current plan remain unverified.',
      } : row);
      chapter.documented_path = {
        product: 'ShipStation and Gmail',
        path: 'ShipStation lookup is the intended first path. Official help pages were not retrieved, so no ShipStation click path is documented. Gmail saves a draft. A person reviews the draft and sends it.',
      };
    }
    if (/person keeps the consequential action/i.test(chapter.human_gate || '')) {
      const forbidden = forbiddenNouns(profile.forbidden);
      chapter.human_gate = `A person keeps the consequential action.${forbidden ? ` Forbidden actions stay forbidden: ${forbidden}.` : ''}`;
    }
    const incumbents = (playbook.product_comparisons || [])
      .filter((row) => row.rank_class === 'incumbent' || (row.status === 'promising_conditional' && row.rank_class !== 'manual'))
      .map((row) => row.product)
      .filter((name) => name && !/manual/i.test(name));
    const architecture = solutionArchitecture({
      opportunityId: source.id,
      playbook,
      profile,
      extras: {
        preferred_target_technology: [preferredFromPlaybookSafe(playbook), playbook.strategy?.decision].filter(Boolean).join('. '),
        human_controls: chapter.human_gate,
        immediate_pilot_actions: playbook.strategy?.sequence || [playbook.strategy?.first_action].filter(Boolean),
        conditional_implementation_eligibility: failedHelp.length
          ? 'Eligible only after the customer records the current plan, permissions, and a supervised dry run. The preferred stack target stays conditional. Required capability pages were not retrieved, so this target is not evidence-backed yet. No product is represented as compatible, available, or safe without supporting evidence.'
          : 'Eligible only after the customer records the current plan, permissions, and a supervised dry run. An unverified account does not erase a preferred evidence-backed target. No product is represented as compatible, available, or safe without supporting evidence.',
        model_role: ({
          'supplier-bills': 'Extract supplier-bill fields into a reviewable draft. A person posts the unpaid bill. Do not pay, send, refund, or write the ledger.',
          'order-status': 'Draft an unsent order-status reply from Shopify facts a person has already verified. Do not send, refund, edit the order, or invent a status.',
          'shipment-status': 'Draft an unsent shipment-status reply from ShipStation facts a coordinator has already verified. Do not send, change a booking, or invent an ETA.',
        })[source.id] || 'Prepare reviewable draft text from facts a person has already verified. Do not send, post, refund, look up restricted records, or change the system of record.',
        tool_sources: [...new Set([
          ...incumbents,
          ...(profile.stack || []).map((item) => item.name).filter((name) => JSON.stringify(playbook).includes(name)),
        ])],
        excluded_data: (playbook.business_opportunity?.out_of_scope || profile.forbidden || []).map((item) => String(item).replace(/_/g, ' ')),
      },
    });
    chapter.solution_architecture = architecture;
    solutions[source.id] = architecture;
    playbooks[source.key] = chapter;
    workflows.push(workflowView(source.id, playbook, playbook.workflows?.current));
    evidence.sources.push(...sourcesFrom(playbook, source.archive, source.ledger, `${source.id.slice(0, 1).toUpperCase()}-E`));
    evidence.unresolved.push(...(playbook.outstanding_decisions || []).map((item) => {
      if (typeof item === 'string') return item;
      return [item.decision || item.question || item.release_gate || item.id, item.validation || item.validation_procedure].filter(Boolean).join(' ');
    }).filter(Boolean).slice(0, 6));
    if (source.archive && fs.existsSync(source.archive)) {
      const archive = readJson(source.archive);
      for (const page of archive.pages || []) {
        if (page.refresh_failed) evidence.unresolved.push(`Official page retrieval failed for ${page.url}: ${page.refresh_failed}. No capability is inferred from that missing page.`);
      }
    }
  }
  for (const item of items.filter((entry) => entry.kind !== 'confirmed')) {
    playbooks[item.id.replace(/-/g, '_')] = {
      depth: 'held_hypothesis',
      label: 'Hypothesis, not a confirmed customer fact',
      guidance: [
        item.hypothesis_label || 'Hypothesis, not a confirmed customer fact',
        item.business_relevance,
        'The profile did not confirm that workload, hours, or rate.',
      ],
    };
  }
  const combinedBase = finance.scenarios.find((row) => row.id === 'base');
  return {
    schema_version: 'blueprint-1',
    company_name: profile.company_name,
    synthetic_profile: true,
    purchase_authorized: false,
    commercial_release_approved: false,
    price_usd: 49,
    selection: {
      business: profile.company_name,
      reason: 'Complete blueprint composed from the saved playbook and the confirmed profile facts.',
    },
    customer_facts: {
      ...(rawProfile.assessment ? { customer_id: rawProfile.id, assessment: rawProfile.assessment } : {}),
      company_name: profile.company_name,
      industry: profile.industry,
      people: profile.people,
      region: profile.region,
      technical: profile.technical,
      budget_monthly_usd: profile.budget_monthly_usd,
      horizon_days: rawProfile.horizon_days ?? profile.horizon_days ?? null,
      goals: rawProfile.goals || profile.goals || [],
      business_model: rawProfile.business_model || profile.business_model || null,
      software_spend_monthly_usd: profile.software_spend_monthly_usd,
      stack: profile.stack.map((item) => item.name),
      forbidden: profile.forbidden,
      workflows: profile.workflows,
      residency_required: rawProfile.residency_required || null,
    },
    executive_decision_summary: narrative?.executive_decision_summary || genericSummary(profile, items, finance, loaded),
    business_assessment_and_readiness: {
      summary: businessSummary(profile, rawProfile),
      readiness,
      readiness_explanation: `Readiness scores stated business facts, named software, workflow statements, technical capacity, budget and horizon, and forbidden actions. The sum is ${readiness.assessed_sum} of ${readiness.assessed_max}. Evidence completeness is scored separately and is not added to this total.`,
      readiness_dimensions: readiness.dimensions,
      unknowns: [
        ...(profile.gaps || []),
        'Current plans were not stated.',
        'Account permissions were not stated.',
      ],
    },
    opportunity_portfolio: items,
    technology_strategy: technology,
    solution_architectures: solutions,
    clarification,
    playbooks,
    workflows,
    combined_finance: finance,
    roadmap: plan,
    evidence_and_unresolved: {
      sources: evidence.sources,
      unresolved: [...new Set(evidence.unresolved)],
    },
    planning_figures: {
      combined_base_monthly_capacity_usd: combinedBase?.monthly_capacity_usd ?? null,
    },
    methodology: {
      model_called: Boolean(narrative?.model_called),
      degraded_fallback: !narrative?.model_called,
      reused_playbooks: sources.map((item) => item.source),
      retrieval_cost_usd: 0,
    },
    playbook_sources: sources,
  };
}

function composeBlueprint(input) {
  const id = input.profile?.id;
  if (!id || id === 'fieldnote') return composeFieldnote(input);
  return composeGeneric(input);
}

module.exports = {
  composeBlueprint,
  loadSupportPlaybook,
  loadSalesPlaybook,
  SUPPORT_PACKET,
  SALES_PACKET,
  PLAYBOOK_SOURCES,
};
