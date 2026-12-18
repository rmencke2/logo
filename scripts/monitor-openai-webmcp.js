'use strict';

/**
 * Compare OpenAI's MCP Extensions spec with the last WebMCP snapshot.
 *
 *   node scripts/monitor-openai-webmcp.js
 *   node scripts/monitor-openai-webmcp.js --apply
 *
 * --apply writes data/openai-webmcp-monitor.json when the observed content
 * changes, and appends alerts to data/openai-webmcp-monitor-events.jsonl.
 * The first run records a baseline and does not emit rollout alerts.
 */

const fs = require('fs');
const path = require('path');
const {
  observeOpenAiWebmcp,
  diffObservations,
  snapshotForDisk,
  snapshotToObservation,
  emitMonitorAlerts,
} = require('../services/webmcp/openaiWebmcpMonitor');

const ROOT = path.join(__dirname, '..');
const SNAPSHOT_PATH = path.join(ROOT, 'data', 'openai-webmcp-monitor.json');
const EVENTS_PATH = path.join(ROOT, 'data', 'openai-webmcp-monitor-events.jsonl');

function readSnapshot() {
  try {
    return JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
  } catch {
    return null;
  }
}

async function main() {
  const apply = process.argv.includes('--apply');
  const previous = readSnapshot();
  const observation = await observeOpenAiWebmcp();
  const alerts = diffObservations(snapshotToObservation(previous), observation);
  const webhookUrl = process.env.WEBMCP_MONITOR_WEBHOOK_URL || process.env.SLACK_WEBHOOK_URL || '';
  if (alerts.length) {
    await emitMonitorAlerts(alerts, observation, { webhookUrl });
  }
  const changed = !previous || previous.content_sha256 !== observation.content_sha256;
  if (apply && changed) {
    fs.writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(snapshotForDisk(observation), null, 2)}\n`);
  }
  if (apply && alerts.length) {
    fs.appendFileSync(EVENTS_PATH, `${JSON.stringify({
      checked_at: new Date().toISOString(),
      alerts,
      content_sha256: observation.content_sha256,
    })}\n`);
  }
  const summary = {
    baseline: !previous,
    changed,
    wrote_snapshot: Boolean(apply && changed),
    alert_count: alerts.length,
    alerts,
    platform_support: observation.platform_support,
    sdk_version: observation.sdk_version,
    docs: observation.docs,
    extensions_index: observation.extensions_index,
    llms_txt: observation.llms_txt,
    webmcp_section_excerpt: String(observation.webmcp_section || '').slice(0, 280),
    changelog_webmcp_excerpt: String(observation.changelog_webmcp || '').slice(0, 280),
  };
  const outDir = process.env.WEBMCP_ARTIFACT_DIR || '/opt/cursor/artifacts';
  try {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'openai-webmcp-monitor.json'), `${JSON.stringify(summary, null, 2)}\n`);
  } catch (error) {
    console.error(`artifact write skipped: ${error.message}`);
  }
  if (!alerts.length) console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error(error && error.stack ? error.stack : error);
  process.exit(1);
});
