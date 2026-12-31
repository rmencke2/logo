// ================================
//  Logo Generator Server - Main Entry Point
// ================================

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const https = require('https');
const http = require('http');
const fs = require('fs');
const multer = require('multer');
const { clientErrorMessage } = require('./utils/safeError');

// Load services
const { initializeCore } = require('./services/core');
const { initializeStaticService } = require('./services/staticService');
const { initializeLogoService } = require('./services/logoService');
const { initializeFaviconService } = require('./services/faviconService');
const { initializeVideoService } = require('./services/videoService');
const { initializeUtilityService } = require('./services/utilityService');
const { initializeAdminService } = require('./services/adminService');
const { initializeAnalyticsService } = require('./services/analyticsService');
const { initializeBlogFeedbackService } = require('./services/blogFeedbackService');
const { initializeNewsletterService } = require('./services/newsletterService');
const { initializeOtherNewsService } = require('./services/otherNewsService');
const { initializeMcpSubmissionService } = require('./services/mcpSubmissionService');
const { initializeMcpRecipeService } = require('./services/mcpRecipeService');
const { registerWebmcpRoutes } = require('./services/webmcpDirectoryService');
const { isEmailConfigured, isResendConfigured, getTransporter } = require('./emailService');

const app = express();
const PORT = process.env.PORT || 4000;
const HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '127.0.0.1' : '0.0.0.0');

// Liveness before heavy init — watchdog curls this when the event loop is wedged.
const { registerHealthRoutes } = require('./services/healthService');
const { registerCommercialWebhook } = require('./services/commercialRoutes');
registerHealthRoutes(app);
// Webhook must see the raw body, so it is registered before the JSON parser in core.
registerCommercialWebhook(app);
// Everything registered below waits until startup is finished.
const { createStartupGate, warmDirectoryData, warmSearch } = require('./services/startupGate');
const startupGate = createStartupGate();
app.get('/readyz', startupGate.ready);
app.use(startupGate.middleware);

// Initialize all services
(async () => {
  try {
    // 1. Core service (middleware, auth, session)
    await initializeCore(app);
    const { registerCommercialApi } = require('./services/commercialRoutes');
    registerCommercialApi(app);
    // Public business assessment. Answers 404 unless BUSINESS_BETA is on. Separate from the commercial routes above.
    // A new request emails the founder an alert (reference and link only); the founder works through /admin/assessments.
    // The $49 AI Business Blueprint takes over /business-assessment only while BUSINESS_BLUEPRINT is on; otherwise its
    // handlers pass through to the free request routes below. Registered first so it can.
    require('./services/businessBeta/blueprint/routes').registerBlueprintRoutes(app, {
      databaseFor: async () => { const { getDatabase } = require('./database'); const database = await getDatabase(); await require('./services/businessBeta/db').applyBusinessBetaSchema(database.db); return database.db; },
      provider: require('./services/businessBeta/blueprint/stripeProvider').createStripeProvider(process.env),
    });
    // Finishes automatic Blueprint deliveries that a restart or an outage interrupted. Does nothing unless BUSINESS_BLUEPRINT_AUTO is on.
    require('./services/businessBeta/blueprint/autoDeliver').start({ databaseFor: async () => { const { getDatabase } = require('./database'); const database = await getDatabase(); await require('./services/businessBeta/db').applyBusinessBetaSchema(database.db); return database.db; } });
    require('./services/businessBeta/routes').registerBusinessBeta(app, { notify: require('./services/businessBeta/notify').notifyNewRequest });
    require('./services/businessBeta/admin').registerBusinessAssessmentAdmin(app);

    // 2. Analytics service (page views, service tracking) - must be early for tracking
    await initializeAnalyticsService(app);

    // The A/B test of the homepage. Off by default. It listens to the submit and newsletter routes below, so it comes first.
    require('./services/homeTest/routes').registerHomeTest(app);

    // The A/B test of the submit pages. Off by default. Before the pages it can replace.
    require('./services/submitFlow/routes').registerSubmitFlow(app);

    // 3. Static file service (HTML pages, static assets)
    initializeStaticService(app);

    // 3b. Blog feedback service (reactions + comments)
    await initializeBlogFeedbackService(app);

    // 3b2. MCP Recipes (directory, submissions, moderation)
    await initializeMcpRecipeService(app);

    // 3c. Newsletter signup service
    await initializeNewsletterService(app);

    // 3c2. "In other news..." discovery service
    initializeOtherNewsService(app);

    // 3d. MCP submission API (page route registered in staticService before /mcp/:slug)
    initializeMcpSubmissionService(app);
    const ownerAlerts = require('./services/mcpOwnerAlertService');
    ownerAlerts.registerMcpAlertRoutes(app);
    if (isEmailConfigured()) {
      if (isResendConfigured()) {
        console.log('✅ Email: Resend configured (newsletter + transactional)');
      } else {
        getTransporter();
        console.log('✅ Email: SMTP/Gmail transport ready');
      }
      console.log('✅ MCP submission notifications: email enabled');
    } else {
      console.warn('⚠️  MCP submission notifications: email NOT configured — submissions save to disk only');
    }

    // 3e. WebMCP Directory (sites, tools, ecosystem, public API)
    registerWebmcpRoutes(app);
    console.log('✅ WebMCP Directory routes registered');
    require('./services/vendorGraphService').registerVendorGraphRoutes(app);
    require('./services/vendorPages').registerVendorPageRoutes(app);

    // 4. Logo generation service
    initializeLogoService(app);

    // 5. Favicon generation service
    initializeFaviconService(app);

    // 6. Video processing service
    initializeVideoService(app);

    // 7. Utility service (health, location, usage limits)
    initializeUtilityService(app);

    // 8. Admin service (user management, monitoring)
    await initializeAdminService(app);
    require('./services/searchConsoleService').startSearchConsoleSync();
    
    // 404 catch-all (must be after all valid routes)
    app.use((req, res) => {
      const { wantsMarkdown, notFoundMarkdown } = require('./services/agentReadability');
      if (wantsMarkdown(req)) {
        res.status(404);
        res.setHeader('Vary', 'Accept');
        res.type('text/markdown; charset=utf-8');
        return res.send(notFoundMarkdown());
      }
      res.status(404).render('404', { title: 'Page Not Found' });
    });

    // Global error handling middleware (must be last)
    app.use((err, req, res, _next) => {
      console.error(err);
      
      // Handle Multer errors
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: 'File too large. Maximum size is 80MB.' });
        }
        return res.status(400).json({ error: clientErrorMessage(err, 'Invalid upload') });
      }
      
      // Handle 413 Payload Too Large errors
      if (err.status === 413 || err.statusCode === 413) {
        return res.status(413).json({ 
          error: 'File too large. Maximum file size is 80MB.' 
        });
      }

      const status = err.status || err.statusCode || 500;
      if (status >= 500) {
        return res.status(status).json({
          error: clientErrorMessage(err, 'Internal Server Error'),
        });
      }

      if (err.message) {
        return res.status(status).json({ error: err.message });
      }
      
      res.status(500).json({ error: 'Internal Server Error' });
    });
    
    await warmDirectoryData();
    startupGate.open();
    require('./services/staticService').warmHomeStats(); // in the background: it can take seconds
    require('./services/sponsorAudience').startSponsorAudience();
    warmSearch().then(() => { startupGate.markReady(); console.log('✅ Ready: pages answer without delay'); });
    console.log('✅ All services initialized');
    ownerAlerts.startMcpOwnerAlerts();
    const { startWarmHandshakeProbe } = require('./services/mcpHandshakeOverlay');
    startWarmHandshakeProbe().catch((err) => {
      console.error('MCP warm handshake failed:', err.message || err);
    });
  } catch (error) {
    console.error('❌ Error initializing services:', error);
    process.exit(1);
  }
})();

// --- Start server ---
// Note: If using Nginx as reverse proxy, keep Node.js on PORT (4000)
// Nginx will handle HTTPS on ports 80/443 and proxy to this app
// If NOT using Nginx, set USE_DIRECT_HTTPS=true in .env to have Node.js handle HTTPS directly

const USE_DIRECT_HTTPS = process.env.USE_DIRECT_HTTPS === 'true';
const HTTPS_PORT = 443;
const HTTP_PORT = 80;

if (USE_DIRECT_HTTPS && process.env.NODE_ENV === 'production') {
  // Direct HTTPS mode: Node.js handles HTTPS (requires root privileges or setcap)
  const certPath = '/etc/letsencrypt/live/influzer.ai';
  const hasSSL = fs.existsSync(`${certPath}/fullchain.pem`) && fs.existsSync(`${certPath}/privkey.pem`);

  if (hasSSL) {
    try {
      const httpsOptions = {
        key: fs.readFileSync(`${certPath}/privkey.pem`),
        cert: fs.readFileSync(`${certPath}/fullchain.pem`),
      };

      // Create HTTPS server
      https.createServer(httpsOptions, app).listen(HTTPS_PORT, () => {
        console.log(`🚀 Logo Generator HTTPS server running on port ${HTTPS_PORT}`);
      });

      // Create HTTP redirect server on port 80 (redirects to HTTPS)
      http.createServer((req, res) => {
        const host = req.headers.host || 'influzer.ai';
        const url = req.url;
        res.writeHead(301, { 
          "Location": `https://${host}${url}`,
          "Strict-Transport-Security": "max-age=31536000; includeSubDomains"
        });
        res.end();
      }).listen(HTTP_PORT, () => {
        console.log(`🔄 HTTP redirect server running on port ${HTTP_PORT} (redirects to HTTPS)`);
      });
    } catch (err) {
      console.error('❌ Error starting HTTPS server:', err.message);
      console.error('💡 Tip: If you get EACCES error, you need root privileges or use Nginx instead');
      console.error('💡 Falling back to HTTP on port', PORT);
      app.listen(PORT, HOST, () => {
        console.log(`🚀 Logo Generator running at http://${HOST}:${PORT}`);
      });
    }
  } else {
    console.warn('⚠️  SSL certificates not found, falling back to HTTP');
    app.listen(PORT, HOST, () => {
      console.log(`🚀 Logo Generator running at http://${HOST}:${PORT}`);
    });
  }
} else {
  // Standard mode: Use HTTP on configured PORT (Nginx handles HTTPS)
  app.listen(PORT, HOST, () => {
    console.log(`🚀 Logo Generator running at http://${HOST}:${PORT}`);
    if (process.env.NODE_ENV === 'production') {
      console.log('💡 Using Nginx for HTTPS - make sure Nginx is configured to proxy to this port');
    }
  });
}
