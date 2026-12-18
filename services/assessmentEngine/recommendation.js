'use strict';

const { PATHS } = require('./architecture');

function names(values) {
  return (values || []).map((item) => String(item || '').trim()).filter(Boolean);
}

function usablePage(page) {
  return page && page.suitable_for_recommendation === true && page.evidence_status === 'fetched_page' && page.url;
}

function pricingPage(page) {
  const url = String(page?.url || '');
  const name = String(page?.name || '');
  return /\/pricing(?:\/|$|\?)/i.test(url) || /^\s*pricing\b/i.test(name);
}

function roundupPage(page) {
  return /\/(blog|resources|templates|magazine|articles)\//i.test(String(page?.url || ''));
}

function describesWorkflow(page, design) {
  const text = `${page?.name || ''} ${page?.excerpt || ''}`.toLowerCase();
  const title = `${design?.opportunity_id || ''} ${design?.paths?.map((item) => item.reason).join(' ') || ''}`.toLowerCase();
  const needles = [];
  if (/email|draft|gmail/.test(title)) needles.push(/draft|email|inbox|reply|template/);
  if (/bill|receipt|invoice|supplier/.test(title)) needles.push(/bill|receipt|invoice|supplier|ledger/);
  if (/file|document|drive/.test(title)) needles.push(/file|document|folder|drive/);
  if (!needles.length) needles.push(/workflow|process|approve/);
  return needles.some((pattern) => pattern.test(text));
}

function pageMatches(page, label) {
  const needle = String(label || '').toLowerCase().trim();
  if (needle.length < 3) return false;
  const title = String(page.name || '').toLowerCase();
  let host = '';
  try { host = new URL(page.url).hostname.toLowerCase(); } catch { host = ''; }
  const slug = needle.replace(/[^a-z0-9]+/g, '');
  const hostSlug = host.replace(/[^a-z0-9]+/g, '');
  const tokens = needle.split(/[^a-z0-9]+/).filter((word) => word.length >= 3 && word !== 'online');
  const tokenHit = tokens.length > 0 && tokens.every((token) => title.includes(token) || hostSlug.includes(token));
  return title.includes(needle) || tokenHit || (slug.length >= 4 && hostSlug.includes(slug));
}

function retainedPage(pages, retain) {
  return (pages || []).find((page) => names(retain).some((name) => pageMatches(page, name))) || null;
}

function sentenceFor(path, retain, product, evidencePage) {
  const kept = retain.length ? `Keep ${retain.join(', ')}.` : 'Keep the current system of record.';
  if ((path === 'configure_existing' || path === 'native_ai') && evidencePage && !product) {
    return `${kept} Next action: use the capability described on the fetched page "${evidencePage.name}". A person still approves the result. No separate product is selected. That page did not publish a price.`;
  }
  if (path === 'specialized_app' && product) {
    return `${kept} Next action: prepare drafts in ${product.name} and keep a person on the approval step. A fetched page describes the product. Any amount below is a published page price, not a contract.`;
  }
  if (path === 'native_ai') {
    return `${kept} Next action: use a native feature only where a fetched page shows it performs this workflow. A person still approves the result.`;
  }
  if (path === 'nocode' && product) {
    return `${kept} Next action: try ${product.name} only for the draft step, and only if a published price fits the stated budget. Sending and posting stay manual.`;
  }
  if (path === 'mcp_agent') {
    return `${kept} Next action: do not start with an agent connection. An owner has to review scopes first, and this team has no engineer.`;
  }
  if (path === 'custom') {
    return `${kept} Next action: do not commission custom software for this workflow.`;
  }
  return `${kept} Next action: configure the current software. No new product is selected.`;
}

function reconcileRecommendation(design, proposal, evidence, retainNames) {
  const stackRetain = names(proposal?.retain).length ? names(proposal.retain) : names(retainNames);
  const pages = (evidence?.pages || []).filter(usablePage);
  const capabilityPages = pages.filter((page) => !pricingPage(page) && !roundupPage(page) && describesWorkflow(page, design));
  const requested = names(proposal?.consider || proposal?.new_software);
  const matched = [];
  for (const label of requested) {
    const page = capabilityPages.find((item) => pageMatches(item, label));
    if (page) matched.push({ name: label, url: page.url, published_price: page.published_price || null });
  }
  const requestedPath = PATHS.includes(proposal?.path) ? proposal.path : null;
  const record = {
    opportunity_id: design?.opportunity_id || proposal?.opportunity_id || null,
    path: design?.recommended || 'configure_existing',
    retain: stackRetain,
    new_software: [],
    alternatives: (design?.alternatives || []).map((item) => item.name).filter(Boolean),
    verified_capabilities: pages.map((page) => ({ name: page.name, url: page.url })),
    conditions: [],
    reasons: [design?.paths?.find((item) => item.id === design.recommended)?.reason].filter(Boolean),
    confidence: 'design_default',
    unresolved: [],
    proposal_status: proposal ? 'rejected' : 'not_proposed',
    proposal_reason: proposal ? 'The proposal did not cite a fetched page for a named product.' : null,
    next_action: '',
  };
  const product = matched[0] || null;
  const evidenceSupportsChange = requestedPath && requestedPath !== 'configure_existing' && product;
  if (evidenceSupportsChange) {
    record.path = requestedPath;
    record.new_software = matched.slice(0, 2);
    record.proposal_status = 'accepted';
    record.proposal_reason = 'A fetched page names the product and describes the workflow.';
    record.confidence = 'fetched_page';
    record.conditions.push('Confirm the current plan, the published price, and that a person still approves every result.');
    record.reasons.push(record.proposal_reason);
  } else if (proposal && requestedPath === 'configure_existing') {
    record.proposal_status = 'accepted';
    record.proposal_reason = 'The proposal keeps the current software.';
    record.confidence = 'agreed';
  } else if (proposal && requested.some((label) => pages.some((page) => pricingPage(page) && pageMatches(page, label)))) {
    record.unresolved.push('A pricing page names a product, but no capability page shows that it performs this workflow.');
  } else if (proposal) {
    record.unresolved.push('A named product was not supported by a fetched page, so the current-software path stands.');
  }
  if (!product && (record.path === 'specialized_app' || record.path === 'nocode')) {
    record.path = 'configure_existing';
    record.new_software = [];
    record.unresolved.push('No capability page supports a new product, so the current-software path stands.');
  }
  if (!record.retain.length) record.unresolved.push('Name the software that stays in place.');
  const evidencePage = retainedPage(pages, record.retain);
  if (evidencePage && record.path === 'configure_existing') {
    record.confidence = 'fetched_page';
    record.reasons.push(`A fetched page describes this workflow in ${record.retain.find((name) => pageMatches(evidencePage, name)) || 'the current software'}.`);
  }
  record.next_action = sentenceFor(record.path, record.retain, record.new_software[0], evidencePage);
  return record;
}

function alignNarrative(prose, records) {
  const text = { ...(prose || {}) };
  const actions = (records || []).map((record) => record.next_action).filter(Boolean);
  const pilots = (records || []).some((record) => (record.new_software || []).length);
  if (pilots) {
    for (const key of ['executive', 'workflow', 'playbook', 'security', 'technology']) {
      if (typeof text[key] === 'string') {
        text[key] = text[key].replace(/no new system is required[^.]*\./gi, actions[0] || '');
      }
    }
  }
  if (actions.length) {
    const block = actions.join('\n\n');
    const rest = typeof text.technology === 'string' ? text.technology.trim() : '';
    text.technology = rest.includes(actions[0]) ? rest : `${block}\n\n${rest}`.trim();
  }
  return text;
}

function narrativeConflicts(markdown, records) {
  const body = String(markdown || '');
  const failures = [];
  for (const record of records || []) {
    if (record.next_action && !body.includes(record.next_action)) {
      failures.push({ code: 'recommendation_missing', detail: record.opportunity_id });
    }
    if ((record.new_software || []).length && /no new system is required/i.test(body)) {
      failures.push({ code: 'recommendation_conflict', detail: record.opportunity_id });
    }
  }
  return failures;
}

module.exports = { reconcileRecommendation, alignNarrative, narrativeConflicts };
