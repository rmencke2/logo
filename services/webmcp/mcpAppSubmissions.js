'use strict';

const fs = require('fs');
const path = require('path');
const { assertSafePublicUrl } = require('./ssrf');
const { validateMcpAppSubmission } = require('./mcpApps');

const DEFAULT_SUBMISSIONS_PATH = path.join(__dirname, '..', '..', 'data', 'webmcp-submissions', 'mcp-apps.jsonl');

async function acceptMcpAppSubmission(body, {
  filePath = DEFAULT_SUBMISSIONS_PATH,
  assertUrl = assertSafePublicUrl,
  ip = null,
} = {}) {
  let record;
  try {
    record = validateMcpAppSubmission(body || {});
  } catch (error) {
    if (error.code === 'HONEYPOT') return { ok: true, ignored: true };
    throw error;
  }
  await assertUrl(record.source_url);
  record.ip = ip || null;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.appendFileSync(filePath, `${JSON.stringify(record)}\n`);
  return {
    ok: true,
    submission: {
      id: record.id,
      status: record.status,
      name: record.name,
      entity_type: record.entity_type,
      source_url: record.source_url,
      sdk_version: record.sdk_version,
      verification_status: record.verification_status,
      category: record.category,
      published: false,
    },
  };
}

module.exports = {
  DEFAULT_SUBMISSIONS_PATH,
  acceptMcpAppSubmission,
};
