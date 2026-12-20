'use strict';

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function preferredFromPlaybook(playbook, fallback) {
  const options = asArray(playbook?.commercial_decision_record?.applicable_product_options);
  const incumbent = options.find((item) => item.rank_class === 'incumbent' && item.status !== 'held_later');
  const specialist = options.find((item) => item.rank_class === 'published_specialist' && item.status === 'promising_conditional');
  const preferred = playbook?.preferred_product
    || incumbent?.product
    || specialist?.product
    || playbook?.configuration_guidance?.documented_path?.product
    || fallback
    || null;
  return preferred;
}

function verifiedCapabilities(playbook) {
  const rows = asArray(playbook?.product_comparisons || playbook?.deliverable_completeness?.comparison_rows);
  return rows
    .filter((row) => row.documented || row.published_information || row.extract_document_data || row.fit)
    .slice(0, 6)
    .map((row) => ({
      product: row.product || row.option || row.path || 'Documented option',
      capability: row.documented || row.published_information || row.fit || [row.extract_document_data, row.create_unpaid_supplier_bill, row.human_approval].filter(Boolean).join(' '),
      status: 'documentation_retrieved',
      account_proof: false,
    }));
}

function solutionArchitecture({ opportunityId, playbook, profile, extras = {} }) {
  const preferred = extras.preferred_target_technology || preferredFromPlaybook(playbook, extras.fallback_product);
  const human = extras.human_controls || playbook?.business_opportunity?.human_gate || 'A person keeps the consequential action.';
  return {
    opportunity_id: opportunityId,
    preferred_target_technology: preferred,
    preferred_target_status: 'conditional',
    verified_capabilities: extras.verified_capabilities || verifiedCapabilities(playbook),
    conditional_implementation_eligibility: extras.conditional_implementation_eligibility
      || 'Eligible only after the customer records the current plan, permissions, and a supervised dry run. An unverified account does not erase a preferred evidence-backed target.',
    immediate_pilot_actions: extras.immediate_pilot_actions || asArray(playbook?.strategy?.sequence).slice(0, 3),
    production_authorized: false,
    purchase_authorized: false,
    model_role: extras.model_role || 'Prepare a reviewable draft from approved sources. Do not send, post, refund, or write the system of record.',
    tool_sources: extras.tool_sources || (profile.stack || []).map((item) => item.name),
    excluded_data: extras.excluded_data || (profile.forbidden || []).map((item) => item.replace(/_/g, ' ')),
    human_controls: human,
    manual_baseline_is_not_the_ai_solution: true,
    note: 'The preferred target is a conditional design. It is not production authorization and it is not a purchase authorization. No product is represented as compatible, available, or safe without supporting evidence.',
  };
}

module.exports = { solutionArchitecture, preferredFromPlaybook };
