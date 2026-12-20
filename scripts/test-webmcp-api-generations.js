#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { normalizeSite, normalizeTool } = require('../services/webmcp/normalize');
const { matchesApiVersionFilter } = require('../services/webmcpDirectoryService');
const {
  SURFACES,
  buildCaptureBootstrap,
  extractDeclarativeTools,
  summarizeDetection,
  mergeDetections,
  preserveSiteDetection,
  primaryApiVersion,
} = require('../services/webmcp/apiGenerations');
const {
  parseAwesomeReadme,
  enqueueAwesomeEntries,
  loadIndexedHosts,
  shouldSkipCrawlUrl,
} = require('../services/webmcp/awesomeSeed');

function bootShim(href) {
  const sandbox = {
    location: { href },
  };
  sandbox.window = sandbox;
  sandbox.document = {};
  sandbox.navigator = {};
  vm.createContext(sandbox);
  vm.runInContext(buildCaptureBootstrap(), sandbox);
  assert.ok(sandbox.__INFLUZER_WEBMCP_SCAN__, 'shim installs before page scripts');
  return sandbox;
}

async function register(target, def) {
  return target.registerTool(def);
}

(async function main() {
  const bootstrap = buildCaptureBootstrap();
  assert.ok(bootstrap.includes('navigator.modelContext'));
  assert.ok(bootstrap.includes('document.modelContext'));
  assert.ok(bootstrap.includes('window.toolManager'));
  assert.ok(bootstrap.includes('registerTool'));
  assert.ok(bootstrap.includes('provideContext'));
  assert.ok(bootstrap.includes('waitForToolsUntil'));
  assert.ok(bootstrap.includes('toolname'));

  const legacy = bootShim('https://legacy.fixture/');
  await register(legacy.navigator.modelContext, {
    name: 'legacy_register_tool',
    description: 'Registered on navigator.modelContext',
    inputSchema: { type: 'object', properties: { id: { type: 'number' } } },
    annotations: { readOnlyHint: false },
  });
  legacy.navigator.modelContext.provideContext({
    tools: [{
      name: 'legacy_context_tool',
      description: 'From provideContext',
      inputSchema: { type: 'object', properties: { q: { type: 'string' } }, required: ['q'] },
      annotations: { readOnlyHint: true },
    }],
  });
  const legacySummary = summarizeDetection(legacy.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://legacy.fixture/',
    detectedAt: '2026-12-18T00:00:00.000Z',
  });
  assert.deepStrictEqual(legacySummary.webmcp_api_versions, [SURFACES.NAVIGATOR]);
  assert.strictEqual(legacySummary.primary_api_version, SURFACES.NAVIGATOR);
  assert.strictEqual(legacySummary.registration_mode, 'imperative');
  assert.strictEqual(legacySummary.detection_method, 'runtime-shim');
  assert.strictEqual(legacySummary.tools.length, 2);
  const contextTool = legacySummary.tools.find((tool) => tool.name === 'legacy_context_tool');
  assert.strictEqual(contextTool.annotations.readOnlyHint, true);
  assert.strictEqual(contextTool.source_frame_url, 'https://legacy.fixture/');
  assert.deepStrictEqual(contextTool.inputSchema.required, ['q']);

  const current = bootShim('https://current.fixture/app');
  let pageSaw = null;
  current.document.modelContext = {
    registerTool(def) {
      pageSaw = def.name;
      return 'kept';
    },
    provideContext() {
      return 'ctx';
    },
    waitForToolsUntil(promise) {
      return promise;
    },
  };
  const kept = await current.document.modelContext.registerTool({
    name: 'current_tool',
    description: 'Registered on document.modelContext',
    inputSchema: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] },
    annotations: { readOnlyHint: true },
  });
  assert.strictEqual(kept, 'kept');
  assert.strictEqual(pageSaw, 'current_tool');
  current.document.modelContext.provideContext({ title: 'ctx only' });
  const waited = current.document.modelContext.waitForToolsUntil(Promise.resolve('ready'));
  assert.strictEqual(await waited, 'ready');
  const currentSummary = summarizeDetection(current.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://current.fixture/app',
  });
  assert.deepStrictEqual(currentSummary.webmcp_api_versions, [SURFACES.DOCUMENT]);
  assert.strictEqual(currentSummary.tools.length, 1);
  assert.strictEqual(currentSummary.tools[0].description, 'Registered on document.modelContext');
  assert.ok(current.__INFLUZER_WEBMCP_SCAN__.calls.some((call) => call.method === 'waitForToolsUntil'));
  assert.ok(current.__INFLUZER_WEBMCP_SCAN__.calls.some((call) => call.method === 'provideContext'));

  const next = bootShim('https://next.fixture/');
  await next.toolManager.registerTool({
    name: 'next_tool',
    execute() {
      return { ok: true };
    },
    naturalLanguageProperties: {
      title: 'Next',
      description: 'Registered on window.toolManager',
      inputSchema: { type: 'object', properties: { limit: { type: 'integer' } }, required: ['limit'] },
      annotations: { readOnlyHint: true },
    },
  });
  next.toolManager.waitForToolsUntil(Promise.resolve(true));
  const nextSummary = summarizeDetection(next.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://next.fixture/',
  });
  assert.deepStrictEqual(nextSummary.webmcp_api_versions, [SURFACES.TOOL_MANAGER]);
  assert.strictEqual(nextSummary.primary_api_version, SURFACES.TOOL_MANAGER);
  assert.strictEqual(nextSummary.tools[0].description, 'Registered on window.toolManager');
  assert.strictEqual(nextSummary.tools[0].inputSchema.properties.limit.type, 'integer');
  assert.strictEqual(nextSummary.tools[0].annotations.readOnlyHint, true);

  function el(tag, attrs, children) {
    const node = {
      tagName: tag.toUpperCase(),
      attrs: { ...attrs },
      children: children || [],
      parentElement: null,
      textContent: '',
      required: attrs.required != null,
      getAttribute(name) {
        return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
      },
      querySelectorAll(selector) {
        const want = selector.split(',')[0].trim().split('[')[0];
        const named = selector.includes('[name]');
        const found = [];
        const walk = (item) => {
          if (named && item.getAttribute('name') && (!want || item.tagName === want.toUpperCase() || selector.includes(item.tagName.toLowerCase()))) {
            found.push(item);
          }
          if (selector === 'option' && item.tagName === 'OPTION') found.push(item);
          for (const child of item.children) walk(child);
        };
        for (const child of this.children) walk(child);
        return found;
      },
      querySelector(selector) {
        const id = /label\[for="([^"]+)"\]/.exec(selector);
        if (!id) return null;
        const walk = (item) => {
          if (item.tagName === 'LABEL' && item.getAttribute('for') === id[1]) return item;
          for (const child of item.children) {
            const hit = walk(child);
            if (hit) return hit;
          }
          return null;
        };
        return walk(this);
      },
    };
    for (const child of node.children) child.parentElement = node;
    return node;
  }

  const query = el('input', { id: 'q', name: 'q', type: 'text', required: '', toolparamdescription: 'Search keywords' });
  const relevance = el('option', { value: 'relevance' });
  const newest = el('option', { value: 'newest' });
  const sort = el('select', { name: 'sort', toolparamdescription: 'Sort order' }, [relevance, newest]);
  const label = el('label', { for: 'q' });
  label.textContent = 'Query';
  const form = el('form', { toolname: 'search_catalog', tooldescription: 'Search the catalog', toolautosubmit: '' }, [label, query, sort]);
  const plain = el('form', { action: '/plain' }, [el('input', { name: 'untagged', type: 'text' })]);
  const doc = {
    querySelectorAll() {
      return [form, plain];
    },
  };
  const declarative = extractDeclarativeTools(doc);
  assert.strictEqual(declarative.length, 1);
  assert.strictEqual(declarative[0].name, 'search_catalog');
  assert.strictEqual(declarative[0].annotations.toolautosubmit, true);
  assert.strictEqual(declarative[0].inputSchema.properties.q.description, 'Search keywords');
  assert.deepStrictEqual(declarative[0].inputSchema.properties.sort.enum, ['relevance', 'newest']);
  assert.ok(declarative[0].inputSchema.required.includes('q'));
  const declarativeSummary = summarizeDetection({ declarative, calls: [], tools: [] }, {
    frameUrl: 'https://forms.fixture/',
    detectedAt: '2026-12-18T00:00:00.000Z',
  });
  assert.deepStrictEqual(declarativeSummary.webmcp_api_versions, [SURFACES.DECLARATIVE]);
  assert.strictEqual(declarativeSummary.registration_mode, 'declarative');
  assert.strictEqual(declarativeSummary.detection_method, 'dom-scan');
  assert.strictEqual(declarativeSummary.tools[0].source_frame_url, 'https://forms.fixture/');

  const poly = mergeDetections([legacySummary, currentSummary, nextSummary, declarativeSummary], {
    detectedAt: '2026-12-18T01:00:00.000Z',
  });
  assert.deepStrictEqual(poly.webmcp_api_versions, [
    SURFACES.NAVIGATOR,
    SURFACES.DOCUMENT,
    SURFACES.TOOL_MANAGER,
    SURFACES.DECLARATIVE,
  ]);
  assert.strictEqual(poly.primary_api_version, SURFACES.TOOL_MANAGER);
  assert.strictEqual(poly.registration_mode, 'both');
  assert.strictEqual(poly.detection_method, 'runtime-shim+dom-scan');
  assert.strictEqual(poly.tools.length, 5);
  assert.strictEqual(primaryApiVersion([SURFACES.DECLARATIVE, SURFACES.NAVIGATOR]), SURFACES.NAVIGATOR);

  const empty = summarizeDetection({ tools: [], calls: [], declarative: [], fromApi: [] });
  assert.deepStrictEqual(empty.webmcp_api_versions, []);
  assert.strictEqual(empty.primary_api_version, null);
  assert.strictEqual(empty.registration_mode, null);
  assert.strictEqual(empty.detection_method, null);
  assert.strictEqual(empty.tools.length, 0);

  const untouched = normalizeSite({
    host: 'old.example',
    url: 'https://old.example/',
    type: 'live',
    tools: [{ name: 'search', description: 'Search', impl: 'imperative', inputSchema: { type: 'object' } }],
  });
  assert.deepStrictEqual(untouched.webmcp_api_versions, []);
  assert.strictEqual(untouched.primary_api_version, null);
  assert.strictEqual(untouched.registration_mode, null);
  assert.strictEqual(untouched.tools[0].registration_surface, null);
  assert.strictEqual(untouched.tools[0].name, 'search');

  const tagged = normalizeSite({
    host: 'new.example',
    url: 'https://new.example/tools',
    type: 'demo',
    webmcp_api_versions: [SURFACES.DOCUMENT, SURFACES.DECLARATIVE, 'not-a-surface'],
    registration_mode: 'both',
    detection_method: 'runtime-shim+dom-scan',
    detection_timestamp: '2026-12-18T01:00:00.000Z',
    tools: [{
      name: 'lookup',
      description: 'Lookup',
      impl: 'imperative',
      registration_surface: SURFACES.DOCUMENT,
      source_frame_url: 'https://new.example/tools',
      annotations: { readOnlyHint: true },
      inputSchema: { type: 'object' },
    }],
  });
  assert.deepStrictEqual(tagged.webmcp_api_versions, [SURFACES.DOCUMENT, SURFACES.DECLARATIVE]);
  assert.strictEqual(tagged.primary_api_version, SURFACES.DOCUMENT);
  assert.strictEqual(tagged.registration_mode, 'both');
  assert.strictEqual(tagged.tools[0].registration_surface, SURFACES.DOCUMENT);
  assert.strictEqual(tagged.tools[0].source_frame_url, 'https://new.example/tools');
  assert.strictEqual(normalizeTool({ name: 'x', registration_surface: 'nope' }, 'h').registration_surface, null);

  const previous = {
    webmcp_api_versions: [SURFACES.DOCUMENT],
    primary_api_version: SURFACES.DOCUMENT,
    registration_mode: 'imperative',
    detection_method: 'runtime-shim',
    detection_timestamp: '2026-12-18T01:00:00.000Z',
    tools: [{ name: 'lookup', registration_surface: SURFACES.DOCUMENT, source_frame_url: 'https://new.example/tools', annotations: { readOnlyHint: true } }],
  };
  const refreshed = { webmcp_api_versions: [], tools: [{ name: 'lookup', description: 'from upstream' }] };
  preserveSiteDetection(refreshed, previous);
  assert.deepStrictEqual(refreshed.webmcp_api_versions, [SURFACES.DOCUMENT]);
  assert.strictEqual(refreshed.tools[0].registration_surface, SURFACES.DOCUMENT);
  assert.strictEqual(refreshed.tools[0].description, 'from upstream');

  assert.strictEqual(matchesApiVersionFilter({ webmcp_api_versions: [] }, ''), true);
  assert.strictEqual(matchesApiVersionFilter({}, 'unknown'), true);
  assert.strictEqual(matchesApiVersionFilter({ webmcp_api_versions: [SURFACES.DOCUMENT] }, 'unknown'), false);
  assert.strictEqual(matchesApiVersionFilter({ webmcp_api_versions: [SURFACES.DOCUMENT, SURFACES.DECLARATIVE] }, SURFACES.DECLARATIVE), true);
  assert.strictEqual(matchesApiVersionFilter({ webmcp_api_versions: [SURFACES.NAVIGATOR] }, SURFACES.TOOL_MANAGER), false);

  const readme = `
## Articles
- [Ignore me](https://example.com/article)
## Demos
- [Flight booking](https://webmcp-flight-demo.netlify.app/) / [Declarative](https://webmcp-flight-demo.netlify.app/declarative.html)
- [Repo only](https://github.com/example/demo)
## Tools
- [Checker](https://knowngood.sh/verify/webmcp) ([method](https://knowngood.sh/standard/webmcp))
- [Package](https://www.npmjs.com/package/webmcp-types)
## Websites
- [WindowsForum](https://windowsforum.com/)
- [Already](https://indexed.example/webmcp)
`;
  const parsed = parseAwesomeReadme(readme);
  assert.ok(parsed.entries.some((entry) => entry.url.includes('declarative.html') && entry.section === 'demos'));
  assert.ok(!parsed.entries.some((entry) => entry.url.includes('example.com/article')));
  assert.strictEqual(parsed.entries.filter((entry) => entry.section === 'websites').length, 2);
  const github = parsed.entries.find((entry) => entry.host === 'github.com');
  assert.strictEqual(github.crawlable, false);
  assert.strictEqual(shouldSkipCrawlUrl('https://windowsforum.com/.well-known/webmcp.json'), true);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'webmcp-queue-'));
  const queuePath = path.join(dir, 'queue.json');
  const catalogPath = path.join(dir, 'sites.json');
  fs.writeFileSync(catalogPath, JSON.stringify({
    sites: [{ host: 'indexed.example', tools: [{ host: 'indexed.example', name: 'x' }] }],
  }));
  const hosts = loadIndexedHosts(catalogPath);
  assert.ok(hosts.has('indexed.example'));
  const first = enqueueAwesomeEntries(parsed, {
    queuePath,
    indexedHosts: hosts,
    now: '2026-12-18T00:00:00.000Z',
  });
  assert.ok(first.enqueued_new >= 3);
  assert.ok(first.already_indexed >= 1);
  assert.ok(first.skipped_uncrawlable >= 1);
  const stored = JSON.parse(fs.readFileSync(queuePath, 'utf8'));
  assert.ok(stored.entries.every((entry) => entry.source === 'awesome-webmcp'));
  assert.ok(!stored.entries.some((entry) => entry.host === 'indexed.example'));
  assert.ok(!stored.entries.some((entry) => entry.host === 'github.com'));
  const pending = stored.entries[0];
  pending.status = 'crawled';
  pending.crawled_at = '2026-12-18T02:00:00.000Z';
  fs.writeFileSync(queuePath, JSON.stringify(stored));
  const second = enqueueAwesomeEntries(parsed, {
    queuePath,
    indexedHosts: hosts,
    now: '2026-12-18T03:00:00.000Z',
  });
  assert.strictEqual(second.enqueued_new, 0);
  assert.ok(second.already_queued >= 1);
  const again = JSON.parse(fs.readFileSync(queuePath, 'utf8'));
  const still = again.entries.find((entry) => entry.key === pending.key);
  assert.strictEqual(still.status, 'crawled');
  assert.strictEqual(still.crawled_at, '2026-12-18T02:00:00.000Z');
  assert.strictEqual(still.last_seen_at, '2026-12-18T03:00:00.000Z');

  const managerPage = bootShim('https://manager.fixture/');
  const registered = [];
  managerPage.toolManager = {
    registerTool(def) {
      registered.push(def);
      return `registered:${def.name}`;
    },
    getTools() {
      return registered.map((def) => ({
        name: def.name,
        description: def.naturalLanguageProperties.description,
        inputSchema: def.naturalLanguageProperties.inputSchema,
        annotations: def.naturalLanguageProperties.annotations,
        execute: def.execute,
      }));
    },
  };
  const keptRegister = managerPage.toolManager.registerTool({
    name: 'lookup_item',
    execute() {
      return { ok: true };
    },
    naturalLanguageProperties: {
      description: 'Lookup an item',
      inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      annotations: { readOnlyHint: true },
    },
  });
  assert.strictEqual(keptRegister, 'registered:lookup_item');
  const discovered = managerPage.toolManager.getTools();
  assert.strictEqual(discovered.length, 1);
  const managerSummary = summarizeDetection(managerPage.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://manager.fixture/',
  });
  assert.strictEqual(managerSummary.tools.length, 1);
  assert.strictEqual(managerSummary.tools[0].name, 'lookup_item');
  assert.ok(managerSummary.tools[0].discovery_methods.includes('registerTool'));
  assert.ok(managerSummary.tools[0].discovery_methods.includes('getTools'));
  assert.strictEqual(managerSummary.tools[0].execution_method, 'unknown');
  assert.strictEqual(managerSummary.primary_api_version, SURFACES.TOOL_MANAGER);

  const stringExec = await discovered[0].execute({ id: 'a1' });
  assert.deepStrictEqual(stringExec, { ok: true });
  const executedSummary = summarizeDetection(managerPage.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://manager.fixture/',
  });
  assert.strictEqual(executedSummary.tools[0].execution_method, 'Tool.execute');
  assert.strictEqual(executedSummary.tools[0].execution_result_shape.type, 'object');

  const jsonPage = bootShim('https://json.fixture/');
  jsonPage.toolManager = {
    registerTool(def) { this.tool = def; return def; },
    getTools() {
      return [{
        name: 'json_tool',
        description: 'JSON or string',
        inputSchema: { type: 'object' },
        execute: this.tool.execute,
      }];
    },
  };
  jsonPage.toolManager.registerTool({
    name: 'json_tool',
    description: 'JSON or string',
    inputSchema: { type: 'object' },
    execute: async (input) => (input && input.asString ? '{"ok":true}' : { ok: true }),
  });
  const jsonTools = jsonPage.toolManager.getTools();
  const jsonValue = await jsonTools[0].execute({});
  assert.deepStrictEqual(jsonValue, { ok: true });
  const stringValue = await jsonTools[0].execute({ asString: true });
  assert.strictEqual(stringValue, '{"ok":true}');
  const jsonSummary = summarizeDetection(jsonPage.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://json.fixture/',
  });
  assert.strictEqual(jsonSummary.tools[0].execution_method, 'Tool.execute');
  assert.ok(['object', 'string'].includes(jsonSummary.tools[0].execution_result_shape.type));

  const legacyExec = bootShim('https://legacy-exec.fixture/');
  const legacyTools = [];
  legacyExec.navigator.modelContext = {
    registerTool(def) {
      legacyTools.push(def);
      return 'legacy-kept';
    },
    executeTool: async function executeTool(tool) {
      return tool.execute();
    },
  };
  const legacyKept = legacyExec.navigator.modelContext.registerTool({
    name: 'legacy_exec',
    description: 'Legacy execute',
    inputSchema: { type: 'object' },
    execute: async () => 'legacy-result',
  });
  assert.strictEqual(legacyKept, 'legacy-kept');
  const legacyResult = await legacyExec.navigator.modelContext.executeTool(legacyTools[0], {});
  assert.strictEqual(legacyResult, 'legacy-result');
  const legacyExecSummary = summarizeDetection(legacyExec.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://legacy-exec.fixture/',
  });
  assert.ok(legacyExecSummary.webmcp_api_versions.includes(SURFACES.NAVIGATOR));
  assert.strictEqual(legacyExecSummary.tools[0].execution_method, 'executeTool');

  const late = bootShim('https://late.fixture/');
  late.toolManager = {
    registerTool(def) { this.def = def; return 'late-kept'; },
    getTools() { return this.def ? [this.def] : []; },
  };
  assert.strictEqual(late.toolManager.registerTool({
    name: 'late_tool',
    description: 'Assigned later',
    inputSchema: { type: 'object' },
    execute() { return { late: true }; },
  }), 'late-kept');
  const lateSummary = summarizeDetection(late.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://late.fixture/',
  });
  assert.strictEqual(lateSummary.tools[0].name, 'late_tool');
  assert.strictEqual(lateSummary.primary_api_version, SURFACES.TOOL_MANAGER);

  const delayed = bootShim('https://delayed.fixture/');
  const delayedTools = [];
  delayed.toolManager = {
    registerTool(def) { delayedTools.push(def); return def.name; },
    getTools() { return delayedTools.slice(); },
  };
  delayed.toolManager.registerTool({
    name: 'early_tool',
    description: 'Early',
    inputSchema: { type: 'object' },
  });
  delayed.toolManager.registerTool({
    name: 'after_load_tool',
    description: 'After load',
    inputSchema: { type: 'object' },
  });
  const delayedSummary = summarizeDetection(delayed.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://delayed.fixture/',
  });
  assert.strictEqual(delayedSummary.tools.length, 2);
  assert.ok(delayedSummary.tools.some((tool) => tool.name === 'after_load_tool'));

  const multi = bootShim('https://multi.fixture/');
  const shared = {
    name: 'shared_search',
    description: 'Shared search tool',
    inputSchema: { type: 'object' },
    annotations: { readOnlyHint: true },
    execute() { return { shared: true }; },
  };
  await multi.navigator.modelContext.registerTool(shared);
  multi.document.modelContext = {
    registerTool(def) { return def.name; },
    getTools() { return [shared]; },
  };
  multi.document.modelContext.registerTool(shared);
  multi.document.modelContext.getTools();
  const multiSummary = summarizeDetection(multi.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://multi.fixture/',
  });
  assert.strictEqual(multiSummary.tools.length, 1);
  assert.strictEqual(multiSummary.tools[0].name, 'shared_search');
  assert.ok(multiSummary.webmcp_api_versions.includes(SURFACES.NAVIGATOR));
  assert.ok(multiSummary.webmcp_api_versions.includes(SURFACES.DOCUMENT));
  assert.ok(multiSummary.tools[0].discovery_methods.includes('registerTool'));
  assert.ok(multiSummary.tools[0].discovery_methods.includes('getTools'));

  const frameA = summarizeDetection({
    tools: [{
      name: 'shared_name',
      description: 'Main frame tool',
      surface: SURFACES.TOOL_MANAGER,
      method: 'registerTool',
      frameUrl: 'https://frames.fixture/',
    }],
    calls: [{ surface: SURFACES.TOOL_MANAGER, method: 'registerTool' }],
  }, { frameUrl: 'https://frames.fixture/' });
  const frameB = summarizeDetection({
    tools: [{
      name: 'shared_name',
      description: 'Child frame tool',
      surface: SURFACES.TOOL_MANAGER,
      method: 'registerTool',
      frameUrl: 'https://frames.fixture/child',
    }],
    calls: [{ surface: SURFACES.TOOL_MANAGER, method: 'registerTool' }],
  }, { frameUrl: 'https://frames.fixture/child' });
  const framed = mergeDetections([frameA, frameB]);
  assert.strictEqual(framed.tools.length, 2);
  assert.deepStrictEqual(framed.tools.map((tool) => tool.source_frame_url).sort(), [
    'https://frames.fixture/',
    'https://frames.fixture/child',
  ]);

  const stub = bootShim('https://stub.fixture/');
  await stub.document.modelContext.registerTool({
    name: 'first',
    description: 'First stub tool',
    inputSchema: { type: 'object' },
    execute() { stub.__executed = true; return { first: true }; },
  });
  const stubTools = await stub.document.modelContext.getTools();
  assert.strictEqual(stubTools.length, 1);
  assert.strictEqual(stubTools[0].name, 'first');
  assert.strictEqual(stub.__executed, undefined);
  await stub.document.modelContext.registerTool({
    name: 'second',
    description: 'Second stub tool',
    inputSchema: { type: 'object' },
    execute() { return { second: true }; },
  });
  const stubSummary = summarizeDetection(stub.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://stub.fixture/',
  });
  assert.deepStrictEqual(stubSummary.tools.map((tool) => tool.name).sort(), ['first', 'second']);
  assert.ok(stubSummary.tools.every((tool) => tool.discovery_methods.includes('registerTool')));

  const none = bootShim('https://none.fixture/');
  const noneSummary = summarizeDetection(none.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://none.fixture/',
  });
  assert.deepStrictEqual(noneSummary.webmcp_api_versions, []);
  assert.strictEqual(noneSummary.tools.length, 0);

  const proto = bootShim('https://proto.fixture/');
  function Manager() {}
  Manager.prototype.registerTool = function registerTool(def) {
    this.def = def;
    return 'proto-kept';
  };
  Manager.prototype.getTools = function getTools() {
    return this.def ? [this.def] : [];
  };
  proto.toolManager = new Manager();
  assert.strictEqual(proto.toolManager.registerTool({
    name: 'proto_tool',
    description: 'Prototype methods',
    inputSchema: { type: 'object' },
    execute() { return 1; },
  }), 'proto-kept');
  assert.strictEqual(proto.toolManager.getTools()[0].name, 'proto_tool');
  const protoSummary = summarizeDetection(proto.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://proto.fixture/',
  });
  assert.strictEqual(protoSummary.tools[0].name, 'proto_tool');
  assert.ok(protoSummary.tools[0].discovery_methods.includes('getTools'));

  const pass = bootShim('https://pass.fixture/');
  const failure = new Error('original failure');
  failure.name = 'CustomToolFailure';
  pass.toolManager = {
    registerTool(def) { return { kept: true, name: def.name }; },
    getTools() {
      return [{
        name: 'passthrough_tool',
        description: 'Passthrough',
        inputSchema: { type: 'object' },
        execute: async () => { throw failure; },
      }];
    },
  };
  const passKept = pass.toolManager.registerTool({
    name: 'passthrough_tool',
    description: 'Passthrough',
    inputSchema: { type: 'object' },
    execute: async () => { throw failure; },
  });
  assert.deepStrictEqual(passKept, { kept: true, name: 'passthrough_tool' });
  const passTools = pass.toolManager.getTools();
  await assert.rejects(() => passTools[0].execute({}), (err) => err === failure);
  const passSummary = summarizeDetection(pass.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://pass.fixture/',
  });
  assert.strictEqual(passSummary.tools[0].execution_method, 'Tool.execute');
  assert.strictEqual(passSummary.tools[0].execution_error_shape.name, 'CustomToolFailure');

  const discoverOnly = bootShim('https://discover.fixture/');
  let invoked = false;
  discoverOnly.toolManager = {
    registerTool(def) { this.def = def; return def.name; },
    getTools() { return this.def ? [this.def] : []; },
  };
  discoverOnly.toolManager.registerTool({
    name: 'buy_item',
    description: 'Purchase an item',
    inputSchema: { type: 'object' },
    execute() { invoked = true; return { bought: true }; },
  });
  discoverOnly.toolManager.getTools();
  assert.strictEqual(invoked, false);
  const discoverSummary = summarizeDetection(discoverOnly.__INFLUZER_WEBMCP_SCAN__, {
    frameUrl: 'https://discover.fixture/',
  });
  assert.strictEqual(discoverSummary.tools[0].execution_method, 'unknown');

  console.log('webmcp api generation tests OK');
  console.log(`  surfaces ${poly.webmcp_api_versions.join(', ')}`);
  console.log(`  queue sample enqueued ${first.enqueued_new}, indexed skipped ${first.already_indexed}`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
