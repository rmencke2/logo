# 0027 — A simpler homepage, tested against today's

30 Dec 2026. Status: in review. Off by default. Brief: `docs/homepage/PROMPT.md`.

## Decision

- The address stays `/`. While the test is on, the server gives half of the visitors the new page (B) and half today's page (A). Title, description, canonical address and structured data are the same. Bots always get A.
- The switch is on `/admin/home-test` and has three positions: off, count A only, test. It works without a restart. Off means A for everyone, no cookie, nothing counted. It refuses to start while the $49 wording test on the same page is on, or while the policy pages do not name the cookie.
- First one week of counting A alone, to know how many visitors there are and how many do something. Then the sample is set.
- The cookie `home_ab` is signed, lasts 90 days and belongs to one run. A new run draws again. `?home_variant=a|b` shows a version without a cookie and without counting. Signed-in staff are not counted.
- If somebody switches the wording test on later, this test pauses: everyone gets A, uncounted.
- If B cannot be made, the visitor gets A and is not counted for that view.
- Answers of `/` are private and vary by cookie, so no shared cache can mix the versions.

## What is counted

- A visitor counts once the page's script ran, in both versions. The browser sends fixed words only (`home_search`, not the search). The server refuses any other word.
- Main number: visitors who search, open a listing, choose an AI app or start a submission, of all visitors.
- Submissions, newsletter sign-ups and $49 orders are linked to the version on the server. A submission also keeps the version of the submit test.
- Opening a directory (`home_browse`) is counted apart. A sends people to a directory to search there and B has the search on the page, so part of a win for B can come from the definition. Look at this line before deciding.
- One network can add at most 60 page views an hour, so a script without cookies cannot fill the test.
- Days count only when there were visitors. A stopped test does not get older.
- Newsletter and $49 are raw counts. They are too small to compare.

## Search text and Google Analytics

Google's tag read the full address, so searches such as `/mcp?q=...` reached it, also while typing. Its own off switch is now on for every address with a field that somebody types (`q`, `url`, `email` and others), until the next page load. Other addresses are sent with campaign names only. Search result pages, and "Browse by job" links, therefore no longer show in Analytics, and page views there drop from the day this ships. `/search` does not load the tag at all.

## Reading the result

At least 14 days and the sample shown on the admin page. No changes to B in between. Ship B when the main number is clearly up and nothing important is clearly down. The admin page shows desktop and phone apart, and warns when the split is not 50/50.

## Known limits

- People who block cookies count as new visitors each time, in both versions.
- The server's own request log still holds the full address of a search, as it did for `/mcp?q=`.
- Whether the cookie needs consent under local law is not decided here. The site has no consent banner today.
- B loads the Analytics tag once, A twice, so page views in Analytics are not comparable between the versions.

## Review

An independent agent reviewed the diff on 30 December 2026: no problem with assignment, caching or escaping. Two findings had to be fixed (wording of "Add yours", the limit above) and ten were minor. All are fixed, except the page views lost in Analytics, which is the price of not sending searches.

## Rollback

Switch the test off. To remove it, revert the commit. The tables `home_test_*` can stay, nothing else reads them.
