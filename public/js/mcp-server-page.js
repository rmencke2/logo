/**
 * MCP server detail — copy install / endpoint to clipboard, and count the clicks that matter.
 */
(function () {
  /**
   * One Google Analytics event per click, such as listing_connect_copy. `layout` tells the old page from a new one.
   * Without the tag (blocked, or not loaded yet) nothing is counted and the page works the same.
   */
  function track(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const el = event.target.closest('[data-track]');
    if (!el || typeof window.gtag !== 'function') return;
    const from = el.closest('[data-track-from]');
    const page = el.closest('[data-listing]');
    try {
      window.gtag('event', 'listing_' + el.getAttribute('data-track'), {
        listing: page ? page.getAttribute('data-listing') : '',
        from: from ? from.getAttribute('data-track-from') : '',
        layout: '1',
      });
    } catch (_) { /* counting must never stop a click */ }
  }
  document.addEventListener('click', track);
  document.addEventListener('auxclick', track);

  function flashCopied(btn) {
    const original = btn.getAttribute('data-label') || btn.textContent;
    btn.setAttribute('data-label', original);
    btn.textContent = 'Copied ✓';
    setTimeout(() => {
      btn.textContent = btn.getAttribute('data-label') || 'Copy';
    }, 1800);
  }

  document.querySelectorAll('[data-install-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const id = tab.getAttribute('data-install-tab');
      document.querySelectorAll('[data-install-tab]').forEach((btn) => {
        const on = btn === tab;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      document.querySelectorAll('[data-install-panel]').forEach((panel) => {
        panel.hidden = panel.getAttribute('data-install-panel') !== id;
      });
    });
  });

  document.querySelectorAll('[data-copy-install]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const fromCode = btn.closest('.mcp-terminal') && btn.closest('.mcp-terminal').querySelector('code');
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
