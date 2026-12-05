# Piece 3: The Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build airlock's engine, which drives one ticket from a tickets folder to a passed gate and an open pull request with no manual step, and prove it on the toy project.

**Architecture:** A new Python package, `airlock-engine` (command `airlock`), walks a small graph declared in `lanes.yaml`. Each stage is a function that returns one signal; the runner records every step in an append-only SQLite ledger and routes on the signal. The engine holds one worker sandbox open across repair rounds through a new worker session in the sandbox package, copies each commit out, pushes it from the host, and has it validated by piece 2's two-stage validation. Status, reports and the live view only read the ledger and the files it points to.

**Tech Stack:** Python 3.14, `uv` workspace, pydantic 2, PyYAML, SQLite (standard library), pytest, git, `gh`, OpenShell 0.1.11 with the MicroVM driver, Claude Code 2.1.314 in the sandbox image.

**Spec:** `docs/specs/2026-12-04-piece3-engine-design.md` in the planning repo (`<workspace>`). Read it, `docs/spikes/2026-12-04-piece3-hand-run.md`, `docs/spikes/2026-12-05-piece3-checks.md` and `airlock/docs/interfaces.md` before starting.

## Global Constraints

- The repo is `<workspace>/airlock`, pushed to private GitHub repo `floyda/airlock`. All commands run from that folder unless a step says otherwise. Work on a branch, `piece3-engine`, in a worktree; merge to `main` only after the final review.
- `git config user.email` in every repo and clone is `2824846+floyda@users.noreply.github.com`.
- Python `>=3.14`. Runtime dependencies of the engine: `pydantic>=2.12`, `pyyaml>=6.0.2`, `airlock-sandbox`. Test dependency: `pytest>=8`. Nothing else.
- Nothing in the repo mentions licences, issuers, verifiers or entitlements. `uv run python tools/check_generic.py` must pass before every commit.
- Nothing under any `holdouts/` folder, and nothing from a scorecard except the verdict list, is ever copied into a worker sandbox, put in a prompt, or shown by `watch`. `crossing.py` is the only module that builds text for a worker.
- No credential (subscription token, API key, GitHub login) is ever printed, logged, written to the ledger, put in a prompt, or committed. Andy creates the credential files himself.
- No GitHub credential enters any sandbox. The host never pushes to a base branch, never force-pushes, never merges.
- Every sandbox the code creates is deleted, whatever happens.
- A missing scorecard is never read as "not met".
- Faults are told apart by structured values (exit statuses, OpenShell's phase, Claude Code's result fields), never by matching message text.
- `status`, `report`, `watch` and `list` never write to the ledger.
- No product code for the demo is written in this piece.
- End every commit message with `Co-Authored-By: Claude <noreply@anthropic.com>`.
- Run tests with `uv run pytest -q`. Tests that need OpenShell carry `@pytest.mark.sandbox` and run only with `uv run pytest -m sandbox -q`. Tests that spend money or touch GitHub carry `@pytest.mark.real` and run only when a step says so.

## Rulings made while planning

Places where the plan settles something the design left open or changes a detail. Each costs little to reverse.

| Ruling | Why |
|---|---|
| A build command that runs past its limit gives the signal `build_failed`, as in piece 2. Only the test stage running past `stage_minutes` is a retried fault | A hanging build is a fault in the work; retrying it twice and then stopping the run would hide that from the worker |
| A second forge kind, `local`, whose repo is a path to a bare repository and whose "pull request" is a line in a JSON file beside it | The design calls for scripted-worker tests against a local bare repo |
| The `implement` stage takes a setting `program` (default `["claude"]`) | It is how the scripted worker stands in for Claude Code |
| A fault that restarts a worker restarts the **iteration** from its first stage, under the same iteration number | The lost sandbox held the work, so `collect` cannot be retried alone |
| A token found in a repo copied out of a worker (`secret_in_repo`) stops the run | The design's fault table has no row for it; piece 2 withholds such a repo |
| A resume writes a second `run_started` event with `resumed: true` and the new graph hash | The design says the new hash is recorded but names no event |
| Per-stage files other than the trajectory go in `stage-<seq>/` in the run's folder | Keeps each stage's files apart; `<seq>` is the stage's `stage_started` number |
| The harness fix in Task 1 is part of this piece | Found by the pre-plan checks; a hanging program would hold `validate` for an hour |
| `model_call` events carry the call's input and cache figures; a stage's output tokens come from Claude Code's closing line | The per-call output count in the stream is an early one (see the checks spike) |

## Who does what

| Tasks | Who | Notes |
|---|---|---|
| 1 to 5 | Lead | In order. Tasks 1 to 4 change the harness and sandbox packages; Task 5 creates the engine package. |
| 6, 7 | Teammate A: lanes, tickets, graph | Own worktree, branch `track/graph`. |
| 8, 9 | Teammate B: crossing, prompts, worker reader | Own worktree, branch `track/worker`. |
| 10 | Teammate C: git and forge | Own worktree, branch `track/forge`. |
| 11 to 18 | Lead | Merges the tracks, then in order. |
| 19 | Lead with Andy | Spends money, opens a pull request, needs Andy's API key file. |
| 20 | Lead | Then stop and review with Andy. |

Teammates start after Task 5 is committed and touch only the files their tasks list, so the branches merge without conflicts. No teammate reads anything under `examples/toy/holdouts/`.

## Review Focus

Inputs the design implies but does not spell out. Each has a test in the task named.

1. A worker rewrites history or leaves only uncommitted changes: `collect` reports `no_commit` and never moves the branch backwards. (Task 12)
2. A scorecard whose scenario ids and reasons contain text that looks like a verdict: none of it reaches a prompt. (Task 8)
3. The engine is killed between a push and the ledger write: `resume` neither opens a second pull request nor pushes a different commit. (Task 14)
4. Claude Code prints a line that is not JSON, or ends without a closing `result` line: the stage is a fault, not a pass, and the trajectory keeps the line. (Task 9)
5. `watch` is started on a run whose trajectory file's last line is half-written: it prints nothing for that line until it is complete, and does not crash. (Task 16)

---

### Task 1: The harness ends a step whose group kill is refused

A sandbox refuses a signal to a process group. Today the harness ignores the refusal and then waits without limit. See `docs/spikes/2026-12-05-piece3-checks.md`.

**Files:**
- Create: `harness/src/airlock_harness/procs.py`
- Modify: `harness/src/airlock_harness/runner.py:183-189`, `harness/src/airlock_harness/generators.py:39-45`
- Modify: `docs/interfaces.md` (section "What the harness does not defend against")
- Test: `harness/tests/test_procs.py`, `images/tests/test_sandbox_validate.py`

**Interfaces:**
- Produces: `airlock_harness.procs.kill_tree(proc: subprocess.Popen) -> None`. Returns once the process has ended.

- [ ] **Step 1: Create the branch and worktree**

```bash
git worktree add ../airlock-wt/piece3 -b piece3-engine
cd ../airlock-wt/piece3
git config user.email 2824846+floyda@users.noreply.github.com
uv sync
```

All later steps run in `../airlock-wt/piece3`.

- [ ] **Step 2: Write the failing test**

`harness/tests/test_procs.py`:

```python
import os
import signal
import subprocess
import time

from airlock_harness import procs


def test_the_group_is_killed_where_that_is_allowed():
    proc = subprocess.Popen(["sh", "-c", "sleep 60 & wait"], start_new_session=True)
    time.sleep(0.2)
    procs.kill_tree(proc)
    assert proc.returncode == -signal.SIGKILL


def test_the_process_is_still_killed_when_the_group_kill_is_refused(monkeypatch):
    def refuse(pid, sig):
        raise PermissionError(1, "Operation not permitted")

    monkeypatch.setattr(os, "killpg", refuse)
    proc = subprocess.Popen(["sleep", "60"], start_new_session=True)
    started = time.monotonic()
    procs.kill_tree(proc)
    assert proc.returncode == -signal.SIGKILL
    assert time.monotonic() - started < 5


def test_a_process_that_has_already_ended_is_left_alone():
    proc = subprocess.Popen(["true"], start_new_session=True)
    proc.wait()
    procs.kill_tree(proc)
    assert proc.returncode == 0
```

- [ ] **Step 3: Run it to see it fail**

Run: `uv run pytest harness/tests/test_procs.py -q`
Expected: FAIL, `ImportError: cannot import name 'procs'`

- [ ] **Step 4: Write `procs.py`**

```python
"""Ending a process the harness started."""
from __future__ import annotations

import os
import signal
import subprocess


def kill_tree(proc: subprocess.Popen) -> None:
    """Kill the process and, where the system allows it, its whole group. Returns once it has ended."""
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    except PermissionError:
        # A sandbox can refuse a signal to a group. The process itself can still be killed;
        # children it left behind cannot, and go when the sandbox is deleted.
        if proc.poll() is None:
            proc.kill()
    proc.wait()
```

- [ ] **Step 5: Use it in the runner and the generators**

In `harness/src/airlock_harness/runner.py`, add `procs` to the package imports (`from . import compare, procs, recorder` — keep whatever else the line already imports) and replace

```python
        finally:
            # Kill the whole group, so children the program left behind go too.
            try:
                os.killpg(proc.pid, signal.SIGKILL)
            except (ProcessLookupError, PermissionError):
                pass
            proc.wait()
```

with

```python
        finally:
            # Kill the whole group, so children the program left behind go too.
            procs.kill_tree(proc)
```

In `harness/src/airlock_harness/generators.py`, add `from . import procs` and replace

```python
        finally:
            try:
                os.killpg(proc.pid, signal.SIGKILL)
            except (ProcessLookupError, PermissionError):
                pass
            proc.wait()
```

with

```python
        finally:
            procs.kill_tree(proc)
```

Remove `import signal` from either file if nothing else there uses it.

- [ ] **Step 6: Run the harness tests**

Run: `uv run pytest harness -q`
Expected: PASS, all tests

- [ ] **Step 7: Write the sandbox test**

Append to `images/tests/test_sandbox_validate.py`:

```python
def test_a_program_that_hangs_is_ended_at_its_time_limit(tmp_path):
    import time

    src = tmp_path / "src"
    src.mkdir()
    (src / "build.sh").write_text("mkdir -p out/bin\nprintf '#!/bin/sh\\nsleep 600\\n' > out/bin/hang\nchmod +x out/bin/hang\n")
    tests = tmp_path / "tests"
    (tests / "scenarios").mkdir(parents=True)
    (tests / "airlock.yaml").write_text("project: hang\ncriteria: [AC-01]\nentry_points:\n  hang: bin/hang\n")
    (tests / "scenarios" / "hang.yaml").write_text(
        "id: hang\ncriteria: [AC-01]\nsteps:\n  - run: hang\n    timeout: 2\n    expect:\n      exit: 0\n")
    started = time.monotonic()
    status = launcher.validate(source=src, build_cmd="sh build.sh", built_dir="out", holdouts=tests,
                               out=tmp_path / "result", label="hang")
    assert status == 1
    assert time.monotonic() - started < 240
    card = json.loads((tmp_path / "result" / "scorecard.json").read_text())
    assert card["criteria"] == {"AC-01": "not_met"} and card["scenarios"][0]["reason"] == "timed out"
```

- [ ] **Step 8: Run it against the old image to see it fail**

Run: `uv run pytest -m sandbox images/tests/test_sandbox_validate.py::test_a_program_that_hangs_is_ended_at_its_time_limit -q`
Expected: FAIL on the 240-second assertion after about ten minutes (the image still holds the old harness, which waits for `sleep 600`). If it passes, the reading in the spike was wrong: stop and record that as a ruling before going on.

- [ ] **Step 9: Rebuild the image and run it again**

Run: `uv run airlock-sandbox build-image && uv run pytest -m sandbox images/tests/test_sandbox_validate.py -q`
Expected: PASS, all tests in the file

- [ ] **Step 10: Say so in the contract**

In `docs/interfaces.md`, under "What the harness does not defend against", add this bullet at the end of the list:

```markdown
- Leave a process running after a step that timed out, whenever the harness runs in a sandbox. A sandbox refuses a signal to a process group, so the harness kills only the program it started. Anything that program started lives until the sandbox is deleted.
```

- [ ] **Step 11: Commit**

```bash
uv run python tools/check_generic.py
git add harness docs/interfaces.md images/tests/test_sandbox_validate.py
git commit -m "Harness: end a timed-out step when the group kill is refused

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 2: openshell: output as it arrives, sandbox names, state

**Files:**
- Modify: `images/src/airlock_sandbox/openshell.py`
- Test: `images/tests/test_openshell_stream.py`

**Interfaces:**
- Produces:
  - `openshell.stream(name: str, argv: list[str], *, on_line: Callable[[bytes], None], timeout: int = 600) -> subprocess.CompletedProcess[bytes]`. Calls `on_line` with each line of standard output (line ending included) as it arrives. The result's `stdout` is empty; `stderr` is whole. Raises `SandboxTimeout` after `timeout` seconds.
  - `openshell.names() -> set[str]`: the names of all sandboxes the gateway lists.
  - `openshell.state_note(name: str) -> str`: the existing `_state_note`, made public. `""` when the sandbox is Ready or its state cannot be read.

- [ ] **Step 1: Write the failing tests**

`images/tests/test_openshell_stream.py`:

```python
import os
import time

import pytest

from airlock_sandbox import openshell
from airlock_sandbox.openshell import SandboxError, SandboxTimeout


@pytest.fixture
def fake_openshell(tmp_path, monkeypatch):
    """Puts a shell script named `openshell` first on PATH."""
    def install(script: str) -> None:
        path = tmp_path / "bin" / "openshell"
        path.parent.mkdir(exist_ok=True)
        path.write_text("#!/bin/sh\n" + script)
        path.chmod(0o755)
        monkeypatch.setenv("PATH", f"{path.parent}{os.pathsep}{os.environ['PATH']}")
    return install


def test_lines_are_handed_over_as_they_arrive(fake_openshell):
    fake_openshell("echo one; sleep 1; echo two; echo oops >&2; exit 3\n")
    seen: list[tuple[bytes, float]] = []
    started = time.monotonic()
    result = openshell.stream("sb", ["anything"], on_line=lambda line: seen.append((line, time.monotonic() - started)))
    assert [line for line, _ in seen] == [b"one\n", b"two\n"]
    assert seen[1][1] - seen[0][1] > 0.5
    assert result.returncode == 3 and result.stdout == b"" and result.stderr == b"oops\n"


def test_the_command_is_passed_after_the_exec_flags(fake_openshell):
    fake_openshell('echo "$@"\n')
    seen: list[bytes] = []
    openshell.stream("sb-1", ["sh", "-c", "true"], on_line=seen.append)
    assert seen == [b"sandbox exec -n sb-1 --no-tty --no-login-shell -- sh -c true\n"]


def test_a_command_that_runs_too_long_is_a_timeout_and_is_ended(fake_openshell):
    fake_openshell("echo started; exec sleep 30\n")
    seen: list[bytes] = []
    started = time.monotonic()
    with pytest.raises(SandboxTimeout, match="did not finish in 1s"):
        openshell.stream("sb", ["x"], on_line=seen.append, timeout=1)
    assert seen == [b"started\n"] and time.monotonic() - started < 10


def test_a_failing_callback_ends_the_command_and_is_raised(fake_openshell):
    fake_openshell("echo one; exec sleep 30\n")

    def boom(line):
        raise RuntimeError("no")

    started = time.monotonic()
    with pytest.raises(RuntimeError):
        openshell.stream("sb", ["x"], on_line=boom)
    assert time.monotonic() - started < 10


def test_a_missing_openshell_is_a_sandbox_error_when_streaming(monkeypatch, tmp_path):
    monkeypatch.setenv("PATH", str(tmp_path))
    with pytest.raises(SandboxError, match="not installed"):
        openshell.stream("sb", ["x"], on_line=lambda line: None)


def test_names_lists_every_sandbox(fake_openshell):
    fake_openshell("printf 'NAME  PHASE\\nairlock-worker-1a2b  Ready\\nairlock-test-9f00  Error\\n'\n")
    assert openshell.names() == {"airlock-worker-1a2b", "airlock-test-9f00"}


def test_names_is_empty_when_there_are_none(fake_openshell):
    fake_openshell("echo 'No sandboxes found.'\n")
    assert openshell.names() == set()


def test_the_state_note_is_public(fake_openshell):
    fake_openshell("""echo '{"phase": "Error", "exit_code": 143, "conditions": []}'\n""")
    assert openshell.state_note("sb") == "phase Error, exit code 143"
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest images/tests/test_openshell_stream.py -q`
Expected: FAIL, `AttributeError: module 'airlock_sandbox.openshell' has no attribute 'stream'` (and `names`, `state_note`)

- [ ] **Step 3: Add the three functions**

In `images/src/airlock_sandbox/openshell.py`, add `import threading` and change `from collections.abc import Iterator, Sequence` to `from collections.abc import Callable, Iterator, Sequence`.

Rename `_state_note` to `state_note` everywhere in the file (its definition and the call in `_explained`), and wherever a test calls it by name (`images/tests/test_sandbox_exec.py` does, and `images/tests/test_openshell.py` may).

Add after `exec`:

```python
def stream(name: str, argv: list[str], *, on_line: Callable[[bytes], None], timeout: int = 600) -> subprocess.CompletedProcess[bytes]:
    """Like exec, but each line of standard output is handed to on_line as it arrives.

    The result's stdout is empty. A command still running after timeout seconds is a SandboxTimeout;
    only the local openshell process is ended, so the caller must end the command inside the sandbox.
    """
    args = ["openshell", "sandbox", "exec", "-n", name, "--no-tty", "--no-login-shell", "--", *argv]
    try:
        proc = subprocess.Popen(args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    except FileNotFoundError:
        raise SandboxError("openshell is not installed") from None
    expired = threading.Event()

    def expire() -> None:
        expired.set()
        proc.kill()

    errors: list[bytes] = []
    reader = threading.Thread(target=lambda: errors.append(proc.stderr.read()), daemon=True)
    timer = threading.Timer(timeout, expire)
    reader.start()
    timer.start()
    try:
        for line in proc.stdout:
            on_line(line)
        proc.wait()
    finally:
        timer.cancel()
        if proc.poll() is None:
            proc.kill()
            proc.wait()
        reader.join(5)
    if expired.is_set():
        raise SandboxTimeout(f"openshell sandbox exec did not finish in {timeout}s", b"", b"".join(errors))
    return subprocess.CompletedProcess(args, proc.returncode, b"", b"".join(errors))


def names() -> set[str]:
    """The names of all sandboxes the gateway lists."""
    found: set[str] = set()
    for line in _checked("sandbox", "list").stdout.decode().splitlines():
        words = line.split()
        if len(words) >= 2 and words[0] != "NAME" and not line.startswith("No sandboxes"):
            found.add(words[0])
    return found
```

- [ ] **Step 4: Run the tests**

Run: `uv run pytest images -q`
Expected: PASS, all tests

- [ ] **Step 5: Check streaming against a real sandbox**

Append to `images/tests/test_sandbox_exec.py` (it already imports `openshell`, `paths` and marks the file `sandbox`; reuse the file's own helper for starting a sandbox if it has one, otherwise use the `with` shown):

```python
def test_output_reaches_the_host_while_the_command_is_still_running():
    import time

    with openshell.sandbox("airlock-stream", image=paths.IMAGE, policy=paths.POLICIES / "validator.yaml") as sb:
        seen: list[float] = []
        started = time.monotonic()
        result = openshell.stream(sb, ["sh", "-c", "echo a; sleep 3; echo b"],
                                  on_line=lambda line: seen.append(time.monotonic() - started))
    assert result.returncode == 0 and len(seen) == 2 and seen[1] - seen[0] > 2
```

Run: `uv run pytest -m sandbox images/tests/test_sandbox_exec.py -q`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
uv run python tools/check_generic.py
git add images
git commit -m "openshell: output as it arrives, sandbox names, public state note

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 3: A worker sandbox that is held open

**Files:**
- Create: `images/src/airlock_sandbox/guard.py`, `images/src/airlock_sandbox/session.py`
- Modify: `images/src/airlock_sandbox/launcher.py` (`worker` rebuilt on the session; `_redact` and `_scan_repo` move to `guard`), `images/src/airlock_sandbox/paths.py`
- Modify: `images/tests/test_launcher.py` (the fake gains `stream` and `state_note`)
- Modify: `docs/interfaces.md`
- Test: `images/tests/test_session.py`, `images/tests/test_sandbox_session.py`

**Interfaces:**
- Consumes: `openshell.stream`, `openshell.state_note` (Task 2).
- Produces, in `airlock_sandbox.session`:
  - `Credential(kind: str, secret: str)`; `kind` is `"subscription"` or `"api_key"`.
  - `Ran(exit_code: int | None, stdout: bytes, stderr: bytes, timed_out: bool = False, secret_seen: bool = False)`.
  - `open_worker(*, repo: Path, spec: Path, credential: Credential | None = None, image: str = paths.IMAGE, on_start: Callable[[str], None] | None = None) -> WorkerSession`.
  - `WorkerSession.name: str`; `.run(command: list[str], *, timeout: int = 3600, on_line: Callable[[bytes], None] | None = None) -> Ran`; `.pull_repo(dest: Path) -> str | None` (why the repo was withheld, or `None`); `.state() -> str`; `.close() -> None`. Also a context manager.
- Produces, in `airlock_sandbox.guard`: `redact(data: bytes, secret: str) -> bytes`, `scan_repo(root: Path, secret: str) -> str | None`.
- `launcher.worker` keeps its signature and its contract. **Every existing test in `images/tests/test_launcher.py` must pass without its assertions being changed.** If one fails, the new code is wrong.

- [ ] **Step 1: Teach the test fake the two new calls**

In `images/tests/test_launcher.py`, in `FakeSandboxes.__init__` add:

```python
        self.state = ""                      # what state_note reports
```

Add these methods to `FakeSandboxes`, after `exec`:

```python
    def stream(self, name, argv, *, on_line, timeout=600):
        proc = self.exec(name, argv, timeout=timeout)
        for line in proc.stdout.splitlines(keepends=True):
            on_line(line)
        return subprocess.CompletedProcess(argv, proc.returncode, b"", proc.stderr)

    def state_note(self, name):
        return self.state
```

and change the fixture's first loop to:

```python
    for name in ("sandbox", "exec", "stream", "state_note", "provider"):
        monkeypatch.setattr(launcher.openshell, name, getattr(fake, name))
```

- [ ] **Step 2: Write the failing tests**

`images/tests/test_session.py`:

```python
import subprocess
from pathlib import Path

import pytest

from airlock_sandbox import session
from airlock_sandbox.openshell import SandboxError
from test_launcher import FakeSandboxes, fake  # noqa: F401  (the fixture)


def open_worker(tmp_path, **over):
    args = dict(repo=tmp_path / "repo", spec=tmp_path / "spec")
    return session.open_worker(**(args | over))


def test_opening_starts_one_sandbox_and_puts_the_repo_and_spec_in_it(fake, tmp_path):
    started: list[str] = []
    sb = open_worker(tmp_path, on_start=started.append)
    assert started == [sb.name] and sb.name in fake.alive
    assert [e for e in fake.log if e[0] in ("create", "push")] == [
        ("create", "airlock-worker", "worker.yaml", [], []), ("push", "/sandbox/repo"), ("push", "/sandbox/spec")]
    sb.close()
    assert fake.alive == set()


def test_a_credential_goes_to_a_provider_and_never_into_the_sandbox(fake, tmp_path):
    sb = open_worker(tmp_path, credential=session.Credential("subscription", "tok-12345"))
    assert ("provider", "airlock-model", "airlock-model.json", {"CLAUDE_CODE_OAUTH_TOKEN": "tok-12345"}) in fake.log
    assert ("create", "airlock-worker", "worker.yaml", [], ["airlock-model"]) in fake.log
    sb.close()


def test_a_failure_while_opening_deletes_the_sandbox(fake, tmp_path, monkeypatch):
    def broken(name, local, dest):
        raise SandboxError("upload failed")

    monkeypatch.setattr(session.transfer, "push_dir", broken)
    with pytest.raises(SandboxError, match="upload failed"):
        open_worker(tmp_path)
    assert fake.alive == set()


def test_several_commands_run_in_the_same_sandbox(fake, tmp_path):
    sb = open_worker(tmp_path)
    first = sb.run(["agent", "one"])
    second = sb.run(["agent", "two"])
    execs = [e[1] for e in fake.log if e[0] == "exec"]
    assert len(execs) == 2 and execs[0].endswith("sh agent one") and execs[1].endswith("sh agent two")
    assert "/tmp/airlock-run.pid" in execs[0] and "cd /sandbox/repo" in execs[0]
    assert first == session.Ran(0, b"out", b"err") and second.exit_code == 0
    assert len([e for e in fake.log if e[0] == "create"]) == 1
    sb.close()


def test_output_is_redacted_and_the_sighting_is_reported(fake, tmp_path):
    fake.stdout, fake.stderr = b"a tok-12345 b", b"clean"
    sb = open_worker(tmp_path, credential=session.Credential("subscription", "tok-12345"))
    ran = sb.run(["agent"])
    assert ran.stdout == b"a <redacted> b" and ran.stderr == b"clean" and ran.secret_seen is True
    sb.close()


def test_lines_are_redacted_before_the_caller_sees_them(fake, tmp_path):
    fake.stdout = b"one\ntok-12345 two\n"
    sb = open_worker(tmp_path, credential=session.Credential("subscription", "tok-12345"))
    seen: list[bytes] = []
    ran = sb.run(["agent"], on_line=seen.append)
    assert seen == [b"one\n", b"<redacted> two\n"] and ran.stdout == b"" and ran.secret_seen is True
    sb.close()


def test_a_command_past_its_limit_is_ended_inside_the_sandbox_which_stays_up(fake, tmp_path):
    fake.timeout_on = "agent"
    sb = open_worker(tmp_path)
    ran = sb.run(["agent"], timeout=5)
    assert ran.timed_out is True and ran.exit_code is None and ran.stdout == b"partial"
    last = [e[1] for e in fake.log if e[0] == "exec"][-1]
    assert "kill -KILL" in last and "/tmp/airlock-run.pid" in last
    assert sb.name in fake.alive
    sb.close()


def test_the_repo_is_copied_out_when_it_is_clean(fake, tmp_path):
    tree = tmp_path / "tree"
    tree.mkdir()
    (tree / "a.txt").write_text("hello")
    fake.repo_tree = tree
    sb = open_worker(tmp_path, credential=session.Credential("subscription", "tok-12345"))
    assert sb.pull_repo(tmp_path / "got") is None
    assert (tmp_path / "got" / "a.txt").read_text() == "hello"
    sb.close()


def test_a_repo_holding_the_secret_is_withheld(fake, tmp_path):
    tree = tmp_path / "tree"
    tree.mkdir()
    (tree / "a.txt").write_text("x tok-12345 y")
    fake.repo_tree = tree
    sb = open_worker(tmp_path, credential=session.Credential("subscription", "tok-12345"))
    assert sb.pull_repo(tmp_path / "got") == "the token is in a file's contents"
    assert not (tmp_path / "got").exists()
    sb.close()


def test_the_destination_must_not_exist(fake, tmp_path):
    sb = open_worker(tmp_path)
    (tmp_path / "got").mkdir()
    with pytest.raises(ValueError, match="already exists"):
        sb.pull_repo(tmp_path / "got")
    sb.close()


def test_the_state_is_the_sandboxes_and_closing_twice_is_harmless(fake, tmp_path):
    sb = open_worker(tmp_path)
    fake.state = "phase Error, exit code 143"
    assert sb.state() == "phase Error, exit code 143"
    sb.close()
    sb.close()
    assert fake.alive == set()
```

- [ ] **Step 3: Run them to see them fail**

Run: `uv run pytest images/tests/test_session.py -q`
Expected: FAIL, `ImportError: cannot import name 'session'`

- [ ] **Step 4: Write `guard.py`**

Move the bodies of `_redact` and `_scan_repo` out of `launcher.py`, unchanged, under their new names:

```python
"""Keeps a secret from leaving the host in a worker's output or repo."""
from __future__ import annotations

import os
import subprocess
from pathlib import Path


def redact(data: bytes, secret: str) -> bytes:
    """The data with every copy of the secret replaced."""
    return data.replace(secret.encode(), b"<redacted>") if secret else data


def scan_repo(root: Path, secret: str) -> str | None:
    """Why the repo must not leave the host, or None if the secret appears nowhere in it.

    Checks path names, file contents, symlink targets and git objects (loose and packed).
    Encoded copies (base64, gzip, a secret split across files) are not detected; that is
    accepted for this piece. Any failure to check git counts as a hit.
    """
    for path in root.rglob("*"):
        if secret in str(path.relative_to(root)):
            return "the token is in a path name"
        if path.is_symlink():
            if secret in os.readlink(path):
                return "the token is in a symlink target"
        elif path.is_file() and secret.encode() in path.read_bytes():
            return "the token is in a file's contents"
    if (root / ".git").exists():
        try:
            listing = subprocess.run(
                ["git", "-C", str(root), "cat-file", "--batch-all-objects", "--batch"],
                capture_output=True, check=False,
            )
        except OSError:
            return "the git objects could not be checked"
        if listing.returncode != 0:
            return "the git objects could not be checked"
        if secret.encode() in listing.stdout:
            return "the token is in a git object"
    return None
```

- [ ] **Step 5: Add the credential table to `paths.py`**

Append:

```python
# kind of credential -> (provider name, profile file, environment variable the provider fills)
CREDENTIALS = {"subscription": (PROVIDER, PROFILE, TOKEN_ENV)}
```

- [ ] **Step 6: Write `session.py`**

```python
"""A worker sandbox that is held open: run several commands in it, copy its repo out, then close it."""
from __future__ import annotations

import shutil
import sys
import tempfile
from collections.abc import Callable
from contextlib import ExitStack
from dataclasses import dataclass
from pathlib import Path

from . import guard, openshell, paths, transfer
from .openshell import SandboxError, SandboxTimeout

PID_FILE = "/tmp/airlock-run.pid"
# Claude Code needs a home folder it can write; the image's own is read-only.
RUN = f'mkdir -p /tmp/home && export HOME=/tmp/home && cd /sandbox/repo && echo $$ > {PID_FILE} && exec "$@"'
# A sandbox refuses a signal to a process group, so the command's tree is ended one process at a time.
STOP = (f'p=$(cat {PID_FILE} 2>/dev/null) || exit 0; '
        'tree() { kill -STOP "$1" 2>/dev/null; for c in $(pgrep -P "$1"); do tree "$c"; done; '
        'kill -KILL "$1" 2>/dev/null; }; tree "$p"; exit 0')


@dataclass(frozen=True)
class Credential:
    kind: str    # "subscription" or "api_key"
    secret: str


@dataclass(frozen=True)
class Ran:
    exit_code: int | None        # None when the command was ended at its time limit
    stdout: bytes                # redacted; empty when the lines went to on_line
    stderr: bytes                # redacted
    timed_out: bool = False
    secret_seen: bool = False    # the secret was in the output before it was redacted


class WorkerSession:
    """One worker sandbox. The secret never enters it; output and the repo are checked for it all the same."""

    def __init__(self, name: str, stack: ExitStack, secret: str) -> None:
        self.name = name
        self._stack = stack
        self._secret = secret

    def __enter__(self) -> WorkerSession:
        return self

    def __exit__(self, *exc_info: object) -> bool | None:
        # An error leaving the block passes through the sandbox, which adds why it was not Ready.
        return self._stack.__exit__(*exc_info)

    def _holds(self, data: bytes) -> bool:
        return bool(self._secret) and self._secret.encode() in data

    def run(self, command: list[str], *, timeout: int = 3600,
            on_line: Callable[[bytes], None] | None = None) -> Ran:
        """Run a command in the repo. With on_line, each line of its output is handed over as it arrives."""
        argv = ["sh", "-c", RUN, "sh", *command]
        seen = False

        def redacted(line: bytes) -> None:
            nonlocal seen
            seen = seen or self._holds(line)
            on_line(guard.redact(line, self._secret))

        try:
            if on_line is None:
                proc = openshell.exec(self.name, argv, timeout=timeout)
            else:
                proc = openshell.stream(self.name, argv, on_line=redacted, timeout=timeout)
        except SandboxTimeout as exc:
            try:
                openshell.exec(self.name, ["sh", "-c", STOP], timeout=60)
            except SandboxError:
                pass  # the sandbox is gone; the caller finds that out from state()
            seen = seen or self._holds(exc.stdout) or self._holds(exc.stderr)
            return Ran(None, guard.redact(exc.stdout, self._secret), guard.redact(exc.stderr, self._secret),
                       timed_out=True, secret_seen=seen)
        seen = seen or self._holds(proc.stdout) or self._holds(proc.stderr)
        return Ran(proc.returncode, guard.redact(proc.stdout, self._secret), guard.redact(proc.stderr, self._secret),
                   secret_seen=seen)

    def pull_repo(self, dest: Path) -> str | None:
        """Copy /sandbox/repo to dest. Returns why it was withheld, or None when it was delivered."""
        if dest.exists():
            raise ValueError(f"{dest} already exists")
        with tempfile.TemporaryDirectory() as tmp:
            stage = Path(tmp) / "repo"
            transfer.pull_dir(self.name, "/sandbox/repo", stage)
            withheld = guard.scan_repo(stage, self._secret) if self._secret else None
            if withheld is None:
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.move(stage, dest)
        return withheld

    def state(self) -> str:
        """Why the sandbox is not Ready, or "" when it is Ready or cannot be asked."""
        return openshell.state_note(self.name)

    def close(self) -> None:
        self._stack.close()


def open_worker(*, repo: Path, spec: Path, credential: Credential | None = None, image: str = paths.IMAGE,
                on_start: Callable[[str], None] | None = None) -> WorkerSession:
    """Start a worker sandbox holding one repo and its spec. The caller must close it."""
    providers: list[str] = []
    if credential is not None:
        # The provider holds the secret; the sandbox gets a placeholder. Without one there is no way out at all.
        provider, profile, env = paths.CREDENTIALS[credential.kind]
        openshell.provider(provider, profile=profile, credential={env: credential.secret})
        providers = [provider]
    stack = ExitStack()
    try:
        name = stack.enter_context(openshell.sandbox("airlock-worker", image=image,
                                                     policy=paths.POLICIES / "worker.yaml", providers=providers))
        if on_start is not None:
            on_start(name)
        transfer.push_dir(name, repo, "/sandbox/repo")
        transfer.push_dir(name, spec, "/sandbox/spec")
    except BaseException:
        stack.__exit__(*sys.exc_info())
        raise
    return WorkerSession(name, stack, credential.secret if credential is not None else "")
```

- [ ] **Step 7: Rebuild `launcher.worker` on the session**

In `images/src/airlock_sandbox/launcher.py`:

Change the package import to `from . import guard, openshell, paths, session, transfer`. Delete the constant `WORKER`, and the functions `_redact` and `_scan_repo`. In `_without`, replace both uses of `_redact` with `guard.redact`. Replace `_keep_output` and `worker` with:

```python
def _keep_output(out: Path, ran: session.Ran) -> None:
    """Write the command's output into out. It is already redacted."""
    (out / "stdout.txt").write_bytes(ran.stdout)
    (out / "stderr.txt").write_bytes(ran.stderr)


def worker(*, repo: Path, spec: Path, command: list[str], out: Path, image: str = paths.IMAGE,
           token_file: Path | None = paths.TOKEN_FILE, timeout: int = 3600) -> WorkerResult:
    """Run a command in a worker sandbox holding one repo and its spec.

    The token is handed to a provider and never enters the sandbox, which sees a placeholder.
    As a backstop, the repo is pulled into a temporary folder, scanned, and moved into out only
    when the token appears nowhere in it. Output is redacted in memory before anything is written.
    If anything fails, out is left without the repo. The output files stay (redacted) when the
    command had finished, and are absent when it had not.
    """
    token = token_file.read_text().strip() if token_file is not None and token_file.is_file() else ""
    if (out / "repo").exists():
        raise ValueError(f"{out / 'repo'} already exists; give an empty output folder")
    out.mkdir(parents=True, exist_ok=True)
    credential = session.Credential("subscription", token) if token else None
    ran: session.Ran | None = None
    try:
        with session.open_worker(repo=repo, spec=spec, credential=credential, image=image) as sb:
            ran = sb.run(command, timeout=timeout)
            if ran.timed_out:
                raise openshell.SandboxTimeout(f"the command timed out after {timeout}s")
            withheld = sb.pull_repo(out / "repo")
        _keep_output(out, ran)
    except SandboxError as exc:
        _discard(out)
        if ran is not None and not ran.timed_out:
            _keep_output(out, ran)
        # An error from inside the sandbox can quote a file name or output the worker chose.
        raise _without(exc, token) from None
    except BaseException:
        _discard(out)
        if ran is not None and not ran.timed_out:
            _keep_output(out, ran)
        raise
    return WorkerResult(ran.exit_code, token_seen=ran.secret_seen or withheld is not None, withheld=withheld)
```

Remove imports the file no longer uses (`os`, and `tempfile`/`shutil` only if `validate` and `_discard` do not use them; they do, so they stay).

- [ ] **Step 8: Run all the sandbox package's tests**

Run: `uv run pytest images -q`
Expected: PASS, every test, including all of `test_launcher.py` with no assertion changed

- [ ] **Step 9: Write the real-sandbox test**

`images/tests/test_sandbox_session.py`:

```python
"""A held-open worker sandbox, for real."""
import subprocess

import pytest

from airlock_sandbox import openshell, session

pytestmark = pytest.mark.sandbox


@pytest.fixture
def project(tmp_path):
    repo, spec = tmp_path / "repo", tmp_path / "spec"
    repo.mkdir()
    spec.mkdir()
    (spec / "SPEC.md").write_text("spec\n")
    for args in (["init", "-q", "-b", "main"], ["config", "user.email", "t@example.invalid"],
                 ["config", "user.name", "t"], ["commit", "-q", "--allow-empty", "-m", "start"]):
        subprocess.run(["git", "-C", str(repo), *args], check=True)
    return repo, spec


def test_a_session_runs_commands_in_turn_and_hands_back_the_commit(project, tmp_path):
    repo, spec = project
    with session.open_worker(repo=repo, spec=spec) as sb:
        first = sb.run(["sh", "-c", "echo one > a.txt && git add a.txt && git commit -q -m one && pwd"])
        lines: list[bytes] = []
        second = sb.run(["sh", "-c", "cat a.txt; ls /sandbox/spec"], on_line=lines.append)
        assert sb.state() == ""
        assert sb.pull_repo(tmp_path / "got") is None
        name = sb.name
    assert first.exit_code == 0 and first.stdout == b"/sandbox/repo\n"
    assert second.exit_code == 0 and lines == [b"one\n", b"SPEC.md\n"]
    log = subprocess.run(["git", "-C", str(tmp_path / "got"), "log", "--format=%s"], capture_output=True, text=True)
    assert log.stdout.split() == ["one", "start"]
    assert name not in openshell.names()


def test_a_command_past_its_limit_leaves_nothing_running_and_the_sandbox_usable(project):
    repo, spec = project
    with session.open_worker(repo=repo, spec=spec) as sb:
        ran = sb.run(["sh", "-c", "sh -c 'sleep 301' & sleep 302"], timeout=5)
        left = openshell.exec(sb.name, ["pgrep", "-f", "sleep 30"])
        after = sb.run(["echo", "still here"])
    assert ran.timed_out is True
    assert left.stdout == b""
    assert after.exit_code == 0 and after.stdout == b"still here\n"
```

Run: `uv run pytest -m sandbox images/tests/test_sandbox_session.py -q`
Expected: PASS. If the second test finds a `sleep` still running, the tree walk in `STOP` missed it: fix `STOP`, do not weaken the test.

- [ ] **Step 10: Add the session to the contract**

In `docs/interfaces.md`, after the paragraph that ends "and the spec at `/sandbox/spec`.", add:

````markdown
## A held-open worker

`airlock_sandbox.session.open_worker(repo=, spec=, credential=, on_start=)` starts a worker sandbox and returns a session. The caller must `close()` it; closing deletes the sandbox.

- `run(command, timeout=, on_line=)` runs a command in `/sandbox/repo`. It may be called any number of times. With `on_line`, each line of standard output is handed over as it arrives. Output is redacted for the credential before the caller sees it, line by line; the credential holds no line break.
- A command still running at its time limit is ended inside the sandbox, one process at a time, and `run` returns with `timed_out` set. The sandbox stays up.
- `pull_repo(dest)` copies the repo out and scans it. It returns `None`, or the reason the repo was withheld.
- `state()` returns why the sandbox is not Ready, or `""`.
- `on_start` is called with the sandbox's name as soon as it exists, so a caller can record it before anything else can fail.
````

- [ ] **Step 11: Commit**

```bash
uv run python tools/check_generic.py
git add images docs/interfaces.md
git commit -m "A worker sandbox that is held open; the worker command rebuilt on it

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 4: Validation reports its sandboxes; a provider for an API key

**Files:**
- Create: `images/providers/airlock-model-key.json`
- Modify: `images/src/airlock_sandbox/launcher.py` (`validate`), `images/src/airlock_sandbox/paths.py`
- Modify: `docs/interfaces.md`, `docs/openshell-notes.md`
- Test: `images/tests/test_launcher.py`, `images/tests/test_session.py`

**Interfaces:**
- Produces:
  - `launcher.validate(..., on_start: Callable[[str, str], None] | None = None, test_limit: int = 3600)`. `on_start(role, name)` is called as each sandbox starts, with role `"build"` or `"test"`. The harness run is given `test_limit` seconds; past it, `validate` raises `SandboxTimeout`.
  - `paths.CREDENTIALS["api_key"] == ("airlock-model-key", <profile path>, "ANTHROPIC_API_KEY")`.

- [ ] **Step 1: Write the failing tests**

Append to `images/tests/test_launcher.py`:

```python
def test_validation_reports_each_sandbox_as_it_starts(fake, tmp_path):
    started: list[tuple[str, str]] = []
    assert validate(tmp_path, on_start=lambda role, name: started.append((role, name))) == 0
    assert [role for role, _ in started] == ["build", "test"]
    assert started[0][1].startswith("airlock-build") and started[1][1].startswith("airlock-test")


def test_a_test_stage_past_its_limit_is_a_timeout_not_a_verdict(fake, tmp_path):
    fake.timeout_on = "airlock-harness run"
    with pytest.raises(SandboxTimeout):
        validate(tmp_path, test_limit=7)
    assert not (tmp_path / "result" / "scorecard.json").exists()
    assert fake.alive == set()


def test_the_test_limit_is_the_harness_runs_time_limit(fake, tmp_path, monkeypatch):
    limits: dict[str, int] = {}
    real = fake.exec

    def spy(name, argv, *, timeout=600):
        limits[" ".join(argv)[:19]] = timeout
        return real(name, argv, timeout=timeout)

    monkeypatch.setattr(launcher.openshell, "exec", spy)
    validate(tmp_path, test_limit=7)
    assert limits["airlock-harness run"] == 7
```

Append to `images/tests/test_session.py`:

```python
def test_an_api_key_goes_to_its_own_provider(fake, tmp_path):
    sb = open_worker(tmp_path, credential=session.Credential("api_key", "key-98765"))
    assert ("provider", "airlock-model-key", "airlock-model-key.json", {"ANTHROPIC_API_KEY": "key-98765"}) in fake.log
    assert ("create", "airlock-worker", "worker.yaml", [], ["airlock-model-key"]) in fake.log
    sb.close()
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest images/tests/test_launcher.py images/tests/test_session.py -q`
Expected: FAIL, four tests: `validate() got an unexpected keyword argument 'on_start'` / `'test_limit'`, and `KeyError: 'api_key'`

- [ ] **Step 3: Change `validate`**

In `images/src/airlock_sandbox/launcher.py` add `from collections.abc import Callable`, and change the signature to:

```python
def validate(*, source: Path, build_cmd: str, built_dir: str, holdouts: Path, out: Path,
             image: str = paths.IMAGE, label: str = "unlabelled", seed: int = 0, mutants: bool = False,
             on_start: Callable[[str, str], None] | None = None, test_limit: int = 3600) -> int:
    """Build in one sandbox, test in another. Returns the harness's exit status.

    on_start(role, name) is called as each sandbox starts; role is "build" or "test".
    """
```

Directly after `with openshell.sandbox("airlock-build", image=image, policy=policy) as sb:` add:

```python
            if on_start is not None:
                on_start("build", sb)
```

Directly after `with openshell.sandbox("airlock-test", image=image, policy=policy) as sb:` add:

```python
            if on_start is not None:
                on_start("test", sb)
```

and in the line that builds `runs`, change `timeout=3600` on the `HARNESS` call to `timeout=test_limit` (leave the `MUTANTS` call at 3600).

- [ ] **Step 4: Write the API-key provider profile**

`images/providers/airlock-model-key.json`:

```json
{
  "id": "airlock-model-key",
  "display_name": "Model API key",
  "description": "Holds a model API key outside the sandbox. A sandbox given this provider sees a placeholder; the proxy puts the real key on requests to the model API, from Claude Code only.",
  "category": "other",
  "credentials": [
    {
      "name": "ANTHROPIC_API_KEY",
      "description": "Console API key",
      "env_vars": ["ANTHROPIC_API_KEY"],
      "required": true,
      "auth_style": "header",
      "header_name": "x-api-key"
    }
  ],
  "endpoints": [
    {
      "host": "api.anthropic.com",
      "port": 443,
      "protocol": "rest",
      "access": "full",
      "enforcement": "enforce"
    }
  ],
  "binaries": ["/usr/local/lib/node_modules/@anthropic-ai/claude-code/bin/claude.exe"]
}
```

Run: `openshell profile lint -f images/providers/airlock-model-key.json`
Expected: `Provider profile lint passed.`

- [ ] **Step 5: Add it to `paths.py`**

Replace the `CREDENTIALS` line with:

```python
KEY_PROFILE = HERE / "providers" / "airlock-model-key.json"
KEY_PROVIDER = "airlock-model-key"
KEY_ENV = "ANTHROPIC_API_KEY"
# kind of credential -> (provider name, profile file, environment variable the provider fills)
CREDENTIALS = {
    "subscription": (PROVIDER, PROFILE, TOKEN_ENV),
    "api_key": (KEY_PROVIDER, KEY_PROFILE, KEY_ENV),
}
```

- [ ] **Step 6: Run the tests**

Run: `uv run pytest images -q`
Expected: PASS, all tests

- [ ] **Step 7: Update the docs**

In `docs/interfaces.md`, in the paragraph that begins "`validate` writes `scorecard.json`", add at its end: " Called from Python, `validate` takes `on_start(role, name)`, called as the build and the test sandbox start, and `test_limit`, the harness run's time limit in seconds."

In `docs/openshell-notes.md`, add a section at the end:

```markdown
## A second provider, for an API key

`images/providers/airlock-model-key.json` holds a Console API key in the same way the first holds the subscription token. The key travels in the `x-api-key` header, so the profile's credential has `auth_style: header` and `header_name: x-api-key`; Claude Code reads the placeholder from `ANTHROPIC_API_KEY`. The profile passes `openshell profile lint`. A real request through it is checked in piece 3's last task, when a key file exists.
```

- [ ] **Step 8: Commit**

```bash
uv run python tools/check_generic.py
git add images docs
git commit -m "Validation reports its sandboxes and takes a test limit; a provider for an API key

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 5: The engine package and its ledger

**Files:**
- Create: `engine/pyproject.toml`, `engine/src/airlock_engine/__init__.py`, `engine/src/airlock_engine/ledger.py`
- Create: `engine/tests/conftest.py`, `engine/tests/test_ledger.py`
- Modify: `pyproject.toml` (workspace root), `.gitignore`

**Interfaces:**
- Produces, in `airlock_engine.ledger`:
  - `Event(seq: int, at: str, kind: str, body: dict)`, `Run(run_id: str, ticket: str, lane: str, graph_hash: str, created_at: str)`.
  - `Ledger(path: Path, *, readonly: bool = False, now: Callable[[], datetime] = <UTC now>)`.
  - `.new_run(ticket: str, lane: str, graph_hash: str) -> str` (the run id, `<ticket>-<n>`); `.add(run_id: str, kind: str, body: dict) -> int` (the event's seq); `.next_seq(run_id: str) -> int`; `.events(run_id: str, after: int = 0) -> list[Event]`; `.runs() -> list[Run]` (oldest first); `.run(run_id: str) -> Run | None`; `.close()`.
- Produces, for tests: the `project` fixture in `engine/tests/conftest.py`: a folder holding `lanes.yaml`, `tickets/T-001.md`, `holdouts/airlock.yaml` and a bare repository `origin.git` whose `main` has `spec/SPEC.md` and `build.sh`.

- [ ] **Step 1: Create the package**

`engine/pyproject.toml`:

```toml
[project]
name = "airlock-engine"
version = "0.1.0"
description = "Drives a ticket through a worker, validation and repair to a pull request"
requires-python = ">=3.14"
dependencies = ["pydantic>=2.12", "pyyaml>=6.0.2", "airlock-sandbox"]

[project.scripts]
airlock = "airlock_engine.cli:main"

[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"

[tool.hatch.build.targets.wheel]
packages = ["src/airlock_engine"]

[tool.uv.sources]
airlock-sandbox = { workspace = true }
```

`engine/src/airlock_engine/__init__.py`:

```python
"""Drives a ticket through a worker, validation and repair to a pull request."""

__version__ = "0.1.0"
```

In the root `pyproject.toml`, change these lines:

```toml
[tool.uv.workspace]
members = ["harness", "images", "engine"]

[tool.uv.sources]
airlock-harness = { workspace = true }
airlock-sandbox = { workspace = true }
airlock-engine = { workspace = true }

[dependency-groups]
dev = ["pytest>=8", "airlock-harness", "airlock-sandbox", "airlock-engine"]

[tool.pytest.ini_options]
testpaths = ["harness/tests", "images/tests", "engine/tests", "examples/toy/tests", "tools"]
markers = [
    "sandbox: needs a running OpenShell gateway (slow)",
    "real: spends money or touches GitHub; run only on request",
]
addopts = "-m 'not sandbox and not real'"
```

Append to `.gitignore`:

```
.airlock/
```

Run: `uv sync`
Expected: resolves and installs `airlock-engine`

- [ ] **Step 2: Write the shared test fixture**

`engine/tests/conftest.py`:

```python
import subprocess
from pathlib import Path

import pytest

LANES = """\
version: 1
lanes:
  toy:
    repo:       {forge: local, name: origin.git, base: main}
    commit:     {name: airlock worker, email: worker@example.invalid}
    spec:       spec
    holdouts:   holdouts
    build:      {command: "sh build.sh", built_dir: out}
    tickets:    tickets
    budgets:    {iterations: 3, ticket_usd: 2.00, stage_minutes: 30}
    graph:      default
graphs:
  default:
    - {stage: intake, stop_on: [refused]}
    - {stage: prepare}
    - loop: build
      max: iterations
      body:
        - {stage: implement, model: test-model, max_turns: 5, session: continue, fresh_after: 2}
        - {stage: collect,  repeat_on: [no_commit]}
        - {stage: validate, repeat_on: [build_failed]}
        - {stage: filter,   stop_on: [untestable]}
      until: {filter: passed}
    - choice: build
      converged: [{stage: deliver}]
      exhausted: [{fail: attempts_exhausted}]
"""

TICKET = """\
---
id: T-001
title: Write the thing
gate: [AC-01, AC-02]
---
Write the thing described in `spec/SPEC.md`.
"""


def git(cwd: Path, *args: str) -> str:
    return subprocess.run(["git", "-C", str(cwd), *args], check=True, capture_output=True, text=True).stdout.strip()


@pytest.fixture
def project(tmp_path) -> Path:
    """A project folder: lanes.yaml, one ticket, a hidden-tests manifest, and a bare origin with a main branch."""
    root = tmp_path / "project"
    (root / "tickets").mkdir(parents=True)
    (root / "holdouts").mkdir()
    (root / "lanes.yaml").write_text(LANES)
    (root / "tickets" / "T-001.md").write_text(TICKET)
    (root / "holdouts" / "airlock.yaml").write_text(
        "project: thing\ncriteria: [AC-01, AC-02, AC-03]\nentry_points:\n  thing: bin/thing\n")
    seed = tmp_path / "seed"
    (seed / "spec").mkdir(parents=True)
    (seed / "spec" / "SPEC.md").write_text("# The thing\n")
    (seed / "build.sh").write_text("mkdir -p out/bin\n")
    git(seed, "init", "-q", "-b", "main")
    git(seed, "config", "user.email", "seed@example.invalid")
    git(seed, "config", "user.name", "seed")
    git(seed, "add", ".")
    git(seed, "commit", "-q", "-m", "skeleton")
    subprocess.run(["git", "clone", "-q", "--bare", str(seed), str(root / "origin.git")], check=True)
    return root
```

- [ ] **Step 3: Write the failing tests**

`engine/tests/test_ledger.py`:

```python
import sqlite3
from datetime import datetime, timedelta, timezone

import pytest

from airlock_engine.ledger import Event, Ledger


def ticking():
    """A clock that moves on one second each time it is read."""
    state = {"now": datetime(2026, 12, 5, 10, 0, 0, tzinfo=timezone.utc)}

    def now():
        state["now"] += timedelta(seconds=1)
        return state["now"]

    return now


def test_a_run_id_is_the_ticket_and_a_counter_and_is_never_reused(tmp_path):
    ledger = Ledger(tmp_path / "ledger.db")
    assert ledger.new_run("T-001", "toy", "sha256:a") == "T-001-1"
    assert ledger.new_run("T-002", "toy", "sha256:a") == "T-002-1"
    assert ledger.new_run("T-001", "toy", "sha256:b") == "T-001-2"
    assert [run.run_id for run in ledger.runs()] == ["T-001-1", "T-002-1", "T-001-2"]
    assert ledger.run("T-001-2").graph_hash == "sha256:b" and ledger.run("T-009-1") is None


def test_events_are_numbered_from_one_and_come_back_in_order(tmp_path):
    ledger = Ledger(tmp_path / "ledger.db", now=ticking())
    run = ledger.new_run("T-001", "toy", "sha256:a")
    assert ledger.next_seq(run) == 1
    assert ledger.add(run, "run_started", {"ticket": "T-001"}) == 1
    assert ledger.add(run, "stage_started", {"stage": "intake", "iteration": 0}) == 2
    assert ledger.next_seq(run) == 3
    assert ledger.events(run) == [
        Event(1, "2026-12-05T10:00:02+00:00", "run_started", {"ticket": "T-001"}),
        Event(2, "2026-12-05T10:00:03+00:00", "stage_started", {"stage": "intake", "iteration": 0}),
    ]
    assert [e.seq for e in ledger.events(run, after=1)] == [2]


def test_each_run_has_its_own_numbering(tmp_path):
    ledger = Ledger(tmp_path / "ledger.db")
    one, two = ledger.new_run("T-001", "toy", "h"), ledger.new_run("T-002", "toy", "h")
    ledger.add(one, "a", {})
    assert ledger.add(two, "b", {}) == 1 and ledger.events(one)[0].kind == "a"


def test_a_reader_sees_what_a_writer_adds_and_cannot_write(tmp_path):
    writer = Ledger(tmp_path / "ledger.db")
    run = writer.new_run("T-001", "toy", "h")
    reader = Ledger(tmp_path / "ledger.db", readonly=True)
    writer.add(run, "a", {"n": 1})
    assert [e.body for e in reader.events(run)] == [{"n": 1}]
    with pytest.raises(sqlite3.OperationalError):
        reader.add(run, "b", {})
    with pytest.raises(sqlite3.OperationalError):
        reader.new_run("T-002", "toy", "h")


def test_the_file_survives_being_closed_and_reopened(tmp_path):
    ledger = Ledger(tmp_path / "sub" / "ledger.db")
    run = ledger.new_run("T-001", "toy", "h")
    ledger.add(run, "a", {"text": "naïve — ok"})
    ledger.close()
    again = Ledger(tmp_path / "sub" / "ledger.db")
    assert again.events(run)[0].body == {"text": "naïve — ok"} and again.add(run, "b", {}) == 2
```

- [ ] **Step 4: Run them to see them fail**

Run: `uv run pytest engine/tests/test_ledger.py -q`
Expected: FAIL, `ModuleNotFoundError: No module named 'airlock_engine.ledger'`

- [ ] **Step 5: Write `ledger.py`**

```python
"""The record of every run: a SQLite file that is only ever added to."""
from __future__ import annotations

import json
import sqlite3
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS runs   (run_id TEXT PRIMARY KEY, ticket TEXT NOT NULL, lane TEXT NOT NULL,
                                   graph_hash TEXT NOT NULL, created_at TEXT NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS events (run_id TEXT NOT NULL, seq INTEGER NOT NULL, at TEXT NOT NULL,
                                   kind TEXT NOT NULL, body TEXT NOT NULL,
                                   PRIMARY KEY (run_id, seq)) STRICT;
"""


@dataclass(frozen=True)
class Event:
    seq: int
    at: str
    kind: str
    body: dict


@dataclass(frozen=True)
class Run:
    run_id: str
    ticket: str
    lane: str
    graph_hash: str
    created_at: str


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Ledger:
    """Runs and their events. Events are only ever added; status and totals are worked out by reading them."""

    def __init__(self, path: Path, *, readonly: bool = False, now: Callable[[], datetime] = _utc_now) -> None:
        self._now = now
        if readonly:
            self._db = sqlite3.connect(f"file:{path}?mode=ro", uri=True, isolation_level=None, check_same_thread=False)
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            self._db = sqlite3.connect(path, isolation_level=None, check_same_thread=False)
            # Write-ahead mode: a reader never blocks the runner.
            self._db.execute("PRAGMA journal_mode=WAL")
            self._db.executescript(SCHEMA)
        self._db.execute("PRAGMA busy_timeout=5000")

    def _stamp(self) -> str:
        return self._now().isoformat(timespec="seconds")

    def new_run(self, ticket: str, lane: str, graph_hash: str) -> str:
        self._db.execute("BEGIN IMMEDIATE")
        try:
            (count,) = self._db.execute("SELECT COUNT(*) FROM runs WHERE ticket = ?", (ticket,)).fetchone()
            run_id = f"{ticket}-{count + 1}"
            self._db.execute("INSERT INTO runs VALUES (?, ?, ?, ?, ?)", (run_id, ticket, lane, graph_hash, self._stamp()))
        except BaseException:
            self._db.execute("ROLLBACK")
            raise
        self._db.execute("COMMIT")
        return run_id

    def next_seq(self, run_id: str) -> int:
        (last,) = self._db.execute("SELECT COALESCE(MAX(seq), 0) FROM events WHERE run_id = ?", (run_id,)).fetchone()
        return last + 1

    def add(self, run_id: str, kind: str, body: dict) -> int:
        self._db.execute("BEGIN IMMEDIATE")
        try:
            seq = self.next_seq(run_id)
            self._db.execute("INSERT INTO events VALUES (?, ?, ?, ?, ?)",
                             (run_id, seq, self._stamp(), kind, json.dumps(body, ensure_ascii=False)))
        except BaseException:
            self._db.execute("ROLLBACK")
            raise
        self._db.execute("COMMIT")
        return seq

    def events(self, run_id: str, after: int = 0) -> list[Event]:
        rows = self._db.execute("SELECT seq, at, kind, body FROM events WHERE run_id = ? AND seq > ? ORDER BY seq",
                                (run_id, after))
        return [Event(seq, at, kind, json.loads(body)) for seq, at, kind, body in rows]

    def runs(self) -> list[Run]:
        return [Run(*row) for row in self._db.execute("SELECT * FROM runs ORDER BY created_at, rowid")]

    def run(self, run_id: str) -> Run | None:
        row = self._db.execute("SELECT * FROM runs WHERE run_id = ?", (run_id,)).fetchone()
        return Run(*row) if row else None

    def close(self) -> None:
        self._db.close()
```

- [ ] **Step 6: Run the tests**

Run: `uv run pytest engine -q`
Expected: PASS, 5 tests

- [ ] **Step 7: Commit**

```bash
uv run python tools/check_generic.py
git add engine pyproject.toml uv.lock .gitignore
git commit -m "Engine package and its ledger

Co-Authored-By: Claude <noreply@anthropic.com>"
```

Teammates A, B and C start here, each in its own worktree:

```bash
git worktree add ../graph -b track/graph
git worktree add ../worker -b track/worker
git worktree add ../forge -b track/forge
```

---

### Task 6: Lanes and tickets

**Files:**
- Create: `engine/src/airlock_engine/lanes.py`, `engine/src/airlock_engine/tickets.py`
- Test: `engine/tests/test_lanes.py`, `engine/tests/test_tickets.py`

**Interfaces:**
- Consumes: the `project` fixture (Task 5).
- Produces, in `airlock_engine.lanes`:
  - `LaneError(ValueError)` with `.problems: list[str]`.
  - Models `Repo(forge, name, base)`, `Commit(name, email)`, `Build(command, built_dir)`, `Credential(kind, file: Path)`, `Budgets(iterations: int, ticket_usd: float, stage_minutes: int)`, `Lane(repo, commit, spec: str, holdouts: Path, build, tickets: Path, credential: Credential | None, budgets, graph: str)`.
  - `Config(path: Path, lanes: dict[str, Lane], graphs: dict[str, list], raw: dict)` with `.dir -> Path` and `.graph_hash(lane: str) -> str` (`"sha256:<hex>"`).
  - `load(path: Path) -> Config` (raises `LaneError`); `problems(config: Config) -> list[str]`.
- Produces, in `airlock_engine.tickets`:
  - `TicketError(ValueError)`; `Ticket(id: str, title: str, gate: tuple[str, ...], body: str, path: Path)`.
  - `load(path: Path) -> Ticket`; `load_all(folder: Path) -> list[Path]` (ticket files in name order); `criteria(holdouts: Path) -> set[str]`.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_lanes.py`:

```python
from pathlib import Path

import pytest

from airlock_engine import lanes
from conftest import LANES


def test_a_lane_file_loads_with_its_paths_resolved_beside_it(project):
    config = lanes.load(project / "lanes.yaml")
    lane = config.lanes["toy"]
    assert config.dir == project.resolve()
    assert lane.holdouts == project.resolve() / "holdouts" and lane.tickets == project.resolve() / "tickets"
    assert lane.repo.name == str(project.resolve() / "origin.git")
    assert lane.budgets.iterations == 3 and lane.budgets.ticket_usd == 2.0 and lane.credential is None
    assert lane.spec == "spec" and lane.graph == "default" and len(config.graphs["default"]) == 4


def test_a_github_repo_name_and_a_home_relative_credential_are_kept_as_meant(project):
    text = LANES.replace("{forge: local, name: origin.git, base: main}", "{forge: github, name: someone/thing, base: main}")
    text = text.replace("    budgets:", "    credential: {kind: api_key, file: ~/.config/airlock/key}\n    budgets:")
    (project / "lanes.yaml").write_text(text)
    lane = lanes.load(project / "lanes.yaml").lanes["toy"]
    assert lane.repo.name == "someone/thing"
    assert lane.credential.kind == "api_key" and lane.credential.file == Path.home() / ".config/airlock/key"


@pytest.mark.parametrize("old, new, says", [
    ("version: 1", "version: 2", "version"),
    ("iterations: 3", "iterations: 0", "lanes.toy.budgets.iterations"),
    ("ticket_usd: 2.00", "ticket_usd: lots", "lanes.toy.budgets.ticket_usd"),
    ("    graph:      default\n", "", "lanes.toy.graph"),
    ("    spec:       spec\n", "    spec:       spec\n    colour:     blue\n", "lanes.toy.colour"),
    ("forge: local", "forge: sourcehut", "lanes.toy.repo.forge"),
])
def test_a_bad_lane_file_is_refused_naming_the_setting(project, old, new, says):
    assert old in LANES
    (project / "lanes.yaml").write_text(LANES.replace(old, new))
    with pytest.raises(lanes.LaneError) as caught:
        lanes.load(project / "lanes.yaml")
    assert any(says in problem for problem in caught.value.problems)


def test_a_file_that_is_not_yaml_or_is_missing_is_refused(project):
    (project / "lanes.yaml").write_text("lanes: [")
    with pytest.raises(lanes.LaneError):
        lanes.load(project / "lanes.yaml")
    with pytest.raises(lanes.LaneError):
        lanes.load(project / "nowhere.yaml")


def test_paths_that_do_not_exist_are_problems(project):
    text = LANES.replace("holdouts:   holdouts", "holdouts:   nowhere").replace("graph:      default", "graph:      other")
    text = text.replace("    budgets:", "    credential: {kind: subscription, file: no-token}\n    budgets:")
    (project / "lanes.yaml").write_text(text)
    found = lanes.problems(lanes.load(project / "lanes.yaml"))
    assert len(found) == 3
    assert any("holdouts" in p for p in found) and any("graph other" in p for p in found) and any("no-token" in p for p in found)
    (project / "lanes.yaml").write_text(LANES)
    assert lanes.problems(lanes.load(project / "lanes.yaml")) == []


def test_the_hash_changes_with_the_lane_or_its_graph_and_not_with_layout(project):
    first = lanes.load(project / "lanes.yaml").graph_hash("toy")
    (project / "lanes.yaml").write_text(LANES.replace("max_turns: 5", "max_turns:   5"))
    assert lanes.load(project / "lanes.yaml").graph_hash("toy") == first and first.startswith("sha256:")
    (project / "lanes.yaml").write_text(LANES.replace("max_turns: 5", "max_turns: 6"))
    assert lanes.load(project / "lanes.yaml").graph_hash("toy") != first
    (project / "lanes.yaml").write_text(LANES.replace("stage_minutes: 30", "stage_minutes: 31"))
    assert lanes.load(project / "lanes.yaml").graph_hash("toy") != first
```

`engine/tests/test_tickets.py`:

```python
import pytest

from airlock_engine import tickets


def test_a_ticket_is_a_header_and_a_body(project):
    ticket = tickets.load(project / "tickets" / "T-001.md")
    assert (ticket.id, ticket.title, ticket.gate) == ("T-001", "Write the thing", ("AC-01", "AC-02"))
    assert ticket.body == "Write the thing described in `spec/SPEC.md`.\n"
    assert ticket.path == project / "tickets" / "T-001.md"


@pytest.mark.parametrize("text, says", [
    ("no header here\n", "header"),
    ("---\nid: T-1\ntitle: x\ngate: [AC-01]\n", "header"),
    ("---\ntitle: x\ngate: [AC-01]\n---\nbody\n", "id"),
    ("---\nid: T-1\ngate: [AC-01]\n---\nbody\n", "title"),
    ("---\nid: T-1\ntitle: x\n---\nbody\n", "gate"),
    ("---\nid: T-1\ntitle: x\ngate: []\n---\nbody\n", "gate"),
    ("---\nid: T-1\ntitle: x\ngate: AC-01\n---\nbody\n", "gate"),
    ("---\nid: T 1\ntitle: x\ngate: [AC-01]\n---\nbody\n", "id"),
    ("---\nid: T-1\ntitle: x\ngate: [AC-01]\nowner: me\n---\nbody\n", "owner"),
    ("---\n- a\n---\nbody\n", "header"),
    ("---\nid: [\n---\nbody\n", "header"),
])
def test_a_malformed_ticket_is_refused(tmp_path, text, says):
    (tmp_path / "t.md").write_text(text)
    with pytest.raises(tickets.TicketError, match=says):
        tickets.load(tmp_path / "t.md")


def test_tickets_are_listed_in_name_order(project):
    (project / "tickets" / "T-010.md").write_text("x")
    (project / "tickets" / "T-002.md").write_text("x")
    (project / "tickets" / "notes.txt").write_text("x")
    assert [p.name for p in tickets.load_all(project / "tickets")] == ["T-001.md", "T-002.md", "T-010.md"]


def test_the_criteria_come_from_the_hidden_tests_manifest(project):
    assert tickets.criteria(project / "holdouts") == {"AC-01", "AC-02", "AC-03"}
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_lanes.py engine/tests/test_tickets.py -q`
Expected: FAIL, `ImportError` for `lanes` and `tickets`

- [ ] **Step 3: Write `lanes.py`**

```python
"""lanes.yaml: each project's settings and the graph it runs."""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError


class LaneError(ValueError):
    """The lane file cannot be used. problems holds one line for each thing wrong."""

    def __init__(self, problems: list[str]) -> None:
        super().__init__("; ".join(problems))
        self.problems = problems


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Repo(_Strict):
    forge: Literal["github", "local"]
    name: str = Field(min_length=1)   # github: owner/name; local: the path of a bare repository
    base: str = Field(min_length=1)


class Commit(_Strict):
    name: str = Field(min_length=1)
    email: str = Field(min_length=1)


class Build(_Strict):
    command: str = Field(min_length=1)
    built_dir: str = Field(min_length=1)


class Credential(_Strict):
    kind: Literal["subscription", "api_key"]
    file: Path   # holds the secret; never read into a log, a ledger or a prompt


class Budgets(_Strict):
    iterations: int = Field(ge=1)
    ticket_usd: float = Field(gt=0)
    stage_minutes: int = Field(ge=1)


class Lane(_Strict):
    repo: Repo
    commit: Commit
    spec: str = Field(min_length=1)   # a folder in the repo, handed to the worker
    holdouts: Path                    # on the host only
    build: Build
    tickets: Path
    credential: Credential | None = None   # none: the worker has no route to a model
    budgets: Budgets
    graph: str


class _File(_Strict):
    version: Literal[1]
    lanes: dict[str, Lane]
    graphs: dict[str, list]


@dataclass(frozen=True)
class Config:
    path: Path
    lanes: dict[str, Lane]
    graphs: dict[str, list]
    raw: dict

    @property
    def dir(self) -> Path:
        return self.path.parent

    def graph_hash(self, lane: str) -> str:
        """Identifies the lane's settings and the graph it runs, whatever the file's layout."""
        said = {"lane": self.raw["lanes"][lane], "graph": self.raw["graphs"].get(self.lanes[lane].graph)}
        return "sha256:" + hashlib.sha256(json.dumps(said, sort_keys=True, default=str).encode()).hexdigest()


def load(path: Path) -> Config:
    """Read a lane file. Paths in it are relative to it."""
    try:
        raw = yaml.safe_load(path.read_text())
    except (OSError, yaml.YAMLError) as exc:
        raise LaneError([f"{path}: {exc}"]) from None
    try:
        parsed = _File.model_validate(raw)
    except ValidationError as exc:
        raise LaneError([f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors()]) from None
    base = path.resolve().parent

    def beside(given: Path) -> Path:
        given = given.expanduser()
        return given if given.is_absolute() else base / given

    found: dict[str, Lane] = {}
    for name, lane in parsed.lanes.items():
        changes: dict[str, object] = {"holdouts": beside(lane.holdouts), "tickets": beside(lane.tickets)}
        if lane.credential is not None:
            changes["credential"] = lane.credential.model_copy(update={"file": beside(lane.credential.file)})
        if lane.repo.forge == "local":
            changes["repo"] = lane.repo.model_copy(update={"name": str(beside(Path(lane.repo.name)))})
        found[name] = lane.model_copy(update=changes)
    return Config(path=path.resolve(), lanes=found, graphs=parsed.graphs, raw=raw)


def problems(config: Config) -> list[str]:
    """What is wrong with the lanes' settings beyond their shape: paths and graph names."""
    found: list[str] = []
    for name, lane in config.lanes.items():
        if lane.graph not in config.graphs:
            found.append(f"lane {name}: there is no graph {lane.graph}")
        if not (lane.holdouts / "airlock.yaml").is_file():
            found.append(f"lane {name}: holdouts has no airlock.yaml at {lane.holdouts}")
        if not lane.tickets.is_dir():
            found.append(f"lane {name}: tickets is not a folder: {lane.tickets}")
        if lane.credential is not None and not lane.credential.file.is_file():
            found.append(f"lane {name}: credential file not found: {lane.credential.file}")
    return found
```

- [ ] **Step 4: Write `tickets.py`**

```python
"""Intake from a folder: one Markdown file per ticket, with a short header."""
from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

import yaml

NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}")
FIELDS = {"id", "title", "gate"}


class TicketError(ValueError):
    """The ticket file cannot be used."""


@dataclass(frozen=True)
class Ticket:
    id: str
    title: str
    gate: tuple[str, ...]   # the criteria the ticket must meet; their wording lives in the spec
    body: str               # given to the worker as written
    path: Path


def load(path: Path) -> Ticket:
    try:
        text = path.read_text()
    except OSError as exc:
        raise TicketError(f"cannot be read: {exc}") from None
    parts = text.split("---\n", 2)
    if len(parts) != 3 or parts[0] != "":
        raise TicketError("needs a header between two lines of ---")
    try:
        header = yaml.safe_load(parts[1])
    except yaml.YAMLError:
        raise TicketError("the header is not YAML") from None
    if not isinstance(header, dict):
        raise TicketError("the header is not a mapping")
    if extra := sorted(set(header) - FIELDS):
        raise TicketError(f"the header has a field that is not known: {extra[0]}")
    ident, title, gate = header.get("id"), header.get("title"), header.get("gate")
    if not isinstance(ident, str) or not NAME.fullmatch(ident):
        raise TicketError("id must be 1 to 64 characters from A-Z a-z 0-9 . _ -")
    if not isinstance(title, str) or not title.strip():
        raise TicketError("title is missing")
    if not isinstance(gate, list) or not gate or not all(isinstance(c, str) and NAME.fullmatch(c) for c in gate):
        raise TicketError("gate must be a list of at least one criterion id")
    return Ticket(ident, title.strip(), tuple(gate), parts[2].lstrip("\n"), path)


def load_all(folder: Path) -> list[Path]:
    """The ticket files, in name order."""
    return sorted(folder.glob("*.md"))


def criteria(holdouts: Path) -> set[str]:
    """Every criterion the hidden tests cover, from their manifest."""
    manifest = yaml.safe_load((holdouts / "airlock.yaml").read_text())
    return set(manifest["criteria"])
```

- [ ] **Step 5: Run the tests**

Run: `uv run pytest engine/tests/test_lanes.py engine/tests/test_tickets.py -q`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "Lanes and tickets

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 7: The graph, the stage table, and the checks before a run

**Files:**
- Create: `engine/src/airlock_engine/graph.py`, `engine/src/airlock_engine/specs.py`, `engine/src/airlock_engine/checks.py`
- Test: `engine/tests/test_graph.py`, `engine/tests/test_checks.py`

**Interfaces:**
- Consumes: `lanes.load`, `lanes.problems`, `tickets.load`, `tickets.load_all`, `tickets.criteria` (Task 6).
- Produces, in `airlock_engine.graph`:
  - `GraphError(ValueError)` with `.problems: list[str]`.
  - `StageSpec(signals: tuple[str, ...], continues: frozenset[str] = frozenset(), settings: frozenset[str] = frozenset(), worker: bool = False)` with `.goes_on(signal: str) -> bool` (true for the first signal and any in `continues`).
  - `StageNode(stage: str, settings: Mapping[str, object], repeat_on: tuple[str, ...] = (), stop_on: tuple[str, ...] = ())`, `Loop(name: str, max: int | str, body: tuple[StageNode, ...], until: tuple[str, str])`, `Choice(loop: str, converged: tuple[StageNode | Fail, ...], exhausted: tuple[StageNode | Fail, ...])`, `Fail(reason: str)`.
  - `parse(raw: list) -> tuple[StageNode | Loop | Choice | Fail, ...]` (raises `GraphError`); `check(graph, specs: Mapping[str, StageSpec], budgets: Collection[str]) -> list[str]`.
- Produces, in `airlock_engine.specs`: `SPECS: dict[str, StageSpec]` for the seven stages; `setting_problems(node: StageNode) -> list[str]`.
- Produces, in `airlock_engine.checks`: `problems(path: Path) -> list[str]`: everything `airlock check` reports; empty when the file can be run.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_graph.py`:

```python
import copy

import pytest
import yaml

from airlock_engine import graph
from airlock_engine.graph import Choice, Fail, GraphError, Loop, StageNode
from airlock_engine.specs import SPECS, setting_problems
from conftest import LANES

DEFAULT = yaml.safe_load(LANES)["graphs"]["default"]


def problems(raw) -> list[str]:
    return graph.check(graph.parse(raw), SPECS, {"iterations"})


def changed(change) -> list:
    raw = copy.deepcopy(DEFAULT)
    change(raw)
    return raw


def test_the_default_graph_parses_into_its_parts():
    intake, prepare, loop, choice = graph.parse(DEFAULT)
    assert intake == StageNode("intake", {}, (), ("refused",)) and prepare == StageNode("prepare", {})
    assert isinstance(loop, Loop) and (loop.name, loop.max, loop.until) == ("build", "iterations", ("filter", "passed"))
    assert [node.stage for node in loop.body] == ["implement", "collect", "validate", "filter"]
    assert loop.body[0].settings == {"model": "test-model", "max_turns": 5, "session": "continue", "fresh_after": 2}
    assert loop.body[1].repeat_on == ("no_commit",) and loop.body[3].stop_on == ("untestable",)
    assert choice == Choice("build", (StageNode("deliver", {}),), (Fail("attempts_exhausted"),))


def test_the_default_graph_has_no_problems():
    assert problems(DEFAULT) == []


@pytest.mark.parametrize("change, says", [
    (lambda g: g.insert(0, {"stage": "polish"}), "unknown stage polish"),
    (lambda g: g[1].update(model="x"), "prepare takes no setting model"),
    (lambda g: g[2].pop("max"), "needs a max"),
    (lambda g: g[2].update(max=0), "needs a max"),
    (lambda g: g[2].update(max="patience"), "needs a max"),
    (lambda g: g[2].update(until={"deliver": "delivered"}), "until names deliver, which is not in the loop"),
    (lambda g: g[2].update(until={"filter": "perfect"}), "filter cannot emit perfect"),
    (lambda g: g[2]["body"][1].pop("repeat_on"), "signal no_commit of stage collect is not handled"),
    (lambda g: g[0].pop("stop_on"), "signal refused of stage intake is not handled"),
    (lambda g: g[0].update(repeat_on=["refused"], stop_on=[]), "repeat_on is only for a stage inside a loop"),
    (lambda g: g[2]["body"][3].update(stop_on=["untestable", "bored"]), "filter cannot emit bored"),
    (lambda g: g[3].update(choice="other"), "choice names other, which is not an earlier loop"),
    (lambda g: g.append(copy.deepcopy(g[2])), "two loops are named build"),
])
def test_a_graph_with_a_fault_is_refused(change, says):
    found = problems(changed(change))
    assert any(says in p for p in found), found


@pytest.mark.parametrize("change, says", [
    (lambda g: g.append("deliver"), "not a mapping"),
    (lambda g: g.append({"stage": "deliver", "fail": "x"}), "exactly one of"),
    (lambda g: g.append({}), "exactly one of"),
    (lambda g: g[3].pop("exhausted"), "needs both converged and exhausted"),
    (lambda g: g[2]["body"].append({"loop": "inner", "max": 2, "body": [], "until": {"filter": "passed"}}), "cannot be nested"),
    (lambda g: g[2].update(until={"filter": "passed", "collect": "new_commit"}), "until needs one stage and one signal"),
    (lambda g: g[2].update(colour="blue"), "loop has no setting colour"),
    (lambda g: g[2].update(body="implement"), "body must be a list"),
])
def test_a_graph_that_is_misshapen_does_not_parse(change, says):
    with pytest.raises(GraphError) as caught:
        graph.parse(changed(change))
    assert any(says in p for p in caught.value.problems), caught.value.problems


def test_the_until_stage_may_leave_its_other_signals_unhandled():
    raw = changed(lambda g: g[2]["body"][3].pop("stop_on"))
    assert problems(raw) == []   # not_passed and untestable both start the next iteration


def test_the_first_signal_and_the_listed_ones_go_on():
    spec = SPECS["implement"]
    assert spec.goes_on("done") and spec.goes_on("timeout") and spec.worker
    assert SPECS["collect"].goes_on("new_commit") and not SPECS["collect"].goes_on("no_commit")
    assert not SPECS["collect"].worker


@pytest.mark.parametrize("settings, says", [
    ({"max_turns": "many"}, "max_turns"), ({"max_turns": 0}, "max_turns"), ({"session": "sticky"}, "session"),
    ({"fresh_after": 0}, "fresh_after"), ({"program": "claude"}, "program"), ({"program": []}, "program"),
    ({"model": 5}, "model"),
])
def test_a_setting_with_a_wrong_value_is_a_problem(settings, says):
    assert any(says in p for p in setting_problems(StageNode("implement", settings)))


def test_good_settings_have_no_problems():
    good = {"model": "m", "max_turns": 60, "session": "fresh", "fresh_after": 2, "program": ["python3", "w.py"]}
    assert setting_problems(StageNode("implement", good)) == []
```

`engine/tests/test_checks.py`:

```python
from airlock_engine import checks
from conftest import LANES, TICKET


def test_a_good_project_has_no_problems(project):
    assert checks.problems(project / "lanes.yaml") == []


def test_every_kind_of_problem_is_reported_in_one_go(project):
    text = LANES.replace("holdouts:   holdouts", "holdouts:   nowhere")
    text = text.replace("- {stage: prepare}", "- {stage: polish}")
    text = text.replace("max_turns: 5", "max_turns: none")
    (project / "lanes.yaml").write_text(text)
    found = checks.problems(project / "lanes.yaml")
    assert any("holdouts" in p for p in found)
    assert any("graph default" in p and "unknown stage polish" in p for p in found)
    assert any("graph default" in p and "max_turns" in p for p in found)


def test_a_ticket_is_checked_against_the_hidden_tests(project):
    (project / "tickets" / "T-002.md").write_text(TICKET.replace("T-001", "T-002").replace("AC-02", "AC-09"))
    (project / "tickets" / "T-003.md").write_text("no header\n")
    found = checks.problems(project / "lanes.yaml")
    assert found == ["T-002.md: gate names AC-09, which has no hidden tests",
                     "T-003.md: needs a header between two lines of ---"]


def test_a_file_that_does_not_load_reports_only_that(project):
    (project / "lanes.yaml").write_text(LANES.replace("version: 1", "version: 9"))
    found = checks.problems(project / "lanes.yaml")
    assert len(found) == 1 and "version" in found[0]


def test_a_misshapen_graph_is_reported_with_its_name(project):
    (project / "lanes.yaml").write_text(LANES.replace("      max: iterations\n", "      max: iterations\n      colour: blue\n"))
    found = checks.problems(project / "lanes.yaml")
    assert any(p.startswith("graph default") and "colour" in p for p in found)
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_graph.py engine/tests/test_checks.py -q`
Expected: FAIL, `ImportError` for `graph`, `specs`, `checks`

- [ ] **Step 3: Write `graph.py`**

```python
"""The flow a lane runs: a sequence of stages, one kind of loop, and a choice on how a loop ended."""
from __future__ import annotations

from collections.abc import Collection, Mapping
from dataclasses import dataclass, field


class GraphError(ValueError):
    """The graph is misshapen. problems holds one line for each thing wrong."""

    def __init__(self, problems: list[str]) -> None:
        super().__init__("; ".join(problems))
        self.problems = problems


@dataclass(frozen=True)
class StageSpec:
    """What the runner and the checks need to know about a stage."""
    signals: tuple[str, ...]                 # every signal it can emit; the first continues
    continues: frozenset[str] = frozenset()  # further signals that continue
    settings: frozenset[str] = frozenset()   # the settings its line may carry
    worker: bool = False                     # it calls a model, so the dollar budget is checked before it

    def goes_on(self, signal: str) -> bool:
        return signal == self.signals[0] or signal in self.continues


@dataclass(frozen=True)
class StageNode:
    stage: str
    settings: Mapping[str, object] = field(default_factory=dict)
    repeat_on: tuple[str, ...] = ()   # in a loop: these signals end the iteration there
    stop_on: tuple[str, ...] = ()     # these signals stop the run for a person


@dataclass(frozen=True)
class Fail:
    reason: str


@dataclass(frozen=True)
class Loop:
    name: str
    max: int | str                    # a number, or the name of a budget
    body: tuple[StageNode, ...]
    until: tuple[str, str]            # (stage, signal): the loop has converged when that stage gives that signal


@dataclass(frozen=True)
class Choice:
    loop: str
    converged: tuple[StageNode | Fail, ...]
    exhausted: tuple[StageNode | Fail, ...]


Node = StageNode | Loop | Choice | Fail
KINDS = ("stage", "loop", "choice", "fail")


def parse(raw: list) -> tuple[Node, ...]:
    """Turn the graph as written in lanes.yaml into its parts. Only the shape is checked here."""
    problems: list[str] = []
    nodes = tuple(_node(item, f"[{i}]", problems, top=True) for i, item in enumerate(raw))
    if problems:
        raise GraphError(problems)
    return nodes


def _names(value: object, where: str, key: str, problems: list[str]) -> tuple[str, ...]:
    if value is None:
        return ()
    if not isinstance(value, list) or not all(isinstance(each, str) for each in value):
        problems.append(f"{where}: {key} must be a list of signal names")
        return ()
    return tuple(value)


def _node(item: object, where: str, problems: list[str], *, top: bool) -> Node:
    if not isinstance(item, dict):
        problems.append(f"{where}: not a mapping")
        return Fail("invalid")
    kinds = [kind for kind in KINDS if kind in item]
    if len(kinds) != 1:
        problems.append(f"{where}: needs exactly one of stage, loop, choice, fail")
        return Fail("invalid")
    kind = kinds[0]
    if kind == "stage":
        settings = {key: value for key, value in item.items() if key not in ("stage", "repeat_on", "stop_on")}
        return StageNode(str(item["stage"]), settings, _names(item.get("repeat_on"), where, "repeat_on", problems),
                         _names(item.get("stop_on"), where, "stop_on", problems))
    if kind == "fail":
        for key in item.keys() - {"fail"}:
            problems.append(f"{where}: fail has no setting {key}")
        return Fail(str(item["fail"]))
    if not top:
        problems.append(f"{where}: a {kind} cannot be nested")
        return Fail("invalid")
    if kind == "loop":
        for key in sorted(item.keys() - {"loop", "max", "body", "until"}):
            problems.append(f"{where}: loop has no setting {key}")
        until = item.get("until")
        if not isinstance(until, dict) or len(until) != 1:
            problems.append(f"{where}: until needs one stage and one signal")
            until = {"": ""}
        body = item.get("body")
        if not isinstance(body, list):
            problems.append(f"{where}: body must be a list of stages")
            body = []
        stages: list[StageNode] = []
        for j, each in enumerate(body):
            node = _node(each, f"{where}.body[{j}]", problems, top=False)
            if isinstance(node, StageNode):
                stages.append(node)
            elif not (isinstance(each, dict) and ("loop" in each or "choice" in each)):
                problems.append(f"{where}.body[{j}]: only stages may be in a loop")
        (stage, signal), = until.items()
        return Loop(str(item["loop"]), item.get("max"), tuple(stages), (str(stage), str(signal)))
    for key in sorted(item.keys() - {"choice", "converged", "exhausted"}):
        problems.append(f"{where}: choice has no setting {key}")
    if not isinstance(item.get("converged"), list) or not isinstance(item.get("exhausted"), list):
        problems.append(f"{where}: a choice needs both converged and exhausted, each a list")
        return Fail("invalid")
    branches = []
    for name in ("converged", "exhausted"):
        nodes = tuple(_node(each, f"{where}.{name}[{j}]", problems, top=False) for j, each in enumerate(item[name]))
        branches.append(tuple(node for node in nodes if isinstance(node, (StageNode, Fail))))
    return Choice(str(item["choice"]), branches[0], branches[1])


def check(graph: tuple[Node, ...], specs: Mapping[str, StageSpec], budgets: Collection[str]) -> list[str]:
    """What would make the graph fail or hang at run time. Empty when it can be run."""
    problems: list[str] = []
    loops: dict[str, Loop] = {}

    def stage(node: StageNode, where: str, loop: Loop | None) -> None:
        spec = specs.get(node.stage)
        if spec is None:
            problems.append(f"{where}: unknown stage {node.stage}")
            return
        for key in node.settings:
            if key not in spec.settings:
                problems.append(f"{where}: stage {node.stage} takes no setting {key}")
        for signal in (*node.repeat_on, *node.stop_on):
            if signal not in spec.signals:
                problems.append(f"{where}: stage {node.stage} cannot emit {signal}")
        if node.repeat_on and loop is None:
            problems.append(f"{where}: repeat_on is only for a stage inside a loop")
        if loop is not None and node.stage == loop.until[0]:
            return  # the until stage's other signals start the next iteration
        for signal in spec.signals:
            if not spec.goes_on(signal) and signal not in node.repeat_on and signal not in node.stop_on:
                problems.append(f"{where}: signal {signal} of stage {node.stage} is not handled; "
                                "list it in repeat_on or stop_on")

    for i, node in enumerate(graph):
        where = f"[{i}]"
        if isinstance(node, StageNode):
            stage(node, where, None)
        elif isinstance(node, Loop):
            if node.name in loops:
                problems.append(f"{where}: two loops are named {node.name}")
            loops[node.name] = node
            counted = isinstance(node.max, int) and not isinstance(node.max, bool) and node.max >= 1
            if not counted and not (isinstance(node.max, str) and node.max in budgets):
                problems.append(f"{where}: loop {node.name} needs a max: a number from 1, or the name of a budget")
            until_stage, until_signal = node.until
            if until_stage not in [each.stage for each in node.body]:
                problems.append(f"{where}: until names {until_stage}, which is not in the loop")
            elif until_stage in specs and until_signal not in specs[until_stage].signals:
                problems.append(f"{where}: stage {until_stage} cannot emit {until_signal}")
            for j, each in enumerate(node.body):
                stage(each, f"{where}.body[{j}]", node)
        elif isinstance(node, Choice):
            if node.loop not in loops:
                problems.append(f"{where}: choice names {node.loop}, which is not an earlier loop")
            for name, branch in (("converged", node.converged), ("exhausted", node.exhausted)):
                for j, each in enumerate(branch):
                    if isinstance(each, StageNode):
                        stage(each, f"{where}.{name}[{j}]", None)
    return problems
```

- [ ] **Step 4: Write `specs.py`**

```python
"""The stages the engine has: their signals, and the settings their lines may carry."""
from __future__ import annotations

from .graph import StageNode, StageSpec

SPECS: dict[str, StageSpec] = {
    "intake": StageSpec(("accepted", "refused")),
    "prepare": StageSpec(("ready",)),
    "implement": StageSpec(("done", "timeout"), continues=frozenset({"timeout"}), worker=True,
                           settings=frozenset({"model", "max_turns", "session", "fresh_after", "program"})),
    "collect": StageSpec(("new_commit", "no_commit")),
    "validate": StageSpec(("scored", "build_failed")),
    "filter": StageSpec(("passed", "not_passed", "untestable")),
    "deliver": StageSpec(("delivered",)),
}


def _count(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and value >= 1


def setting_problems(node: StageNode) -> list[str]:
    """What is wrong with the values of a stage's settings."""
    given, found = node.settings, []
    if "model" in given and not isinstance(given["model"], str):
        found.append("model must be text; it is passed to the worker as written")
    if "max_turns" in given and not _count(given["max_turns"]):
        found.append("max_turns must be a number from 1")
    if "session" in given and given["session"] not in ("continue", "fresh"):
        found.append("session must be continue or fresh")
    if "fresh_after" in given and not _count(given["fresh_after"]):
        found.append("fresh_after must be a number from 1")
    program = given.get("program", ["claude"])
    if not isinstance(program, list) or not program or not all(isinstance(word, str) for word in program):
        found.append("program must be a list of at least one word")
    return found
```

- [ ] **Step 5: Write `checks.py`**

```python
"""Everything `airlock check` looks at. Nothing is started."""
from __future__ import annotations

from pathlib import Path

from . import graph, lanes, tickets
from .specs import SPECS, setting_problems

BUDGETS = {"iterations"}   # the budgets a loop's max may name


def stage_nodes(parsed: tuple[graph.Node, ...]) -> list[graph.StageNode]:
    found: list[graph.StageNode] = []
    for node in parsed:
        if isinstance(node, graph.StageNode):
            found.append(node)
        elif isinstance(node, graph.Loop):
            found.extend(node.body)
        elif isinstance(node, graph.Choice):
            found.extend(each for each in (*node.converged, *node.exhausted) if isinstance(each, graph.StageNode))
    return found


def problems(path: Path) -> list[str]:
    """Every reason the lane file cannot be run. Empty when it can."""
    try:
        config = lanes.load(path)
    except lanes.LaneError as exc:
        return exc.problems
    found = lanes.problems(config)
    for name, raw in config.graphs.items():
        try:
            parsed = graph.parse(raw)
        except graph.GraphError as exc:
            found += [f"graph {name}{problem}" for problem in exc.problems]
            continue
        found += [f"graph {name}{problem}" for problem in graph.check(parsed, SPECS, BUDGETS)]
        for node in stage_nodes(parsed):
            found += [f"graph {name}: stage {node.stage}: {problem}" for problem in setting_problems(node)]
    for lane in config.lanes.values():
        if not lane.tickets.is_dir() or not (lane.holdouts / "airlock.yaml").is_file():
            continue
        known = tickets.criteria(lane.holdouts)
        for file in tickets.load_all(lane.tickets):
            try:
                ticket = tickets.load(file)
            except tickets.TicketError as exc:
                found.append(f"{file.name}: {exc}")
                continue
            found += [f"{file.name}: gate names {each}, which has no hidden tests"
                      for each in ticket.gate if each not in known]
    return found
```

- [ ] **Step 6: Run the tests**

Run: `uv run pytest engine -q`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "The graph, the stage table, and the checks before a run

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 8: What may cross to a worker, and the prompts

**Files:**
- Create: `engine/src/airlock_engine/crossing.py`, `engine/src/airlock_engine/prompts/implement.md`, `engine/src/airlock_engine/prompts/repair.md`
- Test: `engine/tests/test_crossing.py`

**Interfaces:**
- Produces, in `airlock_engine.crossing`:
  - `Verdicts(items: tuple[tuple[str, str], ...])` (each item a criterion id and `"met"` or `"not met"`; anything else raises `ValueError`), `NoCommit()`, `BuildFailed(log_tail: str)`.
  - `verdicts(gate: Sequence[str], criteria: Mapping[str, object]) -> Verdicts`: from a scorecard's `criteria` map and nothing else.
  - `tail(path: Path, lines: int = 100) -> str`.
  - `first_prompt(ticket_body: str, build_command: str) -> str`; `repair_prompt(ticket_body: str, build_command: str, crossed: Verdicts | NoCommit | BuildFailed) -> str`.
  - `from_run(signals: Mapping[tuple[str, int], str], outputs: Mapping[tuple[str, int], dict], iteration: int) -> Verdicts | NoCommit | BuildFailed | None`: what crosses from that iteration; `None` when there is nothing (no such iteration, or it did not get as far as a signal that crosses).
- The stage outputs it reads (fixed here, produced in Tasks 11 and 12): `outputs[("filter", n)]["verdicts"]` is a list of `{"id": str, "verdict": "met" | "not met"}`; `outputs[("validate", n)]["build_log"]` is a path.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_crossing.py`:

```python
import re
from pathlib import Path

import pytest

import airlock_engine
from airlock_engine import crossing
from airlock_engine.crossing import BuildFailed, NoCommit, Verdicts

TICKET = "Write the thing described in `spec/SPEC.md`.\n"
SCORECARD = {
    "scenarios": [
        {"id": "SCN-rounding-half-up", "criteria": ["AC-02"], "result": "fail", "step": 3,
         "reason": "stdout: expected 11.70 got 11.69"},
        {"id": "SCN-prints-usage", "criteria": ["AC-01"], "result": "pass", "step": None, "reason": None},
    ],
    "criteria": {"AC-01": "met", "AC-02": "not_met", "AC-03": "error"},
    "holdouts_hash": "sha256:feedface",
}


def test_the_first_prompt_holds_the_ticket_and_the_build_command_and_nothing_unfilled():
    prompt = crossing.first_prompt(TICKET, "sh build.sh")
    assert TICKET in prompt and "`sh build.sh`" in prompt and "/sandbox/spec" in prompt
    assert "@" not in prompt and "Do not push" in prompt


def test_a_repair_prompt_lists_each_gate_criterion_as_met_or_not_met():
    crossed = crossing.verdicts(["AC-01", "AC-02"], SCORECARD["criteria"])
    assert crossed == Verdicts((("AC-01", "met"), ("AC-02", "not met")))
    prompt = crossing.repair_prompt(TICKET, "sh build.sh", crossed)
    assert "- AC-01: met\n- AC-02: not met\n" in prompt and TICKET in prompt and "@" not in prompt


def test_nothing_else_from_a_scorecard_can_reach_a_prompt():
    prompt = crossing.repair_prompt(TICKET, "sh build.sh", crossing.verdicts(["AC-01", "AC-02"], SCORECARD["criteria"]))
    for hidden in ("SCN-", "rounding", "11.70", "11.69", "got 11", "step", "feedface", "AC-03", "error", "not_met"):
        assert hidden not in prompt, hidden


def test_a_criterion_that_is_anything_but_met_is_not_met():
    crossed = crossing.verdicts(["AC-01", "AC-03", "AC-09"], SCORECARD["criteria"])
    assert crossed.items == (("AC-01", "met"), ("AC-03", "not met"), ("AC-09", "not met"))


@pytest.mark.parametrize("item", [
    ("AC-01: met\n- AC-02", "met"), ("AC-01", "met, see scenario 3"), ("AC-01", "not_met"), ("", "met"),
    ("AC 01", "met"), ("AC-01", ""),
])
def test_a_verdict_is_only_ever_an_id_and_one_of_two_words(item):
    with pytest.raises(ValueError):
        Verdicts((item,))


def test_no_commit_and_a_failed_build_are_the_other_two_things_that_cross(tmp_path):
    assert "No new commit was found" in crossing.repair_prompt(TICKET, "sh build.sh", NoCommit())
    prompt = crossing.repair_prompt(TICKET, "make", BuildFailed("cc: error: no input files\n"))
    assert "The build failed" in prompt and "cc: error: no input files" in prompt and "`make`" in prompt


def test_only_the_end_of_a_build_log_is_shown(tmp_path):
    log = tmp_path / "build.log"
    log.write_bytes(b"".join(b"line %d\n" % n for n in range(1, 251)) + b"\xff bad bytes\n")
    shown = crossing.tail(log).splitlines()
    assert len(shown) == 100 and shown[0] == "line 152" and shown[-1].endswith("bad bytes")
    assert crossing.tail(tmp_path / "missing.log") == "(the build log is missing)\n"


def test_what_crosses_from_an_iteration_follows_how_it_ended(tmp_path):
    log = tmp_path / "build.log"
    log.write_text("boom\n")
    signals = {("collect", 1): "no_commit",
               ("collect", 2): "new_commit", ("validate", 2): "build_failed",
               ("collect", 3): "new_commit", ("validate", 3): "scored", ("filter", 3): "not_passed"}
    outputs = {("validate", 2): {"build_log": str(log)},
               ("filter", 3): {"verdicts": [{"id": "AC-01", "verdict": "met"}, {"id": "AC-02", "verdict": "not met"}]}}
    assert crossing.from_run(signals, outputs, 0) is None
    assert crossing.from_run(signals, outputs, 1) == NoCommit()
    assert crossing.from_run(signals, outputs, 2) == BuildFailed("boom\n")
    assert crossing.from_run(signals, outputs, 3) == Verdicts((("AC-01", "met"), ("AC-02", "not met")))
    assert crossing.from_run(signals, outputs, 4) is None


def test_no_other_module_reads_the_prompts_or_builds_one():
    root = Path(airlock_engine.__file__).parent
    for file in root.rglob("*.py"):
        if file.name == "crossing.py":
            continue
        text = file.read_text()
        assert not re.search(r"prompts['\"/]|@TICKET@|@RESULT@", text), file.name
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_crossing.py -q`
Expected: FAIL, `ImportError: cannot import name 'crossing'`

- [ ] **Step 3: Write the two prompts**

`engine/src/airlock_engine/prompts/implement.md`:

```markdown
You are the developer on one ticket. You are in a git checkout of the project, on the branch for this ticket. The specification is also at /sandbox/spec.

The ticket:

---
@TICKET@
---

How the work is judged: after you finish, your commit is built with `@BUILD@` and tested by an independent test suite that you cannot see. You will be told only which acceptance criteria are met and which are not. So read the specification closely and test your own work thoroughly before you finish; you may add tests of your own to the repository.

When you are done, commit everything on the current branch with a clear message. Do not push; there is no remote. Then reply with a short summary of what you did and anything in the specification you found unclear.
```

`engine/src/airlock_engine/prompts/repair.md`:

```markdown
You are the developer on one ticket. You are in a git checkout of the project, on the branch for this ticket. The specification is also at /sandbox/spec.

The ticket:

---
@TICKET@
---

An earlier attempt at this ticket was made on this branch. Each commit is built with `@BUILD@` and tested by an independent test suite that you cannot see. This is the whole of what you may be told about the last attempt:

@RESULT@

No test, input or expected output will be shown. For each acceptance criterion that is not met, re-read its wording and the parts of the specification it rests on, find where the program departs from them, and fix it. Do not break the criteria that are already met. Test your own work before you finish; you may add tests of your own to the repository.

When you are done, commit everything on the current branch with a clear message. Do not push; there is no remote. Then reply with a short summary: what was wrong and what you changed, or say so plainly if you could not find the fault.
```

- [ ] **Step 4: Write `crossing.py`**

```python
"""The only place text for a worker is built. Everything a worker may be told is listed here:

- the ticket's body (and the spec folder, which the sandbox holds);
- the verdict list: each gate criterion's id and "met" or "not met";
- "no new commit was found";
- "the build failed", with the end of the build log. The build sandbox never holds the hidden tests.
"""
from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path

PROMPTS = Path(__file__).parent / "prompts"
NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}")
WORDS = ("met", "not met")


@dataclass(frozen=True)
class Verdicts:
    items: tuple[tuple[str, str], ...]

    def __post_init__(self) -> None:
        for ident, word in self.items:
            if not isinstance(ident, str) or not NAME.fullmatch(ident) or word not in WORDS:
                raise ValueError("a verdict is a criterion id and met or not met")


@dataclass(frozen=True)
class NoCommit:
    pass


@dataclass(frozen=True)
class BuildFailed:
    log_tail: str


Crossed = Verdicts | NoCommit | BuildFailed


def verdicts(gate: Sequence[str], criteria: Mapping[str, object]) -> Verdicts:
    """Each gate criterion, met or not met. Takes a scorecard's criteria map and nothing else from it."""
    return Verdicts(tuple((each, "met" if criteria.get(each) == "met" else "not met") for each in gate))


def tail(path: Path, lines: int = 100) -> str:
    try:
        text = path.read_bytes().decode(errors="replace")
    except OSError:
        return "(the build log is missing)\n"
    return "".join(text.splitlines(keepends=True)[-lines:])


def _said(crossed: Crossed) -> str:
    if isinstance(crossed, Verdicts):
        return "".join(f"- {ident}: {word}\n" for ident, word in crossed.items)
    if isinstance(crossed, NoCommit):
        return "No new commit was found on the branch. Only committed work is tested.\n"
    return f"The build failed. The last lines of the build log:\n\n```\n{crossed.log_tail.rstrip()}\n```\n"


def _fill(template: str, ticket_body: str, build_command: str, result: str = "") -> str:
    text = (PROMPTS / template).read_text()
    # The ticket goes in last, so that nothing in it is taken for a marker.
    return text.replace("@BUILD@", build_command).replace("@RESULT@", result.rstrip("\n")).replace(
        "@TICKET@", ticket_body.rstrip("\n"))


def first_prompt(ticket_body: str, build_command: str) -> str:
    return _fill("implement.md", ticket_body, build_command)


def repair_prompt(ticket_body: str, build_command: str, crossed: Crossed) -> str:
    return _fill("repair.md", ticket_body, build_command, _said(crossed))


def from_run(signals: Mapping[tuple[str, int], str], outputs: Mapping[tuple[str, int], dict],
             iteration: int) -> Crossed | None:
    """What crosses to the worker from that iteration, or None when there is nothing."""
    if ("filter", iteration) in signals:
        listed = outputs[("filter", iteration)]["verdicts"]
        return Verdicts(tuple((each["id"], each["verdict"]) for each in listed))
    if signals.get(("validate", iteration)) == "build_failed":
        return BuildFailed(tail(Path(outputs[("validate", iteration)]["build_log"])))
    if signals.get(("collect", iteration)) == "no_commit":
        return NoCommit()
    return None
```

The tests look for the ticket body with its final line break; `_fill` strips it and the template supplies one. If `assert TICKET in prompt` fails for that reason, the template's line after `@TICKET@` must begin directly with a line break, as written above.

- [ ] **Step 5: Run the tests**

Run: `uv run pytest engine/tests/test_crossing.py -q`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "What may cross to a worker, and the two prompts

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 9: Reading what the worker prints

The shapes below were observed on 5 December; see `docs/spikes/2026-12-05-piece3-checks.md` in the planning repo.

**Files:**
- Create: `engine/src/airlock_engine/worker.py`
- Test: `engine/tests/test_worker.py`

**Interfaces:**
- Produces, in `airlock_engine.worker`:
  - `command(prompt: str, *, program: Sequence[str] = ("claude",), model: str | None = None, max_turns: int = 60, resume: str | None = None) -> list[str]`.
  - `Reader(trajectory: Path, on_call: Callable[[dict], None])` with `.feed(line: bytes) -> None`, `.close() -> None`, `.fault() -> str | None` (`"login_rejected"`, `"usage_limit"` or `None`), and the attributes `session_id: str | None`, `calls: int`, `tool_calls: int`, `unreadable: int`, `result: dict | None`.
  - The dict given to `on_call`, once per model call: `{"session": str | None, "message": str, "model": str | None, "input": int, "cache_read": int, "cache_write": int, "cache_write_1h": int}`.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_worker.py`:

```python
import json

from airlock_engine import worker

SID = "aa4d6655-d2b6-47e7-89bf-abb4d2ffe848"


def line(obj: dict) -> bytes:
    return json.dumps(obj).encode() + b"\n"


def assistant(message_id: str, block: dict, *, read=11382, write=5682, error=None) -> bytes:
    obj = {"type": "assistant", "session_id": SID, "message": {
        "id": message_id, "model": "claude-sonnet-5-5", "content": [block],
        "usage": {"input_tokens": 2, "cache_creation_input_tokens": write, "cache_read_input_tokens": read,
                  "cache_creation": {"ephemeral_5m_input_tokens": 0, "ephemeral_1h_input_tokens": write},
                  "output_tokens": 16}}}
    if error:
        obj["error"] = error
    return line(obj)


TOOL = {"type": "tool_use", "name": "Bash", "input": {"command": "date"}}
TEXT = {"type": "text", "text": "Done."}
INIT = line({"type": "system", "subtype": "init", "session_id": SID, "model": "claude-sonnet-5-5"})
RESULT = line({"type": "result", "subtype": "success", "is_error": False, "api_error_status": None, "session_id": SID,
               "num_turns": 6, "total_cost_usd": 0.0369, "result": "Done.", "usage": {"output_tokens": 530}})


def read(tmp_path, lines):
    calls: list[dict] = []
    reader = worker.Reader(tmp_path / "trajectory.jsonl", calls.append)
    for each in lines:
        reader.feed(each)
    reader.close()
    return reader, calls


def test_the_command_line_for_a_first_run_and_a_resumed_one():
    assert worker.command("do it", model="m-1", max_turns=7) == [
        "claude", "-p", "do it", "--output-format", "stream-json", "--verbose",
        "--dangerously-skip-permissions", "--max-turns", "7", "--model", "m-1"]
    resumed = worker.command("again", program=["python3", "w.py"], resume=SID)
    assert resumed[:4] == ["python3", "w.py", "-p", "again"] and resumed[-2:] == ["--resume", SID]
    assert "--model" not in resumed and resumed[resumed.index("--max-turns") + 1] == "60"


def test_a_model_call_printed_as_several_lines_is_counted_once(tmp_path):
    lines = [INIT, assistant("msg_1", TOOL), assistant("msg_1", TOOL), assistant("msg_1", TOOL),
             line({"type": "user", "session_id": SID, "message": {"role": "user", "content": []}}),
             assistant("msg_2", TEXT, read=17064, write=297), RESULT]
    reader, calls = read(tmp_path, lines)
    assert reader.calls == 2 and reader.tool_calls == 3 and reader.session_id == SID
    assert calls == [
        {"session": SID, "message": "msg_1", "model": "claude-sonnet-5-5", "input": 2, "cache_read": 11382,
         "cache_write": 5682, "cache_write_1h": 5682},
        {"session": SID, "message": "msg_2", "model": "claude-sonnet-5-5", "input": 2, "cache_read": 17064,
         "cache_write": 297, "cache_write_1h": 297},
    ]
    assert reader.result["num_turns"] == 6 and reader.result["total_cost_usd"] == 0.0369


def test_every_line_is_kept_in_the_trajectory_as_it_arrives(tmp_path):
    calls: list[dict] = []
    reader = worker.Reader(tmp_path / "trajectory.jsonl", calls.append)
    reader.feed(INIT)
    assert (tmp_path / "trajectory.jsonl").read_bytes() == INIT   # on disk before the next line comes
    reader.feed(b"warning: not json\n")
    reader.feed(b'{"type": "result", "cut off')
    reader.close()
    assert (tmp_path / "trajectory.jsonl").read_bytes() == INIT + b"warning: not json\n" + b'{"type": "result", "cut off\n'
    assert reader.unreadable == 2 and reader.result is None and reader.session_id == SID


def test_lines_of_the_wrong_shape_do_not_stop_the_reading(tmp_path):
    lines = [b"[1, 2]\n", b'"text"\n', line({"type": "assistant"}), line({"type": "assistant", "message": {"id": 7}}),
             line({"type": "assistant", "message": {"id": "m", "content": "x", "usage": None}}), RESULT]
    reader, calls = read(tmp_path, lines)
    assert reader.unreadable == 2 and reader.calls == 1 and reader.result is not None
    assert calls[0]["input"] == 0 and calls[0]["model"] is None


def test_a_rejected_login_and_a_usage_limit_are_told_from_fields_not_text(tmp_path):
    assert read(tmp_path / "a", [INIT, RESULT])[0].fault() is None
    assert read(tmp_path / "b", [assistant("m", TEXT, error="authentication_failed")])[0].fault() == "login_rejected"
    assert read(tmp_path / "c", [assistant("m", TEXT, error="billing_error")])[0].fault() == "login_rejected"
    assert read(tmp_path / "d", [assistant("m", TEXT, error="rate_limit")])[0].fault() == "usage_limit"
    refused = line({"type": "result", "subtype": "success", "is_error": True, "api_error_status": 401,
                    "result": "authentication_failed looks like text and is not read"})
    assert read(tmp_path / "e", [refused])[0].fault() == "login_rejected"
    limited = line({"type": "result", "is_error": True, "api_error_status": 429})
    assert read(tmp_path / "f", [limited])[0].fault() == "usage_limit"
    worded = line({"type": "result", "is_error": True, "api_error_status": None, "result": "401 rate_limit"})
    assert read(tmp_path / "g", [worded])[0].fault() is None
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_worker.py -q`
Expected: FAIL, `ImportError: cannot import name 'worker'`

- [ ] **Step 3: Write `worker.py`**

```python
"""Claude Code as the worker: its command line, and reading what it prints in streaming JSON mode."""
from __future__ import annotations

import json
from collections.abc import Callable, Sequence
from pathlib import Path

LOGIN_ERRORS = {"authentication_failed", "billing_error"}
LIMIT_ERRORS = {"rate_limit"}


def command(prompt: str, *, program: Sequence[str] = ("claude",), model: str | None = None, max_turns: int = 60,
            resume: str | None = None) -> list[str]:
    """The command line for one run of the worker. The model's name is passed as written."""
    argv = [*program, "-p", prompt, "--output-format", "stream-json", "--verbose",
            "--dangerously-skip-permissions", "--max-turns", str(max_turns)]
    if model:
        argv += ["--model", model]
    if resume:
        argv += ["--resume", resume]
    return argv


def _number(value: object) -> int:
    return value if isinstance(value, int) and not isinstance(value, bool) else 0


class Reader:
    """Takes the worker's output a line at a time: keeps every line, and picks out what the engine needs."""

    def __init__(self, trajectory: Path, on_call: Callable[[dict], None]) -> None:
        trajectory.parent.mkdir(parents=True, exist_ok=True)
        self._file = open(trajectory, "ab")
        self._on_call = on_call
        self._seen: set[str] = set()
        self._errors: set[str] = set()
        self.session_id: str | None = None
        self.calls = 0          # model calls, counted by message id
        self.tool_calls = 0
        self.unreadable = 0     # lines that were not a JSON object
        self.result: dict | None = None   # the closing line; None when the worker ended without one

    def feed(self, line: bytes) -> None:
        self._file.write(line if line.endswith(b"\n") else line + b"\n")
        self._file.flush()
        try:
            obj = json.loads(line)
        except ValueError:
            obj = None
        if not isinstance(obj, dict):
            self.unreadable += 1
            return
        if isinstance(obj.get("session_id"), str):
            self.session_id = obj["session_id"]
        if obj.get("type") == "assistant":
            self._assistant(obj)
        elif obj.get("type") == "result":
            self.result = obj

    def _assistant(self, obj: dict) -> None:
        if isinstance(obj.get("error"), str):
            self._errors.add(obj["error"])
        message = obj.get("message")
        if not isinstance(message, dict):
            return
        content = message.get("content")
        for block in content if isinstance(content, list) else []:
            if isinstance(block, dict) and block.get("type") == "tool_use":
                self.tool_calls += 1
        ident = message.get("id")
        # One model call is printed as several lines, one for each block of its reply, with the same id.
        if not isinstance(ident, str) or ident in self._seen:
            return
        self._seen.add(ident)
        self.calls += 1
        usage = message.get("usage") if isinstance(message.get("usage"), dict) else {}
        creation = usage.get("cache_creation") if isinstance(usage.get("cache_creation"), dict) else {}
        model = message.get("model")
        self._on_call({
            "session": self.session_id, "message": ident, "model": model if isinstance(model, str) else None,
            "input": _number(usage.get("input_tokens")), "cache_read": _number(usage.get("cache_read_input_tokens")),
            "cache_write": _number(usage.get("cache_creation_input_tokens")),
            "cache_write_1h": _number(creation.get("ephemeral_1h_input_tokens")),
        })

    def fault(self) -> str | None:
        """A fault the worker's own output reports, from its fields and never from its wording."""
        status = self.result.get("api_error_status") if self.result else None
        if self._errors & LOGIN_ERRORS or status in (401, 403):
            return "login_rejected"
        if self._errors & LIMIT_ERRORS or status == 429:
            return "usage_limit"
        return None

    def close(self) -> None:
        self._file.close()
```

- [ ] **Step 4: Run the tests**

Run: `uv run pytest engine/tests/test_worker.py -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "Reading what the worker prints: model calls, tool calls, faults, the trajectory

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 10: Git on the host, the forge, and the fault table

**Files:**
- Create: `engine/src/airlock_engine/faults.py`, `engine/src/airlock_engine/gitio.py`, `engine/src/airlock_engine/forge.py`
- Test: `engine/tests/test_gitio.py`, `engine/tests/test_forge.py`

**Interfaces:**
- Consumes: the `project` fixture and `git` helper from `engine/tests/conftest.py` (Task 5).
- Produces, in `airlock_engine.faults`:
  - `Fault(kind: str, detail: str = "")` (an exception with `.kind`, `.detail`).
  - `Response(action: str, limit: int = 0)`; `action` is `"retry"`, `"fresh_worker"`, `"stop"` or `"fail"`.
  - `RESPONSES: dict[str, Response]` for the kinds `worker_lost`, `worker_crashed`, `sandbox_failed`, `forge_unreachable`, `login_rejected`, `usage_limit`, `holdouts_faulty`, `secret_in_repo`, `misconfigured`, `budget_spent`.
- Produces, in `airlock_engine.gitio`:
  - `GitError(RuntimeError)`; `git(*args: str, cwd: Path | None = None) -> str`.
  - `rev(clone: Path, ref: str) -> str`; `set_branch(clone: Path, branch: str, commit: str) -> None`; `is_ancestor(clone: Path, old: str, new: str) -> bool`.
  - `fetch_head(clone: Path, source: Path) -> str | None`: brings the commit checked out in a copied-out repo into the clone; `None` when it has no commit or is not a plain repository.
  - `export(clone: Path, commit: str, subdir: str, dest: Path) -> None` (`subdir` `""` for the whole tree); `checkout(clone: Path, branch: str, dest: Path, name: str, email: str) -> None`.
- Produces, in `airlock_engine.forge`:
  - `Forge` with `.clone(name: str, base: str, dest: Path) -> str` (the base commit), `.push(clone: Path, name: str, branch: str) -> None`, `.pull_request(name: str, branch: str, base: str, title: str, body: str) -> dict` (`{"number": int, "url": str, "opened": bool}`). Each retries an unreachable forge after 30, 120 and 300 seconds, then raises `Fault("forge_unreachable")`; a rejected login raises `Fault("login_rejected")` at once.
  - `GitHub(sleep=time.sleep)`, `Local(sleep=time.sleep)`; `for_repo(forge: str, sleep=time.sleep) -> Forge`.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_gitio.py`:

```python
import pytest

from airlock_engine import gitio
from conftest import git


@pytest.fixture
def clone(project, tmp_path):
    dest = tmp_path / "clone.git"
    gitio.git("clone", "--quiet", "--bare", str(project / "origin.git"), str(dest))
    return dest


def work(clone, tmp_path, name="work"):
    gitio.checkout(clone, "main", tmp_path / name, "airlock worker", "worker@example.invalid")
    return tmp_path / name


def test_a_failing_git_command_is_an_error_with_its_last_words(tmp_path):
    with pytest.raises(gitio.GitError, match="rev-parse failed"):
        gitio.git("rev-parse", "HEAD", cwd=tmp_path)


def test_a_checkout_has_the_identity_set_and_no_remote(clone, tmp_path):
    copy = work(clone, tmp_path)
    assert git(copy, "config", "user.email") == "worker@example.invalid" and git(copy, "config", "user.name") == "airlock worker"
    assert git(copy, "remote") == "" and git(copy, "branch", "--show-current") == "main"
    assert (copy / "spec" / "SPEC.md").is_file()


def test_a_tree_or_one_folder_of_it_is_exported_without_git(clone, tmp_path):
    base = gitio.rev(clone, "main")
    gitio.export(clone, base, "", tmp_path / "all")
    gitio.export(clone, base, "spec", tmp_path / "spec")
    assert sorted(p.name for p in (tmp_path / "all").iterdir()) == ["build.sh", "spec"]
    assert [p.name for p in (tmp_path / "spec").iterdir()] == ["SPEC.md"]
    with pytest.raises(gitio.GitError):
        gitio.export(clone, base, "nowhere", tmp_path / "none")


def test_a_new_commit_is_fetched_and_the_branch_moved_only_when_told(clone, tmp_path):
    copy = work(clone, tmp_path)
    before = gitio.rev(clone, "main")
    (copy / "a.txt").write_text("a")
    git(copy, "add", "a.txt")
    git(copy, "commit", "-q", "-m", "a")
    after = gitio.fetch_head(clone, copy)
    assert after == git(copy, "rev-parse", "HEAD") != before
    assert gitio.rev(clone, "main") == before
    assert gitio.is_ancestor(clone, before, after) and not gitio.is_ancestor(clone, after, before)
    gitio.set_branch(clone, "ticket/T-001-1", after)
    assert gitio.rev(clone, "ticket/T-001-1") == after


def test_a_folder_with_no_commit_or_no_repo_gives_nothing(clone, tmp_path):
    empty = tmp_path / "empty"
    empty.mkdir()
    assert gitio.fetch_head(clone, empty) is None
    git(empty, "init", "-q")
    assert gitio.fetch_head(clone, empty) is None


def test_a_copied_out_repo_that_borrows_objects_from_elsewhere_is_refused(clone, tmp_path):
    copy = work(clone, tmp_path)
    (copy / ".git" / "objects" / "info").mkdir(exist_ok=True)
    (copy / ".git" / "objects" / "info" / "alternates").write_text(str(clone / "objects") + "\n")
    assert gitio.fetch_head(clone, copy) is None
    other = work(clone, tmp_path, "other")
    pointer = tmp_path / "pointer"
    pointer.mkdir()
    (pointer / ".git").write_text(f"gitdir: {other / '.git'}\n")
    assert gitio.fetch_head(clone, pointer) is None


def test_a_hook_in_the_copied_out_repo_is_never_run(clone, tmp_path):
    copy = work(clone, tmp_path)
    for name in ("pre-push", "post-checkout", "reference-transaction", "pre-auto-gc"):
        hook = copy / ".git" / "hooks" / name
        hook.write_text(f"#!/bin/sh\ntouch {tmp_path / 'ran'}\n")
        hook.chmod(0o755)
    (copy / "a.txt").write_text("a")
    git(copy, "add", "a.txt")
    git(copy, "-c", "core.hooksPath=/dev/null", "commit", "-q", "-m", "a")
    assert gitio.fetch_head(clone, copy) is not None
    assert not (tmp_path / "ran").exists()
```

`engine/tests/test_forge.py`:

```python
import json
import os
from pathlib import Path

import pytest

from airlock_engine import forge, gitio
from airlock_engine.faults import RESPONSES, Fault
from conftest import git


@pytest.fixture
def slept():
    return []


@pytest.fixture
def local(slept):
    return forge.Local(sleep=slept.append)


def commit_on(clone: Path, tmp_path: Path, branch: str, name: str = "work") -> str:
    """A new commit on top of main, set as the branch in the clone."""
    gitio.checkout(clone, "main", tmp_path / name, "w", "w@example.invalid")
    (tmp_path / name / f"{name}.txt").write_text(name)
    git(tmp_path / name, "add", ".")
    git(tmp_path / name, "commit", "-q", "-m", name)
    commit = gitio.fetch_head(clone, tmp_path / name)
    gitio.set_branch(clone, branch, commit)
    return commit


def test_every_fault_kind_has_one_fixed_response():
    assert {kind: (r.action, r.limit) for kind, r in RESPONSES.items()} == {
        "worker_lost": ("fresh_worker", 2), "worker_crashed": ("fresh_worker", 2), "sandbox_failed": ("retry", 2),
        "forge_unreachable": ("stop", 0), "login_rejected": ("stop", 0), "usage_limit": ("stop", 0),
        "holdouts_faulty": ("stop", 0), "secret_in_repo": ("stop", 0), "misconfigured": ("stop", 0),
        "budget_spent": ("fail", 0),
    }
    fault = Fault("usage_limit", "resets at noon")
    assert (fault.kind, fault.detail, str(fault)) == ("usage_limit", "resets at noon", "usage_limit: resets at noon")


def test_a_clone_is_bare_and_reports_the_base_commit(local, project, tmp_path):
    origin = str(project / "origin.git")
    base = local.clone(origin, "main", tmp_path / "clone.git")
    assert base == git(project / "origin.git", "rev-parse", "main")
    assert git(tmp_path / "clone.git", "rev-parse", "--is-bare-repository") == "true"
    (tmp_path / "clone.git" / "stale").write_text("x")
    local.clone(origin, "main", tmp_path / "clone.git")
    assert not (tmp_path / "clone.git" / "stale").exists()


def test_a_base_branch_that_is_not_there_is_a_misconfiguration(local, project, tmp_path):
    with pytest.raises(Fault) as caught:
        local.clone(str(project / "origin.git"), "develop", tmp_path / "clone.git")
    assert caught.value.kind == "misconfigured"


def test_a_push_sends_only_the_ticket_branch_and_may_be_repeated(local, project, tmp_path):
    origin = project / "origin.git"
    main_before = git(origin, "rev-parse", "main")
    local.clone(str(origin), "main", tmp_path / "clone.git")
    commit = commit_on(tmp_path / "clone.git", tmp_path, "ticket/T-001-1")
    local.push(tmp_path / "clone.git", str(origin), "ticket/T-001-1")
    local.push(tmp_path / "clone.git", str(origin), "ticket/T-001-1")
    assert git(origin, "rev-parse", "ticket/T-001-1") == commit and git(origin, "rev-parse", "main") == main_before


def test_a_push_never_rewrites_what_is_already_there(local, slept, project, tmp_path):
    origin = project / "origin.git"
    local.clone(str(origin), "main", tmp_path / "clone.git")
    first = commit_on(tmp_path / "clone.git", tmp_path, "ticket/T-001-1", "one")
    local.push(tmp_path / "clone.git", str(origin), "ticket/T-001-1")
    commit_on(tmp_path / "clone.git", tmp_path, "ticket/T-001-1", "two")   # a sibling of the first, not a child
    with pytest.raises(Fault) as caught:
        local.push(tmp_path / "clone.git", str(origin), "ticket/T-001-1")
    assert caught.value.kind == "forge_unreachable" and slept == [30, 120, 300]
    assert git(origin, "rev-parse", "ticket/T-001-1") == first


def test_an_unreachable_forge_is_retried_three_times_then_stops(local, slept, tmp_path):
    with pytest.raises(Fault) as caught:
        local.clone(str(tmp_path / "nowhere.git"), "main", tmp_path / "clone.git")
    assert caught.value.kind == "forge_unreachable" and slept == [30, 120, 300]


def test_a_forge_that_comes_back_is_not_a_fault(slept, project, tmp_path, monkeypatch):
    real, failures = gitio.git, [1, 1]

    def flaky(*args, cwd=None):
        if "clone" in args and failures:
            failures.pop()
            raise gitio.GitError("git clone failed: could not resolve host")
        return real(*args, cwd=cwd)

    monkeypatch.setattr(forge.gitio, "git", flaky)
    forge.Local(sleep=slept.append).clone(str(project / "origin.git"), "main", tmp_path / "clone.git")
    assert slept == [30, 120]


def test_a_local_pull_request_is_opened_once_and_then_found(local, project):
    origin = str(project / "origin.git")
    first = local.pull_request(origin, "ticket/T-001-1", "main", "T-001: Write the thing", "body")
    again = local.pull_request(origin, "ticket/T-001-1", "main", "T-001: Write the thing", "body two")
    assert first == {"number": 1, "url": f"{origin}#1", "opened": True}
    assert again == {"number": 1, "url": f"{origin}#1", "opened": False}
    other = local.pull_request(origin, "ticket/T-002-1", "main", "T-002: Other", "body")
    assert other["number"] == 2
    kept = json.loads((project / "origin.git" / "airlock-pull-requests.json").read_text())
    assert [(pr["branch"], pr["base"], pr["title"], pr["body"]) for pr in kept] == [
        ("ticket/T-001-1", "main", "T-001: Write the thing", "body"), ("ticket/T-002-1", "main", "T-002: Other", "body")]


@pytest.fixture
def fake_gh(tmp_path, monkeypatch):
    """Puts a shell script named `gh` first on PATH. It appends its arguments to gh.log."""
    def install(script: str) -> Path:
        path = tmp_path / "bin" / "gh"
        path.parent.mkdir(exist_ok=True)
        path.write_text(f"#!/bin/sh\necho \"$@\" >> {tmp_path / 'gh.log'}\n" + script)
        path.chmod(0o755)
        monkeypatch.setenv("PATH", f"{path.parent}{os.pathsep}{os.environ['PATH']}")
        return tmp_path / "gh.log"
    return install


def test_github_finds_the_open_pull_request_for_a_branch(fake_gh, slept):
    log = fake_gh("""case "$1 $2" in "pr list") echo '[{"number": 7, "url": "https://github.com/o/r/pull/7"}]';; esac\n""")
    found = forge.GitHub(sleep=slept.append).pull_request("o/r", "ticket/T-001-1", "main", "T-001: x", "body")
    assert found == {"number": 7, "url": "https://github.com/o/r/pull/7", "opened": False}
    assert log.read_text().splitlines() == ["pr list --repo o/r --head ticket/T-001-1 --state open --json number,url"]


def test_github_opens_a_pull_request_when_there_is_none(fake_gh, slept, tmp_path):
    log = fake_gh("""case "$1 $2" in
  "pr list") echo '[]';;
  "pr create") while [ $# -gt 0 ]; do [ "$1" = --body-file ] && cp "$2" """ + str(tmp_path / "body.txt") + """; shift; done
               echo 'https://github.com/o/r/pull/12';;
esac\n""")
    made = forge.GitHub(sleep=slept.append).pull_request("o/r", "ticket/T-001-1", "main", "T-001: x", "the body\n")
    assert made == {"number": 12, "url": "https://github.com/o/r/pull/12", "opened": True}
    assert (tmp_path / "body.txt").read_text() == "the body\n"
    create = log.read_text().splitlines()[1]
    assert create.startswith("pr create --repo o/r --head ticket/T-001-1 --base main --title T-001: x --body-file ")


def test_github_tells_a_rejected_login_from_an_unreachable_forge_by_asking(fake_gh, slept):
    fake_gh("""case "$1 $2" in "auth status") exit 1;; *) exit 1;; esac\n""")
    with pytest.raises(Fault) as caught:
        forge.GitHub(sleep=slept.append).pull_request("o/r", "b", "main", "t", "body")
    assert caught.value.kind == "login_rejected" and slept == []
    fake_gh("""case "$1 $2" in "auth status") exit 0;; *) exit 1;; esac\n""")
    with pytest.raises(Fault) as caught:
        forge.GitHub(sleep=slept.append).pull_request("o/r", "b", "main", "t", "body")
    assert caught.value.kind == "forge_unreachable" and slept == [30, 120, 300]


def test_github_uses_https_and_the_hosts_gh_login_for_git():
    hub = forge.GitHub()
    assert hub._url("o/r") == "https://github.com/o/r.git"
    assert hub._git_options() == ["-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential"]
    assert isinstance(forge.for_repo("github"), forge.GitHub) and isinstance(forge.for_repo("local"), forge.Local)
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_gitio.py engine/tests/test_forge.py -q`
Expected: FAIL, `ImportError` for `gitio`, `forge`, `faults`

- [ ] **Step 3: Write `faults.py`**

```python
"""Faults: something other than the work failing. Each kind has one fixed response."""
from __future__ import annotations

from dataclasses import dataclass


class Fault(Exception):
    """Raised by a stage that could not do its job because something outside the work failed."""

    def __init__(self, kind: str, detail: str = "") -> None:
        super().__init__(f"{kind}: {detail}" if detail else kind)
        self.kind = kind
        self.detail = detail


@dataclass(frozen=True)
class Response:
    action: str      # retry the stage | fresh_worker: restart the iteration with a new worker | stop | fail
    limit: int = 0   # how many times, for retry and fresh_worker


RESPONSES: dict[str, Response] = {
    # The two share one count: at most two fresh-worker restarts in a run.
    "worker_lost": Response("fresh_worker", 2),      # the worker sandbox was lost, or was ended from inside
    "worker_crashed": Response("fresh_worker", 2),   # Claude Code ended without a result, or its output was unreadable
    "sandbox_failed": Response("retry", 2),          # a sandbox failed to start or was lost, or validation ran past its limit
    "forge_unreachable": Response("stop"),           # the forge adapter has already retried the failed call
    "login_rejected": Response("stop"),              # never retried automatically
    "usage_limit": Response("stop"),
    "holdouts_faulty": Response("stop"),             # a fault in the hidden tests, not in the work
    "secret_in_repo": Response("stop"),              # the credential was found in a repo copied out of a worker
    "misconfigured": Response("stop"),               # the lane names something that is not there
    "budget_spent": Response("fail"),
}
```

- [ ] **Step 4: Write `gitio.py`**

```python
"""Git on the host. A worker's own copy of git is never trusted: its hooks and settings are not used."""
from __future__ import annotations

import io
import os
import subprocess
import tarfile
from pathlib import Path

# No hooks, no helper programs named by a repository's own settings.
SAFE = ["-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false", "-c", "protocol.ext.allow=never",
        "-c", "gc.auto=0"]


class GitError(RuntimeError):
    """A git command did not succeed."""


def git(*args: str, cwd: Path | None = None) -> str:
    proc = subprocess.run(["git", *SAFE, *args], cwd=cwd, capture_output=True, text=True, stdin=subprocess.DEVNULL,
                          env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
    if proc.returncode != 0:
        name = next((arg for arg in args if not arg.startswith("-") and "=" not in arg), "command")
        raise GitError(f"git {name} failed: {proc.stderr.strip()[-300:]}")
    return proc.stdout.strip()


def rev(clone: Path, ref: str) -> str:
    return git("rev-parse", "--verify", "--quiet", f"{ref}^{{commit}}", cwd=clone)


def set_branch(clone: Path, branch: str, commit: str) -> None:
    git("update-ref", f"refs/heads/{branch}", commit, cwd=clone)


def is_ancestor(clone: Path, old: str, new: str) -> bool:
    proc = subprocess.run(["git", "merge-base", "--is-ancestor", old, new], cwd=clone, capture_output=True)
    return proc.returncode == 0


def _plain(source: Path) -> bool:
    """Whether the folder is a repository that keeps all its own objects: nothing borrowed, nothing elsewhere."""
    store = source / ".git"
    if store.is_symlink() or not store.is_dir() or (store / "objects").is_symlink():
        return False
    return not (store / "commondir").exists() and not (store / "objects" / "info" / "alternates").exists()


def fetch_head(clone: Path, source: Path) -> str | None:
    """Bring the commit checked out in a copied-out repo into the clone. No branch is moved.

    None when the folder has no commit, or is not a plain repository: one that points at, or borrows
    objects from, somewhere else on the host could be used to carry other files out.
    """
    if not _plain(source):
        return None
    try:
        git("fetch", "--quiet", "--no-tags", str(source), "HEAD", cwd=clone)
    except GitError:
        return None
    return rev(clone, "FETCH_HEAD")


def export(clone: Path, commit: str, subdir: str, dest: Path) -> None:
    """The files of a commit, or of one folder of it, with no git data."""
    tree = f"{commit}:{subdir}" if subdir else commit
    proc = subprocess.run(["git", "archive", "--format=tar", tree], cwd=clone, capture_output=True)
    if proc.returncode != 0:
        raise GitError(f"git archive failed: {proc.stderr.decode(errors='replace').strip()[-300:]}")
    dest.mkdir(parents=True)
    with tarfile.open(fileobj=io.BytesIO(proc.stdout)) as tar:
        tar.extractall(dest, filter="data")


def checkout(clone: Path, branch: str, dest: Path, name: str, email: str) -> None:
    """A working copy on the branch, for a worker: the commit identity set, and no remote."""
    git("clone", "--quiet", "--branch", branch, str(clone), str(dest))
    git("remote", "remove", "origin", cwd=dest)
    git("config", "user.name", name, cwd=dest)
    git("config", "user.email", email, cwd=dest)
```

- [ ] **Step 5: Write `forge.py`**

```python
"""Where the repo lives: clone it, push a ticket's branch, open its pull request. The host does this, never a sandbox."""
from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
import time
from collections.abc import Callable
from pathlib import Path
from typing import TypeVar

from . import gitio
from .faults import Fault

DELAYS = (30, 120, 300)   # seconds before the first, second and third retry of a call that could not reach the forge
T = TypeVar("T")


class Unreachable(Exception):
    """One call to the forge did not succeed."""


class Forge:
    def __init__(self, sleep: Callable[[float], None] = time.sleep) -> None:
        self._sleep = sleep

    # What a kind of forge supplies.
    def _url(self, name: str) -> str: raise NotImplementedError
    def _git_options(self) -> list[str]: return []
    def _login_ok(self) -> bool: return True
    def _find(self, name: str, branch: str) -> dict | None: raise NotImplementedError
    def _open(self, name: str, branch: str, base: str, title: str, body: str) -> dict: raise NotImplementedError

    def _retry(self, what: str, call: Callable[[], T]) -> T:
        """Make the call; retry only it, not the stage. git cannot tell a rejected login from no network, so ask."""
        for delay in (*DELAYS, None):
            try:
                return call()
            except Unreachable as exc:
                if not self._login_ok():
                    raise Fault("login_rejected", f"{what}: the forge rejected the login") from None
                if delay is None:
                    raise Fault("forge_unreachable", f"{what}: {exc}") from None
                self._sleep(delay)
        raise AssertionError("unreachable")

    def _git(self, *args: str, cwd: Path | None = None) -> str:
        try:
            return gitio.git(*self._git_options(), *args, cwd=cwd)
        except gitio.GitError as exc:
            raise Unreachable(str(exc)) from None

    def clone(self, name: str, base: str, dest: Path) -> str:
        """A bare clone at dest, replacing whatever was there. Returns the base branch's commit."""
        def call() -> None:
            shutil.rmtree(dest, ignore_errors=True)
            self._git("clone", "--quiet", "--bare", self._url(name), str(dest))

        self._retry("clone", call)
        try:
            return gitio.rev(dest, base)
        except gitio.GitError:
            raise Fault("misconfigured", f"the repo has no branch {base}") from None

    def push(self, clone: Path, name: str, branch: str) -> None:
        """Push one branch. Never forced: a push that would rewrite the branch is refused by the forge."""
        ref = f"refs/heads/{branch}"
        self._retry("push", lambda: self._git("push", "--quiet", self._url(name), f"{ref}:{ref}", cwd=clone))

    def pull_request(self, name: str, branch: str, base: str, title: str, body: str) -> dict:
        """The open pull request for the branch: found if there is one, opened if not. Never merged."""
        found = self._retry("looking for the pull request", lambda: self._find(name, branch))
        if found is not None:
            return {**found, "opened": False}
        made = self._retry("opening the pull request", lambda: self._open(name, branch, base, title, body))
        return {**made, "opened": True}


class GitHub(Forge):
    """GitHub, through git over HTTPS and the `gh` login already on the host."""

    def _url(self, name: str) -> str:
        return f"https://github.com/{name}.git"

    def _git_options(self) -> list[str]:
        return ["-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential"]

    def _gh(self, *args: str) -> str:
        try:
            proc = subprocess.run(["gh", *args], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        except FileNotFoundError:
            raise Fault("misconfigured", "gh is not installed") from None
        if proc.returncode != 0:
            raise Unreachable(f"gh {' '.join(args[:2])} failed: {proc.stderr.strip()[-300:]}")
        return proc.stdout

    def _login_ok(self) -> bool:
        return subprocess.run(["gh", "auth", "status"], capture_output=True, stdin=subprocess.DEVNULL).returncode == 0

    def _find(self, name: str, branch: str) -> dict | None:
        listed = json.loads(self._gh("pr", "list", "--repo", name, "--head", branch, "--state", "open",
                                     "--json", "number,url"))
        return {"number": listed[0]["number"], "url": listed[0]["url"]} if listed else None

    def _open(self, name: str, branch: str, base: str, title: str, body: str) -> dict:
        with tempfile.NamedTemporaryFile("w", suffix=".md") as file:
            file.write(body)
            file.flush()
            url = self._gh("pr", "create", "--repo", name, "--head", branch, "--base", base, "--title", title,
                           "--body-file", file.name).strip().splitlines()[-1]
        return {"number": int(url.rstrip("/").rsplit("/", 1)[-1]), "url": url}


class Local(Forge):
    """A bare repository on this machine, for tests and trials. Its pull requests are lines in a file inside it."""

    def _url(self, name: str) -> str:
        return name

    def _requests(self, name: str) -> Path:
        return Path(name) / "airlock-pull-requests.json"

    def _find(self, name: str, branch: str) -> dict | None:
        file = self._requests(name)
        for each in json.loads(file.read_text()) if file.is_file() else []:
            if each["branch"] == branch:
                return {"number": each["number"], "url": each["url"]}
        return None

    def _open(self, name: str, branch: str, base: str, title: str, body: str) -> dict:
        file = self._requests(name)
        kept = json.loads(file.read_text()) if file.is_file() else []
        made = {"number": len(kept) + 1, "url": f"{name}#{len(kept) + 1}"}
        kept.append({**made, "branch": branch, "base": base, "title": title, "body": body})
        file.write_text(json.dumps(kept, indent=2))
        return made


def for_repo(forge: str, sleep: Callable[[float], None] = time.sleep) -> Forge:
    return {"github": GitHub, "local": Local}[forge](sleep)
```

- [ ] **Step 6: Run the tests**

Run: `uv run pytest engine/tests/test_gitio.py engine/tests/test_forge.py -q`
Expected: PASS. The hook test matters: if `ran` exists, find which git command ran the hook and add the setting that stops it to `SAFE`; do not delete the test.

- [ ] **Step 7: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "Git on the host, the forge adapters, and the fault table

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 11: The run's state, its summary, and the four host-only stages

The lead merges the three tracks first:

```bash
git merge --no-ff track/graph track/worker track/forge -m "Merge the graph, worker and forge tracks

Co-Authored-By: Claude <noreply@anthropic.com>"
uv run pytest -q
```

Expected: PASS, all tests. Then remove the three worktrees with `git worktree remove`.

**Files:**
- Create: `engine/src/airlock_engine/context.py`, `engine/src/airlock_engine/summary.py`
- Create: `engine/src/airlock_engine/stages/__init__.py`, `stages/intake.py`, `stages/prepare.py`, `stages/filter.py`, `stages/deliver.py`
- Create: `engine/tests/helpers.py`
- Test: `engine/tests/test_summary.py`, `engine/tests/test_stages_host.py`

**Interfaces:**
- Consumes: `Ledger`, `Event` (Task 5); `lanes.Lane`, `tickets` (Task 6); `StageNode` (Task 7); `crossing.verdicts` (Task 8); `Forge`, `Fault`, `gitio` (Task 10).
- Produces, in `airlock_engine.context`:
  - `Services(sandboxes: object, forge: Forge)`.
  - `Context(*, run_id: str, lane: Lane, ticket_path: Path, folder: Path, ledger: Ledger, services: Services)` with attributes `signals: dict[tuple[str, int], str]`, `outputs: dict[tuple[str, int], dict]`, `session`, `session_id`, `session_cost: float`, `session_rounds: int`, `seq: int`, `iteration: int`, `plan: dict`; and methods `.ticket() -> Ticket`, `.out(stage: str) -> dict` (this iteration's output of that stage, else the one from before the loop), `.event(kind: str, body: dict) -> int`, `.stage_dir() -> Path` (`<folder>/stage-<seq>`, created), `.drop_session() -> None`.
- Produces, in `airlock_engine.summary`:
  - `StageRow` with `seq, stage, iteration, mode, at, signal, duration_s, turns, tool_calls, calls, input, output, cache_read, cache_write, cache_write_1h, cost_usd, cold, gap_s, faults, trajectory, summary`.
  - `Summary` with `rows, result, reason, closed, cost_usd, iterations, duration_s, faults`.
  - `summarise(events: list[Event]) -> Summary`; `clock(seconds: float) -> str` (`"62 s"`, `"3 min 05 s"`).
- Produces, in `airlock_engine.stages`: `Stage(run, given=None)`; `STAGES: dict[str, Stage]` (four entries now, seven after Task 12). A stage's `run(ctx: Context, node: StageNode) -> tuple[str, dict]`.
- Stage outputs fixed here: `intake`: `{"id", "title", "gate": list[str], "body_hash"}` or `{"reason"}`; `prepare`: `{"clone": str, "branch": str, "base_commit": str}`; `filter`: `{"verdicts": [{"id", "verdict"}], "holdouts_hash", "untestable": list[str]}`; `deliver`: `{"number", "url", "opened"}`.
- Produces, for tests, in `engine/tests/helpers.py`: `make_context(project: Path, *, sandboxes: object = None) -> Context` (a run `T-001-1` of lane `toy` with a real ledger in `project/.airlock/` and the `Local` forge).

- [ ] **Step 1: Write the test helper**

`engine/tests/helpers.py`:

```python
from pathlib import Path

from airlock_engine import forge, lanes
from airlock_engine.context import Context, Services
from airlock_engine.ledger import Ledger


def make_context(project: Path, *, sandboxes: object = None) -> Context:
    """A run T-001-1 of the toy lane: a real ledger in project/.airlock, the local forge, and no sleeping."""
    config = lanes.load(project / "lanes.yaml")
    ledger = Ledger(project / ".airlock" / "ledger.db")
    run_id = ledger.new_run("T-001", "toy", config.graph_hash("toy"))
    folder = project / ".airlock" / "runs" / run_id
    folder.mkdir(parents=True)
    return Context(run_id=run_id, lane=config.lanes["toy"], ticket_path=project / "tickets" / "T-001.md",
                   folder=folder, ledger=ledger,
                   services=Services(sandboxes=sandboxes, forge=forge.Local(sleep=lambda seconds: None)))
```

- [ ] **Step 2: Write the failing tests**

`engine/tests/test_summary.py`:

```python
from airlock_engine.ledger import Event
from airlock_engine.summary import clock, summarise


def at(minute: int, second: int = 0) -> str:
    return f"2026-12-05T10:{minute:02d}:{second:02d}+00:00"


def call(seq, when, session, *, read, write, fresh=2):
    return Event(seq, when, "model_call", {"stage": "implement", "iteration": 1, "session": session, "message": f"m{seq}",
                                           "model": "m", "input": fresh, "cache_read": read, "cache_write": write,
                                           "cache_write_1h": write})


def finished(seq, when, stage, iteration, signal, duration, output=None, cost=None):
    body = {"stage": stage, "iteration": iteration, "signal": signal, "output": output or {}, "duration_s": duration}
    if cost is not None:
        body["cost_usd"] = cost
    return Event(seq, when, "stage_finished", body)


EVENTS = [
    Event(1, at(0), "run_started", {"ticket": "T-001", "lane": "toy"}),
    Event(2, at(0), "stage_started", {"stage": "implement", "iteration": 1, "mode": "fresh", "trajectory": "trajectory-2.jsonl"}),
    call(3, at(0, 5), "s1", read=0, write=5000),
    call(4, at(0, 20), "s1", read=5000, write=300),
    finished(5, at(1, 2), "implement", 1, "done", 62.0,
             {"turns": 9, "tool_calls": 7, "output_tokens": 530, "summary": "/x/summary.md"}, cost=0.10),
    Event(6, at(1, 2), "stage_started", {"stage": "collect", "iteration": 1}),
    Event(7, at(1, 3), "fault", {"stage": "collect", "iteration": 1, "kind": "forge_unreachable",
                                 "detail": "push: no route", "response": "stop"}),
    finished(8, at(1, 5), "collect", 1, "new_commit", 3.0),
    Event(9, at(9, 0), "stage_started", {"stage": "implement", "iteration": 2, "mode": "resumed", "trajectory": "trajectory-9.jsonl"}),
    call(10, at(9, 0), "s1", read=100, write=6000),
    call(11, at(9, 10), "s1", read=6100, write=50),
    finished(12, at(9, 20), "implement", 2, "done", 20.0, {"turns": 5, "tool_calls": 2, "output_tokens": 161}, cost=0.14),
    Event(13, at(9, 21), "graph_result", {"result": "passed", "reason": ""}),
    Event(14, at(9, 22), "run_closed", {"sandboxes_deleted": []}),
]


def test_each_stage_gets_a_row_with_its_calls_added_up():
    summary = summarise(EVENTS)
    first, collect, second = summary.rows
    assert (first.stage, first.iteration, first.mode, first.signal, first.duration_s) == ("implement", 1, "fresh", "done", 62.0)
    assert (first.calls, first.input, first.cache_read, first.cache_write, first.cache_write_1h) == (2, 4, 5000, 5300, 5300)
    assert (first.turns, first.tool_calls, first.output, first.cost_usd) == (9, 7, 530, 0.10)
    assert first.trajectory == "trajectory-2.jsonl" and first.summary == "/x/summary.md" and first.seq == 2
    assert (collect.stage, collect.signal, collect.cost_usd, collect.calls) == ("collect", "new_commit", 0.0, 0)
    assert collect.faults == ["forge_unreachable: push: no route; stop"]
    assert (second.mode, second.cost_usd) == ("resumed", 0.14)


def test_the_totals_and_the_result():
    summary = summarise(EVENTS)
    assert (summary.result, summary.reason, summary.closed) == ("passed", "", True)
    assert round(summary.cost_usd, 2) == 0.24 and summary.iterations == 2 and summary.duration_s == 562.0


def test_a_resumed_stage_is_cold_when_its_first_call_read_under_half_from_the_cache():
    first, _, second = summarise(EVENTS).rows
    assert first.cold is False and first.gap_s is None        # a fresh worker is never called cold
    assert second.cold is True and second.gap_s == 520.0      # 10:00:20 to 10:09:00
    warm = [e if e.seq != 10 else call(10, at(9, 0), "s1", read=5000, write=200) for e in EVENTS]
    again = summarise(warm).rows[2]
    assert again.cold is False and again.gap_s == 520.0


def test_a_run_still_going_has_no_result_and_an_unfinished_row():
    summary = summarise(EVENTS[:4])
    assert summary.result is None and summary.closed is False
    assert summary.rows[0].signal is None and summary.rows[0].calls == 2 and summary.duration_s == 20.0
    assert summarise([]).rows == [] and summarise([]).duration_s == 0.0


def test_the_last_result_wins_after_a_resume():
    events = EVENTS[:13] + [Event(13, at(9, 21), "graph_result", {"result": "stopped", "reason": "usage_limit"}),
                            Event(14, at(20, 0), "graph_result", {"result": "passed", "reason": ""})]
    assert summarise(events).result == "passed"
    assert summarise(events[:14]).reason == "usage_limit"


def test_a_fault_before_any_stage_is_kept_on_the_summary():
    events = [EVENTS[0], Event(2, at(0), "fault", {"stage": "implement", "iteration": 1, "kind": "budget_spent",
                                                   "detail": "ticket_usd", "response": "fail"})]
    assert summarise(events).faults == ["budget_spent: ticket_usd; fail"]


def test_times_read_as_a_person_would_say_them():
    assert [clock(s) for s in (0, 3.4, 59.6, 62, 185, 3600)] == ["0 s", "3 s", "60 s", "1 min 02 s", "3 min 05 s", "60 min 00 s"]
```

`engine/tests/test_stages_host.py`:

```python
import json
from pathlib import Path

import pytest

from airlock_engine import gitio
from airlock_engine.faults import Fault
from airlock_engine.graph import StageNode
from airlock_engine.stages import STAGES
from conftest import TICKET, git
from helpers import make_context


def run(ctx, stage, iteration=0):
    ctx.iteration = iteration
    ctx.seq = ctx.ledger.next_seq(ctx.run_id)
    signal, output = STAGES[stage].run(ctx, StageNode(stage))
    ctx.signals[(stage, iteration)], ctx.outputs[(stage, iteration)] = signal, output
    return signal, output


def scored(ctx, tmp_path, criteria, iteration=1):
    card = tmp_path / f"scorecard-{iteration}.json"
    card.write_text(json.dumps({"criteria": criteria, "holdouts_hash": "sha256:abc", "scenarios": [
        {"id": "SCN-secret", "criteria": ["AC-01"], "result": "fail", "step": 2, "reason": "expected 11.70"}]}))
    ctx.outputs[("validate", iteration)] = {"scorecard": str(card)}


def test_intake_accepts_a_ticket_whose_gate_has_hidden_tests(project):
    signal, output = run(make_context(project), "intake")
    assert signal == "accepted"
    assert (output["id"], output["title"], output["gate"]) == ("T-001", "Write the thing", ["AC-01", "AC-02"])
    assert output["body_hash"].startswith("sha256:")


def test_intake_refuses_a_gate_with_no_hidden_tests_and_a_ticket_it_cannot_read(project):
    (project / "tickets" / "T-001.md").write_text(TICKET.replace("AC-02", "AC-09"))
    assert run(make_context(project), "intake") == ("refused", {"reason": "no hidden tests for AC-09"})
    (project / "tickets" / "T-001.md").write_text("no header\n")
    signal, output = run(make_context(project), "intake")
    assert signal == "refused" and "header" in output["reason"]


def test_prepare_makes_a_clean_clone_with_the_tickets_branch_at_the_base(project):
    ctx = make_context(project)
    signal, output = run(ctx, "prepare")
    clone = Path(output["clone"])
    assert signal == "ready" and clone == ctx.folder / "clone.git" and output["branch"] == "ticket/T-001-1"
    assert output["base_commit"] == git(project / "origin.git", "rev-parse", "main")
    assert gitio.rev(clone, "ticket/T-001-1") == output["base_commit"]
    (clone / "stale").write_text("x")
    run(ctx, "prepare")
    assert not (clone / "stale").exists()


def test_prepare_pushes_nothing(project):
    run(make_context(project), "prepare")
    assert git(project / "origin.git", "branch", "--format=%(refname:short)") == "main"


@pytest.mark.parametrize("criteria, signal, untestable", [
    ({"AC-01": "met", "AC-02": "met", "AC-03": "not_met"}, "passed", []),
    ({"AC-01": "met", "AC-02": "not_met"}, "not_passed", []),
    ({"AC-01": "met", "AC-02": "error"}, "untestable", ["AC-02"]),
    ({"AC-01": "not_tested", "AC-02": "met"}, "untestable", ["AC-01"]),
    ({"AC-01": "met"}, "untestable", ["AC-02"]),
])
def test_filter_reduces_a_scorecard_to_the_gate(project, tmp_path, criteria, signal, untestable):
    ctx = make_context(project)
    run(ctx, "intake")
    scored(ctx, tmp_path, criteria)
    got, output = run(ctx, "filter", iteration=1)
    assert got == signal and output["untestable"] == untestable and output["holdouts_hash"] == "sha256:abc"
    assert [each["id"] for each in output["verdicts"]] == ["AC-01", "AC-02"]
    assert set(json.dumps(output).split('"')) & {"SCN-secret", "expected 11.70", "AC-03"} == set()


def test_filter_never_reads_a_missing_or_broken_scorecard_as_a_verdict(project, tmp_path):
    ctx = make_context(project)
    run(ctx, "intake")
    for text in (None, "not json", "[1]"):
        card = tmp_path / "card.json"
        card.unlink(missing_ok=True)
        if text is not None:
            card.write_text(text)
        ctx.outputs[("validate", 1)] = {"scorecard": str(card)}
        with pytest.raises(Fault) as caught:
            run(ctx, "filter", iteration=1)
        assert caught.value.kind == "holdouts_faulty"


def deliverable(project, tmp_path):
    ctx = make_context(project)
    run(ctx, "intake")
    run(ctx, "prepare")
    said = tmp_path / "summary.md"
    said.write_text("Wrote the thing. The spec does not say what happens at zero.\n")
    ctx.outputs[("implement", 2)] = {"summary": str(said)}
    scored(ctx, tmp_path, {"AC-01": "met", "AC-02": "met"}, iteration=2)
    run(ctx, "filter", iteration=2)
    ctx.event("stage_started", {"stage": "implement", "iteration": 2, "mode": "resumed"})
    ctx.event("stage_finished", {"stage": "implement", "iteration": 2, "signal": "done", "output": {},
                                 "duration_s": 20.0, "cost_usd": 0.16})
    return ctx


def test_deliver_opens_a_pull_request_that_says_what_was_done_and_how_it_was_judged(project, tmp_path):
    ctx = deliverable(project, tmp_path)
    signal, output = run(ctx, "deliver")
    assert signal == "delivered" and output == {"number": 1, "url": f"{project.resolve() / 'origin.git'}#1", "opened": True}
    (made,) = json.loads((project / "origin.git" / "airlock-pull-requests.json").read_text())
    assert (made["branch"], made["base"], made["title"]) == ("ticket/T-001-1", "main", "T-001: Write the thing")
    body = made["body"]
    assert "Write the thing described in `spec/SPEC.md`." in body
    assert "| AC-01 | met |" in body and "| AC-02 | met |" in body
    assert "Iterations: 2." in body and "Cost: $0.16." in body and "run T-001-1" in body
    assert "## Worker's summary" in body and "does not say what happens at zero" in body
    assert "SCN-secret" not in body and "11.70" not in body


def test_deliver_finds_the_pull_request_it_already_opened(project, tmp_path):
    ctx = deliverable(project, tmp_path)
    run(ctx, "deliver")
    assert run(ctx, "deliver")[1]["opened"] is False
    assert len(json.loads((project / "origin.git" / "airlock-pull-requests.json").read_text())) == 1
```

- [ ] **Step 3: Run them to see them fail**

Run: `uv run pytest engine/tests/test_summary.py engine/tests/test_stages_host.py -q`
Expected: FAIL, `ImportError` for `context`, `summary`, `stages`

- [ ] **Step 4: Write `context.py`**

```python
"""What a stage is given: the run so far, and the outside world it may use."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from . import tickets
from .forge import Forge
from .lanes import Lane
from .ledger import Ledger


@dataclass
class Services:
    sandboxes: object   # open_worker(...), validate(...), delete(name), names(); see sandboxes.Real
    forge: Forge


class Context:
    """One run. Stages read earlier stages' outputs from it and leave their own to the runner to record."""

    def __init__(self, *, run_id: str, lane: Lane, ticket_path: Path, folder: Path, ledger: Ledger,
                 services: Services) -> None:
        self.run_id = run_id
        self.lane = lane
        self.ticket_path = ticket_path
        self.folder = folder            # .airlock/runs/<run id>
        self.ledger = ledger
        self.services = services
        self.signals: dict[tuple[str, int], str] = {}    # (stage, iteration) -> its latest signal
        self.outputs: dict[tuple[str, int], dict] = {}   # (stage, iteration) -> its latest output
        self.session = None             # the open worker session, if there is one
        self.session_id: str | None = None   # Claude Code's id for the conversation in it
        self.session_cost = 0.0         # the running cost that conversation last reported
        self.session_rounds = 0         # iterations that conversation has worked
        self.seq = 0                    # the number of the current stage's stage_started event
        self.iteration = 0              # 0 outside a loop
        self.plan: dict = {}            # what a stage's `given` decided, for its `run`

    def ticket(self) -> tickets.Ticket:
        return tickets.load(self.ticket_path)

    def out(self, stage: str) -> dict:
        """This iteration's output of that stage, else its output from before the loop."""
        for key in ((stage, self.iteration), (stage, 0)):
            if key in self.outputs:
                return self.outputs[key]
        raise KeyError(f"stage {stage} has no output yet")

    def event(self, kind: str, body: dict) -> int:
        return self.ledger.add(self.run_id, kind, body)

    def stage_dir(self) -> Path:
        """Where the current stage keeps its files."""
        path = self.folder / f"stage-{self.seq}"
        path.mkdir(parents=True, exist_ok=True)
        return path

    def drop_session(self) -> None:
        """Close the worker sandbox, if there is one, and forget its conversation."""
        if self.session is not None:
            try:
                self.session.close()
            except Exception:
                pass  # resume and the sweep of recorded sandbox names catch one that would not close
        self.session, self.session_id, self.session_cost, self.session_rounds = None, None, 0.0, 0
```

- [ ] **Step 5: Write `summary.py`**

```python
"""A run, worked out from its events. Nothing here is stored; it is computed each time it is asked for."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime

from .ledger import Event


@dataclass
class StageRow:
    seq: int                       # the stage_started event's number
    stage: str
    iteration: int
    at: str
    mode: str | None = None        # worker stages: fresh or resumed
    trajectory: str | None = None
    signal: str | None = None      # None while the stage is running, or when it never finished
    duration_s: float | None = None
    turns: int | None = None
    tool_calls: int | None = None
    summary: str | None = None     # the path of the worker's closing summary
    calls: int = 0
    input: int = 0
    output: int = 0
    cache_read: int = 0
    cache_write: int = 0
    cache_write_1h: int = 0
    cost_usd: float = 0.0
    cold: bool = False             # resumed, and the first call read under half its input from the cache
    gap_s: float | None = None     # resumed: seconds since the conversation's previous model call
    faults: list[str] = field(default_factory=list)


@dataclass
class Summary:
    rows: list[StageRow] = field(default_factory=list)
    result: str | None = None      # passed, failed or stopped; None while running or after a crash
    reason: str = ""
    closed: bool = False
    cost_usd: float = 0.0
    iterations: int = 0
    duration_s: float = 0.0
    faults: list[str] = field(default_factory=list)   # faults raised before any stage had started


def _seconds(start: str, end: str) -> float:
    return (datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds()


def clock(seconds: float) -> str:
    whole = round(seconds)
    return f"{whole} s" if whole <= 60 else f"{whole // 60} min {whole % 60:02d} s"


def summarise(events: list[Event]) -> Summary:
    found = Summary()
    row: StageRow | None = None
    last_call: dict[object, str] = {}   # conversation -> when its latest model call was recorded
    for event in events:
        body = event.body
        if event.kind == "stage_started":
            row = StageRow(seq=event.seq, stage=body["stage"], iteration=body["iteration"], at=event.at,
                           mode=body.get("mode"), trajectory=body.get("trajectory"))
            found.rows.append(row)
        elif event.kind == "model_call" and row is not None:
            session = body.get("session")
            if row.calls == 0 and row.mode == "resumed":
                total = body["input"] + body["cache_read"] + body["cache_write"]
                row.cold = total > 0 and body["cache_read"] * 2 < total
                row.gap_s = _seconds(last_call[session], event.at) if session in last_call else None
            row.calls += 1
            row.input += body["input"]
            row.cache_read += body["cache_read"]
            row.cache_write += body["cache_write"]
            row.cache_write_1h += body.get("cache_write_1h", 0)
            last_call[session] = event.at
        elif event.kind == "stage_finished" and row is not None:
            output = body.get("output") or {}
            row.signal, row.duration_s = body["signal"], body.get("duration_s")
            row.turns, row.tool_calls = output.get("turns"), output.get("tool_calls")
            row.output, row.summary = output.get("output_tokens") or 0, output.get("summary")
            row.cost_usd = body.get("cost_usd") or 0.0
        elif event.kind == "fault":
            said = f"{body['kind']}: {body['detail']}; {body['response']}"
            (row.faults if row is not None else found.faults).append(said)
        elif event.kind == "graph_result":
            found.result, found.reason = body["result"], body.get("reason", "")
        elif event.kind == "run_closed":
            found.closed = True
    found.cost_usd = sum(each.cost_usd for each in found.rows)
    found.iterations = max((each.iteration for each in found.rows), default=0)
    found.duration_s = _seconds(events[0].at, events[-1].at) if events else 0.0
    return found
```

- [ ] **Step 6: Write the four stages**

`engine/src/airlock_engine/stages/intake.py`:

```python
"""Reads the ticket and checks that every criterion in its gate has hidden tests."""
from __future__ import annotations

import hashlib

from .. import tickets
from ..context import Context
from ..graph import StageNode


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    try:
        ticket = ctx.ticket()
    except tickets.TicketError as exc:
        return "refused", {"reason": str(exc)}
    known = tickets.criteria(ctx.lane.holdouts)
    if missing := [each for each in ticket.gate if each not in known]:
        return "refused", {"reason": f"no hidden tests for {', '.join(missing)}"}
    return "accepted", {"id": ticket.id, "title": ticket.title, "gate": list(ticket.gate),
                        "body_hash": "sha256:" + hashlib.sha256(ticket.body.encode()).hexdigest()}
```

`engine/src/airlock_engine/stages/prepare.py`:

```python
"""Makes the host's own clean clone of the repo and the ticket's branch in it. Nothing is pushed yet."""
from __future__ import annotations

from .. import gitio
from ..context import Context
from ..graph import StageNode


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    clone = ctx.folder / "clone.git"
    base = ctx.services.forge.clone(ctx.lane.repo.name, ctx.lane.repo.base, clone)
    branch = f"ticket/{ctx.run_id}"
    gitio.set_branch(clone, branch, base)
    return "ready", {"clone": str(clone), "branch": branch, "base_commit": base}
```

`engine/src/airlock_engine/stages/filter.py`:

```python
"""Reduces a scorecard to the gate's criteria. Its output is all of a scorecard that later stages see."""
from __future__ import annotations

import json
from pathlib import Path

from .. import crossing
from ..context import Context
from ..faults import Fault
from ..graph import StageNode


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    gate = ctx.out("intake")["gate"]
    try:
        card = json.loads(Path(ctx.out("validate")["scorecard"]).read_text())
        criteria = card["criteria"]
        if not isinstance(criteria, dict):
            raise TypeError("criteria is not a mapping")
    except (OSError, ValueError, KeyError, TypeError) as exc:
        # A scorecard that cannot be read is never a verdict.
        raise Fault("holdouts_faulty", f"the scorecard could not be read: {type(exc).__name__}") from None
    # error and not_tested are faults in the tests, not in the work.
    untestable = [each for each in gate if criteria.get(each) not in ("met", "not_met")]
    listed = [{"id": ident, "verdict": word} for ident, word in crossing.verdicts(gate, criteria).items]
    if untestable:
        signal = "untestable"
    else:
        signal = "passed" if all(each["verdict"] == "met" for each in listed) else "not_passed"
    return signal, {"verdicts": listed, "holdouts_hash": card.get("holdouts_hash"), "untestable": untestable}
```

`engine/src/airlock_engine/stages/deliver.py`:

```python
"""Opens the pull request, or finds the one already open for the branch. It never merges."""
from __future__ import annotations

from pathlib import Path

from ..context import Context
from ..graph import StageNode
from ..summary import Summary, clock, summarise
from ..tickets import Ticket


def body(ticket: Ticket, run_id: str, verdicts: list[dict], summary: Summary, said: str) -> str:
    rows = "".join(f"| {each['id']} | {each['verdict']} |\n" for each in verdicts)
    parts = [ticket.body.rstrip(), "## Verdict", f"| Criterion | Result |\n|---|---|\n{rows}".rstrip(),
             f"Iterations: {summary.iterations}. Time: {clock(summary.duration_s)}. Cost: ${summary.cost_usd:.2f}."]
    if said.strip():
        parts += ["## Worker's summary", said.strip()]
    parts.append(f"Opened by airlock, run {run_id}. Review before merging.")
    return "\n\n".join(parts) + "\n"


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    ticket, prepared = ctx.ticket(), ctx.out("prepare")
    last = max(iteration for stage, iteration in ctx.outputs if stage == "filter")
    kept = ctx.outputs.get(("implement", last), {}).get("summary")
    said = Path(kept).read_text() if kept and Path(kept).is_file() else ""
    text = body(ticket, ctx.run_id, ctx.outputs[("filter", last)]["verdicts"],
                summarise(ctx.ledger.events(ctx.run_id)), said)
    made = ctx.services.forge.pull_request(ctx.lane.repo.name, prepared["branch"], ctx.lane.repo.base,
                                           f"{ticket.id}: {ticket.title}", text)
    return "delivered", made
```

`engine/src/airlock_engine/stages/__init__.py`:

```python
"""The stages, by name. A stage is given the run so far and returns one signal and an output."""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from ..context import Context
from ..graph import StageNode
from . import deliver, filter, intake, prepare


@dataclass(frozen=True)
class Stage:
    run: Callable[[Context, StageNode], tuple[str, dict]]
    # Called just before the stage starts; what it returns is recorded in the stage_started event.
    given: Callable[[Context, StageNode], dict] | None = None


STAGES: dict[str, Stage] = {
    "intake": Stage(intake.run),
    "prepare": Stage(prepare.run),
    "filter": Stage(filter.run),
    "deliver": Stage(deliver.run),
}
```

- [ ] **Step 7: Run the tests**

Run: `uv run pytest engine -q`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "The run's state and summary; intake, prepare, filter and deliver

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 12: The three stages that use sandboxes

**Files:**
- Create: `engine/src/airlock_engine/sandboxes.py`, `stages/implement.py`, `stages/collect.py`, `stages/validate.py`
- Modify: `engine/src/airlock_engine/stages/__init__.py`, `engine/tests/helpers.py`
- Test: `engine/tests/test_stages_worker.py`

**Interfaces:**
- Consumes: `airlock_sandbox.session.Ran`, `open_worker`, `launcher.validate`, `launcher.BuildFailed`, `openshell.SandboxError`, `openshell.names`, `openshell.delete` (Tasks 2 to 4); `worker.Reader`, `worker.command` (Task 9); `crossing` (Task 8); `gitio`, `Fault` (Task 10); `Context` (Task 11).
- Produces, in `airlock_engine.sandboxes`: `Real()` with `.open_worker(*, repo: Path, spec: Path, credential: lanes.Credential | None, on_start: Callable[[str], None])` (returns a worker session), `.validate(*, source, build_cmd, built_dir, holdouts, out, label, test_limit, on_start) -> int`, `.delete(name: str) -> None`, `.names() -> set[str]`. It is the only engine module that reads a credential file.
- Produces: `STAGES` gains `implement` (with `given`), `collect`, `validate`.
- Stage outputs fixed here: `implement`: `{"session", "mode", "exit", "turns", "tool_calls", "output_tokens", "trajectory", "summary", "cost_usd", "session_cost_usd", "start_commit"}`; `collect`: `{"before", "after", "pushed"}`; `validate`: `{"commit", "build_log", "scorecard", "harness_exit"}` or, for `build_failed`, `{"commit", "build_log", "reason"}`.
- Produces, for tests, in `engine/tests/helpers.py`: `FakeSandboxes(tmp: Path)`, the worker rounds `commits(...)`, `idle(...)`, `hangs()`, `crashes()`, `says(...)`, and `drive(ctx, stage, iteration=0, **settings) -> tuple[str, dict]`.

- [ ] **Step 1: Add the fakes to the test helper**

Append to `engine/tests/helpers.py` (and add `import json`, `import shutil`, `import subprocess` and the two `airlock_sandbox` imports at its top):

```python
from airlock_sandbox.openshell import SandboxError
from airlock_sandbox.session import Ran

from airlock_engine.graph import StageNode
from airlock_engine.stages import STAGES


def says(*, session="s-1", cost=0.10, turns=3, text="Done.", message="m-1", read=0, write=5000, tools=1) -> list[bytes]:
    """What a worker prints for one run: an init line, one model call with some tool calls, and a result."""
    usage = {"input_tokens": 2, "cache_read_input_tokens": read, "cache_creation_input_tokens": write,
             "cache_creation": {"ephemeral_1h_input_tokens": write}, "output_tokens": 16}
    block = {"type": "tool_use", "name": "Bash", "input": {"command": "sh build.sh"}}
    lines = [{"type": "system", "subtype": "init", "session_id": session}]
    lines += [{"type": "assistant", "session_id": session,
               "message": {"id": message, "model": "test-model", "content": [block], "usage": usage}}] * tools
    lines.append({"type": "result", "subtype": "success", "is_error": False, "api_error_status": None,
                  "session_id": session, "num_turns": turns, "total_cost_usd": cost, "result": text,
                  "usage": {"output_tokens": 200}})
    return [json.dumps(each).encode() + b"\n" for each in lines]


def _git(repo: Path, *args: str) -> None:
    subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True)


def commits(name: str, content: str = "x", **said):
    """A worker round that commits one file."""
    def act(repo: Path, command: list[str]):
        (repo / name).write_text(content)
        _git(repo, "add", name)
        _git(repo, "commit", "-q", "-m", f"add {name}")
        return says(**said), Ran(0, b"", b"")
    return act


def idle(**said):
    """A worker round that changes nothing."""
    return lambda repo, command: (says(**said), Ran(0, b"", b""))


def hangs():
    """A worker round ended at its time limit."""
    return lambda repo, command: (says()[:1], Ran(None, b"", b"", timed_out=True))


def crashes():
    """A worker round that ends without a result line."""
    return lambda repo, command: ([b"not json\n"], Ran(1, b"", b"boom"))


class FakeSession:
    def __init__(self, box: "FakeSandboxes", name: str, repo: Path) -> None:
        self.box, self.name, self.repo = box, name, repo

    def run(self, command, *, timeout=3600, on_line=None):
        self.box.commands.append(command)
        self.box.timeouts.append(timeout)
        if self.box.lost:
            raise SandboxError("sandbox is not ready (phase: Error)")
        lines, ran = self.box.rounds.pop(0)(self.repo, command)
        for line in lines:
            on_line(line)
        return ran

    def pull_repo(self, dest: Path):
        if self.box.lost:
            raise SandboxError("sandbox is not ready (phase: Error)")
        if self.box.withheld:
            return self.box.withheld
        shutil.copytree(self.repo, dest, symlinks=True)
        return None

    def state(self) -> str:
        return "phase Error, exit code 143" if self.box.lost else ""

    def close(self) -> None:
        self.box.alive.discard(self.name)


class FakeSandboxes:
    """Stands in for the sandbox package. Worker rounds and validation results are queued by the test."""

    def __init__(self, tmp: Path) -> None:
        self.tmp = tmp
        self.rounds: list = []        # one per worker run: a function (repo, command) -> (lines, Ran)
        self.cards: list = []         # one per validation: a criteria mapping, an exit status, or an exception
        self.opened: list[dict] = []
        self.commands: list[list[str]] = []
        self.timeouts: list[int] = []
        self.validated: list[dict] = []
        self.alive: set[str] = set()
        self.deleted: list[str] = []
        self.lost = False             # the worker sandbox has died
        self.withheld: str | None = None
        self.fail_open = False

    def open_worker(self, *, repo, spec, credential, on_start):
        if self.fail_open:
            raise SandboxError("openshell sandbox create failed: no capacity")
        name = f"airlock-worker-{len(self.opened)}"
        shutil.copytree(repo, self.tmp / name, symlinks=True)
        self.opened.append({"name": name, "spec": sorted(p.name for p in spec.iterdir()), "credential": credential,
                            "files": sorted(p.name for p in repo.iterdir())})
        self.alive.add(name)
        on_start(name)
        return FakeSession(self, name, self.tmp / name)

    def validate(self, *, source, build_cmd, built_dir, holdouts, out, label, test_limit, on_start):
        count = len(self.validated)
        self.validated.append({"files": sorted(p.name for p in source.iterdir()), "label": label,
                               "build_cmd": build_cmd, "built_dir": built_dir, "holdouts": holdouts,
                               "test_limit": test_limit})
        on_start("build", f"airlock-build-{count}")
        out.mkdir(parents=True, exist_ok=True)
        (out / "build.log").write_text("building\ncc: error: no input files\n")
        card = self.cards.pop(0)
        if isinstance(card, BaseException):
            raise card
        on_start("test", f"airlock-test-{count}")
        if isinstance(card, int):
            return card
        (out / "scorecard.json").write_text(json.dumps({"criteria": card, "holdouts_hash": "sha256:abc", "scenarios": [
            {"id": "SCN-secret", "criteria": ["AC-01"], "result": "fail", "step": 2, "reason": "expected 11.70"}]}))
        return 0 if all(value == "met" for value in card.values()) else 1

    def delete(self, name: str) -> None:
        self.deleted.append(name)
        self.alive.discard(name)

    def names(self) -> set[str]:
        return set(self.alive)


def drive(ctx, stage: str, iteration: int = 0, **settings):
    """Run one stage the way the runner does: note what it was given, run it, keep its signal and output."""
    node = StageNode(stage, settings)
    ctx.iteration, ctx.seq = iteration, ctx.ledger.next_seq(ctx.run_id)
    given = STAGES[stage].given(ctx, node) if STAGES[stage].given else {}
    ctx.event("stage_started", {"stage": stage, "iteration": iteration, **given})
    signal, output = STAGES[stage].run(ctx, node)
    ctx.event("stage_finished", {"stage": stage, "iteration": iteration, "signal": signal, "output": output,
                                 "duration_s": 1.0, "cost_usd": output.get("cost_usd")})
    ctx.signals[(stage, iteration)], ctx.outputs[(stage, iteration)] = signal, output
    return signal, output
```

- [ ] **Step 2: Write the failing tests**

`engine/tests/test_stages_worker.py`:

```python
import json
from pathlib import Path

import pytest

from airlock_sandbox.launcher import BuildFailed
from airlock_sandbox.openshell import SandboxError

from airlock_engine import gitio
from airlock_engine.faults import Fault
from conftest import git
from helpers import FakeSandboxes, commits, crashes, drive, hangs, idle, make_context, says

MET = {"AC-01": "met", "AC-02": "met"}
HALF = {"AC-01": "met", "AC-02": "not_met"}
IMPLEMENT = dict(model="test-model", max_turns=5, session="continue", fresh_after=2)


@pytest.fixture
def box(tmp_path):
    return FakeSandboxes(tmp_path / "sandboxes")


@pytest.fixture
def ctx(project, box):
    ctx = make_context(project, sandboxes=box)
    drive(ctx, "intake")
    drive(ctx, "prepare")
    return ctx


def kinds(ctx) -> list[str]:
    return [event.kind for event in ctx.ledger.events(ctx.run_id)]


def one_round(ctx, box, iteration, round_, card):
    box.rounds.append(round_)
    box.cards.append(card)
    drive(ctx, "implement", iteration, **IMPLEMENT)
    drive(ctx, "collect", iteration)
    drive(ctx, "validate", iteration)
    return drive(ctx, "filter", iteration)


def test_the_first_round_starts_a_worker_on_the_tickets_branch(ctx, box):
    box.rounds.append(commits("thing.py"))
    signal, output = drive(ctx, "implement", 1, **IMPLEMENT)
    assert signal == "done"
    (opened,) = box.opened
    assert opened["spec"] == ["SPEC.md"] and ".git" in opened["files"] and opened["credential"] is None
    work = ctx.folder / "stage-5" / "work"
    assert git(work, "branch", "--show-current") == "ticket/T-001-1" and git(work, "remote") == ""
    assert git(work, "config", "user.email") == "worker@example.invalid"
    command = box.commands[0]
    assert command[:2] == ["claude", "-p"] and "Write the thing described" in command[2] and "--resume" not in command
    assert command[command.index("--model") + 1] == "test-model" and command[command.index("--max-turns") + 1] == "5"
    assert box.timeouts == [30 * 60]


def test_what_a_worker_stage_records(ctx, box):
    box.rounds.append(commits("thing.py", cost=0.10, turns=9, text="Wrote it.", tools=3))
    _, output = drive(ctx, "implement", 1, **IMPLEMENT)
    assert output == {
        "session": "s-1", "mode": "fresh", "exit": 0, "turns": 9, "tool_calls": 3, "output_tokens": 200,
        "trajectory": str(ctx.folder / "trajectory-5.jsonl"), "summary": str(ctx.folder / "stage-5" / "summary.md"),
        "cost_usd": 0.10, "session_cost_usd": 0.10, "start_commit": ctx.outputs[("prepare", 0)]["base_commit"]}
    assert (ctx.folder / "stage-5" / "summary.md").read_text() == "Wrote it."
    assert len((ctx.folder / "trajectory-5.jsonl").read_text().splitlines()) == 5
    events = ctx.ledger.events(ctx.run_id)
    started = next(e for e in events if e.kind == "stage_started" and e.body["stage"] == "implement")
    assert started.body["mode"] == "fresh" and started.body["trajectory"] == "trajectory-5.jsonl"
    assert started.body["prompt_hash"].startswith("sha256:") and started.seq == 5
    assert kinds(ctx)[4:] == ["stage_started", "sandbox_started", "model_call", "stage_finished"]
    call = next(e for e in events if e.kind == "model_call")
    assert (call.body["stage"], call.body["iteration"], call.body["session"], call.body["cache_write"]) == ("implement", 1, "s-1", 5000)
    assert next(e for e in events if e.kind == "sandbox_started").body == {"name": "airlock-worker-0", "role": "worker"}


def test_a_repair_round_resumes_the_conversation_and_is_told_only_the_verdicts(ctx, box):
    one_round(ctx, box, 1, commits("thing.py", cost=0.10), HALF)
    box.rounds.append(commits("fix.py", cost=0.16, message="m-2"))
    _, output = drive(ctx, "implement", 2, **IMPLEMENT)
    command = box.commands[1]
    assert command[command.index("--resume") + 1] == "s-1" and len(box.opened) == 1
    assert "- AC-01: met\n- AC-02: not met" in command[2]
    assert "SCN-secret" not in command[2] and "11.70" not in command[2]
    assert (output["mode"], output["cost_usd"], output["session_cost_usd"]) == ("resumed", 0.06, 0.16)


def test_after_two_rounds_that_did_not_pass_the_next_worker_is_fresh(ctx, box):
    one_round(ctx, box, 1, commits("a.py", cost=0.10), HALF)
    one_round(ctx, box, 2, commits("b.py", cost=0.20, message="m-2"), HALF)
    box.rounds.append(commits("c.py", session="s-2", cost=0.05, message="m-3"))
    _, output = drive(ctx, "implement", 3, **IMPLEMENT)
    assert [each["name"] for each in box.opened] == ["airlock-worker-0", "airlock-worker-1"]
    assert box.alive == {"airlock-worker-1"}
    assert {"a.py", "b.py"} <= set(box.opened[1]["files"])        # the repo at the last pushed commit
    assert "--resume" not in box.commands[2] and "not met" in box.commands[2][2]   # a fresh worker, the repair text
    assert (output["mode"], output["session"], output["cost_usd"]) == ("fresh", "s-2", 0.05)


def test_session_fresh_starts_a_new_worker_every_round(ctx, box):
    one_round(ctx, box, 1, commits("a.py"), HALF)
    box.rounds.append(idle(session="s-2"))
    drive(ctx, "implement", 2, **(IMPLEMENT | {"session": "fresh"}))
    assert len(box.opened) == 2


def test_a_worker_ended_at_its_time_limit_is_a_signal_and_the_sandbox_is_kept(ctx, box):
    box.rounds.append(hangs())
    signal, output = drive(ctx, "implement", 1, **IMPLEMENT)
    assert signal == "timeout" and output["exit"] is None and output["cost_usd"] == 0.0 and output["session"] == "s-1"
    assert box.alive == {"airlock-worker-0"} and ctx.session is not None


def test_another_program_can_stand_in_for_the_worker(ctx, box):
    box.rounds.append(idle())
    drive(ctx, "implement", 1, program=["python3", "/sandbox/repo/worker.py"])
    assert box.commands[0][:3] == ["python3", "/sandbox/repo/worker.py", "-p"]


@pytest.mark.parametrize("arrange, kind", [
    (lambda box: box.rounds.append(crashes()), "worker_crashed"),
    (lambda box: setattr(box, "lost", True), "worker_lost"),
    (lambda box: setattr(box, "fail_open", True), "sandbox_failed"),
    (lambda box: box.rounds.append(lambda repo, command: (
        [json.dumps({"type": "result", "is_error": True, "api_error_status": 401}).encode() + b"\n"], None)), "login_rejected"),
    (lambda box: box.rounds.append(lambda repo, command: (
        [json.dumps({"type": "result", "is_error": True, "api_error_status": 429}).encode() + b"\n"], None)), "usage_limit"),
])
def test_what_goes_wrong_around_a_worker_is_a_fault_of_a_fixed_kind(ctx, box, arrange, kind):
    from airlock_sandbox.session import Ran

    arrange(box)
    if box.rounds:
        act = box.rounds[0]
        box.rounds[0] = lambda repo, command: (act(repo, command)[0], Ran(1, b"", b""))
    with pytest.raises(Fault) as caught:
        drive(ctx, "implement", 1, **IMPLEMENT)
    assert caught.value.kind == kind
    assert (ctx.folder / "trajectory-5.jsonl").exists() or kind == "sandbox_failed"


def test_collect_pushes_the_new_commit_from_the_hosts_own_clone(ctx, box, project):
    box.rounds.append(commits("thing.py"))
    drive(ctx, "implement", 1, **IMPLEMENT)
    signal, output = drive(ctx, "collect", 1)
    base = ctx.outputs[("prepare", 0)]["base_commit"]
    assert signal == "new_commit" and output["before"] == base and output["after"] != base and output["pushed"] is True
    assert git(project / "origin.git", "rev-parse", "ticket/T-001-1") == output["after"]
    assert git(project / "origin.git", "rev-parse", "main") == base
    assert (ctx.folder / "stage-9" / "repo" / "thing.py").is_file()


@pytest.mark.parametrize("act", [
    lambda repo: None,
    lambda repo: (repo / "loose.py").write_text("not committed"),
    lambda repo: git(repo, "-c", "user.email=x@example.invalid", "-c", "user.name=x", "commit", "-q", "--amend",
                     "--allow-empty", "-m", "rewritten"),
    lambda repo: git(repo, "checkout", "-q", "--orphan", "elsewhere"),
])
def test_only_a_commit_that_builds_on_the_branch_counts(ctx, box, project, act):
    one_round(ctx, box, 1, commits("thing.py"), HALF)
    pushed = git(project / "origin.git", "rev-parse", "ticket/T-001-1")
    box.rounds.append(lambda repo, command: (act(repo), (says(message="m-2"), idle()(repo, command)[1]))[1])
    drive(ctx, "implement", 2, **IMPLEMENT)
    signal, output = drive(ctx, "collect", 2)
    assert signal == "no_commit" and output == {"before": pushed, "after": pushed, "pushed": False}
    assert git(project / "origin.git", "rev-parse", "ticket/T-001-1") == pushed
    assert gitio.rev(Path(ctx.outputs[("prepare", 0)]["clone"]), "ticket/T-001-1") == pushed


def test_a_repo_that_holds_the_credential_or_cannot_be_copied_is_a_fault(ctx, box):
    box.rounds.append(commits("thing.py"))
    drive(ctx, "implement", 1, **IMPLEMENT)
    box.withheld = "the token is in a file's contents"
    with pytest.raises(Fault) as caught:
        drive(ctx, "collect", 1)
    assert caught.value.kind == "secret_in_repo"
    box.withheld, box.lost = None, True
    with pytest.raises(Fault) as caught:
        drive(ctx, "collect", 1)
    assert caught.value.kind == "worker_lost"


def test_with_no_worker_left_collect_recovers_a_commit_it_had_already_taken(ctx, box, project):
    box.rounds.append(commits("thing.py"))
    drive(ctx, "implement", 1, **IMPLEMENT)
    first = drive(ctx, "collect", 1)[1]
    ctx.session = None   # as after a restart of the engine
    signal, output = drive(ctx, "collect", 1)
    assert signal == "new_commit" and output == first
    assert git(project / "origin.git", "rev-parse", "ticket/T-001-1") == first["after"]


def test_with_no_worker_left_and_nothing_taken_the_worker_is_lost(ctx, box):
    box.rounds.append(commits("thing.py"))
    drive(ctx, "implement", 1, **IMPLEMENT)
    ctx.session = None
    with pytest.raises(Fault) as caught:
        drive(ctx, "collect", 1)
    assert caught.value.kind == "worker_lost"


def test_validate_is_given_exactly_the_collected_commit_without_its_git_data(ctx, box, project):
    box.rounds.append(commits("thing.py"))
    box.cards.append(HALF)
    drive(ctx, "implement", 1, **IMPLEMENT)
    collected = drive(ctx, "collect", 1)[1]
    signal, output = drive(ctx, "validate", 1)
    folder = ctx.folder / "stage-11"
    assert signal == "scored" and output == {
        "commit": collected["after"], "build_log": str(folder / "validation" / "build.log"),
        "scorecard": str(folder / "validation" / "scorecard.json"), "harness_exit": 1}
    (seen,) = box.validated
    assert seen == {"files": ["build.sh", "spec", "thing.py"], "label": collected["after"][:12], "build_cmd": "sh build.sh",
                    "built_dir": "out", "holdouts": project.resolve() / "holdouts", "test_limit": 30 * 60}
    started = [e.body for e in ctx.ledger.events(ctx.run_id) if e.kind == "sandbox_started"][1:]
    assert started == [{"name": "airlock-build-0", "role": "build"}, {"name": "airlock-test-0", "role": "test"}]


@pytest.mark.parametrize("card, expected", [
    (BuildFailed("the build command ended with exit status 2"), "build_failed"),
    (SandboxError("sandbox airlock-test-1 was not ready after 180s"), "sandbox_failed"),
    (2, "holdouts_faulty"),
    (3, "holdouts_faulty"),
])
def test_validation_that_does_not_score(ctx, box, card, expected):
    box.rounds.append(commits("thing.py"))
    box.cards.append(card)
    drive(ctx, "implement", 1, **IMPLEMENT)
    drive(ctx, "collect", 1)
    if expected == "build_failed":
        signal, output = drive(ctx, "validate", 1)
        assert signal == "build_failed" and output["reason"] == "the build command ended with exit status 2"
        assert Path(output["build_log"]).read_text().endswith("no input files\n") and "scorecard" not in output
    else:
        with pytest.raises(Fault) as caught:
            drive(ctx, "validate", 1)
        assert caught.value.kind == expected


def test_a_failed_build_is_what_the_next_round_is_told(ctx, box):
    box.rounds.append(commits("thing.py"))
    box.cards.append(BuildFailed("the build command ended with exit status 2"))
    drive(ctx, "implement", 1, **IMPLEMENT)
    drive(ctx, "collect", 1)
    drive(ctx, "validate", 1)
    box.rounds.append(idle(message="m-2"))
    drive(ctx, "implement", 2, **IMPLEMENT)
    assert "The build failed" in box.commands[1][2] and "cc: error: no input files" in box.commands[1][2]
```

- [ ] **Step 3: Run them to see them fail**

Run: `uv run pytest engine/tests/test_stages_worker.py -q`
Expected: FAIL, `KeyError: 'implement'` (the stage is not registered yet)

- [ ] **Step 4: Write `sandboxes.py`**

```python
"""The sandbox package, as the engine uses it. The only engine module that reads a credential file."""
from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

from airlock_sandbox import launcher, openshell, session

from . import lanes
from .faults import Fault


class Real:
    def open_worker(self, *, repo: Path, spec: Path, credential: lanes.Credential | None,
                    on_start: Callable[[str], None]) -> session.WorkerSession:
        held = None
        if credential is not None:
            try:
                secret = credential.file.read_text().strip()
            except OSError:
                raise Fault("misconfigured", f"the credential file cannot be read: {credential.file}") from None
            if not secret:
                raise Fault("misconfigured", f"the credential file is empty: {credential.file}")
            held = session.Credential(credential.kind, secret)
        return session.open_worker(repo=repo, spec=spec, credential=held, on_start=on_start)

    def validate(self, **settings: object) -> int:
        return launcher.validate(**settings)

    def delete(self, name: str) -> None:
        openshell.delete(name)

    def names(self) -> set[str]:
        return openshell.names()
```

- [ ] **Step 5: Write `stages/implement.py`**

```python
"""Starts a worker, or resumes the one the run has, with the text for this iteration."""
from __future__ import annotations

import hashlib
from pathlib import Path

from airlock_sandbox.openshell import SandboxError

from .. import crossing, gitio, worker
from ..context import Context
from ..faults import Fault
from ..graph import StageNode


def _line(exc: BaseException) -> str:
    lines = str(exc).strip().splitlines()
    return lines[0] if lines else type(exc).__name__


def _gone(ctx: Context) -> str:
    """Which fault it is when a worker did not finish properly: the sandbox died, or only the worker did."""
    return "worker_lost" if ctx.session is not None and ctx.session.state() else "worker_crashed"


def given(ctx: Context, node: StageNode) -> dict:
    """Decide, before the stage starts, whether the worker is fresh and what it is told."""
    settings = node.settings
    fresh = (ctx.session is None or settings.get("session", "continue") == "fresh"
             or ctx.session_rounds >= settings.get("fresh_after", ctx.lane.budgets.iterations + 1))
    crossed = crossing.from_run(ctx.signals, ctx.outputs, ctx.iteration - 1)
    body, build = ctx.ticket().body, ctx.lane.build.command
    text = crossing.first_prompt(body, build) if crossed is None else crossing.repair_prompt(body, build, crossed)
    ctx.plan = {"fresh": fresh, "text": text}
    return {"mode": "fresh" if fresh else "resumed",
            "prompt_hash": "sha256:" + hashlib.sha256(text.encode()).hexdigest(),
            "trajectory": f"trajectory-{ctx.seq}.jsonl"}


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    settings, plan, folder = node.settings, ctx.plan, ctx.stage_dir()
    prepared = ctx.out("prepare")
    clone = Path(prepared["clone"])
    start = gitio.rev(clone, prepared["branch"])
    if plan["fresh"]:
        ctx.drop_session()
        # A fresh worker gets the branch as it was last pushed, and the spec as it is on the base branch.
        gitio.checkout(clone, prepared["branch"], folder / "work", ctx.lane.commit.name, ctx.lane.commit.email)
        gitio.export(clone, prepared["base_commit"], ctx.lane.spec, folder / "spec")
        try:
            ctx.session = ctx.services.sandboxes.open_worker(
                repo=folder / "work", spec=folder / "spec", credential=ctx.lane.credential,
                on_start=lambda name: ctx.event("sandbox_started", {"name": name, "role": "worker"}))
        except SandboxError as exc:
            raise Fault("sandbox_failed", _line(exc)) from None
    trajectory = ctx.folder / f"trajectory-{ctx.seq}.jsonl"
    reader = worker.Reader(trajectory, lambda call: ctx.event(
        "model_call", {"stage": "implement", "iteration": ctx.iteration, **call}))
    argv = worker.command(plan["text"], program=settings.get("program", ["claude"]), model=settings.get("model"),
                          max_turns=settings.get("max_turns", 60), resume=None if plan["fresh"] else ctx.session_id)
    try:
        ran = ctx.session.run(argv, timeout=ctx.lane.budgets.stage_minutes * 60, on_line=reader.feed)
    except SandboxError as exc:
        raise Fault(_gone(ctx), _line(exc)) from None
    finally:
        reader.close()
    (folder / "stderr.txt").write_bytes(ran.stderr)
    if kind := reader.fault():
        raise Fault(kind, "reported by the worker's own output")
    if reader.session_id:
        ctx.session_id = reader.session_id
    output = {"session": ctx.session_id, "mode": "fresh" if plan["fresh"] else "resumed", "exit": ran.exit_code,
              "turns": None, "tool_calls": reader.tool_calls, "output_tokens": 0, "trajectory": str(trajectory),
              "summary": None, "cost_usd": 0.0, "session_cost_usd": ctx.session_cost, "start_commit": start}
    if ran.timed_out:
        # Claude Code reports cost when it ends; a run ended at its limit shows up in the next round's difference.
        ctx.session_rounds += 1
        return "timeout", output
    result = reader.result
    if result is None:
        raise Fault(_gone(ctx), f"the worker ended with exit status {ran.exit_code} and no result")
    ctx.session_rounds += 1
    total = result.get("total_cost_usd")
    total = float(total) if isinstance(total, (int, float)) and not isinstance(total, bool) else ctx.session_cost
    # The cost Claude Code reports is a running total for the conversation; this stage's is the difference.
    cost, ctx.session_cost = round(max(total - ctx.session_cost, 0.0), 6), total
    (folder / "summary.md").write_text(str(result.get("result") or ""))
    usage = result.get("usage") if isinstance(result.get("usage"), dict) else {}
    output.update(turns=result.get("num_turns"), output_tokens=usage.get("output_tokens") or 0,
                  summary=str(folder / "summary.md"), cost_usd=cost, session_cost_usd=total)
    return "done", output
```

- [ ] **Step 6: Write `stages/collect.py`**

```python
"""Copies the repo out of the worker sandbox, takes its new commit into the host's clone, and pushes the branch."""
from __future__ import annotations

from pathlib import Path

from airlock_sandbox.openshell import SandboxError

from .. import gitio
from ..context import Context
from ..faults import Fault
from ..graph import StageNode


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    prepared = ctx.out("prepare")
    clone, branch = Path(prepared["clone"]), prepared["branch"]
    before = gitio.rev(clone, branch)
    if ctx.session is None:
        # The engine was restarted, so the sandbox is gone. If this stage had already taken the worker's
        # commit before it was interrupted, the clone has it: finish the push. Otherwise the work is lost.
        start = ctx.out("implement")["start_commit"]
        if before == start:
            raise Fault("worker_lost", "there is no worker sandbox to collect from")
        ctx.services.forge.push(clone, ctx.lane.repo.name, branch)
        return "new_commit", {"before": start, "after": before, "pushed": True}
    dest = ctx.stage_dir() / "repo"
    try:
        withheld = ctx.session.pull_repo(dest)
    except SandboxError as exc:
        raise Fault("worker_lost", (str(exc).strip().splitlines() or ["the repo could not be copied out"])[0]) from None
    if withheld is not None:
        raise Fault("secret_in_repo", withheld)
    # The worker's copy of git is not trusted: its commit is fetched into the host's own clone.
    after = gitio.fetch_head(clone, dest)
    # Only a commit that builds on the branch counts: nothing uncommitted, nothing that rewrites what was pushed.
    if after is None or after == before or not gitio.is_ancestor(clone, before, after):
        return "no_commit", {"before": before, "after": before, "pushed": False}
    gitio.set_branch(clone, branch, after)
    ctx.services.forge.push(clone, ctx.lane.repo.name, branch)
    return "new_commit", {"before": before, "after": after, "pushed": True}
```

- [ ] **Step 7: Write `stages/validate.py`**

```python
"""Exports exactly the collected commit and has it built and tested in sandboxes."""
from __future__ import annotations

from pathlib import Path

from airlock_sandbox.launcher import BuildFailed
from airlock_sandbox.openshell import SandboxError

from .. import gitio
from ..context import Context
from ..faults import Fault
from ..graph import StageNode


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    commit = ctx.out("collect")["after"]
    folder = ctx.stage_dir()
    out = folder / "validation"
    gitio.export(Path(ctx.out("prepare")["clone"]), commit, "", folder / "source")
    try:
        status = ctx.services.sandboxes.validate(
            source=folder / "source", build_cmd=ctx.lane.build.command, built_dir=ctx.lane.build.built_dir,
            holdouts=ctx.lane.holdouts, out=out, label=commit[:12], test_limit=ctx.lane.budgets.stage_minutes * 60,
            on_start=lambda role, name: ctx.event("sandbox_started", {"name": name, "role": role}))
    except BuildFailed as exc:
        # The work's own fault. The build log comes from a sandbox that never held the hidden tests.
        return "build_failed", {"commit": commit, "build_log": str(out / "build.log"), "reason": str(exc)}
    except SandboxError as exc:
        # The message can name a hidden test. It goes to the ledger for the operator and never to a worker.
        raise Fault("sandbox_failed", (str(exc).strip().splitlines() or ["validation failed"])[0]) from None
    if status not in (0, 1):
        raise Fault("holdouts_faulty", f"the harness ended with exit status {status}")
    return "scored", {"commit": commit, "build_log": str(out / "build.log"),
                      "scorecard": str(out / "scorecard.json"), "harness_exit": status}
```

- [ ] **Step 8: Register the three stages**

In `engine/src/airlock_engine/stages/__init__.py`, change the import to `from . import collect, deliver, filter, implement, intake, prepare, validate` and the table to:

```python
STAGES: dict[str, Stage] = {
    "intake": Stage(intake.run),
    "prepare": Stage(prepare.run),
    "implement": Stage(implement.run, implement.given),
    "collect": Stage(collect.run),
    "validate": Stage(validate.run),
    "filter": Stage(filter.run),
    "deliver": Stage(deliver.run),
}
```

- [ ] **Step 9: Run the tests**

Run: `uv run pytest engine -q`
Expected: PASS. The event numbers in the tests (`stage-5`, `trajectory-5.jsonl`, `stage-9`, `stage-11`) follow from two events each for `intake` and `prepare` and then the events each stage adds; if one is off by a fixed amount, count the events with `kinds(ctx)` and correct the number in the test, not the code.

- [ ] **Step 10: See what a rejected login looks like**

This is a check of the mapping in `Reader.fault`, made once by hand. It uses a provider with a made-up token and deletes it afterwards.

```bash
mkdir -p /tmp/airlock-probe/repo /tmp/airlock-probe/spec && git -C /tmp/airlock-probe/repo init -q
uv run python - <<'PY'
import json
from pathlib import Path
from airlock_sandbox import openshell, paths, transfer
from airlock_sandbox.session import RUN
from airlock_engine import worker

openshell.provider("airlock-probe-bad", profile=paths.PROFILE, credential={paths.TOKEN_ENV: "sk-ant-oat01-not-a-real-token"})
try:
    with openshell.sandbox("airlock-probe", image=paths.IMAGE, policy=paths.POLICIES / "worker.yaml",
                           providers=["airlock-probe-bad"]) as sb:
        transfer.push_dir(sb, Path("/tmp/airlock-probe/repo"), "/sandbox/repo")
        reader = worker.Reader(Path("/tmp/airlock-probe/trajectory.jsonl"), lambda call: None)
        openshell.stream(sb, ["sh", "-c", RUN, "sh", *worker.command("say hi", max_turns=1)], on_line=reader.feed, timeout=120)
        reader.close()
        print("fault:", reader.fault())
        print("result:", json.dumps({k: reader.result.get(k) for k in ("subtype", "is_error", "api_error_status")} if reader.result else None))
finally:
    openshell._checked("provider", "delete", "airlock-probe-bad")
PY
rm -rf /tmp/airlock-probe
```

Expected: `fault: login_rejected`. If it prints `fault: None`, read `/tmp/airlock-probe/trajectory.jsonl` before deleting it, find the field that carries the rejection (not a message's wording), add it to `Reader.fault` with a test in `engine/tests/test_worker.py` built from the observed line, and record what was found in `docs/openshell-notes.md`. `paths.PROFILE`'s `id` is `airlock-model`; if the gateway refuses a second provider of that type under another name, use the name `airlock-model` on a machine where losing the stored token does not matter, or skip this step and say so in the task's ledger line.

- [ ] **Step 11: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "The implement, collect and validate stages

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 13: The runner

**Files:**
- Create: `engine/src/airlock_engine/runner.py`
- Test: `engine/tests/test_runner.py`

**Interfaces:**
- Consumes: `Context` (Task 11); `STAGES`, `Stage` (Tasks 11, 12); `SPECS`, the graph's parts (Task 7); `Fault`, `RESPONSES` (Task 10).
- Produces, in `airlock_engine.runner`:
  - `Runner(ctx: Context, graph: tuple[Node, ...], *, stages: Mapping[str, Stage] = STAGES, specs: Mapping[str, StageSpec] = SPECS, recorded: Mapping[tuple[str, int], tuple[str, dict]] | None = None, spent: float = 0.0, fresh_restarts: int = 0, clock: Callable[[], float] = time.monotonic)`.
  - `Runner.run() -> tuple[str, str]`: the result (`"passed"`, `"failed"`, `"stopped"`) and its reason. Records `graph_result`, then cleans up, then records `run_closed`. An exception that is not a fault leaves the run with no result, so it can be resumed.
  - `sweep(ctx: Context) -> list[str]`: deletes every sandbox the run recorded that still exists; returns their names.
- Events fixed here: `stage_started {stage, iteration, ...given}`; `stage_finished {stage, iteration, signal, output, duration_s, cost_usd}`; `fault {stage, iteration, kind, detail, response}` with `response` one of `retry`, `fresh_worker`, `stop`, `fail`; `graph_result {result, reason, stopped_at}` where `stopped_at` is `{"stage", "iteration"}` when a `stop_on` signal stopped the run and `None` otherwise; `run_closed {sandboxes_deleted}`.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_runner.py`:

```python
import json

import pytest

from airlock_engine import graph, lanes
from airlock_engine.faults import Fault
from airlock_engine.runner import Runner
from airlock_engine.specs import SPECS
from airlock_engine.stages import Stage
from conftest import git
from helpers import FakeSandboxes, commits, make_context


def scripted(script: dict[str, list]) -> dict[str, Stage]:
    """Stages that do nothing but give the next thing in their list: a signal, (signal, output), or a fault."""
    def make(name: str) -> Stage:
        def run(ctx, node):
            step = script[name].pop(0)
            if isinstance(step, BaseException):
                raise step
            return step if isinstance(step, tuple) else (step, {})
        return Stage(run)
    return {name: make(name) for name in SPECS}


def round_(filter_signal="passed", cost=0.0):
    return {"implement": [("done", {"cost_usd": cost})], "collect": ["new_commit"], "validate": ["scored"],
            "filter": [filter_signal]}


def script(*rounds, **other) -> dict[str, list]:
    whole = {"intake": ["accepted"], "prepare": ["ready"], "implement": [], "collect": [], "validate": [], "filter": [],
             "deliver": ["delivered"]}
    for each in rounds:
        for name, steps in each.items():
            whole[name] += steps
    return whole | other


@pytest.fixture
def box(tmp_path):
    return FakeSandboxes(tmp_path / "sandboxes")


@pytest.fixture
def ctx(project, box):
    return make_context(project, sandboxes=box)


def go(ctx, steps, **settings):
    parsed = graph.parse(lanes.load(ctx.folder.parents[2] / "lanes.yaml").graphs["default"])
    return Runner(ctx, parsed, stages=scripted(steps), **settings).run()


def trail(ctx, kind="stage_finished") -> list[tuple]:
    return [(e.body["stage"], e.body["iteration"], e.body.get("signal") or e.body.get("response"))
            for e in ctx.ledger.events(ctx.run_id) if e.kind == kind]


def result(ctx) -> dict:
    return [e.body for e in ctx.ledger.events(ctx.run_id) if e.kind == "graph_result"][-1]


def test_a_ticket_that_passes_first_time_goes_straight_through(ctx):
    assert go(ctx, script(round_())) == ("passed", "")
    assert trail(ctx) == [("intake", 0, "accepted"), ("prepare", 0, "ready"), ("implement", 1, "done"),
                          ("collect", 1, "new_commit"), ("validate", 1, "scored"), ("filter", 1, "passed"),
                          ("deliver", 0, "delivered")]
    kinds = [e.kind for e in ctx.ledger.events(ctx.run_id)]
    assert kinds[-2:] == ["graph_result", "run_closed"] and kinds.count("stage_started") == 7
    assert result(ctx) == {"result": "passed", "reason": "", "stopped_at": None}


def test_a_round_that_does_not_pass_is_followed_by_another(ctx):
    assert go(ctx, script(round_("not_passed"), round_())) == ("passed", "")
    assert [each for each in trail(ctx) if each[0] == "filter"] == [("filter", 1, "not_passed"), ("filter", 2, "passed")]
    assert trail(ctx)[-1] == ("deliver", 0, "delivered")


def test_the_loop_ends_at_its_max_and_the_ticket_fails_undelivered(ctx):
    steps = script(round_("not_passed"), round_("not_passed"), round_("not_passed"))
    assert go(ctx, steps) == ("failed", "attempts_exhausted")
    assert max(iteration for _, iteration, _ in trail(ctx)) == 3 and steps["deliver"] == ["delivered"]


def test_a_repeat_on_signal_ends_the_iteration_there(ctx):
    steps = script({"implement": ["done"], "collect": ["no_commit"]},
                   {"implement": ["done"], "collect": ["new_commit"], "validate": ["build_failed"]}, round_())
    assert go(ctx, steps) == ("passed", "")
    assert [(s, i) for s, i, _ in trail(ctx)][2:9] == [("implement", 1), ("collect", 1), ("implement", 2), ("collect", 2),
                                                        ("validate", 2), ("implement", 3), ("collect", 3)]


def test_a_worker_that_timed_out_still_has_its_work_collected(ctx):
    steps = script(round_())
    steps["implement"] = ["timeout"]
    assert go(ctx, steps) == ("passed", "")


def test_a_stop_on_signal_stops_the_run_and_says_where(ctx):
    steps = script(intake=[("refused", {"reason": "no hidden tests for AC-09"})])
    assert go(ctx, steps) == ("stopped", "intake gave refused: no hidden tests for AC-09")
    assert result(ctx)["stopped_at"] == {"stage": "intake", "iteration": 0} and trail(ctx) == [("intake", 0, "refused")]


def test_untestable_stops_the_run_for_a_person(ctx):
    steps = script(round_())
    steps["filter"] = [("untestable", {"untestable": ["AC-02"]})]
    assert go(ctx, steps)[0] == "stopped" and result(ctx)["stopped_at"] == {"stage": "filter", "iteration": 1}
    assert steps["deliver"] == ["delivered"]


def test_a_fault_with_retries_is_retried_that_many_times(ctx):
    lost = Fault("sandbox_failed", "sandbox was not ready")
    steps = script(round_())
    steps["validate"] = [lost, lost, "scored"]
    assert go(ctx, steps) == ("passed", "")
    assert trail(ctx, "fault") == [("validate", 1, "retry"), ("validate", 1, "retry")]
    again = make_context(ctx.folder.parents[2], sandboxes=ctx.services.sandboxes)
    steps = script(round_())
    steps["validate"] = [lost, lost, lost, "scored"]
    assert go(again, steps) == ("stopped", "sandbox_failed: sandbox was not ready")
    assert trail(again, "fault")[-1] == ("validate", 1, "stop") and result(again)["stopped_at"] is None


def test_a_lost_worker_restarts_the_iteration_with_a_fresh_one(ctx):
    steps = script(round_())
    steps["implement"] = ["done", "done"]
    steps["collect"] = [Fault("worker_lost", "phase Error"), "new_commit"]
    ctx.session = type("Session", (), {"close": lambda self: closed.append(1)})()
    closed: list[int] = []
    assert go(ctx, steps) == ("passed", "")
    assert [(s, i) for s, i, _ in trail(ctx)][2:5] == [("implement", 1), ("implement", 1), ("collect", 1)]
    assert trail(ctx, "fault") == [("collect", 1, "fresh_worker")] and closed == [1]


def test_fresh_worker_restarts_share_one_count_of_two(ctx):
    steps = script(round_())
    steps["implement"] = [Fault("worker_crashed", "no result"), "done", "done", "done"]
    steps["collect"] = [Fault("worker_lost", "gone"), Fault("worker_lost", "gone again")]
    assert go(ctx, steps) == ("stopped", "worker_lost: gone again")
    assert trail(ctx, "fault") == [("implement", 1, "fresh_worker"), ("collect", 1, "fresh_worker"), ("collect", 1, "stop")]


@pytest.mark.parametrize("kind", ["login_rejected", "usage_limit", "holdouts_faulty", "forge_unreachable",
                                  "secret_in_repo", "misconfigured", "something_new"])
def test_some_faults_stop_at_once(ctx, kind):
    steps = script(round_())
    steps["implement"] = [Fault(kind, "detail"), "done"]
    assert go(ctx, steps) == ("stopped", f"{kind}: detail")
    assert trail(ctx, "fault") == [("implement", 1, "stop")] and steps["implement"] == ["done"]


def test_the_dollar_budget_is_checked_before_each_worker_stage(ctx):
    steps = script(round_("not_passed", cost=1.5), round_("not_passed", cost=0.6), round_())
    assert go(ctx, steps) == ("failed", "budget_spent: ticket_usd")   # 2.10 of 2.00 spent before the third round
    assert [each for each in trail(ctx) if each[0] == "implement"] == [("implement", 1, "done"), ("implement", 2, "done")]
    assert trail(ctx, "fault") == [("implement", 3, "fail")]
    finished = [e.body for e in ctx.ledger.events(ctx.run_id) if e.kind == "stage_finished" and e.body["stage"] == "implement"]
    assert [each["cost_usd"] for each in finished] == [1.5, 0.6]


def test_money_spent_before_a_resume_counts(ctx):
    assert go(ctx, script(round_()), spent=2.0) == ("failed", "budget_spent: ticket_usd")


def test_stages_finished_before_a_resume_are_not_run_again(ctx):
    recorded = {("intake", 0): ("accepted", {"gate": ["AC-01"]}), ("prepare", 0): ("ready", {"clone": "/x"}),
                ("implement", 1): ("done", {}), ("collect", 1): ("new_commit", {"after": "abc"})}
    steps = script(round_())
    assert go(ctx, steps, recorded=recorded) == ("passed", "")
    assert trail(ctx) == [("validate", 1, "scored"), ("filter", 1, "passed"), ("deliver", 0, "delivered")]
    assert steps["intake"] == ["accepted"] and steps["implement"] == [("done", {"cost_usd": 0.0})]
    assert ctx.outputs[("prepare", 0)] == {"clone": "/x"} and ctx.signals[("collect", 1)] == "new_commit"


def test_the_result_is_recorded_before_clean_up_and_survives_a_clean_up_that_fails(ctx, box):
    ctx.event("sandbox_started", {"name": "airlock-test-0", "role": "test"})
    ctx.event("sandbox_started", {"name": "airlock-gone-1", "role": "build"})
    box.alive.add("airlock-test-0")
    assert go(ctx, script(round_())) == ("passed", "")
    assert box.deleted == ["airlock-test-0"]
    assert [e.body for e in ctx.ledger.events(ctx.run_id)][-1] == {"sandboxes_deleted": ["airlock-test-0"]}
    again = make_context(ctx.folder.parents[2], sandboxes=box)
    box.names = lambda: (_ for _ in ()).throw(RuntimeError("gateway down"))
    assert go(again, script(round_())) == ("passed", "")
    assert [e.kind for e in again.ledger.events(again.run_id)][-2:] == ["graph_result", "run_closed"]


def test_an_error_that_is_not_a_fault_leaves_the_run_open_and_the_worker_closed(ctx):
    steps = script(round_())
    steps["validate"] = [RuntimeError("a bug")]
    closed: list[int] = []
    ctx.session = type("Session", (), {"close": lambda self: closed.append(1)})()
    with pytest.raises(RuntimeError, match="a bug"):
        go(ctx, steps)
    kinds = [e.kind for e in ctx.ledger.events(ctx.run_id)]
    assert "graph_result" not in kinds and "run_closed" not in kinds and closed == [1]


def test_the_real_stages_repair_a_wrong_first_attempt(project, box):
    ctx = make_context(project, sandboxes=box)
    box.rounds += [commits("thing.py", "wrong", cost=0.10), commits("thing.py", "right", cost=0.16, message="m-2")]
    box.cards += [{"AC-01": "met", "AC-02": "not_met"}, {"AC-01": "met", "AC-02": "met"}]
    parsed = graph.parse(lanes.load(project / "lanes.yaml").graphs["default"])
    assert Runner(ctx, parsed).run() == ("passed", "")
    origin = project / "origin.git"
    assert git(origin, "log", "--format=%s", "ticket/T-001-1").splitlines() == ["add thing.py", "add thing.py", "skeleton"]
    assert git(origin, "show", "ticket/T-001-1:thing.py") == "right"
    (made,) = json.loads((origin / "airlock-pull-requests.json").read_text())
    assert made["title"] == "T-001: Write the thing" and "Iterations: 2." in made["body"] and "Cost: $0.16." in made["body"]
    assert box.alive == set() and len(box.opened) == 1 and "--resume" in box.commands[1]
    assert "not met" in box.commands[1][2] and "SCN-secret" not in box.commands[1][2]
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_runner.py -q`
Expected: FAIL, `ImportError: cannot import name 'runner'`

- [ ] **Step 3: Write `runner.py`**

```python
"""Walks a lane's graph: runs each stage, records what happened, and routes on the stage's signal."""
from __future__ import annotations

import time
from collections.abc import Callable, Mapping

from .context import Context
from .faults import RESPONSES, Fault, Response
from .graph import Choice, Fail, Loop, Node, StageNode, StageSpec
from .specs import SPECS
from .stages import STAGES, Stage


class _Stop(Exception):
    """A person is needed."""

    def __init__(self, reason: str, stopped_at: dict | None = None) -> None:
        super().__init__(reason)
        self.reason, self.stopped_at = reason, stopped_at


class _Failed(Exception):
    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


class _Restart(Exception):
    """The worker was lost: run the iteration again from its first stage, with a fresh one."""


def sweep(ctx: Context) -> list[str]:
    """Delete every sandbox this run recorded that still exists. Never raises."""
    deleted: list[str] = []
    try:
        alive = ctx.services.sandboxes.names()
        for event in ctx.ledger.events(ctx.run_id):
            name = event.body.get("name")
            if event.kind == "sandbox_started" and name in alive and name not in deleted:
                ctx.services.sandboxes.delete(name)
                deleted.append(name)
    except Exception:
        pass  # clean-up must not change a result that is already recorded; resume sweeps again
    return deleted


class Runner:
    def __init__(self, ctx: Context, graph: tuple[Node, ...], *, stages: Mapping[str, Stage] = STAGES,
                 specs: Mapping[str, StageSpec] = SPECS,
                 recorded: Mapping[tuple[str, int], tuple[str, dict]] | None = None, spent: float = 0.0,
                 fresh_restarts: int = 0, clock: Callable[[], float] = time.monotonic) -> None:
        self.ctx, self.graph, self.stages, self.specs, self.clock = ctx, graph, stages, specs, clock
        self.recorded = dict(recorded or {})   # stages that finished before a resume: (stage, iteration) -> result
        self.spent = spent                     # dollars, over the whole run
        self.fresh_restarts = fresh_restarts
        self.endings: dict[str, str] = {}      # loop name -> converged or exhausted

    def run(self) -> tuple[str, str]:
        """Walk the graph to an ending. The result is recorded before any clean-up."""
        stopped_at = None
        try:
            try:
                self._walk(self.graph)
                result, reason = "passed", ""
            except _Stop as stop:
                result, reason, stopped_at = "stopped", stop.reason, stop.stopped_at
            except _Failed as failed:
                result, reason = "failed", failed.reason
            self.ctx.event("graph_result", {"result": result, "reason": reason, "stopped_at": stopped_at})
        finally:
            self.ctx.drop_session()
        self.ctx.event("run_closed", {"sandboxes_deleted": sweep(self.ctx)})
        return result, reason

    def _walk(self, nodes: tuple[Node, ...]) -> None:
        for node in nodes:
            if isinstance(node, StageNode):
                self._routed(node, 0)
            elif isinstance(node, Loop):
                self.endings[node.name] = self._loop(node)
            elif isinstance(node, Choice):
                self._walk(node.converged if self.endings[node.loop] == "converged" else node.exhausted)
            elif isinstance(node, Fail):
                raise _Failed(node.reason)

    def _routed(self, node: StageNode, iteration: int) -> str:
        """Run the stage; stop the run if its signal is one that needs a person."""
        signal = self._stage(node, iteration)
        handled = signal in node.repeat_on or self.specs[node.stage].goes_on(signal) or iteration > 0
        if signal in node.stop_on or not handled:
            why = self.ctx.outputs[(node.stage, iteration)].get("reason")
            raise _Stop(f"{node.stage} gave {signal}" + (f": {why}" if why else ""),
                        {"stage": node.stage, "iteration": iteration})
        return signal

    def _loop(self, loop: Loop) -> str:
        limit = loop.max if isinstance(loop.max, int) else getattr(self.ctx.lane.budgets, loop.max)
        for iteration in range(1, limit + 1):
            while True:
                try:
                    converged = self._iteration(loop, iteration)
                    break
                except _Restart:
                    continue
            if converged:
                return "converged"
        return "exhausted"

    def _iteration(self, loop: Loop, iteration: int) -> bool:
        until_stage, until_signal = loop.until
        for node in loop.body:
            signal = self._routed(node, iteration)
            if node.stage == until_stage:
                return signal == until_signal
            if signal in node.repeat_on:
                return False
        return False

    def _stage(self, node: StageNode, iteration: int) -> str:
        ctx, key = self.ctx, (node.stage, iteration)
        if key in self.recorded:
            ctx.signals[key], ctx.outputs[key] = self.recorded.pop(key)
            return ctx.signals[key]
        stage, spec = self.stages[node.stage], self.specs[node.stage]
        retries = 0
        while True:
            ctx.iteration = iteration
            if spec.worker and self.spent >= ctx.lane.budgets.ticket_usd:
                # A stage already running is limited by its turns and minutes; the dollars are checked between stages.
                detail = f"ticket_usd: ${self.spent:.2f} of ${ctx.lane.budgets.ticket_usd:.2f} spent"
                self._respond(node, iteration, Fault("budget_spent", detail), 0)
            ctx.seq = ctx.ledger.next_seq(ctx.run_id)
            given = stage.given(ctx, node) if stage.given else {}
            ctx.event("stage_started", {"stage": node.stage, "iteration": iteration, **given})
            started = self.clock()
            try:
                signal, output = stage.run(ctx, node)
            except Fault as fault:
                self._respond(node, iteration, fault, retries)
                retries += 1
                continue
            cost = output.get("cost_usd") or 0.0
            self.spent += cost
            ctx.event("stage_finished", {"stage": node.stage, "iteration": iteration, "signal": signal,
                                         "output": output, "duration_s": round(self.clock() - started, 1),
                                         "cost_usd": cost})
            ctx.signals[key], ctx.outputs[key] = signal, output
            return signal

    def _respond(self, node: StageNode, iteration: int, fault: Fault, retries: int) -> None:
        """Record the fault and make its one fixed response. Returns only when the stage is to be tried again."""
        response = RESPONSES.get(fault.kind, Response("stop"))

        def record(said: str) -> None:
            self.ctx.event("fault", {"stage": node.stage, "iteration": iteration, "kind": fault.kind,
                                     "detail": fault.detail, "response": said})

        if response.action == "retry" and retries < response.limit:
            record("retry")
            return
        if response.action == "fresh_worker" and iteration > 0 and self.fresh_restarts < response.limit:
            self.fresh_restarts += 1
            record("fresh_worker")
            self.ctx.drop_session()
            for key in [key for key in self.recorded if key[1] == iteration]:
                del self.recorded[key]
            raise _Restart()
        if response.action == "fail":
            record("fail")
            raise _Failed(f"{fault.kind}: {fault.detail.split(':')[0]}")
        record("stop")
        raise _Stop(f"{fault.kind}: {fault.detail}")
```

- [ ] **Step 4: Run the tests**

Run: `uv run pytest engine -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "The runner: walk the graph, record, route, respond to faults, keep to the budget

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 14: Starting a run, and resuming one

**Files:**
- Create: `engine/src/airlock_engine/control.py`
- Test: `engine/tests/test_control.py`

**Interfaces:**
- Consumes: `checks.problems` (Task 7); `Runner`, `sweep` (Task 13); `summarise` (Task 11); `sandboxes.Real` (Task 12); `forge.for_repo` (Task 10).
- Produces, in `airlock_engine.control`:
  - `CannotStart(Exception)` with `.problems: list[str]`; `Busy(Exception)`.
  - `home(config: lanes.Config) -> Path` (`<lanes dir>/.airlock`); `locked(folder: Path)` (a context manager; raises `Busy`); `is_locked(folder: Path) -> bool`.
  - `recorded(events: list[Event]) -> dict[tuple[str, int], tuple[str, dict]]`: the stages a resumed run need not run again.
  - `start(config_path: Path, lane: str, ticket: str | None = None, *, services: Services | None = None, on_run: Callable[[str], None] | None = None) -> tuple[str, str, str]` (run id, result, reason). `on_run` is called with the run id before the run begins.
  - `resume(config_path: Path, run_id: str, *, services: Services | None = None) -> tuple[str, str]`.
- Event fixed here: `run_started {ticket, lane, graph_hash, budgets, resumed}`.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_control.py`:

```python
import json

import pytest

from airlock_engine import control, forge
from airlock_engine.context import Services
from airlock_engine.ledger import Event, Ledger
from conftest import LANES, git
from helpers import FakeSandboxes, commits, says

MET = {"AC-01": "met", "AC-02": "met"}
HALF = {"AC-01": "met", "AC-02": "not_met"}


@pytest.fixture
def box(tmp_path):
    return FakeSandboxes(tmp_path / "sandboxes")


def services(box, forge_=None) -> Services:
    return Services(sandboxes=box, forge=forge_ or forge.Local(sleep=lambda seconds: None))


def events(project, run_id="T-001-1"):
    return Ledger(project / ".airlock" / "ledger.db", readonly=True).events(run_id)


def finished(project, run_id="T-001-1"):
    return [(e.body["stage"], e.body["iteration"], e.body["signal"]) for e in events(project, run_id) if e.kind == "stage_finished"]


def pull_requests(project):
    file = project / "origin.git" / "airlock-pull-requests.json"
    return json.loads(file.read_text()) if file.is_file() else []


def test_a_run_takes_the_next_ticket_to_a_pull_request(project, box):
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    seen: list[str] = []
    assert control.start(project / "lanes.yaml", "toy", services=services(box), on_run=seen.append) == ("T-001-1", "passed", "")
    assert seen == ["T-001-1"] and len(pull_requests(project)) == 1
    started = events(project)[0]
    assert started.kind == "run_started" and started.body["ticket"] == "T-001" and started.body["resumed"] is False
    assert started.body["budgets"] == {"iterations": 3, "ticket_usd": 2.0, "stage_minutes": 30}
    assert started.body["graph_hash"].startswith("sha256:")


def test_a_ticket_that_has_run_is_not_picked_up_again_unless_named(project, box):
    box.rounds += [commits("thing.py"), commits("thing.py")]
    box.cards += [MET, MET]
    control.start(project / "lanes.yaml", "toy", services=services(box))
    with pytest.raises(control.CannotStart, match="no ticket is waiting"):
        control.start(project / "lanes.yaml", "toy", services=services(box))
    assert control.start(project / "lanes.yaml", "toy", "T-001", services=services(box))[0] == "T-001-2"
    assert git(project / "origin.git", "rev-parse", "--verify", "ticket/T-001-2")


def test_a_run_does_not_start_on_a_lane_file_with_problems_or_an_unknown_lane_or_ticket(project, box):
    with pytest.raises(control.CannotStart, match="there is no lane other"):
        control.start(project / "lanes.yaml", "other", services=services(box))
    with pytest.raises(control.CannotStart, match="there is no ticket T-404"):
        control.start(project / "lanes.yaml", "toy", "T-404", services=services(box))
    (project / "lanes.yaml").write_text(LANES.replace("- {stage: prepare}", "- {stage: polish}"))
    with pytest.raises(control.CannotStart) as caught:
        control.start(project / "lanes.yaml", "toy", services=services(box))
    assert any("unknown stage polish" in problem for problem in caught.value.problems)
    assert not (project / ".airlock").exists()


def test_a_run_killed_part_way_finishes_after_resume_without_repeating_what_was_done(project, box):
    box.rounds.append(commits("thing.py"))
    box.cards += [RuntimeError("killed"), MET]
    with pytest.raises(RuntimeError):
        control.start(project / "lanes.yaml", "toy", services=services(box))
    box.alive.add("airlock-worker-0")   # as if the engine had died without closing it
    assert control.resume(project / "lanes.yaml", "T-001-1", services=services(box)) == ("passed", "")
    assert box.deleted == ["airlock-worker-0"] and len(box.commands) == 1 and len(box.validated) == 2
    assert finished(project) == [("intake", 0, "accepted"), ("prepare", 0, "ready"), ("implement", 1, "done"),
                                 ("collect", 1, "new_commit"), ("validate", 1, "scored"), ("filter", 1, "passed"),
                                 ("deliver", 0, "delivered")]
    starts = [e.body["resumed"] for e in events(project) if e.kind == "run_started"]
    assert starts == [False, True] and len(pull_requests(project)) == 1


class DiesAfter(forge.Local):
    """A forge whose named call does its work and then dies, once."""

    def __init__(self, call: str) -> None:
        super().__init__(sleep=lambda seconds: None)
        self.call, self.died = call, False

    def _after(self, call: str) -> None:
        if call == self.call and not self.died:
            self.died = True
            raise RuntimeError(f"killed after {call}")

    def push(self, clone, name, branch):
        super().push(clone, name, branch)
        self._after("push")

    def pull_request(self, name, branch, base, title, body):
        made = super().pull_request(name, branch, base, title, body)
        self._after("pull_request")
        return made


def test_killed_between_the_push_and_the_ledger_resume_keeps_that_commit(project, box):
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    with pytest.raises(RuntimeError, match="killed after push"):
        control.start(project / "lanes.yaml", "toy", services=services(box, DiesAfter("push")))
    pushed = git(project / "origin.git", "rev-parse", "ticket/T-001-1")
    assert control.resume(project / "lanes.yaml", "T-001-1", services=services(box)) == ("passed", "")
    assert git(project / "origin.git", "rev-parse", "ticket/T-001-1") == pushed
    assert len(box.opened) == 1 and len(box.commands) == 1          # no second worker, no second round
    assert box.validated[0]["label"] == pushed[:12] and len(pull_requests(project)) == 1


def test_killed_after_opening_the_pull_request_resume_opens_no_second_one(project, box):
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    with pytest.raises(RuntimeError, match="killed after pull_request"):
        control.start(project / "lanes.yaml", "toy", services=services(box, DiesAfter("pull_request")))
    assert control.resume(project / "lanes.yaml", "T-001-1", services=services(box)) == ("passed", "")
    assert len(pull_requests(project)) == 1
    delivered = [e.body["output"] for e in events(project) if e.kind == "stage_finished" and e.body["stage"] == "deliver"]
    assert delivered == [{"number": 1, "url": f"{project.resolve() / 'origin.git'}#1", "opened": False}]


def test_a_run_stopped_by_faulty_hidden_tests_validates_again_when_resumed(project, box):
    box.rounds.append(commits("thing.py"))
    box.cards += [{"AC-01": "met", "AC-02": "error"}, MET]
    assert control.start(project / "lanes.yaml", "toy", services=services(box)) == ("T-001-1", "stopped", "filter gave untestable")
    assert control.resume(project / "lanes.yaml", "T-001-1", services=services(box)) == ("passed", "")
    assert len(box.validated) == 2 and len(box.commands) == 1
    assert [each for each in finished(project) if each[0] == "filter"] == [("filter", 1, "untestable"), ("filter", 1, "passed")]


def test_a_run_stopped_by_a_fault_runs_that_stage_again_when_resumed(project, box):
    limited = [json.dumps({"type": "result", "is_error": True, "api_error_status": 429}).encode() + b"\n"]
    box.rounds += [lambda repo, command: (limited, commits("x.py")(repo, command)[1]), commits("thing.py", session="s-2")]
    box.cards.append(MET)
    assert control.start(project / "lanes.yaml", "toy", services=services(box))[1:] == (
        "stopped", "usage_limit: reported by the worker's own output")
    assert control.resume(project / "lanes.yaml", "T-001-1", services=services(box)) == ("passed", "")
    assert len(box.opened) == 2 and "--resume" not in box.commands[1]


def test_money_spent_before_the_kill_still_counts_after_resume(project, box):
    box.rounds.append(commits("thing.py", cost=2.5))
    box.cards += [RuntimeError("killed"), HALF]
    with pytest.raises(RuntimeError):
        control.start(project / "lanes.yaml", "toy", services=services(box))
    assert control.resume(project / "lanes.yaml", "T-001-1", services=services(box)) == ("failed", "budget_spent: ticket_usd")


def test_what_cannot_be_resumed(project, box):
    with pytest.raises(control.CannotStart, match="there is no run T-001-1"):
        control.resume(project / "lanes.yaml", "T-001-1", services=services(box))
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    control.start(project / "lanes.yaml", "toy", services=services(box))
    with pytest.raises(control.CannotStart, match="has ended: passed"):
        control.resume(project / "lanes.yaml", "T-001-1", services=services(box))


def test_two_runners_cannot_work_on_one_run(project, box):
    box.rounds.append(commits("thing.py"))
    box.cards += [RuntimeError("killed"), MET]
    with pytest.raises(RuntimeError):
        control.start(project / "lanes.yaml", "toy", services=services(box))
    folder = project / ".airlock" / "runs" / "T-001-1"
    assert control.is_locked(folder) is False
    with control.locked(folder):
        assert control.is_locked(folder) is True
        with pytest.raises(control.Busy):
            control.resume(project / "lanes.yaml", "T-001-1", services=services(box))
    assert control.resume(project / "lanes.yaml", "T-001-1", services=services(box)) == ("passed", "")


def done(seq, stage, iteration, signal):
    return Event(seq, "t", "stage_finished", {"stage": stage, "iteration": iteration, "signal": signal, "output": {"n": seq}})


def test_what_a_resume_takes_as_done():
    lost = Event(5, "t", "fault", {"stage": "collect", "iteration": 1, "kind": "worker_lost", "detail": "", "response": "fresh_worker"})
    retried = Event(9, "t", "fault", {"stage": "validate", "iteration": 1, "kind": "sandbox_failed", "detail": "", "response": "retry"})
    log = [done(1, "intake", 0, "accepted"), done(2, "prepare", 0, "ready"), done(3, "implement", 1, "done"), lost,
           done(6, "implement", 1, "done"), done(7, "collect", 1, "new_commit"), retried]
    assert control.recorded(log) == {("intake", 0): ("accepted", {"n": 1}), ("prepare", 0): ("ready", {"n": 2}),
                                     ("implement", 1): ("done", {"n": 6}), ("collect", 1): ("new_commit", {"n": 7})}
    assert control.recorded(log[:4]) == {("intake", 0): ("accepted", {"n": 1}), ("prepare", 0): ("ready", {"n": 2})}


def test_a_stage_that_stopped_the_run_is_run_again_and_a_stop_at_filter_validates_again():
    log = [done(1, "intake", 0, "accepted"), done(2, "validate", 1, "scored"), done(3, "filter", 1, "untestable"),
           Event(4, "t", "graph_result", {"result": "stopped", "reason": "", "stopped_at": {"stage": "filter", "iteration": 1}})]
    assert control.recorded(log) == {("intake", 0): ("accepted", {"n": 1})}
    refused = [done(1, "intake", 0, "refused"),
               Event(2, "t", "graph_result", {"result": "stopped", "reason": "", "stopped_at": {"stage": "intake", "iteration": 0}})]
    assert control.recorded(refused) == {}
    by_fault = log[:3] + [Event(4, "t", "graph_result", {"result": "stopped", "reason": "usage_limit", "stopped_at": None})]
    assert ("filter", 1) in control.recorded(by_fault)
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_control.py -q`
Expected: FAIL, `ImportError: cannot import name 'control'`

- [ ] **Step 3: Write `control.py`**

```python
"""Starting a run, and carrying one on from where the ledger says it got to."""
from __future__ import annotations

import fcntl
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from pathlib import Path

from . import checks, forge, graph, lanes, tickets
from .context import Context, Services
from .ledger import Event, Ledger
from .runner import Runner, sweep
from .sandboxes import Real
from .summary import summarise

# A stop at this stage means the stage before it must run again too: a stop at filter is a fault
# in the hidden tests, so the build is validated again once they are fixed.
RERUN_FROM = {"filter": "validate"}


class CannotStart(Exception):
    def __init__(self, problems: list[str]) -> None:
        super().__init__("; ".join(problems))
        self.problems = problems


class Busy(Exception):
    """Another runner is working on the run."""


def home(config: lanes.Config) -> Path:
    """Where run files live: beside lanes.yaml, ignored by git."""
    return config.dir / ".airlock"


@contextmanager
def locked(folder: Path) -> Iterator[None]:
    """Hold the run's lock. The system drops it if the process dies."""
    folder.mkdir(parents=True, exist_ok=True)
    with open(folder / "lock", "a") as handle:
        try:
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            raise Busy(f"another runner is working on {folder.name}") from None
        yield


def is_locked(folder: Path) -> bool:
    """Whether a runner is working on the run. Creates nothing."""
    if not (folder / "lock").is_file():
        return False
    try:
        with locked(folder):
            return False
    except Busy:
        return True


def recorded(events: list[Event]) -> dict[tuple[str, int], tuple[str, dict]]:
    """The stages a resumed run need not run again, each with the signal and output it gave."""
    found: dict[tuple[str, int], tuple[str, dict]] = {}
    stopped_at = None
    for event in events:
        body = event.body
        if event.kind == "stage_finished":
            found[(body["stage"], body["iteration"])] = (body["signal"], body["output"])
        elif event.kind == "fault" and body["response"] == "fresh_worker":
            # The iteration was started again from its first stage.
            for key in [key for key in found if key[1] == body["iteration"] and body["iteration"] > 0]:
                del found[key]
        elif event.kind == "graph_result":
            stopped_at = body.get("stopped_at") if body["result"] == "stopped" else None
    if stopped_at:
        # A person has dealt with whatever stopped the run: the stage that stopped it runs again.
        for stage in (stopped_at["stage"], RERUN_FROM.get(stopped_at["stage"])):
            found.pop((stage, stopped_at["iteration"]), None)
    return found


def _ticket_file(lane: lanes.Lane, lane_name: str, wanted: str | None, ledger: Ledger | None) -> Path:
    loaded = [(file, tickets.load(file).id) for file in tickets.load_all(lane.tickets)]
    if wanted is not None:
        for file, ident in loaded:
            if ident == wanted:
                return file
        raise CannotStart([f"there is no ticket {wanted} in {lane.tickets}"])
    ran = {run.ticket for run in ledger.runs() if run.lane == lane_name} if ledger is not None else set()
    for file, ident in loaded:
        if ident not in ran:
            return file
    raise CannotStart(["no ticket is waiting; name a ticket to run it again"])


def _checked(config_path: Path) -> lanes.Config:
    if problems := checks.problems(config_path):
        raise CannotStart(problems)
    return lanes.load(config_path)


def _go(config: lanes.Config, lane_name: str, run_id: str, file: Path, ledger: Ledger, services: Services | None,
        events: list[Event] | None) -> tuple[str, str]:
    lane = config.lanes[lane_name]
    folder = home(config) / "runs" / run_id
    with locked(folder):
        ctx = Context(run_id=run_id, lane=lane, ticket_path=file, folder=folder, ledger=ledger,
                      services=services or Services(sandboxes=Real(), forge=forge.for_repo(lane.repo.forge)))
        if events is not None:
            sweep(ctx)   # sandboxes the run left behind when it was interrupted
        ctx.event("run_started", {"ticket": tickets.load(file).id, "lane": lane_name,
                                  "graph_hash": config.graph_hash(lane_name), "budgets": lane.budgets.model_dump(),
                                  "resumed": events is not None})
        before = events or []
        restarts = sum(1 for event in before if event.kind == "fault" and event.body["response"] == "fresh_worker")
        runner = Runner(ctx, graph.parse(config.graphs[lane.graph]), recorded=recorded(before),
                        spent=summarise(before).cost_usd, fresh_restarts=restarts)
        return runner.run()


def start(config_path: Path, lane: str, ticket: str | None = None, *, services: Services | None = None,
          on_run: Callable[[str], None] | None = None) -> tuple[str, str, str]:
    """Run the named ticket, or the next one with no run yet. Returns the run id, the result and its reason."""
    config = _checked(config_path)
    if lane not in config.lanes:
        raise CannotStart([f"there is no lane {lane}"])
    exists = (home(config) / "ledger.db").is_file()
    file = _ticket_file(config.lanes[lane], lane, ticket, Ledger(home(config) / "ledger.db") if exists else None)
    ledger = Ledger(home(config) / "ledger.db")
    run_id = ledger.new_run(tickets.load(file).id, lane, config.graph_hash(lane))
    if on_run is not None:
        on_run(run_id)
    return run_id, *_go(config, lane, run_id, file, ledger, services, None)


def resume(config_path: Path, run_id: str, *, services: Services | None = None) -> tuple[str, str]:
    """Carry a run on from the first stage that did not finish. The lane, ticket and hidden tests are read afresh."""
    try:
        config = lanes.load(config_path)
    except lanes.LaneError as exc:
        raise CannotStart(exc.problems) from None
    exists = (home(config) / "ledger.db").is_file()
    run = Ledger(home(config) / "ledger.db").run(run_id) if exists else None
    if run is None:
        raise CannotStart([f"there is no run {run_id}"])
    ledger = Ledger(home(config) / "ledger.db")
    events = ledger.events(run_id)
    if (result := summarise(events).result) in ("passed", "failed"):
        raise CannotStart([f"run {run_id} has ended: {result}; name its ticket to run it again"])
    config = _checked(config_path)
    if run.lane not in config.lanes:
        raise CannotStart([f"there is no lane {run.lane}"])
    file = _ticket_file(config.lanes[run.lane], run.lane, run.ticket, None)
    return _go(config, run.lane, run_id, file, ledger, services, events)
```

- [ ] **Step 4: Run the tests**

Run: `uv run pytest engine -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "Starting a run and resuming one: the lock, what counts as done, the sweep

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 15: Status, list and the report

**Files:**
- Create: `engine/src/airlock_engine/report.py`
- Test: `engine/tests/test_report.py`

**Interfaces:**
- Consumes: `summarise`, `Summary`, `StageRow`, `clock` (Task 11); `Run`, `Event`, `Ledger` (Task 5); `control.home`, `control.is_locked` (Task 14); `tickets` (Task 6).
- Produces, in `airlock_engine.report`:
  - `state(summary: Summary, running: bool) -> str`: `passed`, `failed`, `stopped`, `running`, or `interrupted` (no result and no runner).
  - `status_text(run: Run, events: list[Event], *, running: bool) -> str`.
  - `report_text(run: Run, events: list[Event], *, running: bool = False) -> str`.
  - `list_text(config: lanes.Config, ledger: Ledger | None) -> str`.
  - None of them writes anything.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_report.py`:

```python
from airlock_engine import control, lanes, report
from airlock_engine.ledger import Event, Ledger, Run
from test_summary import EVENTS, at

RUN = Run("T-001-1", "T-001", "toy", "sha256:abc", at(0))
STARTED = Event(1, at(0), "run_started", {"ticket": "T-001", "lane": "toy", "graph_hash": "sha256:abc", "resumed": False,
                                          "budgets": {"iterations": 4, "ticket_usd": 2.0, "stage_minutes": 30}})
LOG = [STARTED] + EVENTS[1:]


def test_the_report_has_a_row_for_every_stage_and_marks_the_cold_one(tmp_path):
    said = tmp_path / "summary.md"
    said.write_text("Fixed the rounding.\nThe spec does not say what happens at zero.\n")
    log = [e if e.seq != 12 else Event(12, e.at, e.kind, {**e.body, "output": {**e.body["output"], "summary": str(said)}}) for e in LOG]
    text = report.report_text(RUN, log)
    lines = text.splitlines()
    assert lines[0] == "T-001-1  toy  passed"
    assert lines[1].split() == ["time", "signal", "turns", "in", "out", "cache", "r", "cache", "w", "cost"]
    assert lines[2] == "iteration 1"
    assert lines[3].split() == ["implement", "(fresh)", "1", "min", "02", "s", "done", "9", "4", "530", "5,000", "5,300", "$0.10"]
    assert lines[4].split() == ["collect", "3", "s", "new_commit"]
    assert lines[5] == "    fault: forge_unreachable: push: no route; stop"
    assert lines[6] == "iteration 2"
    assert lines[7].split() == ["implement", "(resumed)", "20", "s", "done", "5", "4", "161", "6,200", "6,050", "$0.14",
                                "cold", "after", "8", "min", "40", "s"]
    assert lines[8].split() == ["total", "9", "min", "22", "s", "14", "$0.24"]
    assert "Cache written with a one-hour life." in text
    assert "Worker's closing summary (iteration 2):\nFixed the rounding.\nThe spec does not say what happens at zero." in text


def test_a_stage_that_never_finished_and_a_stage_after_the_loop_are_shown(tmp_path):
    log = LOG[:12] + [Event(13, at(9, 30), "stage_started", {"stage": "deliver", "iteration": 0})]
    lines = report.report_text(RUN, log, running=True).splitlines()
    assert lines[0] == "T-001-1  toy  running"
    assert lines[lines.index("then") + 1].split() == ["deliver", "-", "did", "not", "finish"]
    assert report.report_text(RUN, log).splitlines()[0] == "T-001-1  toy  interrupted"


def test_status_says_where_a_run_is_and_what_it_has_cost():
    text = report.status_text(RUN, LOG[:11], running=True)
    assert text.splitlines() == ["T-001-1  toy  running", "stage: implement (resumed), iteration 2 of 4",
                                 "time: 9 min 10 s   cost so far: $0.10   model calls: 4   tokens in: 22,558"]


def test_status_of_a_stopped_run_says_what_it_needs():
    log = LOG[:8] + [Event(9, at(2), "graph_result", {"result": "stopped", "reason": "forge_unreachable: push: no route",
                                                      "stopped_at": None}), Event(10, at(2), "run_closed", {})]
    lines = report.status_text(RUN, log, running=False).splitlines()
    assert lines[0] == "T-001-1  toy  stopped"
    assert lines[-1] == "needs a person: forge_unreachable: push: no route. Then: airlock resume T-001-1"


def test_status_of_an_interrupted_run_says_how_to_carry_on():
    lines = report.status_text(RUN, LOG[:11], running=False).splitlines()
    assert lines[0] == "T-001-1  toy  interrupted" and lines[-1] == "no runner is working on it. To carry on: airlock resume T-001-1"


def test_status_of_a_finished_run():
    lines = report.status_text(RUN, LOG, running=False).splitlines()
    assert lines == ["T-001-1  toy  passed", "time: 9 min 22 s   cost: $0.24   iterations: 2"]
    failed = LOG[:12] + [Event(13, at(9, 21), "graph_result", {"result": "failed", "reason": "attempts_exhausted", "stopped_at": None})]
    assert report.status_text(RUN, failed, running=False).splitlines()[-1] == "failed: attempts_exhausted"


def test_list_shows_each_tickets_latest_run(project):
    config = lanes.load(project / "lanes.yaml")
    assert report.list_text(config, None) == "toy\n  T-001  Write the thing  none\n"
    (project / "tickets" / "T-002.md").write_text("---\nid: T-002\ntitle: Another\ngate: [AC-01]\n---\nbody\n")
    (project / "tickets" / "T-003.md").write_text("broken\n")
    ledger = Ledger(control.home(config) / "ledger.db")
    first, second = ledger.new_run("T-001", "toy", "h"), ledger.new_run("T-001", "toy", "h")
    ledger.add(first, "graph_result", {"result": "failed", "reason": "attempts_exhausted"})
    ledger.add(second, "stage_started", {"stage": "implement", "iteration": 1})
    assert report.list_text(config, ledger) == (
        "toy\n  T-001  Write the thing  interrupted (T-001-2)\n  T-002  Another  none\n"
        "  T-003.md  cannot be read: needs a header between two lines of ---\n")
    with control.locked(control.home(config) / "runs" / second):
        assert "T-001  Write the thing  running (T-001-2)" in report.list_text(config, ledger)


def test_reading_writes_nothing(project):
    config = lanes.load(project / "lanes.yaml")
    ledger = Ledger(control.home(config) / "ledger.db")
    run = ledger.new_run("T-001", "toy", "h")
    for event in LOG:
        ledger.add(run, event.kind, event.body)
    before = (len(ledger.events(run)), len(ledger.runs()))
    reader = Ledger(control.home(config) / "ledger.db", readonly=True)
    report.report_text(reader.run(run), reader.events(run))
    report.status_text(reader.run(run), reader.events(run), running=False)
    report.list_text(config, reader)
    assert (len(ledger.events(run)), len(ledger.runs())) == before
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_report.py -q`
Expected: FAIL, `ImportError: cannot import name 'report'`

- [ ] **Step 3: Write `report.py`**

```python
"""What a person is shown about a run. Everything here is read from the ledger and the files it points to."""
from __future__ import annotations

from pathlib import Path

from . import control, lanes, tickets
from .ledger import Event, Ledger, Run
from .summary import StageRow, Summary, clock, summarise

HEAD = f"{'':28}{'time':>12}  {'signal':<12}{'turns':>6}{'in':>10}{'out':>10}{'cache r':>12}{'cache w':>12}{'cost':>9}"


def state(summary: Summary, running: bool) -> str:
    return summary.result or ("running" if running else "interrupted")


def _budgets(events: list[Event]) -> dict:
    starts = [event.body.get("budgets") or {} for event in events if event.kind == "run_started"]
    return starts[-1] if starts else {}


def _label(row: StageRow) -> str:
    return f"{row.stage} ({row.mode})" if row.mode else row.stage


def status_text(run: Run, events: list[Event], *, running: bool) -> str:
    summary = summarise(events)
    now = state(summary, running)
    lines = [f"{run.run_id}  {run.lane}  {now}"]
    if now in ("passed", "failed"):
        lines.append(f"time: {clock(summary.duration_s)}   cost: ${summary.cost_usd:.2f}   iterations: {summary.iterations}")
        if now == "failed":
            lines.append(f"failed: {summary.reason}")
        return "\n".join(lines) + "\n"
    if summary.rows:
        row = summary.rows[-1]
        where = f"stage: {_label(row)}"
        if row.iteration:
            where += f", iteration {row.iteration} of {_budgets(events).get('iterations', '?')}"
        lines.append(where)
    calls = sum(row.calls for row in summary.rows)
    tokens = sum(row.input + row.cache_read + row.cache_write for row in summary.rows)
    lines.append(f"time: {clock(summary.duration_s)}   cost so far: ${summary.cost_usd:.2f}   model calls: {calls}"
                 f"   tokens in: {tokens:,}")
    if now == "stopped":
        lines.append(f"needs a person: {summary.reason}. Then: airlock resume {run.run_id}")
    elif now == "interrupted":
        lines.append(f"no runner is working on it. To carry on: airlock resume {run.run_id}")
    return "\n".join(lines) + "\n"


def _row(row: StageRow) -> str:
    if row.signal is None:
        return f"  {_label(row):<26}{'-':>12}  did not finish"
    text = f"  {_label(row):<26}{clock(row.duration_s or 0):>12}  {row.signal:<12}"
    if row.calls or row.turns is not None:
        text += (f"{row.turns if row.turns is not None else '-':>6}{row.input:>10,}{row.output:>10,}"
                 f"{row.cache_read:>12,}{row.cache_write:>12,}{f'${row.cost_usd:.2f}':>9}")
        if row.cold:
            text += "   cold" + (f" after {clock(row.gap_s)}" if row.gap_s is not None else "")
    return text.rstrip()


def report_text(run: Run, events: list[Event], *, running: bool = False) -> str:
    """Time, tokens and cost for each stage of each iteration, the total, and where the cache had gone cold."""
    summary = summarise(events)
    lines = [f"{run.run_id}  {run.lane}  {state(summary, running)}", HEAD]
    lines += [f"  fault: {fault}" for fault in summary.faults]
    previous = 0
    for row in summary.rows:
        if row.iteration != previous:
            lines.append(f"iteration {row.iteration}" if row.iteration else "then")
            previous = row.iteration
        lines.append(_row(row))
        lines += [f"    fault: {fault}" for fault in row.faults]
    turns = sum(row.turns or 0 for row in summary.rows)
    lines.append(f"{'total':<28}{clock(summary.duration_s):>12}  {'':<12}{turns:>6}{'':>44}{f'${summary.cost_usd:.2f}':>9}")
    written = sum(row.cache_write for row in summary.rows)
    long_lived = sum(row.cache_write_1h for row in summary.rows)
    if written:
        life = "a one-hour" if long_lived == written else "a five-minute" if long_lived == 0 else "a mixed"
        lines += ["", f"Cache written with {life} life."]
    lines += ["", "Costs are Claude Code's own figures at API prices. A subscription is not billed per run."]
    kept = [row for row in summary.rows if row.summary and Path(row.summary).is_file()]
    if kept:
        last = kept[-1]
        lines += ["", f"Worker's closing summary (iteration {last.iteration}):", Path(last.summary).read_text().rstrip()]
    return "\n".join(lines) + "\n"


def list_text(config: lanes.Config, ledger: Ledger | None) -> str:
    """One line for each ticket in each lane: its id, title, and the state of its latest run."""
    runs = ledger.runs() if ledger is not None else []
    lines: list[str] = []
    for name, lane in config.lanes.items():
        lines.append(name)
        for file in tickets.load_all(lane.tickets):
            try:
                ticket = tickets.load(file)
            except tickets.TicketError as exc:
                lines.append(f"  {file.name}  cannot be read: {exc}")
                continue
            mine = [run for run in runs if run.ticket == ticket.id and run.lane == name]
            if not mine:
                lines.append(f"  {ticket.id}  {ticket.title}  none")
                continue
            latest = mine[-1]
            running = control.is_locked(control.home(config) / "runs" / latest.run_id)
            now = state(summarise(ledger.events(latest.run_id)), running)
            lines.append(f"  {ticket.id}  {ticket.title}  {now} ({latest.run_id})")
    return "\n".join(lines) + "\n"
```

- [ ] **Step 4: Run the tests**

Run: `uv run pytest engine/tests/test_report.py -q`
Expected: PASS. The tests compare the words on each line, not their spacing; adjust column widths freely, but not what is printed.

- [ ] **Step 5: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "Status, list and the report, with the cold-cache flag

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 16: Watching a run

**Files:**
- Create: `engine/src/airlock_engine/watch.py`
- Test: `engine/tests/test_watch.py`

**Interfaces:**
- Consumes: `Ledger`, `Event` (Task 5); `clock` (Task 11).
- Produces, in `airlock_engine.watch`:
  - `event_line(event: Event) -> str | None`: the line for a ledger event, or `None` for one that is not shown.
  - `action_line(obj: dict) -> str | None`: the line for one object of a trajectory.
  - `Follower(ledger: Ledger, run_id: str, folder: Path, *, zone: tzinfo | None = None, after: int = 0)` (`after`: skip events up to that number) with `.poll() -> list[str]` (the lines new since the last call) and `.done: bool` (the run has closed).
  - `follow(ledger, run_id, folder, write: Callable[[str], None], *, stop: Callable[[], bool] = <never>, pause: float = 0.5, sleep=time.sleep, zone=None, after: int = 0) -> None`: writes lines until the run closes or `stop()` is true.
- A change from the design's sketch, which showed "ok" at the end of a tool's line: a tool's line is printed when the worker calls it, so that a long command shows at once; a line is added only if the tool then fails.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_watch.py`:

```python
import json
from datetime import timezone

from airlock_engine import watch
from airlock_engine.ledger import Event, Ledger
from helpers import make_context

UTC = timezone.utc


def tool(name, **given):
    return {"type": "assistant", "timestamp": "2026-12-05T10:41:19.000Z",
            "message": {"id": "m", "content": [{"type": "tool_use", "id": "t1", "name": name, "input": given}]}}


def act(obj):
    return watch.action_line(obj, UTC)


def test_a_tool_call_is_shown_by_its_name_and_what_it_was_given():
    assert act(tool("Read", file_path="/sandbox/spec/SPEC.md")) == "10:41:19    read   /sandbox/spec/SPEC.md"
    assert act(tool("Edit", file_path="/sandbox/repo/src/convert.py")) == "10:41:19    edit   src/convert.py"
    assert act(tool("Bash", command="sh build.sh\necho done")) == "10:41:19    bash   sh build.sh"
    assert act(tool("Bash", command="x" * 200)).endswith("x" * 77 + "...")
    assert act(tool("Grep", pattern="rate", path="/sandbox/repo")) == "10:41:19    grep   rate"
    assert act(tool("TodoWrite", todos=[{"a": 1}])) == "10:41:19    todowrite"


def test_what_the_worker_says_is_shown_as_its_first_line_only():
    said = {"type": "assistant", "message": {"id": "m", "content": [{"type": "text", "text": "\nDone. All six pass.\nDetails follow."}]}}
    assert act(said) == "            says   Done. All six pass."


def test_a_tool_that_failed_gets_a_line_and_one_that_worked_does_not():
    def result(is_error):
        return {"type": "user", "timestamp": "2026-12-05T10:41:21Z", "message": {"role": "user", "content": [
            {"type": "tool_result", "tool_use_id": "t1", "is_error": is_error, "content": "sh: 1: nope: not found\nmore"}]}}
    assert act(result(True)) == "10:41:21    failed sh: 1: nope: not found"
    assert act(result(False)) is None


def test_other_lines_and_odd_shapes_are_not_shown():
    for obj in ({"type": "system", "subtype": "init"}, {"type": "result", "result": "x"}, {"type": "rate_limit_event"},
                {"type": "assistant"}, {"type": "assistant", "message": {"content": "text"}},
                {"type": "assistant", "message": {"content": [{"type": "tool_use", "name": 5}]}},
                {"type": "user", "message": {"content": "hello"}}, {}):
        assert act(obj) is None


def ev(kind, body, second=7):
    return Event(1, f"2026-12-05T10:41:{second:02d}+00:00", kind, body)


def lines_for(*events):
    return [watch.event_line(event, UTC) for event in events]


def test_ledger_events_as_lines():
    assert lines_for(
        ev("run_started", {"ticket": "T-001", "lane": "toy", "resumed": False}),
        ev("run_started", {"ticket": "T-001", "lane": "toy", "resumed": True}),
        ev("stage_started", {"stage": "prepare", "iteration": 0}),
        ev("stage_started", {"stage": "implement", "iteration": 2, "mode": "resumed", "trajectory": "trajectory-9.jsonl"}),
        ev("sandbox_started", {"name": "airlock-worker-1a2b", "role": "worker"}),
        ev("model_call", {"stage": "implement", "iteration": 2}),
        ev("stage_finished", {"stage": "implement", "iteration": 1, "signal": "done", "duration_s": 62.0, "cost_usd": 0.1,
                              "output": {"turns": 9, "mode": "fresh"}}),
        ev("stage_finished", {"stage": "collect", "iteration": 1, "signal": "new_commit", "duration_s": 3.0,
                              "output": {"after": "9016b75aa11", "pushed": True}}),
        ev("stage_finished", {"stage": "filter", "iteration": 1, "signal": "not_passed", "duration_s": 0.0, "output": {
            "verdicts": [{"id": "AC-01", "verdict": "met"}, {"id": "AC-02", "verdict": "not met"}]}}),
        ev("stage_finished", {"stage": "deliver", "iteration": 0, "signal": "delivered", "duration_s": 2.0,
                              "output": {"url": "https://github.com/o/r/pull/7", "number": 7, "opened": True}}),
        ev("fault", {"stage": "collect", "iteration": 1, "kind": "worker_lost", "detail": "phase Error", "response": "fresh_worker"}),
        ev("graph_result", {"result": "stopped", "reason": "usage_limit: resets at noon"}),
        ev("graph_result", {"result": "passed", "reason": ""}),
        ev("run_closed", {"sandboxes_deleted": []}),
    ) == [
        "10:41:07  run started: ticket T-001, lane toy",
        "10:41:07  run resumed: ticket T-001, lane toy",
        "10:41:07  prepare  started",
        "10:41:07  iteration 2  implement (resumed)  started",
        "10:41:07    sandbox airlock-worker-1a2b (worker)",
        None,
        "10:41:07  iteration 1  implement  done  1 min 02 s  9 turns  $0.10",
        "10:41:07  iteration 1  collect  new_commit  3 s  9016b75",
        "10:41:07  iteration 1  filter  not_passed  0 s  1 of 2 met",
        "10:41:07  deliver  delivered  2 s  https://github.com/o/r/pull/7",
        "10:41:07    fault in collect: worker_lost: phase Error; fresh_worker",
        "10:41:07  result: stopped: usage_limit: resets at noon",
        "10:41:07  result: passed",
        None,
    ]


def test_a_follower_gives_stage_lines_and_the_running_workers_actions_in_order(project):
    ctx = make_context(project)
    follower = watch.Follower(Ledger(project / ".airlock" / "ledger.db", readonly=True), ctx.run_id, ctx.folder, zone=UTC)
    assert follower.poll() == []
    ctx.event("stage_started", {"stage": "implement", "iteration": 1, "mode": "fresh", "trajectory": "trajectory-1.jsonl"})
    trajectory = ctx.folder / "trajectory-1.jsonl"
    with open(trajectory, "ab") as file:
        file.write(json.dumps(tool("Read", file_path="/sandbox/spec/SPEC.md")).encode() + b"\n")
        file.write(json.dumps(tool("Bash", command="sh build.sh")).encode()[:40])    # half a line
        file.flush()
        first = follower.poll()
        assert [line.split("  ", 1)[1].strip() for line in first] == ["iteration 1  implement (fresh)  started",
                                                                    "read   /sandbox/spec/SPEC.md"]
        assert follower.poll() == []                       # the half-written line waits
        file.write(json.dumps(tool("Bash", command="sh build.sh")).encode()[40:] + b"\nnot json at all\n")
        file.flush()
        assert [line.split()[1:] for line in follower.poll()] == [["bash", "sh", "build.sh"]]
    with open(trajectory, "ab") as file:
        file.write(json.dumps(tool("Bash", command="git commit -m done")).encode() + b"\n")
    ctx.event("stage_finished", {"stage": "implement", "iteration": 1, "signal": "done", "duration_s": 5.0, "cost_usd": 0.1,
                                 "output": {"turns": 3}})
    ctx.event("stage_started", {"stage": "collect", "iteration": 1})
    last = [line.split("  ", 1)[1].strip() for line in follower.poll()]
    assert last == ["bash   git commit -m done", "iteration 1  implement  done  5 s  3 turns  $0.10",
                    "iteration 1  collect  started"]
    assert follower.done is False
    ctx.event("graph_result", {"result": "passed", "reason": ""})
    ctx.event("run_closed", {"sandboxes_deleted": []})
    assert [line.split("  ", 1)[1] for line in follower.poll()] == ["result: passed"] and follower.done is True


def test_a_follower_started_late_shows_the_whole_run_so_far(project):
    ctx = make_context(project)
    ctx.event("stage_started", {"stage": "implement", "iteration": 1, "mode": "fresh", "trajectory": "trajectory-1.jsonl"})
    (ctx.folder / "trajectory-1.jsonl").write_text(json.dumps(tool("Bash", command="ls")) + "\n")
    ctx.event("stage_finished", {"stage": "implement", "iteration": 1, "signal": "done", "duration_s": 5.0, "output": {}})
    follower = watch.Follower(Ledger(project / ".airlock" / "ledger.db", readonly=True), ctx.run_id, ctx.folder, zone=UTC)
    assert len(follower.poll()) == 3
    missing = watch.Follower(ctx.ledger, ctx.run_id, project / "nowhere", zone=UTC)
    assert len(missing.poll()) == 2      # no trajectory file to read: the stage lines still come


def test_follow_writes_until_the_run_closes_or_it_is_told_to_stop(project):
    ctx = make_context(project)
    ctx.event("stage_started", {"stage": "prepare", "iteration": 0})
    written: list[str] = []
    naps: list[float] = []

    def nap(seconds):
        naps.append(seconds)
        if len(naps) == 2:
            ctx.event("graph_result", {"result": "passed", "reason": ""})
            ctx.event("run_closed", {})

    watch.follow(ctx.ledger, ctx.run_id, ctx.folder, written.append, pause=0.25, sleep=nap, zone=UTC)
    assert naps == [0.25, 0.25] and [line.split("  ", 1)[1] for line in written] == ["prepare  started", "result: passed"]
    again: list[str] = []
    other = make_context(project)
    other.event("stage_started", {"stage": "prepare", "iteration": 0})
    watch.follow(other.ledger, other.run_id, other.folder, again.append, stop=lambda: True, sleep=nap, zone=UTC)
    assert len(again) == 1 and len(naps) == 2
    later: list[str] = []
    watch.follow(other.ledger, other.run_id, other.folder, later.append, stop=lambda: True, sleep=nap, zone=UTC, after=1)
    assert later == []
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_watch.py -q`
Expected: FAIL, `ImportError: cannot import name 'watch'`

- [ ] **Step 3: Write `watch.py`**

```python
"""Following a run as it happens. It reads the ledger and the running worker's trajectory, and writes nothing.

It never reads a scorecard: of the hidden tests it shows the verdict count and no more.
"""
from __future__ import annotations

import json
import time
from collections.abc import Callable
from datetime import datetime, tzinfo
from pathlib import Path

from .ledger import Event, Ledger
from .summary import clock

REPO = "/sandbox/repo/"
SHOWN = ("command", "file_path", "pattern", "path", "url", "description")   # the input worth showing, in this order
BLANK = " " * 8


def _time(stamp: object, zone: tzinfo | None) -> str:
    try:
        return datetime.fromisoformat(str(stamp).replace("Z", "+00:00")).astimezone(zone).strftime("%H:%M:%S")
    except ValueError:
        return BLANK


def _short(text: str, limit: int = 80) -> str:
    lines = text.strip().splitlines()
    first = lines[0] if lines else ""
    return first if len(first) <= limit else first[:limit - 3] + "..."


def action_line(obj: dict, zone: tzinfo | None = None) -> str | None:
    """One thing the worker did, from one object of its trajectory. None for what is not shown."""
    message = obj.get("message")
    content = message.get("content") if isinstance(message, dict) else None
    if not isinstance(content, list) or not content or not isinstance(content[0], dict):
        return None
    block, at = content[0], _time(obj.get("timestamp"), zone) if obj.get("timestamp") else BLANK
    if obj.get("type") == "assistant" and block.get("type") == "tool_use" and isinstance(block.get("name"), str):
        given = block.get("input") if isinstance(block.get("input"), dict) else {}
        shown = next((given[key] for key in SHOWN if isinstance(given.get(key), str)), "")
        if shown.startswith(REPO):
            shown = shown[len(REPO):]
        return f"{at}    {block['name'].lower():<6} {_short(shown)}".rstrip()
    if obj.get("type") == "assistant" and block.get("type") == "text" and isinstance(block.get("text"), str):
        return f"{at}    says   {_short(block['text'])}"
    if obj.get("type") == "user" and block.get("type") == "tool_result" and block.get("is_error") is True:
        said = block.get("content")
        return f"{at}    failed {_short(said if isinstance(said, str) else '')}".rstrip()
    return None


def _where(body: dict) -> str:
    stage = body["stage"]
    return f"iteration {body['iteration']}  {stage}" if body.get("iteration") else stage


def _finished(body: dict) -> str:
    output = body.get("output") or {}
    text = f"{_where(body)}  {body['signal']}  {clock(body.get('duration_s') or 0)}"
    if output.get("turns") is not None:
        text += f"  {output['turns']} turns  ${body.get('cost_usd') or 0:.2f}"
    if body["stage"] == "collect" and output.get("pushed"):
        text += f"  {str(output.get('after'))[:7]}"
    if "verdicts" in output:
        met = sum(1 for each in output["verdicts"] if each.get("verdict") == "met")
        text += f"  {met} of {len(output['verdicts'])} met"
    if output.get("url"):
        text += f"  {output['url']}"
    return text


def event_line(event: Event, zone: tzinfo | None = None) -> str | None:
    """The line for a ledger event. None for one that is not shown."""
    body, at = event.body, _time(event.at, zone)
    if event.kind == "run_started":
        return f"{at}  run {'resumed' if body.get('resumed') else 'started'}: ticket {body.get('ticket')}, lane {body.get('lane')}"
    if event.kind == "stage_started":
        mode = f" ({body['mode']})" if body.get("mode") else ""
        return f"{at}  {_where(body)}{mode}  started"
    if event.kind == "sandbox_started":
        return f"{at}    sandbox {body.get('name')} ({body.get('role')})"
    if event.kind == "stage_finished":
        return f"{at}  {_finished(body)}"
    if event.kind == "fault":
        return f"{at}    fault in {body['stage']}: {body['kind']}: {body['detail']}; {body['response']}"
    if event.kind == "graph_result":
        return f"{at}  result: {body['result']}" + (f": {body['reason']}" if body.get("reason") else "")
    return None


class Follower:
    """Gives, each time it is asked, the lines that are new: stage lines, and the running worker's actions."""

    def __init__(self, ledger: Ledger, run_id: str, folder: Path, *, zone: tzinfo | None = None, after: int = 0) -> None:
        self._ledger, self._run_id, self._folder, self._zone = ledger, run_id, folder, zone
        self._after = after                   # the last event seen
        self._trajectory: Path | None = None  # the trajectory being followed
        self._offset = 0                      # how far into it
        self._partial = b""                   # a last line not yet finished
        self.done = False

    def _actions(self) -> list[str]:
        if self._trajectory is None:
            return []
        try:
            with open(self._trajectory, "rb") as file:
                file.seek(self._offset)
                data = file.read()
        except OSError:
            return []
        self._offset += len(data)
        *whole, self._partial = (self._partial + data).split(b"\n")
        found: list[str] = []
        for raw in whole:
            try:
                obj = json.loads(raw)
            except ValueError:
                continue
            line = action_line(obj, self._zone) if isinstance(obj, dict) else None
            if line is not None:
                found.append(line)
        return found

    def poll(self) -> list[str]:
        lines: list[str] = []
        for event in self._ledger.events(self._run_id, after=self._after):
            self._after = event.seq
            if event.kind in ("stage_finished", "stage_started", "graph_result"):
                lines += self._actions()      # what the worker did before this point comes first
            if event.kind == "stage_started":
                named = event.body.get("trajectory")
                self._trajectory, self._offset, self._partial = (self._folder / named if named else None), 0, b""
            if event.kind == "run_closed":
                self.done = True
            line = event_line(event, self._zone)
            if line is not None:
                lines.append(line)
        return lines + self._actions()


def follow(ledger: Ledger, run_id: str, folder: Path, write: Callable[[str], None], *,
           stop: Callable[[], bool] = lambda: False, pause: float = 0.5, sleep: Callable[[float], None] = time.sleep,
           zone: tzinfo | None = None, after: int = 0) -> None:
    """Write the run's lines as they come, until it closes or stop() says so."""
    follower = Follower(ledger, run_id, folder, zone=zone, after=after)
    while True:
        halt = stop()
        for line in follower.poll():
            write(line)
        if follower.done or halt:
            return
        sleep(pause)
```

- [ ] **Step 4: Run the tests**

Run: `uv run pytest engine -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "Watching a run: stage lines from the ledger, the worker's actions from its trajectory

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 17: The `airlock` command, the toy's lane and ticket, the contract

**Files:**
- Create: `engine/src/airlock_engine/cli.py`
- Create: `examples/toy/lanes.yaml`, `examples/toy/tickets/T-001.md`
- Modify: `docs/interfaces.md`, `README.md`
- Test: `engine/tests/test_cli.py`

**Interfaces:**
- Consumes: `checks.problems` (Task 7); `control.start`, `resume`, `home`, `is_locked`, `CannotStart`, `Busy` (Task 14); `report` (Task 15); `watch.follow` (Task 16).
- Produces: `airlock_engine.cli.main(argv: list[str] | None = None) -> int`, and `cli.SERVICES: Services | None` (tests put fakes there; `None` means the real sandboxes and forge).
- Commands: `airlock check [--lanes FILE]`, `airlock run [--lanes FILE] --lane NAME [TICKET] [--quiet]`, `airlock status [--lanes FILE] [RUN]`, `airlock watch [--lanes FILE] [RUN]`, `airlock report [--lanes FILE] RUN`, `airlock resume [--lanes FILE] RUN [--quiet]`, `airlock list [--lanes FILE]`. `--lanes` defaults to `lanes.yaml` in the current folder.
- Exit statuses: `run` and `resume`: 0 passed, 1 failed, 2 stopped or could not start. `check`: 0, or 2 with one problem per line on standard error. The others: 0, or 2 when there is no such run.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_cli.py`:

```python
import pytest

from airlock_engine import checks, cli, forge
from airlock_engine.context import Services
from conftest import LANES
from helpers import FakeSandboxes, commits

MET = {"AC-01": "met", "AC-02": "met"}
HALF = {"AC-01": "met", "AC-02": "not_met"}


@pytest.fixture
def box(tmp_path, monkeypatch):
    box = FakeSandboxes(tmp_path / "sandboxes")
    monkeypatch.setattr(cli, "SERVICES", Services(sandboxes=box, forge=forge.Local(sleep=lambda seconds: None)))
    return box


@pytest.fixture
def airlock(project, capsys):
    def call(command: str, *args: str) -> tuple[int, str, str]:
        code = cli.main([command, "--lanes", str(project / "lanes.yaml"), *args])
        captured = capsys.readouterr()
        return code, captured.out, captured.err
    return call


def test_check_says_nothing_is_wrong_or_lists_what_is(airlock, project):
    code, out, err = airlock("check")
    assert code == 0 and "nothing wrong" in out and err == ""
    (project / "lanes.yaml").write_text(LANES.replace("- {stage: prepare}", "- {stage: polish}"))
    code, out, err = airlock("check")
    assert code == 2 and out == "" and "unknown stage polish" in err


def test_run_shows_the_run_as_it_happens_and_exits_0_when_it_passes(airlock, box):
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    code, out, err = airlock("run", "--lane", "toy")
    lines = out.splitlines()
    assert code == 0 and lines[-1] == "T-001-1: passed"
    shown = [line.split("  ", 1)[1].strip() for line in lines[:-1]]
    assert shown[0] == "run started: ticket T-001, lane toy"
    assert "iteration 1  implement (fresh)  started" in shown and "bash   sh build.sh" in shown
    assert shown.index("bash   sh build.sh") < shown.index("iteration 1  collect  started")
    assert shown[-1] == "result: passed"


def test_quiet_prints_only_the_result(airlock, box):
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    assert airlock("run", "--lane", "toy", "--quiet") == (0, "T-001-1: passed\n", "")


def test_a_failed_run_exits_1_and_a_stopped_one_2(airlock, box):
    box.rounds += [commits("a.py"), commits("b.py", message="m-2"), commits("c.py", message="m-3")]
    box.cards += [HALF, HALF, HALF]
    assert airlock("run", "--lane", "toy", "--quiet") == (1, "T-001-1: failed: attempts_exhausted\n", "")
    box.rounds.append(commits("a.py"))
    box.cards.append({"AC-01": "met", "AC-02": "error"})
    assert airlock("run", "--lane", "toy", "T-001", "--quiet") == (2, "T-001-2: stopped: filter gave untestable\n", "")


def test_a_run_that_cannot_start_exits_2_and_says_why(airlock, box):
    code, out, err = airlock("run", "--lane", "other")
    assert (code, out) == (2, "") and "there is no lane other" in err


def test_the_reading_commands(airlock, box):
    code, out, err = airlock("status")
    assert code == 2 and "there are no runs yet" in err
    assert airlock("list")[1] == "toy\n  T-001  Write the thing  none\n"
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    airlock("run", "--lane", "toy", "--quiet")
    code, out, err = airlock("status")
    assert code == 0 and out.startswith("T-001-1  toy  passed\n")
    code, out, err = airlock("report", "T-001-1")
    assert code == 0 and "iteration 1" in out and "implement (fresh)" in out and out.count("$0.10") == 2
    assert "passed (T-001-1)" in airlock("list")[1]
    code, out, err = airlock("watch", "T-001-1")
    assert code == 0 and out.startswith("T-001-1  toy  passed\n") and "result: passed" in out
    code, out, err = airlock("report", "T-009-1")
    assert code == 2 and "there is no run T-009-1" in err


def test_resume_carries_on_a_run_that_was_cut_short(airlock, box):
    box.rounds.append(commits("thing.py"))
    box.cards += [RuntimeError("killed"), MET]
    with pytest.raises(RuntimeError):
        airlock("run", "--lane", "toy", "--quiet")
    assert airlock("status")[1].splitlines()[0] == "T-001-1  toy  interrupted"
    code, out, err = airlock("resume", "T-001-1")
    assert code == 0 and out.splitlines()[-1] == "T-001-1: passed"
    assert "implement (fresh)  started" not in out and "iteration 1  validate  started" in out   # only what is new
    assert airlock("resume", "T-001-1") [0] == 2


def test_the_toys_own_lane_file_is_sound():
    from pathlib import Path
    toy = Path(__file__).resolve().parents[2] / "examples" / "toy"
    found = checks.problems(toy / "lanes.yaml")
    # The credential file is the user's own and may not exist on this machine.
    assert all("credential file not found" in problem for problem in found), found
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_cli.py -q`
Expected: FAIL, `ImportError: cannot import name 'cli'`

- [ ] **Step 3: Write `cli.py`**

```python
"""The `airlock` command. See docs/interfaces.md."""
from __future__ import annotations

import argparse
import signal
import sys
import threading
from collections.abc import Callable
from pathlib import Path

from . import checks, control, lanes, report, watch
from .context import Services
from .ledger import Ledger, Run

SERVICES: Services | None = None   # tests put fakes here; None means the real sandboxes and forge
CODES = {"passed": 0, "failed": 1}  # anything else, stopped included, is 2


def _parser() -> argparse.ArgumentParser:
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--lanes", type=Path, default=Path("lanes.yaml"), help="the lane file (default: ./lanes.yaml)")
    parser = argparse.ArgumentParser(prog="airlock")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("check", parents=[common], help="check the lane file, its graphs and its tickets; start nothing")
    run = commands.add_parser("run", parents=[common], help="run the named ticket, or the next one")
    run.add_argument("--lane", required=True)
    run.add_argument("ticket", nargs="?")
    run.add_argument("--quiet", action="store_true", help="print only the result")
    for name, text in (("status", "where a run is"), ("watch", "follow a run as it happens")):
        commands.add_parser(name, parents=[common], help=f"{text}; the latest run if none is named").add_argument("run", nargs="?")
    commands.add_parser("report", parents=[common], help="time, tokens and cost per stage").add_argument("run")
    resume = commands.add_parser("resume", parents=[common], help="carry on a run that stopped or was cut short")
    resume.add_argument("run")
    resume.add_argument("--quiet", action="store_true", help="print only the result")
    commands.add_parser("list", parents=[common], help="each ticket and the state of its latest run")
    return parser


def _say(line: str) -> None:
    print(line, flush=True)


def _fail(*lines: str) -> int:
    for line in lines:
        print(line, file=sys.stderr)
    return 2


def _ledger(config: lanes.Config) -> Ledger | None:
    """The ledger, opened for reading only, or None when nothing has run yet."""
    path = control.home(config) / "ledger.db"
    return Ledger(path, readonly=True) if path.is_file() else None


def _live(config: lanes.Config, quiet: bool, after: int = 0) -> tuple[Callable[[str], None], Callable[[], None]]:
    """The same view `watch` gives, for a run this process is making. Returns (start it, finish it)."""
    stop = threading.Event()
    threads: list[threading.Thread] = []

    def begin(run_id: str) -> None:
        if quiet:
            return
        folder = control.home(config) / "runs" / run_id
        thread = threading.Thread(target=watch.follow, args=(_ledger(config), run_id, folder, _say),
                                  kwargs={"stop": stop.is_set, "after": after}, daemon=True)
        thread.start()
        threads.append(thread)

    def finish() -> None:
        stop.set()
        for thread in threads:
            thread.join(10)

    return begin, finish


def _ended(run_id: str, result: str, reason: str) -> int:
    _say(f"{run_id}: {result}" + (f": {reason}" if reason else ""))
    return CODES.get(result, 2)


def _terminate(signum: int, frame: object) -> None:
    """Turn SIGTERM into an exit, so that the worker sandbox is closed on the way out."""
    raise SystemExit(128 + signum)


def main(argv: list[str] | None = None) -> int:
    previous = signal.signal(signal.SIGTERM, _terminate)
    try:
        return _main(argv)
    finally:
        signal.signal(signal.SIGTERM, previous)


def _main(argv: list[str] | None) -> int:
    args = _parser().parse_args(argv)
    if args.command == "check":
        if found := checks.problems(args.lanes):
            return _fail(*found)
        _say(f"{args.lanes}: nothing wrong")
        return 0
    try:
        config = lanes.load(args.lanes)
    except lanes.LaneError as exc:
        return _fail(*exc.problems)
    if args.command == "run":
        begin, finish = _live(config, args.quiet)
        try:
            run_id, result, reason = control.start(args.lanes, args.lane, args.ticket, services=SERVICES, on_run=begin)
        except control.CannotStart as exc:
            return _fail(*exc.problems)
        finally:
            finish()
        return _ended(run_id, result, reason)
    ledger = _ledger(config)
    if args.command == "resume":
        seen = len(ledger.events(args.run)) if ledger is not None else 0
        begin, finish = _live(config, args.quiet, after=seen)
        if seen:
            begin(args.run)
        try:
            result, reason = control.resume(args.lanes, args.run, services=SERVICES)
        except control.CannotStart as exc:
            return _fail(*exc.problems)
        except control.Busy as exc:
            return _fail(str(exc))
        finally:
            finish()
        return _ended(args.run, result, reason)
    if args.command == "list":
        print(report.list_text(config, ledger), end="")
        return 0
    run = _find(ledger, args.run)
    if run is None:
        return _fail(f"there is no run {args.run}" if args.run else "there are no runs yet")
    folder = control.home(config) / "runs" / run.run_id
    running = control.is_locked(folder)
    if args.command == "report":
        print(report.report_text(run, ledger.events(run.run_id), running=running), end="")
        return 0
    print(report.status_text(run, ledger.events(run.run_id), running=running), end="", flush=True)
    if args.command == "watch":
        try:
            # With no runner working on it, show what there is and leave.
            watch.follow(ledger, run.run_id, folder, _say, stop=lambda: not control.is_locked(folder))
        except KeyboardInterrupt:
            pass
    return 0


def _find(ledger: Ledger | None, wanted: str | None) -> Run | None:
    """The named run, or the latest one."""
    if ledger is None:
        return None
    if wanted:
        return ledger.run(wanted)
    runs = ledger.runs()
    return runs[-1] if runs else None


if __name__ == "__main__":
    raise SystemExit(main())
```

- [ ] **Step 4: Write the toy's lane file and ticket**

`examples/toy/lanes.yaml`:

```yaml
# The toy project's lane. Run from the repo root:
#   uv run airlock check --lanes examples/toy/lanes.yaml
#   uv run airlock run   --lanes examples/toy/lanes.yaml --lane toy
version: 1
lanes:
  toy:
    repo:       {forge: github, name: floyda/airlock-toy, base: main}
    commit:     {name: airlock worker, email: 2824846+floyda@users.noreply.github.com}
    spec:       spec                     # folder in the repo, handed to the worker
    holdouts:   holdouts                 # on the host only
    build:      {command: "sh build.sh", built_dir: out}
    tickets:    tickets
    credential: {kind: subscription, file: ~/.config/airlock/claude-token}
    budgets:    {iterations: 4, ticket_usd: 2.00, stage_minutes: 30}
    graph:      default
graphs:
  default:
    - {stage: intake, stop_on: [refused]}
    - {stage: prepare}
    - loop: build
      max: iterations
      body:
        - {stage: implement, model: claude-sonnet-5-5, max_turns: 60,
           session: continue, fresh_after: 2}
        - {stage: collect,  repeat_on: [no_commit]}
        - {stage: validate, repeat_on: [build_failed]}
        - {stage: filter,   stop_on: [untestable]}
      until: {filter: passed}
    - choice: build
      converged: [{stage: deliver}]
      exhausted: [{fail: attempts_exhausted}]
```

`examples/toy/tickets/T-001.md`:

```markdown
---
id: T-001
title: Write convert
gate: [AC-01, AC-02, AC-03, AC-04, AC-05, AC-06]
---
Write the `convert` program described in `spec/SPEC.md`.

## Constraints

- Follow the build rules in `README.md`: Python 3, standard library only, and `sh build.sh` leaves the executable `out/bin/convert`.
- Do not change `spec/SPEC.md`.
```

- [ ] **Step 5: Run the tests**

Run: `uv run pytest -q`
Expected: PASS, the whole suite

Run: `uv run airlock check --lanes examples/toy/lanes.yaml`
Expected: `examples/toy/lanes.yaml: nothing wrong` (on a machine with `~/.config/airlock/claude-token`)

- [ ] **Step 6: Write the engine's part of the contract**

Append to `docs/interfaces.md`:

````markdown
## The engine

```
airlock check   [--lanes FILE]
airlock run     [--lanes FILE] --lane NAME [TICKET] [--quiet]
airlock status  [--lanes FILE] [RUN]
airlock watch   [--lanes FILE] [RUN]
airlock report  [--lanes FILE] RUN
airlock resume  [--lanes FILE] RUN [--quiet]
airlock list    [--lanes FILE]
```

`--lanes` defaults to `lanes.yaml` in the current folder. `run` and `resume` exit 0 when the run passed, 1 when it failed, 2 when it stopped for a person or could not start. Run files live beside the lane file in `.airlock/`: `ledger.db`, and `runs/<run id>/` with the host's clone, each worker stage's `trajectory-<seq>.jsonl`, and a `stage-<seq>/` folder for each stage's other files (the worker's closing summary, the copied-out repo, the scorecard and build log). Scorecards never leave the host.

### A lane file

```yaml
version: 1
lanes:
  NAME:
    repo:       {forge: github, name: owner/repo, base: main}   # forge: github, or local (name: path of a bare repo)
    commit:     {name: ..., email: ...}      # the identity the worker commits with
    spec:       spec                         # folder in the repo, handed to the worker
    holdouts:   holdouts                     # the hidden-tests folder, on the host only
    build:      {command: "sh build.sh", built_dir: out}
    tickets:    tickets
    credential: {kind: subscription, file: ~/.config/airlock/claude-token}   # or kind: api_key; leave out for no model
    budgets:    {iterations: 4, ticket_usd: 2.00, stage_minutes: 30}
    graph:      default
graphs:
  default: [...]
```

Paths are relative to the file. The credential file holds the secret and is read only when a worker sandbox is started; its contents go to an OpenShell provider and nowhere else.

### A ticket

A Markdown file in the lane's tickets folder: a header between two lines of `---` with `id`, `title` and `gate` (the criteria it must meet), then a body that is given to the worker as written. The next ticket is the first file, in name order, with no run in the ledger. A run id is the ticket id and a counter (`T-001-1`); its branch is `ticket/<run id>`.

### A graph

A list of these parts:

- `{stage: NAME, ...settings, repeat_on: [...], stop_on: [...]}`. A signal in `stop_on` ends the run as stopped. In a loop, a signal in `repeat_on` ends the iteration there.
- `{loop: NAME, max: N or a budget's name, body: [stages], until: {STAGE: SIGNAL}}`. It ends `converged` or `exhausted`.
- `{choice: LOOP, converged: [...], exhausted: [...]}`.
- `{fail: REASON}` ends the run as failed.

| Stage | Signals (the first continues) | Settings |
|---|---|---|
| `intake` | `accepted`, `refused` | |
| `prepare` | `ready` | |
| `implement` | `done`, `timeout` (both continue) | `model`, `max_turns`, `session` (`continue` or `fresh`), `fresh_after`, `program` |
| `collect` | `new_commit`, `no_commit` | |
| `validate` | `scored`, `build_failed` | |
| `filter` | `passed`, `not_passed`, `untestable` | |
| `deliver` | `delivered` | |

`program` is the worker's command, by default `["claude"]`. Anything put there is run in the worker sandbox with Claude Code's arguments and must print what Claude Code prints in streaming JSON mode.

### What may cross to a worker

The ticket's body and the spec folder; each gate criterion's id with `met` or `not met`; "no new commit was found"; "the build failed" with the last 100 lines of the build log. Nothing else. `airlock_engine/crossing.py` is the only module that builds text for a worker.

### The ledger

`ledger.db` is SQLite with two tables, `runs(run_id, ticket, lane, graph_hash, created_at)` and `events(run_id, seq, at, kind, body)`. Events are only ever added; `body` is JSON.

| Event | Body |
|---|---|
| `run_started` | `ticket`, `lane`, `graph_hash`, `budgets`, `resumed` |
| `stage_started` | `stage`, `iteration` (0 outside a loop); for a worker: `mode` (`fresh` or `resumed`), `prompt_hash`, `trajectory` (a file name in the run's folder) |
| `sandbox_started` | `name`, `role` (`worker`, `build` or `test`) |
| `model_call` | `stage`, `iteration`, `session`, `message`, `model`, `input`, `cache_read`, `cache_write`, `cache_write_1h` (tokens) |
| `stage_finished` | `stage`, `iteration`, `signal`, `output`, `duration_s`, `cost_usd` |
| `fault` | `stage`, `iteration`, `kind`, `detail`, `response` (`retry`, `fresh_worker`, `stop` or `fail`) |
| `graph_result` | `result` (`passed`, `failed`, `stopped`), `reason`, `stopped_at` |
| `run_closed` | `sandboxes_deleted` |

A stage's output tokens are in its `output.output_tokens`, from Claude Code's closing line; the count on each model call in the stream is an early one. `status`, `report`, `watch` and `list` open the ledger for reading only.

A resumed worker stage is called **cold** in the report when its first model call read less than half of its input from the cache.
````

In `README.md`, replace the list and the last line with:

```markdown
- `harness/`: runs a project's hidden tests against a build and writes a scorecard.
- `images/`: the sandbox image, the worker and validator policies, and the launcher.
- `engine/`: takes a ticket through a worker, validation and repair to a pull request; the `airlock` command.
- `examples/toy/`: a toy project that exercises all three.
- `docs/interfaces.md`: the file formats and command lines.

Run the tests with `uv run pytest`. Tests that need OpenShell: `uv run pytest -m sandbox`. Tests that spend money or touch GitHub: `uv run pytest -m real`, only when you mean to.
```

- [ ] **Step 7: Commit**

```bash
uv run python tools/check_generic.py
git add engine examples/toy/lanes.yaml examples/toy/tickets docs/interfaces.md README.md
git commit -m "The airlock command, the toy's lane and ticket, the engine's contract

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 18: The whole loop through real sandboxes, with a scripted worker

A plain program stands in for Claude Code: wrong on its first round, right on its second. It drives the real engine, real sandboxes, the toy's real hidden tests and a local bare repo, with no model and no cost. This proves done-when 2 and 3.

**Files:**
- Create: `engine/tests/scripted/worker.py`
- Test: `engine/tests/test_sandbox_engine.py`

**Interfaces:**
- Consumes: everything. `control.start`, `control.resume`, `cli.main` (as `python -m airlock_engine.cli`), `summarise`, `report.report_text`, `watch.Follower`, `openshell.names`, `openshell.exec`.
- Nothing under `examples/toy/holdouts/` is copied anywhere by these tests: the lane names that folder, and only `validate` reads it. The scripted worker's right answer is `examples/toy/product/src/convert.py`; its wrong answer is written out in `worker.py`.

- [ ] **Step 1: Write the scripted worker**

`engine/tests/scripted/worker.py`:

```python
#!/usr/bin/env python3
"""Stands in for Claude Code in tests. Wrong on its first round, right on its second.

It takes Claude Code's arguments and prints what Claude Code prints in streaming JSON mode.
It tells its rounds apart by the repo's own history, so a fresh sandbox carries on where the last left off.
`--slow N` makes it wait N seconds before it works, so that a test can interrupt it.
"""
import json
import shutil
import subprocess
import sys
import time
import uuid
from pathlib import Path

WRONG = "#!/usr/bin/env python3\nimport sys\nsys.exit(1)\n"


def say(obj: dict) -> None:
    print(json.dumps(obj), flush=True)


def main() -> int:
    args = sys.argv[1:]
    session = args[args.index("--resume") + 1] if "--resume" in args else str(uuid.uuid4())
    resumed = "--resume" in args
    say({"type": "system", "subtype": "init", "session_id": session})
    if "--slow" in args:
        time.sleep(int(args[args.index("--slow") + 1]))
    history = subprocess.run(["git", "log", "--format=%s"], capture_output=True, text=True, check=True).stdout
    first = "scripted round 1" not in history
    target = Path("src/convert.py")
    if first:
        target.write_text(WRONG)
    else:
        shutil.copy(".scripted/right.py", target)
    say({"type": "assistant", "session_id": session, "message": {
        "id": f"msg_{uuid.uuid4().hex[:12]}", "model": "scripted",
        "content": [{"type": "tool_use", "id": "t1", "name": "Write", "input": {"file_path": "/sandbox/repo/src/convert.py"}}],
        "usage": {"input_tokens": 10, "cache_read_input_tokens": 1900 if resumed else 0,
                  "cache_creation_input_tokens": 100 if resumed else 2000,
                  "cache_creation": {"ephemeral_1h_input_tokens": 100 if resumed else 2000}, "output_tokens": 5}}})
    subprocess.run(["git", "add", "-A"], check=True)
    subprocess.run(["git", "commit", "-q", "-m", f"scripted round {1 if first else 2}"], check=True)
    say({"type": "result", "subtype": "success", "is_error": False, "api_error_status": None, "session_id": session,
         "num_turns": 2, "total_cost_usd": 0.02 if resumed else 0.01,
         "result": "Scripted: wrote the wrong program." if first else "Scripted: wrote the right program.",
         "usage": {"output_tokens": 5}})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

- [ ] **Step 2: Write the tests**

`engine/tests/test_sandbox_engine.py`:

```python
"""Done-when 2 and 3: the whole loop through real sandboxes, with a scripted worker and no model."""
import json
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

import pytest

from airlock_sandbox import openshell

from airlock_engine import control, report, watch
from airlock_engine.ledger import Ledger
from airlock_engine.summary import summarise

pytestmark = pytest.mark.sandbox

TOY = Path(__file__).resolve().parents[2] / "examples" / "toy"
SCRIPTED = Path(__file__).parent / "scripted" / "worker.py"

LANES = """\
version: 1
lanes:
  toy:
    repo:       {{forge: local, name: origin.git, base: main}}
    commit:     {{name: airlock worker, email: worker@example.invalid}}
    spec:       spec
    holdouts:   {holdouts}
    build:      {{command: "sh build.sh", built_dir: out}}
    tickets:    tickets
    budgets:    {{iterations: 3, ticket_usd: 2.00, stage_minutes: 10}}
    graph:      default
graphs:
  default:
    - {{stage: intake, stop_on: [refused]}}
    - {{stage: prepare}}
    - loop: build
      max: iterations
      body:
        - {{stage: implement, program: {program}, session: continue}}
        - {{stage: collect,  repeat_on: [no_commit]}}
        - {{stage: validate, repeat_on: [build_failed]}}
        - {{stage: filter,   stop_on: [untestable]}}
      until: {{filter: passed}}
    - choice: build
      converged: [{{stage: deliver}}]
      exhausted: [{{fail: attempts_exhausted}}]
"""


def git(cwd: Path, *args: str) -> str:
    return subprocess.run(["git", "-C", str(cwd), *args], check=True, capture_output=True, text=True).stdout.strip()


def scripted_project(tmp_path: Path, *, slow: int = 0) -> Path:
    """A project whose repo carries the scripted worker, and whose lane runs it in place of Claude Code."""
    root, seed = tmp_path / "project", tmp_path / "seed"
    (root / "tickets").mkdir(parents=True)
    (seed / "src").mkdir(parents=True)
    (seed / ".scripted").mkdir()
    shutil.copy(TOY / "product" / "build.sh", seed / "build.sh")
    shutil.copytree(TOY / "spec", seed / "spec")
    (seed / "src" / "convert.py").write_text("# to be written\n")
    shutil.copy(SCRIPTED, seed / ".scripted" / "worker.py")
    shutil.copy(TOY / "product" / "src" / "convert.py", seed / ".scripted" / "right.py")
    for args in (["init", "-q", "-b", "main"], ["config", "user.email", "seed@example.invalid"],
                 ["config", "user.name", "seed"], ["add", "-A"], ["commit", "-q", "-m", "skeleton"]):
        git(seed, *args)
    subprocess.run(["git", "clone", "-q", "--bare", str(seed), str(root / "origin.git")], check=True)
    program = ["python3", "/sandbox/repo/.scripted/worker.py"] + (["--slow", str(slow)] if slow else [])
    (root / "lanes.yaml").write_text(LANES.format(holdouts=TOY / "holdouts", program=json.dumps(program)))
    (root / "tickets" / "T-001.md").write_text(
        "---\nid: T-001\ntitle: Write convert\ngate: [AC-01, AC-02, AC-03, AC-04, AC-05, AC-06]\n---\n"
        "Write the `convert` program described in `spec/SPEC.md`.\n")
    return root


def events(project: Path, run_id: str = "T-001-1"):
    return Ledger(project / ".airlock" / "ledger.db", readonly=True).events(run_id)


def wait_for(found, seconds: int = 300):
    """Poll until found() gives something true, and return it."""
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        try:
            if got := found():
                return got
        except Exception:
            pass
        time.sleep(1)
    raise AssertionError("waited too long")


def worker_at_work(project: Path) -> str:
    """Wait until a worker has printed its first line; return its sandbox's name."""
    def look():
        log = events(project)
        started = [e for e in log if e.kind == "stage_started" and e.body.get("trajectory")]
        names = [e.body["name"] for e in log if e.kind == "sandbox_started" and e.body["role"] == "worker"]
        file = project / ".airlock" / "runs" / "T-001-1" / started[-1].body["trajectory"]
        return names[-1] if names and file.read_text().strip() else None
    return wait_for(look)


def leftovers() -> set[str]:
    return {name for name in openshell.names() if name.startswith("airlock-")}


def pull_requests(project: Path) -> list[dict]:
    return json.loads((project / "origin.git" / "airlock-pull-requests.json").read_text())


def test_a_wrong_first_attempt_is_repaired_on_the_second_iteration(tmp_path):
    project = scripted_project(tmp_path)
    assert control.start(project / "lanes.yaml", "toy") == ("T-001-1", "passed", "")
    log = events(project)
    summary = summarise(log)
    folder = project / ".airlock" / "runs" / "T-001-1"
    workers = [row for row in summary.rows if row.stage == "implement"]
    assert summary.iterations == 2 and [row.mode for row in workers] == ["fresh", "resumed"]
    assert [row.signal for row in summary.rows if row.stage == "filter"] == ["not_passed", "passed"]
    assert all((folder / row.trajectory).read_text().count("\n") == 3 for row in workers)
    assert [round(row.cost_usd, 2) for row in workers] == [0.01, 0.01] and workers[1].cold is False
    assert git(project / "origin.git", "log", "--format=%s", "ticket/T-001-1").splitlines() == [
        "scripted round 2", "scripted round 1", "skeleton"]
    (made,) = pull_requests(project)
    assert made["title"] == "T-001: Write convert" and "| AC-06 | met |" in made["body"]
    assert "Scripted: wrote the right program." in made["body"]
    told = [e for e in log if e.kind == "sandbox_started"]
    assert [e.body["role"] for e in told] == ["worker", "build", "test", "build", "test"]
    text = report.report_text(Ledger(project / ".airlock" / "ledger.db", readonly=True).run("T-001-1"), log)
    assert "iteration 2" in text and "implement (resumed)" in text and "Cache written with a one-hour life." in text
    shown = watch.Follower(Ledger(project / ".airlock" / "ledger.db", readonly=True), "T-001-1", folder).poll()
    assert sum("write  src/convert.py" in line for line in shown) == 2 and shown[-1].endswith("result: passed")
    assert leftovers() == set()


def test_a_worker_sandbox_that_dies_mid_stage_is_replaced_by_a_fresh_one(tmp_path):
    project = scripted_project(tmp_path, slow=30)
    outcome: dict = {}
    thread = threading.Thread(target=lambda: outcome.update(result=control.start(project / "lanes.yaml", "toy")))
    thread.start()
    name = worker_at_work(project)
    openshell.exec(name, ["pkill", "-x", "tail"])      # the sandbox's main process: the sandbox goes to Error
    thread.join(1500)
    assert outcome.get("result") == ("T-001-1", "passed", "")
    log = events(project)
    faults = [e.body for e in log if e.kind == "fault"]
    assert len(faults) == 1 and faults[0]["response"] == "fresh_worker" and faults[0]["kind"] in ("worker_lost", "worker_crashed")
    workers = [e.body["name"] for e in log if e.kind == "sandbox_started" and e.body["role"] == "worker"]
    assert len(workers) == 2 and workers[0] == name
    assert leftovers() == set()


def test_an_engine_killed_mid_stage_finishes_after_resume(tmp_path):
    project = scripted_project(tmp_path, slow=30)
    airlock = [sys.executable, "-m", "airlock_engine.cli"]
    proc = subprocess.Popen([*airlock, "run", "--lanes", str(project / "lanes.yaml"), "--lane", "toy", "--quiet"])
    try:
        name = worker_at_work(project)
    finally:
        proc.kill()
        proc.wait()
    assert name in openshell.names()                    # the kill left the sandbox behind
    done = subprocess.run([*airlock, "resume", "--lanes", str(project / "lanes.yaml"), "T-001-1", "--quiet"],
                          capture_output=True, text=True, timeout=1500)
    assert done.returncode == 0 and done.stdout == "T-001-1: passed\n", done.stderr
    log = events(project)
    assert [e.body["resumed"] for e in log if e.kind == "run_started"] == [False, True]
    assert summarise(log).result == "passed" and len(pull_requests(project)) == 1
    assert leftovers() == set()
```

- [ ] **Step 3: Run them**

Run: `uv run pytest -m sandbox engine/tests/test_sandbox_engine.py -q`
Expected: PASS, 3 tests, in roughly ten minutes. Nothing here can be seen to fail first; these tests are the proof of the parts built in Tasks 1 to 17. If one fails:

- A criterion comes back `error`, not `not_met`, for the wrong program (the run ends `stopped: filter gave untestable`): the wrong program is tripping the harness's own fault path. Change `WRONG` to a program that runs and prints a wrong answer (`print("0.00")`), and do not touch the hidden tests.
- The dead-sandbox test waits ten minutes before going on: `openshell sandbox exec` did not end when the sandbox died, so the stage ran to its time limit first. That is still correct. Record the timing in `docs/openshell-notes.md`.
- Any other failure is a fault in the engine: use superpowers:systematic-debugging, find the cause, and add a unit test that fails for that cause before fixing it.

- [ ] **Step 4: Run every suite**

```bash
uv run pytest -q
uv run pytest -m sandbox -q
openshell sandbox list
```

Expected: both PASS; `No sandboxes found.`

- [ ] **Step 5: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "The whole loop through real sandboxes with a scripted worker: repair, a lost worker, resume

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 19: A real ticket, on the subscription and then on an API key

This task spends money (well under a dollar a run on the toy), pushes to GitHub and opens pull requests. Each step that does so names Andy; do not run those steps without him.

**Files:**
- Create: `engine/tests/test_real_toy.py`
- Modify: `examples/toy/lanes.yaml` (a second lane, once the key file exists)
- Modify: `docs/openshell-notes.md`

- [ ] **Step 1: Reset the toy repo (Andy confirms first)**

`floyda/airlock-toy` still holds the hand run's pull request and branches. With Andy's go-ahead:

```bash
gh pr close 1 --repo floyda/airlock-toy --delete-branch --comment "Hand-run spike; superseded by the engine."
gh api -X DELETE repos/floyda/airlock-toy/git/refs/heads/ticket/T-001-b
gh api repos/floyda/airlock-toy/branches --jq '.[].name'
gh api repos/floyda/airlock-toy/commits/main --jq '.sha'
```

Expected: the only branch is `main`, at `f838dbe…`.

- [ ] **Step 2: Write the real test, for later use**

`engine/tests/test_real_toy.py`:

```python
"""The toy ticket with a real worker, against the real GitHub repo. Spends money and opens a pull request."""
from pathlib import Path

import pytest

from airlock_engine import control
from airlock_engine.ledger import Ledger
from airlock_engine.summary import summarise

pytestmark = pytest.mark.real

TOY = Path(__file__).resolve().parents[2] / "examples" / "toy"


def test_the_toy_ticket_goes_to_a_passed_gate_and_an_open_pull_request():
    run_id, result, reason = control.start(TOY / "lanes.yaml", "toy", "T-001")
    assert (result, reason) == ("passed", "")
    log = Ledger(TOY / ".airlock" / "ledger.db", readonly=True).events(run_id)
    delivered = [e.body["output"] for e in log if e.kind == "stage_finished" and e.body["stage"] == "deliver"]
    assert delivered[0]["url"].startswith("https://github.com/floyda/airlock-toy/pull/")
    assert 0 < summarise(log).cost_usd < 2.0
```

- [ ] **Step 3: The first real run (with Andy; done-when 1, 4 and 6)**

In one terminal:

```bash
uv run airlock check --lanes examples/toy/lanes.yaml
uv run airlock run --lanes examples/toy/lanes.yaml --lane toy
```

In a second terminal, once the first prints `run started`:

```bash
uv run airlock watch --lanes examples/toy/lanes.yaml
```

Expected: `check` prints `nothing wrong`. `run` prints stage lines and the worker's tool calls as they happen, then `T-001-1: passed`, and exits 0. `watch` prints the same lines from the start and ends when the run closes. If the run ends any other way, stop: read `airlock status` and `airlock report`, and treat it as a finding to debug, not something to retry until it passes.

Then:

```bash
uv run airlock report --lanes examples/toy/lanes.yaml T-001-1
uv run airlock list --lanes examples/toy/lanes.yaml
gh pr list --repo floyda/airlock-toy
ls examples/toy/.airlock/runs/T-001-1/
openshell sandbox list
```

Expected: the report has a row for every stage with time, turns, tokens and cost on the `implement` row and a total; `list` shows `T-001  Write convert  passed (T-001-1)`; one open pull request titled `T-001: Write convert` from `ticket/T-001-1`; the run's folder holds `trajectory-5.jsonl`; no sandboxes. Save the report's text for Task 20.

- [ ] **Step 4: See a cold cache flagged (done-when 4)**

A toy ticket usually passes first time, so no stage is resumed and nothing can be cold. To see the flag on real figures, run the ticket again on a lane whose first round cannot pass, and wait between rounds. Add to `examples/toy/lanes.yaml`, under `lanes:`, a lane `toy-cold` that is a copy of `toy`, and give Andy the choice of how long to wait: the subscription writes the cache with a one-hour life (see the checks spike), so a truly cold round needs a wait of over an hour between rounds.

This needs a decision from Andy, because it costs an hour or a change to the product: **ask him** whether to (a) accept the flag as proven by the unit tests and the scripted run, where a resumed stage is correctly reported warm, or (b) arrange a real cold round by pausing a run for over an hour. Do not build a way to pause a run for this. Record his answer in the task's ledger line. Remove `toy-cold` again if it was added and not used.

- [ ] **Step 5: A run on an API key (with Andy; done-when 5)**

Andy saves a Console API key himself:

```bash
mkdir -p ~/.config/airlock && chmod 700 ~/.config/airlock
# Andy pastes the key into this file with an editor, then:
chmod 600 ~/.config/airlock/api-key
```

Never print, log or commit the file. Add to `examples/toy/lanes.yaml`, under `lanes:`:

```yaml
  toy-key:
    repo:       {forge: github, name: floyda/airlock-toy, base: main}
    commit:     {name: airlock worker, email: 2824846+floyda@users.noreply.github.com}
    spec:       spec
    holdouts:   holdouts
    build:      {command: "sh build.sh", built_dir: out}
    tickets:    tickets
    credential: {kind: api_key, file: ~/.config/airlock/api-key}
    budgets:    {iterations: 2, ticket_usd: 1.00, stage_minutes: 30}
    graph:      default
```

Change the test in `engine/tests/test_cli.py` named `test_the_toys_own_lane_file_is_sound` only if it fails; it already allows a missing credential file.

```bash
uv run airlock check --lanes examples/toy/lanes.yaml
uv run airlock run --lanes examples/toy/lanes.yaml --lane toy-key T-001
uv run airlock report --lanes examples/toy/lanes.yaml T-001-2
openshell provider list
```

Expected: `T-001-2: passed`, a second pull request from `ticket/T-001-2`, a report with dollar figures, and the providers `airlock-model` and `airlock-model-key`. Note in the report which life the cache was written with; it may differ from the subscription's.

If the run stops with `login_rejected` or the worker cannot reach the model: the design says the API key is then out of this piece, and done-when 5 with it, and that Andy decides. Stop, show him `airlock status` and the trajectory's last lines, and ask. Do not try other header styles on his key without asking.

- [ ] **Step 6: Write down what the key run showed**

In `docs/openshell-notes.md`, replace the last sentence of the section "A second provider, for an API key" ("A real request through it is checked in piece 3's last task, when a key file exists.") with what happened: that a real run passed through it on the date, the cache life the report showed, and the run's cost; or, if it did not work, exactly what was seen.

- [ ] **Step 7: Commit**

```bash
uv run python tools/check_generic.py
git status --short        # nothing under .airlock/, no key, no token
git add engine/tests/test_real_toy.py examples/toy/lanes.yaml docs/openshell-notes.md
git commit -m "A real toy ticket through the engine, on the subscription and on an API key

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 20: Review, findings, and stop

**Files:**
- Create (planning repo): `docs/spikes/<date>-piece3-engine-proof.md`
- Modify (planning repo): `docs/ROADMAP.md`

- [ ] **Step 1: Run everything once more**

```bash
uv run pytest -q
uv run pytest -m sandbox -q
uv run python tools/check_generic.py
openshell sandbox list
```

Expected: all pass; no sandboxes.

- [ ] **Step 2: The whole-branch review**

Follow the executing skill's final review: a fresh reviewer on the most capable model reads the whole branch against the design and this plan's Review Focus. Give it also these, which no test fully covers:

- Can anything other than the four things in `crossing.py` reach a worker? Follow every argument of `worker.command` and every file `implement` puts in the sandbox.
- Can a credential reach the ledger, a trajectory, a prompt, a log line or an error message? Follow `sandboxes.Real.open_worker` and every `Fault` detail.
- Does any viewer write? `status`, `report`, `watch`, `list`.
- Is every sandbox deleted on every path, including `KeyboardInterrupt` and `SIGTERM` during `implement` and `validate`?
- Does the host ever push to the base branch, force a push, or merge?

Fix what it finds as the skill says: a failing test first for each.

- [ ] **Step 3: Write the findings**

In the planning repo, `docs/spikes/<date>-piece3-engine-proof.md`, in the style of `docs/spikes/2026-12-04-piece2-sandbox-test.md`: one table with the six done-when items and the evidence for each (the test's name, or the run id and what it showed); the real runs' reports as printed; what each run cost; every ruling made while building; what the review found and what was fixed; and two lists, "for piece 4 (hardening)" and "left for later". Carry over the items already known: the harness source is readable in the worker sandbox; a program the harness kills in a sandbox can leave children running until the sandbox is deleted; a timed-out worker stage's cost is reported in the next stage; the forge adapter treats every failure that is not a rejected login as "unreachable".

- [ ] **Step 4: Update the roadmap**

In the planning repo's `docs/ROADMAP.md`: set piece 3's status to done with the date; add any decision made while building to "Decisions made"; move anything now verified out of "Not yet verified". Commit both files there with the same trailer lines the planning repo's other commits carry, and push.

- [ ] **Step 5: Merge, with Andy's go-ahead**

Show Andy the findings. When he agrees:

```bash
cd <workspace>/airlock
git merge --no-ff piece3-engine -m "Piece 3: the engine

Co-Authored-By: Claude <noreply@anthropic.com>"
uv run pytest -q
git push origin main
git worktree remove ../airlock-wt/piece3
git branch -d piece3-engine track/graph track/worker track/forge
```

- [ ] **Step 6: Stop**

Piece 4 is not started. Ask Andy what he wants to do with the open pull requests on `floyda/airlock-toy`, and whether the provider `airlock-model-key` should keep his key or be deleted (`openshell provider delete airlock-model-key`).
