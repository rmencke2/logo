/**
 * Honest MCP listing quality signals — facts from catalog + live probe state.
 * Never produces a "SAFE" / install-approved verdict.
 */

/** @typedef {'live_ok' | 'auth_required' | 'unreachable' | 'not_probed' | 'local_unprobed'} LiveStatus */
/** @typedef {'required' | 'none_detected' | 'unknown'} AuthGate */
/** @typedef {'live' | 'registry' | 'catalog' | 'none'} ToolsSource */
/** @typedef {'ready' | 'indexed' | 'thin' | 'unverified'} DemowareTier */

const LIVE_STATUS_LABELS = {
  live_ok: 'Live OK',
  auth_required: 'Auth required',
  unreachable: 'Unreachable',
  not_probed: 'Not probed',
  local_unprobed: 'Local only',
};

const AUTH_GATE_LABELS = {
  required: 'Sign-in required',
  none_detected: 'No sign-in seen',
  unknown: 'Sign-in unknown',
};

/** The same, next to the word "Sign-in". */
const SIGN_IN_VALUES = { required: 'Required', none_detected: 'None seen', unknown: 'Not known' };

const TOOLS_SOURCE_LABELS = {
  live: 'Read live from the server',
  registry: 'Copied from another registry',
  catalog: 'From the listing, not confirmed by our latest check',
  none: 'No tools indexed',
};

/** Results of the daily check that compared or stored tools. A probe from a page view has none of these: it stores no tools. */
const TOOLS_WERE_READ = new Set(['unchanged', 'tools_changed', 'newly_indexed']);

const DEMOWARE_TIER_LABELS = {
  ready: 'Ready surface',
  indexed: 'Tools indexed',
  thin: 'Thin listing',
  unverified: 'Unverified',
};

/**
 * @param {object} server
 * @returns {boolean}
 */
function hasHttpEndpoint(server) {
  const url = server.mcp_endpoint || server.deployment_url || server.primary_url || server.connection_url || '';
  return /^https?:\/\//i.test(String(url));
}

/**
 * @param {object} server
 * @returns {boolean}
 */
function isLocalTransport(server) {
  const t = String(server.transport || '').toLowerCase();
  return t === 'stdio' || t === 'local';
}

/**
 * @param {object|null|undefined} entry - row from mcp-validation-state.json
 * @param {object} server
 * @returns {LiveStatus}
 */
function resolveLiveStatus(server, entry) {
  const endpointStatus = entry?.endpoint_status ? String(entry.endpoint_status) : '';
  if (endpointStatus === 'ok') return 'live_ok';
  if (endpointStatus === 'auth_required') return 'auth_required';
  if (
    endpointStatus === 'unreachable' ||
    endpointStatus === 'error' ||
    endpointStatus === 'failed'
  ) {
    return 'unreachable';
  }

  const method = String(entry?.validation_method || '');
  if (method.startsWith('live_mcp') && !endpointStatus) {
    // Live path without endpoint_status — treat as probed but inconclusive
    return 'not_probed';
  }

  const remoteMcp = String(
    server.mcp_endpoint || server.deployment_url || server.connection_url || '',
  );
  if (isLocalTransport(server) && !/^https:\/\//i.test(remoteMcp)) return 'local_unprobed';
  return 'not_probed';
}

/**
 * @param {LiveStatus} liveStatus
 * @returns {AuthGate}
 */
function resolveAuthGate(liveStatus) {
  if (liveStatus === 'auth_required') return 'required';
  if (liveStatus === 'live_ok') return 'none_detected';
  return 'unknown';
}

/**
 * @param {object} server
 * @param {object|null|undefined} entry
 * @returns {ToolsSource}
 */
function resolveToolsSource(server, entry) {
  const toolCount = Array.isArray(server.tools) ? server.tools.length : 0;
  if (toolCount <= 0) return 'none';

  const method = String(entry?.validation_method || server.tools_validation_method || '');
  // "live_mcp" says how we checked, not where the tools are from. A check that met a sign-in no answer or an empty
  // list keeps the tools that were there, and the check of a listing added by hand never replaces its tools.
  const kept = String(entry?.status || '').endsWith('_kept');
  if (server.source === 'manual') return 'catalog';
  if (/smithery|registry/.test(method) && !kept) return 'registry';
  if (method === 'live_mcp' && entry?.endpoint_status === 'ok' && TOOLS_WERE_READ.has(entry.status)) return 'live';
  return 'catalog';
}

/**
 * Demoware-style tier from observable facts (not a safety score).
 * @param {object} server
 * @param {LiveStatus} liveStatus
 * @param {number} toolCount
 * @returns {DemowareTier}
 */
function resolveDemowareTier(server, liveStatus, toolCount) {
  const transport = String(server.transport || 'unknown').toLowerCase();
  const knownTransport = transport === 'http' || transport === 'sse' || transport === 'stdio';
  const liveEvidence = liveStatus === 'live_ok' || liveStatus === 'auth_required';
  const curated = server.source === 'manual' || Boolean(server.official);

  if (toolCount >= 2 && knownTransport && (liveEvidence || curated)) return 'ready';
  if (toolCount >= 1 && knownTransport) return 'indexed';
  if (toolCount === 1 || (toolCount === 0 && (hasHttpEndpoint(server) || server.docs_url || server.github_url))) {
    return 'thin';
  }
  return 'unverified';
}

const GRADE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Cheap tool-description usability signals from catalog tools only.
 * Separates "server answered tools/list" from "agents can tell tools apart".
 * Not a safety score.
 * @param {Array<{name?: string, description?: string}>|null|undefined} tools
 * @returns {{
 *   tool_count: number,
 *   empty_desc_count: number,
 *   empty_desc_ratio: number,
 *   duplicate_name_count: number,
 *   near_identical_desc_pairs: number,
 *   tool_desc_score: number,
 *   tool_desc_usable: boolean,
 *   tool_desc_flags: string[],
 *   tool_desc_label: string,
 * }}
 */
function scoreToolDescriptionUsability(tools) {
  const list = Array.isArray(tools) ? tools : [];
  const toolCount = list.length;
  const flags = [];

  if (toolCount === 0) {
    return {
      tool_count: 0,
      empty_desc_count: 0,
      empty_desc_ratio: 0,
      duplicate_name_count: 0,
      near_identical_desc_pairs: 0,
      tool_desc_score: 0,
      tool_desc_usable: false,
      tool_desc_flags: ['no_tools'],
      tool_desc_label: 'No tools indexed',
    };
  }

  const normalizedNames = list.map((t) =>
    String(t?.name || '')
      .trim()
      .toLowerCase(),
  );
  const nameCounts = new Map();
  for (const name of normalizedNames) {
    if (!name) continue;
    nameCounts.set(name, (nameCounts.get(name) || 0) + 1);
  }
  let duplicateNameCount = 0;
  for (const count of nameCounts.values()) {
    if (count > 1) duplicateNameCount += count - 1;
  }
  if (duplicateNameCount > 0) flags.push('duplicate_names');

  const descriptions = list.map((t) => String(t?.description || '').trim());
  let emptyDescCount = 0;
  for (const desc of descriptions) {
    if (!desc) emptyDescCount += 1;
  }
  const emptyDescRatio = emptyDescCount / toolCount;
  if (emptyDescCount > 0) flags.push('empty_descriptions');

  const normalizeDesc = (desc) =>
    desc
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const SAME_WORDS = 0.85;
  const jaccard = (a, b) => {
    if (!a.size || !b.size) return 0;
    // The overlap can never be larger than the size ratio, so most pairs need no counting.
    if (Math.min(a.size, b.size) / Math.max(a.size, b.size) < SAME_WORDS) return 0;
    let inter = 0;
    let possible = a.size;
    for (const t of a) {
      if (b.has(t)) { inter += 1; continue; }
      possible -= 1;
      if (possible / (a.size + b.size - possible) < SAME_WORDS) return 0; // cannot get there any more
    }
    return inter / (a.size + b.size - inter);
  };

  let nearIdenticalPairs = 0;
  // Prepared once per description: this runs for every server at startup, over every pair of its tools.
  const nonempty = descriptions
    .map(normalizeDesc)
    .filter((norm) => norm.length >= 12)
    .map((norm) => ({
      norm,
      prefix: norm.slice(0, 80),
      tokens: new Set(norm.split(' ').filter((t) => t.length >= 3)),
    }));
  for (let i = 0; i < nonempty.length; i += 1) {
    const left = nonempty[i];
    for (let j = i + 1; j < nonempty.length; j += 1) {
      const right = nonempty[j];
      if (left.norm === right.norm) {
        nearIdenticalPairs += 1;
        continue;
      }
      if (left.prefix === right.prefix) {
        nearIdenticalPairs += 1;
        continue;
      }
      if (jaccard(left.tokens, right.tokens) >= SAME_WORDS) {
        nearIdenticalPairs += 1;
      }
    }
  }
  if (nearIdenticalPairs > 0) flags.push('near_identical_descriptions');

  // Start at 100; penalize empty / duplicate / near-identical descriptions.
  let score = 100;
  score -= Math.round(emptyDescRatio * 55);
  score -= Math.min(25, duplicateNameCount * 12);
  score -= Math.min(20, nearIdenticalPairs * 8);
  score = Math.max(0, Math.min(100, score));

  const usable = score >= 70 && emptyDescRatio <= 0.25 && duplicateNameCount === 0;
  let label = 'Usable descriptions';
  if (!toolCount) label = 'No tools indexed';
  else if (score < 40) label = 'Weak descriptions';
  else if (!usable) label = 'Mixed descriptions';

  return {
    tool_count: toolCount,
    empty_desc_count: emptyDescCount,
    empty_desc_ratio: Math.round(emptyDescRatio * 1000) / 1000,
    duplicate_name_count: duplicateNameCount,
    near_identical_desc_pairs: nearIdenticalPairs,
    tool_desc_score: score,
    tool_desc_usable: usable,
    tool_desc_flags: flags,
    tool_desc_label: label,
  };
}

/**
 * Verification grade from stored signals only. Not a safety score.
 * live_ok +40, auth_required +25, at least one indexed tool +20,
 * five or more indexed tools +10, HTTPS endpoint +15 (else known local transport +10),
 * probe timestamp within 7 days +15. Score is capped at 100.
 * Letters: A 80–100, B 60–79, C 40–59, D 0–39.
 * Latency is not included.
 * @param {object} server
 * @param {{ liveStatus: string, toolCount: number, probedAt?: string|null, now?: Date }} signals
 */
function computeVerificationGrade(server, signals) {
  const liveStatus = signals.liveStatus;
  const toolCount = Number(signals.toolCount) || 0;
  const nowMs = signals.now instanceof Date ? signals.now.getTime() : Date.parse(signals.now || new Date());
  let score = 0;
  const parts = [];

  if (liveStatus === 'live_ok') {
    score += 40;
    parts.push('live_ok +40');
  } else if (liveStatus === 'auth_required') {
    score += 25;
    parts.push('auth_required +25');
  }

  if (toolCount >= 1) {
    score += 20;
    parts.push('indexed_tool +20');
  }
  if (toolCount >= 5) {
    score += 10;
    parts.push('five_tools +10');
  }

  const url = String(
    server.mcp_endpoint || server.deployment_url || server.connection_url || server.primary_url || '',
  );
  if (/^https:\/\//i.test(url)) {
    score += 15;
    parts.push('https +15');
  } else if (isLocalTransport(server)) {
    score += 10;
    parts.push('local_transport +10');
  }

  const probedMs = Date.parse(signals.probedAt || '');
  if (Number.isFinite(probedMs) && Number.isFinite(nowMs) && nowMs - probedMs >= 0 && nowMs - probedMs <= GRADE_WINDOW_MS) {
    score += 15;
    parts.push('probed_within_7d +15');
  }

  score = Math.max(0, Math.min(100, score));
  const letter = score >= 80 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : 'D';
  return { score, letter, parts };
}

function computeQualitySignals(server, validationEntry = null) {
  const toolCount = Array.isArray(server.tools) ? server.tools.length : 0;
  const liveStatus = resolveLiveStatus(server, validationEntry);
  const authGate = resolveAuthGate(liveStatus);
  const toolsSource = resolveToolsSource(server, validationEntry);
  const demowareTier = resolveDemowareTier(server, liveStatus, toolCount);
  const probedAt = validationEntry?.validated_at || server.tools_validated_at || null;
  const validationMethod = validationEntry?.validation_method || server.tools_validation_method || null;
  const verificationGrade = computeVerificationGrade(server, {
    liveStatus,
    toolCount,
    probedAt,
  });
  const toolDesc = scoreToolDescriptionUsability(server.tools);

  const badges = [];
  // Primary: demoware / tools honesty
  if (demowareTier === 'ready' || demowareTier === 'indexed') {
    badges.push({
      key: demowareTier,
      label: DEMOWARE_TIER_LABELS[demowareTier],
      kind: 'tools',
    });
  } else {
    badges.push({
      key: demowareTier,
      label: DEMOWARE_TIER_LABELS[demowareTier],
      kind: 'caution',
    });
  }
  // Secondary: live handshake fact when we have one
  if (liveStatus === 'live_ok' || liveStatus === 'auth_required' || liveStatus === 'unreachable') {
    badges.push({
      key: liveStatus,
      label: LIVE_STATUS_LABELS[liveStatus],
      kind: liveStatus === 'live_ok' ? 'live' : liveStatus === 'auth_required' ? 'auth' : 'caution',
    });
  }
  // Tertiary: tool descriptions — handshake ≠ agent-usable tool text
  if (toolCount > 0 && !toolDesc.tool_desc_usable) {
    badges.push({
      key: 'weak_tool_desc',
      label: toolDesc.tool_desc_label || 'Weak tool descriptions',
      kind: 'caution',
    });
  } else if (toolCount >= 40) {
    // Large flat tool surfaces often signal thin API wraps — caution, not a veto
    badges.push({
      key: 'large_tool_surface',
      label: 'Large tool surface',
      kind: 'caution',
    });
  }

  return {
    live_status: liveStatus,
    live_status_label: LIVE_STATUS_LABELS[liveStatus],
    auth_gate: authGate,
    auth_gate_label: AUTH_GATE_LABELS[authGate],
    sign_in_value: SIGN_IN_VALUES[authGate],
    tools_source: toolsSource,
    tools_source_label: TOOLS_SOURCE_LABELS[toolsSource],
    tools_indexed: toolCount > 0,
    tool_count: toolCount,
    tool_desc_score: toolDesc.tool_desc_score,
    tool_desc_usable: toolDesc.tool_desc_usable,
    tool_desc_label: toolDesc.tool_desc_label,
    tool_desc_flags: toolDesc.tool_desc_flags,
    empty_desc_count: toolDesc.empty_desc_count,
    empty_desc_ratio: toolDesc.empty_desc_ratio,
    duplicate_name_count: toolDesc.duplicate_name_count,
    near_identical_desc_pairs: toolDesc.near_identical_desc_pairs,
    demoware_tier: demowareTier,
    demoware_tier_label: DEMOWARE_TIER_LABELS[demowareTier],
    probed_at: probedAt,
    validation_method: validationMethod,
    verification_grade: verificationGrade.score,
    verification_grade_letter: verificationGrade.letter,
    verification_grade_parts: verificationGrade.parts,
    verification_grade_label: 'Verification grade',
    badges: badges.slice(0, 3),
    // Explicit: this is not a safety verdict
    safety_badge: null,
    note:
      demowareTier === 'unverified' || demowareTier === 'thin'
        ? 'Listing facts only — handshake the live tools/list before you connect.'
        : 'Observable catalog + probe facts — not a safe-to-install badge. Handshake ≠ usable tool descriptions.',
  };
}

/**
 * Ranking nudge for Discovery / search (never a veto).
 * More tools is not better — usable descriptions and a focused surface beat raw count.
 * @param {object} quality
 * @returns {number}
 */
function qualityRankBoost(quality) {
  if (!quality) return 0;
  let boost = 0;
  if (quality.demoware_tier === 'ready') boost += 10;
  else if (quality.demoware_tier === 'indexed') boost += 6;
  else if (quality.demoware_tier === 'thin') boost -= 8;
  else if (quality.demoware_tier === 'unverified') boost -= 10;

  if (quality.live_status === 'live_ok') boost += 5;
  else if (quality.live_status === 'auth_required') boost += 3;
  else if (quality.live_status === 'unreachable') boost -= 6;

  // The order of results must not change with the wording of tools_source, so this asks how we checked.
  if (quality.tools_source === 'none') boost -= 2;
  else if (String(quality.validation_method || '').includes('live_mcp')) boost += 3;

  if (quality.tool_desc_usable === true) boost += 4;
  else if (quality.tool_desc_usable === false && (quality.tool_count || 0) > 0) boost -= 6;

  const n = Number(quality.tool_count) || 0;
  // Soft-penalize sprawling tool dumps typical of OpenAPI→MCP wraps
  if (n > 50) boost -= 6;
  else if (n > 25) boost -= 3;

  return boost;
}

/**
 * Compact summary fields for Discovery / API responses.
 * @param {object} quality
 */
function summarizeQuality(quality) {
  if (!quality) return null;
  return {
    live_status: quality.live_status,
    live_status_label: quality.live_status_label,
    auth_gate: quality.auth_gate,
    auth_gate_label: quality.auth_gate_label,
    tools_source: quality.tools_source,
    tools_indexed: quality.tools_indexed,
    tool_count: quality.tool_count,
    tool_desc_usable: quality.tool_desc_usable,
    tool_desc_label: quality.tool_desc_label,
    demoware_tier: quality.demoware_tier,
    demoware_tier_label: quality.demoware_tier_label,
    probed_at: quality.probed_at,
    safety_badge: null,
  };
}

module.exports = {
  computeQualitySignals,
  computeVerificationGrade,
  scoreToolDescriptionUsability,
  resolveLiveStatus,
  qualityRankBoost,
  summarizeQuality,
  LIVE_STATUS_LABELS,
  AUTH_GATE_LABELS,
  TOOLS_SOURCE_LABELS,
  DEMOWARE_TIER_LABELS,
};
