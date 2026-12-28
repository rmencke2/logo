'use strict';

/**
 * Every rule behind the trust tier of an MCP listing. Change a rule here and raise `version`:
 * the next run works out all tiers again, without new checks and without a migration.
 *
 * A tier is a list of checks that passed, not a score and not a safety promise. Something we do
 * not know never counts as passed. services/mcpTrust/verdict.js applies these rules.
 */

const DAY = 24 * 60 * 60 * 1000;

module.exports = {
  version: 4,

  thresholds: {
    uptimeWindowDays: 30,
    // The worker keeps the daily results this long. No tier can count days (`within`) over a longer time.
    keepDailyChecksDays: 45,
    // "Often down" is a warning, so it needs fewer days than a tier.
    oftenDownAfterDays: 3,
    // A certificate that ends sooner is a risk.
    tlsDaysLeft: 14,
    // This many failed checks in a row, over at least this many hours, is "keeps failing".
    failedInARow: 3,
    failedOverHours: 24,
    // How long a publisher's server must have been known before it can be "business_ready".
    trackRecordDays: 30,
    activeWithinDays: 180,
    quietAfterDays: 365,
    // A result older than this counts as unknown.
    maxAgeDays: { endpoint: 21, package: 21, vulns: 21, repo: 30 },
  },

  /**
   * Best first. A listing gets the first tier whose needs are all met. Any critical flag gives "caution".
   * uptime: share of good answers in the last `uptimeWindowDays`. days: different days with a good answer in the
   * last `within` days. That is more than `days`, so that a day without a check does not undo them.
   */
  tiers: [
    {
      id: 'business_ready',
      label: 'Business ready',
      needs: ['official_publisher', 'available', { uptime: 0.99, days: 30, within: 45 }, 'certificate', 'packages_clean', 'login_known', 'maintained', 'track_record', 'no_blocking_flags'],
    },
    {
      id: 'production_verified',
      label: 'Production verified',
      needs: ['known_publisher', 'available', { uptime: 0.95, days: 14, within: 30 }, 'packages_clean'],
    },
    { id: 'community_active', label: 'Community active', needs: ['known_publisher', 'available', 'active'] },
  ],
  fallbackTier: { id: 'unverified', label: 'Unverified' },
  cautionTier: { id: 'caution', label: 'Caution' },

  needLabels: {
    official_publisher: 'Publisher proved its own domain, or is a vendor that we checked',
    known_publisher: 'Publisher proved its domain or its GitHub account',
    available: 'Answered the last check, or its package exists',
    uptime: 'Answered often enough over enough days',
    certificate: 'If it runs on the web: valid certificate',
    packages_clean: 'If it has a package: checked, not deprecated, no serious known vulnerability',
    login_known: 'Login method known',
    maintained: 'If it has a package: maintained recently',
    active: 'Publisher active recently',
    track_record: 'Known for long enough',
    no_blocking_flags: 'No serious open risk flag',
  },

  /**
   * critical: gives "caution", whatever else is true.
   * blocking: keeps a listing out of "business_ready".
   * info: shown, changes nothing.
   */
  flags: {
    registry_deleted: 'critical',
    registry_deprecated: 'critical',
    package_deprecated: 'critical',
    repository_archived: 'critical',
    serious_vulnerability: 'critical',
    keeps_failing: 'critical',

    missing_from_registry: 'blocking',
    not_reachable: 'blocking',
    often_down: 'blocking',
    certificate_ending: 'blocking',
    package_not_found: 'blocking',
    repository_not_found: 'blocking',
    dependency_vulnerability: 'blocking',
    unrated_vulnerability: 'blocking',
    vendor_name: 'blocking',
    suspicious_text: 'blocking',
    quiet: 'blocking',

    minor_vulnerability: 'info',
    linked_repository_archived: 'info',
    package_outdated: 'info',
    published_advisories: 'info',
    login_unknown: 'info',
    license_unknown: 'info',
  },

  /** Severities that make a known vulnerability "serious". */
  seriousSeverities: ['HIGH', 'CRITICAL'],

  /**
   * Brand names that only the brand may use in a title without a flag, and its domains. Leave out
   * names that are ordinary words, such as Linear, Notion or Monday: they flag the wrong servers.
   */
  vendorNames: {
    airtable: ['airtable.com'],
    anthropic: ['anthropic.com', 'claude.com', 'claude.ai'],
    atlassian: ['atlassian.com'],
    cloudflare: ['cloudflare.com'],
    confluence: ['atlassian.com'],
    datadog: ['datadoghq.com'],
    figma: ['figma.com'],
    github: ['github.com', 'githubcopilot.com'],
    gitlab: ['gitlab.com'],
    gmail: ['google.com', 'googleapis.com'],
    google: ['google.com', 'googleapis.com', 'withgoogle.com', 'google.dev'],
    hubspot: ['hubspot.com'],
    intercom: ['intercom.com'],
    jira: ['atlassian.com'],
    microsoft: ['microsoft.com', 'azure.com'],
    mongodb: ['mongodb.com'],
    netlify: ['netlify.com'],
    openai: ['openai.com'],
    paypal: ['paypal.com'],
    quickbooks: ['intuit.com'],
    salesforce: ['salesforce.com'],
    sentry: ['sentry.io', 'sentry.dev'],
    shopify: ['shopify.com', 'shopify.dev'],
    slack: ['slack.com'],
    snowflake: ['snowflake.com'],
    stripe: ['stripe.com'],
    supabase: ['supabase.com'],
    vercel: ['vercel.com'],
    xero: ['xero.com'],
    zapier: ['zapier.com'],
    zendesk: ['zendesk.com'],
  },

  /**
   * Exact server addresses that a vendor runs itself, and the vendor's domain. Not whole domains: some
   * vendors give customers a name below theirs. It counts for listings the team picked by hand
   * (data/mcp-curated-slugs.json), and for a publisher that proves the same domain.
   */
  vendorHosts: {
    'api.githubcopilot.com': 'github.com',
    'api.motherduck.com': 'motherduck.com',
    'api.salesforce.com': 'salesforce.com',
    'aws-mcp.us-east-1.api.aws': 'amazon.com',
    'bigquery.googleapis.com': 'google.com',
    'calendarmcp.googleapis.com': 'google.com',
    'cloudcli.googleapis.com': 'google.com',
    'drivemcp.googleapis.com': 'google.com',
    'gitlab.com': 'gitlab.com',
    'gmailmcp.googleapis.com': 'google.com',
    'mcp.airtable.com': 'airtable.com',
    'mcp.apollo.io': 'apollo.io',
    'mcp.asana.com': 'asana.com',
    'mcp.atlassian.com': 'atlassian.com',
    'mcp.cal.com': 'cal.com',
    'mcp.canva.com': 'canva.com',
    'mcp.clickup.com': 'clickup.com',
    'mcp.cloudflare.com': 'cloudflare.com',
    'mcp.context7.com': 'context7.com',
    'mcp.datadoghq.com': 'datadoghq.com',
    'mcp.dropbox.com': 'dropbox.com',
    'mcp.exa.ai': 'exa.ai',
    'mcp.figma.com': 'figma.com',
    'mcp.firecrawl.dev': 'firecrawl.dev',
    'mcp.granola.ai': 'granola.ai',
    'mcp.hubspot.com': 'hubspot.com',
    'mcp.intercom.com': 'intercom.com',
    'mcp.keboola.com': 'keboola.com',
    'mcp.linear.app': 'linear.app',
    'mcp.mailchimp.com': 'mailchimp.com',
    'mcp.mercadolibre.com': 'mercadolibre.com',
    'mcp.mercadopago.com': 'mercadopago.com',
    'mcp.monday.com': 'monday.com',
    'mcp.mongodb.com': 'mongodb.com',
    'mcp.neon.tech': 'neon.tech',
    'mcp.notion.com': 'notion.com',
    'mcp.pagerduty.com': 'pagerduty.com',
    'mcp.posthog.com': 'posthog.com',
    'mcp.railway.com': 'railway.com',
    'mcp.replit.com': 'replit.com',
    'mcp.sentry.dev': 'sentry.dev',
    'mcp.slack.com': 'slack.com',
    'mcp.stripe.com': 'stripe.com',
    'mcp.supabase.com': 'supabase.com',
    'mcp.webnode.com': 'webnode.com',
    'mcp.xero.com': 'xero.com',
    'mcp.zapier.com': 'zapier.com',
    'mcp.zoom.us': 'zoom.us',
    'mcp.zoominfo.com': 'zoominfo.com',
    'searchconsole.googleapis.com': 'google.com',
    'sheetsmcp.googleapis.com': 'google.com',
    'www.influzer.ai': 'influzer.ai',
  },

  /** Listings that a person checked and found to be the vendor's own, for example { slug: 'https://where-you-saw-it' }. */
  confirmedOfficial: {},

  /** GitHub organisations that belong to a vendor. Add one only after checking it on the vendor's own site. */
  vendorGithubOwners: {
    anthropics: 'anthropic.com',
    atlassian: 'atlassian.com',
    cloudflare: 'cloudflare.com',
    github: 'github.com',
    hashicorp: 'hashicorp.com',
    microsoft: 'microsoft.com',
    'mongodb-js': 'mongodb.com',
    shopify: 'shopify.com',
    slackapi: 'slack.com',
    stripe: 'stripe.com',
    supabase: 'supabase.com',
    vercel: 'vercel.com',
  },

  /** Anyone can get a name under these. Controlling one says nothing about a vendor. */
  sharedHosts: [
    'azure-api.net', 'chatgpt.site', 'duckdns.org', 'fastmcp.app', 'higgsfield.app', 'lhr.life', 'logic.azure.com', 'modal.run',
    'nanocorp.app', 'ondigitalocean.app', 'pythonanywhere.com', 'sslip.io', 'nip.io',
    'a.run.app', 'run.app', 'appspot.com', 'azurecontainerapps.io', 'azurewebsites.net', 'cloudfront.net', 'deno.dev',
    'firebaseapp.com', 'fly.dev', 'github.io', 'gitlab.io', 'glitch.me', 'herokuapp.com', 'hf.space', 'lovable.app',
    'netlify.app', 'ngrok.app', 'ngrok.io', 'ngrok-free.app', 'onrender.com', 'pages.dev', 'railway.app', 'render.com',
    'repl.co', 'replit.app', 'replit.dev', 'run.tools', 'smithery.ai', 'supabase.co', 'surge.sh', 'trycloudflare.com',
    'vercel.app', 'web.app', 'workers.dev', 'amazonaws.com', 'on.aws', 'alpic.live', 'gumloop.com',
    // Inside a vendor's domain, but filled by its customers.
    'script.google.com', 'sites.google.com', 'storage.googleapis.com', 'cloudfunctions.net', 'cloudapp.azure.com', 'myshopify.com',
  ],

  /**
   * A domain with this many publishers below it, that publishes nothing itself, counts as shared too.
   * Country endings such as co.uk do not, and neither do the domains in `vendorNames`.
   */
  sharedHostPublishers: 10,

  /** What the site shows. */
  display: {
    // An older snapshot means that the worker stopped. Then the site shows no trust data at all.
    snapshotMaxAgeDays: 7,
    // A problem that we saw for the first time in the last days is marked as new, with the tier before it.
    newProblemDays: 30,
    // Problems with health or security that a team using the server should know. Allowlist packs show them.
    alertFlags: [
      'registry_deleted', 'registry_deprecated', 'package_deprecated', 'repository_archived', 'serious_vulnerability', 'keeps_failing',
      'missing_from_registry', 'not_reachable', 'often_down', 'certificate_ending', 'package_not_found', 'suspicious_text',
    ],
    // Those, and problems that are too common to show for ever.
    newProblemFlags: [
      'registry_deleted', 'registry_deprecated', 'package_deprecated', 'repository_archived', 'serious_vulnerability', 'keeps_failing',
      'missing_from_registry', 'not_reachable', 'often_down', 'certificate_ending', 'package_not_found', 'suspicious_text', 'dependency_vulnerability',
    ],
  },

  /** The worker. Limits are per run. */
  worker: {
    lockMs: 60 * 60 * 1000,
    limits: { package: 1000, vulns: 1000, repo: 900, endpoint: 2000 },
    concurrency: { package: 4, vulns: 4, repo: 4, endpoint: 20 },
    unsupportedRefreshMs: 30 * DAY,
    refreshMs: { package: 7 * DAY, vulns: 3 * DAY, repo: 7 * DAY, endpoint: 14 * DAY, advisory: 30 * DAY },
    // A server that did not answer is asked again sooner, to tell a bad moment from a dead server.
    unhealthyRefreshMs: DAY,
    // After a fault on our side or at the service: the old result stays until it is too old. Doubles each time, up to 8 days.
    retryAfterFaultMs: 6 * 60 * 60 * 1000,
    endpointTimeoutMs: 15000,
    endpointRetryMs: 3000,
    keepSamples: 30,
    endpointDeadlineMs: 60000,
    // Servers that worked last time, called after each batch and again after the second calls to servers that
    // did not answer. If fewer than half answer, our own network is at fault and the batch is not saved.
    controls: 10,
    // With fewer of them than this they prove little. Then this share of everything we called must answer.
    minControls: 5,
    minAnsweredRatio: 0.1,
    endpointBatch: 200,
    githubKeepRemaining: 100,
  },
};
