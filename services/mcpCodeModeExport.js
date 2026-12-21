'use strict';

/**
 * One-server code-mode export.
 *
 * Anthropic's "Code execution with MCP" (4 Nov 2025) loads each MCP tool as a
 * file under servers/<name>/ so the client opens the files a task needs.
 * This builds that folder for a single Influzer listing. It does not pack
 * the catalog, and it does not include a sandbox or credentials.
 *
 * The token figure is a rough size of the definitions a client would load:
 * about 4 characters per token of the tool name, description, and parameters.
 */

const MAX_TOOLS = 400;
const MAX_FIELDS = 40;
const MAX_TEXT = 2000;

const RESERVED = new Set([
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default',
  'delete', 'do', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'for',
  'function', 'if', 'import', 'in', 'instanceof', 'new', 'null', 'return', 'super',
  'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while',
  'with', 'yield', 'let', 'static', 'implements', 'interface', 'package',
  'private', 'protected', 'public', 'await',
]);

function formatCount(value) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function folderName(slug) {
  const raw = String(slug || 'mcp-server')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return raw || 'mcp-server';
}

function functionName(toolName, used) {
  const parts = String(toolName || '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  let name = parts.map((part, index) => {
    if (index === 0 && /[a-z]/.test(part) && /[A-Z]/.test(part)) {
      return part.charAt(0).toLowerCase() + part.slice(1);
    }
    const lower = part.toLowerCase();
    if (index === 0) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }).join('');
  name = name.replace(/[^A-Za-z0-9_]/g, '');
  if (!name || !/^[A-Za-z_]/.test(name)) {
    const rest = name ? name.charAt(0).toUpperCase() + name.slice(1) : '';
    name = `tool${rest}`;
  }
  if (RESERVED.has(name)) name = `${name}Tool`;
  let candidate = name;
  let n = 2;
  while (used.has(candidate)) {
    candidate = `${name}${n}`;
    n += 1;
  }
  used.add(candidate);
  return candidate;
}

function clip(text, max) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function tsType(schema, depth) {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return 'unknown';
  if (
    Array.isArray(schema.enum)
    && schema.enum.length
    && schema.enum.length <= 12
    && schema.enum.every((item) => typeof item === 'string')
  ) {
    return schema.enum.map((item) => JSON.stringify(item)).join(' | ');
  }
  const type = schema.type;
  if (type === 'string') return 'string';
  if (type === 'number' || type === 'integer') return 'number';
  if (type === 'boolean') return 'boolean';
  if (type === 'array') {
    const item = depth > 1 ? 'unknown' : tsType(schema.items, (depth || 0) + 1);
    return item.includes('|') ? `(${item})[]` : `${item}[]`;
  }
  if (type === 'object' || schema.properties) return 'Record<string, unknown>';
  return 'unknown';
}

function fieldsFromSchema(schema) {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return null;
  const properties = schema.properties && typeof schema.properties === 'object' && !Array.isArray(schema.properties)
    ? schema.properties
    : null;
  if (!properties) return [];
  const required = new Set(
    (Array.isArray(schema.required) ? schema.required : []).map((item) => String(item)),
  );
  const fields = [];
  for (const [name, prop] of Object.entries(properties)) {
    if (!name || name.length > 80 || /[\r\n"]/.test(name)) continue;
    const property = prop && typeof prop === 'object' && !Array.isArray(prop) ? prop : {};
    fields.push({
      name,
      required: required.has(name),
      type: tsType(property, 0),
      description: clip(property.description, 240),
    });
    if (fields.length >= MAX_FIELDS) break;
  }
  return fields;
}

function listedTools(server) {
  const raw = Array.isArray(server?.tools) ? server.tools : [];
  const used = new Set();
  const tools = [];
  for (const tool of raw) {
    if (tools.length >= MAX_TOOLS) break;
    const name = clip(typeof tool === 'string' ? tool : tool?.name, 120);
    if (!name) continue;
    if (tools.some((row) => row.name === name)) continue;
    const description = clip(typeof tool === 'object' && tool ? tool.description : '', MAX_TEXT);
    const schema = typeof tool === 'object' && tool ? (tool.inputSchema || tool.input_schema) : null;
    const fields = fieldsFromSchema(schema);
    tools.push({
      name,
      description,
      fields: fields || [],
      hasSchema: fields !== null,
      fn: functionName(name, used),
    });
  }
  return {
    tools,
    truncated: raw.length > tools.length && tools.length >= MAX_TOOLS,
  };
}

function definitionText(tool) {
  const lines = [tool.name];
  if (tool.description) lines.push(tool.description);
  for (const field of tool.fields) {
    const need = field.required ? 'required' : 'optional';
    const desc = field.description ? `: ${field.description}` : '';
    lines.push(`${field.name} (${need}, ${field.type})${desc}`);
  }
  return lines.join('\n');
}

function tokenCount(text) {
  if (!text) return 0;
  return Math.max(1, Math.ceil(String(text).length / 4));
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2) return sorted[mid];
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function buildCodeModeSummary(server) {
  const { tools, truncated } = listedTools(server);
  if (!tools.length) return null;
  const perTool = tools.map((tool) => tokenCount(definitionText(tool)));
  const allTokens = perTool.reduce((sum, count) => sum + count, 0);
  const oneFileTokens = median(perTool);
  const slug = String(server.slug || '').trim();
  return {
    toolCount: tools.length,
    truncated,
    withSchema: tools.filter((tool) => tool.hasSchema).length,
    allTokens,
    oneFileTokens,
    allTokensLabel: formatCount(allTokens),
    oneFileTokensLabel: formatCount(oneFileTokens),
    downloadPath: `/mcp/${encodeURIComponent(slug)}/code-mode.zip`,
  };
}

function jsdoc(text) {
  const clean = clip(text, MAX_TEXT).replace(/\*\//g, '* /');
  return clean ? `/** ${clean} */` : '';
}

function fieldKey(name) {
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) && !RESERVED.has(name)) return name;
  return JSON.stringify(name);
}

function interfaceName(fn) {
  return `${fn.charAt(0).toUpperCase()}${fn.slice(1)}Input`;
}

function renderToolFile(tool) {
  const iface = interfaceName(tool.fn);
  const lines = ['import { callMCPTool } from "../../../client.js";', ''];
  if (tool.hasSchema && tool.fields.length) {
    lines.push(`export interface ${iface} {`);
    for (const field of tool.fields) {
      const doc = jsdoc(field.description);
      if (doc) lines.push(`  ${doc}`);
      lines.push(`  ${fieldKey(field.name)}${field.required ? '' : '?'}: ${field.type};`);
    }
    lines.push('}');
  } else if (tool.hasSchema) {
    lines.push('/** The indexed input schema lists no fields. */');
    lines.push(`export interface ${iface} {}`);
  } else {
    lines.push('/** Input schema was not on the indexed tool. */');
    lines.push(`export interface ${iface} {`);
    lines.push('  [key: string]: unknown;');
    lines.push('}');
  }
  lines.push('');
  const doc = jsdoc(tool.description);
  if (doc) lines.push(doc);
  lines.push(`export async function ${tool.fn}(input: ${iface}): Promise<unknown> {`);
  lines.push(`  return callMCPTool<unknown>(${JSON.stringify(tool.name)}, input);`);
  lines.push('}');
  lines.push('');
  return lines.join('\n');
}

function renderReadme(server, tools, summary) {
  const folder = folderName(server.slug);
  const name = clip(server.name, 160) || folder;
  const page = `https://www.influzer.ai/mcp/${encodeURIComponent(String(server.slug || folder))}`;
  const lines = [
    `# ${name} code-mode files`,
    '',
    `One MCP server from ${page}.`,
    '',
    `Drop this folder at \`servers/${folder}/\` in a client that loads MCP tools as files. Anthropic describes that layout in "Code execution with MCP" (4 November 2025). \`callMCPTool\` comes from your client (\`../../../client.js\`). This download does not include a sandbox or credentials.`,
    '',
    `- Tools in this folder: ${summary.toolCount}`,
    `- Tools with an input schema: ${summary.withSchema}`,
    `- Rough tokens to load every definition: ${summary.allTokensLabel}`,
    `- Rough tokens to open one file (median): ${summary.oneFileTokensLabel}`,
    '',
    'The token count is about 4 characters per token of each tool name, description, and parameters. It is a rough size of the definitions a client would load from this listing.',
    '',
  ];
  if (summary.truncated) {
    lines.push(`This folder includes the first ${MAX_TOOLS} tools on the listing.`, '');
  }
  if (summary.withSchema < summary.toolCount) {
    lines.push(
      'Files without an input schema keep the tool name and description and leave the input open. A live tools/list is the source for fields that are missing here.',
      '',
    );
  }
  lines.push('Handshake the server before you connect it.', '');
  return lines.join('\n');
}

function buildCodeModeFiles(server) {
  const summary = buildCodeModeSummary(server);
  if (!summary) return null;
  const { tools } = listedTools(server);
  const folder = folderName(server.slug);
  const root = `servers/${folder}`;
  const files = tools.map((tool) => ({
    path: `${root}/${tool.fn}.ts`,
    contents: renderToolFile(tool),
  }));
  const exportLines = tools.map((tool) => `export { ${tool.fn} } from "./${tool.fn}.js";`);
  files.push({
    path: `${root}/index.ts`,
    contents: `${exportLines.join('\n')}\n`,
  });
  files.push({
    path: `${root}/README.md`,
    contents: renderReadme(server, tools, summary),
  });
  return { summary, folder, files };
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i];
    for (let bit = 0; bit < 8; bit += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildStoredZip(files, date = new Date()) {
  const year = Math.max(1980, date.getUTCFullYear());
  const dosTime = (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | Math.floor(date.getUTCSeconds() / 2);
  const dosDate = ((year - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate();
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.path, 'utf8');
    const data = Buffer.isBuffer(file.contents) ? file.contents : Buffer.from(String(file.contents), 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + data.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuf, eocd]);
}

function readStoredZip(buffer) {
  let eocd = -1;
  const start = Math.max(0, buffer.length - 22 - 65535);
  for (let i = buffer.length - 22; i >= start; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('zip end missing');
  const count = buffer.readUInt16LE(eocd + 10);
  let cursor = buffer.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n += 1) {
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) throw new Error('central header missing');
    const method = buffer.readUInt16LE(cursor + 10);
    const crc = buffer.readUInt32LE(cursor + 16);
    const size = buffer.readUInt32LE(cursor + 24);
    const nameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localOff = buffer.readUInt32LE(cursor + 42);
    const name = buffer.slice(cursor + 46, cursor + 46 + nameLen).toString('utf8');
    if (method !== 0) throw new Error(`expected stored entry ${name}`);
    const localNameLen = buffer.readUInt16LE(localOff + 26);
    const localExtra = buffer.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + localNameLen + localExtra;
    const data = buffer.slice(dataStart, dataStart + size);
    if (crc32(data) !== crc) throw new Error(`crc mismatch ${name}`);
    entries.push({ path: name, contents: data.toString('utf8') });
    cursor += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function buildCodeModeZip(server) {
  const built = buildCodeModeFiles(server);
  if (!built) return null;
  return {
    ...built,
    filename: `influzer-${built.folder}-code-mode.zip`,
    buffer: buildStoredZip(built.files),
  };
}

module.exports = {
  MAX_TOOLS,
  buildCodeModeSummary,
  buildCodeModeFiles,
  buildCodeModeZip,
  buildStoredZip,
  readStoredZip,
  tokenCount,
};
