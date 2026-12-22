'use strict';

const { latestRecords } = require('./store');
const { verifiedLike } = require('./schema');
const { CONSEQUENTIAL } = require('./capabilities');

function genericPhraseClaim(claim) {
  return /^(Documentation mentions |Documentation describes )/i.test(String(claim?.text || ''));
}

function capabilityState(records, capabilityId) {
  const claims = records.flatMap((record) => (record.claims || []).map((claim) => ({ claim, record })));
  const hits = claims.filter((item) => (item.claim.capability_ids || []).includes(capabilityId));
  const restrictions = claims.filter((item) => item.claim.kind === 'limitation' && (item.claim.capability_ids || []).includes(capabilityId));
  if (!hits.length && !restrictions.length) return { state: 'unknown', claims: [] };
  if (restrictions.some((item) => item.claim.verification_status !== 'unverified' && /confirmed incompatible/i.test(item.claim.text || ''))) {
    return { state: 'incompatible', claims: restrictions.map((item) => item.claim) };
  }
  if (restrictions.length) {
    return { state: 'conditional', claims: [...restrictions, ...hits].map((item) => item.claim) };
  }
  const supported = hits.filter((item) => verifiedLike(item.claim.verification_status) && !genericPhraseClaim(item.claim));
  if (supported.length) return { state: 'supported', claims: supported.map((item) => item.claim) };
  const declared = hits.filter((item) => item.claim.verification_status === 'vendor_declared');
  if (declared.length) return { state: 'conditional', claims: declared.map((item) => item.claim) };
  return { state: 'unknown', claims: hits.map((item) => item.claim) };
}

function priceFor(record) {
  const prices = (record.claims || []).filter((claim) => claim.kind === 'pricing' && claim.amount != null && claim.verification_status !== 'unverified');
  if (!prices.length) return { status: 'unknown', amount: null, currency: null };
  const first = prices[0];
  return {
    status: first.geography === 'unspecified' || !first.plan || first.plan === 'unknown' ? 'published_applicability_unknown' : 'published_on_page',
    amount: first.amount,
    currency: first.currency === '$' ? 'USD' : first.currency,
    unit: first.unit,
    source_url: first.source_url,
    contractual: false,
  };
}

function matchOpportunity(opportunity, options = {}) {
  const records = options.records || latestRecords(options);
  const mandatory = opportunity.mandatory_capabilities || [];
  const optional = opportunity.optional_capabilities || [];
  const stack = new Set((opportunity.existing_software || []).map((item) => String(item).toLowerCase()));
  const candidates = [];

  for (const record of records) {
    const slug = record.listing_slug || record.subject_id;
    const supported = [];
    const conditional = [];
    const unknown = [];
    const unsupported = [];
    for (const cap of mandatory) {
      const result = capabilityState([record], cap);
      if (result.state === 'supported') supported.push(cap);
      else if (result.state === 'conditional') conditional.push(cap);
      else if (result.state === 'incompatible') unsupported.push(cap);
      else unknown.push(cap);
    }
    const optionalSupported = optional.filter((cap) => capabilityState([record], cap).state === 'supported');
    const inStack = stack.has(String(slug).toLowerCase())
      || stack.has(String(record.identity?.product?.name || '').toLowerCase());
    if (!inStack && !supported.length && !conditional.length && !optionalSupported.length && !unsupported.length) continue;

    const mandatoryOk = mandatory.every((cap) => supported.includes(cap));
    const hasConditionalMandatory = conditional.length > 0 || unknown.length > 0;
    let recommendation = 'alternative';
    if (unsupported.length) recommendation = 'confirmed_incompatible';
    else if (mandatoryOk) recommendation = 'supported';
    else if (supported.length || conditional.length) recommendation = 'conditional';

    candidates.push({
      slug,
      name: record.identity?.product?.name || slug,
      protocol: record.protocol,
      in_existing_stack: inStack,
      recommendation,
      mandatory_supported: supported,
      mandatory_conditional: conditional,
      mandatory_unknown: unknown,
      optional_supported: optionalSupported,
      unsupported_requirements: unsupported,
      evidence: [...supported, ...conditional].flatMap((cap) => capabilityState([record], cap).claims.slice(0, 2).map((claim) => ({
        capability_id: cap,
        verification_status: claim.verification_status,
        source_url: claim.source_url,
        retrieved_at: claim.retrieved_at,
        excerpt: claim.excerpt,
      }))),
      commercial: priceFor(record),
      implementation: {
        consequential: [...supported, ...conditional].some((cap) => CONSEQUENTIAL.has(cap)),
        human_approval_required: true,
        notes: mandatoryOk
          ? 'Mandatory capabilities have documentation support. A person still approves consequential steps.'
          : 'A mandatory capability is unverified or unknown, so this candidate stays conditional.',
      },
    });
  }

  candidates.sort((a, b) => {
    const rank = { supported: 0, conditional: 1, alternative: 2 };
    if (rank[a.recommendation] !== rank[b.recommendation]) return rank[a.recommendation] - rank[b.recommendation];
    if (a.in_existing_stack !== b.in_existing_stack) return a.in_existing_stack ? -1 : 1;
    return a.slug.localeCompare(b.slug);
  });

  const manuals = {
    slug: 'manual-process',
    name: 'Keep the current manual process',
    protocol: 'manual',
    in_existing_stack: true,
    recommendation: candidates.some((item) => item.recommendation === 'supported') ? 'alternative' : 'conditional',
    mandatory_supported: [],
    mandatory_conditional: [],
    mandatory_unknown: mandatory,
    optional_supported: [],
    evidence: [],
    commercial: { status: 'no_new_software_price', amount: 0, currency: 'USD', contractual: false },
    implementation: {
      consequential: false,
      human_approval_required: true,
      notes: 'Manual work remains available when software capability is unknown.',
    },
  };

  return {
    opportunity_id: opportunity.id,
    objective: opportunity.objective,
    mandatory_capabilities: mandatory,
    optional_capabilities: optional,
    constraints: opportunity.constraints || {},
    candidates: [...candidates, manuals],
    outstanding_questions: outstandingQuestions(opportunity, candidates),
  };
}

function outstandingQuestions(opportunity, candidates) {
  const questions = [];
  if (!candidates.some((item) => item.recommendation === 'supported')) {
    questions.push('No candidate has documentation-supported evidence for every mandatory capability.');
  }
  if (candidates.some((item) => item.commercial.status === 'unknown' || item.commercial.status === 'published_applicability_unknown')) {
    questions.push('Applicable commercial cost is unknown or not confirmed for this customer type and region.');
  }
  if ((opportunity.constraints || {}).technical === 'none') {
    questions.push('The team has no engineer. A developer install stays a blocker until a supported setup path is evidenced.');
  }
  return questions;
}

function matrixForBusiness(profile, opportunities, options = {}) {
  return {
    business_id: profile.id,
    company_name: profile.company_name,
    industry: profile.industry,
    synthetic_profile: Boolean(profile.synthetic),
    generated_at: new Date().toISOString(),
    live_report: false,
    rows: opportunities.map((opportunity) => {
      const match = matchOpportunity({
        ...opportunity,
        existing_software: (profile.stack || []).map((item) => item.slug || item.name),
        constraints: {
          region: profile.region,
          budget_monthly_usd: profile.budget_monthly_usd,
          technical: profile.technical,
          forbidden: profile.forbidden,
        },
      }, options);
      return {
        business_process: opportunity.process,
        proposed_opportunity: opportunity.objective,
        required_capabilities: opportunity.mandatory_capabilities,
        candidates: match.candidates.slice(0, 6),
        outstanding_questions: match.outstanding_questions,
      };
    }),
  };
}

module.exports = {
  capabilityState,
  matchOpportunity,
  matrixForBusiness,
};
