/**
 * Homepage registry interactions:
 * - search suggestions from the full catalog
 * - server count-up (DOM-only)
 * Theme/nav live in registry.js
 */
(function () {
  const body = document.body;
  if (!body.classList.contains('home-page')) return;

  const countEl = document.getElementById('homeServerCount');
  const form = document.getElementById('homeHeroSearch');
  const searchInput = document.getElementById('homeMcpSearch');
  const suggestEl = document.getElementById('homeSuggest');

  // Matching servers from the full catalog while typing. Enter opens the results page.
  if (form && searchInput && suggestEl) {
    let timer = null;
    let request = null;

    const close = () => {
      clearTimeout(timer);
      if (request) request.abort();
      suggestEl.hidden = true;
    };

    const addLink = (href, name, detail) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      const strong = document.createElement('b');
      link.href = href;
      strong.textContent = name;
      link.append(strong);
      if (detail) {
        const span = document.createElement('span');
        span.textContent = detail;
        link.append(span);
      }
      item.append(link);
      suggestEl.append(item);
    };

    const suggest = async (q) => {
      const current = new AbortController();
      request = current;
      try {
        const res = await fetch(`/api/mcp/directory?limit=6&q=${encodeURIComponent(q)}`, { signal: current.signal });
        if (!res.ok) return;
        const result = await res.json();
        if (current !== request || !form.contains(document.activeElement)) return;
        suggestEl.textContent = '';
        result.servers.forEach((server) => addLink(`/mcp/${encodeURIComponent(server.slug)}`, server.name, server.description));
        if (result.total > result.servers.length) {
          addLink(`/mcp?q=${encodeURIComponent(q)}`, `See all ${result.total.toLocaleString('en-US')} results`);
        } else if (!result.total) {
          addLink('/mcp/submit', result.title, 'Add this server to the directory');
        }
        suggestEl.hidden = false;
        document.getElementById('homeSuggestStatus').textContent = result.title;
      } catch {
        // Suggestions are a shortcut. The form still works without them.
      }
    };

    searchInput.addEventListener('input', () => {
      close();
      const q = searchInput.value.trim();
      if (q.length >= 2) timer = setTimeout(() => suggest(q), 160);
    });

    form.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !suggestEl.hidden) {
        event.preventDefault();
        searchInput.focus();
        close();
        return;
      }
      if (suggestEl.hidden || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
      event.preventDefault();
      const stops = [searchInput, ...suggestEl.querySelectorAll('a')];
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const at = Math.max(stops.indexOf(document.activeElement), 0);
      stops[(at + step + stops.length) % stops.length].focus();
    });

    form.addEventListener('focusout', (event) => {
      if (!form.contains(event.relatedTarget)) close();
    });
    // Safari does not focus a clicked link, so keep the list open for the click.
    suggestEl.addEventListener('mousedown', (event) => event.preventDefault());
  }

  // Count-up: write textContent in rAF only — never drive via framework state.
  if (countEl) {
    const target = Number(countEl.getAttribute('data-target') || countEl.textContent.replace(/,/g, '')) || 0;
    const dur = 1400;
    const start = performance.now();
    const fmt = (n) => n.toLocaleString('en-US');
    countEl.textContent = '0';
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      countEl.textContent = fmt(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // Sync footer language selector with hidden i18n select if present
  const footerLang = document.getElementById('homeLanguageSelector');
  const hiddenLang = document.getElementById('languageSelector');
  if (footerLang && hiddenLang) {
    footerLang.value = hiddenLang.value || 'en';
    footerLang.addEventListener('change', () => {
      hiddenLang.value = footerLang.value;
      hiddenLang.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
})();
