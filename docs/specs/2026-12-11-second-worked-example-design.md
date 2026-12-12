# A second worked example, to prove the new features end to end

Proposed on 11 December 2026. **Not yet approved.** This is a plan for the notebook, not a change to airlock. Nothing is drafted, run or spent until Andy agrees it.

## Why

Seven features were proposed on 11 December. Each is proven by its own unit tests, and a few by one real run on their own. None has been seen working with the others, on a project that was not used to design it:

| Feature | Issue | State on 11 December |
|---|---|---|
| The size of the change in the pull request body | #11 | merged (airlock PR 15) |
| `airlock-harness stubs` | #12 | merged (airlock PR 16) |
| A project's pipeline in the repair loop (`pipelines: gate`, GitLab) | #13 | merged (airlock PR 18); one run on gitlab.com |
| Run notifications | #9 | airlock PR 17, in review |
| A `check` match that runs a hidden checker | #8 | airlock PR 19, in review |
| No trace of the tool in the product (`footprint`) | #14 | being built |
| An agreement lane | #10 | note merged (airlock-lab PR 6); built in airlock PR 21, in review |
| The run viewer and live dashboard | — | note airlock-lab PR 2; stage A in airlock PR 22 |

The licence demo cannot prove them well. Its hidden tests were agreed by hand over three days, so the agreement lane would only redo finished work. Its specification has been read so many times that it hardly ever leaves a case open. And airlock has been shaped around it. Piece 2's rule still holds: prove the machinery on something it was not tuned to.

So: a second, small product, written from a new specification, whose hidden tests are built up with the new features, and then built by tickets through a lane that uses the rest. Watched live in the dashboard, then kept as a replay.

## The product

**Recommended: a parcel price calculator.** One command reads a parcel's description as JSON on standard input and prints a price, or a refusal. A made-up carrier, with made-up rates, so no model knows the answers already.

Why it fits:

- **Every answer is a JSON value.** The agreement lane compares answers only as equal JSON values, so the product's output must be one. A price in pence, a service name, or a refusal code is.
- **Rules that meet at edges.** Weight bands (is 2.0 kg in the band up to 2 kg?), volume weight from the sizes rounded up to the next half kilogram, the larger of the two weights charged, surcharges with a cap, a peak season by date. A first draft of such a specification always leaves some edges open, so the agreement lane will hand back, which is half of what it is for.
- **Rules that pull against each other.** The cap on surcharges and the rounding of weight interact, so a fix for one can break the other for a round. That is what makes a repair loop go round without an unclear specification (the viewer note asks for this, "Footage").
- **An output a fixed answer cannot judge**: each quote carries a random reference whose last character is a check character over the rest. A hidden checker (#8) judges it. (`--all` lists its services in a fixed order, so a plain `json` match does; a checker gets no expected answer to compare a list with.)
- **Small and cheap.** Python, standard library only, as the toy is. No service, no twin, no cryptography. A cold build takes seconds.

Alternatives, if Andy prefers: a working-day calculator (add N working days to a date, given a list of holidays) or a timesheet pay calculator (overtime and night rates). Both have edges and JSON answers. The working-day one leans on real calendars a model already knows, and the pay one on real law, which blurs "from the specification alone". The parcel calculator has neither problem.

About 12 to 15 criteria, in two tickets: the first with about 7 (single quote, weights, bands, refusals), the second the rest (`--all`, the reference, peak season). One ticket of about 7 criteria is what the viewer note asks for to show a repair.

## Where it lives

Settled by Andy, 11 December: everything on gitlab.com this time, as private projects under his account.

| What | Where | Who sees it |
|---|---|---|
| The specification and criteria | `parcel-spec` | every reader and worker, read-only |
| The product | `parcel-quote`; GitLab also because `pipelines: gate` is GitLab only | the worker on a ticket |
| Case inputs, agreed answers, the hidden tests | `parcel-holdouts`, in three sibling folders: `cases/`, `answers/`, `holdouts/` | the host; readers get one chunk of `cases/`; the validator gets `holdouts/` |
| Lane file, tickets, the write-up | this notebook | the host |

On the host, `parcel-spec/` and `parcel-holdouts/` sit beside `licence-spec/` and `licence-holdouts/`, ignored by this notebook's `.gitignore`.

The three folders are siblings because the agreement lane's `check` refuses a `cases` or `answers` folder inside a hidden-tests folder (PR 6, "Guardrails").

## The plan, in phases

### Phase 0: the specification and the cases (no airlock feature needed)

1. A model drafts the specification and criteria from a one-page brief. Andy reads it and owns it: it is his to change, and every later fix goes into it.
2. The answer format, `cases/answer.schema.json`: a price, a service and a reference, or a refusal code.
3. A second model, the case writer, writes about 200 case inputs from the specification alone, in five chunks of about 40, each citing the clause it tests. **Inputs only**: it writes no expected results, and it never acts as a reader or a worker.

Nothing here needs a feature that is not yet built, and nothing runs through airlock. It can start as soon as this note is agreed.

### Phase 1: agree the expected results (#10, #9)

4. The agreement lane, `readers: [Sonnet 5.5, Opus 5.5]`, one run for each chunk.
5. The first round should hand some chunks back, with cases marked undecided. Andy fixes the specification and gives feedback; fresh readers read again. Each round's counts of disagreed and undecided cases are recorded: they measure how unclear the first draft was, which is the number to quote.
6. Notifications are on for the agreement lane: `agreement_handed_back` reaches a receiver (a small script that writes to a file, or a phone notification if Andy wants one).

What it proves: that the lane turns a draft specification and a set of inputs into agreed answers, through its own hand-backs, without a person comparing answers by hand.

### Phase 2: turn answers into hidden tests (#12, #8)

7. A generator in `holdouts/` turns each agreed answer into a scenario: the case on standard input, the answer as a `json` match on standard output, and the exit status. Refusals also check `stderr: {not_empty}`, the pattern the stubs docs recommend.
8. One checker: that a reference has the right form and check character. A few lines of Python, sealed when run. The price and the other members are judged with `json_has`, so the random reference does not get in the way.
9. `airlock-harness validate`, then `airlock-harness stubs`. The `proved` list should name every criterion. A scenario that passes a stub is fixed, or allowed with a reason. The report goes in the write-up.

What it proves: hidden tests built from agreed answers, shown able to fail before any build exists, with properties judged by checkers.

### Phase 3: build it (#13, #14, #11, #9, the viewer)

10. A ticket lane on the gitlab.com project, with:
    - `pipelines: gate`, and a project pipeline that runs a linter and a type checker the dev image does not have. The worker can read the pipeline's configuration but not run it, so a first attempt that meets every criterion and fails the pipeline is likely, though not certain;
    - `footprint` set in full: images from the host, a neutral base argument, `feature/{ticket}-{counter}` branches, a plain body, `airlock` and `worker` refused in commits, criterion ids refused too;
    - `review: {max_added_lines: …}` set near the expected size of ticket 1, so the size line and perhaps its note both show;
    - notifications for every event.
11. Ticket 1, watched live in the dashboard. Expected: at least one repair round, from a hidden criterion or the pipeline.
12. Ticket 2, on the merged base. A second, smaller merge request, the second ticket in the lane.
13. `airlock-harness mutants` with the good build and two or three broken builds, written by a model, each named for the criterion it breaks.
14. `airlock export` for each run, to keep as replays.

What it proves: a real repair round (still "not proven" on the roadmap), a pipeline in the loop on a real project, a merge request with no trace of the tool, the size line, and a full run seen live.

### Phase 4: the write-up

15. A spike page in this notebook, as for piece 5: each run's cost and rounds, the agreement rounds' counts, the `stubs` and `mutants` reports, each feature's evidence, and every airlock change the demo forced, recorded as a finding.

## What needs a run of its own

Some paths would only show in the demo by breaking it on purpose. Each is cheap and is done once, on its own:

| Path | How | Spend |
|---|---|---|
| The agreement lane gives the right answers where they are known | PR 6's own last step: one chunk of the licence demo's agreed cases, compared with the answers agreed by hand | a dollar or two |
| `run_refused` and `airlock notify --test` | a lane whose check fails on purpose; the test command | none |
| A pipeline that never finishes (`pipeline_unfinished`) and `resume` | a branch whose pipeline waits on a manual job | under a dollar |
| `footprint` off, and the size line on GitHub | already seen on every earlier run's pull request; nothing new to run | none |

The run viewer note's own footage (a repair on a richer ticket) is ticket 1 here, so the two plans share one run.

## What the viewer needs for this

For Andy to watch the whole demo, the viewer (PR 2) needs three things it does not yet say:

- **Agreement runs.** Their path (`read` for each reader, then `compare`), the chunk and round, and the counts of disagreed and undecided cases. **Never a case or an answer**: both are hidden-test material, and an export is a file that may be sent on. The export rule in `view.py` must leave them out, with a test.
- **The `pipeline` stage** in the loop, green or red, with the pipeline's address, and a red attempt told apart from a missed criterion.
- **A footprint lane's names**: the branch as the lane names it, and the plain body as written.

Notifications need nothing from the viewer.

## Order and what each phase waits for

| Phase | Waits for | When |
|---|---|---|
| 0 | this note | now |
| 1 | airlock PR 21 merged | soon |
| 2 | #8 merged (PR 19) | soon |
| 3 | #9, #14 merged; the viewer's stage B, with the three additions above | two to three weeks |

Andy wants to watch it, so phases 1 and 3 wait for the dashboard. Phase 0 and phase 2 have nothing to watch, so they can be done before it. Phase 1 could also run earlier and be watched as a replay, if Andy prefers to have the hidden tests ready when the dashboard lands.

## Effort and cost

| Phase | Work | Andy's time | Model time (as the meter counts it) |
|---|---|---|---|
| 0 | about a day | an hour: the brief, reading the specification | a few dollars, outside airlock |
| 1 | half a day to a day, over two or three rounds | about 30 minutes a round, fixing the specification | $6 to $15: five chunks, two readers, two or three rounds |
| 2 | half a day | reading the `stubs` report | none |
| 3 | half a day to set up GitLab; an afternoon for the runs | watching; merging two merge requests | $2 to $5 for two tickets with repairs |
| 4 | half a day | reading it | none |

About four working days, and two or three hours of Andy's. $10 to $25 of model time, under the meter's $20 daily limit if phase 1 spans two days. Pipelines use gitlab.com's free compute minutes; a few dozen minutes at most.

The licence demo's hidden tests took three days by hand. Phase 1 and 2 together are the same work, done by the lane. How long they take is the measure of what #10 is worth.

## Rules held

- The clean room: case inputs reach readers only, under PR 6, and never a build worker. Answers and scenarios never leave the host. The viewer's exports leave both out.
- The product's name goes in its own repositories and this notebook, never in airlock; `check_generic` stays clean.
- Nothing is run, spent, created on GitLab or posted without Andy's go-ahead for that phase.
- No product code is written by hand. The specification, the cases, the generator, the checkers and the broken builds are the owner's test material, drafted by models and read by Andy.

## Open questions for Andy

1. The product: the parcel price calculator, or one of the alternatives?
2. ~~Phase 0 now, or everything after the dashboard?~~ Settled by Andy, 11 December: phase 0 now. Its drafts are in the project's shared files, `second-example/`, until the repositories are agreed.
3. ~~A new project on gitlab.com?~~ Settled: all three on gitlab.com.
