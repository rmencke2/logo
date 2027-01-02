# WebMCP Chrome 162 compatibility checker

Checks whether the WebMCP tools on a web page will register in Chrome 162, and says what to change if they won't. It loads the page in Chrome for Testing 162, watches the registration calls, and reads the page's scripts.

> **Results describe one page load at one point in time.** The WebMCP spec and Chrome may both change before Chrome 162 ships. In build 162.0.8243.0 the new API is still off by default, so the checker turns it on to model the planned launch.

The checker never runs a tool, submits a form or signs in. It is an Influzer project and is not affiliated with Google.

- [What Chrome 162 and the spec define](docs/api-surface.md)
- [Rules, verdicts and scoring](docs/rules.md)
- [Sample: fixtures](samples/fixtures.md) and [sample: five live sites](samples/live-sites.md)

## Setup

You need Node 22.21 or later and pnpm (`corepack enable`).

```bash
pnpm install
pnpm chrome:install
```

The second command downloads `chrome-headless-shell` 162.0.8243.0 from Google into `.cache/chrome`.

## Command line

```bash
pnpm check https://example.com
```

```bash
pnpm check --batch sites.csv --format csv --out results.csv
```

`--help` lists every option. The main ones:

| Option | Effect |
| --- | --- |
| `--json`, `--format markdown\|json\|csv` | Output format |
| `--mode chrome162\|spec\|both` | What to check against |
| `--chrome-version` | A full version (install it first), `stable` or `canary` |
| `--static-only` | Read the code without opening Chrome |
| `--route-change` | Click one same-site link to look for tools that outlive their page. Off by default because it clicks. |
| `--ignore-robots` | Check pages that robots.txt disallows |

A batch file is a CSV with a `url` or `domain` column, or a JSON array. Pages on the same host are checked one at a time, with a pause between them.

## API and web page

```bash
pnpm api
```

```bash
pnpm web
```

The API listens on `127.0.0.1:8787` and the web page on `localhost:3000`.

| Request | Result |
| --- | --- |
| `POST /check` with `{"url": "..."}` | `202` and an `id`. Reuses a check of the same page from the last 10 minutes. |
| `GET /check/:id` | Status, and the result when finished |
| `GET /history?url=...` | Past results, with the tools that appeared and went away |
| `GET /badge.svg?url=...` | Badge with that page's latest result |

| Setting | Default | Meaning |
| --- | --- | --- |
| `PORT`, `HOST` | `8787`, `127.0.0.1` | API address |
| `DB_PATH` | `.data/checks.db` | SQLite file for the queue and history |
| `CONCURRENCY` | `2` | Checks at once |
| `TRUST_PROXY` | off | Set to `1` only behind a reverse proxy that sets or appends to `X-Forwarded-For`. Rate limits then use the last address in it. |
| `API_URL` | `http://127.0.0.1:8787` | Where the web page finds the API. Set it when **building** the web page. |
| `WEBMCP_RULESET` | `rules/chrome-162.json` | Another ruleset |
| `WEBMCP_CHROME_PATH` | | Use this Chrome instead of the installed one |
| `WEBMCP_UPSTREAM_PROXY` | | Send traffic through this proxy. It then does the DNS lookups, so it must block private addresses itself. |

The API has no accounts. Put a reverse proxy in front of the web page and the API before making them public. Next passes a visitor's `X-Forwarded-For` through unchanged and adds none of its own. Without a proxy that sets it, all web visitors share one rate limit, and with `TRUST_PROXY=1` a visitor could forge an address to avoid the limit.

## Directory re-verification

```bash
pnpm reverify --listings listings.json
```

`listings.json` is an array of `{ "domain", "url" }`. The script compares each site with the last run and writes a Markdown and a JSON report to `.data/reports`. A site that can't be reached keeps its last known result and is listed separately.

## How it works

```mermaid
flowchart LR
  CLI[CLI and batch] --> Core
  Web[Web page] --> API[API] --> Queue[(SQLite queue and history)] --> Core
  Job[Re-verification job] --> Core
  subgraph Core[packages/core]
    Dyn[Browser run: Chrome 162 as planned] --> Eval[Rules and score]
    Old[Second run: old API turned back on] --> Eval
    Static[Code analysis: HTML and scripts] --> Eval
    Rules[rules/chrome-162.json] --> Eval
    Dyn -- scripts it loaded --> Static
  end
  Dyn --> Guard[Guard proxy]
  Old --> Guard
  Static --> Guard
  Guard --> Site[Website]
```

1. Chrome opens the page with `window.toolManager` turned on. A recorder installed before any page script notes each registration: entry point, key names, tool name and result. The tool list is then read back from Chrome.
2. The scripts are parsed with acorn. Values are followed through variables, helper functions and arguments, so most minified code can be read.
3. If the page uses the old API, it is loaded again with that API turned on. This shows how many tools the site offers there, compared with Chrome 162.
4. The ruleset turns those facts into findings, a verdict and a score, once for Chrome 162 and once for the spec draft.

### Safety

- All traffic from the fetcher and Chrome goes through a local proxy that refuses private and reserved addresses. It connects to the address it checked, so redirects and DNS changes can't get around it.
- Chrome's sandbox is on. Downloads, pop-ups, service workers, form submissions and non-GET page loads are blocked.
- Each page load has a time limit, and script sizes, request counts and result sizes are capped. Scripts are parsed in a separate thread that is stopped if it takes too long.
- Argument values are never recorded, only key names, plus each tool's name, description and input schema. Reports escape all page content.

## Limits

- **Tools behind a sign-in or a click are not seen.** The checker waits, moves the pointer and scrolls, but does not click.
- **Minified code is approximate.** Findings from it are marked medium or low confidence. Code built at run time, unusual aliasing and values passed between files are not followed. What the browser run sees takes priority.
- **A polyfill installed by plain assignment** and used in the same moment can register tools before the recorder attaches. Those calls may be missing from the report. The polyfill's tools are not counted as registered with Chrome.
- **Library versions** are found only when the version is in the address or the code. Bundlers usually remove it.
- **Whether a tool works when called is not tested**, by design.

## Tests

```bash
pnpm test
```

The unit tests cover code analysis (each fixture readable and minified), the rules, the network guard, the API and the re-verification job. The browser tests run the fixtures in Chrome 162 and fail if any tool runs or any form is sent. `pnpm fixtures:serve` serves the fixtures so you can open them yourself.

On macOS inside a restricted sandbox, Chrome may not start normally. `WEBMCP_CHROME_ARGS=--single-process WEBMCP_CHROME_SANDBOX=0` works there. Use it only when something else isolates the browser.
