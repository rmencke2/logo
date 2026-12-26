/** /mcp/badge: copy buttons. The form itself works without JavaScript. */
(function () {
  document.querySelectorAll('[data-copy-badge]').forEach((button) => {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return;
    button.hidden = false;
    button.addEventListener('click', () => {
      const code = document.getElementById(button.dataset.copyBadge);
      const label = button.textContent;
      navigator.clipboard.writeText(code.textContent.trim()).then(
        () => { button.textContent = 'Copied ✓'; },
        () => { button.textContent = 'Select the text and copy it'; },
      ).then(() => setTimeout(() => { button.textContent = label; }, 1800));
    });
  });
})();
