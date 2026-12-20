'use strict';

const SCHEMA_VERSION = 'playbook-1';

const STATUSES = Object.freeze([
  'verified_ready',
  'promising_conditional',
  'unsupported',
  'confirmed_incompatible',
  'insufficient_evidence',
]);

const REQUIRED_FIELDS = Object.freeze([
  'schema_version',
  'company_name',
  'opportunity_id',
  'synthetic_profile',
  'recommendation_status',
  'verified_ready',
  'purchase_authorized',
  'implementation_ready',
  'preferred_product',
  'business_opportunity',
  'customer_facts',
  'hypotheses_and_assumptions',
  'target_outcome',
  'strategy',
  'alternatives',
  'capability_requirements',
  'product_comparisons',
  'commercial_information',
  'workflows',
  'configuration_guidance',
  'human_approval_and_exceptions',
  'finance',
  'implementation_checklist',
  'pilot_test_suite',
  'measurement_toolkit',
  'go_no_go',
  'roadmap',
  'evidence_ledger',
  'outstanding_decisions',
  'clarification_questions',
  'conditional_branches',
  'toolkit',
  'customer_effort_eliminated',
]);

const SECTION_KEYS = Object.freeze([
  'business_opportunity',
  'customer_facts',
  'hypotheses_and_assumptions',
  'target_outcome',
  'strategy',
  'alternatives',
  'capability_requirements',
  'product_comparisons',
  'commercial_information',
  'workflows',
  'configuration_guidance',
  'human_approval_and_exceptions',
  'finance',
  'implementation_checklist',
  'pilot_test_suite',
  'measurement_toolkit',
  'go_no_go',
  'roadmap',
  'evidence_ledger',
  'outstanding_decisions',
]);

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function present(value) {
  if (value == null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return true;
}

function omittedMap(record) {
  const map = new Map();
  for (const item of asArray(record?.omitted_sections)) {
    if (item && item.section) map.set(item.section, item.reason || '');
  }
  return map;
}

function validateContract(record) {
  const failures = [];
  if (!record || typeof record !== 'object') return ['playbook record is missing'];
  if (record.schema_version !== SCHEMA_VERSION) failures.push('schema_version must be playbook-1');
  for (const field of REQUIRED_FIELDS) {
    if (!(field in record)) failures.push(`missing field ${field}`);
  }
  if (!STATUSES.includes(record.recommendation_status)) {
    failures.push(`recommendation_status ${record.recommendation_status} is not allowed`);
  }
  const omitted = omittedMap(record);
  for (const section of SECTION_KEYS) {
    if (!present(record[section]) && !omitted.has(section)) {
      failures.push(`section ${section} is empty and not omitted`);
    }
    if (omitted.has(section) && !String(omitted.get(section) || '').trim()) {
      failures.push(`omitted section ${section} has no reason`);
    }
  }
  if (asArray(record.clarification_questions).length > 5) {
    failures.push('more than five clarification questions');
  }
  if (record.verified_ready === true && record.recommendation_status !== 'verified_ready') {
    failures.push('verified_ready disagrees with recommendation_status');
  }
  if (record.purchase_authorized === true && record.verified_ready !== true) {
    failures.push('purchase cannot be authorized unless the recommendation is verified ready');
  }
  if (record.implementation_ready === true && record.recommendation_status === 'insufficient_evidence') {
    failures.push('insufficient evidence cannot be implementation-ready');
  }
  if (record.generic_fallback === true && record.implementation_ready === true) {
    failures.push('generic fallback cannot be presented as implementation-ready');
  }
  return failures;
}

module.exports = {
  SCHEMA_VERSION,
  STATUSES,
  REQUIRED_FIELDS,
  SECTION_KEYS,
  validateContract,
  asArray,
  present,
};
