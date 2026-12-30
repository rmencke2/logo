/**
 * Homepage test: tells our own server which kind of link or form was used on the homepage, the same way for A and B.
 * Sends fixed words and speed numbers only. Never a search, an email address or anything else that was typed.
 */
(function () {
  if (!navigator.sendBeacon) return;
  var sent = {};
  function send(event, detail) {
    var key = event + (detail || '');
    if (sent[key]) return;
    sent[key] = true;
    navigator.sendBeacon('/api/home-test/event?event=' + event + (detail ? '&detail=' + detail : ''));
  }
  // The path of a page that is not a listing
  var OWN = /^\/mcp\/(submit|all|browse|my-listings|topics|discovery|probe|badge|check|install|skill|scoreboard|allowlist|business|promote|changes|claim)$/;

  /** What a link on the homepage means for the test. Null: nothing we count. */
  function meaning(link) {
    if (link.closest('.home-sponsors, .hb-sponsors')) return ['home_sponsor_click', link.pathname === '/mcp/promote' ? 'open' : 'sold'];
    if (link.protocol === 'cursor:') return ['home_ai_connect', 'cursor'];
    if (link.protocol === 'vscode:') return ['home_ai_connect', 'vscode'];
    if (link.hostname === 'claude.ai') return ['home_ai_connect', 'claude'];
    if (link.hostname === 'chatgpt.com') return ['home_ai_connect', 'chatgpt'];
    if (link.host !== location.host && link.hostname !== 'www.influzer.ai') return null;
    var path = link.pathname.replace(/\/+$/, '');
    if (link.hasAttribute('data-connect-open') || path === '/mcp/discovery/setup') return ['home_ai_connect', 'setup'];
    if (path === '/mcp/submit') return ['home_submit_start', 'mcp'];
    if (path === '/webmcp/submit') return ['home_submit_start', 'webmcp'];
    if (path === '/business-assessment') return ['home_ai_plan_click'];
    if (path === '/mcp' && link.closest('#homeSuggest')) return ['home_search'];
    if (path === '/mcp' && /[?&]q=/.test(link.search)) return ['home_browse', 'job'];
    if (/^\/mcp(\/(all|browse))?$/.test(path)) return ['home_browse', 'mcp'];
    if (/^\/webmcp(\/browse)?$/.test(path)) return ['home_browse', 'webmcp'];
    if (/^\/webmcp\/sites\/[^/]+$/.test(path)) return ['home_listing_open', 'webmcp'];
    if (/^\/mcp\/[^/]+$/.test(path) && !OWN.test(path)) return ['home_listing_open', 'mcp'];
    return null;
  }
  function onClick(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    var link = event.target.closest && event.target.closest('a[href]');
    var found = link && meaning(link);
    if (found) send(found[0], found[1]);
  }
  // First in line, so that a script that stops the click does not hide it.
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (form.getAttribute('role') === 'search') {
      var box = form.querySelector('[name="q"]');
      if (box && box.value.trim()) send('home_search');
    } else if (form.id === 'homeAdd') send('home_submit_start', 'form');
  }, true);

  function seen() { if (document.visibilityState !== 'hidden') send('home_view'); }
  seen();
  document.addEventListener('visibilitychange', seen);

  var ads = document.querySelector('.home-sponsors, .hb-sponsors');
  if (ads && 'IntersectionObserver' in window) {
    var watch = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) { send('home_sponsor_view'); watch.disconnect(); }
    }, { threshold: 0.5 });
    watch.observe(ads);
  }

  // ---- speed: largest paint, slowest answer to a press, layout shift ----
  var lcp = null, inp = null, cls = 0, windowSum = 0, windowStart = 0, last = 0, shifts = false;
  function observe(type, options, each) {
    try {
      new PerformanceObserver(function (list) { list.getEntries().forEach(each); }).observe(Object.assign({ type: type, buffered: true }, options));
      return true;
    } catch (_) { return false; }
  }
  var hiddenAtStart = document.visibilityState === 'hidden';
  observe('largest-contentful-paint', {}, function (entry) { lcp = entry.startTime; });
  observe('event', { durationThreshold: 40 }, function (entry) { if (entry.interactionId) inp = Math.max(inp || 0, entry.duration); });
  shifts = observe('layout-shift', {}, function (entry) {
    if (entry.hadRecentInput) return;
    if (entry.startTime - last > 1000 || entry.startTime - windowStart > 5000) { windowSum = 0; windowStart = entry.startTime; }
    last = entry.startTime;
    windowSum += entry.value;
    cls = Math.max(cls, windowSum);
  }) && PerformanceObserver.supportedEntryTypes.indexOf('layout-shift') >= 0;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden' || hiddenAtStart || sent.speed || (lcp === null && !shifts)) return;
    sent.speed = true;
    navigator.sendBeacon('/api/home-test/event?event=home_speed' + (lcp === null ? '' : '&lcp=' + Math.round(lcp)) + (inp === null ? '' : '&inp=' + Math.round(inp)) + (shifts ? '&cls=' + Math.round(cls * 1000) : ''));
  });
})();
