/**
 * WebMCP site page: open a tool without leaving your place in the list, and
 * search or filter the list. Every tool is a normal link and phones switch
 * between list and tool from the server, so the page works without this script.
 */
(function () {
  const main = document.getElementById('main');
  const list = document.getElementById('toolList');
  if (!list || !document.getElementById('toolDetail')) return;

  // One column below this width: list or tool, not both. Matches webmcp-directory.css.
  const phone = window.matchMedia('(max-width: 959px)');
  const links = Array.from(list.querySelectorAll('a'));
  const groups = Array.from(list.querySelectorAll('details'));
  let pending = null;
  let shown = window.location.search;
  let listPlace = null;

  /* ---- Opening a tool ---- */

  function showCurrentInList() {
    const link = links.find((a) => a.hasAttribute('aria-current'));
    if (!link || link.hidden) return;
    const group = link.closest('details');
    if (group) group.open = true;
    const box = list.getBoundingClientRect();
    const row = link.getBoundingClientRect();
    if (!box.height || (row.top >= box.top + 44 && row.bottom <= box.bottom)) return;
    list.scrollTop += row.top - box.top - (box.height - row.height) / 2;
  }

  function revealButtons() {
    document.querySelectorAll('[data-copy], [data-copy-link], [data-issue]').forEach((btn) => { btn.hidden = false; });
  }

  async function show(url, { push }) {
    if (pending) pending.abort();
    const request = new AbortController();
    pending = request;
    const current = document.getElementById('toolDetail');
    current.setAttribute('aria-busy', 'true');
    try {
      const res = await fetch(url, { signal: request.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const page = new DOMParser().parseFromString(await res.text(), 'text/html');
      const next = page.getElementById('toolDetail');
      if (!next) throw new Error('No tool details in the response');
      const view = page.getElementById('main').dataset.view;
      const index = Array.from(page.querySelectorAll('#toolList a')).findIndex((a) => a.hasAttribute('aria-current'));

      // After Forward the browser has already moved the page, so keep the place saved earlier.
      if (push && view === 'tool' && main.dataset.view === 'list') listPlace = [window.scrollY, list.scrollTop];
      const cameFrom = links.find((a) => a.hasAttribute('aria-current'));
      current.replaceWith(document.adoptNode(next));
      main.dataset.view = view;
      links.forEach((link, i) => {
        if (i === index) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
      revealButtons();
      // Like a normal link, opening the current address again adds no history entry.
      if (push && url !== window.location.href) window.history.pushState(null, '', url);
      shown = window.location.search;

      if (phone.matches && view === 'list') {
        if (listPlace) {
          window.scrollTo(0, listPlace[0]);
          list.scrollTop = listPlace[1];
        }
        if (push && cameFrom) cameFrom.focus({ preventScroll: true });
        return;
      }
      showCurrentInList();
      if (push) next.focus({ preventScroll: true });
      const top = next.getBoundingClientRect().top;
      if (phone.matches) window.scrollTo(0, 0);
      else if (push && (top < 0 || top > window.innerHeight / 2)) next.scrollIntoView({ block: 'start' });
    } catch (err) {
      if (request.signal.aborted) return;
      // Let the browser load it. After Back or Forward the address already matches, so reload.
      if (window.location.href === url) window.location.reload();
      else window.location.assign(url);
    } finally {
      if (pending === request) {
        pending = null;
        current.removeAttribute('aria-busy');
      }
    }
  }

  main.addEventListener('click', (e) => {
    const link = e.target.closest('#toolList a, .webmcp-tool-detail__back');
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    show(link.href, { push: true });
  });

  window.addEventListener('popstate', () => {
    // Also fires for #hash changes, which keep the same tool.
    if (window.location.search !== shown || pending) show(window.location.href, { push: false });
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
    let closedBefore = null;

    const applyFilters = () => {
      const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      const filtering = Boolean(words.length || kind || issue);
      const counts = { '': 0 };
      let visible = 0;
      links.forEach((link) => {
        const matches = words.every((word) => link.dataset.search.includes(word))
          && (!issue || link.dataset.issues.split(' ').includes(issue));
        if (matches) {
          counts[''] += 1;
          counts[link.dataset.kind] = (counts[link.dataset.kind] || 0) + 1;
        }
        link.hidden = !(matches && (!kind || link.dataset.kind === kind));
        if (!link.hidden) visible += 1;
      });

      // Matches in a closed group would be invisible, so open all groups while filtering.
      if (filtering && !closedBefore) closedBefore = groups.filter((group) => !group.open);
      groups.forEach((group) => {
        const count = group.querySelectorAll('a:not([hidden])').length;
        group.hidden = !count;
        group.querySelector('[data-count]').textContent = count;
        if (filtering) group.open = true;
      });
      if (!filtering && closedBefore) {
        closedBefore.forEach((group) => { group.open = false; });
        closedBefore = null;
      }

      kindButtons.forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.dataset.kind === kind));
        btn.querySelector('span').textContent = counts[btn.dataset.kind] || 0;
      });
      note.hidden = !issue;
      document.getElementById('toolEmpty').hidden = visible > 0;
      status.textContent = filtering ? `${visible} ${visible === 1 ? 'tool' : 'tools'} found` : '';
      list.scrollTop = 0;
    };

    input.addEventListener('input', applyFilters);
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
      document.getElementById('inspector').scrollIntoView({ block: 'start' });
      const first = links.find((link) => !link.hidden);
      if (first) first.focus({ preventScroll: true });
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
    const current = links.find((link) => link.hasAttribute('aria-current'));
    const text = target ? target.textContent : (current ? current.href : window.location.href);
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
  showCurrentInList();
})();
