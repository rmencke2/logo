/** Homepage B and the search page: dark mode, and the "Add yours" field. */
(function () {
  var theme = document.getElementById('hbTheme');
  if (theme) {
    var show = function () { theme.setAttribute('aria-pressed', String(document.body.classList.contains('dark'))); };
    theme.hidden = false;
    show();
    theme.addEventListener('click', function () {
      var dark = document.body.classList.toggle('dark');
      try { localStorage.setItem('influzer-home-theme', dark ? 'dark' : 'light'); } catch (_) { /* only for this page then */ }
      show();
    });
  }

  // The submit page reads the value once and removes it. It never goes into the address, because people paste keys.
  var form = document.getElementById('homeAdd');
  if (form) {
    form.addEventListener('submit', function () {
      var value = document.getElementById('homeAddInput').value.trim();
      try {
        if (value) sessionStorage.setItem('influzer-submit-prefill', value);
        else sessionStorage.removeItem('influzer-submit-prefill');
      } catch (_) { /* the submit page opens empty */ }
    });
  }
})();
