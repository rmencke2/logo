/**
 * Voice input for a search form. Put data-voice-search on the form and load this file; it needs a [type=search] and a [type=submit].
 * The browser does the listening (Web Speech API). Without that API nothing is added and the form stays as it is.
 * What was said goes into the search box and nowhere else: our counts get fixed words only.
 */
(function () {
  var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return;

  // Safari does not always notice that somebody stopped speaking, and does not always say that it stopped.
  var SILENT_MS = 10000; // no word at all
  var QUIET_MS = 3000; // no new word
  var STOP_MS = 1000; // from our stop to the last words
  var SLOW_MS = 3000; // the same, when there were no words yet
  var ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/></svg>';
  var MESSAGES = {
    'not-allowed': 'The microphone is blocked. Allow it in your browser settings, or type your search.',
    'service-not-allowed': 'Voice search is turned off in this browser. Please type your search.',
    'no-speech': 'We did not hear anything. Try again, or type your search.',
    'audio-capture': 'No microphone found. Please type your search.',
    network: 'Voice search does not work in this browser right now. Please type your search.',
    other: 'Voice search did not work. Please type your search.',
  };

  function track(event, detail) {
    if (navigator.sendBeacon) navigator.sendBeacon('/api/home-test/event?event=' + event + (detail ? '&detail=' + detail : ''));
    if (typeof window.gtag === 'function') window.gtag('event', event, detail ? { error_type: detail } : {});
  }

  function setUp(form) {
    var input = form.querySelector('input[type="search"]');
    var submit = form.querySelector('[type="submit"]');
    if (!input || !submit) return;
    var placeholder = input.placeholder;
    var session = null; // the one that may still change the box. Everything from an older one is ignored.

    var mic = document.createElement('button');
    mic.type = 'button';
    mic.className = 'hb-mic';
    mic.innerHTML = ICON;
    var status = document.createElement('p');
    status.className = 'hb-voice-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    function show(state, text) {
      mic.setAttribute('aria-label', state === 'listening' ? 'Stop listening' : 'Search by voice');
      mic.setAttribute('aria-pressed', String(state === 'listening'));
      form.classList.toggle('is-listening', state === 'listening');
      status.classList.toggle('is-error', state === 'error');
      status.textContent = text || '';
      input.placeholder = state === 'listening' ? 'Listening…' : placeholder;
    }

    /** Ends the session here, whatever the browser still sends. */
    function close(state, text) {
      var old = session;
      session = null;
      clearTimeout(old.timer);
      show(state, text);
      return old;
    }
    function abort(old) { try { old.recognition.abort(); } catch (_) { /* it had ended already */ } }
    function cancel(restore) {
      var old = close('idle');
      if (restore) input.value = old.before;
      abort(old);
    }
    function fail(code) {
      if (!Object.prototype.hasOwnProperty.call(MESSAGES, code)) code = 'other';
      var old = close('error', MESSAGES[code]);
      if (!old.heard) input.value = old.before; // words that did arrive stay, to correct or send by hand
      abort(old);
      track('voice_error', code);
    }
    /** late: we stopped waiting for the browser */
    function finish(current, late) {
      if (session !== current) return;
      var text = current.heard.replace(/[\s.,!?;:…]+$/, '').slice(0, input.maxLength > 0 ? input.maxLength : undefined);
      if (!text) {
        if (current.stopped && !late) cancel(true); else fail('no-speech');
        return;
      }
      abort(close('idle'));
      input.value = text;
      track('voice_submitted');
      submit.click();
    }
    function stop(current) {
      if (session !== current || current.stopping) return;
      current.stopping = true;
      clearTimeout(current.timer);
      current.timer = setTimeout(function () { finish(current, true); }, current.heard ? STOP_MS : SLOW_MS);
      try { current.recognition.stop(); } catch (_) { finish(current); }
    }

    function start() {
      var recognition = new Recognition();
      var current = { recognition: recognition, before: input.value, heard: '', stopped: false, stopping: false, timer: 0 };
      session = current;
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = function () {
        if (session !== current || current.heard || current.stopping) return;
        input.value = ''; // so that "Listening…" can be seen
        current.timer = setTimeout(function () { stop(current); }, SILENT_MS);
      };
      recognition.onresult = function (event) {
        if (session !== current) return;
        var words = [];
        for (var i = 0; i < event.results.length; i += 1) words.push(event.results[i][0].transcript);
        current.heard = words.join(' ').replace(/\s+/g, ' ').trim();
        input.value = current.heard;
        if (current.stopping) return;
        clearTimeout(current.timer);
        current.timer = setTimeout(function () { stop(current); }, QUIET_MS);
      };
      recognition.onerror = function (event) {
        if (session !== current) return;
        if (event.error === 'aborted') cancel(true);
        else if (event.error === 'no-speech') finish(current);
        else fail(event.error);
      };
      recognition.onend = function () { finish(current); };
      show('listening', 'Listening…');
      track('voice_started');
      try { recognition.start(); } catch (_) { fail('other'); }
    }

    mic.addEventListener('click', function () {
      if (!session) return start();
      if (session.stopping) return undefined;
      session.stopped = true;
      return stop(session);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || !session) return;
      event.preventDefault(); // Escape also empties a search box
      cancel(true);
    });
    input.addEventListener('input', function () {
      if (session) cancel(false);
      else if (status.textContent) show('idle');
    });
    // Search or Enter while listening: what was heard goes out, or else the old text.
    form.addEventListener('submit', function () {
      if (!session) return;
      if (session.heard) track('voice_submitted');
      cancel(!session.heard);
    });
    window.addEventListener('pagehide', function () { if (session) cancel(true); });

    show('idle');
    form.insertBefore(mic, submit);
    form.insertAdjacentElement('afterend', status);
    form.classList.add('has-voice');
  }

  Array.prototype.forEach.call(document.querySelectorAll('form[data-voice-search]'), setUp);
})();
