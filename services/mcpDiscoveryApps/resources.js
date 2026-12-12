'use strict';

const fs = require('fs');
const path = require('path');
const {
  RESOURCE_MIME_TYPE,
  WORKBENCH_URI,
  UI_RESOURCE_META,
} = require('./constants');

const HTML_DIR = path.join(__dirname, 'html');

const RESOURCE_CATALOG = [
  {
    uri: WORKBENCH_URI,
    name: 'influzer_discovery_workbench',
    title: 'Influzer MCP Discovery Workbench',
    description:
      'Interactive explorer, detail, compare, config generator, and stack builder for the Influzer MCP directory.',
    mimeType: RESOURCE_MIME_TYPE,
    file: 'workbench.html',
  },
];

function listUiResources() {
  return {
    resources: RESOURCE_CATALOG.map(({ uri, name, title, description, mimeType }) => ({
      uri,
      name,
      title,
      description,
      mimeType,
    })),
  };
}

function readUiResource(uri) {
  const entry = RESOURCE_CATALOG.find((r) => r.uri === uri);
  if (!entry) return null;

  const filePath = path.join(HTML_DIR, entry.file);
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    throw Object.assign(new Error(`UI resource file missing: ${entry.file}`), { code: -32603 });
  }

  return {
    contents: [
      {
        uri: entry.uri,
        mimeType: RESOURCE_MIME_TYPE,
        text,
        _meta: UI_RESOURCE_META,
      },
    ],
  };
}

module.exports = {
  listUiResources,
  readUiResource,
  RESOURCE_CATALOG,
};
