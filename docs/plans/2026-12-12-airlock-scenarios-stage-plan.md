# airlock: hidden tests written when a chunk is agreed, build plan

**Spec:** `docs/specs/2026-12-12-airlock-scenarios-from-answers-design.md` (in this repository), merged by Andy in airlock-lab PR #16, 12 December 2026, with the rule change agreed ("a step to having an end to end factory"). The note is the brief. This plan adds nothing to what crosses. Where it fills a gap the note leaves, it says so under **Choices this plan makes**.

**Goal:** an agreement lane with `agree.scenarios` set ends, after `compare` agrees a chunk, with a `scenarios` stage that writes one hidden-test scenario for each case from the owner's template, on the host, with no model. Each scenario records the spec it came from, and `check`, `run` and `resume` refuse hidden tests built from two specs.

## How it is run

- **Where:** in the cloud, on branch `claude/project-thread-skeeoi` of `floyda/airlock`, from `origin/main` (`d596fd0`). This plan is on the same branch name in airlock-lab. Nothing here needs Andy's Mac: no sandbox, meter, model or Docker image.
- **Native:** one session builds task by task, tests first. One fresh reviewer reads the finished branch against the note and this plan. Findings are fixed before Andy is asked about the pull request.
- **Commits:** `user.email` `2824846+floyda@users.noreply.github.com`; at least one commit per task. Test names are sentences; British spelling.
- **No credential anywhere.** No test marked `sandbox`, `meter`, `real`, `docker` or `browser` is run.
- **Cloud git quirk:** the PATH shim that drops `--no-lazy-fetch` is used for the engine tests, and failures are compared with `main`'s own.
- **airlock PR 26** (fuller agreement live view) is open and touches the viewer. If it merges first, this branch is rebased onto it before review.

## Choices this plan makes

1. **The folder is checked with the harness's own loader, on the host, without running generators.** The note says the stage checks the hidden-tests folder "as `airlock-harness validate` does". Today the engine never imports the harness; it runs only inside a test sandbox. `validate` also runs the project's generators, which are programs. The plan has the engine import `airlock_harness.loader` (it reads YAML and runs nothing) and call its `load`, which checks the manifest and every scenario file exactly as `validate` does. Generators are not run on the host; they still run, and are checked, in the test sandbox of every ticket run. `docs/architecture.md` says so in place of "neither imports the harness".
2. **One more form of hole, for the toy.** The note's holes put a JSON value in whole. The toy hands its fake rates command its behaviour through environment variables, and those are text. So a hole may say `as: text`: the value is put in as its JSON text, still whole, never spliced into other text. The toy's twin gains one variable, `TWIN_REPLY` (`{"stdout": ..., "exit": ...}` for any pair), so a case's `rates_command` can be handed over as it is.
3. **A failed stage puts the folder back.** On any failure (a rule that does not hold, a member missing, a stray file, a folder that does not validate), the chunk's files are left exactly as they were before the stage began, so a ticket lane is never left with half a chunk. The agreed answers stay, as the note says. The run fails as `scenarios_invalid`, a fault with the response `fail`; agreeing the chunk again reruns its readers (an agreement run is not resumed today, and this plan does not change that).

## Risks the tests pin

1. **A case's text changing a scenario's shape.** A case whose strings look like YAML, a placeholder (`{chunk}`), an anchor or a hole changes nothing but its own value.
2. **Writing what it should not.** Only `scenarios/answers--<chunk>--*.yaml` with the fixed first line is ever removed or written. A hand-written scenario, a generator, any other file, any other chunk's: untouched, by bytes.
3. **Hidden tests from two specs judging a build.** `check`, a ticket lane's `run` and `resume`, and a joint lane's `run` refuse as `lane_file`.
4. **Something reaching the ledger, the dashboard, the replay or a receiver.** Counts only: written and removed. No case id, case, answer or scenario. A failing case is named only in the run's folder (`scenarios-problems.txt`).
5. **Other lanes changing.** A lane without `scenarios` keeps its graph and its graph hash; every agreement test passes unchanged.

## Tasks

### Task 1: the template and the writer

**Files:** new `engine/src/airlock_engine/scenarios.py`; `engine/tests/test_scenarios.py`.

- `load_template(path) -> Template`: YAML, read with the harness's loader rules (no repeated keys, no anchors or tags), at most 256 KB. Shape: `id` (text with `{chunk}` and `{stem}` only), `criteria` (a list, or `{from: case, member, map}`), `rules` (each `when` and `steps`). A hole is a mapping of exactly `from`, `member` and optionally `as: text`. Problems in fixed words.
- `render(template, chunk, case_id, case, answer) -> dict`: the first rule whose `when` the answer holds (`json_has`'s rule); holes filled whole; criteria looked up. Raises `TemplateError` with a fixed reason and the case id kept apart.
- `write_chunk(holdouts, chunk, run_id, spec, rendered) -> (written, removed)`: refuses a stray `answers--<chunk>--*.yaml` without the fixed first line before touching anything; removes the stage's own files for the chunk; writes each with the fixed first line, then YAML with sorted keys, no anchors, block style. Keeps the removed bytes so `restore` can put them back.
- `spec_of(path) -> str | None`: the spec named on a written scenario's first line.

Tests first: `test_each_agreed_answer_gives_one_scenario_by_the_first_rule_its_answer_holds`; `test_a_hole_puts_the_members_json_value_in_whole`; `test_a_case_whose_text_looks_like_yaml_a_placeholder_or_a_hole_changes_nothing_else`; `test_a_text_hole_puts_the_value_in_as_its_json_text`; `test_a_case_with_no_rule_that_holds_a_member_missing_or_a_clause_not_in_the_map_is_refused`; `test_a_template_with_a_placeholder_outside_id_or_an_unknown_hole_is_refused`; `test_agreeing_a_chunk_again_replaces_its_scenarios_and_touches_no_other_chunks`; `test_a_file_named_like_the_stages_without_its_fixed_first_line_stops_it_and_nothing_is_removed`; `test_a_scenario_written_by_hand_or_by_a_generator_is_never_touched`; `test_the_same_inputs_give_the_same_bytes`; `test_each_scenario_names_its_chunk_run_and_spec_on_its_first_line`.

### Task 2: the lane setting and `check`

**Files:** `lanes.py`, `checks.py`, `templates/lanes.yaml`; `engine/tests/test_agreement_lanes.py`, `test_agreement_checks.py`.

- `Agree.scenarios: Scenarios | None`, with `template: Path` and `holdouts: Path`, resolved beside the lane file as the other paths are.
- `lanes.problems`: the template is a file, the holdouts folder has an `airlock.yaml`.
- `checks._agreement_problems`: the template is held to the cases' rule (not inside, nor holding, hidden tests, tickets, run records, a spec, or a checkout of a lane's repository), and must load. The holdouts folder may not be inside, or hold, a spec, the cases or the answers.
- The mixed-spec rule, in `checks.problems` for every hidden-tests folder a lane names (ticket, joint, and an agreement lane's `scenarios.holdouts`): refused when its written scenarios name more than one spec, naming the chunks; for an agreement lane, also when they name a spec other than its spec folder as it is now (the commit when the folder is clean at a commit, else its hash), naming the chunks to agree again. A ticket lane is held to the same "as it is now" against its own spec folder.

Tests first: `test_a_lane_with_scenarios_takes_a_template_and_a_hidden_tests_folder`; `test_a_template_among_hidden_tests_tickets_run_records_or_a_spec_is_refused`; `test_a_scenarios_folder_inside_the_spec_cases_or_answers_is_refused`; `test_check_refuses_hidden_tests_whose_written_scenarios_name_two_specs_naming_the_chunks`; `test_check_refuses_an_agreement_lane_whose_scenarios_name_a_spec_that_has_since_changed`; `test_a_lane_with_no_scenarios_setting_keeps_its_graph_hash`.

### Task 3: the stage

**Files:** new `engine/src/airlock_engine/stages/write_scenarios.py`; `agreement.py`, `faults.py`, `specs.py` if needed; `engine/tests/test_agreement_scenarios.py`.

- With `scenarios` set, the graph's converged branch is `[StageNode("scenarios")]`; without it, the graph is unchanged.
- The stage reads `agreed.json` from compare's output, each case of the chunk from the cases folder (checking its bytes still hash to the run's `chunk_hash`), renders, writes, then calls the harness loader on the folder. Signal `written`; output `{"written": n, "removed": m}`.
- Any problem: the folder is put back, the problems go to `scenarios-problems.txt` in the run's folder, and `Fault("scenarios_invalid", fixed words)` fails the run. The ledger holds no case id.

Tests first, with the existing fake readers: `test_an_agreed_chunk_ends_with_its_scenarios_written`; `test_a_chunk_handed_back_writes_no_scenarios`; `test_a_lane_without_scenarios_ends_at_compare_as_before`; `test_a_folder_that_does_not_validate_after_writing_fails_the_run_as_scenarios_invalid_and_is_put_back`; `test_the_agreed_answers_stay_when_the_stage_fails`; `test_a_failing_case_is_named_only_in_the_runs_folder`; `test_the_ledger_of_a_run_with_scenarios_holds_no_case_id_input_answer_or_scenario`; `test_the_stage_starts_no_sandbox_and_asks_no_model`.

### Task 4: `run` and `resume` refuse mixed specs

**Files:** `control.py`, `joint.py` if needed; `engine/tests/test_control.py`, `test_joint.py`.

- `run` already refuses on `checks.problems`, so Task 2 covers it; `resume` of a ticket or joint run asks the same question of its hidden tests before carrying on, as `lane_file`.

Tests first: `test_a_ticket_lane_whose_hidden_tests_name_two_specs_refuses_to_start`; `test_resuming_a_ticket_run_whose_hidden_tests_now_name_two_specs_is_refused`; `test_a_joint_lane_whose_hidden_tests_name_two_specs_refuses_to_start`.

### Task 5: the dashboard and the replay

**Files:** `view.py`, `viewer/index.html`; `engine/tests/test_view_agreement.py`, `test_export_agreement.py`, `test_viewer_page.py`.

- `EXPORT_FIELDS["stage_finished"]` gains `written` and `removed`; `view.py` fills them for the `scenarios` stage only, as whole numbers.
- The page shows the stage like `compare`: its name and "12 written, 12 removed". Nothing else.

Tests first: `test_the_scenarios_stages_counts_reach_the_dashboard_and_the_replay`; `test_no_scenario_case_or_answer_reaches_an_export_of_a_run_with_scenarios`; the page test that the counts are shown.

### Task 6: the toy and the docs

**Files:** `examples/toy/agree/scenarios.yaml`, `examples/toy/holdouts/twins/rates` (`TWIN_REPLY`), `examples/toy/lanes.yaml` (the setting on `agree-tests`, commented out), a test under `examples/toy/tests/`; `docs/interfaces.md`, `docs/your-project.md`, `docs/clean-room.md`, `docs/architecture.md`, `docs/decisions.md`; `docs/project-contract.md` if `contract.py` changes.

- The toy test writes, by hand, the toy chunk's agreed answers as the spec gives them, runs the stage into a copy of the toy's hidden tests, then runs `airlock-harness run` on the good build and `airlock-harness stubs`: every written scenario passes on the good build, and each stub fails at least one.
- Docs: the setting, the stage, the template and its holes (`interfaces.md`); the step after agreement and the one sentence the note changes (`your-project.md`); a clean-room row naming its tests; the harness import (`architecture.md`); the decision (`decisions.md`).

Tests first: `test_the_toys_scenarios_from_its_answers_pass_on_the_good_build_and_fail_every_stub`. Then the default suite, `check_generic`, `check_docs`.

## Done when

The default suite passes as on `main` (with the cloud shim), `check_generic` and `check_docs` are clean, the reviewer's findings are fixed, and the pull request is open for Andy. Then the thread "Plan an end-to-end demo of the new features" is told, once it is merged.
