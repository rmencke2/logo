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
  version: 7,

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
      needs: ['official_publisher', 'hosted', 'available', { uptime: 0.99, days: 30, within: 45 }, 'certificate', 'packages_clean', 'login_known', 'maintained', 'track_record', 'no_blocking_flags'],
    },
    {
      id: 'production_verified',
      label: 'Production verified',
      needs: ['known_publisher', 'hosted', 'available', { uptime: 0.95, days: 14, within: 30 }, 'packages_clean'],
    },
    { id: 'community_active', label: 'Community active', needs: ['known_publisher', 'available', 'active'] },
  ],
  fallbackTier: { id: 'unverified', label: 'Unverified' },
  cautionTier: { id: 'caution', label: 'Caution' },

  needLabels: {
    official_publisher: 'Publisher proved its own domain, or is a vendor that we checked',
    known_publisher: 'Publisher proved its domain or its GitHub account',
    hosted: 'Runs on the web, so that we can check it every day',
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

  /**
   * Listings of a vendor's own server that no other rule can prove. Checked on 28 Dec 2026.
   * source: the vendor's own page about its MCP server. Without one, a listing does not belong here.
   * runs: the addresses, install command and repository on the listing when we checked, exactly as written there.
   * If one of them changes, the entry stops counting until somebody checks again.
   */
  confirmedOfficial: {
    'ahrefs': { domain: 'ahrefs.com', source: 'https://docs.ahrefs.com/en/mcp/docs/introduction', runs: ['https://api.ahrefs.com/mcp/mcp', 'claude mcp add ahrefs --transport http https://api.ahrefs.com/mcp/mcp'] },
    'business-central': { domain: 'microsoft.com', source: 'https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/ai/configure-mcp-server', runs: ['https://mcp.businesscentral.dynamics.com'] },
    'cloudflare': { domain: 'cloudflare.com', source: 'https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/', runs: ['https://github.com/cloudflare/mcp-server-cloudflare'] },
    'crowdstrike': { domain: 'crowdstrike.com', source: 'https://developer.crowdstrike.com/falcon-mcp/getting-started/installation/', runs: ['https://github.com/CrowdStrike/falcon-mcp'] },
    'databricks': { domain: 'databricks.com', source: 'https://docs.databricks.com/aws/en/agents/mcp-tools/built-in-mcp-services', runs: ['https://{workspace-hostname}/api/2.0/mcp/sql'] },
    'docusign': { domain: 'docusign.com', source: 'https://www.docusign.com/blog/developers/docusign-mcp-server-general-availability', runs: ['https://mcp.docusign.com/mcp'] },
    'dynamics-365': { domain: 'microsoft.com', source: 'https://learn.microsoft.com/en-us/power-apps/maker/data-platform/data-platform-mcp', runs: ['https://{dataverseOrgName}.crm.dynamics.com/api/mcp'] },
    'elasticsearch': { domain: 'elastic.co', source: 'https://www.elastic.co/docs/explore-analyze/ai-features/agent-builder/mcp-server', runs: ['https://{kibana-host}/api/agent_builder/mcp'] },
    'entra-id': { domain: 'microsoft.com', source: 'https://learn.microsoft.com/en-us/graph/mcp-server/overview', runs: ['https://mcp.svc.cloud.microsoft/admin'] },
    'freshdesk': { domain: 'freshdesk.com', source: 'https://support.freshdesk.com/support/solutions/articles/50000012670', runs: ['https://{subdomain}.freshdesk.com/mcp'] },
    'glean': { domain: 'glean.com', source: 'https://docs.glean.com/user-guide/mcp/usage', runs: ['https://{your-backend-domain}/mcp/{your-mcp-server-name}', 'https://github.com/gleanwork/remote-mcp-server'] },
    'google-ads': { domain: 'google.com', source: 'https://developers.google.com/google-ads/api/docs/developer-toolkit/mcp-server', runs: ['claude mcp add google-ads -- pipx run google-ads-mcp', 'https://github.com/googleads/google-ads-mcp'] },
    'google-analytics': { domain: 'google.com', source: 'https://developers.google.com/analytics/devguides/MCP', runs: ['claude mcp add google-analytics -- pipx run analytics-mcp', 'https://github.com/googleanalytics/google-analytics-mcp'] },
    'klaviyo': { domain: 'klaviyo.com', source: 'https://developers.klaviyo.com/en/docs/connect_to_the_klaviyo_mcp_server', runs: ['https://mcp.klaviyo.com/mcp', 'claude mcp add klaviyo --transport http https://mcp.klaviyo.com/mcp'] },
    'meta-ads': { domain: 'facebook.com', source: 'https://developers.facebook.com/documentation/ads-commerce/ads-ai-connectors/ads-mcp-server/ads-mcp-server-get-started', runs: ['https://mcp.facebook.com/ads'] },
    'microsoft-teams': { domain: 'microsoft.com', source: 'https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-teams-tools', runs: ['https://agent365.svc.cloud.microsoft/agents/tenants/{tenantId}/servers/mcp_TeamsServer'] },
    'n8n': { domain: 'n8n.io', source: 'https://docs.n8n.io/connect/connect-to-n8n-mcp-server', runs: ['https://{instance}/mcp-server/http', 'https://github.com/n8n-io/n8n'] },
    'netlify': { domain: 'netlify.com', source: 'https://docs.netlify.com/build/build-with-ai/agent-setup-guides/agent-setup-overview/', runs: ['https://netlify-mcp.netlify.app/mcp', 'claude mcp add netlify --transport http https://netlify-mcp.netlify.app/mcp'] },
    'netsuite': { domain: 'netsuite.com', source: 'https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_0714082142.html', runs: ['https://{accountid}.suitetalk.api.netsuite.com/services/mcp/v1/all'] },
    'okta': { domain: 'okta.com', source: 'https://developer.okta.com/docs/concepts/mcp-server/', runs: ['claude mcp add okta -- uvx okta-mcp-server', 'https://github.com/okta/okta-mcp-server'] },
    'outlook': { domain: 'microsoft.com', source: 'https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-mail-tools', runs: ['https://agent365.svc.cloud.microsoft/agents/tenants/{tenantId}/servers/mcp_MailTools'] },
    'pipedrive': { domain: 'pipedrive.com', source: 'https://support.pipedrive.com/en/article/mcp', runs: ['https://mcp.pipedrive.ai/mcp', 'claude mcp add pipedrive --transport http https://mcp.pipedrive.ai/mcp'] },
    'power-bi': { domain: 'microsoft.com', source: 'https://learn.microsoft.com/en-us/power-bi/developer/mcp/remote-mcp-server-get-started', runs: ['https://api.fabric.microsoft.com/v1/mcp/powerbi', 'https://github.com/microsoft/powerbi-modeling-mcp'] },
    'quickbooks': { domain: 'intuit.com', source: 'https://quickbooks.intuit.com/ai-integrations/', runs: ['https://github.com/intuit/quickbooks-online-mcp-server'] },
    'rippling': { domain: 'rippling.com', source: 'https://www.rippling.com/platform/ai/rippling-mcp', runs: [] },
    'semrush': { domain: 'semrush.com', source: 'https://developer.semrush.com/api/basics/semrush-mcp/', runs: ['https://mcp.semrush.com/v2/mcp', 'claude mcp add semrush --transport http https://mcp.semrush.com/v2/mcp'] },
    'sharepoint': { domain: 'microsoft.com', source: 'https://learn.microsoft.com/en-us/azure/foundry/agents/how-to/tools/work-iq', runs: ['https://workiq.svc.cloud.microsoft/mcp', 'https://github.com/microsoft/work-iq'] },
    'shopify': { domain: 'shopify.com', source: 'https://shopify.dev/docs/api/ai-toolkit', runs: ['https://{shop}/api/mcp'] },
    'splunk': { domain: 'splunk.com', source: 'https://splunkbase.splunk.com/app/7931', runs: [] },
    'tableau': { domain: 'tableau.com', source: 'https://tableau.github.io/tableau-mcp/', runs: ['claude mcp add tableau -- npx -y @tableau/mcp-server', 'https://github.com/tableau/tableau-mcp'] },
    'woocommerce': { domain: 'woocommerce.com', source: 'https://developer.woocommerce.com/docs/features/mcp/', runs: [] },
    'wordpress': { domain: 'wordpress.org', source: 'https://developer.wordpress.org/news/2026/02/from-abilities-to-ai-agents-introducing-the-wordpress-mcp-adapter/', runs: ['https://github.com/WordPress/mcp-adapter'] },
    'workato': { domain: 'workato.com', source: 'https://docs.workato.com/en/mcp.html', runs: [] },
    'workday': { domain: 'workday.com', source: 'https://doc.workday.com/admin-guide/en-us/workday-ai/agents/external-agents/connect-an-external-agent-with-workday-mcp.html', runs: ['https://{agentGatewayRegionEndpoint}/{tenantName}/mcp'] },
    'zendesk': { domain: 'zendesk.com', source: 'https://support.zendesk.com/hc/en-us/articles/11400026079130', runs: ['https://{subdomain}.zendesk.com/mcp'] },
    'zoho-crm': { domain: 'zoho.com', source: 'https://www.zoho.com/crm/developer/mcp.html', runs: [] },
  },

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
