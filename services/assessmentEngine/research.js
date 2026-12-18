'use strict';

const { claimsFor, isFresh, serverBySlug, searchDirectory, businessCatalogEntry } = require('./catalog');

const READ_TOOLS = new Set([
  'search', 'read_file', 'list_files', 'run_report', 'get_file_contents',
  'search_messages', 'read_thread', 'list_invoices', 'list_customers',
  'get_order', 'list_products', 'search_articles', 'get_page', 'list_issues',
  'list_commits', 'search_repositories', 'get_conversation', 'list_conversations',
  'search_contacts', 'list_workflows', 'get_execution', 'list_profiles',
  'get_campaign', 'list_flows', 'query_metrics', 'list_zaps',
]);

function researchOpportunity(profile, opportunity, options = {}) {
  if (options.before) options.before();
  const slugs = new Set();
  for (const slug of opportunity.systems) {
    if (profile.stack.some((item) => item.slug === slug)) slugs.add(slug);
  }
  for (const slug of opportunity.alternatives) slugs.add(slug);
  const vendors = [...slugs].map((slug) => vendorRecord(slug, profile)).filter(Boolean);
  const known = new Set(vendors.map((item) => item.slug));
  const also = [];
  for (const term of opportunity.search_terms) {
    for (const hit of searchDirectory(term)) {
      if (known.has(hit.slug) || also.some((item) => item.slug === hit.slug)) continue;
      if (claimsFor(hit.slug).some((claim) => claim.state === 'verified_documentation' && isFresh(claim))) continue;
      also.push({
        slug: hit.slug,
        name: hit.name,
        state: 'unknown',
        untrusted_text: hit.description,
        reason: 'Directory listing only. No fetched page is stored for this server, so it is not a recommendation.',
      });
      if (also.length >= 2) break;
    }
    if (also.length >= 2) break;
  }
  const tools = vendors.flatMap((vendor) => vendor.tools.map((tool) => ({ ...tool, slug: vendor.slug })));
  return {
    opportunity_id: opportunity.id,
    vendors,
    also_listed: also,
    tool_policy: toolPolicy(tools, profile),
    validation: validationSteps(vendors),
  };
}

function vendorRecord(slug, profile) {
  const server = serverBySlug(slug);
  const claims = claimsFor(slug).map((claim) => ({
    ...claim,
    fresh: isFresh(claim),
    state: isFresh(claim) ? claim.state : 'unknown',
  }));
  if (!server && !claims.length) return null;
  const verified = claims.find((claim) => claim.state === 'verified_documentation');
  const region = regionStatus(verified, profile);
  return {
    slug,
    name: server?.name || slug,
    in_stack: profile.stack.some((item) => item.slug === slug),
    docs_url: verified?.url || server?.docs_url || null,
    tools: server?.tools || [],
    claims,
    price: null,
    price_status: 'unknown',
    business_catalog: businessCatalogEntry(slug),
    region,
    auth: verified?.auth || null,
    untrusted_text: server?.description || '',
    limitations: claims.flatMap((claim) => claim.limitations || []),
  };
}

function regionStatus(claim, profile) {
  if (!profile.residency_required) {
    return { required: null, status: claim?.region ? 'vendor_reported' : 'not_required', detail: claim?.region || null, clears: true };
  }
  const detail = claim?.region || null;
  if (!detail) {
    return { required: profile.residency_required, status: 'unknown', detail: null, clears: false };
  }
  const required = profile.residency_required.toUpperCase();
  if (required === 'AU' && /AU/i.test(detail) && /not yet supported|not supported/i.test(detail)) {
    return { required, status: 'contradicted', detail, clears: false };
  }
  if (required === 'EU' && /EU/i.test(detail)) {
    return {
      required,
      status: 'vendor_reported',
      detail: `${detail} An endpoint in the region does not prove every subprocess, model, backup, and log stays there.`,
      clears: false,
    };
  }
  return { required, status: 'unknown', detail, clears: false };
}

function toolPolicy(tools, profile) {
  const allow = [];
  const deny = [];
  const unconfirmed = [];
  const paymentLocked = profile.forbidden.includes('payment_data');
  for (const tool of tools) {
    const name = tool.name;
    const reason = denyReason(name, profile.forbidden, tool.slug, paymentLocked);
    if (reason) deny.push({ slug: tool.slug, name, reason });
    else if (READ_TOOLS.has(name)) allow.push({ slug: tool.slug, name, state: 'vendor_reported' });
    else unconfirmed.push({ slug: tool.slug, name, reason: 'The tool is stored, and neither a read nor a denied write is confirmed.' });
  }
  return { allow, deny, unconfirmed };
}

function denyReason(name, forbidden, slug, paymentLocked) {
  const lower = name.toLowerCase();
  if (paymentLocked && slug === 'stripe') return 'Payment data is forbidden in prompts, and the Stripe payload is not confirmed.';
  if (/send|delete|refund|transfer/.test(lower)) return 'The tool name can send, delete, refund, or transfer.';
  if (/^create_|^update_|execute_|run_action|add_note|connector/.test(lower)) return 'The tool name can write, run a workflow, or connect an account whose write scope is unknown.';
  if (forbidden.includes('auto_post_ledger') && /invoice|journal|bill/.test(lower) && !lower.startsWith('list_')) {
    return 'Ledger posting is reserved for a person.';
  }
  if (forbidden.includes('auto_send') && lower.includes('draft') && lower.includes('send')) return 'Sending is reserved for a person.';
  return null;
}

function validationSteps(vendors) {
  return vendors
    .filter((vendor) => vendor.price == null)
    .map((vendor) => `Open the pricing page for ${vendor.name}, and record the amount, the unit, and the date. This assessment has no verified amount.`);
}

module.exports = { researchOpportunity, toolPolicy, READ_TOOLS };
