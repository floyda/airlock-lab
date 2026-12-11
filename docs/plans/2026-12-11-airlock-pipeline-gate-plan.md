# airlock: the pipeline gate, build plan (issue #13)

**Spec:** `docs/specs/2026-12-11-airlock-pipeline-gate-design.md` (in this repository), merged by Andy in airlock-lab PR #7, 11 December 2026.

**Plan approved** by Andy in the project thread, 11 December 2026.

**What crosses:** option 3, chosen by Andy in the project thread on 11 December 2026 ("i have no issues in everything being sent from the logs"): the log tail of every failed job crosses. The note's rules for every option still hold: failed jobs only, cleaned on the host, redacted, a log holding the credential withheld whole, capped (defaults 200 lines, 16 KB a job, 64 KB in all; lane maximums 2,000 lines, 64 KB, 256 KB), and never artifacts. Test reports stay off (`pipeline_test_report` not built) unless Andy asks; that would add Task 3b.

**Goal:** a GitLab lane with `pipelines: gate` runs the project's own pipeline on the ticket's branch once an attempt meets every hidden criterion. Green delivers. Red sends the worker round again, told which jobs failed and what may cross. Anything else stops for a person.

## How it is run

- **Where:** a git worktree of `airlock/` at `airlock/.worktrees/pipeline-gate` (ignored by git), branch `claude/project-thread-xp9cy6` from `origin/main`. The #9 and #11 builds keep their own checkouts. This plan is committed on the same branch name in airlock-lab, in its own worktree.
- **Native:** one session builds task by task, tests first; one fresh reviewer reads the finished branch against the note and this plan. Findings are fixed on the branch before Andy is asked to merge.
- **Commits:** `user.email` `2824846+floyda@users.noreply.github.com`; one commit per task at least. Long plain test names, one-line docstrings, British spelling.
- **No credential anywhere.** Never read `~/.config/airlock/` or a lane's credential file, or glab's own token. GitLab is faked as `test_forge_gitlab.py` fakes it today. No test marked `sandbox`, `meter`, `real` or `docker` is run.
- **Gitleaks:** the pre-commit gitleaks hook cannot see a worktree's repository, so it is run from a clone before the branch is pushed.

## Risks the tests pin

1. **Something crossing that should not.** A passed or skipped job's log, GitLab's own status text, an artifact, a log holding the credential. Task 3 has a marker test for each: a marker string placed there never reaches the repair prompt.
2. **The host touching what a worker made.** No call to any `/artifacts` endpoint exists: an AST test over `forge.py` and a fake that fails on any path holding `artifacts`.
3. **A pipeline that never ends holding the run.** The wait is bounded by `pipeline_minutes`, with an injected clock and sleep, and stops as `pipeline_unfinished`, never passed or failed.
4. **A second pipeline, or a lost one.** `deliver` under `gate` starts none. `resume` asks about the pipeline the ledger recorded by number, and starts a new one only when GitLab says it is gone.
5. **Other lanes changing.** `on_pass`, `skip` and `run` keep their tests unchanged, and the graph hash of a lane with no `pipeline` stage is unchanged.

## Tasks

### Task 1: the lane file and `check`

**Files:** `lanes.py`, `graph.py`, `checks.py`, `stages/__init__.py` (the stage's spec), `templates/lanes.yaml`, `cli.py` (`init`).

- `Repo.pipelines` gains `"gate"`, GitLab only (the existing `_name_fits_forge` rule).
- `Budgets.pipeline_minutes: int | None`, 1 to 240, default 30 on a `gate` lane; refused on any other lane.
- `Lane.pipeline_log: {lines, job_kb, total_kb}`, defaults 200, 16, 64; maximums 2,000, 64, 256, refused above. `Lane.pipeline_test_report: bool = False` only if Andy turns it on. Each is refused on a lane that is not `gate`.
- `check` refuses a `gate` lane whose graph has no `pipeline` stage in its build loop with `until: {pipeline: passed}`, and a `pipeline` stage on a lane that is not `gate`. It notes, for every `gate` lane, that the worker's scripts run on the project's runners at every attempt that meets the criteria.
- `init` writes the `pipeline` stage and the `until` for a `gate` lane.

Tests first, in `test_lanes.py` and `test_checks.py`: `test_gate_is_a_pipelines_value_for_gitlab_only`; `test_pipeline_minutes_defaults_to_30_and_is_refused_above_240`; `test_pipeline_minutes_and_pipeline_log_are_refused_on_a_lane_that_is_not_gate` (parametrised); `test_a_pipeline_log_cap_above_its_maximum_is_refused` (parametrised over the three); `test_check_refuses_a_gate_lane_with_no_pipeline_stage`; `test_check_refuses_a_pipeline_stage_on_a_lane_that_is_not_gate`; `test_check_notes_that_a_gate_lane_runs_the_workers_scripts_on_the_projects_runners`; `test_init_writes_a_pipeline_stage_for_a_gate_lane`; `test_a_lane_with_no_pipeline_stage_keeps_its_graph_hash`.

### Task 2: GitLab, read only what the gate needs

**Files:** `forge.py`, `test_forge_gitlab.py`.

- `GitLab.start_branch_pipeline(name, branch) -> int | None`: `POST .../pipeline?ref=<branch>`. None when GitLab gives its plain no (a 4xx): the project starts nothing for the branch. Unreachable on anything else.
- `GitLab.pipeline_state(name, number) -> str | None`: one of `running`, `success`, `failed`, `canceled`, `skipped`, `gone` (404); GitLab's other states count as running. Only the state word is kept, read against a fixed list.
- `GitLab.failed_jobs(name, number) -> list[Job]`: `Job(id, name, stage)` for jobs whose status is `failed`, names and stages checked against `crossing.NAME`-like rules (a name that is not plain is dropped and counted).
- `GitLab.job_trace(name, job_id, max_bytes) -> bytes`: the raw trace, read as bytes, only the tail kept in memory.
- `GitLab.pipeline_url(name, number)` is the existing `_pipeline_url`.
- Pushes under `gate` keep `ci.skip`.

Tests first: `test_a_branch_pipeline_is_started_for_the_tickets_branch`; `test_a_branch_gitlab_will_not_start_a_pipeline_for_gives_none`; `test_a_pipelines_state_is_read_against_a_fixed_list_and_404_is_gone`; `test_only_failed_jobs_are_listed_with_their_name_and_stage`; `test_a_job_with_a_name_that_is_not_plain_is_not_listed`; `test_a_job_trace_is_read_as_bytes_and_only_its_tail_is_kept`; `test_no_artifact_is_ever_fetched` (AST over `forge.py`: no string holds `artifacts`; and the fake fails any such path); `test_a_gate_lane_pushes_with_ci_skip`.

### Task 3: what crosses

**Files:** `crossing.py`, `prompts/repair.md`, `test_crossing.py`.

- `crossing.PipelineFailed(jobs, tails, withheld, cut)`: a new kind of thing that crosses, with a fixed sentence: every criterion was met and the project's pipeline failed. Then each failed job's name and stage, with its log tail.
- `crossing.pipeline_tail(data: bytes, caps, redact) -> str | None`: UTF-8 with replacement; ANSI escapes and every control character but newline and tab removed; passed through the session's redaction; None (withheld whole) when redaction changed it; the last `lines` lines within `job_kb`, with fixed words when cut. The total cap is applied across jobs in the pipeline's own job order, and a job past it is named only, with fixed words.
- `from_run` reads the `pipeline` stage's output for the attempt; the repair prompt gains the section.

Tests first: `test_a_red_pipeline_tells_the_worker_every_criterion_was_met_and_names_the_failed_jobs_and_stages`; `test_every_failed_jobs_log_tail_crosses_with_its_name_and_stage`; `test_nothing_from_a_job_that_passed_or_was_skipped_reaches_the_worker` (marker); `test_a_log_tail_is_cleaned_of_control_characters_and_escapes`; `test_a_log_tail_is_cut_to_the_lanes_caps_and_says_so`; `test_the_total_cap_names_the_later_jobs_only`; `test_a_log_holding_the_credential_is_withheld_whole_and_only_the_job_is_named`; `test_gitlabs_own_status_text_never_reaches_the_worker` (marker in the API answer's other fields).

(Task 3b, only if Andy turns test reports on: `GitLab.test_report(name, number)` from the pipeline test report API, and the failed tests of a failed job crossing under the same cleaning and caps; `test_with_pipeline_test_report_on_a_failed_tests_name_and_message_cross_cleaned_and_capped`; `test_with_it_off_nothing_from_the_test_report_crosses`.)

### Task 4: the `pipeline` stage

**Files:** `stages/pipeline.py` (new), `stages/__init__.py`, `ledger.py` if needed, `test_pipeline_stage.py`, `test_control.py`.

- Signals: `passed` (continues, and is the loop's `until`), `failed` (repeat_on), `unfinished` (stop_on, run ends as `pipeline_unfinished`). No pipeline started for the branch is a `misconfigured` fault with the note's words.
- Starts a branch pipeline for the attempt's commit; the number goes in the stage's output at once, so the ledger has it before the wait. Asks every 30 seconds for at most `pipeline_minutes`, with the context's clock and sleep. Waiting does not count against `stage_minutes`.
- On `failed`: reads failed jobs and their tails, and puts only the crossed form (Task 3) in its output.
- On `resume` after `unfinished`: asks about the recorded number again; starts a new one only when it is `gone`.
- A red pipeline uses an iteration and counts against the cost limit through the loop as it stands.

Tests first: `test_an_attempt_that_meets_every_criterion_with_a_green_pipeline_is_delivered_with_its_address`; `test_an_attempt_with_a_red_pipeline_is_not_delivered_and_the_next_attempt_is_told_the_failed_jobs`; `test_the_next_attempt_goes_through_the_hidden_tests_again_before_another_pipeline`; `test_a_red_pipeline_uses_an_iteration_and_counts_against_the_cost_limit`; `test_a_pipeline_that_does_not_finish_in_time_stops_the_run_as_pipeline_unfinished`; `test_a_cancelled_or_skipped_pipeline_or_an_unreachable_gitlab_stops_the_run_as_pipeline_unfinished` (parametrised); `test_resume_asks_about_the_same_pipeline_again`; `test_resume_starts_a_new_pipeline_only_when_the_recorded_one_is_gone`; `test_a_branch_for_which_gitlab_starts_no_pipeline_stops_the_run_as_misconfigured`; `test_waiting_for_a_pipeline_does_not_count_against_stage_minutes`; `test_airlock_never_retries_a_job_or_a_pipeline`.

### Task 5: `deliver` and `hand_back`

**Files:** `stages/deliver.py`, `stages/hand_back.py`, `test_control.py`.

- Under `gate`, `deliver` writes the `pipeline` stage's address in the body and calls no `pipeline_for`.
- A loop that ends exhausted or stuck with its last attempt red: the body gains `The last pipeline failed: <address>.`, the address airlock's own.

Tests first: `test_deliver_under_gate_starts_no_second_pipeline`; `test_a_run_handed_back_after_a_red_last_pipeline_says_so_in_the_body`; `test_on_pass_skip_and_run_behave_as_they_do_today` (the existing tests, unchanged, plus one per value that no `pipeline` stage runs).

### Task 6: docs

**Files:** `docs/interfaces.md` ("Pipelines on GitLab": `gate`, `pipeline_minutes`, `pipeline_log`, `pipeline_unfinished`, the hand-back line), `docs/clean-room.md` (a row per rule in "What crosses", naming its test), `docs/operating.md` (jobs kept for merge request pipelines are a known limit: run them on branch pipelines too; flaky jobs are the owner's to retry), `docs/architecture.md` (the new stage), `docs/project-contract.md` regenerated if `contract.py` changes.

### Task 7: check the whole branch

`uv run pytest`; `uv run pytest -q harness images tools`; `uv run python tools/check_generic.py`; `uv run python tools/check_docs.py`; gitleaks from a clone. Then the fresh review. Then, only with Andy's go-ahead, one real run on gitlab.com with a pipeline whose lint job fails on the first passing attempt, every sandbox it makes deleted, within the $20 a day meter limit.
