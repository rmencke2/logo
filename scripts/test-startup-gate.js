#!/usr/bin/env node
'use strict';
// Requests wait during startup, and the topic counts on /mcp are kept until the directory changes.
const assert = require('assert');
const http = require('http');
const express = require('express');
const { createStartupGate, warmDirectoryData, warmSearch } = require('../services/startupGate');
const directory = require('../services/mcpDirectoryService');
const topics = require('../services/mcpTopicService');

(async () => {
  const app = express();
  const gate = createStartupGate();
  app.get('/healthz', (req, res) => res.send('ok'));
  app.get('/readyz', gate.ready);
  app.use(gate.middleware);
  const server = http.createServer(app);
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const get = (url) => fetch(`http://127.0.0.1:${server.address().port}${url}`).then((res) => res.status);
  assert.equal(await get('/healthz'), 200, 'the health check never waits');
  assert.equal(await get('/readyz'), 503, 'not ready while pages wait');
  let early = null;
  const waiting = get('/late').then((status) => { early = status; });
  await new Promise((resolve) => { setTimeout(resolve, 80); });
  assert.equal(early, null, 'a page waits');
  app.get('/late', (req, res) => res.send('page')); // registered after the request arrived
  gate.open();
  await waiting;
  assert.equal(early, 200, 'and is then served, not a 404');
  assert.equal(await get('/late'), 200);
  assert.equal(await get('/readyz'), 503, 'not ready while the search index is still to come');
  let built = false;
  const search = warmSearch({ pauseMs: 60, build: () => { built = true; throw new Error('expected in this test'); } });
  assert.equal(await get('/late'), 200);
  assert.equal(built, false, 'waiting pages go out before the index is built');
  await search;
  assert.equal(built, true, 'and a failure does not keep the app from being ready');
  gate.markReady();
  assert.equal(await get('/readyz'), 200, 'ready once nothing is left to load');

  // A health check gets an answer between two slow steps, so the watchdog does not restart an app that is loading.
  const block = (ms) => () => { const end = Date.now() + ms; while (Date.now() < end); };
  const order = [];
  const loading = warmDirectoryData({ one: () => { block(60)(); order.push('one'); }, broken: () => { throw new Error('expected in this test'); }, two: () => { block(60)(); order.push('two'); } });
  const check = get('/healthz').then(() => order.push('healthz'));
  await Promise.all([loading, check]);
  assert.deepEqual(order, ['one', 'healthz', 'two']);
  await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });

  const first = topics.getTopicSummaries();
  assert.deepEqual(first, topics.computeTopicSummaries(), 'the same counts as a fresh calculation');
  first[0].matchCount = -1;
  assert.notEqual(topics.getTopicSummaries()[0].matchCount, -1, 'a page cannot change the kept copy');
  const t = process.hrtime.bigint(); for (let i = 0; i < 20; i += 1) topics.getTopicSummaries();
  assert.ok(Number(process.hrtime.bigint() - t) / 1e6 < 100, 'kept, not recalculated');
  const before = directory.getAllMcpServers();
  directory.clearMcpCache();
  assert.notEqual(directory.getAllMcpServers(), before, 'a changed directory gives a new list, so the counts are recalculated');
  console.log('startup gate and topic counts: ok');
})().catch((err) => { console.error(err); process.exit(1); });
