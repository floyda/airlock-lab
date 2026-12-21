# airlock: a tamper-evident ledger

Proposed on 21 December 2026, from [floyda/airlock#68](https://github.com/floyda/airlock/issues/68). **Not yet approved.** Nothing new crosses to a worker. Only the host's own record changes.

The idea came from comparing airlock with AWS Kiro Crew, which keeps a signed audit log.

## Why

`.airlock/ledger.db` is the record of every run. airlock only ever adds to it (`ledger.py`). But nothing shows that. A row could be changed or removed later, by hand or by another tool, and no report, export or dashboard would notice.

That matters for two reasons:

- The ledger is evidence. When airlock is tried at work, "the hidden tests decided" is only as good as the record that says what they decided.
- The ledger also steers runs. The carried gate reads which criteria earlier tickets delivered, and `ticket_usd` and the reports read what was spent. A changed row changes what later runs are held to.

Workers never reach the host, so this is not a defence against a worker. It shows any later change made on the host.

## The change

### 1. A hash chain

A new table in the same file:

```
CREATE TABLE chain (n INTEGER PRIMARY KEY, run_id TEXT NOT NULL, seq INTEGER NOT NULL, hash TEXT NOT NULL) STRICT;
```

Every row added to `runs` or `events` adds one row to `chain`, in the same transaction. `seq` is 0 for a run's own row. `hash` is sha256 of the previous link's hash and the new row, written as canonical JSON (sorted keys, no spaces). The first link starts from a fixed string. `Ledger.new_run` and `Ledger.add` are the only places that write, so the change is in those two functions.

Writers in other processes (a notification retried on its own thread, `judge`, `stubs`) already take `BEGIN IMMEDIATE`, so links are added one at a time.

### 2. Checking it

`ledger.verify()` walks the chain and recomputes every hash. It reports the first break in plain words: "event 12 of T-003-1 was changed", "event 7 of chunk-02-1 is missing", "run T-005-1 is not in the chain".

It runs where the ledger is already read:

- `airlock check`: a broken chain is a problem. `run`, `resume` and `feedback` start nothing until it is dealt with, because later runs would be held to a changed record. The way out is to move the ledger aside, which starts a fresh one; the line says so.
- `airlock report` and `airlock status`: one line, "ledger: chain intact (N links)" or the break.
- `airlock export`: the export holds the head hash and whether the chain was intact.
- The dashboard: a red banner when the chain is broken.

Walking 100,000 links should take about a second (an estimate, to be measured in the build). The dashboard checks only the new links on each refresh.

### 3. A copy of the head outside the ledger

A chain alone shows a change to one row. Someone who rewrites every row after it can make a new chain that checks out. So the latest hash is copied to places the ledger does not control:

- every notification gets `ledger_head`: the hash of the link for the event that caused it. The receiver (a phone message, a log) then holds copies.
- `airlock export` holds it, as above.
- `airlock report` prints it.

To check a ledger against a copy, `airlock check --head HASH` says whether that hash is still a link in the chain and where.

### 4. Ledgers made before this change

On first open, a ledger with no `chain` table gets one. Its first link covers every existing row, in `runs` then `events` order, as one hash. So a ledger upgraded today is checked from today. `airlock report` says "chain starts at <time>" so nobody reads more into older rows than the chain proves.

## Choices for Andy

1. **A broken chain stops runs.** Yes (recommended): runs trust the ledger for the carried gate and budgets. Or no: show a warning and carry on.
2. **Signing.** Hashes and copies of the head only (recommended for now). Or also sign the head with the owner's SSH key (`ssh-keygen -Y sign`) at the end of every run. A key on the same machine adds little against someone with access to that machine, and it adds a step to set up.
3. **The head in notifications.** Yes (recommended): it costs one field and gives a copy outside the machine for free.

## Out of scope

- The meter's own store, the answers folders and the hidden tests. Each could get the same treatment later.
- Keeping a copy of the head on a forge, for example in a pull request's body. That would break `footprint`.
- Mending a broken chain. A broken ledger is moved aside, not repaired.

## Testing

Unit tests, written first, with test names as sentences:

- every new run and every new event adds one link, in the same transaction;
- an event changed by hand breaks the chain at that event, and the message names the run and the event;
- an event removed by hand is reported as missing;
- a run added by hand without a link is reported;
- `check` refuses a broken chain, and `run` starts nothing until the ledger is moved aside;
- a ledger made before this change gets a chain whose first link covers every existing row, and the report says when the chain starts;
- every notification carries the head hash of the event that caused it;
- `check --head` finds an old head in the chain and says when it is not there;
- two processes adding events at once still give one unbroken chain.

Then the default suite, `check_generic` and `check_docs`. `docs/interfaces.md` gains the `chain` table, `ledger_head` and the `check --head` option. `docs/how-it-works.md` gains one sentence on what the chain proves and what it does not.
