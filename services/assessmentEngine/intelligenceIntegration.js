'use strict';

const fs = require('fs');
const path = require('path');
const { searchDirectory, serverBySlug } = require('./catalog');
const { latestRecords } = require('../intelligence/store');
const { matchOpportunity } = require('../intelligence/match');
const { verifiedLike } = require('../intelligence/schema');
const { inferDepth } = require('../intelligence/depth');
const { evaluateRecordFreshness } = require('../intelligence/freshness');
const { requestIntelligence } = require('../intelligence/ondemand');

const LIBRARY = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'intelligence', 'business-library.json'), 'utf8'));
const PATTERNS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'intelligence', 'implementation-patterns.json'), 'utf8'));

const DEEP_COHORT = Object.freeze([
  'quickbooks', 'xero', 'shopify', 'klaviyo', 'gmail', 'google-drive', 'hubspot', 'stripe', 'intercom', 'zapier',
]);

const STACK_ALIASES = Object.freeze({
  googledrive: 'google-drive',
});

function canonicalSlug(slug) {
  return STACK_ALIASES[slug] || slug;
}

function productCapabilities(mandatory) {
  return (mandatory || []).filter((cap) => cap !== 'human_approval');
}

const OPPORTUNITY_INTEL = Object.freeze({
  'supplier-bills': {
    process_id: 'supplier-bill-entry',
    mandatory: ['extract_document_data', 'create_unpaid_supplier_bill', 'human_approval'],
    optional: ['read_attachments', 'retrieve_supplier_bills'],
    pattern_id: 'document-extraction-approval',
    search_terms: ['invoice', 'receipt extraction', 'receipt OCR', 'bill capture'],
  },
  'document-filing': {
    process_id: 'document-filing',
    mandatory: ['read_files', 'list_files'],
    optional: ['human_approval'],
    pattern_id: 'client-document-collection',
    search_terms: ['document filing', 'list files'],
  },
  'client-email-draft': {
    mandatory: ['search_email', 'read_email', 'draft_email', 'human_approval'],
    optional: [],
    pattern_id: 'email-classify-draft',
    search_terms: ['draft email'],
  },
  'order-status': {
    process_id: 'order-status-support',
    mandatory: ['retrieve_orders', 'human_approval'],
    optional: ['draft_email'],
    pattern_id: 'support-classify-escalate',
    search_terms: ['order status', 'shopify order'],
  },
  'support-drafts': {
    mandatory: ['search_help_articles', 'human_approval'],
    optional: ['list_support_conversations', 'draft_email'],
    pattern_id: 'email-classify-draft',
    search_terms: ['helpdesk draft', 'support articles'],
  },
  'sales-notes': {
    mandatory: ['query_crm_records', 'human_approval'],
    optional: ['search_contacts'],
    pattern_id: 'email-classify-draft',
    search_terms: ['crm notes', 'hubspot notes'],
  },
  'billing-lookup': {
    mandatory: ['retrieve_subscriptions', 'human_approval'],
    optional: ['retrieve_payments'],
    pattern_id: 'support-classify-escalate',
    search_terms: ['subscription lookup'],
  },
  'knowledge-search': {
    mandatory: ['read_page', 'human_approval'],
    optional: [],
    pattern_id: 'email-classify-draft',
    search_terms: ['knowledge pages'],
  },
  'shipment-status': {
    mandatory: ['retrieve_shipment_status', 'human_approval'],
    optional: ['draft_email'],
    pattern_id: 'support-classify-escalate',
    search_terms: ['shipment status', 'tracking'],
  },
});

const CAPABILITY_TERMS = Object.freeze({
  extract_document_data: ['invoice', 'receipt', 'ocr', 'extract', 'bill capture', 'document'],
  create_unpaid_supplier_bill: ['bill', 'supplier', 'payable'],
  retrieve_orders: ['order'],
  retrieve_shipment_status: ['shipment', 'tracking', 'status'],
  search_help_articles: ['article', 'help', 'knowledge'],
  query_crm_records: ['crm', 'contact', 'deal'],
  draft_email: ['draft', 'email'],
  read_files: ['file', 'document', 'drive'],
  list_files: ['file', 'folder'],
});

function libraryProcess(profile, opportunityId) {
  const industry = (LIBRARY.industries || []).find((item) => item.id === profile?.industry)
    || (LIBRARY.industries || []).find((item) => (item.processes || []).some((process) => process.id === OPPORTUNITY_INTEL[opportunityId]?.process_id));
  const processId = OPPORTUNITY_INTEL[opportunityId]?.process_id;
  const process = (industry?.processes || []).find((item) => item.id === processId) || null;
  return {
    industry_id: industry?.id || profile?.industry || null,
    industry_name: industry?.name || null,
    process,
    note: LIBRARY.note,
  };
}

function patternFor(opportunityId) {
  const id = OPPORTUNITY_INTEL[opportunityId]?.pattern_id;
  return (PATTERNS.patterns || []).find((item) => item.id === id) || null;
}

function requiredCapabilities(opportunity) {
  const mapped = OPPORTUNITY_INTEL[opportunity?.id] || {};
  const mandatory = [...new Set([
    ...(opportunity?.mandatory_capabilities || []),
    ...(opportunity?.required_capabilities || []),
    ...(mapped.mandatory || []),
  ])];
  if (!mandatory.includes('human_approval') && (opportunity?.human_gate || mapped.mandatory)) {
    mandatory.push('human_approval');
  }
  return {
    mandatory,
    optional: [...new Set([...(opportunity?.optional_capabilities || []), ...(mapped.optional || [])])],
    search_terms: mapped.search_terms || opportunity?.search_terms || [],
    pattern_id: mapped.pattern_id || null,
  };
}

function annotateOpportunity(opportunity, profile) {
  const required = requiredCapabilities(opportunity);
  const library = libraryProcess(profile, opportunity.id);
  return {
    ...opportunity,
    mandatory_capabilities: required.mandatory,
    optional_capabilities: required.optional,
    required_capabilities: required.mandatory,
    capability_search_terms: required.search_terms,
    business_process: library.process,
    implementation_pattern_id: required.pattern_id,
  };
}

function blobOf(hit) {
  return `${hit.slug || ''} ${hit.name || ''} ${hit.description || ''}`.toLowerCase();
}

const REJECT_DISCOVERY = /blockchain|receipt hash|credit waste|arxiv|bible|crypto|defi|literary|conscious beings/i;

function relevantToCapabilities(hit, capabilities, searchTerms) {
  const blob = blobOf(hit);
  if (REJECT_DISCOVERY.test(blob)) return false;
  const specialist = capabilities.filter((cap) => cap !== 'human_approval');
  if (specialist.includes('extract_document_data')) {
    return /receipt extraction|ocr|bill capture|extract(?:s|ion|ed)? (?:invoice|receipt|document)|receipts, bills, and invoices|financial documents such as receipts/.test(blob);
  }
  if (specialist.includes('retrieve_orders')) {
    return /order/.test(blob) && /shopify|store|commerce|fulfil/.test(blob);
  }
  if (specialist.includes('search_help_articles') || specialist.includes('list_support_conversations')) {
    return /helpdesk|support article|knowledge base|conversation/.test(blob);
  }
  if (specialist.includes('query_crm_records')) {
    return /crm|hubspot|salesforce|contact/.test(blob);
  }
  if (specialist.includes('draft_email') || specialist.includes('search_email')) {
    return /draft email|mailbox|gmail|inbox/.test(blob);
  }
  if (specialist.includes('read_files') || specialist.includes('list_files')) {
    return /google drive|file store|document filing|list files/.test(blob);
  }
  const terms = [
    ...(searchTerms || []),
    ...specialist.flatMap((cap) => CAPABILITY_TERMS[cap] || [cap.replace(/_/g, ' ')]),
  ].map((item) => String(item).toLowerCase()).filter((item) => item.length >= 4);
  return terms.some((term) => blob.includes(term));
}

function storedAvailability(slug, records) {
  const record = (records || []).find((item) => (item.listing_slug || item.subject_id) === slug);
  const blob = JSON.stringify({
    unknowns: record?.unknowns || [],
    claims: (record?.claims || []).map((claim) => `${claim.text} ${claim.excerpt} ${claim.limitations || ''}`),
  }).toLowerCase();
  if (/not available for public use|not publicly available|do not use it or send it any data|work in progress/.test(blob)) {
    return 'not_public';
  }
  return 'unknown';
}

function discoverCandidates(profile, opportunity, options = {}) {
  const required = requiredCapabilities(opportunity);
  const stack = (profile.stack || []).map((item) => item.slug).filter(Boolean);
  const records = options.records || latestRecords(options);
  const found = [];
  const seen = new Set(stack.map(canonicalSlug));

  function add(candidate) {
    const slug = canonicalSlug(candidate?.slug);
    if (!slug || seen.has(slug) || stack.includes(candidate.slug)) return;
    seen.add(slug);
    found.push(candidate);
  }

  for (const record of records) {
    const slug = record.listing_slug || record.subject_id;
    if (!slug || stack.includes(slug) || seen.has(canonicalSlug(slug))) continue;
    const claims = record.claims || [];
    const specialist = required.mandatory.filter((cap) => cap !== 'human_approval');
    const supportsSpecialist = specialist.some((cap) => claims.some((claim) => (
      (claim.capability_ids || []).includes(cap)
      && verifiedLike(claim.verification_status)
      && !/^(Documentation mentions |Documentation describes )/i.test(claim.text || '')
    )));
    if (!supportsSpecialist) continue;
    add({
      slug,
      name: record.identity?.product?.name || slug,
      source: 'stored_intelligence',
      in_deep_cohort: DEEP_COHORT.includes(slug),
      listing_status: 'stored',
      sponsored: false,
      depth_level: inferDepth(record),
      availability: storedAvailability(slug, records),
    });
  }

  for (const term of required.search_terms) {
    for (const hit of searchDirectory(term)) {
      if (!relevantToCapabilities(hit, required.mandatory, required.search_terms)) continue;
      add({
        slug: hit.slug,
        name: hit.name,
        source: 'catalog_search',
        search_term: term,
        in_deep_cohort: DEEP_COHORT.includes(hit.slug),
        listing_status: 'listed',
        sponsored: false,
        description: hit.description,
        availability: storedAvailability(hit.slug, records),
      });
      if (found.length >= 6) break;
    }
    if (found.length >= 6) break;
  }

  found.sort((a, b) => a.slug.localeCompare(b.slug));
  return {
    opportunity_id: opportunity.id,
    required_capabilities: required.mandatory,
    stack,
    discovered: found.slice(0, 6),
    outside_deep_cohort: found.filter((item) => !item.in_deep_cohort).map((item) => item.slug),
    note: 'Candidates are collected from capability requirements. Sponsorship, listing rank, and enrichment depth do not select a winner.',
  };
}

function matchForAssessment(profile, opportunity, options = {}) {
  const annotated = annotateOpportunity(opportunity, profile);
  const discovery = discoverCandidates(profile, annotated, options);
  const extra = discovery.discovered.map((item) => item.slug);
  const records = (options.records || latestRecords(options)).filter((record) => {
    const slug = record.listing_slug || record.subject_id;
    return (profile.stack || []).some((item) => item.slug === slug) || extra.includes(slug);
  });
  const match = matchOpportunity({
    ...annotated,
    mandatory_capabilities: productCapabilities(annotated.mandatory_capabilities),
    existing_software: (profile.stack || []).map((item) => item.slug || item.name),
    constraints: {
      region: profile.region,
      budget_monthly_usd: profile.budget_monthly_usd,
      technical: profile.technical,
      forbidden: profile.forbidden,
    },
  }, { ...options, records });
  for (const candidate of match.candidates) {
    const record = records.find((item) => (item.listing_slug || item.subject_id) === candidate.slug);
    const blob = JSON.stringify({
      unknowns: record?.unknowns || [],
      claims: (record?.claims || []).map((claim) => `${claim.text} ${claim.excerpt} ${claim.limitations || ''}`),
    }).toLowerCase();
    if (/not available for public use|not publicly available|do not use it or send it any data|work in progress/.test(blob)) {
      candidate.recommendation = 'conditional';
      candidate.availability = 'not_public';
      candidate.implementation = {
        ...(candidate.implementation || {}),
        notes: 'Stored documentation says this product is not available for public use. It is not an implementation candidate.',
      };
    }
  }
  const usable = match.candidates.filter((item) => item.availability !== 'not_public');
  const supported = usable.filter((item) => item.recommendation === 'supported' && item.slug !== 'manual-process');
  const covered = new Set(usable.flatMap((item) => item.mandatory_supported || []));
  return {
    ...match,
    discovery,
    pattern: patternFor(opportunity.id),
    library: libraryProcess(profile, opportunity.id),
    mandatory_gaps: productCapabilities(annotated.mandatory_capabilities).filter((cap) => !covered.has(cap)),
    process_safeguards: ['human_approval'],
    no_supported_candidate: supported.length === 0,
  };
}

function customerFacts(profile, opportunity) {
  const workflow = (profile.workflows || []).find((item) => item.id === opportunity.id);
  return [
    profile.company_name ? `Company: ${profile.company_name}` : null,
    profile.business_model ? `Business model: ${profile.business_model}` : null,
    workflow?.statement ? `Confirmed workflow: ${workflow.statement}` : `Discovered hypothesis: ${opportunity.hypothesis || opportunity.title}`,
    workflow?.volume ? `Stated volume: ${workflow.volume}` : null,
    workflow?.hours_per_week != null ? `Stated hours per week: ${workflow.hours_per_week}` : null,
    profile.technical ? `Technical capacity: ${profile.technical}` : null,
    ...(profile.forbidden || []).map((item) => `Forbidden: ${item}`),
  ].filter(Boolean);
}

function capabilityQuestions(opportunity, match) {
  const missing = match?.mandatory_gaps || [];
  if (!missing.length) return [];
  const terms = opportunity.capability_search_terms || requiredCapabilities(opportunity).search_terms;
  return [
    `${terms[0] || opportunity.title} software documentation`.slice(0, 120),
    `${missing[0].replace(/_/g, ' ')} official documentation`.slice(0, 120),
  ];
}

function buildIntelligencePacket(profile, opportunities, options = {}) {
  const annotated = (opportunities || []).map((item) => annotateOpportunity(item, profile));
  const rows = annotated.map((opportunity) => {
    const match = matchForAssessment(profile, opportunity, options);
    const pattern = match.pattern;
    return {
      opportunity_id: opportunity.id,
      title: opportunity.title,
      kind: opportunity.kind,
      customer_facts: customerFacts(profile, opportunity),
      required_capabilities: opportunity.mandatory_capabilities,
      optional_capabilities: opportunity.optional_capabilities,
      business_process: match.library.process,
      library_note: match.library.note,
      implementation_pattern: pattern,
      match: {
        candidates: match.candidates.slice(0, 8).map((item) => ({
          slug: item.slug,
          name: item.name,
          recommendation: item.recommendation,
          in_existing_stack: item.in_existing_stack,
          mandatory_supported: item.mandatory_supported,
          mandatory_unknown: item.mandatory_unknown,
          availability: item.availability || 'unknown',
          evidence: item.evidence,
          commercial: item.commercial,
        })),
        outstanding_questions: match.outstanding_questions,
        mandatory_gaps: match.mandatory_gaps,
        process_safeguards: match.process_safeguards,
        no_supported_candidate: match.no_supported_candidate,
      },
      discovery: match.discovery,
      capability_questions: capabilityQuestions(opportunity, match),
    };
  });
  const reused = [...new Set(rows.flatMap((row) => (row.match.candidates || [])
    .filter((item) => item.slug !== 'manual-process' && (item.evidence || []).length)
    .map((item) => item.slug)))];
  return {
    generated_at: new Date().toISOString(),
    payment_ignored: true,
    deep_cohort: DEEP_COHORT,
    reused_slugs: reused,
    rows,
  };
}

async function enrichAssessmentIntelligence(profile, opportunities, options = {}) {
  const started = Date.now();
  const packet = buildIntelligencePacket(profile, opportunities, options);
  const stack = [...new Set((profile.stack || []).map((item) => item.slug).filter(Boolean))];
  const discovered = [...new Set(packet.rows.flatMap((row) => row.discovery.outside_deep_cohort.concat(
    row.discovery.discovered.map((item) => item.slug),
  )))].filter((slug) => !stack.includes(slug) && serverBySlug(slug));
  const timeoutMs = options.timeoutMs || 20000;
  const maxNew = options.maxNewProducts == null ? 4 : options.maxNewProducts;
  const targets = [...stack, ...discovered.slice(0, maxNew)];
  const stored = latestRecords(options);
  const results = [];
  for (const slug of targets) {
    const record = stored.find((item) => item.listing_slug === slug || item.subject_id === slug) || null;
    const freshness = record ? evaluateRecordFreshness(record) : { fresh: false };
    if (record && inferDepth(record) >= 3 && freshness.fresh) {
      results.push({
        slug,
        status: 'ready',
        billed: false,
        hosted_model: false,
        cache_hit: true,
        missing_capabilities: [],
        depth_level: inferDepth(record),
        reused: true,
        note: 'Stored depth-3 intelligence was reused. A missing capability on this product is a discovery gap, not a reason to re-extract the same pages.',
      });
      continue;
    }
    const required = [...new Set(packet.rows
      .filter((row) => (row.discovery?.stack || []).includes(slug) || (row.discovery?.discovered || []).some((item) => item.slug === slug))
      .flatMap((row) => row.required_capabilities || []))];
    const result = await requestIntelligence({
      slug,
      reason: 'assessment',
      depth_level: 3,
      required_capabilities: required,
      assessment_id: options.assessmentId || profile.id || 'assessment',
      timeout_ms: timeoutMs,
      allow_hosted: options.allow_hosted === true,
    }, { timeoutMs, ...options.requestOptions });
    const timedOutWithStore = (result.status === 'pending' || result.reason === 'timed_out') && record;
    results.push({
      slug,
      status: timedOutWithStore ? 'conditional' : result.status,
      billed: result.billed === true,
      hosted_model: result.hosted_model === true,
      cache_hit: result.cache_hit === true || timedOutWithStore,
      missing_capabilities: result.missing_capabilities || [],
      depth_level: result.depth_level || (record ? inferDepth(record) : null),
      reused: result.status === 'ready' || result.cache_hit === true || timedOutWithStore,
      pending: result.status === 'pending' && !record,
    });
  }
  const refreshed = buildIntelligencePacket(profile, opportunities, options);
  return {
    packet: refreshed,
    enrichment: {
      latency_ms: Date.now() - started,
      requested: targets,
      reused: results.filter((item) => item.reused).map((item) => item.slug),
      researched: results.filter((item) => !item.reused).map((item) => item.slug),
      pending: results.filter((item) => item.pending).map((item) => item.slug),
      results,
    },
  };
}

function candidateSlugsFromPacket(packet) {
  return [...new Set((packet?.rows || []).flatMap((row) => [
    ...(row.discovery?.stack || []),
    ...(row.discovery?.discovered || []).map((item) => item.slug),
    ...(row.match?.candidates || []).map((item) => item.slug),
  ]).filter((slug) => slug && slug !== 'manual-process'))];
}

function applyMatchConstraints(record, packetRow, profile) {
  if (!record) return record;
  if (!packetRow) {
    const gaps = (record.mandatory_capabilities || []).filter((gap) => gap && gap !== 'human_approval');
    if (!gaps.length) return record;
    packetRow = { match: { mandatory_gaps: gaps, candidates: [] }, required_capabilities: record.mandatory_capabilities, customer_facts: [] };
  }
  const named = (record.new_software || [])[0];
  const gaps = (packetRow.match?.mandatory_gaps || []).filter((gap) => gap && gap !== 'human_approval');
  record.intelligence_trace = {
    customer_facts: packetRow.customer_facts,
    required_capabilities: packetRow.required_capabilities,
    implementation_pattern: packetRow.implementation_pattern?.id || null,
    mandatory_gaps: gaps,
    candidates: (packetRow.match?.candidates || []).map((item) => ({
      slug: item.slug,
      recommendation: item.recommendation,
      mandatory_supported: item.mandatory_supported,
      evidence: item.evidence,
    })),
  };
  record.conditions = record.conditions || [];
  record.unresolved = record.unresolved || [];
  if (record.path === 'mcp_agent') {
    record.path = 'configure_existing';
    record.unresolved.push('An agent connection stays unselected until scopes are documented and an owner can review them.');
  }
  if (named) {
    const candidate = (packetRow.match?.candidates || []).find((item) => item.name === named.name || item.slug === named.slug);
    const unknown = candidate?.mandatory_unknown || packetRow.required_capabilities || [];
    if (!candidate || unknown.length) {
      record.conditions.push('A named product stays conditional until documentation supports every mandatory capability.');
      record.unresolved.push(`Mandatory capabilities still unverified: ${(unknown.length ? unknown : gaps).join(', ') || 'unknown'}.`);
    }
  } else if (gaps.length) {
    record.unresolved.push(`No stored candidate has documentation support for: ${gaps.join(', ')}.`);
  }
  if (gaps.length) {
    record.conditional = true;
    record.mandatory_gaps = gaps;
    record.confidence = 'unverified_mandatory';
    let specialist = (record.new_software || []).length && (record.path === 'specialized_app' || record.path === 'nocode');
    if (!specialist && (record.specialist_candidates || []).length && profile?.budget_monthly_usd !== 0) {
      const candidate = record.specialist_candidates[0];
      record.path = 'specialized_app';
      record.new_software = [{
        name: candidate.name,
        url: candidate.url,
        published_price: candidate.published_price || null,
      }];
      specialist = true;
      record.unresolved.push('A specialist page describes part of this workflow. The pilot stays conditional until every mandatory capability is verified.');
    }
    if (!specialist) {
      record.path = 'conditional_verify';
      record.new_software = [];
    }
    record.conditions.push('Verify each unresolved mandatory capability on an official page before any software change.');
    const { explainRecommendation } = require('./recommendation');
    explainRecommendation(record, profile);
  }
  return record;
}

function assetsFor(pattern, profile) {
  if (!pattern) return [];
  const assets = [
    {
      kind: 'configuration_checklist',
      title: `${pattern.id} process checklist`,
      items: [
        ...(pattern.integration_requirements || []),
        pattern.human_approval,
        'Do not treat this checklist as vendor click-path instructions.',
      ].filter(Boolean),
    },
    {
      kind: 'validation_tests',
      title: 'Acceptance tests',
      items: pattern.validation_tests || [],
    },
    {
      kind: 'exception_handling',
      title: 'Exception handling',
      items: pattern.exceptions || [],
    },
    {
      kind: 'ai_prompt',
      title: 'Drafting prompt',
      text: [
        `Help with: ${pattern.business_objective}`,
        `Stop for a person: ${pattern.human_approval}`,
        'Do not invent a price, a product setting, or a tool that the assessment did not evidence.',
        ...(profile?.forbidden || []).map((item) => `Forbidden: ${item}`),
      ].join(' '),
    },
  ];
  if ((pattern.required_capabilities || []).includes('draft_email')) {
    assets.push({
      kind: 'email_template',
      title: 'Unsent draft template',
      text: 'Subject: [person completes]\n\nHello,\n\n[Draft only. A person reviews and sends.]\n\nThank you',
    });
  }
  return assets;
}

module.exports = {
  DEEP_COHORT,
  OPPORTUNITY_INTEL,
  annotateOpportunity,
  requiredCapabilities,
  discoverCandidates,
  matchForAssessment,
  buildIntelligencePacket,
  enrichAssessmentIntelligence,
  candidateSlugsFromPacket,
  applyMatchConstraints,
  assetsFor,
  patternFor,
  capabilityQuestions,
};
