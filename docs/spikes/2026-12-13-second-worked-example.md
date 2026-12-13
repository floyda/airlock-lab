# The second worked example: a parcel price calculator, end to end

12 and 13 December 2026. Design: `docs/specs/2026-12-11-second-worked-example-design.md`. Runbook:
`factory/parcel/README.md`. airlock at `eab2b1d` for the final runs. On gitlab.com, all private:
`andyfloyd86/parcel-spec` at `7243ae9` (draft 2), `parcel-holdouts` at `9a69eab` pushed (`5b4301c` and `e9be6b8`
local) and `parcel-quote` at `f7c00e9` (P-001 merged), with MR 2 open.

## In one paragraph

Every feature built since piece 5 was used on a new product, from a draft specification to merged code. The
agreement lane turned 220 case inputs into 220 agreed answers, and its `scenarios` stage turned those answers into
220 hidden tests with no hand step. Along the way the lane handed back one real gap in the specification (how
`insured_value_pence` is written), which the owner settled as draft 2. The explainer described that gap correctly,
and twice it rightly called a hand-back a reader's slip rather than a gap. Two tickets on GitLab then built the
calculator behind the pipeline gate and the full footprint. Ticket 1 went through a real repair round. Ticket 2
passed first time. Three broken builds were all caught by the hidden tests. The demo found three bugs in airlock,
all fixed the same day, and three lessons for the operator. The model work came to about $6.40.

## What it proves

| The design's claim | Result | Evidence |
|---|---|---|
| A real repair round | Met | P-001-1: 1 of 8 met, then 7 of 8, then a stuck run handed back as a draft, then 8 of 8 in round 2 after owner feedback |
| A pipeline in the loop on a real project | Met, but only green | Both tickets' pipelines (ruff, mypy) passed first time; no attempt was sent back by the pipeline. Pipelines 3191947011 and 3192091426 |
| A merge request with no trace of the tool | Met, with two exceptions | Title, branch, commit messages and author are clean. The exceptions are under "Findings" |
| The size line | Met | MR 1: "adds 691 lines … over the lane's review size of 400 added lines"; MR 2: 30 lines, no note |
| A full run seen live | Met | Dashboard on 127.0.0.1:8471 for every run; replays `P-001-1.json`, `P-002-1.json` |
| Hidden tests built by the agreement lane | Met | 220 of 223 tests written by the `scenarios` stage; `validate` 223 / 13 criteria; `stubs` ok |
| The hidden tests catch faults | Met | `airlock-sandbox validate --mutants`: good build 13 of 13, three broken builds all caught (below) |

## Phases 1 and 2: the agreement runs

Two readers (Sonnet 5.5, then Opus 5.5) for each chunk, `compare`, then `scenarios`. Figures are each run's own,
from the ledger, and the meter agrees.

| Run | Spec | Round 1 | Later rounds | Cost |
|---|---|---|---|---|
| chunk-01-1 | draft 1 | 46 agreed | | $0.31 |
| chunk-02-1 | draft 1 | handed back: every answer "missing" (airlock bug 1) | | $0.28 |
| chunk-02-2 | draft 1 | 46 agreed | | $0.31 |
| chunk-03-1 | draft 1 | 44 agreed | | $0.30 |
| chunk-04-1 | draft 1 → 2 | 3 undecided: the `insured_value_pence` gap | round 2 on draft 2: 42 agreed | $0.76 |
| chunk-05-1 | draft 2 | 42 agreed | | $0.33 |
| chunk-01-2 | draft 2 | 1 disagreed: a reader added peak season after 24 December | round 2 re-run, no change: 46 agreed | $0.63 |
| chunk-02-3, chunk-03-2 | draft 2 | 46 and 44 agreed | | $0.60 |
| chunk-01-3 | draft 2, no `.git` | 10 undecided: a reader never opened `SPEC.md` | round 2 re-run, no change: 46 agreed | $0.75 |
| chunk-02-4 … chunk-05-2 | draft 2, no `.git` | 46, 44, 42, 42 agreed | | $1.17 |

The last five runs are the ones the hidden tests come from. Draft 1's one real gap took three of 220 cases. The
explainer (Sonnet 5.5, $0.08 to $0.13 a hand-back) wrote a correct account each time it ran.

`stubs`: 11 of 13 criteria proved. Six usage-error tests (exit 2, a message on standard error) pass the
`exit-2-stderr` stub honestly and are listed under `may_pass`. A criterion counts as proved only when every one of
its tests fails every stub, allowed passes included, so AC-01 and AC-13 can never show as proved. Andy accepted
this.

## Phase 3: the tickets

Lane `parcel` on `andyfloyd86/parcel-quote`, `pipelines: gate`, the full `footprint`, `review: {max_added_lines:
400}`, $5 a ticket with a hard cap of $7.50 at the meter.

| Run | Gate | Iterations | Result | Time | Cost |
|---|---|---|---|---|---|
| P-001-1 round 1 | AC-01 … AC-08 | 6: 1/8, 7/8, 7/8, 7/8, then no commit twice | handed back (`worker_stuck`), draft MR 1 | 8 min 30 s | $0.77 |
| P-001-1 round 2 | the same | 1: 8/8, pipeline green in 34 s | passed, MR 1 ready, merged by Andy | about 2 min | $0.07 |
| P-002-1 | AC-01 … AC-13 | 1: 13/13, pipeline green in 33 s | passed, MR 2 ready | 2 min 07 s | $0.15 |

Round 1 was stuck on a wrong hidden test, not on the worker (see "Lessons"). The worker said it could find nothing
wrong and stopped, rather than change working code to please a test. That is the behaviour wanted.

## The mutants

`airlock-sandbox validate --source parcel-quote --build-cmd "sh build.sh" --built-dir out --holdouts
parcel-holdouts/holdouts --mutants`, 23 seconds, sealed, no sandbox left. Each broken build is the merged
calculator with one change.

| Broken build | must_fail | Caught | Criteria it failed |
|---|---|---|---|
| `standard-uk-rate-wrong` (further 0.5 kg 60 → 65) | AC-06 | yes | 10 of 13 |
| `no-peak-season` | AC-11 | yes | AC-04, AC-09 … AC-13 |
| `reference-check-wrong` (check character off by one) | AC-08 | yes | AC-08 only |

The third shows that the three reference tests are all that guard section 8. A build that skipped them would have
passed every other criterion.

## Findings in airlock

1. **Answer files named `<id>.json.json`.** A case file `c02-001.json` gave the case id `c02-001.json`, and the
   reader prompt asked for `<case id>.json`. Fixed in airlock PR 29.
2. **The explainer failed with a bare "error".** Its sandbox name was over OpenShell's 19-character limit. Fixed in
   PR 29, which now also records the error's type and writes `explain-error.txt`.
3. **The spec's `.git` counted in its hash and crossed to every reader and worker.** A push changed the hash, so
   `check` refused every hidden test as being "from another spec". Readers had also been handed the checkout's
   history, which included an unpushed branch holding the answer to the gap. Fixed in PR 31.
4. **Open: Claude Code's `Co-Authored-By: Claude …` trailer** is on every commit, under a `footprint` that is meant
   to leave no trace. It is not one of the lane's words. airlock could switch it off when `footprint` is set: a
   change for Andy to decide.
5. **Open: a `body: plain` body starts with the ticket's own text**, which `criteria` does not clean. Ticket 1's
   wording put "AC-01 to AC-08" in MR 1. The tickets were reworded (PR 25). Whether airlock should clean the ticket
   too is for Andy.
6. **`airlock serve` reads the lane file only at start.** A lane added later needs a restart of the dashboard.
7. **Open: the reader prompt does not name the specification's files.** In chunk-01-3 one reader answered 10 cases
   without opening `SPEC.md`. Naming the files in the fixed prompt is a change to what crosses, so it is for Andy.
   Found by the game thread on the same pattern.

## Lessons for the operator

- **Hand-written hidden tests go past the readers.** The three AC-08 tests were written by hand, because a
  reference is random. One sent a parcel no service can carry, so the spec's answer is `NO_SERVICE`. `validate` and
  `stubs` cannot see a wrong expected answer. Next time: put their inputs through the agreement lane as cases, with
  a template rule that adds the checker (runbook, last sections).
- **A ticket must forbid later work, not allow skipping it.** Ticket 1 said the surcharges and `--all` "may be left
  out". The worker built them anyway, so ticket 2 had only tests left to add.
- **A reader can slip.** Twice a hand-back came from one reader, not from the spec: a date rule misapplied, and
  `SPEC.md` never opened. The explainer told the two kinds apart. A second round with no change settled both, but
  it was a plain re-run: on an agreement lane the owner's feedback is kept and checked, and never reaches a reader
  (`crossing.py`; round 2 readers get one fixed sentence). The feedback written for those rounds explained nothing
  to anyone. The only lever on a reader is the specification itself.
- **Approval on the owner's machine.** The session on Andy's Mac would not open a merge request on a tap passed on
  by another session. It needed Andy's own words in the thread. This added a round trip per ticket.

## Left open in the specification

From the P-002 worker. The hidden tests did not tell them apart, so a draft 3 should settle each:

- whether the cap holds the surcharges' sum or each surcharge;
- which refusal wins for `--all` with a named `service`;
- whether a whole `chargeable_kg` prints as `1` or `1.0`.

## Cost

| | Cost |
|---|---|
| Agreement runs, restart, all rounds and explainers | about $5.40 |
| Tickets (P-001-1, P-002-1) | $0.99 |
| Mutants, `validate`, `stubs` | $0.00 |
| First try on 12 December, archived | about $2.80 |

All on the subscription, `cap: meter`. The meter's daily limit was raised to $100 on 13 December by Andy, for this
demo and the third worked example together.
