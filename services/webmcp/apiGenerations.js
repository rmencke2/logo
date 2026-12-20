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
      discovery_method: 'declarative DOM attributes',
      discovery_methods: ['declarative DOM attributes'],
      execution_method: 'unknown',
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
    '    executions: [],',
    '    defs: [],',
    '    native: {},',
    '    bootError: null,',
    '    extractDeclarative: extractDeclarativeTools,',
    '    reinstall: null,',
    '  };',
    '  window.__INFLUZER_WEBMCP_SCAN__ = state;',
    '  const scriptOriginFromStack = ' + scriptOriginFromStack.toString() + ';',
    '  const WRAPPED = "__influzerWebmcpWrappedFn";',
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
    '  function shapeOf(value) {',
    '    if (value === null) return { type: "null" };',
    '    if (value === undefined) return { type: "undefined" };',
    '    const kind = typeof value;',
    '    if (kind === "string") {',
    '      const shape = { type: "string", length: value.length };',
    '      try { JSON.parse(value); shape.json_parseable = true; } catch (err) { shape.json_parseable = false; }',
    '      return shape;',
    '    }',
    '    if (kind === "number" || kind === "boolean") return { type: kind };',
    '    if (kind !== "object") return { type: kind };',
    '    if (Array.isArray(value)) return { type: "array", length: value.length };',
    '    let keys = [];',
    '    try { keys = Object.keys(value).slice(0, 20); } catch (err) { keys = []; }',
    '    return { type: "object", keys: keys };',
    '  }',
    '  function errorShape(err) {',
    '    if (err == null) return { type: typeof err };',
    '    const shape = { type: typeof err };',
    '    try { if (err.name) shape.name = String(err.name).slice(0, 120); } catch (e) {}',
    '    try { if (err.message) shape.message = String(err.message).slice(0, 400); } catch (e) {}',
    '    try { if (err.constructor && err.constructor.name) shape.constructor = String(err.constructor.name).slice(0, 120); } catch (e) {}',
    '    return shape;',
    '  }',
    '  function lookupFunction(target, name) {',
    '    let current = target;',
    '    while (current) {',
    '      let descriptor = null;',
    '      try { descriptor = Object.getOwnPropertyDescriptor(current, name); } catch (err) { descriptor = null; }',
    '      if (descriptor) {',
    '        if (typeof descriptor.value === "function") return descriptor.value;',
    '        if (typeof descriptor.get === "function") {',
    '          try {',
    '            const value = descriptor.get.call(target);',
    '            if (typeof value === "function") return value;',
    '          } catch (err) {}',
    '        }',
    '        return null;',
    '      }',
    '      try { current = Object.getPrototypeOf(current); } catch (err) { current = null; }',
    '    }',
    '    try {',
    '      return typeof target[name] === "function" ? target[name] : null;',
    '    } catch (err) {',
    '      return null;',
    '    }',
    '  }',
    '  function defineWrapped(target, name, wrapped) {',
    '    try { wrapped[WRAPPED] = true; } catch (err) {}',
    '    try {',
    '      Object.defineProperty(target, name, { configurable: true, writable: true, enumerable: true, value: wrapped });',
    '      return true;',
    '    } catch (err) {',
    '      try { target[name] = wrapped; return true; } catch (err2) { return false; }',
    '    }',
    '  }',
    '  function observeResult(promiseOrValue, onValue, onError) {',
    '    if (promiseOrValue && typeof promiseOrValue.then === "function") {',
    '      try {',
    '        promiseOrValue.then(function(value) { try { onValue(value); } catch (err) {} return value; }, function(err) { try { onError(err); } catch (e) {} });',
    '      } catch (err) {}',
    '      return;',
    '    }',
    '    try { onValue(promiseOrValue); } catch (err) {}',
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
    '      discovery_method: method === "dom-scan" ? "declarative DOM attributes" : method,',
    '      frameUrl: frameUrl(),',
    '      scriptOrigin: callerOrigin(),',
    '      hasExecute: typeof def.execute === "function",',
    '      execution_method: "unknown",',
    '    });',
    '    if (def && typeof def === "object") {',
    '      state.defs.push({ surface: surface, def: def, frameUrl: frameUrl() });',
    '    }',
    '  }',
    '  function stubToolsFor(surface) {',
    '    const seen = {};',
    '    const list = [];',
    '    for (let i = 0; i < state.defs.length; i += 1) {',
    '      const entry = state.defs[i];',
    '      if (!entry || entry.surface !== surface || entry.frameUrl !== frameUrl()) continue;',
    '      const tool = toolFromDef(entry.def);',
    '      if (!tool || seen[tool.name]) continue;',
    '      seen[tool.name] = true;',
    '      list.push({',
    '        name: tool.name,',
    '        description: tool.description,',
    '        inputSchema: tool.inputSchema,',
    '        outputSchema: tool.outputSchema,',
    '        annotations: tool.annotations,',
    '        execute: entry.def && entry.def.execute,',
    '      });',
    '    }',
    '    return list;',
    '  }',
    '  function rememberExecution(surface, method, toolName, result, error) {',
    '    const entry = {',
    '      surface: surface,',
    '      method: method,',
    '      toolName: toolName || null,',
    '      frameUrl: frameUrl(),',
    '      result_shape: error ? null : shapeOf(result),',
    '      error_shape: error ? errorShape(error) : null,',
    '    };',
    '    state.executions.push(entry);',
    '    state.calls.push({ surface: surface, method: method, frameUrl: frameUrl(), toolName: toolName || null });',
    '    if (!toolName) return;',
    '    for (let i = 0; i < state.tools.length; i += 1) {',
    '      const tool = state.tools[i];',
    '      if (tool && tool.name === toolName && (!tool.frameUrl || tool.frameUrl === entry.frameUrl)) {',
    '        if (tool.execution_method !== "Tool.execute" || method === "Tool.execute") tool.execution_method = method;',
    '        if (entry.result_shape) tool.execution_result_shape = entry.result_shape;',
    '        if (entry.error_shape) tool.execution_error_shape = entry.error_shape;',
    '      }',
    '    }',
    '  }',
    '  function rememberContext(surface, payload) {',
    '    state.calls.push({ surface: surface, method: "provideContext", frameUrl: frameUrl(), toolName: null });',
    '    const nested = [];',
    '    if (payload && Array.isArray(payload.tools)) nested.push.apply(nested, payload.tools);',
    '    else if (Array.isArray(payload)) nested.push.apply(nested, payload);',
    '    else if (payload && payload.name) nested.push(payload);',
    '    for (let i = 0; i < nested.length; i += 1) remember(surface, "provideContext", nested[i]);',
    '  }',
    '  function wrapToolExecute(tool, surface) {',
    '    if (!tool || (typeof tool !== "object" && typeof tool !== "function")) return;',
    '    const original = lookupFunction(tool, "execute");',
    '    if (!original || original[WRAPPED]) return;',
    '    const toolName = tool.name || (tool.naturalLanguageProperties && tool.naturalLanguageProperties.name) || null;',
    '    defineWrapped(tool, "execute", function() {',
    '      const args = arguments;',
    '      let result;',
    '      try {',
    '        result = original.apply(this, args);',
    '      } catch (err) {',
    '        try { rememberExecution(surface, "Tool.execute", toolName, null, err); } catch (e) {}',
    '        throw err;',
    '      }',
    '      observeResult(result, function(value) {',
    '        rememberExecution(surface, "Tool.execute", toolName, value, null);',
    '      }, function(err) {',
    '        rememberExecution(surface, "Tool.execute", toolName, null, err);',
    '      });',
    '      return result;',
    '    });',
    '  }',
    '  function wrapDiscoveredTools(list, surface) {',
    '    if (!Array.isArray(list)) return;',
    '    for (let i = 0; i < list.length; i += 1) {',
    '      const tool = list[i];',
    '      try { remember(surface, "getTools", tool); } catch (err) {}',
    '      try { wrapToolExecute(tool, surface); } catch (err) {}',
    '    }',
    '  }',
    '  function wrapExisting(target, name, factory) {',
    '    const original = lookupFunction(target, name);',
    '    if (!original || original[WRAPPED]) return original;',
    '    defineWrapped(target, name, factory(original));',
    '    return original;',
    '  }',
    '  function watchAbortUnregister(surface, def, options) {',
    '    const signal = options && options.signal;',
    '    if (!signal || typeof signal.addEventListener !== "function") return;',
    '    try {',
    '      signal.addEventListener("abort", function() {',
    '        try {',
    '          const tool = toolFromDef(def);',
    '          state.calls.push({ surface: surface, method: "unregisterTool", frameUrl: frameUrl(), toolName: tool ? tool.name : null });',
    '        } catch (err) {}',
    '      });',
    '    } catch (err) {}',
    '  }',
    '  function listenForToolChanges(target, surface) {',
    '    if (!target || target.__influzerWebmcpToolChange) return;',
    '    try { Object.defineProperty(target, "__influzerWebmcpToolChange", { value: true }); } catch (err) { target.__influzerWebmcpToolChange = true; }',
    '    const onChange = function() {',
    '      try {',
    '        state.calls.push({ surface: surface, method: "toolchange", frameUrl: frameUrl(), toolName: null });',
    '      } catch (err) {}',
    '      const getTools = lookupFunction(target, "getTools");',
    '      if (!getTools) return;',
    '      try {',
    '        observeResult(getTools.call(target), function(list) { wrapDiscoveredTools(list, surface); }, function() {});',
    '      } catch (err) {}',
    '    };',
    '    try {',
    '      if (typeof target.addEventListener === "function") target.addEventListener("toolchange", onChange);',
    '    } catch (err) {}',
    '    try {',
    '      let handler = target.ontoolchange;',
    '      Object.defineProperty(target, "ontoolchange", {',
    '        configurable: true,',
    '        enumerable: true,',
    '        get: function() { return handler; },',
    '        set: function(fn) { handler = fn; },',
    '      });',
    '      const previousAdd = typeof target.addEventListener === "function" ? target.addEventListener.bind(target) : null;',
    '      if (previousAdd && !target.__influzerOnToolChangeDispatch) {',
    '        target.__influzerOnToolChangeDispatch = true;',
    '      }',
    '      target.__influzerDispatchToolChange = function() {',
    '        try { onChange(); } catch (err) {}',
    '        if (typeof handler === "function") return handler.apply(target, arguments);',
    '        return undefined;',
    '      };',
    '    } catch (err) {}',
    '  }',
    '  function install(target, surface, methods, createMissing) {',
    '    if (!target || (typeof target !== "object" && typeof target !== "function")) return target;',
    '    if (methods.indexOf("registerTool") !== -1) {',
    '      const original = lookupFunction(target, "registerTool");',
    '      if (original && !original[WRAPPED]) {',
    '        defineWrapped(target, "registerTool", function(def, options) {',
    '          try { remember(surface, "registerTool", def); } catch (err) {}',
    '          try { watchAbortUnregister(surface, def, options); } catch (err) {}',
    '          const result = original.apply(this, arguments);',
    '          observeResult(result, function(value) {',
    '            if (value && typeof value === "object") wrapToolExecute(value, surface);',
    '          }, function() {});',
    '          return result;',
    '        });',
    '      } else if (!original && createMissing) {',
    '        defineWrapped(target, "registerTool", function(def, options) {',
    '          try { remember(surface, "registerTool", def); } catch (err) {}',
    '          try { watchAbortUnregister(surface, def, options); } catch (err) {}',
    '          return undefined;',
    '        });',
    '      }',
    '    }',
    '    if (methods.indexOf("provideContext") !== -1) {',
    '      const originalProvide = lookupFunction(target, "provideContext");',
    '      if (originalProvide && !originalProvide[WRAPPED]) {',
    '        defineWrapped(target, "provideContext", function(payload) {',
    '          try { rememberContext(surface, payload); } catch (err) {}',
    '          return originalProvide.apply(this, arguments);',
    '        });',
    '      } else if (!originalProvide && createMissing) {',
    '        defineWrapped(target, "provideContext", function(payload) {',
    '          try { rememberContext(surface, payload); } catch (err) {}',
    '          return undefined;',
    '        });',
    '      }',
    '    }',
    '    if (methods.indexOf("waitForToolsUntil") !== -1) {',
    '      const originalWait = lookupFunction(target, "waitForToolsUntil");',
    '      if (originalWait && !originalWait[WRAPPED]) {',
    '        defineWrapped(target, "waitForToolsUntil", function(promise) {',
    '          try {',
    '            state.calls.push({ surface: surface, method: "waitForToolsUntil", frameUrl: frameUrl(), toolName: null });',
    '          } catch (err) {}',
    '          return originalWait.apply(this, arguments);',
    '        });',
    '      } else if (!originalWait && createMissing) {',
    '        defineWrapped(target, "waitForToolsUntil", function(promise) {',
    '          try {',
    '            state.calls.push({ surface: surface, method: "waitForToolsUntil", frameUrl: frameUrl(), toolName: null });',
    '          } catch (err) {}',
    '          return promise;',
    '        });',
    '      }',
    '    }',
    '    if (createMissing && typeof lookupFunction(target, "getTools") !== "function") {',
    '      target.getTools = function() {',
    '        return Promise.resolve(stubToolsFor(surface));',
    '      };',
    '    }',
    '    if (createMissing && typeof lookupFunction(target, "executeTool") !== "function") {',
    '      target.executeTool = function(tool, input) {',
    '        const toolName = tool && (tool.name || (tool.naturalLanguageProperties && tool.naturalLanguageProperties.name)) || null;',
    '        let exec = tool && typeof tool.execute === "function" ? tool.execute : null;',
    '        if (!exec && toolName) {',
    '          for (let i = state.defs.length - 1; i >= 0; i -= 1) {',
    '            const entry = state.defs[i];',
    '            const named = toolFromDef(entry && entry.def);',
    '            if (entry && entry.surface === surface && named && named.name === toolName && typeof entry.def.execute === "function") {',
    '              exec = entry.def.execute;',
    '              break;',
    '            }',
    '          }',
    '        }',
    '        if (typeof exec !== "function") {',
    '          return Promise.reject(new Error("Tool execute is unavailable"));',
    '        }',
    '        return Promise.resolve(exec(input));',
    '      };',
    '    }',
    '    wrapExisting(target, "getTools", function(originalGet) {',
    '      return function() {',
    '        const result = originalGet.apply(this, arguments);',
    '        observeResult(result, function(list) { wrapDiscoveredTools(list, surface); }, function() {});',
    '        return result;',
    '      };',
    '    });',
    '    wrapExisting(target, "executeTool", function(originalExec) {',
    '      return function(tool) {',
    '        const toolName = tool && (tool.name || (tool.naturalLanguageProperties && tool.naturalLanguageProperties.name)) || null;',
    '        let result;',
    '        try {',
    '          result = originalExec.apply(this, arguments);',
    '        } catch (err) {',
    '          try { rememberExecution(surface, "executeTool", toolName, null, err); } catch (e) {}',
    '          throw err;',
    '        }',
    '        observeResult(result, function(value) {',
    '          rememberExecution(surface, "executeTool", toolName, value, null);',
    '        }, function(err) {',
    '          rememberExecution(surface, "executeTool", toolName, null, err);',
    '        });',
    '        return result;',
    '      };',
    '    });',
    '    wrapExisting(target, "unregisterTool", function(originalUnreg) {',
    '      return function(nameOrTool) {',
    '        try {',
    '          const toolName = typeof nameOrTool === "string" ? nameOrTool : (nameOrTool && nameOrTool.name) || null;',
    '          state.calls.push({ surface: surface, method: "unregisterTool", frameUrl: frameUrl(), toolName: toolName });',
    '        } catch (err) {}',
    '        return originalUnreg.apply(this, arguments);',
    '      };',
    '    });',
    '    listenForToolChanges(target, surface);',
    '    try { Object.defineProperty(target, "__influzerWebmcpWrapped", { value: true }); } catch (err) {}',
    '    return target;',
    '  }',
    '  function watchAssignment(owner, prop, surface, methods, createMissing) {',
    '    let current = null;',
    '    try { current = owner[prop]; } catch (err) { current = null; }',
    '    const exists = current && typeof current === "object";',
    '    if (exists) {',
    '      state.native[surface] = true;',
    '      current = install(current, surface, methods, false);',
    '    } else if (createMissing) {',
    '      current = install({}, surface, methods, true);',
    '    } else {',
    '      current = current || null;',
    '    }',
    '    let descriptor = null;',
    '    try { descriptor = Object.getOwnPropertyDescriptor(owner, prop); } catch (err) { descriptor = null; }',
    '    if (descriptor && descriptor.configurable === false) return;',
    '    try {',
    '      Object.defineProperty(owner, prop, {',
    '        configurable: true,',
    '        enumerable: descriptor ? descriptor.enumerable !== false : true,',
    '        get: function() {',
    '          if (current && typeof current === "object") {',
    '            try { install(current, surface, methods, createMissing && !state.native[surface]); } catch (err) {}',
    '          }',
    '          return current;',
    '        },',
    '        set: function(value) {',
    '          try {',
    '            if (value && typeof value === "object") {',
    '              state.native[surface] = true;',
    '              current = install(value, surface, methods, false);',
    '            } else {',
    '              current = value;',
    '            }',
    '          } catch (err) {',
    '            current = value;',
    '          }',
    '        },',
    '      });',
    '    } catch (err) {',
    '      if (createMissing && current) {',
    '        try { owner[prop] = current; } catch (err2) {}',
    '      }',
    '    }',
    '  }',
    '  function reinstall() {',
    '    try {',
    '      if (navigator && navigator.modelContext) install(navigator.modelContext, SURFACES.navigator, ["registerTool", "provideContext"], true);',
    '    } catch (err) {}',
    '    try {',
    '      if (document && document.modelContext) install(document.modelContext, SURFACES.document, ["registerTool", "provideContext", "waitForToolsUntil", "getTools", "executeTool"], true);',
    '    } catch (err) {}',
    '    try {',
    '      if (window.toolManager) install(window.toolManager, SURFACES.toolManager, ["registerTool", "provideContext", "waitForToolsUntil", "getTools", "unregisterTool"], false);',
    '    } catch (err) {}',
    '  }',
    '  state.reinstall = reinstall;',
    '  try {',
    '    watchAssignment(navigator, "modelContext", SURFACES.navigator, ["registerTool", "provideContext"], true);',
    '    watchAssignment(document, "modelContext", SURFACES.document, ["registerTool", "provideContext", "waitForToolsUntil"], true);',
    '    watchAssignment(window, "toolManager", SURFACES.toolManager, ["registerTool", "provideContext", "waitForToolsUntil", "getTools", "unregisterTool"], true);',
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

const DISCOVERY_METHODS = new Set([
  'registerTool',
  'getTools',
  'provideContext',
  'declarative DOM attributes',
  'dom-scan',
  'unregisterTool',
]);

const EXECUTION_METHODS = new Set(['Tool.execute', 'executeTool', 'unknown']);

function normalizeDiscoveryMethod(value) {
  const method = String(value || '').trim();
  if (method === 'dom-scan') return 'declarative DOM attributes';
  if (DISCOVERY_METHODS.has(method) || method) return method || null;
  return null;
}

function normalizeExecutionMethod(value) {
  const method = String(value || '').trim();
  if (method === 'Tool.execute' || method === 'execute') return 'Tool.execute';
  if (method === 'executeTool') return 'executeTool';
  if (!method || method === 'unknown') return 'unknown';
  return EXECUTION_METHODS.has(method) ? method : 'unknown';
}

function uniqueStrings(values) {
  const out = [];
  for (const value of values || []) {
    const item = String(value || '').trim();
    if (item && !out.includes(item)) out.push(item);
  }
  return out;
}

function newerSurface(a, b) {
  if (!isKnownSurface(a)) return isKnownSurface(b) ? b : a || b || null;
  if (!isKnownSurface(b)) return a;
  return SURFACE_RANK.indexOf(a) <= SURFACE_RANK.indexOf(b) ? a : b;
}

function mergeToolRecords(existing, incoming) {
  const surfaces = uniqueStrings([
    ...(existing.registration_surfaces || []),
    existing.registration_surface,
    ...(incoming.registration_surfaces || []),
    incoming.registration_surface,
  ]);
  const discoveryMethods = uniqueStrings([
    ...(existing.discovery_methods || []),
    existing.discovery_method,
    existing.registration_method,
    ...(incoming.discovery_methods || []),
    incoming.discovery_method,
    incoming.registration_method,
  ]).map((method) => (method === 'dom-scan' ? 'declarative DOM attributes' : method));
  const execution = incoming.execution_method === 'Tool.execute' || existing.execution_method === 'Tool.execute'
    ? 'Tool.execute'
    : existing.execution_method && existing.execution_method !== 'unknown'
      ? existing.execution_method
      : incoming.execution_method || existing.execution_method || 'unknown';
  return {
    ...existing,
    description: existing.description || incoming.description || '',
    inputSchema: existing.inputSchema && Object.keys(existing.inputSchema.properties || {}).length
      ? existing.inputSchema
      : incoming.inputSchema || existing.inputSchema,
    outputSchema: existing.outputSchema || incoming.outputSchema || null,
    annotations: existing.annotations || incoming.annotations || null,
    registration_surface: newerSurface(existing.registration_surface, incoming.registration_surface),
    registration_surfaces: surfaces.filter((surface) => isKnownSurface(surface)),
    source_frame_url: existing.source_frame_url || incoming.source_frame_url || null,
    registration_method: existing.registration_method || incoming.registration_method || null,
    discovery_method: discoveryMethods[0] || existing.discovery_method || incoming.discovery_method || null,
    discovery_methods: discoveryMethods,
    execution_method: normalizeExecutionMethod(execution),
    execution_result_shape: existing.execution_result_shape || incoming.execution_result_shape || null,
    execution_error_shape: existing.execution_error_shape || incoming.execution_error_shape || null,
    script_origin: existing.script_origin || incoming.script_origin || null,
  };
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
  const discoveryMethod = normalizeDiscoveryMethod(
    raw.discovery_method || raw.registration_method || raw.method || null,
  );
  const discoveryMethods = uniqueStrings([
    ...(Array.isArray(raw.discovery_methods) ? raw.discovery_methods : []),
    discoveryMethod,
  ]).map((method) => (method === 'dom-scan' ? 'declarative DOM attributes' : method));
  const surfaces = uniqueStrings([
    ...(Array.isArray(raw.registration_surfaces) ? raw.registration_surfaces : []),
    surface,
  ]).filter((item) => isKnownSurface(item));
  const tool = {
    name,
    description: String(raw.description || ''),
    inputSchema,
    outputSchema: hostClone(raw.outputSchema || raw.output_schema || null, null),
    annotations,
    registration_surface: surface,
    registration_surfaces: surfaces,
    source_frame_url: raw.source_frame_url || raw.frameUrl || raw.frame_url || null,
    registration_method: raw.registration_method || raw.method || null,
    discovery_method: discoveryMethods[0] || discoveryMethod,
    discovery_methods: discoveryMethods,
    execution_method: normalizeExecutionMethod(raw.execution_method),
    execution_result_shape: hostClone(raw.execution_result_shape || null, null),
    execution_error_shape: hostClone(raw.execution_error_shape || null, null),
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
  const seen = new Map();
  let shim = false;

  function pushTool(raw, fallbackSurface) {
    const tool = normalizeCapturedTool(raw, fallbackSurface);
    if (!tool) return;
    if (tool.registration_surface) versions.add(tool.registration_surface);
    for (const surface of tool.registration_surfaces || []) versions.add(surface);
    const frame = tool.source_frame_url || frameUrl || '';
    const key = `${tool.name}::${frame}`;
    if (!tool.source_frame_url && frameUrl) tool.source_frame_url = frameUrl;
    if (seen.has(key)) {
      const index = seen.get(key);
      tools[index] = mergeToolRecords(tools[index], tool);
      return;
    }
    seen.set(key, tools.length);
    tools.push(tool);
  }

  for (const call of source.calls || []) {
    if (isKnownSurface(call.surface)) {
      versions.add(call.surface);
      if (call.surface !== SURFACES.DECLARATIVE) shim = true;
    }
  }
  for (const execution of source.executions || []) {
    if (isKnownSurface(execution.surface)) versions.add(execution.surface);
    if (execution.toolName) {
      pushTool(
        {
          name: execution.toolName,
          surface: execution.surface,
          frameUrl: execution.frameUrl || frameUrl || null,
          execution_method: execution.method,
          execution_result_shape: execution.result_shape || null,
          execution_error_shape: execution.error_shape || null,
        },
        execution.surface,
      );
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
        discovery_method: 'declarative DOM attributes',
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
  const seen = new Map();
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
      const normalized = normalizeCapturedTool(tool, tool.registration_surface);
      if (!normalized) continue;
      const key = `${normalized.name}::${normalized.source_frame_url || ''}`;
      if (seen.has(key)) {
        const index = seen.get(key);
        tools[index] = mergeToolRecords(tools[index], normalized);
        continue;
      }
      seen.set(key, tools.length);
      tools.push(normalized);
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
        registration_surfaces: tool.registration_surfaces || prev.registration_surfaces || null,
        source_frame_url: tool.source_frame_url || prev.source_frame_url || null,
        annotations: tool.annotations || prev.annotations || null,
        discovery_method: tool.discovery_method || prev.discovery_method || null,
        discovery_methods: tool.discovery_methods || prev.discovery_methods || null,
        execution_method: tool.execution_method || prev.execution_method || null,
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
  normalizeCapturedTool,
  mergeToolRecords,
};
