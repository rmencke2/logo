'use strict';

/**
 * Classification of enrichment stages. Prefer deterministic local processing.
 * Hosted models are reserved for semantic extraction that local methods cannot
 * complete at the same evidence standard.
 */
const STAGES = Object.freeze([
  {
    id: 'url_safety',
    module: 'services/intelligence/safety.js',
    class: 'deterministic_local',
    hosted_model: false,
  },
  {
    id: 'retrieval',
    module: 'services/intelligence/fetch.js',
    class: 'deterministic_local',
    hosted_model: false,
  },
  {
    id: 'html_parse_and_link_discovery',
    module: 'services/intelligence/discover.js',
    class: 'deterministic_local',
    hosted_model: false,
  },
  {
    id: 'structured_metadata_and_tool_schema',
    module: 'services/intelligence/extract.js',
    class: 'deterministic_local',
    hosted_model: false,
  },
  {
    id: 'excerpt_validation',
    module: 'services/intelligence/evidence.js',
    class: 'deterministic_local',
    hosted_model: false,
  },
  {
    id: 'change_detection',
    module: 'services/intelligence/fingerprint.js',
    class: 'deterministic_local',
    hosted_model: false,
  },
  {
    id: 'deduplication_and_idempotent_persist',
    module: 'services/intelligence/store.js',
    class: 'deterministic_local',
    hosted_model: false,
  },
  {
    id: 'financial_calculations',
    module: 'services/assessmentEngine/finance.js',
    class: 'deterministic_local',
    hosted_model: false,
  },
  {
    id: 'local_semantic_search',
    module: 'services/intelligence/semantic.js',
    class: 'local_semantic_search',
    hosted_model: false,
  },
  {
    id: 'optional_local_model',
    module: 'services/intelligence/localModel.js',
    class: 'optional_local_model',
    hosted_model: false,
  },
  {
    id: 'hosted_deep_extraction',
    module: 'services/intelligence/deepExtract.js',
    class: 'hosted_llm',
    hosted_model: true,
    when: 'Required capabilities remain unknown after deterministic extraction and local search, and a job explicitly allows hosted spend.',
  },
]);

function classifyStage(id) {
  return STAGES.find((stage) => stage.id === id) || null;
}

function hostedStages() {
  return STAGES.filter((stage) => stage.hosted_model);
}

module.exports = {
  STAGES,
  classifyStage,
  hostedStages,
};
