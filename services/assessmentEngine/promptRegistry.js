'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, 'prompts');

const STAGES = [
  'business-analysis',
  'research-synthesis',
  'opportunity-discovery',
  'workflow-architecture',
  'implementation-roadmap',
  'report-author',
  'advisory-review',
  'independent-evaluator',
  'repair',
];

function loadPrompt(id, version = 'v1') {
  const file = path.join(ROOT, id, `${version}.md`);
  const raw = fs.readFileSync(file, 'utf8');
  const split = raw.split(/\n---\n/);
  const header = split[0];
  const body = split.slice(1).join('\n---\n').trim();
  const fields = {};
  for (const line of header.split('\n')) {
    const index = line.indexOf(':');
    if (index === -1) continue;
    fields[line.slice(0, index).trim()] = line.slice(index + 1).trim();
  }
  if (fields.id !== id) {
    const error = new Error(`Prompt file ${id} declared ${fields.id || 'nothing'}`);
    error.code = 'bad_prompt';
    throw error;
  }
  return {
    id,
    version: fields.version || version,
    purpose: fields.purpose || '',
    input: fields.input || '',
    output: fields.output || '',
    failure: fields.failure || '',
    text: body,
    sha256: crypto.createHash('sha256').update(body).digest('hex'),
    path: path.relative(path.join(__dirname, '..', '..'), file),
  };
}

function loadRegistry() {
  return STAGES.map((id) => loadPrompt(id));
}

module.exports = { STAGES, loadPrompt, loadRegistry };
