# The run viewer, stage A (replay): implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `airlock export RUN` writes one file that tells a run's story, as JSON or as one self-contained page that plays it back: the run's path, each cycle of the repair loop, criteria met, the pipeline, cost, the worker's actions, hand-back and feedback, with the longer text folded away.

**Architecture:** `view.py` gains a second, named set of fields for exports, beside the narrow set notifications use, and builds a run's items from its events, its lane's graph and its trajectories. `watch.py`'s parsing of a trajectory line is split so that `watch` and `view` share it. A new `airlock export` command writes the file. The page is one HTML file in the engine package, with its own script and styles and no network.

**Tech stack:** Python 3.14, `uv`, pytest; plain HTML, CSS and JavaScript with no build step and no package; Playwright for one browser test (a development dependency only, agreed by Andy on 11 December).

**Spec:** `docs/specs/2026-12-11-airlock-run-viewer-design.md` (in this repository), with its two amendments. Approved 11 December 2026 (PR 2 merged). The look follows the prototype "airlock run viewer mock-up" in the project's artifacts.

## Global constraints

- **Nothing leaves that may not.** No scorecard content, build log, `harness.log`, fault detail, checker output, pipeline log, agreement case or answer is ever in an export. Every field is named in `view.py`; nothing is copied through whole.
- **No credential in a file or a log.** An export is scanned for the lane's credential before it is written (`airlock_sandbox.guard`); a hit withholds the file. Never read `~/.config/airlock/` or a lane's credential file in a test: tests use a made-up secret in `tmp_path`.
- **Nothing crosses to a worker that did not before.** `crossing.py` and `stages/filter.py` are not touched.
- **The run is never changed.** `export` opens the ledger read-only and writes only its `--out` file. Nothing under `.airlock/` is written.
- **airlock stays generic.** `uv run python tools/check_generic.py` (it already reads every tracked text file, the page included) and `uv run python tools/check_docs.py` are clean before every commit. Test data uses made-up, generic tickets.
- **Old ledgers still export.** A run recorded before `graph_result.code`, the `pipeline` stage or a footprint branch template exports, with what is missing shown as unknown, never guessed from free text.
- **Tests first** for every behaviour. Test names are sentences.
- **Suites:** `uv run pytest -q harness images tools`, then `uv run pytest -q engine` in the foreground (write the engine suite's output to a file and read the tail). No agent runs a test marked `sandbox`, `real`, `meter` or `docker`. The `browser` test is run by the controller only.
- **Commits:** on a branch in a worktree; `user.email` is `2824846+floyda@users.noreply.github.com`; the usual trailers. Match the surrounding code's style.
- **Software.** The only addition is Playwright in the `dev` group, as agreed. Nothing else is installed.

## Review focus

1. **A leak through a field.** For each item kind, the reviewer lists its fields and where each comes from. Any value that is a ledger body copied whole, or free text from a stage, is a finding.
2. **Worker text in the page.** Every value reaches the page through `textContent`, never `innerHTML`, `insertAdjacentHTML`, an attribute built from text, or a URL. The embedded JSON cannot end its `<script>` element.
3. **The page reaching out.** No request to any address: the content security policy says so, and the browser test proves it.
4. **A link that misleads.** A pull request or pipeline address is shown as a link only when the lane's forge vouches for it (`notify._vouched`'s rule); anything else is text.
5. **Old and odd ledgers.** Missing keys, wrong types, a killed stage, a resumed run, a round after feedback, a joint lane.

---

### Task 1: One reading of a trajectory line

**Files:** modify `engine/src/airlock_engine/watch.py`; tests in `engine/tests/test_watch.py`.

**Interfaces:** `watch.action(obj: dict) -> Action | None`, where `Action` is a frozen dataclass `(at: str | None, tool: str, text: str)`, already cut and made plain exactly as today. `action_line` becomes a formatter over `action`, and prints byte for byte what it does now.

- [ ] **Step 1:** tests that `action` gives the tool and the short input for each shape `action_line` handles today (a tool call with each of `SHOWN`'s keys, something the worker said, a failed tool call, a line it skips), and that a worker's text holding control characters, a newline or 10,000 characters comes back as one plain line within the limit.
- [ ] **Step 2:** run; fail. Split the function. Run the new tests and every existing `watch` test; all pass. Both checks clean; commit.

### Task 2: The export's fields in `view.py`

**Files:** modify `engine/src/airlock_engine/view.py`; tests in `engine/tests/test_view_export.py` (new).

**Interfaces:**
- `view.EXPORT_SCHEMA = 1`; `view.EXPORT_FIELDS: dict[str, frozenset[str]]`, one entry per item kind, beside `FIELDS`. The module's docstring says which set may carry the owner's own text (the ticket's body, feedback) and the worker's closing summary, and that neither set ever holds hidden-test material.
- `view.export(run: Run, events: list[Event], *, graph: dict, ticket: TicketText | None, actions: Callable[[int], list[Action]], summary_text: Callable[[int], str | None], feedback_text: Callable[[int], str | None], vouched: Callable[[str], bool]) -> dict`. The callables read the run's folder; `view` itself reads no file, so it can be tested on made-up events.
- Top level: `schema`, `source` (`recorded`), `run` (id, ticket, title, body, lane, forge kind, branch as recorded, pull request `{url, draft}` or null, result and its code), `graph` (the lane's graph as declared: stages, loop and its `max`, choice branches, with the `pipeline` stage where the lane has one), `budgets`, `items`, `totals`.
- Item kinds, each with `seq` and `at`: `run_started` (round, resumed), `stage_started` (stage, iteration, mode), `stage_finished` (stage, iteration, signal, duration, cost; for `filter` the verdicts as `{criterion, met, failing, checks}`; for `pipeline` the number, `passed` or `failed`, and each failed job's name and stage), `sandbox_started` (role only), `action` (from Task 1), `fault` (kind and response), `iteration_restarted`, `repo_refused` (a fixed code only), `feedback` (round, and the owner's text), `pipeline` (address if vouched, else null), `summary` (the worker's closing summary, per worker stage), `size` (the pull request's size line, as airlock wrote it), `result`, `run_closed`.
- `_ATTEMPTS` gains `("pipeline", "failed"): "pipeline_red"`, so notifications count a red pipeline as an attempt too.

- [ ] **Step 1: tests, one behaviour each.** A run that passes first time; one with two repair cycles; one with a red pipeline then a green one; one handed back, given feedback and passed in round 2; one stopped by a fault; a resumed run; a joint lane's run.
- [ ] **Step 2: tests that nothing leaks.** A run folder whose scorecard, build log, harness log, a fault's detail, a checker's output and a pipeline job's log tail each hold a different marker string, exported: no marker is anywhere in the output. A `graph_result` whose free-text `reason` holds a marker: not in the output, the code is.
- [ ] **Step 3: tests for old ledgers.** Events with no `code`, no `pipeline` stage, no recorded branch, a `verdicts` that is not a list, an `output` that is not a dict: each exports, with `null` where a value is missing.
- [ ] **Step 4:** run; fail. Implement. Run; pass. Run the notification tests too; a red pipeline is now an attempt there, and the test for it is added. Both suites pass; both checks clean; commit.

### Task 3: `airlock export`

**Files:** modify `engine/src/airlock_engine/cli.py`, `control.py` or `report.py` (wherever the read-only commands open a ledger); tests in `engine/tests/test_cli_export.py` (new).

**Interfaces:** `airlock export [--lanes FILE] [RUN] [--out FILE] [--html]`. `RUN` defaults to the latest, as `status`. `--out` defaults to `<run id>.json` (or `.html`) in the current folder, and is refused if it exists, or is inside `.airlock/`, the spec folder, any lane's hidden tests, a tickets folder or a credential file's folder (the same checks as `feedback`'s file). Exit 0, or 2 with one plain message. Paths in the output are relative to the lane file; no absolute host path is written.

- [ ] **Step 1: tests.** It writes JSON a test reads back; `--html` writes one page holding the same JSON; the ledger and the run folder are byte for byte unchanged after it; an export holding the lane's (made-up) credential is withheld with a message that names no part of it; a refused `--out`; no run at all; an unknown run.
- [ ] **Step 2:** run; fail. Implement. Run; pass. Commit.

### Task 4: The page

**Files:** new `engine/src/airlock_engine/viewer/index.html`; `export --html` reads it from the package; tests in `engine/tests/test_viewer_page.py` (new, plain Python: the file's own rules) and `engine/tests/test_viewer_browser.py` (new, marked `browser`).

**What it shows** (the prototype's run screen): the path drawn from `graph`, the current stage lit, the cycle count; criteria met with failing counts; a chart of what stopped each cycle (failing checks, a red pipeline, all green); spend and time against the budget; the branch; the worker's actions; a timeline of steps with play, pause, back, next and a speed; the result and the pull request. Folded behind buttons, open one at a time: the ticket's body, the worker's summary, the size line, the owner's feedback, and "what crossed to the worker" for a step. Times in the viewer's zone, named. Light and dark from the reader's setting. The airlock look: the hull header, the hazard stripe, amber, teal and orange lamps, the sealed chamber around the loop.

**Rules the file keeps:** a `Content-Security-Policy` meta of `default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:`; no `fetch`, `XMLHttpRequest`, `WebSocket` or external URL; every value set with `textContent`; the data read from `<script type="application/json" id="run">` with `JSON.parse`; an unknown `schema` shows one plain refusal and nothing else; a `simulated` source shows a banner on every screen.

- [ ] **Step 1: plain tests** on the file's text: the policy is there; none of `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `http://`, `https://` appears in its script (a link's address is set through a checked `href` in one named function, which the test allows by name); `--html`'s embedding writes every `<` as `<`.
- [ ] **Step 2: the browser test** (marked `browser`; added to `addopts`' exclusions; Playwright in the `dev` group): an export whose worker action, ticket title and summary hold `<img src=x onerror=...>` and `</script><script>`: the page shows them as text, runs no script of theirs, and makes no network request (a route handler records any); an unknown schema is refused; play reaches the result.
- [ ] **Step 3:** build the page to pass both. Controller runs the browser test once, alone. Commit.

### Task 5: Docs

**Files:** `docs/interfaces.md` (the command, the file's format and its promise), `docs/operating.md` (a short section: making a replay, what is in it and what never is), `docs/clean-room.md` (the export's rule and the tests that prove it), `docs/architecture.md` (the module and the page in the map).

- [ ] **Step 1:** write them in the existing pages' plain words. Every "proven" names a test that exists. Both checks clean; commit.

### Task 6: Agreement runs (after #10 merges)

**Files:** `view.py`, the page, their tests.

- [ ] **Step 1:** against the merged agreement lane's events: its path (`read` for each reader, `compare`), chunk and round, and the counts of agreed, disagreed and undecided cases. A test with a marker in a case's input and in each reader's answer: neither is in the export.
- [ ] **Step 2:** the page's left panel shows the counts in place of criteria. Commit.

### Task 7: Final review and a real replay

- [ ] **Step 1:** an independent review against the review focus above.
- [ ] **Step 2:** the controller exports one real recorded run from Andy's Mac (the 8 December feedback round is the best story there) and opens it. Nothing is published from it without Andy's OK.

## Effort

| Task | Days |
|---|---|
| 1. One reading of a trajectory line | 0.5 |
| 2. The export's fields | 2 |
| 3. `airlock export` | 1 |
| 4. The page | 2.5 to 3 |
| 5. Docs | 0.5 |
| 6. Agreement runs | 0.5 to 1, after #10 |
| 7. Review and a real replay | 0.5 |

About 7 to 8 days, as the amended design says. Stage B (`airlock serve`) gets its own plan once this has merged.
