# airlock: the `check` match, build plan (issue #8)

**Spec:** `docs/specs/2026-12-10-airlock-check-match-design.md` (in this repository), merged by Andy in airlock-lab PR #1, 11 December 2026.

**Plan approved** by Andy in the project chat, 11 December 2026 ("yes to both"). The sandbox test in Task 6 waits for his confirmed go.

**Goal:** a scenario can judge a step's output with a hidden checker named in the manifest. The checker gets the bytes on standard input and answers with its exit status. It runs sealed, nothing it prints is kept, and nothing about it crosses to a worker beyond the counts every match already moves.

## How it is run

- **Where:** a git worktree of `airlock/` at `airlock/.worktrees/check-match` (ignored by git), branch `claude/project-thread-hr5v2v` from `origin/main`. This plan is committed on the same branch name in airlock-lab, in `.worktrees/lab-check-match`. The #9, #11, #12 and #13 builds keep their own checkouts. #12 (stubs) also touches the harness: whichever merges second rebases.
- **Native:** one session builds task by task, tests first; one fresh reviewer reads the finished branch against the note and this plan. Findings are fixed on the branch before Andy is asked to merge.
- **Commits:** `user.email` `2824846+floyda@users.noreply.github.com`; one commit per task at least. Test names are sentences, British spelling.
- **No credential anywhere.** No test marked `sandbox`, `meter`, `real` or `docker` is run without Andy's go-ahead.
- **Gitleaks:** run from a clone before the branch is pushed (the hook cannot see a worktree's repository).
- **This Mac has no Landlock.** Seal tests skip here, saying why, as `test_sealed.py`'s do today. The seal of a checker is proven only by the one sandbox test in Task 5.

## Readings of the note (accepted with this plan)

These fill gaps the note leaves; none of them widens what crosses.

1. **The checker's own folder** is `<scenario scratch>/check-<step>-<n>`, a sibling of the program's `work`, made fresh for each run, mode 0700, and deleted when the checker ends. The program never had it in its seal, and it is gone before the next step starts.
2. **What a checker prints** goes to `/dev/null`, both streams. It is never read, so it cannot reach the scorecard, a log or a fault message.
3. **Its input** is written by the harness to a temporary file outside `work` and given as standard input, as a step's own input is.
4. **Its environment** is `PATH`, `HOME`, `LANG` and `TMPDIR`, with `HOME` and `TMPDIR` its own folder. (The note names the first three; a step already gets `TMPDIR`, and without it a checker's temporary files would be refused by the seal.) None of the step's `env` reaches it.
5. **A checker that cannot be sealed** where a seal is in force is treated exactly as the program is: `run --seal` already refuses up front with `seal_unavailable` on a kernel that cannot seal, and a seal that fails mid-run makes the scenario an `error`. It is never run unsealed in a sealed run. (Corrected while building: the plan first said the run stops, but the program's own rule is the error outcome, and the checker follows it.)
6. **Fixed reasons** (scorecard only), `<where>` being `stdout`, `stderr` or `file <name>`: `<where>: checker <name> said no` (fail); `<where>: checker <name> failed (exit status N)`, `... failed (signal N)`, `... could not be started`, `... timed out` (all `error`).
7. **No version bump.** The scorecard's `harness_version` is a hash of the harness source, so it changes anyway; base images need rebuilding after this merges, as after any harness change.

## Risks the tests pin

1. **Checker output crossing.** A marker printed by a checker, on both streams, is in neither the scorecard nor the filter's output nor any prompt.
2. **A checker error read as a pass.** Every status but 0 and 1, a signal, a failure to start, and the time limit give `error`.
3. **The program reaching hidden content through the checker.** The checker cannot write the program's `work`, and its own folder is gone before the next step.
4. **A name that is not listed.** `validate` refuses it, in written and generated scenarios.

## Tasks

### Task 1: the formats and `validate`

**Files:** `models.py`, `loader.py`, `test_models.py`, `test_loader.py`, `test_generators.py`.

- `Manifest.checkers: dict[Ident, RelPath] = {}`. `Match.kind` gains `check`, whose value is an `Ident`.
- `check_manifest` requires each checker to be present and executable. `check_scenarios` refuses a `check` naming a checker not in the manifest.

Tests first: `test_a_check_match_takes_a_checker_name`; `test_a_check_match_refuses_a_path_or_anything_that_is_not_a_name`; `test_a_checker_listed_in_the_manifest_must_be_present_and_executable`; `test_a_check_naming_a_checker_not_in_the_manifest_is_refused`; `test_a_generated_scenarios_check_is_held_to_the_same_rule`.

### Task 2: running a checker

**Files:** `checkers.py` (new), `test_checkers.py` (new).

- `checkers.judge(path, data, *, hidden, scratch, seal) -> Held | NotHeld | CheckerError`. Runs through `sealed.command` with `read=[hidden]`, `write=[own folder]`, the same file-size limit, its own process group, killed as a group with `procs.kill_tree` when it ends or at 60 seconds. `Unsealable` is raised, not returned.

Tests first: `test_a_checker_that_exits_0_holds_the_match`; `test_a_checker_that_exits_1_does_not`; `test_a_checker_that_exits_with_any_other_status_is_an_error`; `test_a_checker_killed_by_a_signal_is_an_error`; `test_a_checker_that_cannot_be_started_is_an_error`; `test_a_checker_that_runs_past_60_seconds_is_an_error_and_its_group_is_killed` (limit injected); `test_a_checker_is_given_the_bytes_on_standard_input_and_no_arguments`; `test_a_checker_gets_only_path_home_lang_and_tmpdir`; `test_a_checkers_folder_is_gone_when_it_ends`; on Landlock 6 only, else skipped saying why: `test_a_sealed_checker_can_read_the_hidden_tests_folder`, `test_a_sealed_checker_cannot_write_outside_its_own_folder`, `test_a_sealed_checker_cannot_read_the_programs_working_folder`.

### Task 3: the runner

**Files:** `runner.py`, `test_runner.py`, `test_scorecard.py`, `test_mutants.py`.

- A `check` match calls `checkers.judge` in the present match order; a checker runs only once every earlier match has held. A `CheckerError` becomes an `error` outcome with its fixed reason. A checker's run time counts in the scenario's `duration_s`.

Tests first: `test_a_checker_that_says_no_fails_the_scenario_with_the_fixed_reason`; `test_a_checker_error_is_an_error_never_a_pass`; `test_a_checker_runs_only_when_every_earlier_match_held`; `test_a_file_is_judged_as_the_other_matches_read_it_and_one_too_large_never_reaches_the_checker`; `test_a_checker_cannot_write_into_the_programs_working_folder` (Landlock 6 only); `test_what_a_checker_prints_is_nowhere_in_the_scorecard` (marker on both streams); `test_mutants_catches_a_broken_build_through_a_checker`.

### Task 4: the engine's marker test

**Files:** `engine/tests/test_stages_host.py` (tests only; no engine code changes).

Tests first: `test_a_marker_a_checker_prints_reaches_no_prompt`: a real harness run with a checker printing the marker and saying no, its scorecard fed to `filter`, then both prompts checked for the marker.

### Task 5: docs and the sandbox proof

**Files:** `docs/interfaces.md` (the `checkers` key, the `check` match, its exit statuses, how it is sealed and limited, that it must treat its input as hostile and stay small and deterministic, and that nothing it prints is kept or crosses), `docs/clean-room.md` (a row naming the Task 3 and Task 4 marker tests and the seal tests), `docs/architecture.md` (the new module), `images/tests/test_sandbox_seal.py` (marked `sandbox`; moved there while building, beside the program's own seal proof, as it needs one validate run, not the whole loop).

Tests first: `test_a_sealed_checker_in_the_test_sandbox_cannot_read_the_programs_working_folder_or_write_the_scorecard`. Written, not run, until Andy says go.

### Task 6: check the whole branch

`uv run pytest`; `uv run pytest -q harness images tools`; `uv run python tools/check_generic.py`; `uv run python tools/check_docs.py`; gitleaks from a clone. Then the fresh review. Then, only with Andy's go-ahead, the one sandbox test from Task 5, its sandbox deleted, within the $20 a day meter limit. It runs in the base image, so that image must first be rebuilt from this branch's harness (`airlock-sandbox build-image`, which uses Docker): that rebuild is Andy's call too.
