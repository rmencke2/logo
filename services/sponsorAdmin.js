'use strict';

/** Where the owner approves sponsors. Nothing a sponsor sends is shown before that. */

const { ensureCsrfToken, requireCsrfToken } = require('../middleware/csrf');
const requests = require('./sponsorRequests');
const { loadConfig, getActivePins, presentPin, slotsRemaining } = require('./mcpPromoteService');

const PAGE = '/admin/sponsors';

function registerSponsorAdmin(app, { requireAuth, requireAdmin }) {
  const guard = [requireAuth, requireAdmin, (req, res, next) => { res.set('Cache-Control', 'no-store'); res.set('X-Robots-Tag', 'noindex, nofollow'); next(); }];

  app.get(PAGE, ...guard, async (req, res) => {
    try {
      await requests.refreshPayments();
      const list = requests.listRequests().reverse();
      return res.render('admin-sponsors', {
        waiting: list.filter((request) => request.status === 'waiting').map((request) => ({ ...request, shown: presentPin(request) })),
        live: list.filter((request) => request.status === 'live').map((request) => ({ ...request, shown: presentPin(request) })),
        closed: list.filter((request) => !['waiting', 'live'].includes(request.status)).slice(0, 20),
        refunds: list.filter(requests.needsRefund),
        max: loadConfig().product.max_concurrent,
        remaining: slotsRemaining(),
        page: PAGE,
        csrfToken: ensureCsrfToken(req) || '',
      });
    } catch (err) {
      console.error('Sponsor admin page failed:', err);
      return res.status(500).type('text/plain').send('The sponsor requests could not load.');
    }
  });

  const act = (change) => (req, res) => {
    try {
      change(req, String(req.user?.id || 'admin'));
      return res.redirect(303, PAGE);
    } catch (err) {
      if (!err.status) console.error('Sponsor decision failed:', err);
      return res.status(err.status || 500).type('text/plain').send(err.status ? err.message : 'The change was not saved.');
    }
  };
  app.post(`${PAGE}/approve`, ...guard, requireCsrfToken, act((req, by) => {
    // Slots kept in git count too
    const otherLive = getActivePins().filter((slot) => !slot.id).length;
    requests.approve(String(req.body?.id || ''), { maxLive: loadConfig().product.max_concurrent, otherLive, paymentChecked: req.body?.payment_checked === '1', by });
  }));
  app.post(`${PAGE}/close`, ...guard, requireCsrfToken, act((req, by) => requests.close(String(req.body?.id || ''), { by })));
  app.post(`${PAGE}/refunded`, ...guard, requireCsrfToken, act((req, by) => requests.markRefunded(String(req.body?.id || ''), { by })));
}

module.exports = { registerSponsorAdmin, PAGE };
