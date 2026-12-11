# Run notifications for airlock: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development, if Andy picks it) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a lane file can name a `notify` command, and airlock hands it one fixed JSON object for each run started, each attempt, each run ended and each run refused, and never lets the receiver change a run (floyda/airlock issue #9).

**Architecture:** One new module decides every field that leaves the host (`view.py`); one runs the receiver (`notify.py`). The runner records a fixed `code` on `graph_result`, the two pull request stages record `draft`, and every `CannotStart` carries a code. A `Notifier` hangs off the run's `Context`: each event is sent only after `Context.event` has written it to the ledger. Refusals are sent by `control` from the refusal's code, never its words.

**Tech stack:** Python 3.14, `uv`, pytest, the standard library's `subprocess`. No new dependency.

**Spec:** `docs/specs/2026-12-11-airlock-run-notifications-design.md` (in this repository). Approved by Andy by merging airlock-lab PR #3, 11 December 2026.

## Global constraints

- **Nothing crosses to a worker.** `crossing.py` and `stages/filter.py` are not touched.
- **Nothing but `view.py`'s fields leaves the host.** No scorecard content (scenario ids, inputs, outputs), no build log, no fault detail, no worker output or summary, no ticket body, spec or feedback text. The title is cut to 120 characters, control characters out.
- **The receiver never changes a run.** No shell; working folder the lane file's folder; environment `PATH`, `HOME`, `LANG`, `TZ` only; JSON on standard input, then closed; output discarded; at most 10 seconds, then the whole process group is killed. A failure is a `notify_failed` event, never an exception out of the runner.
- **The host never runs what a worker wrote.** `check`, `run` and `resume` refuse a receiver inside, or linked into, the lane file's `.airlock` folder, a spec folder, hidden tests, a tickets folder or a credential file's folder (`lanes.inside`).
- **airlock stays generic.** `uv run python tools/check_generic.py` and `uv run python tools/check_docs.py` are clean before every commit.
- **Tests first** for every behaviour, named as sentences. Every claim in the design's "Tests" list is a test (the self-review maps them).
- **Suites:** `uv run pytest -q harness images tools`, then `uv run pytest -q engine` in the foreground with output to a file. No test marked `sandbox`, `meter`, `real` or `docker` is run, no `airlock run` against a real lane, no model is called. Every new test uses the local forge and the fake sandboxes (`engine_helpers.FakeSandboxes`).
- **Commits:** branch `claude/project-thread-bb24kj` in `airlock/`; `user.email` `2824846+floyda@users.noreply.github.com`; one commit per task at least. Match the surrounding style: long plain test names, one-line docstrings, British spelling.
- **No credential anywhere.** Never read `~/.config/airlock/` or a lane's credential file. A receiver's environment is built from a fixed list, never from `os.environ` whole.
- **The harness's `__version__` is not bumped** (it changes the harness hash). The engine's version is left to the release.

## Review focus

1. **A detail leaking through the reason.** A fault whose detail holds a path, a figure or scorecard text; a stage output `reason` with a worker's words; a `fail` node. Only `code`, `stage`, `signal` and the lane file's own `fail` reason are sent. Pinned by the marker test in Task 3 and the reason tests in Task 1.
2. **A receiver that holds the run.** One that never reads standard input, writes megabytes, forks a child that keeps the process group alive, or ignores SIGTERM. Task 3 kills the process group with SIGKILL at 10 seconds and has tests for a hang, a child that never ends, and a receiver that never reads its input.
3. **A refusal that is sent with its words, or not sent at all.** A refusal in a path not yet given a code, a lane file that does not parse, a receiver that `check` refuses. Task 4 has the AST test over `control.py` and `joint.py`, and a test that a refusal's words (with a marker in a path) never reach the receiver.
4. **A receiver path that slips past `inside`.** A relative path with `..`, a link to a program inside `.airlock`, a bare name found on `PATH` inside a spec folder, a program that does not exist yet. Task 2 tests each.
5. **Sending before the ledger has the event, or sending twice in one process.** `notify_failed` must not itself be sent; a `graph_result` written by a crash path must not send twice. Task 3 tests the ordering (the receiver reads the ledger and finds the event's `seq`) and that `notify_failed` sends nothing.

---

### Task 1: The fixed fields, the reason code and whether a pull request is a draft (1 day)

**Files:** create `engine/src/airlock_engine/view.py`; modify `runner.py`, `stages/deliver.py`, `stages/hand_back.py`; tests in new `engine/tests/test_view.py`, and `test_engine_runner.py`, `test_stages_host.py`.

**Interfaces (produces):**
- `view.SCHEMA = 1`; `view.KINDS = ("run_started", "attempt", "run_ended", "run_refused")`.
- `view.FIELDS: dict[str, frozenset[str]]`: every key a notification of each kind may hold (common fields plus its own). A test asserts each builder's keys equal this set exactly.
- `view.plain_title(text: str | None) -> str | None`: control characters (category `C*`) out, runs of whitespace made one space, cut to 120 characters.
- `view.reason_code(body: dict) -> dict`: from a `graph_result` body, `{"reason": code}` plus `stage` and `signal` when the code is `stage_signal`. A body with no `code` (an older ledger) gives `"other"`.
- `view.started(run: RunFacts, event: Event) -> dict`, `view.attempt(run: RunFacts, event: Event) -> dict | None` (None for a `stage_finished` that is not an attempt), `view.ended(run: RunFacts, event: Event, events: list[Event]) -> dict`, `view.refused(command: str, code: str, *, lane, run_id, ticket, title, held_by, problems) -> dict`, `view.sample(kind: str, lane: str) -> dict`.
- `@dataclass(frozen=True) class view.RunFacts: run_id: str; ticket: str; lane: str; title: str | None` (title None on a joint lane, which has no ticket).
- `graph_result` body gains `code`, and `stage` and `signal` when `code == "stage_signal"`. `reason` stays as it is, for the terminal.
- `deliver`'s and `hand_back`'s `stage_finished` output gains `draft: bool` (the state airlock asked the forge for).

**Rules for the code (from the design):**
- `code` is `""` on a pass; the fault's kind when a fault stopped or failed the run (a kind in `faults.RESPONSES`, else `"other"`); `"stage_signal"` when `_routed` stopped the run on a stage's signal; `"graph"` when a `fail` node ended it, with that node's declared reason as `reason` in the notification (the lane file's own words).
- `_Stop` and `_Failed` carry `code` (and `stage`, `signal`) set where they are raised, never parsed out of their text.
- `attempt` is sent for `filter`'s `stage_finished` with a signal (`outcome: "tested"`, with `criteria_met`, `criteria_total`, `failing_all` counted from the filter output's `verdicts`), for a `build_failed` from `validate` (a ticket lane builds there) or `assemble` (a joint lane), `outcome: "build_failed"`, and for `collect`'s `no_commit`, `outcome: "no_commit"`. Reading: the design names `assemble`; on a ticket lane the build fails at `validate`, so both are covered. A `verdict` on a joint lane is not an attempt in this design.
- `run_ended`: `result`, the reason code, `pull_request` from the latest `deliver` or `hand_back` output with a `url` (`{"url", "draft"}`, `draft` null when an older record lacks it) or null, `pipeline` the latest `pipeline` event's `url` when the forge's `pipeline_address` accepts it, else null; `iterations`, `rounds`, `wall_s`, `cost_usd` from `summary.summarise`.

- [ ] **Step 1: Write the failing tests.** In `test_view.py`: `test_each_kind_of_notification_holds_exactly_its_named_fields`; `test_a_title_is_cut_to_120_characters_and_loses_its_control_characters`; `test_a_run_ended_by_a_fault_gives_its_kind_and_never_its_detail` (a `graph_result` whose `reason` is `"over_budget: /Users/x/secret 3.14"` gives `reason == "over_budget"` and no other value containing `secret`); `test_a_run_stopped_on_a_stage_signal_gives_the_stage_and_signal_and_not_the_stage_reason`; `test_a_run_ended_by_a_fail_node_gives_the_lane_files_reason`; `test_an_older_graph_result_with_no_code_is_sent_as_other`; `test_an_attempt_counts_criteria_met_from_the_filter_output_and_nothing_else`. In `test_engine_runner.py`: `test_graph_result_records_a_fixed_code_for_a_pass_a_fault_a_stage_signal_and_a_fail_node`. In `test_stages_host.py`: `test_a_delivered_pull_request_is_recorded_as_not_a_draft`, `test_a_handed_back_pull_request_is_recorded_as_a_draft`, `test_a_handed_back_pull_request_that_stays_ready_is_recorded_as_not_a_draft`.
- [ ] **Step 2: Run them and see each fail for the right reason** (`uv run pytest -q engine/tests/test_view.py engine/tests/test_engine_runner.py engine/tests/test_stages_host.py`).
- [ ] **Step 3: Write `view.py`, the `code` on `_Stop`/`_Failed`/`graph_result`, and `draft` in the two stages.**
- [ ] **Step 4: Run the three files, then the engine suite; all pass.**
- [ ] **Step 5: Commit** ("view.py: the fixed fields a notification may hold; graph_result records a reason code; a pull request records whether it is a draft").

### Task 2: `notify` in the lane file, and `check` refusing a receiver a worker could have written (0.5 day)

**Files:** modify `lanes.py` (`_File`, `Config`, `problems`), `templates/lanes.yaml` only if it lists top-level settings (a commented example, no live receiver); tests in `test_lanes.py`, `test_checks.py`.

**Interfaces (produces):**
- `class lanes.Notify(_Strict): command: tuple[str, ...]` (at least one item, the first not empty); `events: tuple[Literal[*view.KINDS], ...] = view.KINDS` (no repeats).
- `Config.notify: Notify | None`.
- `lanes.receiver(config: Config) -> Path | None`: the program resolved. With a `/` and not absolute, from `config.dir`; absolute as given; a bare name by `shutil.which`. None when not found.
- `lanes.notify_problems(config: Config) -> list[str]`, called from `lanes.problems`: the program not found; or `inside` any of `config.dir / ".airlock"`, any lane's `spec`, any lane's or joint lane's `holdouts`, any lane's `tickets`, any credential file's folder. Asked of the resolved path, so a link into one of them is caught. `check` never runs the command.
- `graph_hash` and `joint_hash` do not change: `notify` is outside `raw["lanes"]`.

- [ ] **Step 1: Write the failing tests.** `test_a_lane_file_may_name_a_receiver_and_its_events_default_to_all_four`; `test_a_receiver_with_no_program_or_an_unknown_event_is_refused_by_the_lane_file`; `test_a_relative_receiver_is_found_from_the_lane_files_folder_and_a_bare_name_on_path`; `test_check_refuses_a_receiver_in_the_airlock_folder_a_spec_folder_hidden_tests_a_tickets_folder_or_a_credentials_folder` (parametrised, five cases); `test_check_refuses_a_receiver_linked_into_any_of_those_folders` (parametrised); `test_check_refuses_a_receiver_whose_program_is_not_found`; `test_check_never_runs_the_receiver` (the receiver writes a file if run; it is not there after `check`); `test_naming_a_receiver_does_not_change_a_lanes_graph_hash`.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `test_lanes.py`, `test_checks.py`, then the engine suite.**
- [ ] **Step 5: Commit** ("lanes: a lane file may name a notify receiver; check refuses one a worker could have written").

### Task 3: Running the receiver, and the four sending points (1 day)

**Files:** create `engine/src/airlock_engine/notify.py`; modify `context.py` (`Context.event`, a `notifier` attribute), `control.py` (`_context`), `joint.py`; tests in new `engine/tests/test_notify.py` and `test_control.py`.

**Interfaces:**
- Consumes: `view.started/attempt/ended`, `view.RunFacts`, `lanes.receiver`, `lanes.notify_problems`, `Config.notify`.
- Produces: `@dataclass(frozen=True) class notify.Sent: exit_status: int | None; timed_out: bool; started: bool`. `notify.send(config: lanes.Config, payload: dict, *, limit_s: float = 10.0) -> Sent`: runs the receiver with `subprocess.Popen(argv, cwd=config.dir, env=notify.environment(), stdin=PIPE, stdout=DEVNULL, stderr=DEVNULL, start_new_session=True)`, `communicate(json bytes, timeout=limit_s)`; on timeout `os.killpg(pid, SIGKILL)` and a reap; an `OSError` at start gives `started=False`. Never raises. `notify.environment() -> dict[str, str]`: only `PATH`, `HOME`, `LANG`, `TZ`, each only when set.
- `class notify.Notifier`: built by `control._context` and `joint.start` when `config.notify` is set, with the config, `RunFacts` and the events wanted. `Notifier.after(ctx: Context, seq: int, kind: str, body: dict) -> None`: reads the event back from the ledger (for `at`), builds the payload with `view`, sends it, and on any failure adds `notify_failed` with `ledger.add` directly (`{"kind": <notification kind>, "exit_status": n}` or `{"kind", "timed_out": true}` or `{"kind", "started": false}`). Never raises. `notify_failed` and every other kind that is not a sending point send nothing.
- `Context.notifier: Notifier | None = None`; `Context.event` calls `self.notifier.after(self, seq, kind, body)` after `ledger.add` returns.

- [ ] **Step 1: Write the failing tests.** A test receiver is a small script written into `tmp_path / "receivers"`, beside the project, that appends its standard input to a file. In `test_notify.py`: `test_a_receiver_is_given_one_json_object_on_standard_input_then_end_of_file`; `test_a_receiver_is_given_no_credential_in_its_environment` (the test sets `ANTHROPIC_API_KEY`, `GH_TOKEN` and `CLAUDE_CODE_OAUTH_TOKEN` in the engine's environment; the receiver writes its own `env` out; only the four names are there); `test_a_receiver_runs_in_the_lane_files_folder`; `test_a_receiver_that_hangs_is_ended_at_its_limit` and `test_a_receiver_that_starts_a_child_that_never_ends_does_not_hold_the_run_past_its_limit` (both with `limit_s=1` for speed, and one at the real 10 s marked by its own name as the slow one); `test_a_receiver_that_never_reads_its_input_does_not_hold_the_run`; `test_a_receiver_that_cannot_start_is_reported_not_raised`. In `test_control.py`: `test_a_run_sends_run_started_attempts_and_run_ended_in_ledger_order_each_after_its_event_is_written` (the receiver opens the ledger read-only and records whether its `seq` is there); `test_a_receiver_that_exits_non_zero_hangs_or_cannot_start_adds_notify_failed_and_the_run_ends_as_it_would_have` (parametrised); `test_notify_failed_is_not_itself_sent`; `test_a_notification_holds_no_scorecard_build_log_fault_detail_or_worker_summary` (a run whose scorecard, build log, harness log, fault detail, worker summary and ticket body hold a marker string sends no marker in any payload); `test_a_resumed_run_sends_run_started_again_with_the_same_run_id_and_a_later_seq`; `test_a_run_with_events_listed_sends_only_those`; `test_a_handed_back_pull_request_that_stays_ready_is_sent_as_not_a_draft`; `test_run_refuses_a_receiver_moved_into_the_airlock_folder_after_check` (the run does not start, and nothing is sent); `test_a_joint_lanes_run_sends_its_events_with_no_title`.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement `notify.py`, the `Context` hook and its wiring in `control._context` and `joint.start`.** `run` and `resume` already call `checks.problems` through `_checked`; Task 2 put the receiver check into `lanes.problems`, so a receiver moved after `check` stops the start there. Reading of the design: it calls this a `misconfigured` fault, but no run exists yet to record a fault in, so it is a refusal with code `lane_file`, and nothing is sent since the receiver is refused. This is said in the docs.
- [ ] **Step 4: Run `test_notify.py`, `test_control.py`, then the engine suite.**
- [ ] **Step 5: Commit** ("notify: run the receiver after each event is written, never letting it change the run").

### Task 4: A code on every refusal, and `run_refused` (0.5 day)

**Files:** modify `control.py`, `joint.py` (if it raises), `cli.py` (message unchanged); tests in `test_control.py`, `test_feedback.py`, new `engine/tests/test_refusal_codes.py`.

**Interfaces:**
- Consumes: `view.refused`, `notify.send`, `lanes.load`, `lanes.notify_problems`.
- Produces: `control.REFUSALS: frozenset[str]` = the design's list (`meter_down`, `meter_unreadable`, `meter_unclear`, `daily_limit`, `meter_stopped_run`, `lane_held`, `no_ticket_waiting`, `no_such_ticket`, `no_such_lane`, `no_such_run`, `lane_file`, `run_ended`, `run_still_going`, `joint_lane`, `feedback_missing`, `feedback_unreadable`, `other`). `CannotStart(code: str, problems: list[str], *, held_by: str | None = None)`: an unknown code raises `ValueError`. `CannotStart.ticket` and `.run_id` may be set by `control` as they become known.
- The codes where each is raised today: `_ticket_file` → `no_such_ticket` / `no_ticket_waiting`; `_checked` and `resume`'s `LaneError` → `lane_file` (`problems` in the notification is `len(exc.problems)`); `_meter_ready` → its five meter codes in order; `_lane` → `no_such_lane`; `_rounds` → `feedback_missing`; a joint lane named with a ticket, resumed or given feedback → `joint_lane`; `_awaiting_review` → `lane_held` with `held_by` the first run that holds the lane (it returns `(run_id, line)` pairs now), or `other` when the forge could not be asked; `resume` of a run that has ended → `run_ended`; no such run → `no_such_run`; `_given` → `feedback_unreadable`; `feedback`'s `Busy` and `_carried_on`'s "has not ended" → `run_still_going`; the rest of `_carried_on` (cost limit spent, no pull request, no clone, pull request not open, commits airlock did not make) → `other`.
- `control._refused(config_path: Path, command: str, exc: CannotStart, *, lane: str | None) -> None`: loads the lane file; if it does not parse, `notify` is not set, `run_refused` is not among its events, or `lanes.notify_problems` finds anything, sends nothing. Otherwise sends `view.refused(...)`; a failure is one line on standard error (`notify: <kind>: exit status N` / `timed out` / `could not start`), never the refusal's own words. `start`, `resume` and `feedback` each catch `CannotStart`, call `_refused`, and raise it again: the terminal shows what it shows today and the exit status is unchanged.

- [ ] **Step 1: Write the failing tests.** In `test_refusal_codes.py`: `test_every_cannot_start_in_control_and_joint_carries_a_code_from_the_list` (walks the AST of both modules: every `CannotStart(...)` call's first argument is a string literal in `REFUSALS`); `test_a_cannot_start_with_an_unknown_code_cannot_be_made`. In `test_control.py`: `test_a_run_the_meter_refuses_sends_run_refused_with_its_code` (parametrised over the five meter answers with `FakeMeter`); `test_a_lane_held_by_an_open_pull_request_sends_lane_held_naming_the_run_that_holds_it`; `test_a_refusals_own_words_are_never_sent` (a feedback file at a path holding a marker; the payload has no marker); `test_a_lane_file_that_cannot_be_parsed_sends_nothing_and_exits_as_today`; `test_a_refusal_with_a_receiver_check_refuses_sends_nothing`; `test_a_receiver_that_fails_on_a_refusal_says_so_in_one_line_and_the_exit_status_is_unchanged`; `test_no_ticket_waiting_no_such_ticket_no_such_lane_and_no_such_run_send_their_codes`. In `test_feedback.py`: `test_feedback_for_a_run_still_going_sends_run_still_going`; `test_resume_of_a_run_that_has_ended_sends_run_ended`.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.** Existing tests that assert `CannotStart(...).problems` keep passing: the words do not change.
- [ ] **Step 4: Run the three files, then the engine suite.**
- [ ] **Step 5: Commit** ("control: every refusal carries a fixed code and is sent as run_refused").

### Task 5: `airlock notify --test` (0.5 day)

**Files:** modify `cli.py`; tests in `test_cli.py`.

**Interfaces:** `airlock notify --test [--lanes FILE] --lane NAME [--kind KIND]`, `--kind` one of `view.KINDS`, default `run_ended`. Loads the lane file; refuses (exit 2, the usual `_fail`) when it has no `notify`, the lane is not there, or `lanes.notify_problems` finds anything. Sends `view.sample(kind, lane)` (`test: true`, `run_id: "test"`, every field a real one of that kind has) with `notify.send`; prints `exit status N`, `timed out` or `could not start`; exits 0 when the receiver exited 0, else 1. Never opens the ledger.

- [ ] **Step 1: Write the failing tests.** `test_notify_test_sends_one_event_with_every_field_and_writes_nothing_to_the_ledger` (parametrised over the four kinds; `.airlock/ledger.db` is not made, or is byte for byte the same when there was one); `test_notify_test_prints_the_receivers_exit_status_or_that_it_timed_out`; `test_notify_test_refuses_a_lane_file_with_no_receiver_or_a_refused_one`.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `test_cli.py`, then the engine suite.**
- [ ] **Step 5: Commit** ("cli: airlock notify --test sends one made-up event").

### Task 6: Docs, checks and the review (0.5 day)

**Files:** `docs/interfaces.md` (the lane file's `notify`; the notification's format, kind by kind; `notify_failed`; `graph_result.code`; `draft` on the two stages' output; `airlock notify --test`), a "Notifications" section in `docs/operating.md` (a receiver that queues and returns; at least once, ordered by `seq`; what is never sent; that a receiver kept in the product's own repository runs what was merged), `docs/architecture.md` (the two new modules), `README.md` only if it lists commands.

- [ ] **Step 1: Write the docs.** Each claim that something holds names its test.
- [ ] **Step 2: Run every check:** `uv run pytest -q harness images tools`, `uv run pytest -q engine` (to a file; read the tail), `uv run python tools/check_generic.py`, `uv run python tools/check_docs.py`, `pre-commit run --all-files` from the clone.
- [ ] **Step 3: Commit** ("docs: run notifications").
- [ ] **Step 4: One independent review** of the whole branch against the design and this plan's review focus, by a fresh reviewer that has not seen the work. Fix what it finds that holds up, tests first.
- [ ] **Step 5: Push the branch and open the pull request in floyda/airlock**, closing issue #9 on merge. It is not merged without Andy's OK.

## Self-review

**Spec coverage.** The lane file: Task 2. `view.py` and its fields: Task 1. The reason code and `graph_result.code`: Task 1. Refusals and their codes: Task 4. The pull request's `draft`: Task 1. Running the receiver (after the ledger, environment, 10 s, process group, `notify_failed`, at least once): Task 3. Never running what a worker wrote (`check`, and `run`/`resume` again): Tasks 2 and 3. `notify --test`: Task 5. Docs: Task 6.

**The design's tests, each mapped:** no scorecard content (Task 3, the marker test); reason code never detail (Task 1); a ready handed-back pull request not a draft (Tasks 1 and 3); non-zero, hang, cannot start adds `notify_failed` (Task 3); a child that never ends (Task 3); no credential in the environment (Task 3); `check` refuses the five folders and links into them (Task 2); `run` refuses a receiver moved after `check` (Task 3); resume sends `run_started` again with a later `seq` (Task 3); the meter's refusal sends its code (Task 4); every `CannotStart` has a code and no words are sent (Task 4); `lane_held` names the run (Task 4); an unparseable lane file sends nothing (Task 4); `notify --test` sends every field and writes nothing (Task 5).

**Readings of the design, said here so they can be overruled:** a build that fails on a ticket lane is `validate`'s, not `assemble`'s, so both count as `build_failed` attempts; a receiver refused at `run`/`resume` is a refusal (`lane_file`) rather than a `misconfigured` fault, since no run exists yet to record it in; `draft` records what airlock asked the forge for; refusals the design does not list (the cost limit spent before feedback, a pull request no longer open, and the like) are `other`; a joint lane's run has `title: null`.
