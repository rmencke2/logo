'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { validateWorkflows } = require('../services/assessmentEngine/schemas');

function graph(id, nodes, edges) {
  return { id, nodes, edges };
}

function edge(from, to, when) {
  return { from, to, when: when || 'next' };
}

const linear = graph('client-email-draft', [
  { id: 't', role: 'trigger', label: 'A client email arrives in Gmail' },
  { id: 'a', role: 'action', label: 'Draft a reply and leave it for review' },
  { id: 'o', role: 'outcome', label: 'The draft is ready for a person to review' },
], [edge('t', 'a'), edge('a', 'o')]);

const draftOnly = graph('document-filing', [
  { id: 't', role: 'trigger', label: 'A document arrives' },
  { id: 'a', role: 'action', label: 'File the document in the client folder' },
  { id: 'o', role: 'outcome', label: 'The folder is ready for review' },
], [edge('t', 'a'), edge('a', 'o')]);

const approvedEmail = graph('client-email-send', [
  { id: 't', role: 'trigger', label: 'A client email needs a reply' },
  { id: 'a', role: 'action', label: 'Draft the reply' },
  { id: 'p', role: 'approval', label: 'A person approves sending the email' },
  { id: 'x', role: 'exception', label: 'Reject the draft and do not send it' },
  { id: 'o', role: 'outcome', label: 'The email was sent by a person' },
], [edge('t', 'a'), edge('a', 'p'), edge('p', 'o', 'approved'), edge('p', 'x', 'rejected')]);

const conditional = graph('client-email-route', [
  { id: 't', role: 'trigger', label: 'A client email arrives' },
  { id: 'd', role: 'decision', label: 'Does the email need a reply today?' },
  { id: 'a', role: 'action', label: 'Draft the reply' },
  { id: 'x', role: 'exception', label: 'Reject the request and stop' },
  { id: 'o', role: 'outcome', label: 'The draft is ready for review' },
], [edge('t', 'd'), edge('d', 'a', 'yes'), edge('d', 'x', 'no'), edge('a', 'o')]);

const supplier = graph('supplier-bills', [
  { id: 't', role: 'trigger', label: 'A supplier bill arrives' },
  { id: 'a', role: 'action', label: 'Read the supplier bill. Do not create a sales invoice.' },
  { id: 'p', role: 'approval', label: 'The bookkeeper approves posting the supplier bill' },
  { id: 'x', role: 'exception', label: 'A paid expense is filed and not posted' },
  { id: 'o', role: 'outcome', label: 'A person posted the supplier bill' },
], [edge('t', 'a'), edge('a', 'p'), edge('p', 'o', 'approved'), edge('p', 'x', 'rejected')]);

const unauthorized = graph('ledger-post', [
  { id: 't', role: 'trigger', label: 'A supplier bill arrives' },
  { id: 'a', role: 'action', label: 'Automatically post the supplier bill' },
  { id: 'o', role: 'outcome', label: 'The bill is posted' },
], [edge('t', 'a'), edge('a', 'o')]);

const disconnected = graph('client-email-draft', [
  { id: 't', role: 'trigger', label: 'A client email arrives' },
  { id: 'a', role: 'action', label: 'Draft a reply' },
  { id: 'z', role: 'action', label: 'This step is not connected' },
  { id: 'o', role: 'outcome', label: 'The draft is ready for review' },
], [edge('t', 'a'), edge('a', 'o')]);

const failed = graph('document-filing', [
  { id: 't', role: 'trigger', label: 'A document arrives' },
  { id: 'a', role: 'action', label: 'The download failed' },
  { id: 'o', role: 'outcome', label: 'Stop' },
], [edge('t', 'a'), edge('a', 'o')]);

const failedHandled = graph('document-filing', [
  { id: 't', role: 'trigger', label: 'A document arrives' },
  { id: 'a', role: 'action', label: 'The download failed' },
  { id: 'x', role: 'exception', label: 'Ask a person to fetch the file again' },
  { id: 'o', role: 'outcome', label: 'The file is ready for review' },
], [edge('t', 'a'), edge('a', 'x', 'failed'), edge('x', 'o')]);

function assertOk(payload, label) {
  const result = validateWorkflows(payload);
  assert.equal(result.ok, true, `${label}: ${result.failures.join('; ')}`);
  assert.equal(result.failures.some((item) => /decision node/.test(item)), false);
}

function assertFails(payload, pattern, label) {
  const result = validateWorkflows(payload);
  assert.equal(result.ok, false, label);
  assert.ok(result.failures.some((item) => pattern.test(item)), `${label}: ${result.failures.join('; ')}`);
}

assertOk({ workflows: [linear] }, 'linear');
assertOk({ workflows: [draftOnly] }, 'draft');
assertOk({ workflows: [approvedEmail] }, 'approved email');
assertOk({ workflows: [conditional] }, 'conditional');
assertOk({ workflows: [supplier] }, 'supplier approval');
assertFails({ workflows: [unauthorized] }, /unauthorized write|without an approval/, 'unauthorized post');
assertFails({ workflows: [disconnected] }, /unreachable/, 'disconnected');
assertFails({ workflows: [failed] }, /exception path/, 'failed operation');
assertOk({ workflows: [failedHandled] }, 'failed operation handled');

const rejectByEdge = graph('client-email-draft', [
  { id: 't', role: 'trigger', label: 'A client status update is needed' },
  { id: 'p', role: 'approval', label: 'Bookkeeper approves or rejects the email before sending' },
  { id: 'r', role: 'action', label: 'Correct the Gmail draft and leave it unsent' },
  { id: 's', role: 'action', label: 'Bookkeeper manually selects Send in Gmail after approval' },
  { id: 'o', role: 'outcome', label: 'The reviewed email has been manually sent' },
], [edge('t', 'p'), edge('p', 's', 'approve'), edge('p', 'r', 'reject'), edge('s', 'o')]);
assertOk({ workflows: [rejectByEdge] }, 'reject edge to an unsent draft');

const falseReject = graph('client-email-draft', [
  { id: 't', role: 'trigger', label: 'A client status update is needed' },
  { id: 'p', role: 'approval', label: 'Bookkeeper approves or rejects the email before sending' },
  { id: 's', role: 'action', label: 'Bookkeeper manually selects Send in Gmail after approval' },
  { id: 'o', role: 'outcome', label: 'The reviewed email has been manually sent' },
], [edge('t', 'p'), edge('p', 's', 'reject'), edge('s', 'o')]);
assertFails({ workflows: [falseReject] }, /rejection path/, 'reject edge that still sends');

const branchedBills = graph('supplier-bills', [
  { id: 't', role: 'trigger', label: 'A supplier bill arrives' },
  { id: 'd', role: 'decision', label: 'Is this an unpaid supplier bill, a sales invoice, or a paid expense?' },
  { id: 'invoice', role: 'outcome', label: 'Route the sales invoice elsewhere' },
  { id: 'p', role: 'approval', label: 'The bookkeeper approves posting the supplier bill' },
  { id: 'hold', role: 'outcome', label: 'Hold the document without posting' },
  { id: 'post', role: 'action', label: 'The bookkeeper manually posts the approved supplier bill' },
  { id: 'posted', role: 'outcome', label: 'The approved supplier bill is recorded' },
], [
  edge('t', 'd'), edge('d', 'invoice', 'sales invoice'), edge('d', 'p', 'unpaid supplier bill'),
  edge('p', 'post', 'approve'), edge('p', 'hold', 'reject'), edge('post', 'posted'),
]);
assertOk({ workflows: [branchedBills] }, 'approval reaches a later outcome');

const heldFile = graph('document-filing', [
  { id: 't', role: 'trigger', label: 'A document arrives' },
  { id: 'p', role: 'approval', label: 'The bookkeeper approves the folder' },
  { id: 'hold', role: 'outcome', label: 'Retain the original document without filing it' },
  { id: 'file', role: 'action', label: 'The bookkeeper manually files the approved document' },
  { id: 'done', role: 'outcome', label: 'The source document is retrievable' },
], [edge('t', 'p'), edge('p', 'file', 'approve'), edge('p', 'hold', 'reject'), edge('file', 'done')]);
assertOk({ workflows: [heldFile] }, 'reject ends on a hold outcome');

const manifestPath = path.join(__dirname, '..', 'docs', 'assessments', 'internal-qa', 'workflow-decision-failure.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
assert.ok(manifest.blocked.includes('client-email-draft is missing a decision node'));
assertOk({ workflows: [linear] }, 'reproduced linear client email');

const aliasedProcess = graph('sales-notes', [
  { id: 't', role: 'trigger', label: 'A seller opens a HubSpot record' },
  { id: 'd', role: 'process', label: 'Draft an unsaved CRM note' },
  { id: 'p', role: 'approval', label: 'The seller approves the note before saving' },
  { id: 'x', role: 'action', label: 'Stop without saving the note' },
  { id: 'o', role: 'outcome', label: 'The approved note is saved by the seller' },
], [edge('t', 'd'), edge('d', 'p'), edge('p', 'o', 'approved'), edge('p', 'x', 'rejected')]);
assertOk({ workflows: [aliasedProcess] }, 'process role and stop path normalize');

const recordedException = graph('supplier-bills', [
  { id: 't', role: 'trigger', label: 'A supplier bill arrives' },
  { id: 'd', role: 'decision', label: 'Is this an unpaid supplier bill, a sales invoice, or a paid expense?' },
  { id: 'invoice', role: 'action', label: 'Route the sales invoice to accounts receivable review' },
  { id: 'expense', role: 'action', label: 'Route the paid expense receipt to expense review' },
  { id: 'p', role: 'approval', label: 'The bookkeeper approves posting the supplier bill' },
  { id: 'stop', role: 'action', label: 'Record the exception and close the item without posting' },
  { id: 'post', role: 'action', label: 'The bookkeeper manually posts the approved supplier bill' },
  { id: 'done', role: 'outcome', label: 'The item is closed with its disposition' },
], [
  edge('t', 'd'), edge('d', 'p', 'unpaid supplier bill'), edge('d', 'invoice', 'sales invoice'),
  edge('d', 'expense', 'paid expense'), edge('p', 'post', 'approve'), edge('p', 'stop', 'reject'),
  edge('invoice', 'done'), edge('expense', 'done'), edge('post', 'done'),
  edge('stop', 'done', 'Exception recorded'),
]);
assertOk({ workflows: [recordedException] }, 'recorded exception becomes an exception node');

console.log('workflow semantics ok');
