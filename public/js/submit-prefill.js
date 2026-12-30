/** Reads what somebody typed in "Add yours" on the homepage, once, and removes it. Load before the script of the submit page. */
window.takeSubmitPrefill = function () {
  try {
    var value = window.sessionStorage.getItem('influzer-submit-prefill') || '';
    window.sessionStorage.removeItem('influzer-submit-prefill');
    return value.slice(0, 2000);
  } catch (_) { return ''; }
};
