#!/usr/bin/env node
'use strict';
const assert = require('assert');
const { keepFresh, within } = require('../utils/keepFresh');
const settle = () => new Promise((resolve) => { setImmediate(resolve); });

(async () => {
  let clock = 0; let calls = 0; let answer = 'a'; let fail = false; let version = 1;
  const get = keepFresh(async () => { calls += 1; await settle(); if (fail) throw new Error('database busy'); return answer; }, { ttlMs: 100, now: () => clock, version: () => version, keep: (value) => value !== 'bad', name: 'test' });
  assert.deepEqual(await Promise.all([get(), get(), get()]), ['a', 'a', 'a']); assert.equal(calls, 1, 'simultaneous first calls share one load');
  clock = 99; answer = 'b'; assert.equal(await get(), 'a'); assert.equal(calls, 1);
  clock = 100; assert.equal(await get(), 'a', 'nobody waits for a refresh'); await settle(); await settle();
  assert.equal(await get(), 'b'); assert.equal(calls, 2);
  const quiet = console.error; console.error = () => {};
  clock = 200; fail = true; assert.equal(await get(), 'b'); await settle(); await settle(); assert.equal(await get(), 'b', 'a failed refresh keeps the older result');
  await settle(); await settle(); console.error = quiet;
  fail = false; answer = 'bad'; version = 2; assert.equal(await get(), 'bad', 'a change drops the kept result'); const n = calls;
  answer = 'c'; assert.equal(await get(), 'c', 'an unusable result is not kept'); assert.equal(calls, n + 1);
  fail = true; version = 3; await assert.rejects(get(), /database busy/); fail = false; assert.equal(await get(), 'c', 'a first failure is not kept');

  let finish; let loads = 0;
  const slow = keepFresh(() => { loads += 1; return new Promise((resolve) => { finish = resolve; }); }, { ttlMs: 100, now: () => 0 });
  await assert.rejects(within(20, slow(), 'count'), /count not ready after 20 ms/);
  finish('done'); await settle();
  assert.equal(await within(20, slow()), 'done', 'a late result is kept for the next caller'); assert.equal(loads, 1);
  await assert.rejects(within(20, Promise.reject(new Error('broken'))), /broken/);
  console.log('keepFresh: ok');
})().catch((err) => { console.error(err); process.exit(1); });
