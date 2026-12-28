/**
 * MCP directory page. The server searches the full catalog and renders the first page;
 * this keeps the results in step with the search box and filters without a reload.
 */
(function () {
  const queryApi = window.mcpDirectoryQuery;
  const cards = window.mcpDirectoryCards;
  const page = document.getElementById('mcpDirectory');
  const form = document.getElementById('mcpSearchForm');
  if (!page || !form || !queryApi || !cards) return;

  const TYPING_PAUSE_MS = 160;
  const el = function (id) { return document.getElementById(id); };
  const searchEl = el('mcpSearch');
  const resultsEl = el('mcpResults');
  const titleEl = el('mcpResultsTitle');
  const noteEl = el('mcpResultsNote');
  const announceEl = el('mcpAnnounce');
  const pillsEl = el('mcpFilters');
  const moreEl = el('mcpLoadMore');
  const emptyEl = el('mcpEmpty');
  const clearEl = el('mcpClear');
  const errorEl = el('mcpError');
  const sortEl = el('mcpSort');
  const sortCaptionEl = el('mcpSortCaption');
  const filterCountEl = el('mcpFilterCount');
  const filtersPanel = el('mcpFilterPanel');
  const selects = { status: el('mcpStatus'), verified: el('mcpVerified'), auth: el('mcpAuth'), transport: el('mcpTransport'), quality: el('mcpQuality'), sort: sortEl };
  // These are on the page only when there is trust data.
  const hasTrust = Boolean(el('mcpTrustTier'));
  if (hasTrust) Object.assign(selects, { tier: el('mcpTrustTier'), publisher: el('mcpPublisher'), login: el('mcpLogin'), works: el('mcpWorks') });
  const scope = page.dataset.scope;

  function stateFromUrl() {
    const parsed = queryApi.parseDirectoryQuery(Object.fromEntries(new URLSearchParams(window.location.search)));
    return hasTrust ? parsed : queryApi.withoutTrust(parsed);
  }

  let sortCaptions = {};
  try {
    sortCaptions = JSON.parse(sortCaptionEl.getAttribute('data-captions') || '{}');
  } catch (err) {
    sortCaptions = {};
  }

  let state = stateFromUrl();
  let shown = Number(moreEl.dataset.shown) || 0;
  /** The query whose rows are on the page. Differs from `state` while a new one loads. */
  let rendered = queryApi.toQueryString(state);
  let timer = null;
  let request = null;

  function syncControls() {
    if (document.activeElement !== searchEl) searchEl.value = state.q;
    Object.keys(selects).forEach(function (key) { selects[key].value = state[key]; });
    const relevance = sortEl.querySelector('option[value="relevance"]');
    relevance.hidden = relevance.disabled = !state.q;
  }

  function updateSortCaption(key) {
    sortCaptionEl.textContent = sortCaptions[key] || '';
  }

  function show(result, append) {
    if (append) resultsEl.insertAdjacentHTML('beforeend', cards.renderResultRows(result.servers, result.highlight));
    else resultsEl.innerHTML = cards.renderResultRows(result.servers, result.highlight);
    shown = result.offset + result.servers.length;

    // Searching puts the results first: the rest of the page steps aside.
    page.classList.toggle('is-searching', Boolean(state.q));
    titleEl.textContent = result.title;
    noteEl.textContent = result.note;
    noteEl.hidden = !result.note;
    announceEl.textContent = result.title + '. ' + result.note;
    pillsEl.innerHTML = cards.renderCategoryPills(result, window.location.pathname);
    moreEl.hidden = shown >= result.total;
    emptyEl.hidden = result.total > 0;
    clearEl.hidden = !queryApi.directoryQueryIsFiltered(state);
    const count = queryApi.activeFilterCount(state);
    filterCountEl.textContent = count || '';
    filterCountEl.hidden = !count;
    updateSortCaption(result.caption_key);
  }

  function load(wantMore) {
    const query = queryApi.toQueryString(state);
    const append = wantMore === true && query === rendered;
    clearTimeout(timer);
    if (request) request.abort();
    const current = (request = new AbortController());
    const params = new URLSearchParams(query);
    params.set('scope', scope);
    if (append) params.set('offset', String(shown));
    errorEl.hidden = true;
    page.setAttribute('aria-busy', 'true');
    return fetch('/api/mcp/directory?' + params, { signal: current.signal })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (result) {
        if (current !== request) return;
        const firstNew = resultsEl.children.length;
        // The server could not use the trust filters. Do not leave them switched on.
        if (result.trust_filter_ignored) change(queryApi.withoutTrust(state), false);
        show(result, append);
        rendered = queryApi.toQueryString(state);
        if (append && resultsEl.children[firstNew]) resultsEl.children[firstNew].querySelector('a').focus({ preventScroll: true });
      })
      .catch(function (err) {
        if (err.name !== 'AbortError' && current === request) errorEl.hidden = false;
      })
      .finally(function () {
        if (current === request) page.removeAttribute('aria-busy');
      });
  }

  /** `newEntry` adds a history step, so Back undoes a filter. Typing does not add one per letter. */
  function change(patch, newEntry) {
    const hadQuery = Boolean(state.q);
    const next = Object.assign({}, state, patch);
    // The default order depends on whether there is a search.
    if (Boolean(next.q) !== hadQuery && state.sort === queryApi.defaultSort(state.q)) next.sort = queryApi.defaultSort(next.q);
    state = queryApi.parseDirectoryQuery(next);
    const qs = queryApi.toQueryString(state);
    const url = window.location.pathname + (qs ? '?' + qs : '');
    if (url !== window.location.pathname + window.location.search) {
      history[newEntry ? 'pushState' : 'replaceState'](null, '', url);
    }
    syncControls();
  }

  searchEl.addEventListener('input', function () {
    if (searchEl.value.trim() === state.q) return;
    // Starting a search is one history step, so Back returns to the list.
    change({ q: searchEl.value }, !state.q);
    clearTimeout(timer);
    if (request) request.abort();
    timer = setTimeout(load, TYPING_PAUSE_MS);
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    change({ q: searchEl.value }, false);
    load();
    // Closes the phone keyboard, which covers the results.
    if (window.matchMedia('(pointer: coarse)').matches) searchEl.blur();
  });

  Object.keys(selects).forEach(function (key) {
    selects[key].addEventListener('change', function () {
      const patch = {};
      patch[key] = selects[key].value;
      change(patch, true);
      load();
    });
  });

  pillsEl.addEventListener('click', function (event) {
    const pill = event.target.closest('[data-category]');
    if (!pill || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const category = pill.dataset.category;
    change({ category: category }, true);
    load().then(function () {
      const again = pillsEl.querySelector('[data-category="' + CSS.escape(category) + '"]');
      if (again) again.focus({ preventScroll: true });
    });
  });

  function clearAll(event) {
    event.preventDefault();
    searchEl.value = '';
    change(queryApi.parseDirectoryQuery({}), true);
    load();
    searchEl.focus();
  }
  clearEl.addEventListener('click', clearAll);
  el('mcpClearEmpty').addEventListener('click', clearAll);
  el('mcpRetry').addEventListener('click', function () { load(); });
  moreEl.addEventListener('click', function (event) {
    event.preventDefault();
    load(true);
  });

  window.addEventListener('popstate', function () {
    state = stateFromUrl();
    searchEl.value = state.q;
    syncControls();
    load();
  });

  document.addEventListener('click', function (event) {
    if (filtersPanel.open && !filtersPanel.contains(event.target)) filtersPanel.open = false;
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && filtersPanel.open) {
      filtersPanel.open = false;
      filtersPanel.querySelector('summary').focus();
    }
    const typing = /^(input|textarea|select)$/i.test(event.target.tagName) || event.target.isContentEditable;
    if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      searchEl.focus();
      searchEl.select();
    }
  });

  syncControls();
})();
