# Smithery listings: what happens to each one

30 December 2026. **Approved by the owner on 30 December 2026, with the proposals for the 27 uncertain ones, and live since that day (pull request 370). The last three listings follow on `fix/smithery-on-hold`.**

The table is [smithery-changes.csv](smithery-changes.csv): one row for each listing, with what happens to it, where it goes, the source, the test answer and a note. Why these listings are dead is in [smithery-listings.md](smithery-listings.md).

| What happens | On run.tools | On server.smithery.ai | Together | In the live sitemap |
|---|---|---|---|---|
| Redirect | 42 | 6 | 48 | 41 |
| New address | 113 | 11 | 124 | 108 |
| Install steps | 31 | 52 | 83 | 30 |
| To confirm | 24 | 3 | 27 | 24 |
| Unlist | 48 | 118 | 166 | 48 |

The table above is the proposal. What was applied, in the columns `decision`, `docs` and `install_command` of the CSV: 55 redirects, 139 new addresses, 84 with install steps and 170 unlisted.

The owner corrected this:

- `intake-triage-steadyfetch` is unlisted, because the maker of the package is unknown.
- Six new addresses belonged to a listing we already have, so each pair is one listing now. `nexgendata-apify-` github, google-maps, finance, legal and redfin stay and take the place of `com-thenextgennexus-...`. `slmusayev-tls-radar` redirects to `com-tlsradar-tlsradar`. No other changed listing shares its address with another one.
- `pipeworx-gateway`, `pipeworx-pipeworx` and `defi-io-smartcontract` were on hold at first. The owner then tested both addresses from our server, and they answer. So `pipeworx-gateway` and `defi-io-smartcontract` have their address, and `pipeworx-pipeworx` redirects to `pipeworx-gateway`. The maker's own description of `defi-io-smartcontract` also names `https://mcp.smarts.md`.

There are 448 listings, not 442. Five more on `server.smithery.ai` are only in `data/mcp-servers-discovered.json`, and `gautamgb-mcpindex` has no address at all, only a link to its old Smithery page. It is counted in the first column.

## How each address was checked

- The address comes from the maker: the official registry, the maker's repository, or a listing we already have. Where it does not, the listing is under "To confirm".
- Each address got an unauthenticated `initialize` and `tools/list` on 30 December. No tool was called and nobody signed up.
- The tool names were compared with the ones we store. 17 of the new addresses ask for a sign-in, so their tools could not be compared. The listings on `server.smithery.ai` have no stored tools, so there maker and product come from the repository only.
- Packages and repositories were checked for existence and maker. None was installed or run.

The tool comparison found two wrong addresses in the first report. `cyanheads-protein-mcp-server` had the address of another server by the same maker, and `joelasota-synmerco` had an address with other tools. Both are corrected here and there.

`brave` is the only one in the business Top 100. The first report sent it to `brave-search`. Now `brave` stays and gets the install steps of Brave's own package, because `brave-search` describes an old package that Brave did not make.

## To confirm

| Listing | Goes to | Test on 30 December | What to decide |
|---|---|---|---|
| `pipeworx-gateway` | https://gateway.pipeworx.io/mcp | no answer from here (connection fault) | Proposed: new address. Try it from our server first: the maker runs this host, but it did not answer from here |
| `googlesheets` | google-sheets | open, 9 tools; 0 of our 13 stored tools are there | Proposed: redirect to google-sheets. Same service, other maker: this one was Arcade's, the other is Google's own |
| `subwayinfo` | https://subwayinfo.nyc/mcp | open, 26 tools; 23 of our 23 stored tools are there | Proposed: new address. Address comes from a third-party directory (mcp.so) |
| `googlecalendar` | google-calendar | open, 9 tools; 0 of our 9 stored tools are there | Proposed: redirect to google-calendar. Same service, other maker: this one was Arcade's, the other is Google's own |
| `nutribalance-nutribalance-mcp` | https://nutribalance-mcp.vercel.app/mcp | open, 5 tools; 5 of our 5 stored tools are there | Proposed: new address. Address comes from a third-party directory, not from the maker |
| `intake-triage-steadyfetch` | PyPI steadyfetch | package exists, not run | Proposed: install steps. The package page names no maker, so I could not link it to this listing |
| `pipeworx-pipeworx` | https://gateway.pipeworx.io/mcp | no answer from here (connection fault) | Proposed: redirect to pipeworx-gateway. Same address as pipeworx-gateway, so two listings of one server. Did not answer from here |
| `tijaniismael62-revnuvo-dns` | https://mcp.revnuvo.site/mcp | open, 9 tools; 0 of our 9 stored tools are there | Proposed: unlist. Other maker account and no tool in common: another product |
| `moodtrip-moodtrip-hotel-search` | https://api.moodtrip.ai/api/mcp-http | open, 12 tools; 12 of our 12 stored tools are there | Proposed: new address. Address from Smithery's own page of the server |
| `googledrive` | google-drive | open, 18 tools; 0 of our 18 stored tools are there | Proposed: redirect to google-drive. Same service, other maker: this one was Arcade's, the other is Google's own |
| `aiwyn` | https://mcp.columnapi.com/mcp | open, 10 tools; 10 of our 10 stored tools are there | Proposed: new address. Address comes from a third-party directory, not from the maker |
| `spacepacket-e3d-ai` | https://mcp.e3d.ai/mcp | open, 15 tools; 10 of our 22 stored tools are there | Proposed: new address. Third-party source. Half of the tools are gone or renamed |
| `slmusayev-tls-radar` | https://tlsradar.com/api/v1/mcp | open, 16 tools; 16 of our 17 stored tools are there | Proposed: new address. Address from Smithery's own page of the server |
| `ckbk-subwayinfo-nyc` | https://subwayinfo.nyc/mcp | open, 26 tools; 22 of our 22 stored tools are there | Proposed: redirect to subwayinfo. Same address as subwayinfo, so two listings of one server |
| `bbeksh-mcppedia` | https://mcppedia.org/mcp | open, 7 tools; 7 of our 7 stored tools are there | Proposed: new address. Address tried on the site that the listing names, not published by the maker |
| `xjtlumedia-x23` | https://ai-answer-copier.vercel.app/api/mcp | open, 34 tools; 34 of our 34 stored tools are there | Proposed: new address. Source is a package page; the server calls itself markdown-formatter-mcp, not AI Answer Copier |
| `defi-io-smartcontract` | https://smarts.md/mcp | no answer from here (connection fault) | Proposed: new address. Try it from our server first: the maker names the address, but it did not answer from here |
| `bitget-ai-bitget-mcp` | https://agent.bitget.com/mcp | open, 6 tools; 0 of our 19 stored tools are there | Proposed: unlist. Official Bitget address, but no tool in common with the listing: another product. Could be added as a new listing |
| `hello-uvza-sansfiction` | https://sansfiction.com/api/mcp | open, 16 tools; 16 of our 16 stored tools are there | Proposed: new address. Address comes from a third-party directory, not from the maker |
| `florian-weavely` | https://mcp.weavely.ai/mcp | open, 17 tools; 13 of our 13 stored tools are there | Proposed: new address. Address comes from a third-party directory, not from the maker |
| `hamrun-hamrun` | https://mcp.ham.run/mcp | open, 13 tools; 11 of our 11 stored tools are there | Proposed: new address. Address comes from a third-party directory, not from the maker |
| `mr-gigiliiii-d3vtools` | https://d3v.tools/mcp/tools | open, 3 tools; 3 of our 3 stored tools are there | Proposed: new address. Address comes from a third-party directory, not from the maker |
| `vdineshk-sg-company-lookup-mcp` | https://sg-company-lookup-mcp.sgdata.workers.dev/mcp | open, 4 tools; 4 of our 4 stored tools are there | Proposed: new address. Address comes from a third-party directory, not from the maker |
| `koumoul-ademe-opendata` | https://data.ademe.fr/mcp-server/datasets/mcp | open, 7 tools; 5 of our 6 stored tools are there | Proposed: new address. Address comes from a third-party directory, not from the maker |
| `ai-smithery-exa-labs-exa-code-mcp` | exa | nothing to test | Proposed: redirect to exa. Same maker, but an older experiment with other tools; its repository is gone |
| `ai-smithery-jweingardt12-mlb-mcp` | github.com/jweingardt12/mlb_mcp | nothing to test | Proposed: install steps. Same account and subject, but I could not prove that it is the same server |
| `ai-smithery-serkan-ozal-driflyte-mcp-server` | npm @driflyte/mcp-server | nothing to test | Proposed: unlist. The maker's address https://mcp.driflyte.com/mcp and website could not be reached; the package probably needs them |

## To unlist, in the live sitemap

Check the visits of these in the Search tab of `/admin` first. Visits are not known here. The page then answers 404 and leaves the sitemap. The uses are Smithery's own count, not our visits.

| Listing | Smithery uses | Why |
|---|---|---|
| `henry-ships-sparkforge` | 219,896 | https://sparkforge.sh/mcp: 404 |
| `fenglucc-ko-financial-data` | 40,620 | No working address or package found |
| `jordan-s648-polymarketscan` | 39,483 | No working address or package found |
| `emblemai-emblem-mcp` | 25,084 | https://emblemvault.ai/api/mcp: 404 |
| `smithery-ai-national-weather-service` | 17,177 | No working address or package found |
| `ramboweb3-hivecast-x711` | 16,923 | https://x711.io/mcp: 404 |
| `naver-search` | 13,327 | No working address or package found |
| `friso-compliancecheckup` | 11,175 | No working address or package found |
| `pinksaltlamp75-your-echo-agent` | 10,070 | No working address or package found |
| `xqb-vibe-pay` | 8,540 | No working address or package found |
| `openclaw-hal9000-romulus-31780` | 8,353 | No working address or package found |
| `dev-7bd0-mcp-server` | 7,877 | No working address or package found |
| `vivaldoeuropes-vivaldo-product-discovery` | 7,716 | No working address or package found |
| `king-of-the-grackles-discourse-forum-mcp` | 6,591 | No working address or package found |
| `sincetomorrow-cultural-intelligence` | 6,429 | No working address or package found |
| `google-news` | 6,379 | No working address or package found |
| `secureship-docs` | 6,130 | No working address or package found |
| `thierrythevenet-talao` | 6,098 | No working address or package found |
| `ahmed2real-thinkzone` | 5,850 | No working address or package found |
| `loved0543-kdata-gate` | 5,352 | https://kdata-gate.vercel.app/mcp: 404 |
| `rileycraig14-nexus-intelligence` | 4,735 | No working address or package found |
| `agonzalez-prueba-mcp-seeker` | 4,405 | No working address or package found |
| `a2a-llm-orchestration-agent` | 4,178 | No working address or package found |
| `ciprianpater-srv-d7aoqmh5pdvs7391dcqg` | 4,056 | No working address or package found |
| `yakenator-web-inspector` | 3,818 | No working address or package found |
| `heavysword1-agentecon` | 3,813 | No working address or package found |
| `naimterrache-bjj-belt-progress` | 3,549 | No working address or package found |
| `kaimeilabs-guardian-engine` | 3,246 | No working address or package found |
| `joshuaogabriel-anchor-compliance` | 3,121 | No working address or package found |
| `r-yoshikawa-shirabe-calendar` | 2,944 | No working address or package found |
| `philpof102-mainstreet` | 2,881 | https://avisradar-production.up.railway.app/mcp: 404 |
| `zlurp-zlurp` | 2,458 | No working address or package found |
| `underground-district-ucd-mcp` | 2,406 | No working address or package found |
| `rafa-minhamorada-pt` | 2,314 | https://minhamorada.pt/api/mcp: 410 |
| `standardaccounting-public-mcp` | 2,221 | No working address or package found |
| `jobly-jobly-mcp` | 2,218 | No working address or package found |
| `aitutor3-calculator-mcp-test` | 2,021 | No working address or package found |
| `samimeshkor-dynamic-feed` | 1,977 | https://dynamicfeed.ai/mcp: 404 |
| `meydancisezgi-gigora` | 1,922 | https://gigora.live/api/mcp: 402 |
| `alex-kenny-lee-vfjv-panko-food-safety` | 1,918 | No working address or package found |
| `vinaybhosle-shippingrates-mcp-server` | 1,820 | https://mcp.shippingrates.org/mcp: 410 |
| `housingassist-tokyo-housing` | 1,712 | No working address or package found |
| `dimitry-parse-mcp` | 1,639 | No working address or package found |
| `vestara-america-law-graph` | 1,586 | No working address or package found |
| `janmacher02-xl8y-sec-edgar-mcp` | 1,568 | No working address or package found |
| `seahbk1006-seahboonkeong-chat-bnmapi` | 1,565 | No working address or package found |
| `data-transform-agent-data-transform` | 1,505 | No working address or package found |
| `janmacher02-xl8y-amazon-intel-mcp` | 1,275 | No working address or package found |

## To unlist, not in the sitemap

118 listings on `server.smithery.ai`, all in the CSV:

| Why | Listings |
|---|---|
| Test, homework, template or tutorial | 44 |
| Repository gone or never named, nothing else found | 38 |
| Copy of someone else's server | 14 |
| Repository has no steps to run it without Smithery | 12 |
| Other, see the note in the table | 10 |

## How it was applied

- `node scripts/apply-smithery-changes.js` reads the table and `smithery-tools.json` (what the new addresses reported) and changes `data/servers-generated.json` and `data/mcp-servers-discovered.json`. It also removes the stored checks of these listings, because they were about the old address. Running it twice changes nothing more.
- The daily check rewrites the same data files. **If main has moved on before this ships, take those data files from main and run the script again**, instead of merging them by hand.
- Redirects are in `services/mcpSlugAliases.js`. The five `com-thenextgennexus-...` copies are also in `data/mcp-listing-blocklist.json`, so the registry does not bring them back. Unlisted pages answer 404 with noindex.
- Changed listings have the source `smithery`, so the weekly refresh keeps them as they are. If a maker later adds the same repository to the registry, our page stays. Rows that came from the registry lose the "official" mark: anyone can publish there.
- 31 listings have an install command, only where the maker's documentation shows that package run with `npx` or `uvx`. Where it needs a key, the command says `KEY=your_value`. The setup files for Cursor and VS Code on the page do not show the key: that is how the page works for every listing. The other 53 lead to the maker's repository or package page.
- `services/mcpEndedHosts.js` names the two hosts that have ended. The weekly refresh and the importer for other directories leave out every row with such an address, and no longer ask Smithery.

## Checks

- 448 of 448 listings are as decided. No page outside the table disappeared.
- Two deploys in a row, with an approval that exists only on the server, and then two refreshes: no dead address, no lost page, and every new address and command stayed.
- The 120 new addresses without a sign-in answered again on 30 December, and the listings have the tools they reported. The other 17 ask for a sign-in and keep the tools we had. In the description of `oblipali-sms-marketing`, 22 tools became 27, the number its server reports.
- `gateway.pipeworx.io` and `smarts.md` do not answer from here (connection fault). They answer from our server, and the makers' READMEs name both addresses. Their tools are the ones we had, until the daily check reads them.
- `dev-kaimeilabs-guardian-engine` stays listed and has the same maker as the unlisted `kaimeilabs-guardian-engine`. Its address answered 404 to our test, so there is no redirect.
- Not checked: claims, owners and approvals that exist only on the server. In the files here, none of the 448 listings has an owner.
- `brave`, `bouch-uk-due-diligence`, `adamamer20-paper-search-mcp-openai`, `pubmed` and `onesignal-onesignal` are back in the Top 100, where they were until Smithery closed. The ranking was not changed. They push out five that came in for them: `google-sheets`, `jira`, `keboola`, `mem0` and `mercado-libre`.

Proposal, no workflow was changed: remove the line `SMITHERY_MAX_PAGES: 150` from `.github/workflows/refresh-mcp-catalog.yml`. Nothing reads it any more in the refresh, and it does no harm.

Rollback: revert the commits. The listings then come back with their dead addresses.
