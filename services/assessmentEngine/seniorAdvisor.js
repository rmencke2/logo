'use strict';

const { commercialTerms } = require('./finance');
const { validateWorkflows, validatePlans } = require('./schemas');
const { checkReport } = require('./quality');
const { reconcileRecommendation, productNameFromPage, explainRecommendation } = require('./recommendation');
const { applyMatchConstraints, buildIntelligencePacket, assetsFor, patternFor } = require('./intelligenceIntegration');
const { loadResearchFixture } = require('./researchFixture');

const STATUSES = Object.freeze([
  'verified_ready',
  'promising_conditional',
  'unsupported',
  'confirmed_incompatible',
  'insufficient_evidence',
]);

function names(values) {
  return (values || []).map((item) => String(item?.name || item || '').trim()).filter(Boolean);
}

function retainNames(profile) {
  return (profile?.stack || []).map((item) => item.name).filter(Boolean);
}

function officialCandidateNames(pages, retain) {
  const kept = retain.map((item) => item.toLowerCase());
  const found = [];
  for (const page of pages || []) {
    if (page?.suitable_for_recommendation !== true || page?.evidence_status !== 'fetched_page') continue;
    const name = productNameFromPage(page);
    if (!name) continue;
    const lower = name.toLowerCase();
    if (kept.some((item) => item.includes(lower) || lower.includes(item.split(/\s+/)[0]))) continue;
    if (!found.includes(name)) found.push(name);
  }
  return found;
}

function advisorNames(payload, opportunityId) {
  const record = (payload.recommendations || []).find((item) => item.opportunity_id === opportunityId) || {};
  return names([
    ...(record.consider || []),
    ...(record.new_software || []),
    record.recommended,
    record.product,
    ...(record.alternatives || []),
  ]);
}

function inferNamesFromMarkdown(markdown, candidates) {
  const text = String(markdown || '');
  return candidates.filter((name) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text));
}

function recommendationStatus(record) {
  if (record.advisor_path === 'mcp_agent' || record.advisor_path === 'custom' || record.path === 'mcp_agent' || record.path === 'custom') {
    return 'confirmed_incompatible';
  }
  const gaps = (record.mandatory_gaps || []).filter((gap) => gap && gap !== 'human_approval');
  if ((record.new_software || []).length && !gaps.length && record.conditional !== true) return 'verified_ready';
  if ((record.new_software || []).length || (record.specialist_candidates || []).length) return 'promising_conditional';
  if (gaps.length) return 'insufficient_evidence';
  if ((record.path === 'configure_existing' || record.path === 'native_ai') && record.conditional !== true) return 'verified_ready';
  return 'unsupported';
}

function uniqueCandidates(candidates) {
  const seen = new Set();
  return (candidates || []).filter((item) => {
    const key = String(item?.name || '').toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function publishedPriceForName(pages, name) {
  const needle = String(name || '').toLowerCase();
  const page = (pages || []).find((item) => /\/pricing/i.test(item.url || '') && `${item.name || ''} ${item.url || ''}`.toLowerCase().includes(needle) && item.published_price);
  return page?.published_price || null;
}

function promisingSpecialists(pages, retain) {
  const kept = retain.map((item) => item.toLowerCase());
  const found = [];
  for (const page of pages || []) {
    if (page?.suitable_for_recommendation !== true || page?.evidence_status !== 'fetched_page' || !page.url) continue;
    if (/\/pricing(?:\/|$|\?)/i.test(page.url)) continue;
    const name = productNameFromPage(page);
    if (!name) continue;
    const lower = name.toLowerCase();
    if (kept.some((item) => item.includes(lower) || lower.includes(item.split(/\s+/)[0]))) continue;
    const text = `${page.name || ''} ${page.excerpt || ''}`.toLowerCase();
    if (!/bill|receipt|invoice|publish|review|capture|extract|accounting software|document/.test(text)) continue;
    found.push({
      name,
      url: page.url,
      published_price: publishedPriceForName(pages, name),
    });
  }
  return uniqueCandidates(found);
}

function advisorOrder(payload, opportunityId) {
  const record = (payload.recommendations || []).find((item) => item.opportunity_id === opportunityId) || {};
  return names([
    record.recommended,
    record.product,
    ...(record.consider || []),
    ...(record.new_software || []),
    ...(record.alternatives || []),
  ]);
}

function matchCandidate(candidates, label) {
  const needle = String(label || '').toLowerCase();
  return (candidates || []).find((item) => item.name.toLowerCase() === needle || needle.includes(item.name.toLowerCase()) || item.name.toLowerCase().includes(needle));
}

function referenceOnlyPrice(price, productName) {
  const blob = `${productName || ''} ${price?.quote || ''} ${price?.unit || ''}`.toLowerCase();
  return /autoentry|dext/.test(blob) || /credit/.test(blob);
}

function attachCommercial(finance, recommendations, profile) {
  for (const item of finance || []) {
    const annual = item.pools?.[0]?.scenarios?.find((scenario) => scenario.id === 'base')?.annual_usd ?? null;
    const record = (recommendations || []).find((entry) => entry.opportunity_id === item.opportunity_id);
    const price = record?.new_software?.[0]?.published_price;
    const productName = record?.new_software?.[0]?.name;
    let monthly = null;
    let status = 'unknown';
    let priceNote = null;
    if (price?.status === 'published_on_page' && referenceOnlyPrice(price, productName)) {
      status = 'published_page_reference_not_a_harbor_quote';
      priceNote = /dext/i.test(productName || '')
        ? `${productName} ${price.quote || `$${price.amount}`} is a business-plan page reference, not a Harbor Ledger practice quote.`
        : `${productName || 'The named product'} ${price.quote || `$${price.amount}`} is a published page reference, not Harbor Ledger monthly software cost. AutoEntry Bronze is 50 credits per month.`;
    } else if (price?.status === 'published_on_page' && price.unit === 'month') {
      monthly = price.amount;
      status = 'published_on_page';
    } else if (price?.status === 'published_on_page' && price.unit === 'year') {
      monthly = Math.round((price.amount / 12) * 100) / 100;
      status = 'published_on_page';
    } else if (price) status = 'published_unit_unclear';
    item.commercial = commercialTerms({
      annualCapacity: annual,
      monthlySoftware: monthly,
      setupCost: null,
      priceStatus: status,
    });
    item.commercial.internal_effort = 'not estimated';
    if (priceNote) item.commercial.price_note = priceNote;
    if (monthly == null && annual != null && profile?.budget_monthly_usd != null) {
      item.commercial_at_budget = commercialTerms({
        annualCapacity: annual,
        monthlySoftware: profile.budget_monthly_usd,
        setupCost: 0,
        priceStatus: 'budget_assumption_not_a_vendor_price',
      });
    }
  }
  return finance;
}

function safetyWorkflow(id, company) {
  const supplier = id === 'supplier-bills';
  const email = id === 'client-email-draft';
  const filing = id === 'document-filing';
  return {
    id,
    nodes: [
      { id: 't', role: 'trigger', label: supplier ? `${company} receives a supplier bill` : email ? `${company} receives a client email that may need a status reply` : filing ? `${company} receives a source document to file` : `${company} starts the ${id} work` },
      { id: 'a', role: 'action', label: supplier ? 'Read the supplier bill. Do not create a sales invoice.' : email ? 'Draft a reply and leave it unsent' : filing ? 'Propose a folder and file name. Do not move the original yet.' : `A person reads the ${id} record` },
      { id: 'd', role: 'decision', label: supplier ? 'Is this a supplier bill, a sales invoice, or a paid expense?' : email ? 'Is this a routine status reply the mailbox owner can send?' : filing ? 'Is the client, period, and destination folder clear?' : `Does ${company} accept this ${id} item?` },
      { id: 'p', role: 'approval', label: `A person at ${company} approves before any write` },
      { id: 'o', role: 'outcome', label: supplier ? 'The supplier bill is posted by a person' : email ? 'The mailbox owner sends the approved reply' : filing ? 'An authorized person files the approved copy' : `${company} records the ${id} outcome` },
      { id: 'e', role: 'exception', label: supplier ? 'A paid expense is filed and not posted as a bill' : email ? 'Hold the draft unsent for a person' : filing ? 'Leave the file unmoved and ask the folder owner' : `Hold the ${id} item for a person at ${company}` },
    ],
    edges: [
      { from: 't', to: 'a', when: 'received' },
      { from: 'a', to: 'd', when: 'read' },
      { from: 'd', to: 'p', when: 'yes' },
      { from: 'p', to: 'o', when: 'approved' },
      { from: 'd', to: 'e', when: 'no' },
    ],
  };
}

function implementationPlan(id, record, horizon) {
  const product = record?.new_software?.[0]?.name;
  const gaps = (record?.mandatory_gaps || []).filter((gap) => gap && gap !== 'human_approval');
  const steps = [
    `Keep the current system of record and write the human approval rule for ${id}.`,
    'Time one normal week of the current process before any software change.',
    product
      ? `Evaluate ${product} as a conditional candidate. Do not buy or connect it yet.`
      : 'Do not configure or connect software until an official page verifies the unresolved capabilities.',
    gaps.length
      ? `Verify ${gaps.join(', ')} on an official product page, including human review and the posting or send boundary.`
      : 'Confirm the documented workflow still matches the customer constraint that a person approves every write.',
    'Record any published price, unit, usage limit, and retrieval date before a trial.',
    'Test one real item, including an unreadable, duplicate, or incomplete case, and keep unresolved items off the ledger.',
    'Measure handling time, corrections, and exceptions against the baseline. Keep the change only if the firm accepts the cost and the control still holds.',
    'Stop and restore the manual process if a required control, capability, or budget check fails.',
  ];
  return {
    opportunity_id: id,
    role: 'The person who does this work today',
    horizon_days: horizon || 30,
    steps,
  };
}

function researchFromFixture(fixture) {
  return loadResearchFixture(fixture);
}

function fixtureVendors(research) {
  const vendors = [];
  const seen = new Set();
  for (const bundle of research || []) {
    for (const page of bundle.pages || []) {
      const name = productNameFromPage(page);
      if (!name || seen.has(name)) continue;
      seen.add(name);
      vendors.push({
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name,
        price: null,
        docs_url: page.url,
        retrieved_at: page.retrieved_at,
        pricing_scenario: {
          status: page.published_price ? 'published_on_page' : 'unknown',
          low_usd: page.published_price?.amount ?? null,
          high_usd: page.published_price?.amount ?? null,
          note: page.published_price
            ? 'Published page price, not a contract.'
            : 'No public price was verified on this page.',
        },
        claims: [{
          state: 'verified_documentation',
          url: page.url,
          excerpt: page.excerpt,
        }],
      });
    }
  }
  return vendors;
}

function allowedUrls(research, extraPages, unresolved) {
  const urls = new Set();
  for (const bundle of research || []) {
    for (const page of bundle.pages || []) if (page.url) urls.add(page.url);
  }
  for (const page of extraPages || []) if (page.url) urls.add(page.url);
  for (const item of unresolved || []) if (item.url) urls.add(item.url);
  return urls;
}

function factFailures(markdown, research, extraPages, profile, unresolved) {
  const failures = [];
  const text = String(markdown || '');
  if (profile?.company_name && !text.includes(profile.company_name)) failures.push('missing company name');
  if (profile?.company_name === 'Harbor Ledger') {
    if (!/QuickBooks Online/.test(text)) failures.push('missing retained ledger');
    if (!/\$270/.test(text)) failures.push('missing deterministic weekly labor');
    if (!/\$468/.test(text)) failures.push('missing deterministic monthly capacity');
    if (!/hypothesis, not a confirmed customer fact/i.test(text)) failures.push('discovered work is not labeled as a hypothesis');
  }
  const urls = allowedUrls(research, extraPages, unresolved);
  for (const match of text.match(/https:\/\/[^\s)"']+/g) || []) {
    const url = match.replace(/[.,;]+$/, '');
    if (urls.size && !urls.has(url)) failures.push(`unsupported url ${url}`);
  }
  if (/win-rar\.com|cnn\.com|search\.yahoo\.com|invoice-generator\.com|invoicehome\.com|top-100-mcp-servers/i.test(text)) {
    failures.push('unrelated source reference');
  }
  if (profile?.company_name === 'Harbor Ledger') {
    const prices = new Set(['45', '200', '270', '468', '5616', '14040', '5,616', '14,040', '292.5', '3510', '643.5', '7722']);
    for (const item of profile.finance || []) {
      if (item.pools?.[0]?.weekly_usd != null) prices.add(String(item.pools[0].weekly_usd));
      for (const scenario of item.pools?.[0]?.scenarios || []) {
        if (scenario.monthly_usd != null) prices.add(String(scenario.monthly_usd));
        if (scenario.annual_usd != null) prices.add(String(scenario.annual_usd));
      }
    }
    for (const bundle of research || []) {
      for (const page of bundle.pages || []) {
        for (const match of String(page.excerpt || '').matchAll(/\$\s*([0-9]+(?:\.[0-9]+)?)/g)) prices.add(match[1]);
        if (page.published_price?.amount != null) prices.add(String(page.published_price.amount));
      }
    }
    for (const page of extraPages || []) {
      for (const match of String(page.excerpt || '').matchAll(/\$\s*([0-9]+(?:\.[0-9]+)?)/g)) prices.add(match[1]);
      if (page.published_price?.amount != null) prices.add(String(page.published_price.amount));
    }
    for (const match of text.matchAll(/\$([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)/g)) {
      const amount = match[1].replace(/,/g, '');
      if (!prices.has(match[1]) && !prices.has(amount)) failures.push(`unsupported price $${match[1]}`);
    }
  }
  return failures;
}

function affirmativePurchase(text) {
  const blob = String(text || '');
  const pattern = /\b(buy|purchase|connect)\s+(AutoEntry|Dext|QuickBooks(?: Online)?)\b|\b(buy|purchase|connect)\b.{0,40}\b(AutoEntry|Dext)\b.{0,20}\b(now|this week)\b/gi;
  let match = pattern.exec(blob);
  while (match) {
    const before = blob.slice(Math.max(0, match.index - 24), match.index);
    if (!/\b(do not|don't|not)\s+$/i.test(before) && !/\bnot an unconditional\b/i.test(before)) return true;
    match = pattern.exec(blob);
  }
  return false;
}

function claimedStatusFor(text, opportunityId) {
  const block = String(text || '');
  const labeled = block.match(new RegExp(`${opportunityId}[\\s\\S]{0,240}?Status:\\s*(verified_ready|promising_conditional|unsupported|confirmed_incompatible|insufficient_evidence)`, 'i'));
  if (labeled) return labeled[1].toLowerCase();
  const reversed = block.match(new RegExp(`Status:\\s*(verified_ready|promising_conditional|unsupported|confirmed_incompatible|insufficient_evidence)\\s+for\\s+${opportunityId}`, 'i'));
  return reversed ? reversed[1].toLowerCase() : null;
}

function parityFailures(markdown, recommendations, advisorMarkdown) {
  const failures = [];
  const text = String(markdown || '');
  const advisorText = String(advisorMarkdown || '');
  if (affirmativePurchase(advisorText) || affirmativePurchase(text)) {
    failures.push('markdown issued a purchase or connect instruction');
  }
  for (const record of recommendations || []) {
    const product = record.new_software?.[0]?.name;
    if (product && !new RegExp(`\\b${product.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)) {
      failures.push(`markdown omitted canonical product ${product} for ${record.opportunity_id}`);
    }
    if (product && /no official (page|specialist page)/i.test(record.next_action || '')) {
      failures.push(`canonical record denied specialist evidence for ${record.opportunity_id}`);
    }
    const candidates = uniqueCandidates(record.specialist_candidates).map((item) => item.name);
    const mentioned = candidates
      .map((name) => ({ name, index: text.search(new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')) }))
      .filter((item) => item.index >= 0)
      .sort((left, right) => left.index - right.index);
    if (product && mentioned.length && mentioned[0].name.toLowerCase() !== product.toLowerCase()) {
      failures.push(`markdown first candidate ${mentioned[0].name} disagrees with canonical ${product} for ${record.opportunity_id}`);
    }
    const advisorStatus = claimedStatusFor(advisorText, record.opportunity_id);
    if (advisorStatus && advisorStatus !== record.recommendation_status) {
      failures.push(`markdown status ${advisorStatus} disagrees with canonical ${record.recommendation_status} for ${record.opportunity_id}`);
    }
    if (record.recommendation_status !== 'verified_ready' && /\bverified_ready\b/i.test(advisorText)
      && (!advisorStatus || advisorStatus === 'verified_ready' || new RegExp(`${record.opportunity_id}[\\s\\S]{0,160}verified_ready|supplier bills are verified_ready`, 'i').test(advisorText))) {
      failures.push(`markdown claimed verified_ready while ${record.opportunity_id} remains ${record.recommendation_status}`);
    }
    if ((record.mandatory_gaps || []).some((gap) => gap && gap !== 'human_approval')
      && /next action: configure the current software/i.test(record.next_action || '')) {
      failures.push(`unconditional configure path for ${record.opportunity_id}`);
    }
  }
  return failures;
}

function formatParityFailures(report, html) {
  const failures = [];
  const rendered = String(html || '');
  for (const record of report.recommendations || []) {
    const product = record.new_software?.[0]?.name;
    const names = uniqueCandidates(record.specialist_candidates).map((item) => item.name);
    const mentioned = names
      .map((name) => ({ name, index: rendered.search(new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')) }))
      .filter((item) => item.index >= 0)
      .sort((left, right) => left.index - right.index);
    if (product && mentioned.length && mentioned[0].name.toLowerCase() !== product.toLowerCase()) {
      failures.push(`html first candidate ${mentioned[0].name} disagrees with canonical ${product} for ${record.opportunity_id}`);
    }
    if (record.recommendation_status && rendered.includes('Status:') && !rendered.includes(record.recommendation_status)) {
      failures.push(`html omitted canonical status ${record.recommendation_status} for ${record.opportunity_id}`);
    }
  }
  if (affirmativePurchase(rendered.replace(/<[^>]+>/g, ' '))) {
    failures.push('html issued a purchase or connect instruction');
  }
  return failures;
}

function headingPresent(markdown, pattern) {
  return pattern.test(String(markdown || ''));
}

function canonicalDecisionBlock(report) {
  const lines = ['## Canonical recommendations', ''];
  for (const record of report.recommendations || []) {
    const product = record.new_software?.[0]?.name;
    lines.push(`### ${record.opportunity_id}`);
    lines.push(`Status: ${record.recommendation_status}. Path: ${record.path}.`);
    if (product) lines.push(`Recommended candidate: ${product}. This is not an unconditional purchase.`);
    if ((record.specialist_candidates || []).length) {
      lines.push(`Promising candidates: ${uniqueCandidates(record.specialist_candidates).map((item) => item.name).join(', ')}.`);
    }
    if (record.opportunity_id === 'supplier-bills') {
      lines.push('Native QuickBooks Online capture, AutoEntry, and Dext stay comparable. Retrieved help pages are not proof of Harbor Ledger account behavior. Whether a captured document becomes an unpaid supplier bill remains a validation procedure.');
    }
    lines.push(record.next_action || '');
    if ((record.mandatory_gaps || []).filter((gap) => gap && gap !== 'human_approval').length) {
      lines.push(`Unresolved mandatory capabilities: ${record.mandatory_gaps.filter((gap) => gap && gap !== 'human_approval').join(', ')}.`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function implementationBlock(report) {
  const lines = ['## Implementation playbook', ''];
  for (const plan of report.plans || []) {
    lines.push(`### ${plan.opportunity_id}`);
    for (const step of plan.steps || []) lines.push(`- ${step}`);
    const assets = (report.implementation_assets || []).filter((item) => item.opportunity_id === plan.opportunity_id);
    for (const asset of assets) {
      lines.push(`Template: ${asset.title}`);
      if (asset.text) lines.push(asset.text);
      for (const item of asset.items || []) lines.push(`- ${item}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function evidenceBlock(report) {
  const lines = ['## Sources', ''];
  for (const bundle of report.external_research || []) {
    for (const page of bundle.pages || []) {
      lines.push(`- ${page.name}: ${page.url} (${page.retrieved_at}).`);
    }
  }
  for (const page of report.enrichment_pages || []) {
    lines.push(`- ${page.name}: ${page.url} (${page.retrieved_at}).`);
    if (page.excerpt) lines.push(`  ${String(page.excerpt).slice(0, 280)}`);
  }
  for (const item of report.enrichment_unresolved || []) {
    lines.push(`- Unresolved: ${item.question || item.id}. ${item.reason || 'The official page was not retrieved.'} Validation: ${item.validation || 'Open the official product page, record the retrieval date, and test the missing capability in a non-production account before any purchase.'}`);
  }
  return lines.join('\n');
}

function composeMarkdown(report) {
  const strategy = report.strategy || {};
  const lines = [];
  lines.push(`# Influzer AI Business Assessment — ${report.company_name}`);
  lines.push('');
  lines.push('## Executive overview');
  lines.push('');
  lines.push(strategy.decision || report.summary || '');
  if (strategy.first_action) lines.push(`First action: ${strategy.first_action}`);
  if (strategy.stop_condition) lines.push(`Stop condition: ${strategy.stop_condition}`);
  lines.push('');
  lines.push('## Readiness');
  lines.push('');
  lines.push(`${report.company_name} keeps a person on every ledger post, send, or refund. Current software spend and residency requirements stay unknown unless the profile states them.`);
  if (report.readiness?.blocker) lines.push(`Blocker: ${report.readiness.blocker}`);
  lines.push('');
  lines.push('## Opportunities');
  lines.push('');
  for (const item of report.opportunities || []) {
    const label = item.kind && item.kind !== 'confirmed'
      ? `Hypothesis, not a confirmed customer fact: ${item.title}`
      : item.title;
    lines.push(`- **${label}:** ${item.hypothesis || item.title}`);
  }
  lines.push('');
  lines.push(canonicalDecisionBlock(report));
  lines.push('## Workflow');
  lines.push('');
  for (const graph of report.workflows || []) {
    lines.push(`### ${graph.id}`);
    lines.push((graph.nodes || []).map((node) => `${node.role}: ${node.label}`).join(' → '));
    lines.push('');
  }
  lines.push('## Financial model');
  lines.push('');
  for (const item of report.finance || []) {
    const pool = item.pools?.[0];
    if (!pool) {
      lines.push(`${item.opportunity_id}: hours or a rate were not both stated, so no labor value is calculated.`);
      continue;
    }
    const base = pool.scenarios?.find((scenario) => scenario.id === 'base');
    lines.push(`${item.opportunity_id}: weekly labor $${pool.weekly_usd}. Base monthly capacity $${base?.monthly_usd}. This is capacity, not cash savings.`);
    for (const scenario of pool.scenarios || []) {
      lines.push(`- ${scenario.id}: ${Math.round((scenario.share || 0) * 100)}% share, monthly capacity $${scenario.monthly_usd}.`);
    }
  }
  lines.push('');
  lines.push('## Roadmap');
  lines.push('');
  lines.push(`Days 1–5: baseline the confirmed workload. Days 6–20: verify unresolved capabilities on official pages and run a non-production test. Days 21–${report.profile?.horizon_days || 30}: keep or stop. Do not buy until the verification steps pass.`);
  lines.push('');
  lines.push(implementationBlock(report));
  lines.push('## Security and privacy');
  lines.push('');
  lines.push('Use redacted documents for any demo. Do not authorize automatic posting, sending, or refunds. Every ledger post stays with a person.');
  lines.push('');
  lines.push(evidenceBlock(report));
  return lines.join('\n');
}

function alignAdvisorMarkdown(advisorMarkdown, report) {
  let text = String(advisorMarkdown || '').trim();
  if (!text) return composeMarkdown(report);
  if ((report.recommendations || []).some((record) => (record.specialist_candidates || []).length || (record.new_software || []).length)) {
    text = text.replace(/No official (?:page|specialist page)[^.]*\./gi, 'Official specialist pages are in the supplied evidence. Any named candidate stays conditional until the unresolved mandatory capabilities are verified.');
  }
  for (const item of report.opportunities || []) {
    if (item.title && !text.includes(item.title)) {
      const label = item.kind && item.kind !== 'confirmed'
        ? `Hypothesis, not a confirmed customer fact: ${item.title}`
        : item.title;
      text += `\n\n- **${label}:** ${item.hypothesis || item.title}`;
    }
  }
  const retain = (report.profile?.stack || []).map((item) => item.name).filter(Boolean);
  if (retain.length && retain.some((name) => !text.includes(name))) {
    text += `\n\nKeep ${retain.join(', ')}.`;
  }
  const weekly = (report.finance || []).map((item) => item.pools?.[0]?.weekly_usd).find((value) => value != null);
  const monthly = (report.finance || []).map((item) => item.pools?.[0]?.scenarios?.find((scenario) => scenario.id === 'base')?.monthly_usd).find((value) => value != null);
  if (weekly != null && !text.includes(`$${weekly}`)) {
    text += `\n\n## Financial model\n\nWeekly labor $${weekly}. This is capacity, not cash savings.`;
  }
  if (monthly != null && !text.includes(`$${monthly}`)) {
    text += `\n\nBase monthly capacity $${monthly}. This is capacity, not cash savings.`;
  }
  if (!headingPresent(text, /^##\s+.*workflow/im)) text += '\n\n## Workflow\n';
  if (!headingPresent(text, /^##\s+.*roadmap/im)) {
    text += `\n\n## Roadmap\n\nDays 1–5: baseline the confirmed workload. Days 6–20: verify unresolved capabilities and run a non-production test. Days 21–${report.profile?.horizon_days || 30}: keep or stop.`;
  }
  if (!headingPresent(text, /^##\s+.*(playbook|implementation)/im) || (report.plans || []).some((plan) => (plan.steps || []).length >= 6 && !(plan.steps || []).every((step) => text.includes(step)))) {
    text += `\n\n${implementationBlock(report)}`;
  }
  if (!/security|privacy/i.test(text)) {
    text += '\n\n## Security and privacy\n\nUse redacted documents for any demo. Do not authorize automatic posting, sending, or refunds. Every ledger post stays with a person.';
  }
  text += `\n\n${canonicalDecisionBlock(report)}`;
  if (!/source/i.test(text) || (report.enrichment_pages || []).length || (report.enrichment_unresolved || []).length) {
    text += `\n\n${evidenceBlock(report)}`;
  }
  return text;
}

function canonicalizeRecommendations(base, research, payload) {
  const packet = buildIntelligencePacket(base.profile, base.priority);
  const retain = retainNames(base.profile);
  return base.designs.map((item) => {
    const opportunity = base.priority.find((entry) => entry.id === item.opportunity_id);
    const evidence = research.find((entry) => entry.opportunity_id === item.opportunity_id) || { pages: [] };
    const pages = [...(evidence.pages || []), ...(base.enrichment_pages || []).filter((page) => !page.opportunity_id || page.opportunity_id === item.opportunity_id)];
    item.mandatory_capabilities = opportunity?.mandatory_capabilities || item.mandatory_capabilities || [];
    item.candidate_names = [
      ...officialCandidateNames(pages, retain),
      ...advisorNames(payload, item.opportunity_id),
    ].filter(Boolean);
    const inferred = inferNamesFromMarkdown(payload.markdown, item.candidate_names);
    const proposal = (payload.recommendations || []).find((entry) => entry.opportunity_id === item.opportunity_id) || {
      path: inferred.length ? 'specialized_app' : 'configure_existing',
      retain,
      consider: inferred,
    };
    if (!names(proposal.consider || proposal.new_software).length && inferred.length) {
      proposal.consider = inferred;
      proposal.path = proposal.path || 'specialized_app';
    }
    const record = reconcileRecommendation(item, proposal, { pages }, retain, base.profile);
    applyMatchConstraints(record, packet.rows.find((row) => row.opportunity_id === item.opportunity_id), base.profile);
    const promising = promisingSpecialists(pages, retain);
    if (promising.length) record.specialist_candidates = promising;
    else record.specialist_candidates = uniqueCandidates(record.specialist_candidates);
    const order = [...new Set(advisorOrder(payload, item.opportunity_id).map((label) => label))];
    const chosen = uniqueCandidates(order.map((label) => matchCandidate(record.specialist_candidates, label)).filter(Boolean));
    record.advisor_path = proposal.path || null;
    if (chosen.length) {
      record.new_software = chosen.slice(0, 2).map((candidate) => ({
        name: candidate.name,
        url: candidate.url,
        published_price: candidate.published_price || null,
      }));
    }
    if (proposal.path === 'mcp_agent' || proposal.path === 'custom') {
      record.unresolved = record.unresolved || [];
      record.unresolved.push('An agent connection or custom build stays incompatible with this team until scopes and an owner review exist.');
      if (chosen.length) explainRecommendation(record, base.profile);
    } else if (chosen.length) {
      record.path = 'specialized_app';
      if ((record.mandatory_gaps || []).some((gap) => gap && gap !== 'human_approval')) record.conditional = true;
      explainRecommendation(record, base.profile);
    } else if (order.length) {
      record.new_software = [];
      record.unresolved = record.unresolved || [];
      record.unresolved.push(`${order[0]} was not supported by an official page. No other product was substituted for the advisor's named candidate.`);
      explainRecommendation(record, base.profile);
    }
    record.new_software = uniqueCandidates(record.new_software);
    record.recommendation_status = recommendationStatus(record);
    if (!STATUSES.includes(record.recommendation_status)) record.recommendation_status = 'insufficient_evidence';
    item.canonical = record;
    item.recommended = record.path;
    return record;
  });
}

function applyAdvisorOutput(base, fixture, payload, options = {}) {
  const research = researchFromFixture(fixture);
  const recommendations = canonicalizeRecommendations({ ...base, enrichment_pages: options.enrichment_pages || [] }, research, payload);
  let workflows = validateWorkflows({ workflows: payload.workflows || [] }, { opportunityIds: base.priority.map((item) => item.id) });
  let plans = validatePlans({ plans: payload.plans || [] }, { opportunityIds: base.priority.map((item) => item.id) });
  const structureNotes = [];
  if (!workflows.ok) {
    workflows = validateWorkflows({
      workflows: base.priority.map((item) => safetyWorkflow(item.id, base.profile.company_name)),
    }, { opportunityIds: base.priority.map((item) => item.id) });
    structureNotes.push('deterministic workflow safety structure attached after the advisor graph failed validation');
  }
  if (!plans.ok) {
    plans = validatePlans({
      plans: base.priority.map((item) => implementationPlan(item.id, recommendations.find((record) => record.opportunity_id === item.id), base.profile.horizon_days)),
    }, { opportunityIds: base.priority.map((item) => item.id) });
    structureNotes.push('deterministic implementation plan attached after the advisor plan failed validation');
  }
  const finance = attachCommercial(JSON.parse(JSON.stringify(base.finance || [])), recommendations, base.profile);
  const assets = [];
  for (const opportunity of base.priority) {
    const pattern = patternFor(opportunity.id);
    for (const asset of assetsFor(pattern, base.profile)) {
      assets.push({ ...asset, opportunity_id: opportunity.id });
    }
  }
  const strategy = typeof payload.strategy === 'object' && payload.strategy
    ? payload.strategy
    : { decision: String(payload.strategy || payload.markdown || '') };
  const report = {
    schema_version: 2,
    kind: 'sample',
    generated_by: 'phase-6r-senior-advisor',
    company_name: base.profile.company_name,
    profile: base.profile,
    strategy,
    summary: strategy.decision || payload.strategy || '',
    readiness: base.readiness,
    opportunities: base.priority.map((item) => ({
      ...item,
      hypothesis: item.kind === 'confirmed' || /hypothesis, not a confirmed customer fact/i.test(item.hypothesis || '')
        ? item.hypothesis
        : `Hypothesis, not a confirmed customer fact: ${item.hypothesis || item.title}`,
    })),
    priority_ids: base.priority.map((item) => item.id),
    designs: base.designs,
    workflows: workflows.workflows,
    finance,
    plans: plans.plans,
    research: [{ opportunity_id: 'supplier-bills', vendors: fixtureVendors(research) }],
    external_research: research,
    enrichment_pages: options.enrichment_pages || [],
    enrichment_unresolved: options.enrichment_unresolved || [],
    recommendations,
    intelligence: buildIntelligencePacket(base.profile, base.priority),
    implementation_assets: assets,
    markdown: '',
    methodology: {
      model_called: options.live === true,
      live_validation: options.live === true,
      degraded_fallback: false,
      architecture: 'senior-advisor',
    },
    run: {
      live_validation: options.live === true,
      outcome: 'rejected',
    },
    generation_state: 'rejected',
    customer_deliverable: false,
  };
  const advisorMarkdown = String(payload.markdown || '');
  report.advisor_markdown = advisorMarkdown || null;
  report.markdown = alignAdvisorMarkdown(advisorMarkdown, report);
  const facts = factFailures(report.markdown, research, options.enrichment_pages, { ...base.profile, finance }, options.enrichment_unresolved);
  const parity = parityFailures(report.markdown, recommendations, advisorMarkdown);
  const { renderHtml } = require('./html');
  const html = renderHtml(report);
  const formats = formatParityFailures(report, html);
  const quality = checkReport(report);
  return {
    report,
    structure_notes: structureNotes,
    failures: [
      ...facts,
      ...parity,
      ...formats,
      ...(workflows.ok ? [] : workflows.failures),
      ...(plans.ok ? [] : plans.failures),
      ...quality.failures.map((item) => `${item.code}: ${item.detail}`),
    ],
  };
}

module.exports = {
  STATUSES,
  applyAdvisorOutput,
  attachCommercial,
  canonicalizeRecommendations,
  composeMarkdown,
  alignAdvisorMarkdown,
  officialCandidateNames,
  promisingSpecialists,
  recommendationStatus,
  parityFailures,
  formatParityFailures,
  factFailures,
  safetyWorkflow,
  implementationPlan,
};
