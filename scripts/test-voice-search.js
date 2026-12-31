'use strict';

/** Voice input of the search box, with a stand-in for the page and for the browser's speech recognition. No network, no microphone. */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ejs = require('ejs');

const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'public/js/voice-search.js'), 'utf8');
const { EVENTS } = require('../services/homeTest/experiment');

class Node {
  constructor() {
    this.attributes = {}; this.handlers = {}; this.children = []; this.value = ''; this.textContent = ''; this.className = '';
    const names = new Set();
    this.classList = { add: (name) => names.add(name), contains: (name) => names.has(name), toggle: (name, on) => (on ? names.add(name) : names.delete(name)) };
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(type, work) { (this.handlers[type] ||= []).push(work); }
  fire(type, event = {}) { const sent = { prevented: false, preventDefault() { this.prevented = true; }, ...event }; (this.handlers[type] || []).forEach((work) => work(sent)); return sent; }
  click() { this.fire('click'); }
}

/** @param {{ api?: string|null, value?: string, broken?: boolean }} [options] */
function open({ api = 'webkitSpeechRecognition', value = '', broken = false } = {}) {
  const [form, input, submit, document, window] = Array.from({ length: 5 }, () => new Node());
  Object.assign(input, { value, placeholder: 'What should your AI do?', maxLength: 200 });
  const page = { form, input, submit, document, window, added: [], sent: [], google: [], searches: [], made: [], timers: new Map() };
  form.querySelector = (selector) => (selector.includes('search') ? input : submit);
  form.insertBefore = (node, before) => { assert.equal(before, submit); page.mic = node; page.added.push(node); };
  form.insertAdjacentElement = (where, node) => { page.status = node; page.added.push(node); };
  submit.addEventListener('click', () => { form.fire('submit'); page.searches.push(input.value); });
  document.querySelectorAll = () => [form];
  document.createElement = () => new Node();
  window.gtag = (...args) => page.google.push(args);
  if (api) window[api] = class { constructor() { this.calls = []; page.made.push(this); } start() { this.calls.push('start'); if (broken) throw new Error('InvalidStateError'); } stop() { this.calls.push('stop'); } abort() { this.calls.push('abort'); } };
  let id = 0;
  vm.runInNewContext(code, {
    window, document, navigator: { sendBeacon: (url) => page.sent.push(url) },
    setTimeout: (work, ms) => { page.timers.set(id += 1, { work, ms }); return id; }, clearTimeout: (key) => page.timers.delete(key),
  });
  page.say = (...parts) => page.made.at(-1).onresult({ results: parts.map((transcript) => [{ transcript }]) });
  page.wait = () => { const [[key, { work, ms }]] = page.timers; page.timers.delete(key); work(); return ms; };
  page.events = () => page.sent.map((url) => url.replace('/api/home-test/event?event=', ''));
  page.listen = () => { page.mic.click(); page.made.at(-1).onstart(); return page.made.at(-1); };
  page.idle = () => { assert.equal(page.mic.attributes['aria-pressed'], 'false'); assert.equal(page.mic.attributes['aria-label'], 'Search by voice'); assert.equal(input.placeholder, 'What should your AI do?'); assert.ok(!form.classList.contains('is-listening')); };
  return page;
}

const checks = {
  'no speech recognition: nothing is added or listened to': () => {
    const page = open({ api: null });
    assert.equal(page.added.length, 0);
    for (const node of [page.form, page.input, page.document, page.window]) assert.deepEqual(node.handlers, {});
  },
  'both names of the API work, and the microphone waits for a click': () => {
    for (const api of ['SpeechRecognition', 'webkitSpeechRecognition']) {
      const page = open({ api });
      assert.equal(page.mic.type, 'button');
      assert.equal(page.made.length, 0);
      page.idle();
    }
  },
  'speaking: live text, then the Search button, without the last full stop': () => {
    const page = open({ value: 'old' });
    page.mic.click();
    assert.equal(page.input.value, 'old', 'stays until the browser listens');
    const speech = page.made[0];
    speech.onstart();
    assert.deepEqual([speech.lang, speech.interimResults, page.input.value, page.input.placeholder], ['en-US', true, '', 'Listening…']);
    assert.deepEqual([page.mic.attributes['aria-label'], page.mic.attributes['aria-pressed'], page.status.textContent], ['Stop listening', 'true', 'Listening…']);
    page.say('I need');
    assert.equal(page.input.value, 'I need');
    page.say('I need something', ' to send emails. ');
    assert.equal(page.searches.length, 0);
    speech.onend();
    assert.deepEqual(page.searches, ['I need something to send emails']);
    speech.onend(); page.say('late');
    assert.deepEqual([page.searches.length, page.input.value], [1, 'I need something to send emails']);
    assert.deepEqual(page.events(), ['voice_started', 'voice_submitted']);
    page.idle();
  },
  'names that end in a sign keep it, and long speech is cut like typing': () => {
    for (const [said, sent] of [['C++', 'C++'], ['C#.', 'C#'], ['What is Postgres?', 'What is Postgres'], ['x'.repeat(300), 'x'.repeat(200)]]) { const page = open(); page.listen(); page.say(said); page.made[0].onend(); assert.deepEqual(page.searches, [sent]); }
  },
  'a second click stops and searches, also when the browser never says it ended': () => {
    const page = open();
    const speech = page.listen();
    page.say('postgres');
    page.mic.click(); page.mic.click();
    assert.deepEqual(speech.calls, ['start', 'stop']);
    page.say('postgres database');
    assert.equal(page.wait(), 1000);
    assert.deepEqual(page.searches, ['postgres database']);
  },
  'three quiet seconds after speaking end it': () => {
    const page = open();
    const speech = page.listen();
    page.say('book'); page.say('book a flight');
    assert.equal(page.timers.size, 1);
    assert.equal(page.wait(), 3000);
    assert.ok(speech.calls.includes('stop'));
    speech.onend();
    assert.deepEqual(page.searches, ['book a flight']);
    assert.equal(page.timers.size, 0);
  },
  'Escape: the old text is back, no search, late results ignored': () => {
    const page = open({ value: 'old' });
    assert.equal(page.document.fire('keydown', { key: 'Escape' }).prevented, false, 'Escape is left alone when not listening');
    const speech = page.listen();
    page.say('something else');
    assert.equal(page.document.fire('keydown', { key: 'Escape' }).prevented, true);
    page.say('late'); speech.onerror({ error: 'aborted' }); speech.onend();
    assert.ok(speech.calls.includes('abort'));
    assert.deepEqual([page.input.value, page.searches.length, page.events().length], ['old', 0, 1]);
    page.idle();
  },
  'typing: what was typed stays, no search, late results ignored': () => {
    const page = open();
    const speech = page.listen();
    page.say('send');
    page.input.value = 'send mail'; page.input.fire('input');
    page.say('late'); speech.onend();
    assert.deepEqual([page.input.value, page.searches.length], ['send mail', 0]);
    page.idle();
  },
  'Search while listening sends the box once': () => {
    const page = open();
    const speech = page.listen();
    page.say('slack');
    page.submit.click();
    page.say('late'); speech.onend();
    assert.deepEqual([page.searches, page.input.value, page.events()], [['slack'], 'slack', ['voice_started', 'voice_submitted']]);
  },
  'Search before the first word sends the old text': () => {
    const page = open({ value: 'postgres' });
    page.listen();
    page.submit.click();
    assert.deepEqual([page.searches, page.events()], [['postgres'], ['voice_started']]);
  },
  'one short word that comes late is searched, and waiting ends with a message': () => {
    const page = open({ value: 'old' });
    page.listen();
    page.mic.click();
    page.say('slack'); page.made[0].onend();
    assert.deepEqual(page.searches, ['slack']);
    const silent = open({ value: 'old' });
    silent.listen(); silent.mic.click();
    assert.equal(silent.wait(), 3000);
    assert.deepEqual([silent.input.value, silent.events().at(-1)], ['old', 'voice_error&detail=no-speech']);
  },
  'a browser that never reports anything does not listen for ever': () => {
    const page = open();
    const speech = page.listen();
    assert.equal(page.wait(), 10000);
    assert.ok(speech.calls.includes('stop'));
    assert.equal(page.wait(), 3000);
    assert.match(page.status.textContent, /did not hear/);
    page.idle();
  },
  'last words after the automatic stop do not start the wait again': () => {
    const page = open();
    page.listen(); page.say('book a');
    assert.equal(page.wait(), 3000);
    page.say('book a flight');
    assert.equal(page.timers.size, 1);
    assert.equal(page.wait(), 1000);
    assert.deepEqual(page.searches, ['book a flight']);
  },
  'an old session cannot touch a new one': () => {
    const page = open();
    const old = page.listen();
    page.document.fire('keydown', { key: 'Escape' });
    page.listen(); page.say('new');
    old.onresult({ results: [[{ transcript: 'old' }]] }); old.onerror({ error: 'network' }); old.onend();
    assert.deepEqual([page.input.value, page.searches.length, page.status.textContent], ['new', 0, 'Listening…']);
  },
  'nothing heard: the old text is back, with a message unless the visitor stopped it': () => {
    for (const end of [(speech) => speech.onend(), (speech) => { speech.onerror({ error: 'no-speech' }); speech.onend(); }]) {
      const page = open({ value: 'old' });
      end(page.listen());
      assert.deepEqual([page.input.value, page.searches.length, page.events()], ['old', 0, ['voice_started', 'voice_error&detail=no-speech']]);
      assert.match(page.status.textContent, /did not hear/);
      const stopped = open({ value: 'old' });
      const speech = stopped.listen();
      stopped.mic.click(); end(speech);
      assert.deepEqual([stopped.input.value, stopped.status.textContent, stopped.events()], ['old', '', ['voice_started']]);
    }
  },
  'every error: a message, one event, and typing goes on': () => {
    for (const error of ['not-allowed', 'service-not-allowed', 'audio-capture', 'network', 'language-not-supported', 'constructor']) {
      const page = open({ value: 'old' });
      page.mic.click();
      page.made[0].onerror({ error }); page.made[0].onend();
      const word = ['language-not-supported', 'constructor'].includes(error) ? 'other' : error;
      assert.deepEqual(page.events(), ['voice_started', `voice_error&detail=${word}`]);
      assert.ok(page.status.textContent && page.status.classList.contains('is-error'));
      assert.equal(page.input.value, 'old');
      page.idle();
      page.input.fire('input');
      assert.equal(page.status.textContent, '', 'the message goes when somebody types');
      page.submit.click();
      assert.deepEqual(page.searches, ['old']);
      page.mic.click();
      assert.equal(page.made.length, 2, 'can be tried again');
    }
    const page = open({ broken: true });
    page.mic.click();
    assert.deepEqual(page.events(), ['voice_started', 'voice_error&detail=other']);
    const cut = open({ value: 'old' });
    cut.listen(); cut.say('half a sen'); cut.made[0].onerror({ error: 'network' });
    assert.deepEqual([cut.input.value, cut.searches.length], ['half a sen', 0]);
  },
  'what was said is in no event, and the server knows every word we send': () => {
    const page = open();
    page.listen(); page.say('my secret'); page.made[0].onend();
    assert.ok(!/secret/.test(JSON.stringify([page.sent, page.google])));
    assert.deepEqual(page.google.map((args) => args.slice(0, 2)), [['event', 'voice_started'], ['event', 'voice_submitted']]);
    const messages = [...code.match(/MESSAGES = \{([\s\S]*?)\};/)[1].matchAll(/^\s+'?([a-z-]+)'?:/gm)].map((found) => found[1]);
    assert.deepEqual(messages.sort(), [...EVENTS.voice_error].sort());
  },
  'the box loads the script once, with a nonce, and holds no microphone itself': async () => {
    const html = await ejs.renderFile(path.join(root, 'views/partials/home-b-search.ejs'), { q: '"x"', cspNonce: 'n', assetVersion: '1' });
    assert.match(html, /<form[^>]*data-voice-search>/);
    assert.match(html, /<script nonce="n" src="\/js\/voice-search\.js\?v=1" defer>/);
    assert.equal((html.match(/<button/g) || []).length, 1);
  },
};

(async () => {
  for (const [name, work] of Object.entries(checks)) { await work(); console.log(`ok   ${name}`); }
  console.log('voice search: all passed');
})().catch((err) => { console.error(err); process.exit(1); });
