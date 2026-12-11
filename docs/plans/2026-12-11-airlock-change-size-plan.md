# The size of the change in the pull request body: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** every pull request airlock opens says, under `## For the reviewer`, how many lines the change adds and removes in how many files, and adds a fixed note when a lane's optional review size is passed (floyda/airlock issue #11).

**Architecture:** one new git read (`gitio.change_size`), one new fixed sentence (`deliver.size_line`), written first in the list `deliver.changes` already returns, so `deliver` and `hand_back` both get it with no change of their own. One optional lane key, `review: {max_added_lines: N}`. Nothing reaches a worker.

**Tech stack:** Python 3.14, `uv`, pytest. No new dependency.

**Spec:** `docs/specs/2026-12-11-airlock-change-size-design.md` (in this repository). Approved by Andy by merging airlock-lab PR #4, 11 December 2026.

## Global constraints

- **Nothing crosses to a worker.** `crossing.py` and `stages/filter.py` are not touched; `Lane.review` is not named in any prompt.
- **Git only reads.** `change_size` uses `SAFE`, `environment()` and `LIMIT` exactly as `line_counts` does. No diff driver, `textconv` or hook from the worker's commit runs.
- **Never fails a run.** A git error, a time-out or an `OSError` gives `None`, and the body says `The size of this change could not be counted.`
- **Fixed words.** The line is built by one function from four whole numbers and the lane's limit, so issue #14 (a plain body with no tool footprint) can reuse it as it is: it holds no Markdown.
- **airlock stays generic.** `uv run python tools/check_generic.py` and `uv run python tools/check_docs.py` are clean before every commit.
- **Tests first**, named as sentences. Every item in the design's Testing list is a test.
- **Suites:** `uv run pytest -q harness images tools`, then `uv run pytest -q engine`, in the foreground, output to a file. No test marked `sandbox`, `meter`, `real` or `docker`; no `airlock run`; no model called.
- **Commits:** branch `claude/project-thread-gh03pa` in a worktree of `airlock/` (`.worktrees/airlock-size-flag`), so the #9 and #13 builds' checkouts are untouched; `user.email` `2824846+floyda@users.noreply.github.com`; one commit per task. Long plain test names, one-line docstrings, British spelling.
- **No credential anywhere.**

## Readings of the design

- The size line is the **first** line under `## For the reviewer`, before the image and lock file lines, so the section always opens the same way.
- Over the review size means **strictly more** added lines than `max_added_lines` (the design's "exactly at the size gets no note").
- `B of them binary` is left out when there are none.
- "1 files" is written as the design says, `F files`, for any F, so the words stay fixed (`in 1 files`). If Andy prefers `1 file`, that is one line in `size_line`.
- Issue #9's build also edits `deliver.py` and `hand_back.py` (it adds `draft` to their outputs). The edits are in different functions; whichever merges second takes a small rebase.

---

### Task 1: `gitio.change_size` (0.25 day)

**Files:** `engine/src/airlock_engine/gitio.py`; tests in `engine/tests/test_gitio.py`.

**Interface:** `@dataclass(frozen=True) class Size: added: int; removed: int; files: int; binary: int`; `change_size(clone, base, tip) -> Size | None`. One `git diff --numstat --no-renames -z BASE TIP` (with `-z`, so a path with a tab or newline cannot split a row); a row of `-\t-` is a binary file. `GitError`, `subprocess.TimeoutExpired`, `OSError` or a row that does not read give `None`.

- [ ] **Step 1: Failing tests.** `test_change_size_counts_lines_added_and_removed_and_files_changed`; `test_a_binary_file_counts_as_a_changed_file_with_no_lines`; `test_a_path_with_a_tab_or_newline_is_counted_as_one_file`; `test_a_diff_that_git_cannot_make_gives_none` (an unknown commit); `test_change_size_runs_no_diff_driver_or_textconv_from_the_commit` (a `.gitattributes` naming a diff driver and a `textconv` that write a file if run; the file is not there after).
- [ ] **Step 2: Run them, see each fail for the right reason.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: `test_gitio.py`, then the engine suite.**
- [ ] **Step 5: Commit** ("gitio: change_size counts the lines and files a change touches").

### Task 2: `review` in the lane file (0.25 day)

**Files:** `engine/src/airlock_engine/lanes.py`; tests in `engine/tests/test_lanes.py`.

**Interface:** `class Review(_Strict): max_added_lines: int = Field(ge=1)` (strict int, so `true` and `1.5` are refused); `Lane.review: Review | None = None`. `Joint` gains nothing, so `_Strict` refuses the key there.

- [ ] **Step 1: Failing tests.** `test_a_lane_may_set_a_review_size_in_added_lines`; `test_a_review_size_below_1_or_not_a_whole_number_is_refused`; `test_review_takes_no_key_but_max_added_lines`; `test_the_lane_file_refuses_review_on_a_joint_lane`; no hash test: `graph_hash` covers every lane setting, so `review` moves it as `lock` does, and resuming a run after changing it is refused the same way.
- [ ] **Steps 2 to 5** as above. Commit ("lanes: a lane may set a review size in added lines").

### Task 3: The size line in the body (0.5 day)

**Files:** `engine/src/airlock_engine/stages/deliver.py`; tests in `engine/tests/test_stages_host.py`.

**Interface:** `deliver.size_line(size: gitio.Size | None, review: lanes.Review | None) -> str`, giving exactly one of:

```
This change adds A lines and removes R lines in F files.
This change adds A lines and removes R lines in F files, B of them binary.
…<either of the above> This is over the lane's review size of N added lines.
The size of this change could not be counted.
```

`changes` puts `size_line(gitio.change_size(clone, base, tip), lane.review)` first, so `## For the reviewer` is always written. `hand_back` already passes the tip its body describes and the run's `base_commit`; after feedback `deliver` passes the run's `base_commit`, not the round before.

- [ ] **Step 1: Failing tests** (the design's list): `test_a_delivered_pull_request_states_the_lines_added_and_removed_and_the_files_changed`; `test_a_binary_file_counts_as_a_changed_file_and_the_line_says_how_many_were_binary`; `test_a_change_over_the_lanes_review_size_gets_the_note_and_the_run_still_passes`; `test_a_change_at_exactly_the_review_size_gets_no_note`; `test_a_lane_without_a_review_size_gets_the_count_and_no_note`; `test_a_handed_back_draft_states_the_size_of_the_commit_its_body_describes`; `test_a_hand_back_with_nothing_collected_opens_no_pull_request_and_counts_nothing`; `test_a_pull_request_rewritten_after_feedback_is_counted_against_the_runs_base_commit`; `test_a_count_that_fails_writes_the_fixed_sentence_and_the_run_carries_on`; `test_the_size_line_holds_no_markdown`; and the planted-marker test extended: `test_nothing_about_size_or_the_review_size_reaches_a_worker` (a lane with `review` set and a large change; neither the number nor `review` appears in any prompt or file handed to a worker).
- [ ] **Steps 2 to 5** as above. Commit ("deliver: the pull request body states the size of the change, and notes a change over the lane's review size").

### Task 4: Docs (0.25 day)

**Files:** `docs/interfaces.md` (the pull request body; the lane file's keys), `docs/operating.md` (reading a pull request airlock opened), `engine/src/airlock_engine/templates/lanes.yaml` only if it lists optional lane keys (a commented example).

- [ ] Write it; `check_docs` and `check_generic` clean; both suites pass; commit ("docs: the size line and the review size").

### Then

One fresh reviewer checks the whole branch against the design and this plan, focused on: git running anything from the commit; a count that fails and still fails the run; the over/at boundary; the feedback round counted from the wrong base; the size or `review` reaching a worker. Fixes, then a pull request to floyda/airlock. Nothing merges without Andy's OK.
