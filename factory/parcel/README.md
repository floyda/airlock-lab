# factory/parcel

The operator's side of the second worked example, a parcel price calculator
(`docs/specs/2026-12-11-second-worked-example-design.md`). Nothing here is given to a worker or a reader.

- `lanes.yaml`: the lanes. For now only `parcel-agree`, the agreement lane of phase 1.
- `notify/to-log`: the notify receiver. It appends each event to `notifications.jsonl` here and shows a macOS
  notification with the event's kind and run. It sends nothing off the machine.
- `.airlock/`: the ledger and each run's files, made by airlock, ignored by git.

The spec is the `parcel-spec` checkout and the cases are in the `parcel-holdouts` checkout, both beside
`licence-spec` in the folder above this notebook's `factory/` (ignored by this notebook's `.gitignore`). Both are
private projects on gitlab.com.

## Phase 1, step by step

Every step that starts a sandbox or spends is Andy's go-ahead. Run from `../airlock` (the airlock checkout at `main`).

1. Bring airlock up to date and check the base image. `airlock check` names the base image and says if it is
   stale (the harness changed on `main` since it was built). If it is, rebuild it as `check` says, with Andy's OK:
   ```
   git -C ../airlock pull --ff-only
   cd ../airlock && uv sync
   mkdir -p ../parcel-holdouts/answers
   uv run airlock check --lanes ../factory/parcel/lanes.yaml
   ```
2. Make sure the receiver works. It writes one line and shows one notification. `airlock notify --test` would do
   this, but on 12 December it refused a lane file whose only lane is an agreement lane ("there is no lane
   parcel-agree": `cli.py`, `_notify_test`, looks only at ticket and joint lanes), so for now feed it by hand:
   ```
   echo '{"schema": 1, "kind": "run_started", "run_id": "test"}' | ../factory/parcel/notify/to-log
   ```
   Then empty `../factory/parcel/notifications.jsonl`.
3. Open the live dashboard, then run the first chunk:
   ```
   uv run airlock run --lanes ../factory/parcel/lanes.yaml --lane parcel-agree
   ```
   Each run takes the next chunk with no passed run, `chunk-01` first. Two readers in turn (Sonnet 5.5, then Opus
   5.5), then `compare`. Budget: $5 a chunk over every round, hard cap $7.50 at the meter.
4. **Agreed**: the answers are in `../parcel-holdouts/answers/<chunk>/<run id>/agreed.json`. Run the next chunk.
   **Handed back**: read `disagreements-<round>.json` there. For each case, decide whether one reader misread or
   the spec reads both ways. Fix the spec in `parcel-spec` and commit (or fix the case in `parcel-holdouts`), then
   start the next round:
   ```
   uv run airlock feedback <run id> <a file saying what changed>
   ```
   The feedback stays in the ledger. It is never shown to a reader, and neither is which cases disagreed.
5. After each round, write down the counts that `airlock status` shows (cases, disagreed, undecided). Phase 4's
   write-up quotes them as the measure of how unclear draft 1 was.
6. A spec fix made during chunk 3 can change what chunk 1 agreed. Once all five chunks have passed, agree every
   chunk again on the final spec (`airlock run ... --lane parcel-agree chunk-01`, and so on). The hidden tests are
   built only from answers whose `spec_commit` is the final one.
