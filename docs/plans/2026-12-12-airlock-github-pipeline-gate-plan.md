# airlock: the pipeline gate on GitHub, build plan

**Spec:** `docs/specs/2026-12-11-airlock-github-pipeline-gate-design.md` (in this repository), merged by Andy in airlock-lab PR #11, 12 December 2026. Its "Decided" section is the brief. This plan adds nothing to what crosses beyond what the note says.

**Goal:** a GitHub lane with `pipelines: gate` judges the workflow runs the push of a passing commit started. Green delivers with one `Pipeline:` line per run. Red sends the worker round again, told each failed job's name, workflow, first failed step and log tail. Anything else stops for a person. airlock starts nothing on GitHub.

**Builds on:** the GitLab gate ([floyda/airlock#18](https://github.com/floyda/airlock/pull/18), merged): its lane settings, `check` rules, `gate` graph, stage, repair loop, `crossing.pipeline_failed` and the `deliver` and `hand_back` lines. The GitLab path is not changed in behaviour; its tests pass unchanged.

## How it is run

- **Where:** in the cloud, on branch `claude/project-thread-51iwpz` of `floyda/airlock`, from `origin/main` (`bb4267a`). This plan is on the same branch name in airlock-lab. Nothing here needs Andy's Mac until the real test.
- **Native:** one session builds task by task, tests first, as the other builds today ran. One fresh reviewer reads the finished branch against the note and this plan. Findings are fixed on the branch before Andy is asked about the pull request.
- **Commits:** `user.email` `2824846+floyda@users.noreply.github.com`; at least one commit per task. Test names are sentences; British spelling.
- **No credential anywhere.** No credential file or `gh` token is read. GitHub is faked as `test_forge.py` fakes `gh` today. No test marked `sandbox`, `meter`, `real` or `docker` is run.
- **Cloud git quirk:** this container's git lacks `--no-lazy-fetch`, so a PATH shim that drops the flag is used for the engine tests, and failures are compared with `main`'s own. Gitleaks and pre-commit are run if they can be installed here; if not, the pull request says so and CI's checks stand.

## Risks the tests pin

1. **Something crossing that should not.** A passed, skipped or cancelled job's log; another commit's or another event's runs; a check run from another app; an annotation, a check summary, an artifact; GitHub's line timestamps and `##[...]` markers; a log holding the credential. A marker string placed in each never reaches the repair prompt.
2. **The host unpacking what a worker made.** No call to a run's `logs` zip or to any `artifacts` endpoint: an AST/text test over `forge.py`, and a fake `gh` that fails on any such path.
3. **Green too early.** A run that appears after the first look, inside the settling time, is waited for.
4. **A wait that never ends.** Bounded by `pipeline_minutes`, with an injected clock and sleep: `pipeline_unfinished`, never passed or failed.
5. **A skipped CI passing.** No runs once settled is `misconfigured`, never green.
6. **Other lanes changing.** GitLab's gate, `on_pass`, `skip` and `run` keep their tests; a lane with no `pipeline` stage keeps its graph hash.

## Tasks

### Task 1: the lane file and `check`

**Files:** `lanes.py`, `checks.py`, `templates/lanes.yaml`.

- `Repo.pipelines` on a GitHub repo takes only `gate`; `on_pass`, `skip` and `run` stay GitLab only. `host` stays GitLab only.
- `pipeline_minutes` and `pipeline_log` follow `gate` on either forge, with the same limits.
- `check`'s graph rules for `gate` are the same on GitHub (build loop ends with `filter`, `not_passed` in `repeat_on`, then `pipeline`).
- `check` gives a GitHub `gate` note in place of the GitLab one: the push workflows run at every `collect`; the gate judges the push runs of a passing commit; jobs kept for `pull_request` do not run before delivery; a commit that skips CI stops the run.
- The template's comment on `gate` says it is for either forge.

Tests first: `test_gate_is_the_only_pipelines_value_for_a_github_repo` (parametrised over the other three); `test_pipeline_minutes_and_pipeline_log_are_taken_on_a_github_gate_lane`; `test_check_refuses_a_github_gate_lane_whose_loop_does_not_end_with_filter_then_pipeline`; `test_check_notes_what_a_github_gate_lane_runs_and_judges`; the GitLab ones unchanged.

### Task 2: GitHub, read only what the gate needs

**Files:** `forge.py`, `test_forge.py`.

All calls go through the existing `_gh_bytes`, are asked once, and raise `Unreachable` when `gh` fails or the answer cannot be read. A `401`, `403` or `429` is `Unreachable` and its message names the permission likely missing (Actions: read on a fine-grained token).

- `GitHub.push_runs(name, branch, commit) -> list[Run]`: `repos/{name}/actions/runs?head_sha=COMMIT&branch=BRANCH&event=push&per_page=100`. Only runs whose `head_sha`, `head_branch` and `event` match are kept (a fake that answers with others proves it). `Run(id, workflow)`: the id and the workflow's name, nothing else.
- `GitHub.run_state(name, run) -> str`: `running` (status not `completed`), `success` (`success` or `neutral`), `failed` (`failure` or `timed_out`), `gone` (404), or GitHub's other conclusion word from a fixed list (`cancelled`, `skipped`, `action_required`, `startup_failure`, `stale`). Anything else is `Unreachable`.
- `GitHub.failed_jobs(name, run) -> list[Job]`: `repos/{name}/actions/runs/{run}/jobs?per_page=100&page=N`, at most 10 pages; more is `Unreachable`. Jobs whose conclusion is `failure` or `timed_out`. `Job` gains `step: str | None = None`, the first step whose conclusion is `failure`; `stage` holds the workflow's name.
- `GitHub.job_log(name, job, max_bytes) -> tuple[bytes, bool]`: `gh api repos/{name}/actions/jobs/{job}/logs`, read from `gh`'s output as a stream; only the last `max_bytes` kept in memory; past 64 MB `gh` is stopped and the log counts as unreadable.
- `GitHub.pipeline_url(name, run)`: `https://github.com/OWNER/REPO/actions/runs/N`, built from the id. `GitHub.pipeline_address` accepts only that shape for the lane's repo.

Tests first: `test_a_commits_push_runs_on_the_tickets_branch_are_listed_with_their_workflow`; `test_runs_for_another_commit_branch_or_event_are_left_out`; `test_a_runs_state_is_read_against_a_fixed_list_and_404_is_gone` (parametrised); `test_neutral_counts_as_success_and_timed_out_as_failed`; `test_only_failed_jobs_are_listed_with_their_workflow_and_first_failed_step`; `test_failed_jobs_are_read_page_by_page_and_more_than_ten_pages_is_unreachable`; `test_a_job_log_is_read_as_bytes_and_only_its_tail_is_kept`; `test_a_job_log_longer_than_64_mb_is_unreadable_and_not_kept`; `test_a_refused_login_or_permission_is_unreachable_and_names_actions_read`; `test_no_run_log_archive_or_artifact_is_ever_asked_for`; `test_a_runs_address_is_airlocks_own_built_from_its_id`.

### Task 3: what crosses

**Files:** `crossing.py`, `test_crossing.py`.

- `JobLog` gains `step: str | None` and a `kind` of `stage` (GitLab) or `workflow` (GitHub). The step is cleaned as the name is (one line, 100 characters, no control characters or backticks).
- One fixed sentence for both forges. A GitHub job's line: ``- `NAME` (workflow `WORKFLOW`, failed step `STEP`)``, the step left out when GitHub names none. "GitLab listed no failed job." becomes "GitHub listed no failed job." on GitHub.
- GitHub's cleaning, before redaction and the caps: the timestamp at the start of each line, and `##[group]`, `##[endgroup]`, `##[error]`, `##[warning]`, `##[notice]`, `##[debug]`, `##[command]` and the like. GitLab logs are cleaned as today.
- `from_pipeline` reads the new fields; an output recorded by the GitLab gate before this change still reads.

Tests first: `test_a_github_jobs_line_names_its_workflow_and_failed_step`; `test_a_github_jobs_line_leaves_out_a_step_github_did_not_name`; `test_a_failed_steps_name_is_one_plain_line`; `test_githubs_line_timestamps_and_markers_are_taken_out_of_a_log_tail`; `test_a_github_log_holding_the_credential_is_withheld_whole`; `test_a_gitlab_pipeline_output_recorded_before_reads_the_same`.

### Task 4: the stage

**Files:** `stages/pipeline.py`, `test_pipeline_stage.py`.

`run` keeps GitLab's path as it is and takes a GitHub path when the lane's forge is GitHub:

1. Lists the push runs for the commit `filter` passed. Each run is recorded in the ledger as first seen: `pipeline_started` with the iteration, the commit and `run` (the id). A resumed run starts from the runs the ledger has.
2. **Settling.** The set is complete once two minutes have passed since the stage started and no new run has appeared in the last minute. The stage starts after the push, so this is never shorter than the note's "two minutes since the push". It uses the injected clock, so the tests run at once.
3. No runs once settled: `misconfigured`, with the note's words, naming a skip marker in the commit message as one possible cause.
4. Asks about every run every 30 seconds, for at most `pipeline_minutes` from the stage's start.
5. Green, red or unfinished as the note says. Red: every red run's failed jobs, in run order then job order, cross through `crossing.pipeline_failed`, one total cap across all runs.
6. Output: `runs` (ids), `urls` (airlock's own addresses), `commit`, `state`, and `jobs` when red.

Tests first, against a scripted GitHub forge: `test_an_attempt_whose_push_runs_are_all_green_passes_and_airlock_starts_no_run`; `test_a_red_lint_run_fails_the_attempt_with_each_failed_jobs_name_workflow_step_and_log_tail`; `test_nothing_from_a_passed_or_skipped_job_or_another_commits_runs_reaches_the_worker`; `test_a_run_that_appears_inside_the_settling_time_is_waited_for_and_the_gate_is_not_green_before_it_ends`; `test_a_commit_with_no_runs_once_settled_stops_as_misconfigured_and_names_a_skip_marker`; `test_a_run_cancelled_skipped_needing_approval_or_failing_to_start_is_pipeline_unfinished` (parametrised); `test_a_run_github_no_longer_has_is_pipeline_unfinished`; `test_a_refused_login_or_permission_is_pipeline_unfinished_never_red`; `test_a_wait_longer_than_pipeline_minutes_is_pipeline_unfinished`; `test_resume_reads_the_recorded_runs_again_and_takes_a_re_run_jobs_new_conclusion`; `test_the_pipeline_stage_runs_nothing_unless_filter_passed_in_the_same_iteration` (GitHub case added).

### Task 5: deliver, hand back, the run end, end to end

**Files:** `stages/deliver.py`, `stages/hand_back.py`, `notify.py`/`view.py` only if they need the list, `test_engine_runner.py` or `test_stages_host.py`.

- `deliver` under `gate` writes one `Pipeline: <address>` line per run, each checked with `pipeline_address`. A GitLab gate output (one `url`) still gives one line.
- `hand_back`'s `The last pipeline failed: <address>.` names each red run on GitHub.
- An end-to-end runner test on a GitHub lane with `gh` and the model faked: red on the first passing attempt, the next worker's prompt holds the job's line and tail and no marker from anywhere else, then green and delivered with its `Pipeline:` lines.

Tests first: `test_a_github_gate_delivery_has_one_pipeline_line_per_run`; `test_a_handed_back_github_run_names_each_red_run`; `test_a_github_gate_lane_is_red_then_green_end_to_end_with_gh_faked`.

### Task 6: docs

`docs/interfaces.md` (the setting on GitHub, the login's permission, the settling time, what crosses), `docs/how-it-works.md`, `docs/your-project.md` (a `gate` repository should run `pull_request` jobs on push too; a skip marker stops the run), `docs/clean-room.md` (the new source), `docs/architecture.md`. Every "proven" names a test. Then `check_generic`, `check_docs`, the default suite, and `docs/project-contract.md` regenerated if `contract.py` is touched.

### Task 7: fresh review, then the pull request

One fresh reviewer reads the branch against the note and this plan, with no summary from the builder. Findings fixed on the branch. Then Andy is asked before the pull request is opened on `floyda/airlock`.

### Task 8: for real on airlock-toy (only with Andy's go-ahead at that point)

As the note's "For real" section: a person adds `.github/workflows/gate.yml` to the toy's `main` (`on: push` for `ticket/**`, one `lint` job running `ruff check --select D`), Actions is turned on, a lane with `pipelines: gate` is added in `examples/toy`, and a `real` test beside `test_real_toy.py` is run once. It spends money and opens a pull request, which it closes again. Where it runs (cloud or Andy's Mac) is asked at that point.

## Not in this build

Check runs from other apps, annotations, check summaries, artifacts, refusing a skip-CI commit at `collect`, and a lane setting for the settling times. Each would be its own note.
