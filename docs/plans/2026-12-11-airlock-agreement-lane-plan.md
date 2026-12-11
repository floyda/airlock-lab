# An agreement lane, where independent readers work out the expected results: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a third kind of lane, named by its `agree` key. `airlock run --lane L [chunk]` gives one chunk of case inputs, with the spec and an answer format, to two or more readers in turn, each in a fresh worker sandbox. The host then compares their answers as JSON values. If every case agrees, the answers are written to the host and the run passes. If not, the run is handed back with a report on the host (floyda/airlock issue #10).

**Architecture:** a new module `engine/src/airlock_engine/agreement.py`, built like `joint.py`. It has a fixed graph walked by the same `Runner`: `read-1` … `read-n`, then `compare`, in a one-pass loop, with `Fail("not_agreed")` when the loop does not converge. Each `read-k` is a worker stage. It opens a reader sandbox through a new `session.open_reader`, which holds the spec, the cases and the format and no repository. It runs Claude Code with web search off, reusing `implement._work` for the watchdog and the cost count. It takes each answer out through `transfer.pull_capped` at 64 KB. `compare` runs on the host and runs nothing a reader wrote. It parses strictly, checks each answer against the format with `jsonschema` (in a child process, so a slow `pattern` is cut off), and compares the parsed values. Feedback starts a new round on the same run, with fresh readers who never see the feedback text.

**Tech stack:** Python 3.14, `uv`, pytest. One new dependency: `jsonschema` 4.26.0, pinned in `uv.lock` (with `referencing`, `jsonschema-specifications`, `rpds-py`, `attrs`). No `format` extra.

**Spec:** `docs/specs/2026-12-11-airlock-agreement-lane-design.md` (in this repository).

**Approved:** Andy approved this plan on 11 December 2026 at 22:13 UTC ("ok yes start building"), native execution, with the meter and the toy lane in. Andy approved it by merging airlock-lab PR #6 on 11 December 2026. That merge is also his agreement, by name, that case inputs may cross to readers.

## Global constraints

- **What crosses widens only as the note says.** A reader gets the spec, the chunk's case inputs, the format, the fixed reader prompt, and after round 1 one fixed sentence. A reader never gets: a repository, hidden tests, feedback text, another reader's output, an earlier round's answers, or which cases disagreed. Every new thing that crosses is listed in `crossing.py`'s docstring and gets a row in `docs/clean-room.md` naming its test.
- **Build workers are untouched.** No change to `prompts/implement.md`, `prompts/repair.md`, `stages/filter.py` or what a ticket lane's worker is given.
- **The host runs nothing a reader wrote.** Answers come out as bytes, one file at a time, through the 64 KB `pull_capped`. They are parsed as data and are never unpacked or run.
- **Counts only in the ledger.** No stage output or event holds a case id, a case input or an answer. Those live only in files under `answers/` and in the run folder's stage folders. The demo's viewer reads the ledger, so agreement runs show there as counts only.
- **Nothing reaches a forge.** An agreement lane has no `repo`, and no forge call is made for it.
- **airlock stays generic.** `check_generic.py` and `check_docs.py` are clean before every commit. No word of the worked example.
- **Tests first**, named as sentences. Every item in the design's Testing list is a test.
- **Suites:** the default suite, `uv run pytest -q harness images tools`, `check_generic`, `check_docs`, run in the foreground with output to a file. No test marked `sandbox`, `meter`, `real` or `docker` without Andy's go-ahead.
- **Commits:** branch `claude/project-thread-nxuhlu` in `airlock/.worktrees/agreement`, cut from `origin/main` at `5fd498a` (with #8, #11, #12 and #13). Other builds' worktrees are not touched. `user.email` is `2824846+floyda@users.noreply.github.com`. One commit per task.
- **No credential anywhere.** No test reads a real credential file.
- **No version bump.**

## Readings of the design

These are the places where the note leaves a choice open. Each is settled here and accepted with the plan.

1. **Lane shape.** `lanes.<name>.agree` holds `spec`, `cases`, `answers`, `format` and `readers`. Beside it sit `credential` (required) and `budgets: {ticket_usd, stage_minutes}`. Paths are relative to the lane file, as elsewhere. A lane with `agree` takes nothing else (no `repo`, `graph`, `tickets`, `holdouts` or `web_search`), and `load` says so in the joint lane's words. Each reader is `{model: <name>}`, and there are at least two. Two readers may name the same model, and `check` adds a note advising different models.
2. **Budgets and the meter.** `budgets` takes `ticket_usd`, `stage_minutes`, `cap` (`engine` or `meter`) and `hard_usd`, with the same meanings and checks as a ticket lane's. With `cap: meter`, each reader's sandbox is named to the meter before it starts, its policy carries the run's hard cap, and `implement._work`'s meter path (ticks, totals, the two-silent-ticks stop) is used as it is. `run` and `feedback` call `control._meter_ready` first, and `check` asks the meter as it does for a ticket lane. Andy chose to have the meter from the start (11 December 2026).
3. **Case names.** A chunk is a folder directly under `cases`. A case is a regular file directly in a chunk, named by `tickets.NAME` (1 to 64 characters from `A-Z a-z 0-9 . _ -`), at most 64 KB, at most 1,000 to a chunk. `check` refuses links, subfolders inside a chunk, and anything else. The answer to case `x` is `/sandbox/answers/x.json`. A chunk's name follows `NAME` too, since it becomes the run id.
4. **Reader sandbox.** `session.open_reader(spec, cases, format, credential, image, on_start)` starts from the lane file's base image with the worker policy file (model host only, no package hosts). It holds `/sandbox/spec`, `/sandbox/cases`, `/sandbox/answer.schema.json`, and an empty `/sandbox/answers` that the reader writes to. There is no `/sandbox/repo`. `WorkerSession` gains a working folder (`/sandbox/repo` for a worker, `/sandbox` for a reader) so that `RUN` no longer hard-codes it. The supervisor and heartbeat are the same as a worker's.
5. **Taking answers out.** The host knows the case ids from the chunk, so it asks for exactly those files: one `pull_capped` each, 64 KB limit. A file that is not there, or not a regular file, is `missing`. One over the limit is `too_large`. With 1,000 cases this is 1,000 small reads for each reader. That is slow, but it is what "one file at a time" says, and a chunk can be smaller.
6. **The pattern bound.** Python's `re` cannot be timed out in a thread. So each answer is validated in one long-lived child process (a `multiprocessing` "spawn" context running our own validator, never a reader's code). The host waits `FORMAT_SECONDS = 2` for each answer. On overrun it kills and restarts the child and fails that case for that reader with `format_check_ran_over`. A string is never longer than its 64 KB answer, which is the length bound.
7. **`$ref`.** `check` refuses any `$ref` (and `$dynamicRef`) whose value does not start with `#`. The validator is built with a `referencing.Registry` whose `retrieve` refuses everything, so nothing is fetched even if `check` was skipped. `format` is not asserted (no format checker), so no format code runs.
8. **Equality.** Each answer is parsed with `object_pairs_hook` refusing repeated keys and `parse_constant` refusing `NaN`/`Infinity`. Two answers agree when their parsed values are equal, with every number turned into `decimal.Decimal` from its text. So `1` and `1.0` agree, and `0.1` is never compared through a float. `true` never equals `1`. An `undecided` answer never agrees with anything, not even another `undecided`.
9. **`undecided`.** An answer that is exactly `{"undecided": "<string of 1 to 2,000 characters>"}` is undecided. It is not checked against the format. Any other object with an `undecided` key goes to the format like any answer.
10. **What a passed run writes.** It writes `answers/<chunk>/<run id>/agreed.json`, which is `{"chunk", "run", "round", "spec_hash", "spec_commit", "models": [...], "answers": {"<case id>": <value>}}`, with the values as parsed. It also writes `answers/<chunk>/latest`, a plain text file holding the run id (not a link). A handed-back run writes only `answers/<chunk>/<run id>/disagreements.json` and never touches `latest`. A run folder that already exists is never written into. The stage refuses with `misconfigured`.
11. **The spec within a round.** Each reader records the `spec_hash` and `spec_commit` it was given. If the readers of one round were given different specs (the owner edited it mid-round), `compare` stops the run (`misconfigured`, "the specification changed while the readers read it; run the chunk again") and writes nothing.
12. **Rounds and runs.** `airlock feedback RUN FILE` on a handed-back agreement run checks that the run failed `not_agreed` and that the cost limit is not spent. It keeps the file and its hash in the run folder and the ledger, as for a ticket lane, and walks the graph again from the next iteration with fresh readers. A stopped agreement run is not resumed, as a joint lane's is not. `run --lane` takes its chunk again, because it has no passed run. `run --lane` with no chunk takes the first chunk, in name order, with no passed run.
13. **The reader prompt.** `prompts/read.md` is fixed text plus one marker, `@CHANGED@`. That marker is empty in round 1 and holds `SPEC_CHANGED_FOR_READERS` later. Nothing from the lane file, the cases or the format is put into the prompt. The reader reads them from the sandbox.
14. **Notifications (#9).** airlock PR 17 is still open. If it merges before this branch's PR is opened, Task 8 adds `agreement_handed_back` with the run id and the two counts only. If not, whichever of the two merges second adds it, and the PR says so.

## Review focus

These are the inputs most likely to hurt someone that no single task's tests are built around. Each line's test is added to the task named.

1. A reader that writes `/sandbox/answers/x.json` as a link to `/sandbox/spec/...`, or as a FIFO. Expected: `missing` for that case, and nothing hangs (Task 4).
2. A chunk folder that changes between the readers (a case added or edited mid-run). Expected: every reader's stage records the chunk's hash, and `compare` stops on a mismatch, as for the spec (Task 4).
3. A format file that is valid JSON but not a valid schema, or that is huge. Expected: `check` refuses it, and the reader stage refuses a format over 1 MB (Task 2).
4. An answer whose JSON is nested deeply enough to hit Python's recursion limit. Expected: that case fails for that reader with `not_json`, and the run goes on (Task 3).
5. Feedback on an agreement run that passed. Expected: refused, telling the owner to name the chunk to agree again (Task 6).

---

### Task 1: the lane in the lane file (0.5 day)

**Files:** `engine/src/airlock_engine/lanes.py`; tests in `engine/tests/test_lanes.py`.

**Produces:** `lanes.Reader(model: str)`, `lanes.AgreeBudgets(ticket_usd, stage_minutes, cap, hard_usd)` with `hard()`, shaped so that `implement._work` reads it as it reads `Budgets`, `lanes.Agreement(agree: Agree, credential: Credential, budgets: AgreeBudgets)`, `lanes.Agree(spec, cases, answers, format: Path, readers: tuple[Reader, ...])`, `Config.agree: dict[str, Agreement]`, `Config.agree_hash(name)`.

- [ ] Tests first: a lane with `agree` loads, with its paths made relative to the lane file. Fewer than two readers is refused. A stray key (`repo`, `graph`, `iterations`) is refused with the joint lane's kind of message. `cap: meter` with `hard_usd` loads, and `hard_usd` below `ticket_usd` is refused. A lane name outside `NAME` is refused. A ticket lane's spec that holds an agreement lane's `cases` or `answers` is a problem. An agreement lane's spec that holds the lane file's folder, a hidden-tests folder, a tickets folder or a credential file is a problem, as for a ticket lane.
- [ ] `load` takes out lanes with `agree`, as it takes out lanes with `inputs`. `problems` checks each agreement lane's spec with `_spec_problems`, and the spec rules for every lane now also cover agreement lanes' `cases` and `answers`.
- [ ] Commit.

### Task 2: `airlock check` for an agreement lane (0.5 day)

**Files:** `engine/src/airlock_engine/agreement_files.py` (new: chunks, cases, the format), `checks.py`; tests in `engine/tests/test_agreement_files.py`, `test_checks.py`.

**Produces:** `chunks(cases: Path) -> list[str]` (sorted); `case_files(cases: Path, chunk: str) -> list[tuple[str, Path]]` (raises `CasesError` with fixed words); `load_format(path: Path) -> dict` (raises `FormatError`); `FORMAT_MAX_BYTES = 1 MiB`, `CASE_MAX_BYTES = 64 KiB`, `MAX_CASES = 1000`.

- [ ] Tests first: `check` refuses a `cases` or `answers` folder inside, or holding, a spec, hidden-tests or tickets folder or the lane file's `.airlock`. It refuses one inside a checkout whose remote is a repository any lane names. It refuses a format with a `$ref` outside itself, a format that is not a valid schema, and a format over 1 MB. It refuses a chunk with a link, a subfolder, a badly named case, a case over 64 KB, or more than 1,000 cases. It refuses a reader model with no price. It notes two readers on one model. A lane with `cap: meter` and the meter down is a problem. A good agreement lane checks clean.
- [ ] `uv add --package airlock-engine jsonschema==4.26.0`, so `uv.lock` pins it. Schema check: `Draft202012Validator.check_schema`. The `$ref` walk is over every dict in the format.
- [ ] `checks.problems` and `checks.notes` each get an agreement section. `_kept_inside` already covers the lane file's folder; a new `_inside_checkout` asks the same question of `cases` and `answers`.
- [ ] Commit.

### Task 3: comparing on the host (0.75 day)

**Files:** `engine/src/airlock_engine/compare.py` (new); tests in `engine/tests/test_compare.py`.

**Produces:** `parse(data: bytes) -> Answer`, where `Answer` is `Value(object) | Undecided(str) | Refused(reason)` and reason is one of `missing`, `too_large`, `not_json`, `not_in_format`, `format_check_ran_over`. Also `class FormatChecker(schema)`, a context manager with `check(value) -> str | None` that runs in the child process. And `compare(answers: dict[str, list[Answer]]) -> Result(agreed: dict[str, object] | None, disagreed: list[dict], undecided: int)`.

- [ ] Tests first, one per design line and reading: answers equal as JSON values agree whatever their key order or spacing. `1` and `1.0` agree. `true` and `1` do not. A repeated key, `NaN`, bytes that are not UTF-8, deep nesting, or more than 64 KB fails that case for that reader with its fixed reason. An answer not in the format fails with `not_in_format`. A pattern built to backtrack, matched against a reader's long string, fails with `format_check_ran_over` within the time bound, and the next answer is checked normally. An undecided case never agrees, and the result keeps the reader's paragraph. A `$ref` to a URL is never fetched (a registry that records any retrieval stays empty). Nothing is executed: no `eval`, no subprocess but the validator child, which is checked by spawning it with a module of our own.
- [ ] The child runs `compare._serve(schema)` over a `multiprocessing.Pipe`. It is restarted after an overrun. It is closed in `__exit__` on every way out.
- [ ] Commit.

### Task 4: the reader sandbox and the `read` stage (1.25 days)

**Files:** `images/src/airlock_sandbox/session.py`; `engine/src/airlock_engine/sandboxes.py`, `crossing.py`, `prompts/read.md` (new), `stages/read.py` (new); `engine/tests/engine_helpers.py` (the fake gains `open_reader`); tests in `images/tests/test_session.py`, `engine/tests/test_crossing.py`, `engine/tests/test_read_stage.py`.

**Consumes:** `agreement_files.case_files`, `load_format`; `implement._work`, `implement._copy_spec`, `implement.spec_commit`.
**Produces:** `session.open_reader(..., policy: str | None)` (the metered policy text, as `open_worker` takes it) `-> WorkerSession`, `WorkerSession.pull_capped(remote, dest, limit)`, `Real.open_reader(...)`, `crossing.reader_prompt(round: int) -> str`, and `stages.read.run(ctx, node)`, whose output is `{"reader": k, "model", "spec_hash", "spec_commit", "chunk_hash", "taken": n, "missing": n, "too_large": n, "answers_dir", "trajectory", "cost_usd", ...}`, with no case id in any field. The answers are saved as `stage-<seq>/answers/<case id>.json` bytes.

- [ ] Tests first. In `images`: `open_reader` pushes the spec, cases and format to their paths, makes `/sandbox/answers`, makes no `/sandbox/repo`, and a reader command runs in `/sandbox` (a fake `openshell`). A worker session still runs in `/sandbox/repo`.
- [ ] Tests first. In the engine: a reader's sandbox is handed the spec, the cases and the format and nothing else, and its command line has web search and web fetch off whatever the lane says. The reader prompt is fixed and has no marker left in it. Round 2's prompt has the fixed sentence and nothing of the feedback. A case's text never appears in any prompt or ledger event. A missing answer, a link, a FIFO or an over-limit file is counted and not taken (Review focus 1). The chunk's hash and the spec's hash are recorded (Review focus 2). A format over 1 MB stops the stage as misconfigured (Review focus 3). The cost limit is checked before each reader, and a reader that runs over is stopped by the watchdog as a worker is. On a `cap: meter` lane, a reader's sandbox is named to the meter before it exists, its policy carries the hard cap, a meter that does not answer when the reader starts is `meter_unreachable`, and the meter's figure counts when it is higher than the stream's (a fake meter, as `test_stages_worker.py` uses).
- [ ] `RUN` takes the working folder as an argument. `open_worker` passes `/sandbox/repo`. `open_reader` passes `/sandbox`.
- [ ] `crossing.py`: a new docstring entry for each thing a reader is given, `SPEC_CHANGED_FOR_READERS`, and `reader_prompt`. `prompts/read.md` tells the reader where the spec, the cases and the format are, to write one `<case id>.json` for each case from the spec alone, how to say a case is undecided, and that it is one of several independent readers. It says nothing of how the answers are used.
- [ ] Commit.

### Task 5: the lane's run: graph, compare stage, writing the answers (0.75 day)

**Files:** `engine/src/airlock_engine/agreement.py` (new), `stages/compare.py` (new), `control.py` (route `start` for an agreement lane), `cli.py` (help text: `ticket` becomes "ticket or chunk"); tests in `engine/tests/test_agreement.py`.

**Consumes:** Tasks 1 to 4.
**Produces:** `agreement.graph(n) -> tuple[Node, ...]`, `agreement.stages(n)` and `agreement.specs(n)` (`read-1` … `read-n` as worker stages, plus `compare` with signals `agreed`, `not_agreed`), `agreement.start(config, name, chunk=None, *, services, on_run) -> (run_id, result, reason)`. The compare stage's output is `{"cases": n, "disagreed": n, "undecided": n, "report": path | None, "answers": path | None}`.

- [ ] Tests first, each from the design's list: two readers who give the same answers pass the run and write `agreed.json`, with the spec record, plus `latest`. Readers who differ on a case hand the run back with `disagreements.json` naming that case and both answers, and nothing else is written. `run --lane` takes the next chunk with no passed run. A named run of a passed chunk writes to a new folder and leaves the earlier answers as they were. The cost limit counts every reader. Nothing one reader wrote reaches the next: each reader's stage folder and sandbox are its own, and a marker planted in reader 1's answers is in no later sandbox or prompt. Readers given different specs in one round stop the run (reading 11). A run folder that already exists is refused (reading 10).
- [ ] `agreement.start` works like `joint.start`, after `_meter_ready`: ledger, lock, a meter key for a metered lane, `Context` with the agreement lane, the sweep, and `Runner(ctx, graph(n), stages=..., specs=...)`.
- [ ] Commit.

### Task 6: rounds, status and report (0.75 day)

**Files:** `agreement.py` (`feedback`), `control.py` (route `feedback` and refuse `resume`), `summary.py`, `report.py`; tests in `engine/tests/test_agreement.py`, `test_report.py`.

- [ ] Tests first: feedback starts a new round with fresh readers on the changed spec, and the feedback text reaches no reader (prompt, sandbox, or anything else crossed). Each round records its disagreed and undecided counts. The cost limit carries across rounds, and feedback is refused when it is spent. On a metered lane, the run keeps one meter key across rounds, `report` shows the meter's total beside the ledger's, and feedback is refused while the meter is down or has stopped the run. Feedback on a passed run is refused (Review focus 5), as is feedback on a stopped run. `resume` of an agreement run is refused with "run the chunk again". `status` shows, for an agreement run, the chunk, the round, the disagreed and undecided counts and the report's path. `report` adds the cost. `list` shows each chunk and its latest run's state.
- [ ] Commit.

### Task 7: the toy gets an agreement lane (0.25 day)

**Files:** `examples/toy/agree/cases/chunk-01/` (about eight cases, from the toy's own spec), `examples/toy/agree/answer.schema.json`, an `agree-tests` lane in `examples/toy/lanes.yaml` (and `lanes-gitlab.yaml`), and `engine/tests/test_real_toy_agree.py` (new, marked `real`).

- [ ] Tests first: `airlock check` on the toy's lane file is clean with the new lane (default suite, as the toy's other lanes are checked). The toy's chunk passes `agreement_files.case_files` and its format passes `load_format`. Every case's answer can be worked out from `examples/toy/spec/SPEC.md` alone, so a good pair of readers agrees on all of them.
- [ ] `test_real_toy_agree.py` runs the toy's chunk with two real readers on two models and checks that the run passed and `agreed.json` holds every case. It spends a little money and runs only with Andy's go-ahead, in place of the run on the worked example's cases (which stays possible but is not part of this build).
- [ ] The docs (Task 8) quote the toy's real `status` and `agreed.json`.
- [ ] Commit.

### Task 8: docs, notifications, review (0.5 day)

**Files:** `docs/interfaces.md` (the `agree` keys, commands, files written, the answer and undecided shapes), `docs/your-project.md` ("How they are written": the lane replaces the manual method, with a bundled-case example and the advice on two models), `docs/clean-room.md` (the reader's zone row, and one claim row for each new crossing, each naming its test), `docs/architecture.md`, `docs/decisions.md` (why comparison is fixed and on the host, and why readers run in turn).

- [ ] If #9 (PR 17) has merged: add `agreement_handed_back` with `{run, disagreed, undecided}` only, and its test.
- [ ] `check_generic`, `check_docs`, the default suite and the quick part. Commit and push.
- [ ] One fresh reviewer reads the whole branch against the design note. I fix what holds up, then ask Andy before opening the PR on floyda/airlock. Nothing merges without his OK.
- [ ] Ask Andy for the sandbox runs: the real-sandbox test of a reader's sandbox contents (`sandbox` marker), and the toy's real agreement run (Task 7). Both need `airlock-base:dev` to hold a harness built from main, and that rebuild is Andy's call.

## Out of scope (from the note)

Proving the new scenarios can fail, turning answers into scenarios, more than one chunk in a run, readers that run at the same time, a comparer supplied by the project, `read` and `compare` in a project's own graph, and the viewer.
