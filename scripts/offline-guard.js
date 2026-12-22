'use strict';

// Loaded first by the Phase 7I tests. Any attempt to leave this machine throws and is counted. Child processes load it too.
const dns = require('dns');
const net = require('net');
const tls = require('tls');

const attempts = [];
const refuse = (name) => (...args) => { attempts.push(name); throw new Error(`Offline test tried to use ${name}: ${String(args[0]?.host || args[0]).slice(0, 60)}`); };
net.Socket.prototype.connect = refuse('net.connect');
net.connect = net.createConnection = refuse('net.connect');
tls.connect = refuse('tls.connect');
dns.lookup = refuse('dns.lookup');
dns.promises.lookup = refuse('dns.lookup');
globalThis.fetch = refuse('fetch');
for (const name of Object.keys(process.env)) if (/API_KEY|ALLOW_MODEL_SPEND/.test(name)) delete process.env[name];

module.exports = { attempts };
