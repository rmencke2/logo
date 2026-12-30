'use strict';

/**
 * The tools of /webmcp/sites/:host, worked out from one catalog record: tools
 * grouped by the page they run on, plain-language findings, and an example input.
 * Tool text comes from other sites. Nothing here marks it safe; the view escapes it.
 */

const { toolQueries } = require('./toolLinks');

const KINDS = {
  reads: 'Reads',
  changes: 'Changes things',
  sensitive: 'Sensitive',
};

/** Finding codes in plain words. Codes that share a key are shown as one issue. */
const ISSUES = {
  DECEPTIVE_CHARACTER: { key: 'invisible', label: 'Invisible characters in the text', exact: true },
  HIDDEN_INSTRUCTION: { key: 'hidden', label: 'Wording that may hide something from the user', exact: true },
  PROMPT_OVERRIDE: { key: 'override', label: 'Wording that tries to override other instructions', exact: true },
  HIDDEN_EXFIL: { key: 'exfil', label: 'Wording about sending data elsewhere', exact: true },
  CROSS_ORIGIN_REGISTRATION: { key: 'origin', label: 'Added by a script from another site', exact: true },
  DESTRUCTIVE_HINT_MISSING: { key: 'undo', label: 'Doesn’t say whether a change can be undone' },
  ANNOTATIONS_ABSENT: { key: 'nohints', label: 'No safety hints for agents' },
  ANNOTATIONS_PARTIAL: { key: 'somehints', label: 'Only some safety hints for agents' },
  FIELD_EMPTY: { key: 'nodesc', label: 'No description' },
  FIELD_TOO_LONG: { key: 'long', label: 'Text longer than recommended' },
  SCHEMA_PROPERTY_DESCRIPTION: { key: 'inputdesc', label: 'Inputs with no description' },
  SCHEMA_PROPERTY_TYPE: { key: 'inputtype', label: 'Inputs with no type' },
  SCHEMA_REQUIRED: { key: 'required', label: 'Required inputs not clearly listed' },
  SCHEMA_TYPE: { key: 'schema', label: 'Incomplete input schema' },
  SCHEMA_PROPERTIES: { key: 'schema', label: 'Incomplete input schema' },
  SCHEMA_INVALID: { key: 'schema', label: 'Incomplete input schema' },
  SCHEMA_OPAQUE: { key: 'schema', label: 'Incomplete input schema' },
  DUPLICATE_TOOL_NAME: { key: 'duplicate', label: 'Same name used in more than one frame' },
  PHANTOM_TOOL: { key: 'phantom', label: 'No matching button or form on the page' },
  ORIGIN_UNKNOWN: { key: 'script', label: 'Script source not recorded' },
};

const NOT_CHECKED = {
  UI_NOT_CAPTURED: 'compared the tools with the site’s own buttons and forms',
  ORIGIN_NOT_CAPTURED: 'checked which scripts add the tools',
};

/** A long list starts with this many tools of each page it shows. The rest is one click away. */
const FIRST_TOOLS = 5;
/** Shorter lists are shown whole, without search. */
const SHORT_LIST = 8;

const SEVERITY_RANK = { critical: 0, warning: 1, info: 2 };

function inputProperties(tool) {
  const props = tool.input_schema && tool.input_schema.properties;
  return props && typeof props === 'object' && !Array.isArray(props) ? props : {};
}

/** Inputs described as alternatives or by reference. We don't resolve these, so we can't list them all. */
function hasOtherInputs(tool) {
  const schema = tool.input_schema || {};
  return ['anyOf', 'oneOf', 'allOf', '$ref'].some((key) => schema[key] !== undefined);
}

/** Our classification: the site's read-only hint counts either way, except for tools we class as transact. */
function toolKind(tool) {
  const hints = tool.annotations || {};
  if (tool.kind === 'transact' || hints.destructiveHint === true) return 'sensitive';
  if (hints.readOnlyHint === true) return 'reads';
  if (tool.kind === 'answer' && hints.readOnlyHint !== false) return 'reads';
  return 'changes';
}

/** Say so when the label rests on the site's word, or when the tool may need the user's OK. */
function kindNote(tool) {
  if (tool.kind === 'transact') return 'May require confirmation.';
  if (tool.kind === 'act' && toolKind(tool) === 'reads') return 'The site says this tool only reads. We haven’t checked that.';
  return null;
}

/** A tool with no inputs has nothing to require, so that finding says nothing useful. */
function shownFindings(tool) {
  const noInputs = !Object.keys(inputProperties(tool)).length && !hasOtherInputs(tool)
    && !((tool.input_schema || {}).required || []).length;
  return ((tool.trust && tool.trust.findings) || []).filter((f) => !(f.code === 'SCHEMA_REQUIRED' && noInputs));
}

function toolIssues(tool) {
  const byText = new Map();
  for (const f of shownFindings(tool)) {
    const known = ISSUES[f.code];
    const text = known && !known.exact ? known.label : f.message;
    if (!byText.has(text)) byText.set(text, { key: known ? known.key : f.code, text, severity: f.severity });
  }
  return [...byText.values()].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}

/** Each issue once, with how many tools it affects. Most serious first, then most common. */
function siteIssues(tools) {
  const issues = new Map();
  for (const tool of tools) {
    const counted = new Set();
    for (const f of shownFindings(tool)) {
      const { key, label } = ISSUES[f.code] || { key: f.code, label: f.message };
      if (!issues.has(key)) issues.set(key, { key, label, severity: f.severity, source: f.spec_ref || null, count: 0 });
      const issue = issues.get(key);
      if (SEVERITY_RANK[f.severity] < SEVERITY_RANK[issue.severity]) issue.severity = f.severity;
      if (!counted.has(key)) issue.count += 1;
      counted.add(key);
    }
  }
  return [...issues.values()].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.count - a.count);
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "/reloadium-trip-planner/" on reloadium.com reads "Trip planner". */
function areaName(pageUrl, host) {
  if (!pageUrl) return 'Page not recorded';
  let path;
  try {
    path = decodeURIComponent(new URL(pageUrl, 'https://site.invalid').pathname);
  } catch {
    return String(pageUrl);
  }
  const last = path.split('/').filter(Boolean).pop();
  if (!last) return 'Home page';
  const words = last.replace(/\.(html?|php|aspx?)$/i, '').split(/[-_\s]+/).filter(Boolean);
  const siteWord = String(host || '').replace(/^www\./, '').split('.')[0].toLowerCase();
  if (words.length > 1 && words[0].toLowerCase() === siteWord) words.shift();
  const name = words.join(' ');
  // Ids and very long slugs read better as the path itself.
  if (!name || name.length > 40 || !/[a-z]{3}/i.test(name)) return path;
  return capitalize(name);
}

function areaNames(tools, host) {
  const urls = [...new Set(tools.map((t) => t.page_url || ''))];
  const names = new Map(urls.map((url) => [url, areaName(url, host)]));
  const uses = {};
  for (const name of names.values()) uses[name] = (uses[name] || 0) + 1;
  for (const [url, name] of names) if (uses[name] > 1 && url) names.set(url, url);
  return names;
}

/** First sentence, without stopping at "e.g." or "i.e.". Short descriptions stay whole. */
function summarize(description, max = 170) {
  const text = String(description || '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const sentence = text.match(/^.*?[.!?](?<!\b(?:e\.g|i\.e|etc|vs)\.)(?=\s+["'(]?[A-Z])/);
  const first = sentence ? sentence[0] : text;
  return first.length <= max ? first : `${first.slice(0, max).replace(/\s+\S*$/, '')}…`;
}

function typeOf(prop) {
  const type = prop && prop.type;
  return Array.isArray(type) ? type.join(' or ') : String(type || '');
}

function exampleValue(name, prop) {
  const p = prop && typeof prop === 'object' ? prop : {};
  if (p.default !== undefined) return p.default;
  if (Array.isArray(p.enum) && p.enum.length) return p.enum[0];
  const type = Array.isArray(p.type) ? p.type[0] : p.type;
  if (type === 'number' || type === 'integer') return typeof p.minimum === 'number' ? p.minimum : 0;
  if (type === 'boolean') return true;
  if (type === 'array') return [];
  if (type === 'object') return {};
  return `<${name}>`;
}

/** Required inputs, or the first three when none are marked required. */
function exampleInput(tool) {
  const props = inputProperties(tool);
  const required = (tool.required || []).filter((name) => Object.hasOwn(props, name));
  const names = required.length ? required : Object.keys(props).slice(0, 3);
  return Object.fromEntries(names.map((name) => [name, exampleValue(name, props[name])]));
}

/** The page a tool runs on, only when it is a plain http(s) address on the listed site. */
function toolPageHref(tool, site) {
  const page = String(tool.page_url || '');
  if (!page || tool.tool_surface === 'server_mcp_tools' || /[{}*]|\/:/.test(page)) return null;
  try {
    const base = new URL(site.canonical_url);
    const url = new URL(page, base);
    return /^https?:$/.test(url.protocol) && url.host === base.host ? url.href : null;
  } catch {
    return null;
  }
}

function describeTool(tool, site, area) {
  const props = inputProperties(tool);
  const names = Object.keys(props);
  const summary = summarize(tool.description);
  const full = String(tool.description || '').trim();
  return {
    kind: toolKind(tool),
    kindLabel: KINDS[toolKind(tool)],
    kindNote: kindNote(tool),
    otherInputs: hasOtherInputs(tool),
    area,
    summary,
    full: summary === full.replace(/\s+/g, ' ') ? null : full,
    pageHref: toolPageHref(tool, site),
    inputs: names.map((name) => {
      const p = props[name] && typeof props[name] === 'object' ? props[name] : {};
      return {
        name,
        type: typeOf(p),
        required: (tool.required || []).includes(name),
        description: typeof p.description === 'string' ? p.description : '',
        options: Array.isArray(p.enum) ? p.enum.slice(0, 8).map(String) : [],
        moreOptions: Array.isArray(p.enum) ? Math.max(0, p.enum.length - 8) : 0,
      };
    }),
    example: names.length ? JSON.stringify(exampleInput(tool), null, 2) : null,
    issues: toolIssues(tool),
  };
}

/** Marks what a long list leaves out at first. Never the open tool, and never a rest of one. */
function markMore(areas) {
  let shown = 0;
  for (const area of areas) {
    const open = area.tools.some((tool) => tool.selected);
    area.more = shown >= FIRST_TOOLS && !open;
    if (!area.more) shown += Math.min(area.tools.length, FIRST_TOOLS);
    if (area.tools.length > FIRST_TOOLS + 1) {
      area.tools.forEach((tool, i) => { tool.more = i >= FIRST_TOOLS && !tool.selected; });
    }
    area.moreTools = area.tools.filter((tool) => tool.more).length;
  }
}

function buildSitePage(site, selectedIndex) {
  const tools = site.tools || [];
  const links = toolQueries(tools);
  const names = areaNames(tools, site.host);
  const kindCounts = { reads: 0, changes: 0, sensitive: 0 };
  const tierCounts = {};
  const areas = new Map();

  tools.forEach((tool, index) => {
    const kind = toolKind(tool);
    const area = names.get(tool.page_url || '');
    kindCounts[kind] += 1;
    if (tool.trust) tierCounts[tool.trust.tier] = (tierCounts[tool.trust.tier] || 0) + 1;
    if (!areas.has(area)) areas.set(area, { name: area, tools: [] });
    areas.get(area).tools.push({
      name: tool.name,
      href: links[index],
      kind,
      kindLabel: KINDS[kind],
      summary: summarize(tool.description, 110),
      selected: index === selectedIndex,
      issueKeys: [...new Set(shownFindings(tool).map((f) => (ISSUES[f.code] || { key: f.code }).key))].join(' '),
      // Each word once: search matches words, and this keeps long descriptions small.
      search: [...new Set(`${tool.name} ${area} ${tool.description || ''}`.toLowerCase().split(/[\s,;:()"“”]+/))].join(' '),
    });
  });

  if (tools.length > SHORT_LIST) markMore([...areas.values()]);

  const selected = tools[selectedIndex];
  const siteFindings = ((site.trust && site.trust.findings) || []).filter((f) => !f.tool_name);
  return {
    areas: [...areas.values()],
    grouped: areas.size > 1,
    moreAreaTools: [...areas.values()].filter((area) => area.more).reduce((sum, area) => sum + area.tools.length, 0),
    showFilters: tools.length > SHORT_LIST,
    kinds: Object.keys(KINDS).map((key) => ({ key, label: KINDS[key], count: kindCounts[key] })),
    tiers: ['strong', 'good', 'needs-review', 'flagged']
      .filter((key) => tierCounts[key])
      .map((key) => ({ key, count: tierCounts[key] })),
    issues: siteIssues(tools),
    siteNotes: siteFindings.filter((f) => !NOT_CHECKED[f.code]).map((f) => f.message),
    notChecked: siteFindings.map((f) => NOT_CHECKED[f.code]).filter(Boolean),
    tool: selected ? describeTool(selected, site, names.get(selected.page_url || '')) : null,
  };
}

module.exports = { buildSitePage, toolKind, areaName, summarize, exampleInput, toolPageHref };
