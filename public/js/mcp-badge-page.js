/** /mcp/badge: copy buttons. The form itself works without JavaScript. */
(function () {
  const status = document.getElementById('badgeCopyStatus');
  document.querySelectorAll('[data-copy-badge]').forEach((button) => {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return;
    const label = button.textContent;
    let timer;
    const show = (text) => {
      button.textContent = text;
      status.textContent = text;
      clearTimeout(timer);
      timer = setTimeout(() => {
        button.textContent = label;
        status.textContent = '';
      }, 1800);
    };
    button.hidden = false;
    button.addEventListener('click', () => {
      const code = document.getElementById(button.dataset.copyBadge);
      navigator.clipboard.writeText(code.textContent.trim()).then(
        () => show('Copied ✓'),
        () => show('Select the text and copy it'),
      );
    });
  });
})();
