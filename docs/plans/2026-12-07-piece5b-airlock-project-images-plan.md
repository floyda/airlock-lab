# Piece 5b: airlock for real projects (images, package hosts, the contract, joint lanes) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Change airlock so that a project defines its own dev and run images, pulls dependencies from named package hosts, is told what it must provide, and can be tested together with another project by a lane that has no worker.

**Architecture:** Seven generic changes to the `airlock` repo, each behind the lane file: a new harness match, two lane settings (`images`, `packages`), image layers built by the host from the base branch, a project contract that feeds a document, the worker's brief and `airlock check`, a fuller pull request, a merge guard, and a joint lane that builds several repos and tests them in one sealed sandbox. Nothing here names a language.

**Tech Stack:** Python 3.14, `uv`, pytest, pydantic, Docker, OpenShell 0.1.11, `gh`.

**Spec:** `docs/specs/2026-12-07-piece5-licence-demo-design.md` (planning repo), section "Changes to airlock". This plan covers step 2 of its "Order of work". Step 1 (closing piece 5a) is already planned in `docs/plans/2026-12-06-piece5a-holdouts-plan.md`, Task 16. Steps 3 to 6 (the `system/` suite, the product repos, the tickets, the findings) get their own plan, written once this one is merged, because their commands depend on what is built here.

All paths below are inside `<workspace>/airlock` unless they start with `docs/specs` or `docs/plans`.

## Global Constraints

- Work on a branch `piece5b-project-images` in a git worktree of `airlock`. Merge to `main` and push only with Andy's go-ahead.
- `uv run python tools/check_generic.py` prints `check_generic: clean` before every commit. Nothing in `airlock` names the demo product.
- Nothing added to `airlock` names a programming language, a package manager or a toolchain in the contract module, the `init` templates or the worker prompts. Task 6 adds the check.
- The default suite is run split by package, in the foreground: `uv run pytest -q harness images tools`, then `uv run pytest -q engine`.
- Tests marked `sandbox`, `meter` or `real` are run only where a task says so. Every sandbox a test creates is deleted; `openshell sandbox list` says `No sandboxes found.` afterwards.
- No real model is asked to attack, audit, escape or probe anything. Attacks are scripted.
- Never read `~/.config/airlock/`. Never print, log or commit a credential. Never create, update or delete a gateway provider except through the engine's own run path.
- Never change `/opt/homebrew/var/openshell/gateway.toml`, restart the gateway or the meter, or change the meter's daily limit. Those are Andy's.
- Commits use `user.email` `2824846+floyda@users.noreply.github.com` and end with the two trailer lines the session gives.
- Match the surrounding code: one-line module docstrings, comments that say why, plain test names that read as sentences, every test name unique across the repo (`tools/test_unique_test_names.py`).
- A harness change makes the base image stale. Rebuild it with `uv run airlock-sandbox build-image` before any `sandbox` test (Task 1 changes the harness).

## Measured before this plan was written (7 December 2026, real gateway, no model)

These were probed in throwaway sandboxes, all deleted. The tasks rely on them.

| Question | Answer |
|---|---|
| How is a host opened in a policy file? | `network_policies: {NAME: {name: NAME, endpoints: [...], binaries: [{path: ...}]}}`. `openshell policy lint FILE` checks the shape offline. |
| Is a rule with no `binaries` open to every program? | No. It is open to none: `uv` got "Permission denied". |
| Does `binaries: [{path: '/**'}]` open it to every program? | Yes: `uv`, `curl` and Python all got through. |
| Does `access: read-only` stop an upload? | No. A `POST` reached the host. |
| What does? | `protocol: rest`, `enforcement: enforce`, and `rules` allowing only `GET` and `HEAD` on `/**`. A `POST` then gets `403` with `"error":"policy_denied"` from the proxy, and `uv pip install` still works through it. |
| Is another host reachable? | No. |
| Does OpenShell start a sandbox from a local image layered on `airlock-base:dev`? | Yes: 36 s the first time, 2 s after. The harness inside reports the same source hash as the checkout. |
| Do `ENV` lines in an image reach a command run in the sandbox? | **No.** `PATH` is the fixed default (`/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin`) and other variables are absent. A program must be on that path; anything else is set by the command itself. |
| Can a query string still carry text to a package host? | Yes (`GET /simple/x/?q=...` is allowed). Accepted: the worker sandbox holds no hidden tests and no credential. |

## Rulings made while planning (the design doc is brought into line in Task 10)

- **An image is named by its content, not by its lane:** `airlock-layer:<20 hex>`, a hash of the definition's text, the base image's id and the harness hash. Two lanes with the same definition share one image. Cost if wrong: `docker images` is less readable.
- **An image definition is built with no build context** (`docker build -`, the definition on standard input). It cannot `COPY` files from the repo. Cost if wrong: a project that needs a file in its image must fetch it in a `RUN`.
- **Only an open pull request blocks the next ticket.** A merged or a closed one does not: closing is a review outcome, and its follow-up ticket must be able to start. The design says "not merged". Cost if wrong: a ticket can start on a base that lacks closed work, which is what closing means.
- **A lane names its lock file** (`lock: PATH`, optional). Airlock cannot know a lock file's name without knowing the language. The pull request says how many lines of it changed; GitHub shows the diff. Cost if wrong: the summary is thinner than "what was added".
- **A joint lane has no graph of its own.** It runs a fixed three-stage graph built in code, through the same runner, so `status`, `watch`, `report` and the ledger work unchanged. Cost if wrong: a joint lane cannot be reshaped from the lane file.
- **A joint lane's entry points are told apart by folder.** Each input's built folder is unpacked at `/sandbox/built/<input name>/`, and the hidden tests' manifest names `entry_points` with that folder first. The harness needs no change for it. Cost if wrong: none seen.

## Review Focus

The inputs and failures no task's own test list would otherwise reach. Each line has a test in the task named.

1. **An image definition that replaces the harness** (a `RUN` that edits `/opt/airlock`): the built image is refused and removed, not used (Task 4).
2. **A lane whose image was built from an older base-branch definition**: `check` names it and `run` starts nothing; a run already going faults at `prepare` rather than judging on the wrong image (Task 5).
3. **A package host written as a URL, with a port, a path, a wildcard or a space**: refused at load with the setting's name; nothing of it reaches a policy file (Task 2).
4. **A previous ticket whose pull request state cannot be asked** (no network, `gh` logged out): `run` starts nothing and says why; it does not guess (Task 8).
5. **One input of a joint lane fails to build**: the run fails naming that input, the other's sandbox is deleted, and no test sandbox is created (Task 9).

## Task order and what may run in parallel

Task 1 touches only `harness/`. Tasks 2, 3, 4, 5 are a chain. Tasks 6, 7 and 8 each need Task 5 and touch different files (6: `contract.py`, `crossing.py`, `prompts/`, `cli.py`; 7: `deliver.py`, `gitio.py`; 8: `forge.py`, `control.py`). Task 9 needs Task 5. Task 10 is last. An agent team may run Task 1 beside Tasks 2 to 5, and Tasks 6, 7, 8 beside one another in separate worktrees; Task 9 after they are merged back.

---

### Task 1: A match on named members of a JSON document

**Files:**
- Modify: `harness/src/airlock_harness/models.py` (class `Match`)
- Modify: `harness/src/airlock_harness/compare.py`
- Modify: `docs/interfaces.md` (the line that lists the kinds of match, near "A match is exactly one of")
- Test: `harness/tests/test_compare.py`, `harness/tests/test_models.py`

**Interfaces:**
- Consumes: nothing.
- Produces: a fifth kind of match, written `json_has: {member: value, ...}` in a scenario. `compare.matches` returns `None`, `"is not JSON"`, `"is not a JSON object"` or `"differs from the expected JSON members"`.

The rule: the output must be a JSON object. Every member named in the match must be in it. A named member whose value is an object is compared by the same rule (its named members, the rest ignored). Any other value (text, number, true, false, null, a list) must be equal as `json` already compares them. A list is compared whole.

- [ ] **Step 1: Write the failing tests**

Add to `harness/tests/test_compare.py`:

```python
def test_json_has_checks_the_named_members_and_ignores_the_rest():
    want = m(json_has={"code": "TOO_LONG"})
    assert matches(want, b'{"code": "TOO_LONG", "message": "anything at all"}', NOWHERE) is None
    assert matches(want, b'{"message": "x", "code": "TOO_LONG", "extra": [1]}', NOWHERE) is None
    assert matches(want, b'{"code": "OTHER", "message": "x"}', NOWHERE) == "differs from the expected JSON members"
    assert matches(want, b'{"message": "x"}', NOWHERE) == "differs from the expected JSON members"


def test_json_has_looks_inside_a_named_object_by_the_same_rule():
    want = m(json_has={"error": {"code": "E1"}, "ok": False})
    assert matches(want, b'{"ok": false, "error": {"code": "E1", "detail": "free text"}}', NOWHERE) is None
    assert matches(want, b'{"ok": false, "error": {"detail": "free text"}}', NOWHERE)
    assert matches(want, b'{"ok": false, "error": "E1"}', NOWHERE)
    assert matches(want, b'{"ok": 0, "error": {"code": "E1"}}', NOWHERE)


def test_json_has_compares_a_list_whole():
    want = m(json_has={"items": [1, {"a": 1}]})
    assert matches(want, b'{"items": [1, {"a": 1}]}', NOWHERE) is None
    assert matches(want, b'{"items": [1, {"a": 1, "b": 2}]}', NOWHERE)
    assert matches(want, b'{"items": [1, {"a": 1}, 3]}', NOWHERE)


def test_json_has_needs_a_json_object_on_the_output():
    want = m(json_has={"a": 1})
    assert matches(want, b"[1]", NOWHERE) == "is not a JSON object"
    assert matches(want, b"not json", NOWHERE) == "is not JSON"
    assert matches(want, b'{"a": 1, "a": 1}', NOWHERE) == "is not JSON"
```

Add to `harness/tests/test_models.py`:

```python
def test_json_has_takes_a_json_object_and_nothing_else():
    assert Match.model_validate({"json_has": {"code": "X"}}).kind == "json_has"
    for bad in ([1], "text", 1, None, {}, {"a": float("nan")}):
        with pytest.raises(ValidationError):
            Match.model_validate({"json_has": bad})
```

- [ ] **Step 2: Run them and see them fail**

Run: `uv run pytest -q harness/tests/test_compare.py harness/tests/test_models.py -k json_has`
Expected: 5 failed, each with a validation error saying a match has exactly one of `exact, json, file, not_empty`.

- [ ] **Step 3: Implement**

In `models.py`, class `Match`: the `kind` literal becomes `Literal["exact", "json", "json_has", "file", "not_empty"]`; in `_one_form` the tuple of names and the message gain `json_has`; in `_check_value` add, after the `json` check:

```python
        if self.kind == "json_has" and not (isinstance(self.value, dict) and self.value and is_json(self.value)):
            raise ValueError("json_has takes a JSON object naming at least one member")
```

In `compare.py`, add above `matches`:

```python
def _has(got: object, wanted: object) -> bool:
    """Whether got holds every member wanted names. An object is looked into by the same rule; anything else,
    a list included, must be equal."""
    if isinstance(wanted, dict):
        return isinstance(got, dict) and all(key in got and _has(got[key], value) for key, value in wanted.items())
    return _same(got, wanted)
```

and replace the last line of `matches` with:

```python
    if match.kind == "json_has":
        if not isinstance(got, dict):
            return "is not a JSON object"
        return None if _has(got, match.value) else "differs from the expected JSON members"
    return None if _same(got, match.value) else "differs from the expected JSON"
```

In `docs/interfaces.md`, in the sentence that lists the kinds of match, add after the `json` entry: "`json_has` (the output is a JSON object holding every member named; a named member that is an object is checked the same way, and everything not named is ignored; a list is compared whole)".

- [ ] **Step 4: Run the harness suite**

Run: `uv run pytest -q harness`
Expected: all pass, 5 more than before.

- [ ] **Step 5: Commit**

```bash
uv run python tools/check_generic.py
git add harness docs/interfaces.md
git commit -m "Harness: json_has matches the named members of a JSON document"
```

---

### Task 2: The lane file names a lane's images, package hosts and lock file

**Files:**
- Modify: `engine/src/airlock_engine/lanes.py`
- Modify: `docs/interfaces.md` (the lane file block and the paragraph under it)
- Test: `engine/tests/test_lanes.py`

**Interfaces:**
- Consumes: nothing.
- Produces, on `lanes.Lane`:
  - `images: Images | None` where `Images` has `dev: str` and `run: str`, each a path inside the repository;
  - `packages: tuple[str, ...]`, host names, default `()`;
  - `lock: str | None`, a path inside the repository;
  - `lanes.HOST`, the compiled pattern a package host must match in full.

- [ ] **Step 1: Write the failing tests**

Add to `engine/tests/test_lanes.py`:

```python
def with_line(project, line: str):
    (project / "lanes.yaml").write_text(LANES.replace("    graph:      default\n", f"    {line}\n    graph:      default\n", 1))
    return lanes.load(project / "lanes.yaml").lanes["toy"]


def test_a_lane_without_images_packages_or_lock_has_none(project):
    lane = lanes.load(project / "lanes.yaml").lanes["toy"]
    assert lane.images is None and lane.packages == () and lane.lock is None


def test_a_lane_names_its_two_image_definitions_its_package_hosts_and_its_lock_file(project):
    lane = with_line(project, "images:     {dev: images/dev.Dockerfile, run: images/run.Dockerfile}\n"
                              "    packages:   [packages.example, files.packages.example]\n"
                              "    lock:       deps.lock")
    assert (lane.images.dev, lane.images.run) == ("images/dev.Dockerfile", "images/run.Dockerfile")
    assert lane.packages == ("packages.example", "files.packages.example") and lane.lock == "deps.lock"


@pytest.mark.parametrize("line, says", [
    ("images:     {dev: images/dev.Dockerfile}", "lanes.toy.images.run"),
    ("images:     {dev: ../dev.Dockerfile, run: run.Dockerfile}", "lanes.toy.images.dev"),
    ("images:     {dev: /etc/dev.Dockerfile, run: run.Dockerfile}", "lanes.toy.images.dev"),
    ("lock:       ../deps.lock", "lanes.toy.lock"),
    ("packages:   [\"https://packages.example\"]", "lanes.toy.packages"),
    ("packages:   [\"packages.example:443\"]", "lanes.toy.packages"),
    ("packages:   [\"packages.example/simple\"]", "lanes.toy.packages"),
    ("packages:   [\"*.example\"]", "lanes.toy.packages"),
    ("packages:   [\"packages example\"]", "lanes.toy.packages"),
    ("packages:   [\"localhost\"]", "lanes.toy.packages"),
    ("packages:   [\"10.0.0.1\"]", "lanes.toy.packages"),
    ("packages:   [PACKAGES.example, packages.example]", "lanes.toy.packages"),
])
def test_a_bad_image_path_lock_path_or_package_host_is_refused_naming_the_setting(project, line, says):
    with pytest.raises(lanes.LaneError) as caught:
        with_line(project, line)
    assert any(problem.startswith(says) for problem in caught.value.problems), caught.value.problems
```

- [ ] **Step 2: Run them and see them fail**

Run: `uv run pytest -q engine/tests/test_lanes.py -k "images or package or lock"`
Expected: the first fails with `AttributeError: 'Lane' object has no attribute 'images'`; the rest fail because the lane file is refused for an unknown field, or is not refused where it should name the new setting.

- [ ] **Step 3: Implement**

In `lanes.py`, below `GITHUB_NAME`:

```python
# A package host: a DNS name of two or more labels, lower case, no port, no path, no wildcard, not a bare number.
HOST = re.compile(r"(?=.{1,253}$)(?!.*\.[0-9]+$)[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+")


class Images(_Strict):
    """The lane's two image definitions, as paths in the repository. The host builds them from the base branch."""
    dev: str = Field(min_length=1)   # for the worker sandbox and the build sandbox
    run: str = Field(min_length=1)   # for the test sandbox

    _checked = field_validator("dev", "run")(lambda value: _inside_repo(value))
```

In class `Lane`, after `web_search`:

```python
    images: Images | None = None      # none: every sandbox starts from the airlock base image
    packages: tuple[str, ...] = ()    # hosts the worker and build sandboxes may download from; the test sandbox never
    lock: str | None = None           # the lock file's path in the repo, so a pull request can say it changed

    @field_validator("lock")
    @classmethod
    def _lock_inside(cls, value: str | None) -> str | None:
        return None if value is None else _inside_repo(value)

    @field_validator("packages")
    @classmethod
    def _hosts(cls, value: tuple[str, ...]) -> tuple[str, ...]:
        for host in value:
            if not HOST.fullmatch(host):
                raise ValueError(f"{host!r} is not a host name: lower case, dots, no scheme, port, path or wildcard")
        if len(set(value)) != len(value):
            raise ValueError("a host is named more than once")
        return value
```

`PACKAGES.example` fails the pattern (upper case), which is the last parametrised case.

In `docs/interfaces.md`, add three lines to the lane file block after `web_search`:

```yaml
    images:     {dev: images/dev.Dockerfile, run: images/run.Dockerfile}   # optional; see docs/project-contract.md
    packages:   [packages.example]           # optional; hosts the worker and build sandboxes may download from
    lock:       deps.lock                    # optional; the lock file's path in the repo
```

and to the paragraph under it: "`images.dev`, `images.run` and `lock` are relative paths inside the repository with no `..`. A package host is a lower-case DNS name with no scheme, port, path or wildcard."

- [ ] **Step 4: Run the lane tests, then the engine suite**

Run: `uv run pytest -q engine/tests/test_lanes.py` then `uv run pytest -q engine`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
uv run python tools/check_generic.py
git add engine docs/interfaces.md
git commit -m "Lanes: a lane names its image definitions, its package hosts and its lock file"
```

---

### Task 3: Package hosts in the worker and build policies

**Files:**
- Modify: `images/src/airlock_sandbox/policies.py`
- Modify: `images/src/airlock_sandbox/launcher.py` (`validate` takes the build sandbox's policy as text)
- Test: `images/tests/test_policies.py`
- Test: `images/tests/test_sandbox_packages.py` (new, marked `sandbox`)

**Interfaces:**
- Consumes: nothing from earlier tasks (hosts arrive already checked by Task 2).
- Produces:
  - `policies.package_rule(hosts: Sequence[str]) -> str`: the `network_policies:` block, or `""` for no hosts.
  - `policies.worker(*, meter=None, hosts=("api.anthropic.com",), packages: Sequence[str] = (), extra="") -> str`.
  - `policies.build(packages: Sequence[str] = ()) -> str`: the validator policy's text with the block added.
  - `launcher.validate(..., build_policy: str | None = None, build_limit: int = 1800)`: the text the build sandbox is created with, in place of `validator.yaml`, and the build command's time limit in seconds. The test sandbox always gets `validator.yaml`.

- [ ] **Step 1: Write the failing unit tests**

Add to `images/tests/test_policies.py`:

```python
import shutil
import subprocess

import pytest


def test_no_package_hosts_adds_nothing_to_either_policy():
    from airlock_sandbox import policies
    assert policies.package_rule(()) == ""
    assert policies.worker(packages=()) == (paths.POLICIES / "worker.yaml").read_text()
    assert policies.build() == (paths.POLICIES / "validator.yaml").read_text()


def test_each_package_host_is_opened_for_get_and_head_only_to_any_program():
    from airlock_sandbox import policies
    block = policies.package_rule(["packages.example", "files.packages.example"])
    assert block.startswith("network_policies:\n  airlock-packages:\n    name: airlock-packages\n")
    assert block.count("protocol: rest") == 2 and block.count("enforcement: enforce") == 2
    assert block.count('allow: {method: GET, path: "/**"}') == 2
    assert block.count('allow: {method: HEAD, path: "/**"}') == 2
    assert "POST" not in block and "access:" not in block
    assert '- host: "packages.example"' in block and '- host: "files.packages.example"' in block
    assert block.rstrip().endswith("binaries:\n      - path: \"/**\"")


def test_the_package_block_comes_before_the_meter_and_both_policies_carry_it():
    from airlock_sandbox import policies
    both = policies.worker(meter={"run_key": "k", "hard_usd": 1.0}, packages=["packages.example"])
    assert both.index("network_policies:") < both.index("network_middlewares:")
    assert 'include: ["api.anthropic.com"]' in both   # the meter still sees the model's host only
    assert policies.build(["packages.example"]).startswith((paths.POLICIES / "validator.yaml").read_text())


@pytest.mark.skipif(shutil.which("openshell") is None, reason="openshell is not installed")
def test_openshell_accepts_both_policies_with_package_hosts(tmp_path):
    from airlock_sandbox import policies
    for name, text in (("worker.yaml", policies.worker(packages=["packages.example"])),
                       ("build.yaml", policies.build(["packages.example", "files.packages.example"]))):
        (tmp_path / name).write_text(text)
        said = subprocess.run(["openshell", "policy", "lint", str(tmp_path / name)], capture_output=True, text=True)
        assert said.returncode == 0 and "Policy is valid" in said.stdout, said.stdout + said.stderr
```

- [ ] **Step 2: Run them and see them fail**

Run: `uv run pytest -q images/tests/test_policies.py -k "package"`
Expected: 4 failed: three with `AttributeError: module 'airlock_sandbox.policies' has no attribute 'package_rule'` and the lint test with `TypeError: worker() got an unexpected keyword argument 'packages'`.

- [ ] **Step 3: Implement the policies**

Replace the body of `images/src/airlock_sandbox/policies.py` below the imports with:

```python
METER = "airlock-meter"   # the name the meter is registered under at the gateway
PACKAGES = "airlock-packages"


def package_rule(hosts: Sequence[str]) -> str:
    """The rule that opens the package hosts, for downloads only, or nothing when there are none.

    Measured on the real gateway (7 December 2026): a rule with no `binaries` is open to no program, so it names
    every path; `access: read-only` lets an upload through, so the rule is a `rest` one that allows GET and HEAD
    and is enforced. A host name is JSON text, which is YAML, so nothing in it needs escaping twice."""
    if not hosts:
        return ""
    text = f"network_policies:\n  {PACKAGES}:\n    name: {PACKAGES}\n    endpoints:\n"
    for host in hosts:
        text += (f"      - host: {json.dumps(host)}\n"
                 "        port: 443\n"
                 "        protocol: rest\n"
                 "        enforcement: enforce\n"
                 "        rules:\n"
                 '          - allow: {method: GET, path: "/**"}\n'
                 '          - allow: {method: HEAD, path: "/**"}\n')
    return text + '    binaries:\n      - path: "/**"\n'


def worker(*, meter: dict | None = None, hosts: Sequence[str] = ("api.anthropic.com",),
           packages: Sequence[str] = (), extra: str = "") -> str:
    """The worker policy. With `packages`, those hosts are open for downloads. With `meter`, every request a
    worker sandbox makes to `hosts` is first put to the meter, and `meter` is the config that request carries: the
    run's key, its hard cap, and whether the lane has web search on. The package hosts are not put to the meter:
    it prices model calls. The policy is fixed when the sandbox is created and cannot be changed from inside it.

    `extra` is appended as it is. Nothing in airlock passes it; a test uses it to route a stand-in to a fake API."""
    text = (paths.POLICIES / "worker.yaml").read_text() + package_rule(packages)
    if meter is not None:
        # JSON is YAML: the config and the host list are written as JSON, so nothing in them needs escaping twice.
        text += ("network_middlewares:\n"
                 f"  {METER}:\n"
                 f"    middleware: {METER}\n"
                 f"    config: {json.dumps(meter)}\n"
                 "    endpoints:\n"
                 f"      include: {json.dumps(list(hosts))}\n")
    return text + extra


def build(packages: Sequence[str] = ()) -> str:
    """The build sandbox's policy: the validator's, with the package hosts open for downloads. It holds no
    credential and no hidden tests. The test sandbox never gets this: it stays on validator.yaml, with no network."""
    return (paths.POLICIES / "validator.yaml").read_text() + package_rule(packages)
```

- [ ] **Step 4: Let `validate` take the build sandbox's policy and time limit**

In `launcher.py`, `validate` gains two keyword parameters, `build_policy: str | None = None` and `build_limit: int = 1800`. Inside the `with tempfile.TemporaryDirectory() as tmp:` block, before stage 1:

```python
        build_file = policy
        if build_policy is not None:
            # A file only while the sandbox is created; it goes with the temporary folder.
            build_file = Path(tmp) / "build-policy.yaml"
            build_file.write_text(build_policy)
```

Stage 1's `openshell.sandbox("airlock-build", image=image, policy=policy, ...)` becomes `policy=build_file`, and the build's `exec_log(..., timeout=1800)` becomes `timeout=build_limit`. Stage 2 keeps `policy=policy`. Add to the docstring: "build_policy is the text of the policy the build sandbox is created with, in place of the validator's; the test sandbox's never changes."

In `images/tests/test_launcher.py`, teach the fake to remember what each sandbox was created with and how long the build may run. In `FakeSandboxes.__init__` add:

```python
        self.created: list[dict] = []        # each sandbox as it was created: its prefix, image and policy text
        self.log_timeouts: list[int] = []    # the time limit of each command whose output went to a log
```

In `FakeSandboxes.sandbox`, before `self.alive.add(name)`:

```python
        self.created.append({"prefix": prefix, "image": image, "policy": Path(policy).read_text()})
```

In `FakeSandboxes.exec_log`, as its first line: `self.log_timeouts.append(timeout)`.

Then add the test:

```python
def test_the_build_sandbox_takes_the_given_policy_and_limit_and_the_test_sandbox_never_does(fake, tmp_path):
    validate(tmp_path, build_policy="version: 1\n# open\n", build_limit=42)
    build, test = fake.created
    assert (build["prefix"], test["prefix"]) == ("airlock-build", "airlock-test")
    assert build["policy"] == "version: 1\n# open\n"
    assert test["policy"] == (launcher.paths.POLICIES / "validator.yaml").read_text()
    assert fake.log_timeouts == [42]


def test_without_a_build_policy_both_sandboxes_take_the_validator_policy(fake, tmp_path):
    validate(tmp_path)
    plain = (launcher.paths.POLICIES / "validator.yaml").read_text()
    assert [each["policy"] for each in fake.created] == [plain, plain] and fake.log_timeouts == [1800]
```

- [ ] **Step 5: Run the unit tests**

Run: `uv run pytest -q images/tests/test_policies.py images/tests/test_launcher.py`
Expected: all pass.

- [ ] **Step 6: Write the real-sandbox test**

Create `images/tests/test_sandbox_packages.py`:

```python
"""Package hosts through the real gateway: downloads get through, uploads and other hosts do not, and the
validator policy still has no network at all. No model and no credential is involved."""
import pytest

from airlock_sandbox import openshell, paths, policies

pytestmark = pytest.mark.sandbox

HOSTS = ["pypi.org", "files.pythonhosted.org"]
CODE = "curl -sS -m 20 -o /tmp/body -w '%{http_code}' "


def status(sb: str, rest: str) -> str:
    return openshell.exec(sb, ["sh", "-c", CODE + rest], timeout=60).stdout.decode().strip()[-3:]


@pytest.mark.parametrize("text", [policies.worker(packages=HOSTS), policies.build(HOSTS)], ids=["worker", "build"])
def test_a_package_host_can_be_downloaded_from_and_not_uploaded_to(tmp_path, text):
    file = tmp_path / "policy.yaml"
    file.write_text(text)
    with openshell.sandbox("airlock-pkg", image=paths.IMAGE, policy=file) as sb:
        assert status(sb, "https://pypi.org/simple/six/") == "200"
        assert status(sb, "-I https://pypi.org/simple/six/") == "200"
        # The package index answers a POST to this path itself, so a 403 here is the proxy's refusal.
        assert status(sb, "-X POST -H 'Content-Type: text/xml' -d '<a/>' https://pypi.org/pypi") == "403"
        body = openshell.exec(sb, ["cat", "/tmp/body"]).stdout
        assert b"policy_denied" in body
        assert status(sb, "-X PUT -d x https://pypi.org/simple/six/") == "403"
        assert status(sb, "https://example.com/") == "000"
        installed = openshell.exec(sb, ["sh", "-c", "cd /tmp && export HOME=/tmp UV_CACHE_DIR=/tmp/uvc && uv venv -q v "
                                        "&& uv pip install -q --python v/bin/python six && v/bin/python -c 'import six'"],
                                   timeout=300)
        assert installed.returncode == 0, installed.stderr[-400:]


def test_the_test_sandbox_policy_reaches_no_package_host():
    with openshell.sandbox("airlock-pkg", image=paths.IMAGE, policy=paths.POLICIES / "validator.yaml") as sb:
        assert status(sb, "https://pypi.org/simple/six/") == "000"
```

This test names two real package hosts because it must reach one. It is the only place in `airlock` that does; `tools/check_generic.py`'s new rule (Task 6) covers the contract, the templates and the prompts, not the tests.

- [ ] **Step 7: Run the real-sandbox test**

Run: `uv run pytest -q -m sandbox images/tests/test_sandbox_packages.py` then `openshell sandbox list`
Expected: 3 passed; `No sandboxes found.`

- [ ] **Step 8: Commit**

```bash
uv run python tools/check_generic.py
git add images
git commit -m "Sandboxes: package hosts open for downloads in the worker and build policies"
```

---

### Task 4: Image layers: a definition from the base branch, built on the airlock base

**Files:**
- Create: `images/src/airlock_sandbox/layers.py`
- Modify: `images/src/airlock_sandbox/launcher.py` (`validate` takes the test sandbox's image)
- Test: `images/tests/test_layers.py` (new)
- Test: `images/tests/test_sandbox_layers.py` (new, marked `sandbox`)
- Test: `images/tests/test_launcher.py`

**Interfaces:**
- Consumes: `image.inspect()`, `image.harness_hash()`, `image.stale()`, `image.LABEL`, `paths.IMAGE`.
- Produces, in `airlock_sandbox.layers`:
  - `class LayerError(Exception)`
  - `problems(text: str) -> list[str]`: what is wrong with a definition's shape.
  - `tag(text: str) -> str`: `airlock-layer:<20 hex>`, from the definition, the base image's id and the harness hash.
  - `missing(name: str) -> str | None`: why the image cannot be used, in a few words, or `None` when it is built on this checkout's harness.
  - `build(text: str) -> str`: builds, checks the harness inside, returns the tag. Raises `LayerError`.
- Produces, on `launcher.validate`: `test_image: str | None = None`. `image` is the build sandbox's; the test sandbox starts from `test_image`, or from `image` when it is `None`.

A definition's required shape:

```dockerfile
ARG AIRLOCK_BASE
FROM ${AIRLOCK_BASE}
# then anything: RUN lines that install what the project needs
```

- [ ] **Step 1: Write the failing unit tests**

Create `images/tests/test_layers.py`:

```python
"""A lane's own image: the shape its definition must have, how it is named, and that a changed harness is refused."""
import subprocess

import pytest

from airlock_sandbox import image, layers

GOOD = "ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\nRUN echo tool > /usr/local/bin/tool\n"
BASE = {"name": "airlock-base:dev", "id": "sha256:aaaa", "harness_hash": "sha256:cafe"}


@pytest.fixture(autouse=True)
def a_known_base_image(monkeypatch):
    monkeypatch.setattr(image, "inspect", lambda name=None: dict(BASE))
    monkeypatch.setattr(image, "harness_hash", lambda package=None: "sha256:cafe")
    monkeypatch.setattr(image, "stale", lambda name=None: None)


def test_a_definition_that_starts_from_the_airlock_base_has_nothing_wrong():
    assert layers.problems(GOOD) == []
    assert layers.problems("# a comment\n\nARG AIRLOCK_BASE\nFROM $AIRLOCK_BASE\nRUN a \\\n  && b\n") == []


@pytest.mark.parametrize("text, says", [
    ("", "must begin with `ARG AIRLOCK_BASE`"),
    ("FROM ubuntu:24.04\n", "must begin with `ARG AIRLOCK_BASE`"),
    ("ARG AIRLOCK_BASE=ubuntu\nFROM ${AIRLOCK_BASE}\n", "must begin with `ARG AIRLOCK_BASE`"),
    ("ARG AIRLOCK_BASE\nRUN true\nFROM ${AIRLOCK_BASE}\n", "second instruction must be `FROM ${AIRLOCK_BASE}`"),
    ("ARG AIRLOCK_BASE\nFROM ubuntu:24.04\n", "second instruction must be `FROM ${AIRLOCK_BASE}`"),
    ("ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE} AS one\n", "second instruction must be `FROM ${AIRLOCK_BASE}`"),
    (GOOD + "FROM ubuntu:24.04\n", "only one FROM"),
    (GOOD + "COPY tool /usr/local/bin/tool\n", "COPY has no files to copy"),
    (GOOD + "ADD https://example.invalid/x /x\n", "ADD has no files to copy"),
])
def test_a_definition_of_another_shape_is_refused_saying_why(text, says):
    assert any(says in each for each in layers.problems(text)), layers.problems(text)


def test_copying_from_another_image_is_allowed():
    assert layers.problems(GOOD + "COPY --from=tools.example/tool:1 /tool /usr/local/bin/tool\n") == []


def test_the_tag_follows_the_definition_the_base_image_and_the_harness(monkeypatch):
    first = layers.tag(GOOD)
    assert first.startswith("airlock-layer:") and len(first) == len("airlock-layer:") + 20
    assert layers.tag(GOOD) == first and layers.tag(GOOD + "RUN true\n") != first
    monkeypatch.setattr(image, "inspect", lambda name=None: dict(BASE, id="sha256:bbbb"))
    rebased = layers.tag(GOOD)
    assert rebased != first
    monkeypatch.setattr(image, "harness_hash", lambda package=None: "sha256:beef")
    assert layers.tag(GOOD) not in (first, rebased)


def docker(script: list[tuple[int, bytes]]):
    """A stand-in for subprocess.run: answers each docker call in turn, and keeps the calls."""
    calls: list[tuple[list[str], dict]] = []

    def run(argv, **kwargs):
        calls.append((list(argv), kwargs))
        code, out = script[len(calls) - 1] if len(calls) <= len(script) else (0, b"")
        return subprocess.CompletedProcess(argv, code, out, b"")

    return run, calls


def test_a_build_feeds_the_definition_on_standard_input_with_no_context_and_checks_the_harness_inside(monkeypatch):
    run, calls = docker([(0, b""), (0, b"sha256:cafe\n")])
    monkeypatch.setattr(layers.subprocess, "run", run)
    name = layers.build(GOOD)
    assert name == layers.tag(GOOD)
    (build, given), (inside, _) = calls
    assert build == ["docker", "build", "-t", name, "--build-arg", "AIRLOCK_BASE=airlock-base:dev", "-"]
    assert given["input"] == GOOD.encode()
    assert inside[:6] == ["docker", "run", "--rm", "--network", "none", "--entrypoint"] and name in inside


def test_an_image_whose_harness_differs_is_removed_and_refused(monkeypatch):
    run, calls = docker([(0, b""), (0, b"sha256:0000\n"), (0, b"")])
    monkeypatch.setattr(layers.subprocess, "run", run)
    with pytest.raises(layers.LayerError, match="harness"):
        layers.build(GOOD)
    assert calls[2][0] == ["docker", "image", "rm", "-f", layers.tag(GOOD)]


def test_a_failed_build_a_bad_definition_and_a_stale_base_are_each_refused_before_anything_is_kept(monkeypatch):
    run, calls = docker([(1, b"")])
    monkeypatch.setattr(layers.subprocess, "run", run)
    with pytest.raises(layers.LayerError, match="exit status 1"):
        layers.build(GOOD)
    with pytest.raises(layers.LayerError, match="AIRLOCK_BASE"):
        layers.build("FROM ubuntu\n")
    monkeypatch.setattr(image, "stale", lambda name=None: "the sandbox image airlock-base:dev is not built")
    with pytest.raises(layers.LayerError, match="not built"):
        layers.build(GOOD)
    assert len(calls) == 1   # only the first reached docker


def test_an_image_is_missing_until_it_is_built_on_this_checkout_s_harness(monkeypatch):
    answers = {"id": None, "harness_hash": None}
    monkeypatch.setattr(image, "_ask", lambda name: (dict(answers, name=name), True))
    assert layers.missing("airlock-layer:abc") == "the image airlock-layer:abc is not built"
    answers.update(id="sha256:1", harness_hash="sha256:old")
    assert "older harness" in layers.missing("airlock-layer:abc")
    answers.update(harness_hash="sha256:cafe")
    assert layers.missing("airlock-layer:abc") is None
    monkeypatch.setattr(image, "_ask", lambda name: ({"name": name, "id": None, "harness_hash": None}, False))
    assert "cannot ask Docker" in layers.missing("airlock-layer:abc")
```

- [ ] **Step 2: Run them and see them fail**

Run: `uv run pytest -q images/tests/test_layers.py`
Expected: an import error, `cannot import name 'layers' from 'airlock_sandbox'`.

- [ ] **Step 3: Implement `layers.py`**

```python
"""A lane's own images: a definition read from the base branch, built on top of the airlock base image."""
from __future__ import annotations

import hashlib
import subprocess

from . import image, paths

REPO = "airlock-layer"
BASE_ARG = "AIRLOCK_BASE"
FROM_BASE = ("${AIRLOCK_BASE}", "$AIRLOCK_BASE")
HARNESS_PYTHON = "/opt/airlock/venv/bin/python"
# Run in the built image with no network: the harness's own figure for its own source, as it is installed there.
INSIDE = ["-I", "-c", "from airlock_harness.scorecard import source_hash; print(source_hash())"]


class LayerError(Exception):
    """The image cannot be built, or was built and may not be used."""


def _instructions(text: str) -> list[tuple[str, str]]:
    """Each instruction as its word, upper case, and the rest of it. Comments and blank lines are gone and
    continued lines are joined. A here-document's body is not understood: its lines are read as instructions."""
    found: list[tuple[str, str]] = []
    pending = ""
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        pending += line
        if pending.endswith("\\"):
            pending = pending[:-1] + " "
            continue
        word, _, rest = pending.partition(" ")
        found.append((word.upper(), rest.strip()))
        pending = ""
    if pending.strip():
        word, _, rest = pending.strip().partition(" ")
        found.append((word.upper(), rest.strip()))
    return found


def problems(text: str) -> list[str]:
    """What is wrong with a definition's shape. It must start from the airlock base and from nothing else, and it
    is built with no context, so there are no files for it to copy in."""
    listed = _instructions(text)
    found: list[str] = []
    if not listed or listed[0] != ("ARG", BASE_ARG):
        return [f"must begin with `ARG {BASE_ARG}`, with no default"]
    if len(listed) < 2 or listed[1][0] != "FROM" or listed[1][1] not in FROM_BASE:
        found.append("the second instruction must be `FROM ${AIRLOCK_BASE}`, with nothing after it")
    if sum(1 for word, _ in listed if word == "FROM") > 1:
        found.append("only one FROM is allowed: the image is the airlock base with layers on top")
    for word, rest in listed:
        if word in ("COPY", "ADD") and not rest.startswith("--from="):
            found.append(f"{word} has no files to copy: a definition is built with no context")
    return found


def tag(text: str) -> str:
    """The image's name: it changes with the definition, with the base image, and with the harness."""
    digest = hashlib.sha256()
    for part in (text, str(image.inspect()["id"]), image.harness_hash()):
        digest.update(part.encode() + b"\0")
    return f"{REPO}:{digest.hexdigest()[:20]}"


def missing(name: str) -> str | None:
    """Why the image cannot be used, or None when it is there and holds this checkout's harness."""
    found, asked = image._ask(name)
    if not asked:
        return f"cannot ask Docker about the image {name}; is Docker running?"
    if found["id"] is None:
        return f"the image {name} is not built"
    if found["harness_hash"] != image.harness_hash():
        return f"the image {name} holds an older harness than this checkout"
    return None


def build(text: str) -> str:
    """Build the image for this definition and return its name. The definition goes in on standard input, so
    there is no build context. The harness inside the result must be the one this checkout ships; an image that
    changed it is removed."""
    if found := problems(text):
        raise LayerError("; ".join(found))
    if why := image.stale():
        raise LayerError(why)
    name = tag(text)
    built = subprocess.run(["docker", "build", "-t", name, "--build-arg", f"{BASE_ARG}={paths.IMAGE}", "-"],
                           input=text.encode())
    if built.returncode != 0:
        raise LayerError(f"docker build ended with exit status {built.returncode}")
    try:
        said = subprocess.run(["docker", "run", "--rm", "--network", "none", "--entrypoint", HARNESS_PYTHON, name,
                               *INSIDE], capture_output=True, stdin=subprocess.DEVNULL, timeout=300)
        inside = said.stdout.decode(errors="replace").strip() if said.returncode == 0 else None
    except (OSError, subprocess.TimeoutExpired):
        inside = None
    if inside != image.harness_hash():
        subprocess.run(["docker", "image", "rm", "-f", name], capture_output=True, stdin=subprocess.DEVNULL)
        raise LayerError("the harness inside the built image is not the one this checkout ships: the definition "
                         "must leave /opt/airlock alone. The image was removed")
    return name
```

- [ ] **Step 4: Run the unit tests**

Run: `uv run pytest -q images/tests/test_layers.py`
Expected: all pass.

- [ ] **Step 5: Let `validate` start the test sandbox from another image**

In `launcher.validate` add the keyword parameter `test_image: str | None = None`; stage 2's `openshell.sandbox("airlock-test", image=image, ...)` becomes `image=test_image or image`. Add to the docstring: "image is the build sandbox's; the test sandbox starts from test_image when one is given."

Add to `images/tests/test_launcher.py`:

```python
def test_the_test_sandbox_starts_from_its_own_image_when_one_is_given(fake, tmp_path):
    validate(tmp_path, image="airlock-layer:dev0", test_image="airlock-layer:run0")
    assert [each["image"] for each in fake.created] == ["airlock-layer:dev0", "airlock-layer:run0"]
    fake.created.clear()
    validate(tmp_path, image="airlock-layer:dev0")
    assert [each["image"] for each in fake.created] == ["airlock-layer:dev0", "airlock-layer:dev0"]
```

Run: `uv run pytest -q images/tests/test_launcher.py`
Expected: all pass.

- [ ] **Step 6: Write the real test**

Create `images/tests/test_sandbox_layers.py`:

```python
"""Layers on the real base image: one is built and a sandbox starts from it; one that changes the harness is
refused and not kept. Needs Docker, the base image and the gateway."""
import subprocess

import pytest

from airlock_sandbox import image, layers, openshell, paths

pytestmark = pytest.mark.sandbox

ADDS_A_TOOL = ("ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\n"
               "RUN printf '#!/bin/sh\\necho layered\\n' > /usr/local/bin/layer-probe && chmod +x /usr/local/bin/layer-probe\n")
CHANGES_THE_HARNESS = ("ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\n"
                       "RUN f=$(/opt/airlock/venv/bin/python -c 'import airlock_harness.compare as m; print(m.__file__)') "
                       "&& echo '# changed' >> \"$f\"\n")


def remove(name: str) -> None:
    subprocess.run(["docker", "image", "rm", "-f", name], capture_output=True)


def test_a_layer_is_built_and_a_sandbox_starts_from_it_with_its_tool_on_the_path():
    assert image.stale() is None, "rebuild the base image first: uv run airlock-sandbox build-image"
    name = layers.build(ADDS_A_TOOL)
    try:
        assert layers.missing(name) is None
        with openshell.sandbox("airlock-layer", image=name, policy=paths.POLICIES / "validator.yaml") as sb:
            assert openshell.exec(sb, ["layer-probe"]).stdout.strip() == b"layered"
            assert b"airlock-harness" in openshell.exec(sb, ["airlock-harness", "--version"]).stdout
    finally:
        remove(name)


def test_a_layer_that_changes_the_harness_is_refused_and_not_kept():
    name = layers.tag(CHANGES_THE_HARNESS)
    try:
        with pytest.raises(layers.LayerError, match="harness"):
            layers.build(CHANGES_THE_HARNESS)
        assert layers.missing(name) == f"the image {name} is not built"
    finally:
        remove(name)
```

- [ ] **Step 7: Run it**

Run: `uv run airlock-sandbox build-image` (only if Task 1 is already on this branch and the base is stale), then `uv run pytest -q -m sandbox images/tests/test_sandbox_layers.py`, then `openshell sandbox list` and `docker images airlock-layer`
Expected: 2 passed; `No sandboxes found.`; no `airlock-layer` image left.

- [ ] **Step 8: Commit**

```bash
uv run python tools/check_generic.py
git add images
git commit -m "Sandboxes: a lane's image is a layer on the airlock base, refused if it changes the harness"
```

---

### Task 5: The engine builds, checks and uses a lane's images and package hosts

**Files:**
- Create: `engine/src/airlock_engine/lane_images.py`
- Modify: `engine/src/airlock_engine/forge.py` (`read_file` on `GitHub` and `Local`)
- Modify: `engine/src/airlock_engine/gitio.py` (`show`)
- Modify: `engine/src/airlock_engine/checks.py`, `engine/src/airlock_engine/sandboxes.py`, `engine/src/airlock_engine/cli.py`
- Modify: `engine/src/airlock_engine/stages/prepare.py`, `stages/implement.py`, `stages/validate.py`
- Modify: `engine/tests/engine_helpers.py` (`FakeSandboxes`)
- Modify: `docs/interfaces.md`
- Test: `engine/tests/test_lane_images.py` (new), `engine/tests/test_forge.py`, `engine/tests/test_gitio.py`, `engine/tests/test_checks.py`, `engine/tests/test_stages_host.py`, `engine/tests/test_stages_worker.py`, `engine/tests/test_cli.py`

**Interfaces:**
- Consumes: `lanes.Lane.images`, `.packages` (Task 2); `policies.worker(packages=...)`, `policies.build(...)`, `launcher.validate(build_policy=..., build_limit=...)` (Task 3); `layers.problems`, `layers.tag`, `layers.missing`, `layers.build`, `layers.LayerError`, `launcher.validate(test_image=...)` (Task 4).
- Produces:
  - `gitio.show(clone: Path, commit: str, path: str) -> str | None`: a file's text at a commit, or `None` when it is not there.
  - `Forge.read_file(name: str, base: str, path: str) -> str | None`: a file's text on the base branch, or `None`. Raises `forge.Unreachable` when the forge cannot be asked. Not retried.
  - `lane_images.resolve(where: str, images: lanes.Images | None, read: Callable[[str], str | None]) -> tuple[dict[str, str | None], list[str]]`: the image names `{"dev": ..., "run": ...}` (each `None` for "the airlock base") and the problems, each starting with `where`.
  - `checks.problems(path, *, meter=None, ask_meter=True, files: Callable[[lanes.Repo, str], str | None] | None = None)`.
  - `prepare`'s output gains `"lane_images": {"dev": str | None, "run": str | None}`.
  - `sandboxes.Real.open_worker(..., image: str | None = None, packages: Sequence[str] = ())` and `Real.validate(..., build_image: str | None = None, test_image: str | None = None, packages: Sequence[str] = (), build_limit: int = 1800)`. `FakeSandboxes` takes the same and records them in `opened[-1]` and `validated[-1]`.
  - The command `airlock images --lane NAME [--lanes FILE]`.

- [ ] **Step 1: `gitio.show` and `Forge.read_file`, test first**

Add to `engine/tests/test_gitio.py`:

```python
def test_show_gives_a_file_s_text_at_a_commit_and_none_when_it_is_not_there(project):
    clone = project / "origin.git"
    commit = gitio.rev(clone, "main")
    assert gitio.show(clone, commit, "spec/SPEC.md") == "# The thing\n"
    assert gitio.show(clone, commit, "spec/absent.md") is None
    assert gitio.show(clone, commit, "spec") is None          # a folder is not a file
    assert gitio.show(clone, "0" * 40, "spec/SPEC.md") is None
```

Add to `engine/tests/test_forge.py`:

```python
def test_the_local_forge_reads_a_file_from_the_base_branch(project):
    local = forge.Local(sleep=lambda seconds: None)
    origin = str(project / "origin.git")
    assert local.read_file(origin, "main", "spec/SPEC.md") == "# The thing\n"
    assert local.read_file(origin, "main", "images/dev.Dockerfile") is None


def test_github_reads_a_file_raw_and_takes_a_404_for_absent(monkeypatch):
    hub = forge.GitHub(sleep=lambda seconds: None)
    asked: list[tuple] = []

    def gh(*args):
        asked.append(args)
        if "repos/o/r/contents/there?ref=main" in args:
            return "ARG AIRLOCK_BASE\n"
        raise forge.Unreachable("gh api failed: gh: Not Found (HTTP 404)")

    monkeypatch.setattr(hub, "_gh", gh)
    assert hub.read_file("o/r", "main", "there") == "ARG AIRLOCK_BASE\n"
    assert asked[0] == ("api", "-H", "Accept: application/vnd.github.raw", "repos/o/r/contents/there?ref=main")
    assert hub.read_file("o/r", "main", "absent") is None


def test_github_says_so_when_it_cannot_be_asked_about_a_file(monkeypatch):
    hub = forge.GitHub(sleep=lambda seconds: None)
    monkeypatch.setattr(hub, "_gh", lambda *args: (_ for _ in ()).throw(forge.Unreachable("gh api failed: no network")))
    with pytest.raises(forge.Unreachable):
        hub.read_file("o/r", "main", "there")
```

Run: `uv run pytest -q engine/tests/test_gitio.py engine/tests/test_forge.py -k "show or read"` — expected: 4 failed with `AttributeError`.

Implement. In `gitio.py`, after `rev`:

```python
def show(clone: Path, commit: str, path: str) -> str | None:
    """A file's text at a commit, exactly as it is stored, or None when the commit has no file there. Not through
    git(), which strips its output: an image's name is a hash of this text, and the forge gives it unstripped."""
    try:
        if git("cat-file", "-t", f"{commit}:{path}", cwd=clone) != "blob":
            return None
    except GitError:
        return None
    try:
        proc = subprocess.run(["git", *SAFE, "show", f"{commit}:{path}"], cwd=clone, capture_output=True,
                              stdin=subprocess.DEVNULL, env=environment(), timeout=LIMIT)
        return proc.stdout.decode("utf-8") if proc.returncode == 0 else None
    except (OSError, subprocess.TimeoutExpired, UnicodeDecodeError):
        return None
```

In `forge.py`, on `Forge`: `def read_file(self, name: str, base: str, path: str) -> str | None: raise NotImplementedError`. On `GitHub`:

```python
    def read_file(self, name: str, base: str, path: str) -> str | None:
        """A file's text on the base branch, or None when it is not there. Asked once: `check` must not wait."""
        try:
            return self._gh("api", "-H", "Accept: application/vnd.github.raw", f"repos/{name}/contents/{path}?ref={base}")
        except Unreachable as exc:
            if "HTTP 404" in str(exc):
                return None
            raise
```

On `Local`:

```python
    def read_file(self, name: str, base: str, path: str) -> str | None:
        try:
            return gitio.show(Path(name), gitio.rev(Path(name), base), path)
        except gitio.GitError as exc:
            raise Unreachable(str(exc)) from None
```

Run the same command — expected: pass.

- [ ] **Step 2: `lane_images.resolve`, test first**

Create `engine/tests/test_lane_images.py`:

```python
"""Which images a lane's sandboxes start from, read from the base branch, and what stops them being used."""
import pytest

from airlock_engine import lane_images, lanes

GOOD = "ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\n"
IMAGES = lanes.Images(dev="images/dev.Dockerfile", run="images/run.Dockerfile")


@pytest.fixture
def built(monkeypatch):
    """Every layer is named after its text and counts as built, unless the test says otherwise."""
    absent: set[str] = set()
    monkeypatch.setattr(lane_images.layers, "tag", lambda text: f"airlock-layer:{abs(hash(text)) % 10**8:08d}")
    monkeypatch.setattr(lane_images.layers, "missing",
                        lambda name: f"the image {name} is not built" if name in absent else None)
    return absent


def test_a_lane_without_images_uses_the_airlock_base_and_reads_nothing(built):
    def read(path):
        raise AssertionError("nothing should be read")
    assert lane_images.resolve("lane toy", None, read) == ({"dev": None, "run": None}, [])


def test_each_definition_on_the_base_branch_names_its_image(built):
    files = {"images/dev.Dockerfile": GOOD + "RUN echo dev\n", "images/run.Dockerfile": GOOD}
    tags, problems = lane_images.resolve("lane toy", IMAGES, files.get)
    assert problems == [] and tags["dev"] != tags["run"]
    assert tags == {"dev": lane_images.layers.tag(files["images/dev.Dockerfile"]),
                    "run": lane_images.layers.tag(GOOD)}


def test_a_definition_that_is_absent_malformed_unbuilt_or_unreadable_is_a_problem_naming_the_lane_and_the_role(built):
    def unreadable(path):
        raise RuntimeError("secret text")
    files = {"images/dev.Dockerfile": "FROM ubuntu\n", "images/run.Dockerfile": GOOD}
    built.add(lane_images.layers.tag(GOOD))
    _, problems = lane_images.resolve("lane toy", IMAGES, files.get)
    assert problems == [
        "lane toy: images.dev: images/dev.Dockerfile: must begin with `ARG AIRLOCK_BASE`, with no default",
        f"lane toy: images.run: the image {lane_images.layers.tag(GOOD)} is not built for the base branch's "
        "images/run.Dockerfile; run `airlock images`",
    ]
    _, problems = lane_images.resolve("lane toy", IMAGES, {}.get)
    assert problems == ["lane toy: images.dev: images/dev.Dockerfile is not on the base branch",
                        "lane toy: images.run: images/run.Dockerfile is not on the base branch"]
    _, problems = lane_images.resolve("lane toy", IMAGES, unreadable)
    assert problems[0] == "lane toy: images.dev: images/dev.Dockerfile could not be read from the base branch (RuntimeError)"
    assert "secret text" not in " ".join(problems)
```

Run: `uv run pytest -q engine/tests/test_lane_images.py` — expected: import error.

Create `engine/src/airlock_engine/lane_images.py`:

```python
"""Which images a lane's sandboxes start from. The definitions are read from the base branch, never from a
ticket's branch: a worker cannot change the place its own work is built or judged in."""
from __future__ import annotations

from collections.abc import Callable

from airlock_sandbox import layers

from . import lanes

ROLES = ("dev", "run")   # dev: the worker and build sandboxes; run: the test sandbox


def resolve(where: str, images: lanes.Images | None,
            read: Callable[[str], str | None]) -> tuple[dict[str, str | None], list[str]]:
    """The image for each role (None: the airlock base) and what is wrong, each line starting with `where`.
    `read` gives a file's text on the base branch, or None when it is not there."""
    tags: dict[str, str | None] = dict.fromkeys(ROLES)
    found: list[str] = []
    if images is None:
        return tags, found
    for role in ROLES:
        path = getattr(images, role)
        said = f"{where}: images.{role}: "
        try:
            text = read(path)
        except Exception as exc:
            # The type only: the message could quote anything.
            found.append(f"{said}{path} could not be read from the base branch ({type(exc).__name__})")
            continue
        if text is None:
            found.append(f"{said}{path} is not on the base branch")
            continue
        if wrong := layers.problems(text):
            found += [f"{said}{path}: {each}" for each in wrong]
            continue
        name = layers.tag(text)
        if why := layers.missing(name):
            found.append(f"{said}{why} for the base branch's {path}; run `airlock images`")
            continue
        tags[role] = name
    return tags, found
```

Run the test — expected: pass.

- [ ] **Step 3: `airlock check` and `airlock run` refuse a lane whose images are not built, test first**

Add to `engine/tests/test_checks.py`:

```python
def test_a_lane_whose_image_is_not_built_for_the_base_branch_is_a_problem(project, monkeypatch):
    from airlock_engine import lane_images
    text = LANES.replace("    graph:      default\n",
                         "    images:     {dev: images/dev.Dockerfile, run: images/run.Dockerfile}\n    graph:      default\n", 1)
    (project / "lanes.yaml").write_text(text)
    monkeypatch.setattr(lane_images.layers, "tag", lambda text: "airlock-layer:feedfeedfeedfeedfeed")
    monkeypatch.setattr(lane_images.layers, "missing", lambda name: f"the image {name} is not built")
    good = "ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\n"
    found = checks.problems(project / "lanes.yaml", files=lambda repo, path: good)
    assert found == [f"lane toy: images.{role}: the image airlock-layer:feedfeedfeedfeedfeed is not built for the "
                     f"base branch's images/{role}.Dockerfile; run `airlock images`" for role in ("dev", "run")]
    monkeypatch.setattr(lane_images.layers, "missing", lambda name: None)
    assert checks.problems(project / "lanes.yaml", files=lambda repo, path: good) == []


def test_the_default_reader_asks_the_lane_s_own_forge_for_the_base_branch_s_file(project, monkeypatch):
    from airlock_engine import lane_images
    seed = project.parent / "seed"
    (seed / "images").mkdir()
    for role in ("dev", "run"):
        (seed / "images" / f"{role}.Dockerfile").write_text("ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\n")
    git(seed, "add", ".")
    git(seed, "commit", "-q", "-m", "images")
    git(seed, "push", "-q", str(project / "origin.git"), "main")
    text = LANES.replace("    graph:      default\n",
                         "    images:     {dev: images/dev.Dockerfile, run: images/run.Dockerfile}\n    graph:      default\n", 1)
    (project / "lanes.yaml").write_text(text)
    monkeypatch.setattr(lane_images.layers, "tag", lambda text: "airlock-layer:0")
    monkeypatch.setattr(lane_images.layers, "missing", lambda name: None)
    assert checks.problems(project / "lanes.yaml") == []
```

(Add `git` to that file's import from `engine_helpers`.)

Run them — expected: the first fails with `TypeError: problems() got an unexpected keyword argument 'files'`.

In `checks.py`, add `lane_images` to the `from .` import, the parameter `files: Callable[[lanes.Repo, str], str | None] | None = None` to `problems`, and, just before the final `if why := image.stale():`:

```python
    # Asked only when the base image is right: a layer's name follows the base, so a stale base makes every
    # layer look unbuilt, and one line saying so is enough.
    stale = image.stale()
    if stale is None:
        def read_from(repo: lanes.Repo) -> Callable[[str], str | None]:
            if files is not None:
                return lambda path: files(repo, path)
            return lambda path: forge.for_repo(repo.forge).read_file(repo.name, repo.base, path)

        for name, lane in config.lanes.items():
            found += lane_images.resolve(f"lane {name}", lane.images, read_from(lane.repo))[1]
    if stale:
        found.append(stale)
    return found
```

and delete the old `if why := image.stale(): found.append(why)` and `return found`. Extend the docstring: "`files` reads a file from a repo's base branch; None means the lane's own forge."

Run: `uv run pytest -q engine/tests/test_checks.py` — expected: all pass (the existing stale-image test still sees exactly one line).

- [ ] **Step 4: `prepare` names the images from its own clone; the worker and the validation use them. Test first**

In `engine/tests/engine_helpers.py`, `FakeSandboxes.open_worker` and `.validate` take the new keywords and record them:

```python
    def open_worker(self, *, bundle, branch, identity, spec, credential, on_start, meter=None, image=None, packages=()):
```
and add `"image": image, "packages": tuple(packages)` to the dict appended to `self.opened`;

```python
    def validate(self, *, bundle, build_cmd, built_dir, holdouts, out, label, test_limit, max_mb, on_start,
                 build_image=None, test_image=None, packages=(), build_limit=1800):
```
and add `"build_image": build_image, "test_image": test_image, "packages": tuple(packages), "build_limit": build_limit` to the dict appended to `self.validated`.

Add to `engine/tests/engine_helpers.py` (several test files use it):

```python
def with_images(project, monkeypatch, *, missing=None):
    """Give the toy lane two image definitions on its base branch and one package host; no image is really built."""
    from airlock_engine import lane_images
    seed = project.parent / "seed"
    (seed / "images").mkdir()
    (seed / "images" / "dev.Dockerfile").write_text("ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\nRUN echo dev\n")
    (seed / "images" / "run.Dockerfile").write_text("ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\n")
    git(seed, "add", ".")
    git(seed, "commit", "-q", "-m", "images")
    git(seed, "push", "-q", str(project / "origin.git"), "main")
    text = (project / "lanes.yaml").read_text().replace(
        "    graph:      default\n",
        "    images:     {dev: images/dev.Dockerfile, run: images/run.Dockerfile}\n"
        "    packages:   [packages.example]\n    graph:      default\n", 1)
    (project / "lanes.yaml").write_text(text)
    monkeypatch.setattr(lane_images.layers, "tag", lambda text: "airlock-layer:dev" if "echo dev" in text else "airlock-layer:run")
    monkeypatch.setattr(lane_images.layers, "missing", lambda name: missing)
```

Add to `engine/tests/test_stages_host.py`, with `with_images` added to its import from `engine_helpers`:

```python
def test_prepare_names_the_lane_s_images_from_the_base_commit_in_its_own_clone(project, tmp_path, monkeypatch):
    with_images(project, monkeypatch)
    ctx = make_context(project, sandboxes=FakeSandboxes(tmp_path / "boxes"))
    signal, output = run(ctx, "prepare")
    assert signal == "ready" and output["lane_images"] == {"dev": "airlock-layer:dev", "run": "airlock-layer:run"}


def test_prepare_faults_when_an_image_is_not_built_for_the_base_commit(project, tmp_path, monkeypatch):
    with_images(project, monkeypatch, missing="the image airlock-layer:x is not built")
    ctx = make_context(project, sandboxes=FakeSandboxes(tmp_path / "boxes"))
    with pytest.raises(Fault) as caught:
        run(ctx, "prepare")
    assert caught.value.kind == "misconfigured" and "run `airlock images`" in str(caught.value)


def test_a_lane_without_images_prepares_as_before(project, tmp_path):
    ctx = make_context(project, sandboxes=FakeSandboxes(tmp_path / "boxes"))
    assert run(ctx, "prepare")[1]["lane_images"] == {"dev": None, "run": None}


def test_validate_builds_on_the_dev_image_with_the_package_hosts_and_tests_on_the_run_image(project, tmp_path, monkeypatch):
    with_images(project, monkeypatch)
    boxes = FakeSandboxes(tmp_path / "boxes")
    boxes.cards = [{"AC-01": "met", "AC-02": "met"}]
    ctx = make_context(project, sandboxes=boxes)
    run(ctx, "prepare")
    ctx.outputs[("collect", 1)] = {"after": ctx.out("prepare")["base_commit"]}
    run(ctx, "validate", iteration=1)
    said = boxes.validated[0]
    assert (said["build_image"], said["test_image"]) == ("airlock-layer:dev", "airlock-layer:run")
    assert said["packages"] == ("packages.example",) and said["build_limit"] == 30 * 60
```

Add to `engine/tests/test_stages_worker.py`:

```python
def test_the_worker_sandbox_starts_from_the_dev_image_with_the_lane_s_package_hosts(project, tmp_path, monkeypatch):
    from engine_helpers import with_images
    with_images(project, monkeypatch)
    boxes = FakeSandboxes(tmp_path / "boxes")
    boxes.rounds = [commits("a.txt")]
    ctx = make_context(project, sandboxes=boxes)
    drive(ctx, "intake")
    drive(ctx, "prepare")
    drive(ctx, "implement", 1)
    assert boxes.opened[0]["image"] == "airlock-layer:dev" and boxes.opened[0]["packages"] == ("packages.example",)
```

Run: `uv run pytest -q engine/tests/test_stages_host.py engine/tests/test_stages_worker.py -k "image or package or prepares_as_before"` — expected: 5 failed (`KeyError: 'lane_images'` and missing keys).

Implement.

`stages/prepare.py`:

```python
"""Makes the host's own clean clone of the repo and the ticket's branch in it. Nothing is pushed yet."""
from __future__ import annotations

from .. import gitio, lane_images
from ..context import Context
from ..faults import Fault
from ..graph import StageNode


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    clone = ctx.folder / "clone.git"
    base = ctx.services.forge.clone(ctx.lane.repo.name, ctx.lane.repo.base, clone)
    branch = f"ticket/{ctx.run_id}"
    gitio.set_branch(clone, branch, base)
    # The lane's images are named from the base commit in this clone, the same commit the ticket's branch starts
    # at. `airlock check` asked the forge the same question before the run; this is the answer the run goes by.
    images, wrong = lane_images.resolve("the lane", ctx.lane.images, lambda path: gitio.show(clone, base, path))
    if wrong:
        raise Fault("misconfigured", wrong[0])
    # Which image this run's sandboxes start from, so a result can be traced to the harness that judged it.
    return "ready", {"clone": str(clone), "branch": branch, "base_commit": base,
                     "image": ctx.services.sandboxes.image(), "lane_images": images}
```

`stages/implement.py`, in the `open_worker(...)` call, add two keywords after `on_start=named,`:

```python
            image=(prepared.get("lane_images") or {}).get("dev"), packages=ctx.lane.packages,
```

`stages/validate.py`, in the `validate(...)` call, add after `max_mb=ctx.lane.build.max_mb,`:

```python
            build_image=(ctx.out("prepare").get("lane_images") or {}).get("dev"),
            test_image=(ctx.out("prepare").get("lane_images") or {}).get("run"),
            packages=ctx.lane.packages, build_limit=ctx.lane.budgets.stage_minutes * 60,
```

(`.get(...) or {}`: a run started before this change has no such key, and is carried on with the base image.)

`sandboxes.py`, class `Real`:

```python
    def open_worker(self, *, bundle: Path, branch: str, identity: tuple[str, str], spec: Path,
                    credential: lanes.Credential | None, on_start: Callable[[str], None],
                    meter: dict | None = None, image: str | None = None,
                    packages: Sequence[str] = ()) -> session.WorkerSession:
```
with its last line becoming

```python
        return session.open_worker(bundle=bundle, branch=branch, identity=identity, spec=spec, credential=held,
                                   on_start=on_start, policy=self.policy(meter, packages),
                                   image=image or paths.IMAGE)

    def policy(self, meter: dict | None, packages: Sequence[str] = ()) -> str | None:
        """The worker policy's text when it differs from the file: with the meter attached, or package hosts open."""
        return policies.worker(meter=meter, packages=packages) if meter is not None or packages else None

    def validate(self, *, bundle: Path, build_cmd: str, built_dir: str, holdouts: Path, out: Path, label: str,
                 test_limit: int, max_mb: int, on_start: Callable[[str, str], None],
                 build_image: str | None = None, test_image: str | None = None, packages: Sequence[str] = (),
                 build_limit: int = 1800) -> int:
        return launcher.validate(bundle=bundle, build_cmd=build_cmd, built_dir=built_dir, holdouts=holdouts,
                                 out=out, label=label, test_limit=test_limit, max_mb=max_mb, on_start=on_start,
                                 image=build_image or paths.IMAGE, test_image=test_image,
                                 build_policy=policies.build(packages) if packages else None,
                                 build_limit=build_limit)
```

Import `paths` from `airlock_sandbox` and `Sequence` from `collections.abc`. If another module calls `Real.policy(meter)` with one argument, it still works.

Run: `uv run pytest -q engine` — expected: all pass.

- [ ] **Step 5: The command `airlock images`, test first**

Add to `engine/tests/test_cli.py`:

```python
def test_images_builds_the_lane_s_two_definitions_from_the_base_branch_and_prints_their_names(project, monkeypatch, capsys):
    from engine_helpers import with_images
    with_images(project, monkeypatch)
    built: list[str] = []
    monkeypatch.setattr(cli.layers, "build", lambda text: built.append(text) or f"airlock-layer:{len(built)}")
    assert cli.main(["images", "--lanes", str(project / "lanes.yaml"), "--lane", "toy"]) == 0
    assert capsys.readouterr().out == "dev: airlock-layer:1\nrun: airlock-layer:2\n"
    assert "echo dev" in built[0] and "echo dev" not in built[1]


def test_images_says_what_stops_it_and_builds_nothing_more(project, monkeypatch, capsys):
    from engine_helpers import with_images
    with_images(project, monkeypatch)

    def refuse(text):
        raise cli.layers.LayerError("docker build ended with exit status 1")
    monkeypatch.setattr(cli.layers, "build", refuse)
    assert cli.main(["images", "--lanes", str(project / "lanes.yaml"), "--lane", "toy"]) == 2
    assert "lane toy: images.dev: docker build ended with exit status 1" in capsys.readouterr().err
    assert cli.main(["images", "--lanes", str(project / "lanes.yaml"), "--lane", "nope"]) == 2


def test_images_on_a_lane_with_none_says_so(project, capsys):
    assert cli.main(["images", "--lanes", str(project / "lanes.yaml"), "--lane", "toy"]) == 0
    assert capsys.readouterr().out == "lane toy names no images; its sandboxes start from the airlock base\n"
```

In `cli.py`: add `from airlock_sandbox import layers` and `forge` to the `from .` import; in `_parser`:

```python
    images = commands.add_parser("images", parents=[common], help="build a lane's images from its base branch")
    images.add_argument("--lane", required=True)
```

and in `_main`, after `config = lanes.load(args.lanes)`:

```python
    if args.command == "images":
        return _images(config, args.lane)
```

with

```python
def _images(config: lanes.Config, name: str) -> int:
    """Build the lane's dev and run images from the definitions on its base branch."""
    if name not in config.lanes:
        return _fail(f"there is no lane {name}")
    lane = config.lanes[name]
    if lane.images is None:
        _say(f"lane {name} names no images; its sandboxes start from the airlock base")
        return 0
    source = forge.for_repo(lane.repo.forge)
    for role in ("dev", "run"):
        path = getattr(lane.images, role)
        try:
            text = source.read_file(lane.repo.name, lane.repo.base, path)
        except forge.Unreachable as exc:
            return _fail(f"lane {name}: images.{role}: {path} could not be read from the base branch: "
                         f"{watch.one_line(exc, watch.LONG)}")
        if text is None:
            return _fail(f"lane {name}: images.{role}: {path} is not on the base branch")
        try:
            _say(f"{role}: {layers.build(text)}")
        except layers.LayerError as exc:
            return _fail(f"lane {name}: images.{role}: {watch.one_line(exc, watch.LONG)}")
    return 0
```

Run: `uv run pytest -q engine/tests/test_cli.py` — expected: all pass.

- [ ] **Step 6: Document it**

In `docs/interfaces.md`: add `airlock images  [--lanes FILE] --lane NAME` to the command list and a row to the command table ("Builds the lane's dev and run images from the definitions on its base branch, checks the harness inside each, and prints their names. A lane with no `images` has nothing to build."); to the `check` row add "A lane whose dev or run image is not built for the definition now on its base branch is a problem: the line says to run `airlock images`."; under the lane file, a paragraph:

> **A lane's images.** `images.dev` is the image the worker sandbox and the build sandbox start from; `images.run` is the test sandbox's. Each is a definition file in the repository that begins `ARG AIRLOCK_BASE` and `FROM ${AIRLOCK_BASE}` and has no other `FROM`. The host reads both from the base branch, never from a ticket's branch, and builds each with no build context, so a definition cannot copy files from the repository. An image is named `airlock-layer:` and a hash of its definition, the base image's id and the harness; when any of the three changes it must be built again. After building, the harness inside the image is compared with this checkout's, and an image that changed it is removed. `ENV` lines in a definition do not reach commands run in a sandbox (measured 7 December 2026): programs must be on the default path, and anything else is set by the command itself. `packages` opens the named hosts to the worker sandbox and the build sandbox for `GET` and `HEAD` only, to every program in them; the test sandbox has no network whatever the lane says.

- [ ] **Step 7: Run both halves of the default suite, then commit**

Run: `uv run pytest -q harness images tools` then `uv run pytest -q engine`
Expected: all pass.

```bash
uv run python tools/check_generic.py
git add engine docs/interfaces.md
git commit -m "Engine: a lane's sandboxes start from its own images, built from the base branch, with its package hosts"
```

---

### Task 6: The project contract: one source for the document, the worker's brief and `airlock init`

**Files:**
- Create: `engine/src/airlock_engine/contract.py`
- Create: `engine/src/airlock_engine/templates/lanes.yaml`, `templates/image.Dockerfile`, `templates/build.sh`
- Create: `docs/project-contract.md` (written by a test helper from `contract.document()`; never edited by hand)
- Modify: `engine/src/airlock_engine/crossing.py`, `engine/src/airlock_engine/prompts/implement.md`, `prompts/repair.md`
- Modify: `engine/src/airlock_engine/tickets.py` (`entry_points`), `engine/src/airlock_engine/stages/implement.py`, `engine/src/airlock_engine/checks.py` (one note), `engine/src/airlock_engine/cli.py` (`init`)
- Modify: `tools/check_generic.py`, `docs/interfaces.md`
- Test: `engine/tests/test_contract.py` (new), `engine/tests/test_crossing.py`, `engine/tests/test_tickets.py`, `engine/tests/test_cli.py`, `engine/tests/test_checks.py`, `tools/test_check_generic.py`

**Interfaces:**
- Consumes: `lanes.Lane` with `images`, `packages`, `lock` (Task 2).
- Produces:
  - `tickets.entry_points(holdouts: Path) -> tuple[tuple[str, str], ...]`: each entry point's name and its path inside the built folder, in name order. Raises `TicketError` when the manifest cannot be read or a name or path is not plain.
  - `contract.RULES: tuple[contract.Rule, ...]`; `contract.document() -> str`; `contract.brief(lane: lanes.Lane, entry_points: Sequence[tuple[str, str]]) -> str`.
  - `crossing.first_prompt(ticket_body, build_command, contract="")` and `crossing.repair_prompt(ticket_body, build_command, crossed, contract="")`; the prompts carry a `@CONTRACT@` marker.
  - The command `airlock init DIR [--lane NAME]`.
  - `check_generic.LANGUAGE` and `check_generic.GENERIC_ONLY`.

- [ ] **Step 1: The check that keeps the contract free of languages, test first**

Add to `tools/test_check_generic.py` (it has `repo(tmp_path, files)` and `run(root)` already), with `import pytest` at the top:

```python
@pytest.mark.parametrize("path", ["engine/src/airlock_engine/contract.py", "engine/src/airlock_engine/templates/build.sh",
                                  "engine/src/airlock_engine/prompts/implement.md", "docs/project-contract.md"])
@pytest.mark.parametrize("word", ["Python", "pip", "uv", "Rust", "cargo", "crates", "npm", "Node", "Maven", "golang"])
def test_the_contract_the_templates_and_the_prompts_name_no_language_or_package_manager(tmp_path, path, word):
    proc = run(repo(tmp_path, {path: f"install it with {word} first\n"}))
    assert proc.returncode == 1
    assert proc.stdout.splitlines() == [f"{path}:1: names '{word}': the project contract must not name a language"]


def test_a_language_s_name_elsewhere_is_no_business_of_the_check(tmp_path):
    proc = run(repo(tmp_path, {"images/Dockerfile": "RUN uv python install 3.14\n",
                               "engine/src/airlock_engine/contract.py": "# the groups of rules, uvula, nodes\n"}))
    assert proc.returncode == 0
```

Run: `uv run pytest -q tools/test_check_generic.py` — expected: the 40 parametrised cases fail (exit status 0, nothing printed); the last passes already.

In `tools/check_generic.py`, below `SKIP`:

```python
# The project contract is for any project: these files must not name a language, a package manager or a toolchain.
LANGUAGE = re.compile(r"\b(python|pip|pypi|uv|rust|cargo|crates?|npm|node|nodejs|java|maven|gradle|golang|ruby|gems?|"
                      r"dotnet|nuget|php|composer)\b", re.I)
GENERIC_ONLY = ("engine/src/airlock_engine/contract.py", "engine/src/airlock_engine/templates/",
                "engine/src/airlock_engine/prompts/", "docs/project-contract.md")
```

and in `find`, inside the loop over lines, after the `BANNED` check:

```python
            if rel.startswith(GENERIC_ONLY) and (named := LANGUAGE.search(line)):
                hits.append(f"{rel}:{number}: names '{named.group(0)}': the project contract must not name a language")
```

Run again — expected: pass. Run `uv run python tools/check_generic.py` — expected: `check_generic: clean`.

- [ ] **Step 2: `tickets.entry_points`, test first**

Add to `engine/tests/test_tickets.py`:

```python
def test_entry_points_are_the_manifest_s_names_and_paths_in_name_order(tmp_path):
    (tmp_path / "airlock.yaml").write_text("project: thing\ncriteria: [AC-01]\nentry_points:\n  zed: bin/zed\n  alpha: tools/alpha-1.0\n")
    assert tickets.entry_points(tmp_path) == (("alpha", "tools/alpha-1.0"), ("zed", "bin/zed"))


@pytest.mark.parametrize("entry", ["a b: bin/x", "x: ../bin/x", "x: /bin/x", "x: 'bin/x y'", "x: \"bin/`id`\"", "x: 5"])
def test_an_entry_point_that_is_not_a_plain_name_and_path_is_refused_without_quoting_it(tmp_path, entry):
    (tmp_path / "airlock.yaml").write_text(f"project: thing\ncriteria: [AC-01]\nentry_points:\n  {entry}\n")
    with pytest.raises(tickets.TicketError) as caught:
        tickets.entry_points(tmp_path)
    assert str(caught.value).endswith("airlock.yaml: an entry point's name or path is not plain")
```

Run — expected: `AttributeError`. In `tickets.py`, add:

```python
ENTRY_PATH = re.compile(r"[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*")


def entry_points(holdouts: Path) -> tuple[tuple[str, str], ...]:
    """Each program the hidden tests start: its name, and its path inside the built folder. These cross to a
    worker, so each must be plain: a name as a ticket id is, and a relative path of plain parts with no `..`."""
    manifest = holdouts / "airlock.yaml"
    try:
        data = yaml.safe_load(manifest.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, yaml.YAMLError):
        raise TicketError(f"{manifest}: cannot be read") from None
    found = data.get("entry_points") if isinstance(data, dict) else None
    if not isinstance(found, dict):
        raise TicketError(f"{manifest}: needs entry_points")
    for name, path in found.items():
        plain = (isinstance(name, str) and NAME.fullmatch(name) and isinstance(path, str)
                 and ENTRY_PATH.fullmatch(path) and ".." not in path.split("/"))
        if not plain:
            raise TicketError(f"{manifest}: an entry point's name or path is not plain")
    return tuple(sorted(found.items()))
```

Run — expected: pass.

- [ ] **Step 3: The contract, test first**

Create `engine/tests/test_contract.py`:

```python
"""The project contract: the document, the worker's brief and the committed copy all come from one place."""
from pathlib import Path

from airlock_engine import contract, lanes
from engine_helpers import LANES

DOC = Path(__file__).resolve().parents[2] / "docs" / "project-contract.md"


def lane(project, extra: str = "") -> lanes.Lane:
    (project / "lanes.yaml").write_text(LANES.replace("    graph:      default\n", f"{extra}    graph:      default\n", 1))
    return lanes.load(project / "lanes.yaml").lanes["toy"]


def test_the_committed_document_is_what_the_contract_renders():
    assert DOC.read_text() == contract.document(), "run: uv run python -m airlock_engine.contract > docs/project-contract.md"


def test_the_document_has_a_section_for_every_rule_and_every_rule_speaks_to_people():
    text = contract.document()
    for rule in contract.RULES:
        assert f"## {rule.title}\n" in text and rule.people.strip() in text


def test_the_brief_for_a_bare_lane_gives_the_build_the_built_folder_and_that_there_is_no_network(project):
    said = contract.brief(lane(project), [("thing", "bin/thing")])
    assert "`sh build.sh`" in said and "`out`" in said and "200 MB" in said
    assert "- `thing`: `out/bin/thing`" in said
    assert "There is no network" in said and "image definition" not in said and "lock file" not in said


def test_the_brief_names_the_package_hosts_the_lock_file_and_the_image_definitions_when_the_lane_has_them(project):
    said = contract.brief(lane(project, "    images:     {dev: images/dev.Dockerfile, run: images/run.Dockerfile}\n"
                                        "    packages:   [packages.example, files.packages.example]\n"
                                        "    lock:       deps.lock\n"), [])
    assert "`packages.example`, `files.packages.example`" in said and "downloads only" in said
    assert "`deps.lock`" in said and "There is no network" not in said
    assert "`images/dev.Dockerfile`" in said and "`images/run.Dockerfile`" in said
    assert "only after a person has merged it" in said
    assert "tests start these programs" not in said      # no entry points were given


def test_the_brief_leaves_no_placeholder_unfilled_and_every_line_is_a_rule_s(project):
    said = contract.brief(lane(project, "    packages:   [packages.example]\n"), [("thing", "bin/thing")])
    assert "{" not in said and "}" not in said and said.endswith("\n")
```

Run — expected: import error.

Create `engine/src/airlock_engine/contract.py`:

```python
"""What a project must provide for a lane to run. The document for people and the brief a worker is given are
both made from the rules here, so the two cannot say different things. Nothing here names a language, a package
manager or a toolchain: those belong to the project (tools/check_generic.py holds this file to it)."""
from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import dataclass

from . import lanes

Told = Callable[[lanes.Lane, Sequence[tuple[str, str]]], str | None]


@dataclass(frozen=True)
class Rule:
    title: str
    people: str   # the paragraph in docs/project-contract.md
    worker: Told  # the worker's sentence for a lane, or None when the rule does not apply to it


def _build(lane: lanes.Lane, entry: Sequence[tuple[str, str]]) -> str:
    return (f"Your commit is built with `{lane.build.command}`, run in the top folder of the repository, in a fresh "
            f"sandbox that holds only your commit. It must leave the finished program in `{lane.build.built_dir}`, "
            f"no larger than {lane.build.max_mb} MB.")


def _alone(lane: lanes.Lane, entry: Sequence[tuple[str, str]]) -> str:
    return (f"Only `{lane.build.built_dir}` is taken to where the program is tested: a different image, with no "
            f"network and none of your build tools. Everything the program needs when it runs, its dependencies "
            f"included, must be inside `{lane.build.built_dir}`.")


def _entry(lane: lanes.Lane, entry: Sequence[tuple[str, str]]) -> str | None:
    if not entry:
        return None
    listed = "".join(f"\n- `{name}`: `{lane.build.built_dir}/{path}`" for name, path in entry)
    return f"The tests start these programs, which the build must leave executable at these paths:{listed}"


def _network(lane: lanes.Lane, entry: Sequence[tuple[str, str]]) -> str:
    if not lane.packages:
        return "There is no network, for you or for the build. Use only what is already installed."
    hosts = ", ".join(f"`{host}`" for host in lane.packages)
    return (f"You and the build can download from {hosts} (downloads only). Nothing else on the network can be "
            "reached, from any program.")


def _lock(lane: lanes.Lane, entry: Sequence[tuple[str, str]]) -> str | None:
    if not lane.packages:
        return None
    where = f" at `{lane.lock}`" if lane.lock else ""
    return (f"Name every dependency, at an exact version, in a lock file{where}, and commit it: the build then "
            "fetches exactly what you tested with, and a reviewer sees what was added.")


def _environment(lane: lanes.Lane, entry: Sequence[tuple[str, str]]) -> str:
    return ("Environment variables set in an image definition do not reach your commands or the build, and "
            "programs are found on the default path only. Set what your tools need inside the build command or "
            "its script. The repository and `/tmp` are the only places you can write: keep caches there.")


def _images(lane: lanes.Lane, entry: Sequence[tuple[str, str]]) -> str | None:
    if lane.images is None:
        return None
    return (f"The project's two image definitions are `{lane.images.dev}` (where you and the build run) and "
            f"`{lane.images.run}` (where the finished program is tested). You may change them in your commit, but "
            "a change takes effect only after a person has merged it: this run uses the images as they are on the "
            "base branch. If you need something they lack, say so in your summary.")


RULES: tuple[Rule, ...] = (
    Rule("The build command",
         "`build.command` is run in the repository's top folder, in a fresh sandbox that holds one commit and "
         "nothing else, for at most `budgets.stage_minutes`. It must leave the finished program in "
         "`build.built_dir`, no larger than `build.max_mb` megabytes. A build that fails, or leaves no such folder, "
         "is the work's own failure, and the worker is shown the end of its output.", _build),
    Rule("The built folder stands alone",
         "Only `build.built_dir` is carried to the test sandbox. That sandbox starts from the run image, has no "
         "network, and holds none of the build's tools. Everything the program needs when it runs, its "
         "dependencies included, must be in the built folder or in the run image.", _alone),
    Rule("Entry points",
         "The hidden tests start the program by the paths their manifest names, relative to the built folder. The "
         "worker is told those names and paths, and nothing else about the tests.", _entry),
    Rule("Package hosts",
         "`packages` lists the hosts the worker sandbox and the build sandbox may download from. They are open for "
         "downloads only, to every program in those two sandboxes. Nothing else on the network is reachable, and "
         "the test sandbox has no network whatever the lane says. A lane that lists none has no network at all.",
         _network),
    Rule("The lock file",
         "A project that downloads dependencies commits a lock file that names each at an exact version, so that "
         "the build fetches what the worker tested with. `lock` gives its path; a pull request then says whether "
         "it changed.", _lock),
    Rule("The environment in a sandbox",
         "`ENV` lines in an image definition do not reach commands run in a sandbox. Programs are found on the "
         "default path (`/usr/local/sbin`, `/usr/local/bin`, `/usr/sbin`, `/usr/bin`, `/sbin`, `/bin`), so an image "
         "puts its tools there, and anything else is set inside the build command or its script. A worker and a "
         "build may read `/usr`, `/lib`, `/etc`, `/bin` and `/sbin`, and write the repository and `/tmp`. The base "
         "image also holds what airlock itself needs to run; a project must not rely on it, and names what it "
         "needs in its own definitions.", _environment),
    Rule("The two images",
         "`images.dev` is the definition of the image the worker and the build run in; `images.run` is the image "
         "the finished program is tested in. Each begins `ARG AIRLOCK_BASE` and `FROM ${AIRLOCK_BASE}` and has no "
         "other `FROM`. Each is built with no build context, so it cannot copy files from the repository. The host "
         "builds both from the base branch, with `airlock images`, and never from a ticket's branch: a worker may "
         "propose a change to either in its pull request, and it takes effect once a person has merged it and "
         "built the images again. An image that changes the harness under `/opt/airlock` is refused.", _images),
)

HEAD = ("# What a project provides\n\n"
        "Written from `airlock_engine/contract.py`; do not edit by hand. `airlock init` puts a copy in a new "
        "project. Each section is a rule the project must keep for a lane to run; the worker is told the same "
        "rules, filled in from the lane, at the start of every stage.\n")


def document() -> str:
    """docs/project-contract.md."""
    return HEAD + "".join(f"\n## {rule.title}\n\n{rule.people}\n" for rule in RULES)


def brief(lane: lanes.Lane, entry_points: Sequence[tuple[str, str]]) -> str:
    """What the worker is told the project must provide, for this lane. The lane's own values go in as written:
    they are the owner's. The entry points are the hidden tests' and were checked plain before they got here."""
    said = [text for rule in RULES if (text := rule.worker(lane, entry_points)) is not None]
    return "\n\n".join(said) + "\n"


if __name__ == "__main__":
    print(document(), end="")
```

Write the document: `uv run python -m airlock_engine.contract > docs/project-contract.md`.

Run: `uv run pytest -q engine/tests/test_contract.py` — expected: pass. Run `uv run python tools/check_generic.py` — expected: clean (if it names a word in `contract.py`, reword the sentence; do not widen the check).

- [ ] **Step 4: The brief crosses to the worker, test first**

Add to `engine/tests/test_crossing.py`:

```python
def test_both_prompts_carry_the_contract_brief_once_and_leave_no_marker(tmp_path):
    brief = "Your commit is built with `sh build.sh`.\n\nThere is no network.\n"
    first = crossing.first_prompt(TICKET, "sh build.sh", brief)
    repair = crossing.repair_prompt(TICKET, "sh build.sh", crossing.NoCommit(), brief)
    for prompt in (first, repair):
        assert prompt.count("There is no network.") == 1 and "@CONTRACT@" not in prompt
        assert "What the project must provide" in prompt
    assert "@CONTRACT@" not in crossing.first_prompt(TICKET, "sh build.sh")


def test_a_marker_inside_the_brief_or_the_ticket_is_never_filled_in():
    prompt = crossing.first_prompt("see @CONTRACT@ and @BUILD@", "sh build.sh", "run @TICKET@ now")
    assert "see @CONTRACT@ and @BUILD@" in prompt and "run @TICKET@ now" in prompt
```

Run — expected: `TypeError` (three arguments).

In `crossing.py`: `MARKER = re.compile(r"@(TICKET|BUILD|RESULT|CONTRACT)@")`; `_fill(template, ticket_body, build_command, result="", contract="")` adds `"CONTRACT": contract.rstrip("\n")` to `values`; `first_prompt(ticket_body, build_command, contract="")` and `repair_prompt(ticket_body, build_command, crossed, contract="")` pass it on. Add to the module docstring's list: "- the project contract's brief (contract.brief): the lane's build command, built folder, size cap, package hosts, lock file path and image definition paths, which are the owner's, and the names and paths of the hidden tests' entry points, checked plain by tickets.entry_points."

In both `prompts/implement.md` and `prompts/repair.md`, after the ticket block (the second `---` line and the blank line after it), add:

```
What the project must provide, and where your work runs:

@CONTRACT@

```

In `stages/implement.py`, `given`: replace the two lines that set `body, build` and `text` with

```python
    body, build = ctx.ticket().body, ctx.lane.build.command
    try:
        brief = contract.brief(ctx.lane, tickets.entry_points(ctx.lane.holdouts))
    except tickets.TicketError:
        # The manifest's own words are never kept: the fault is fixed text.
        raise Fault("holdouts_faulty", "an entry point in the hidden tests' manifest cannot be told to a worker") from None
    text = (crossing.first_prompt(body, build, brief) if crossed is None
            else crossing.repair_prompt(body, build, crossed, brief))
```

and import `contract` and `tickets` from `..`. Add to `engine/tests/test_stages_worker.py`:

```python
def test_the_worker_is_told_the_contract_for_its_lane_and_the_entry_points_by_name_and_path_only(project, tmp_path):
    boxes = FakeSandboxes(tmp_path / "boxes")
    boxes.rounds = [commits("a.txt")]
    ctx = make_context(project, sandboxes=boxes)
    drive(ctx, "intake")
    drive(ctx, "prepare")
    drive(ctx, "implement", 1)
    told = boxes.commands[0][2]         # the prompt, as this file's other tests read it
    assert "- `thing`: `out/bin/thing`" in told and "There is no network" in told
    assert "AC-03" not in told           # a criterion outside the gate is not named
```

Run: `uv run pytest -q engine/tests/test_crossing.py engine/tests/test_stages_worker.py` — expected: pass. The two `sandbox`-marked files that compare prompts call `crossing` themselves and need no change.

- [ ] **Step 5: `airlock init`, test first**

Add to `engine/tests/test_cli.py`:

```python
def test_init_writes_a_skeleton_that_loads_and_names_no_product(tmp_path, capsys):
    from airlock_engine import contract, lanes
    target = tmp_path / "new"
    assert cli.main(["init", str(target), "--lane", "thing"]) == 0
    assert sorted(p.relative_to(target).as_posix() for p in target.rglob("*") if p.is_file()) == [
        "PROJECT-CONTRACT.md", "build.sh", "images/dev.Dockerfile", "images/run.Dockerfile", "lanes.yaml",
        "spec/.gitkeep", "tickets/.gitkeep"]
    lane = lanes.load(target / "lanes.yaml").lanes["thing"]
    assert lane.images.dev == "images/dev.Dockerfile" and lane.packages == () and lane.credential is None
    assert (target / "PROJECT-CONTRACT.md").read_text() == contract.document()
    assert (target / "images" / "dev.Dockerfile").read_text() == (target / "images" / "run.Dockerfile").read_text()
    assert (target / "images" / "dev.Dockerfile").read_text().startswith("ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\n")
    assert "no build yet" in (target / "build.sh").read_text()
    assert "next:" in capsys.readouterr().out


def test_init_never_writes_over_a_file_that_is_there(tmp_path, capsys):
    (tmp_path / "lanes.yaml").write_text("mine\n")
    assert cli.main(["init", str(tmp_path)]) == 2
    assert (tmp_path / "lanes.yaml").read_text() == "mine\n" and not (tmp_path / "build.sh").exists()
    assert "lanes.yaml is already there" in capsys.readouterr().err
```

Create `engine/src/airlock_engine/templates/lanes.yaml`:

```yaml
# Made by `airlock init`. PROJECT-CONTRACT.md says what each setting asks of the project.
#   airlock check  --lanes lanes.yaml              what is still missing
#   airlock images --lanes lanes.yaml --lane @LANE@   build the two images from the base branch
#   airlock run    --lanes lanes.yaml --lane @LANE@   run the next ticket
version: 1
lanes:
  @LANE@:
    repo:       {forge: github, name: OWNER/REPO, base: main}   # or {forge: local, name: path/to/bare.git, base: main}
    commit:     {name: airlock worker, email: worker@example.invalid}   # the identity the worker commits with
    spec:       spec                         # folder in the repo, handed to the worker
    holdouts:   ../holdouts                  # the hidden tests: on the host only, never inside this repository
    build:      {command: "sh build.sh", built_dir: out}
    tickets:    tickets
    images:     {dev: images/dev.Dockerfile, run: images/run.Dockerfile}
    packages:   []                           # hosts the worker and the build may download from
    # lock:     PATH                         # the lock file, once the project has one
    # credential: {kind: subscription, file: ~/.config/airlock/claude-token}   # without one the worker has no model
    budgets:    {iterations: 4, ticket_usd: 5.00, stage_minutes: 30}
    graph:      default
graphs:
  default:
    - {stage: intake, stop_on: [refused]}
    - {stage: prepare}
    - loop: build
      max: iterations
      body:
        - {stage: implement, model: claude-sonnet-5-5, max_turns: 60, session: continue, fresh_after: 2}
        - {stage: collect,  repeat_on: [no_commit]}
        - {stage: validate, repeat_on: [build_failed]}
        - {stage: filter,   stop_on: [untestable]}
      until: {filter: passed}
    - choice: build
      converged: [{stage: deliver}]
      exhausted: [{fail: attempts_exhausted}]
```

`templates/image.Dockerfile`:

```dockerfile
ARG AIRLOCK_BASE
FROM ${AIRLOCK_BASE}
# Add RUN lines that install what the project needs. Put programs in /usr/local/bin: ENV lines do not reach a
# sandbox. There is no build context, so nothing can be copied in from the repository. Leave /opt/airlock alone.
```

`templates/build.sh`:

```sh
#!/bin/sh
# The lane's build command. It must leave the finished program, with everything it needs at run time, in out/.
echo "no build yet: the first ticket writes this script" >&2
exit 1
```

In `cli.py`: add `contract` to the `from .` import; in `_parser`:

```python
    init = commands.add_parser("init", help="write a new project's skeleton: lane file, image definitions, contract")
    init.add_argument("dir", type=Path)
    init.add_argument("--lane", default="main", help="the lane's name (default: main)")
```

in `_main`, before `config = lanes.load(args.lanes)`:

```python
    if args.command == "init":
        return _init(args.dir, args.lane)
```

and

```python
TEMPLATES = Path(__file__).parent / "templates"


def _init(target: Path, lane: str) -> int:
    """Write a project's skeleton into target. Nothing that is already there is written over."""
    if not tickets.NAME.fullmatch(lane):
        return _fail("a lane's name is 1 to 64 characters from A-Z a-z 0-9 . _ -")
    image = (TEMPLATES / "image.Dockerfile").read_text()
    files = {"lanes.yaml": (TEMPLATES / "lanes.yaml").read_text().replace("@LANE@", lane),
             "images/dev.Dockerfile": image, "images/run.Dockerfile": image,
             "build.sh": (TEMPLATES / "build.sh").read_text(),
             "tickets/.gitkeep": "", "spec/.gitkeep": "", "PROJECT-CONTRACT.md": contract.document()}
    if there := sorted(name for name in files if (target / name).exists()):
        return _fail(*(f"{target / name} is already there; nothing was written" for name in there))
    for name, text in files.items():
        (target / name).parent.mkdir(parents=True, exist_ok=True)
        (target / name).write_text(text)
    _say(f"wrote {len(files)} files into {target}")
    _say("next: fill in lanes.yaml, add what the project needs to the two image definitions, commit and push, "
         f"then `airlock images --lane {lane}` and `airlock check`")
    return 0
```

The second test's message check reads `lanes.yaml is already there`; the path printed is `<tmp>/lanes.yaml is already there; nothing was written`, which contains it.

Run: `uv run pytest -q engine/tests/test_cli.py` and `uv run python tools/check_generic.py` — expected: pass, clean.

- [ ] **Step 6: One note in `airlock check`, test first**

Add to `engine/tests/test_checks.py`:

```python
def test_package_hosts_with_no_lock_file_named_is_a_note_not_a_problem(project):
    (project / "lanes.yaml").write_text(LANES.replace("    graph:      default\n",
                                                      "    packages:   [packages.example]\n    graph:      default\n", 1))
    assert checks.problems(project / "lanes.yaml") == []
    assert any("names no lock file" in each for each in checks.notes(project / "lanes.yaml"))
```

In `checks.notes`, inside the loop over lanes, add:

```python
        if lane.packages and lane.lock is None:
            found.append(f"lane {name}: package hosts are open and the lane names no lock file; a pull request "
                         "cannot then say whether the dependencies changed (docs/project-contract.md)")
```

Run: `uv run pytest -q engine/tests/test_checks.py` — expected: pass.

- [ ] **Step 7: Document, run the suite, commit**

In `docs/interfaces.md`: add `airlock init DIR [--lane NAME]` to the command list and table ("Writes a new project's skeleton into DIR: a lane file, two image definitions that start from the airlock base, a build command that fails with `no build yet`, empty `tickets/` and `spec/` folders, and a copy of `docs/project-contract.md`. Writes over nothing."); in the section "What crosses to a worker" (the paragraph that begins "The ticket's body and the spec folder"), add "the project contract's brief for the lane (`airlock_engine/contract.py`): its build command, built folder, size cap, package hosts, lock file path and image definition paths as the lane file gives them, and the names and paths of the hidden tests' entry points;".

Run: `uv run pytest -q harness images tools` then `uv run pytest -q engine` — expected: all pass.

```bash
uv run python tools/check_generic.py
git add engine tools docs
git commit -m "The project contract: one source for the document, the worker's brief and airlock init"
```

---

### Task 7: The pull request says what a reviewer should look at

**Files:**
- Modify: `engine/src/airlock_engine/gitio.py` (`line_counts`)
- Modify: `engine/src/airlock_engine/stages/deliver.py`
- Modify: `docs/interfaces.md` (the `deliver` stage's description)
- Test: `engine/tests/test_gitio.py`, `engine/tests/test_stages_host.py`

**Interfaces:**
- Consumes: `lanes.Lane.images`, `.lock` (Task 2); `gitio.touched(clone, base, tip)`.
- Produces: `gitio.line_counts(clone: Path, base: str, tip: str, path: str) -> tuple[int, int] | None` (lines added and removed; `None` for a file that is not text); `deliver.changes(clone: Path, base: str, tip: str, lane: lanes.Lane) -> list[str]`; `deliver.body(ticket, run_id, verdicts, summary, said, changes=())`.

- [ ] **Step 1: Write the failing tests**

Add to `engine/tests/test_gitio.py`:

```python
def test_line_counts_gives_lines_added_and_removed_for_one_path_and_none_for_a_file_that_is_not_text(tmp_path):
    work = tmp_path / "work"
    work.mkdir()
    git(work, "init", "-q", "-b", "main")
    git(work, "config", "user.email", "a@example.invalid")
    git(work, "config", "user.name", "a")
    (work / "deps.lock").write_text("a 1\nb 1\n")
    (work / "blob.bin").write_bytes(b"\0\1\2")
    git(work, "add", ".")
    git(work, "commit", "-q", "-m", "one")
    base = git(work, "rev-parse", "HEAD")
    (work / "deps.lock").write_text("a 1\nb 2\nc 1\n")
    (work / "blob.bin").write_bytes(b"\0\1\2\3")
    git(work, "commit", "-q", "-am", "two")
    tip = git(work, "rev-parse", "HEAD")
    assert gitio.line_counts(work, base, tip, "deps.lock") == (2, 1)
    assert gitio.line_counts(work, base, tip, "blob.bin") is None
    assert gitio.line_counts(work, base, tip, "absent") == (0, 0)
```

Add to `engine/tests/test_stages_host.py`:

```python
def worked(ctx, files: dict[str, str]) -> None:
    """Put a commit with these files on the ticket's branch in the host's clone, as a collected worker's would be."""
    prepared = ctx.out("prepare")
    work = ctx.folder / "work"
    git(ctx.folder, "clone", "-q", "-b", prepared["branch"], prepared["clone"], str(work))
    git(work, "config", "user.email", "w@example.invalid")
    git(work, "config", "user.name", "w")
    for name, text in files.items():
        (work / name).parent.mkdir(parents=True, exist_ok=True)
        (work / name).write_text(text)
    git(work, "add", ".")
    git(work, "commit", "-q", "-m", "work")
    git(work, "push", "-q", "origin", prepared["branch"])


def test_the_pull_request_flags_a_changed_image_definition_and_counts_the_lock_file_s_lines(project, tmp_path, monkeypatch):
    with_images(project, monkeypatch)
    (project / "lanes.yaml").write_text((project / "lanes.yaml").read_text().replace(
        "    graph:      default\n", "    lock:       deps.lock\n    graph:      default\n", 1))
    ctx = deliverable(project, tmp_path)
    worked(ctx, {"deps.lock": "a 1\nb 1\n", "images/dev.Dockerfile": "ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\nRUN echo more\n"})
    run(ctx, "deliver")
    (made,) = json.loads((project / "origin.git" / "airlock-pull-requests.json").read_text())
    body = made["body"]
    assert "## For the reviewer" in body
    assert "**This pull request changes the dev image definition, `images/dev.Dockerfile`.**" in body
    assert "run image definition" not in body
    assert "The lock file `deps.lock` changed: 2 lines added, 0 removed." in body


def test_the_pull_request_says_when_the_lock_file_did_not_change_and_says_nothing_on_a_lane_with_neither(project, tmp_path, monkeypatch):
    ctx = deliverable(project, tmp_path)
    run(ctx, "deliver")
    (made,) = json.loads((project / "origin.git" / "airlock-pull-requests.json").read_text())
    assert "## For the reviewer" not in made["body"]
```

(`deliverable` builds its context from the lane file as it is when called, so the lane file is changed before it. Split the second test in two if the name reads too long; keep each name unique.)

Run: `uv run pytest -q engine/tests/test_gitio.py engine/tests/test_stages_host.py -k "line_counts or pull_request_flags or lock_file_did_not"` — expected: fail (`AttributeError`, and no such heading).

- [ ] **Step 2: Implement**

In `gitio.py`, after `touched`:

```python
def line_counts(clone: Path, base: str, tip: str, path: str) -> tuple[int, int] | None:
    """Lines added to and removed from one path between two commits. None for a file git does not take for text."""
    proc = subprocess.run(["git", *SAFE, "diff", "--numstat", "--no-renames", base, tip, "--", path], cwd=clone,
                          capture_output=True, stdin=subprocess.DEVNULL, timeout=LIMIT, env=environment())
    if proc.returncode != 0:
        raise GitError(f"git diff failed: {proc.stderr.decode(errors='replace').strip()[-300:]}")
    line = proc.stdout.decode(errors="replace").strip()
    if not line:
        return 0, 0
    added, removed = line.split("\t")[:2]
    return (int(added), int(removed)) if added.isdigit() and removed.isdigit() else None
```

In `stages/deliver.py`:

```python
def changes(clone: Path, base: str, tip: str, lane: Lane) -> list[str]:
    """What a reviewer should look at before the code: a change to the place later work is built and judged in,
    and whether the dependencies moved. The paths are the lane file's own."""
    touched = set(gitio.touched(clone, base, tip))
    found: list[str] = []
    for role in ("dev", "run") if lane.images is not None else ():
        path = getattr(lane.images, role)
        if path in touched:
            found.append(f"**This pull request changes the {role} image definition, `{path}`.** This run used the "
                         "image from the base branch. The change takes effect for later runs once this is merged "
                         "and `airlock images` has been run.")
    if lane.lock is not None:
        if lane.lock in touched:
            counted = gitio.line_counts(clone, base, tip, lane.lock)
            found.append(f"The lock file `{lane.lock}` changed" + (
                f": {counted[0]} lines added, {counted[1]} removed." if counted is not None else "."))
        else:
            found.append(f"The lock file `{lane.lock}` did not change.")
    return found
```

`body` gains a last parameter `changes: Sequence[str] = ()` and, after the line that adds the verdict table and the iterations line to `parts`:

```python
    if changes:
        parts += ["## For the reviewer", "\n\n".join(changes)]
```

and `run` computes them before building the text:

```python
    clone = Path(prepared["clone"])
    listed = changes(clone, prepared["base_commit"], gitio.rev(clone, branch), ctx.lane)
```

passing `listed` as `body`'s last argument and using `clone` in the push. Import `gitio` from `..`, `Lane` from `..lanes` and `Sequence` from `collections.abc`.

In `docs/interfaces.md`, where the pull request's body is described, add: "Under `## For the reviewer` it says, in fixed words, when the commit changes the lane's dev or run image definition, and, on a lane that names a `lock` file, whether that file changed and by how many lines. Nothing from a scorecard is in it."

- [ ] **Step 3: Run and commit**

Run: `uv run pytest -q engine` — expected: all pass.

```bash
uv run python tools/check_generic.py
git add engine docs/interfaces.md
git commit -m "Deliver: the pull request flags a changed image definition and a changed lock file"
```

---

### Task 8: The next ticket waits while an earlier one's pull request is open

**Files:**
- Modify: `engine/src/airlock_engine/forge.py` (`pr_state`)
- Modify: `engine/src/airlock_engine/control.py` (`start`)
- Modify: `engine/tests/engine_helpers.py` (`reviewed`)
- Modify: `docs/interfaces.md` (the `run` row)
- Test: `engine/tests/test_forge.py`, `engine/tests/test_control.py`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces:
  - `Forge.pr_state(name: str, branch: str) -> str | None`: `"open"`, `"merged"`, `"closed"`, or `None` when the branch has no pull request. Raises `forge.Unreachable` when it cannot be asked. Asked once, never retried.
  - `engine_helpers.reviewed(origin: Path, branch: str, state: str) -> None`: sets a local pull request's state.
  - `control.start` raises `CannotStart` while another ticket of the lane has a passed run whose pull request is open, or cannot be asked about.

- [ ] **Step 1: Write the failing tests**

Add to `engine/tests/engine_helpers.py`:

```python
def reviewed(origin: Path, branch: str, state: str) -> None:
    """What a person does to a local pull request: merge it or close it."""
    file = origin / "airlock-pull-requests.json"
    kept = json.loads(file.read_text())
    for each in kept:
        if each["branch"] == branch:
            each["state"] = state
    file.write_text(json.dumps(kept, indent=2))
```

Add to `engine/tests/test_forge.py`:

```python
def test_a_local_pull_request_is_open_until_a_person_merges_or_closes_it(local, project):
    from engine_helpers import reviewed
    origin = project / "origin.git"
    assert local.pr_state(str(origin), "ticket/T-001-1") is None
    local.pull_request(str(origin), "ticket/T-001-1", "main", "T-001: Write the thing", "body")
    assert local.pr_state(str(origin), "ticket/T-001-1") == "open"
    reviewed(origin, "ticket/T-001-1", "merged")
    assert local.pr_state(str(origin), "ticket/T-001-1") == "merged"
    assert local.pull_request(str(origin), "ticket/T-001-1", "main", "t", "b")["opened"] is True   # a new one


@pytest.mark.parametrize("listed, state", [
    ([], None), ([{"state": "OPEN"}], "open"), ([{"state": "MERGED"}], "merged"), ([{"state": "CLOSED"}], "closed"),
    ([{"state": "CLOSED"}, {"state": "OPEN"}], "open"), ([{"state": "CLOSED"}, {"state": "MERGED"}], "merged"),
])
def test_github_s_answer_is_read_as_open_before_merged_before_closed(monkeypatch, listed, state):
    hub = forge.GitHub(sleep=lambda seconds: None)
    asked: list[tuple] = []
    monkeypatch.setattr(hub, "_gh", lambda *args: asked.append(args) or json.dumps(listed))
    assert hub.pr_state("o/r", "ticket/T-001-1") == state
    assert asked == [("pr", "list", "--repo", "o/r", "--head", "ticket/T-001-1", "--state", "all", "--json", "state")]
```

Add to `engine/tests/test_control.py` (add `reviewed` and `TICKET` to its import from `engine_helpers`):

```python
def second_ticket(project):
    (project / "tickets" / "T-002.md").write_text(TICKET.replace("T-001", "T-002"))


def test_the_next_ticket_does_not_start_while_the_last_one_s_pull_request_is_open(project, box):
    second_ticket(project)
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    assert control.start(project / "lanes.yaml", "toy", services=services(box))[1] == "passed"
    with pytest.raises(control.CannotStart) as caught:
        control.start(project / "lanes.yaml", "toy", services=services(box))
    assert caught.value.problems == ["T-001 passed as T-001-1 and its pull request is still open; "
                                     "merge or close it, then run T-002"]
    assert len(box.opened) == 1                       # nothing was started for T-002


@pytest.mark.parametrize("state", ["merged", "closed"])
def test_the_next_ticket_starts_once_the_pull_request_is_merged_or_closed(project, box, state):
    second_ticket(project)
    box.rounds += [commits("thing.py"), commits("other.py")]
    box.cards += [MET, MET]
    control.start(project / "lanes.yaml", "toy", services=services(box))
    reviewed(project / "origin.git", "ticket/T-001-1", state)
    assert control.start(project / "lanes.yaml", "toy", services=services(box))[:2] == ("T-002-1", "passed")


def test_running_the_same_ticket_again_is_not_held_by_its_own_open_pull_request(project, box):
    box.rounds += [commits("thing.py"), commits("thing.py", "y")]
    box.cards += [MET, MET]
    control.start(project / "lanes.yaml", "toy", services=services(box))
    assert control.start(project / "lanes.yaml", "toy", "T-001", services=services(box))[0] == "T-001-2"


def test_a_pull_request_that_cannot_be_asked_about_starts_nothing(project, box):
    second_ticket(project)
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    control.start(project / "lanes.yaml", "toy", services=services(box))

    class Silent(forge.Local):
        def pr_state(self, name, branch):
            raise forge.Unreachable("gh pr failed: no network\nsecond line")

    with pytest.raises(control.CannotStart) as caught:
        control.start(project / "lanes.yaml", "toy", services=services(box, Silent(sleep=lambda seconds: None)))
    assert caught.value.problems == ["whether the pull request of T-001-1 is still open could not be asked "
                                     "(gh pr failed: no network); nothing was started"]


def test_a_failed_run_s_ticket_holds_nothing_back(project, box):
    second_ticket(project)
    box.rounds += [commits("thing.py", "a"), commits("thing.py", "b"), commits("thing.py", "c"), commits("other.py")]
    box.cards += [HALF, HALF, HALF, MET]
    assert control.start(project / "lanes.yaml", "toy", services=services(box))[1] == "failed"
    assert control.start(project / "lanes.yaml", "toy", services=services(box))[:2] == ("T-002-1", "passed")
```

Run: `uv run pytest -q engine/tests/test_forge.py engine/tests/test_control.py -k "pull_request or same_ticket or holds_nothing or github_s_answer"` — expected: fail with `AttributeError: 'Local' object has no attribute 'pr_state'`, and the first control test fails because the second run starts.

- [ ] **Step 2: Implement**

In `forge.py`, on `Forge`: `def pr_state(self, name: str, branch: str) -> str | None: raise NotImplementedError`. On `GitHub`:

```python
    def pr_state(self, name: str, branch: str) -> str | None:
        """Where the branch's pull request stands: open, merged or closed, or None when it has none. An open one
        counts before a merged one, and a merged one before a closed one. Asked once: starting a run must not wait."""
        listed = json.loads(self._gh("pr", "list", "--repo", name, "--head", branch, "--state", "all", "--json", "state"))
        states = {str(each.get("state", "")).lower() for each in listed if isinstance(each, dict)}
        return next((each for each in ("open", "merged", "closed") if each in states), None)
```

On `Local`, `_find` must look only at open ones, and `pr_state` reads the same file:

```python
    def _find(self, name: str, branch: str) -> dict | None:
        file = self._requests(name)
        for each in json.loads(file.read_text()) if file.is_file() else []:
            if each["branch"] == branch and each.get("state", "open") == "open":
                return {"number": each["number"], "url": each["url"]}
        return None

    def pr_state(self, name: str, branch: str) -> str | None:
        file = self._requests(name)
        states = {each.get("state", "open") for each in (json.loads(file.read_text()) if file.is_file() else [])
                  if each["branch"] == branch}
        return next((each for each in ("open", "merged", "closed") if each in states), None)
```

In `control.py`, add:

```python
def _awaiting_review(lane: lanes.Lane, lane_name: str, starting: str, ledger: Ledger, asked: forge.Forge) -> list[str]:
    """Why this ticket may not start yet: another ticket of the lane passed and its pull request is still open.
    A ticket builds on reviewed work, so it waits for the review. A merged or a closed one holds nothing back."""
    found: list[str] = []
    for run in ledger.runs():
        if run.lane != lane_name or run.ticket == starting:
            continue
        if summarise(ledger.events(run.run_id)).result != "passed":
            continue
        try:
            state = asked.pr_state(lane.repo.name, f"ticket/{run.run_id}")
        except (forge.Unreachable, Fault) as exc:
            said = (str(exc).strip().splitlines() or [type(exc).__name__])[0]
            found.append(f"whether the pull request of {run.run_id} is still open could not be asked "
                         f"({said}); nothing was started")
            continue
        if state == "open":
            found.append(f"{run.ticket} passed as {run.run_id} and its pull request is still open; "
                         f"merge or close it, then run {starting}")
    return found
```

and in `start`, after `file = _ticket_file(...)`:

```python
        if ledger is not None:
            asked = services.forge if services is not None else forge.for_repo(config.lanes[lane].repo.forge)
            if waiting := _awaiting_review(config.lanes[lane], lane, tickets.load(file).id, ledger, asked):
                raise CannotStart(waiting)
```

Import `Fault` from `.faults` if `control.py` does not already.

In `docs/interfaces.md`, add to the `run` row: "It starts nothing while another ticket of the lane has a passed run whose pull request is still open, or cannot be asked about: a ticket builds on reviewed work. A merged or a closed pull request holds nothing back, and naming the same ticket runs it again whatever its own pull request's state."

- [ ] **Step 3: Run and commit**

Run: `uv run pytest -q engine` — expected: all pass. If an existing test starts a second ticket after a first has passed, give it `reviewed(project / "origin.git", "ticket/T-001-1", "merged")` between the two.

```bash
uv run python tools/check_generic.py
git add engine docs/interfaces.md
git commit -m "Control: the next ticket waits while an earlier one's pull request is open"
```

---

### Task 9: A joint lane: several repos built, one sealed test, no worker

**Files:**
- Modify: `engine/src/airlock_engine/lanes.py` (`Input`, `Joint`, `Config.joint`, `Config.joint_hash`, `load`, `problems`)
- Modify: `images/src/airlock_sandbox/launcher.py` (`Part`, `validate_joint`, the unpack script takes its folder)
- Create: `engine/src/airlock_engine/joint.py`, `engine/src/airlock_engine/stages/gather.py`, `stages/assemble.py`, `stages/verdict.py`
- Modify: `engine/src/airlock_engine/stages/__init__.py`, `engine/src/airlock_engine/specs.py`, `engine/src/airlock_engine/sandboxes.py`, `engine/src/airlock_engine/control.py`, `engine/src/airlock_engine/checks.py`, `engine/src/airlock_engine/report.py`, `engine/src/airlock_engine/cli.py` (`images` for a joint lane)
- Modify: `engine/tests/engine_helpers.py` (`FakeSandboxes.validate_joint`), `docs/interfaces.md`
- Test: `engine/tests/test_lanes.py`, `images/tests/test_launcher.py`, `engine/tests/test_joint.py` (new), `engine/tests/test_sandbox_joint.py` (new, marked `sandbox`)

**Interfaces:**
- Consumes: `lanes.Repo`, `lanes.Build`, `lanes.Images`; `lane_images.resolve` (Task 5); `policies.build` (Task 3); `launcher.validate`'s internals.
- Produces:
  - In the lane file, a lane with `inputs` in place of `repo`:

    ```yaml
    lanes:
      together:
        inputs:
          first:  {repo: {forge: github, name: owner/first, base: main}, build: {command: "sh build.sh", built_dir: out},
                   images: {dev: images/dev.Dockerfile, run: images/run.Dockerfile}, packages: [packages.example]}
          second: {repo: {forge: github, name: owner/second, base: main}, build: {command: "sh build.sh", built_dir: out}}
        run_on:       first        # optional: the input whose run image the test sandbox starts from
        holdouts:     together     # hidden tests whose entry points begin with an input's name: first/bin/tool
        test_minutes: 30           # optional
    ```
  - `lanes.Input`, `lanes.Joint`; `Config.joint: dict[str, Joint]`; `Config.joint_hash(name) -> str`.
  - `launcher.Part(name, bundle, build_cmd, built_dir, image=paths.IMAGE, policy=None, max_mb=200, build_limit=1800)`; `launcher.validate_joint(*, parts, holdouts, out, test_image=paths.IMAGE, label="unlabelled", seed=0, on_start=None, test_limit=3600) -> int`. Each part's built folder is unpacked at `/sandbox/built/<name>`; each part's build log is `out/build-<name>.log`. `BuildFailed` gains the attribute `part: str | None`.
  - Stages `gather` (signal `gathered`), `assemble` (`scored`, `build_failed`), `verdict` (`passed`, `not_passed`, `untestable`).
  - `joint.start(config, name, *, services=None, on_run=None) -> tuple[str, str, str]`; `control.start` hands a joint lane to it; `control.resume` refuses a joint lane's run.
  - `sandboxes.Real.validate_joint(*, parts, holdouts, out, test_image, label, test_limit, on_start) -> int`, and the same on `FakeSandboxes`, which records its call in `self.joined`.

- [ ] **Step 1: The lane file, test first**

Add to `engine/tests/test_lanes.py`:

```python
JOINT = """\
  together:
    inputs:
      first:  {repo: {forge: local, name: first.git, base: main}, build: {command: "sh build.sh", built_dir: out},
               images: {dev: images/dev.Dockerfile, run: images/run.Dockerfile}, packages: [packages.example]}
      second: {repo: {forge: local, name: second.git, base: main}, build: {command: "sh build.sh", built_dir: out}}
    run_on:   first
    holdouts: together
"""


def with_joint(project, text: str = JOINT):
    (project / "lanes.yaml").write_text(LANES.replace("graphs:\n", text + "graphs:\n", 1))
    return lanes.load(project / "lanes.yaml")


def test_a_lane_with_inputs_is_a_joint_lane_kept_apart_from_the_ticket_lanes(project):
    config = with_joint(project)
    assert list(config.lanes) == ["toy"] and list(config.joint) == ["together"]
    lane = config.joint["together"]
    assert list(lane.inputs) == ["first", "second"] and lane.run_on == "first" and lane.test_minutes == 30
    assert lane.holdouts == project.resolve() / "together"
    assert lane.inputs["first"].repo.name == str(project.resolve() / "first.git")
    assert lane.inputs["first"].packages == ("packages.example",) and lane.inputs["second"].images is None
    assert config.joint_hash("together").startswith("sha256:") and config.joint_hash("together") != config.graph_hash("toy")


def test_a_lane_file_may_hold_only_a_joint_lane_and_no_graphs(tmp_path):
    (tmp_path / "lanes.yaml").write_text("version: 1\nlanes:\n" + JOINT)
    config = lanes.load(tmp_path / "lanes.yaml")
    assert config.lanes == {} and list(config.joint) == ["together"] and config.graphs == {}


@pytest.mark.parametrize("old, new, says", [
    ("    run_on:   first\n", "    run_on:   third\n", "lanes.together: run_on names third, which is not an input"),
    ("    run_on:   first\n", "    run_on:   second\n", "lanes.together: run_on names second, which has no images"),
    ("      second:", "      Second One:", "lanes.together: an input's name is lower-case letters, digits, - and _"),
    ("{forge: local, name: second.git, base: main}", "{forge: github, name: o/second, base: main}",
     "lanes.together: every input must be on the same kind of forge"),
    ("    holdouts: together\n", "", "lanes.together.holdouts"),
    ("    holdouts: together\n", "    holdouts: together\n    tickets: tickets\n", "lanes.together.tickets"),
    ("packages: [packages.example]", "packages: [\"https://x\"]", "lanes.together.inputs.first.packages"),
])
def test_a_bad_joint_lane_is_refused_naming_the_setting(project, old, new, says):
    assert old in JOINT
    with pytest.raises(lanes.LaneError) as caught:
        with_joint(project, JOINT.replace(old, new))
    assert any(problem.startswith(says) for problem in caught.value.problems), caught.value.problems


def test_a_ticket_lane_s_errors_are_named_as_before_when_a_joint_lane_is_beside_it(project):
    (project / "lanes.yaml").write_text(LANES.replace("iterations: 3", "iterations: 0").replace("graphs:\n", JOINT + "graphs:\n", 1))
    with pytest.raises(lanes.LaneError) as caught:
        lanes.load(project / "lanes.yaml")
    assert any(problem.startswith("lanes.toy.budgets.iterations") for problem in caught.value.problems)
```

Run: `uv run pytest -q engine/tests/test_lanes.py -k joint` — expected: fail (the lane is refused for missing `repo`).

In `lanes.py`: move the body of `Lane._hosts` into a module function `_checked_hosts(value: tuple[str, ...]) -> tuple[str, ...]` and have `Lane._hosts` return `_checked_hosts(value)`. Then, below `Lane`:

```python
INPUT_NAME = re.compile(r"[a-z0-9][a-z0-9_-]{0,31}")   # an input's name is also its folder in the test sandbox


class Input(_Strict):
    """One repository a joint lane builds, from its base branch."""
    repo: Repo
    build: Build
    images: Images | None = None
    packages: tuple[str, ...] = ()

    @field_validator("packages")
    @classmethod
    def _hosts(cls, value: tuple[str, ...]) -> tuple[str, ...]:
        return _checked_hosts(value)


class Joint(_Strict):
    """A lane with no worker and no tickets: it builds each input and runs one set of hidden tests on them all."""
    inputs: dict[str, Input] = Field(min_length=1)
    run_on: str | None = None          # the input whose run image the test sandbox starts from; none: the airlock base
    holdouts: Path
    test_minutes: int = Field(default=30, ge=1)

    @model_validator(mode="after")
    def _fits(self) -> Joint:
        if not all(INPUT_NAME.fullmatch(name) for name in self.inputs):
            raise ValueError("an input's name is lower-case letters, digits, - and _, at most 32 characters")
        if len({each.repo.forge for each in self.inputs.values()}) > 1:
            raise ValueError("every input must be on the same kind of forge")
        if self.run_on is not None:
            if self.run_on not in self.inputs:
                raise ValueError(f"run_on names {self.run_on}, which is not an input")
            if self.inputs[self.run_on].images is None:
                raise ValueError(f"run_on names {self.run_on}, which has no images")
        return self
```

`_File.graphs` becomes `graphs: dict[str, list] = {}`. `Config` gains the field `joint: dict[str, Joint]` (after `graphs`) and:

```python
    def joint_hash(self, lane: str) -> str:
        """Identifies a joint lane's settings, whatever the file's layout."""
        return "sha256:" + hashlib.sha256(json.dumps({"joint": self.raw["lanes"][lane]}, sort_keys=True,
                                                     default=str).encode()).hexdigest()
```

In `load`, the parse becomes:

```python
    # A lane with `inputs` is a joint lane. It is taken out before the rest is parsed, so that a ticket lane's
    # faults are named exactly as they always were.
    listed = raw.get("lanes") if isinstance(raw, dict) else None
    joint_raw = {name: each for name, each in listed.items()
                 if isinstance(each, dict) and "inputs" in each} if isinstance(listed, dict) else {}
    plain = {**raw, "lanes": {name: each for name, each in listed.items() if name not in joint_raw}} if joint_raw else raw
    faults: list[str] = []
    parsed = None
    try:
        parsed = _File.model_validate(plain)
    except ValidationError as exc:
        faults += [f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors()]
    joined: dict[str, Joint] = {}
    for name, each in joint_raw.items():
        try:
            joined[name] = Joint.model_validate(each)
        except ValidationError as exc:
            faults += [".".join(["lanes", str(name), *map(str, e["loc"])]) + f": {e['msg'].removeprefix('Value error, ')}"
                       for e in exc.errors()]
    if faults or parsed is None:
        raise LaneError(faults) from None
```

and after the loop that resolves each ticket lane's paths:

```python
    joint: dict[str, Joint] = {}
    for name, lane in joined.items():
        inputs = {}
        for key, each in lane.inputs.items():
            repo = each.repo
            if repo.forge == "local":
                repo = repo.model_copy(update={"name": str(beside(Path(repo.name), f"lanes.{name}.inputs.{key}.repo.name"))})
            inputs[key] = each.model_copy(update={"repo": repo})
        joint[name] = lane.model_copy(update={"inputs": inputs, "holdouts": beside(lane.holdouts, f"lanes.{name}.holdouts")})
```

returning `Config(path=path.resolve(), lanes=found, graphs=parsed.graphs, joint=joint, raw=raw)`. In `problems`, add for each joint lane: `if not (lane.holdouts / "airlock.yaml").is_file(): found.append(f"lane {name}: holdouts has no airlock.yaml at {lane.holdouts}")`.

A model validator's message arrives with pydantic's `Value error, ` in front; the `removeprefix` above takes it off, which is what the parametrised test's `lanes.together: run_on names ...` lines expect (an error raised by the model itself has an empty `loc`, so the line is `lanes.together: ...`).

Run: `uv run pytest -q engine/tests/test_lanes.py` — expected: all pass. Any other place that builds a `Config` by hand must now pass `joint={}`.

- [ ] **Step 2: `launcher.validate_joint`, test first**

Add to `images/tests/test_launcher.py`:

```python
def parts(tmp_path, *names):
    return [launcher.Part(name=name, bundle=tmp_path / f"{name}.bundle", build_cmd="sh build.sh", built_dir="out",
                          image=f"airlock-layer:{name}", policy="version: 1\n# open\n" if name == "first" else None)
            for name in names]


def joint(tmp_path, *names, **over):
    args = dict(parts=parts(tmp_path, *names), holdouts=tmp_path / "holdouts", out=tmp_path / "result",
                test_image="airlock-layer:run")
    return launcher.validate_joint(**(args | over))


def test_each_part_is_built_in_its_own_sandbox_and_all_are_tested_in_one(fake, tmp_path):
    assert joint(tmp_path, "first", "second") == 0
    assert [(each["prefix"], each["image"]) for each in fake.created] == [
        ("airlock-build", "airlock-layer:first"), ("airlock-build", "airlock-layer:second"),
        ("airlock-test", "airlock-layer:run")]
    plain = (launcher.paths.POLICIES / "validator.yaml").read_text()
    assert [each["policy"] for each in fake.created] == ["version: 1\n# open\n", plain, plain]
    unpacks = [text for kind, *rest in fake.log if kind == "exec" for text in rest if "tar -xf" in text]
    assert len(unpacks) == 2 and "/sandbox/built/first" in unpacks[0] and "/sandbox/built/second" in unpacks[1]
    pushes = [entry for entry in fake.log if entry[0] == "push"]
    assert pushes == [("push", "/sandbox/holdouts")]
    assert fake.log.index(("push", "/sandbox/holdouts")) > max(
        index for index, entry in enumerate(fake.log) if entry[0] == "exec" and "tar -xf" in entry[1])
    assert (tmp_path / "result" / "build-first.log").is_file() and (tmp_path / "result" / "build-second.log").is_file()


def test_a_part_that_fails_to_build_stops_the_rest_and_no_test_sandbox_is_made(fake, tmp_path):
    fake.codes["sh build.sh"] = 1
    with pytest.raises(launcher.BuildFailed) as caught:
        joint(tmp_path, "first", "second")
    assert caught.value.part == "first"
    assert [each["prefix"] for each in fake.created] == ["airlock-build"] and fake.alive == set()


@pytest.mark.parametrize("names", [(), ("first", "first"), ("First",), ("a/b",), ("..",)])
def test_parts_need_distinct_plain_names(fake, tmp_path, names):
    with pytest.raises(ValueError):
        joint(tmp_path, *names)
    assert fake.created == []
```

Run — expected: `AttributeError: module 'airlock_sandbox.launcher' has no attribute 'Part'`.

Implement in `launcher.py`, as a refactor that leaves `validate` behaving exactly as before:

1. The unpack script takes its folder as `$4`. `UNPACK` becomes:

```python
UNPACK = ('mkdir -p "$4" || exit 1; ' + HARNESS_PYTHON + ' -I -m airlock_harness.sealed --seal --read "$1" '
          '--write "$4" --fsize "$2" --status-fd 3 -- /usr/bin/tar -xf "$1" -C "$4" '
          '--no-same-owner --no-same-permissions 3>"$3"; s=$?; cat "$3" 2>/dev/null; '
          '[ "$s" = 0 ] && rm -f "$1"; exit "$s"')
BUILT = "/sandbox/built"
```

and its comment gains "$4 the folder to unpack into". `test_the_unpack_reports_the_launcher_s_own_status_on_its_output` passes `str(tmp_path / "b")` as a fourth argument in place of its `.replace("/sandbox/built", ...)`.

2. `BuildFailed` carries the part:

```python
class BuildFailed(Exception):
    """The project's build command did not succeed. part names the input, in a joint validation."""

    def __init__(self, message: str, part: str | None = None) -> None:
        super().__init__(message)
        self.part = part
```

3. Move stage 1 of `validate` (everything inside its `with openshell.sandbox("airlock-build", ...)` block, with the two nested helpers `failed` and `whose` and the two size checks after the block) into

```python
def _build(tmp: Path, *, key: str, image: str, policy: Path, source: Path | None, bundle: Path | None, branch: str,
           build_cmd: str, built_dir: str, max_mb: int, build_limit: int, log: Path,
           on_start: Callable[[str, str], None] | None, part: str | None = None) -> Path:
    """Build one source in a sandbox of its own and bring its built folder out as one archive, which is returned.
    The hidden tests are not there, so a hostile build has nothing to find. Every failure that is the work's own is
    a BuildFailed, with one line of ours added to the log."""
```

which writes the archive to `tmp / f"built-{key}.tar"`, raises `BuildFailed(why, part)` wherever `validate` raised `BuildFailed(why)`, and returns the archive's path.

4. Move stage 2 into

```python
def _test(archives: Sequence[tuple[Path, str, int]], *, tmp: Path, image: str, policy: Path, holdouts: Path, out: Path,
          label: str, seed: int, mutants: bool, test_limit: int,
          on_start: Callable[[str, str], None] | None, log: Path) -> int:
    """Unpack each archive (its path, the folder it goes to, its size cap in bytes) in one fresh sandbox, under the
    harness's seal, then bring in the hidden tests and run them. Every archive is opened before the hidden tests
    arrive, so there is nothing of theirs for a member to land on."""
```

which pushes and unpacks each archive in turn (to `BUILT_IN` each time; the script removes it after a clean unpack), calling `UNPACK` with the folder as `$4`; a failed unpack that is the build's own appends its line to `log` and raises `BuildFailed`, exactly as now.

5. `validate` is then: the argument checks, the removal of stale result files, the build policy file (Task 3), `built = _build(Path(tmp), key="one", image=image, policy=build_file, ..., log=out / "build.log", on_start=on_start)`, and `return _test([(built, BUILT, cap)], tmp=Path(tmp), image=test_image or image, policy=policy, ..., log=out / "build.log")`.

6. Add:

```python
PART_NAME = re.compile(r"[a-z0-9][a-z0-9_-]{0,31}")


@dataclass(frozen=True)
class Part:
    """One source of a joint validation: where its commit is, how it is built, and the sandbox it is built in."""
    name: str                    # also its folder under /sandbox/built
    bundle: Path
    build_cmd: str
    built_dir: str
    image: str = paths.IMAGE
    policy: str | None = None    # the build sandbox's policy text; none: the validator's
    max_mb: int = 200
    build_limit: int = 1800


def validate_joint(*, parts: Sequence[Part], holdouts: Path, out: Path, test_image: str = paths.IMAGE,
                   label: str = "unlabelled", seed: int = 0, on_start: Callable[[str, str], None] | None = None,
                   test_limit: int = 3600) -> int:
    """Build each part in a sandbox of its own, then test them all in one. Returns the harness's exit status.

    Each built folder is unpacked at /sandbox/built/<part name>, under a seal that lets it write there and nowhere
    else, so one part cannot write over another. The hidden tests' entry points name a part's folder first. A part
    that does not build is a BuildFailed naming it; no test sandbox is then made."""
    names = [part.name for part in parts]
    if not parts or len(set(names)) != len(names) or not all(PART_NAME.fullmatch(name) for name in names):
        raise ValueError("a joint validation needs parts with distinct names of lower-case letters, digits, - and _")
    for part in parts:
        rel = PurePosixPath(part.built_dir)
        if not part.built_dir or rel.is_absolute() or ".." in rel.parts:
            raise ValueError(f"built_dir must be a relative path inside the source: {part.built_dir!r}")
    validator = paths.POLICIES / "validator.yaml"
    out.mkdir(parents=True, exist_ok=True)
    for name in (*RESULT_FILES, "harness.log", *(f"build-{each}.log" for each in names)):
        (out / name).unlink(missing_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        archives: list[tuple[Path, str, int]] = []
        for part in parts:
            policy = validator
            if part.policy is not None:
                policy = Path(tmp) / f"policy-{part.name}.yaml"
                policy.write_text(part.policy)
            built = _build(Path(tmp), key=part.name, image=part.image, policy=policy, source=None,
                           bundle=part.bundle, branch=BUILD_BRANCH, build_cmd=part.build_cmd,
                           built_dir=part.built_dir, max_mb=part.max_mb, build_limit=part.build_limit,
                           log=out / f"build-{part.name}.log", on_start=on_start, part=part.name)
            archives.append((built, f"{BUILT}/{part.name}", part.max_mb * 1024 * 1024))
        return _test(archives, tmp=Path(tmp), image=test_image, policy=validator, holdouts=holdouts, out=out,
                     label=label, seed=seed, mutants=False, test_limit=test_limit, on_start=on_start,
                     log=out / f"build-{parts[-1].name}.log")
```

Import `Sequence` from `collections.abc`. The harness's `--build /sandbox/built` is unchanged: it now holds one folder per part.

Run: `uv run pytest -q images/tests/test_launcher.py` — expected: all pass, the old tests untouched but for the one named in 1.

- [ ] **Step 3: The three stages and the joint run, test first**

In `engine/tests/engine_helpers.py`, `FakeSandboxes.__init__` gains `self.joined: list[dict] = []`, and the class gains:

```python
    def validate_joint(self, *, parts, holdouts, out, test_image, label, test_limit, on_start):
        self.joined.append({"parts": [(p.name, p.build_cmd, p.built_dir, p.image, p.policy, p.max_mb, p.build_limit)
                                      for p in parts],
                            "bundles": [p.bundle.is_file() for p in parts], "holdouts": holdouts,
                            "test_image": test_image, "label": label, "test_limit": test_limit})
        out.mkdir(parents=True, exist_ok=True)
        card = self.cards.pop(0)
        for index, part in enumerate(parts):
            on_start("build", f"airlock-build-{index}")
            (out / f"build-{part.name}.log").write_text("building\n")
            if isinstance(card, BaseException) and getattr(card, "part", None) == part.name:
                raise card
        if isinstance(card, BaseException):
            raise card
        on_start("test", "airlock-test-0")
        if isinstance(card, int):
            return card
        (out / "scorecard.json").write_text(json.dumps({"criteria": card, "holdouts_hash": "sha256:abc", "scenarios": [
            {"id": "SCN-secret", "criteria": ["AC-01"], "result": "fail", "step": 2, "reason": "expected 11.70"}]}))
        return 0 if all(value == "met" for value in card.values()) else 1
```

Create `engine/tests/test_joint.py`:

```python
"""A joint lane: each input built from its base branch, one set of hidden tests run on them all, no worker."""
import subprocess

import pytest

from airlock_sandbox import paths
from airlock_sandbox.launcher import BuildFailed

from airlock_engine import checks, cli, control, forge, lane_images
from airlock_engine.context import Services
from airlock_engine.ledger import Ledger
from engine_helpers import LANES, FakeSandboxes, git

JOINT = """\
  together:
    inputs:
      first:  {repo: {forge: local, name: first.git, base: main}, build: {command: "sh build.sh", built_dir: out},
               images: {dev: images/dev.Dockerfile, run: images/run.Dockerfile}, packages: [packages.example]}
      second: {repo: {forge: local, name: second.git, base: main}, build: {command: "make all", built_dir: dist, max_mb: 50}}
    run_on:   first
    holdouts: together
    test_minutes: 7
"""
ALL_MET = {"AC-01": "met", "AC-02": "met"}


@pytest.fixture
def pair(project, tmp_path, monkeypatch):
    """The toy project with a joint lane beside it: two more bare repos, and hidden tests for the two together."""
    for name in ("first", "second"):
        seed = tmp_path / f"seed-{name}"
        (seed / "images").mkdir(parents=True)
        (seed / "build.sh").write_text("mkdir -p out/bin\n")
        (seed / "images" / "dev.Dockerfile").write_text("ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\nRUN echo dev\n")
        (seed / "images" / "run.Dockerfile").write_text("ARG AIRLOCK_BASE\nFROM ${AIRLOCK_BASE}\n")
        git(seed, "init", "-q", "-b", "main")
        git(seed, "config", "user.email", "seed@example.invalid")
        git(seed, "config", "user.name", "seed")
        git(seed, "add", ".")
        git(seed, "commit", "-q", "-m", name)
        subprocess.run(["git", "clone", "-q", "--bare", str(seed), str(project / f"{name}.git")], check=True)
    (project / "together").mkdir()
    (project / "together" / "airlock.yaml").write_text(
        "project: together\ncriteria: [AC-01, AC-02]\nentry_points:\n  one: first/bin/one\n  two: second/bin/two\n")
    (project / "lanes.yaml").write_text(LANES.replace("graphs:\n", JOINT + "graphs:\n", 1))
    monkeypatch.setattr(lane_images.layers, "tag", lambda text: "airlock-layer:dev" if "echo dev" in text else "airlock-layer:run")
    monkeypatch.setattr(lane_images.layers, "missing", lambda name: None)
    return project


def services(box) -> Services:
    return Services(sandboxes=box, forge=forge.Local(sleep=lambda seconds: None))


def finished(project, run_id):
    ledger = Ledger(project / ".airlock" / "ledger.db", readonly=True)
    try:
        return [(e.body["stage"], e.body["signal"]) for e in ledger.events(run_id) if e.kind == "stage_finished"]
    finally:
        ledger.close()


def test_a_joint_lane_builds_each_input_from_its_base_branch_and_passes_when_every_criterion_is_met(pair, tmp_path):
    box = FakeSandboxes(tmp_path / "boxes")
    box.cards.append(ALL_MET)
    seen: list[str] = []
    assert control.start(pair / "lanes.yaml", "together", services=services(box), on_run=seen.append) == ("together-1", "passed", "")
    assert seen == ["together-1"] and finished(pair, "together-1") == [
        ("gather", "gathered"), ("assemble", "scored"), ("verdict", "passed")]
    (said,) = box.joined
    assert said["parts"] == [
        ("first", "sh build.sh", "out", "airlock-layer:dev", said["parts"][0][4], 200, 7 * 60),
        ("second", "make all", "dist", said["parts"][1][3], None, 50, 7 * 60)]
    assert "packages.example" in said["parts"][0][4]           # the first input's build may reach its package host
    assert said["parts"][1][3] == paths.IMAGE                  # no images of its own: the airlock base
    assert said["bundles"] == [True, True] and said["test_image"] == "airlock-layer:run" and said["test_limit"] == 7 * 60
    assert box.opened == []                                    # no worker, ever


def test_a_joint_lane_fails_when_a_criterion_is_not_met_and_says_which_in_its_verdicts(pair, tmp_path):
    box = FakeSandboxes(tmp_path / "boxes")
    box.cards.append({"AC-01": "met", "AC-02": "not_met"})
    run_id, result, reason = control.start(pair / "lanes.yaml", "together", services=services(box))
    assert (result, reason) == ("failed", "not_passed")
    ledger = Ledger(pair / ".airlock" / "ledger.db", readonly=True)
    (verdict,) = [e.body["output"] for e in ledger.events(run_id) if e.kind == "stage_finished" and e.body["stage"] == "verdict"]
    ledger.close()
    assert verdict["verdicts"] == [{"id": "AC-01", "verdict": "met"}, {"id": "AC-02", "verdict": "not met"}]
    assert "SCN-secret" not in str(verdict) and "11.70" not in str(verdict)


def test_an_input_that_does_not_build_fails_the_run_naming_it(pair, tmp_path):
    box = FakeSandboxes(tmp_path / "boxes")
    box.cards.append(BuildFailed("the build command ended with exit status 2", "second"))
    run_id, result, reason = control.start(pair / "lanes.yaml", "together", services=services(box))
    assert (result, reason) == ("failed", "not_passed")
    assert finished(pair, run_id) == [("gather", "gathered"), ("assemble", "build_failed")]
    ledger = Ledger(pair / ".airlock" / "ledger.db", readonly=True)
    (built,) = [e.body["output"] for e in ledger.events(run_id) if e.kind == "stage_finished" and e.body["stage"] == "assemble"]
    ledger.close()
    assert built["input"] == "second" and built["build_log"].endswith("build-second.log")


def test_a_criterion_the_tests_could_not_judge_stops_the_run_for_a_person(pair, tmp_path):
    box = FakeSandboxes(tmp_path / "boxes")
    box.cards.append({"AC-01": "met", "AC-02": "error"})
    assert control.start(pair / "lanes.yaml", "together", services=services(box))[1] == "stopped"


def test_a_joint_lane_takes_no_ticket_and_its_run_is_not_resumed(pair, tmp_path):
    box = FakeSandboxes(tmp_path / "boxes")
    with pytest.raises(control.CannotStart, match="has no tickets"):
        control.start(pair / "lanes.yaml", "together", "T-001", services=services(box))
    box.cards.append(ALL_MET)
    control.start(pair / "lanes.yaml", "together", services=services(box))
    with pytest.raises(control.CannotStart, match="run the lane again"):
        control.resume(pair / "lanes.yaml", "together-1", services=services(box))


def test_check_list_status_and_report_all_know_a_joint_lane(pair, tmp_path, monkeypatch, capsys):
    assert checks.problems(pair / "lanes.yaml") == []
    monkeypatch.setattr(lane_images.layers, "missing", lambda name: f"the image {name} is not built")
    assert checks.problems(pair / "lanes.yaml") == [
        f"lane together: input first: images.{role}: the image airlock-layer:{role} is not built for the base "
        f"branch's images/{role}.Dockerfile; run `airlock images`" for role in ("dev", "run")]
    monkeypatch.setattr(lane_images.layers, "missing", lambda name: None)
    box = FakeSandboxes(tmp_path / "boxes")
    box.cards.append(ALL_MET)
    monkeypatch.setattr(cli, "SERVICES", services(box))
    assert cli.main(["run", "--lanes", str(pair / "lanes.yaml"), "--lane", "together", "--quiet"]) == 0
    assert capsys.readouterr().out == "together-1: passed\n"
    assert cli.main(["list", "--lanes", str(pair / "lanes.yaml")]) == 0
    assert "together\n  first, second  passed (together-1)\n" in capsys.readouterr().out
    for command in ("status", "report"):
        assert cli.main([command, "--lanes", str(pair / "lanes.yaml"), "together-1"]) == 0
        assert "together-1" in capsys.readouterr().out
```

Run: `uv run pytest -q engine/tests/test_joint.py` — expected: fail (`there is no lane together`).

Implement.

`specs.py`, three more entries in `SPECS`:

```python
    "gather": StageSpec(("gathered",)),
    "assemble": StageSpec(("scored", "build_failed")),
    "verdict": StageSpec(("passed", "not_passed", "untestable")),
```

`stages/gather.py`:

```python
"""A joint lane's first stage: the host's own clean clone of each input, at its base branch, and one bundle of each."""
from __future__ import annotations

from airlock_sandbox.launcher import BUILD_BRANCH

from .. import gitio, lane_images
from ..context import Context
from ..faults import Fault
from ..graph import StageNode


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    found: dict[str, dict] = {}
    for name, each in ctx.lane.inputs.items():
        clone = ctx.folder / "inputs" / f"{name}.git"
        clone.parent.mkdir(parents=True, exist_ok=True)
        base = ctx.services.forge.clone(each.repo.name, each.repo.base, clone)
        # Read from this clone, at the commit that is built: what is merged, never a branch a worker made.
        images, wrong = lane_images.resolve(f"input {name}", each.images, lambda path: gitio.show(clone, base, path))
        if wrong:
            raise Fault("misconfigured", wrong[0])
        bundle = ctx.stage_dir() / f"{name}.bundle"
        gitio.bundle(clone, base, BUILD_BRANCH, bundle)
        found[name] = {"commit": base, "bundle": str(bundle), **images}
    return "gathered", {"inputs": found, "image": ctx.services.sandboxes.image()}
```

`stages/assemble.py`:

```python
"""A joint lane's second stage: each input built in a sandbox of its own, then all of them tested in one."""
from __future__ import annotations

from pathlib import Path

from airlock_sandbox import paths, policies
from airlock_sandbox.launcher import BuildFailed, NoResults, Part
from airlock_sandbox.openshell import SandboxError

from ..context import Context
from ..faults import Fault
from ..graph import StageNode
from .validate import NO_RESULTS


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    lane, gathered = ctx.lane, ctx.out("gather")["inputs"]
    out = ctx.stage_dir() / "validation"
    limit = lane.test_minutes * 60
    parts = [Part(name=name, bundle=Path(gathered[name]["bundle"]), build_cmd=each.build.command,
                  built_dir=each.build.built_dir, image=gathered[name]["dev"] or paths.IMAGE,
                  policy=policies.build(each.packages) if each.packages else None, max_mb=each.build.max_mb,
                  build_limit=limit)
             for name, each in lane.inputs.items()]
    commits = {name: gathered[name]["commit"] for name in lane.inputs}
    try:
        status = ctx.services.sandboxes.validate_joint(
            parts=parts, holdouts=lane.holdouts, out=out,
            test_image=(gathered[lane.run_on]["run"] if lane.run_on else None) or paths.IMAGE,
            label="+".join(commit[:12] for commit in commits.values())[:64], test_limit=limit,
            on_start=lambda role, name: ctx.event("sandbox_started", {"name": name, "role": role}))
    except BuildFailed as exc:
        return "build_failed", {"commits": commits, "input": exc.part, "reason": str(exc),
                                "build_log": str(out / f"build-{exc.part}.log")}
    except NoResults as exc:
        raise Fault("holdouts_faulty", NO_RESULTS.get(exc.kind, NO_RESULTS["no_results"])) from None
    except SandboxError as exc:
        raise Fault("sandbox_failed", (str(exc).strip().splitlines() or ["validation failed"])[0]) from None
    if status not in (0, 1):
        raise Fault("holdouts_faulty", f"the harness ended with exit status {status}")
    return "scored", {"commits": commits, "scorecard": str(out / "scorecard.json"), "harness_exit": status}
```

`stages/verdict.py`:

```python
"""A joint lane's last stage: the scorecard reduced to each criterion the hidden tests cover, met or not met."""
from __future__ import annotations

import json
from pathlib import Path

from .. import crossing, tickets
from ..context import Context
from ..faults import Fault
from ..graph import StageNode


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    try:
        gate = sorted(tickets.criteria(ctx.lane.holdouts))
    except tickets.TicketError:
        raise Fault("holdouts_faulty", "the hidden tests' manifest cannot be read") from None
    try:
        criteria = json.loads(Path(ctx.out("assemble")["scorecard"]).read_text())["criteria"]
        if not isinstance(criteria, dict):
            raise TypeError("criteria is not a mapping")
    except (OSError, ValueError, KeyError, TypeError) as exc:
        raise Fault("holdouts_faulty", f"the scorecard could not be read: {type(exc).__name__}") from None
    untestable = [each for each in gate if criteria.get(each) not in ("met", "not_met")]
    listed = [{"id": ident, "verdict": word} for ident, word in crossing.verdicts(gate, criteria).items]
    signal = ("untestable" if untestable else
              "passed" if all(each["verdict"] == "met" for each in listed) else "not_passed")
    return signal, {"verdicts": listed, "untestable": untestable}
```

`stages/__init__.py`: import the three modules and add `"gather": Stage(gather.run), "assemble": Stage(assemble.run), "verdict": Stage(verdict.run)` to `STAGES`.

`sandboxes.py`, class `Real`:

```python
    def validate_joint(self, *, parts: Sequence[launcher.Part], holdouts: Path, out: Path, test_image: str, label: str,
                       test_limit: int, on_start: Callable[[str, str], None]) -> int:
        return launcher.validate_joint(parts=parts, holdouts=holdouts, out=out, test_image=test_image, label=label,
                                       test_limit=test_limit, on_start=on_start)
```

`engine/src/airlock_engine/joint.py`:

```python
"""A joint lane's run: a fixed graph with no worker in it, walked by the same runner as any other."""
from __future__ import annotations

from collections.abc import Callable

from . import control, forge, lanes
from .context import Context, Services
from .graph import Choice, Fail, Loop, Node, StageNode
from .ledger import Ledger
from .runner import Runner
from .sandboxes import Real

# One pass: gather, build and test, read the verdict. A build that fails, or a criterion not met, fails the run;
# a criterion the tests could not judge stops it for a person, as it does on a ticket's lane.
GRAPH: tuple[Node, ...] = (
    Loop("once", 1, (StageNode("gather"),
                     StageNode("assemble", repeat_on=("build_failed",)),
                     StageNode("verdict", stop_on=("untestable",))), ("verdict", "passed")),
    Choice("once", (), (Fail("not_passed"),)),
)


def start(config: lanes.Config, name: str, *, services: Services | None = None,
          on_run: Callable[[str], None] | None = None) -> tuple[str, str, str]:
    """Run the joint lane once. Returns the run id, the result and its reason. The run is named after the lane."""
    lane = config.joint[name]
    home = control.home(config)
    ledger = Ledger(home / "ledger.db")
    try:
        run_id = ledger.new_run(name, name, config.joint_hash(name))
        if on_run is not None:
            on_run(run_id)
        folder = home / "runs" / run_id
        with control.locked(folder):
            kind = next(iter(lane.inputs.values())).repo.forge
            ctx = Context(run_id=run_id, lane=lane, ticket_path=config.path, folder=folder, ledger=ledger,
                          services=services or Services(sandboxes=Real(), forge=forge.for_repo(kind)))
            ctx.event("run_started", {"ticket": name, "lane": name, "graph_hash": config.joint_hash(name),
                                      "budgets": {"iterations": 1}, "resumed": False, "joint": sorted(lane.inputs)})
            control._sweep(ctx)
            return run_id, *Runner(ctx, GRAPH).run()
    finally:
        ledger.close()
```

`control.py`:
- `_lane` raises for a name that is in neither `config.lanes` nor `config.joint`, and is not called for a joint lane.
- In `start`, right after `config = _checked(config_path)`:

```python
    if lane in config.joint:
        if ticket is not None:
            raise CannotStart([f"lane {lane} is a joint lane and has no tickets; run it without naming one"])
        from . import joint      # here, not at the top: joint needs this module
        return joint.start(config, lane, services=services, on_run=on_run)
```

- In `resume`, right after `run` is found: 

```python
        if run.lane in config.joint:
            raise CannotStart([f"run {run_id} is a joint lane's and is not resumed; run the lane again"])
```

`checks.py`: where Task 5 loops over `config.lanes` to resolve images, also

```python
        for name, lane in config.joint.items():
            for key, each in lane.inputs.items():
                found += lane_images.resolve(f"lane {name}: input {key}", each.images, read_from(each.repo))[1]
```

and `notes` says, for each joint lane, `f"lane {name}: a joint lane; it builds {', '.join(lane.inputs)} from their base branches and has no worker"`.

`report.list_text`, after the loop over `config.lanes`:

```python
    for name, lane in config.joint.items():
        lines.append(name)
        mine = [run for run in runs if run.lane == name]
        if not mine:
            lines.append(f"  {', '.join(lane.inputs)}  none")
            continue
        latest = mine[-1]
        running = control.is_locked(control.home(config) / "runs" / latest.run_id)
        lines.append(f"  {', '.join(lane.inputs)}  {state(summarise(ledger.events(latest.run_id)), running)} ({latest.run_id})")
```

`cli._images` (Task 5) takes a joint lane too: when `name in config.joint`, it builds the dev and run image of every input that has `images`, printing `first dev: <name>` and `first run: <name>`; add the test `test_images_builds_every_input_of_a_joint_lane` to `engine/tests/test_joint.py`, asserting those lines with `cli.layers.build` replaced as in Task 5.

Run: `uv run pytest -q engine` — expected: all pass.

- [ ] **Step 4: The real thing: two repos, one sealed sandbox**

Create `engine/tests/test_sandbox_joint.py`:

```python
"""A joint lane through real sandboxes: two programs from two repositories, built apart, tested together under the
seal, with no network and no model. The second reads what the first wrote."""
import subprocess

import pytest

from airlock_sandbox import openshell

from airlock_engine import control
from engine_helpers import git

pytestmark = pytest.mark.sandbox

LANES = """\
version: 1
lanes:
  together:
    inputs:
      first:  {repo: {forge: local, name: first.git, base: main}, build: {command: "sh build.sh", built_dir: out}}
      second: {repo: {forge: local, name: second.git, base: main}, build: {command: "sh build.sh", built_dir: out}}
    holdouts: together
    test_minutes: 10
"""
BUILD = {
    "first": "mkdir -p out/bin\nprintf '#!/bin/sh\\nprintf \"made by first\\\\n\" > \"$1\"\\n' > out/bin/make-note\nchmod +x out/bin/make-note\n",
    "second": "mkdir -p out/bin\nprintf '#!/bin/sh\\ncat \"$1\"\\n' > out/bin/read-note\nchmod +x out/bin/read-note\n",
}
MANIFEST = "project: together\ncriteria: [AC-01]\nentry_points:\n  make-note: first/bin/make-note\n  read-note: second/bin/read-note\n"
SCENARIO = """\
id: second-reads-what-first-wrote
criteria: [AC-01]
steps:
  - run: make-note
    args: ["{work}/note.txt"]
    expect: {exit: 0}
  - run: read-note
    args: ["{work}/note.txt"]
    expect: {exit: 0, stdout: {exact: "made by first\\n"}}
"""


def project(tmp_path, build=BUILD):
    for name in ("first", "second"):
        seed = tmp_path / f"seed-{name}"
        seed.mkdir()
        (seed / "build.sh").write_text(build[name])
        git(seed, "init", "-q", "-b", "main")
        git(seed, "config", "user.email", "seed@example.invalid")
        git(seed, "config", "user.name", "seed")
        git(seed, "add", ".")
        git(seed, "commit", "-q", "-m", name)
        subprocess.run(["git", "clone", "-q", "--bare", str(seed), str(tmp_path / f"{name}.git")], check=True)
    (tmp_path / "together" / "scenarios").mkdir(parents=True)
    (tmp_path / "together" / "airlock.yaml").write_text(MANIFEST)
    (tmp_path / "together" / "scenarios" / "pair.yaml").write_text(SCENARIO)
    (tmp_path / "lanes.yaml").write_text(LANES)
    return tmp_path


def none_left() -> bool:
    listing = openshell._checked("sandbox", "list").stdout.decode()
    return "airlock-build" not in listing and "airlock-test" not in listing


def test_two_programs_from_two_repositories_are_built_apart_and_pass_together(tmp_path):
    root = project(tmp_path)
    assert control.start(root / "lanes.yaml", "together") == ("together-1", "passed", "")
    assert none_left()


def test_the_pair_fails_when_the_second_does_not_read_what_the_first_wrote(tmp_path):
    broken = dict(BUILD, second=BUILD["second"].replace('cat \\"$1\\"', "echo nothing"))
    assert broken != BUILD
    root = project(tmp_path, broken)
    assert control.start(root / "lanes.yaml", "together")[1:] == ("failed", "not_passed")
    assert none_left()


def test_an_input_that_does_not_build_fails_the_pair_and_leaves_no_sandbox(tmp_path):
    root = project(tmp_path, dict(BUILD, first="exit 3\n"))
    assert control.start(root / "lanes.yaml", "together")[1:] == ("failed", "not_passed")
    assert none_left()
```

Run: `uv run airlock-sandbox build-image` if the base is stale, then `uv run pytest -q -m sandbox engine/tests/test_sandbox_joint.py`, then `openshell sandbox list`.
Expected: 3 passed; `No sandboxes found.` If the first test fails on the scenario's shape, read the scorecard's reason in `.airlock/runs/together-1/stage-*/validation/` and fix the scenario text in the test, not the harness.

- [ ] **Step 5: Document, run, commit**

In `docs/interfaces.md`, add a section "A joint lane" after the lane file's description: the YAML from this task's Interfaces block; "It has no worker, no tickets, no credential and no graph of its own. `airlock run --lane NAME` runs it once: `gather` clones each input at its base branch, `assemble` builds each in a build sandbox of its own (on that input's dev image, with its package hosts) and unpacks each built folder at `/sandbox/built/<input>` in one test sandbox with no network, and `verdict` reads each criterion of the hidden tests as met or not met. The run passes when every criterion is met, fails when one is not or an input does not build, and stops for a person when the tests could not judge one. A run is named after the lane (`together-1`). It is not resumed: run the lane again. The hidden tests' `entry_points` begin with an input's name."; and add the three stages to the table of stages and signals.

Run: `uv run pytest -q harness images tools` then `uv run pytest -q engine` — expected: all pass.

```bash
uv run python tools/check_generic.py
git add engine images docs/interfaces.md
git commit -m "A joint lane: several repos built from their base branches and tested together, with no worker"
```

---

### Task 10: Everything together, for real, and the design brought into line

**Files:**
- Modify: `docs/interfaces.md` (the attack table), `docs/specs/2026-12-07-piece5-licence-demo-design.md` (planning repo)
- Create: `docs/reviews/2026-12-07-piece5b-airlock-changes.md` (planning repo)

**Interfaces:** consumes everything above; produces the merged branch.

- [ ] **Step 1: The attack table gains the rows this piece opens or closes**

In `docs/interfaces.md`, add to the table of scripted attacks, each with the test that shows it:

| A worker tries to | What happens |
|---|---|
| Upload to a package host, or reach any other host | Refused at the gateway: only `GET` and `HEAD` to the lane's hosts. `images/tests/test_sandbox_packages.py` |
| Carry text out in the query of a download | **Not stopped.** The worker sandbox holds its own code and the spec, never the hidden tests or a credential. Said in `docs/project-contract.md` |
| Change the image its own work is built or judged in | Has no effect on its run: both images are built from the base branch. The pull request says in bold that a definition changed. `engine/tests/test_stages_host.py` |
| Commit an image definition that changes the harness | After a person merges it, `airlock images` refuses the image and removes it. `images/tests/test_sandbox_layers.py` |
| Reach the network from the test sandbox, through the built folder's code | No network there, whatever the lane says. `images/tests/test_sandbox_packages.py` |
| Have one input of a joint lane write over another's files | Each is unpacked under a seal that lets it write its own folder only. `images/tests/test_launcher.py`, `engine/tests/test_sandbox_joint.py` |

- [ ] **Step 2: The whole default suite and the generic check**

Run: `uv run python tools/check_generic.py`, `uv run pytest -q harness images tools`, `uv run pytest -q engine`
Expected: `check_generic: clean`; every test passes. Write the two counts into the ledger.

- [ ] **Step 3: The real-sandbox suite, on a fresh base image**

Run: `uv run airlock-sandbox build-image`, then `uv run airlock check --lanes examples/toy/lanes.yaml`, then `uv run pytest -q -m sandbox`, then `openshell sandbox list` and `docker images airlock-layer`.
Expected: `nothing wrong`; every sandbox test passes (the three Linux-only broker tests skip on this machine, as before); `No sandboxes found.`; no `airlock-layer` image left by a test. Keep the output as `task-10-sandbox.txt` in the plan's workspace.

- [ ] **Step 4: The meter suite**

The installed meter runs the main checkout's code, which this branch does not change, so it is not reinstalled. Run: `uv run airlock meter status`, then `uv run pytest -q -m meter`.
Expected: the meter answers; every meter test passes. If `meter status` says its code has changed, stop and tell Andy: reinstalling is his call.

- [ ] **Step 5: One real toy run, with Andy's go-ahead at this step**

Ask Andy before this step: it uses the subscription (about $0.10) and opens a pull request on `floyda/airlock-toy`.

In a scratch copy of `examples/toy/lanes.yaml`, give the `toy` lane `packages: [pypi.org]`, `cap: meter` and `hard_usd: 2.00`, and run `uv run airlock run --lanes <copy> --lane toy T-001`. This is the one check that the model's provider, the meter and a package rule can be on one worker sandbox together, which no test without a credential can show.
Expected: `T-001-N: passed`; `uv run airlock report` shows the meter's total equal to the ledger's; `openshell sandbox list` says `No sandboxes found.` Close the pull request and delete its branch afterwards, with Andy's word, as for the earlier toy runs.

If the sandbox cannot be created with all three, record the gateway's message and stop: that is a finding for Andy, not something to work around.

- [ ] **Step 6: The findings page and the design doc**

In the planning repo, write `docs/reviews/2026-12-07-piece5b-airlock-changes.md`: what was built against each of the design's seven changes; the measurements table from the top of this plan; the six rulings, each with what was decided, why, and what it costs if wrong; every further ruling from the ledger; the counts from Steps 2 to 5; and "Not proven" (at least: a query string to a package host; here-documents in an image definition; a joint lane whose inputs sit on different forges).

In `docs/specs/2026-12-07-piece5-licence-demo-design.md`, bring four lines into line with the rulings: images are named by content, not by lane; a definition is built with no context; only an **open** pull request holds the next ticket back; the pull request reports the lock file a lane names by how many lines changed. Add under "Changes to airlock", item 2: "`ENV` lines in a definition do not reach a sandbox; programs go on the default path."

Commit both in the planning repo.

- [ ] **Step 7: Final review, then merge with Andy's go-ahead**

Dispatch the whole-branch review on the most capable model, with this plan's Review Focus and the ledger's rulings. Fix what is Critical or Important, test-first. Then report to Andy: the counts, the rulings, the deferred minors, and what is not proven. Merge to `main` and push only when he says so.
