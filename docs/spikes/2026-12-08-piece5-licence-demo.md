# Piece 5, slice A: the licence demo, and what it changed in airlock

8 December 2026. Design: `docs/specs/2026-12-07-piece5-licence-demo-design.md`. Plan: `docs/plans/2026-12-08-piece5c-demo-run-plan.md`. airlock at `c2608ed`; `licence-spec` at `87cdc38`; `licence-holdouts` at `d0e0b63`.

## In one paragraph

Both products were written by a worker from the specification in one attempt each, and a licence the Rust issuer wrote was checked by the Python verifier: 206 of 206 joint scenarios. The model work for the two products cost $0.93. Neither the wording of the ticket nor the size of the model changed the result; the specification and its acceptance criteria did the work, and the cost of this project was writing them and the hidden tests. Because nothing failed, the feedback loop went unexercised until the specification was made ambiguous on purpose. That experiment found four weaknesses in airlock, which were fixed the same day, and ended with the whole path proven: a worker sent back, stuck, handed back as a draft naming what was unclear, answered by the owner in the specification, and carried on to a pass on the same pull request.

## Done when

| # | The design's line | Result | Evidence |
|---|---|---|---|
| 1 | Each product has every ticket of the slice merged, and every gate criterion met on its base branch | Met | `licence-verifier` #2 merged (run V-100-1, 15 of 15, 185 of 185 scenarios); `licence-issuer` #1 merged (run I-100-1, 7 of 7, 105 of 105) |
| 2 | The `system` lane passes on the two base branches | Met | run system-1: 206 of 206, SYS-01 and SYS-02 met |
| 3 | The ledger gives cost, iterations and time of every run, and the meter agrees | Met | the table below; `airlock report` prints both totals for each run and they are equal; the meter's day total is $5.45 |
| 4 | A findings page | This page | |
| 5 | The roadmap is updated, the compiler cache decided or carried forward | Done | `docs/ROADMAP.md`; the cache is carried forward with the times below |

One departure from the design, on Andy's word: one ticket for each product, not three. See "The tickets".

## The runs

All on 8 December, the subscription credential, `cap: meter`. Cost is Claude Code's own figure at API prices; the ledger's and the meter's totals are equal for every run.

| Run | What | Model | Result | Iterations | Worker turns | Time | Cost | Hidden scenarios |
|---|---|---|---|---|---|---|---|---|
| V-001-1 | verifier, first of three tickets, gate AC-05 | Sonnet 5.5 | passed (closed unmerged) | 1 | 13 | 3 min 36 s | $0.37 | 184 of 185 |
| V-100-1 | verifier, one ticket, 15 criteria | Sonnet 5.5 | passed, merged | 1 | 11 | 4 min 37 s | $0.41 | 185 of 185 |
| I-100-1 | issuer, one ticket, 7 criteria | Sonnet 5.5 | passed, merged | 1 | 17 | 5 min 09 s | $0.52 | 105 of 105 |
| system-1 | both products from `main`, joint | none | passed | 1 | 0 | 5 min 17 s | $0.00 | 206 of 206 |
| T-001-1 | verifier, a one-line ticket | Sonnet 5.5 | passed (scratch) | 1 | 11 | 3 min 03 s | $0.28 | 185 of 185 |
| H-001-1 | verifier, the same one line | Haiku 5.5 | passed (scratch) | 1 | 40 | 7 min 44 s | $0.42 | 185 of 185 |
| G-001-1 | verifier, an ambiguous specification | Sonnet 5.5 | failed: attempts exhausted | 6 | 49 | 13 min 57 s | $1.57 | 181 of 185 at best |
| G-001-2 | the same, on the fixed airlock, three rounds | Sonnet 5.5 | passed in round 3 | 12 | 85 | about 26 min of work | $1.88 | 185 of 185 |

No sandbox was left behind by any run.

**Build times, nothing shared between sandboxes.** From the start of the build sandbox to the start of the test sandbox: the verifier 4 to 5 seconds (three locked Python packages into `out/lib`); the issuer 12 to 14 seconds (a cold `cargo build --release --locked`, a 0.9 MB program). The hidden tests take longer than the builds: about 75 seconds for the verifier's 185 scenarios, 47 for the issuer's 105, five minutes for the 206 joint ones.

**The compiler cache: carried forward, not needed yet.** A cold Rust build of this size costs seconds. The decision is put off until a product's cold build passes a few minutes; the service (the next slice) is the first that might.

## The tickets

The design split each product into three tickets. That split could not be gated: a criterion is met only when every scenario under it passes, and scenarios are shared between criteria (9 of the 15 scenarios under AC-04 also assert AC-21). The tickets were first re-cut to what the tests could gate, which left the first ticket of each product judged on one criterion.

V-001 then showed the split was beside the point. Judged on AC-05 alone, its worker wrote the whole verifier and met 12 of 15 criteria; the filter read only the one and delivered. Andy chose to close that pull request and run each product as one ticket judged on everything. Both passed first time.

Two more runs tested how much the ticket matters. The whole body of T-001 and H-001 was "Build the licence verifier." Both passed every hidden scenario. What the one-line ticket lost was everything the tests do not judge: Sonnet's answer to it was a single source file, a shell script for a test and no `.gitignore`; given the fuller ticket it produced a typed package, a lock file with hashes, a linter, a type checker and 65 tests.

**What this says.**

- With a specification this exact, the ticket's job is scope and the things tests cannot see. It adds nothing to correctness.
- A ticket that asks for the toolchain's standard repository set-up gets it. A ticket that does not, does not: V-001 committed a compiled `.pyc`.
- Haiku passed, in 40 turns against Sonnet's 11, in more than twice the time, for more money. A smaller model was not cheaper here.
- Gating by criterion needs scenarios that belong to one criterion, or a ticket `scope` in airlock. Neither was needed in the end, and neither is built.

## The experiment: an ambiguous specification

`experiments/spec-ambiguous/` holds a copy of the specification with six exact statements blurred (`CHANGES.md` there lists them): window edges, a clock equal to the last time seen, what "strict" base64url means, duplicate member names and the nesting limit, which format rules are checked before the version, and when the last time seen moves. The hidden tests still judged the real specification.

**Before any fix (G-001-1).** Failing scenarios went 6, 5, 4 over three tested attempts; the same four criteria were "not met" each time, so the worker saw no progress. It then made no commit three times, and the loop spent its last three iterations asking the same question. The run ended as a plain failure with no pull request.

**What that showed, and what was built.**

| Weakness | Fix | airlock commit |
|---|---|---|
| The worker cannot see progress: it is told criterion ids only | Counts cross to the worker: failing checks of how many, for each unmet criterion; the total, and the total before | `9871beb` |
| One misreading shows as several criteria, because scenarios are shared | The same counts, with the total of distinct failing checks | `9871beb` |
| The loop wastes iterations when the worker has nothing to try | Two no-commits running end the loop with `worker_stuck` | `9871beb` |
| Nothing tells the operator a person is needed, or that the specification is the likely cause | A `hand_back` stage: a draft pull request titled `[not passing]`, with the counts, the trend, and the worker's own account of what it found unclear; also on a cost stop | `9871beb`, `c2608ed` |
| The only way to answer a hand-back was a new ticket, which starts from the base branch | `airlock feedback RUN FILE`: the same run carries on in a new round, on its branch and pull request; also for review comments on a passed run | `c2608ed` |
| A handed-back draft did not hold its lane | It does now, until merged, closed or passed | `c2608ed` |

Designs: `docs/specs/2026-12-08-airlock-feedback-loop-fixes-design.md` and `docs/specs/2026-12-08-airlock-feedback-on-a-run-design.md`, each with a "Changed during the build" section. Each change was built tests-first by one implementer, reviewed by an independent reader on the most capable model (first: 0 Critical, 1 Important; second: 0 Critical, 2 Important; all fixed and re-reviewed), and run through the real-sandbox suite alone before merging. The engine's tests went from 1,201 to 1,355. The clean-room boundary was checked in both reviews by planting leaks in a scratch copy; the planted-marker test caught each one.

**After the fixes (G-001-2), one run, one branch, one pull request.**

| Round | What the owner did | Iterations | Failing checks after each tested attempt | Ended |
|---|---|---|---|---|
| 1 | nothing | 5 | 5, 6, 5 | `worker_stuck`; draft opened; the worker named the format version rule at check 6 as unclear |
| 2 | made check 6 and the integer rule exact in the specification; gave feedback | 6 | 2, 2, 1, 1, 2, 1 | attempts used; draft updated; the worker named the nesting limit |
| 3 | gave the nesting limit; gave feedback | 1 | 0 | passed; the draft marked ready |

**What this says.**

- Of six ambiguities, the worker resolved four alone. The two it could not were arbitrary choices no reader could infer (which rule is checked first; a number that is simply not given).
- Both times the worker's account of what was unclear named the real gap. A hand-back is a usable question to the owner of the specification.
- A count says how far, not where. It did not make the worker converge in round 1. It did let the worker see that a change had made things worse and undo it, which it could not have known before.
- Once the specification was right, the fix took 28 seconds. The cost of an ambiguous specification is the wait for its owner, not the model.

## What the workers found unclear in the real specification

None of these stopped a run; each is a question for the specification's owner.

- Verifier (V-001-1, V-100-1): how long the state lock is held; an unwritable state file when the licence would have been rejected anyway; an option given twice, or an unknown argument; a key whose bytes the library accepts but that is not a point on the curve; the nesting limit for the key set and the state file.
- Issuer (I-100-1): a signer named without a slash (a path or a `PATH` lookup); whether an oversize request is `MALFORMED_REQUEST`; the order between check 1 and the value checks when a value has the wrong type.
- Haiku (H-001-1): the permissions of the state file.

## What the demo forced in airlock

- **Piece 5b**, before any run (`cee4bc1`): `json_has`, package hosts, image layers, the project contract and `airlock init`, the joint lane, the waiting rule. `docs/reviews/2026-12-07-piece5b-airlock-changes.md`.
- **During the runs** (`9871beb`, `c2608ed`): the six fixes in the table above.
- **In the products' set-up, by hand:** the issuer's dev image gained `rustfmt` and `clippy` (`licence-issuer` `7ba0eda`), so a worker could check its own code against them. The contract lets a worker propose an image change, but the new image is built only after a merge; a tool the ticket asks for has to be in the image before the run.

## Change requests at review

None. Both product pull requests were merged as delivered, on Andy's instruction. `airlock feedback` now carries a change request to the same pull request; it was exercised twice on a handed-back run and not yet on a passed one.

## For production use: what to settle first

1. **Repository guidelines.** A project should supply what to ignore, its linter, formatter and type checker settings, and its style, and the contract should tell the worker to follow them. Today they come from the ticket or not at all. An optional lint stage in the graph would have a tool check them.
2. **Where feedback comes from.** The command takes a file. A comment on a Jira ticket or a merge request has to become that file.
3. **A worker that cannot decide something from the specification should be able to stop and say so.** In round 2 the worker named the last gap at its fourth attempt and then spent two more guessing and reverting; each guess was a commit, so the stuck rule never fired.
4. **Hidden tests are the set-up cost.** For this project they were written from 6 to 8 December, against a few minutes of building. A production trial should start where acceptance tests can be written by someone who will not show them to the worker, and budget for that work first.
5. **The meter says its code has changed** after every merge, by file times; it has not. `airlock meter install` clears it and is the owner's call.

## Not proven

- A repair round with a real worker on the real specification: every such run passed first time. The loop is proven on the ambiguous copy only.
- Feedback on a run that had passed (a review comment), on real GitHub. The forge calls it needs (edit, ready, back to draft) ran for real only in the handed-back direction.
- A cost stop handed back, outside tests.
- Two lanes with pull requests in review at once, and a second ticket waiting behind a handed-back draft.
- A change of image definition proposed by a worker and built after its merge.
- The service `licence-signd` and the judge stage: not in this slice.
- Whether a smaller model is ever cheaper: one run says not; it is one run.

## Deferred, with the place each is recorded

Ledgers: `.superpowers/sdd/2026-12-08-piece5c-demo-run-plan/progress.md`, `.superpowers/sdd/loop-fixes/progress.md`, `.superpowers/sdd/run-feedback/progress.md`.

- `airlock check` says nothing about a lane whose tickets folder is empty.
- The shape of a refusal's output cannot be checked: `json_has` ignores members it is not given.
- The coverage notes and `RECIPES.md` in `licence-holdouts` do not say what is still unchecked about a refusal; no test rebuilds the committed scenario folders at every commit.
- The system suite pairs each issuer case once and repeats one verifier half many times, so the stub proofs take 12 to 14 minutes.
- "No new commit" also covers a commit that was made and not taken (a refused bundle, a rewritten branch, a timeout); two of those end a run `worker_stuck`.
- A run recorded by an older airlock with two no-commits and then more iterations ends stuck when replayed.
- `examples/toy/lanes.yaml` has no `hand_back` branch.
- The sentence that a draft's branch tip was not tested reads the last collect signal, not the tip.
- The note "the count fell and then stopped" is printed for a count that rose first (5, 6, 5).
- "Time" in a pull request body and in `status` includes the time a pull request waited for its owner (G-001-2 reads 217 minutes for about 26 of work).
- A hand-back that itself fails after a cost stop is swallowed and leaves a stale pull request.
- A later round that is stopped and left on a passed run still shows a ready pull request over new commits.
- The lane-held refusal says "let the round end" where an interrupted round needs `airlock resume`.
- An exception in `hand_back` that is not a fault repeats on each resume.
- A hard link to a hidden-tests file is taken as a feedback file.
- Two resume tests for the stuck rule are unwritten.
- The real toy test leaves an open pull request on `floyda/airlock-toy`, and the next run of the suite fails on its branch.

## Left in place

- `floyda/licence-verifier-thin` (private, scratch): pull requests 1 and 2 open (the one-line tickets), 3 open and ready (G-001-2). The lanes `thin`, `thin-haiku` and `vague` in `factory/lanes.yaml`, and `experiments/spec-ambiguous/`. Together they are a worked example of the hand-back path; whether to keep them as a regression example or remove them is Andy's call.
- The piece 5b, 5c and fix ledgers under `.superpowers/sdd/`, because this page cites them.
