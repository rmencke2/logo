'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { storeDir, withLock } = require('./store');

const inflight = new Map();
const draining = new Map();
const drainingBySlug = new Map();

function jobsDir(options = {}) {
  return options.jobsDir || path.join(storeDir(options), 'adaptive', 'jobs');
}

function jobPath(id, options = {}) {
  return path.join(jobsDir(options), `${id}.json`);
}

function jobKey(request) {
  const caps = [...(request.required_capabilities || [])].map(String).sort().join(',');
  return `${request.slug}|${request.depth_level || 2}|${caps}|${request.reason || 'research'}`;
}

function jobId(request) {
  return crypto.createHash('sha256').update(jobKey(request)).digest('hex').slice(0, 16);
}

function readJob(id, options = {}) {
  const file = jobPath(id, options);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJob(job, options = {}) {
  const dir = jobsDir(options);
  fs.mkdirSync(dir, { recursive: true });
  const file = jobPath(job.id, options);
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(job, null, 2));
  fs.renameSync(tmp, file);
  return job;
}

function listJobs(options = {}) {
  const dir = jobsDir(options);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')));
}

function createOrReuseJob(request, options = {}) {
  return withLock(options, () => {
    const id = jobId(request);
    const existing = readJob(id, options);
    if (existing && ['queued', 'running', 'checkpoint'].includes(existing.status)) {
      return { job: existing, reused: true, duplicate_avoided: true };
    }
    if (existing && existing.status === 'completed' && options.reuseCompleted === true) {
      return { job: existing, reused: true, duplicate_avoided: true };
    }
    const job = {
      id,
      key: jobKey(request),
      slug: request.slug,
      reason: request.reason || 'research',
      depth_level: request.depth_level || 2,
      required_capabilities: request.required_capabilities || [],
      status: 'queued',
      attempts: existing && existing.status !== 'completed' ? (existing.attempts || 0) : 0,
      max_attempts: options.maxAttempts || 2,
      timeout_ms: request.timeout_ms || options.timeoutMs || 15000,
      checkpoint: existing?.checkpoint || null,
      result: null,
      error: null,
      created_at: existing?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    writeJob(job, options);
    return { job, reused: false, duplicate_avoided: false };
  });
}

function updateJob(id, patch, options = {}) {
  return withLock(options, () => {
    const current = readJob(id, options);
    if (!current) {
      const error = new Error('Job not found');
      error.code = 'job_not_found';
      throw error;
    }
    const next = { ...current, ...patch, updated_at: new Date().toISOString() };
    return writeJob(next, options);
  });
}

async function runJob(request, worker, options = {}) {
  const created = createOrReuseJob(request, options);
  const id = created.job.id;
  if (created.reused && created.job.status === 'completed') {
    return { ...created.job, cache_hit: true, duplicate_avoided: true };
  }
  if (draining.has(id)) {
    await draining.get(id);
  }
  if (inflight.has(id)) {
    const shared = await inflight.get(id);
    return { ...shared, duplicate_avoided: true, cache_hit: shared.status === 'completed' };
  }

  const timeoutMs = request.timeout_ms || options.timeoutMs || created.job.timeout_ms || 15000;
  const run = (async () => {
    const maxAttempts = options.maxAttempts || created.job.max_attempts || 2;
    let lastJob = created.job;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      let cancelled = false;
      lastJob = updateJob(id, { status: 'running', attempts: attempt }, options);
      const started = Date.now();
      let timer = null;
      const workerPromise = worker(lastJob, {
        checkpoint: (checkpoint) => {
          if (cancelled) return readJob(id, options);
          const current = readJob(id, options);
          if (current && ['timed_out', 'failed', 'completed'].includes(current.status)) return current;
          return updateJob(id, { status: 'checkpoint', checkpoint }, options);
        },
        isCancelled: () => cancelled,
      });
      try {
        const result = await Promise.race([
          workerPromise,
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              cancelled = true;
              const error = new Error('Enrichment job timed out');
              error.code = 'job_timeout';
              reject(error);
            }, timeoutMs);
          }),
        ]);
        if (timer) clearTimeout(timer);
        if (cancelled) {
          const error = new Error('Enrichment job timed out');
          error.code = 'job_timeout';
          throw error;
        }
        lastJob = updateJob(id, {
          status: 'completed',
          result,
          latency_ms: Date.now() - started,
          error: null,
        }, options);
        return lastJob;
      } catch (error) {
        if (timer) clearTimeout(timer);
        cancelled = true;
        const timedOut = error.code === 'job_timeout';
        const budgetFail = String(error.code || '').startsWith('budget_');
        const retry = !timedOut && !budgetFail && error.noRetry !== true && attempt < maxAttempts;
        lastJob = updateJob(id, {
          status: timedOut ? 'timed_out' : (retry ? 'queued' : 'failed'),
          error: { code: error.code || 'job_failed', message: error.message },
          latency_ms: Date.now() - started,
        }, options);
        if (timedOut) {
          const drain = workerPromise.catch(() => {}).finally(() => {
            draining.delete(id);
            if (drainingBySlug.get(request.slug) === drain) drainingBySlug.delete(request.slug);
          });
          draining.set(id, drain);
          drainingBySlug.set(request.slug, drain);
          return lastJob;
        }
        if (!retry) return lastJob;
      }
    }
    return lastJob;
  })();

  inflight.set(id, run);
  try {
    return await run;
  } finally {
    inflight.delete(id);
  }
}

async function waitForSlugDrain(slug) {
  if (slug && drainingBySlug.has(slug)) await drainingBySlug.get(slug);
}

function resetInflight() {
  inflight.clear();
  draining.clear();
  drainingBySlug.clear();
}

module.exports = {
  jobsDir,
  jobKey,
  jobId,
  readJob,
  writeJob,
  listJobs,
  createOrReuseJob,
  updateJob,
  runJob,
  waitForSlugDrain,
  resetInflight,
};
