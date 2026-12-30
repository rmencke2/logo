# Listings on Smithery's hosting (`run.tools`): what happened and what to do

> What happens to each listing is now in [smithery-changes.md](smithery-changes.md), which replaces the options below. Two addresses were corrected there and in the CSV on 30 December.

30 Dec 2026. Report only: no listing, code or workflow was changed. Every listing with its result is in [smithery-listings.csv](smithery-listings.csv).

## In short

- Smithery **shut its hosting down**. It is not an outage and the addresses did not move. All 257 are dead for good.
- **158 of the 257** can be saved: 43 are already listed here under another address, and 115 have a working address from the maker.
- 20 more have a likely address that a person should confirm, 31 can only be run on your own computer, and for 48 nothing was found.
- Our pages say "Not responding", but still tell visitors to paste the dead address. 251 of the 257 pages are in the live sitemap (6,119 pages).
- **Recommended: option 1**, sort them by result: redirect, replace, or unlist.
- Not in the task, same cause: **185 more listings** use `server.smithery.ai`, which is dead too.

## 1. What happened

| Date | What | Source |
|---|---|---|
| 5 Aug 2026 | Arcade.dev bought Smithery | [Arcade](https://www.arcade.dev/blog/smithery-joins-arcade/) |
| 31 Oct 2026 | Announced end of server URLs on `run.tools` and `server.smithery.ai`, the Smithery API, accounts and API keys | [Smithery's notice](https://smithery.ai/future) |
| 7 Dec 2026 | Last day the addresses answered us: 253 of 253 checked | `data/mcp-validation-state.json`, commit `8c112af4` |
| 8 Dec 2026 | All 256 checked failed, and on every daily check looked at since | same file, commit `9fe01fc1` |
| 15 Dec 2026 | Last weekly refresh that got listings from Smithery's API | commit `04b16e33` |
| 21 Dec 2026 | The refresh got nothing and dropped all 262 Smithery listings | commit `26eef454` |
| 24 Dec 2026 | We took that for an outage and put 257 back | commits `337f57e0`, `882e3426` |

**Confirmed.** The shutdown is Smithery's own statement. The notice tells users to switch to "the vendor's official MCP URL". Smithery remains as a directory without hosting. On 30 December `api.smithery.ai` and `server.smithery.ai` no longer existed in public DNS, so their silence was not our sandbox.

**Not confirmed.**
- Why the addresses worked for five weeks after the announced date.
- Who controls `run.tools` now. Its front page redirects to `hatchery.build`, a workspace product for AI evaluations. Nothing found links it to Smithery. If the domain has a new owner, that owner could answer on the addresses we still publish. That is a reason not to wait.

Smithery's directory is little help for replacements: 254 of our 256 listings from Smithery have no page there any more. The other two are PubMed and OneSignal, and both show a new address.

## 2. The 257 listings

| Group | Listings | In sitemap | What it means |
|---|---|---|---|
| Duplicate | 43 | 42 | The same service is already listed here with another address or command |
| Vendor address | 115 | 111 | The maker or the official registry gives an address, and it answered: 104 open, 11 ask for a sign-in |
| To confirm | 20 | 20 | 17 answered, but only a third-party site gives the address or the maker is unclear. 3 could not be reached from here |
| Run it yourself | 31 | 30 | No working address; a package or public repository exists. None was run |
| Nothing found | 48 | 48 | No working address, package or repository found |

Each group counts a listing once. Four pairs in the middle groups share one address (Agent Utils, Delx, Mirabello, SubwayInfo), so one of each pair is a duplicate as well.

**Most used.** Of the 30 with the highest use count on Smithery, 9 are duplicates, 8 have a vendor address, 3 are to confirm, 3 can be run yourself, and for 7 nothing was found. The CSV is sorted by group, then by use count. Views on our own site are only in the production database, which was not read.

**Top 100.** None of the 257 is in the general Top 100. One is in the business Top 100: `brave`, rank 31. It duplicates `brave-search`, but that listing uses the old package `@modelcontextprotocol/server-brave-search`. Brave's own is `@brave/brave-search-mcp-server`.

**Biggest single maker.** 37 listings are by `cyanheads`. All 37 have an address on `caseyjhand.com` in the official registry, and all 37 answered.

### How it was checked

- Matched against our catalog by repository, name and stored tool list; against a full copy of the official MCP registry (111,573 names); against 220 possible GitHub READMEs; and by web search for about 60 services still open.
- Each address found got one kind of MCP request, `initialize`, without a sign-in. No tool was called and no account was made. For duplicates, today's daily check was used.
- The CSV names the source of each address. A `registry:` name can be looked up at `https://registry.modelcontextprotocol.io/v0/servers?search=<name>`.
- An answer proves that a server is there, not that it has the same tools. Account names often differ between Smithery and the registry, so read each source before publishing an address.
- For the three Google listings and PubMed, the replacement is a different server for the same service.
- "Nothing found" is not proof that nothing exists. Some makers have clearly stopped: DataNexus, ShippingRates and Minha Morada answer 410 (gone).

## 3. What the scheduled refresh does

Tested by running the refresh's own functions on the catalog in memory, with Smithery returning nothing.

| Change | After the next weekly refresh |
|---|---|
| Nothing | All 257 stay. `source-fallback.js` keeps the old rows when a source returns less than half |
| Address edited in `servers-generated.json` | Stays, but the setup steps still say "Open smithery.ai, click Connect" |
| Row added to `mcp-servers-manual.json`, old row left | The old Smithery row wins in the generated file, with the dead address |
| Rows deleted from `servers-generated.json` | 256 stay away. `io-github-devshero-shadowcrawl` returns from `mcp-servers-discovered.json` |
| `CATALOG_ACCEPT_SOURCE_DROP=smithery` | Drops the same 256 in one run |
| Smithery's API answers again | Its address overwrites ours, in the weekly refresh and the daily check |

- `fetch-servers.js` still asks Smithery every week, and `enrich-tools.js` for each listing. Both only fail now.
- `validate-mcp-catalog.js` calls the dead addresses every day. It does not remove listings.
- `live_failed+smithery_fallback` means "the server failed, so Smithery was asked". It does not mean Smithery answered. The status next to it, `live_failed_kept`, shows that it did not, and `mcp-quality.js` handles that correctly.
- 184 of the 185 `server.smithery.ai` listings come from the official registry, which still marks them active. Deleting them does not help: the next refresh brings them back. They need a rule that skips dead hosts.

**So a fix holds only if** the old rows leave `servers-generated.json`, replacements go in `mcp-servers-manual.json`, ShadowCrawl is changed in the discovered file, and the refresh stops asking Smithery.

## 4. Options

### Option 1: sort by result (recommended)

| Group | Do |
|---|---|
| 43 duplicates | 301 redirect to the listing that works, in `services/mcpSlugAliases.js` |
| 115 vendor addresses | New address on the same page, after a person has read the source |
| 20 to confirm | Take the dead address off now; replace or unlist after a check |
| 31 run it yourself | Install command or repository link instead of the address |
| 48 nothing found | Unlist; the page answers 404 |

- **Search:** 111 pages with a new address keep their URL, and 42 redirect to a close match. Google normally passes signals on through a 301. 48 pages go, under 1% of the sitemap.
- **Cost:** the most work, in two or three pull requests. Redirects and unlisting can go first.
- **Risk:** a wrong address on a listing. The owner should approve the table, as with the 14 earlier repairs.

### Option 2: keep all pages, marked "hosting ended"

- Remove the address and say that Smithery's hosting ended.
- **Search:** no URL disappears at once, but 251 pages stay that help nobody connect. Those can lose their ranking anyway.
- **Cost:** a small code change, since no such status exists. Quick, and useful as a first step to option 1.

### Option 3: unlist all 257

- Delete the rows and accept the drop.
- **Search:** 251 URLs answer 404, 4% of the sitemap. Any traffic they have is lost, also for the 158 that can be saved.
- **Cost:** the least work.

With every option: stop asking Smithery, and skip `run.tools` and `server.smithery.ai` in all sources. That also settles the 185 other listings. None of their pages is in the sitemap, and the one opened is `noindex`, so little search traffic is at stake.

**Not known:** how many visits these pages get. Before the 48 are unlisted, look them up in the Search tab in `/admin`.

## To decide

1. Option 1, 2 or 3?
2. Should the 185 `server.smithery.ai` listings go in the same change?
