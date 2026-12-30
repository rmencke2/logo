'use strict';

/**
 * Requests for the two sponsor slots, from the form to the end of the placement.
 * waiting -> live -> ended, or waiting -> refused, expired (never paid) or failed (no checkout).
 * Kept in a file that is not in git and that deploys leave alone. Only the owner makes a request live.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DEFAULT_PATH = path.join(__dirname, '..', 'data', 'mcp-promote-requests.json');

const filePath = () => process.env.MCP_PROMOTE_REQUESTS_PATH || DEFAULT_PATH;

function fail(message, status) {
  return Object.assign(new Error(message), { status });
}

/** An unreadable file is an error, not an empty list: saving over it would lose what was sold. */
function readAll() {
  let text;
  try {
    text = fs.readFileSync(filePath(), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  const list = JSON.parse(text);
  if (!Array.isArray(list)) throw new Error('The sponsor requests file is not a list');
  return list;
}

function writeAll(list) {
  const file = filePath();
  const temp = `${file}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(temp, `${JSON.stringify(list, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(temp, file);
}

/** Requests from before the approval step have no id. They stay in the file and are not shown anywhere. */
function listRequests() {
  return readAll().filter((request) => request && request.id);
}

/** For public pages, which must render whatever happens here. */
function listRequestsSafe() {
  try {
    return listRequests();
  } catch (err) {
    console.error('Sponsor requests could not be read:', err.message);
    return [];
  }
}

function addRequest(input) {
  const request = { ...input, id: crypto.randomUUID(), status: 'waiting', payment: 'unknown' };
  writeAll([...readAll(), request]);
  return request;
}

function updateRequest(id, change) {
  const list = readAll();
  const at = list.findIndex((request) => request && request.id === id);
  if (at < 0) throw fail('This request does not exist.', 404);
  list[at] = { ...list[at], ...(typeof change === 'function' ? change(list[at], list) : change) };
  writeAll(list);
  return list[at];
}

/** A waiting request keeps its slot once it is paid, and before that while its checkout can still be paid. */
const holdsSlot = (request, now = Date.now()) => request.status === 'waiting'
  && (['paid', 'processing'].includes(request.payment) || Date.parse(request.holds_until || 0) > now);
/** The owner has to give this money back in Stripe, and says here when that is done. */
const needsRefund = (request) => request.status === 'refused' && ['paid', 'processing'].includes(request.payment) && !request.refunded_at;

/** @returns {'paid'|'processing'|'unpaid'|null} null while the checkout is open */
function paymentOf(session) {
  if (['paid', 'no_payment_required'].includes(session.payment_status) && session.status !== 'open') return 'paid';
  if (session.status === 'complete') return 'processing'; // a bank payment can take days
  return session.status === 'expired' ? 'unpaid' : null;
}

/** Asks Stripe about checkouts without a final answer, also refused ones: those can still be paid. Reads only. */
async function refreshPayments({ fetchImpl = fetch } = {}) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return;
  const open = listRequests().filter((request) => ['waiting', 'refused'].includes(request.status) && request.checkout_id && !['paid', 'unpaid'].includes(request.payment));
  await Promise.all(open.map(async (request) => {
    try {
      const res = await fetchImpl(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(request.checkout_id)}`, {
        headers: { Authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return;
      const payment = paymentOf(await res.json());
      if (!payment || payment === request.payment) return;
      // The owner may have decided while we asked: only a request that still waits can expire
      updateRequest(request.id, (current) => (payment === 'unpaid' && current.status === 'waiting' ? { payment, status: 'expired' } : { payment }));
    } catch (err) {
      console.warn('Sponsor payment check failed:', err.message);
    }
  }));
}

/** @param {{ maxLive: number, otherLive: number, paymentChecked: boolean, by: string }} options */
function approve(id, { maxLive, otherLive = 0, paymentChecked = false, by, now = Date.now() }) {
  return updateRequest(id, (request, list) => {
    if (request.status !== 'waiting') throw fail('Only a waiting request can be approved.', 409);
    if (request.payment !== 'paid' && !paymentChecked) throw fail('Check the payment first.', 409);
    if (list.filter((other) => other?.status === 'live').length + otherLive >= maxLive) throw fail('Both slots are taken. End one first.', 409);
    return { status: 'live', starts_at: new Date(now).toISOString(), decided_at: new Date(now).toISOString(), decided_by: by };
  });
}

function close(id, { by, now = Date.now() }) {
  return updateRequest(id, (request) => {
    const status = { waiting: 'refused', live: 'ended' }[request.status];
    if (!status) throw fail('This request is closed already.', 409);
    return { status, ends_at: new Date(now).toISOString(), closed_by: by };
  });
}

function markRefunded(id, { by, now = Date.now() }) {
  return updateRequest(id, (request) => {
    if (!needsRefund(request)) throw fail('This request needs no refund.', 409);
    return { refunded_at: new Date(now).toISOString(), refunded_by: by };
  });
}

module.exports = { listRequests, listRequestsSafe, addRequest, updateRequest, refreshPayments, approve, close, markRefunded, holdsSlot, needsRefund };
