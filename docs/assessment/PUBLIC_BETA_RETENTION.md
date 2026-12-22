# Public beta: retention and deletion

Written 22 December 2026 on branch `fix/public-beta-readiness-and-pilot-fixes`. The same files are on the local release branch `release/public-beta` (see `PUBLIC_BETA_LAUNCH_READINESS.md`).

The assessment page promises deletion 90 days after the reply. This document sets out how that promise is kept, what the code does, and what the founder must still do by hand.

## The policy

| Request | Clock starts | Deleted |
| --- | --- | --- |
| Delivered | The confirmed delivery (`delivered <ref> confirmed`) | 90 days later |
| Declined | The screening decision (`screen <ref> decline`) | 90 days later |
| Closed (no delivery, duplicate, gave up) | The close (`close <ref>`) | 90 days later |
| Approved and exported, outcome not yet recorded (`prepared` or `uncertain`) | The export | 90 days later, because the note may already be with the person. Listed in `retention-status` with "record what happened to the export" |
| Withdrawn by the person | Their message | At once, with `delete-request <ref> --reason withdrawn` |
| Customer asks for deletion | Their message | At once, with `delete-request <ref>`, at any status |
| Open and never answered (received, held, accepted, approved) | Arrival | Listed as an overdue reply from day 14. Deleted on day 120 at the latest |

**Why 120 days for unanswered requests?** The page promises deletion 90 days after the reply. A request that was never answered therefore needs its own limit, or it could stay forever. The limit is 30 days to act plus the usual 90. With a five-request queue, any request this old means something went wrong, which is why `retention-status` flags it from day 14.

**Deadlines are exact.** A request is due when the current time is at or after its start time plus the period. One millisecond earlier, it is not due (tests R1, R2).

**How often deletion runs.** It is manual and weekly (see the schedule below), so a request can stay up to 7 days past its deadline. The page and the privacy policy say so.

## What each kind of data is, and where it goes

| Data | Where | What happens |
| --- | --- | --- |
| The answers, email address, follow-up choice | `business_beta_requests` | Row deleted |
| Influzer's intake sheet, every founder draft, internal notes | `business_beta_versions` | All rows deleted |
| Screening notes, concerns | `business_beta_requests` | Deleted with the row |
| Approvals, delivery records, the recipient | `business_beta_requests`, `business_beta_deliveries` | Rows deleted |
| Feedback text, effort, history | `business_beta_events` | All rows deleted |
| Exported note (`outbox/<ref>-v<n>-d<id>.txt`) | Server disk | Removed by the command, which recorded its path at export |
| Draft files (`draft --out <file>`) | Server disk | Removed by the command, which recorded the path. A path reused for another request is left alone (it checks for the reference) |
| Copies in the mailbox: the sent assessment, replies, the deletion request | Mail provider | **Manual.** Recorded with `confirm-manual <ref> mailbox` |
| Any other copy: downloads, notes, other devices | Wherever it was made | **Manual.** Recorded with `confirm-manual <ref> copies` |
| Database backups | Backup folder | Expire after 30 days by rotation (see below). Not deleted one by one |
| Daily counts (`business_beta_counts`), pause and capacity settings | Database | Kept. They hold no identifiers |
| Visit statistics for the page (`page_views`: path, IP address, browser, referrer, country) | Database, site-wide | **Not covered.** It is site-wide analytics under the general privacy policy, not linked to a request |
| The anti-forgery session (`express_sessions`) | Database, site-wide | Expires after 7 days. It holds a random token, not the answers |

**What stays after deletion:** one row in `business_beta_deletions`. It holds:
- the random reference;
- the time and the reason;
- the final status;
- the operator's name;
- the files removed: the path only when the file's name is the reference (exports always are; name drafts `<ref>.json`), otherwise "path withheld", because a typed path could name the business;
- the manual-step confirmations;
- plain counts: approved, delivered, uncertain deliveries, responded, minutes, revisions and significant edits.

It holds no email address, business detail, draft, note or feedback text (test R3). These counts keep `summary` and the five-delivery learning checkpoint unchanged after deletion (test R12).

**Why the reference stays.** It is a random code. It allows:
- `verify-deletion` to prove that a deletion happened;
- a deletion to be applied again after a restore.

It appears only in the founder's own mailbox subject lines and file names, and those are deleted in the manual steps.

## How the code deletes

`services/businessBeta/retention.js`, migration `scripts/migrations/004_business_beta_retention.sql` (additive: one new table).

1. **Files first.** Each recorded file is removed if it still holds the request's reference.
   - A file that is already gone is noted as such.
   - A file that cannot be removed stops the whole deletion **before the database is touched**, and names the file.
2. **Database second,** in one `BEGIN IMMEDIATE` transaction with SQLite `secure_delete` on:
   - it deletes events, versions, deliveries, then the request, and writes the log row;
   - `secure_delete` overwrites the freed space, so the text does not linger in the file. Test R3 searches the raw file bytes.
   - If anything fails, all of it rolls back, and no log row is written (test R9).
3. **Check.** After the commit, the command re-reads the tables and fails loudly if any row remains.

**Retries are safe.** Running the same command again finishes an interrupted deletion: files already removed are reported as absent. A request that was already deleted is reported as already deleted, with nothing changed (test R8). Two deletions of the same request at the same moment delete it once and log it once.

**`purge` re-checks inside each transaction** that the request is still due. Each request is its own transaction, so one failure is reported and the rest go on. Running `purge --confirm` again continues where it stopped (test R9).

**Safeguards for the operator:**
- Every command prints `Database: <full path>` and refuses a missing file, a folder, or a database without the beta tables. Nothing is created (test R7).
- `purge` needs exactly one of `--dry-run` or `--confirm`.
- `delete-request` without `--confirm` only previews.
- Both destructive commands need `--db` typed on the command line. `BUSINESS_BETA_DB` alone is refused.
- `purge` deletes only what is due. It never touches a request that is not due, or settings and counts (tests R1, R10).
- `delete-request` accepts only `customer_request` or `withdrawn` as reasons. Expired requests go through `purge`.

**When is something deleted?** `verify-deletion <ref> [--email <address>]` exits with:
- **1** if any row, orphan row or recorded file remains, or if the email address is still held by another request (or still readable in the file bytes);
- **3** if the database and files are clean but a manual step is not recorded;
- **0** only when the mailbox and other-copies steps are recorded too. It then names the date by which backups made before the deletion expire.

Tell the person their request is deleted only after exit 0, and mention the backup date.

## The commands

All are run on the server, against the production database file (see the founder guide for the exact path):

```bash
B="node scripts/business-beta.js --db /home/bitnami/logo/logo_generator.db"   # check the path; see the runbook
$B retention-status                      # due now, overdue replies, manual steps still open
$B purge --dry-run                       # what the next purge deletes. Changes nothing
$B purge --confirm --by Founder          # delete everything that is due
$B delete-request BA-1A2B3C4D --dry-run  # what deleting one request removes. Changes nothing
$B delete-request BA-1A2B3C4D --confirm --by Founder                    # at the person's request
$B delete-request BA-1A2B3C4D --confirm --by Founder --reason withdrawn # a withdrawal
$B find --email person@example.com     # which references hold this address (customers never see their reference)
$B verify-deletion BA-1A2B3C4D --email person@example.com
$B confirm-manual BA-1A2B3C4D mailbox --by Founder
$B confirm-manual BA-1A2B3C4D copies --by Founder
$B backup --out /home/bitnami/influzer-backups/influzer-$(date +%Y%m%d-%H%M).db
```

## The schedule

**Weekly** (Monday, about 10 minutes):
1. Run `retention-status`.
2. Run `purge --dry-run`, then `purge --confirm`.
3. Do the manual steps for each deleted request, and record them with `confirm-manual`.
4. Run `verify-deletion` for each.

**On a deletion request:**
- Do it within 2 business days.
- Answer the person only after `verify-deletion` exits 0.

**No automatic schedule is installed.** A purge is a deletion, and the manual steps follow it anyway. A server cron entry would be possible later:

```
0 7 * * 1 cd /home/bitnami/logo && node scripts/business-beta.js --db <prod db> purge --confirm --by cron >> logs/beta-retention.log 2>&1
```

It is deliberately **not installed**. Its log would also hold references, not personal data.

## Backups

The repository has no database backup today. The runbook adds one, and the retention promise depends on its rotation:
- **Make a backup:**
  ```bash
  node scripts/business-beta.js --db <prod db> backup --out <backup dir>/influzer-<date>.db
  ```
  - It is a consistent copy made with SQLite `VACUUM INTO`, taken while the site runs.
  - The file has mode 600.
  - It never overwrites an existing file.
  - It does not copy the space freed by deletions (test R14).
- **Rotation:**
  ```bash
  find <backup dir> -name 'influzer-*.db' -mtime +30 -delete
  ```
  Run it weekly with the purge. Any other copy (a Lightsail snapshot, a laptop download) must follow the same 30 days, or the policy text must change.
- **Restoring:**
  1. Before restoring a backup, list the deletions made after its date, from the deletion log of the database you are replacing: `retention-status` shows the references.
  2. After the restore, run `delete-request <ref> --confirm` for each of them. Then run `purge --confirm`, which catches everything that expired.
  3. Keep a copy of each weekly `retention-status` output (references only) in the operations notes, so this works even when the current database is lost.

## Operational commitments (not enforced by code)

The page and the policy say that deletion runs weekly and that backups are kept 30 days. No scheduler or alert enforces either: they hold only if the founder runs the Monday routine. `retention-status` shows anything overdue, so a missed week is visible and caught the next time.

## Limits, stated plainly

- **Mailbox copies, other copies and backups are outside the code.** The command will not report a full deletion until the first two are confirmed by hand. Backups expire on their own.
- **Copies on the visitor's side** (their own email) are theirs.
- **The SQLite rollback journal** is deleted after each commit. Its blocks on disk may persist until the file system reuses them. The same is true of any deleted file. No stronger claim is made.
- **The page visit itself** is in the site-wide `page_views` table, with IP address and browser, and the IP is sent to ip-api.com for a country. This is disclosed, not deleted by this process. See the owner decisions in the launch readiness document.
- **Withdrawal means deletion.** No "withdrawn but kept" status was added: a person who withdraws has no reason for us to keep the request.
- **Not reviewed by a lawyer.** The wording avoids naming any law or claiming compliance.
