'use strict';

const fs = require('fs');
const path = require('path');
const { northline } = require('../services/assessmentEngine/fixtures');
const { composeBlueprint } = require('../services/blueprint/compose');
const { renderMarkdown, renderHtml } = require('../services/blueprint/render');
const { toolkit } = require('../services/blueprint/toolkit');
const { writeBlueprint } = require('../services/blueprint/generate');
const { applyDiscoveryRepair, orderStatusRepair, shipmentStatusRepair } = require('../services/blueprint/discoveryRepair');
const { persistRecord } = require('../services/intelligence/store');

const root = path.join(__dirname, '..');
const retrieval = JSON.parse(fs.readFileSync(path.join(root, 'docs/assessment/phase-7d/retrieval/fallback-pages.json'), 'utf8'));
const intelligenceDir = path.join(root, 'docs/assessment/phase-7d/intelligence');

function excerpt(page, pattern) {
  const text = String(page?.text || '').replace(/\s+/g, ' ');
  const match = text.match(pattern);
  return (match ? match[0] : text).slice(0, 280);
}

function claim({ id, subjectId, kind, text, status, page, method }) {
  return {
    id,
    subject_type: 'vendor_documentation',
    subject_id: subjectId,
    kind,
    text,
    verification_status: status,
    source_url: page?.url || null,
    retrieved_at: page?.retrieved_at || retrieval.retrieved_at,
    verification_method: method,
    excerpt: page?.text ? excerpt(page, /Sidekick[^.]{0,80}|shipment_status[^.]{0,160}|GET \/v2\/shipments[^.]{0,80}/i) : null,
  };
}

function storeFindings(pages) {
  const sidekick = pages.find((page) => /shopify\.com\/sidekick/.test(page.url || ''));
  const shipments = pages.find((page) => /list_shipments/.test(page.url || ''));
  const blocked = pages.filter((page) => page.refresh_failed);
  const records = [];
  if (sidekick?.text) {
    records.push(persistRecord({
      subject_type: 'vendor_documentation',
      subject_id: 'shopify-sidekick-order-status',
      listing_slug: 'shopify-sidekick',
      claims: [claim({
        id: 'sidekick-marketing-name',
        subjectId: 'shopify-sidekick-order-status',
        kind: 'identity',
        status: 'vendor_declared',
        method: 'official_marketing_page',
        page: sidekick,
        text: 'The Shopify marketing page names Sidekick as a commerce AI assistant. The retrieved text does not document order lookup, customer-reply drafting, exclusions, permissions, or price.',
      })],
    }, { dir: intelligenceDir }));
  }
  if (shipments?.text) {
    records.push(persistRecord({
      subject_type: 'vendor_documentation',
      subject_id: 'shipstation-v2-list-shipments',
      listing_slug: 'shipstation',
      claims: [claim({
        id: 'shipstation-v2-status-enum',
        subjectId: 'shipstation-v2-list-shipments',
        kind: 'limitation',
        status: 'documentation_supported',
        method: 'official_developer_documentation',
        page: shipments,
        text: 'GET /v2/shipments documents shipment_status values pending, processing, label_purchased, and cancelled. This is developer API documentation, not a coordinator click path, and it does not document customer tracking statuses.',
      })],
    }, { dir: intelligenceDir }));
  }
  if (blocked.length) {
    records.push(persistRecord({
      subject_type: 'vendor_documentation',
      subject_id: 'phase-7d-blocked-pages',
      listing_slug: 'phase-7d-retrieval',
      claims: blocked.map((page) => ({
        id: `blocked-${Buffer.from(page.url).toString('hex').slice(0, 16)}`,
        subject_type: 'vendor_documentation',
        subject_id: 'phase-7d-blocked-pages',
        kind: 'limitation',
        text: `${page.url} was ${page.classification || 'unavailable'} (${page.refresh_failed}). No capability is inferred.`,
        verification_status: 'unverified',
        source_url: page.url,
        retrieved_at: retrieval.retrieved_at,
      })),
    }, { dir: intelligenceDir }));
  }
  return records.map((record) => record.id);
}

function writeRepaired(profile, repair, outDir) {
  const started = Date.now();
  const record = applyDiscoveryRepair(composeBlueprint({ profile }), repair);
  const markdown = renderMarkdown(record);
  const html = renderHtml(record);
  const assets = toolkit(record);
  const result = writeBlueprint(outDir, {
    record,
    markdown,
    html,
    toolkit: assets,
    salesEvidence: { pages: retrieval.pages, pages_fetched: retrieval.pages.length, retrieval_cost_usd: 0, historical: true },
    manifest: {
      schema_version: record.schema_version,
      company_name: record.company_name,
      phase: '7d',
      purchase_authorized: false,
      commercial_release_approved: false,
      commercial_ready: false,
      cost_usd: 0,
      historical_reused_cost_usd: profile.id === 'redcedar-freight' ? 0.3099 : 0,
      retrieval_cost_usd: 0,
      latency_ms: Date.now() - started,
      pages_fetched: retrieval.pages.length,
      model_called: false,
      ai_solution_qualified: false,
    },
  });
  return { pdf: result.pdf, latency_ms: Date.now() - started };
}

function main() {
  const pages = retrieval.pages;
  const ids = storeFindings(pages);
  const redcedar = JSON.parse(fs.readFileSync(path.join(root, 'docs/assessment/phase-7c/unseen-benchmark/PROFILE.json'), 'utf8'));
  const northlineOut = writeRepaired(northline, orderStatusRepair(pages), path.join(root, 'docs/assessment/phase-7d/northline-goods-blueprint'));
  const redcedarOut = writeRepaired(redcedar, shipmentStatusRepair(pages), path.join(root, 'docs/assessment/phase-7d/redcedar-freight-blueprint'));
  fs.writeFileSync(path.join(root, 'docs/assessment/phase-7d/repair-manifest.json'), JSON.stringify({
    model_cost_usd: 0,
    retrieval_cost_usd: 0,
    page_requests: pages.length,
    intelligence_records: ids,
    northline: northlineOut,
    redcedar: redcedarOut,
    frozen_packets_unchanged: [
      'docs/assessment/phase-7b/fieldnote-blueprint',
      'docs/assessment/phase-7c/harbor-ledger-blueprint',
    ],
  }, null, 2));
  console.log(JSON.stringify({ intelligence_records: ids, northline: northlineOut, redcedar: redcedarOut }));
}

main();
