# airlock: say when a ticket's work also meets criteria outside its gate

Proposed on 13 December 2026, from both worked examples and Andy's choice of option B in the backlog. **Approved when merged.** Nothing new crosses to a worker: the new words are for the owner only.

## Why

A ticket names the criteria that gate it. Nothing stops a worker building more, and nothing tells the owner it did.

- Parcel P-001 was gated on AC-01 to AC-08 and said the surcharges "may be left out". The worker built everything. P-002, gated on all 13, then had only 30 lines of tests left to add.
- In the game, T-002 was gated on AC-05 to AC-10 and AC-18. The worker wrote the whole day, right, though most of it had no hidden test yet. T-003 then changed nothing in it.

The split into tickets is meant to keep each change small enough to review. When the worker builds past its ticket, the merge request is larger than planned, and the owner learns why only by reading the diff.

## What it does

The hidden tests already run every scenario, not only the gate's. The scorecard holds a result for every criterion; the `filter` stage keeps the gate's and drops the rest before anything reaches a worker. Nothing about that changes.

After a run passes, the host reads the full scorecard once more, for the owner. It lists each criterion outside the gate that is met, meaning every scenario under it passed.

- **The run report** (`airlock report RUN`) gains a line: "Outside its gate, this work also meets AC-09, AC-10, AC-11, AC-12, AC-13."
- **The ledger** gets the list on the `run_finished` event, under `also_met`.
- **The dashboard** shows the same line on the run's page, under the verdicts.
- **The merge request body** does not change. With `footprint` set it must not name criteria, and without it the owner already reads the run report.

A criterion counts only when it has at least one scenario and every one passes. A criterion with no scenarios yet is not listed: nothing shows the work meets it.

## What it never does

- It never fails or holds back a run. Building more than the ticket asked is not wrong in itself, and the owner may want it.
- It never reaches the worker, in this round or any later one. The worker is still told only the gate's verdicts, as `crossing.py` says.
- It costs no model call and no extra test run.

## The runbook

`docs/your-project.md` gains a short section on splitting a spec into tickets: a ticket must forbid later sections, not merely allow skipping them. For example, "Do not write the surcharges or `--all`; ticket 2 adds them" rather than "the surcharges may be left out". The "also meets" line is how the owner sees whether the split held.

## Tests

Tests first. Each name is a sentence.

- A passed run's report lists the criteria outside its gate that the work also meets.
- A criterion with a failing scenario is not listed.
- A criterion with no scenarios is not listed.
- The list is recorded on the run's finished event.
- Nothing outside the gate reaches the worker.
- A run that did not pass lists nothing.
- A plain merge request body names no criterion outside the gate.
