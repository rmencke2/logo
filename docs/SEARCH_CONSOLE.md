# Search tab in the admin area

The Search tab in `/admin` shows how influzer.ai performs in Google: clicks, impressions, queries, pages, and appearances in Google's generative AI results. It also shows referring sites and Google Analytics.

Search data is copied into the site's database once a day through Google's Search Console API. Access is read-only.

## Setup

1. In Google Cloud, open the project that owns the service account and enable the **Google Search Console API**. If Google Analytics reports already work on the server, use the same service account. Otherwise create one and download a JSON key.
2. In Search Console, open the influzer.ai property, then **Settings > Users and permissions > Add user**. Add the service account's email address (it ends in `.iam.gserviceaccount.com`) with **Restricted** permission.
3. On the server, add the property to `.env`:

   ```
   GSC_SITE_URL=sc-domain:influzer.ai
   ```

   The value must match the property exactly. Use `sc-domain:influzer.ai` for a domain property, or the full address with its final slash, such as `https://www.influzer.ai/`, for a URL-prefix property.
4. Set a key only if Google Analytics is not configured: `GOOGLE_APPLICATION_CREDENTIALS` with the path of the key file, or `GSC_CREDENTIALS_JSON` with its contents. Never commit the key.
5. Restart the app, open the Search tab, and press **Sync now**.

The Google Analytics part also needs `GA4_PROPERTY_ID`, with the service account added as a Viewer on that property.

## How it works

- `services/searchConsoleService.js` checks hourly whether a sync is due. It syncs about every 20 hours and retries 3 hours after a failure.
- The first sync copies 480 days of daily totals and 190 days of queries and pages. Later syncs fetch the last few days again and overwrite them.
- Only finalized data is stored, so the newest day is usually 2 to 3 days old. Days follow Pacific time, as in Search Console.
- Generative AI data starts on 18 May 2026. Google gives no queries or positions for it.
- Tables: `search_console_daily`, `search_console_pages`, `search_console_queries`, `search_console_sync`.
- Query totals are lower than the overall totals because Google leaves out rare queries.

The API is used instead of Google's Search Console MCP server because Google has not announced or documented that server.

## Turning it off

Remove `GSC_SITE_URL` and restart. Stored data stays visible in the tab. The four tables hold only copied data and can be dropped.

## Test

`node scripts/test-search-console.js` runs against a throwaway database and a fake Google.
