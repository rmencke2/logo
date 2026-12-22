# Public beta: deployment runbook

Written 22 December 2026. **Nothing here has been run against production.** Each stage needs the owner's explicit go-ahead.

## How production works today (from the repository)

| | Fact | Source |
| --- | --- | --- |
| Host | One AWS Lightsail instance, Debian 12 (glibc 2.36), nginx in front, PM2 app `logo-generator`, port 4000 | `DEPLOY_INSTRUCTIONS.md`, `ecosystem.config.cjs` |
| What is deployed | **`origin/main`**. `scripts/deploy.sh main logo-generator --server` runs `git reset --hard origin/main`, `npm ci --omit=dev`, `npm rebuild sqlite3 --build-from-source`, `verify-native-deps`, a PM2 restart and a `/healthz` check | `scripts/deploy.sh` |
| Automatic pulls | A server cron (06:15 UTC) runs `sync-mcp-catalog.sh`, which pulls `origin/main` and restarts PM2 **whenever main has new commits**. Merging to main therefore reaches production within a day even without a deploy | `DEPLOY_INSTRUCTIONS.md`, `scripts/sync-mcp-catalog.sh` |
| Runtime | Node ≥ 22.23.4 (`package.json` engines) | `package.json` |
| Settings | `.env` in the app folder, read by `server.js` at start (dotenv). A PM2 restart picks up changes | `server.js:6` |
| Database | SQLite file at `DB_PATH` (documented as `./logo_generator.db`, relative to the app folder, which is PM2's working folder). `*.db` is gitignored, so a deploy never replaces it | `database.js:9`, `.gitignore` |
| Backups | **None in the repository.** Lightsail snapshots: unknown | — |
| Mail | The app has a mail transport (`EMAIL_SERVICE`). **The beta never uses it**: the founder sends each note by hand | `services/businessBeta` |
| Proxy | `trust proxy` is 1, which the beta's rate limit needs | `services/core.js:26` |

Unknown until checked on the server, without changing anything:
- the SSH user and app path (`/home/bitnami/logo` or `/home/ubuntu/logo`);
- the actual `DB_PATH`;
- the Node version;
- whether `BUSINESS_BETA*` is set anywhere.

Stage A starts with these checks.

## The release branch

This working branch is 271 commits ahead of `main`. It carries the whole unmerged Phase 7 stack: about 19,500 lines in 133 runtime files, none of them approved for release. **Merging it to deploy the beta would ship that stack too.**

So the beta and its retention process were lifted onto `origin/main` alone, as the local branch **`release/public-beta`**. It holds:
- the beta's own new files: `services/businessBeta/`, the view, the partial, the CSS, migrations 003 and 004, the operator command, the three test suites and their harness;
- `middleware/bodyParsers.js`;
- the small changes to `server.js` (+2), `services/core.js` (+1/−3), `views/home.ejs` (+2), `services/staticService.js` (+1), `views/privacy.ejs` and `scripts/verify-native.sh` (+3 beta lines);
- the beta documents.

On that tree, all 70 beta checks pass with real node-sqlite3 6.0.1 and ejs 4.0.1. The real `server.js` boots after `npm ci --omit=dev` and serves `/`, `/business-assessment` and `/privacy`. A submission, the founder flow, pause and resume, deletion and verification all worked against the running server. See the launch readiness document for what is and is not verified.

`origin/main` was last fetched here on 20 December (`67fe1d05`). Refresh it first. If main has moved, rebase the branch and rerun the tests.

**Shortest responsible sequence:**
1. The owner reviews `release/public-beta`.
2. Push it and open a pull request to `main`.
3. Merge only after `.env` on the server has both beta switches unset. This matters because the 06:15 sync deploys main on its own.
4. Run Stage A.

## Before anything: on your laptop

```bash
cd ~/dev/influzer-phase7f
git fetch origin
git log --oneline origin/main -1                      # was 67fe1d05 when this was written
git log --oneline origin/main..release/public-beta    # the beta commit(s) only
# If origin/main moved: git rebase origin/main release/public-beta, then rerun the three suites (below)
npm ci
node scripts/test-business-beta.js && node scripts/test-business-beta-prelaunch.js && node scripts/test-business-beta-retention.js
git push origin release/public-beta                   # needs owner approval
# open the pull request to main; merge only after step A2 below
```

## Stage A: deploy with the beta switched off

**On the server** (`npm run deploy:remote -- --check` tests SSH from the laptop):

```bash
ssh -i <key> <user>@18.199.191.173
cd ~/logo
```

**A1. Record the starting state.**

```bash
git rev-parse --short HEAD
node -v                                          # must be v22.23.4 or newer
pm2 status logo-generator
grep -E '^(DB_PATH|BUSINESS_BETA|BUSINESS_BETA_CTA|BUSINESS_BETA_MAX_OPEN|COMMERCIAL_ASSESSMENTS|LIVE_BILLING)=' .env   # prints names and values, no secrets
DB=$(node -e "require('dotenv').config({path:'.env'});console.log(require('path').resolve(process.env.DB_PATH||'logo_generator.db'))")
echo "$DB"; ls -l "$DB"
```

**A2. Make sure both switches are off.**
- There must be no `BUSINESS_BETA=` or `BUSINESS_BETA_CTA=` line with a true value.
- If there is one, comment it out.
- Leave `COMMERCIAL_ASSESSMENTS` and `LIVE_BILLING` exactly as they are.

**A3. Back up the database.** Deploys never touch the database file. This is the restore point.

```bash
mkdir -p ~/influzer-backups && chmod 700 ~/influzer-backups
# Until the new code is deployed, use SQLite's own backup through node-sqlite3 (already installed):
node -e "const s=require('sqlite3');const db=new s.Database(process.argv[1],s.OPEN_READONLY);db.run('VACUUM INTO ?',[process.argv[2]],e=>{if(e)throw e;console.log('backup ok')})" "$DB" ~/influzer-backups/influzer-$(date +%Y%m%d-%H%M)-pre-beta.db
chmod 600 ~/influzer-backups/*.db; ls -l ~/influzer-backups
```

**A4. Merge the pull request** (owner). Then deploy:
- either from the laptop: `npm run deploy:remote`;
- or on the server: `./scripts/deploy.sh main logo-generator --server`.

The script reinstalls dependencies, rebuilds sqlite3, restarts PM2, and fails unless `/healthz` answers 200.

**A5. Add the beta tables on purpose and check the path.**

```bash
node scripts/business-beta.js --db "$DB" backup --out ~/influzer-backups/influzer-$(date +%Y%m%d-%H%M)-pre-init.db
node scripts/business-beta.js --db "$DB" init         # must print "Database: <the same path as $DB>"
node scripts/business-beta.js --db "$DB" status       # paused: false, maxOpen: 5, open: 0
node scripts/business-beta.js --db "$DB" pause        # keep intake closed until Stage B wants it
```

**A6. Check that the existing site still works.**

```bash
for u in /healthz / /privacy /mcp /support; do printf '%s %s\n' "$u" "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4000$u)"; done
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4000/business-assessment   # 404: the switch is off
curl -s http://127.0.0.1:4000/ | grep -c 'business-assessment'                       # 0: no call to action
pm2 logs logo-generator --lines 50 --nostream
```

Then open `https://influzer.ai/` and `https://influzer.ai/privacy` in a browser. The privacy policy now has section 5, "Business assessment requests".

**Stage A is done when:**
- the site works;
- `/business-assessment` answers 404;
- the beta tables exist;
- intake is paused;
- two backups exist.

## Stage B: founder verification (intake on, no call to action)

**From now on, the direct URL is public.** Anyone who knows or guesses `/business-assessment` can submit. It is not linked, it is `noindex`, and it is capped at 5 open requests.

**B1. Switch intake on.**

```bash
cd ~/logo
echo 'BUSINESS_BETA=1' >> .env
grep -E '^BUSINESS_BETA' .env                        # BUSINESS_BETA=1 only, no CTA line
pm2 restart logo-generator && sleep 5 && curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4000/healthz
node scripts/business-beta.js --db "$DB" resume
```

**B2. Check the page:**
- in a private window on a desktop, and on a physical phone, open `https://influzer.ai/business-assessment`;
- **the form, the fictional example and "How we use what you send" all appear;**
- **view source: `noindex` is present, and `googletagmanager` is absent;**
- the home page has no call to action.

**B3. Submit a controlled fictional request** from the phone:
- business "TEST — fictional bike shop";
- your own address, for example `support@influzer.ai`;
- tick the follow-up box.

You should see "Thanks, your request has arrived". Then on the server:

```bash
B="node scripts/business-beta.js --db $DB"
$B queue                                              # one request, status received
pm2 logs logo-generator --lines 100 --nostream | grep -ci 'fictional bike' # 0: no request text in the logs
```

**B4. Founder flow.** Follow the founder guide, steps 2–8:

```bash
$B show <ref>
$B screen <ref> accept --by Founder
mkdir -p ~/beta-work/drafts ~/beta-work/outbox && chmod 700 ~/beta-work
$B draft <ref> --out ~/beta-work/drafts/<ref>.json     # edit "draft" with nano
$B save <ref> ~/beta-work/drafts/<ref>.json --by Founder
$B approve <ref> --version <n> --recipient <your address> --by Founder
$B export <ref> --outbox ~/beta-work/outbox
cat ~/beta-work/outbox/<ref>-v<n>-d<id>.txt
```

Send it by hand from the support mailbox to your own address. Check that it arrives. Then:

```bash
$B delivered <ref> confirmed --by Founder
$B status                                             # open: 0 — the slot is back
```

**B5. Deletion.**

```bash
$B delete-request <ref> --dry-run
$B delete-request <ref> --confirm --by Founder
```

Delete the test email thread in the mailbox, including Sent and Trash. Then:

```bash
$B confirm-manual <ref> mailbox --by Founder && $B confirm-manual <ref> copies --by Founder
$B verify-deletion <ref> --email <your address>; echo "exit $?"    # exit 0
ls ~/beta-work/outbox ~/beta-work/drafts                           # empty
```

**B6. Pause and resume.**
1. Run `$B pause`. The page now shows "aren't taking new ones right now", with no form.
2. Run `$B resume`. The form is back.
3. Run `$B capacity 0`. The page shows full.
4. Run `$B capacity 5`.

**Stage B is done when** every step above has happened, and `$B summary` shows one delivery.

## Stage C: public promotion

**C1.**

```bash
echo 'BUSINESS_BETA_CTA=1' >> .env
grep -E '^BUSINESS_BETA' .env                        # both lines
pm2 restart logo-generator && sleep 5 && curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4000/healthz
curl -s http://127.0.0.1:4000/ | grep -c 'href="/business-assessment"'   # 1
```

**C2. Check the home page** on a desktop and a phone: the call to action "Where could your business save time?" sits after the business band, and leads to the form.

**C3. Confirm the queue accepts requests.** `$B status` shows `accepting: true`.

**C4. Start the daily routine** in the founder guide. **The public URL is `https://influzer.ai/business-assessment`.**

## Rollback

| Problem | Do this | Data |
| --- | --- | --- |
| Too many requests or a bad week | `$B pause` (immediate, no restart) | Kept |
| Hide the call to action | Remove `BUSINESS_BETA_CTA` from `.env`, then `pm2 restart logo-generator` | Kept |
| Close the beta entirely | Remove both `BUSINESS_BETA` lines, restart. `/business-assessment` answers 404 | Kept. Keep running the weekly purge until every request is deleted |
| The deploy broke the site | `git reset --hard <A1 commit>` on the server, `npm ci --omit=dev && npm rebuild sqlite3 --build-from-source && pm2 restart logo-generator`, then revert the merge on main **before 06:15 UTC**, or the sync pulls it back | Untouched (the tables are additive) |
| The database is damaged | `pm2 stop logo-generator`, `cp "$DB" "$DB.broken"`, `cp ~/influzer-backups/<latest>.db "$DB"`, `pm2 start logo-generator`. Then re-apply deletions made after that backup (see `PUBLIC_BETA_RETENTION.md`) | Back to the backup |
| Remove the beta tables (only after the last deletion) | `DROP TABLE` each `business_beta_*` table | Gone |

**Never** set `BUSINESS_BETA` in the PM2 environment or the shell. Keep it in `.env` only, so removing it there and restarting always turns it off. If in doubt, run `pm2 env 0 | grep BUSINESS`.

## Independence from everything else

| | Status | How it was checked |
| --- | --- | --- |
| Commercial checkout, `/assessments`, `COMMERCIAL_ASSESSMENTS` | Not read or changed | The beta never requires `commercial*`. `test-commercial-flags` passes on the release tree |
| Live billing, Stripe | Not touched | No beta file requires billing. The harness strips `STRIPE`, `LIVE_BILLING` and `SECRET` variables, and 0 network attempts were made |
| Reasoning pilot, advisor, blueprint, model spend | **Not on the release branch at all** | They are not in `origin/main` + beta. A check in `test-business-beta.js` also asserts that the beta loads none of them |
| Model processing | None | No model client is required anywhere in `services/businessBeta` |
| Automatic delivery | None | `export` writes a file. Sending is by hand, and the outcome is recorded by hand |
