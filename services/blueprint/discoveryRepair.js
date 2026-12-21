'use strict';

const { discoverSolutions, failureClass } = require('../playbook/solutionDiscovery');
const { commercialAcceptance } = require('./commercialAcceptance');

function pageByUrl(pages, pattern) {
  return (pages || []).find((page) => pattern.test(page.url || '')) || null;
}

function statusOf(page) {
  if (!page) return 'not retrieved';
  if (page.refresh_failed) return `${failureClass(page)} (${page.refresh_failed})`;
  return `retrieved HTTP ${page.status}`;
}

function orderStatusRepair(pages) {
  const discovery = discoverSolutions({ opportunityId: 'order-status', pages });
  const sidekickHelp = pageByUrl(pages, /productivity-tools\/sidekick/);
  const magicHelp = pageByUrl(pages, /shopify-magic/);
  const sidekickMarketing = pageByUrl(pages, /shopify\.com\/sidekick/);
  const magicMarketing = pageByUrl(pages, /shopify\.com\/magic/);
  const gmail = pageByUrl(pages, /support\.google\.com\/mail/);
  const api = pageByUrl(pages, /admin-rest.*resources\/order/);
  const marketingExcerpt = /commerce-obsessed AI assistant/i.test(sidekickMarketing?.text || '')
    ? 'The retrieved marketing page names Sidekick as "Your commerce-obsessed AI assistant."'
    : 'The retrieved marketing page does not document a drafting procedure.';
  return {
    discovery,
    preferred_target_technology: 'Shopify Sidekick, conditional and not qualified. The existing Shopify order view and Gmail draft remain the documented control path.',
    preferred_target_status: 'promising_conditional',
    conditional_implementation_eligibility: `Sidekick help ${statusOf(sidekickHelp)}. Shopify Magic help ${statusOf(magicHelp)}. ${marketingExcerpt} That sentence does not document order lookup, reply drafting, exclusions, permissions, or price. Gmail Help me write ${statusOf(gmail)}.`,
    model_role: 'No retrieved page documents an AI model drafting an order-status reply. Do not describe the manual Shopify lookup or the manual Gmail draft as that model. Do not send, refund, edit the order, or invent a status.',
    eligibility_test: 'Retrieve an official Sidekick or Shopify Magic help article that states whether the tool can open one named order, read fulfillment status, draft a customer reply, and leave sending, refunds, and order edits to a person. The help URLs returned HTTP 403, so this test is unresolved. A marketing sentence is not a pass.',
    cost_statement: 'No new software purchase is authorized. No Sidekick or Shopify Magic price was on the retrieved pages. Existing published plan references stay unchanged. Capacity figures remain planning assumptions, not cash.',
    measurement: 'On the dry run, count replies a person sent after review, replies stopped because the order did not match, and any attempt to refund, edit an order, or send automatically. Stop if a forbidden action occurs.',
    researched_solution: [
      'Order information: use the documented Shopify admin path, Orders, search the order, and view fulfillment status. Do not edit the order. This is native software, not an AI product.',
      'Correct order: search the order the customer named. If more than one order matches, a person stops. No retrieved page documents an AI matcher.',
      'Sensitive information: the reply may use only the fulfillment status a person has opened. Refunds, order edits, payment details, and automatic sending stay out.',
      'AI-generated response: not qualified. Sidekick and Shopify Magic help pages were blocked, and the marketing pages do not document drafting.',
      'Review and send: a person writes or reviews the Gmail draft and sends it. Automatic send stays off.',
      'Software and permissions: Shopify and Gmail already on the account. No connector, MCP integration, or new purchase. Current plans and role permissions are private account facts and remain unknown.',
    ],
    strategy_comparison: [
      { strategy: 'native existing software', finding: 'The Shopify order view is documented and is the control path. It does not draft a reply.' },
      { strategy: 'existing AI tool', finding: `Sidekick is named on the marketing page. Help pages are ${statusOf(sidekickHelp)} and ${statusOf(magicHelp)}. Not qualified.` },
      { strategy: 'MCP or WebMCP', finding: 'No official MCP page was retrieved. MCP is not recommended.' },
      { strategy: 'supported API', finding: `The Shopify Admin REST order resource was ${statusOf(api)}. It is developer documentation, not the support click path, and it is not the pilot.` },
      { strategy: 'specialist product', finding: 'No specialist order-status product page was retrieved. A new purchase is not recommended.' },
      { strategy: 'standalone assisted workflow', finding: 'A person may draft from the verified fulfillment status only. No standalone AI product was qualified.' },
    ],
  };
}

function shipmentStatusRepair(pages) {
  const discovery = discoverSolutions({ opportunityId: 'shipment-status', pages });
  const api = pageByUrl(pages, /list_shipments/);
  const docsHome = pageByUrl(pages, /docs\.shipstation\.com\/?$/);
  const gmail = (pages || []).find((page) => /support\.google\.com\/mail/.test(page.url || '') && page.opportunity === 'shipment-status')
    || pageByUrl(pages, /support\.google\.com\/mail/);
  const enumText = /pending.*processing.*label_purchased.*cancelled/is.test(api?.text || '')
    ? 'The retrieved API page documents GET /v2/shipments and a shipment_status enum of pending, processing, label_purchased, and cancelled, with API key security.'
    : 'The retrieved API page does not establish a customer tracking status.';
  return {
    discovery,
    preferred_target_technology: 'ShipStation remains the incumbent system on the stack. It is not an evidence-backed coordinator workflow. Gmail remains the documented human send control.',
    preferred_target_status: 'promising_conditional',
    conditional_implementation_eligibility: `${enumText} That page is developer documentation, not a coordinator click path, and the enum is not a customer tracking status such as in transit or delivered. The ShipStation developer home page was ${statusOf(docsHome)} and describes the API, not a lookup screen.`,
    model_role: 'No retrieved page documents an AI model drafting a shipment-status reply. Do not send, change a booking, or invent an ETA. Do not treat the manual Gmail draft as the AI solution.',
    eligibility_test: 'Retrieve an official ShipStation page, other than the blocked help-center articles, that shows where a coordinator reads one shipment and which customer-facing status fields are visible. The v2 shipment_status enum does not pass this test. Help-center pages remain HTTP 403, which is an unavailable page, not confirmed incompatibility.',
    cost_statement: 'Published ShipStation starting prices from the earlier pricing retrieval stay in the commercial table. They are not a recommendation to change plan. The current plan is unknown. No new financial value is claimed.',
    measurement: 'On the dry run, count status replies a person sent after reading a shipment record, replies stopped because the shipment did not match, and any attempt to send automatically or change a booking. Stop if a forbidden action occurs.',
    researched_solution: [
      'Shipment information: the coordinator lookup screen was not retrieved. Do not invent a ShipStation click path.',
      'Correct shipment: no retrieved page documents how a coordinator matches one customer email to one shipment.',
      'AI-generated response: not qualified. The Gmail drafting help URL was not found.',
      'Review and send: Gmail can save a draft. A person reviews it and sends it. Automatic sending and booking changes stay forbidden.',
      'Software and permissions: ShipStation and Gmail are already on the stack. API access is not the coordinator workflow and is not authorized. Current plan, carrier coverage, and permissions remain private account unknowns.',
    ],
    strategy_comparison: [
      { strategy: 'native existing software', finding: 'ShipStation is on the stack. Official help pages are unavailable. No native click path is documented.' },
      { strategy: 'existing AI tool', finding: `Gmail drafting help was ${statusOf(gmail)}. No AI drafting product is qualified.` },
      { strategy: 'MCP or WebMCP', finding: 'No official MCP page was retrieved. MCP is not recommended.' },
      { strategy: 'supported API', finding: `${enumText} It does not qualify the customer workflow.` },
      { strategy: 'specialist product', finding: 'No specialist tracking product was retrieved. A new purchase is not recommended.' },
      { strategy: 'standalone assisted workflow', finding: 'A person may reply only from a shipment status they have already verified. No standalone AI product was qualified, and no dollar value is added for that manual step.' },
    ],
  };
}

function applyDiscoveryRepair(record, repair) {
  const chapterKey = Object.keys(record.playbooks || {}).find((key) => record.playbooks[key]?.solution_architecture);
  const chapter = chapterKey ? record.playbooks[chapterKey] : null;
  const architecture = chapter?.solution_architecture;
  if (!architecture) return record;
  Object.assign(architecture, {
    preferred_target_technology: repair.preferred_target_technology,
    preferred_target_status: repair.preferred_target_status,
    conditional_implementation_eligibility: repair.conditional_implementation_eligibility,
    model_role: repair.model_role,
    eligibility_test: repair.eligibility_test,
    cost_statement: repair.cost_statement,
    measurement: repair.measurement,
    researched_solution: repair.researched_solution,
    strategy_comparison: repair.strategy_comparison,
    production_authorized: false,
    purchase_authorized: false,
    manual_baseline_is_not_the_ai_solution: true,
  });
  if (record.solution_architectures) {
    for (const item of Object.values(record.solution_architectures)) {
      if (item === architecture || item?.opportunity_id === architecture.opportunity_id) Object.assign(item, architecture);
    }
  }
  record.purchase_authorized = false;
  record.commercial_release_approved = false;
  record.commercial_acceptance = commercialAcceptance({
    numeric_score: null,
    floors_passed: false,
  });
  record.evidence_and_unresolved = record.evidence_and_unresolved || { sources: [], unresolved: [] };
  record.evidence_and_unresolved.unresolved = [
    ...(record.evidence_and_unresolved.unresolved || []),
    repair.eligibility_test,
  ];
  record.phase_7d_repair = {
    discovery_continued_after_blocked_page: true,
    ai_solution_qualified: false,
    purchase_authorized: false,
    production_authorized: false,
  };
  return record;
}

module.exports = { applyDiscoveryRepair, orderStatusRepair, shipmentStatusRepair };
