# The second worked example, run again before airlock 0.4.0

14 December 2026, on airlock main `29d2a27`. The first run: `2026-12-13-second-worked-example.md`. The rerun's lane
file, tickets and changes to the hidden tests: `factory/parcel-rerun/`. Everything ran in a scratch folder on the
Mac and on a scratch base branch, `rerun-2026-12-14`, of gitlab.com's parcel-quote. Nothing of the first run
changed: parcel-quote `main`, the pushed spec and the pushed hidden tests are as they were.

## In one paragraph

From spec draft 1 to two merged-quality merge requests for $4.26, against about $6.40 the first time. The one real
gap in the spec handed back again, and the new `airlock feedback` committed the owner's edit with a note in
`CLARIFICATIONS.md`. The new `recheck` stage then found that the edit could change none of the 136 cases in chunks
1 to 3, and carried all of them for $0.09. The readers worked out on their own that the first run's wrong reference
test (a parcel no service carries) should be refused. Ticket 1, now forbidden to build ticket 2's work, was at
first impossible: a fault in the hidden tests' mapping, found and fixed the same day. After that, the project's
pipeline sent an attempt back for the first time (a `mypy --strict` error), and both tickets passed with a clean
footprint: no `Co-Authored-By` trailer and no criterion id.

## The runs

| Run | Cases or criteria | Result | Cost | Time |
|---|---|---|---|---|
| chunk-01-1 | 46 | 1 disagreed (c01-045: one reader added peak season on 31 December, as in the first run) | $0.32 | 1:27 |
| chunk-01-2 | 46 | agreed; `scenarios_invalid`: a `may_pass` entry named a chunk-05 test not yet written (operator's slip) | $0.24 | 0:56 |
| chunk-01-3 | 46 | agreed, tests written | $0.23 | 0:56 |
| chunk-02-1 | 46 | agreed | $0.29 | 1:08 |
| chunk-03-1 | 44 | agreed | $0.28 | 1:02 |
| chunk-04-1 | 42 | round 1: 3 undecided, the `insured_value_pence` gap; feedback (draft 2's edit, commit `30e8054`); round 2 agreed | $0.78 | 3:32 |
| chunk-05-1 | 42 | agreed | $0.36 | 1:24 |
| chunk-06-1 | 4 | agreed: c06-003 refused `NO_SERVICE`, the three reference inputs exit 0 | $0.16 | 0:49 |
| chunk-01-4, 02-2, 03-2 | 136 | `recheck`: 0 read again, 136 carried | $0.09 | 1:21 |
| chunk-05-2 | 42 | agreed again after the template fix below | $0.43 | 1:23 |
| P-001-1 | 8 | handed back, 7 of 8 in all 6 iterations, always AC-04 | $0.65 | 7:33 |
| P-001-2 | 8 | passed in 2 iterations: 8 of 8 at once, pipeline red (mypy), then green; MR 4 merged into the scratch branch | $0.29 | 4:12 |
| P-002-1 | 13 | passed first time, pipeline green; MR 5 left open | $0.14 | 2:01 |

`validate`: 227 scenarios, 13 criteria. `stubs`: ok, AC-02 to AC-12 proved; only the 6 allowed usage-error tests
pass a stub. Mutants (`airlock-sandbox validate --mutants`, 2 min 11 s, no model): the first run's product meets
all 13; the three broken builds are all caught, as before. `airlock spend`: agreement $3.18, tickets $1.08.

## What differs from the first run

- **Recheck** carried every case after the one spec edit. Before, any edit meant reading every chunk again.
- **Feedback** commits the edit and the note; the first run's owner committed by hand.
- **Hand-written tests** are marked `# hand-written:` and their inputs went through the readers first, as
  `chunk-06`. `check` had no note.
- **Footprint**: no `Co-Authored-By` trailer, and no criterion id in either merge request.
- **Ticket 1 forbade ticket 2's work**, and the scope held: `also_met` was empty, AC-09 to AC-13 not met. Ticket 2
  added 92 lines, against 30 the first time.
- **The pipeline sent an attempt back.** The first run's pipelines were only ever green.

## Findings

1. **A criterion's tests can need a later ticket's work.** The template counted the "mixed refusals" cases under
   AC-04 (ticket 1) and AC-10 (ticket 2), but their parcels carry extras, which ticket 1 may not price. Ticket 1
   could not pass. Fixed in the rerun's template by counting them under AC-10 only. This is the roadmap's open
   decision on judging a ticket on part of a criterion (a ticket `scope`). The first run's template still has it;
   its ticket 1 passed only because the worker built everything.
2. **`may_pass` names a test from a later chunk**, so the earlier chunks' `scenarios` stage failed `validate`.
   Add such entries after the chunk is agreed, or airlock could pass over an entry whose test is not written yet.
3. **The commit `airlock feedback` makes** has the owner's note as its subject, cut off mid-word.
4. **The recheck stage's signal reads `touched`** when it read no case again.
5. **The size line says "removes 1 lines".**
6. **`check` did not notice** that the ticket lane's base branch did not exist yet on GitLab.
7. **ruff and mypy are not in the dev image**, so the worker learnt of a `mypy` error only from the pipeline: one
   iteration. That is the product's image, not airlock's.
8. **The `fix-agreement-spec` skill installed on the Mac is older** than the one airlock ships.
9. **The spec has no year range for `date`**; both readers accepted 9999. Left as it is.
10. **Three cases (c05-032, 034, 040)** test signature and peak, so AC-09 or AC-11 would name them better than AC-10.

The worker's unclear points: whether "cheapest" counts the extras (it used the total); whether a signature on a
service without one is `NO_SERVICE` or `BAD_INPUT` (it chose `NO_SERVICE`).

## Left on GitLab and the Mac

- parcel-quote: branch `rerun-2026-12-14` (holding MR 4's merge `0b5007d`), branches `rerun/P-001-1`,
  `rerun/P-001-2`, `rerun/P-002-1`; MR 3 closed, MR 4 merged, MR 5 open.
- On the Mac, local only: `parcel-rerun/` with the spec clone (`30e8054`), the hidden-tests clone (`47e921d`), the
  ledger, exports and mutants output. Dashboard on `127.0.0.1:8474`.
