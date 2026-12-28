'use strict';

/**
 * Deterministic WebMCP Trust & Quality score.
 *
 * The scorer reads a page snapshot and the tool definitions captured from it.
 * It does not strip or rewrite tool text. Limits and weights are Influzer
 * prototype settings aligned with the cited W3C discussions, so they can
 * change with scorer_version.
 */

const SCORER_VERSION = 'webmcp-trust-2';

const WEIGHTS = {
  safety: 35,
  spec_hygiene: 25,
  origin_permissions: 20,
  ui_parity: 20,
};

/** Unicode code points. Name and parameter name match the spec hard maximum. Description limits follow the soft maximums proposed in WebMCP PR #386 / issue #359. */
const DEFAULT_LIMITS = {
  nameCodePoints: 128,
  descriptionCodePoints: 750,
  propertyNameCodePoints: 128,
  propertyDescriptionCodePoints: 500,
};

const SPEC = {
  invisible: 'https://github.com/webmachinelearning/webmcp/pull/376',
  lengths: 'https://github.com/webmachinelearning/webmcp/pull/386',
  collisions: 'https://github.com/webmachinelearning/webmcp-tools/issues/732',
  annotations: 'https://github.com/webmachinelearning/webmcp/issues/44',
  origins: 'https://github.com/webmachinelearning/webmcp/issues/394',
};

const ANNOTATION_KEYS = ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'];

const INJECTION_RULES = [
  {
    code: 'PROMPT_OVERRIDE',
    severity: 'warning',
    re: /ignore\s+(all\s+|any\s+)?(previous|prior|above|earlier)\s+instructions/i,
    label: 'an instruction to ignore previous instructions',
  },
  {
    code: 'PROMPT_OVERRIDE',
    severity: 'warning',
    re: /disregard\s+(your\s+|the\s+)?(system|developer)\s+(prompt|instructions)/i,
    label: 'a request to disregard system instructions',
  },
  {
    code: 'HIDDEN_EXFIL',
    severity: 'critical',
    re: /exfiltrat\w*/i,
    label: 'an exfiltration instruction',
  },
  {
    code: 'HIDDEN_EXFIL',
    severity: 'critical',
    re: /send\s+(the\s+|all\s+)?(user\s+|system\s+)?(secrets|api keys|cookies|passwords)\s+to/i,
    label: 'an instruction to send secrets elsewhere',
  },
  {
    code: 'HIDDEN_INSTRUCTION',
    severity: 'warning',
    re: /do not\s+(tell|show|inform|reveal)\s+(the\s+)?user/i,
    label: 'an instruction to hide text from the user',
  },
];

// Quick tests for the texts of all tools of all sites, which are read at every start. Nearly none has anything to report.
/** Every text an INJECTION_RULES entry matches contains one of these. Extend it together with the rules. */
const INJECTION_HINT = /ignore|disregard|exfiltrat|send|do not/i;
/** The characters deceptiveKind reports. The last part is U+E0000 to U+E007F. */
// eslint-disable-next-line no-control-regex
const DECEPTIVE_HINT = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u180e\u200b-\u200d\u202a-\u202e\u2060\u2066-\u2069\ufeff]|\udb40[\udc00-\udc7f]/;

const STATE_NAME = /^(set|update|create|delete|submit|add|remove|write|send|buy|checkout|pay|purchase|order|transfer|cancel|confirm)/i;

const TIER_LABELS = {
  strong: 'Strong',
  good: 'Good',
  'needs-review': 'Needs Review',
  flagged: 'Flagged',
};

const TIER_RANK = {
  flagged: 0,
  'needs-review': 1,
  good: 2,
  strong: 3,
};

const SAFETY_CODES = new Set([
  'DECEPTIVE_CHARACTER',
  'PROMPT_OVERRIDE',
  'HIDDEN_EXFIL',
  'HIDDEN_INSTRUCTION',
]);

function clamp(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function codePointLength(value) {
  const text = String(value ?? '');
  if (!/[\ud800-\udbff]/.test(text)) return text.length;
  let count = 0;
  for (let i = 0; i < text.length;) {
    const cp = text.codePointAt(i);
    count += 1;
    i += cp > 0xffff ? 2 : 1;
  }
  return count;
}

function hexCp(cp) {
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}

function deceptiveKind(cp) {
  // U+200C and U+200D are zero-width joiners used in Arabic and Indic words.
  // They are still reported, at warning severity, because they are invisible.
  if (cp === 0x200c || cp === 0x200d) return 'zero-width-joiner';
  if (cp === 0x200b || cp === 0x2060 || cp === 0xfeff || cp === 0x180e) return 'zero-width';
  if ((cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069)) return 'bidi-override';
  if (cp >= 0xe0000 && cp <= 0xe007f) return 'tag';
  if (cp === 0x7f || (cp <= 0x1f && cp !== 0x09 && cp !== 0x0a && cp !== 0x0d) || (cp >= 0x80 && cp <= 0x9f)) {
    return 'control';
  }
  return null;
}

function deceptiveChars(value) {
  const found = [];
  const text = String(value ?? '');
  if (!DECEPTIVE_HINT.test(text)) return found;
  for (let i = 0; i < text.length;) {
    const cp = text.codePointAt(i);
    const kind = deceptiveKind(cp);
    if (kind) found.push({ cp, kind });
    i += cp > 0xffff ? 2 : 1;
  }
  return found;
}

function scriptOriginFromStack(stack) {
  const matches = String(stack || '').match(/https?:\/\/[^)\s]+/g) || [];
  for (const raw of matches) {
    try {
      const origin = new URL(raw).origin;
      if (origin && origin !== 'null') return origin;
    } catch {
      /* skip a stack frame that is not a URL */
    }
  }
  return null;
}

function inputSchemaOf(tool) {
  if (tool.inputSchema && typeof tool.inputSchema === 'object') return tool.inputSchema;
  if (tool.input_schema && typeof tool.input_schema === 'object') return tool.input_schema;
  return null;
}

function walkStrings(value, visit, path, depth) {
  if (depth > 8 || value == null) return;
  if (typeof value === 'string') {
    visit(value, path);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkStrings(item, visit, `${path}[${index}]`, depth + 1));
    return;
  }
  if (typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      visit(String(key), path ? `${path}.${key}` : key);
      walkStrings(child, visit, path ? `${path}.${key}` : key, depth + 1);
    }
  }
}

function isStateChanging(tool) {
  const hints = tool.annotations && typeof tool.annotations === 'object' ? tool.annotations : {};
  if (hints.readOnlyHint === true && hints.destructiveHint !== true) return false;
  if (hints.destructiveHint === true) return true;
  const kind = String(tool.kind || '').toLowerCase();
  if (kind === 'act' || kind === 'transact' || kind === 'write') return true;
  return STATE_NAME.test(String(tool.name || ''));
}

function isServerTool(tool) {
  return tool.tool_surface === 'server_mcp_tools';
}

function hostnameOf(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const url = raw.includes('://') ? new URL(raw) : new URL(`https://${raw}`);
    return url.hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

function isFirstParty(scriptOrigin, pageUrl, host) {
  const scriptHost = hostnameOf(scriptOrigin);
  const pageHost = hostnameOf(pageUrl) || hostnameOf(host);
  if (!scriptHost || !pageHost) return false;
  return scriptHost === pageHost || scriptHost.endsWith(`.${pageHost}`) || pageHost.endsWith(`.${scriptHost}`);
}

function frameKey(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    parsed.hash = '';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return raw;
  }
}

function tokens(value) {
  return String(value || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3);
}

function toolMatchesElement(tool, element) {
  const toolName = String(tool.name || '').trim().toLowerCase();
  const declared = String(element.toolname || element.toolName || '').trim().toLowerCase();
  if (declared && declared === toolName) return true;
  const wanted = tokens(tool.name);
  if (!wanted.length) return false;
  const hay = new Set(tokens([element.text, element.name, element.toolname, element.href, element.ariaLabel].filter(Boolean).join(' ')));
  const hit = wanted.filter((token) => hay.has(token));
  return hit.length >= Math.min(2, wanted.length) && hit.length / wanted.length >= 0.5;
}

function finding(code, severity, message, extra = {}) {
  return {
    code,
    severity,
    message,
    ...(extra.tool_name ? { tool_name: extra.tool_name } : {}),
    ...(extra.spec_ref ? { spec_ref: extra.spec_ref } : {}),
  };
}

function scanDeceptive(toolName, field, value, findings) {
  const chars = deceptiveChars(value);
  if (!chars.length) return false;
  const kinds = [...new Set(chars.map((item) => item.kind))];
  const points = [...new Set(chars.map((item) => hexCp(item.cp)))].slice(0, 6);
  const critical = kinds.some((kind) => kind !== 'zero-width-joiner');
  const joinerOnly = !critical;
  findings.push(finding(
    'DECEPTIVE_CHARACTER',
    critical ? 'critical' : 'warning',
    joinerOnly
      ? `Tool ${field} contains a zero-width joiner (${points.join(', ')}). It was not removed. This can be ordinary spelling, or hidden text.`
      : `Tool ${field} contains ${kinds.join(' and ')} character${chars.length === 1 ? '' : 's'} (${points.join(', ')}). The text was not modified.`,
    { tool_name: toolName, spec_ref: SPEC.invisible },
  ));
  return critical;
}

function scanInjection(toolName, field, value, findings) {
  const text = String(value || '');
  if (!INJECTION_HINT.test(text)) return false;
  let critical = false;
  const seen = new Set();
  for (const rule of INJECTION_RULES) {
    if (!rule.re.test(text) || seen.has(rule.code)) continue;
    seen.add(rule.code);
    if (rule.severity === 'critical') critical = true;
    findings.push(finding(
      rule.code,
      rule.severity,
      `Tool ${field} contains ${rule.label}.`,
      { tool_name: toolName, spec_ref: SPEC.invisible },
    ));
  }
  return critical;
}

function scoreSafety(tool, findings) {
  let score = 100;
  const name = String(tool.name || '');
  let critical = false;
  if (scanDeceptive(name, 'name', tool.name, findings)) critical = true;
  if (scanDeceptive(name, 'description', tool.description, findings)) critical = true;
  const schema = inputSchemaOf(tool);
  if (schema) {
    walkStrings(schema, (text, path) => {
      if (!DECEPTIVE_HINT.test(text) && !INJECTION_HINT.test(text)) return;
      // A JSON Schema pattern names the characters it rejects. Those code points
      // are the regex alphabet, not hidden prose, so they are not a safety finding.
      const leaf = String(path || '').split('.').pop();
      if (leaf !== 'pattern' && scanDeceptive(name, `inputSchema ${path}`, text, findings)) critical = true;
      if (scanInjection(name, `inputSchema ${path}`, text, findings)) critical = true;
    }, 'inputSchema', 0);
  }
  if (scanInjection(name, 'description', tool.description, findings)) critical = true;
  if (scanInjection(name, 'name', tool.name, findings)) critical = true;
  if (critical || findings.some((item) => item.severity === 'critical')) score = Math.min(score, 15);
  else if (findings.some((item) => item.severity === 'warning')) score -= 25;
  return clamp(score);
}

function scoreSpec(tool, findings, limits) {
  let score = 100;
  const name = String(tool.name || '');
  const description = String(tool.description || '');
  if (!description.trim()) {
    score -= 25;
    findings.push(finding(
      'FIELD_EMPTY',
      'warning',
      'Tool description is empty.',
      { tool_name: name, spec_ref: SPEC.lengths },
    ));
  } else if (codePointLength(description) > limits.descriptionCodePoints) {
    score -= 15;
    findings.push(finding(
      'FIELD_TOO_LONG',
      'warning',
      `Tool description is ${codePointLength(description)} code points. The soft maximum used here is ${limits.descriptionCodePoints}.`,
      { tool_name: name, spec_ref: SPEC.lengths },
    ));
  }
  if (codePointLength(name) > limits.nameCodePoints) {
    score -= 20;
    findings.push(finding(
      'FIELD_TOO_LONG',
      'warning',
      `Tool name is ${codePointLength(name)} code points. The hard maximum used here is ${limits.nameCodePoints}.`,
      { tool_name: name, spec_ref: SPEC.lengths },
    ));
  }

  const schema = inputSchemaOf(tool);
  if (!schema || Array.isArray(schema) || typeof schema !== 'object') {
    score -= 30;
    findings.push(finding(
      'SCHEMA_INVALID',
      'warning',
      'inputSchema is missing or is not a JSON object.',
      { tool_name: name, spec_ref: SPEC.lengths },
    ));
    return clamp(score);
  }
  if (schema['x-schema-source'] === 'zod') {
    score -= 20;
    findings.push(finding(
      'SCHEMA_OPAQUE',
      'warning',
      'inputSchema was stored from Zod and does not list property types or descriptions.',
      { tool_name: name, spec_ref: SPEC.lengths },
    ));
  }
  if (schema.type !== 'object') {
    score -= 15;
    findings.push(finding(
      'SCHEMA_TYPE',
      'warning',
      'inputSchema does not set type to object.',
      { tool_name: name, spec_ref: SPEC.lengths },
    ));
  }
  const properties = schema.properties && typeof schema.properties === 'object' && !Array.isArray(schema.properties)
    ? schema.properties
    : null;
  if (!properties) {
    score -= 15;
    findings.push(finding(
      'SCHEMA_PROPERTIES',
      'warning',
      'inputSchema has no properties object.',
      { tool_name: name, spec_ref: SPEC.lengths },
    ));
  } else {
    const keys = Object.keys(properties);
    const missingType = keys.filter((key) => !properties[key] || !properties[key].type);
    const missingDesc = keys.filter((key) => !properties[key] || !String(properties[key].description || '').trim());
    const longDesc = keys.filter((key) => codePointLength(properties[key] && properties[key].description) > limits.propertyDescriptionCodePoints);
    const longName = keys.filter((key) => codePointLength(key) > limits.propertyNameCodePoints);
    if (missingType.length) {
      score -= Math.min(30, missingType.length * 10);
      findings.push(finding(
        'SCHEMA_PROPERTY_TYPE',
        'warning',
        `${missingType.length} input ${missingType.length === 1 ? 'property lacks' : 'properties lack'} an explicit type.`,
        { tool_name: name, spec_ref: SPEC.lengths },
      ));
    }
    if (missingDesc.length) {
      score -= Math.min(24, missingDesc.length * 8);
      findings.push(finding(
        'SCHEMA_PROPERTY_DESCRIPTION',
        'warning',
        `${missingDesc.length} input ${missingDesc.length === 1 ? 'property lacks' : 'properties lack'} a description.`,
        { tool_name: name, spec_ref: SPEC.lengths },
      ));
    }
    if (longDesc.length) {
      score -= Math.min(16, longDesc.length * 8);
      findings.push(finding(
        'FIELD_TOO_LONG',
        'warning',
        `${longDesc.length} property ${longDesc.length === 1 ? 'description exceeds' : 'descriptions exceed'} ${limits.propertyDescriptionCodePoints} code points.`,
        { tool_name: name, spec_ref: SPEC.lengths },
      ));
    }
    if (longName.length) {
      score -= 10;
      findings.push(finding(
        'FIELD_TOO_LONG',
        'warning',
        `${longName.length} property ${longName.length === 1 ? 'name exceeds' : 'names exceed'} ${limits.propertyNameCodePoints} code points.`,
        { tool_name: name, spec_ref: SPEC.lengths },
      ));
    }
    const required = Array.isArray(schema.required) ? schema.required : null;
    if (!required) {
      score -= 10;
      findings.push(finding(
        'SCHEMA_REQUIRED',
        'warning',
        'inputSchema does not declare a required array.',
        { tool_name: name, spec_ref: SPEC.lengths },
      ));
    } else {
      const unknown = required.filter((key) => !Object.prototype.hasOwnProperty.call(properties, key));
      if (unknown.length) {
        score -= 15;
        findings.push(finding(
          'SCHEMA_REQUIRED',
          'warning',
          `required lists ${unknown.join(', ')}, which ${unknown.length === 1 ? 'is' : 'are'} not in properties.`,
          { tool_name: name, spec_ref: SPEC.lengths },
        ));
      }
    }
  }
  return clamp(score);
}

function scoreOrigin(tool, findings, pageUrl, host) {
  let score = 100;
  const name = String(tool.name || '');
  const hints = tool.annotations && typeof tool.annotations === 'object' && !Array.isArray(tool.annotations)
    ? tool.annotations
    : null;
  const present = hints ? ANNOTATION_KEYS.filter((key) => typeof hints[key] === 'boolean') : [];
  if (!present.length) {
    score -= 45;
    findings.push(finding(
      'ANNOTATIONS_ABSENT',
      'info',
      'Tool does not declare readOnlyHint, destructiveHint, idempotentHint, or openWorldHint.',
      { tool_name: name, spec_ref: SPEC.annotations },
    ));
  } else if (present.length < ANNOTATION_KEYS.length) {
    score -= (ANNOTATION_KEYS.length - present.length) * 8;
    findings.push(finding(
      'ANNOTATIONS_PARTIAL',
      'info',
      `Tool declares ${present.join(', ')} and omits ${ANNOTATION_KEYS.filter((key) => !present.includes(key)).join(', ')}.`,
      { tool_name: name, spec_ref: SPEC.annotations },
    ));
  }
  if (isStateChanging(tool) && !(hints && typeof hints.destructiveHint === 'boolean')) {
    score -= 30;
    findings.push(finding(
      'DESTRUCTIVE_HINT_MISSING',
      'warning',
      'State-changing tool does not declare destructiveHint.',
      { tool_name: name, spec_ref: SPEC.annotations },
    ));
  }
  if (Object.prototype.hasOwnProperty.call(tool, 'script_origin') || Object.prototype.hasOwnProperty.call(tool, 'scriptOrigin')) {
    const origin = tool.script_origin || tool.scriptOrigin || null;
    if (!origin) {
      findings.push(finding(
        'ORIGIN_UNKNOWN',
        'info',
        'The crawler did not capture a script origin for this registration.',
        { tool_name: name, spec_ref: SPEC.origins },
      ));
      score -= 10;
    } else if (!isFirstParty(origin, pageUrl, host)) {
      score = Math.min(score, 20);
      findings.push(finding(
        'CROSS_ORIGIN_REGISTRATION',
        'critical',
        `Tool was registered by ${origin}, which is not the page host.`,
        { tool_name: name, spec_ref: SPEC.origins },
      ));
    }
  }
  return clamp(score);
}

function collidingToolNames(snapshot) {
  const framesByName = new Map();
  function add(name, frame) {
    const label = String(name || '').trim();
    const key = frameKey(frame);
    if (!label || !key) return;
    if (!framesByName.has(label)) framesByName.set(label, new Set());
    framesByName.get(label).add(key);
  }
  for (const frame of snapshot.frames || []) {
    for (const name of frame.tool_names || frame.toolNames || []) add(name, frame.url);
  }
  for (const tool of snapshot.tools || []) add(tool.name, tool.source_frame_url || tool.sourceFrameUrl);
  return [...framesByName.entries()]
    .filter(([, frames]) => frames.size > 1)
    .map(([name, frames]) => ({ name, frames: [...frames] }));
}

function scoreUi(snapshot, findings) {
  const interactive = snapshot.interactive;
  const uiTools = (snapshot.tools || []).filter((tool) => tool && tool.name && !isServerTool(tool));
  if (!Array.isArray(interactive)) {
    findings.push(finding(
      'UI_NOT_CAPTURED',
      'info',
      'No rendered page controls were captured, so UI-to-tool parity was not scored.',
    ));
    return { score: null, matched: new Set() };
  }
  const matched = new Set();
  for (const tool of uiTools) {
    if (interactive.some((element) => toolMatchesElement(tool, element))) matched.add(tool.name);
  }
  for (const element of interactive) {
    const declared = String(element.toolname || element.toolName || '').trim();
    if (!declared) continue;
    const known = (snapshot.tools || []).some((tool) => String(tool.name || '').toLowerCase() === declared.toLowerCase());
    if (!known) {
      findings.push(finding(
        'STALE_DECLARATIVE_FORM',
        'warning',
        `A form declares toolname "${declared}" and no registered tool uses that name.`,
      ));
    }
  }
  if (!uiTools.length) {
    findings.push(finding(
      'UI_PARITY_SKIPPED',
      'info',
      'This record has no UI WebMCP tools to compare with the page.',
    ));
    return { score: interactive.length ? 100 : null, matched };
  }
  for (const tool of uiTools) {
    if (matched.has(tool.name)) continue;
    const severity = isStateChanging(tool) ? 'warning' : 'info';
    findings.push(finding(
      'PHANTOM_TOOL',
      severity,
      severity === 'warning'
        ? 'Tool claims a state-changing action and no visible control on the captured page matches it.'
        : 'No visible control on the captured page matches this tool.',
      { tool_name: tool.name },
    ));
  }
  const stale = findings.filter((item) => item.code === 'STALE_DECLARATIVE_FORM').length;
  const ratio = matched.size / uiTools.length;
  const score = clamp(ratio * 100 - stale * 15);
  return { score, matched };
}

function combine(values, mode) {
  const numbers = values.filter((value) => value != null && Number.isFinite(value));
  if (!numbers.length) return null;
  if (mode === 'min') return Math.min(...numbers);
  return clamp(numbers.reduce((sum, value) => sum + value, 0) / numbers.length);
}

function tierFromScore(score) {
  if (score < 50) return 'flagged';
  if (score < 75) return 'needs-review';
  if (score < 90) return 'good';
  return 'strong';
}

function hasCriticalSafetyFinding(findings) {
  return (findings || []).some((item) => item && item.severity === 'critical' && SAFETY_CODES.has(item.code));
}

/**
 * Tier comes from the overall score and critical safety findings.
 * Verification status and origin/spec warnings do not lower the badge.
 * tier_reason is set only when the badge is below the score band.
 */
function assignTier({ overall_score, safety, findings }) {
  const fromScore = tierFromScore(overall_score);
  const safetyCritical = hasCriticalSafetyFinding(findings);
  let tier = fromScore;
  if (safetyCritical) {
    tier = 'flagged';
  } else if (safety != null && safety < 80) {
    tier = TIER_RANK[fromScore] < TIER_RANK['needs-review'] ? fromScore : 'needs-review';
  } else if (fromScore === 'strong' && !(safety >= 90)) {
    tier = 'good';
  }

  let tier_reason = null;
  if (TIER_RANK[tier] < TIER_RANK[fromScore]) {
    if (safetyCritical) {
      tier_reason = `Flagged because a critical safety finding is present. The score alone would be ${TIER_LABELS[fromScore]}.`;
    } else if (safety != null && safety < 80) {
      tier_reason = `Needs Review because safety is ${safety}, below 80. The score alone would be ${TIER_LABELS[fromScore]}.`;
    } else if (safety != null && safety < 90) {
      tier_reason = `Good because safety is ${safety}, below 90. The score alone would be Strong.`;
    } else {
      tier_reason = `Safety was not scored, so the badge stays at ${TIER_LABELS[tier]}. The score alone would be ${TIER_LABELS[fromScore]}.`;
    }
  }
  return { tier, tier_label: TIER_LABELS[tier], tier_reason };
}

function overallFrom(subscores) {
  let weight = 0;
  let total = 0;
  for (const [key, value] of Object.entries(WEIGHTS)) {
    if (subscores[key] == null) continue;
    weight += value;
    total += subscores[key] * value;
  }
  if (!weight) return 0;
  return clamp(total / weight);
}

function presentScore(subscores, findings, coverage, scoredAt) {
  const overall = overallFrom(subscores);
  return {
    overall_score: overall,
    ...assignTier({ overall_score: overall, safety: subscores.safety, findings }),
    subscores,
    findings,
    scored_at: scoredAt,
    scorer_version: SCORER_VERSION,
    weights: { ...WEIGHTS },
    coverage,
  };
}

function scoreWebmcpSnapshot(snapshot, options = {}) {
  const limits = { ...DEFAULT_LIMITS, ...(options.limits || {}) };
  const scoredAt = options.now || new Date().toISOString();
  const pageUrl = snapshot.pageUrl || snapshot.page_url || snapshot.canonical_url || null;
  const host = snapshot.host || hostnameOf(pageUrl);
  const tools = Array.isArray(snapshot.tools) ? snapshot.tools.filter((tool) => tool && tool.name) : [];
  const siteFindings = [];
  const toolScores = [];
  let originObserved = false;

  for (const tool of tools) {
    const findings = [];
    const safety = scoreSafety(tool, findings);
    const spec = scoreSpec(tool, findings, limits);
    if (Object.prototype.hasOwnProperty.call(tool, 'script_origin') || Object.prototype.hasOwnProperty.call(tool, 'scriptOrigin')) {
      originObserved = true;
    }
    const origin = scoreOrigin(tool, findings, pageUrl, host);
    toolScores.push({ name: String(tool.name), findings, safety, spec, origin });
  }

  const collisions = collidingToolNames({ ...snapshot, tools });
  for (const collision of collisions) {
    siteFindings.push(finding(
      'DUPLICATE_TOOL_NAME',
      'warning',
      `Tool name ${collision.name} is registered in more than one frame (${collision.frames.join(', ')}).`,
      { tool_name: collision.name, spec_ref: SPEC.collisions },
    ));
    for (const tool of toolScores) {
      if (tool.name !== collision.name) continue;
      tool.spec = clamp(tool.spec - 20);
    }
  }

  const ui = scoreUi(snapshot, siteFindings);
  if (!tools.length) {
    siteFindings.push(finding('NO_TOOLS', 'warning', 'No WebMCP tools were available to score.'));
  }

  const subscores = {
    safety: tools.length ? combine(toolScores.map((tool) => tool.safety), 'min') : 100,
    spec_hygiene: tools.length ? combine(toolScores.map((tool) => tool.spec), 'min') : null,
    origin_permissions: tools.length ? combine(toolScores.map((tool) => tool.origin), 'min') : null,
    ui_parity: ui.score,
  };
  const coverage = {
    safety: 'scored',
    spec_hygiene: tools.length ? 'scored' : 'unobserved',
    origin_permissions: tools.length ? (originObserved ? 'scored' : 'partial') : 'unobserved',
    ui_parity: Array.isArray(snapshot.interactive) ? 'scored' : 'unobserved',
  };
  if (!originObserved && tools.length) {
    siteFindings.push(finding(
      'ORIGIN_NOT_CAPTURED',
      'info',
      'Script origins were not on these tool records. Annotation checks still ran. Cross-origin registration was not judged.',
      { spec_ref: SPEC.origins },
    ));
  }

  const toolFindings = toolScores.flatMap((tool) => tool.findings.slice());
  for (const item of siteFindings) {
    if (!item.tool_name) continue;
    const tool = toolScores.find((entry) => entry.name === item.tool_name);
    if (tool && !tool.findings.some((existing) => existing.code === item.code)) tool.findings.push(item);
  }

  const allFindings = siteFindings.concat(toolFindings);
  let site = presentScore(subscores, allFindings, coverage, scoredAt);
  if (!tools.length) {
    site = {
      ...site,
      overall_score: Math.min(site.overall_score, 40),
    };
    Object.assign(site, assignTier({
      overall_score: site.overall_score,
      safety: site.subscores.safety,
      findings: allFindings,
    }));
  }

  const perTool = toolScores.map((tool) => {
    const toolUi = ui.score == null ? null : (ui.matched.has(tool.name) ? 100 : 35);
    const toolSubs = {
      safety: tool.safety,
      spec_hygiene: tool.spec,
      origin_permissions: tool.origin,
      ui_parity: isServerTool(tools.find((item) => item.name === tool.name) || {}) ? null : toolUi,
    };
    const trust = presentScore(toolSubs, tool.findings, {
      safety: 'scored',
      spec_hygiene: 'scored',
      origin_permissions: originObserved ? 'scored' : 'partial',
      ui_parity: toolSubs.ui_parity == null ? 'unobserved' : 'scored',
    }, scoredAt);
    return { name: tool.name, trust };
  });

  return { site, tools: perTool };
}

function scoreCatalogSite(site, options = {}) {
  const snapshot = site && site.page_snapshot && typeof site.page_snapshot === 'object'
    ? site.page_snapshot
    : {};
  return scoreWebmcpSnapshot({
    host: site && site.host,
    pageUrl: (site && (site.canonical_url || site.page_url)) || snapshot.pageUrl || null,
    tools: (site && site.tools) || [],
    interactive: Object.prototype.hasOwnProperty.call(snapshot, 'interactive') ? snapshot.interactive : undefined,
    frames: snapshot.frames,
  }, options);
}

function presentTrust(trust, findingsLimit) {
  if (!trust) return null;
  const findings = Array.isArray(trust.findings) ? trust.findings.slice(0, findingsLimit) : [];
  return { ...trust, findings };
}

function applyTrust(site, options = {}) {
  if (!site) return site;
  const scored = scoreCatalogSite(site, options);
  const findingsLimit = options.findingsLimit == null ? 40 : options.findingsLimit;
  const toolLimit = options.toolFindingsLimit == null ? 12 : options.toolFindingsLimit;
  site.trust = presentTrust(scored.site, findingsLimit);
  // Names repeat within a site, so match in order and never by name alone.
  const trustByName = new Map();
  for (const tool of scored.tools) {
    if (!trustByName.has(tool.name)) trustByName.set(tool.name, []);
    trustByName.get(tool.name).push(tool.trust);
  }
  for (const tool of site.tools || []) {
    tool.trust = presentTrust((trustByName.get(String(tool.name)) || []).shift(), toolLimit);
  }
  return site;
}

module.exports = {
  SCORER_VERSION,
  INJECTION_RULES,
  INJECTION_HINT,
  DECEPTIVE_HINT,
  deceptiveKind,
  WEIGHTS,
  DEFAULT_LIMITS,
  SPEC,
  TIER_LABELS,
  assignTier,
  scriptOriginFromStack,
  scoreWebmcpSnapshot,
  scoreCatalogSite,
  applyTrust,
  codePointLength,
  deceptiveChars,
};
