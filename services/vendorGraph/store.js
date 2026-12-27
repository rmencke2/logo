'use strict';

/** The graph on disk: valid JSON with one vendor per line, so a daily change is a small diff. */

const fs = require('fs');
const path = require('path');

const DATA = path.join(__dirname, '..', '..', 'data');
const GRAPH_PATH = path.join(DATA, 'vendor-graph.json');
const REVIEW_PATH = path.join(DATA, 'vendor-graph-review.json');
const RULES_PATH = path.join(DATA, 'vendor-overrides.json');
const CAPABILITIES_PATH = path.join(DATA, 'capabilities.json');

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const readRules = () => readJson(RULES_PATH);
const readCapabilities = () => readJson(CAPABILITIES_PATH).capabilities;

/** @returns the graph, or an empty one when there is no usable file */
function readGraph() {
  const empty = { vendors: [], unlinked: [], stats: null };
  if (!fs.existsSync(GRAPH_PATH)) return empty;
  try {
    const file = readJson(GRAPH_PATH);
    if (Array.isArray(file.vendors) && Array.isArray(file.unlinked)) return file;
    console.error('Vendor graph: the file has another shape');
  } catch (err) {
    console.error('Vendor graph: file unreadable:', err.message);
  }
  return empty;
}

const lines = (rows) => (rows.length ? `[\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]` : '[]');

function serializeGraph({ vendors, unlinked, stats }) {
  return `{"version":1,"stats":${JSON.stringify(stats)},"vendors":${lines(vendors)},"unlinked":${lines(unlinked)}}\n`;
}

function serializeReview({ review }) {
  return `{"_note":"Possible links that need a person. Decide in vendor-overrides.json.","review":${lines(review)}}\n`;
}

/** Replaces the file in one step, so a reader never sees half of it. */
function writeFile(file, text) {
  const temporary = `${file}.tmp`;
  fs.writeFileSync(temporary, text);
  fs.renameSync(temporary, file);
}

module.exports = { GRAPH_PATH, REVIEW_PATH, readJson, readGraph, readRules, readCapabilities, serializeGraph, serializeReview, writeFile };
