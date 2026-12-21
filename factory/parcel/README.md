# factory/parcel

The operator's side of the second worked example, a parcel price calculator
(`docs/specs/2026-12-11-second-worked-example-design.md`). Nothing here is given to a worker or a reader.

- `lanes.yaml`: the lanes. `parcel-agree`, the agreement lane of phases 1 and 2, and `parcel`, the ticket lane of
  phase 3 on gitlab.com's `andyfloyd86/parcel-quote`.
- `tickets/`: phase 3's two tickets, cut from `ACS.md`: `P-001` (AC-01 to AC-08) and `P-002` (all 13).
- `images/`: the ticket lane's dev and run image definitions. They stay on the host (`footprint: {images: host}`),
  so the product's repository holds nothing of the tool.
- `quote-start/`: what parcel-quote's first commit holds: the project's pipeline (`.gitlab-ci.yml`, ruff and mypy)
  and a one-line `README.md`.
- `feedback/`: the owner's words for each later round of an agreement run.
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
2. Make sure the receiver works. It writes one line and shows one notification, and nothing goes in the ledger:
   ```
   uv run airlock notify --test --lanes ../factory/parcel/lanes.yaml --lane parcel-agree --kind agreement_handed_back
   ```
   Then empty `../factory/parcel/notifications.jsonl`.
3. Open the live dashboard, then run the first chunk:
   ```
   uv run airlock run --lanes ../factory/parcel/lanes.yaml --lane parcel-agree --once
   ```
   One run takes every chunk not yet agreed; name a chunk (`chunk-01`) to take that one alone. Two readers
   in turn (Sonnet 5.5, then Opus 5.5), then `compare`, then, once the chunk is agreed, `scenarios`: it writes one hidden test for each case to
   `../parcel-holdouts/holdouts/scenarios/answers--<chunk>--<case>.yaml` from the template
   `../parcel-holdouts/cases/scenarios.yaml`, with no model. Budget: $5 a chunk over every round, hard cap $7.50 at
   the meter.
4. **Agreed**: the answers are in `../parcel-holdouts/answers/<chunk>/<run id>/agreed.json`, and the chunk's hidden
   tests are written. Run the next chunk. **Failed as `scenarios_invalid`**: the hidden tests are as they were; read
   `scenarios-problems.txt` in the run's folder and fix the template, then agree the chunk again.
   **Handed back**: the explainer (Sonnet 5.5, at most $0.50) writes `explanation-<round>.md` beside the report;
   `airlock report RUN` prints it, and the dashboard shows it under "Why they disagreed". Then read
   `disagreements-<round>.json` there. The `fix-agreement-spec` skill (`airlock skills install`) walks through it. For each case, decide whether one reader misread or
   the spec reads both ways. Fix the spec in `parcel-spec` and commit (or fix the case in `parcel-holdouts`), then
   start the next round:
   ```
   uv run airlock feedback <run id> <a file saying what changed>
   ```
   The feedback stays in the ledger. It is never shown to a reader, and neither is which cases disagreed.
5. After each round, write down the counts that `airlock status` shows (cases, disagreed, undecided). Phase 4's
   write-up quotes them as the measure of how unclear draft 1 was.
6. A spec fix made during chunk 3 can change what chunk 1 agreed. Each hidden test names the spec it came from, and
   `airlock check` (and every ticket lane run) refuses tests from two specs. So once all five chunks have passed,
   run `airlock check`; agree again each chunk it names (`airlock run ... --lane parcel-agree chunk-01`), which
   rewrites that chunk's tests.

## Phase 2, the rest

The tests themselves are written in phase 1. What is left is the owner's:

1. `uv run airlock-harness validate ../parcel-holdouts/holdouts`.
2. `uv run airlock-harness stubs --holdouts ../parcel-holdouts/holdouts`. Every criterion should be in `proved`,
   except AC-01: the spec says only that a usage error prints "a message", so its usage-error tests rightly pass
   the `exit-2-stderr` stub. List each one under `may_pass` in `../parcel-holdouts/holdouts/airlock.yaml`, with
   that stub. Any other scenario that passes a stub is a weak test: fix the template and agree the chunk again.
3. The three hand-written AC-08 tests (`scenarios/ac08-*.yaml`) and the `reference` checker are not from answers:
   a quote's reference is random. They stay as they are.

## Phase 3, the ticket lane

One run at a time on the Mac: the lights-out game's runs share it, so say before starting a run there. Every
step that starts a run or pushes is Andy's go-ahead.

1. Give parcel-quote its first commit, from `quote-start/`, on `main`. Push it with `-o ci.skip`: with no code yet
   the pipeline's `mypy` job would fail.
2. Make sure gitlab.com runs pipelines for the project (shared runners may ask for the account to be verified once):
   start one by hand on `main` from the project's Build page; `lint` passes and `types` fails, as there is no code.
3. From `../airlock`: `uv run airlock check --lanes ../factory/parcel/lanes.yaml`, then
   `uv run airlock images --lanes ../factory/parcel/lanes.yaml --lane parcel`, then `check` again. It should say
   nothing is wrong, and its notes should say pipelines are on for the project.
4. Open the dashboard, then `uv run airlock run --lanes ../factory/parcel/lanes.yaml --lane parcel --once` runs `P-001`.
   Expected: at least one repair round, from a hidden criterion or the pipeline. A pass opens a merge request on a
   `feature/P-001-1` branch, titled `P-001: Price one parcel`, with a plain body and the size line (the review
   size is 400 added lines). Check that nothing in the branch, its commits or the merge request names the tool.
5. Merge the merge request on GitLab (Andy), then run the same line again for `P-002` on the merged base: a
   second, smaller merge request.
6. Then `airlock-harness mutants` with the good build and two or three broken builds, each named for the criterion
   it breaks, and `airlock export` of each run, to keep as replays.

Budget: $5 a ticket over every iteration, hard cap $7.50 at the meter; the pipeline gets 15 minutes a try.

## To change before the next worked example: hand-written tests go past the readers too

P-001-1 was handed back at 7 of 8 by a wrong hidden test, not by the worker. The three AC-08 reference tests were
written by hand, because a reference is random and readers cannot agree its value, so no reader ever checked their
inputs. One of them, `ac08-reference-world-heavy`, sends a 100 × 50 × 40 cm parcel: 40 kg by volume, more than any
WORLD service carries, so the spec's answer is `NO_SERVICE`, not a quote. `validate` checks only a test's form, and
`stubs` only that a test fails on dummy programs, which a wrong test does too.

The change, in the template rather than in airlock:

1. Put each hand-written test's input in a chunk as an ordinary case, with its own `topic` (for example
   `reference`), so two readers must agree its answer like any other case.
2. Give `cases/scenarios.yaml` a rule for that topic: `when: {exit: 0}` expects exit 0, `stdout: {check: reference}`
   and `stderr: {exact: ""}`, with `criteria: [AC-08]`; the topic map sends `reference` to `[AC-08]`.
3. Delete the hand-written files: the `scenarios` stage then writes the reference tests from agreed answers, and a
   reader who finds a case cannot be quoted stops the chunk before a ticket ever meets it.

## To change before the next worked example: a ticket must forbid later work, not allow skipping it

P-001's ticket said the surcharges, the cap and `--all` "may be left out for now". The worker, handed the whole
`SPEC.md`, built all of it anyway (651 lines), so P-002 found nothing left to write: it passed on its first attempt
by adding 30 lines of tests, and its merge request showed no real second piece of work. A ticket that covers only
part of the spec should say what is out of its scope in so many words ("Do not write the surcharges, the cap or
`--all` pricing: the next ticket adds them"), and its gate should hold only its own criteria.

## Points the spec leaves open, found by the P-002 worker (13 December)

- Section 6, the cap: whether it holds the surcharges' sum or each surcharge (the worker read the sum).
- `--all` with a named `service`: which refusal is reported first (the worker took section 4's order, `BAD_INPUT`).
- Section 7: whether a whole `chargeable_kg` is printed as `1` or `1.0`.

The hidden tests did not tell these apart, so the agreed answers either avoided them or both readers read them the
same way. A draft 3 of the spec should settle each one.
