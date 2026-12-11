# Prove every scenario can fail before a good build exists: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `uv run airlock-harness stubs --holdouts <dir> [--seed N] [--seal]` runs every scenario, written and generated, against five built-in stub programs and any the project lists, and exits 0 only when every scenario fails on every stub or is allowed to pass (floyda/airlock issue #12).

**Architecture:** one new module, `harness/src/airlock_harness/stubs.py`, beside `mutants.py`. It writes each stub at every entry point's path in a fresh temporary folder, calls `scorecard.run_suite` on it as `mutants` does for a broken build, and reads the per-scenario results. Two new manifest keys, `stubs` and `may_pass`, checked by `loader.py`. One new command in `cli.py`. Harness only: nothing in the engine changes and nothing crosses to a worker.

**Tech stack:** Python 3.14, `uv`, pytest. No new dependency.

**Spec:** `docs/specs/2026-12-11-airlock-stubs-design.md` (in this repository). Approved by Andy by merging airlock-lab PR #5, 11 December 2026.

## Global constraints

- **Harness only.** `engine/`, `crossing.py` and `stages/filter.py` are not touched.
- **Nothing written into the hidden-tests folder.** Stub folders live under one `tempfile.TemporaryDirectory`, removed on any exit, error included.
- **Fixed stubs.** The five scripts are constants in `stubs.py`, `#!/bin/sh`, mode 0755, using only the shell and `cat`.
- **No version bump.** `__version__` stays `0.3.0`. The new `.py` file changes the harness source hash anyway, as any harness change does.
- **airlock stays generic.** `check_generic.py` and `check_docs.py` are clean before every commit.
- **Tests first**, named as sentences. Every item in the design's Testing list is a test.
- **Suites:** `uv run pytest -q harness images tools`, then the default suite, in the foreground, output to a file. No test marked `sandbox`, `meter`, `real` or `docker`.
- **Commits:** branch `claude/project-thread-n6uz8i` in a worktree of `airlock/` (`airlock/.worktrees/stubs`), so the #9, #11 and #13 checkouts are untouched; `user.email` `2824846+floyda@users.noreply.github.com`; one commit per task.
- **No credential anywhere.**

## Readings of the design

- **Report shape.** `{"ok": bool, "error": bool, "stubs": [{"name", "passed": [{"id", "allowed"}], "errored": [id, ...]}], "proved": [criterion, ...]}`. Built-in stubs first, in the table's order, then the project's in manifest order. Errored scenarios are listed by id only, as the design says.
- **`proved`** lists each criterion where every scenario that names it failed on every stub. A criterion no scenario names is left out: nothing proved it.
- **Exit status.** An error beats a pass: any error gives 2 even if some scenario also passed wrongly. Then 1 for any pass not allowed, else 0. An allowed pass never changes the status.
- **`may_pass` on a generated id.** `loader` already knows only the written scenarios, so it refuses a `may_pass` whose scenario is not a written one with one message: `may_pass: SCN-X names no written scenario (generated scenarios cannot have may_pass)`. That covers both "unknown" and "generated" from the design's test list.
- **A project's stub folder** is checked as a broken build's is: the folder must exist. Its entry points are not checked, as a broken build's are not; a missing one just fails or errors at run.
- **`validate`'s ok line** is unchanged.
- **The toy.** I run `stubs` on `examples/toy/holdouts` and put its real output in the docs. If a toy scenario passes a stub, I fix that scenario with the `stderr: {not_empty}` pattern the design recommends, and say so in the PR.
- **The sealed run** on the sandbox's kernel (design's last line) waits for Andy's go-ahead after the review. Locally on the Mac the stubs run unsealed, as `mutants` does there.
- **#8 (check match)** also edits `models.py` and `loader.py`. Whichever merges second takes a small rebase.

---

### Task 1: manifest keys and their checks (0.25 day)

**Files:** `harness/src/airlock_harness/models.py`, `loader.py`; tests in `harness/tests/test_models.py`, `test_loader.py`.

- [ ] Tests first: `validate` refuses a stub folder that is missing; a repeated stub name; a stub named like a built-in one; a `may_pass` naming an unknown stub; a `may_pass` naming an unknown scenario; a `may_pass` naming a generated scenario's id. A manifest with good `stubs` and `may_pass` loads.
- [ ] `class Stub(Strict): name: Ident; path: RelPath`; `class MayPass(Strict): scenario: Ident; stub: Ident`; `Manifest.stubs: list[Stub] = []`, `Manifest.may_pass: list[MayPass] = []`.
- [ ] `BUILT_IN = ("exit-0", "exit-1", "exit-2-stderr", "echo", "empty-json")` lives in `models.py` so `loader` and `stubs` share it without an import loop.
- [ ] Checks in `check_manifest` (folders, names) and in `load` after scenarios are read (`may_pass` against written ids).
- [ ] Commit.

### Task 2: `stubs.py` (0.5 day)

**Files:** `harness/src/airlock_harness/stubs.py`; tests in `harness/tests/test_stubs.py`.

- [ ] Tests first, one per design line: a scenario that fails on every stub is proved and the report is ok; a scenario that passes a stub is reported with the stub's name; an allowed pass is listed as allowed and leaves ok true; failing only at a later step counts as failed; an error on a stub sets `error`; a generated scenario checking `stderr: {not_empty}` fails on `exit-1`; a project's own stub is run too; no good build is needed; the stub folders are made in a temporary folder, never in the hidden-tests folder, and are gone after a run and after an error (a `run_suite` that raises); each built-in stub does what its row says (run directly with `subprocess`).
- [ ] `SCRIPTS: dict[str, str]` with the five scripts. `check(holdouts, seed, *, seal=None) -> dict`: one temporary folder; for each built-in, a subfolder with the script written at every `entry_points` path, mode 0755; project stubs used in place from `holdouts.root / stub.path`; `run_suite` for each; build the report from `card.scenarios`.
- [ ] Commit.

### Task 3: the command (0.1 day)

**Files:** `harness/src/airlock_harness/cli.py`; tests in `harness/tests/test_harness_cli.py`.

- [ ] Tests first: exits 0, 1 and 2 in the three cases; prints the JSON report; has no `--good`; a malformed folder exits 2.
- [ ] `stubs` subcommand with `--holdouts`, `--seed`, `--seal`, sharing the existing error handling.
- [ ] Commit.

### Task 4: docs and the toy (0.25 day)

**Files:** `docs/interfaces.md`, `docs/your-project.md`; maybe `examples/toy/holdouts/scenarios/*`.

- [ ] Run `stubs` on the toy. Fix any toy scenario that passes a stub (reading above).
- [ ] `interfaces.md`: the command, its exit table row, the report shape, the `stubs` and `may_pass` keys, the five stubs' table.
- [ ] `your-project.md` "How they are proved": the command replaces "airlock has no command", with the toy's real output (the `proved` list) and the `stderr: {not_empty}` pattern beside the stub table. Every "proven" claim names a test.
- [ ] `check_generic`, `check_docs`, default suite. Commit, push.

### Task 5: review

- [ ] One fresh reviewer reads the whole branch against the design note. Fix what holds up, then open the PR for Andy. Nothing merges without his OK.
- [ ] Ask Andy for the one sealed run on the sandbox's kernel.
