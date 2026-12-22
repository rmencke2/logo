'use strict';

const { PATHS } = require('./architecture');
const { capabilitiesInText } = require('../intelligence/capabilities');

function names(values) {
  return (values || []).map((item) => String(item || '').trim()).filter(Boolean);
}

function usablePage(page) {
  return page && page.suitable_for_recommendation === true && page.evidence_status === 'fetched_page' && page.url;
}

function unrelatedHost(page) {
  let host = '';
  try { host = new URL(page?.url || '').hostname.toLowerCase().replace(/^www\./, ''); } catch { return true; }
  return /(^|\.)(cnn\.com|yahoo\.com|bing\.com|duckduckgo\.com|win-rar\.com|invoice-generator\.com|invoicehome\.com|x\.com|twitter\.com)$/.test(host)
    || host === 'google.com'
    || host.startsWith('search.');
}

const CAPABILITY_EVIDENCE = {
  extract_document_data: /extract|ocr|upload .{0,40}(invoice|receipt|bill|document)|capture .{0,40}(invoice|receipt|document)|purchase invoices?/i,
  create_unpaid_supplier_bill: /unpaid (supplier )?bill|create (a )?(new )?bill|create_bill|publish (it|the invoice|an invoice)|review the invoice and publish/i,
  search_email: /search(_| )?(email|mail|inbox)|find .{0,20}(email|message)/i,
  list_files: /list(_| )?files|folder upload|file upload/i,
  retrieve_orders: /retrieve orders?|get_order|order status|look up (an )?order/i,
  query_crm_records: /query crm|crm records?|deal|contact record/i,
};

function pageSupportsRequiredCapabilities(page, design) {
  const required = (design?.mandatory_capabilities || design?.required_capabilities || []).filter((cap) => cap && cap !== 'human_approval');
  if (!required.length) return true;
  const text = `${page?.name || ''} ${page?.excerpt || ''}`;
  const found = capabilitiesInText(text);
  return required.some((cap) => found.includes(cap) || (CAPABILITY_EVIDENCE[cap] && CAPABILITY_EVIDENCE[cap].test(text)));
}

function pageEligible(page, design) {
  if (!usablePage(page) || pricingPage(page) || roundupPage(page) || accountGate(page) || unrelatedHost(page)) return false;
  if (!describesWorkflow(page, design)) return false;
  if (!pageSupportsRequiredCapabilities(page, design)) return false;
  return true;
}

function pageSupportsLabels(page, labels, design) {
  if (!pageEligible(page, design)) return false;
  return names(labels).some((label) => pageMatches(page, label) || hostMatches(page, label));
}

function pageSupportsRetain(page, retain, design) {
  if (!pageEligible(page, design)) return false;
  return names(retain).some((label) => officialRetainHost(page, label));
}

function productNameFromPage(page) {
  let host = '';
  try { host = new URL(page?.url || '').hostname.toLowerCase().replace(/^www\./, ''); } catch { host = ''; }
  const bare = host.replace(/^(help|support|docs)\./, '');
  const base = bare.split('.')[0] || '';
  const titled = String(page?.name || '').match(new RegExp(base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
  if (titled) return titled[0];
  if (base.length >= 3) return base.charAt(0).toUpperCase() + base.slice(1);
  return String(page?.name || '').split('|')[0].trim() || host;
}

function registrableLabel(page) {
  let host = '';
  try { host = new URL(page?.url || '').hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; }
  const parts = host.split('.').filter(Boolean);
  if (parts.length >= 2) return parts[parts.length - 2];
  return parts[0] || '';
}

function officialRetainHost(page, label) {
  let host = '';
  try { host = new URL(page?.url || '').hostname.toLowerCase().replace(/^www\./, ''); } catch { return false; }
  const tokens = String(label || '').toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length >= 4 && word !== 'online');
  if (tokens.some((token) => (DOC_HOSTS[token] || []).some((domain) => host === domain || host.endsWith(`.${domain}`)))) return true;
  const registrable = registrableLabel(page);
  const slug = String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  return Boolean(registrable) && (registrable === slug || tokens.includes(registrable));
}

const PRODUCT_HOSTS = {
  spark: ['sparkmailapp.com'],
};

function officialProductHost(page, label) {
  if (officialRetainHost(page, label)) return true;
  let host = '';
  try { host = new URL(page?.url || '').hostname.toLowerCase().replace(/^www\./, ''); } catch { return false; }
  const tokens = String(label || '').toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length >= 4 && word !== 'online');
  if (tokens.some((token) => (PRODUCT_HOSTS[token] || []).some((domain) => host === domain || host.endsWith(`.${domain}`)))) return true;
  const registrable = registrableLabel(page);
  const slug = String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  return Boolean(registrable) && (registrable === slug || tokens.includes(registrable));
}

function officialForLabel(page, label) {
  const product = String(label || '').trim();
  if (product.length < 3) return false;
  if (!(pageMatches(page, product) || hostMatches(page, product))) return false;
  return officialProductHost(page, product);
}

function specialistPages(pages, retain, design) {
  const known = names([
    ...(design?.alternatives || []).map((item) => item.name || item),
    ...(design?.candidate_names || []),
  ]);
  return (pages || []).filter((page) => {
    if (!pageEligible(page, design) || names(retain).some((label) => officialRetainHost(page, label))) return false;
    return known.some((label) => officialForLabel(page, label));
  });
}

function publishedPriceFor(pages, name) {
  const page = (pages || []).find((item) => pricingPage(item) && (pageMatches(item, name) || hostMatches(item, name)) && item.published_price);
  return page?.published_price || null;
}

function capabilityCoverage(page, design) {
  const required = (design?.mandatory_capabilities || design?.required_capabilities || []).filter((cap) => cap && cap !== 'human_approval');
  const text = `${page?.name || ''} ${page?.excerpt || ''}`;
  const found = capabilitiesInText(text);
  return required.filter((cap) => found.includes(cap) || (CAPABILITY_EVIDENCE[cap] && CAPABILITY_EVIDENCE[cap].test(text))).length;
}

function pricingPage(page) {
  const url = String(page?.url || '');
  const name = String(page?.name || '');
  return /\/pricing(?:\/|$|\?)/i.test(url) || /^\s*pricing\b/i.test(name);
}

function helpHost(page) {
  let host = '';
  try { host = new URL(page?.url || '').hostname.toLowerCase(); } catch { return false; }
  return host.startsWith('help.') || host.startsWith('support.') || host.includes('.help.');
}

function roundupPage(page) {
  const url = String(page?.url || '');
  if (/\/(blog|templates|magazine|legal)\//i.test(url)) return true;
  if (/report-an-issue|\/apps\.shopify\.com\//i.test(url)) return true;
  if (/\/resources\//i.test(url) && !helpHost(page)) return true;
  // Vendor help centers often publish capability articles under /articles/.
  if (/\/articles\//i.test(url) && !helpHost(page)) return true;
  return false;
}

function accountGate(page) {
  const blob = `${page?.url || ''} ${page?.name || ''}`.toLowerCase();
  return /accounts\.|sign-?in|log-?in|\/login\b|dictionary/.test(blob);
}

function describesWorkflow(page, design) {
  const text = `${page?.name || ''} ${page?.excerpt || ''}`.toLowerCase();
  const title = `${design?.opportunity_id || ''} ${design?.paths?.map((item) => item.reason).join(' ') || ''}`.toLowerCase();
  const needles = [];
  if (/email|draft|gmail/.test(title)) needles.push(/draft|email|inbox|reply|template/);
  if (/bill|receipt|invoice|supplier/.test(title)) needles.push(/bill|receipt|invoice|supplier|ledger/);
  if (/file|document|drive/.test(title)) needles.push(/file|document|folder|drive/);
  if (/order|status|shopify|ticket/.test(title)) needles.push(/order status|fulfill|fulfil|track(?:ing)? (?:an )?order|look up (?:an )?order/);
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

const DOC_HOSTS = {
  quickbooks: ['intuit.com'],
  gmail: ['google.com'],
  google: ['google.com'],
};

function hostMatches(page, label) {
  let host = '';
  try { host = new URL(page.url).hostname.toLowerCase().replace(/^www\./, ''); } catch { return false; }
  const tokens = String(label || '').toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length >= 4 && word !== 'online');
  if (tokens.some((token) => host.includes(token))) return true;
  return tokens.some((token) => (DOC_HOSTS[token] || []).some((domain) => host === domain || host.endsWith(`.${domain}`)));
}

function retainedPage(pages, retain, design) {
  const usable = (pages || []).filter((page) => usablePage(page) && !pricingPage(page) && !roundupPage(page));
  const official = usable.filter((page) => !accountGate(page) && names(retain).some((name) => officialRetainHost(page, name)));
  return official.find((page) => describesWorkflow(page, design)) || null;
}

function sentenceFor(path, retain, product, evidencePage, profile) {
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
    const staffing = profile?.technical === 'none'
      ? 'this team has no engineer'
      : 'An owner still has to review scopes and confirm who can operate the connection';
    return `${kept} Next action: do not start with an agent connection. ${staffing}.`;
  }
  if (path === 'conditional_verify') {
    return `${kept} Next action: do not configure or connect software for this workflow yet. Verify the unresolved mandatory capabilities on an official product page before any implementation. Keep the current manual process and a person on every approval.`;
  }
  if (path === 'conditional_pilot' && product) {
    return `${kept} Next action: a conditional pilot of ${product.name} is allowed only after an official page verifies the unresolved mandatory capabilities. Do not buy, connect, or treat this as an unconditional implementation. A person still approves every result.`;
  }
  if (path === 'custom') {
    return `${kept} Next action: do not commission custom software for this workflow.`;
  }
  return `${kept} Next action: configure the current software. No new product is selected.`;
}

function comparisonFor(record, profile) {
  const technical = String(profile?.technical || 'unknown');
  const specialist = (record.new_software || []).length > 0;
  return [
    {
      id: 'configure_existing',
      stance: record.path === 'configure_existing' || record.path === 'native_ai' ? 'selected' : 'alternative',
      reason: record.path === 'conditional_verify'
        ? 'Current software stays in place until an official page verifies the unresolved mandatory capabilities.'
        : 'Use the software the customer already runs when a fetched page describes the workflow.',
    },
    {
      id: 'specialized_app',
      stance: record.path === 'specialized_app' && specialist ? 'selected' : ((record.specialist_candidates || []).length ? 'alternative' : 'not_selected'),
      reason: specialist
        ? 'An official page, not a pricing page or a blog, describes this product doing the workflow. The pilot stays conditional until every mandatory capability is verified.'
        : ((record.specialist_candidates || []).length
          ? 'An official specialist page describes part of this workflow. It is not an unconditional purchase.'
          : 'No official specialist page in the supplied evidence describes this workflow.'),
    },
    {
      id: 'nocode',
      stance: record.path === 'nocode' ? 'selected' : 'not_selected',
      reason: 'A general automation tool needs a published price inside the stated budget and a page that shows the workflow.',
    },
    {
      id: 'mcp_agent',
      stance: 'not_selected',
      reason: technical === 'none'
        ? 'This team has no engineer, so an agent connection is not the starting point.'
        : 'An agent connection stays unselected until a fetched page documents the scopes and a person can review them.',
    },
    {
      id: 'manual',
      stance: 'oversight',
      reason: 'A person still approves every post, send, or refund.',
    },
  ];
}

function reconcileRecommendation(design, proposal, evidence, retainNames, profile) {
  const stackRetain = names(proposal?.retain).length ? names(proposal.retain) : names(retainNames);
  const pages = (evidence?.pages || []).filter(usablePage);
  const requested = names(proposal?.consider || proposal?.new_software);
  const retainPages = pages.filter((page) => pageSupportsRetain(page, stackRetain, design));
  const requestedPages = pages.filter((page) => pageEligible(page, design) && requested.some((label) => officialForLabel(page, label)));
  const specialists = specialistPages(pages, stackRetain, design)
    .slice()
    .sort((left, right) => capabilityCoverage(right, design) - capabilityCoverage(left, design) || String(left.url).localeCompare(String(right.url)));
  const capabilityPages = [...retainPages, ...requestedPages, ...specialists.filter((page) => !retainPages.includes(page) && !requestedPages.includes(page))];
  const matched = [];
  for (const label of requested) {
    const page = requestedPages.find((item) => pageMatches(item, label) || hostMatches(item, label));
    if (page) matched.push({ name: label, url: page.url, published_price: page.published_price || publishedPriceFor(evidence?.pages, label) });
  }
  const requestedPath = PATHS.includes(proposal?.path) ? proposal.path : null;
  const record = {
    opportunity_id: design?.opportunity_id || proposal?.opportunity_id || null,
    path: design?.recommended === 'mcp_agent' ? 'configure_existing' : (design?.recommended || 'configure_existing'),
    retain: stackRetain,
    new_software: [],
    alternatives: (design?.alternatives || []).map((item) => item.name).filter(Boolean),
    mandatory_capabilities: design?.mandatory_capabilities || design?.required_capabilities || [],
    verified_capabilities: capabilityPages.map((page) => ({ name: page.name, url: page.url })),
    specialist_candidates: specialists.map((page) => ({
      name: productNameFromPage(page),
      url: page.url,
      published_price: publishedPriceFor(evidence?.pages, productNameFromPage(page)),
    })),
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
  const evidencePage = retainedPage(pages, record.retain, design);
  if (evidencePage && record.path === 'configure_existing') {
    record.confidence = 'fetched_page';
    record.reasons.push(`A fetched page describes this workflow in ${record.retain.find((name) => pageMatches(evidencePage, name)) || 'the current software'}.`);
  }
  if (design?.recommended === 'mcp_agent') {
    record.unresolved.push('An agent connection stays unselected until scopes are documented and an owner can review them.');
  }
  return explainRecommendation(record, profile, evidencePage);
}

function explainRecommendation(record, profile, evidencePage) {
  record.comparison = comparisonFor(record, profile);
  const page = evidencePage || (record.evidence || []).find((item) => item.url && !/\/(blog|resources|templates|magazine|articles|pricing)\//i.test(item.url)) || null;
  const rejected = record.comparison.filter((item) => item.stance === 'not_selected').map((item) => item.reason);
  if (record.conditional && (record.mandatory_gaps || []).length) {
    const product = (record.new_software || [])[0] || null;
    if (product && (record.path === 'specialized_app' || record.path === 'nocode')) {
      record.next_action = `${sentenceFor('conditional_pilot', record.retain, product, null, profile)} Unresolved mandatory capabilities: ${record.mandatory_gaps.join(', ')}. Verify each one on an official product page before any purchase or connection. Why not the other paths: ${rejected.join(' ')}`;
      return record;
    }
    record.path = 'conditional_verify';
    record.new_software = [];
    record.next_action = `${sentenceFor('conditional_verify', record.retain, null, null, profile)} Unresolved mandatory capabilities: ${record.mandatory_gaps.join(', ')}. Why not the other paths: ${rejected.join(' ')}`;
    return record;
  }
  record.next_action = `${sentenceFor(record.path, record.retain, record.new_software[0], page, profile)} Why not the other paths: ${rejected.join(' ')}`;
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

module.exports = { reconcileRecommendation, alignNarrative, narrativeConflicts, comparisonFor, explainRecommendation, pageSupportsLabels, unrelatedHost, productNameFromPage };
