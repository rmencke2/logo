/**
 * Badge and alert controls for a listing owner. Used after claiming and on My listings.
 */
(function () {
  function el(tag, props, children) {
    const node = Object.assign(document.createElement(tag), props || {});
    (children || []).forEach((child) => node.append(child));
    return node;
  }

  async function copy(text, button) {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Select the text to copy it';
    }
    setTimeout(() => { button.textContent = 'Copy Markdown'; }, 1800);
  }

  function badgeBlock(listing) {
    const button = el('button', { type: 'button', className: 'mcp-submit-btn', textContent: 'Copy Markdown' });
    button.addEventListener('click', () => copy(listing.badge.markdown, button));
    const preview = el('img', { alt: 'MCP server status', height: 20 });
    preview.src = `/api/v1/probe/badge?slug=${encodeURIComponent(listing.slug)}&preview=1`;
    return el('div', { className: 'mcp-owner-tool' }, [
      el('p', {}, [el('strong', { textContent: 'Add the status badge to your README' })]),
      el('p', {}, [preview]),
      el('code', { className: 'mcp-owner-tool__code', textContent: listing.badge.markdown }),
      button,
    ]);
  }

  function alertBlock(listing, csrf) {
    const input = el('input', { type: 'checkbox', checked: Boolean(listing.alertsOn) });
    const status = el('span', { className: 'mcp-listing-muted' });
    status.setAttribute('role', 'status');
    input.addEventListener('change', async () => {
      const enabled = input.checked;
      input.disabled = true;
      status.textContent = ' Saving…';
      try {
        const res = await fetch(`/api/mcp/alerts/${encodeURIComponent(listing.slug)}`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
          body: JSON.stringify({ enabled }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not save');
        status.textContent = enabled ? ' Alerts are on.' : ' Alerts are off.';
      } catch (err) {
        input.checked = !enabled;
        status.textContent = ` ${err.message}`;
      } finally {
        input.disabled = false;
      }
    });
    return el('div', { className: 'mcp-owner-tool' }, [
      el('label', {}, [input, ' Email me when this server stops responding, and once when it is back']),
      status,
    ]);
  }

  function render(target, listing, csrf) {
    target.textContent = '';
    if (!listing.badge) {
      target.append(el('p', {
        className: 'mcp-listing-muted',
        textContent: 'The badge and alerts need a public HTTPS address that we can check. Add one under Edit listing if your server has it.',
      }));
      return;
    }
    target.append(badgeBlock(listing));
    if (listing.verified) target.append(alertBlock(listing, csrf));
    else {
      target.append(el('p', { className: 'mcp-listing-muted' }, [
        el('a', { href: listing.claimUrl, textContent: 'Confirm that you own this server' }),
        ' to turn on email alerts.',
      ]));
    }
  }

  window.McpOwnerTools = { render };
})();
