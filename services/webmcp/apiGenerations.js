'use strict';

/**
 * WebMCP registration surfaces the crawler records.
 *
 * Rank is highest/canonical first. Declarative HTML is a parallel surface,
 * so it is canonical only when no imperative API was observed.
 * puppeteer page.evaluateOnNewDocument is the addInitScript equivalent.
 */

const SURFACES = Object.freeze({
  NAVIGATOR: 'navigator.modelContext',
  DOCUMENT: 'document.modelContext',
  TOOL_MANAGER: 'window.toolManager',
  DECLARATIVE: 'declarative-form',
});

/** Highest / canonical first. */
const SURFACE_RANK = Object.freeze([
  SURFACES.TOOL_MANAGER,
  SURFACES.DOCUMENT,
  SURFACES.NAVIGATOR,
  SURFACES.DECLARATIVE,
]);

/** Stable display order: legacy → current → next, then declarative. */
const SURFACE_ORDER = Object.freeze([
  SURFACES.NAVIGATOR,
  SURFACES.DOCUMENT,
  SURFACES.TOOL_MANAGER,
  SURFACES.DECLARATIVE,
]);

const IMPERATIVE_SURFACES = new Set([
  SURFACES.NAVIGATOR,
  SURFACES.DOCUMENT,
  SURFACES.TOOL_MANAGER,
]);

const DETECTION_METHODS = new Set([
  'runtime-shim',
  'dom-scan',
  'runtime-shim+dom-scan',
  'source-inspection',
]);
const REGISTRATION_MODES = new Set(['imperative', 'declarative', 'both']);

function isKnownSurface(value) {
  return SURFACE_ORDER.includes(value);
}

function normalizeApiVersionList(value) {
  const list = Array.isArray(value) ? value : [];
  const found = new Set();
  for (const item of list) {
    const surface = String(item || '').trim();
    if (isKnownSurface(surface)) found.add(surface);
  }
  return SURFACE_ORDER.filter((surface) => found.has(surface));
}

function primaryApiVersion(versions) {
  const found = new Set(normalizeApiVersionList(versions));
  return SURFACE_RANK.find((surface) => found.has(surface)) || null;
}

function normalizeRegistrationMode(value) {
  const mode = String(value || '').trim().toLowerCase();
  if (mode === 'mixed') return 'both';
  if (REGISTRATION_MODES.has(mode)) return mode;
  return null;
}

function normalizeDetectionMethod(value) {
  const method = String(value || '').trim();
  if (DETECTION_METHODS.has(method)) return method;
  return null;
}

function registrationModeFor(versions) {
  const found = normalizeApiVersionList(versions);
  const imperative = found.some((surface) => IMPERATIVE_SURFACES.has(surface));
  const declarative = found.includes(SURFACES.DECLARATIVE);
  if (imperative && declarative) return 'both';
  if (imperative) return 'imperative';
  if (declarative) return 'declarative';
  return null;
}

function detectionMethodFor({ shim, dom }) {
  if (shim && dom) return 'runtime-shim+dom-scan';
  if (shim) return 'runtime-shim';
  if (dom) return 'dom-scan';
  return null;
}

/**
 * Read declarative WebMCP forms from a Document or a small fake DOM.
 * Standalone so the crawler can inject function.toString() before page scripts.
 */
function extractDeclarativeTools(doc) {
  const root = doc && typeof doc.querySelectorAll === 'function' ? doc : null;
  if (!root) return [];

  function readAttr(el, names) {
    if (!el || typeof el.getAttribute !== 'function') return '';
    for (let i = 0; i < names.length; i += 1) {
      const value = el.getAttribute(names[i]);
      if (value != null && String(value).trim() !== '') return String(value).trim();
    }
    return '';
  }

  function present(el, names) {
    if (!el || typeof el.getAttribute !== 'function') return false;
    for (let i = 0; i < names.length; i += 1) {
      if (el.getAttribute(names[i]) != null) return true;
    }
    return false;
  }

  function closestTag(el, tag) {
    let parent = el && (el.parentElement || el.parentNode);
    while (parent) {
      if (parent.tagName && String(parent.tagName).toUpperCase() === tag) return parent;
      parent = parent.parentElement || parent.parentNode;
    }
    return null;
  }

  function paramDescription(control, scope) {
    const direct = readAttr(control, [
      'toolparamdescription',
      'toolParamDescription',
      'data-toolparamdescription',
    ]);
    if (direct) return direct;
    const aria = readAttr(control, ['aria-description', 'aria-label']);
    if (aria) return aria;
    const placeholder = readAttr(control, ['placeholder']);
    if (placeholder) return placeholder;
    const id = readAttr(control, ['id']);
    if (id && scope && typeof scope.querySelector === 'function') {
      let label = null;
      try {
        label = scope.querySelector('label[for="' + id.replace(/"/g, '') + '"]');
      } catch (err) {
        label = null;
      }
      if (label) {
        const text = String(label.textContent || '').replace(/\s+/g, ' ').trim();
        if (text) return text;
      }
    }
    const fieldset = closestTag(control, 'FIELDSET');
    if (fieldset) {
      const grouped = readAttr(fieldset, ['toolparamdescription', 'toolParamDescription']);
      if (grouped) return grouped;
    }
    return '';
  }

  function isRequired(control) {
    if (control && control.required === true) return true;
    if (present(control, ['required'])) return true;
    return readAttr(control, ['aria-required']) === 'true';
  }

  function controlKind(control) {
    const tag = String((control && control.tagName) || '').toUpperCase();
    if (tag === 'SELECT') return 'select';
    if (tag === 'TEXTAREA') return 'textarea';
    return String(readAttr(control, ['type']) || 'text').toLowerCase();
  }

  function optionValues(select) {
    if (!select || typeof select.querySelectorAll !== 'function') return [];
    const values = [];
    const options = select.querySelectorAll('option');
    for (let i = 0; i < options.length; i += 1) {
      const option = options[i];
      const raw = option.getAttribute ? option.getAttribute('value') : '';
      const value = String(raw != null && raw !== '' ? raw : option.textContent || '').trim();
      if (value && values.indexOf(value) === -1) values.push(value);
    }
    return values;
  }

  let nodes = [];
  try {
    nodes = root.querySelectorAll('form[toolname], form[tooldescription], [toolname], [toolName]');
  } catch (err) {
    nodes = [];
  }

  const tools = [];
  const seen = new Set();
  for (let n = 0; n < nodes.length; n += 1) {
    const el = nodes[n];
    if (!el || seen.has(el)) continue;
    seen.add(el);
    const name = readAttr(el, ['toolname', 'toolName', 'data-toolname']);
    if (!name) continue;
    const description = readAttr(el, ['tooldescription', 'toolDescription', 'data-tooldescription']);
    const properties = {};
    const required = [];
    let controls = [];
    try {
      controls = el.querySelectorAll
        ? el.querySelectorAll('input[name], select[name], textarea[name]')
        : [];
    } catch (err) {
      controls = [];
    }
    for (let c = 0; c < controls.length; c += 1) {
      const control = controls[c];
      const key = readAttr(control, ['name']);
      if (!key) continue;
      const kind = controlKind(control);
      if (kind === 'radio') {
        const bucket = properties[key] || {
          type: 'string',
          description: '',
          enum: [],
        };
        const value = readAttr(control, ['value']) || 'on';
        if (bucket.enum.indexOf(value) === -1) bucket.enum.push(value);
        const desc = paramDescription(control, el);
        if (desc && !bucket.description) bucket.description = desc;
        properties[key] = bucket;
        if (isRequired(control) && required.indexOf(key) === -1) required.push(key);
        continue;
      }
      if (properties[key]) continue;
      let type = 'string';
      if (kind === 'number' || kind === 'range') type = 'number';
      else if (kind === 'checkbox') type = 'boolean';
      const property = {
        type,
        description: paramDescription(control, el),
      };
      if (kind === 'select') {
        const values = optionValues(control);
        if (values.length) property.enum = values;
      }
      properties[key] = property;
      if (isRequired(control)) required.push(key);
    }
    const inputSchema = {
      type: 'object',
      properties,
      required,
      additionalProperties: false,
    };
    tools.push({
      name: String(name),
      description: String(description || ''),
      inputSchema,
      outputSchema: null,
      annotations: {
        toolautosubmit: present(el, ['toolautosubmit', 'toolAutoSubmit']),
      },
      registration_surface: 'declarative-form',
      registration_method: 'dom-scan',
    });
  }
  return tools;
}

function buildCaptureBootstrap() {
  const declarative = extractDeclarativeTools.toString();
  const { scriptOriginFromStack } = require('./webmcpScorer');
  return [
    '(() => {',
    '  if (window.__INFLUZER_WEBMCP_SCAN__) return;',
    '  const extractDeclarativeTools = ' + declarative + ';',
    '  const SURFACES = {',
    "    navigator: 'navigator.modelContext',",
    "    document: 'document.modelContext',",
    "    toolManager: 'window.toolManager',",
    '  };',
    '  const state = {',
    '    tools: [],',
    '    calls: [],',
    '    native: {},',
    '    bootError: null,',
    '    extractDeclarative: extractDeclarativeTools,',
    '  };',
    '  window.__INFLUZER_WEBMCP_SCAN__ = state;',
    '  const scriptOriginFromStack = ' + scriptOriginFromStack.toString() + ';',
    '  function callerOrigin() {',
    '    try { return scriptOriginFromStack(new Error().stack); } catch (err) { return null; }',
    '  }',
    '  function frameUrl() {',
    '    try { return String(location.href || ""); } catch (err) { return ""; }',
    '  }',
    '  function cloneData(value, fallback) {',
    '    if (value == null) return fallback;',
    '    try {',
    '      const json = JSON.stringify(value);',
    '      if (!json) return fallback;',
    '      if (json.length > 80000) return fallback;',
    '      return JSON.parse(json);',
    '    } catch (err) {',
    '      return fallback;',
    '    }',
    '  }',
    '  function toolFromDef(def) {',
    '    if (!def || typeof def !== "object") return null;',
    '    const nlp = def.naturalLanguageProperties && typeof def.naturalLanguageProperties === "object"',
    '      ? def.naturalLanguageProperties',
    '      : null;',
    '    const name = def.name || (nlp && nlp.name);',
    '    if (!name) return null;',
    '    return {',
    '      name: String(name).slice(0, 200),',
    '      description: String((nlp && nlp.description) || def.description || "").slice(0, 4000),',
    '      inputSchema: cloneData((nlp && nlp.inputSchema) || def.inputSchema || def.input_schema, { type: "object" }),',
    '      outputSchema: cloneData((nlp && nlp.outputSchema) || def.outputSchema || def.output_schema, null),',
    '      annotations: cloneData((nlp && nlp.annotations) || def.annotations, null),',
    '      title: (nlp && nlp.title) || def.title || null,',
    '    };',
    '  }',
    '  function remember(surface, method, def) {',
    '    const tool = toolFromDef(def);',
    '    state.calls.push({ surface: surface, method: method, frameUrl: frameUrl(), toolName: tool ? tool.name : null });',
    '    if (!tool) return;',
    '    state.tools.push({',
    '      name: tool.name,',
    '      description: tool.description,',
    '      inputSchema: tool.inputSchema,',
    '      outputSchema: tool.outputSchema,',
    '      annotations: tool.annotations,',
    '      title: tool.title,',
    '      surface: surface,',
    '      method: method,',
    '      frameUrl: frameUrl(),',
    '      scriptOrigin: callerOrigin(),',
    '      hasExecute: typeof def.execute === "function",',
    '    });',
    '  }',
    '  function rememberContext(surface, payload) {',
    '    state.calls.push({ surface: surface, method: "provideContext", frameUrl: frameUrl(), toolName: null });',
    '    const nested = [];',
    '    if (payload && Array.isArray(payload.tools)) nested.push.apply(nested, payload.tools);',
    '    else if (Array.isArray(payload)) nested.push.apply(nested, payload);',
    '    else if (payload && payload.name) nested.push(payload);',
    '    for (let i = 0; i < nested.length; i += 1) remember(surface, "provideContext", nested[i]);',
    '  }',
    '  function install(target, surface, methods) {',
    '    if (!target || (typeof target !== "object" && typeof target !== "function")) return target;',
    '    if (target.__influzerWebmcpWrapped) return target;',
    '    try { Object.defineProperty(target, "__influzerWebmcpWrapped", { value: true }); } catch (err) {}',
    '    if (methods.indexOf("registerTool") !== -1) {',
    '      const original = typeof target.registerTool === "function" ? target.registerTool.bind(target) : null;',
    '      target.registerTool = async function(def, options) {',
    '        try { remember(surface, "registerTool", def); } catch (err) {}',
    '        if (original) return original(def, options);',
    '        return undefined;',
    '      };',
    '    }',
    '    if (methods.indexOf("provideContext") !== -1) {',
    '      const originalProvide = typeof target.provideContext === "function" ? target.provideContext.bind(target) : null;',
    '      target.provideContext = function(payload) {',
    '        try { rememberContext(surface, payload); } catch (err) {}',
    '        if (originalProvide) return originalProvide(payload);',
    '        return undefined;',
    '      };',
    '    }',
    '    if (methods.indexOf("waitForToolsUntil") !== -1) {',
    '      const originalWait = typeof target.waitForToolsUntil === "function" ? target.waitForToolsUntil.bind(target) : null;',
    '      target.waitForToolsUntil = function(promise) {',
    '        try {',
    '          state.calls.push({ surface: surface, method: "waitForToolsUntil", frameUrl: frameUrl(), toolName: null });',
    '        } catch (err) {}',
    '        if (originalWait) return originalWait(promise);',
    '        return promise;',
    '      };',
    '    }',
    '    if (typeof target.getTools !== "function") {',
    '      target.getTools = async function() {',
    '        return state.tools.filter(function(tool) { return tool.surface === surface; }).map(function(tool) {',
    '          return {',
    '            name: tool.name,',
    '            description: tool.description,',
    '            inputSchema: tool.inputSchema,',
    '            outputSchema: tool.outputSchema,',
    '            annotations: tool.annotations,',
    '          };',
    '        });',
    '      };',
    '    }',
    '    if (typeof target.executeTool !== "function") {',
    '      target.executeTool = async function() {',
    '        throw new Error("executeTool disabled during Influzer scan");',
    '      };',
    '    }',
    '    return target;',
    '  }',
    '  function ensurePolyfill(owner, prop, surface, methods) {',
    '    let existing = null;',
    '    try { existing = owner[prop]; } catch (err) { existing = null; }',
    '    if (existing && typeof existing === "object") {',
    '      state.native[surface] = true;',
    '      install(existing, surface, methods);',
    '      let descriptor = null;',
    '      try { descriptor = Object.getOwnPropertyDescriptor(owner, prop); } catch (err) { descriptor = null; }',
    '      if (descriptor && descriptor.configurable) {',
    '        let current = existing;',
    '        try {',
    '          Object.defineProperty(owner, prop, {',
    '            configurable: true,',
    '            enumerable: descriptor.enumerable !== false,',
    '            get: function() { return current; },',
    '            set: function(value) {',
    '              try {',
    '                if (value && typeof value === "object") {',
    '                  state.native[surface] = true;',
    '                  current = install(value, surface, methods);',
    '                }',
    '              } catch (err) {}',
    '            },',
    '          });',
    '        } catch (err) {}',
    '      }',
    '      return;',
    '    }',
    '    let current = install({}, surface, methods);',
    '    try {',
    '      Object.defineProperty(owner, prop, {',
    '        configurable: true,',
    '        enumerable: true,',
    '        get: function() { return current; },',
    '        set: function(value) {',
    '          try {',
    '            if (value && typeof value === "object") {',
    '              state.native[surface] = true;',
    '              current = install(value, surface, methods);',
    '            }',
    '          } catch (err) {}',
    '        },',
    '      });',
    '    } catch (err) {',
    '      try { owner[prop] = current; } catch (err2) {}',
    '    }',
    '  }',
    '  try {',
    '    ensurePolyfill(navigator, "modelContext", SURFACES.navigator, ["registerTool", "provideContext"]);',
    '    ensurePolyfill(document, "modelContext", SURFACES.document, ["registerTool", "provideContext", "waitForToolsUntil"]);',
    '    ensurePolyfill(window, "toolManager", SURFACES.toolManager, ["registerTool", "waitForToolsUntil"]);',
    '  } catch (err) {',
    '    state.bootError = String(err && err.message || err);',
    '  }',
    '})();',
  ].join('\n');
}

function hostClone(value, fallback) {
  if (value == null) return fallback;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return fallback;
  }
}

function normalizeCapturedTool(raw, fallbackSurface) {
  if (!raw || !raw.name) return null;
  const surface = isKnownSurface(raw.registration_surface)
    ? raw.registration_surface
    : isKnownSurface(raw.surface)
      ? raw.surface
      : isKnownSurface(fallbackSurface)
        ? fallbackSurface
        : null;
  const name = String(raw.name).trim();
  if (!name) return null;
  const inputSchema = hostClone(
    raw.inputSchema && typeof raw.inputSchema === 'object'
      ? raw.inputSchema
      : raw.input_schema && typeof raw.input_schema === 'object'
        ? raw.input_schema
        : null,
    { type: 'object' },
  );
  const annotations = hostClone(
    raw.annotations && typeof raw.annotations === 'object' && !Array.isArray(raw.annotations)
      ? raw.annotations
      : null,
    null,
  );
  const tool = {
    name,
    description: String(raw.description || ''),
    inputSchema,
    outputSchema: hostClone(raw.outputSchema || raw.output_schema || null, null),
    annotations,
    registration_surface: surface,
    source_frame_url: raw.source_frame_url || raw.frameUrl || raw.frame_url || null,
    registration_method: raw.registration_method || raw.method || null,
  };
  if (Object.prototype.hasOwnProperty.call(raw, 'script_origin') || Object.prototype.hasOwnProperty.call(raw, 'scriptOrigin')) {
    tool.script_origin = raw.script_origin || raw.scriptOrigin || null;
  }
  return tool;
}

/**
 * Turn one page's shim snapshot into versions, mode, method, and tools.
 * @param {object} snapshot tools, calls, fromApi, declarative
 */
function summarizeDetection(snapshot, { detectedAt, frameUrl } = {}) {
  const source = snapshot || {};
  const versions = new Set();
  const tools = [];
  const seen = new Set();
  let shim = false;

  function pushTool(raw, fallbackSurface) {
    const tool = normalizeCapturedTool(raw, fallbackSurface);
    if (!tool) return;
    if (tool.registration_surface) versions.add(tool.registration_surface);
    const frame = tool.source_frame_url || frameUrl || '';
    const key = `${tool.registration_surface || ''}::${tool.name}::${frame}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (!tool.source_frame_url && frameUrl) tool.source_frame_url = frameUrl;
    tools.push(tool);
  }

  for (const call of source.calls || []) {
    if (isKnownSurface(call.surface)) {
      versions.add(call.surface);
      if (call.surface !== SURFACES.DECLARATIVE) shim = true;
    }
  }
  for (const tool of source.tools || []) {
    shim = true;
    pushTool(tool, tool.surface);
  }
  for (const tool of source.fromApi || []) {
    shim = true;
    pushTool(tool, tool.surface);
  }
  const declarative = Array.isArray(source.declarative) ? source.declarative : [];
  for (const tool of declarative) {
    pushTool(
      {
        ...tool,
        surface: SURFACES.DECLARATIVE,
        registration_surface: SURFACES.DECLARATIVE,
        frameUrl: tool.frameUrl || frameUrl || null,
        method: 'dom-scan',
      },
      SURFACES.DECLARATIVE,
    );
  }

  const webmcpApiVersions = SURFACE_ORDER.filter((surface) => versions.has(surface));
  const dom = declarative.length > 0;
  return {
    webmcp_api_versions: webmcpApiVersions,
    primary_api_version: primaryApiVersion(webmcpApiVersions),
    registration_mode: registrationModeFor(webmcpApiVersions),
    detection_method: detectionMethodFor({ shim, dom }),
    detection_timestamp: detectedAt || new Date().toISOString(),
    tools,
  };
}

function mergeDetections(parts, { detectedAt } = {}) {
  const versions = new Set();
  const tools = [];
  const seen = new Set();
  let shim = false;
  let dom = false;
  for (const part of parts || []) {
    if (!part) continue;
    for (const surface of part.webmcp_api_versions || []) {
      if (isKnownSurface(surface)) versions.add(surface);
    }
    if (part.detection_method === 'runtime-shim' || part.detection_method === 'runtime-shim+dom-scan') {
      shim = true;
    }
    if (part.detection_method === 'dom-scan' || part.detection_method === 'runtime-shim+dom-scan') {
      dom = true;
    }
    for (const tool of part.tools || []) {
      const key = `${tool.registration_surface || ''}::${tool.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      tools.push(tool);
    }
  }
  const webmcpApiVersions = SURFACE_ORDER.filter((surface) => versions.has(surface));
  return {
    webmcp_api_versions: webmcpApiVersions,
    primary_api_version: primaryApiVersion(webmcpApiVersions),
    registration_mode: registrationModeFor(webmcpApiVersions),
    detection_method: detectionMethodFor({ shim, dom }),
    detection_timestamp: detectedAt || new Date().toISOString(),
    tools,
  };
}

const DETECTION_FIELDS = [
  'webmcp_api_versions',
  'primary_api_version',
  'registration_mode',
  'detection_timestamp',
  'detection_method',
];

function preserveSiteDetection(site, previous) {
  if (!site || !previous) return site;
  const incoming = Array.isArray(site.webmcp_api_versions) ? site.webmcp_api_versions : [];
  const prior = Array.isArray(previous.webmcp_api_versions) ? previous.webmcp_api_versions : [];
  if (!incoming.length && prior.length) {
    site.webmcp_api_versions = normalizeApiVersionList(prior);
    site.primary_api_version = primaryApiVersion(site.webmcp_api_versions);
    site.registration_mode = normalizeRegistrationMode(previous.registration_mode);
    site.detection_timestamp = previous.detection_timestamp || null;
    site.detection_method = normalizeDetectionMethod(previous.detection_method);
  }
  if (Array.isArray(site.tools) && Array.isArray(previous.tools)) {
    const priorTools = new Map();
    for (const tool of previous.tools) {
      if (tool && tool.name && !priorTools.has(tool.name)) priorTools.set(tool.name, tool);
    }
    site.tools = site.tools.map((tool) => {
      const prev = priorTools.get(tool.name);
      if (!prev) return tool;
      return {
        ...tool,
        registration_surface: tool.registration_surface || prev.registration_surface || null,
        source_frame_url: tool.source_frame_url || prev.source_frame_url || null,
        annotations: tool.annotations || prev.annotations || null,
      };
    });
  }
  return site;
}

module.exports = {
  SURFACES,
  SURFACE_RANK,
  SURFACE_ORDER,
  DETECTION_FIELDS,
  isKnownSurface,
  normalizeApiVersionList,
  primaryApiVersion,
  normalizeRegistrationMode,
  normalizeDetectionMethod,
  registrationModeFor,
  extractDeclarativeTools,
  buildCaptureBootstrap,
  summarizeDetection,
  mergeDetections,
  preserveSiteDetection,
};
