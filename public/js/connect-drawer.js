/** Opens the "Connect Influzer Discovery" panel. Without this file its links lead to the setup guide. */
(function () {
  const drawer = document.getElementById('connectDrawer');
  if (!drawer || typeof drawer.showModal !== 'function') return;
  const tabs = Array.from(drawer.querySelectorAll('[role="tab"]'));
  const status = drawer.querySelector('[role="status"]');
  let opener = null;

  function select(tab, focus) {
    tabs.forEach((other) => {
      const on = other === tab;
      other.setAttribute('aria-selected', String(on));
      other.tabIndex = on ? 0 : -1;
      document.getElementById(other.getAttribute('aria-controls')).hidden = !on;
    });
    status.textContent = '';
    if (focus) tab.focus();
  }

  tabs.forEach((tab, at) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (event) => {
      const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      select(tabs[(to + tabs.length) % tabs.length], true);
    });
  });

  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-connect-open]');
    // A new tab or window was asked for: let the browser do that.
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    status.textContent = '';
    opener = link;
    drawer.showModal(); // the browser keeps focus inside and closes on Escape
  });

  // Safari does not focus a link that is clicked, so the browser would not find its way back.
  drawer.addEventListener('close', () => opener?.focus());

  // Closes when a press starts and ends beside the panel, so selecting text up to the edge does not.
  const beside = (event) => {
    const box = drawer.getBoundingClientRect();
    return event.target === drawer && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
  };
  let pressedBeside = false;
  drawer.addEventListener('pointerdown', (event) => { pressedBeside = beside(event); });

  drawer.addEventListener('click', async (event) => {
    if ((pressedBeside && beside(event)) || event.target.closest('[data-connect-close]')) return drawer.close();
    const button = event.target.closest('[data-connect-copy]');
    if (!button) return undefined;
    const code = button.parentElement.querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = 'Copied.';
    } catch {
      window.getSelection().selectAllChildren(code);
      status.textContent = 'Could not copy. The text is selected, so you can copy it yourself.';
    }
    return undefined;
  });
})();
