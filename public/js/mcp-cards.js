/**
 * Client-side MCP server card HTML.
 * - renderMcpServerCard: legacy editorial card (topic pages)
 * - mcpDirectoryCards: results and category links on /mcp and /mcp/all
 */
(function (global) {
  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function handshakeChip(s) {
    const status = s.quality && s.quality.live_status;
    if (!status || status === 'local_unprobed') return '';
    const color =
      status === 'live_ok' ? '#4f46e5' : status === 'auth_required' ? '#d97706' : '#6b7280';
    return (
      '<span class="mcp-hs-chip" title="MCP handshake — not a SAFE badge">' +
      '<span class="mcp-hs-chip__l">MCP handshake</span>' +
      '<span class="mcp-hs-chip__r" style="background:' +
      color +
      '">' +
      esc(status) +
      '</span></span>'
    );
  }

  function safeLogoSrc(url) {
    const value = String(url || '').trim();
    if (!value) return '';
    const lower = value.toLowerCase();
    if (lower.indexOf('clearbit') !== -1 || lower.indexOf('/s2/favicons') !== -1) return '';
    return value;
  }

  function logoHtml(s, opts) {
    const options = opts || {};
    const registry = Boolean(options.registry);
    const cs = s.categoryStyle || {};
    const logoUrl = safeLogoSrc(s.logoUrl);
    const logoFallbackUrl = safeLogoSrc(s.logoFallbackUrl);
    const src = logoUrl || logoFallbackUrl;
    const dataFallback =
      logoUrl && logoFallbackUrl ? ' data-fallback="' + esc(logoFallbackUrl) + '"' : '';
    const img = src
      ? '<img class="mcp-logo-img" src="' +
        esc(src) +
        '"' +
        dataFallback +
        ' alt="" width="38" height="38" loading="lazy" decoding="async" referrerpolicy="no-referrer">'
      : '';
    const fallbackVisible = src ? '' : ' is-visible';
    const initial = esc(s.logoInitial || (s.name || '?').charAt(0).toUpperCase());

    if (registry) {
      const official = Boolean(s.official);
      return (
        '<div class="dir-card__icon' +
        (official ? ' dir-card__icon--official' : '') +
        '"' +
        (official
          ? ''
          : ' style="background:' +
            esc(cs.tileBg || '#f0efe9') +
            ';color:' +
            esc(cs.tileText || '#6d707a') +
            '"') +
        '>' +
        img +
        '<span class="mcp-logo-fallback' +
        fallbackVisible +
        '" aria-hidden="true">' +
        initial +
        '</span></div>'
      );
    }

    return (
      '<div class="mcp-logo-wrap"><div class="mcp-logo" style="--mcp-tile-bg:' +
      esc(cs.tileBg || '#3B82F6') +
      ';--mcp-tile-text:' +
      esc(cs.tileText || '#fff') +
      ';">' +
      img +
      '<span class="mcp-logo-fallback' +
      fallbackVisible +
      '" aria-hidden="true" style="background:' +
      esc(cs.tileBg || '#3B82F6') +
      ';color:' +
      esc(cs.tileText || '#fff') +
      ';">' +
      initial +
      '</span></div></div>'
    );
  }

  function renderMcpServerCard(s) {
    const cs = s.categoryStyle || {};
    const toolList = s.tools || [];
    const tools = toolList.slice(0, 4);
    const extra = toolList.length - tools.length;
    const toolHtml = toolList.length
      ? tools
          .map(
            (t) =>
              '<span class="mcp-tool-pill" title="' +
              esc(t.description || t.name) +
              '">' +
              esc(t.name) +
              '</span>',
          )
          .join('') +
        (extra > 0 ? '<span class="mcp-tool-pill muted">+' + extra + ' more</span>' : '')
      : '<span class="mcp-tool-pill muted">Tools on detail page</span>';
    const stars =
      s.stars > 0
        ? '<span class="mcp-badge-stars">★ ' + esc(Number(s.stars).toLocaleString()) + '</span>'
        : '';
    const transportClass = s.isRemote ? 'remote' : 'local';

    return (
      '<a class="mcp-card" href="/mcp/' +
      esc(s.slug) +
      '" style="--mcp-cat-border:' +
      esc(cs.border || '#3B82F6') +
      ';--mcp-cat-border-dark:' +
      esc(cs.borderDark || cs.border || '#3B82F6') +
      ';--mcp-cat-badge-bg:' +
      esc(cs.badgeBg || '#EFF6FF') +
      ';--mcp-cat-badge-text:' +
      esc(cs.badgeText || '#1D4ED8') +
      ';--mcp-cat-badge-bg-dark:' +
      esc(cs.badgeBgDark || cs.badgeBg || '#EFF6FF') +
      ';--mcp-cat-badge-text-dark:' +
      esc(cs.badgeTextDark || cs.badgeText || '#1D4ED8') +
      '">' +
      '<div class="mcp-card-body">' +
      '<div class="mcp-card-top">' +
      logoHtml(s) +
      '<div class="mcp-card-title-wrap">' +
      '<h2 class="mcp-card-title">' +
      esc(s.name) +
      '</h2>' +
      '<div class="mcp-card-meta">' +
      handshakeChip(s) +
      '<span class="mcp-badge-cat">' +
      esc(s.category) +
      '</span>' +
      stars +
      '</div></div>' +
      '<span class="mcp-badge-transport mcp-badge-transport--' +
      transportClass +
      '">' +
      esc(s.transportBadge || (s.isRemote ? 'Remote' : 'Local')) +
      '</span></div>' +
      '<p class="mcp-card-desc">' +
      esc(s.description) +
      '</p>' +
      '<div class="mcp-tools">' +
      toolHtml +
      '</div></div></a>'
    );
  }

  /** Wraps the start of each word that matches the search. Escapes everything. */
  function highlight(text, words) {
    const value = String(text || '');
    const list = (words || []).filter(function (word) { return word.length > 1; });
    if (!list.length) return esc(value);
    const pattern = list
      .sort(function (a, b) { return b.length - a.length; })
      .map(function (word) { return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); })
      .join('|');
    // Only at the start of a word, as the search matches: "send" in "sender", not in "Resend".
    const matcher = new RegExp('(^|[^\\p{L}\\p{N}])(' + pattern + ')', 'giu');
    let html = '';
    let from = 0;
    let found;
    while ((found = matcher.exec(value))) {
      const start = found.index + found[1].length;
      html += esc(value.slice(from, start)) + '<mark>' + esc(found[2]) + '</mark>';
      from = matcher.lastIndex;
    }
    return html + esc(value.slice(from));
  }

  const STATUS_TEXT = {
    live_ok: 'Responding',
    auth_required: 'Sign-in required',
    unreachable: 'Not responding',
  };

  /** One server in the directory: a card while browsing, a row in search results (CSS decides). */
  function renderResultRow(s, words) {
    const tile = s.tile || [];
    const status = STATUS_TEXT[s.status];
    const facts = [];
    if (s.category) facts.push('<span>' + esc(s.category) + '</span>');
    if (s.tool_count) facts.push('<span>' + s.tool_count + (s.tool_count === 1 ? ' tool' : ' tools') + '</span>');
    facts.push('<span>' + esc(s.transport) + '</span>');
    if (status) {
      facts.push('<span class="dir-row__status dir-row__status--' + esc(s.status) + '">' + status + '</span>');
    }
    if (s.trust) facts.push('<span class="trust-chip trust-chip--' + esc(s.trust.tier) + '">' + esc(s.trust.label) + '</span>');
    const matched = (s.matched_tools || []).length
      ? '<p class="dir-row__tools"><span>Matching tools</span> ' +
        s.matched_tools.map(function (name) { return '<code>' + highlight(name, words) + '</code>'; }).join(' ') +
        '</p>'
      : '';
    return (
      '<li class="dir-row"><span class="dir-row__icon" aria-hidden="true" style="--tile:' + esc(tile[0]) +
      ';--tile-text:' + esc(tile[1]) + ';--tile-dark:' + esc(tile[2]) + ';--tile-text-dark:' + esc(tile[3]) + '">' +
      esc(Array.from(String(s.name || '?'))[0].toUpperCase()) +
      '</span><div class="dir-row__body"><h3 class="dir-row__name"><a href="/mcp/' + encodeURIComponent(s.slug) + '">' +
      highlight(s.name, words) + '</a>' +
      (s.official ? ' <span class="dir-row__badge">Official</span>' : '') +
      (s.in_top_100 ? ' <span class="dir-row__badge dir-row__badge--top">Top 100</span>' : '') +
      '</h3><p class="dir-row__desc">' + highlight(s.description, words) + '</p>' + matched +
      '<p class="dir-row__facts">' + facts.join('') + '</p></div></li>'
    );
  }

  function renderResultRows(servers, words) {
    return (servers || []).map(function (s) { return renderResultRow(s, words); }).join('');
  }

  /** Links, so they also work without JavaScript. */
  function renderCategoryPills(result, path) {
    const queryApi = global.mcpDirectoryQuery || require('./mcp-directory-query');
    const state = result.state;
    if (!result.total_any_category && state.category === 'All') return '';
    const all = [{ name: 'All', count: result.total_any_category }].concat(result.categories || []);
    return all
      .map(function (category) {
        const active = category.name === state.category;
        const qs = queryApi.toQueryString(Object.assign({}, state, { category: category.name }));
        return (
          '<a class="dir-pill' + (active ? ' is-active' : '') + '" href="' + esc(path + (qs ? '?' + qs : '')) +
          '" data-category="' + esc(category.name) + '"' + (active ? ' aria-current="true"' : '') + '>' +
          esc(category.name) + ' <span class="dir-pill__count">' + category.count.toLocaleString('en-US') + '</span></a>'
        );
      })
      .join('');
  }

  global.renderMcpServerCard = renderMcpServerCard;
  global.mcpDirectoryCards = { renderResultRows: renderResultRows, renderCategoryPills: renderCategoryPills };
  // The server renders the first page of results with the same functions.
  if (typeof module !== 'undefined' && module.exports) module.exports = global.mcpDirectoryCards;
})(typeof window !== 'undefined' ? window : globalThis);
