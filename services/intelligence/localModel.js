'use strict';

const { localModelEnabled } = require('./flags');

function hardwareProfile() {
  const os = require('os');
  return {
    cpus: os.cpus().length,
    total_memory_bytes: os.totalmem(),
    free_memory_bytes: os.freemem(),
    platform: os.platform(),
    arch: os.arch(),
    gpu: process.env.NVIDIA_VISIBLE_DEVICES || null,
  };
}

function localModelAvailability() {
  const hardware = hardwareProfile();
  const enabled = localModelEnabled();
  return {
    enabled,
    available: false,
    reason: enabled
      ? 'No local open-weight runtime is configured in this repository.'
      : 'Local model processing is optional and defaults off.',
    hardware,
    suitable_for_replacing_hosted_extraction: false,
    note: 'Do not replace the hosted extractor solely to reduce API spend if quality would deteriorate.',
  };
}

async function runLocalModel() {
  const availability = localModelAvailability();
  const error = new Error(availability.reason);
  error.code = 'local_model_unavailable';
  error.availability = availability;
  throw error;
}

module.exports = {
  hardwareProfile,
  localModelAvailability,
  runLocalModel,
};
