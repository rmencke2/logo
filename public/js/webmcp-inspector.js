/**
 * WebMCP site page: open a tool without leaving your place in the list.
 * Every tool is a normal link, so the page still works without this script.
 */
(function () {
  const list = document.querySelector('.webmcp-tool-list');
  if (!list || !document.getElementById('toolDetail')) return;

  // One column below this width: the details sit under the list. Matches webmcp-directory.css.
  const stacked = window.matchMedia('(max-width: 959px)');
  let pending = null;
  let shown = window.location.search;

  function links() {
    return Array.from(list.querySelectorAll('a'));
  }

  function scrollListTo(link) {
    const top = link.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + link.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = top - (list.clientHeight - link.offsetHeight) / 2;
    }
  }

  function markActive(index) {
    links().forEach((link, i) => {
      link.classList.toggle('is-active', i === index);
      if (i === index) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    if (index >= 0) scrollListTo(links()[index]);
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
      const index = Array.from(page.querySelectorAll('.webmcp-tool-list a')).findIndex((a) => a.hasAttribute('aria-current'));

      current.replaceWith(document.adoptNode(next));
      markActive(index);
      // Like a normal link, opening the current address again adds no history entry.
      if (push && url !== window.location.href) window.history.pushState(null, '', url);
      shown = window.location.search;
      if (push) {
        next.focus({ preventScroll: true });
        const top = next.getBoundingClientRect().top;
        if (stacked.matches || top < 0 || top > window.innerHeight / 2) next.scrollIntoView({ block: 'start' });
      }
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

  list.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    show(link.href, { push: true });
  });

  window.addEventListener('popstate', () => {
    // Also fires for #hash changes, which keep the same tool.
    if (window.location.search !== shown || pending) show(window.location.href, { push: false });
  });

  // The details are replaced on each click, so listen on the document.
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('#copySchemaBtn');
    const schema = document.getElementById('rawSchema');
    if (!btn || !schema) return;
    navigator.clipboard.writeText(schema.textContent || '').then(() => {
      btn.textContent = 'Copied';
      setTimeout(() => { btn.textContent = 'Copy JSON'; }, 1200);
    }, () => { btn.textContent = 'Copy failed'; });
  });

  const active = list.querySelector('[aria-current]');
  if (active) scrollListTo(active);
})();
