'use strict';

/**
 * Conservative operation map. A tool name is a vendor-declared hint, not proof
 * that a business object is supported. Sales invoices are not supplier bills.
 */
const TOOL_CAPABILITIES = Object.freeze({
  list_invoices: ['retrieve_sales_invoices'],
  create_invoice: ['create_sales_invoice'],
  create_bill: ['create_unpaid_supplier_bill'],
  get_bill: ['retrieve_supplier_bills'],
  search_bills: ['retrieve_supplier_bills'],
  get_attachable: ['read_attachments'],
  search_attachables: ['read_attachments'],
  list_customers: ['retrieve_customers'],
  run_report: ['run_accounting_report'],
  search_messages: ['search_messages'],
  read_thread: ['read_email'],
  send_email: ['send_email'],
  search: ['search'],
  read_file: ['read_files'],
  list_files: ['list_files'],
  list_products: ['list_products'],
  get_order: ['retrieve_orders'],
  update_inventory: ['update_inventory'],
  list_zaps: ['list_automations'],
  run_action: ['run_automation_action'],
  search_contacts: ['search_contacts'],
  create_deal: ['create_crm_deal'],
  list_conversations: ['list_support_conversations'],
  get_conversation: ['read_support_conversation'],
  add_note: ['add_internal_note'],
  search_articles: ['search_help_articles'],
  get_payment: ['retrieve_payments'],
  list_subscriptions: ['retrieve_subscriptions'],
  query_records: ['query_crm_records'],
  create_record: ['create_record'],
  update_record: ['update_record'],
  search_records: ['search_records'],
  get_record: ['read_record'],
  list_profiles: ['list_marketing_profiles'],
  get_campaign: ['read_campaign'],
  list_flows: ['list_marketing_flows'],
  query_metrics: ['query_metrics'],
  search_channels: ['search_chat_channels'],
  read_messages: ['read_chat_messages'],
  send_message: ['send_chat_message'],
  search_repositories: ['search_repositories'],
  get_file_contents: ['read_repository_files'],
  create_issue: ['create_issue'],
  create_page: ['create_page'],
  get_page: ['read_page'],
  list_workflows: ['list_workflows'],
  execute_workflow: ['execute_workflow'],
});

const TEXT_CAPABILITIES = Object.freeze([
  { id: 'retrieve_sales_invoices', patterns: [/\blist invoices\b/i, /\bretrieve invoices\b/i, /\bget invoices\b/i] },
  { id: 'create_sales_invoice', patterns: [/\bcreate invoices?\b/i] },
  { id: 'retrieve_supplier_bills', patterns: [/\b(get_bill|search_bills|list bills)\b/i, /\b(outstanding|vendor|supplier) bills?\b/i] },
  { id: 'create_unpaid_supplier_bill', patterns: [/\bcreate_bill\b(?!_)/i, /\bcreate a new bill\b/i] },
  { id: 'extract_document_data', patterns: [/\bextract(s|ion)? (invoice|receipt|document)/i, /\bocr\b/i] },
  { id: 'read_attachments', patterns: [/\b(get_attachable|search_attachables|read attachments?)\b/i] },
  { id: 'human_approval', patterns: [/\b(human approval|before publish|person (must|should) (review|approve)|draft email without sending)\b/i] },
  { id: 'initiate_payment', patterns: [/\bcreate_bill_payment\b/i, /\b(initiate|make) payments?\b/i] },
  { id: 'update_record', patterns: [/\bupdate_(invoice|bill|record)\b/i, /\bupdate (invoice|bill) (fields|details)\b/i] },
  { id: 'retrieve_orders', patterns: [/\bget_order\b/i, /\bretrieve orders?\b/i] },
  { id: 'draft_email', patterns: [/\bdraft_email\b/i, /\bdraft email\b/i] },
  { id: 'send_email', patterns: [/\bsend_email\b/i] },
  { id: 'search_email', patterns: [/\bsearch_email\b/i] },
  { id: 'search_messages', patterns: [/\bsearch_messages\b/i] },
  { id: 'search_files', patterns: [/\b(search files|search_files)\b/i] },
  { id: 'retrieve_orders', patterns: [/\bget_order\b/i, /\bretrieve orders?\b/i, /\bget orders?\b/i] },
  { id: 'list_products', patterns: [/\blist_products\b/i, /\blist products\b/i] },
  { id: 'read_files', patterns: [/\bread_file\b/i, /\bread files?\b/i, /\bget file contents\b/i] },
  { id: 'list_files', patterns: [/\blist_files\b/i, /\blist files\b/i] },
  { id: 'list_support_conversations', patterns: [/\blist_conversations\b/i, /\blist conversations\b/i] },
  { id: 'search_contacts', patterns: [/\bsearch_contacts\b/i, /\bsearch contacts\b/i] },
  { id: 'search_help_articles', patterns: [/\bsearch_articles\b/i, /\bsearch (help )?articles\b/i] },
  { id: 'read_email', patterns: [/\bread_thread\b/i, /\bread emails?\b/i] },
]);

const CONSEQUENTIAL = Object.freeze(new Set([
  'create_sales_invoice',
  'create_unpaid_supplier_bill',
  'initiate_payment',
  'update_inventory',
  'send_email',
  'send_chat_message',
  'create_crm_deal',
  'create_record',
  'update_record',
  'execute_workflow',
  'run_automation_action',
  'create_issue',
  'create_page',
]));

function capabilitiesForTool(name, listingSlug) {
  const key = String(name || '').trim().toLowerCase();
  const mapped = TOOL_CAPABILITIES[key] ? [...TOOL_CAPABILITIES[key]] : [];
  if (listingSlug === 'google-drive' && key === 'search') return ['search_files'];
  if (listingSlug === 'gmail' && key === 'search_messages') return ['search_email', 'search_messages'];
  if (listingSlug === 'gmail' && key === 'read_thread') return ['read_email'];
  return mapped;
}

function capabilitiesInText(text) {
  const found = [];
  for (const item of TEXT_CAPABILITIES) {
    if (item.patterns.some((pattern) => pattern.test(text || ''))) found.push(item.id);
  }
  return found;
}

function excerptAround(text, pattern, radius = 180) {
  const source = String(text || '');
  const match = source.match(pattern);
  if (!match || match.index == null) return source.slice(0, radius * 2);
  const start = Math.max(0, match.index - radius);
  return source.slice(start, match.index + match[0].length + radius).replace(/\s+/g, ' ').trim();
}

module.exports = {
  TOOL_CAPABILITIES,
  TEXT_CAPABILITIES,
  CONSEQUENTIAL,
  capabilitiesForTool,
  capabilitiesInText,
  excerptAround,
};
