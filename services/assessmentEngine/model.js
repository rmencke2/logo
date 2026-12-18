'use strict';

const { loadConfig } = require('./config');

function deterministicProvider() {
  return {
    name: 'deterministic',
    complete() {
      return {
        used: false,
        text: null,
        model: null,
        provider: 'deterministic',
        input_tokens: 0,
        output_tokens: 0,
        cost_usd: 0,
        reason: 'model_not_configured',
      };
    },
  };
}

function complete(profileName, input, options = {}) {
  const config = options.config || loadConfig();
  const profile = config.models[profileName];
  if (!profile) {
    const error = new Error('Unknown model profile');
    error.code = 'bad_profile';
    throw error;
  }
  const estimate = Number(options.estimateUsd || 0);
  const spent = Number(options.spentUsd || 0);
  if (spent + estimate > config.max_cost_usd) {
    const error = new Error('Assessment cost ceiling reached');
    error.code = 'cost_ceiling';
    throw error;
  }
  const provider = options.provider || deterministicProvider();
  if (provider.name !== 'deterministic' && !config.allow_model_spend) {
    const error = new Error('Model spend is not approved');
    error.code = 'model_spend_not_approved';
    throw error;
  }
  const result = provider.complete({ profile: profileName, model: profile.model, input });
  return {
    ...result,
    profile: profileName,
    configured_model: profile.model,
  };
}

module.exports = { deterministicProvider, complete };
