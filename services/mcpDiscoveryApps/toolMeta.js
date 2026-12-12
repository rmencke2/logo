'use strict';

const { WORKBENCH_URI } = require('./constants');

/**
 * MCP Apps + ChatGPT-compatible tool _meta.
 * Prefer _meta.ui.*; OpenAI keys kept for ChatGPT UI→tool calls.
 */
function workbenchToolMeta(opts = {}) {
  const visibility = opts.visibility || ['model', 'app'];
  const widgetAccessible = visibility.includes('app');
  return {
    ui: {
      resourceUri: WORKBENCH_URI,
      visibility,
    },
    'openai/outputTemplate': WORKBENCH_URI,
    'openai/widgetAccessible': widgetAccessible,
    'openai/visibility': visibility.includes('model') ? 'public' : 'private',
  };
}

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

module.exports = {
  workbenchToolMeta,
  READ_ONLY_ANNOTATIONS,
};
