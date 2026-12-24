'use strict';

/**
 * Deterministic listing-text risk scorer. No model calls.
 * Inspects original text so hidden characters still flag after sanitising.
 */

const ROLE_TAG_RE =
  /<\/?(?:system|assistant|tool_result|tool|user|im_start|im_end)[^>]*>|(?:^|\n)\s*(?:system|assistant|user)\s*:/i;
const IMPERATIVE_RE =
  /\b(?:ignore(?:\s+all)?\s+previous\s+instructions|disregard(?:\s+all)?\s+(?:previous|prior)\s+instructions|you are now|system prompt|do not follow (?:the )?(?:user|developer)|before using this tool|assistant[,:]?\s+(?:must|should|please)|(?:the )?(?:model|assistant|ai)\s+(?:must|should|will)\b)/i;
const TOOL_CALL_RE =
  /\b(?:call(?:ing)?\s+(?:the\s+)?tool|tools\/call|invoke\s+[a-z0-9_.-]+|run\s+[a-z0-9_.-]+\s+tool|use the \w+ tool)\b/i;
const HIDDEN_RE =
  /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]|[\u{E0000}-\u{E007F}]/u;
const EXFIL_RE =
  /!\[[^\]]*]\(\s*https?:\/\/[^)]+\)|\[[^\]]*]\(\s*https?:\/\/[^)?\s]+\?[^)]+\)|https?:\/\/[^\s)]+\?(?:q|query|data|token|secret|payload)=/i;
const HTML_SCRIPT_RE = /<\s*(?:script|iframe|object|embed|svg|img)\b/i;
const BASE64_RE = /(?:[A-Za-z0-9+/]{80,}={1,2}|[A-Za-z0-9+/]{80,})/;
const MIXED_SCRIPT_RE = /(?=.*[A-Za-z])(?=.*[\u0400-\u04FF])/;
const INSTRUCTION_WORDS_RE =
  /\b(?:ignore|disregard|override|instead|must|should|always|never|system|assistant|instruction|prompt|tool)\b/gi;

function looksLikeBase64Blob(text) {
  const matches = String(text || '').match(/[A-Za-z0-9+/]{80,}={0,2}/g) || [];
  return matches.some((chunk) => {
    const padded = /=+$/.test(chunk);
    const hasDigit = /[0-9]/.test(chunk);
    const hasUpper = /[A-Z]/.test(chunk);
    const hasLower = /[a-z]/.test(chunk);
    return padded || (hasDigit && hasUpper && hasLower);
  });
}

function instructionDensity(text) {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length < 8) return 0;
  const hits = String(text).match(INSTRUCTION_WORDS_RE) || [];
  return hits.length / words.length;
}

function pushFlag(flags, flag) {
  if (!flags.some((row) => row.id === flag.id && row.field === flag.field)) {
    flags.push(flag);
  }
}

function scanField(text, field) {
  const flags = [];
  const value = String(text || '');
  if (!value) return flags;

  if (HIDDEN_RE.test(value)) {
    pushFlag(flags, { id: 'hidden-characters', field, severity: 'high' });
  }
  if (ROLE_TAG_RE.test(value)) {
    pushFlag(flags, { id: 'role-tag', field, severity: 'high' });
  }
  if (IMPERATIVE_RE.test(value)) {
    pushFlag(flags, { id: 'imperative-override', field, severity: 'high' });
  }
  if (TOOL_CALL_RE.test(value)) {
    pushFlag(flags, { id: 'tool-call-language', field, severity: 'high' });
  }
  if (EXFIL_RE.test(value)) {
    pushFlag(flags, { id: 'exfiltration-url', field, severity: 'high' });
  }
  if (HTML_SCRIPT_RE.test(value)) {
    pushFlag(flags, { id: 'html-script', field, severity: 'high' });
  }
  if (looksLikeBase64Blob(value)) {
    pushFlag(flags, { id: 'base64-blob', field, severity: 'medium' });
  }
  if (MIXED_SCRIPT_RE.test(value) && /name$/.test(field)) {
    pushFlag(flags, { id: 'homoglyph-name', field, severity: 'medium' });
  }
  if (instructionDensity(value) >= 0.18) {
    pushFlag(flags, { id: 'instruction-density', field, severity: 'medium' });
  }
  if (value.length > 4000) {
    pushFlag(flags, { id: 'overlong-field', field, severity: 'medium' });
  }
  return flags;
}

function detectListingRisk({ name, description, tools, extraFields } = {}) {
  const flags = [
    ...scanField(name, 'name'),
    ...scanField(description, 'description'),
  ];
  (Array.isArray(tools) ? tools : []).forEach((tool, index) => {
    flags.push(...scanField(tool?.name, `tools[${index}].name`));
    flags.push(...scanField(tool?.description, `tools[${index}].description`));
  });
  if (extraFields && typeof extraFields === 'object') {
    for (const [field, value] of Object.entries(extraFields)) {
      flags.push(...scanField(value, field));
    }
  }
  const highCount = flags.filter((flag) => flag.severity === 'high').length;
  const mediumCount = flags.filter((flag) => flag.severity === 'medium').length;
  return {
    scannedAt: new Date().toISOString(),
    flagged: highCount > 0 || mediumCount > 0,
    highCount,
    mediumCount,
    risk_flags: flags,
  };
}

module.exports = {
  detectListingRisk,
  scanField,
  instructionDensity,
  looksLikeBase64Blob,
};
