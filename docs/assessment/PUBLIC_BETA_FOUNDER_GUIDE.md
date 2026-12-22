# Public beta: founder guide

Everything happens on the server, in a terminal. Nothing is ever sent automatically: you send each note yourself.

## Once per session

```bash
ssh -i <key> <user>@18.199.191.173
cd ~/logo
DB=$(node -e "require('dotenv').config({path:'.env'});console.log(require('path').resolve(process.env.DB_PATH||'logo_generator.db'))")
b() { node scripts/business-beta.js --db "$DB" "$@"; }
b status
```

- Every command prints `Database: <path>` first. It must be the same path every time.
- If a command says "No database file" or "not a business beta database", stop. Nothing was changed.
- References look like `BA-1A2B3C4D`. Below, `BA-1A2B3C4D` stands for yours.
- Always add `--by Founder` where shown.
- Keep all working files in `~/beta-work` (created once, as `mkdir -p ~/beta-work/drafts ~/beta-work/outbox && chmod 700 ~/beta-work`).
- **Never** paste a request into an AI tool or any other outside service: the page tells visitors it is not shared.

## The daily routine (5 minutes, plus the writing)

### 1. Check incoming requests

```bash
b queue          # open requests, oldest first: reference, status, versions, open concerns, delivery state
b queue --all    # include delivered, declined and closed
```

Aim to reply within three business days. That is the promise on the page.

### 2. Read a submission

```bash
b show BA-1A2B3C4D
```

It shows the answers, the email address, whether they agreed to one check-in, concerns, versions and deliveries.

### 3. Accept, hold or decline

```bash
b screen BA-1A2B3C4D accept --by Founder
b screen BA-1A2B3C4D hold --by Founder --note "Asked a clarifying question by email"
b screen BA-1A2B3C4D decline --by Founder --note "Medical advice, out of scope"
```

**Hold** anything ambiguous or high-stakes: health, legal, money owed, safety, or anything about a named person.

**A decline is a reply.** Email the person a short, kind "we can't help with this one" from the support mailbox. Their 90 days start at the decline.

If a request is a duplicate, or nobody can be reached, close it:

```bash
b close BA-1A2B3C4D --by Founder --note "Duplicate of BA-5E6F7A8B"
```

Closing frees the slot and starts the 90 days.

### 4. Prepare an assessment

```bash
b draft BA-1A2B3C4D --out ~/beta-work/drafts/BA-1A2B3C4D.json
nano ~/beta-work/drafts/BA-1A2B3C4D.json
```

The file opens with the intake sheet Influzer built: the owner's words as numbered facts, one monthly figure, missing details and a checklist. That part is read-only.

Edit **only** the `"draft"` block. Choose one `kind`:
- `first_action`, with `decision_criterion`: one first step, and how they will know it worked;
- `clarifying_question`: one question, when you cannot responsibly suggest a step;
- `leave_alone`, with `leave_alone_reason`: when changing nothing is the right advice.

`internal_notes` is never sent.

### 5. Save it

```bash
b save BA-1A2B3C4D ~/beta-work/drafts/BA-1A2B3C4D.json --by Founder
```

- Every save is a new version.
- If it says "Version N was saved after this file was made…", run `draft` again into a new file, copy your edits across, and save that.
- An open concern blocks approval:
  ```bash
  b concern BA-1A2B3C4D "Their hours look like monthly, not weekly" --by Founder
  b resolve BA-1A2B3C4D 1 --how "Checked: weekly is right" --by Founder
  ```

### 6. Approve the right version and recipient

```bash
b show BA-1A2B3C4D                       # note the latest version number and the recipient
b approve BA-1A2B3C4D --version 3 --recipient owner@theirbusiness.com --by Founder
```

The approval is refused if:
- it is not the latest version;
- the address is not the one they gave;
- a concern is open.

Any later edit withdraws the approval. If they asked for the note to go to another address, change the recipient first: `b recipient BA-1A2B3C4D new@address.com --by Founder`.

### 7. Export the approved assessment

```bash
b export BA-1A2B3C4D --outbox ~/beta-work/outbox
cat ~/beta-work/outbox/BA-1A2B3C4D-v3-d1.txt
```

The export happens **once**, and the note is **not sent**. Send it by hand:
1. Copy the subject and body into a new email from the support mailbox, to the `To:` address shown, and to nobody else.
2. Never forward it, and never put a second customer on the same email.

### 8. Record the delivery

```bash
b delivered BA-1A2B3C4D confirmed --by Founder                       # it went
b delivered BA-1A2B3C4D uncertain --by Founder --note "Mail app crashed"   # not sure
b delivered BA-1A2B3C4D not_sent --by Founder                        # it did not go
```

- **If you are not sure,** check the Sent folder, then record `confirmed` or `not_sent`. Never send twice.
- **`not_sent`** lets you correct, approve and export again.
- **Until you record the outcome,** the request cannot be edited.
- **Confirming starts the 90 days** and frees the slot.

### 9. Record feedback

```bash
b response BA-1A2B3C4D feedback "Tried the cut-off, calls halved" --by Founder
b response BA-1A2B3C4D conversation "20-minute call booked" --by Founder
b response BA-1A2B3C4D no_response "" --by Founder
b effort BA-1A2B3C4D 70 --by Founder      # minutes you spent on it
b followups                               # people who agreed to one check-in, 7+ days after delivery
b response BA-1A2B3C4D followup "Checked in once" --by Founder
```

Write feedback briefly, without names. It is deleted with the request; the counts are kept.

### 10. Monitor capacity

```bash
b status    # open, maxOpen, paused, accepting
b summary   # submissions, deliveries, responses, minutes; the checkpoint at 5 deliveries
```

At 5 open requests the page says it is full, by itself.
- `b capacity 3` lowers the limit at once.
- `b capacity 5` restores it.

### 11. Pause and resume

```bash
b pause     # the page stops showing the form at once; open requests stay in your queue
b resume
```

## Deletion

### 12. When someone asks for deletion, or withdraws

Within 2 business days:

```bash
b find --email their@address.com                      # their reference(s); they never see it themselves
b delete-request BA-1A2B3C4D --dry-run                # what will go: rows and files
b delete-request BA-1A2B3C4D --confirm --by Founder   # add --reason withdrawn if they withdrew
```

Then by hand:
1. In the mailbox, delete every thread with them about this request: the sent note, replies, their deletion email (after you answer it). Empty Trash.
2. Delete any other copy you made: downloads, notes.

Then record and check:

```bash
b confirm-manual BA-1A2B3C4D mailbox --by Founder
b confirm-manual BA-1A2B3C4D copies --by Founder
b verify-deletion BA-1A2B3C4D --email their@address.com; echo "exit $?"
```

- **Exit 0:** reply to them: "Your request and our notes are deleted. A backup copy of our database may still hold it until <date shown>, when that copy expires."
- **Exit 3:** a manual step is missing.
- **Exit 1:** something remains, so read the message.
  - If it names another reference with the same address, they sent two requests. Delete that one too if they asked for everything.

Send the reply from a fresh email, then delete that thread too.

### 13. Weekly retention cleanup (Monday)

```bash
b retention-status                     # due_now, overdue_replies (reply to these!), manual steps still open
b purge --dry-run
b purge --confirm --by Founder
```

After the purge:
1. For each deleted reference, do the two manual steps above and record them with `confirm-manual`.
2. Run `verify-deletion` for each.
3. Rotate the backups:
   ```bash
   b backup --out ~/influzer-backups/influzer-$(date +%Y%m%d-%H%M).db
   find ~/influzer-backups -name 'influzer-*.db' -mtime +30 -print -delete
   ```
4. Paste the `retention-status` output (references only, no personal data) into your operations notes. You need it if a backup is ever restored.

If `purge` says "failed" for a file, fix what it names (usually folder permissions), then run `b purge --confirm --by Founder` again. It continues where it stopped.

## If something looks wrong

| You see | Do |
| --- | --- |
| "Delivery N is prepared, so … would make the exported note stale" | Record what happened to the export first: `b delivered <ref> confirmed\|not_sent --by Founder` |
| A stale note was actually sent | `b delivered <ref> uncertain --by Founder --note "stale note sent"`, tell the owner, then `b close <ref> --by Founder --note "…"` |
| The page shows "not available" | `pm2 logs logo-generator --lines 50 --nostream`; the page fails closed and stores nothing |
| Too much work | `b pause` |
