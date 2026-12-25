// The private order page: asks every few seconds whether the order has moved on, and reloads the page when it has.
// It slows down after a while and stops after two hours. Nothing is sent but the page's own cookie.
(function () {
  var block = document.querySelector('[data-order-status]');
  if (!block || !window.fetch) return;
  var started = Date.now();
  function wait() {
    var minutes = (Date.now() - started) / 60000;
    if (minutes > 120) return;
    window.setTimeout(ask, minutes < 15 ? 4000 : 60000);
  }
  function ask() {
    fetch(block.getAttribute('data-order-status'), { credentials: 'same-origin', cache: 'no-store' })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (answer) {
        if (answer && answer.state && answer.state !== 'unknown' && answer.state !== block.getAttribute('data-order-state')) window.location.reload();
        else wait();
      })
      .catch(wait);
  }
  wait();
})();
