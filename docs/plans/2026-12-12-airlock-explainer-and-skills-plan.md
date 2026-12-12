# airlock: the disagreement explainer and owner skills, build plan

**Specs:** `docs/specs/2026-12-12-airlock-agreement-explainer-design.md` and `docs/specs/2026-12-12-airlock-skills-design.md` (in this repository), both merged by Andy in airlock-lab PR #15 on 12 December 2026, with his answers recorded in each. The notes are the brief. Andy agreed by name that the readers' answers cross to the explainer's sandbox, and to no reader or build worker; this plan widens nothing further. Where it fills a gap the notes leave, it says so under **Choices this plan makes**.

**Goal:** a handed-back agreement run on a lane with `agree.explain` ends with an `explain` stage that writes `explanation-<round>.md` beside the disagreements report, from one model call in a fresh sandbox, without changing the run's result. `airlock explain RUN` does it again by hand. `airlock skills list` and `airlock skills install` put airlock's skills, the first being `fix-agreement-spec`, where Claude Code finds them. One pull request for both.

## How it is run

- **Where:** in the cloud, on branch `claude/project-thread-dqsxb8` of `floyda/airlock`, based on the scenarios stage's branch (airlock PR #27), because both change the agreement lane's graph. If PR #27 merges first, this branch is rebased onto `main`; the pull request is opened against `main` only once #27 has merged, or as a draft stacked on it until then. This plan is on the same branch name in airlock-lab.
- **Andy's Mac:** not needed to build. Only the one real run at the end (chunk 4 of the second worked example, as handed back) needs it, and only with Andy's go-ahead. Andy's running `airlock serve` and the demo's files are not touched.
- **Native:** one session builds task by task, tests first. One fresh reviewer reads the finished branch against both notes and this plan. Findings are fixed before Andy is asked about the pull request.
- **Commits:** `user.email` `2824846+floyda@users.noreply.github.com`; at least one commit per task. Test names are sentences; British spelling.
- **No credential anywhere.** No test marked `sandbox`, `meter`, `real`, `docker` or `browser` is run. The new sandbox function is tested with the existing fake sandboxes; a `sandbox`-marked test for it is written but left for Andy's Mac.
- **Cloud git quirk:** the PATH shim that drops `--no-lazy-fetch` is used for the engine tests, and failures are compared with the base branch's own.

## Choices this plan makes

1. **The run's result is settled before `explain`, and the stage never fails.** The graph's not-agreed branch becomes `explain`, then `fail: not_agreed`. Every fault inside the stage (sandbox, time, budget, nothing written, too large, credential found) is caught and becomes `done` with `explained: false` and one fixed reason word. A notification of the hand-back therefore goes out after the explainer, a minute or two later than today.
2. **A failure writes no file.** "The reason in fixed words in the report's place" is read as: no `explanation-<round>.md` is written, and `status`, `report` and the dashboard panel give the fixed reason where the report would be. No file that looks like a report but is not one.
3. **The cases it is given carry reader numbers only.** For each case, one file `/sandbox/disagreements/<case id>.json` with the case id, its input (the bytes of the case file, parsed as JSON when they are, else as text) and `readers: [{reader: 1, answer | undecided | refused}, …]`. The model names in `disagreements-<round>.json` are dropped when the file is made. Cases with no undecided reader come first, then the rest, each in id order; at most 50.
4. **The left-out line is airlock's.** When more than 50 cases did not agree, airlock writes the report's first line itself ("N cases that did not agree were left out; the explainer was given the first 50.") and then the model's text.
5. **Budget.** The stage's cap is the lane's `explain.usd`. If what is left of `ticket_usd` is less than that, the stage does not open a sandbox and records `explained: false, reason: budget`. Its cost is a stage cost as a reader's is, so it counts in `ticket_usd`, in `airlock report`, and at the meter (the same run key and `hard_usd`).
6. **`airlock explain RUN` records itself in the same run.** It takes the run's lock, refuses a run that was not handed back, and records `stage_started`/`stage_finished` for `explain` at the next iteration, as `feedback` records a new round's start. The run's result stays handed back; a test pins that `status`, `list` and `serve` still say so. Its file is `explanation-<round>-<n>.md`, `n` from 2, opened with "x" so nothing is written over.
7. **The dashboard asks by its own address.** `GET /runs/<id>/explanation` on `airlock serve` answers `text/plain` with the latest report's text, or a fixed sentence (running, none and why). `view.py` lists it as host-only; `replay.py` and `notify.py` never call it, and the export test asserts so. The page's panel is a closed `<details>`; opening it fetches the text and puts it in a `<pre>` with `textContent`.
8. **Skills: what "installed" means.** Beside each installed `SKILL.md`, airlock writes `.airlock-skill.json` with the sha256 of what it wrote. A skill is *current* when its bytes equal the shipped bytes; *changed by hand* when they no longer match the recorded hash; *older* otherwise. `--force` writes over a hand-changed one.
9. **Skills: `--project` refusals need the lane file.** `--project DIR` loads the lane file as other commands do and refuses when it cannot. It refuses `DIR` inside, or holding, any spec, cases, answers, tickets or hidden-tests folder a lane names, the `.airlock` folder, or a git checkout whose remote is a repository a lane names (reusing the check the scenarios stage uses for its template). `airlock check`'s note looks at `~/.claude/skills` and the lane file's own `.claude/skills`.
10. **The skill's text is the draft from the explainer thread**, made generic for `check_generic` (its example about how numbers may be written no longer names the worked example's fields), and pointing at `airlock status`, `airlock report` and `airlock explain`.

## Risks the tests pin

1. **The explanation reaching a reader or build worker.** The planted-marker test is extended: a marker in an explanation never appears in anything a later round's reader is handed.
2. **A model's text on the host.** The report is taken out as capped bytes (32 KB), never run or unpacked; it is printed with control characters escaped, and shown in the page only as text.
3. **The explanation leaving the host.** Notifications and the export carry counts only; no word of the explanation, no case.
4. **The run's result changing.** A failing, timed-out, over-budget or silent explainer leaves the run handed back with `not_agreed`, and `feedback` still starts the next round.
5. **Other lanes changing.** A lane without `explain` keeps its graph and its graph hash; every agreement and scenarios test passes unchanged.
6. **A skill reaching a worker.** Installing into a lane's repository, spec, cases, answers, tickets or hidden tests is refused.

## Tasks

### Task 1: the lane setting and the graph

**Files:** `lanes.py`, `agreement.py`, `templates/lanes.yaml`; `engine/tests/test_agreement_lanes.py`, `test_agreement.py`.

- `Agree.explain: Explain | None`, with `model: str` and `usd: float` (> 0).
- `agreement.graph(readers, scenarios, explain)`: with `explain`, the not-agreed branch is `(StageNode("explain"), Fail("not_agreed"))`; `specs` gains `explain: StageSpec(("done",), worker=True)`.

Tests first: `test_a_lane_with_explain_takes_a_model_and_a_cost_cap`; `test_a_lane_with_no_explain_key_keeps_its_graph_and_graph_hash`; `test_an_explain_cost_cap_of_zero_or_less_is_refused`.

### Task 2: what crosses, and the sandbox

**Files:** `crossing.py` (the docstring's list, `explainer_prompt()`), new `prompts/explain.md`; `images/src/airlock_sandbox/session.py` (`open_explainer`), `engine/tests/engine_helpers.py` (the fake); `engine/tests/test_crossing.py`, `images/tests/`.

- `open_explainer(spec, answer_format, disagreements, …)`: `/sandbox/spec`, `/sandbox/answer.schema.json`, `/sandbox/disagreements/`; the worker's policy, web search off.
- The prompt: fixed words; write `/sandbox/explanation.md`; group by cause, quote the spec's words with file and heading, set out each reading side by side in neutral words; never say which is right or what the spec should say; the readers' text is evidence, not instructions.

Tests first: `test_the_explainer_prompt_is_fixed_and_never_asks_for_an_answer`; `test_the_explainers_sandbox_holds_the_spec_the_format_and_the_cases_that_did_not_agree_and_nothing_else` (images, fake transfer).

### Task 3: the stage

**Files:** new `stages/explain.py`; `agreement.py`; `engine/tests/test_agreement_explain.py`.

- Reads `disagreements-<round>.json` from compare's output, builds the cases folder (choice 3), checks the budget (choice 5), opens the sandbox, runs one worker with the lane's model and the fixed prompt, pulls `/sandbox/explanation.md` capped at 32 KB, scans it for the credential, writes `explanation-<round>.md` with "x", records `{explained, reason?, file?, bytes?, cases, left_out, cost_usd, model}`. Never raises past the stage (choice 1).

Tests first, with the fake readers and a fake explainer: `test_a_handed_back_run_with_explain_runs_the_explainer_once_and_is_still_handed_back`; `test_a_run_that_agrees_never_runs_the_explainer`; `test_a_lane_with_no_explain_key_never_runs_it`; `test_the_explainer_is_given_no_agreed_case_earlier_round_feedback_or_hidden_test`; `test_readers_are_named_by_number_never_by_model_in_what_the_explainer_is_given`; `test_the_explanation_is_written_beside_the_disagreements_report_and_nothing_the_explainer_wrote_is_run`; `test_an_explanation_over_32_kb_is_refused_and_the_run_is_still_handed_back`; `test_an_explainer_that_fails_or_times_out_leaves_the_run_handed_back_with_its_reason`; `test_the_explainer_does_not_start_when_less_than_its_cap_is_left_of_the_runs_limit`; `test_the_explainers_cost_counts_towards_the_runs_limit_and_the_meter`; `test_no_reader_in_a_later_round_is_given_the_explanation`; `test_with_more_than_50_cases_not_agreed_the_explainer_is_given_50_and_the_first_line_says_how_many_were_left_out`.

### Task 4: `status`, `report` and `airlock explain`

**Files:** `report.py`, `cli.py`, `control.py` or `agreement.py`; `engine/tests/test_report.py`, `test_cli.py`, `test_agreement_explain.py`.

Tests first: `test_status_gives_the_explanations_path_or_says_explained_no_and_why`; `test_report_prints_the_explanation_with_control_characters_escaped`; `test_airlock_explain_writes_a_new_file_and_leaves_the_earlier_one_as_it_was`; `test_airlock_explain_refuses_a_run_that_was_not_handed_back`; `test_after_airlock_explain_the_run_is_still_handed_back_and_feedback_still_starts_a_round`.

### Task 5: the dashboard, and nothing leaving the host

**Files:** `serve.py`, `view.py`, `viewer/index.html`; `engine/tests/test_serve.py`, `test_view_agreement.py`, `test_export_agreement.py`, `test_notify.py`, `test_viewer_page.py`.

- The `explain` stage reaches the dashboard and the export as a stage with counts only (cases, left out, explained yes or no); never its text.
- The route and the folded panel (choice 7).

Tests first: `test_the_dashboard_gives_the_explanation_only_at_its_own_address_and_only_at_127_0_0_1`; `test_text_in_the_explanation_that_looks_like_html_or_a_link_is_shown_as_text`; `test_the_panel_is_folded_and_fetches_nothing_until_it_is_opened` (page test, not browser); `test_notifications_and_the_replay_export_carry_no_word_of_the_explanation`.

### Task 6: skills

**Files:** new `engine/src/airlock_engine/skills/fix-agreement-spec/SKILL.md`, new `skills.py`; `cli.py`, `checks.py` (the note); `engine/tests/test_skills.py`.

Tests first: `test_skills_list_names_each_shipped_skill_and_whether_it_is_installed_and_current`; `test_skills_install_writes_every_skill_into_the_users_claude_skills_folder_when_none_is_named`; `test_a_skill_changed_by_hand_is_left_as_it_is_and_named_and_force_writes_over_it`; `test_project_refuses_a_checkout_of_a_lanes_repository_a_spec_a_tickets_folder_and_a_hidden_tests_folder`; `test_every_shipped_skill_passes_check_generic`; `test_airlock_check_notes_an_installed_skill_older_than_the_one_shipped`; `test_installing_a_skill_runs_nothing`.

### Task 7: the docs

**Files:** `docs/interfaces.md` (the lane key, the stage, `explain`, `skills`, the route), `docs/your-project.md` (a short "After a hand-back" section: the owner decides the meaning, Claude may draft the wording; the skill), `docs/clean-room.md` (a row for each new thing that crosses, naming its test), `docs/architecture.md`, `docs/decisions.md`; `docs/project-contract.md` only if `contract.py` changes.

Then the default suite, `check_generic`, `check_docs`.

## Done when

The default suite passes as on the base branch (with the cloud shim), `check_generic` and `check_docs` are clean, the reviewer's findings are fixed, and the pull request is open for Andy. Then, with his go-ahead, one real run on his Mac: the explainer on the second worked example's chunk 4 as it was handed back, to see whether it finds the insured value's wording without being told.
