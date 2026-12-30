/**
 * The Tools tab of a WebMCP site: open a tool in its place in the list, and search or filter the list.
 * Every tool is a normal link, so the page works without this script. The tabs are in mcp-server-page.js.
 */
(function () {
  const main = document.getElementById('main');
  const list = document.getElementById('toolList');
  if (!list) return;

  const rows = Array.from(list.querySelectorAll('.ws-tool'));
  const areas = Array.from(list.querySelectorAll('.ws-area'));
  const linkOf = (row) => row.querySelector('.ws-tool__link');
  const openRow = () => list.querySelector('.ws-tool.is-open');
  let pending = null;
  let shown = window.location.search;

  /** Counted in mcp-server-page.js. Never what somebody typed. */
  function track(name, data) {
    document.dispatchEvent(new CustomEvent('listing-track', { detail: { name, data } }));
  }

  function openToolsTab() {
    const tab = document.getElementById('tab-tools');
    if (tab.getAttribute('aria-selected') !== 'true') tab.click();
  }

  function revealButtons() {
    main.querySelectorAll('[data-copy], [data-copy-link], [data-issue]').forEach((btn) => { btn.hidden = false; });
  }

  /* ---- Opening a tool ---- */

  function close(row) {
    if (!row) return;
    row.classList.remove('is-open');
    linkOf(row).setAttribute('aria-expanded', 'false');
    const detail = row.querySelector('#toolDetail');
    if (detail) detail.remove();
  }

  /** Closing a tool above moves everything up. Keep the tool that was clicked where it is on the screen. */
  function keepInPlace(row, change) {
    const before = row.getBoundingClientRect().top;
    change();
    window.scrollBy({ top: row.getBoundingClientRect().top - before, behavior: 'instant' });
  }

  async function show(url, { push, from }) {
    if (pending) pending.abort();
    const request = new AbortController();
    pending = request;
    if (from) from.setAttribute('aria-busy', 'true');
    try {
      const res = await fetch(url, { signal: request.signal, headers: { 'X-Tool-Only': '1' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const page = new DOMParser().parseFromString(await res.text(), 'text/html');
      const index = Array.from(page.querySelectorAll('#toolList .ws-tool')).findIndex((row) => row.classList.contains('is-open'));
      const detail = page.getElementById('toolDetail');
      const row = rows[index];
      if (!row || !detail) throw new Error('No tool details in the response');

      const place = () => {
        close(openRow());
        row.removeAttribute('data-more');
        row.closest('.ws-area').removeAttribute('data-more');
        row.classList.add('is-open');
        linkOf(row).setAttribute('aria-expanded', 'true');
        row.append(document.adoptNode(detail));
      };
      if (from) keepInPlace(row, place);
      else place();
      const missing = document.getElementById('toolMissing');
      if (missing) missing.remove();
      revealButtons();
      // Like a normal link, opening the current address again adds no history entry.
      if (push && url !== window.location.href) window.history.pushState(null, '', url);
      shown = window.location.search;
      if (push) track('tool_open');
      else if (shown) {
        openToolsTab();
        row.scrollIntoView();
      }
    } catch (err) {
      if (request.signal.aborted) return;
      // Let the browser load it. After Back or Forward the address already matches, so reload.
      if (window.location.href === url) window.location.reload();
      else window.location.assign(url);
    } finally {
      if (from) from.removeAttribute('aria-busy');
      if (pending === request) pending = null;
    }
  }

  list.addEventListener('click', (e) => {
    const link = e.target.closest('.ws-tool__link');
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const row = link.closest('.ws-tool');
    if (!row.classList.contains('is-open')) {
      show(link.href, { push: true, from: row });
      return;
    }
    if (pending) pending.abort();
    close(row);
    window.history.replaceState(null, '', `${window.location.pathname}#tools`);
    shown = '';
  });

  window.addEventListener('popstate', () => {
    // Also fires for #hash changes, which keep the same tool.
    if (window.location.search !== shown || pending) show(window.location.href, { push: false });
  });

  /* ---- The rest of a long list ---- */

  function showMore(items, focusOn) {
    items.forEach((item) => item.removeAttribute('data-more'));
    const target = items[0] && items[0].querySelector(focusOn);
    if (target) target.focus();
  }

  main.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-show-tools], [data-show-areas], [data-show-improvements]');
    if (!btn) return;
    btn.hidden = true;
    if (btn.hasAttribute('data-show-tools')) showMore(Array.from(btn.closest('.ws-area').querySelectorAll('.ws-tool[data-more]')), 'a');
    else if (btn.hasAttribute('data-show-areas')) showMore(areas.filter((area) => area.hasAttribute('data-more')), 'a');
    else showMore(Array.from(document.querySelectorAll('.ws-improve [data-more]')), 'a, button');
  });

  /* ---- Search and filters ---- */

  const finder = document.getElementById('toolFinder');
  if (finder) {
    const input = document.getElementById('toolSearch');
    const kindButtons = Array.from(finder.querySelectorAll('[data-kind]'));
    const note = document.getElementById('issueNote');
    const status = document.getElementById('toolStatus');
    let kind = '';
    let issue = '';
    let typing = null;

    const applyFilters = () => {
      const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      const filtering = Boolean(words.length || kind || issue);
      const counts = { '': 0 };
      let visible = 0;
      rows.forEach((row) => {
        const matches = words.every((word) => row.dataset.search.includes(word))
          && (!issue || row.dataset.issues.split(' ').includes(issue));
        if (matches) {
          counts[''] += 1;
          counts[row.dataset.kind] = (counts[row.dataset.kind] || 0) + 1;
        }
        row.hidden = !(matches && (!kind || row.dataset.kind === kind));
        if (!row.hidden) visible += 1;
      });
      list.classList.toggle('is-filtering', filtering);
      areas.forEach((area) => {
        const count = area.querySelectorAll('.ws-tool:not([hidden])').length;
        area.hidden = !count;
        const label = area.querySelector('[data-count]');
        if (label) label.textContent = count;
      });
      kindButtons.forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.dataset.kind === kind));
        btn.querySelector('span').textContent = counts[btn.dataset.kind] || 0;
      });
      note.hidden = !issue;
      document.getElementById('toolEmpty').hidden = visible > 0;
      status.textContent = filtering ? `${visible} ${visible === 1 ? 'tool' : 'tools'} found` : '';
      return visible;
    };

    input.addEventListener('input', () => {
      const visible = applyFilters();
      clearTimeout(typing);
      if (input.value.trim()) typing = setTimeout(() => track('tool_search', { results: visible }), 1000);
    });
    kindButtons.forEach((btn) => btn.addEventListener('click', () => {
      kind = btn.dataset.kind;
      applyFilters();
    }));
    list.querySelectorAll('[data-clear]').forEach((btn) => btn.addEventListener('click', () => {
      input.value = '';
      kind = '';
      issue = '';
      applyFilters();
      input.focus();
    }));
    document.querySelectorAll('[data-issue]').forEach((btn) => btn.addEventListener('click', () => {
      input.value = '';
      kind = '';
      issue = btn.dataset.issue;
      note.querySelector('span').textContent = btn.dataset.label;
      applyFilters();
      openToolsTab();
      document.querySelector('.sp-tabs').scrollIntoView();
      const first = rows.find((row) => !row.hidden);
      if (first) linkOf(first).focus({ preventScroll: true });
    }));
    finder.hidden = false;
    // Browsers can restore the typed search after Back or a reload.
    if (input.value) applyFilters();
  }

  /* ---- Copy buttons. The details are replaced on each click, so listen on the page. ---- */

  main.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-copy], [data-copy-link]');
    if (!btn) return;
    const target = btn.dataset.copy ? document.querySelector(btn.dataset.copy) : null;
    const text = target ? target.textContent : linkOf(btn.closest('.ws-tool')).href;
    const label = btn.dataset.label || btn.textContent;
    btn.dataset.label = label;
    const say = (message) => {
      btn.textContent = message;
      setTimeout(() => { btn.textContent = label; }, 1500);
    };
    if (!navigator.clipboard) say('Couldn’t copy');
    else navigator.clipboard.writeText(text).then(() => say('Copied'), () => say('Couldn’t copy'));
  });

  revealButtons();
  // With #inspector the browser goes to the opened tool by itself. Links without it need this.
  const asked = !window.location.hash && new URLSearchParams(shown).has('tool') && openRow();
  if (asked) asked.scrollIntoView({ behavior: 'instant' });
})();
