/**
 * The page of one MCP server or one WebMCP site — tabs, copying, and counting the clicks that matter.
 */
(function () {
  /**
   * One Google Analytics event per click, such as listing_connect_copy. `layout` tells this page (2) from the one before January 2027 (1).
   * Without the tag (blocked, or not loaded yet) nothing is counted and the page works the same.
   */
  function send(name, page, data) {
    if (typeof window.gtag !== 'function') return;
    try {
      window.gtag('event', 'listing_' + name, {
        listing: page ? page.getAttribute('data-listing') : '',
        type: (page && page.getAttribute('data-listing-type')) || 'mcp',
        layout: '2',
        ...data,
      });
    } catch (_) { /* counting must never stop a click */ }
  }

  function track(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const el = event.target.closest('[data-track]');
    if (!el) return;
    const from = el.closest('[data-track-from]');
    const ad = el.closest('[data-sponsor]');
    send(el.getAttribute('data-track'), el.closest('[data-listing]'), {
      from: from ? from.getAttribute('data-track-from') : '',
      ...(ad && { sponsor: ad.getAttribute('data-sponsor') }),
    });
  }
  // What is not one click, such as a search. Sent by the scripts of the page.
  document.addEventListener('listing-track', (event) => send(event.detail.name, document.querySelector('[data-listing]'), event.detail.data));
  document.addEventListener('click', track);
  document.addEventListener('auxclick', track);

  // One view when at least half of the ad has been on the screen for a second
  const ad = document.querySelector('[data-sponsor]');
  if (ad && 'IntersectionObserver' in window) {
    let timer = null;
    const watcher = new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (!entry.isIntersecting) return;
      timer = setTimeout(() => {
        watcher.disconnect();
        send('sponsor_view', ad.closest('[data-listing]'), { sponsor: ad.getAttribute('data-sponsor') });
      }, 1000);
    }, { threshold: 0.5 });
    watcher.observe(ad);
  }

  function flashCopied(btn) {
    const original = btn.getAttribute('data-label') || btn.textContent;
    btn.setAttribute('data-label', original);
    btn.textContent = 'Copied ✓';
    setTimeout(() => {
      btn.textContent = btn.getAttribute('data-label') || 'Copy';
    }, 1800);
  }

  /** One row of tabs: click, arrow keys, Home and End. `show` returns false when it does not know the tab. */
  function tabRow(tabs, onShow) {
    const visible = () => tabs.filter((tab) => !tab.hidden);
    // Without this script every tab can be reached with the Tab key
    tabs.forEach((tab) => { tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1; });
    function show(tab, focus) {
      if (!tab) return false;
      tabs.forEach((other) => {
        const on = other === tab;
        other.setAttribute('aria-selected', String(on));
        other.tabIndex = on ? 0 : -1;
        document.getElementById(other.getAttribute('aria-controls')).classList.toggle('is-active', on);
      });
      if (focus) tab.focus();
      if (onShow) onShow(tab);
      return true;
    }
    tabs.forEach((tab) => {
      tab.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        show(tab);
      });
      tab.addEventListener('keydown', (event) => {
        const list = visible();
        const at = list.indexOf(tab);
        if (event.key === ' ') { event.preventDefault(); show(tab); return; }
        const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: list.length - 1 }[event.key];
        if (to === undefined || event.metaKey || event.ctrlKey || event.altKey) return;
        event.preventDefault();
        show(list[(to + list.length) % list.length], true);
      });
    });
    return show;
  }

  // The address keeps the open tab, so a link to it can be shared. It adds no step to the Back button.
  const pageTabs = Array.from(document.querySelectorAll('[data-page-tab]'));
  const showPage = tabRow(pageTabs, (tab) => history.replaceState(history.state, '', tab.getAttribute('href')));

  /** Opens what an address such as #tools, #trust or #newsletter points at, wherever it is. */
  function reveal(hash) {
    const target = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return null;
    const panel = target.closest('.sp-panel');
    if (panel && !panel.classList.contains('is-active')) showPage(pageTabs.find((tab) => tab.getAttribute('aria-controls') === panel.id));
    if (target.tagName === 'DETAILS') target.open = true;
    return target;
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]:not([data-page-tab])');
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // Before the browser scrolls: it cannot scroll to something hidden
    const target = reveal(link.getAttribute('href'));
    if (!target) return;
    if (target.matches('.sp-panel')) {
      event.preventDefault();
      const tab = document.getElementById(target.getAttribute('aria-labelledby'));
      tab.focus({ preventScroll: true });
      tab.parentElement.scrollIntoView();
    } else if (target.id === 'install') {
      setTimeout(() => target.querySelector('h2').focus({ preventScroll: true }), 0);
    }
  });
  function openFromAddress() {
    let target = null;
    try { target = reveal(location.hash); } catch (_) { /* an address we cannot read opens the first tab */ }
    if (target) target.scrollIntoView();
  }
  window.addEventListener('hashchange', openFromAddress);
  if (location.hash) openFromAddress();

  const clientTabs = Array.from(document.querySelectorAll('[data-install-tab]'));
  const showClient = tabRow(clientTabs);
  const moreButton = document.querySelector('[data-show-more]');
  if (moreButton) {
    moreButton.addEventListener('click', () => {
      const more = clientTabs.filter((tab) => tab.hasAttribute('data-more'));
      more.forEach((tab) => { tab.hidden = false; });
      moreButton.hidden = true;
      showClient(more[0], true);
    });
  }

  document.querySelectorAll('[data-copy-install]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const fromCode = btn.closest('.sp-copy') && btn.closest('.sp-copy').querySelector('code');
      const text = btn.getAttribute('data-copy-text') || (fromCode && fromCode.textContent) || '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        flashCopied(btn);
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        flashCopied(btn);
      }
    });
  });
})();
