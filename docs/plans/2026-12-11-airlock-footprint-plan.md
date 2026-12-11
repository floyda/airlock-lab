# No tool footprint in the product: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** one optional lane key, `footprint`, with which airlock leaves no sign of itself in the product's repository, branches, commits or pull requests (floyda/airlock issue #14). With the key unset, nothing changes.

**Architecture:** a `Footprint` model on `Lane`; host-side image definitions and a configurable base argument (`airlock_sandbox.layers`, `lane_images`, `cli images`); a branch template used by `prepare` and the waiting rule; a plain-words check in `collect` with one new crossing entry; a neutral contract and one fixed brief sentence; a plain body and `Draft:` title in `deliver` and `hand_back`; `init --no-contract`.

**Tech stack:** Python 3.14, `uv`, pytest. No new dependency.

**Spec:** `docs/specs/2026-12-11-airlock-footprint-design.md` (in this repository). Approved by Andy by merging airlock-lab PR #8, 11 December 2026. All five parts are built, in one pull request, one commit per task.

## Global constraints

- **No hidden-test content crosses.** The only new things a worker sees are the fixed brief sentence, and, when a commit is refused, the matched word and its place. Both are listed in `crossing.py`'s docstring. Criterion ids already reach the worker in repair prompts; the refusal names one only when the worker wrote it.
- **Nothing slow over the worker's text.** Words are plain strings; matching is `casefold()` and `str.find`, and the criterion-id match is a hand-written boundary check, never a regular expression built from the owner's or the worker's text.
- **Git only reads, and runs nothing from the commit.** The added-line read uses `SAFE`, `environment()`, `LIMIT`, `--no-ext-diff --no-textconv`, and a byte cap. A read that fails or is cut short refuses the commit (as the credential scan does): the check is never skipped.
- **Unset is today.** Every existing test passes unchanged, and one test per part shows a lane without `footprint` behaves as before.
- **airlock stays generic.** `uv run python tools/check_generic.py` and `uv run python tools/check_docs.py` are clean before every commit.
- **Tests first**, named as sentences. Every item in the design's Testing list is a test.
- **Suites:** `uv run pytest -q harness images tools`, then `uv run pytest -q engine`, in the foreground, output to a file. No test marked `sandbox`, `meter`, `real` or `docker`; no `airlock run`; no model called.
- **Commits:** branch `claude/project-thread-uaulaw` in the worktree `airlock/.worktrees/footprint`, cut from `main` after #11 (PR 15) merged, so the #8, #9, #12 and #13 checkouts are untouched; `user.email` `2824846+floyda@users.noreply.github.com`; one commit per task. Long plain test names, one-line docstrings, British spelling.
- **No credential anywhere.**

## Readings of the design

- **Lane only.** `footprint` is a `Lane` key. A joint lane refuses it (`_Strict`), as `review` does; it can be added there later.
- **Image paths on the host** are resolved against the lane file's folder, as `spec` and `holdouts` are (`lanes.load`'s `beside`). `images.dev`/`images.run` then take any relative or absolute host path, not `_file_in_repo`. `airlock check` refuses one inside the lane's spec folder, hidden-tests folder or tickets folder, or inside a repository folder the lane names locally.
- **Host images and the run record.** `lane_images.for_run` reads host definitions from the host at each stage, as it reads the base commit today. The ledger's `lane_images` names, from `prepare`, are the record of what built a run.
- **`base_arg`** applies to both kinds of image source. `layers.problems(text, arg)`, `layers.build(text, base, arg)` and `layers.tag` take it; the default stays `AIRLOCK_BASE`. Changing it renames the image (the text changes), so nothing is reused by mistake.
- **`{counter}`** is the run's number for that ticket in that lane, counted from 1 in the ledger, fixed in `prepare`'s output, so a resumed run keeps its branch. The waiting rule reads the branch a run recorded in its `prepare` output, and falls back to the template only for a run with none (in practice, to `ticket/<run id>` for runs from before this change).
- **Words in commits** are checked over the whole branch against the base commit (added lines and added paths), and over each new commit's message from `before` to `after`, as the CI rule is. Binary files are checked by path only.
- **Criterion ids as whole words:** a match counts only when the characters either side are not ASCII letters, digits or `_`, so `AC-1` does not match inside `AC-10` or `XAC-1`.
- **The refusal crosses** as a new `crossing.Refused` kind, `WordRefused(word, where)`, where `where` is `the commit message`, or `path` / `path, line N` from the diff. A path is shown only if it passes `crossing.NAME`-like plain-path rules; otherwise the fixed words `an added file`. The word is the owner's or a criterion id.
- **Redaction count** goes in the ledger as one event, `summary_redacted`, with `{"count": N}` only.
- **Plain body order:** ticket body; result line; pipeline line; iterations line; specification line; `## Feedback`; `## Why this needs a person`; `## For the reviewer` (size line, lock line; no image line under host images); `## Notes from the author`. The same order as today, with the words swapped.
- **Plain `## Why this needs a person`:** `This run did not pass: every attempt was used.` / `... no new commit was made twice running.` (the stuck ending reworded so it names no worker), then `Attempts tested: N.`, then `LATER` reworded without "the table". The trend notes (`UNCLEAR`, `ROSE`) are left out: they read off hidden-check counts.

---

### Task 1: The `footprint` lane key (0.5 day)

**Files:** `engine/src/airlock_engine/lanes.py`; tests in `engine/tests/test_lanes.py`.

**Interface:** `class Footprint(_Strict)`: `images: Literal["host"] | None`, `base_arg: str | None` (`[A-Z][A-Z0-9_]{0,63}`), `branch: str | None`, `body: Literal["plain"] | None`, `words: tuple[str, ...] = ()` (each 2 to 64 characters, at most 50, no control character), `criteria: bool = False`. `Lane.footprint: Footprint | None = None`. `branch_name(template, ticket, counter, run_id) -> str` and `branch_problems(template, base, ticket_ids) -> list[str]` live beside it. When `footprint.images == "host"`, `Lane.images` paths are host paths, resolved in `load`.

- [ ] **Step 1: Failing tests.** `test_a_lane_may_set_each_part_of_footprint_alone`; `test_a_lane_without_footprint_loads_as_before`; `test_base_arg_must_be_upper_case_letters_digits_and_underscores`; `test_a_words_list_over_50_or_a_word_under_2_or_over_64_characters_is_refused`; `test_a_branch_template_without_run_or_both_ticket_and_counter_is_refused`; `test_a_branch_template_that_makes_a_name_git_refuses_is_refused`; `test_a_branch_template_that_makes_the_base_branch_is_refused`; `test_host_image_paths_are_read_beside_the_lane_file`; `test_the_lane_file_refuses_footprint_on_a_joint_lane`.
- [ ] **Step 2: Run them, see each fail for the right reason.**
- [ ] **Step 3: Implement.** The `git check-ref-format --branch` test runs git on the name alone, with no repository.
- [ ] **Step 4: `test_lanes.py`, then the engine suite.**
- [ ] **Step 5: Commit** ("lanes: an optional footprint key").

### Task 2: Images from the host and a neutral base argument (0.75 day)

**Files:** `images/src/airlock_sandbox/layers.py`, `engine/src/airlock_engine/lane_images.py`, `stages/prepare.py` (passes the source), `cli.py` (`_images`), `checks.py`, `stages/deliver.py` (`changes`: no image-change line under host images), `contract.py` (`_images` worker sentence: none under host images); tests in `images/tests/test_layers.py`, `engine/tests/test_lane_images.py`, `test_checks.py`, `test_cli.py`, `test_stages_host.py`.

- [ ] **Step 1: Failing tests.** `test_a_definition_must_begin_with_the_lanes_base_arg`; `test_a_definition_beginning_with_airlock_base_is_refused_when_base_arg_is_set`; `test_the_build_passes_the_base_image_under_the_lanes_base_arg` (the `docker build` arguments, with `subprocess.run` faked); `test_with_host_images_no_file_in_the_repository_names_the_base_argument` (an `init`-made project with host images: no file holds `AIRLOCK_BASE` or the base arg); `test_host_images_are_read_from_the_host_and_named_as_before`; `test_airlock_images_builds_host_definitions_without_asking_the_forge`; `test_check_refuses_a_host_image_inside_the_spec_hidden_tests_or_tickets_folder`; `test_with_host_images_the_body_has_no_line_about_a_changed_image_definition`; `test_with_host_images_the_worker_is_not_told_it_may_change_the_images`.
- [ ] **Steps 2 to 5** as above. Commit ("images: definitions from the host, and a neutral base argument").

### Task 3: Branch names from a template (0.5 day)

**Files:** `stages/prepare.py`, `control.py` (waiting rule), `checks.py`; tests in `test_stages_host.py`, `test_control.py`, `test_checks.py`.

- [ ] **Step 1: Failing tests.** `test_the_ticket_branch_follows_the_lanes_template`; `test_the_counter_is_the_runs_number_for_that_ticket_in_that_lane`; `test_a_resumed_run_keeps_the_branch_it_was_prepared_with`; `test_the_waiting_rule_finds_a_runs_pull_request_by_the_branch_it_recorded`; `test_check_tries_the_template_with_the_lanes_ticket_ids`; `test_without_a_template_the_branch_is_ticket_slash_run_id`.
- [ ] **Steps 2 to 5** as above. Commit ("prepare: the ticket's branch name from the lane's template").

### Task 4: Words a worker may not commit (1 day)

**Files:** new `engine/src/airlock_engine/words.py` (the plain matcher, shared with Task 6); `gitio.py` (`added_text(clone, base, tip)`, a streamed, capped `git diff` read; `messages(clone, before, after)`); `stages/collect.py`; `crossing.py` (`WordRefused`, `_said`, `from_run`, the docstring); `contract.py` / `stages/implement.py` (the fixed brief sentence); tests in `test_words.py`, `test_gitio.py`, `test_stages_host.py`, `test_crossing.py`.

- [ ] **Step 1: Failing tests.** `test_a_listed_word_matches_in_any_case`; `test_a_criterion_id_matches_only_as_a_whole_word`; `test_a_commit_whose_message_holds_a_listed_word_is_refused`; `test_a_commit_that_adds_a_path_holding_a_listed_word_is_refused`; `test_a_commit_that_adds_a_line_holding_a_listed_word_is_refused`; `test_a_listed_word_only_in_a_removed_line_is_not_refused`; `test_with_criteria_set_a_criterion_id_in_an_added_line_is_refused`; `test_the_worker_is_told_the_word_and_where_it_was_found`; `test_a_diff_that_cannot_be_read_refuses_the_commit`; `test_the_diff_read_runs_no_diff_driver_or_textconv_from_the_commit`; `test_the_brief_has_the_fixed_sentence_when_words_or_criteria_is_set`; `test_the_words_list_reaches_no_prompt` (planted-marker test: a unique word in the list appears in no prompt or file handed to a worker until a commit holding it is refused); `test_a_lane_without_words_takes_the_same_commits_as_before`.
- [ ] **Steps 2 to 5** as above. Commit ("collect: refuse a commit that holds a word the lane lists").

### Task 5: A neutral contract for the worker (0.25 day)

**Files:** `contract.py`; tests in `test_contract.py`.

**Interface:** `brief(lane, entry_points, *, neutral=False)`; with `lane.footprint` set, `implement` asks for `neutral=True`, which uses fixed sentences saying "the system running this work" and names neither the tool nor `/opt/airlock`. `document()` is unchanged.

- [ ] **Step 1: Failing tests.** `test_with_footprint_set_the_contract_the_worker_is_given_does_not_name_the_tool`; `test_the_contract_in_the_docs_still_names_the_tool`; `test_without_footprint_the_worker_gets_the_same_brief_as_before`.
- [ ] **Steps 2 to 5** as above. Commit ("contract: a neutral brief for a lane with footprint set").

### Task 6: A plain pull request body and a `Draft:` title (1 day)

**Files:** `stages/deliver.py` (`body(..., plain=False, words=...)`), `stages/hand_back.py` (`why(..., plain=False)`, title); tests in `test_stages_host.py`.

- [ ] **Step 1: Failing tests.** `test_a_plain_body_on_a_passed_run_holds_no_tool_name_no_criterion_id_and_no_table`; `test_a_plain_body_on_a_handed_back_run_holds_no_tool_name_no_criterion_id_and_no_table`; `test_a_plain_body_states_acceptance_as_totals`; `test_a_handed_back_plain_title_is_draft_and_the_title`; `test_deliver_takes_draft_off_a_ready_pull_requests_title`; `test_a_listed_word_or_criterion_id_in_the_workers_summary_is_replaced_with_removed`; `test_the_ledger_records_how_many_times_the_summary_was_redacted_and_not_the_words`; `test_a_plain_hand_back_section_has_no_per_attempt_counts_of_failing_checks`; `test_a_plain_feedback_section_names_no_tool_and_gives_no_counts`; `test_a_plain_body_has_no_opened_by_line`; `test_a_plain_body_keeps_the_size_line`; `test_without_footprint_the_body_and_title_are_as_before`.
- [ ] **Steps 2 to 5** as above. Commit ("deliver: a plain pull request body and a Draft title").

### Task 7: `airlock init --no-contract` (0.25 day)

**Files:** `cli.py`; tests in `test_cli.py`.

- [ ] **Step 1: Failing tests.** `test_init_no_contract_writes_nothing_into_the_repository`; `test_init_no_contract_writes_the_lane_file_and_tickets_folder_on_the_host`; `test_init_without_the_flag_writes_the_skeleton_as_before`.
- [ ] **Steps 2 to 5** as above. Commit ("cli: init --no-contract writes nothing into the repository").

### Task 8: Docs (0.25 day)

**Files:** `docs/interfaces.md` (the lane file's `footprint` key; the plain body), `docs/operating.md` (trying airlock on a product that must show no sign of it, including the user agents of `gh` and `glab`), `docs/project-contract.md` only through `contract.document()` if it changes, `templates/lanes.yaml` (a commented example).

- [ ] Write it; `check_docs` and `check_generic` clean; both suites pass; commit ("docs: the footprint key").

### Then

1. One fresh reviewer checks the whole branch against the design and this plan, focused on: anything new reaching a worker; a regular expression or slow match over the worker's text; git running anything from the commit; a diff read that fails and lets the commit through; a branch template that can repeat; a lane without `footprint` behaving differently; the plain body leaking a criterion id, a check count or the tool's name.
2. Fixes, then a pull request to floyda/airlock. Nothing merges without Andy's OK.
3. One real run on the toy repository with every part set (agreed by Andy on 11 December): then a search of the repository, the branch, the commits and the pull request for `airlock`, `worker` and each criterion id.

## Execution

Native, as for #9, #11, #12 and #13: one builder (this thread) works the tasks in order, then one fresh reviewer.
