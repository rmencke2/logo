'use strict';

const fs = require('fs');
const path = require('path');
const { listingFromSubmission } = require('./catalog');

const QUEUE_DIR = path.join(__dirname, '..', '..', 'data', 'intelligence', 'queue');

function enqueueSubmission(payload, reference, options = {}) {
  const dir = options.dir || QUEUE_DIR;
  fs.mkdirSync(dir, { recursive: true });
  const job = {
    id: reference,
    queued_at: new Date().toISOString(),
    status: 'queued',
    listing: listingFromSubmission(payload, reference),
  };
  // Never copy submitter email, IP, or test credentials into the intelligence queue.
  fs.writeFileSync(path.join(dir, `${reference}.json`), JSON.stringify(job, null, 2));
  return job;
}

function listQueued(options = {}) {
  const dir = options.dir || QUEUE_DIR;
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')));
}

module.exports = {
  QUEUE_DIR,
  enqueueSubmission,
  listQueued,
};
