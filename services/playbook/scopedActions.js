'use strict';

// Names only the actions this customer forbade, so one company's rules never reach another company's report.
const ACTIONS = Object.freeze({
  auto_send: { action: 'send a message automatically', noun: 'automatic sending', pattern: /auto(matic(ally)?)?[- ]?send/i },
  auto_refund: { action: 'issue a refund', noun: 'refunds', pattern: /refund/i },
  auto_order_edit: { action: 'edit an order', noun: 'order edits', pattern: /order edit|edit (the|an) order/i },
  auto_post_ledger: { action: 'post to the ledger', noun: 'ledger posts', pattern: /ledger post|post to the ledger/i },
  auto_booking_change: { action: 'change a booking', noun: 'booking changes', pattern: /booking change|change (a|the) booking/i },
  auto_post: { action: 'post to the ledger', noun: 'ledger posts', pattern: /ledger post|post to the ledger/i },
  payment_data: { action: 'put payment data in a prompt', noun: 'payment data in prompts', pattern: /payment (data|details)/i },
});

function joinWords(items, word = 'and') {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')}${items.length > 2 ? ',' : ''} ${word} ${items[items.length - 1]}`;
}

function describe(id, field) {
  return ACTIONS[id]?.[field] || String(id).replace(/_/g, ' ');
}

const forbiddenNouns = (forbidden, word) => joinWords((forbidden || []).map((id) => describe(id, 'noun')), word);
const forbiddenActions = (forbidden, word = 'or') => joinWords((forbidden || []).map((id) => describe(id, 'action')), word);

// Drops sentences that list an action this customer never mentioned.
function scopeSentences(text, forbidden) {
  const foreign = Object.entries(ACTIONS).filter(([id]) => !(forbidden || []).includes(id)).map(([, item]) => item.pattern);
  return String(text || '').split(/(?<=[.!?])\s+/).filter((sentence) => !foreign.some((pattern) => pattern.test(sentence))).join(' ').trim();
}

module.exports = { ACTIONS, joinWords, forbiddenNouns, forbiddenActions, scopeSentences };
