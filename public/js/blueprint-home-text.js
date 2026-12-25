// Home page wording test: reports once when the block is seen, and once when its main button is pressed.
// Sends only the version letter. No cookie and no visitor id.
(function () {
  var block = document.querySelector('[data-home-text]');
  if (!block || !navigator.sendBeacon) return;
  var sent = {};
  function report(event) {
    if (sent[event]) return;
    sent[event] = true;
    navigator.sendBeacon('/business-assessment/home-text?version=' + encodeURIComponent(block.getAttribute('data-home-text')) + '&event=' + event);
  }
  var button = block.querySelector('.ba-cta__button');
  if (button) button.addEventListener('click', function () { report('seen'); report('click'); });
  if (!('IntersectionObserver' in window)) { report('seen'); return; }
  var watch = new IntersectionObserver(function (entries) {
    if (entries.some(function (entry) { return entry.isIntersecting; })) { report('seen'); watch.disconnect(); }
  }, { threshold: 0.5 });
  watch.observe(block);
})();
