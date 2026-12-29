// ================================
//  MCP listing ownership — submitter self-service edit
// ================================

const fs = require('fs');
const path = require('path');
const { requireAuth, requireAuthPage, requireVerified } = require('../auth');
const { ensureCsrfToken } = require('../middleware/csrf');
const { clientErrorMessage } = require('../utils/safeError');
const { listingBadge } = require('./mcpInstallSnippets');
const { listClaims } = require('./mcpListingClaimService');
const { isVerifiedOwner, activeAlertSlugs } = require('./mcpOwnerAlertService');
const { getMcpCategories, findMcpServerBySlug, getAllMcpServers, listingAddress } = require('./mcpDirectoryService');
const {
  findManualServer,
  catalogServerToEditPayload,
  updateCatalogServer,
  isPinnedToTop100,
  validateManualServer,
  editBodyToManualServer,
} = require('./mcpCatalogAdminService');

const SUBMISSIONS_DIR = path.join(__dirname, '..', 'data', 'mcp-submissions');
const MANUAL_PATH = path.join(__dirname, '..', 'data', 'mcp-servers-manual.json');

function readManualServers() {
  if (!fs.existsSync(MANUAL_PATH)) return [];
  const data = JSON.parse(fs.readFileSync(MANUAL_PATH, 'utf8'));
  return Array.isArray(data.servers) ? data.servers : [];
}

function listOwnedPublishedListings(userId) {
  const claims = listClaims();
  return readManualServers()
    .filter((s) => !s.hidden && s.owner_user_id === userId)
    .map((s) => {
      const live = findMcpServerBySlug(s.slug);
      return {
        badge: listingBadge(live || {}),
        // Another listing can have taken this one's place, so ask about the one people see.
        verified: isVerifiedOwner(userId, live?.slug || s.slug, { claims }),
        claimUrl: `/mcp/claim/${s.slug}`,
        slug: s.slug,
        name: live?.name || s.name,
        category: live?.category || s.category || '',
        status: 'published',
        pageUrl: `/mcp/${s.slug}`,
        editUrl: `/mcp/my-listings/${s.slug}`,
        submittedAt: s.last_updated || null,
      };
    })
    .sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
}

function listOwnedPendingSubmissions(userId) {
  if (!fs.existsSync(SUBMISSIONS_DIR)) return [];
  return fs
    .readdirSync(SUBMISSIONS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((filename) => {
      const raw = JSON.parse(fs.readFileSync(path.join(SUBMISSIONS_DIR, filename), 'utf8'));
      return {
        id: filename.replace(/\.json$/, ''),
        ...raw,
      };
    })
    .filter((s) => s.submitterUserId === userId && (s.reviewStatus || 'pending') === 'pending')
    .map((s) => ({
      slug: s.suggestedSlug || s.serverName,
      name: s.serverName,
      category: s.category || '',
      status: 'pending',
      pageUrl: null,
      editUrl: null,
      submittedAt: s.submittedAt || null,
    }))
    .sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
}

function getOwnedListingsForUser(userId) {
  return [...listOwnedPublishedListings(userId), ...listOwnedPendingSubmissions(userId)];
}

function assertUserOwnsListing(userId, slug) {
  const manual = findManualServer(slug);
  if (!manual || manual.hidden || manual.owner_user_id !== userId) {
    throw new Error('You do not have permission to edit this listing');
  }
}

const repositoryKey = (url) => String(url || '').trim().toLowerCase();

/**
 * A listing takes the place of others with the same repository and address. So an owner cannot
 * switch to a repository in use, or to the address of another listing in their own repository.
 */
function assertTakesNoOtherListing(listing, body) {
  const edited = editBodyToManualServer(body);
  // Saving keeps the stored value when a field is empty.
  const repository = repositoryKey(edited.github_url || listing.github_url);
  if (!repository) return;
  const address = listingAddress(edited) || listingAddress(listing);
  const newRepository = repository !== repositoryKey(listing.github_url);
  const newAddress = address !== listingAddress(listing);
  if (!newRepository && !newAddress) return;
  const taken = getAllMcpServers().some((s) => s.slug !== listing.slug
    && repositoryKey(s.github_url) === repository
    && (newRepository || listingAddress(s) === address));
  if (taken) throw new Error('Another listing already uses that repository or address. Email us if it is yours.');
}

function updateOwnedListing(userId, slug, body = {}) {
  assertUserOwnsListing(userId, slug);
  // The slug can lead to a listing that took this one's place. That one may belong to somebody else.
  const current = findMcpServerBySlug(slug);
  if (current && current.slug !== slug) assertUserOwnsListing(userId, current.slug);
  assertTakesNoOtherListing(current || findManualServer(slug), body);
  // Only admins decide these. They raise a listing in the ranking or make it stand out.
  const stored = findManualServer(current?.slug || slug);
  return updateCatalogServer(slug, {
    ...body,
    pinToTop100: isPinnedToTop100(stored.slug),
    stars: stored.stars || 0,
    official: Boolean(stored.official),
    featured: stored.featured !== false, // a row without the mark counts as featured
    icon: stored.icon,
  });
}

function registerMcpOwnerRoutes(app) {
  app.get('/mcp/my-listings', requireAuthPage, (req, res) => {
    res.render('mcp-my-listings', {
      pageTitle: 'My MCP Listings',
      metaDescription: 'View and edit MCP directory listings you submitted with your Influzer account.',
      canonicalUrl: 'https://www.influzer.ai/mcp/my-listings',
      csrfToken: ensureCsrfToken(req) || '',
    });
  });

  app.get('/mcp/my-listings/:slug', requireAuthPage, (req, res) => {
    try {
      assertUserOwnsListing(req.user.id, req.params.slug);
    } catch {
      return res.status(404).render('404', { title: 'Listing not found' });
    }
    res.render('mcp-edit-listing', {
      pageTitle: 'Edit MCP Listing',
      slug: req.params.slug,
      canonicalUrl: `https://www.influzer.ai/mcp/my-listings/${req.params.slug}`,
    });
  });

  app.get('/api/mcp/my-listings', requireAuth, async (req, res) => {
    try {
      const alertsOn = await activeAlertSlugs(req.user.id);
      const listings = getOwnedListingsForUser(req.user.id).map((row) => ({ ...row, alertsOn: alertsOn.has(row.slug) }));
      res.json({ listings });
    } catch (err) {
      console.error('MCP my-listings error:', err);
      res.status(500).json({ error: 'Failed to load your listings' });
    }
  });

  app.get('/api/mcp/my-listings/:slug', requireAuth, (req, res) => {
    try {
      assertUserOwnsListing(req.user.id, req.params.slug);
      const server = findMcpServerBySlug(req.params.slug);
      if (!server) return res.status(404).json({ error: 'Listing not found in catalog' });
      res.json({
        server: catalogServerToEditPayload(server),
        categories: [...getMcpCategories(), 'Other'],
      });
    } catch (err) {
      console.error('MCP owned listing detail error:', err);
      res.status(err.message.includes('permission') ? 403 : 500).json({
        error: err.message.includes('permission')
          ? err.message
          : clientErrorMessage(err, 'Failed to load listing'),
      });
    }
  });

  app.put('/api/mcp/my-listings/:slug', requireAuth, requireVerified, (req, res) => {
    try {
      const server = editBodyToManualServer(req.body || {});
      validateManualServer(server, findMcpServerBySlug(req.params.slug));
      const result = updateOwnedListing(req.user.id, req.params.slug, req.body || {});
      res.json({
        success: true,
        message: `Updated ${result.server.name}`,
        ...result,
      });
    } catch (err) {
      console.error('MCP owned listing update error:', err);
      const status = err.message.includes('permission') ? 403 : 400;
      res.status(status).json({ error: err.message || 'Failed to update listing' });
    }
  });
}

module.exports = {
  registerMcpOwnerRoutes,
  getOwnedListingsForUser,
  assertUserOwnsListing,
  updateOwnedListing,
};
