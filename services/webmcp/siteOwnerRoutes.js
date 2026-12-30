'use strict';

/** The page where somebody claims a website and manages its listing. Plain forms: it works without JavaScript. */

const owners = require('./siteOwners');
const { day } = require('../mcpServerPageView');
const { getClientIp } = require('../../utils/clientIp');
const { ensureCsrfToken, requireCsrfToken } = require('../../middleware/csrf');

const ADMIN_PAGE = '/admin/claimed-sites';

/** @param {{ findSite: (host: string) => object|null, listedSite: (host: string) => object|null, clearCache: () => void, assetVersion: () => string, auth?: Function, notify?: Function, options?: object }} deps */
function registerSiteOwnerRoutes(app, { findSite, listedSite, clearCache, assetVersion, auth = require('../../auth').requireAuthPage, notify = require('../../emailService').sendSiteOwnerEmail, options = {} }) {
  const tell = (event) => Promise.resolve().then(() => notify(event)).catch((err) => console.error('Site owner email failed:', err.message));

  const load = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    req.site = findSite(req.params.host);
    // Some listings are apps without a website. Nobody can prove a domain for those.
    if (!req.site?.host.includes('.')) return res.status(404).render('404', { title: 'WebMCP Site Not Found' });
    return next();
  };
  const isVerified = (user) => !user.is_blocked && Boolean(user.email_verified || (user.provider && user.provider !== 'local'));

  function show(req, res, { status = 200, error = '', message = '', text } = {}) {
    const { site, user } = req;
    const claim = owners.claimOf(user, site.host);
    const taken = !claim || claim.status !== 'approved' ? Boolean(owners.ownerClaim(site.host)) : false;
    const scan = claim ? owners.scanState(claim) : null;
    const wait = scan && scan.nextAt > Date.now();
    return res.status(status).render('webmcp-claim', {
      site, claim, taken, scan, wait,
      nextScan: wait ? day(new Date(scan.nextAt).toISOString(), { time: true }) : '',
      places: claim ? owners.proofPlaces(claim, site) : null,
      description: text ?? claim?.description ?? '',
      maxDescription: owners.MAX_DESCRIPTION,
      verified: isVerified(user),
      email: user.email || '',
      error, message,
      csrfToken: ensureCsrfToken(req) || '',
      assetVersion: assetVersion(),
      navPath: req.path,
    });
  }

  app.get('/webmcp/claim/:host', auth, load, (req, res) => show(req, res));
  // After a login in the middle of a form, or a reload of its answer
  app.get('/webmcp/claim/:host/:action', (req, res) => res.redirect(302, `/webmcp/claim/${encodeURIComponent(req.params.host)}`));

  const actions = {
    start: ({ user, site }) => { owners.startClaim(user, site); },
    check: async ({ user, site }) => {
      const before = owners.claimOf(user, site.host)?.status;
      const claim = await owners.checkClaim(user, site, options);
      if (claim.status !== 'approved') throw Object.assign(new Error('We did not find the line yet. A DNS record can take an hour to show up.'), { status: 200 });
      if (before === 'approved') return '';
      clearCache();
      tell({ kind: 'claimed', host: site.host, email: user.email, text: `Proof: ${claim.method === 'dns' ? 'DNS record' : 'file on the site'}` });
      return `${site.host} is yours.`;
    },
    description: ({ user, site, body }) => {
      const { claim, changed } = owners.setDescription(user, site.host, body?.description);
      if (!changed) return 'Nothing changed.';
      clearCache();
      tell({ kind: 'description', host: site.host, email: user.email, text: claim.description || '(removed)' });
      return 'Saved. The new text is on the page.';
    },
    scan: async (req) => {
      await owners.startRescan(req.user, listedSite(req.site.host), { ip: getClientIp(req), onChange: clearCache, ...options });
      return 'The scan has started. It takes a few minutes.';
    },
  };
  for (const [name, act] of Object.entries(actions)) {
    app.post(`/webmcp/claim/:host/${name}`, auth, load, requireCsrfToken, async (req, res) => {
      if (!isVerified(req.user)) return show(req, res, { status: 403, error: 'Verify your email address first.' });
      try {
        const message = await act(req);
        if (message) return show(Object.assign(req, { site: findSite(req.params.host) }), res, { message });
        return res.redirect(303, `/webmcp/claim/${encodeURIComponent(req.site.host)}`);
      } catch (err) {
        if (!err.status) console.error('WebMCP claim failed:', err);
        return show(req, res, { status: err.status || 500, error: err.status ? err.message : 'Something went wrong. Try again.', text: name === 'description' ? String(req.body?.description || '') : undefined });
      }
    });
  }
}

function registerSiteOwnerAdmin(app, { requireAuth, requireAdmin }) {
  const guard = [requireAuth, requireAdmin, (req, res, next) => { res.set('Cache-Control', 'no-store'); res.set('X-Robots-Tag', 'noindex, nofollow'); next(); }];
  app.get(ADMIN_PAGE, ...guard, (req, res) => res.render('admin-claimed-sites', {
    claims: owners.listClaims().filter((claim) => claim.status === 'approved').sort((a, b) => b.approved_at.localeCompare(a.approved_at)),
    page: ADMIN_PAGE,
    day,
    csrfToken: ensureCsrfToken(req) || '',
  }));
  app.post(ADMIN_PAGE, ...guard, requireCsrfToken, (req, res) => {
    try {
      owners.moderate(String(req.body?.id || ''), String(req.body?.action || ''), String(req.user?.id || 'admin'));
      require('../webmcpDirectoryService').clearWebmcpCache();
      return res.redirect(303, ADMIN_PAGE);
    } catch (err) {
      return res.status(err.status || 500).type('text/plain').send(err.status ? err.message : 'The change was not saved.');
    }
  });
}

module.exports = { registerSiteOwnerRoutes, registerSiteOwnerAdmin, ADMIN_PAGE };
