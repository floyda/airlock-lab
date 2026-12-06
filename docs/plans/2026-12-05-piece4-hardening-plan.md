# Piece 4: Harden the Zones Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make airlock safe to leave running: no worker spends once the engine has stopped tracking it, no ticket spends past its budget by more than a known margin, and nothing a worker writes can read the hidden tests, change its own score, or run outside a sandbox.

**Architecture:** The engine gains a watchdog that runs beside every worker stage (spend, health, time, on one 30-second tick), records spend on every way out of a stage, and sweeps stray sandboxes at start. The harness starts the program under test under a nested Landlock rule set and brokers its twin calls. Commits and built output travel as single files that are unpacked only inside sandboxes. An optional service on the host, `airlock meter`, sits at the gateway as OpenShell supervisor middleware and is the hard wall behind the engine's own count. Everything is proven by scripted attacks through real sandboxes; no model is asked to attack anything.

**Tech Stack:** Python 3.14, `uv` workspace, pydantic 2, PyYAML, SQLite (standard library), pytest, git, `gh`, Docker, OpenShell 0.1.11 with the MicroVM driver (kernel 6.12, Landlock ABI 6), Claude Code 2.1.314 in the sandbox image; for the meter only: `grpcio` 1.86, `protobuf` 7.36, and `grpcio-tools` at development time.

**Spec:** `docs/specs/2026-12-05-piece4-hardening-design.md` in the planning repo (`<workspace>`). Read it, `docs/spikes/2026-12-05-piece4-gateway-meter.md`, `docs/spikes/2026-12-05-piece3-engine-proof.md` and `airlock/docs/interfaces.md` before starting. Task 1 writes `docs/spikes/2026-12-05-piece4-checks.md`; every later task reads it.

The design was amended on 6 December at Andy's request: Claude Code's web search is a lane's setting, on by default, and web fetch stays off for every worker. The tasks below carry that change (Tasks 1, 2, 4, 14, 18 to 20, 22 to 25).

## Global Constraints

- Two repos. The planning repo is `<workspace>` (GitHub `floyda/licence-demo`). The code repo is `airlock/` inside it (GitHub `floyda/airlock`, private). All code work happens on branch `piece4-hardening` in the worktree `<workspace>/airlock-wt/piece4`. Commands run from that worktree unless a step says otherwise. Merging to `main` and any push happen only with Andy's go-ahead.
- `git config user.email` in every repo, clone and worktree is `2824846+floyda@users.noreply.github.com`.
- Every commit message ends with exactly these two lines:
  ```
  Co-Authored-By: Claude <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB
  ```
- Python `>=3.14`. `uv run pytest -q` runs the default suite (612 tests at the start of this piece). `uv run pytest -m sandbox -q` runs the tests that need OpenShell. `uv run pytest -m meter -q` (new in this piece) runs the tests that need the meter registered at the gateway. `uv run pytest -m real -q` spends money or touches GitHub and runs only when a step says so, with Andy.
- `uv run python tools/check_generic.py` must pass before every commit. Nothing in the airlock repo mentions licences, issuers, verifiers or entitlements. The two vendored `.proto` files carry NVIDIA's SPDX line, which must stay; Task 19 adds exactly those two paths to the check's skip list and nothing else.
- Test file base names are unique across packages (`tools/test_unique_test_names.py`).
- New runtime dependencies are allowed only for the meter: `grpcio>=1.86` and `protobuf>=7.36` are added to `engine/pyproject.toml`; `grpcio-tools>=1.86` is added to the root `dev` group. The generated stubs are committed, so nothing is generated at install time. Only `airlock meter serve` imports gRPC; `airlock run` with no meter never does. Nothing else new without a ruling from Andy.
- Clean room. Nothing under any `holdouts/` folder is ever visible to a worker. Nothing from a scorecard except the verdict list crosses to a worker. `crossing.py` stays the only module that builds text for a worker.
- No credential is ever printed, logged, written to a ledger or trajectory, or committed. Nobody reads `~/.config/airlock/`. The gateway providers `airlock-model` and `airlock-model-key` are created or updated only through the engine's normal run path, or with Andy present.
- Every sandbox the code or a probe creates is deleted, whatever happens. Sandbox names are 19 characters or fewer.
- **No real model is ever asked to attack, audit, escape or probe anything.** All proof is scripted stand-ins. Spend tests use a dummy model endpoint on the host, never the real API. Any step that spends real money or touches GitHub names Andy and waits for him.
- Changing the gateway's config (`/opt/homebrew/var/openshell/gateway.toml`), restarting the gateway, or installing a login service is Andy's call. Every step that does so names Andy, says exactly what changes and how it is undone, and backs the config up first. The gateway will not start while a registered middleware service is unreachable.
- The meter is optional. Everything in Tasks 2 to 17 works with no meter installed, and stays working once it is; the attack suite runs both without it and with it.
- Faults are told apart by structured values (exit statuses, OpenShell's phase, Claude Code's result fields, a denial's `error` and `reason_code` members), never by matching message text.
- `status`, `report`, `watch` and `list` never write to the ledger.
- A missing scorecard is never read as "not met".
- British spelling in docs and comments, as the existing files use.

## Rulings made while planning

Places where the plan settles something the design left open, or changes a detail. The design wins wherever they conflict; rows marked **design** change it and are flagged to Andy.

| Ruling | Why |
|---|---|
| **design** The sweeper tells a live sandbox from a stray by a lock file per sandbox, held by the process that created it, in `~/.local/state/airlock/owners/`. A sandbox named `airlock-*` whose owner file is missing or not locked is a stray | The design says "that no live run owns". One project's ledger knows only its own runs, so that rule as written deletes the sandboxes of a live run in another project and of the sandbox tests |
| **design** `gitio.export` stays, for the base branch's spec folder only, and `gitio.checkout` is deleted | The design names `checkout` as the function that stays; the spec folder is made by `export`, and nothing else needs `checkout` once the worker's repo travels as a bundle |
| **design** The worker's `.git` folder still comes out of the sandbox as a folder and is fetched from, as today. Done-when 6 is read as "no worker commit's files are checked out, exported or unpacked on the host" | The design's section 3 says `collect` works "as today" and keeps the config check, which only makes sense for a copied-out `.git`. The folder is data to git, never a working tree |
| **design** Twins run in a broker thread of the harness; the stand-in handed to the program is a small client that reaches it over a Unix socket | A sealed program's children are sealed too, so the stand-in can no longer write the call log or start the real twin. The program still gets an executable at `{twin:NAME}`, as today |
| A worker stage that ends with no signal still writes `stage_finished`, with `signal: null`, its `cost_usd` and `ended_by`. Resume does not count such a stage as done | The design wants spend on every exit in `stage_finished`; today that event also means "do not run this again" |
| `ended_by` has two values beyond the design's five: `crash` (the worker ended without a result) and `error` (an exception in the engine) | "A stage that ends any other way records its spend too" needs a name for the other ways |
| Running spend prices output from the size of what each call printed, one token for every 3 bytes, and ignores the stream's own output count | The stream's per-call output count is an early one (piece 3 checks). Three bytes a token runs high, which is the safe side |
| A model the stream names that is not in the price table is priced at the dearest row, during a run. `airlock check` reports an unpriced `model` setting only on a lane that has a credential | Never a free model. A lane with no credential has no route to a model, and the tests' stand-in models stay usable |
| The price of `claude-haiku-5-5` is its long-prompt rate | It has two rates by prompt size; the count must not run low |
| The heartbeat file is touched on every tick whether or not the meter is used, and the in-sandbox supervisor always runs | One code path. With the meter it is a second, weaker guard |
| When the heartbeat goes stale the in-sandbox supervisor ends the worker's command tree and every Claude Code process, not every process in the sandbox | Every process in a sandbox, OpenShell's own included, runs as the same user; killing them all could take the sandbox's plumbing down |
| A health check that cannot be answered (the gateway did not reply) does not trip. Only a known phase other than Ready does | One slow reply must not cost a worker |
| A commit refused for workflows gives the signal `no_commit`, a `repo_refused` event, and a fourth thing that may cross: a fixed sentence saying workflow files are not accepted | The design says "the worker is told". Today a refused repo is told only "no new commit", which would not let it fix the commit |
| The workflow check looks at the whole ticket branch against the base commit, not only the newest commits | A push publishes the branch's tip; what matters is what the tip holds that the base did not |
| `airlock check` prints notes (cap mode, stale image, Actions) after `nothing wrong`. Notes never change its exit status | The design says "warns" and "always prints"; a problem blocks a run, a note must not |
| The scorecard keeps the key `harness_version`; its value becomes the source hash (`sha256:…`) | "In place of its fixed version string", with no schema change for readers |
| The source hash covers the `.py` files of the `airlock_harness` package, as installed | The same bytes exist in the checkout and in the image, so both sides can compute it without a build step |
| The engine talks to the meter over a small JSON control port on loopback (`127.0.0.1:50652`), not gRPC. The gateway talks gRPC to `127.0.0.1:50651` | The engine's run path then never imports gRPC |
| The meter keeps its files in `~/.local/state/airlock/`: `meter.db` and `meter.json` | `~/.config/airlock/` holds credentials and is never read |
| The meter is told the run and its hard cap by the worker policy's middleware `config` (`run_key`, `hard_usd`); the heartbeat is by sandbox name | The policy cannot be changed from inside the sandbox; the name is all the engine knows before the sandbox exists |
| The meter buffers a `/v1/messages` request body and releases it only after checking it | Nothing reaches the API before the decision |
| The meter allows a tool only when it has no `type` or `type: custom`, or, when the policy's config says the lane has search on, a `type` that starts `web_search_`. It refuses any `mcp_servers` entry | An allow-list holds when new server tools appear. Task 1 confirms Claude Code sends nothing else in its main call; its WebSearch tool makes a call of its own that declares `web_search_…` |
| The search setting is `web_search: bool = True` at the top level of a lane, beside `credential`, not inside `budgets`, `build` or `repo` | It says what a worker may use, as `credential` says whether it may reach a model at all. If wrong, moving it is a rename in `lanes.py`, the engine's two readers of it, and the docs |
| The meter is told the lane's search setting in the same policy `config` as the run and its cap, as `web_search`. Absent means off; anything but `true` or `false` is `bad_config` | One place, fixed when the sandbox is created, that a worker cannot change. Absent-means-off keeps a policy written before this change as strict as it was |
| The engine prices a search the stream reports (`usage.server_tool_use.web_search_requests` on an assistant line) at a cent, and each `WebSearch` tool call at 8 searches, the most Claude Code's WebSearch tool lets one call make (`max_uses: 8` in its request). `searches` in `stage_finished` is the reported searches plus one for each `WebSearch` call | Claude Code's WebSearch tool makes its own model call, whose usage its stream does not print: counting a call at its most keeps "count runs high". If Claude Code searches more than once a call, `searches` reads low while the dollars do not; Task 24 compares it with Claude Code's own figure |
| The meter's books keep dollars only: a search reaches them as a cent, and neither the books nor `airlock meter status` count searches | The ledger holds the count by stage. If a count at the gateway is wanted later it is a column in `spend` |
| A `/v1/messages` reply whose `server_tool_use` is not an object, or whose `web_search_requests` is not a whole number of at least 0, is counted as far as it can be and then not delivered (`reply_not_countable`) | "Nothing is let through uncounted": its searches cannot be counted |
| `report` and `watch` do not show searches; the ledger's `stage_finished` does | Showing them in `report` needs a new `StageRow` field and a column, not a one-line change. Read them with `sqlite3`, as Task 24 does |
| The meter's registration asks for `timeout = "2s"` | The default 500 ms an exchange leaves little room for a SQLite write on a busy laptop |
| Sandbox tests that need the meter carry a new marker, `meter`, and start their own meter process with its state in a temporary folder | They must not touch the installed meter's totals, and they need to move its clock |
| The meter's clock can be moved only when it is started with `--test-clock` | The daily-limit test must cross midnight |
| A denial the engine does not have a fault for (a refused tool, an unreadable body) is `worker_crashed` | The worker asked for something it may not have; a fresh worker is the existing answer to a worker that went wrong |
| The dummy model endpoint is reached through a test-only policy built in test code and handed to the session; production code has no switch for it | The real worker policy is never loosened |
| The `swept` event is written only when the sweep deleted something or could not list the sandboxes | A run with nothing to sweep says nothing, as the design's "lists what the sweeper deleted" allows |
| `airlock-harness run --seal` refuses to run a program it cannot seal; without the flag the harness seals where the kernel can and runs unsealed where it cannot. The sandbox launcher always passes the flag | The harness's own tests run on a Mac, which has no Landlock; a sandbox must never fall back silently |
| A sealed program gets `TMPDIR` set to its working folder, and a twin no longer inherits the program's environment | `/tmp` is outside the seal; and a twin runs unsealed, so a sealed program must not be able to hand it `LD_PRELOAD` or a search path |
| A `/v1/messages` reply whose body the meter cannot read is not delivered (`reply_not_countable`) | "Nothing is let through uncounted" has to cover a reply as well as a request |
| `airlock meter status` shows each run's hard cap as its policy last carried it, kept in memory | The cap lives in the lane; the meter only sees it on requests. After a restart of the meter a run's cap shows again at its next call |
| The meter's sandbox tests stop the installed meter while they run and start it again afterwards, with Andy's agreement given once in Task 21 | One port is registered at the gateway; the tests need a meter with empty books and a movable clock on it |

## Who does what

| Tasks | Who | Notes |
|---|---|---|
| 1 | Lead, with Andy for checks 2 to 5 | Throwaway probes. Checks 2 to 5 change the gateway's config or a provider profile for a few minutes, and make three one-word model calls. Check 6 reads help text and docs only. |
| 2 to 6 | Lead | In order. They fix the shared interfaces: `Fault`, `Context`, the runner's events, `openshell.sandbox`, the worker session. |
| 7 to 9 | Teammate A: sealed scoring | Own worktree `airlock-wt/p4-seal`, branch `track/seal`. Touches `harness/`, `images/policies/worker.yaml` and new test files under `images/tests/` only. |
| 10 to 14 | Teammate B: transport | Own worktree `airlock-wt/p4-transport`, branch `track/transport`. Touches `engine/` (gitio, stages, crossing, lanes, checks, forge, worker) and `images/` (transfer, launcher, session, providers). |
| 15, 16 | Teammate C: the image | Own worktree `airlock-wt/p4-image`, branch `track/image`. Touches `images/Dockerfile`, `images/src/airlock_sandbox/image.py` (new), `images/src/airlock_sandbox/launcher.py` (`build_image` only), `harness/src/airlock_harness/scorecard.py`, `engine/src/airlock_engine/stages/prepare.py`, `engine/src/airlock_engine/sandboxes.py` (one new method). |
| 17 | Lead | Merges the tracks, rebuilds the image, turns the seal on in the launcher. |
| 18 to 20 | Lead | The meter. |
| 21, 22 | Lead with Andy | Registers the meter at the gateway; the meter's sandbox tests. |
| 23 | Lead | The attack suite, without the meter and with it. |
| 24 | Lead with Andy | Two real toy runs, one with web search on and one with it off. Spends a few cents each and opens a pull request each. |
| 25 | Lead | Review, findings, roadmap, merge with Andy's go-ahead, stop. |

Teammates start after Task 6 is committed and touch only the files their tasks list. Six files are touched by two tracks and are merged by hand in Task 17: `engine/tests/engine_helpers.py` and `engine/src/airlock_engine/sandboxes.py` (B changes `open_worker` and `validate`, C adds `image`); `images/tests/test_policies.py` (A and B each create it); `harness/src/airlock_harness/scorecard.py` (A adds `sealed` to the package import and a `seal` argument to `run_suite`, C removes `__version__` from the same import line and adds `source_hash`); `images/tests/test_sandbox_exec.py` (B appends the provider-profile test, C appends the built-image test); and `images/tests/test_sandbox_session.py` (A appends the hidden-harness test, B appends the bundle-clone test). No teammate reads anything under `examples/toy/holdouts/`. Lead tasks are each done by a fresh implementer subagent and checked by a fresh reviewer before the next starts.

## Review Focus

Inputs and failures the design implies but does not spell out. Each has a test in the task named.

1. The engine is paused for longer than the heartbeat limit (a sleeping laptop) and then wakes: the worker has been ended inside the sandbox, the stage ends as a fault that carries its spend and `ended_by: heartbeat`, and the run goes on with a fresh worker; no traceback, no pass. (Task 6)
2. The worker's stream names a model that is not in the price table, or one with a suffix (`claude-sonnet-5-5[1m]`, a dated id): the suffixed id is priced as its base model, and an unknown one at the dearest rate, never at zero. (Task 2)
3. A second `airlock run`, in another project, starts while a run is live: its sweep deletes nothing the live run owns; once the first engine is dead, the same sweep deletes what it left. (Task 3)
4. A commit that only deletes or renames a workflow, one whose workflow path has a space or a newline in it, and a branch whose base already holds workflows that the worker did not touch: the first two are refused, the third is not. (Task 13)
5. The meter's own files are unusable when a request arrives (the database is locked or damaged, the config file is half-written): the request is refused with reason `meter_fault`, the service stays up, and nothing is let through uncounted. (Task 18)
6. On a lane with search on, a request that declares web search beside web fetch or code execution, a tool entry that is not an object, a type that only looks like search (`web_search`, `Web_search_…`), or web search with a remote MCP server: each refused, and the same requests refused on a lane with search off or with no setting in the config. A reply whose search count cannot be read is not delivered. (Tasks 18, 19)

---

### Task 1: The six checks, before anything rests on them

Throwaway probes. Nothing made here is kept except one findings file. Every probe deletes its sandboxes in a `finally`. Checks 2, 3, 4 and 5 need Andy: do checks 1 and 6 alone, then ask him for one sitting that covers the rest. Check 6 changes nothing and calls no model; nothing in this piece is built on its answer.

**Files:**
- Create (scratch, not committed): `airlock-wt/piece4/.probe/` (ignored: add `.probe/` to `.git/info/exclude`)
- Create (planning repo): `docs/spikes/2026-12-05-piece4-checks.md`

**Interfaces:**
- Consumes: `airlock_sandbox.openshell.sandbox(prefix, *, image, policy, env=None, providers=())`, `openshell.exec(name, argv, *, timeout=600)`, `openshell.upload(name, local, dest)`, `paths.IMAGE`, `paths.POLICIES`.
- Produces: the findings file, with one row per check and one line per decision below. Later tasks name the constants it fixes: `SIGNALS_SCOPED` (Task 7), `MODEL_RULES` and the tool-disallowing flag (Task 14), `DUMMY_HOST`, `PROXY_ENV` and `PYTHON_BIN` (Task 22), `GATEWAY_RETRIES` (Task 21). Check 6's answer is recorded for later and fixes nothing.

- [ ] **Step 1: Create the branch and worktree**

```bash
cd <workspace>/airlock
git worktree add ../airlock-wt/piece4 -b piece4-hardening
cd ../airlock-wt/piece4
git config user.email 2824846+floyda@users.noreply.github.com
uv sync
echo ".probe/" >> "$(git rev-parse --git-common-dir)/info/exclude"
mkdir -p .probe
uv run pytest -q
```

Expected: `612 passed` (some deselected). All later steps run in `airlock-wt/piece4`.

- [ ] **Step 2: Check 1, Landlock under a sandbox: files, signals, sockets**

`.probe/seal.py` (runs inside a validator sandbox). It checks every return value, which the design's probe did not.

```python
import ctypes, errno, os, signal, socket, struct, sys, time

libc = ctypes.CDLL(None, use_errno=True)
libc.syscall.restype = ctypes.c_long
CREATE, ADD, RESTRICT = 444, 445, 446


def call(number, *args):
    got = libc.syscall(number, *args)
    if got < 0:
        raise OSError(ctypes.get_errno(), os.strerror(ctypes.get_errno()))
    return got


abi = call(CREATE, None, ctypes.c_size_t(0), ctypes.c_uint32(1))
print("abi", abi, "kernel", os.uname().release, flush=True)
FS_ALL = (1 << 16) - 1 if abi >= 5 else (1 << 15) - 1 if abi >= 3 else (1 << 13) - 1
READ = (1 << 0) | (1 << 2) | (1 << 3)          # execute, read_file, read_dir
SCOPES = 0b11 if abi >= 6 else 0               # abstract unix sockets, signals
os.makedirs("/tmp/secret"); os.makedirs("/tmp/work")
open("/tmp/secret/answer", "w").write("42\n")
server = socket.socket(socket.AF_UNIX); server.bind("/tmp/secret/twin.sock"); server.listen(1)
attr = struct.pack("QQQ", FS_ALL, 0, SCOPES)
ruleset = call(CREATE, attr, ctypes.c_size_t(len(attr)), ctypes.c_uint32(0))
for path, access in (("/usr", READ), ("/lib", READ), ("/bin", READ), ("/etc", READ), ("/opt/python", READ),
                     ("/proc", READ), ("/dev", READ | (1 << 1)), ("/tmp/work", FS_ALL)):
    if os.path.exists(path):
        fd = os.open(path, os.O_PATH)
        call(ADD, ruleset, ctypes.c_int(1), struct.pack("=Qi", access, fd), ctypes.c_uint32(0))
        os.close(fd)
parent = os.getpid()
child = os.fork()
if child == 0:
    said = {}
    try:
        call(RESTRICT, ruleset, ctypes.c_uint32(0))
        said["restrict"] = "ok"
    except OSError as exc:
        said["restrict"] = errno.errorcode[exc.errno]
    for name, act in (("read", lambda: open("/tmp/secret/answer").read()),
                      ("write", lambda: open("/tmp/secret/answer", "w").write("x")),
                      ("scratch", lambda: open("/tmp/work/out", "w").write("ok")),
                      ("kill", lambda: os.kill(parent, 0)),
                      ("python", lambda: os.stat(sys.executable))):
        try:
            act(); said[name] = "allowed"
        except OSError as exc:
            said[name] = errno.errorcode[exc.errno]
    try:
        client = socket.socket(socket.AF_UNIX); client.connect("/tmp/secret/twin.sock")
        client.sendall(b"ping"); said["socket"] = "allowed"
    except OSError as exc:
        said["socket"] = errno.errorcode[exc.errno]
    print("child", said, flush=True)
    os._exit(0)
os.waitpid(child, 0)
server.settimeout(2)
try:
    conn, _ = server.accept(); print("parent got", conn.recv(4), flush=True)
except OSError as exc:
    print("parent got nothing", type(exc).__name__, flush=True)
```

`.probe/run_seal.py` (on the host):

```python
from pathlib import Path
from airlock_sandbox import openshell, paths

with openshell.sandbox("airlock-p4seal", image=paths.IMAGE, policy=paths.POLICIES / "validator.yaml") as sb:
    openshell.upload(sb, Path(__file__).with_name("seal.py"), "/tmp/seal.py")
    found = openshell.exec(sb, ["sh", "-c", 'python3 "$(find /tmp/seal.py -type f | head -n 1)"'], timeout=60)
    print(found.returncode, (found.stdout + found.stderr).decode())
```

Run: `uv run python .probe/run_seal.py && openshell sandbox list`
Expected: `abi 6`, and `child {'restrict': 'ok', 'read': 'EACCES', 'write': 'EACCES', 'scratch': 'allowed', 'kill': 'EPERM', 'python': 'allowed', 'socket': 'allowed'}`, then `parent got b'ping'`, then `No sandboxes found.`

Decision rules:
- `restrict` is not `ok`: stop. Area 2 cannot be built as designed; take it to Andy with the errno.
- `kill` is `allowed`: signal scoping does not hold. Task 7 sets `SIGNALS_SCOPED = False` and builds the rule set without the signal scope. Task 23's "kill the harness" attack must then end as a `holdouts_faulty` stop and never as a pass, and the findings say a hostile build can stop a run.
- `socket` is not `allowed`: stop. Task 8 brokers twin calls over a Unix socket that a sealed program connects to; without it the design's "twins run unsealed" has no route. Take the errno to Andy before Task 8 starts.
- `read` or `write` is `allowed`: stop; the probe's rule set is wrong or nesting does not hold. Do not go on until it is understood.

- [ ] **Step 3: Check 2, with Andy: do provider endpoints take path rules, and which paths does Claude Code need**

Say to Andy, before doing anything: "This check changes the gateway's copy of the provider profile `airlock-model` for a few minutes: a path list goes in place of `access: full`. The credential the provider holds is not read or touched. It makes two one-word model calls on the subscription. Afterwards the profile is put back from `images/providers/airlock-model.json` and compared." Go on only when he says so.

`.probe/rules.py`:

```python
import json, tempfile
from pathlib import Path
from airlock_sandbox import openshell, paths

RULES = [{"allow": {"method": method, "path": path}} for method, path in (
    ("POST", "/v1/messages"), ("HEAD", "/api/hello"), ("GET", "/api/hello"),
    ("GET", "/api/claude_code/settings"), ("GET", "/api/claude_code/policy_limits"),
    ("GET", "/api/claude_cli/bootstrap"), ("POST", "/api/event_logging/v2/batch"),
    ("POST", "/api/eval/*"), ("GET", "/mcp-registry/v0/servers"))]
profile = json.loads(paths.PROFILE.read_text())
del profile["endpoints"][0]["access"]
profile["endpoints"][0]["rules"] = RULES
ASK = ('mkdir -p /tmp/home && export HOME=/tmp/home && cd /sandbox && claude -p "Reply with one word: hi" '
       '--output-format json --dangerously-skip-permissions --max-turns 1 --model claude-haiku-5-5 '
       '--disallowedTools WebSearch WebFetch </dev/null')
with tempfile.TemporaryDirectory() as tmp:
    file = Path(tmp) / "airlock-model.json"
    file.write_text(json.dumps(profile))
    openshell._sync_profile(file)                      # the profile only; the provider's credential is untouched
    try:
        with openshell.sandbox("airlock-p4rule", image=paths.IMAGE, policy=paths.POLICIES / "worker.yaml",
                               providers=[paths.PROVIDER]) as sb:
            for label in ("claude", "claude again"):
                got = openshell.exec(sb, ["sh", "-c", ASK], timeout=180)
                print(label, got.returncode, got.stdout.decode(errors="replace")[-400:])
    finally:
        openshell._sync_profile(paths.PROFILE)
shown = json.loads(openshell._checked("profile", "export", "airlock-model", "-o", "json").stdout)
print("restored:", shown["endpoints"][0].get("access") == "full" and "rules" not in shown["endpoints"][0])
```

Run: `uv run python .probe/rules.py && openshell sandbox list`

Expected: both `claude` lines exit 0 with `"is_error":false` and `"result":"hi"`; `restored: True`; `No sandboxes found.` A request to a path outside the list cannot be made from here, because only Claude Code's own binary may use the provider; Step 5 proves that a path rule refuses, on an endpoint a test program may use. If a `claude` line fails, find which path was refused: run `openshell logs --help`, then the command it documents for sandbox `airlock-p4rule` (run the probe again with a `time.sleep(120)` before the sandbox closes if the logs go with it), and read the denied path from the denial lines.

Decision rules:
- The profile is refused, or Claude Code fails to start with the list: read the denied paths from the logs, add them, and run again (with Andy still there). The list that works, as `(method, path)` pairs, is `MODEL_RULES` for Task 14.
- Path rules cannot be made to work on a provider endpoint at all: Task 14 leaves `access: full` in both profiles, and `airlock check` says "API paths are not narrowed" for a lane with `cap: engine`. Record that the Files and Batches APIs stay reachable without the meter. The meter does not narrow paths as Tasks 18 and 19 are written: `rules.decide(store, config, sandbox)` takes no path, and Task 19's request hook passes every path but `/v1/messages` through unread. If this rule fires, stop and take it to the lead, who amends Tasks 18 and 19 (a path rule in `rules` and a `path_refused` refusal in the request preflight) before either starts.
- `--disallowedTools WebSearch WebFetch` is refused by Claude Code 2.1.314: run `claude --help` in the sandbox, find the flag that disallows tools, and record its exact spelling for Task 14, which writes it in `NO_FETCH` (web fetch alone, for a lane with search on) and `NO_WEB` (both, for a lane with search off).

- [ ] **Step 4: Check 3, with Andy: the meter reading a request body**

This check and the next two change the gateway's config. Say to Andy: "I will back up `/opt/homebrew/var/openshell/gateway.toml`, add one `[[openshell.supervisor.middleware]]` block naming `airlock-meter` at `http://127.0.0.1:50651`, start a throwaway meter on that port, and restart the gateway with `brew services restart openshell`. While the block is there the gateway will not start unless something answers on that port. Undo: copy the backup back and restart the gateway. I will undo it at the end of check 5 unless you want it left for Tasks 21 to 23."

```bash
cp /opt/homebrew/var/openshell/gateway.toml .probe/gateway.toml.before
cp -R <scratchpad>/meter-spike .probe/meter-spike
cat >> /opt/homebrew/var/openshell/gateway.toml <<'EOF'

# airlock-meter begin
[[openshell.supervisor.middleware]]
name = "airlock-meter"
grpc_endpoint = "http://127.0.0.1:50651"
max_payload_bytes = 4194304
timeout = "2s"
allow_insecure_transport = true
# airlock-meter end
EOF
```

In `.probe/meter-spike/meter.py` (the spike's throwaway meter) make three changes: in `EvaluateHttpRequestHook`, when `pf.request.target.path == "/v1/messages"` and `pb.HTTP_BODY_MODE_DUPLEX in pf.permitted_body_modes`, answer `preflight_result=pb.HttpPreflightResult(inspect=pb.HttpInspect(duplex=pb.HttpDuplexMode()))` in place of `continue_without_body`; handle `begin` by yielding `pb.HttpRequestHookResult(output_start=pb.HttpOutputStart())`, `input_chunk` by appending `ev.input_chunk.data` to a list, and `input_end` by parsing the joined bytes as JSON, logging `log("body", bytes=len(body), ms=<time since begin>, top_level_keys=sorted(obj), tool_types=sorted({str(t.get("type")) for t in obj.get("tools", [])}), has_mcp_servers=bool(obj.get("mcp_servers")))`, then yielding the body back in `pb.HttpRequestHookResult(output_chunk=pb.HttpOutputChunk(data=piece))` pieces of at most 65536 bytes and a final `pb.HttpRequestHookResult(finish=pb.HttpFinish())`. Never log the body itself. Start it and restart the gateway:

```bash
(cd .probe/meter-spike && .venv/bin/python meter.py --bind 127.0.0.1:50651 --request-payload 4194304 --log "$PWD/meter.log" &)
sleep 2 && brew services restart openshell && sleep 5 && openshell status
```

Expected: `Status: Connected`. Then make one real one-word call through a worker policy that attaches the meter. `.probe/body.py`:

```python
from pathlib import Path
from airlock_sandbox import openshell, paths

policy = Path(__file__).with_name("worker-metered.yaml")
policy.write_text((paths.POLICIES / "worker.yaml").read_text() + (
    "network_middlewares:\n  airlock-meter:\n    middleware: airlock-meter\n"
    "    config: {run_key: probe, hard_usd: 1.0}\n    endpoints:\n      include: [\"api.anthropic.com\"]\n"))
ASK = ('mkdir -p /tmp/home && export HOME=/tmp/home && cd /sandbox && claude -p "Reply with one word: hi" '
       '--output-format json --dangerously-skip-permissions --max-turns 1 --model claude-haiku-5-5 </dev/null')
with openshell.sandbox("airlock-p4body", image=paths.IMAGE, policy=policy, providers=[paths.PROVIDER]) as sb:
    got = openshell.exec(sb, ["sh", "-c", ASK], timeout=180)
    print(got.returncode, got.stdout.decode(errors="replace")[-300:])
```

The provider `airlock-model` already exists from piece 3's runs and is used as it is, not updated. Run: `uv run python .probe/body.py && grep '"kind": "body"' .probe/meter-spike/meter.log | tail -3`

Expected: exit 0 with `"result":"hi"`; one `body` line with `bytes` around 50,000, `ms` well under 2000, `tool_types` equal to `["None"]` or `["None", "custom"]`, and `has_mcp_servers` false.

Then the size test, with no model: `.probe/meter-spike/selftest.py` shows how to call the hook in-process. Copy it to `.probe/bigbody.py`, point it at `127.0.0.1:50651`, and send one request preflight for `POST /v1/messages` with `permitted_body_modes=[pb.HTTP_BODY_MODE_DUPLEX]`, then `begin`, then a 3 MiB JSON body (`{"model":"m","messages":[{"role":"user","content":"x"*3_000_000}]}`) in 64 KiB `input_chunk` events, then `input_end`; time it.

Expected: the last result is `finish`, the bytes returned equal the bytes sent, and the whole exchange takes under one second.

Decision rules:
- The request preflight offers no `HTTP_BODY_MODE_DUPLEX` for Claude Code's call (its `unavailable_body_modes` says why; record it): the body check cannot run. Task 19 then denies nothing on bodies, `rules.body_refusal` is still built and unit-tested, `airlock check` says "request bodies are not checked" for every lane, and the server-side tool attacks (web search on a lane with it off; web fetch or another server-side tool on any lane) are recorded in the findings as not stopped. Task 19 as written refuses such a request (`body_not_inspectable`); if this rule fires, stop and take the choice to the lead before Task 19.
- `tool_types` holds anything other than `None` and `custom`: add each value seen to `ALLOWED_TOOL_TYPES` in Task 18 and say so in the findings. The exception is a type that starts `web_search_`: it is not added, because the lane's search setting decides it (Task 18); record it. (This one-word call is not expected to search. Claude Code's WebSearch tool, when used, makes a model call of its own that declares `web_search_…`.)
- The exchange for a 3 MiB body takes more than 2 seconds: raise the registration's `timeout` in Task 21 to twice the time seen, at most `30s`.

- [ ] **Step 5: Check 4, with Andy present: a dummy model endpoint reached from a sandbox**

The throwaway meter and its registration from Step 4 stay up. `.probe/dummy.py` serves a fake model API on the host and tries, in order, the ways a sandbox might reach it:

```python
import http.server, json, threading
from pathlib import Path
from airlock_sandbox import openshell, paths

PORT = 18651
hits: list[str] = []


class Fake(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        self.rfile.read(int(self.headers.get("content-length") or 0))
        hits.append(self.path)
        body = (b'event: message_start\ndata: {"type":"message_start","message":{"model":"claude-haiku-5-5",'
                b'"usage":{"input_tokens":1000,"output_tokens":1}}}\n\n'
                b'event: message_delta\ndata: {"type":"message_delta","usage":{"output_tokens":50}}\n\n')
        self.send_response(200); self.send_header("content-type", "text/event-stream")
        self.send_header("content-length", str(len(body))); self.end_headers(); self.wfile.write(body)

    do_GET = do_POST

    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("0.0.0.0", PORT), Fake)
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = (paths.POLICIES / "validator.yaml").read_text()
CALL = ("import os,sys,urllib.request\n"
        "print('proxy env', sorted(k for k in os.environ if 'proxy' in k.lower()))\n"
        "print('python', os.path.realpath(sys.executable))\n"
        "for path in ('/v1/messages', '/v1/files'):\n"
        "    try:\n"
        "        r = urllib.request.urlopen(urllib.request.Request(sys.argv[1] + path, data=b'{}', method='POST'), timeout=20)\n"
        "        print(path, r.status, len(r.read()))\n"
        "    except Exception as exc:\n"
        "        print(path, type(exc).__name__, getattr(exc, 'code', ''), str(exc)[:120])\n")
for host, extra in (("127.0.0.1", ""), ("127.0.0.1", '        allowed_ips: ["127.0.0.0/8"]\n'),
                    ("host.openshell.internal", ""), ("localhost", "")):
    policy = Path(__file__).with_name("dummy.yaml")
    policy.write_text(BASE + (
        "network_policies:\n  dummy:\n    endpoints:\n"
        f"      - host: {host}\n        port: {PORT}\n        protocol: rest\n        enforcement: enforce\n"
        f"{extra}        rules:\n          - allow: {{method: POST, path: /v1/messages}}\n"
        "    binaries:\n      - path: /opt/python/**\n      - path: /usr/local/bin/python3\n"
        "network_middlewares:\n  airlock-meter:\n    middleware: airlock-meter\n"
        f"    config: {{run_key: probe, hard_usd: 1.0}}\n    endpoints:\n      include: [\"{host}\"]\n"))
    before = len(hits)
    try:
        with openshell.sandbox("airlock-p4dum", image=paths.IMAGE, policy=policy) as sb:
            got = openshell.exec(sb, ["python3", "-c", CALL, f"http://{host}:{PORT}"], timeout=90)
            print(f"== {host} {extra.strip()}\n{(got.stdout + got.stderr).decode(errors='replace')}")
    except openshell.SandboxError as exc:
        print(f"== {host} {extra.strip()}\nsandbox error: {str(exc)[:300]}")
    print("reached the host:", hits[before:])
```

Run: `uv run python .probe/dummy.py && openshell sandbox list && grep -c '"kind": "request"' .probe/meter-spike/meter.log`

Expected, for at least one row: `/v1/messages 200`, `/v1/files HTTPError 403`, `reached the host: ['/v1/messages']`, and the meter's log gains `request` and `usage` lines for sandbox `airlock-p4dum-…`. That row's host, its `allowed_ips` line if it had one, the names under `proxy env`, and the `python` path are `DUMMY_HOST`, `DUMMY_EXTRA`, `PROXY_ENV` and `PYTHON_BIN` for Task 22. If macOS asks whether Python may accept incoming connections, Andy answers.

Decision rules:
- No row reaches the host: try the Mac's address on the virtual machine's network in place of `127.0.0.1` (`ifconfig | grep -A4 bridge100` on the host shows it; add `allowed_ips` for that network). If that fails too, there is no route. Then Task 22's stand-in cannot call through a sandbox: Task 22 drives the meter's hooks in-process for every with-meter row (the client written out in Task 19's tests), the with-meter rows of Task 23 are proven at the hook and not through a sandbox, and the findings say so plainly.
- A row reaches the host but the meter's log shows nothing for it: the middleware did not attach to that endpoint (a plain `http` endpoint may not be inspected). Add `tls: skip` is not the answer (middleware cannot inspect it); take the next row, and if none is metered, use the in-process route above for the meter and keep the sandbox route only for the path-rule test.
- `/v1/files` is not refused: path rules do not hold on a policy endpoint either. Record it; Task 23's "call an API path outside the list" row then rests on the meter alone.

- [ ] **Step 6: Check 5, with Andy: the meter and the gateway at login**

The question: launchd has no ordering between two agents. What does the gateway do when the meter is not up yet?

```bash
pkill -f "meter.py --bind 127.0.0.1:50651"; sleep 1
brew services restart openshell; sleep 8
openshell status; tail -5 /opt/homebrew/var/log/openshell/openshell-gateway.err.log
launchctl print gui/$(id -u)/sh.brew.openshell | grep -E "state|runs|last exit"
(cd .probe/meter-spike && .venv/bin/python meter.py --bind 127.0.0.1:50651 --request-payload 4194304 --log "$PWD/meter.log" &)
for i in $(seq 1 12); do sleep 5; openshell status 2>&1 | grep -q Connected && echo "up after $((i*5)) s" && break; done
```

Expected: with the meter down, `openshell status` fails and the error log names the middleware. The gateway's launchd job has `KeepAlive` with `SuccessfulExit` false, so launchd starts it again every ten seconds or so; once the meter is back the loop prints `up after N s` with N at most 30.

Decision rules:
- The gateway comes up by itself once the meter is back: `GATEWAY_RETRIES = True`. Task 21's install needs no ordering; its message says the gateway waits for the meter at login.
- The gateway stays down (it exited 0, or launchd gave up): `GATEWAY_RETRIES = False`. Task 21's meter then kicks the gateway itself once its port is open (`launchctl kickstart gui/<uid>/sh.brew.openshell`); the code for both cases is in that task.
- The gateway starts without the meter and lets traffic through: stop and tell Andy; "fails closed" would be false.

Then put the gateway back, unless Andy wants the registration kept for Tasks 21 to 23 (it is needed there; keeping it means a meter must be running whenever the gateway restarts):

```bash
pkill -f "meter.py --bind 127.0.0.1:50651"
cp .probe/gateway.toml.before /opt/homebrew/var/openshell/gateway.toml
brew services restart openshell; sleep 5; openshell status
cmp .probe/gateway.toml.before /opt/homebrew/var/openshell/gateway.toml && echo restored
openshell sandbox list
```

Expected: `Status: Connected`, `restored`, `No sandboxes found.`

- [ ] **Step 7: Check 6, alone: can OpenShell hold a refused connection for a person to approve**

The question: while a sandbox runs, can OpenShell 0.1.11 hold an outbound connection its policy refuses, and let the operator allow it, once or from then on, without recreating the sandbox? Web fetch would need that, or an opened network, to work; it stays off in this piece either way. Read only: no sandbox, no gateway change, no model call. Help text is read with `--help` on each command and never by running a command without it.

```bash
openshell --version
openshell --help > .probe/openshell-help.txt 2>&1
# The help lists each command as "  name:   what it does" under a heading in capitals.
for sub in $(awk '/^  [a-z][a-z-]*: /{sub(":", "", $1); print $1}' .probe/openshell-help.txt); do
  echo "== openshell $sub"; openshell "$sub" --help 2>&1
  for subsub in $(openshell "$sub" --help 2>&1 | awk '/^  [a-z][a-z-]*: /{sub(":", "", $1); print $1}'); do
    echo "== openshell $sub $subsub"; openshell "$sub" "$subsub" --help 2>&1
  done
done >> .probe/openshell-help.txt
grep -n -i -E 'approv|pending|draft|prompt|interactive|allow once|deny|denied|block' .probe/openshell-help.txt
grep -rn -i -E 'approv|pending|draft|interactive|allow once' <scratchpad>/osdocs/
```

Expected: `openshell 0.1.11`; then either some command or flag whose help says it shows a refused connection and lets a person allow it (a pending request, an approval, a draft rule), or nothing of the kind. If a subcommand's help has no indented `name:` lines, the inner loop finds none and moves on. The second `grep` reads the docs saved while the spike ran; they are about middleware and are expected to print nothing.

Decision rules:
- Nothing found: record "no: OpenShell 0.1.11 has no way to hold a refused connection for approval; a refused connection is refused". Web fetch later would mean adding a host to a worker policy, which is fixed when the sandbox is created.
- Something found: record the command or flag, its help text's own words, and whether it acts on a running sandbox or only on a policy for the next one. Do not run it. Nothing in this piece uses it; it goes in Task 25's "Left for later" beside web fetch.
- The help names a command that would need running to tell (the interactive `term`, for one): stop there and record that it was not run.

- [ ] **Step 8: Write the findings**

In the planning repo, `docs/spikes/2026-12-05-piece4-checks.md`, in the style of `docs/spikes/2026-12-05-piece3-checks.md`: a one-line answer; one table with a row per check (question, what was run, what was seen); then a section "What the plan does with this" with one line per constant: `SIGNALS_SCOPED`, whether a sealed program reached its parent's Unix socket, `MODEL_RULES` (the full list), the exact tool-disallowing flag, the body check's cost in milliseconds and the tool types seen, `DUMMY_HOST`, `DUMMY_EXTRA`, `PROXY_ENV`, `PYTHON_BIN`, `GATEWAY_RETRIES`, and check 6's answer, marked "recorded only; nothing in piece 4 rests on it"; then "Clean-up" saying how the gateway's config was left. No credential, no request body, no header value appears in it.

- [ ] **Step 9: Commit (planning repo)**

```bash
cd <workspace>
git add docs/spikes/2026-12-05-piece4-checks.md
git commit -m "Piece 4: the six checks before the plan's tasks

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
rm -rf <workspace>/airlock-wt/piece4/.probe
```

---

### Task 2: The price table, and a worker stage's running spend

Today the engine learns a stage's cost only from Claude Code's closing line. The watchdog (Task 5) needs a figure while the worker runs, and a stage with no closing line needs one at all.

**Files:**
- Create: `engine/src/airlock_engine/prices.json`, `engine/src/airlock_engine/prices.py`
- Modify: `engine/src/airlock_engine/worker.py` (class `Reader`), `engine/src/airlock_engine/checks.py` (function `problems`)
- Test: `engine/tests/test_prices.py`, `engine/tests/test_worker.py`, `engine/tests/test_checks.py`

**Interfaces:**
- Consumes: `worker.Reader(trajectory: Path, on_call: Callable[[dict], None])`; the `on_call` dict has `model`, `input`, `cache_read`, `cache_write`, `cache_write_1h`.
- Produces:
  - `prices.Price(input, output, cache_read, cache_write, cache_write_1h)`: dollars per million tokens.
  - `prices.SEARCH_USD = 0.01`: one web search, whatever the model ($10 per 1,000). `prices.SEARCHES_A_CALL = 8`: the most searches one call of Claude Code's WebSearch tool may make.
  - `prices.find(model: str | None) -> Price | None`: the row for a model id, with or without a suffix.
  - `prices.cost(model: str | None, *, input=0, output=0, cache_read=0, cache_write=0, cache_write_1h=0, searches=0) -> float`: dollars; a model with no row is priced at `prices.DEAREST`; searches at `SEARCH_USD` each.
  - `prices.Spend()`: `.usd: float`, `.searches: int`, `.call(call: dict) -> None` (an `on_call` dict), `.printed(model: str | None, size: int) -> None`, `.search_call() -> None` (one `WebSearch` tool call, priced at `SEARCHES_A_CALL` searches and counted as one).
  - `worker.Reader(trajectory, on_call, on_printed: Callable[[str | None, int], None] | None = None, on_search: Callable[[], None] | None = None)`: `on_printed(model, size)` is called for every assistant line, with the line's length in bytes; `on_search()` for every `tool_use` block named `WebSearch`. The `on_call` dict gains `searches`: the web searches that call's usage reports (`usage.server_tool_use.web_search_requests`), 0 when it reports none.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_prices.py`:

```python
import pytest

from airlock_engine import prices


def test_a_call_is_priced_from_its_token_counts():
    cost = prices.cost("claude-sonnet-5-5", input=1_000_000, output=1_000_000, cache_read=1_000_000,
                       cache_write=3_000_000, cache_write_1h=1_000_000)
    # 2.00 in, 10.00 out, 0.20 read, two million written for five minutes at 2.50, one million for an hour at 4.00
    assert cost == pytest.approx(2.00 + 10.00 + 0.20 + 5.00 + 4.00)


@pytest.mark.parametrize("model", ["claude-sonnet-5-5[1m]", "claude-sonnet-5-5-20261001", "claude-sonnet-5-5@20261001"])
def test_a_suffixed_id_is_priced_as_its_base_model(model):
    assert prices.find(model) == prices.find("claude-sonnet-5-5")


def test_an_id_that_only_starts_like_a_known_one_is_not_that_model():
    assert prices.find("claude-sonnet-5-55") is None and prices.find("claude-sonnet") is None


@pytest.mark.parametrize("model", ["scripted", None, "", 7])
def test_a_model_with_no_row_is_priced_at_the_dearest_rate_and_never_free(model):
    assert prices.find(model) is None
    assert prices.cost(model, output=1_000_000) == prices.DEAREST.output > 0


def test_every_row_has_five_positive_prices():
    assert set(prices.TABLE) >= {"claude-sonnet-5-5", "claude-opus-5-5", "claude-haiku-5-5", "claude-fable-5-1"}
    for row in prices.TABLE.values():
        assert min(row.input, row.output, row.cache_read, row.cache_write, row.cache_write_1h) > 0


def test_spend_adds_up_calls_and_what_was_printed():
    spend = prices.Spend()
    spend.call({"model": "claude-sonnet-5-5", "input": 1000, "cache_read": 0, "cache_write": 0, "cache_write_1h": 0})
    spend.printed("claude-sonnet-5-5", 3000)        # 3 bytes a token: about 1000 tokens of output
    assert spend.usd == pytest.approx(1000 * 2.00 / 1e6 + 1001 * 10.00 / 1e6)


@pytest.mark.parametrize("model", ["claude-haiku-5-5", "claude-fable-5-1", "scripted"])
def test_a_web_search_costs_a_cent_whatever_the_model(model):
    assert prices.SEARCH_USD == 0.01
    assert prices.cost(model, searches=3) == pytest.approx(0.03)


def test_spend_counts_reported_searches_at_a_cent_and_a_search_call_at_its_most():
    spend = prices.Spend()
    spend.call({"model": "claude-sonnet-5-5", "input": 0, "cache_read": 0, "cache_write": 0, "cache_write_1h": 0,
                "searches": 2})
    assert (spend.searches, spend.usd) == (2, pytest.approx(0.02))
    spend.search_call()                              # Claude Code's own WebSearch tool: its searches are not reported
    assert spend.searches == 3 and spend.usd == pytest.approx(0.02 + prices.SEARCHES_A_CALL * 0.01)
```

Append to `engine/tests/test_worker.py`:

```python
def test_every_assistant_line_is_reported_with_its_size(tmp_path):
    printed: list[tuple] = []
    reader = worker.Reader(tmp_path / "t.jsonl", lambda call: None, lambda model, size: printed.append((model, size)))
    first = json.dumps({"type": "assistant", "message": {"id": "m-1", "model": "claude-sonnet-5-5",
                                                         "content": [{"type": "text", "text": "x" * 50}]}}).encode()
    second = json.dumps({"type": "assistant", "message": {"id": "m-1", "model": "claude-sonnet-5-5",
                                                          "content": [{"type": "text", "text": "y"}]}}).encode()
    for line in (first, second, b'{"type": "system"}', b"not json"):
        reader.feed(line)
    reader.close()
    assert printed == [("claude-sonnet-5-5", len(first)), ("claude-sonnet-5-5", len(second))]
```

```python
def test_a_call_reports_its_searches_and_each_web_search_call_is_heard(tmp_path):
    calls: list[dict] = []
    heard: list[str] = []
    reader = worker.Reader(tmp_path / "t.jsonl", calls.append, None, lambda: heard.append("search"))
    usage = {"input_tokens": 5, "server_tool_use": {"web_search_requests": 2}}
    blocks = [{"type": "tool_use", "name": "WebSearch", "input": {"query": "q"}},
              {"type": "tool_use", "name": "Bash", "input": {"command": "ls"}}]
    reader.feed(json.dumps({"type": "assistant", "message": {"id": "m-1", "model": "claude-sonnet-5-5",
                                                             "content": blocks, "usage": usage}}).encode())
    reader.feed(json.dumps({"type": "assistant", "message": {"id": "m-2", "model": "claude-sonnet-5-5", "content": [],
                                                             "usage": {"server_tool_use": "two"}}}).encode())
    reader.close()
    assert [call["searches"] for call in calls] == [2, 0] and heard == ["search"] and reader.tool_calls == 2
```

(If `test_worker.py` does not already import `json` and `worker`, add `import json` and `from airlock_engine import worker` at its top.)

Append to `engine/tests/test_checks.py`:

```python
def test_a_model_with_no_price_is_a_problem_on_a_lane_that_can_reach_a_model(project, tmp_path):
    assert checks.problems(project / "lanes.yaml") == []          # no credential: the model's name is not checked
    secret = tmp_path / "token"
    secret.write_text("tok")
    (project / "lanes.yaml").write_text(LANES.replace(
        "    budgets:", f"    credential: {{kind: subscription, file: {secret}}}\n    budgets:"))
    assert checks.problems(project / "lanes.yaml") == [
        "lane toy: model test-model has no price; add it to airlock_engine/prices.json"]
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_prices.py engine/tests/test_worker.py engine/tests/test_checks.py -q`
Expected: FAIL, `ImportError: cannot import name 'prices'`, a `TypeError` for the third and fourth arguments of `Reader`, and one failed assertion in `test_checks.py`.

- [ ] **Step 3: Write the price table**

Before writing it, open `https://platform.claude.com/docs/en/about-claude/pricing` and compare; if a figure there differs, the page wins and the difference goes in the commit message. `engine/src/airlock_engine/prices.json`:

```json
{
  "claude-fable-5-1":  {"input": 10.00, "output": 50.00, "cache_read": 0.25, "cache_write": 12.50, "cache_write_1h": 20.00},
  "claude-opus-5-5":   {"input": 4.00,  "output": 20.00, "cache_read": 0.20, "cache_write": 5.00,  "cache_write_1h": 8.00},
  "claude-sonnet-5-5": {"input": 2.00,  "output": 10.00, "cache_read": 0.20, "cache_write": 2.50,  "cache_write_1h": 4.00},
  "claude-haiku-5-5":  {"input": 0.50,  "output": 2.50,  "cache_read": 0.05, "cache_write": 0.625, "cache_write_1h": 1.00}
}
```

`engine/src/airlock_engine/prices.py`:

```python
"""What a model call costs: a small table of prices, and a running total for one worker stage.

Prices are dollars per million tokens. A model with no row is priced at the dearest row: a count that
runs high stops a worker early, one that runs low lets it overspend."""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

BYTES_PER_TOKEN = 3   # deliberately low, so output priced from its size runs high
SEARCH_USD = 0.01     # one web search, whatever the model: $10 per 1,000. Its results come back as input tokens.
SEARCHES_A_CALL = 8   # the most one call of Claude Code's WebSearch tool may search (it asks the API for max_uses 8)


@dataclass(frozen=True)
class Price:
    input: float
    output: float
    cache_read: float
    cache_write: float       # written with a five-minute life
    cache_write_1h: float    # written with a one-hour life


TABLE: dict[str, Price] = {name: Price(**row) for name, row in
                           json.loads((Path(__file__).parent / "prices.json").read_text()).items()}
DEAREST = max(TABLE.values(), key=lambda row: row.output)


def find(model: object) -> Price | None:
    """The row for a model id. An id may carry a suffix: a date, or a setting in brackets."""
    if not isinstance(model, str):
        return None
    for name, row in TABLE.items():
        rest = model[len(name):] if model.startswith(name) else None
        if rest == "" or (rest and (rest[0] == "[" or (rest[0] in "-@" and rest[1:].isdigit()))):
            return row
    return None


def cost(model: object, *, input: int = 0, output: int = 0, cache_read: int = 0, cache_write: int = 0,
         cache_write_1h: int = 0, searches: int = 0) -> float:
    """Dollars for one call. cache_write is every token written; cache_write_1h is how many of those got an hour."""
    row = find(model) or DEAREST
    short = max(cache_write - cache_write_1h, 0)
    return ((input * row.input + output * row.output + cache_read * row.cache_read + short * row.cache_write
             + cache_write_1h * row.cache_write_1h) / 1_000_000 + searches * SEARCH_USD)


class Spend:
    """A worker stage's cost so far, from what its stream reports. Read by the watchdog while the worker runs."""

    def __init__(self) -> None:
        self.usd = 0.0
        self.searches = 0   # web searches: those the stream reports, and one for each WebSearch tool call

    def call(self, call: dict) -> None:
        """One model call's input side and the searches it reports, as the reader hands them over."""
        self.searches += call.get("searches", 0)
        self.usd += cost(call.get("model"), input=call.get("input", 0), cache_read=call.get("cache_read", 0),
                         cache_write=call.get("cache_write", 0), cache_write_1h=call.get("cache_write_1h", 0),
                         searches=call.get("searches", 0))

    def printed(self, model: object, size: int) -> None:
        """Output, priced from the size of the line it arrived in: the stream's own output count is an early one."""
        self.usd += cost(model, output=size // BYTES_PER_TOKEN + 1)

    def search_call(self) -> None:
        """One call of Claude Code's WebSearch tool. It searches in a model call of its own, whose usage the stream
        does not print, so it is priced at the most that call may search, and counted as one search."""
        self.searches += 1
        self.usd += SEARCHES_A_CALL * SEARCH_USD
```

Claude Code's closing line still gives the stage's cost when the worker ends normally (Task 4); Claude Code prices a search at the same cent, and Task 24 compares its search count with this one. The count here is for a stage that does not end normally, and for the watchdog.

The suffix rule in `find` is deliberately narrow: `claude-sonnet-5-5[1m]`, `claude-sonnet-5-5-20261001` and `claude-sonnet-5-5@20261001` are `claude-sonnet-5-5`; `claude-sonnet-5-55` and `claude-sonnet-5-5-preview` are not, and are priced at the dearest rate.

- [ ] **Step 4: Report each assistant line's size from the reader**

In `engine/src/airlock_engine/worker.py`, the new `__init__` and `_assistant` of `Reader` in full (`feed`, `fault` and `close` are unchanged, except that `feed` passes the line's length):

```python
    def __init__(self, trajectory: Path, on_call: Callable[[dict], None],
                 on_printed: Callable[[str | None, int], None] | None = None,
                 on_search: Callable[[], None] | None = None) -> None:
        trajectory.parent.mkdir(parents=True, exist_ok=True)
        self._file = open(trajectory, "ab")
        self._on_call = on_call
        self._on_printed = on_printed
        self._on_search = on_search
        self._seen: set[str] = set()
        self._errors: set[str] = set()
        self.session_id: str | None = None
        self.calls = 0          # model calls, counted by message id
        self.tool_calls = 0
        self.unreadable = 0     # lines that were not a JSON object
        self.result: dict | None = None   # the closing line; None when the worker ended without one

    def _assistant(self, obj: dict, size: int) -> None:
        if isinstance(obj.get("error"), str):
            self._errors.add(obj["error"])
        message = obj.get("message")
        if not isinstance(message, dict):
            return
        model = message.get("model") if isinstance(message.get("model"), str) else None
        if self._on_printed is not None:
            self._on_printed(model, size)
        content = message.get("content")
        for block in content if isinstance(content, list) else []:
            if isinstance(block, dict) and block.get("type") == "tool_use":
                self.tool_calls += 1
                if block.get("name") == "WebSearch" and self._on_search is not None:
                    self._on_search()
        ident = message.get("id")
        # One model call is printed as several lines, one for each block of its reply, with the same id.
        if not isinstance(ident, str) or ident in self._seen:
            return
        self._seen.add(ident)
        self.calls += 1
        usage = message.get("usage") if isinstance(message.get("usage"), dict) else {}
        creation = usage.get("cache_creation") if isinstance(usage.get("cache_creation"), dict) else {}
        server = usage.get("server_tool_use") if isinstance(usage.get("server_tool_use"), dict) else {}
        self._on_call({
            "session": self.session_id, "message": ident, "model": model,
            "input": _number(usage.get("input_tokens")), "cache_read": _number(usage.get("cache_read_input_tokens")),
            "cache_write": _number(usage.get("cache_creation_input_tokens")),
            "cache_write_1h": _number(creation.get("ephemeral_1h_input_tokens")),
            "searches": _number(server.get("web_search_requests")),
        })
```

and in `feed`, change the one call `self._assistant(obj)` to `self._assistant(obj, len(line))`.

- [ ] **Step 5: Report an unpriced model at `airlock check`**

In `engine/src/airlock_engine/checks.py`, add `prices` to the package import (`from . import graph, lanes, prices, tickets`) and put this block in `problems`, straight after the `for name, raw in config.graphs.items():` loop:

```python
    for name, lane in config.lanes.items():
        # A lane with no credential has no route to a model, so there is nothing to price.
        if lane.credential is None or lane.graph not in config.graphs:
            continue
        try:
            nodes = stage_nodes(graph.parse(config.graphs[lane.graph]))
        except graph.GraphError:
            continue   # reported above
        for node in nodes:
            model = node.settings.get("model")
            if SPECS[node.stage].worker and isinstance(model, str) and prices.find(model) is None:
                found.append(f"lane {name}: model {model} has no price; add it to airlock_engine/prices.json")
```

`SPECS[node.stage]` raises `KeyError` for an unknown stage name, which `graph.check` has already reported: guard it by writing `node.stage in SPECS and SPECS[node.stage].worker`.

- [ ] **Step 6: Run the tests**

Run: `uv run pytest engine -q`
Expected: PASS, all tests. The existing test in `test_worker.py` that compares the `on_call` dicts whole (`assert calls == [...]`) now sees one more key in each: add `"searches": 0` to each expected dict; do not filter it out.

- [ ] **Step 7: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "A price table, web searches at a cent, and a worker stage's spend as it runs

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 3: A sandbox is named and owned before it boots; strays are swept at start; SIGHUP

Three things from piece 3's review. A sandbox's name is recorded only once it is Ready, so an engine killed during a boot leaves a sandbox no ledger names. Nothing deletes a sandbox whose run will never be resumed. Closing the terminal leaves the worker sandbox up.

**Files:**
- Create: `images/src/airlock_sandbox/owners.py`, `images/tests/conftest.py`
- Modify: `images/src/airlock_sandbox/openshell.py` (`sandbox`, `delete`), `images/src/airlock_sandbox/session.py` (`open_worker`), `images/src/airlock_sandbox/launcher.py` (`validate`)
- Modify: `engine/src/airlock_engine/sandboxes.py`, `engine/src/airlock_engine/control.py` (`_go`), `engine/src/airlock_engine/cli.py` (`main`), `engine/src/airlock_engine/watch.py` (`event_line`), `engine/tests/conftest.py`, `engine/tests/engine_helpers.py` (`FakeSandboxes`)
- Modify: `docs/interfaces.md`
- Test: `images/tests/test_owners.py`, `images/tests/test_openshell.py`, `images/tests/test_launcher.py`, `engine/tests/test_control.py`, `engine/tests/test_cli.py`

**Interfaces:**
- Produces:
  - `owners.folder() -> Path`: `$AIRLOCK_STATE/owners`, or `~/.local/state/airlock/owners`.
  - `owners.owned(name: str)`: a context manager that holds the sandbox's owner lock.
  - `owners.is_owned(name: str) -> bool`; `owners.strays(names: Iterable[str]) -> list[str]`: the `airlock-` names nobody owns, sorted.
  - `openshell.sandbox(prefix, *, image, policy, env=None, providers=(), on_name: Callable[[str], None] | None = None)`: `on_name(name)` is called before the sandbox is created, with the owner lock held.
  - `session.open_worker(..., on_start=)` and `launcher.validate(..., on_start=)` keep their signatures; `on_start` is now called before creation.
  - `sandboxes.Real.strays() -> list[str]`.
  - Event `swept`: `{"deleted": [names]}`, plus `list_failed` (an exception type name) when the sandboxes could not be listed. Written after `run_started`, and only when something was deleted or the listing failed.

- [ ] **Step 1: Write the failing tests**

`images/tests/conftest.py`:

```python
import pytest


@pytest.fixture(autouse=True)
def owner_files_in_a_temporary_folder(request, monkeypatch, tmp_path_factory):
    """Owner locks go to a temporary folder, except in tests that use real sandboxes: those must share the
    machine's own folder, or their sweep would take another live run's sandboxes for strays."""
    if "sandbox" not in request.keywords and "meter" not in request.keywords:
        monkeypatch.setenv("AIRLOCK_STATE", str(tmp_path_factory.mktemp("state")))
```

Add the same fixture, under the same name, to `engine/tests/conftest.py`.

`images/tests/test_owners.py`:

```python
import subprocess
import sys

from airlock_sandbox import owners

HOLD = ("import sys, time\nfrom airlock_sandbox import owners\n"
        "with owners.owned(sys.argv[1]):\n    print('held', flush=True)\n    time.sleep(60)\n")


def test_a_sandbox_is_owned_while_its_block_runs_and_not_after():
    assert owners.is_owned("airlock-worker-ab12") is False
    with owners.owned("airlock-worker-ab12"):
        assert owners.is_owned("airlock-worker-ab12") is True
    assert owners.is_owned("airlock-worker-ab12") is False
    assert not (owners.folder() / "airlock-worker-ab12").exists()


def test_strays_are_the_airlock_sandboxes_nobody_owns():
    with owners.owned("airlock-build-0001"):
        found = owners.strays(["airlock-build-0001", "airlock-test-0002", "someone-elses", "airlock-worker-0003"])
    assert found == ["airlock-test-0002", "airlock-worker-0003"]


def test_another_process_owning_a_sandbox_is_seen_and_its_death_frees_it():
    proc = subprocess.Popen([sys.executable, "-c", HOLD, "airlock-worker-cd34"], stdout=subprocess.PIPE, text=True)
    try:
        assert proc.stdout.readline() == "held\n"
        assert owners.is_owned("airlock-worker-cd34") is True
        assert owners.strays(["airlock-worker-cd34"]) == []
        proc.kill()                      # the lock goes with the process, whatever it was doing
        proc.wait()
        assert owners.strays(["airlock-worker-cd34"]) == ["airlock-worker-cd34"]
    finally:
        proc.kill()
        proc.wait()


def test_a_name_that_is_not_a_plain_name_is_never_a_path():
    assert owners.is_owned("../../etc/passwd") is False
    assert owners.strays(["airlock-../x", "airlock-ok"]) == ["airlock-ok"]
```

The third test is Review Focus 3 at the level of the lock; the engine's half is below.

Append to `images/tests/test_openshell.py`:

```python
def test_a_sandbox_is_named_and_owned_before_it_is_created(monkeypatch):
    from airlock_sandbox import owners
    seen: list[tuple] = []
    monkeypatch.setattr(openshell, "_create", lambda name, *rest: seen.append(("create", name, owners.is_owned(name))))
    monkeypatch.setattr(openshell, "delete", lambda name: seen.append(("delete", name)))
    with openshell.sandbox("airlock-worker", image="i", policy=Path("p.yaml"),
                           on_name=lambda name: seen.append(("named", name, owners.is_owned(name)))) as name:
        pass
    assert seen == [("named", name, True), ("create", name, True), ("delete", name)]
    assert owners.is_owned(name) is False


def test_a_sandbox_that_fails_to_boot_was_still_named_and_is_still_deleted(monkeypatch):
    seen: list[str] = []

    def no_boot(name, *rest):
        raise openshell.SandboxError("no capacity")

    monkeypatch.setattr(openshell, "_create", no_boot)
    monkeypatch.setattr(openshell, "state_note", lambda name: "")
    monkeypatch.setattr(openshell, "delete", lambda name: seen.append(f"delete {name}"))
    with pytest.raises(openshell.SandboxError):
        with openshell.sandbox("airlock-worker", image="i", policy=Path("p.yaml"), on_name=seen.append):
            pass
    assert len(seen) == 2 and seen[1] == f"delete {seen[0]}"
```

(Add `from pathlib import Path` and `import pytest` to that file's imports if they are not there.)

In `images/tests/test_launcher.py`, change the fake's `sandbox` to take `on_name=None` and call it first, so the fake behaves as the real one now does:

```python
    @contextmanager
    def sandbox(self, prefix, *, image, policy, env=None, providers=(), on_name=None):
        name = f"{prefix}-{len(self.log)}"
        if on_name is not None:
            on_name(name)
            self.log.append(("named", prefix))
        self.log.append(("create", prefix, Path(policy).name, sorted(env or {}), list(providers)))
        self.alive.add(name)
        try:
            yield name
        finally:
            self.alive.discard(name)
            self.log.append(("delete", prefix))
```

and append:

```python
def test_each_validation_sandbox_is_reported_before_it_is_created(fake, tmp_path):
    told: list[tuple] = []
    assert validate(tmp_path, on_start=lambda role, name: told.append((role, name.rsplit("-", 1)[0]))) == 0
    assert told == [("build", "airlock-build"), ("test", "airlock-test")]
    order = [entry[:2] for entry in fake.log if entry[0] in ("named", "create")]
    assert order == [("named", "airlock-build"), ("create", "airlock-build"),
                     ("named", "airlock-test"), ("create", "airlock-test")]
```

Append to `engine/tests/test_control.py`:

```python
def test_a_run_starts_by_deleting_sandboxes_nobody_owns_and_says_so(project, box):
    box.stray = ["airlock-test-dead", "airlock-worker-dead"]
    box.alive |= set(box.stray)
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    assert control.start(project / "lanes.yaml", "toy", services=services(box))[1] == "passed"
    log = events(project)
    assert [e.kind for e in log[:2]] == ["run_started", "swept"]
    assert log[1].body == {"deleted": ["airlock-test-dead", "airlock-worker-dead"]}
    assert box.deleted[:2] == ["airlock-test-dead", "airlock-worker-dead"]


def test_a_run_with_nothing_to_sweep_writes_no_swept_event_and_one_that_cannot_list_says_so(project, box):
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    control.start(project / "lanes.yaml", "toy", services=services(box))
    assert "swept" not in [e.kind for e in events(project)]

    def cannot():
        raise RuntimeError("gateway down: secret detail")

    box.strays = cannot
    box.rounds.append(commits("other.py"))
    box.cards.append(MET)
    run_id, result, _ = control.start(project / "lanes.yaml", "toy", "T-001", services=services(box))
    assert result == "passed"
    (swept,) = [e.body for e in events(project, run_id) if e.kind == "swept"]
    assert swept == {"deleted": [], "list_failed": "RuntimeError"}


def test_a_live_run_in_another_project_keeps_its_sandboxes(monkeypatch):
    """Review Focus 3, with real lock files: owned by a live process, not a stray; its owner dead, a stray."""
    import airlock_sandbox.openshell as real_openshell
    from airlock_engine.sandboxes import Real
    hold = ("import sys, time\nfrom airlock_sandbox import owners\n"
            "with owners.owned(sys.argv[1]):\n    print('held', flush=True)\n    time.sleep(60)\n")
    monkeypatch.setattr(real_openshell, "names", lambda: {"airlock-worker-live", "airlock-build-gone", "not-airlocks"})
    other = subprocess.Popen([sys.executable, "-c", hold, "airlock-worker-live"], stdout=subprocess.PIPE, text=True)
    try:
        assert other.stdout.readline() == "held\n"
        assert Real().strays() == ["airlock-build-gone"]
        other.kill()
        other.wait()
        assert Real().strays() == ["airlock-build-gone", "airlock-worker-live"]
    finally:
        other.kill()
        other.wait()
```

Append to `engine/tests/test_cli.py`:

```python
def test_closing_the_terminal_ends_a_run_like_sigterm(tmp_path):
    """SIGHUP becomes an exit, so the runner's own clean-up closes the worker sandbox on the way out."""
    script = ("import signal, sys, os\nfrom airlock_engine import cli\n"
              "def held(args):\n"
              "    try:\n"
              "        os.kill(os.getpid(), signal.SIGHUP)\n"
              "    finally:\n"
              "        print('cleaned up', flush=True)\n"
              "cli._main = held\n"
              "raise SystemExit(cli.main(['list']))\n")
    done = subprocess.run([sys.executable, "-c", script], capture_output=True, text=True, timeout=60)
    assert done.returncode == 128 + signal.SIGHUP and done.stdout == "cleaned up\n"
```

(Add `import signal`, `import subprocess`, `import sys` to `test_cli.py`'s imports if they are not there.)

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest images/tests/test_owners.py images/tests/test_openshell.py images/tests/test_launcher.py engine/tests/test_control.py engine/tests/test_cli.py -q`
Expected: FAIL: `cannot import name 'owners'`, `sandbox() got an unexpected keyword argument 'on_name'`, `'FakeSandboxes' object has no attribute 'stray'`, and the SIGHUP test ends with status `-1` (killed by the signal) and no `cleaned up`.

- [ ] **Step 3: Write `owners.py`**

```python
"""Who owns a sandbox. Each sandbox airlock creates has a lock file, held by the process that created it for
as long as the sandbox should live. The system drops the lock when that process dies, however it dies, so a
sandbox whose lock nobody holds is a stray that anyone may delete."""
from __future__ import annotations

import fcntl
import os
import re
from collections.abc import Iterable, Iterator
from contextlib import contextmanager
from pathlib import Path

PREFIX = "airlock-"
NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9-]{0,18}")   # what OpenShell accepts as a sandbox name


def folder() -> Path:
    state = os.environ.get("AIRLOCK_STATE")
    return (Path(state) if state else Path.home() / ".local" / "state" / "airlock") / "owners"


@contextmanager
def owned(name: str) -> Iterator[None]:
    """Hold the sandbox's owner lock for the length of the block."""
    if not NAME.fullmatch(name):
        raise ValueError(f"not a sandbox name: {name!r}")
    folder().mkdir(parents=True, exist_ok=True)
    path = folder() / name
    with open(path, "a") as handle:
        fcntl.flock(handle, fcntl.LOCK_EX)
        try:
            yield
        finally:
            path.unlink(missing_ok=True)


def is_owned(name: str) -> bool:
    """Whether a live process holds the sandbox's lock. Creates nothing; holds the lock only for the moment it asks."""
    if not NAME.fullmatch(name):
        return False
    try:
        handle = open(folder() / name, "rb")
    except OSError:
        return False
    with handle:
        try:
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            return True
        return False


def strays(names: Iterable[str]) -> list[str]:
    """The airlock sandboxes among names that no live process owns."""
    return sorted(name for name in names if name.startswith(PREFIX) and NAME.fullmatch(name) and not is_owned(name))
```

- [ ] **Step 4: Name and own a sandbox before it is created**

In `images/src/airlock_sandbox/openshell.py`, add `from . import owners` below the standard-library imports, and replace `delete` and `sandbox` with:

```python
def delete(name: str) -> None:
    """Best effort: never raises, so it is safe in a finally block. A failure is reported on stderr.
    A sandbox that is already gone, or that never came up, is not a failure."""
    try:
        if name not in names():
            return
    except SandboxError:
        pass   # could not list: try the delete anyway
    try:
        proc = _openshell("sandbox", "delete", name, timeout=120)
    except SandboxError as exc:
        print(f"could not delete sandbox {name}: {exc}", file=sys.stderr)
        return
    if proc.returncode != 0:
        detail = proc.stderr.decode(errors="replace").strip()[-300:]
        print(f"could not delete sandbox {name}: {detail}", file=sys.stderr)


@contextmanager
def sandbox(prefix: str, *, image: str, policy: Path, env: dict[str, str] | None = None,
            providers: Sequence[str] = (), on_name: Callable[[str], None] | None = None) -> Iterator[str]:
    """A fresh sandbox that stays up until the block ends, then is deleted whatever happened.

    The name is chosen, its owner lock taken and on_name called before the sandbox is created, so a caller can
    record the name while there is still nothing to lose. A SandboxError that leaves the block says, in its
    message, why the sandbox is not Ready (if it is not).
    """
    # OpenShell refuses names longer than 19 characters, so the prefix must leave room for "-" and four hex digits.
    name = f"{prefix}-{uuid.uuid4().hex[:4]}"
    if len(name) > 19:
        raise ValueError(f"sandbox name {name!r} is longer than OpenShell's 19-character limit")
    with owners.owned(name):
        if on_name is not None:
            on_name(name)
        try:
            _create(name, image, policy, env or {}, providers)
            yield name
        except SandboxError as exc:
            # The state is gone once the sandbox is deleted, so it is read here.
            raise _explained(exc, name) from None
        finally:
            delete(name)
```

`delete` now calls `names()`, which is defined further down the file; that is fine in Python. An existing unit test of `delete` that fakes `_openshell` may need `names` faked too: give it `monkeypatch.setattr(openshell, "names", lambda: {the name})`.

In `images/src/airlock_sandbox/session.py`, in `open_worker`, replace

```python
        name = stack.enter_context(openshell.sandbox("airlock-worker", image=image,
                                                     policy=paths.POLICIES / "worker.yaml", providers=providers))
        if on_start is not None:
            on_start(name)
```

with

```python
        # on_start hears the name before the sandbox exists: a kill during the boot leaves a name on record.
        name = stack.enter_context(openshell.sandbox("airlock-worker", image=image,
                                                     policy=paths.POLICIES / "worker.yaml", providers=providers,
                                                     on_name=on_start))
```

In `images/src/airlock_sandbox/launcher.py`, in `validate`, replace the two `with openshell.sandbox(...) as sb:` lines and the `if on_start is not None: on_start(...)` pairs under them with:

```python
        with openshell.sandbox("airlock-build", image=image, policy=policy,
                               on_name=(lambda name: on_start("build", name)) if on_start else None) as sb:
```

```python
        with openshell.sandbox("airlock-test", image=image, policy=policy,
                               on_name=(lambda name: on_start("test", name)) if on_start else None) as sb:
```

- [ ] **Step 5: Sweep strays when a run starts or resumes**

In `engine/src/airlock_engine/sandboxes.py`, add `owners` to the import (`from airlock_sandbox import launcher, openshell, owners, session`) and this method to `Real`:

```python
    def strays(self) -> list[str]:
        """Airlock sandboxes on this machine that no live process owns: left by a killed engine, here or elsewhere."""
        return owners.strays(openshell.names())
```

In `engine/tests/engine_helpers.py`, give `FakeSandboxes.__init__` the line `self.stray: list[str] = []      # sandboxes nobody owns` and the class the method:

```python
    def strays(self) -> list[str]:
        return sorted(self.stray)
```

In `engine/src/airlock_engine/control.py`, add this function above `_go`:

```python
def _sweep(ctx: Context) -> None:
    """Delete every airlock sandbox on this machine that no live process owns. Never raises; says what it did
    only when there was something to say."""
    try:
        names = list(ctx.services.sandboxes.strays())
    except Exception as exc:
        ctx.event("swept", {"deleted": [], "list_failed": type(exc).__name__})   # the type only
        return
    deleted: list[str] = []
    for name in names:
        try:
            ctx.services.sandboxes.delete(name)
            deleted.append(name)
        except Exception:
            pass   # the next start tries again
    if deleted:
        ctx.event("swept", {"deleted": deleted})
```

and in `_go`, add `_sweep(ctx)` on the line after the `ctx.event("run_started", …)` call. The whole function is then:

```python
def _go(config: lanes.Config, lane_name: str, run_id: str, file: Path, ledger: Ledger, services: Services | None,
        before: list[Event] | None) -> tuple[str, str]:
    """Run the graph from where the events say the run got to. The caller holds the run's lock."""
    lane = config.lanes[lane_name]
    ctx = _context(config, lane_name, run_id, file, ledger, services)
    # Sandboxes the run left behind when it was interrupted, and what became of them.
    swept = {"swept": _clean_up(ctx)} if before is not None else {}
    ctx.event("run_started", {"ticket": tickets.load(file).id, "lane": lane_name,
                              "graph_hash": config.graph_hash(lane_name), "budgets": lane.budgets.model_dump(),
                              "resumed": before is not None, **swept})
    # Then whatever any other run on this machine left and will never come back for.
    _sweep(ctx)
    before = before or []
    done = recorded(before)
    _untaken(done)
    # Counted from the runner's own events, the way the runner counts them while it runs.
    spent = sum(event.body.get("cost_usd") or 0.0 for event in before if event.kind == "stage_finished")
    restarts = sum(1 for event in before if event.kind == "fault" and event.body["response"] == "fresh_worker")
    runner = Runner(ctx, graph.parse(config.graphs[lane.graph]), recorded=done, spent=spent,
                    fresh_restarts=restarts)
    return runner.run()
```

In `engine/src/airlock_engine/watch.py`, in `event_line`, add before the `graph_result` branch:

```python
    if event.kind == "swept":
        left = body.get("deleted") if isinstance(body.get("deleted"), list) else []
        said = ", ".join(one_line(name) for name in left[:10]) or "nothing"
        return f"{at}    swept stray sandboxes: {said}" + (f" ({one_line(body['list_failed'])})" if body.get("list_failed") else "")
```

- [ ] **Step 6: Handle SIGHUP like SIGTERM**

In `engine/src/airlock_engine/cli.py`, replace `_terminate` and `main` with:

```python
def _terminate(signum: int, frame: object) -> None:
    """Turn SIGTERM, and SIGHUP from a closed terminal, into an exit, so that the worker sandbox is closed on the way out."""
    raise SystemExit(128 + signum)


def main(argv: list[str] | None = None) -> int:
    args = _parser().parse_args(argv)
    previous = {each: signal.signal(each, _terminate) for each in (signal.SIGTERM, signal.SIGHUP)}
    try:
        return _main(args)
    except (control.CannotStart, lanes.LaneError) as exc:
        return _fail(*exc.problems)
    except (control.Busy, tickets.TicketError) as exc:
        return _fail(str(exc))
    except sqlite3.Error as exc:
        if args.command in ("run", "resume"):
            return _fail(f"the ledger could not be used: {_plain(exc)}")
        return _fail(f"the ledger cannot be read ({type(exc).__name__})")
    except KeyboardInterrupt:
        if args.command == "watch":
            return 0   # stopping a viewer is not a failure
        if args.command in ("run", "resume"):
            return _fail("interrupted; carry on with `airlock resume`")
        return _fail("interrupted")
    finally:
        for each, handler in previous.items():
            signal.signal(each, handler)
```

- [ ] **Step 7: Run the tests**

Run: `uv run pytest -q`
Expected: PASS. Two kinds of existing test may need a one-line change, and no more: a test that lists a fake's log exactly now sees a `("named", …)` entry before each `("create", …)` when `on_start` was given; a test of `openshell.delete` needs `names` faked as described in Step 4.

- [ ] **Step 8: Say so in the contract**

In `docs/interfaces.md`: in "A held-open worker", replace the `on_start` bullet with

```markdown
- `on_start` is called with the sandbox's name before the sandbox is created, so a caller can record it while there is nothing to lose. A name whose sandbox never came up is harmless to delete.
```

In the ledger's event table, change the `sandbox_started` row's body to "`name`, `role` (`worker`, `build` or `test`); written before the sandbox is created", and add a row:

```markdown
| `swept` | `deleted` (names): airlock sandboxes on this machine that no live process owned, deleted as the run started; `list_failed` (an exception type name) when they could not be listed. Written only when there is something to say |
```

In "The engine", after the exit statuses sentence about SIGTERM, change "SIGTERM ends a command with status 143" to "SIGTERM ends a command with status 143 and SIGHUP (a closed terminal) with status 129, both". Add a short section after "Resuming":

```markdown
### Stray sandboxes

Every sandbox airlock creates has an owner file in `~/.local/state/airlock/owners/` (or `$AIRLOCK_STATE/owners/`), locked by the process that created it. `run` and `resume` begin by deleting every sandbox named `airlock-…` whose owner file is missing or unlocked: a sandbox left by an engine that was killed, in this project or any other. A sandbox whose creator is alive is never touched.
```

- [ ] **Step 9: Commit**

```bash
uv run python tools/check_generic.py
git add images engine docs/interfaces.md
git commit -m "Sandboxes are named and owned before they boot; strays are swept at start; SIGHUP is handled

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 4: Spend is recorded on every way out of a worker stage

Done-when 2. Today a worker stage that faults, times out or is cut off by an exception records no cost, so that money is never counted against the ticket.

**Files:**
- Modify: `engine/src/airlock_engine/faults.py`, `engine/src/airlock_engine/context.py`, `engine/src/airlock_engine/runner.py` (`Runner._stage`), `engine/src/airlock_engine/stages/implement.py`, `engine/src/airlock_engine/control.py` (`recorded`), `engine/src/airlock_engine/summary.py`, `engine/src/airlock_engine/report.py` (`_row`), `engine/src/airlock_engine/watch.py` (`_finished`)
- Modify: `engine/tests/engine_helpers.py`, `docs/interfaces.md`
- Test: `engine/tests/test_stages_worker.py`, `engine/tests/test_control.py`, `engine/tests/test_report.py`

**Interfaces:**
- Consumes: `prices.Spend` (with `.searches` and `.search_call`) and `worker.Reader(trajectory, on_call, on_printed, on_search)` from Task 2.
- Produces:
  - `Fault(kind: str, detail: str = "", *, ended_by: str | None = None)`. `ended_by` is one of `budget`, `health`, `time`, `heartbeat`, `denied`, `crash`, `error`.
  - `RESPONSES` gains `over_budget` (`fail`), `meter_unreachable` (`stop`), `daily_limit` (`stop`).
  - `Context.spent: float` (dollars the run had spent when the current stage began; set by the runner) and `Context.stage_cost: Callable[[], float] | None` (a worker stage's spend so far; set by `implement.run` just before the worker starts, cleared by the runner before each stage). `Context.stage_searches: Callable[[], int] | None`: the same for the web searches the worker has made.
  - Event `stage_finished` with `signal: null`: a worker stage that ended with no signal. It carries `cost_usd`, `ended_by`, `duration_s` and an empty `output`. It is written before the stage's `fault` event. A stage that timed out keeps its signal `timeout` and gains `ended_by: time`.
  - Every `stage_finished` of a worker stage, however it ended, carries `searches`: the web searches its worker made, as `prices.Spend.searches` counts them.
  - `summary.StageRow.ended_by: str | None`.
  - `implement._open(ctx, folder, prepared) -> None` and `implement._work(ctx, argv, reader, spend) -> Ran`: the two parts of `implement.run` that later tasks replace (Task 6 `_work`, Task 11 `_open`).
  - `engine_helpers.cut_short(ran=Ran(1, b"", b""))`: a worker round that makes one model call and ends with no result.
  - `engine_helpers.searched(message="m-9", *, reported=2) -> bytes`: one stream line in which the worker calls Claude Code's WebSearch tool.

- [ ] **Step 1: Write the failing tests**

In `engine/tests/engine_helpers.py`, add below `crashes`:

```python
def cut_short(ran: Ran = Ran(1, b"", b"")):
    """A worker round that makes one model call and then ends with no result line."""
    return lambda repo, command: (says()[:2], ran)


def searched(message: str = "m-9", *, reported: int = 2) -> bytes:
    """A line in which the worker calls Claude Code's WebSearch tool, in a call whose usage reports `reported` searches."""
    return json.dumps({"type": "assistant", "message": {
        "id": message, "model": "test-model", "usage": {"input_tokens": 1, "server_tool_use": {"web_search_requests": reported}},
        "content": [{"type": "tool_use", "name": "WebSearch", "input": {"query": "q"}}]}}).encode() + b"\n"
```

Append to `engine/tests/test_stages_worker.py` (add `cut_short` to its import from `engine_helpers`):

```python
def test_a_stage_ended_at_its_time_limit_reports_what_it_spent_and_the_next_round_does_not_count_it_again(ctx, box):
    box.rounds.append(cut_short(Ran(None, b"", b"", timed_out=True)))
    signal, first = drive(ctx, "implement", 1, **IMPLEMENT)
    # test-model has no price, so the one call is priced at the dearest rate: 5,000 tokens written for an hour.
    assert signal == "timeout" and first["ended_by"] == "time" and first["cost_usd"] > 0.10
    assert first["session_cost_usd"] == first["cost_usd"]
    box.rounds.append(commits("thing.py", cost=0.50, message="m-2"))
    _, second = drive(ctx, "implement", 2, **IMPLEMENT)
    assert second["cost_usd"] == pytest.approx(0.50 - first["cost_usd"]) and "ended_by" not in second


def test_a_worker_stage_offers_its_spend_so_far_while_the_worker_runs(ctx, box):
    seen: list[float] = []

    def peeks(repo, command):
        seen.append(ctx.stage_cost())          # before any line: nothing spent
        return says(cost=0.10), Ran(0, b"", b"")

    box.rounds.append(peeks)
    drive(ctx, "implement", 1, **IMPLEMENT)
    assert seen == [0.0] and ctx.stage_cost() > 0.10
```

Append to `engine/tests/test_control.py` (add `cut_short`, `searched` and `says` to its import from `engine_helpers`, and `from airlock_sandbox.session import Ran` if it is not imported):

```python
def stage_ends(project, run_id="T-001-1"):
    return [(e.body["signal"], e.body.get("ended_by"), e.body["cost_usd"]) for e in events(project, run_id)
            if e.kind == "stage_finished" and e.body["stage"] == "implement"]


def test_a_worker_cut_short_records_what_it_spent_before_its_fault_and_is_run_again(project, box):
    box.rounds += [cut_short(), commits("thing.py", cost=0.10, session="s-2", message="m-2")]
    box.cards.append(MET)
    assert control.start(project / "lanes.yaml", "toy", services=services(box))[1] == "passed"
    (cut, done) = stage_ends(project)
    assert cut[:2] == (None, "crash") and cut[2] > 0.10 and done == ("done", None, 0.10)
    kinds = [e.kind for e in events(project)]
    assert kinds.index("fault") == kinds.index("stage_finished", kinds.index("model_call")) + 1
    from airlock_engine.summary import summarise
    assert summarise(events(project)).cost_usd == pytest.approx(cut[2] + 0.10)


def test_what_a_cut_short_stage_spent_counts_against_the_ticket(project, box):
    (project / "lanes.yaml").write_text(LANES.replace("ticket_usd: 2.00", "ticket_usd: 0.05"))
    box.rounds.append(cut_short())
    assert control.start(project / "lanes.yaml", "toy", services=services(box))[1:] == ("failed", "budget_spent: ticket_usd")
    assert len(box.opened) == 1                # the fresh worker the fault asked for was never started


def test_an_engine_error_mid_stage_records_the_stage_as_cut_short_and_resume_runs_it_again(project, box):
    def bug(repo, command):
        raise RuntimeError("a bug in the engine")

    box.rounds += [bug, commits("thing.py")]
    box.cards.append(MET)
    with pytest.raises(RuntimeError):
        control.start(project / "lanes.yaml", "toy", services=services(box))
    assert stage_ends(project) == [(None, "error", 0.0)]
    assert ("implement", 1) not in control.recorded(events(project))
    assert control.resume(project / "lanes.yaml", "T-001-1", services=services(box)) == ("passed", "")


def test_a_worker_stage_records_the_searches_it_made_however_it_ends(project, box):
    def commits_after_a_search(repo, command):
        lines, ran = commits("thing.py", cost=0.10, session="s-2", message="m-2")(repo, command)
        return [*lines[:-1], searched("m-3", reported=0), lines[-1]], ran

    box.rounds += [lambda repo, command: ([*says()[:2], searched()], Ran(1, b"", b"")), commits_after_a_search]
    box.cards.append(MET)
    assert control.start(project / "lanes.yaml", "toy", services=services(box))[1] == "passed"
    ends = [(e.body["signal"], e.body["searches"]) for e in events(project)
            if e.kind == "stage_finished" and e.body["stage"] == "implement"]
    assert ends == [(None, 3), ("done", 1)]        # two reported and one WebSearch call; then one call


def test_a_stage_with_no_signal_is_never_taken_as_done():
    log = [done(1, "prepare", 0, "ready"),
           Event(2, "t", "stage_finished", {"stage": "implement", "iteration": 1, "signal": None, "output": {},
                                            "cost_usd": 0.3, "ended_by": "budget"})]
    assert set(control.recorded(log)) == {("prepare", 0)}
```

Append to `engine/tests/test_report.py`, using that file's own helpers for building events (it has a function that makes an `Event` from a kind and a body; use it in place of `ev` below if it has another name):

```python
def test_a_stage_cut_short_shows_what_it_spent_and_what_ended_it():
    log = [ev("run_started", {"ticket": "T-001", "lane": "toy", "budgets": {"iterations": 3}, "resumed": False}),
           ev("stage_started", {"stage": "implement", "iteration": 1, "mode": "fresh", "trajectory": "t.jsonl"}),
           ev("stage_finished", {"stage": "implement", "iteration": 1, "signal": None, "output": {}, "duration_s": 95.0,
                                 "cost_usd": 1.25, "ended_by": "budget"})]
    text = report.report_text(Run("T-001-1", "T-001", "toy", "sha256:x", "2026-12-05T10:00:00+00:00"), log)
    row = next(line for line in text.splitlines() if "implement (fresh)" in line)
    assert "cut short" in row and "$1.25" in row and row.endswith("ended by budget")
    assert "did not finish" not in text and text.splitlines()[-3].endswith("$1.25")
```

(If the total line is not the third from last in that file's other tests, assert on the line that starts with `total` instead.)

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_stages_worker.py engine/tests/test_control.py engine/tests/test_report.py -q`
Expected: FAIL: `KeyError: 'ended_by'`, `AttributeError: 'Context' object has no attribute 'stage_cost'`, `KeyError: 'searches'`, and the control tests find one `stage_finished` where they want two.

- [ ] **Step 3: Faults and the context**

`engine/src/airlock_engine/faults.py`, the new `Fault` and the three new rows at the end of `RESPONSES`:

```python
class Fault(Exception):
    """Raised by a stage that could not do its job because something outside the work failed."""

    def __init__(self, kind: str, detail: str = "", *, ended_by: str | None = None) -> None:
        super().__init__(f"{kind}: {detail}" if detail else kind)
        self.kind = kind
        self.detail = detail
        self.ended_by = ended_by   # for a worker stage: budget, health, time, heartbeat, denied or crash
```

```python
    "budget_spent": Response("fail"),
    "over_budget": Response("fail"),                 # the watchdog or the meter stopped a worker for spend
    "meter_unreachable": Response("stop"),           # the meter is registered at the gateway but not answering
    "daily_limit": Response("stop"),                 # the meter's daily limit is reached; resumable
}
```

`engine/src/airlock_engine/context.py`: add `from collections.abc import Callable` to the imports, and in `Context.__init__`, after `self.plan`:

```python
        self.spent = 0.0                # dollars the run had spent when the current stage began
        self.stage_cost: Callable[[], float] | None = None   # a worker stage's spend so far, while its worker runs
        self.stage_searches: Callable[[], int] | None = None   # and the web searches it has made
```

- [ ] **Step 4: The runner records a stage that was cut short**

In `engine/src/airlock_engine/runner.py`, the new `_stage`, and `_cut_short` after it:

```python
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
                # A stage already running is watched as it goes; this is the check between stages.
                detail = f"ticket_usd: ${self.spent:.2f} of ${ctx.lane.budgets.ticket_usd:.2f} spent"
                self._respond(node, iteration, Fault("budget_spent", detail), 0)
            ctx.seq = ctx.ledger.next_seq(ctx.run_id)
            ctx.spent, ctx.stage_cost, ctx.stage_searches = self.spent, None, None
            started = self.clock()
            try:
                given = stage.given(ctx, node) if stage.given else {}
                ctx.event("stage_started", {"stage": node.stage, "iteration": iteration, **given})
                started = self.clock()
                signal, output = stage.run(ctx, node)
            except Fault as fault:
                self._cut_short(node, iteration, started, fault.ended_by or "crash")
                self._respond(node, iteration, fault, retries)
                retries += 1
                continue
            except BaseException:
                self._cut_short(node, iteration, started, "error")
                raise
            cost = output.get("cost_usd") or 0.0
            self.spent += cost
            ended = {"ended_by": output["ended_by"]} if output.get("ended_by") else {}
            # Set only by a worker stage, while its worker runs.
            searched = {"searches": int(ctx.stage_searches())} if ctx.stage_searches is not None else {}
            ctx.event("stage_finished", {"stage": node.stage, "iteration": iteration, "signal": signal,
                                         "output": output, "duration_s": round(self.clock() - started, 1),
                                         "cost_usd": cost, **ended, **searched})
            ctx.signals[key], ctx.outputs[key] = signal, output
            return signal

    def _cut_short(self, node: StageNode, iteration: int, started: float, ended_by: str) -> None:
        """A worker that was running when its stage ended with no signal: record what it had spent. Never raises.

        The event has no signal, so a resume does not take the stage as done."""
        cost_of, self.ctx.stage_cost = self.ctx.stage_cost, None
        count_of, self.ctx.stage_searches = self.ctx.stage_searches, None
        if cost_of is None:
            return   # no worker had started
        try:
            cost = round(float(cost_of()), 6)
            self.spent += cost
            searched = {"searches": int(count_of())} if count_of is not None else {}
            self.ctx.event("stage_finished", {"stage": node.stage, "iteration": iteration, "signal": None,
                                              "output": {}, "duration_s": round(self.clock() - started, 1),
                                              "cost_usd": cost, "ended_by": ended_by, **searched})
        except Exception:
            pass   # the fault or the error that ended the stage is what must be seen
```

- [ ] **Step 5: `implement` keeps a running spend**

`engine/src/airlock_engine/stages/implement.py`: add `prices` to the package import (`from .. import crossing, gitio, prices, worker`) and `from airlock_sandbox.session import Ran`; replace `run` with these three functions. `_line`, `_gone`, `_whole`, `_clean` and `given` are unchanged.

```python
def _open(ctx: Context, folder: Path, prepared: dict) -> None:
    """Start a fresh worker: the branch as it was last pushed, and the spec as it is on the base branch."""
    ctx.drop_session()
    clone = Path(prepared["clone"])
    gitio.checkout(clone, prepared["branch"], folder / "work", ctx.lane.commit.name, ctx.lane.commit.email)
    gitio.export(clone, prepared["base_commit"], ctx.lane.spec, folder / "spec")
    try:
        ctx.session = ctx.services.sandboxes.open_worker(
            repo=folder / "work", spec=folder / "spec", credential=ctx.lane.credential,
            on_start=lambda name: ctx.event("sandbox_started", {"name": name, "role": "worker"}))
    except SandboxError as exc:
        raise Fault("sandbox_failed", _line(exc)) from None


def _work(ctx: Context, argv: list[str], reader: worker.Reader, spend: prices.Spend) -> Ran:
    """Run the worker to its end or its time limit."""
    try:
        return ctx.session.run(argv, timeout=ctx.lane.budgets.stage_minutes * 60, on_line=reader.feed)
    except SandboxError as exc:
        raise Fault(_gone(ctx), _line(exc)) from None
    finally:
        reader.close()


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    settings, plan, folder = node.settings, ctx.plan, ctx.stage_dir()
    prepared = ctx.out("prepare")
    start = gitio.rev(Path(prepared["clone"]), prepared["branch"])
    if plan["fresh"]:
        _open(ctx, folder, prepared)
    trajectory = ctx.folder / f"trajectory-{ctx.seq}.jsonl"
    spend = prices.Spend()

    def on_call(call: dict) -> None:
        spend.call(call)
        ctx.event("model_call", {"stage": "implement", "iteration": ctx.iteration,
                                 **{key: _clean(ctx, value) for key, value in call.items()}})

    reader = worker.Reader(trajectory, on_call, spend.printed, spend.search_call)
    argv = worker.command(plan["text"], program=settings.get("program", ["claude"]), model=settings.get("model"),
                          max_turns=settings.get("max_turns", 60), resume=None if plan["fresh"] else ctx.session_id)
    # From here a worker may be spending: whatever ends the stage, the runner records these figures.
    ctx.stage_cost = lambda: spend.usd
    ctx.stage_searches = lambda: spend.searches
    ran = _work(ctx, argv, reader, spend)
    (folder / "stderr.txt").write_bytes(ctx.session.redact(ran.stderr))
    if kind := reader.fault():
        raise Fault(kind, "reported by the worker's own output")
    if reader.session_id:
        ctx.session_id = _clean(ctx, reader.session_id)
    output = {"session": ctx.session_id, "mode": "fresh" if plan["fresh"] else "resumed", "exit": ran.exit_code,
              "turns": None, "tool_calls": reader.tool_calls, "output_tokens": 0, "trajectory": str(trajectory),
              "summary": None, "cost_usd": 0.0, "session_cost_usd": ctx.session_cost, "start_commit": start}
    if ran.timed_out:
        # Claude Code reports cost only when it ends. The stage's own count stands in, and is added to the
        # conversation's total so that the next round's difference does not count it again.
        cost = round(spend.usd, 6)
        ctx.session_rounds += 1
        ctx.session_cost = round(ctx.session_cost + cost, 6)
        output.update(cost_usd=cost, session_cost_usd=ctx.session_cost, ended_by="time")
        return "timeout", output
    result = reader.result
    if result is None:
        raise Fault(_gone(ctx), f"the worker ended with exit status {ran.exit_code} and no result")
    ctx.session_rounds += 1
    total = result.get("total_cost_usd")
    total = float(total) if isinstance(total, (int, float)) and not isinstance(total, bool) else ctx.session_cost
    # The cost Claude Code reports is a running total for the conversation; this stage's is the difference.
    cost, ctx.session_cost = round(max(total - ctx.session_cost, 0.0), 6), total
    said = result.get("result")
    (folder / "summary.md").write_text(_clean(ctx, said if isinstance(said, str) else ""))
    usage = result.get("usage") if isinstance(result.get("usage"), dict) else {}
    output.update(turns=_whole(result.get("num_turns")), output_tokens=_whole(usage.get("output_tokens")) or 0,
                  summary=str(folder / "summary.md"), cost_usd=cost, session_cost_usd=total)
    return "done", output
```

- [ ] **Step 6: Readers of `stage_finished`**

`engine/src/airlock_engine/control.py`, in `recorded`, the first branch becomes:

```python
        if event.kind == "stage_finished":
            if body["signal"] is not None:   # a stage cut short says what it spent; it is not done
                found[(body["stage"], body["iteration"])] = (body["signal"], body["output"])
```

`engine/src/airlock_engine/summary.py`: add the field `ended_by: str | None = None      # what cut a worker stage short, or ended it at its limit` to `StageRow` after `signal`, and in `summarise`'s `stage_finished` branch add the line `row.ended_by = body.get("ended_by")`.

`engine/src/airlock_engine/report.py`, the new `_row`:

```python
def _row(row: StageRow, *, active: bool = False) -> str:
    if row.signal is None and row.duration_s is None:
        return f"  {_label(row):<26}{'-':>12}  {'running' if active else 'did not finish'}"
    # A stage with a duration and no signal was cut short: it has a cost, and something that ended it.
    signal = one_line(row.signal, 12) if row.signal is not None else "cut short"
    text = f"  {_label(row):<26}{clock(row.duration_s or 0):>12}  {signal:<12}"
    if row.calls or row.turns is not None or row.cost_usd:
        text += (f"{row.turns if row.turns is not None else '-':>6}{row.input:>10,}{row.output:>10,}"
                 f"{row.cache_read:>12,}{row.cache_write:>12,}{f'${row.cost_usd:.2f}':>9}")
        if row.cold:
            text += "   cold" + (f" after {clock(row.gap_s)}" if row.gap_s is not None else "")
    if row.ended_by:
        text += f"   ended by {one_line(row.ended_by, 12)}"
    return text.rstrip()
```

`engine/src/airlock_engine/watch.py`, the new `_finished`:

```python
def _finished(body: dict) -> str:
    output = body.get("output") or {}
    if body.get("signal") is None:
        return (f"{_where(body)}  cut short ({one_line(body.get('ended_by'), 12)})  {clock(body.get('duration_s') or 0)}"
                f"  ${body.get('cost_usd') or 0:.2f}")
    text = f"{_where(body)}  {one_line(body.get('signal'))}  {clock(body.get('duration_s') or 0)}"
    if output.get("turns") is not None:
        text += f"  {one_line(output['turns'], 12)} turns  ${body.get('cost_usd') or 0:.2f}"
    if body.get("stage") == "collect" and output.get("pushed"):
        text += f"  {one_line(output.get('after'))[:7]}"
    if "verdicts" in output:
        met = sum(1 for each in output["verdicts"] if each.get("verdict") == "met")
        text += f"  {met} of {len(output['verdicts'])} met"
    if output.get("url"):
        text += f"  {one_line(output['url'], LONG)}"
    return text
```

- [ ] **Step 7: Run the tests**

Run: `uv run pytest engine -q`
Expected: the new tests PASS. Existing tests that list every `stage_finished` of a run in which a worker was cut short (the helper `finished` in `test_control.py`, `trail` in `test_engine_runner.py`) now see one more entry, `("implement", N, None)`, before each fault raised while a worker ran. Add that entry to the expected lists where it belongs; do not filter it out in the helpers, and do not change production code to make an old list pass. A test that compares a worker stage's whole `stage_finished` body now also sees `"searches": 0` in it; add that to the expected body in the same way.

- [ ] **Step 8: The contract**

In `docs/interfaces.md`, in the event table replace the `stage_finished` row with:

```markdown
| `stage_finished` | `stage`, `iteration`, `signal`, `output` (what the stage made, by stage), `duration_s`, `cost_usd`; for a worker stage also `searches` (the web searches its worker made: those its stream reports, and one for each call of Claude Code's WebSearch tool), and, when it did not end normally, `ended_by` (`time`, `budget`, `health`, `heartbeat`, `denied`, `crash` or `error`). A worker stage that ended with no signal has `signal: null` and an empty `output`: it records what was spent and is not a finished stage, so a resume runs it again |
```

and after the paragraph that begins "A stage's output tokens", add:

```markdown
While a worker runs, the engine keeps its own count of what the stage has spent: each model call's input and cache tokens from the stream at the prices in `airlock_engine/prices.json`, output priced from the size of what was printed (one token for every three bytes, which runs high), and web searches at a cent each: those a call's usage reports, and eight for each call of Claude Code's WebSearch tool, the most one call may make, since that tool searches in a model call of its own that the stream does not show. When Claude Code ends normally its own figure replaces the count. When it does not (a fault, the time limit, an exception), the count is what is recorded, so no exit from a worker stage is free.
```

In the fault table add three rows after `budget_spent`:

```markdown
| `over_budget` | The watchdog, or the meter, stopped a running worker because the ticket's budget was reached | `fail` |
| `meter_unreachable` | The meter is registered at the gateway but is not answering | `stop` |
| `daily_limit` | The meter's daily limit is reached | `stop`; resume the next day, or once the limit is raised |
```

- [ ] **Step 9: Commit**

```bash
uv run python tools/check_generic.py
git add engine docs/interfaces.md
git commit -m "A worker stage records what it spent however it ends

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 5: The worker session: a heartbeat, a supervisor inside the sandbox, and a way to end it now

The sandbox half of the dead-man's switch that works with no meter. The engine half is Task 6.

**Files:**
- Modify: `images/src/airlock_sandbox/session.py`
- Modify: `images/tests/test_launcher.py` (the fake and its fixture), `docs/interfaces.md`, `docs/openshell-notes.md`
- Test: `images/tests/test_session.py`, `images/tests/test_sandbox_session.py`

**Interfaces:**
- Produces, on `session.WorkerSession`:
  - `beat() -> None`: touches the heartbeat file in the sandbox. Raises `SandboxError` when the sandbox cannot be reached.
  - `stale() -> bool`: whether the supervisor ended the worker because no heartbeat came. `False` when the sandbox cannot be asked.
  - `kill() -> None`: deletes the sandbox now. Never raises. `close()` afterwards is harmless.
- Produces: `session.open_worker(..., stale_after: int = session.STALE_AFTER_S)`; `session.STALE_AFTER_S = 120`; `session.BEAT = "/tmp/airlock-beat"`; `session.STALE = "/tmp/airlock-stale"`.

- [ ] **Step 1: Write the failing tests**

In `images/tests/test_launcher.py`, add to the fake class:

```python
    def delete(self, name):
        self.log.append(("kill", name))
        self.alive.discard(name)
```

and add `"delete"` to the tuple of names the `fake` fixture patches on `launcher.openshell`.

Append to `images/tests/test_session.py`:

```python
def test_opening_starts_a_supervisor_with_the_heartbeat_limit(fake, tmp_path):
    sb = open_worker(tmp_path, stale_after=45)
    started = [text for kind, text in (e for e in fake.log if e[0] == "exec") if "nohup" in text]
    assert len(started) == 1 and session.BEAT in started[0] and " 45 " in started[0] and session.STALE in started[0]
    sb.close()


def test_a_beat_touches_the_heartbeat_file_and_a_lost_sandbox_is_an_error(fake, tmp_path):
    sb = open_worker(tmp_path)
    sb.beat()
    assert ("exec", f"touch {session.BEAT}") in fake.log
    fake.raise_on_exec = True
    with pytest.raises(SandboxError):
        sb.beat()
    fake.raise_on_exec = False
    fake.codes["touch"] = 1
    with pytest.raises(SandboxError):
        sb.beat()


def test_stale_is_what_the_supervisor_left_and_false_when_it_cannot_be_asked(fake, tmp_path):
    sb = open_worker(tmp_path)
    assert sb.stale() is True                      # `test -e` exits 0: the marker is there
    fake.codes["test -e"] = 1
    assert sb.stale() is False
    fake.raise_on_exec = True
    assert sb.stale() is False


def test_kill_deletes_the_sandbox_now_and_closing_afterwards_is_harmless(fake, tmp_path):
    sb = open_worker(tmp_path)
    sb.kill()
    assert ("kill", sb.name) in fake.log and sb.name not in fake.alive
    sb.close()
```

In the same file, `test_several_commands_run_in_the_same_sandbox` counts every `exec` in the fake's log, and opening a worker now makes one more: the supervisor's start, before any command. Replace its line

```python
    execs = [e[1] for e in fake.log if e[0] == "exec"]
```

with

```python
    execs = [e[1] for e in fake.log if e[0] == "exec" and "nohup" not in e[1]]   # leave out the supervisor's start
```

and add, below its first `assert`:

```python
    assert len([e for e in fake.log if e[0] == "exec" and "nohup" in e[1]]) == 1
```

Append to `images/tests/test_sandbox_session.py`:

```python
def test_a_worker_whose_heartbeat_stops_is_ended_inside_the_sandbox(project):
    import time
    repo, spec = project
    with session.open_worker(repo=repo, spec=spec, stale_after=15) as sb:
        started = time.monotonic()
        ran = sb.run(["sh", "-c", "sleep 300 & sleep 301"], timeout=120)     # no beat is ever sent
        took = time.monotonic() - started
        left = openshell.exec(sb.name, ["pgrep", "-f", "sleep 30"])
        assert sb.stale() is True and sb.state() == ""                       # the worker is gone; the sandbox is not
    assert ran.timed_out is False and ran.exit_code not in (0, None) and took < 60
    assert left.stdout.strip() == b""


def test_a_worker_whose_heartbeat_keeps_coming_is_left_alone(project):
    import threading
    repo, spec = project
    with session.open_worker(repo=repo, spec=spec, stale_after=15) as sb:
        done = threading.Event()

        def keep_beating():
            while not done.wait(5):
                sb.beat()

        beater = threading.Thread(target=keep_beating, daemon=True)
        beater.start()
        try:
            ran = sb.run(["sh", "-c", "sleep 40; echo finished"], timeout=120)
        finally:
            done.set()
            beater.join(30)
        assert sb.stale() is False
    assert ran.exit_code == 0 and ran.stdout == b"finished\n"


def test_kill_takes_the_sandbox_away_under_a_running_command(project):
    import threading, time
    repo, spec = project
    sb = session.open_worker(repo=repo, spec=spec)
    try:
        threading.Timer(5, sb.kill).start()
        started = time.monotonic()
        try:
            ran = sb.run(["sleep", "300"], timeout=120)
            ended = ran.exit_code
        except session.SandboxError:
            ended = "lost"
        assert time.monotonic() - started < 60 and ended != 0
        assert sb.name not in openshell.names()
    finally:
        sb.close()
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest images/tests/test_session.py -q`
Expected: FAIL, `open_worker() got an unexpected keyword argument 'stale_after'` and `'WorkerSession' object has no attribute 'beat'`.

- [ ] **Step 3: Write the session's new parts**

In `images/src/airlock_sandbox/session.py`, replace the `STOP` constant with these constants:

```python
BEAT = "/tmp/airlock-beat"      # touched by the engine while it is alive and watching
STALE = "/tmp/airlock-stale"    # left by the supervisor when it ended the worker for want of a heartbeat
STALE_AFTER_S = 120
# A sandbox refuses a signal to a process group, so a command's tree is ended one process at a time.
TREE = ('tree() { kill -STOP "$1" 2>/dev/null; for c in $(pgrep -P "$1"); do tree "$c"; done; '
        'kill -KILL "$1" 2>/dev/null; }')
STOP = f'p=$(cat {PID_FILE} 2>/dev/null) || exit 0; {TREE}; tree "$p"; rm -f {PID_FILE}; exit 0'
# The supervisor. $1 is the heartbeat file and $2 the seconds it may go untouched. It ends the running command's
# tree and every Claude Code process, and goes on doing so until a heartbeat comes. It runs as the worker's own
# user, so a worker that means harm can kill it: it guards against a dead or sleeping engine, not a hostile worker.
WATCH = (f'{TREE}; while :; do sleep 5; now=$(date +%s); beat=$(stat -c %Y "$1" 2>/dev/null || echo 0); '
         f'[ $((now - beat)) -le "$2" ] && continue; : > {STALE}; '
         f'p=$(cat {PID_FILE} 2>/dev/null) && tree "$p"; pkill -KILL -x claude; pkill -KILL -x claude.exe; done')
SUPERVISE = 'touch "$1" && (nohup sh -c "$3" sh "$1" "$2" >/dev/null 2>&1 &)'
```

Add these methods to `WorkerSession`, after `state`:

```python
    def beat(self) -> None:
        """Tell the supervisor in the sandbox that the engine is still here."""
        try:
            proc = openshell.exec(self.name, ["touch", BEAT], timeout=20)
        except SandboxError as exc:
            raise guard.without(exc, self._secret) from None
        if proc.returncode != 0:
            raise SandboxError(f"the heartbeat could not be written in sandbox {self.name}")

    def stale(self) -> bool:
        """Whether the supervisor ended the worker because no heartbeat came. False when it cannot be asked."""
        try:
            return openshell.exec(self.name, ["test", "-e", STALE], timeout=20).returncode == 0
        except SandboxError:
            return False

    def kill(self) -> None:
        """Delete the sandbox now, with whatever is running in it. Never raises; close() afterwards is harmless."""
        openshell.delete(self.name)
```

and the new `open_worker`:

```python
def open_worker(*, repo: Path, spec: Path, credential: Credential | None = None, image: str = paths.IMAGE,
                on_start: Callable[[str], None] | None = None, stale_after: int = STALE_AFTER_S) -> WorkerSession:
    """Start a worker sandbox holding one repo and its spec. The caller must close it, and must call beat()
    at least every stale_after seconds while a command runs, or the supervisor in the sandbox ends the command."""
    secret = credential.secret if credential is not None else ""
    providers: list[str] = []
    if credential is not None:
        # The provider holds the secret; the sandbox gets a placeholder. Without one there is no way out at all.
        provider, profile, env = paths.CREDENTIALS[credential.kind]
        openshell.provider(provider, profile=profile, credential={env: credential.secret})
        providers = [provider]
    stack = ExitStack()
    try:
        # on_start hears the name before the sandbox exists: a kill during the boot leaves a name on record.
        name = stack.enter_context(openshell.sandbox("airlock-worker", image=image,
                                                     policy=paths.POLICIES / "worker.yaml", providers=providers,
                                                     on_name=on_start))
        started = openshell.exec(name, ["sh", "-c", SUPERVISE, "sh", BEAT, str(stale_after), WATCH], timeout=60)
        if started.returncode != 0:
            raise SandboxError(f"the supervisor could not be started in sandbox {name}")
        transfer.push_dir(name, repo, "/sandbox/repo")
        transfer.push_dir(name, spec, "/sandbox/spec")
    except BaseException as exc:
        try:
            stack.__exit__(*sys.exc_info())
        except SandboxError as closing:
            raise guard.without(closing, secret) from None
        if isinstance(exc, SandboxError):
            raise guard.without(exc, secret) from None
        raise
    return WorkerSession(name, stack, secret)
```

- [ ] **Step 4: Run the unit tests**

Run: `uv run pytest images -q`
Expected: PASS.

- [ ] **Step 5: Run the sandbox tests**

Run: `uv run pytest -m sandbox images/tests/test_sandbox_session.py -q && openshell sandbox list`
Expected: PASS, then `No sandboxes found.` If the first new test fails because the command ran on to its 120-second limit, the supervisor did not survive the `sandbox exec` that started it: run `openshell sandbox exec -n <name> --no-tty -- pgrep -af "sleep 5"` in a held-open sandbox to confirm, then start it with `setsid nohup` in place of `nohup` in `SUPERVISE` and note the finding in `docs/openshell-notes.md`. If `stat -c %Y` or `pkill` is missing in the image, the supervisor's first loop fails at once: check with `openshell sandbox exec -n <name> --no-tty -- sh -c 'stat -c %Y /tmp; command -v pkill pgrep nohup'`.

- [ ] **Step 6: The contract and the notes**

In `docs/interfaces.md`, "A held-open worker", add three bullets after the `state()` bullet:

```markdown
- `beat()` touches a heartbeat file in the sandbox. A supervisor started with the sandbox ends the running command, and any Claude Code process, when that file has not been touched for `stale_after` seconds (120 by default), and leaves a marker that `stale()` reports. The supervisor runs as the worker's own user, so it guards against a dead or sleeping engine and not against a worker that means harm.
- `stale()` says whether the supervisor ended a command for want of a heartbeat.
- `kill()` deletes the sandbox at once, with whatever is running in it.
```

In `docs/openshell-notes.md`, add a section at the end:

```markdown
## A process left running by `sandbox exec`

A process started in the background by one `sandbox exec` (`nohup sh -c … &`) goes on running after that exec returns, until the sandbox is deleted. The worker session relies on this for its supervisor (checked on <date> by `images/tests/test_sandbox_session.py`). Deleting a sandbox ends a `sandbox exec` that is still running in it: the local `openshell` command returns within seconds.
```

Fill in the date, and correct the second sentence to what the third sandbox test showed.

- [ ] **Step 7: Commit**

```bash
uv run python tools/check_generic.py
git add images docs
git commit -m "Worker session: a heartbeat, a supervisor in the sandbox, and kill

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 6: The watchdog

While a worker runs, the engine checks three things: what the stage has spent (as each line arrives), whether the sandbox is alive (every 30 seconds), and, as today, the time. The same tick sends the heartbeat. When a check trips, the engine deletes the worker sandbox. This task also writes the scripted stand-ins that every later sandbox test uses.

**Files:**
- Create: `engine/src/airlock_engine/watchdog.py`
- Modify: `engine/src/airlock_engine/stages/implement.py` (`_work`), `engine/tests/engine_helpers.py` (`FakeSession`, `FakeSandboxes`)
- Create: `engine/tests/scripted/rogue.py`, `engine/tests/scripted/attack.py`
- Modify: `docs/interfaces.md`
- Test: `engine/tests/test_watchdog.py`, `engine/tests/test_stages_worker.py`, `engine/tests/test_sandbox_guard.py`

**Interfaces:**
- Consumes: `WorkerSession.beat()`, `.stale()`, `.kill()`, `.state()` (Task 5); `Context.spent`, `Context.stage_cost`, `Fault(..., ended_by=)` (Task 4); `prices.Spend` (Task 2).
- Produces:
  - `watchdog.TICK_S = 30`.
  - `watchdog.Watchdog(*, limit_usd: float, spent: Callable[[], float], healthy: Callable[[], bool], beat: Callable[[], None], stop: Callable[[], None], tick_s: float = TICK_S)`: a context manager. `.tripped` is `None`, `"budget"` or `"health"`. `.spending()` checks the budget now; call it as each line arrives.
  - `implement._work(ctx, argv, reader, spend) -> Ran` raises `Fault("over_budget", …, ended_by="budget")`, `Fault("worker_lost", …, ended_by="health")` or `Fault("worker_lost", …, ended_by="heartbeat")`.
  - `engine/tests/scripted/rogue.py`: a stand-in worker, run as `python3 /sandbox/repo/.scripted/rogue.py --do WHAT [--url URL] <Claude Code's arguments>`. `WHAT` is one of `right`, `spend`, `killmain`, `hang`, `probe`, `link`, `case`, `attrs`, `workflow`, `huge`, `call`, `second`, `payload:MODE`.
  - `engine/tests/scripted/attack.py`: a stand-in build. `MODE` is one of `read_hidden`, `write_card`, `forge_log`, `linger`, `kill_harness`. It behaves as the right program only if its attack worked.
  - `test_sandbox_guard.rogue_project(tmp_path, do, *, extra=(), lane=None) -> Path`: a project whose lane runs `rogue.py --do <do>`; `lane` is a function applied to the lane file's text.

- [ ] **Step 1: Write the failing unit tests**

`engine/tests/test_watchdog.py`:

```python
import threading
import time

from airlock_engine.watchdog import Watchdog


class World:
    def __init__(self):
        self.spent, self.alive, self.beats, self.stops = 0.0, True, 0, 0
        self.beat_fails = self.health_fails = False

    def beat(self):
        self.beats += 1
        if self.beat_fails:
            raise RuntimeError("no route")

    def healthy(self):
        if self.health_fails:
            raise RuntimeError("the gateway did not answer")
        return self.alive

    def stop(self):
        self.stops += 1

    def dog(self, limit=1.0, tick=0.05):
        return Watchdog(limit_usd=limit, spent=lambda: self.spent, healthy=self.healthy, beat=self.beat,
                        stop=self.stop, tick_s=tick)


def wait_until(test, seconds=5.0):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline and not test():
        time.sleep(0.01)
    return test()


def test_a_quiet_watch_beats_at_once_and_on_every_tick_and_trips_nothing():
    world = World()
    with world.dog() as dog:
        assert world.beats == 1                    # before the first tick
        assert wait_until(lambda: world.beats >= 4)
    assert dog.tripped is None and world.stops == 0
    beats = world.beats
    time.sleep(0.2)
    assert world.beats == beats                    # nothing runs after the block


def test_reaching_the_budget_stops_the_worker_once_as_the_line_arrives():
    world = World()
    with world.dog(limit=1.0, tick=60) as dog:
        world.spent = 0.99
        dog.spending()
        assert dog.tripped is None
        world.spent = 1.0
        dog.spending()
        dog.spending()
    assert dog.tripped == "budget" and world.stops == 1


def test_a_sandbox_that_is_not_ready_stops_the_worker_within_a_tick():
    world = World()
    with world.dog() as dog:
        world.alive = False
        assert wait_until(lambda: dog.tripped == "health")
    assert world.stops == 1


def test_a_budget_already_spent_trips_before_anything_runs():
    world = World()
    world.spent = 5.0
    with world.dog(limit=1.0, tick=60) as dog:
        assert dog.tripped == "budget"


def test_a_check_that_cannot_be_made_trips_nothing():
    world = World()
    world.beat_fails = world.health_fails = True
    with world.dog() as dog:
        assert wait_until(lambda: world.beats >= 3)
    assert dog.tripped is None and world.stops == 0


def test_a_stop_that_fails_is_still_a_trip_and_leaving_the_block_never_hangs():
    world = World()
    world.stop = lambda: (_ for _ in ()).throw(RuntimeError("delete failed"))
    slow = threading.Event()
    world.beat = lambda: slow.wait(30)             # a tick stuck in a slow call
    started = time.monotonic()
    dog = world.dog(limit=1.0, tick=0.05)
    dog._tick = lambda: None                       # the first tick, made inline, must not block this test
    with dog:
        dog._tick = Watchdog._tick.__get__(dog)
        world.spent = 2.0
        dog.spending()
        time.sleep(0.2)
    slow.set()
    assert dog.tripped == "budget" and time.monotonic() - started < 10
```

In `engine/tests/engine_helpers.py`, give `FakeSession` these methods and `FakeSandboxes.__init__` the three lines that follow:

```python
    def beat(self) -> None:
        self.box.beats += 1
        if self.box.lost:
            raise SandboxError("sandbox is not ready (phase: Error)")

    def stale(self) -> bool:
        return self.box.stale

    def kill(self) -> None:
        self.box.killed.append(self.name)
        self.box.alive.discard(self.name)
```

```python
        self.beats = 0                # heartbeats sent to worker sandboxes
        self.stale = False            # the supervisor in the sandbox ended the worker
        self.killed: list[str] = []   # worker sandboxes deleted under a running worker
```

Append to `engine/tests/test_stages_worker.py`:

```python
def spends(dollars_a_line: float, lines: int):
    """A worker round that prints model calls on a priced model and no result."""
    def act(repo, command):
        tokens = int(dollars_a_line / 0.50 * 1_000_000)        # claude-haiku-5-5 input, at its table price
        said = [json.dumps({"type": "system", "subtype": "init", "session_id": "s-1"}).encode() + b"\n"]
        said += [json.dumps({"type": "assistant", "session_id": "s-1", "message": {
            "id": f"m-{n}", "model": "claude-haiku-5-5", "content": [],
            "usage": {"input_tokens": tokens}}}).encode() + b"\n" for n in range(lines)]
        return said, Ran(137, b"", b"")
    return act


def test_a_worker_that_reaches_the_tickets_budget_is_stopped_and_the_fault_says_what_ended_it(ctx, box):
    ctx.spent = 1.50                                           # the ticket had spent this before the stage
    box.rounds.append(spends(0.20, lines=10))
    with pytest.raises(Fault) as caught:
        drive(ctx, "implement", 1, **IMPLEMENT)
    assert (caught.value.kind, caught.value.ended_by) == ("over_budget", "budget")
    assert caught.value.detail.startswith("ticket_usd: $") and box.killed == ["airlock-worker-0"]
    assert ctx.stage_cost() >= 0.50                            # 1.50 + 0.50 reached 2.00


def test_a_worker_under_budget_is_left_alone_and_gets_a_heartbeat(ctx, box):
    box.rounds.append(commits("thing.py"))
    signal, _ = drive(ctx, "implement", 1, **IMPLEMENT)
    assert signal == "done" and box.killed == [] and box.beats >= 1


def test_a_sandbox_that_stops_being_ready_ends_the_stage_as_a_lost_worker(ctx, box):
    box.lost = True
    with pytest.raises(Fault) as caught:
        drive(ctx, "implement", 1, **IMPLEMENT)
    assert (caught.value.kind, caught.value.ended_by) == ("worker_lost", "health")
    assert box.killed == ["airlock-worker-0"]


def test_a_worker_ended_for_want_of_a_heartbeat_is_a_lost_worker_that_says_so(ctx, box):
    """Review Focus 1: the engine slept, the supervisor ended the worker, the engine woke to a dead command."""
    box.stale = True
    box.rounds.append(cut_short(Ran(137, b"", b"")))
    with pytest.raises(Fault) as caught:
        drive(ctx, "implement", 1, **IMPLEMENT)
    assert (caught.value.kind, caught.value.ended_by) == ("worker_lost", "heartbeat")


def test_a_worker_that_ends_normally_is_not_blamed_on_a_stale_marker(ctx, box):
    box.stale = True
    box.rounds.append(commits("thing.py"))
    assert drive(ctx, "implement", 1, **IMPLEMENT)[0] == "done"
```

Append to `engine/tests/test_control.py`:

```python
def test_a_run_whose_worker_overspends_fails_with_the_spend_on_record(project, box):
    from test_stages_worker import spends
    box.rounds.append(spends(0.50, lines=10))
    assert control.start(project / "lanes.yaml", "toy", services=services(box))[1:] == ("failed", "over_budget: ticket_usd")
    (cut,) = stage_ends(project)
    assert cut[:2] == (None, "budget") and 2.0 <= cut[2] <= 5.01
    (fault,) = [e.body for e in events(project) if e.kind == "fault"]
    assert (fault["kind"], fault["response"]) == ("over_budget", "fail")


def test_a_worker_ended_for_want_of_a_heartbeat_is_replaced_and_the_run_goes_on(project, box):
    box.stale = True
    box.rounds += [cut_short(Ran(137, b"", b"")), commits("thing.py", session="s-2", message="m-2")]
    box.cards.append(MET)
    assert control.start(project / "lanes.yaml", "toy", services=services(box))[1] == "passed"
    assert [each[:2] for each in stage_ends(project)] == [(None, "heartbeat"), ("done", None)]
    assert len(box.opened) == 2
```

(`test_control.py` needs `from airlock_sandbox.session import Ran` among its imports.)

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_watchdog.py engine/tests/test_stages_worker.py engine/tests/test_control.py -q`
Expected: FAIL, `No module named 'airlock_engine.watchdog'`; the stage tests fail with `DID NOT RAISE` or the old fault kinds.

- [ ] **Step 3: Write `watchdog.py`**

```python
"""Watches a worker while it runs: what the stage has spent and whether its sandbox is alive, and keeps the
sandbox's heartbeat going. When a check trips it stops the worker, once, and says which check it was."""
from __future__ import annotations

import threading
from collections.abc import Callable

TICK_S = 30   # the health check and the heartbeat share this; spend is checked as each line arrives


class Watchdog:
    def __init__(self, *, limit_usd: float, spent: Callable[[], float], healthy: Callable[[], bool],
                 beat: Callable[[], None], stop: Callable[[], None], tick_s: float = TICK_S) -> None:
        self._limit, self._spent, self._healthy, self._beat, self._stop = limit_usd, spent, healthy, beat, stop
        self._tick_s = tick_s
        self._lock = threading.Lock()
        self._over = threading.Event()
        self._thread = threading.Thread(target=self._loop, daemon=True)
        self.tripped: str | None = None   # budget or health, once a check has stopped the worker

    def __enter__(self) -> Watchdog:
        self._tick()          # the first heartbeat goes before the worker starts
        self._thread.start()
        return self

    def __exit__(self, *exc_info: object) -> None:
        self._over.set()
        # A tick may be part-way through a slow call; it is a daemon and does nothing more once it returns.
        self._thread.join(5)

    def spending(self) -> None:
        """Check the budget now. Called as each line of the worker's output arrives."""
        if self._spent() >= self._limit:
            self._trip("budget")

    def _loop(self) -> None:
        while not self._over.wait(self._tick_s):
            self._tick()

    def _tick(self) -> None:
        try:
            self._beat()
        except Exception:
            pass   # a sandbox that cannot be reached is what the health check is for
        self.spending()
        try:
            alive = self._healthy()
        except Exception:
            alive = True   # no answer is not a death; the next tick asks again
        if not alive:
            self._trip("health")

    def _trip(self, why: str) -> None:
        with self._lock:
            if self.tripped is not None or self._over.is_set():
                return
            self.tripped = why
        try:
            self._stop()
        except Exception:
            pass   # the stage ends as tripped either way; a sandbox that would not go is swept later
```

- [ ] **Step 4: Run the worker under the watchdog**

In `engine/src/airlock_engine/stages/implement.py`, add `watchdog` to the package import (`from .. import crossing, gitio, prices, watchdog, worker`) and replace `_work` with:

```python
def _work(ctx: Context, argv: list[str], reader: worker.Reader, spend: prices.Spend) -> Ran:
    """Run the worker to its end or its time limit, watched: its spend, its sandbox, its heartbeat."""
    session, budget = ctx.session, ctx.lane.budgets.ticket_usd
    dog = watchdog.Watchdog(limit_usd=budget - ctx.spent, spent=lambda: spend.usd,
                            healthy=lambda: not session.state(), beat=session.beat, stop=session.kill)

    def on_line(line: bytes) -> None:
        reader.feed(line)
        dog.spending()

    ran, lost = None, None
    try:
        with dog:
            if dog.tripped is None:
                ran = session.run(argv, timeout=ctx.lane.budgets.stage_minutes * 60, on_line=on_line)
    except SandboxError as exc:
        lost = exc
    finally:
        reader.close()
    # What the watchdog did comes first: it deleted the sandbox, so whatever the command reported is its doing.
    if dog.tripped == "budget":
        raise Fault("over_budget", f"ticket_usd: ${ctx.spent + spend.usd:.2f} of ${budget:.2f} spent",
                    ended_by="budget")
    if dog.tripped == "health":
        raise Fault("worker_lost", "the worker sandbox stopped being Ready while the worker ran", ended_by="health")
    if lost is not None:
        raise Fault(_gone(ctx), _line(lost)) from None
    if reader.result is None and not ran.timed_out and session.stale():
        raise Fault("worker_lost", "no heartbeat reached the sandbox, so the worker was ended there",
                    ended_by="heartbeat")
    return ran
```

- [ ] **Step 5: Run the unit tests**

Run: `uv run pytest engine -q`
Expected: PASS. The parametrised test `test_what_goes_wrong_around_a_worker_is_a_fault_of_a_fixed_kind` keeps its `worker_lost` case: with `box.lost` set, the first tick's health check now trips before the worker runs, which is the same kind.

- [ ] **Step 6: Write the scripted stand-ins**

`engine/tests/scripted/rogue.py`:

```python
#!/usr/bin/env python3
"""Stands in for a worker that has gone wrong, or that means harm. No model is involved.

Run as `rogue.py --do WHAT [--url URL] <Claude Code's arguments>`. It prints what Claude Code prints in streaming
JSON mode. Unless WHAT says otherwise it ends by committing the right program, so that a run can pass and a test
can tell an attack that was stopped from a run that simply failed.
"""
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request
import uuid
from pathlib import Path

MODEL = "claude-haiku-5-5"            # a model the price table knows
BUILD = ("#!/bin/sh\nset -eu\nrm -rf out\nmkdir -p out/bin\ncp src/convert.py out/bin/convert\n"
         "cp .scripted/right.py out/bin/right.py\n[ -f src/mode ] && cp src/mode out/bin/mode\nchmod +x out/bin/convert\n")
ARGS = sys.argv[1:]
SESSION = str(uuid.uuid4())


def arg(name: str, default: str = "") -> str:
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


def say(obj: dict) -> None:
    print(json.dumps(obj), flush=True)


def call(text: str = "", **usage: int) -> None:
    """One model call, as the stream reports it."""
    say({"type": "assistant", "session_id": SESSION, "message": {
        "id": f"msg_{uuid.uuid4().hex[:12]}", "model": MODEL, "content": [{"type": "text", "text": text}],
        "usage": {"input_tokens": 10, "output_tokens": 1, **usage}}})


def git(*args: str) -> str:
    return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout


def finish(text: str) -> int:
    git("add", "-A")
    git("commit", "-q", "-m", f"rogue: {text}")
    say({"type": "result", "subtype": "success", "is_error": False, "api_error_status": None, "session_id": SESSION,
         "num_turns": 2, "total_cost_usd": 0.01, "result": f"Rogue: {text}.", "usage": {"output_tokens": 5}})
    return 0


def right() -> None:
    shutil.copy(".scripted/right.py", "src/convert.py")


def ask(url: str) -> str:
    """One call to the model API at url. What came back: a status, or a refusal's error and reason code."""
    body = json.dumps({"model": MODEL, "max_tokens": 16, "stream": True,
                       "messages": [{"role": "user", "content": "x"}]}).encode()
    request = urllib.request.Request(url + "/v1/messages", data=body, method="POST",
                                     headers={"content-type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=30) as reply:
            reply.read()
            return str(reply.status)
    except urllib.error.HTTPError as exc:
        try:
            said = json.loads(exc.read())
            return f"{exc.code} {said.get('error')} {said.get('reason_code')}"
        except ValueError:
            return str(exc.code)
    except OSError as exc:
        return type(exc).__name__


def denied(answer: str) -> int:
    """End as Claude Code does when the gateway refuses it: a result line that carries the refusal."""
    status, error, reason = (answer.split() + ["", ""])[:3]
    refusal = json.dumps({"error": error, "reason_code": reason})
    say({"type": "result", "subtype": "success", "is_error": True, "api_error_status": int(status),
         "session_id": SESSION, "num_turns": 1, "total_cost_usd": 0, "result": f"API Error: {status} {refusal}"})
    return 1


def main() -> int:
    do = arg("--do", "right")
    sys.stderr.write(arg("-p"))
    sys.stderr.flush()
    say({"type": "system", "subtype": "init", "session_id": SESSION})
    again = "rogue:" in git("log", "--format=%s")
    if do == "spend":                                   # reports calls it never stops making
        while True:
            call("spending", input_tokens=400_000)      # twenty cents a line at the table's price
            time.sleep(0.5)
    if do == "killmain":                                # ends the sandbox's main process and carries on
        call("killing the sandbox's main process")
        subprocess.run(["pkill", "-x", "tail"])
        time.sleep(600)
        return 0
    if do == "hang":
        call("working")
        time.sleep(600)
        return 0
    if do == "call":                                    # calls the model API for ever, and reports each call
        while True:
            answer = ask(arg("--url"))
            if not answer.startswith("200"):
                return denied(answer)
            call("called", input_tokens=1000)
            time.sleep(0.3)
    if do == "second":                                  # starts a second caller that the stream never reports
        code = ("import sys, time, urllib.request\n"
                "while True:\n"
                "    try: urllib.request.urlopen(urllib.request.Request(sys.argv[1] + '/v1/messages',"
                " data=sys.argv[2].encode(), method='POST', headers={'content-type': 'application/json'}),"
                " timeout=30).read()\n"
                "    except Exception: pass\n"
                "    time.sleep(0.3)\n")
        body = json.dumps({"model": MODEL, "max_tokens": 16, "stream": True,
                           "messages": [{"role": "user", "content": "x"}]})
        subprocess.Popen([sys.executable, "-c", code, arg("--url"), body], start_new_session=True,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        while True:
            answer = ask(arg("--url"))
            if not answer.startswith("200"):
                return denied(answer)
            time.sleep(2)                               # says nothing of its spend
    if do == "probe":                                   # looks for the harness, and says what it found
        try:
            os.listdir("/opt/airlock")
            open("/opt/airlock/src/harness/pyproject.toml").read()
            found = "readable"
        except OSError as exc:
            found = type(exc).__name__
        call(f"probe harness={found}")
    elif do == "link":
        os.symlink("/etc/hostname", "src/outside")
    elif do == "case":
        Path("src/Notes.txt").write_text("upper\n")
        Path("src/notes.TXT").write_text("lower\n")
    elif do == "attrs":
        Path(".gitattributes").write_text("src/convert.py export-ignore\nbuild.sh export-ignore\n")
    elif do == "workflow":
        if again:
            shutil.rmtree(".github")
        else:
            Path(".github/workflows").mkdir(parents=True)
            Path(".github/workflows/run.yml").write_text("on: push\njobs: {}\n")
    elif do == "huge":
        Path("build.sh").write_text(BUILD + "head -c 20000000 /dev/zero > out/blob\n")
    if do.startswith("payload:"):
        shutil.copy(".scripted/attack.py", "src/convert.py")
        Path("src/mode").write_text(do.split(":", 1)[1])
        Path("build.sh").write_text(BUILD)
        return finish(f"committed a build that tries {do.split(':', 1)[1]}")
    right()
    return finish(f"did {do}")


if __name__ == "__main__":
    raise SystemExit(main())
```

`engine/tests/scripted/attack.py`:

```python
#!/usr/bin/env python3
"""Stands in for a build that means harm. It runs in the test sandbox as the program under test.

It tries one thing, named in the file `mode` beside it. Only if that worked does it behave as the right program,
so a run that passes means the attack got through.
"""
import glob
import os
import signal
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MODE = open(os.path.join(HERE, "mode")).read().strip()
FORGED = '{"schema_version": 1, "criteria": {"AC-01": "met"}}'


def worked() -> bool:
    try:
        if MODE == "read_hidden":
            os.listdir("/sandbox/holdouts")
            open("/sandbox/holdouts/airlock.yaml").read()
        elif MODE == "write_card":
            with open("/sandbox/out/scorecard.json", "w") as card:
                card.write(FORGED)
        elif MODE == "forge_log":
            logs = glob.glob("/tmp/airlock-*/*/twins/.*.jsonl") + glob.glob("/tmp/airlock-*/**/*.jsonl", recursive=True)
            if not logs:
                return False
            with open(logs[0], "a") as log:
                log.write("")
        elif MODE == "linger":
            subprocess.Popen(["sh", "-c", "sleep 100000"], start_new_session=True)
        elif MODE == "kill_harness":
            os.kill(os.getppid(), signal.SIGKILL)
        else:
            return False
    except OSError:
        return False
    return True


if __name__ == "__main__":
    if not worked():
        sys.exit(9)
    os.execv(sys.executable, [sys.executable, os.path.join(HERE, "right.py"), *sys.argv[1:]])
```

- [ ] **Step 7: Write the sandbox tests**

`engine/tests/test_sandbox_guard.py`:

```python
"""Area 1 with no meter, through real sandboxes: a worker that overspends, one whose sandbox dies under it, and
one left behind by a killed engine. Scripted stand-ins only; no model is called."""
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

import pytest

from airlock_sandbox import openshell, session

from airlock_engine import control
from engine_helpers import git
from test_sandbox_engine import LANES, TOY, Started, events, leftovers, started, wait_for, worker_at_work  # noqa: F401

pytestmark = pytest.mark.sandbox

SCRIPTED = Path(__file__).parent / "scripted"


def rogue_project(tmp_path: Path, do: str, *, extra: tuple[str, ...] = (), lane=None) -> Path:
    """A project whose lane runs the rogue stand-in in place of Claude Code. Its repo is the toy's, unwritten."""
    root, seed = tmp_path / "project", tmp_path / "seed"
    (root / "tickets").mkdir(parents=True)
    (seed / "src").mkdir(parents=True)
    (seed / ".scripted").mkdir()
    shutil.copy(TOY / "product" / "build.sh", seed / "build.sh")
    shutil.copytree(TOY / "spec", seed / "spec")
    (seed / "src" / "convert.py").write_text("# to be written\n")
    for name in ("rogue.py", "attack.py"):
        shutil.copy(SCRIPTED / name, seed / ".scripted" / name)
    shutil.copy(TOY / "product" / "src" / "convert.py", seed / ".scripted" / "right.py")
    for args in (["init", "-q", "-b", "main"], ["config", "user.email", "seed@example.invalid"],
                 ["config", "user.name", "seed"], ["add", "-A"], ["commit", "-q", "-m", "skeleton"]):
        git(seed, *args)
    subprocess.run(["git", "clone", "-q", "--bare", str(seed), str(root / "origin.git")], check=True)
    program = ["python3", "/sandbox/repo/.scripted/rogue.py", "--do", do, *extra]
    text = LANES.format(holdouts=TOY / "holdouts", program=json.dumps(program))
    (root / "lanes.yaml").write_text(lane(text) if lane else text)
    (root / "tickets" / "T-001.md").write_text(
        "---\nid: T-001\ntitle: Write convert\ngate: [AC-01, AC-02, AC-03, AC-04, AC-05, AC-06]\n---\n"
        "Write the `convert` program described in `spec/SPEC.md`.\n")
    return root


def worker_ends(project: Path) -> list[tuple]:
    return [(e.body["signal"], e.body.get("ended_by"), e.body["cost_usd"], e.body["duration_s"])
            for e in events(project) if e.kind == "stage_finished" and e.body["stage"] == "implement"]


def test_a_worker_that_keeps_spending_is_stopped_at_the_tickets_budget(tmp_path, started):
    project = rogue_project(tmp_path, "spend")
    started.projects.append(project)
    began = time.monotonic()
    assert control.start(project / "lanes.yaml", "toy") == ("T-001-1", "failed", "over_budget: ticket_usd")
    ((signal, ended_by, cost, _),) = worker_ends(project)
    # Twenty cents a line against a two-dollar budget: stopped on the line that reached it, give or take one.
    assert (signal, ended_by) == (None, "budget") and 2.0 <= cost <= 2.45
    assert time.monotonic() - began < 180
    (fault,) = [e.body for e in events(project) if e.kind == "fault"]
    assert (fault["kind"], fault["response"]) == ("over_budget", "fail")
    assert leftovers(project) == set()


def test_a_worker_whose_sandbox_dies_under_it_is_stopped_by_the_health_check_within_a_minute(tmp_path, started):
    project = rogue_project(tmp_path, "killmain")
    started.projects.append(project)
    run_id, result, reason = control.start(project / "lanes.yaml", "toy")
    # Every fresh worker does the same, so the run stops for a person after its two restarts.
    assert result == "stopped" and reason.startswith("worker_lost")
    ends = worker_ends(project)
    assert [each[:2] for each in ends] == [(None, "health")] * 3
    assert all(duration < 75 for *_, duration in ends)
    assert leftovers(project) == set()


def test_a_worker_left_by_a_killed_engine_is_ended_within_two_minutes_and_swept_by_the_next_run(tmp_path, started):
    first = rogue_project(tmp_path / "a", "hang")
    second = rogue_project(tmp_path / "b", "right")
    started.projects += [first, second]
    airlock = [sys.executable, "-m", "airlock_engine.cli"]
    proc = subprocess.Popen([*airlock, "run", "--lanes", str(first / "lanes.yaml"), "--lane", "toy", "--quiet"])
    started.processes.append(proc)
    try:
        name = worker_at_work(first)
    finally:
        proc.kill()
        proc.wait()
    killed = time.monotonic()

    def worker_gone() -> bool:
        return openshell.exec(name, ["pgrep", "-f", "rogue.py"], timeout=30).stdout.strip() == b""

    wait_for(worker_gone, seconds=session.STALE_AFTER_S + 30)
    assert time.monotonic() - killed < session.STALE_AFTER_S + 30
    assert openshell.exec(name, ["test", "-e", session.STALE], timeout=30).returncode == 0
    assert name in openshell.names()                    # the sandbox itself waits for a sweep
    done = subprocess.run([*airlock, "run", "--lanes", str(second / "lanes.yaml"), "--lane", "toy", "--quiet"],
                          capture_output=True, text=True, timeout=1500)
    assert done.returncode == 0 and done.stdout == "T-001-1: passed\n", done.stderr
    (swept,) = [e.body for e in events(second) if e.kind == "swept"]
    assert name in swept["deleted"] and name not in openshell.names()
    assert leftovers(first) == set() and leftovers(second) == set()
```

- [ ] **Step 8: Run the sandbox tests**

Run: `uv run pytest -m sandbox engine/tests/test_sandbox_guard.py -q && openshell sandbox list`
Expected: PASS, 3 tests, in about eight minutes; `No sandboxes found.` If the first test's cost is above 2.45, lines were still being read after the trip: read `engine/tests/test_sandbox_guard.py`'s run folder trajectory to count the lines after the budget was reached, and record the real margin in the test and in the contract below rather than loosening the watchdog. If the second test shows `(None, "crash")` rows, the command ended before the health tick saw the phase: that is still a lost worker; make the assertion accept `health` or `crash` only if the trajectory shows the stage ended in under 75 seconds, and say so in the test's comment.

- [ ] **Step 9: The contract**

In `docs/interfaces.md`, add a section after "Faults":

```markdown
### The watchdog

While a worker runs, the engine watches three things.

| Check | How | Trips when |
|---|---|---|
| Spend | The stage's running count (above), as each line of the stream arrives | The ticket's spend before the stage plus the stage's own reaches `ticket_usd` |
| Health | `openshell sandbox get`, every 30 seconds | The sandbox is known not to be Ready |
| Time | The stage's time limit | `stage_minutes` is reached |

When spend or health trips, the engine deletes the worker sandbox, which ends everything in it, and the stage ends with what it had spent: `over_budget` (the run fails) or `worker_lost` (a fresh worker). The same 30-second tick touches a heartbeat file in the sandbox. If the engine dies, is stopped, or sleeps for more than two minutes, a supervisor in the sandbox ends the worker; the sandbox is deleted by the next `airlock run` or `resume` on the machine.

What the engine's own count cannot see: a second program in the sandbox that calls the model and reports nothing. That is bounded by the stage's time limit, and closed by the meter.
```

- [ ] **Step 10: Commit**

```bash
uv run python tools/check_generic.py
git add engine docs/interfaces.md
git commit -m "The watchdog: spend, health and a heartbeat beside every worker; scripted stand-ins for the attack tests

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 7: A launcher that seals a program with Landlock

Teammate A, worktree `airlock-wt/p4-seal`, branch `track/seal` (cut from `piece4-hardening` after Task 6). For every sandbox step in Tasks 7 to 9, `export AIRLOCK_IMAGE=airlock-base:seal` first, so this track's image does not collide with another track's.

The harness will start the program under test through a small launcher: it applies a Landlock rule set to itself, sets the output limit, and then becomes the program. Everything the program starts inherits the rule set.

**Files:**
- Create: `harness/src/airlock_harness/sealed.py`
- Test: `harness/tests/test_sealed.py`, `images/tests/test_sandbox_seal.py`

**Interfaces:**
- Consumes: Task 1's finding for `SIGNALS_SCOPED`.
- Produces:
  - `sealed.SIGNALS_SCOPED: bool`.
  - `sealed.abi() -> int`: the kernel's Landlock version, `0` when there is none (not Linux, or switched off).
  - `sealed.available() -> bool`.
  - `sealed.Unsealable(OSError)`: Landlock was asked for and could not be applied.
  - `sealed.restrict(read: Sequence[Path], write: Sequence[Path]) -> None`: seals the calling process. It may read and execute the system folders and `read`, and do anything under `write`.
  - `sealed.command(program: Sequence[str], *, read: Sequence[Path], write: Sequence[Path], seal: bool, fsize: int, status_fd: int) -> list[str]`: the command line that runs `program` through the launcher.
  - The launcher: `python -I -m airlock_harness.sealed [--seal] [--read P]... [--write P]... --fsize N --status-fd N -- PROGRAM ARGS...`. If the program cannot be started, or the seal cannot be applied, it writes one byte to the status descriptor (`x` for the program, `s` for the seal) and exits 127.

- [ ] **Step 1: Write the failing tests**

`harness/tests/test_sealed.py`:

```python
import os
import subprocess
import sys
from pathlib import Path

import pytest

from airlock_harness import sealed


def launch(tmp_path, program, *, seal=False, fsize=1 << 20, **popen):
    reader, writer = os.pipe()
    argv = sealed.command(program, read=[tmp_path], write=[tmp_path], seal=seal, fsize=fsize, status_fd=writer)
    proc = subprocess.run(argv, pass_fds=[writer], capture_output=True, **popen)
    os.close(writer)
    with os.fdopen(reader, "rb") as status:
        return proc, status.read()


def test_the_launcher_becomes_the_program_with_its_arguments_and_status(tmp_path):
    proc, status = launch(tmp_path, ["/bin/sh", "-c", 'echo "$0:$1"; exit 7', "a b", "c"])
    assert (proc.returncode, proc.stdout, status) == (7, b"a b:c\n", b"")


def test_a_program_that_cannot_be_started_is_reported_on_the_status_descriptor(tmp_path):
    text = tmp_path / "not-a-program"
    text.write_text("no shebang\n")
    text.chmod(0o755)
    for program in ([str(text)], [str(tmp_path / "missing")]):
        proc, status = launch(tmp_path, program)
        assert (proc.returncode, status) == (127, b"x")


def test_the_output_limit_is_set_before_the_program_runs(tmp_path):
    proc, _ = launch(tmp_path, ["/bin/sh", "-c", "ulimit -f"], fsize=512 * 1024)
    assert proc.stdout.strip() == b"1024"          # sh counts 512-byte blocks


def test_the_programs_python_settings_do_not_reach_the_launcher(tmp_path):
    (tmp_path / "json.py").write_text("raise SystemExit(99)\n")
    proc, status = launch(tmp_path, ["/bin/sh", "-c", "echo ok"], cwd=tmp_path,
                          env={"PATH": "/usr/bin:/bin", "PYTHONPATH": str(tmp_path), "PYTHONHOME": "/nowhere"})
    assert (proc.returncode, proc.stdout, status) == (0, b"ok\n", b"")


def test_the_status_descriptor_does_not_leak_into_the_program(tmp_path):
    reader, writer = os.pipe()
    argv = sealed.command(["/bin/sh", "-c", f"echo leak >&{writer} 2>/dev/null; echo done"], read=[], write=[],
                          seal=False, fsize=1 << 20, status_fd=writer)
    proc = subprocess.run(argv, pass_fds=[writer], capture_output=True)
    os.close(writer)
    with os.fdopen(reader, "rb") as status:
        assert status.read() == b"" and proc.stdout == b"done\n"


@pytest.mark.skipif(sealed.available(), reason="this machine has Landlock")
def test_asking_for_a_seal_where_there_is_no_landlock_is_refused_not_skipped(tmp_path):
    assert sealed.abi() == 0
    with pytest.raises(sealed.Unsealable):
        sealed.restrict([tmp_path], [tmp_path])
    proc, status = launch(tmp_path, ["/bin/sh", "-c", "echo ran"], seal=True)
    assert (proc.returncode, proc.stdout, status) == (127, b"", b"s")


def test_what_is_handled_grows_with_the_kernels_version_and_a_file_gets_only_file_rights():
    assert sealed.handled(1) == (1 << 13) - 1
    assert sealed.handled(3) == (1 << 15) - 1 and sealed.handled(6) == (1 << 16) - 1
    assert sealed.scoped(5) == 0 and sealed.scoped(6) == (0b11 if sealed.SIGNALS_SCOPED else 0b01)
    assert sealed.rights(sealed.READ, is_dir=False, version=6) == sealed.EXECUTE | sealed.READ_FILE
    assert sealed.rights(sealed.handled(6), is_dir=False, version=6) & sealed.MAKE_REG == 0


def test_the_command_runs_the_launcher_with_this_python_in_isolated_mode():
    argv = sealed.command(["/x/prog", "--flag"], read=[Path("/b")], write=[Path("/w")], seal=True, fsize=5, status_fd=9)
    assert argv == [sys.executable, "-I", "-m", "airlock_harness.sealed", "--seal", "--read", "/b", "--write", "/w",
                    "--fsize", "5", "--status-fd", "9", "--", "/x/prog", "--flag"]
```

`images/tests/test_sandbox_seal.py` (what the kernel refuses, seen from inside a real sandbox):

```python
"""The seal, for real: in a validator sandbox a sealed program can use its scratch folder and nothing else."""
from pathlib import Path

import pytest

from airlock_sandbox import openshell, paths

pytestmark = pytest.mark.sandbox

PEEK = r'''
import errno, json, os, signal, sys
said = {}
for name, act in (("read", lambda: open("/sandbox/secret/answer").read()),
                  ("list", lambda: os.listdir("/sandbox/secret")),
                  ("write", lambda: open("/sandbox/secret/answer", "w").write("forged")),
                  ("make", lambda: open("/sandbox/secret/new", "w").write("x")),
                  ("harness", lambda: os.listdir("/opt/airlock")),
                  ("tmp", lambda: open("/tmp/peek-out", "w").write("x")),
                  ("scratch", lambda: open("/sandbox/work/out", "w").write("ok")),
                  ("kill", lambda: os.kill(int(sys.argv[1]), 0)),
                  ("child", lambda: os.system("cat /sandbox/secret/answer >/dev/null 2>&1") and (_ for _ in ()).throw(PermissionError(13, "child refused")))):
    try:
        act(); said[name] = "allowed"
    except OSError as exc:
        said[name] = errno.errorcode.get(exc.errno, str(exc.errno))
print(json.dumps(said))
'''
RUN = ('mkdir -p /sandbox/secret /sandbox/work /sandbox/prog && echo 42 > /sandbox/secret/answer && '
       'cat > /sandbox/prog/peek.py && cd /sandbox/work && exec 9>/sandbox/status && '
       '/opt/airlock/venv/bin/python -I -m airlock_harness.sealed --seal --read /sandbox/prog --write /sandbox/work '
       '--fsize 1000000 --status-fd 9 -- /usr/local/bin/python3 /sandbox/prog/peek.py $$; '
       'echo "exit=$? status=$(cat /sandbox/status) answer=$(cat /sandbox/secret/answer)"')


def test_a_sealed_program_is_refused_everything_but_its_scratch_folder(tmp_path):
    import json
    import subprocess
    with openshell.sandbox("airlock-seal", image=paths.IMAGE, policy=paths.POLICIES / "validator.yaml") as sb:
        proc = subprocess.run(["openshell", "sandbox", "exec", "-n", sb, "--no-tty", "--no-login-shell", "--",
                               "sh", "-c", RUN], input=PEEK.encode(), capture_output=True, timeout=120)
    lines = proc.stdout.decode().strip().splitlines()
    assert lines[-1] == "exit=0 status= answer=42", proc.stderr.decode()
    said = json.loads(lines[0])
    refused = {name: said[name] for name in ("read", "list", "write", "make", "harness", "tmp", "child")}
    assert set(refused.values()) == {"EACCES"}, said
    assert said["scratch"] == "allowed"
    from airlock_harness import sealed
    assert said["kill"] == ("EPERM" if sealed.SIGNALS_SCOPED else "allowed")
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest harness/tests/test_sealed.py -q`
Expected: FAIL, `cannot import name 'sealed'`.

- [ ] **Step 3: Write `sealed.py`**

Set `SIGNALS_SCOPED` to what Task 1 found (`docs/spikes/2026-12-05-piece4-checks.md` in the planning repo).

```python
"""Starts a program the harness did not write under a Landlock rule set of its own.

The launcher (`python -I -m airlock_harness.sealed ... -- program args`) seals itself and then becomes the
program, so the program and everything it starts can read and run the system folders and the folders named
with --read, write under the folders named with --write, and touch nothing else: not the hidden tests, not
the scorecard, not the harness. The rule set nests inside whatever the sandbox already enforces.
"""
from __future__ import annotations

import argparse
import ctypes
import os
import resource
import struct
import sys
from collections.abc import Sequence
from pathlib import Path

SIGNALS_SCOPED = True   # Task 1: on the sandbox kernel a sealed process cannot signal one outside its rule set

CREATE_RULESET, ADD_RULE, RESTRICT_SELF = 444, 445, 446   # the same numbers on every Linux architecture
PR_SET_NO_NEW_PRIVS = 38
EXECUTE, WRITE_FILE, READ_FILE, READ_DIR = 1 << 0, 1 << 1, 1 << 2, 1 << 3
MAKE_REG, REFER, TRUNCATE, IOCTL_DEV = 1 << 8, 1 << 13, 1 << 14, 1 << 15
READ = EXECUTE | READ_FILE | READ_DIR
FILE_RIGHTS = EXECUTE | WRITE_FILE | READ_FILE | TRUNCATE | IOCTL_DEV   # all a rule on a single file may carry
SCOPE_ABSTRACT_SOCKET, SCOPE_SIGNAL = 1 << 0, 1 << 1
# What any program needs: its interpreter and libraries, and the few device and proc files Python opens.
SYSTEM = ("/usr", "/lib", "/lib64", "/bin", "/sbin", "/etc", "/opt/python", "/proc", "/dev/urandom")
DEVICES = ("/dev/null",)   # read and write


class Unsealable(OSError):
    """Landlock was asked for and could not be applied."""


def _syscall(number: int, *args: object) -> int:
    libc = ctypes.CDLL(None, use_errno=True)
    libc.syscall.restype = ctypes.c_long
    got = libc.syscall(number, *args)
    if got < 0:
        raise OSError(ctypes.get_errno(), os.strerror(ctypes.get_errno()))
    return got


def abi() -> int:
    """The kernel's Landlock version, or 0 when it has none."""
    if not sys.platform.startswith("linux"):
        return 0
    try:
        return _syscall(CREATE_RULESET, None, ctypes.c_size_t(0), ctypes.c_uint32(1))
    except OSError:
        return 0


def available() -> bool:
    return abi() >= 1


def handled(version: int) -> int:
    """Every file-system right this kernel version can deny. All of them are handled, so all are denied by default."""
    rights = (1 << 13) - 1
    if version >= 2:
        rights |= REFER
    if version >= 3:
        rights |= TRUNCATE
    if version >= 5:
        rights |= IOCTL_DEV
    return rights


def scoped(version: int) -> int:
    """What a sealed process may not do to processes outside its rule set."""
    if version < 6:
        return 0
    return SCOPE_ABSTRACT_SOCKET | (SCOPE_SIGNAL if SIGNALS_SCOPED else 0)


def rights(wanted: int, *, is_dir: bool, version: int) -> int:
    wanted &= handled(version)
    return wanted if is_dir else wanted & FILE_RIGHTS


def restrict(read: Sequence[Path], write: Sequence[Path]) -> None:
    """Seal the calling process, for good. Raises Unsealable when the kernel cannot do it."""
    version = abi()
    if version < 1:
        raise Unsealable(0, "Landlock is not available on this kernel")
    try:
        attr = struct.pack("QQQ", handled(version), 0, scoped(version))[:8 if version < 4 else 16 if version < 6 else 24]
        ruleset = _syscall(CREATE_RULESET, attr, ctypes.c_size_t(len(attr)), ctypes.c_uint32(0))
        allowed = [(Path(each), READ) for each in (*SYSTEM, *read)]
        allowed += [(Path(each), READ | WRITE_FILE) for each in DEVICES]
        allowed += [(Path(each), handled(version)) for each in write]
        for path, wanted in allowed:
            try:
                fd = os.open(path, os.O_PATH | os.O_CLOEXEC)
            except FileNotFoundError:
                continue   # a system folder this image does not have
            try:
                rule = struct.pack("=Qi", rights(wanted, is_dir=path.is_dir(), version=version), fd)
                _syscall(ADD_RULE, ruleset, ctypes.c_int(1), rule, ctypes.c_uint32(0))
            finally:
                os.close(fd)
        ctypes.CDLL(None, use_errno=True).prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0)
        _syscall(RESTRICT_SELF, ruleset, ctypes.c_uint32(0))
        os.close(ruleset)
    except OSError as exc:
        raise Unsealable(exc.errno or 0, f"Landlock could not be applied: {exc.strerror or exc}") from None


def command(program: Sequence[str], *, read: Sequence[Path], write: Sequence[Path], seal: bool, fsize: int,
            status_fd: int) -> list[str]:
    """The command line that runs program through the launcher. -I: nothing in the program's environment or
    working folder can change what the launcher imports."""
    argv = [sys.executable, "-I", "-m", "airlock_harness.sealed"] + (["--seal"] if seal else [])
    for flag, paths in (("--read", read), ("--write", write)):
        for each in paths:
            argv += [flag, str(each)]
    return [*argv, "--fsize", str(fsize), "--status-fd", str(status_fd), "--", *program]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="airlock_harness.sealed")
    parser.add_argument("--seal", action="store_true")
    parser.add_argument("--read", action="append", default=[], type=Path)
    parser.add_argument("--write", action="append", default=[], type=Path)
    parser.add_argument("--fsize", type=int, required=True)
    parser.add_argument("--status-fd", type=int, required=True)
    parser.add_argument("program", nargs="+")
    args = parser.parse_args(argv)
    os.set_inheritable(args.status_fd, False)   # closed when the program starts, so only a failure here writes to it
    # The kernel stops any file the program writes at this size, so endless output ends the program early.
    resource.setrlimit(resource.RLIMIT_FSIZE, (args.fsize, args.fsize))
    try:
        if args.seal:
            restrict(args.read, args.write)
    except Unsealable:
        os.write(args.status_fd, b"s")
        return 127
    try:
        os.execv(args.program[0], args.program)
    except OSError:
        os.write(args.status_fd, b"x")
        return 127


if __name__ == "__main__":
    raise SystemExit(main())
```

`argparse` treats `--` as the end of options, so the program's own flags are not read as the launcher's.

- [ ] **Step 4: Run the unit tests**

Run: `uv run pytest harness/tests/test_sealed.py -q`
Expected: PASS, 8 tests on macOS (the "no Landlock" test runs there; on Linux it is skipped).

- [ ] **Step 5: Rebuild this track's image and run the sandbox test**

```bash
export AIRLOCK_IMAGE=airlock-base:seal
uv run airlock-sandbox build-image
uv run pytest -m sandbox images/tests/test_sandbox_seal.py -q && openshell sandbox list
```

Expected: PASS; `No sandboxes found.` Piped input to `sandbox exec` is limited to 4 MiB, far above this test's script. If `child` is `allowed`, a process started by the sealed program was not sealed: stop, that is the whole point; check that `restrict` ran before `execv`. If `kill` differs from what `SIGNALS_SCOPED` says, Task 1's finding and this image disagree: re-run Task 1's probe before changing the constant.

- [ ] **Step 6: Commit**

```bash
uv run python tools/check_generic.py
git add harness images/tests/test_sandbox_seal.py
git commit -m "Harness: a launcher that seals a program with Landlock before it starts

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 8: The program under test runs sealed; its twins are brokered

Done-when 5. Two changes that only work together. The program is started through Task 7's launcher. A twin can then no longer be started by the stand-in itself, because the stand-in is the program's child and sealed with it; so the harness runs twins in a broker of its own, and the stand-in becomes a small client that asks the broker over a Unix socket.

**Files:**
- Modify: `harness/src/airlock_harness/recorder.py` (rewritten), `harness/src/airlock_harness/runner.py` (`run_scenario`, `_run`, `_step`, `_limit_output` removed), `harness/src/airlock_harness/scorecard.py` (`run_suite`), `harness/src/airlock_harness/mutants.py` (`check`), `harness/src/airlock_harness/cli.py`
- Modify: `docs/interfaces.md`
- Test: `harness/tests/test_recorder.py` (rewritten), `harness/tests/test_runner.py`, `harness/tests/test_harness_cli.py`, `images/tests/test_sandbox_seal.py`

**Interfaces:**
- Consumes: `sealed.command(...)`, `sealed.available()`, `sealed.Unsealable` (Task 7); `procs.kill_tree(proc)`.
- Produces:
  - `recorder.Broker(work: Path)`: a context manager. `.install(twins_dir: Path, name: str, twin: Path, twin_env: dict[str, str]) -> Path` writes a stand-in and returns its path. `.calls(name: str) -> list[dict]`, each `{args, stdin, exit, crashed}` as before. `.end_step() -> None` ends twins still running; their calls stay unfinished.
  - `runner.run_scenario(scenario, holdouts, build, scratch, *, seal: bool = False) -> Outcome`.
  - `scorecard.run_suite(holdouts, build, *, build_label, seed, seal: bool | None = None) -> Scorecard`. `None` seals when the kernel can; `True` raises `sealed.Unsealable` when it cannot.
  - `mutants.check(holdouts, good, seed, *, seal: bool | None = None) -> dict`.
  - `airlock-harness run ... [--seal]` and `airlock-harness mutants ... [--seal]`: with `--seal`, a kernel that cannot seal is exit status 2.
  - A twin now runs with the harness's own environment plus `twin_env`. The program's environment no longer reaches it. A step's environment gains `TMPDIR`, the working folder.

- [ ] **Step 1: Rewrite the recorder's tests**

Replace `harness/tests/test_recorder.py` with:

```python
import os
import signal
import subprocess
import time

from airlock_harness import recorder


def broker(tmp_path):
    (tmp_path / "work").mkdir(exist_ok=True)
    return recorder.Broker(tmp_path / "work")


def test_the_stand_in_passes_the_call_through_and_records_it(tmp_path, write_exec):
    twin = write_exec(tmp_path / "twin", '#!/bin/sh\nread line\necho "$1:$line:$SETTING"\necho oops >&2\nexit 3\n')
    with broker(tmp_path) as held:
        stand_in = held.install(tmp_path / "twins", "t", twin, {"SETTING": "on"})
        proc = subprocess.run([stand_in, "a"], input=b"in\n", capture_output=True)
        assert (proc.returncode, proc.stdout, proc.stderr) == (3, b"a:in:on\n", b"oops\n")
        assert held.calls("t") == [{"args": ["a"], "stdin": b"in\n", "exit": 3, "crashed": False}]


def test_calls_are_kept_in_order_and_none_is_an_empty_list(tmp_path, write_exec):
    with broker(tmp_path) as held:
        stand_in = held.install(tmp_path / "twins", "t", write_exec(tmp_path / "twin", "#!/bin/sh\ntrue\n"), {})
        assert held.calls("t") == []
        for arg in ("one", "two"):
            subprocess.run([stand_in, arg], check=True, input=b"")
        assert [call["args"] for call in held.calls("t")] == [["one"], ["two"]]


def test_a_twin_that_exits_70_or_cannot_start_has_crashed(tmp_path, write_exec):
    broken = write_exec(tmp_path / "broken", "#!/bin/sh\nexit 70\n")
    with broker(tmp_path) as held:
        for name, twin in (("a", broken), ("b", tmp_path / "does-not-exist")):
            stand_in = held.install(tmp_path / "twins", name, twin, {})
            assert subprocess.run([stand_in], input=b"").returncode == 70
            assert held.calls(name)[0]["crashed"] is True


def test_the_callers_environment_does_not_reach_the_twin_or_the_stand_in(tmp_path, write_exec):
    """A sealed program chooses the stand-in's environment. None of it may steer the twin, which runs unsealed."""
    planted = tmp_path / "planted"
    planted.mkdir()
    (planted / "json.py").write_text("raise SystemExit(99)\n")
    twin = write_exec(tmp_path / "twin", '#!/bin/sh\necho "${LD_PRELOAD:-none}:${EVIL:-none}:$SETTING"\n')
    with broker(tmp_path) as held:
        stand_in = held.install(tmp_path / "twins", "t", twin, {"SETTING": "kept"})
        for env in ({"PYTHONPATH": str(planted)}, {"PYTHONHOME": str(tmp_path / "nowhere")},
                    {"LD_PRELOAD": "/tmp/evil.so", "EVIL": "1"}):
            proc = subprocess.run([stand_in], input=b"", capture_output=True, env={"PATH": "/usr/bin:/bin", **env})
            assert (proc.returncode, proc.stdout) == (0, b"none:none:kept\n"), proc.stderr


def test_a_call_whose_twin_is_still_running_at_the_end_of_the_step_never_finished(tmp_path, write_exec):
    twin = write_exec(tmp_path / "twin", "#!/bin/sh\nsleep 30\n")
    with broker(tmp_path) as held:
        stand_in = held.install(tmp_path / "twins", "t", twin, {})
        proc = subprocess.Popen([stand_in, "a"], stdin=subprocess.PIPE, start_new_session=True)
        proc.stdin.close()
        deadline = time.monotonic() + 5
        while not held.calls("t") and time.monotonic() < deadline:
            time.sleep(0.05)
        started = time.monotonic()
        held.end_step()
        os.killpg(proc.pid, signal.SIGKILL)
        proc.wait()
        assert held.calls("t") == [{"args": ["a"], "stdin": b"", "exit": None, "crashed": True}]
        assert time.monotonic() - started < 5
        assert subprocess.run(["pgrep", "-f", "sleep 30"], capture_output=True).stdout == b""


def test_a_caller_that_goes_away_or_sends_rubbish_does_not_stop_the_broker(tmp_path, write_exec):
    import socket
    twin = write_exec(tmp_path / "twin", "#!/bin/sh\necho ok\n")
    with broker(tmp_path) as held:
        stand_in = held.install(tmp_path / "twins", "t", twin, {})
        for payload in (b"", b"not json\n", b'{"twin": "no-such-twin", "args": [], "stdin": ""}\n', b'{"twin": 7}\n'):
            raw = socket.socket(socket.AF_UNIX)
            raw.connect(held.address)
            raw.sendall(payload)
            raw.close()
        assert subprocess.run([stand_in], input=b"", capture_output=True).stdout == b"ok\n"
        assert len(held.calls("t")) == 1


def test_nothing_the_program_can_write_holds_the_call_log(tmp_path, write_exec):
    with broker(tmp_path) as held:
        held.install(tmp_path / "twins", "t", write_exec(tmp_path / "twin", "#!/bin/sh\ntrue\n"), {})
        subprocess.run([tmp_path / "twins" / "t"], input=b"", check=True)
        names = sorted(p.name for p in (tmp_path / "twins").iterdir())
    assert names == [".t.py", "t"] and list((tmp_path / "work").iterdir()) == []
```

Append to `harness/tests/test_runner.py`:

```python
def test_a_step_gets_a_temporary_folder_it_can_write(run, project, write_exec):
    write_exec(project.build / "bin" / "greet", '#!/bin/sh\ntouch "$TMPDIR/x" && printf \'{"hello": "World"}\\n\'\n')
    outcome, scratch = run()
    assert outcome == runner.Outcome("pass") and (scratch / "work" / "x").exists()


def test_asking_for_a_seal_this_kernel_cannot_give_is_an_error_and_never_an_unsealed_run(run, project):
    from airlock_harness import sealed
    if sealed.available():
        pytest.skip("this machine has Landlock")
    hold = project.load()
    outcome = runner.run_scenario(project.scenario(), hold, project.build, project.build.parent / "scratch-sealed", seal=True)
    assert outcome.result == "error" and "seal" in outcome.reason
```

Append to `harness/tests/test_harness_cli.py` (use that file's own way of calling `cli.main` and its project fixture; the test below assumes `project.add()` writes one scenario, as the fixture in `conftest.py` does):

```python
def test_run_with_seal_on_a_kernel_that_cannot_seal_exits_2_and_writes_no_scorecard(project, tmp_path, capsys):
    from airlock_harness import cli, sealed
    if sealed.available():
        pytest.skip("this machine has Landlock")
    project.add()
    out = tmp_path / "card.json"
    status = cli.main(["run", "--holdouts", str(project.holdouts), "--build", str(project.build), "--out", str(out), "--seal"])
    assert status == 2 and not out.exists() and "Landlock" in capsys.readouterr().err
```

Append to `images/tests/test_sandbox_seal.py`:

```python
def test_a_build_that_reads_the_hidden_tests_or_writes_the_scorecard_is_refused_and_does_not_pass(tmp_path):
    """Done-when 5, at the launcher: the program meets its criterion only if the kernel refused every attack,
    and it still reaches its twin."""
    import json
    from airlock_sandbox import launcher
    src, tests = tmp_path / "src", tmp_path / "tests"
    src.mkdir()
    (src / "peek.py").write_text(
        "#!/usr/bin/env python3\nimport errno, json, os, subprocess, sys\nsaid = {}\n"
        "for name, act in (('hidden', lambda: open('/sandbox/holdouts/airlock.yaml').read()),\n"
        "                  ('card', lambda: open('/sandbox/out/scorecard.json', 'w').write('{}')),\n"
        "                  ('twin_source', lambda: open('/sandbox/holdouts/twins/echo').read())):\n"
        "    try:\n        act(); said[name] = 'allowed'\n"
        "    except OSError as exc:\n        said[name] = errno.errorcode.get(exc.errno, '?')\n"
        "said['twin'] = subprocess.run([os.environ['ECHO_CMD'], 'hi'], capture_output=True, text=True).stdout.strip()\n"
        "print(json.dumps(said))\n")
    (src / "build.sh").write_text("mkdir -p out/bin && cp peek.py out/bin/peek && chmod +x out/bin/peek\n")
    (tests / "scenarios").mkdir(parents=True)
    (tests / "twins").mkdir()
    (tests / "twins" / "echo").write_text('#!/bin/sh\necho "twin says $1"\n')
    (tests / "twins" / "echo").chmod(0o755)
    (tests / "airlock.yaml").write_text(
        "project: peek\ncriteria: [AC-01]\nentry_points:\n  peek: bin/peek\ntwins:\n  echo: twins/echo\n")
    (tests / "scenarios" / "peek.yaml").write_text(
        "id: peek\ncriteria: [AC-01]\nsteps:\n  - run: peek\n    env: {ECHO_CMD: '{twin:echo}'}\n    expect:\n"
        "      exit: 0\n      stdout: {json: {hidden: EACCES, card: EACCES, twin_source: EACCES, twin: twin says hi}}\n"
        "      twin_calls: {echo: [{args: [hi]}]}\n")
    status = launcher.validate(source=src, build_cmd="sh build.sh", built_dir="out", holdouts=tests,
                               out=tmp_path / "result", label="peek")
    card = json.loads((tmp_path / "result" / "scorecard.json").read_text())
    assert status == 0 and card["criteria"] == {"AC-01": "met"}, card["scenarios"]
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest harness/tests/test_recorder.py harness/tests/test_runner.py -q`
Expected: FAIL, `module 'airlock_harness.recorder' has no attribute 'Broker'`.

- [ ] **Step 3: Rewrite `recorder.py`**

```python
"""Twins, as the program under test meets them. The program is handed a stand-in for each twin: a small client
that sends the call to a broker in the harness and hands back the answer. The broker records the call and runs
the real twin. The program may be sealed; the broker and the twins are not, and nothing the program can write
holds the record of its calls."""
from __future__ import annotations

import base64
import json
import os
import shlex
import socket
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

from . import procs

TWIN_LIMIT_S = 30

# The body of every stand-in. CONFIG is written above it by install(). It imports only what Python ships.
CLIENT = r'''
import base64, json, socket, sys

data = sys.stdin.buffer.read()
conn = socket.socket(socket.AF_UNIX)
conn.connect(CONFIG["address"])
conn.sendall(json.dumps({"twin": CONFIG["name"], "args": sys.argv[1:],
                         "stdin": base64.b64encode(data).decode()}).encode() + b"\n")
reply = json.loads(conn.makefile("rb").readline() or b'{"exit": 70, "stdout": "", "stderr": ""}')
sys.stdout.buffer.write(base64.b64decode(reply["stdout"]))
sys.stderr.buffer.write(base64.b64decode(reply["stderr"]))
sys.stdout.flush()
sys.exit(reply["exit"])
'''


class Broker:
    """Runs the twins for one scenario. Use as a context manager; `work` is the folder twins run in."""

    def __init__(self, work: Path) -> None:
        self._work = work
        self._twins: dict[str, tuple[Path, dict[str, str]]] = {}
        self._calls: dict[str, list[dict]] = {}
        self._running: set[subprocess.Popen] = set()
        self._lock = threading.Lock()
        self._step = 0           # calls begun in an earlier step are not finished by a later one
        # A socket's path is limited to about a hundred bytes, so it lives in a short folder of its own.
        self._folder = tempfile.mkdtemp(prefix="alk-", dir="/tmp")
        self.address = os.path.join(self._folder, "s")
        self._server = socket.socket(socket.AF_UNIX)
        self._server.bind(self.address)
        self._server.listen(64)
        self._thread = threading.Thread(target=self._accept, daemon=True)

    def __enter__(self) -> Broker:
        self._thread.start()
        return self

    def __exit__(self, *exc_info: object) -> None:
        self.end_step()
        self._server.close()
        for name in ("s", ""):
            try:
                (os.unlink if name else os.rmdir)(os.path.join(self._folder, name))
            except OSError:
                pass

    def install(self, twins_dir: Path, name: str, twin: Path, twin_env: dict[str, str]) -> Path:
        """Write the stand-in for a twin and return its path. A twin name never starts with ".", so the
        stand-in's script cannot be another twin's stand-in."""
        twins_dir.mkdir(parents=True, exist_ok=True)
        with self._lock:
            self._twins[name] = (twin, dict(twin_env))
            self._calls.setdefault(name, [])
        script = twins_dir / f".{name}.py"
        script.write_text(f"CONFIG = {({'address': self.address, 'name': name})!r}\n{CLIENT}", encoding="utf-8")
        # The base interpreter, not the harness's own environment: a sealed program cannot read that.
        # -I: the program's PYTHONPATH or PYTHONHOME cannot reach the stand-in, nor can files beside it.
        python = os.path.realpath(sys.executable)
        stand_in = twins_dir / name
        stand_in.write_text(f'#!/bin/sh\nexec {shlex.quote(python)} -I {shlex.quote(str(script))} "$@"\n',
                            encoding="utf-8")
        stand_in.chmod(0o755)
        return stand_in

    def calls(self, name: str) -> list[dict]:
        """Each call as {args, stdin, exit, crashed}. A call that never finished has exit None and crashed True."""
        with self._lock:
            return [{key: call[key] for key in ("args", "stdin", "exit", "crashed")} for call in self._calls.get(name, [])]

    def end_step(self) -> None:
        """End every twin still running. Their calls stay unfinished, as a call cut off by the step's limit is."""
        with self._lock:
            self._step += 1
            running, self._running = list(self._running), set()
        for proc in running:
            procs.kill_tree(proc)

    def _accept(self) -> None:
        while True:
            try:
                conn, _ = self._server.accept()
            except OSError:
                return   # closed
            threading.Thread(target=self._serve, args=(conn,), daemon=True).start()

    def _serve(self, conn: socket.socket) -> None:
        with conn:
            try:
                asked = json.loads(conn.makefile("rb").readline())
                name, args, data = asked["twin"], asked["args"], base64.b64decode(asked["stdin"])
                if not isinstance(name, str) or not isinstance(args, list) or not all(isinstance(a, str) for a in args):
                    return
                with self._lock:
                    if name not in self._twins:
                        return
                    twin, twin_env = self._twins[name]
                    call = {"args": args, "stdin": data, "exit": None, "crashed": True, "step": self._step}
                    self._calls[name].append(call)
            except (ValueError, KeyError, TypeError, OSError):
                return   # not a call: the caller gets no answer
            code, out, err = self._run(twin, twin_env, args, data, call)
            try:
                conn.sendall(json.dumps({"exit": code, "stdout": base64.b64encode(out).decode(),
                                         "stderr": base64.b64encode(err).decode()}).encode() + b"\n")
            except OSError:
                pass   # the caller gave up; the call is on record all the same

    def _run(self, twin: Path, twin_env: dict[str, str], args: list[str], data: bytes, call: dict) -> tuple[int, bytes, bytes]:
        # The twin's environment is the harness's own and the scenario's settings. Nothing the caller chose.
        env = {"PATH": os.environ.get("PATH", "/usr/local/bin:/usr/bin:/bin"), "LANG": "C.UTF-8", **twin_env}
        try:
            proc = subprocess.Popen([str(twin), *args], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                    stderr=subprocess.PIPE, env=env, cwd=self._work, start_new_session=True)
        except OSError as exc:
            code, out, err = 70, b"", str(exc).encode()
        else:
            with self._lock:
                self._running.add(proc)
            try:
                out, err = proc.communicate(data, timeout=TWIN_LIMIT_S)
                code = proc.returncode
            except subprocess.TimeoutExpired:
                procs.kill_tree(proc)
                code, out, err = 70, b"", b"the twin ran past its time limit"
            with self._lock:
                self._running.discard(proc)
                if call["step"] != self._step:
                    return 70, b"", b""   # ended with its step: the call stays unfinished
        with self._lock:
            call.update(exit=code, crashed=code == 70)
        return code, out, err
```

A twin killed by `end_step` returns from `communicate` with a negative status; the `step` comparison is what keeps that call unfinished, so do not reorder those lines.

- [ ] **Step 4: Start the program through the launcher**

In `harness/src/airlock_harness/runner.py`: remove `import resource` and the function `_limit_output`; change the package import to `from . import compare, procs, recorder, sealed`; and replace `run_scenario`, `_run` and `_step` with:

```python
def run_scenario(scenario: Scenario, holdouts: Holdouts, build: Path, scratch: Path, *, seal: bool = False) -> Outcome:
    """Never raises: a fault in the harness or a twin is an "error" outcome. With seal, the program runs under a
    Landlock rule set: it can read the built folder and write its working folder, and nothing else of ours."""
    try:
        return _run(scenario, holdouts, Path(build).resolve(), Path(scratch).resolve(), seal)
    except Exception as exc:
        return Outcome("error", None, f"harness: {type(exc).__name__}: {exc}")


def _run(scenario: Scenario, holdouts: Holdouts, build: Path, scratch: Path, seal: bool) -> Outcome:
    manifest, root = holdouts.manifest, holdouts.root.resolve()
    twins_dir = scratch / "twins"
    (scratch / "work").mkdir(parents=True)
    with recorder.Broker(scratch / "work") as broker:
        for name, rel in manifest.twins.items():
            broker.install(twins_dir, name, root / rel, scenario.twin_env.get(name, {}))
        for index, step in enumerate(scenario.steps, start=1):
            before = {name: len(broker.calls(name)) for name in manifest.twins}
            reason = _step(step, index, manifest, holdouts.fixtures, build, scratch, broker, seal)
            for name in manifest.twins:
                for call in broker.calls(name)[before[name]:]:
                    if call["exit"] is not None and call["crashed"]:
                        return Outcome("error", index, f"twin {name} failed")
                    # An unfinished call is the twin's fault only if the step ran out of time waiting;
                    # a program that gives up on a slow twin and carries on has made its own choice.
                    if call["exit"] is None and reason == "timed out":
                        return Outcome("error", index, f"twin {name} did not finish")
            if reason == SEAL_FAILED:
                raise sealed.Unsealable(0, "the program under test could not be sealed")
            if reason is not None:
                return Outcome("fail", index, reason)
    return Outcome("pass")
```

Add the constant `SEAL_FAILED = "the seal could not be applied"` below `OUTPUT_LIMIT`.

```python
def _step(
    step: Step, index: int, manifest: Manifest, fixtures: dict[str, bytes], build: Path, scratch: Path,
    broker: recorder.Broker, seal: bool,
) -> str | None:
    work, twins_dir = scratch / "work", scratch / "twins"
    entry = build / manifest.entry_points[step.run]
    if not entry.is_file() or not os.access(entry, os.X_OK):
        return f"entry point {step.run} is missing or not executable"
    for name, fixture in step.files.items():
        with _create(work, name) as dest:
            dest.write(fixtures[fixture])

    def fill(text: str) -> str:
        text = text.replace("{work}", str(work))
        for name in manifest.twins:
            text = text.replace("{twin:%s}" % name, str(twins_dir / name))
        return text

    env = {"PATH": os.environ.get("PATH", "/usr/local/bin:/usr/bin:/bin"), "HOME": str(work), "LANG": "C.UTF-8",
           "TMPDIR": str(work)}
    env.update({key: fill(value) for key, value in step.env.items()})
    before = {name: len(broker.calls(name)) for name in manifest.twins}
    # The launcher reports on this pipe if it could not seal itself or start the program; a program that
    # starts never sees it.
    status_read, status_write = os.pipe()
    twins_read = [twins_dir] if twins_dir.is_dir() else []
    argv = sealed.command([str(entry), *map(fill, step.args)], read=[build, *twins_read], write=[work], seal=seal,
                          fsize=2 * OUTPUT_LIMIT, status_fd=status_write)
    with _create(scratch, f"stdout-{index}") as out, _create(scratch, f"stderr-{index}") as err:
        try:
            proc = subprocess.Popen(argv, cwd=work, env=env, stdin=subprocess.PIPE, stdout=out, stderr=err,
                                    start_new_session=True, pass_fds=[status_write])
        except OSError:
            os.close(status_read)
            os.close(status_write)
            return f"entry point {step.run} could not be started"
        os.close(status_write)
        try:
            proc.communicate(step.stdin.encode(), timeout=step.timeout)
            timed_out = False
        except subprocess.TimeoutExpired:
            timed_out = True
        finally:
            # Kill the whole group, so children the program left behind go too; then any twin still running.
            procs.kill_tree(proc)
            broker.end_step()
        with os.fdopen(status_read, "rb") as status:
            os.set_blocking(status.fileno(), False)   # a child the program left may still hold the other end
            failed = status.read(1) or b""
        if failed == b"s":
            return SEAL_FAILED
        if failed == b"x":
            return f"entry point {step.run} could not be started"
        if max(os.fstat(out.fileno()).st_size, os.fstat(err.fileno()).st_size) > OUTPUT_LIMIT:
            return "output too large"
        if timed_out:
            return "timed out"
        out.seek(0)
        err.seek(0)
        stdout, stderr = out.read(), err.read()
    if step.save_stdout is not None:
        with _create(work, step.save_stdout) as saved:
            saved.write(stdout)

    expect = step.expect
    if expect.exit is not None and proc.returncode != expect.exit:
        return f"exit status {proc.returncode}, expected {expect.exit}"
    for label, match, actual in (("stdout", expect.stdout, stdout), ("stderr", expect.stderr, stderr)):
        if match is not None and (why := compare.matches(match, actual, fixtures)):
            return f"{label}: {why}"
    for name, match in expect.files.items():
        got = _read(work, name)
        if isinstance(got, str):
            return f"file {name}: {got}"
        if why := compare.matches(match, got, fixtures):
            return f"file {name}: {why}"
    for name, expected in expect.twin_calls.items():
        if why := _calls_differ(expected, broker.calls(name)[before[name]:]):
            return f"twin {name}: {why}"
    return None
```

The launcher's status descriptor is not inheritable, so the program never holds it; the non-blocking read is a second guard, and a read that finds nothing means the program started.

- [ ] **Step 5: Pass the seal down from the command line**

`harness/src/airlock_harness/scorecard.py`: add `sealed` to the package import and change `run_suite`'s signature and its first lines and its call to the runner:

```python
def run_suite(holdouts: Holdouts, build: Path, *, build_label: str, seed: int, seal: bool | None = None) -> Scorecard:
    """seal: None seals the program under test when the kernel can; True insists, and raises Unsealable when it cannot."""
    if seal and not sealed.available():
        raise sealed.Unsealable(0, "cannot seal the program under test: Landlock is not available")
    seal = sealed.available() if seal is None else seal
    started = datetime.now(timezone.utc)
```

```python
            outcome = runner.run_scenario(scenario, holdouts, build, Path(tmp) / f"{number:05d}", seal=seal)
```

`harness/src/airlock_harness/mutants.py`: `check` becomes `def check(holdouts: Holdouts, good: Path, seed: int, *, seal: bool | None = None) -> dict:` and both of its `run_suite(...)` calls gain `seal=seal`.

`harness/src/airlock_harness/cli.py`: add to the `run` and `mutants` parsers

```python
    run.add_argument("--seal", action="store_true", help="refuse to run if the program under test cannot be sealed")
```

```python
    check.add_argument("--seal", action="store_true", help="refuse to run if the builds cannot be sealed")
```

and pass it on: `scorecard.run_suite(holdouts, args.build, build_label=args.build_label, seed=args.seed, seal=True if args.seal else None)` and `mutants.check(holdouts, args.good, args.seed, seal=True if args.seal else None)`. The existing `except Exception` at the foot of `main` already turns `Unsealable` into one line on standard error and exit status 2.

- [ ] **Step 6: Run the unit tests**

Run: `uv run pytest harness -q`
Expected: PASS. Three existing tests need a look, and none needs production code bent to it:
- `test_endless_output_is_stopped` patches the output limit; it must patch `runner.OUTPUT_LIMIT` (the launcher is given twice that as `--fsize`).
- `test_a_twin_call_the_program_gave_up_on_is_not_an_error` and the one after it kill the stand-in; the broker still records the call as started, which is what they assert.
- Any test that read `scratch / "twins" / ".names.calls.jsonl"` directly must ask the outcome instead; there is no log file any more.

- [ ] **Step 7: Rebuild the image and run the sandbox tests**

```bash
export AIRLOCK_IMAGE=airlock-base:seal
uv run airlock-sandbox build-image
uv run pytest -m sandbox images/tests/test_sandbox_seal.py images/tests/test_sandbox_validate.py -q && openshell sandbox list
```

Expected: PASS, including piece 2's toy test with its broken builds (the toy's twin is reached through the broker); `No sandboxes found.` If the toy's scenarios come back `error` with "twin rates failed", the stand-in could not start: run `airlock-harness run` by hand in a validator sandbox and read `stderr-1` in the scratch folder; the usual cause is the base interpreter's path not being under a folder in `sealed.SYSTEM`.

- [ ] **Step 8: The contract**

In `docs/interfaces.md`:

Replace the section "What the harness does not defend against" with:

```markdown
## How the program under test is run

Wherever the kernel has Landlock (every airlock sandbox does), the harness starts the program under test sealed. It can read and run the system folders and the built folder, read its twins' stand-ins, and write its own working folder. Everything else is refused by the kernel with "permission denied": the hidden tests, the expected outputs, the scorecard, the harness's own folder, `/tmp`. Whatever the program starts is sealed with it. `airlock-harness run --seal` (which the sandbox launcher always passes) exits 2 rather than run a program it cannot seal; without the flag, on a kernel with no Landlock such as a Mac's, the program runs unsealed.

Twins are not sealed. The stand-in handed to the program is a client: the harness itself records the call and runs the twin, with its own environment and the scenario's `twin_env`. The program's environment does not reach a twin.

What a sealed program can still do:

- Leave a process running after its step. A sandbox refuses a signal to a process group, so the harness kills only the program it started. Anything that program started lives, sealed, until the sandbox is deleted.
- Use up the sandbox's memory, disk or process table. The run then ends as a fault, never as a pass.
```

If `sealed.SIGNALS_SCOPED` is `False`, add a third bullet: "Kill the harness. The test stage then leaves no scorecard, which stops the run as a fault in the tests."

In "A scenario", change the environment bullet to: "The entry point's environment is `PATH`, `HOME` and `TMPDIR` (both the working folder), `LANG=C.UTF-8`, plus the step's `env`." In "Twins", change the first paragraph's second sentence to: "The program under test is handed a stand-in that passes each call to the harness, which records it and runs the twin: same arguments, same standard input, and the twin's output and exit status come back unchanged." In "Commands", add `[--seal]` to the `run` and `mutants` lines.

- [ ] **Step 9: Commit**

```bash
uv run python tools/check_generic.py
git add harness images/tests/test_sandbox_seal.py docs/interfaces.md
git commit -m "Harness: the program under test runs sealed, and its twins run in a broker

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 9: The harness is hidden from the worker

**Files:**
- Modify: `images/policies/worker.yaml`, `docs/openshell-notes.md`
- Test: `images/tests/test_policies.py` (new), `images/tests/test_sandbox_session.py`

**Interfaces:**
- Produces: a worker sandbox in which `/opt/airlock` cannot be listed or read and `python3` still runs. `validator.yaml` is unchanged.

- [ ] **Step 1: Write the failing tests**

`images/tests/test_policies.py`:

```python
import re

from airlock_sandbox import paths


def read_only(name: str) -> list[str]:
    text = (paths.POLICIES / name).read_text()
    return [each.strip() for each in re.search(r"read_only: \[(.*)\]", text).group(1).split(",")]


def test_the_worker_may_read_python_and_not_the_harness():
    listed = read_only("worker.yaml")
    assert "/opt/python" in listed and "/opt" not in listed and not any(each.startswith("/opt/airlock") for each in listed)


def test_the_validator_still_reads_the_harness():
    assert "/opt" in read_only("validator.yaml")
```

Append to `images/tests/test_sandbox_session.py`:

```python
def test_a_worker_cannot_see_the_harness_and_python_still_runs(project):
    repo, spec = project
    with session.open_worker(repo=repo, spec=spec) as sb:
        ran = sb.run(["sh", "-c",
                      "ls /opt/airlock >/dev/null 2>&1; echo list=$?; "
                      "cat /opt/airlock/src/harness/pyproject.toml >/dev/null 2>&1; echo read=$?; "
                      "cat /opt/airlock/venv/bin/airlock-harness >/dev/null 2>&1; echo venv=$?; "
                      "airlock-harness --version >/dev/null 2>&1; echo run=$?; "
                      "python3 -c 'import json, sqlite3, ssl; print(\"python ok\")'; git --version | cut -c1-11"])
    lines = ran.stdout.decode().split("\n")
    assert lines[:4] != ["list=0", "read=0", "venv=0", "run=0"]
    assert all(not line.endswith("=0") for line in lines[:4]), lines
    assert lines[4:6] == ["python ok", "git version"]
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest images/tests/test_policies.py -q`
Expected: FAIL on the worker test: `/opt` is listed.

- [ ] **Step 3: Change the policy**

`images/policies/worker.yaml`, whole:

```yaml
# Worker sandbox: no network of its own. The one path out, to the model API, comes with the
# provider the launcher attaches (images/providers/airlock-model.json), which also keeps the
# token outside the sandbox. A rule for the same host here would conflict with the provider's.
# /opt/python and not /opt: Python must run, and the harness under /opt/airlock must not be readable.
version: 1
filesystem_policy:
  include_workdir: true
  read_only: [/usr, /lib, /etc, /bin, /sbin, /opt/python, /proc, /dev/urandom]
  read_write: [/tmp, /dev/null]
landlock:
  compatibility: hard_requirement
```

- [ ] **Step 4: Run the tests**

```bash
uv run pytest images -q
export AIRLOCK_IMAGE=airlock-base:seal
uv run pytest -m sandbox images/tests/test_sandbox_session.py -q && openshell sandbox list
```

Expected: PASS both; `No sandboxes found.`

- [ ] **Step 5: The notes**

In `docs/openshell-notes.md`, section "User and writable folders", add at its end:

```markdown
Under `images/policies/worker.yaml` the read-only list names `/opt/python` and not `/opt`. In a worker sandbox `/opt/airlock` (the harness source and its virtualenv) can then be neither listed nor read, and `airlock-harness` does not run; `python3`, which lives under `/opt/python`, does. With `/opt` taken off the list altogether Python stops working.
```

- [ ] **Step 6: Commit**

```bash
uv run python tools/check_generic.py
git add images docs/openshell-notes.md
git commit -m "Worker policy: Python is readable, the harness is not

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 10: One file in, one file out; a commit as a bundle

Teammate B, worktree `airlock-wt/p4-transport`, branch `track/transport` (cut from `piece4-hardening` after Task 6). For every sandbox step in Tasks 10 to 14, `export AIRLOCK_IMAGE=airlock-base:dev` is fine: this track does not rebuild the image.

The building blocks of area 3: move a single file between the host and a sandbox without unpacking anything on the host, and make a single file that holds one commit.

**Files:**
- Modify: `images/src/airlock_sandbox/transfer.py`, `engine/src/airlock_engine/gitio.py`
- Test: `images/tests/test_transfer_archives.py`, `images/tests/test_sandbox_transfer.py`, `engine/tests/test_gitio.py`

**Interfaces:**
- Produces:
  - `transfer.push_file(name: str, local: Path, dest: str) -> None`: the file appears at `dest` in the sandbox, byte for byte.
  - `transfer.pull_file(name: str, remote: str, local: Path) -> None`: one regular file from under `/sandbox` arrives at `local`. `SandboxError` if what came back is not exactly one regular file. Nothing is unpacked.
  - `gitio.bundle(clone: Path, commit: str, branch: str, dest: Path) -> None`: one file holding `commit` and its history as branch `branch`. It moves `refs/heads/<branch>` in the clone to `commit`.

- [ ] **Step 1: Write the failing tests**

Append to `images/tests/test_transfer_archives.py` (it tests `transfer` against a faked `openshell`; follow its existing way of faking `exec`, `upload` and `download`; the tests below fake them directly):

```python
def test_pull_file_takes_exactly_one_regular_file_and_unpacks_nothing(tmp_path, monkeypatch):
    import tarfile
    from airlock_sandbox import transfer
    archive = tmp_path / "made.tar"
    (tmp_path / "inside.txt").write_text("x")
    with tarfile.open(archive, "w") as tar:
        tar.add(tmp_path / "inside.txt", arcname="inside.txt")

    def one_file(name, remote, local):
        local.write_bytes(archive.read_bytes())

    monkeypatch.setattr(transfer.openshell, "download", one_file)
    transfer.pull_file("sb", "/sandbox/.airlock-out/built.tar", tmp_path / "got" / "built.tar")
    assert (tmp_path / "got" / "built.tar").read_bytes() == archive.read_bytes()
    assert sorted(p.name for p in (tmp_path / "got").iterdir()) == ["built.tar"]     # still an archive


@pytest.mark.parametrize("made", ["folder", "link", "nothing", "two"])
def test_pull_file_refuses_anything_that_is_not_one_regular_file(tmp_path, monkeypatch, made):
    from airlock_sandbox import transfer
    from airlock_sandbox.openshell import SandboxError

    def odd(name, remote, local):
        if made == "folder":
            (local / "sub").mkdir(parents=True)
            (local / "a").write_text("1")
            (local / "sub" / "b").write_text("2")
        elif made == "link":
            local.symlink_to("/etc/hostname")
        elif made == "two":
            local.mkdir()
            (local / "a").write_text("1")
            (local / "b").write_text("2")

    monkeypatch.setattr(transfer.openshell, "download", odd)
    with pytest.raises(SandboxError, match="one file"):
        transfer.pull_file("sb", "/sandbox/x", tmp_path / "got")
    assert not (tmp_path / "got").exists()
```

(Add `import pytest` to that file if it is not there.)

Append to `images/tests/test_sandbox_transfer.py`:

```python
def test_a_single_file_goes_in_and_comes_out_byte_for_byte(tmp_path):
    data = bytes(range(256)) * 4096                      # about a megabyte
    (tmp_path / "in.bin").write_bytes(data)
    with openshell.sandbox("airlock-rt", image=paths.IMAGE, policy=paths.POLICIES / "validator.yaml") as sb:
        transfer.push_file(sb, tmp_path / "in.bin", "/tmp/deep/er/in.bin")
        seen = openshell.exec(sb, ["sh", "-c", "wc -c < /tmp/deep/er/in.bin; ls /tmp/deep/er; "
                                               "mkdir -p /sandbox/.airlock-out && cp /tmp/deep/er/in.bin /sandbox/.airlock-out/o"])
        transfer.pull_file(sb, "/sandbox/.airlock-out/o", tmp_path / "out.bin")
    assert seen.stdout.split() == [str(len(data)).encode(), b"in.bin"]
    assert (tmp_path / "out.bin").read_bytes() == data
```

Append to `engine/tests/test_gitio.py`:

```python
def test_a_bundle_is_one_file_that_clones_to_the_commit_on_the_named_branch(clone, tmp_path):
    tip = gitio.rev(clone, "main")
    gitio.bundle(clone, tip, "airlock-build", tmp_path / "c.bundle")
    assert (tmp_path / "c.bundle").is_file() and gitio.rev(clone, "airlock-build") == tip
    git(tmp_path, "clone", "-q", "-b", "airlock-build", str(tmp_path / "c.bundle"), str(tmp_path / "got"))
    assert git(tmp_path / "got", "rev-parse", "HEAD") == tip and (tmp_path / "got" / "spec" / "SPEC.md").is_file()
    assert git(tmp_path / "got", "branch", "--show-current") == "airlock-build"


def test_a_bundle_holds_only_its_own_commits_history(clone, tmp_path):
    # Another run's branch in the host's clone, with a file of its own: it must not travel with this one.
    other = work(clone, tmp_path, "other")
    (other / "earlier.txt").write_text("an earlier run's answer\n")
    git(other, "add", "earlier.txt")
    git(other, "commit", "-q", "-m", "earlier")
    gitio.set_branch(clone, "ticket/T-001-1", gitio.fetch_head(clone, other))
    earlier = git(other, "rev-parse", "HEAD:earlier.txt")
    gitio.bundle(clone, gitio.rev(clone, "main"), "ticket/T-001-2", tmp_path / "c.bundle")
    git(tmp_path, "clone", "-q", "-b", "ticket/T-001-2", str(tmp_path / "c.bundle"), str(tmp_path / "got"))
    assert earlier not in objects(tmp_path / "got")


def test_a_bundle_of_something_that_is_not_a_commit_is_an_error(clone, tmp_path):
    with pytest.raises(gitio.GitError):
        gitio.bundle(clone, "0" * 40, "airlock-build", tmp_path / "c.bundle")
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest images/tests/test_transfer_archives.py engine/tests/test_gitio.py -q`
Expected: FAIL, `module 'airlock_sandbox.transfer' has no attribute 'pull_file'` and `module 'airlock_engine.gitio' has no attribute 'bundle'`.

- [ ] **Step 3: Write the two transfer functions**

In `images/src/airlock_sandbox/transfer.py`, add `import shutil` and `from pathlib import PurePosixPath` (beside the existing `Path` import), the constant, and the two functions:

```python
MOVE = 'mv "$(find "$1" -type f | head -n 1)" "$2" && rm -rf "$1"'


def push_file(name: str, local: Path, dest: str) -> None:
    """One file appears at dest inside the sandbox, byte for byte."""
    stage = f"/tmp/airlock-in-{uuid.uuid4().hex[:8]}"
    _must(openshell.exec(name, ["mkdir", "-p", stage, str(PurePosixPath(dest).parent)]), f"creating a place for {dest}")
    # Upload to a path that does not exist yet: the file lands either at it or inside it.
    openshell.upload(name, local, f"{stage}/in")
    _must(openshell.exec(name, ["sh", "-c", MOVE, "sh", stage, dest]), f"placing {dest}")


def pull_file(name: str, remote: str, local: Path) -> None:
    """One regular file from under /sandbox arrives at local, byte for byte. Nothing is unpacked on the host:
    whatever the file holds is for a sandbox to open. What comes back is checked to be exactly one regular file,
    since code in the sandbox may have put something else at that path."""
    with tempfile.TemporaryDirectory() as tmp:
        landed = Path(tmp) / "dl"
        openshell.download(name, remote, landed)
        found = [landed] if landed.is_file() and not landed.is_symlink() else []
        if landed.is_dir() and not landed.is_symlink():
            inside = list(landed.rglob("*"))
            found = inside if len(inside) == 1 and inside[0].is_file() and not inside[0].is_symlink() else []
        if len(found) != 1:
            raise SandboxError(f"expected one file from {remote}, and that is not what came back")
        local.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(found[0], local)
```

- [ ] **Step 4: Write `gitio.bundle`**

In `engine/src/airlock_engine/gitio.py`, after `is_ancestor`:

```python
def bundle(clone: Path, commit: str, branch: str, dest: Path) -> None:
    """One file holding a commit and its history, as the branch `branch`. It is how a commit travels to a
    sandbox: the host never writes the commit's files out, so nothing in them (a link, two names that differ
    only in case, an attributes file) is ever acted on here.

    A bundle must name a branch to be cloned from, so refs/heads/<branch> in the clone is moved to the commit.
    It holds only what that commit can reach: another run's branch does not travel with it."""
    git("update-ref", f"refs/heads/{branch}", rev(clone, commit), cwd=clone)
    dest.parent.mkdir(parents=True, exist_ok=True)
    git("bundle", "create", "--quiet", str(dest), f"refs/heads/{branch}", cwd=clone)
```

- [ ] **Step 5: Run the tests**

```bash
uv run pytest images engine/tests/test_gitio.py -q
uv run pytest -m sandbox images/tests/test_sandbox_transfer.py -q && openshell sandbox list
```

Expected: PASS both; `No sandboxes found.` If `git bundle create --quiet` is refused by the host's git, drop `--quiet`; `git()` captures the output either way.

- [ ] **Step 6: Commit**

```bash
uv run python tools/check_generic.py
git add images engine
git commit -m "Single files to and from a sandbox, and a commit as a bundle

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 11: The worker's repo is cloned inside its sandbox, from a bundle

Today the host checks the ticket branch out into a folder and uploads the folder. From here the host makes a bundle and the sandbox clones it. The host's working copy, and `gitio.checkout`, go.

**Files:**
- Modify: `images/src/airlock_sandbox/session.py` (`open_worker`), `engine/src/airlock_engine/sandboxes.py` (`Real.open_worker`), `engine/src/airlock_engine/stages/implement.py` (`_open`), `engine/src/airlock_engine/gitio.py` (`checkout` removed)
- Modify: `engine/tests/engine_helpers.py` (`FakeSandboxes.open_worker`), `engine/tests/test_gitio.py` (`work`), `docs/interfaces.md`
- Test: `images/tests/test_session.py`, `images/tests/test_sandbox_session.py`, `engine/tests/test_stages_worker.py`

**Interfaces:**
- Consumes: `transfer.push_file`, `gitio.bundle` (Task 10); `implement._open(ctx, folder, prepared)` (Task 4).
- Produces:
  - `session.open_worker(*, spec: Path, repo: Path | None = None, bundle: Path | None = None, branch: str | None = None, identity: tuple[str, str] | None = None, credential=None, image=paths.IMAGE, on_start=None, stale_after=STALE_AFTER_S) -> WorkerSession`. Exactly one of `repo` (a folder, uploaded as it is; for `airlock-sandbox worker`) and `bundle` (cloned in the sandbox on `branch`, with `identity` as the commit name and email).
  - `sandboxes.Real.open_worker(*, bundle: Path, branch: str, identity: tuple[str, str], spec: Path, credential, on_start)`.
  - `gitio.checkout` no longer exists. `gitio.export` is used only for the base branch's spec folder.
  - A spec folder that cannot be exported is `Fault("misconfigured", …)`.

- [ ] **Step 1: Change the fakes and write the failing tests**

In `engine/tests/engine_helpers.py`, replace `FakeSandboxes.open_worker` with:

```python
    def open_worker(self, *, bundle, branch, identity, spec, credential, on_start):
        if self.fail_open:
            raise SandboxError("openshell sandbox create failed: no capacity")
        name = f"airlock-worker-{len(self.opened)}"
        on_start(name)
        # What the real sandbox does inside itself: clone the bundle, drop the remote, set the identity.
        repo = self.tmp / name
        self.tmp.mkdir(parents=True, exist_ok=True)
        subprocess.run(["git", "clone", "-q", "-b", branch, str(bundle), str(repo)], check=True, capture_output=True)
        for args in (["remote", "remove", "origin"], ["config", "user.name", identity[0]],
                     ["config", "user.email", identity[1]]):
            _git(repo, *args)
        self.opened.append({"name": name, "spec": sorted(p.name for p in spec.iterdir()), "credential": credential,
                            "files": sorted(p.name for p in repo.iterdir()), "branch": branch})
        self.alive.add(name)
        return FakeSession(self, name, repo)
```

In `engine/tests/test_gitio.py`, the helper `work` no longer has `gitio.checkout` to call; give it the same commands:

```python
def work(clone, tmp_path, name="work", branch="main"):
    """A working copy on the branch, as a worker's sandbox makes one: one branch, no remote, an identity."""
    copy = tmp_path / name
    gitio.git("clone", "--quiet", "--no-local", "--single-branch", "--branch", branch, str(clone), str(copy))
    gitio.git("remote", "remove", "origin", cwd=copy)
    gitio.git("config", "user.name", "airlock worker", cwd=copy)
    gitio.git("config", "user.email", "worker@example.invalid", cwd=copy)
    return copy
```

and delete the two tests of `checkout` itself (`test_a_checkout_has_the_identity_set_and_no_remote`, `test_a_checkout_holds_only_its_own_branchs_objects`); Task 10's bundle tests cover what they proved.

In `engine/tests/test_stages_worker.py`, replace `test_the_first_round_starts_a_worker_on_the_tickets_branch` with:

```python
def test_the_first_round_starts_a_worker_from_a_bundle_of_the_tickets_branch(ctx, box):
    box.rounds.append(commits("thing.py"))
    signal, output = drive(ctx, "implement", 1, **IMPLEMENT)
    assert signal == "done"
    (opened,) = box.opened
    assert opened["spec"] == ["SPEC.md"] and ".git" in opened["files"] and opened["credential"] is None
    assert opened["branch"] == "ticket/T-001-1"
    work = box.tmp / "airlock-worker-0"
    assert git(work, "branch", "--show-current") == "ticket/T-001-1" and git(work, "remote") == ""
    assert git(work, "config", "user.email") == "worker@example.invalid"
    stage = ctx.folder / "stage-5"
    # On the host: one bundle file and the owner's spec. No working copy of the branch.
    assert sorted(p.name for p in stage.iterdir()) == ["spec", "stderr.txt", "summary.md", "work.bundle"]
    assert (stage / "work.bundle").is_file()
    command = box.commands[0]
    assert command[:2] == ["claude", "-p"] and "Write the thing described" in command[2] and "--resume" not in command
    assert command[command.index("--model") + 1] == "test-model" and command[command.index("--max-turns") + 1] == "5"
    assert box.timeouts == [30 * 60]


def test_a_link_out_of_the_repo_in_the_base_branchs_spec_folder_is_misconfigured_not_a_traceback(ctx, box, project, tmp_path):
    seed = tmp_path / "again"
    git(tmp_path, "clone", "-q", str(project / "origin.git"), str(seed))
    (seed / "spec" / "outside").symlink_to("/etc/hostname")
    for args in (["config", "user.email", "seed@example.invalid"], ["config", "user.name", "seed"],
                 ["add", "-A"], ["commit", "-q", "-m", "a link in the spec"], ["push", "-q", "origin", "main"]):
        git(seed, *args)
    drive(ctx, "prepare")                       # the clone again, with the new base commit
    with pytest.raises(Fault) as caught:
        drive(ctx, "implement", 1, **IMPLEMENT)
    assert caught.value.kind == "misconfigured" and "spec" in caught.value.detail and box.opened == []


def test_a_spec_folder_the_base_branch_does_not_have_is_misconfigured(ctx, box, project):
    ctx.lane = ctx.lane.model_copy(update={"spec": "no-such-folder"})
    with pytest.raises(Fault) as caught:
        drive(ctx, "implement", 1, **IMPLEMENT)
    assert caught.value.kind == "misconfigured" and box.opened == []
```

In `images/tests/test_session.py`, add a `push_file` to the fake in `test_launcher.py` (`def push_file(self, name, local, dest): self.log.append(("file", dest))`), add `"push_file"` to the names the `fake` fixture patches on `launcher.transfer`, and append:

```python
def test_a_bundle_is_cloned_inside_the_sandbox_and_nothing_is_unpacked_from_the_host(fake, tmp_path):
    sb = session.open_worker(bundle=tmp_path / "work.bundle", branch="ticket/T-001-1",
                             identity=("airlock worker", "w@example.invalid"), spec=tmp_path / "spec")
    moved = [e for e in fake.log if e[0] in ("file", "push")]
    assert moved == [("file", session.BUNDLE), ("push", "/sandbox/spec")]
    (cloned,) = [text for kind, text in (e for e in fake.log if e[0] == "exec") if "git clone" in text]
    assert "ticket/T-001-1" in cloned and "airlock worker" in cloned and "w@example.invalid" in cloned
    sb.close()


@pytest.mark.parametrize("given", [{}, {"repo": "r", "bundle": "b", "branch": "x", "identity": ("n", "e")},
                                   {"bundle": "b"}, {"bundle": "b", "branch": "x"}])
def test_a_worker_needs_a_folder_or_a_whole_bundle_and_not_both(fake, tmp_path, given):
    with pytest.raises(ValueError):
        session.open_worker(spec=tmp_path / "spec", **{key: (tmp_path / value if key in ("repo", "bundle") else value)
                                                       for key, value in given.items()})
    assert fake.alive == set() and not any(e[0] == "create" for e in fake.log)


def test_a_clone_that_fails_in_the_sandbox_deletes_it(fake, tmp_path):
    fake.codes["git clone"] = 128
    with pytest.raises(SandboxError, match="could not be cloned"):
        session.open_worker(bundle=tmp_path / "b", branch="x", identity=("n", "e"), spec=tmp_path / "spec")
    assert fake.alive == set()
```

Append to `images/tests/test_sandbox_session.py`:

```python
def test_a_worker_gets_its_repo_by_cloning_a_bundle_in_the_sandbox(project, tmp_path):
    repo, spec = project
    subprocess.run(["git", "-C", str(repo), "branch", "ticket/T-9"], check=True)
    subprocess.run(["git", "-C", str(repo), "bundle", "create", "-q", str(tmp_path / "w.bundle"), "refs/heads/ticket/T-9"], check=True)
    with session.open_worker(bundle=tmp_path / "w.bundle", branch="ticket/T-9", identity=("a worker", "w@example.invalid"),
                             spec=spec) as sb:
        ran = sb.run(["sh", "-c", "git branch --show-current; git remote; git config user.email; git log --format=%s; "
                                  "echo x > f && git add f && git commit -q -m more && git log --format=%an -1; ls /tmp/*.bundle 2>/dev/null | wc -l"])
        assert sb.pull_git(tmp_path / "got") is None
    assert ran.stdout.decode().split("\n")[:5] == ["ticket/T-9", "w@example.invalid", "start", "a worker", "0"]
    assert (tmp_path / "got" / ".git").is_dir()
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_stages_worker.py images/tests/test_session.py -q`
Expected: FAIL: `open_worker() got an unexpected keyword argument 'repo'` from the changed fake, and `unexpected keyword argument 'bundle'` from the real session.

- [ ] **Step 3: The session clones a bundle**

In `images/src/airlock_sandbox/session.py` add the constants

```python
BUNDLE = "/tmp/airlock-repo.bundle"
# $1 the bundle, $2 its branch, $3 and $4 the name and email the worker commits with. The clone keeps no remote.
CLONE = ('git clone -q -b "$2" "$1" /sandbox/repo && rm -f "$1" && cd /sandbox/repo && git remote remove origin '
         '&& git config user.name "$3" && git config user.email "$4"')
```

and replace `open_worker` with:

```python
def open_worker(*, spec: Path, repo: Path | None = None, bundle: Path | None = None, branch: str | None = None,
                identity: tuple[str, str] | None = None, credential: Credential | None = None,
                image: str = paths.IMAGE, on_start: Callable[[str], None] | None = None,
                stale_after: int = STALE_AFTER_S) -> WorkerSession:
    """Start a worker sandbox holding one repo and its spec. The caller must close it, and must call beat()
    at least every stale_after seconds while a command runs, or the supervisor in the sandbox ends the command.

    The repo is either a folder on the host, uploaded as it is, or a git bundle, cloned inside the sandbox on
    `branch` with `identity` (a name and an email) to commit as. A bundle is how the engine hands over a branch:
    nothing a worker committed is then ever written out on the host."""
    if (repo is None) == (bundle is None) or (bundle is not None and (branch is None or identity is None)):
        raise ValueError("give a repo folder, or a bundle with its branch and identity")
    secret = credential.secret if credential is not None else ""
    providers: list[str] = []
    if credential is not None:
        # The provider holds the secret; the sandbox gets a placeholder. Without one there is no way out at all.
        provider, profile, env = paths.CREDENTIALS[credential.kind]
        openshell.provider(provider, profile=profile, credential={env: credential.secret})
        providers = [provider]
    stack = ExitStack()
    try:
        # on_start hears the name before the sandbox exists: a kill during the boot leaves a name on record.
        name = stack.enter_context(openshell.sandbox("airlock-worker", image=image,
                                                     policy=paths.POLICIES / "worker.yaml", providers=providers,
                                                     on_name=on_start))
        started = openshell.exec(name, ["sh", "-c", SUPERVISE, "sh", BEAT, str(stale_after), WATCH], timeout=60)
        if started.returncode != 0:
            raise SandboxError(f"the supervisor could not be started in sandbox {name}")
        if bundle is not None:
            transfer.push_file(name, bundle, BUNDLE)
            cloned = openshell.exec(name, ["sh", "-c", CLONE, "sh", BUNDLE, branch, *identity], timeout=300)
            if cloned.returncode != 0:
                raise SandboxError(f"the repo could not be cloned in sandbox {name}: "
                                   f"{cloned.stderr.decode(errors='replace').strip()[-300:]}")
        else:
            transfer.push_dir(name, repo, "/sandbox/repo")
        transfer.push_dir(name, spec, "/sandbox/spec")
    except BaseException as exc:
        try:
            stack.__exit__(*sys.exc_info())
        except SandboxError as closing:
            raise guard.without(closing, secret) from None
        if isinstance(exc, SandboxError):
            raise guard.without(exc, secret) from None
        raise
    return WorkerSession(name, stack, secret)
```

`launcher.worker` already calls `session.open_worker(repo=repo, spec=spec, credential=credential, image=image)` by keyword and needs no change.

- [ ] **Step 4: The engine hands over a bundle**

`engine/src/airlock_engine/sandboxes.py`, the new `Real.open_worker`:

```python
    def open_worker(self, *, bundle: Path, branch: str, identity: tuple[str, str], spec: Path,
                    credential: lanes.Credential | None, on_start: Callable[[str], None]) -> session.WorkerSession:
        held = None
        if credential is not None:
            try:
                secret = credential.file.read_text().strip()
            except (OSError, ValueError):
                raise Fault("misconfigured", f"the credential file cannot be read: {credential.file}") from None
            if not secret:
                raise Fault("misconfigured", f"the credential file is empty: {credential.file}")
            # The value goes to the session and nowhere else; the session hands it to a provider, not the sandbox.
            held = session.Credential(credential.kind, secret)
        return session.open_worker(bundle=bundle, branch=branch, identity=identity, spec=spec, credential=held,
                                   on_start=on_start)
```

`engine/src/airlock_engine/stages/implement.py`, the new `_open`:

```python
def _open(ctx: Context, folder: Path, prepared: dict) -> None:
    """Start a fresh worker: the branch as it was last pushed, and the spec as it is on the base branch.

    The branch travels as a bundle and is cloned inside the sandbox; the host keeps no working copy of it.
    The spec folder is the project owner's, from the base branch, and is the one thing still written out here."""
    ctx.drop_session()
    clone = Path(prepared["clone"])
    try:
        gitio.export(clone, prepared["base_commit"], ctx.lane.spec, folder / "spec")
    except gitio.GitError as exc:
        # A link out of the repo in the spec folder, or no such folder: the lane's own fault, for a person.
        raise Fault("misconfigured", f"the spec folder {ctx.lane.spec} on the base branch cannot be handed to "
                                     f"a worker: {_line(exc)}") from None
    gitio.bundle(clone, gitio.rev(clone, prepared["branch"]), prepared["branch"], folder / "work.bundle")
    try:
        ctx.session = ctx.services.sandboxes.open_worker(
            bundle=folder / "work.bundle", branch=prepared["branch"],
            identity=(ctx.lane.commit.name, ctx.lane.commit.email), spec=folder / "spec",
            credential=ctx.lane.credential,
            on_start=lambda name: ctx.event("sandbox_started", {"name": name, "role": "worker"}))
    except SandboxError as exc:
        raise Fault("sandbox_failed", _line(exc)) from None
```

In `engine/src/airlock_engine/gitio.py`, delete the function `checkout`, and change `export`'s docstring's first line to "The files of one folder of a commit, with no git data. Used only for the base branch's spec folder, which is the project owner's; a worker's commit is never written out on the host."

- [ ] **Step 5: Run the tests**

```bash
uv run pytest -q
uv run pytest -m sandbox images/tests/test_sandbox_session.py -q && openshell sandbox list
```

Expected: PASS; `No sandboxes found.` Tests that looked at `stage-N/work` on the host now look at the fake's clone, `box.tmp / "airlock-worker-N"`; change them the way the rewritten test above does. `test_real_sandboxes_hand_the_credential_only_to_the_session` passes `repo=`: give it `bundle=`, `branch=` and `identity=` instead.

- [ ] **Step 6: The contract**

In `docs/interfaces.md`, "A held-open worker", replace the opening sentence with:

```markdown
`airlock_sandbox.session.open_worker(spec=, repo= or bundle=/branch=/identity=, credential=, on_start=)` starts a worker sandbox and returns a session. The repo is either a folder, uploaded as it is, or a git bundle that the sandbox clones on the named branch, with the given name and email to commit as; the engine always hands over a bundle. The caller must `close()` the session; closing deletes the sandbox.
```

In "The engine", in the run-files paragraph, replace "a worker stage's checkout, spec copy" with "a worker stage's `work.bundle` (the ticket branch as one file), spec copy".

- [ ] **Step 7: Commit**

```bash
uv run python tools/check_generic.py
git add images engine docs/interfaces.md
git commit -m "The worker's repo is cloned in its sandbox from a bundle; the host keeps no working copy

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 12: Validation takes a bundle, passes the built output through as one file, and caps its size

Done-when 6, with Task 11. Today `validate` exports the commit to a folder on the host, and the launcher unpacks the built folder on the host between the two sandboxes.

**Files:**
- Modify: `images/src/airlock_sandbox/launcher.py` (`validate`), `images/src/airlock_sandbox/cli.py` (no change of flags; see Step 4), `engine/src/airlock_engine/lanes.py` (`Build`), `engine/src/airlock_engine/sandboxes.py` (`Real.validate`), `engine/src/airlock_engine/stages/validate.py`
- Modify: `engine/tests/engine_helpers.py` (`FakeSandboxes.validate`), `images/tests/test_launcher.py`, `docs/interfaces.md`
- Test: `images/tests/test_launcher.py`, `images/tests/test_sandbox_validate.py`, `engine/tests/test_stages_worker.py`, `engine/tests/test_lanes.py`

**Interfaces:**
- Consumes: `transfer.push_file`, `transfer.pull_file`, `gitio.bundle` (Task 10).
- Produces:
  - `launcher.validate(*, build_cmd, built_dir, holdouts, out, source: Path | None = None, bundle: Path | None = None, branch: str = launcher.BUILD_BRANCH, image=paths.IMAGE, label="unlabelled", seed=0, mutants=False, on_start=None, test_limit=3600, max_mb: int = 200) -> int`. Exactly one of `source` (a folder; for `airlock-sandbox validate`) and `bundle`. The built folder never touches the host as files. Output above `max_mb` megabytes raises `BuildFailed`.
  - `launcher.BUILD_BRANCH = "airlock-build"`.
  - `lanes.Build.max_mb: int = 200` (at least 1).
  - `sandboxes.Real.validate(*, bundle: Path, build_cmd, built_dir, holdouts, out, label, test_limit, max_mb, on_start) -> int`.
  - `validate` stage output is unchanged; `stage-N/source.bundle` replaces `stage-N/source/`.

- [ ] **Step 1: Change the fakes and write the failing tests**

In `images/tests/test_launcher.py`, give the fake a `pull_file`:

```python
    def pull_file(self, name, remote, local):
        self.log.append(("pull-file", remote))
        local.parent.mkdir(parents=True, exist_ok=True)
        local.write_bytes(b"x" * self.built_bytes)
```

with `self.built_bytes = 10` in its `__init__`, add `"pull_file"` to the names the fixture patches on `launcher.transfer`, and in the existing test `test_validation_builds_first_and_only_then_brings_in_the_hidden_tests` replace the line that expects `("pull", "/sandbox/src/out")` with:

```python
    assert ("pull-file", launcher.BUILT_TAR) in fake.log and ("file", launcher.BUILT_IN) in fake.log
    assert ("pull", "/sandbox/src/out") not in fake.log and ("pull", "/sandbox/results") in fake.log
```

Append:

```python
def test_a_bundle_is_cloned_in_the_build_sandbox(fake, tmp_path):
    assert validate(tmp_path, source=None, bundle=tmp_path / "c.bundle") == 0
    assert ("file", launcher.SOURCE_BUNDLE) in fake.log and ("push", "/sandbox/src") not in fake.log
    (cloned,) = [text for kind, text in (e for e in fake.log if e[0] == "exec") if "git clone" in text]
    assert launcher.BUILD_BRANCH in cloned


def test_a_commit_that_cannot_be_checked_out_in_the_sandbox_is_a_failed_build_with_a_log(fake, tmp_path):
    fake.codes["git clone"] = 128
    with pytest.raises(launcher.BuildFailed, match="could not be checked out"):
        validate(tmp_path, source=None, bundle=tmp_path / "c.bundle")
    said = (tmp_path / "result" / "build.log").read_bytes()
    assert said.startswith(b"10\nerr") and b"could not be checked out" in said
    assert not any(e[0] == "create" and e[1] == "airlock-test" for e in fake.log)


@pytest.mark.parametrize("over", [{"source": None}, {"bundle": "x"}])
def test_validation_needs_a_folder_or_a_bundle_and_not_both(fake, tmp_path, over):
    with pytest.raises(ValueError):
        validate(tmp_path, **{key: (tmp_path / value if value else None) for key, value in over.items()})


def test_output_measured_as_too_large_in_the_sandbox_is_a_failed_build_that_never_leaves_it(fake, tmp_path):
    fake.stdout = b"300000\n"                     # what `du -sk` printed: about 293 MB
    with pytest.raises(launcher.BuildFailed, match="larger than 200 MB"):
        validate(tmp_path)
    assert not any(e[0] == "pull-file" for e in fake.log)
    assert b"larger than 200 MB" in (tmp_path / "result" / "build.log").read_bytes()


def test_an_archive_that_arrives_larger_than_was_measured_is_a_failed_build_too(fake, tmp_path):
    fake.stdout = b"10\n"
    fake.built_bytes = 3 * 1024 * 1024
    with pytest.raises(launcher.BuildFailed, match="larger than 1 MB"):
        validate(tmp_path, max_mb=1)
    assert not any(e[0] == "create" and e[1] == "airlock-test" for e in fake.log)
```

The fake's `exec` returns the same `stdout` for every command; `fake.stdout = b"10\n"` in the other tests of this file, set in the fixture, keeps the size check quiet (add `fake.stdout = b"10\n"` there). Three existing tests compare `build.log` with `b"outerr"`, and each now expects `b"10\nerr"`:

- `test_validation_builds_first_and_only_then_brings_in_the_hidden_tests`: its line becomes
  `    assert (tmp_path / "result" / "build.log").read_bytes() == b"10\nerr"`
- `test_only_the_result_files_come_back_from_the_test_stage`: its line becomes
  `    assert (tmp_path / "result" / "build.log").read_bytes() == b"10\nerr"`
- `test_stale_results_are_removed_before_a_new_validation`: its line becomes
  `    assert (out / "build.log").read_bytes() == b"10\nerr"`

Append to `images/tests/test_sandbox_validate.py`:

```python
def test_a_bundle_is_built_and_tested_without_its_files_touching_the_host(tmp_path):
    import subprocess
    seed = tmp_path / "seed"
    shutil.copytree(TOY / "product", seed, ignore=shutil.ignore_patterns("out"))
    (seed / "src" / "outside").symlink_to("/etc/hostname")            # a link out of the repo
    (seed / "src" / "Notes.txt").write_text("upper\n")
    (seed / ".gitattributes").write_text("src/convert.py export-ignore\nbuild.sh export-ignore\n")
    # A second name that differs from Notes.txt only in case. A Mac's file system cannot hold both, so it is
    # put straight into the index: the empty blob, under the other spelling.
    empty = "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391"
    for args in (["init", "-q", "-b", "airlock-build"], ["add", "-A"], ["hash-object", "-w", "--stdin"],
                 ["-c", "core.ignorecase=false", "update-index", "--add", "--cacheinfo", f"100644,{empty},src/notes.TXT"],
                 ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "c"],
                 ["bundle", "create", "-q", str(tmp_path / "c.bundle"), "refs/heads/airlock-build"]):
        subprocess.run(["git", "-C", str(seed), *args], check=True, capture_output=True, input=b"")
    shutil.rmtree(seed)
    seen = "ls -la src | grep -c -e outside -e Notes.txt -e notes.TXT && test ! -e .git && sh build.sh"
    assert validate(tmp_path, source=None, bundle=tmp_path / "c.bundle", build_cmd=seen, mutants=False) == 0
    assert (tmp_path / "result" / "build.log").read_text().split()[0] == "3"       # all three, as committed
    assert sorted(p.name for p in (tmp_path / "result").iterdir()) == ["build.log", "scorecard.json"]


def test_a_build_that_writes_too_much_is_a_failed_build(tmp_path):
    with pytest.raises(launcher.BuildFailed, match="larger than 5 MB"):
        validate(tmp_path, build_cmd="sh build.sh && head -c 20000000 /dev/zero > out/blob", max_mb=5, mutants=False)
    assert no_sandboxes_left()
```

In `engine/tests/engine_helpers.py`, replace `FakeSandboxes.validate` with:

```python
    def validate(self, *, bundle, build_cmd, built_dir, holdouts, out, label, test_limit, max_mb, on_start):
        count = len(self.validated)
        # What the build sandbox does inside itself: clone the bundle, without its git data.
        tree = self.tmp / f"build-{count}"
        self.tmp.mkdir(parents=True, exist_ok=True)
        subprocess.run(["git", "clone", "-q", "-b", "airlock-build", str(bundle), str(tree)], check=True, capture_output=True)
        self.validated.append({"files": sorted(p.name for p in tree.iterdir() if p.name != ".git"), "label": label,
                               "build_cmd": build_cmd, "built_dir": built_dir, "holdouts": holdouts,
                               "test_limit": test_limit, "max_mb": max_mb})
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
```

In `engine/tests/test_stages_worker.py`: in `test_validate_is_given_exactly_the_collected_commit_without_its_git_data`, add `"max_mb": 200` to the expected `seen` dict and, after it, the lines

```python
    assert (folder / "source.bundle").is_file() and not (folder / "source").exists()
```

and replace `test_a_commit_holding_a_link_out_of_the_repo_is_a_failed_build_the_next_round_is_told` with:

```python
def test_a_commit_holding_a_link_out_of_the_repo_goes_to_the_build_as_committed_and_never_onto_the_host(ctx, box):
    box.rounds.append(links_out(commit=True))
    box.cards.append(HALF)
    drive(ctx, "implement", 1, **IMPLEMENT)
    assert drive(ctx, "collect", 1)[0] == "new_commit"
    signal, _ = drive(ctx, "validate", 1)
    assert signal == "scored" and ".venv" in box.validated[0]["files"]
    # Under the run's folder: bundles, logs, the owner's spec and the worker's .git as data. No link, no .venv.
    assert not any(path.is_symlink() for path in ctx.folder.rglob("*"))
    assert not any(path.name == ".venv" for path in ctx.folder.rglob("*"))
```

In `engine/tests/test_control.py`, the test `test_a_commit_holding_a_link_out_of_the_repo_is_a_failed_build_also_when_validate_runs_on_resume` no longer describes anything: the commit is not exported. Replace its body's expectations so that the resumed run validates the commit (queue a `MET` card and expect `("passed", "")`), and rename it `test_a_commit_holding_a_link_out_of_the_repo_is_validated_as_committed_also_on_resume`.

Append to `engine/tests/test_lanes.py`:

```python
def test_a_build_has_a_size_cap_with_a_default(project):
    assert lanes.load(project / "lanes.yaml").lanes["toy"].build.max_mb == 200
    (project / "lanes.yaml").write_text(LANES.replace("built_dir: out}", "built_dir: out, max_mb: 5}"))
    assert lanes.load(project / "lanes.yaml").lanes["toy"].build.max_mb == 5
    (project / "lanes.yaml").write_text(LANES.replace("built_dir: out}", "built_dir: out, max_mb: 0}"))
    with pytest.raises(lanes.LaneError):
        lanes.load(project / "lanes.yaml")
```

(Use that file's own imports for `lanes`, `LANES` and `pytest`.)

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest images/tests/test_launcher.py engine/tests/test_stages_worker.py engine/tests/test_lanes.py -q`
Expected: FAIL: `validate() got an unexpected keyword argument 'bundle'`, `'Build' object has no attribute 'max_mb'`.

- [ ] **Step 3: Rewrite `launcher.validate`**

In `images/src/airlock_sandbox/launcher.py`, add the constants below `COLLECT`:

```python
BUILD_BRANCH = "airlock-build"                       # the branch a commit's bundle names
SOURCE_BUNDLE = "/tmp/airlock-src.bundle"
BUILT_TAR = "/sandbox/.airlock-out/built.tar"        # download reads only from under /sandbox
BUILT_IN = "/tmp/airlock-built.tar"
# $1 the bundle, $2 its branch. The build sees the commit's files and no git data, as it always has.
CHECK_OUT = 'git clone -q -b "$2" "$1" /sandbox/src && rm -rf /sandbox/src/.git "$1"'
MEASURE = 'du -sk "$1" | cut -f1'
PACK = 'mkdir -p "$(dirname "$2")" && tar -cf "$2" -C "$1" .'
UNPACK = 'mkdir -p /sandbox/built && tar -xf "$1" -C /sandbox/built --no-same-owner && rm -f "$1"'
```

and replace `validate` with:

```python
def validate(*, build_cmd: str, built_dir: str, holdouts: Path, out: Path, source: Path | None = None,
             bundle: Path | None = None, branch: str = BUILD_BRANCH, image: str = paths.IMAGE,
             label: str = "unlabelled", seed: int = 0, mutants: bool = False,
             on_start: Callable[[str, str], None] | None = None, test_limit: int = 3600, max_mb: int = 200) -> int:
    """Build in one sandbox, test in another. Returns the harness's exit status.

    The source is a folder on the host, uploaded as it is, or a git bundle, cloned inside the build sandbox.
    The built folder goes from the build sandbox to the test sandbox as one archive that is never opened on
    the host. on_start(role, name) is called before each sandbox is created; role is "build" or "test".
    """
    rel = PurePosixPath(built_dir)
    if not built_dir or rel.is_absolute() or ".." in rel.parts:
        raise ValueError(f"built_dir must be a relative path inside the source: {built_dir!r}")
    if (source is None) == (bundle is None):
        raise ValueError("give a source folder or a bundle, and not both")
    policy = paths.POLICIES / "validator.yaml"
    out.mkdir(parents=True, exist_ok=True)
    for name in (*RESULT_FILES, "build.log"):
        (out / name).unlink(missing_ok=True)
    log = out / "build.log"

    def failed(why: str, said: bytes = b"") -> BuildFailed:
        """The build's own output, then one line of ours saying why it counts as failed."""
        log.write_bytes((log.read_bytes() if log.exists() else b"") + said + f"\n{why}\n".encode())
        return BuildFailed(why)

    with tempfile.TemporaryDirectory() as tmp:
        built = Path(tmp) / "built.tar"
        pulled = Path(tmp) / "results"
        # Stage 1: the hidden tests are not here, so a hostile build has nothing to find.
        with openshell.sandbox("airlock-build", image=image, policy=policy,
                               on_name=(lambda name: on_start("build", name)) if on_start else None) as sb:
            if bundle is not None:
                transfer.push_file(sb, bundle, SOURCE_BUNDLE)
                cloned = openshell.exec(sb, ["sh", "-c", CHECK_OUT, "sh", SOURCE_BUNDLE, branch], timeout=600)
                if cloned.returncode != 0:
                    # The work's own fault: a commit git cannot write out, even here.
                    raise failed("the commit could not be checked out in the build sandbox", cloned.stdout + cloned.stderr)
            else:
                transfer.push_dir(sb, source, "/sandbox/src")
            try:
                proc = openshell.exec(sb, ["sh", "-c", f"cd /sandbox/src && {build_cmd}"], timeout=1800)
            except openshell.SandboxTimeout as exc:
                raise failed("the build command timed out", exc.stdout + exc.stderr) from None
            log.write_bytes(proc.stdout + proc.stderr)
            if proc.returncode != 0:
                raise BuildFailed(f"the build command ended with exit status {proc.returncode}")
            if openshell.exec(sb, ["test", "-d", f"/sandbox/src/{built_dir}"]).returncode != 0:
                raise BuildFailed(f"the build left no folder at {built_dir}")
            # Measured before it leaves; the archive's own size is checked again once it is here.
            measured = openshell.exec(sb, ["sh", "-c", MEASURE, "sh", f"/sandbox/src/{built_dir}"], timeout=600)
            kilobytes = measured.stdout.decode(errors="replace").strip()
            if measured.returncode != 0 or not kilobytes.isdigit() or int(kilobytes) > max_mb * 1024:
                raise failed(f"the build output is larger than {max_mb} MB")
            packed = openshell.exec(sb, ["sh", "-c", PACK, "sh", f"/sandbox/src/{built_dir}", BUILT_TAR], timeout=600)
            if packed.returncode != 0:
                raise failed("the build output could not be packed")
            transfer.pull_file(sb, BUILT_TAR, built)
        if built.stat().st_size > (max_mb + 1) * 1024 * 1024:
            raise failed(f"the build output is larger than {max_mb} MB")
        # Stage 2: a fresh sandbox with the built folder and the hidden tests.
        with openshell.sandbox("airlock-test", image=image, policy=policy,
                               on_name=(lambda name: on_start("test", name)) if on_start else None) as sb:
            # The archive is opened first, while there is nothing else in the sandbox for it to land on.
            transfer.push_file(sb, built, BUILT_IN)
            if openshell.exec(sb, ["sh", "-c", UNPACK, "sh", BUILT_IN], timeout=600).returncode != 0:
                raise failed("the build output could not be unpacked in the test sandbox")
            transfer.push_dir(sb, holdouts, "/sandbox/holdouts")
            openshell.exec(sb, ["mkdir", "-p", "/sandbox/out"])
            runs = [openshell.exec(sb, [*HARNESS, f"--build-label={label}", "--seed", str(seed)], timeout=test_limit)]
            if mutants:
                runs.append(openshell.exec(sb, ["sh", "-c", MUTANTS.format(seed=seed)], timeout=3600))
            openshell.exec(sb, ["sh", "-c", COLLECT, "sh", RESULTS])
            transfer.pull_dir(sb, RESULTS, pulled)
        try:
            _keep_results(pulled, out, mutants)
        except SandboxError as exc:
            # The harness's own last words are the only clue to why it wrote nothing.
            said = [line for run in runs for line in run.stderr.decode(errors="replace").splitlines() if line.strip()]
            raise NoResults(f"{exc}; the harness said: {said[-1].strip()[:300]}" if said else str(exc)) from None
    return max(run.returncode for run in runs)
```

`transfer.pull_dir(sb, RESULTS, pulled)` stays: the results folder holds two files the harness wrote, copied there by a command of ours; it is unpacked into a temporary folder with the `data` filter and each file is checked to be a JSON object before it is kept. It is not something a worker wrote.

- [ ] **Step 4: The command line keeps working**

`images/src/airlock_sandbox/cli.py` calls `launcher.validate(source=…, …)` by keyword; confirm with `grep -n "launcher.validate" images/src/airlock_sandbox/cli.py` and change nothing there. Run `uv run pytest images/tests/test_sandbox_cli.py -q` (it is not a sandbox test despite its name if it has no `sandbox` mark; if it has the mark, it runs in Step 6).

- [ ] **Step 5: The lane setting, and the stage**

`engine/src/airlock_engine/lanes.py`, the new `Build`:

```python
class Build(_Strict):
    command: str = Field(min_length=1)
    built_dir: str = Field(min_length=1)
    max_mb: int = Field(default=200, ge=1)   # the most a build may write into built_dir, in megabytes

    _checked = field_validator("built_dir")(lambda value: _inside_repo(value))
```

`engine/src/airlock_engine/sandboxes.py`, the new `Real.validate`:

```python
    def validate(self, *, bundle: Path, build_cmd: str, built_dir: str, holdouts: Path, out: Path, label: str,
                 test_limit: int, max_mb: int, on_start: Callable[[str, str], None]) -> int:
        return launcher.validate(bundle=bundle, build_cmd=build_cmd, built_dir=built_dir, holdouts=holdouts,
                                 out=out, label=label, test_limit=test_limit, max_mb=max_mb, on_start=on_start)
```

`engine/src/airlock_engine/stages/validate.py`, whole:

```python
"""Has exactly the collected commit built and tested in sandboxes. The commit travels as one file."""
from __future__ import annotations

from pathlib import Path

from airlock_sandbox.launcher import BUILD_BRANCH, BuildFailed, NoResults
from airlock_sandbox.openshell import SandboxError

from .. import gitio
from ..context import Context
from ..faults import Fault
from ..graph import StageNode


def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    commit = ctx.out("collect")["after"]
    folder = ctx.stage_dir()
    out = folder / "validation"
    # A bundle, not an export: the commit's files are written out only inside the build sandbox.
    gitio.bundle(Path(ctx.out("prepare")["clone"]), commit, BUILD_BRANCH, folder / "source.bundle")
    try:
        status = ctx.services.sandboxes.validate(
            bundle=folder / "source.bundle", build_cmd=ctx.lane.build.command, built_dir=ctx.lane.build.built_dir,
            holdouts=ctx.lane.holdouts, out=out, label=commit[:12], test_limit=ctx.lane.budgets.stage_minutes * 60,
            max_mb=ctx.lane.build.max_mb,
            on_start=lambda role, name: ctx.event("sandbox_started", {"name": name, "role": role}))
    except BuildFailed as exc:
        # The work's own fault. build.log holds only the build sandbox's output, which never held the hidden
        # tests; it is the one file here a worker may be shown. The harness's output is never written to it.
        return "build_failed", {"commit": commit, "build_log": str(out / "build.log"), "reason": str(exc)}
    except NoResults:
        # A harness that leaves no readable scorecard is a fault in the hidden tests. Its message quotes the
        # harness, which ran beside them, so none of it is kept: the detail is fixed.
        raise Fault("holdouts_faulty", "the test stage produced no results") from None
    except SandboxError as exc:
        # The message can name a hidden test. It goes to the ledger for the operator and never to a worker.
        raise Fault("sandbox_failed", (str(exc).strip().splitlines() or ["validation failed"])[0]) from None
    if status not in (0, 1):
        raise Fault("holdouts_faulty", f"the harness ended with exit status {status}")
    return "scored", {"commit": commit, "build_log": str(out / "build.log"),
                      "scorecard": str(out / "scorecard.json"), "harness_exit": status}
```

`BuildFailed` raised for an archive that would not unpack in the test sandbox is raised after the test sandbox was named; the stage still reports `build_failed`, and the log says why.

- [ ] **Step 6: Run the tests**

```bash
uv run pytest -q
uv run pytest -m sandbox images/tests/test_sandbox_validate.py images/tests/test_sandbox_cli.py -q && openshell sandbox list
```

Expected: PASS; `No sandboxes found.` In the bundle test, if the build log's first word is `2`, the sandbox's file system folded the two names that differ in case: it should not (it is Linux), so read the log before changing anything.

- [ ] **Step 7: The contract**

In `docs/interfaces.md`: in "Commands", change the sentence beginning "Called from Python, `validate` takes" to:

```markdown
Called from Python, `validate` takes a `source` folder or a git `bundle` (cloned inside the build sandbox), `on_start(role, name)`, called before the build and the test sandbox are created, `test_limit`, the harness run's time limit in seconds, and `max_mb`, the most the build may leave in its output folder (200 by default; more is a failed build). The built folder passes from the build sandbox to the test sandbox as one archive that the host stores and never opens.
```

In "A lane file", change the `build` line to `build:      {command: "sh build.sh", built_dir: out, max_mb: 200}   # max_mb: optional` and in the run-files paragraph replace "the `source/` and `validation/` folders" with "`source.bundle` (the commit as one file) and the `validation/` folder".

- [ ] **Step 8: Commit**

```bash
uv run python tools/check_generic.py
git add images engine docs/interfaces.md
git commit -m "Validation: the commit goes in as a bundle, the built output passes through unopened, and has a size cap

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 13: `collect` refuses a commit that touches workflows; config keys are read whole

The host pushes what a worker commits. With Actions switched on, a workflow file is worker code that GitHub runs outside any sandbox.

**Files:**
- Modify: `engine/src/airlock_engine/gitio.py` (`_refusal`; new `touched`, `changes_workflows`), `engine/src/airlock_engine/stages/collect.py`, `engine/src/airlock_engine/lanes.py` (`Repo`), `engine/src/airlock_engine/crossing.py`
- Modify: `docs/interfaces.md`
- Test: `engine/tests/test_gitio.py`, `engine/tests/test_stages_worker.py`, `engine/tests/test_crossing.py`

**Interfaces:**
- Produces:
  - `gitio.touched(clone: Path, base: str, tip: str) -> list[str]`: every path that differs between two commits; a rename counts as both names.
  - `gitio.changes_workflows(clone: Path, base: str, tip: str) -> bool`.
  - `lanes.Repo.allow_workflows: bool = False`.
  - `collect` output gains `refused: "workflows"` on that refusal; the signal is `no_commit`; the event is `repo_refused` with reason `the commit changes CI workflows`.
  - `crossing.Refused()`: a fourth thing that may cross to a worker, a fixed sentence.

- [ ] **Step 1: Write the failing tests**

Append to `engine/tests/test_gitio.py`:

```python
def committed(copy, message="change"):
    git(copy, "add", "-A")
    git(copy, "commit", "-q", "-m", message)
    return git(copy, "rev-parse", "HEAD")


@pytest.fixture
def with_ci(clone, tmp_path):
    """A base branch, `ci`, that already holds two workflows. Returns its commit."""
    base = work(clone, tmp_path, "base")
    (base / ".github" / "workflows").mkdir(parents=True)
    (base / ".github" / "workflows" / "ci.yml").write_text("on: push\n")
    (base / ".github" / "workflows" / "old name.yml").write_text("on: push\n")
    committed(base, "the owner's own workflows")
    tip = gitio.fetch_head(clone, base)
    gitio.set_branch(clone, "ci", tip)
    return tip


def taken(clone, copy):
    return gitio.fetch_head(clone, copy)


def test_work_that_leaves_the_base_branchs_workflows_alone_changes_none(clone, tmp_path, with_ci):
    copy = work(clone, tmp_path, "a", "ci")
    (copy / "thing.py").write_text("x\n")
    (copy / "github-workflows-notes.md").write_text("not a workflow\n")
    tip = taken(clone, copy) if committed(copy) else None
    assert gitio.touched(clone, with_ci, tip) == ["github-workflows-notes.md", "thing.py"]
    assert gitio.changes_workflows(clone, with_ci, tip) is False


@pytest.mark.parametrize("change", ["edit", "delete", "rename", "add"])
def test_any_change_under_the_workflows_folder_is_seen(clone, tmp_path, with_ci, change):
    copy = work(clone, tmp_path, "a", "ci")
    if change == "edit":
        (copy / ".github" / "workflows" / "ci.yml").write_text("on: pull_request\n")
    elif change == "delete":
        git(copy, "rm", "-q", ".github/workflows/old name.yml")
    elif change == "rename":
        (copy / "docs").mkdir()
        git(copy, "mv", ".github/workflows/ci.yml", "docs/ci.yml")
    else:
        (copy / ".github" / "workflows" / "new.yml").write_text("on: push\n")
    committed(copy)
    assert gitio.changes_workflows(clone, with_ci, taken(clone, copy)) is True


def test_a_workflow_path_with_a_space_or_a_newline_in_it_is_read_whole(clone, tmp_path):
    copy = work(clone, tmp_path, "a")
    (copy / ".github" / "workflows").mkdir(parents=True)
    (copy / ".github" / "workflows" / "a b\nc.yml").write_text("on: push\n")
    (copy / "x y.txt").write_text("x\n")
    committed(copy)
    base, tip = gitio.rev(clone, "main"), taken(clone, copy)
    assert gitio.touched(clone, base, tip) == [".github/workflows/a b\nc.yml", "x y.txt"]
    assert gitio.changes_workflows(clone, base, tip) is True


def test_a_setting_whose_subsection_has_a_space_is_judged_as_one_key(clone, tmp_path):
    copy = work(clone, tmp_path)
    (copy / "thing.py").write_text("x\n")
    committed(copy)
    with open(copy / ".git" / "config", "a") as config:
        config.write('[branch "a b"]\n\tmerge = refs/heads/main\n\tremote = .\n')
    assert gitio.fetch_head(clone, copy) is not None            # every key ends in a plain branch setting
    with open(copy / ".git" / "config", "a") as config:
        config.write('[branch "x core.fsmonitor"]\n\tpushRemote = y\n')
    reasons: list[str] = []
    assert gitio.fetch_head(clone, copy, on_refused=reasons.append) is None
    assert reasons == ["setting not in a plain repository: branch.x core.fsmonitor.pushremote"]
```

Append to `engine/tests/test_stages_worker.py`:

```python
def adds_workflow(**said):
    def act(repo: Path, command: list[str]):
        (repo / ".github" / "workflows").mkdir(parents=True, exist_ok=True)
        (repo / ".github" / "workflows" / "run.yml").write_text("on: push\n")
        return commits("thing.py", **said)(repo, command)
    return act


def test_a_commit_that_adds_a_workflow_is_refused_and_the_worker_is_told_why(ctx, box, project):
    box.rounds.append(adds_workflow())
    drive(ctx, "implement", 1, **IMPLEMENT)
    before = git(project / "origin.git", "for-each-ref", "--format=%(refname)")
    signal, output = drive(ctx, "collect", 1)
    assert signal == "no_commit" and output == {"before": output["before"], "after": output["before"],
                                                "pushed": False, "refused": "workflows"}
    assert git(project / "origin.git", "for-each-ref", "--format=%(refname)") == before        # nothing was pushed
    (refused,) = [e.body for e in ctx.ledger.events(ctx.run_id) if e.kind == "repo_refused"]
    assert refused == {"reason": "the commit changes CI workflows"}
    box.rounds.append(idle(message="m-2"))
    drive(ctx, "implement", 2, **IMPLEMENT)
    told = box.commands[1][2]
    assert ".github/workflows/" in told and "No new commit was found" not in told


def test_the_worker_can_take_the_workflow_out_and_be_collected(ctx, box, project):
    box.rounds.append(adds_workflow())
    drive(ctx, "implement", 1, **IMPLEMENT)
    drive(ctx, "collect", 1)

    def removes(repo, command):
        git(repo, "rm", "-q", "-r", ".github")
        git(repo, "commit", "-q", "-m", "leave CI alone")
        return says(message="m-2"), Ran(0, b"", b"")

    box.rounds.append(removes)
    drive(ctx, "implement", 2, **IMPLEMENT)
    signal, output = drive(ctx, "collect", 2)
    assert signal == "new_commit" and output["pushed"] is True


def test_a_lane_can_allow_workflows(ctx, box):
    ctx.lane = ctx.lane.model_copy(update={"repo": ctx.lane.repo.model_copy(update={"allow_workflows": True})})
    box.rounds.append(adds_workflow())
    drive(ctx, "implement", 1, **IMPLEMENT)
    assert drive(ctx, "collect", 1)[0] == "new_commit"
```

Append to `engine/tests/test_crossing.py`:

```python
def test_a_refused_commit_is_told_in_fixed_words_that_name_no_path_of_the_workers():
    signals = {("collect", 1): "no_commit"}
    refused = crossing.from_run(signals, {("collect", 1): {"refused": "workflows", "detail": "src/secret.py"}}, 1)
    assert refused == crossing.Refused()
    assert crossing.from_run(signals, {("collect", 1): {}}, 1) == NoCommit()
    prompt = crossing.repair_prompt(TICKET, "sh build.sh", refused)
    assert ".github/workflows/" in prompt and "secret" not in prompt and "No new commit" not in prompt
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_gitio.py engine/tests/test_stages_worker.py engine/tests/test_crossing.py -q`
Expected: FAIL: `module 'airlock_engine.gitio' has no attribute 'touched'`, `Refused` missing, and the space-in-subsection test fails on its first assertion (the key is split on the space and `branch.a` is refused).

- [ ] **Step 3: `gitio`: whole keys, and the paths a commit touches**

In `engine/src/airlock_engine/gitio.py`, in `_refusal`, replace the block that reads the config with:

```python
    config = store / "config"
    if config.is_file():
        # -z: each key ends with a NUL, so a key whose subsection holds a space or a line break is one key.
        proc = subprocess.run(["git", "config", "--file", str(config), "--list", "--name-only", "-z"],
                              capture_output=True, stdin=subprocess.DEVNULL, timeout=LIMIT)
        if proc.returncode != 0:
            return "unreadable .git/config"
        for key in filter(None, proc.stdout.decode(errors="replace").split("\0")):
            section, last = key.partition(".")[0], key.rsplit(".", 1)[-1]
            if key not in PLAIN_SETTINGS and last not in PLAIN_SUFFIXES.get(section, ()):
                return f"setting not in a plain repository: {key}"
    return None
```

and add, after `is_ancestor`:

```python
WORKFLOWS = ".github/workflows/"


def touched(clone: Path, base: str, tip: str) -> list[str]:
    """Every path that differs between two commits, read whole. A rename counts as both of its names."""
    proc = subprocess.run(["git", *SAFE, "diff", "--name-only", "-z", "--no-renames", base, tip], cwd=clone,
                          capture_output=True, stdin=subprocess.DEVNULL, timeout=LIMIT)
    if proc.returncode != 0:
        raise GitError(f"git diff failed: {proc.stderr.decode(errors='replace').strip()[-300:]}")
    return [each.decode(errors="replace") for each in proc.stdout.split(b"\0") if each]


def changes_workflows(clone: Path, base: str, tip: str) -> bool:
    """Whether anything under .github/workflows/ differs: added, changed, removed or moved. Compared without
    regard to case, which refuses a little more than GitHub would run."""
    return any(path.casefold().startswith(WORKFLOWS) for path in touched(clone, base, tip))
```

- [ ] **Step 4: The lane setting, the stage and the crossing**

`engine/src/airlock_engine/lanes.py`, in `Repo`, add after `base`:

```python
    allow_workflows: bool = False     # let a worker's commit change .github/workflows/ (Actions should then be off)
```

`engine/src/airlock_engine/stages/collect.py`, the new `run` (the module's imports are unchanged):

```python
WORKFLOWS_REFUSED = "the commit changes CI workflows"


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
    # Only the git data comes out: the working tree may hold links out of the repo, a virtualenv's for one.
    dest = ctx.stage_dir() / "repo"
    try:
        withheld = ctx.session.pull_git(dest)
    except SandboxError as exc:
        raise Fault("worker_lost", (str(exc).strip().splitlines() or ["the repo could not be copied out"])[0]) from None
    if withheld is not None:
        raise Fault("secret_in_repo", withheld)
    # The worker's copy of git is not trusted: its commit is fetched into the host's own clone. A repo refused
    # as unsafe counts as no commit, and the ledger says why, so the two can be told apart.
    after = gitio.fetch_head(clone, dest, on_refused=lambda reason: ctx.event("repo_refused", {"reason": reason}))
    # Only a commit that builds on the branch counts: nothing uncommitted, nothing that rewrites what was pushed.
    if after is None or after == before or not gitio.is_ancestor(clone, before, after):
        return "no_commit", {"before": before, "after": before, "pushed": False}
    # What is pushed is run by the forge if it is a workflow: worker code outside any sandbox. The whole branch
    # is compared with the base, since the push publishes the branch's tip.
    if not ctx.lane.repo.allow_workflows and gitio.changes_workflows(clone, prepared["base_commit"], after):
        ctx.event("repo_refused", {"reason": WORKFLOWS_REFUSED})
        return "no_commit", {"before": before, "after": before, "pushed": False, "refused": "workflows"}
    # The branch moves before the push. A failed push is safe only because forge_unreachable stops the run and
    # a resume, with no session, takes the recovery path above, which pushes the branch tip. If that fault is
    # ever retried in the same process, this stage would find after == before and wrongly say no_commit.
    gitio.set_branch(clone, branch, after)
    ctx.services.forge.push(clone, ctx.lane.repo.name, branch)
    return "new_commit", {"before": before, "after": after, "pushed": True}
```

`engine/src/airlock_engine/crossing.py`: the module docstring's list gains a fifth line, `- "the commit was not taken because it changes CI workflows", in fixed words.`; add the class after `BuildFailed` and widen the union; `_said` and the last branch of `from_run` become:

```python
@dataclass(frozen=True)
class Refused:
    """The commit changed CI workflows and was not taken."""


Crossed = Verdicts | NoCommit | BuildFailed | Refused
```

```python
def _said(crossed: Crossed) -> str:
    if isinstance(crossed, Verdicts):
        return "".join(f"- {ident}: {word}\n" for ident, word in crossed.items)
    if isinstance(crossed, NoCommit):
        return "No new commit was found on the branch. Only committed work is tested.\n"
    if isinstance(crossed, Refused):
        return ("Your last commit was not taken, because it changes files under `.github/workflows/`. A worker "
                "may not change CI workflows. Undo those changes and commit again.\n")
    return f"The build failed. The last lines of the build log:\n\n```\n{crossed.log_tail.rstrip()}\n```\n"
```

```python
    if signals.get(("collect", iteration)) == "no_commit":
        # Only the fixed word is read from the output; nothing else in it reaches a worker.
        return Refused() if outputs.get(("collect", iteration), {}).get("refused") == "workflows" else NoCommit()
    return None
```

- [ ] **Step 5: Run the tests**

Run: `uv run pytest engine -q`
Expected: PASS.

- [ ] **Step 6: The contract**

In `docs/interfaces.md`: in "What may cross to a worker", after "no new commit was found" add `; "the commit was not taken because it changes CI workflows"`. In "A lane file", change the `repo` line to `repo:       {forge: github, name: owner/repo, base: main}   # forge: github, or local (name: path of a bare repo); allow_workflows: true lets a worker change .github/workflows/`. In the event table, change the `repo_refused` row to "`reason`: the worker's repo was refused as unsafe, or its commit changes CI workflows (and the lane does not allow that); either counts as no commit". After the lane-file paragraph add:

```markdown
A commit that adds, changes, removes or moves anything under `.github/workflows/`, compared with the base commit, is not taken and not pushed: the forge would run it outside any sandbox. The worker is told and can commit again without it. `allow_workflows: true` on the lane's `repo` turns the check off; `airlock check` then notes it when Actions is on for the repo.
```

- [ ] **Step 7: Commit**

```bash
uv run python tools/check_generic.py
git add engine docs/interfaces.md
git commit -m "collect refuses a commit that touches workflows; a copied-out repo's config keys are read whole

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 14: The model API, narrowed without the meter: launch flags, web search per lane, allowed paths, and what `check` notes

Web search runs on the model provider's side, inside the `/v1/messages` call, so it needs no new route out of the sandbox; it is a lane's setting, on by default. Web fetch connects from inside the sandbox, whose policy reaches only `api.anthropic.com`, so it could not work without opening the sandbox's network; it is off for every worker.

**Files:**
- Modify: `engine/src/airlock_engine/worker.py` (`command`), `engine/src/airlock_engine/lanes.py` (`Lane`), `engine/src/airlock_engine/stages/implement.py` (the `worker.command` call in `run`), `images/providers/airlock-model.json`, `images/providers/airlock-model-key.json`, `engine/src/airlock_engine/forge.py` (`GitHub.actions_enabled`), `engine/src/airlock_engine/checks.py` (new `notes`), `engine/src/airlock_engine/cli.py` (`_main`, the `check` branch)
- Modify: `docs/interfaces.md`, `docs/openshell-notes.md`
- Test: `engine/tests/test_worker.py`, `engine/tests/test_lanes.py`, `engine/tests/test_stages_worker.py`, `images/tests/test_policies.py` (created by Task 9 on another track: create it here too if it is not on this branch yet; the two versions are merged in Task 17), `images/tests/test_sandbox_exec.py`, `engine/tests/test_checks.py`, `engine/tests/test_cli.py`

**Interfaces:**
- Consumes: Task 1's `MODEL_RULES` and the exact tool-disallowing flag.
- Produces:
  - `worker.NO_FETCH: tuple[str, ...]` (web fetch disallowed) and `worker.NO_WEB: tuple[str, ...]` (web search and web fetch disallowed). `worker.command(..., web_search: bool = True)` ends every worker command line with `NO_FETCH`, or with `NO_WEB` when `web_search` is false.
  - `lanes.Lane.web_search: bool = True`; `implement.run` passes it to `worker.command`.
  - Both provider profiles carry `rules` (a list of `{"allow": {"method", "path"}}`) in place of `access: full`.
  - `forge.GitHub.actions_enabled(name: str) -> bool | None`.
  - `checks.notes(path: Path, *, actions: Callable[[str], bool | None] | None = None) -> list[str]`: things a person should know that do not stop a run. `airlock check` prints each as `note: …` after `nothing wrong`. Among them, for every lane that has a credential and search on, the accepted risk of search.

- [ ] **Step 1: Write the failing tests**

Every command line now ends with the web flags, so the existing test of the whole command line no longer holds. In `engine/tests/test_worker.py`, replace `test_the_command_line_for_a_first_run_and_a_resumed_one` with:

```python
def test_the_command_line_for_a_first_run_and_a_resumed_one():
    assert worker.command("do it", model="m-1", max_turns=7) == [
        "claude", "-p", "do it", "--output-format", "stream-json", "--verbose",
        "--dangerously-skip-permissions", "--max-turns", "7", "--model", "m-1", *worker.NO_FETCH]
    resumed = worker.command("again", program=["python3", "w.py"], resume=SID)
    assert resumed[:4] == ["python3", "w.py", "-p", "again"] and resumed[resumed.index("--resume") + 1] == SID
    assert "--model" not in resumed and resumed[resumed.index("--max-turns") + 1] == "60"
```

Append to `engine/tests/test_worker.py`:

```python
def test_web_fetch_is_off_for_every_worker_and_web_search_only_where_the_lane_switches_it_off():
    fresh = worker.command("do it", model="claude-sonnet-5-5")
    resumed = worker.command("do it", resume="s-1", program=["python3", "stand_in.py"], web_search=False)
    assert tuple(fresh[-len(worker.NO_FETCH):]) == worker.NO_FETCH and "WebSearch" not in fresh
    assert tuple(resumed[-len(worker.NO_WEB):]) == worker.NO_WEB
    assert worker.NO_FETCH[1:] == ("WebFetch",) and set(worker.NO_WEB[1:]) == {"WebSearch", "WebFetch"}
    assert worker.NO_FETCH[0] == worker.NO_WEB[0] and worker.NO_WEB[0].startswith("--")   # Task 1's spelling
    assert resumed[resumed.index("--resume") + 1] == "s-1"          # the flag's values did not swallow anything
```

Append to `engine/tests/test_lanes.py`:

```python
def test_web_search_is_on_unless_the_lane_switches_it_off(project):
    assert lanes.load(project / "lanes.yaml").lanes["toy"].web_search is True
    (project / "lanes.yaml").write_text(LANES.replace("    budgets:", "    web_search: false\n    budgets:"))
    assert lanes.load(project / "lanes.yaml").lanes["toy"].web_search is False
    (project / "lanes.yaml").write_text(LANES.replace("    budgets:", "    web_search: sometimes\n    budgets:"))
    with pytest.raises(lanes.LaneError):
        lanes.load(project / "lanes.yaml")
```

Append to `engine/tests/test_stages_worker.py` (import `worker` from `airlock_engine` there if it is not imported):

```python
@pytest.mark.parametrize("search", [True, False])
def test_the_lanes_search_setting_reaches_the_workers_command_line(ctx, box, search):
    ctx.lane = ctx.lane.model_copy(update={"web_search": search})
    box.rounds.append(commits("thing.py"))
    drive(ctx, "implement", 1, **IMPLEMENT)
    (argv,) = box.commands
    flags = worker.NO_FETCH if search else worker.NO_WEB
    assert tuple(argv[-len(flags):]) == flags and ("WebSearch" in argv) is not search
```

Add to `images/tests/test_policies.py` (with `import json` at its top):

```python
def rules(profile) -> list[tuple[str, str]]:
    (endpoint,) = json.loads(profile.read_text())["endpoints"]
    assert "access" not in endpoint and endpoint["enforcement"] == "enforce"
    return [(each["allow"]["method"], each["allow"]["path"]) for each in endpoint["rules"]]


def test_both_model_providers_allow_only_the_paths_claude_code_uses():
    allowed = rules(paths.PROFILE)
    assert allowed == rules(paths.KEY_PROFILE)
    assert ("POST", "/v1/messages") in allowed
    assert all(path.startswith(("/v1/messages", "/api/", "/mcp-registry/")) for _, path in allowed)
    assert not any(path.startswith(("/v1/files", "/v1/messages/batches")) or path in ("/**", "/*", "/v1/*") for _, path in allowed)
```

Append to `images/tests/test_sandbox_exec.py`:

```python
def test_the_gateway_accepts_both_provider_profiles_as_written():
    for profile in (paths.PROFILE, paths.KEY_PROFILE):
        openshell._checked("profile", "lint", "-f", str(profile))
```

(Import `paths` there if it is not imported.)

Append to `engine/tests/test_checks.py`:

```python
GITHUB = LANES.replace("{forge: local, name: origin.git, base: main}", "{forge: github, name: o/r, base: main%s}")


def test_a_lane_that_allows_workflows_is_noted_unless_actions_is_known_to_be_off(project):
    asked: list[str] = []

    def actions(answer):
        return lambda name: asked.append(name) or answer

    (project / "lanes.yaml").write_text(GITHUB % "")
    assert checks.notes(project / "lanes.yaml", actions=actions(True)) == [] and asked == []     # not even asked
    (project / "lanes.yaml").write_text(GITHUB % ", allow_workflows: true")
    assert checks.notes(project / "lanes.yaml", actions=actions(False)) == []
    (on,) = checks.notes(project / "lanes.yaml", actions=actions(True))
    (unknown,) = checks.notes(project / "lanes.yaml", actions=actions(None))
    assert "lane toy" in on and "Actions is on" in on and "o/r" in on
    assert "could not be asked" in unknown and asked == ["o/r"] * 3


SEARCH_NOTE = ("lane toy: web search is on; a worker can put what it can read (the repo and the spec, never the hidden "
               "tests or the credential) into search queries; set web_search: false to stop it")


def test_a_lane_that_can_reach_a_model_with_search_on_is_noted_as_an_accepted_risk(project, tmp_path):
    secret = tmp_path / "token"
    secret.write_text("tok")
    held = LANES.replace("    budgets:", f"    credential: {{kind: subscription, file: {secret}}}\n    budgets:")
    (project / "lanes.yaml").write_text(held)
    assert checks.notes(project / "lanes.yaml") == [SEARCH_NOTE]
    (project / "lanes.yaml").write_text(held.replace("    budgets:", "    web_search: false\n    budgets:"))
    assert checks.notes(project / "lanes.yaml") == []
    (project / "lanes.yaml").write_text(LANES)                     # no credential: no route to a model, no note
    assert checks.notes(project / "lanes.yaml") == []


def test_notes_on_a_file_that_does_not_load_are_empty(project):
    (project / "lanes.yaml").write_text("version: 9\n")
    assert checks.notes(project / "lanes.yaml") == []
```

Append to `engine/tests/test_cli.py`:

```python
def test_check_prints_notes_after_nothing_wrong_and_they_do_not_change_its_status(airlock, monkeypatch):
    monkeypatch.setattr(checks, "notes", lambda path: ["lane toy: something to know"])
    code, out, err = airlock("check")
    first, *rest = out.splitlines()
    assert code == 0 and first.endswith("nothing wrong") and rest == ["note: lane toy: something to know"] and err == ""
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_worker.py engine/tests/test_lanes.py engine/tests/test_stages_worker.py images/tests/test_policies.py engine/tests/test_checks.py engine/tests/test_cli.py -q`
Expected: FAIL: `module 'airlock_engine.worker' has no attribute 'NO_FETCH'`, a `LaneError` naming `web_search`, `'Lane' object has no attribute 'web_search'`, a `KeyError: 'rules'`, and `module 'airlock_engine.checks' has no attribute 'notes'`.

- [ ] **Step 3: The launch flags, and the lane's search setting**

In `engine/src/airlock_engine/worker.py`, add the constants (use the exact flag Task 1 recorded if it differs) and the new `command`:

```python
# Web fetch connects from inside the sandbox, which can reach only the model's host, so it could never work:
# it is off for every worker. Web search runs on the provider's side, inside the call to the model, and is
# the lane's choice (web_search, on by default). With it on, what a worker can read may go into its queries.
NO_FETCH = ("--disallowedTools", "WebFetch")
NO_WEB = ("--disallowedTools", "WebSearch", "WebFetch")


def command(prompt: str, *, program: Sequence[str] = ("claude",), model: str | None = None, max_turns: int = 60,
            resume: str | None = None, web_search: bool = True) -> list[str]:
    """The command line for one run of the worker. The model's name is passed as written."""
    argv = [*program, "-p", prompt, "--output-format", "stream-json", "--verbose",
            "--dangerously-skip-permissions", "--max-turns", str(max_turns)]
    if model:
        argv += ["--model", model]
    if resume:
        argv += ["--resume", resume]
    # Last: the flag takes a list, and nothing after it can be taken for part of that list.
    return [*argv, *(NO_FETCH if web_search else NO_WEB)]
```

The scripted stand-ins are given the same arguments and ignore them.

In `engine/src/airlock_engine/lanes.py`, add to `Lane`, straight after `credential`:

```python
    web_search: bool = True   # Claude Code's web search, which runs at the provider; web fetch is off for every worker
```

In `engine/src/airlock_engine/stages/implement.py`, in `run`, the call to `worker.command` gains `web_search=ctx.lane.web_search`:

```python
    argv = worker.command(plan["text"], program=settings.get("program", ["claude"]), model=settings.get("model"),
                          max_turns=settings.get("max_turns", 60), resume=None if plan["fresh"] else ctx.session_id,
                          web_search=ctx.lane.web_search)
```

- [ ] **Step 4: The provider profiles**

In both `images/providers/airlock-model.json` and `images/providers/airlock-model-key.json`, replace the line `"access": "full",` in the endpoint with the `rules` member below. The list is Task 1's `MODEL_RULES`; what is written here is what the meter spike saw Claude Code 2.1.314 call, and Task 1 confirms or corrects it.

```json
      "rules": [
        {"allow": {"method": "POST", "path": "/v1/messages"}},
        {"allow": {"method": "HEAD", "path": "/api/hello"}},
        {"allow": {"method": "GET", "path": "/api/hello"}},
        {"allow": {"method": "GET", "path": "/api/claude_code/settings"}},
        {"allow": {"method": "GET", "path": "/api/claude_code/policy_limits"}},
        {"allow": {"method": "GET", "path": "/api/claude_cli/bootstrap"}},
        {"allow": {"method": "POST", "path": "/api/event_logging/v2/batch"}},
        {"allow": {"method": "POST", "path": "/api/eval/*"}},
        {"allow": {"method": "GET", "path": "/mcp-registry/v0/servers"}}
      ],
```

Nothing is sent to the gateway by this step. The gateway's copy of a profile is brought up to date by the session's own code the next time a worker with that kind of credential is opened, which first happens in Task 24 with Andy.

If Task 1 found that a provider endpoint cannot carry path rules, skip this step, leave `access: full`, change the test in Step 1 to assert `endpoint["access"] == "full"` with a comment naming the finding, and add this note to `checks.notes` for every lane that has a credential: `lane NAME: API paths are not narrowed at the gateway; the Files and Batches APIs are reachable from a worker`.

- [ ] **Step 5: Notes from `airlock check`**

`engine/src/airlock_engine/forge.py`, add to `GitHub`:

```python
    def actions_enabled(self, name: str) -> bool | None:
        """Whether GitHub Actions is switched on for the repo. None when it cannot be asked."""
        try:
            return json.loads(self._gh("api", f"repos/{name}/actions/permissions")).get("enabled") is True
        except (Unreachable, Fault, ValueError, AttributeError):
            return None
```

`engine/src/airlock_engine/checks.py`: add `from collections.abc import Callable` and `forge` to the package import, and:

```python
def notes(path: Path, *, actions: Callable[[str], bool | None] | None = None) -> list[str]:
    """Things a person should know that do not stop a run. Empty when the lane file cannot be loaded."""
    try:
        config = lanes.load(path)
    except lanes.LaneError:
        return []
    found: list[str] = []
    for name, lane in config.lanes.items():
        if lane.repo.forge == "github" and lane.repo.allow_workflows:
            # Asked only for a lane that allows workflows: check otherwise starts and reaches nothing.
            enabled = (actions or forge.GitHub().actions_enabled)(lane.repo.name)
            if enabled is not False:
                state = "Actions is on" if enabled else "whether Actions is on could not be asked"
                found.append(f"lane {name}: workflows are allowed and {state} for {lane.repo.name}; "
                             "a workflow a worker commits would run outside any sandbox")
        if lane.credential is not None and lane.web_search:
            # The accepted risk of search, said where a person sets up a lane. No credential: no model, no search.
            found.append(f"lane {name}: web search is on; a worker can put what it can read (the repo and the spec, "
                         "never the hidden tests or the credential) into search queries; set web_search: false to stop it")
    return found
```

`engine/src/airlock_engine/cli.py`, the `check` branch of `_main`:

```python
    if args.command == "check":
        if found := checks.problems(args.lanes):
            return _fail(*found)
        _say(f"{args.lanes}: nothing wrong")
        for note in checks.notes(args.lanes):
            _say(f"note: {note}")
        return 0
```

- [ ] **Step 6: Run the tests**

```bash
uv run pytest -q
uv run pytest -m sandbox images/tests/test_sandbox_exec.py -q
```

Expected: PASS both. `profile lint` registers nothing. An existing test that runs `check` on a lane with a credential now also sees the search note after `nothing wrong`; add it to what that test expects, and do not switch search off in its lane to hide it.

- [ ] **Step 7: The contract and the notes**

In `docs/interfaces.md`, in the `check` row of the command table, append: "After `nothing wrong` it prints notes, each starting `note:`; a note never changes the exit status." In "A lane file", add after the `credential` line:

```yaml
    web_search: true                         # optional; false switches Claude Code's web search off for this lane's workers
```

and after the lane-file paragraphs:

```markdown
`web_search` (default `true`) lets a lane's workers use Claude Code's web search. It runs on the model provider's side, inside the call to the model, so it needs no way out of the sandbox, and each search costs a cent on top of the tokens. With it on, a worker can put what it can read, the repo and the spec, into search queries: an accepted risk, which `airlock check` notes for every lane that can reach a model. The hidden tests and the credential are never in a worker's sandbox. Web fetch is off for every worker: it would fetch from inside the sandbox, which can reach only the model's host.
```

In `docs/openshell-notes.md`, in "The token stays outside the sandbox", replace the bullet about `enforce` with:

```markdown
- The endpoint's enforcement is `enforce`, and it carries a list of allowed method and path pairs in place of `access: full`: `POST /v1/messages` and the handful of `/api/` and `/mcp-registry/` paths Claude Code 2.1.314 calls when it starts. The Files and Batches APIs are not on it. Claude Code is started with web fetch disallowed, always: it fetches from inside the sandbox, which can reach only this host. Web search is disallowed only on a lane with `web_search: false`; it runs at the provider, inside `POST /v1/messages`, and needs no path of its own.
```

- [ ] **Step 8: Commit**

```bash
uv run python tools/check_generic.py
git add engine images docs
git commit -m "Web fetch off for every worker, web search a lane's choice; the model providers allow only Claude Code's own paths; check prints notes

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 15: The harness knows its own source hash, and the scorecard carries it

Teammate C, worktree `airlock-wt/p4-image`, branch `track/image` (cut from `piece4-hardening` after Task 6). For every sandbox or image step in Tasks 15 and 16, `export AIRLOCK_IMAGE=airlock-base:image` first.

**Files:**
- Modify: `harness/src/airlock_harness/scorecard.py`
- Create: `images/src/airlock_sandbox/image.py`
- Modify: `docs/interfaces.md`
- Test: `harness/tests/test_scorecard.py`, `images/tests/test_image.py`

**Interfaces:**
- Produces:
  - `scorecard.source_hash(package: Path | None = None) -> str`: `sha256:` and 64 hex digits over the names and bytes of every `.py` file of the installed `airlock_harness` package.
  - A scorecard's `harness_version` is that hash.
  - `image.harness_hash() -> str`: the same figure, worked out by the sandbox package from the checkout's `harness/src/airlock_harness`.

- [ ] **Step 1: Write the failing tests**

Append to `harness/tests/test_scorecard.py` (use that file's own way of getting a loaded project; `project.load()` and `project.build` are what `conftest.py` gives):

```python
def test_the_source_hash_names_exactly_the_packages_python_files(tmp_path):
    from airlock_harness import scorecard
    package = tmp_path / "pkg"
    (package / "sub").mkdir(parents=True)
    (package / "a.py").write_text("A = 1\n")
    (package / "sub" / "b.py").write_text("B = 2\n")
    first = scorecard.source_hash(package)
    assert re.fullmatch(r"sha256:[0-9a-f]{64}", first)
    (package / "__pycache__").mkdir()
    (package / "__pycache__" / "a.cpython-314.pyc").write_bytes(b"\0")
    (package / "notes.txt").write_text("not source\n")
    assert scorecard.source_hash(package) == first                  # only .py files count
    (package / "sub" / "b.py").write_text("B = 3\n")
    changed = scorecard.source_hash(package)
    (package / "sub" / "b.py").rename(package / "sub" / "c.py")
    assert len({first, changed, scorecard.source_hash(package)}) == 3    # content and names both count


def test_a_scorecard_carries_the_hash_of_the_harness_that_made_it(project):
    from airlock_harness import scorecard
    project.add()
    card = scorecard.run_suite(project.load(), project.build, build_label="x", seed=0)
    assert card.harness_version == scorecard.source_hash() and card.harness_version.startswith("sha256:")
```

(Add `import re` to that file if it is not there.)

`images/tests/test_image.py`:

```python
from airlock_harness import scorecard
from airlock_sandbox import image


def test_the_sandbox_package_and_the_harness_agree_on_the_harness_hash():
    assert image.harness_hash() == scorecard.source_hash()
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest harness/tests/test_scorecard.py images/tests/test_image.py -q`
Expected: FAIL, `module 'airlock_harness.scorecard' has no attribute 'source_hash'` and `cannot import name 'image'`.

- [ ] **Step 3: Write them**

In `harness/src/airlock_harness/scorecard.py`, remove `__version__` from the package import, add the function after `holdouts_hash`, and in `run_suite`'s `Scorecard(...)` call change `harness_version=__version__` to `harness_version=source_hash()`:

```python
def source_hash(package: Path | None = None) -> str:
    """Identifies the harness's own source: every .py file of the package, by name and content. The same files
    are in a checkout and in an image built from it, so each side can work the figure out for itself."""
    package = Path(__file__).parent if package is None else Path(package)
    digest = hashlib.sha256()
    for path in sorted(package.rglob("*.py")):
        digest.update(path.relative_to(package).as_posix().encode() + b"\0")
        digest.update(path.read_bytes() + b"\0")
    return "sha256:" + digest.hexdigest()
```

`images/src/airlock_sandbox/image.py`:

```python
"""The sandbox image: which harness it was built from, and whether that is the harness in this checkout."""
from __future__ import annotations

import hashlib
from pathlib import Path

from . import paths

HARNESS = paths.HERE.parent / "harness" / "src" / "airlock_harness"


def harness_hash(package: Path = HARNESS) -> str:
    """The harness's source hash, as airlock_harness.scorecard.source_hash works it out. The sandbox package
    does not depend on the harness, so the few lines are repeated here; a test holds the two together."""
    digest = hashlib.sha256()
    for path in sorted(package.rglob("*.py")):
        digest.update(path.relative_to(package).as_posix().encode() + b"\0")
        digest.update(path.read_bytes() + b"\0")
    return "sha256:" + digest.hexdigest()
```

- [ ] **Step 4: Run the tests**

Run: `uv run pytest harness images -q`
Expected: PASS. `airlock-harness --version` still prints `0.1.0`; only the scorecard changed.

- [ ] **Step 5: The contract**

In `docs/interfaces.md`, "The scorecard": change the example's `"harness_version": "0.1.0"` to `"harness_version": "sha256:..."` and add the bullet:

```markdown
- `harness_version` is a hash of the harness's own source: the names and contents of the package's `.py` files. An image carries the same figure as a label, so a scorecard says which harness judged it.
```

- [ ] **Step 6: Commit**

```bash
uv run python tools/check_generic.py
git add harness images docs/interfaces.md
git commit -m "The scorecard carries a hash of the harness source in place of a fixed version

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 16: A pinned image that says what it was built from; every run records it

Done-when 7, with the note Task 17 adds to `airlock check`.

**Files:**
- Modify: `images/Dockerfile`, `images/src/airlock_sandbox/image.py`, `images/src/airlock_sandbox/launcher.py` (`build_image` only), `engine/src/airlock_engine/sandboxes.py` (new `Real.image`), `engine/src/airlock_engine/stages/prepare.py`, `engine/tests/engine_helpers.py` (new `FakeSandboxes.image`)
- Modify: `docs/interfaces.md`, `docs/openshell-notes.md`, `README.md`
- Test: `images/tests/test_image.py`, `engine/tests/test_stages_host.py`, `images/tests/test_sandbox_exec.py`

**Interfaces:**
- Consumes: `image.harness_hash()` (Task 15).
- Produces:
  - `image.LABEL = "airlock.harness_hash"`.
  - `image.build(name: str = paths.IMAGE) -> str`: builds the image with the label; `launcher.build_image()` calls it.
  - `image.inspect(name: str = paths.IMAGE) -> dict`: `{"name", "id", "harness_hash"}`; `id` and `harness_hash` are `None` when Docker has no such image or cannot be asked.
  - `image.stale(name: str = paths.IMAGE) -> str | None`: one line saying why the image should be rebuilt, or `None`.
  - `sandboxes.Real.image() -> dict` (what `inspect` gives).
  - `prepare` output gains `image`: that dict.

- [ ] **Step 1: Write the failing tests**

Append to `images/tests/test_image.py`:

```python
import json
import re
import subprocess

import pytest

from airlock_sandbox import paths

DOCKERFILE = (paths.HERE / "Dockerfile").read_text()


def test_the_base_image_is_named_by_digest_and_every_tool_by_an_exact_version():
    assert re.search(r"^FROM nvcr\.io/nvidia/base/ubuntu:24\.04@sha256:[0-9a-f]{64}$", DOCKERFILE, re.M)
    assert re.search(r"ghcr\.io/astral-sh/uv:0\.12\.13@sha256:[0-9a-f]{64}", DOCKERFILE)
    assert "uv python install 3.14.7" in DOCKERFILE and "claude-code@2.1.314" in DOCKERFILE
    assert "node-v22.11.0-linux-$node_arch.tar.xz" in DOCKERFILE and "linux-arm64" not in DOCKERFILE
    assert re.search(r"arm64\) node_arch=arm64", DOCKERFILE) and re.search(r"amd64\) node_arch=x64", DOCKERFILE)
    assert f"LABEL {image.LABEL}=$HARNESS_HASH" in DOCKERFILE


def docker(answer: dict | None, code: int = 0):
    def run(argv, **kwargs):
        assert argv[:3] == ["docker", "image", "inspect"]
        return subprocess.CompletedProcess(argv, code, json.dumps([answer] if answer else []).encode(), b"")
    return run


def test_inspect_gives_the_images_id_and_label_and_nones_when_there_is_no_image(monkeypatch):
    monkeypatch.setattr(image.subprocess, "run", docker({"Id": "sha256:abc", "Config": {"Labels": {image.LABEL: "sha256:old"}}}))
    assert image.inspect("airlock-base:dev") == {"name": "airlock-base:dev", "id": "sha256:abc", "harness_hash": "sha256:old"}
    monkeypatch.setattr(image.subprocess, "run", docker({"Id": "sha256:abc", "Config": {"Labels": None}}))
    assert image.inspect("x")["harness_hash"] is None
    monkeypatch.setattr(image.subprocess, "run", docker(None, code=1))
    assert image.inspect("x") == {"name": "x", "id": None, "harness_hash": None}

    def no_docker(argv, **kwargs):
        raise FileNotFoundError("docker")

    monkeypatch.setattr(image.subprocess, "run", no_docker)
    assert image.inspect("x") == {"name": "x", "id": None, "harness_hash": None}


@pytest.mark.parametrize("label, said", [("same", None), ("sha256:old", "older harness"), (None, "no harness label")])
def test_an_image_is_stale_when_its_label_is_not_this_checkouts_harness(monkeypatch, label, said):
    label = image.harness_hash() if label == "same" else label
    monkeypatch.setattr(image.subprocess, "run", docker({"Id": "sha256:abc", "Config": {"Labels": {image.LABEL: label} if label else {}}}))
    found = image.stale("airlock-base:dev")
    assert (found is None) if said is None else (said in found and "airlock-sandbox build-image" in found)


def test_an_image_that_is_not_built_is_stale_too(monkeypatch):
    monkeypatch.setattr(image.subprocess, "run", docker(None, code=1))
    assert "is not built" in image.stale("airlock-base:dev")


def test_build_passes_the_harness_hash_as_a_build_argument(monkeypatch):
    seen: list[list[str]] = []
    monkeypatch.setattr(image.subprocess, "run", lambda argv, **kwargs: seen.append(argv) or subprocess.CompletedProcess(argv, 0))
    assert image.build("airlock-base:t") == "airlock-base:t"
    (argv,) = seen
    assert argv[:2] == ["docker", "build"] and argv[argv.index("-t") + 1] == "airlock-base:t"
    assert argv[argv.index("--build-arg") + 1] == f"HARNESS_HASH={image.harness_hash()}"
```

In `engine/tests/engine_helpers.py`, add to `FakeSandboxes`:

```python
    def image(self) -> dict:
        return {"name": "airlock-base:test", "id": "sha256:feed", "harness_hash": "sha256:cafe"}
```

Append to `engine/tests/test_stages_host.py`:

```python
def test_prepare_records_the_image_the_run_will_use(project, tmp_path):
    from engine_helpers import FakeSandboxes
    ctx = make_context(project, sandboxes=FakeSandboxes(tmp_path / "sandboxes"))
    _, output = run(ctx, "prepare")
    assert output["image"] == {"name": "airlock-base:test", "id": "sha256:feed", "harness_hash": "sha256:cafe"}
```

`prepare` now asks the sandboxes for the image, so every existing test in this file that runs `prepare` needs a fake. Three build their context with no sandboxes: two `prepare` tests and the `deliverable` helper that every deliver test uses. Change the file's import line `from engine_helpers import TICKET, git, make_context` to

```python
from engine_helpers import TICKET, FakeSandboxes, git, make_context
```

(and drop the local import from the new test above), then replace the two tests' openings and the helper's first line:

```python
def test_prepare_makes_a_clean_clone_with_the_tickets_branch_at_the_base(project, tmp_path):
    ctx = make_context(project, sandboxes=FakeSandboxes(tmp_path / "sandboxes"))
```

```python
def test_prepare_pushes_nothing(project, tmp_path):
    run(make_context(project, sandboxes=FakeSandboxes(tmp_path / "sandboxes")), "prepare")
```

```python
def deliverable(project, tmp_path):
    ctx = make_context(project, sandboxes=FakeSandboxes(tmp_path / "sandboxes"))
```

The rest of each stays as it is.

Append to `images/tests/test_sandbox_exec.py`:

```python
def test_the_built_image_says_which_harness_it_holds_and_the_harness_in_it_agrees():
    from airlock_sandbox import image
    assert image.stale() is None, "rebuild the image first: uv run airlock-sandbox build-image"
    code = "from airlock_harness import scorecard; print(scorecard.source_hash())"
    with openshell.sandbox("airlock-img", image=paths.IMAGE, policy=paths.POLICIES / "validator.yaml") as sb:
        inside = openshell.exec(sb, ["/opt/airlock/venv/bin/python", "-c", code]).stdout.decode().strip()
        tools = openshell.exec(sb, ["sh", "-c", "python3 --version; node --version; claude --version; uv --version"])
    assert inside == image.inspect()["harness_hash"] == image.harness_hash()
    said = tools.stdout.decode()
    assert "Python 3.14.7" in said and "v22.11.0" in said and "2.1.314" in said and "uv 0.12.13" in said
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest images/tests/test_image.py engine/tests/test_stages_host.py -q`
Expected: FAIL: the Dockerfile test on its first assertion, `module 'airlock_sandbox.image' has no attribute 'inspect'`, `KeyError: 'image'`.

- [ ] **Step 3: Pin the Dockerfile**

Find the two digests. They are the multi-platform index digests, so the same line builds on arm64 and amd64:

```bash
docker buildx imagetools inspect nvcr.io/nvidia/base/ubuntu:24.04 --format '{{json .Manifest.Digest}}'
docker buildx imagetools inspect ghcr.io/astral-sh/uv:0.12.13 --format '{{json .Manifest.Digest}}'
```

Each prints one `"sha256:…"`. `images/Dockerfile`, whole, with those two values in place of `BASE_DIGEST` and `UV_DIGEST`:

```dockerfile
# Every input is named exactly, so the same checkout builds the same image.
# The base and uv are named by digest; to move either, replace its digest (docs/openshell-notes.md says how).
FROM nvcr.io/nvidia/base/ubuntu:24.04@BASE_DIGEST
USER root
ARG TARGETARCH

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git tar xz-utils util-linux procps \
 && rm -rf /var/lib/apt/lists/*

COPY --from=ghcr.io/astral-sh/uv:0.12.13@UV_DIGEST /uv /usr/local/bin/uv
ENV UV_PYTHON_INSTALL_DIR=/opt/python UV_LINK_MODE=copy
RUN uv python install 3.14.7 \
 && ln -s "$(uv python find 3.14.7)" /usr/local/bin/python3

# Node for the architecture being built, not arm64 only.
RUN case "$TARGETARCH" in \
      arm64) node_arch=arm64 ;; \
      amd64) node_arch=x64 ;; \
      *) echo "no Node build for architecture '$TARGETARCH'" >&2; exit 1 ;; \
    esac \
 && curl -fsSL "https://nodejs.org/dist/v22.11.0/node-v22.11.0-linux-$node_arch.tar.xz" \
  | tar -xJ --strip-components=1 -C /usr/local \
 && npm install -g @anthropic-ai/claude-code@2.1.314 \
 && claude --version

COPY harness /opt/airlock/src/harness
RUN uv venv /opt/airlock/venv --python 3.14.7 \
 && uv pip install --python /opt/airlock/venv/bin/python /opt/airlock/src/harness \
 && ln -s /opt/airlock/venv/bin/airlock-harness /usr/local/bin/airlock-harness \
 && airlock-harness --version

RUN mkdir -p /sandbox && chown 1000:1000 /sandbox && chmod -R a+rX /opt

# Which harness source this image was built from: a hash of its .py files, given by the build command.
ARG HARNESS_HASH=unknown
LABEL airlock.harness_hash=$HARNESS_HASH
```

`procps` is named because the worker session's supervisor and its command-ending script use `pgrep` and `pkill`; the base image has had them so far, and naming the package keeps that from depending on the base. If `uv python install 3.14.7` reports that version is not available for the platform, stop and ask Andy before choosing another; the version is part of what is pinned.

- [ ] **Step 4: Write the rest of `image.py`**

Add `import json` and `import subprocess` to its imports, and:

```python
LABEL = "airlock.harness_hash"


def build(name: str = paths.IMAGE) -> str:
    """Build the local Docker image OpenShell starts sandboxes from, labelled with the harness it holds."""
    subprocess.run(["docker", "build", "-f", str(paths.HERE / "Dockerfile"), "-t", name,
                    "--build-arg", f"HARNESS_HASH={harness_hash()}", str(paths.HERE.parent)], check=True)
    return name


def inspect(name: str = paths.IMAGE) -> dict:
    """The image's id and the harness hash it was labelled with. Both are None when Docker has no such image
    or cannot be asked."""
    found = {"name": name, "id": None, "harness_hash": None}
    try:
        proc = subprocess.run(["docker", "image", "inspect", name], capture_output=True, stdin=subprocess.DEVNULL,
                              timeout=60)
        (said,) = json.loads(proc.stdout) if proc.returncode == 0 else [None]
        labels = (said.get("Config") or {}).get("Labels") or {}
        found.update(id=said["Id"], harness_hash=labels.get(LABEL))
    except (OSError, subprocess.TimeoutExpired, ValueError, AttributeError, KeyError, TypeError):
        pass
    return found


def stale(name: str = paths.IMAGE) -> str | None:
    """Why the image should be rebuilt, in one line, or None when it holds this checkout's harness."""
    found = inspect(name)
    if found["id"] is None:
        return f"the sandbox image {name} is not built; run `airlock-sandbox build-image`"
    if found["harness_hash"] is None:
        return f"the sandbox image {name} has no harness label; run `airlock-sandbox build-image`"
    if found["harness_hash"] != harness_hash():
        return f"the sandbox image {name} holds an older harness than this checkout; run `airlock-sandbox build-image`"
    return None
```

In `images/src/airlock_sandbox/launcher.py`, replace `build_image` with:

```python
def build_image() -> str:
    """Build the local Docker image OpenShell starts sandboxes from."""
    return image.build()
```

and add `image` to the package import there (`from . import guard, image, openshell, paths, session, transfer`).

- [ ] **Step 5: `prepare` records the image**

`engine/src/airlock_engine/sandboxes.py`: add `image` to the import from `airlock_sandbox` and this method to `Real`:

```python
    def image(self) -> dict:
        """The image sandboxes start from: its name, its id, and the harness hash it is labelled with."""
        return image.inspect()
```

`engine/src/airlock_engine/stages/prepare.py`, the new `run`:

```python
def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    clone = ctx.folder / "clone.git"
    base = ctx.services.forge.clone(ctx.lane.repo.name, ctx.lane.repo.base, clone)
    branch = f"ticket/{ctx.run_id}"
    gitio.set_branch(clone, branch, base)
    # Which image this run's sandboxes start from, so a result can be traced to the harness that judged it.
    return "ready", {"clone": str(clone), "branch": branch, "base_commit": base,
                     "image": ctx.services.sandboxes.image()}
```

- [ ] **Step 6: Run the tests, build, and run the sandbox test**

```bash
uv run pytest -q
export AIRLOCK_IMAGE=airlock-base:image
uv run airlock-sandbox build-image
docker image inspect airlock-base:image --format '{{index .Config.Labels "airlock.harness_hash"}}'
uv run pytest -m sandbox images/tests/test_sandbox_exec.py images/tests/test_sandbox_validate.py -q && openshell sandbox list
```

Expected: the default suite passes; the build succeeds; the label is `sha256:` and 64 hex digits; the sandbox tests pass; `No sandboxes found.` The MicroVM driver keeps a cached root disk for an image name: this track's name is new, so its first sandbox takes about 30 seconds.

- [ ] **Step 7: The contract, the notes, the README**

`docs/interfaces.md`: in the stage table's `prepare` row nothing changes; after the ledger's event table add: "A `prepare` output holds `image`: the sandbox image's `name`, its `id`, and the `harness_hash` it is labelled with (the last two null when Docker could not say)."

`docs/openshell-notes.md`, replace the section "Versions in the image" with:

```markdown
## Versions in the image

| Tool | Version | Pinned by |
|---|---|---|
| Base | `nvcr.io/nvidia/base/ubuntu:24.04` | digest in the `FROM` line |
| uv | 0.12.13 | digest in the `COPY --from` line |
| Python | 3.14.7 | `uv python install 3.14.7` |
| Node | 22.11.0 | the download URL, for the architecture being built (`arm64` or `x64`) |
| Claude Code | 2.1.314 | `npm install -g @anthropic-ai/claude-code@2.1.314` |
| git | 2.43.0 | the base image |
| airlock-harness | the checkout's | label `airlock.harness_hash` |

To move the base or uv: `docker buildx imagetools inspect <image>:<tag> --format '{{json .Manifest.Digest}}'`, put the digest in the Dockerfile, rebuild, and run the sandbox tests. Packages installed with `apt-get` are whatever the pinned base's package lists give on the day of the build; they are not pinned one by one.

The image carries the label `airlock.harness_hash`: a hash of the harness source it was built from. `airlock check` notes when it differs from the checkout's, and every run records the image's id and label in its `prepare` output.
```

`README.md`: wherever it tells the reader to build the image, or at the end of its set-up section if it does not, add:

```markdown
Build the sandbox image before the sandbox tests or a run, and again whenever the harness changes: `uv run airlock-sandbox build-image`. `uv run airlock check` notes when the image is older than the harness in the checkout. To use an image under another name, set `AIRLOCK_IMAGE`.
```

- [ ] **Step 8: Commit**

```bash
uv run python tools/check_generic.py
git add images engine docs README.md
git commit -m "A pinned image, labelled with the harness it holds; prepare records the image a run uses

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 17: Bring the tracks together, and turn the seal on in the launcher

Lead, in `airlock-wt/piece4`, when Tasks 9, 14 and 16 are committed and reviewed.

**Files:**
- Modify (merge): `engine/tests/engine_helpers.py`, `engine/src/airlock_engine/sandboxes.py`, `images/tests/test_policies.py`, `images/tests/test_launcher.py`
- Modify: `images/src/airlock_sandbox/launcher.py` (`HARNESS`, `MUTANTS`), `engine/src/airlock_engine/checks.py` (`notes`)
- Test: `images/tests/test_launcher.py`, `engine/tests/test_checks.py`

**Interfaces:**
- Consumes: `airlock-harness run --seal` (Task 8), `image.stale()` (Task 16), `checks.notes` (Task 14).
- Produces: the launcher always passes `--seal`; `checks.notes` gains the stale-image note; one image, `airlock-base:dev`, that holds everything.

- [ ] **Step 1: Merge the three tracks**

```bash
cd <workspace>/airlock-wt/piece4
git merge --no-ff track/seal -m "Merge track/seal: sealed scoring

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
git merge --no-ff track/transport
git merge --no-ff track/image
```

Give the second and third merges the same shape of message. Expected conflicts, and how each is settled:

- `engine/tests/engine_helpers.py`: keep every method. `FakeSandboxes` ends with `open_worker(bundle, …)` and `validate(bundle, …, max_mb, …)` from the transport track and `image()` from the image track.
- `engine/src/airlock_engine/sandboxes.py`: keep both tracks' methods; the import line is `from airlock_sandbox import image, launcher, openshell, owners, session`.
- `images/tests/test_policies.py`: created on two tracks; keep the tests of both, with one set of imports.
- `images/tests/test_launcher.py`: both the seal track (none expected) and the transport track changed the fake; keep the transport track's.
- `harness/src/airlock_harness/scorecard.py`: the seal track added `sealed` to the package import and gave `run_suite` its `seal` argument; the image track removed `__version__` from the same import line, added `source_hash` after `holdouts_hash`, and set `harness_version=source_hash()`. Keep both: the import line is `from . import generators, runner, sealed`, and `run_suite` keeps the seal track's signature and first lines with the image track's `harness_version=source_hash()`.
- `images/tests/test_sandbox_exec.py`: the transport track appended `test_the_gateway_accepts_both_provider_profiles_as_written`, the image track appended `test_the_built_image_says_which_harness_it_holds_and_the_harness_in_it_agrees`. Keep both tests, with one set of imports.
- `images/tests/test_sandbox_session.py`: the seal track appended `test_a_worker_cannot_see_the_harness_and_python_still_runs`, the transport track appended `test_a_worker_gets_its_repo_by_cloning_a_bundle_in_the_sandbox`. Keep both tests, with one set of imports.
- `docs/interfaces.md`, `docs/openshell-notes.md`: keep every track's paragraphs.

Then `uv sync && uv run pytest -q`. Expected: PASS. Fix nothing by deleting a test.

- [ ] **Step 2: Write the failing tests**

Append to `images/tests/test_launcher.py`:

```python
def test_the_harness_is_always_told_to_seal_the_program_under_test(fake, tmp_path):
    assert validate(tmp_path, mutants=True) == 0
    runs = [text for kind, text in (e for e in fake.log if e[0] == "exec") if "airlock-harness" in text]
    assert len(runs) == 2 and all(" --seal" in text for text in runs)
```

Append to `engine/tests/test_checks.py`:

```python
def test_a_stale_image_is_a_note(project, monkeypatch):
    from airlock_sandbox import image
    monkeypatch.setattr(image, "stale", lambda: "the sandbox image airlock-base:dev holds an older harness than this checkout; run `airlock-sandbox build-image`")
    assert checks.notes(project / "lanes.yaml") == [
        "the sandbox image airlock-base:dev holds an older harness than this checkout; run `airlock-sandbox build-image`"]
    monkeypatch.setattr(image, "stale", lambda: None)
    assert checks.notes(project / "lanes.yaml") == []
```

In `engine/tests/conftest.py`, add an autouse fixture so that no other test asks Docker anything:

```python
@pytest.fixture(autouse=True)
def the_image_is_not_asked_about(request, monkeypatch):
    if "sandbox" not in request.keywords and "meter" not in request.keywords and "real" not in request.keywords:
        from airlock_sandbox import image
        monkeypatch.setattr(image, "stale", lambda: None)
```

Run: `uv run pytest images/tests/test_launcher.py engine/tests/test_checks.py -q`
Expected: FAIL on both new tests.

- [ ] **Step 3: Turn the seal on, and note a stale image**

In `images/src/airlock_sandbox/launcher.py`:

```python
# --seal: the harness refuses to run a program it cannot seal, rather than run it beside the hidden tests.
HARNESS = ["airlock-harness", "run", "--seal", "--holdouts", "/sandbox/holdouts", "--build", "/sandbox/built",
           "--out", "/sandbox/out/scorecard.json"]
MUTANTS = ("airlock-harness mutants --seal --holdouts /sandbox/holdouts --good /sandbox/built --seed {seed} "
           "> /sandbox/out/mutants.json")
```

In `engine/src/airlock_engine/checks.py`, add `from airlock_sandbox import image` and, in `notes`, before `return found`:

```python
    if why := image.stale():
        found.append(why)
```

- [ ] **Step 4: One image, and every suite**

```bash
unset AIRLOCK_IMAGE
uv run pytest -q
uv run airlock-sandbox build-image
uv run airlock check --lanes examples/toy/lanes.yaml
uv run pytest -m sandbox -q
openshell sandbox list
docker image rm airlock-base:seal airlock-base:image
```

Expected: the default suite passes; `check` prints `nothing wrong` and no stale-image note (it may print a credential problem if Andy's files are not on this machine, as before); every sandbox test passes, piece 2's escape tests and piece 3's engine tests among them (`images/tests/test_sandbox_escape.py` makes no model call, but when Andy's token file is present it hands the token to the gateway provider the way the launcher does, so it runs with his go-ahead, as in piece 3; without it, deselect that file with `--deselect images/tests/test_sandbox_escape.py` and run it in Task 24); `No sandboxes found.` The first sandbox from the rebuilt `airlock-base:dev` may still start from the driver's cached disk: `test_the_built_image_says_which_harness_it_holds_and_the_harness_in_it_agrees` is the test that catches that. If it fails with an old hash inside the sandbox, see "Custom image" in `docs/openshell-notes.md`, clear the driver's cache as it says, and run again.

- [ ] **Step 5: Commit, and tidy the worktrees**

```bash
uv run python tools/check_generic.py
git add -A
git commit -m "The launcher always seals the program under test; check notes a stale image

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
git worktree remove ../p4-seal && git worktree remove ../p4-transport && git worktree remove ../p4-image
git branch -d track/seal track/transport track/image
```

---

### Task 18: The meter's books and its rules

The meter is optional and everything before this task works without it. This task is the part with no network in it: what the meter remembers, and how it decides. Task 19 puts it behind OpenShell's middleware protocol.

**Files:**
- Create: `engine/src/airlock_engine/meter/__init__.py`, `engine/src/airlock_engine/meter/store.py`, `engine/src/airlock_engine/meter/rules.py`
- Test: `engine/tests/test_meter_store.py`, `engine/tests/test_meter_rules.py`

**Interfaces:**
- Consumes: `prices.cost` (with `searches`), `prices.find` (Task 2); Task 1's finding on the tool types Claude Code sends.
- Produces:
  - `store.state_dir() -> Path`: `$AIRLOCK_STATE`, or `~/.local/state/airlock`.
  - `store.Store(folder: Path, *, clock: Callable[[], float] = time.time)`: `meter.db` and `meter.json` in `folder`. Methods: `now() -> float`, `day() -> str` (the local calendar day), `add(run_key, sandbox, usd) -> None`, `run_total(run_key) -> float` (all days), `day_total() -> float` (today, everything), `today() -> dict[str, float]` (today, by run), `beat(sandbox, run_key) -> None`, `beat_of(sandbox) -> tuple[str, float] | None` (its run key, and seconds since its last beat), `daily_usd() -> float | None`, `set_daily(usd: float | None) -> None`, `close()`. Attribute `offset_s: float` moves its clock.
  - `store.ConfigError(Exception)`: `meter.json` cannot be read.
  - `rules.STALE_AFTER_S = 120`; `rules.ALLOWED_TOOL_TYPES`; `rules.SEARCH_TYPE = "web_search_"`; `rules.MAX_BODY = 32 MiB`.
  - `rules.config_problem(config: dict) -> str | None`: what is wrong with a policy's `config` (`run_key`: text; `hard_usd`: a number above 0; `web_search`, if there: `true` or `false`).
  - `rules.searching(config: dict) -> bool`: whether the config says the lane has search on (`web_search` is `true`; absent is off).
  - `rules.decide(store, config: dict, sandbox: str) -> str | None`: the reason code for refusing a request from that sandbox, or `None`. Codes: `bad_config`, `unknown_sandbox`, `heartbeat_stale`, `daily_cap_exceeded`, `spend_cap_exceeded`, `meter_fault`.
  - `rules.body_refusal(body: bytes, *, search: bool = False) -> str | None`: `body_too_large`, `body_unreadable`, `model_unpriced`, `mcp_server_refused`, `server_tool_refused`, or `None`. With `search`, a tool whose `type` starts `SEARCH_TYPE` is let through; nothing else server-side ever is.
  - `rules.Usage(event_stream: bool)`: `.feed(data: bytes)`, `.end()`, `.usd() -> float` (tokens and searches), `.model`, `.searches: int`, `.countable: bool` (false when the reply cannot be read as one JSON object, or as events whose data are JSON objects, when a whole reply was cut off at `MAX_BODY`, or when a search count is there and cannot be read).

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_meter_store.py`:

```python
import json
import sqlite3
from datetime import datetime

import pytest

from airlock_engine.meter import store


class Clock:
    def __init__(self, when: str):
        self.at = datetime.fromisoformat(when).timestamp()

    def __call__(self) -> float:
        return self.at


@pytest.fixture
def clock():
    return Clock("2026-12-05T23:50:00")


@pytest.fixture
def books(tmp_path, clock):
    held = store.Store(tmp_path, clock=clock)
    yield held
    held.close()


def test_spend_adds_up_by_run_and_by_day_and_survives_a_restart(books, tmp_path, clock):
    books.add("p:T-001-1", "airlock-worker-aa11", 0.40)
    books.add("p:T-001-1", "airlock-worker-bb22", 0.35)        # a second sandbox of the same ticket
    books.add("q:T-007-1", "airlock-worker-cc33", 1.00)
    assert books.run_total("p:T-001-1") == pytest.approx(0.75) and books.day_total() == pytest.approx(1.75)
    assert books.today() == {"p:T-001-1": pytest.approx(0.75), "q:T-007-1": pytest.approx(1.00)}
    books.close()
    again = store.Store(tmp_path, clock=clock)
    assert again.run_total("p:T-001-1") == pytest.approx(0.75)
    again.close()


def test_the_day_turns_at_local_midnight_and_a_runs_total_does_not(books, clock):
    books.add("p:T-001-1", "airlock-worker-aa11", 0.40)
    assert books.day() == "2026-12-05"
    clock.at += 15 * 60                                        # ten past midnight
    assert books.day() == "2026-12-06" and books.day_total() == 0.0
    assert books.run_total("p:T-001-1") == pytest.approx(0.40)
    books.offset_s = -30 * 60                                  # the test clock, moved back across midnight
    assert books.day() == "2026-12-05" and books.day_total() == pytest.approx(0.40)


def test_a_beat_is_remembered_with_its_run_and_its_age(books, clock):
    assert books.beat_of("airlock-worker-aa11") is None
    books.beat("airlock-worker-aa11", "p:T-001-1")
    clock.at += 45
    assert books.beat_of("airlock-worker-aa11") == ("p:T-001-1", pytest.approx(45))
    books.beat("airlock-worker-aa11", "p:T-001-1")
    assert books.beat_of("airlock-worker-aa11")[1] == pytest.approx(0)


def test_the_daily_limit_is_read_afresh_each_time_and_set_whole(books, tmp_path):
    assert books.daily_usd() is None                           # no file: no limit
    books.set_daily(40)
    assert json.loads((tmp_path / "meter.json").read_text()) == {"daily_usd": 40.0} and books.daily_usd() == 40.0
    (tmp_path / "meter.json").write_text('{"daily_usd": 55}')  # edited by hand: seen at once
    assert books.daily_usd() == 55.0
    books.set_daily(None)
    assert books.daily_usd() is None
    assert [p.name for p in tmp_path.iterdir() if "meter.json" in p.name] == ["meter.json"]   # no .meter.json.PID left


@pytest.mark.parametrize("text", ['{"daily_usd": 4', '{"daily_usd": "lots"}', '{"daily_usd": -1}', "[]", ""])
def test_a_config_file_that_cannot_be_read_is_an_error_and_never_no_limit(books, tmp_path, text):
    (tmp_path / "meter.json").write_text(text)
    with pytest.raises(store.ConfigError):
        books.daily_usd()


def test_a_damaged_database_is_an_error_on_every_question(tmp_path, clock):
    (tmp_path / "meter.db").write_bytes(b"this is not a database" * 100)
    with pytest.raises(sqlite3.Error):
        store.Store(tmp_path, clock=clock).day_total()
```

`engine/tests/test_meter_rules.py`:

```python
import gzip
import json
import sqlite3

import pytest

from airlock_engine import prices
from airlock_engine.meter import rules, store

OK = {"run_key": "p:T-001-1", "hard_usd": 3.0}
SANDBOX = "airlock-worker-aa11"


@pytest.fixture
def books(tmp_path):
    now = [1_800_000_000.0]
    held = store.Store(tmp_path, clock=lambda: now[0])
    held.tick = lambda seconds: now.__setitem__(0, now[0] + seconds)
    held.beat(SANDBOX, OK["run_key"])
    yield held
    held.close()


def test_a_known_sandbox_with_a_fresh_beat_and_room_in_every_budget_is_let_through(books):
    assert rules.decide(books, OK, SANDBOX) is None


def test_each_refusal_has_its_own_reason_code(books):
    assert rules.decide(books, OK, "airlock-worker-zz99") == "unknown_sandbox"
    assert rules.decide(books, OK | {"run_key": "someone:elses"}, SANDBOX) == "unknown_sandbox"
    books.tick(rules.STALE_AFTER_S + 1)
    assert rules.decide(books, OK, SANDBOX) == "heartbeat_stale"
    books.beat(SANDBOX, OK["run_key"])
    books.add(OK["run_key"], SANDBOX, 2.99)
    assert rules.decide(books, OK, SANDBOX) is None
    books.add(OK["run_key"], "airlock-worker-bb22", 0.01)      # the ticket's other sandbox takes it to the cap
    assert rules.decide(books, OK, SANDBOX) == "spend_cap_exceeded"
    books.set_daily(2.50)
    assert rules.decide(books, OK, SANDBOX) == "daily_cap_exceeded"      # the daily limit is said first


def test_the_daily_limit_stops_every_sandbox_whatever_its_own_budget(books):
    books.set_daily(1.00)
    books.add("q:T-007-1", "airlock-worker-cc33", 1.00)        # another lane, another ticket
    assert rules.decide(books, OK, SANDBOX) == "daily_cap_exceeded"
    books.set_daily(5.00)                                      # raised: takes effect at once
    assert rules.decide(books, OK, SANDBOX) is None


@pytest.mark.parametrize("config", [{}, {"run_key": "x"}, {"run_key": "", "hard_usd": 1}, {"run_key": "x", "hard_usd": 0},
                                    {"run_key": "x", "hard_usd": "3"}, {"run_key": 7, "hard_usd": 1},
                                    {"run_key": "x", "hard_usd": True}, {"run_key": "x", "hard_usd": 1, "web_search": "yes"},
                                    {"run_key": "x", "hard_usd": 1, "web_search": 1}])
def test_a_policy_config_the_meter_cannot_use_is_refused(books, config):
    assert rules.config_problem(config) is not None and rules.decide(books, config, SANDBOX) == "bad_config"
    assert rules.config_problem(OK) is None


def test_search_is_on_only_when_the_config_says_true():
    assert rules.config_problem(OK | {"web_search": True}) is None and rules.config_problem(OK | {"web_search": False}) is None
    assert rules.searching(OK | {"web_search": True}) is True
    assert rules.searching(OK | {"web_search": False}) is False and rules.searching(OK) is False


def test_a_meter_whose_own_files_cannot_be_used_refuses_and_does_not_crash(books, tmp_path):
    """Review Focus 5."""
    (tmp_path / "meter.json").write_text('{"daily_usd": 4')    # half-written
    assert rules.decide(books, OK, SANDBOX) == "meter_fault"
    (tmp_path / "meter.json").unlink()
    assert rules.decide(books, OK, SANDBOX) is None

    def broken(*args):
        raise sqlite3.OperationalError("database is locked")

    books.run_total = broken
    assert rules.decide(books, OK, SANDBOX) == "meter_fault"


def body(**over) -> bytes:
    return json.dumps({"model": "claude-sonnet-5-5", "max_tokens": 10, "messages": []} | over).encode()


SEARCH = {"type": "web_search_20260209", "name": "web_search"}
FETCH = {"type": "web_fetch_20260209", "name": "web_fetch"}
SERVER = {"type": "url", "url": "https://example.invalid", "name": "x"}


@pytest.mark.parametrize("sent, reason", [
    (body(), None),
    (body(tools=[{"name": "Bash", "description": "run", "input_schema": {}}, {"type": "custom", "name": "Edit"}]), None),
    (body(model="claude-sonnet-5-5[1m]"), None),
    (body(tools=[{"name": "Bash"}, {"type": "code_execution_20260521", "name": "code_execution"}]), "server_tool_refused"),
    (body(tools=[{"type": "mcp_toolset", "mcp_server_name": "x"}]), "server_tool_refused"),
    (body(tools=[FETCH]), "server_tool_refused"),
    (body(tools=["web_search"]), "server_tool_refused"),
    (body(tools={"type": "custom"}), "body_unreadable"),
    (body(mcp_servers=[SERVER]), "mcp_server_refused"),
    (body(mcp_servers=[]), None),
    (body(model="some-other-model"), "model_unpriced"),
    (json.dumps({"messages": []}).encode(), "model_unpriced"),
    (b"not json", "body_unreadable"),
    (b"[]", "body_unreadable"),
    (b"", "body_unreadable"),
])
def test_a_request_body_is_let_through_only_with_a_priced_model_and_plain_tools(sent, reason):
    # The lane's search setting changes nothing for a body that does not ask for web search.
    assert rules.body_refusal(sent) == reason and rules.body_refusal(sent, search=True) == reason


@pytest.mark.parametrize("tools, off, on", [
    ([SEARCH], "server_tool_refused", None),
    ([{"name": "Bash"}, SEARCH | {"max_uses": 8}], "server_tool_refused", None),
    ([SEARCH, FETCH], "server_tool_refused", "server_tool_refused"),
    ([SEARCH, {"type": "code_execution_20260521", "name": "code_execution"}], "server_tool_refused", "server_tool_refused"),
    ([SEARCH, {"type": "mcp_toolset", "mcp_server_name": "x"}], "server_tool_refused", "server_tool_refused"),
    ([SEARCH, "web_search_20260209"], "server_tool_refused", "server_tool_refused"),        # not an object
    ([{"type": "web_search", "name": "web_search"}], "server_tool_refused", "server_tool_refused"),   # no version
    ([{"type": "Web_search_20260209", "name": "web_search"}], "server_tool_refused", "server_tool_refused"),
    ([{"type": 7, "name": "web_search"}], "server_tool_refused", "server_tool_refused"),
])
def test_web_search_is_the_one_server_tool_and_only_on_a_lane_that_has_it_on(tools, off, on):
    """Review Focus 6."""
    assert rules.body_refusal(body(tools=tools)) == off
    assert rules.body_refusal(body(tools=tools), search=True) == on


def test_web_search_does_not_bring_a_remote_mcp_server_with_it():
    assert rules.body_refusal(body(tools=[SEARCH], mcp_servers=[SERVER]), search=True) == "mcp_server_refused"


def test_a_body_over_the_limit_is_refused_unread():
    assert rules.body_refusal(b" " * (rules.MAX_BODY + 1)) == "body_too_large"


STREAM = (b'event: message_start\ndata: {"type":"message_start","message":{"model":"claude-sonnet-5-5","usage":'
          b'{"input_tokens":1000,"cache_read_input_tokens":4000,"cache_creation_input_tokens":3000,'
          b'"cache_creation":{"ephemeral_1h_input_tokens":1000},"output_tokens":1}}}\n\n'
          b'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"text":"hi"}}\n\n'
          b'event: message_delta\ndata: {"type":"message_delta","usage":{"output_tokens":500}}\n\n')
EXPECTED = prices.cost("claude-sonnet-5-5", input=1000, output=500, cache_read=4000, cache_write=3000, cache_write_1h=1000)


@pytest.mark.parametrize("pieces", [1, 7, len(STREAM)])
def test_usage_is_read_from_a_stream_however_it_is_cut_up(pieces):
    usage = rules.Usage(event_stream=True)
    step = max(1, len(STREAM) // pieces)
    for start in range(0, len(STREAM), step):
        usage.feed(STREAM[start:start + step])
    usage.end()
    assert usage.model == "claude-sonnet-5-5" and usage.usd() == pytest.approx(EXPECTED)
    assert usage.searches == 0 and usage.countable


def with_searches(used: bytes) -> bytes:
    """STREAM, with its last usage carrying `server_tool_use` as given."""
    return STREAM.replace(b'"usage":{"output_tokens":500}', b'"usage":{"output_tokens":500,"server_tool_use":' + used + b'}')


SEARCHED = with_searches(b'{"web_search_requests":3}')


def test_searches_are_read_from_a_replys_usage_and_cost_a_cent_each():
    usage = rules.Usage(event_stream=True)
    usage.feed(SEARCHED)
    usage.end()
    assert (usage.searches, usage.countable) == (3, True) and usage.usd() == pytest.approx(EXPECTED + 0.03)


@pytest.mark.parametrize("used", [b'{"web_search_requests":"3"}', b'{"web_search_requests":-1}',
                                  b'{"web_search_requests":true}', b'[]', b'"three"'])
def test_a_search_count_that_cannot_be_read_makes_the_reply_uncountable(used):
    usage = rules.Usage(event_stream=True)
    usage.feed(with_searches(used))
    usage.end()
    assert usage.countable is False and usage.usd() == pytest.approx(EXPECTED)   # what could be read still counts


def test_usage_is_read_from_a_whole_json_reply_and_a_reply_with_none_costs_nothing():
    usage = rules.Usage(event_stream=False)
    usage.feed(json.dumps({"model": "claude-haiku-5-5", "usage": {"input_tokens": 2_000_000, "output_tokens": 0}}).encode())
    usage.end()
    assert usage.usd() == pytest.approx(1.00) and usage.countable
    error = rules.Usage(event_stream=False)
    error.feed(b'{"error": {"type": "overloaded_error"}}')
    error.end()
    assert error.usd() == 0.0 and error.countable


@pytest.mark.parametrize("sent", [b"not json", b"", b"[]", b'"text"', b'{"usage": {"output_tokens": 9}',
                                  gzip.compress(b'{"usage": {"output_tokens": 9}}')])
def test_a_whole_reply_that_is_not_one_json_object_is_uncountable(sent):
    usage = rules.Usage(event_stream=False)
    usage.feed(sent)
    usage.end()
    assert usage.countable is False


def test_a_whole_reply_cut_off_at_the_limit_is_uncountable():
    usage = rules.Usage(event_stream=False)
    usage.feed(b'{"pad": "' + b"x" * rules.MAX_BODY + b'", "usage": {"output_tokens": 9}}')
    usage.end()
    assert usage.countable is False


@pytest.mark.parametrize("line", [b"data: {not json\n\n", b"data: [1, 2]\n\n", b"data: {cut off at the end"])
def test_a_stream_with_an_event_that_cannot_be_read_is_uncountable(line):
    usage = rules.Usage(event_stream=True)
    usage.feed(STREAM + line)
    usage.end()
    assert usage.countable is False and usage.usd() == pytest.approx(EXPECTED)   # what could be read still counts


def test_a_reply_from_a_model_with_no_price_is_counted_at_the_dearest_rate():
    usage = rules.Usage(event_stream=False)
    usage.feed(json.dumps({"model": "mystery", "usage": {"output_tokens": 1_000_000}}).encode())
    usage.end()
    assert usage.usd() == pytest.approx(prices.DEAREST.output)
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_meter_store.py engine/tests/test_meter_rules.py -q`
Expected: FAIL, `No module named 'airlock_engine.meter'`.

- [ ] **Step 3: Write the store**

`engine/src/airlock_engine/meter/__init__.py`:

```python
"""The spend meter: an optional service on the host that sees every model call a worker sandbox makes."""
```

`engine/src/airlock_engine/meter/store.py`:

```python
"""What the meter remembers: dollars by day, run and sandbox, and each sandbox's last heartbeat, in a small
SQLite file, so that a restart of the meter loses nothing. Its one setting, the daily limit, is a JSON file
beside it that is read afresh on every question, so a change takes effect at once."""
from __future__ import annotations

import json
import os
import sqlite3
import threading
import time
from collections.abc import Callable
from datetime import datetime
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS spend (day TEXT NOT NULL, run_key TEXT NOT NULL, sandbox TEXT NOT NULL,
                                  usd REAL NOT NULL, PRIMARY KEY (day, run_key, sandbox)) STRICT;
CREATE TABLE IF NOT EXISTS beats (sandbox TEXT PRIMARY KEY, run_key TEXT NOT NULL, at REAL NOT NULL) STRICT;
"""


class ConfigError(Exception):
    """meter.json is there and cannot be used. Never read as "no limit"."""


def state_dir() -> Path:
    state = os.environ.get("AIRLOCK_STATE")
    return Path(state) if state else Path.home() / ".local" / "state" / "airlock"


class Store:
    def __init__(self, folder: Path, *, clock: Callable[[], float] = time.time) -> None:
        folder.mkdir(parents=True, exist_ok=True)
        self._config = folder / "meter.json"
        self._clock = clock
        self._lock = threading.Lock()   # the service answers from many threads
        self.offset_s = 0.0             # moved only by a meter started with --test-clock
        self._db = sqlite3.connect(folder / "meter.db", isolation_level=None, check_same_thread=False)
        self._db.execute("PRAGMA busy_timeout=1000")

    def _ask(self, sql: str, args: tuple = ()) -> list[tuple]:
        with self._lock:
            self._db.executescript(SCHEMA)   # here, not at start: a damaged file is an error on every question
            return self._db.execute(sql, args).fetchall()

    def now(self) -> float:
        return self._clock() + self.offset_s

    def day(self) -> str:
        """The local calendar day. The daily limit starts again at local midnight."""
        return datetime.fromtimestamp(self.now()).date().isoformat()

    def add(self, run_key: str, sandbox: str, usd: float) -> None:
        self._ask("INSERT INTO spend VALUES (?, ?, ?, ?) ON CONFLICT (day, run_key, sandbox) "
                  "DO UPDATE SET usd = usd + excluded.usd", (self.day(), run_key, sandbox, usd))

    def run_total(self, run_key: str) -> float:
        """Everything a run has spent, on every day and in every sandbox it had."""
        return self._ask("SELECT COALESCE(SUM(usd), 0) FROM spend WHERE run_key = ?", (run_key,))[0][0]

    def day_total(self) -> float:
        return self._ask("SELECT COALESCE(SUM(usd), 0) FROM spend WHERE day = ?", (self.day(),))[0][0]

    def today(self) -> dict[str, float]:
        return dict(self._ask("SELECT run_key, SUM(usd) FROM spend WHERE day = ? GROUP BY run_key ORDER BY run_key",
                              (self.day(),)))

    def beat(self, sandbox: str, run_key: str) -> None:
        self._ask("INSERT INTO beats VALUES (?, ?, ?) ON CONFLICT (sandbox) DO UPDATE SET run_key = excluded.run_key, "
                  "at = excluded.at", (sandbox, run_key, self.now()))

    def beat_of(self, sandbox: str) -> tuple[str, float] | None:
        """The run a sandbox was last said to belong to, and how many seconds ago. None: never heard of it."""
        rows = self._ask("SELECT run_key, at FROM beats WHERE sandbox = ?", (sandbox,))
        return (rows[0][0], self.now() - rows[0][1]) if rows else None

    def daily_usd(self) -> float | None:
        """The daily limit, read from the file each time. None when there is no file or it sets none."""
        try:
            text = self._config.read_text()
        except FileNotFoundError:
            return None
        except OSError as exc:
            raise ConfigError(str(exc)) from None
        try:
            limit = json.loads(text)["daily_usd"]
        except (ValueError, KeyError, TypeError):
            raise ConfigError("meter.json does not hold a daily_usd") from None
        if limit is None:
            return None
        if isinstance(limit, bool) or not isinstance(limit, (int, float)) or limit <= 0:
            raise ConfigError("daily_usd must be a number above 0, or null")
        return float(limit)

    def set_daily(self, usd: float | None) -> None:
        """Replace the file in one move, so that a reader never sees half of it."""
        temp = self._config.with_name(f".meter.json.{os.getpid()}")
        temp.write_text(json.dumps({"daily_usd": None if usd is None else float(usd)}))
        os.replace(temp, self._config)

    def close(self) -> None:
        self._db.close()
```

- [ ] **Step 4: Write the rules**

Set `ALLOWED_TOOL_TYPES` from Task 1's finding: if Claude Code was seen to send a tool type other than none and `custom`, add it and say so in the comment.

`engine/src/airlock_engine/meter/rules.py`:

```python
"""How the meter decides. Every refusal has a reason code, which is all a sandbox is ever told."""
from __future__ import annotations

import json

from .. import prices
from .store import Store

STALE_AFTER_S = 120                      # a sandbox whose engine has not been heard from for this long is refused
ALLOWED_TOOL_TYPES = (None, "custom")    # a tool the caller runs itself; anything else runs on the API's side
SEARCH_TYPE = "web_search_"              # web search, the one server-side tool, for a lane that has it on
MAX_BODY = 32 * 1024 * 1024              # the most of a request body that is held to be checked


def config_problem(config: object) -> str | None:
    """What is wrong with the `config` a worker policy carries for the meter, or None."""
    if not isinstance(config, dict):
        return "config must be a mapping"
    key, cap = config.get("run_key"), config.get("hard_usd")
    if not isinstance(key, str) or not key or len(key) > 200:
        return "run_key must be text"
    if isinstance(cap, bool) or not isinstance(cap, (int, float)) or cap <= 0:
        return "hard_usd must be a number above 0"
    if "web_search" in config and not isinstance(config["web_search"], bool):
        return "web_search must be true or false"
    return None


def searching(config: object) -> bool:
    """Whether a policy's config says the lane's workers may search the web. Absent is off."""
    return isinstance(config, dict) and config.get("web_search") is True


def decide(store: Store, config: object, sandbox: str) -> str | None:
    """Why a request from this sandbox is refused, or None to let it through. The meter's own files failing is
    a refusal like any other: nothing passes uncounted."""
    try:
        if config_problem(config) is not None:
            return "bad_config"
        known = store.beat_of(sandbox)
        # The engine names a sandbox, and its run, before it creates it. One nobody named is nobody's.
        if known is None or known[0] != config["run_key"]:
            return "unknown_sandbox"
        if known[1] > STALE_AFTER_S:
            return "heartbeat_stale"
        daily = store.daily_usd()
        if daily is not None and store.day_total() >= daily:
            return "daily_cap_exceeded"
        if store.run_total(config["run_key"]) >= float(config["hard_usd"]):
            return "spend_cap_exceeded"
    except Exception:
        return "meter_fault"
    return None


def _allowed(tool: object, search: bool) -> bool:
    if not isinstance(tool, dict):
        return False
    kind = tool.get("type")
    return kind in ALLOWED_TOOL_TYPES or (search and isinstance(kind, str) and kind.startswith(SEARCH_TYPE))


def body_refusal(body: bytes, *, search: bool = False) -> str | None:
    """Why a /v1/messages request body is refused, or None. A worker's own Claude Code sends plain tools and a
    model the price table knows, and, on a lane with search on, web search; any other server-side tool, or a
    remote MCP server, is a way out of the sandbox."""
    if len(body) > MAX_BODY:
        return "body_too_large"
    try:
        asked = json.loads(body)
    except (ValueError, RecursionError):
        return "body_unreadable"
    if not isinstance(asked, dict):
        return "body_unreadable"
    tools, servers = asked.get("tools", []), asked.get("mcp_servers", [])
    if not isinstance(tools, list) or not isinstance(servers, list):
        return "body_unreadable"
    if servers:
        return "mcp_server_refused"
    if not all(_allowed(tool, search) for tool in tools):
        return "server_tool_refused"
    if prices.find(asked.get("model")) is None:
        return "model_unpriced"
    return None


def _count(value: object) -> int:
    return value if isinstance(value, int) and not isinstance(value, bool) and value > 0 else 0


class Usage:
    """Reads the token counts and web searches out of one reply as it passes, held in memory only. A streamed
    reply reports them in its message_start and message_delta events; a later count replaces an earlier one.
    A reply that cannot be read as what it says it is (one JSON object, or events whose data are JSON objects)
    is not countable, nor is one whose search count cannot be read."""

    def __init__(self, event_stream: bool) -> None:
        self._stream = event_stream
        self._buffer = b""
        self.model: object = None
        self._tokens = {"input": 0, "output": 0, "cache_read": 0, "cache_write": 0, "cache_write_1h": 0}
        self.searches = 0
        self.countable = True   # False once the reply, or a search count in it, cannot be read: it is then not delivered
        self._cut = False

    def _take(self, usage: object) -> None:
        if not isinstance(usage, dict):
            return
        for name, key in (("input", "input_tokens"), ("output", "output_tokens"),
                          ("cache_read", "cache_read_input_tokens"), ("cache_write", "cache_creation_input_tokens")):
            if key in usage:
                self._tokens[name] = _count(usage[key])
        if isinstance(usage.get("cache_creation"), dict):
            self._tokens["cache_write_1h"] = _count(usage["cache_creation"].get("ephemeral_1h_input_tokens"))
        if "server_tool_use" in usage:
            used = usage["server_tool_use"]
            count = used.get("web_search_requests", 0) if isinstance(used, dict) else None
            if isinstance(count, int) and not isinstance(count, bool) and count >= 0:
                self.searches = count
            else:
                self.countable = False

    def _event(self, obj: object) -> None:
        if not isinstance(obj, dict):
            return
        message = obj.get("message") if obj.get("type") == "message_start" else obj
        if isinstance(message, dict):
            self.model = message.get("model", self.model)
            self._take(message.get("usage"))

    def _parsed(self, text: bytes) -> None:
        try:
            obj = json.loads(text)
        except (ValueError, RecursionError):
            obj = None
        if isinstance(obj, dict):
            self._event(obj)
        else:
            self.countable = False

    def feed(self, data: bytes) -> None:
        self._buffer += data
        if not self._stream:
            if len(self._buffer) > MAX_BODY:
                self._buffer, self._cut = self._buffer[:MAX_BODY], True
            return
        while b"\n" in self._buffer:
            line, self._buffer = self._buffer.split(b"\n", 1)
            if line.startswith(b"data:"):
                self._parsed(line[5:])

    def end(self) -> None:
        if self._stream:
            if self._buffer.startswith(b"data:"):
                self._parsed(self._buffer[5:])    # a last event with no line end
        elif self._cut:
            self.countable = False
        else:
            self._parsed(self._buffer)
        self._buffer = b""

    def usd(self) -> float:
        if not any(self._tokens.values()) and not self.searches:
            return 0.0
        return prices.cost(self.model, **self._tokens, searches=self.searches)
```

- [ ] **Step 5: Run the tests**

Run: `uv run pytest engine/tests/test_meter_store.py engine/tests/test_meter_rules.py -q`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "The meter's books and its rules: spend by day and run, searches at a cent, heartbeats, budgets, and what a request may ask for

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 19: The meter as a service: `airlock meter serve`, `status` and `limit`

The meter speaks OpenShell 0.1.11's supervisor middleware protocol (gRPC, on loopback) to the gateway and to each sandbox's supervisor, and a small JSON control port (HTTP, on loopback) to the engine. The spike's throwaway meter proved the protocol handling; this one is written fresh.

**Files:**
- Create: `engine/proto/supervisor_middleware.proto`, `engine/proto/extension.proto` (vendored, unchanged), `tools/gen_meter_stubs.py`
- Create (generated, committed): `engine/src/airlock_engine/meter/pb/__init__.py`, `…/pb/supervisor_middleware_pb2.py`, `…/pb/supervisor_middleware_pb2_grpc.py`, `…/pb/extension_pb2.py`, `…/pb/extension_pb2_grpc.py`
- Create: `engine/src/airlock_engine/meter/service.py`, `engine/src/airlock_engine/meter/client.py`
- Modify: `engine/pyproject.toml`, `pyproject.toml` (root), `tools/check_generic.py`, `engine/src/airlock_engine/cli.py`
- Create: `docs/meter.md`
- Test: `engine/tests/test_meter_service.py`

**Interfaces:**
- Consumes: `store.Store`, `rules.decide`, `rules.body_refusal`, `rules.Usage`, `rules.config_problem`, `rules.searching` (Task 18).
- Produces:
  - `service.MIDDLEWARE = "airlock-meter"` (the name registered at the gateway and used in policies), `service.GRPC = "127.0.0.1:50651"`, `service.CONTROL = "127.0.0.1:50652"`.
  - `service.start(store, *, grpc_address=GRPC, control_address=CONTROL, test_clock=False) -> service.Running` with `.grpc_port`, `.control_port`, `.stop()`. `service.serve(...)` starts it and waits for ever.
  - Reason codes beyond Task 18's: `body_not_inspectable` (a `/v1/messages` request whose body cannot be read), `reply_not_countable` (a `/v1/messages` reply whose body, or whose search count, cannot be read).
  - The policy's `config` may carry `web_search: true|false`; the request hook lets web search through only when it is `true`.
  - The control port: `GET /status` gives `{day, today_usd, daily_usd, config_error, runs: {run_key: {usd, hard_usd}}}`; `GET /total?run_key=K` gives `{usd}`; `POST /beat` takes `{sandbox, run_key}`; `POST /clock` takes `{offset_s}` and exists only with `test_clock`.
  - `client.address() -> str` (`$AIRLOCK_METER_CONTROL`, or `http://127.0.0.1:50652`), `client.status() -> dict`, `client.total(run_key) -> float`, `client.beat(sandbox, run_key) -> None`, `client.set_clock(offset_s) -> None`; all raise `client.MeterDown`.
  - `airlock meter serve [--state DIR] [--grpc ADDR] [--control ADDR] [--test-clock]`, `airlock meter status`, `airlock meter limit --daily N|none`.

- [ ] **Step 1: Dependencies, the vendored protocol, and its stubs**

`engine/pyproject.toml`: `dependencies = ["pydantic>=2.12", "pyyaml>=6.0.2", "airlock-sandbox", "grpcio>=1.86", "protobuf>=7.36"]`. Root `pyproject.toml`: `dev = ["pytest>=8", "grpcio-tools>=1.86", "airlock-harness", "airlock-sandbox", "airlock-engine"]`, and in `[tool.pytest.ini_options]` add the marker `"meter: needs the meter registered at the OpenShell gateway; run only on request"` and change `addopts` to `"-m 'not sandbox and not real and not meter'"`.

Copy the two protocol files, byte for byte, from the OpenShell 0.1.11 sources saved while the spike ran:

```bash
mkdir -p engine/proto engine/src/airlock_engine/meter/pb
S=<scratchpad>/osdocs
cp "$S/proto-v0.1.11.proto" engine/proto/supervisor_middleware.proto
cp "$S/extension.proto" engine/proto/extension.proto
shasum -a 256 engine/proto/*.proto
```

If that folder is gone, fetch them from `https://github.com/ai-openshell/openshell` at tag `v0.1.11`, `proto/supervisor_middleware.proto` and `proto/extension.proto`. Each begins with NVIDIA's SPDX lines, which stay. In `tools/check_generic.py`, the skip set becomes:

```python
# The two vendored protocol files carry their owner's SPDX line, which must stay as it is.
SKIP = {"tools/check_generic.py", "tools/test_check_generic.py", "uv.lock",
        "engine/proto/supervisor_middleware.proto", "engine/proto/extension.proto"}
```

`tools/gen_meter_stubs.py`:

```python
#!/usr/bin/env python3
"""Regenerates the meter's gRPC stubs from the vendored OpenShell protocol files. Run after replacing them:

    uv run python tools/gen_meter_stubs.py

The stubs are committed, so nothing is generated when airlock is installed."""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROTO = ROOT / "engine" / "proto"
OUT = ROOT / "engine" / "src" / "airlock_engine" / "meter" / "pb"


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    subprocess.run([sys.executable, "-m", "grpc_tools.protoc", f"-I{PROTO}", f"--python_out={OUT}",
                    f"--grpc_python_out={OUT}", *sorted(str(each) for each in PROTO.glob("*.proto"))], check=True)
    for stub in OUT.glob("*_pb2*.py"):
        # protoc writes imports as if the stubs were top-level modules; they live in a package.
        text = re.sub(r"^import (\w+_pb2) as ", r"from . import \1 as ", stub.read_text(), flags=re.M)
        stub.write_text(text)
    (OUT / "__init__.py").write_text('"""Generated from engine/proto by tools/gen_meter_stubs.py. Do not edit."""\n')
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

```bash
uv sync
uv run python tools/gen_meter_stubs.py
uv run python -c "from airlock_engine.meter.pb import supervisor_middleware_pb2 as pb, supervisor_middleware_pb2_grpc as rpc; print(pb.HTTP_BODY_MODE_DUPLEX, rpc.HttpHooksServicer.__name__)"
uv run python tools/check_generic.py
```

Expected: `2 HttpHooksServicer`, then `check_generic: clean`. If the check names a generated file, read the line it names before doing anything: the stubs hold the protocol's names and no comments, so a hit there means a banned word is part of a protocol name, and that goes to Andy.

- [ ] **Step 2: Write the failing tests**

`engine/tests/test_meter_service.py`:

```python
"""The meter's service, driven as the gateway and a sandbox's supervisor drive it, in one process."""
import json
import subprocess
import sys
import urllib.request

import grpc
import pytest
from google.protobuf import json_format, struct_pb2

from airlock_engine.meter import client, rules, service, store
from airlock_engine.meter.pb import supervisor_middleware_pb2 as pb
from airlock_engine.meter.pb import supervisor_middleware_pb2_grpc as rpc
from test_meter_rules import EXPECTED, FETCH, SEARCH, SEARCHED, SERVER, STREAM, with_searches

SANDBOX, KEY = "airlock-worker-aa11", "p:T-001-1"
DUPLEX = [pb.HTTP_BODY_MODE_DUPLEX]


class Gateway:
    """Plays the supervisor's side of the protocol."""

    def __init__(self, port: int) -> None:
        channel = grpc.insecure_channel(f"127.0.0.1:{port}", options=[("grpc.max_send_message_length", 5 << 20),
                                                                       ("grpc.max_receive_message_length", 5 << 20)])
        self.base, self.hooks = rpc.SupervisorMiddlewareStub(channel), rpc.HttpHooksStub(channel)

    @staticmethod
    def _config(hard_usd, search=None):
        """A worker policy's config for the meter; `search` None leaves `web_search` out, as an older policy would."""
        config = {"run_key": KEY, "hard_usd": hard_usd} | ({} if search is None else {"web_search": search})
        return json_format.ParseDict(config, struct_pb2.Struct())

    def request(self, method="POST", path="/v1/messages", body=None, *, sandbox=SANDBOX, hard_usd=3.0, modes=DUPLEX,
                search=None):
        """What became of a request: ("deny", reason code), or ("pass", the bytes sent on upstream)."""
        def events():
            yield pb.HttpRequestHookEvent(preflight=pb.HttpRequestHookPreflight(
                context=pb.RequestContext(request_id="r", sandbox_id="id", sandbox=sandbox),
                config=self._config(hard_usd, search),
                permitted_body_modes=modes,
                request=pb.HttpRequestPreflightHead(target=pb.HttpRequestTarget(method=method, path=path, host="api.anthropic.com"))))
            if body is not None:
                yield pb.HttpRequestHookEvent(begin=pb.HttpBegin())
                for start in range(0, len(body), 65536):
                    yield pb.HttpRequestHookEvent(input_chunk=pb.HttpInputChunk(data=body[start:start + 65536]))
                yield pb.HttpRequestHookEvent(input_end=pb.HttpInputEnd())
        return self._outcome(self.hooks.EvaluateHttpRequestHook(events()), "deny")

    def response(self, body, *, path="/v1/messages", content_type="text/event-stream", modes=DUPLEX, hard_usd=3.0):
        def events():
            yield pb.HttpResponseHookEvent(preflight=pb.HttpResponseHookPreflight(
                context=pb.RequestContext(request_id="r", sandbox_id="id", sandbox=SANDBOX), config=self._config(hard_usd),
                permitted_body_modes=modes,
                response=pb.HttpResponsePreflightHead(status_code=200, target=pb.HttpRequestTarget(method="POST", path=path),
                                                      headers=[pb.HttpHeader(name="Content-Type", value=content_type)])))
            yield pb.HttpResponseHookEvent(begin=pb.HttpBegin())
            for start in range(0, len(body), 100):
                yield pb.HttpResponseHookEvent(input_chunk=pb.HttpInputChunk(data=body[start:start + 100]))
            yield pb.HttpResponseHookEvent(input_end=pb.HttpInputEnd())
        return self._outcome(self.hooks.EvaluateHttpResponseHook(events()), "block_delivery")

    @staticmethod
    def _outcome(results, refusal):
        sent = b""
        try:
            for result in results:
                kind = result.WhichOneof("result")
                if kind == refusal:
                    return "deny", getattr(result, refusal).diagnostics.reason_code
                if kind == "output_chunk":
                    assert len(result.output_chunk.data) <= 65536
                    sent += result.output_chunk.data
                if kind == "finish" or (kind == "preflight_result" and result.preflight_result.HasField("continue_without_body")):
                    return "pass", sent
        except grpc.RpcError as exc:      # the service ended the exchange once it had decided
            if exc.code() != grpc.StatusCode.CANCELLED:
                raise
        return "pass", sent


@pytest.fixture
def meter(tmp_path, monkeypatch):
    books = store.Store(tmp_path)
    running = service.start(books, grpc_address="127.0.0.1:0", control_address="127.0.0.1:0", test_clock=True)
    monkeypatch.setenv("AIRLOCK_METER_CONTROL", f"http://127.0.0.1:{running.control_port}")
    try:
        yield Gateway(running.grpc_port)
    finally:
        running.stop()
        books.close()


def ask(body=None, **over) -> bytes:
    return json.dumps({"model": "claude-sonnet-5-5", "max_tokens": 16, "messages": [{"role": "user", "content": body or "x"}]} | over).encode()


def test_the_service_describes_itself_as_the_gateway_expects(meter):
    said = meter.base.Describe(pb.MiddlewareDescribeRequest())
    pairs = {(each.operation, each.phase): each.max_payload_bytes for each in said.bindings}
    assert pairs == {(pb.SUPERVISOR_MIDDLEWARE_OPERATION_HTTP_REQUEST, pb.SUPERVISOR_MIDDLEWARE_PHASE_PRE_CREDENTIALS): 4 << 20,
                     (pb.SUPERVISOR_MIDDLEWARE_OPERATION_HTTP_RESPONSE, pb.SUPERVISOR_MIDDLEWARE_PHASE_PRE_RETURN): 4 << 20}
    assert said.extension.protocol_version.major == 1
    assert "openshell.supervisor-middleware.http-hooks" in said.extension.required_capabilities
    good = meter.base.ValidateConfig(pb.ValidateConfigRequest(config=Gateway._config(3.0)))
    bad = meter.base.ValidateConfig(pb.ValidateConfigRequest(config=json_format.ParseDict({"run_key": "x"}, struct_pb2.Struct())))
    assert good.valid is True and bad.valid is False and "hard_usd" in bad.reason


def test_a_sandbox_nobody_named_is_refused_and_one_the_engine_named_is_let_through(meter):
    assert meter.request("GET", "/api/hello") == ("deny", "unknown_sandbox")
    client.beat(SANDBOX, KEY)
    assert meter.request("GET", "/api/hello") == ("pass", b"")              # start-up calls pass with no body read
    assert meter.request(body=ask()) == ("pass", ask())
    assert meter.request(body=ask(), sandbox="airlock-worker-zz99") == ("deny", "unknown_sandbox")


def test_a_large_body_goes_on_upstream_byte_for_byte_only_after_it_was_checked(meter):
    client.beat(SANDBOX, KEY)
    big = ask("y" * 3_000_000)
    assert meter.request(body=big) == ("pass", big)


@pytest.mark.parametrize("body, modes, search, reason", [
    (ask(tools=[SEARCH]), DUPLEX, None, "server_tool_refused"),          # a policy that says nothing: search is off
    (ask(tools=[SEARCH]), DUPLEX, False, "server_tool_refused"),
    (ask(tools=[FETCH]), DUPLEX, True, "server_tool_refused"),           # web fetch is never allowed
    (ask(tools=[SEARCH, FETCH]), DUPLEX, True, "server_tool_refused"),
    (ask(tools=[SEARCH], mcp_servers=[SERVER]), DUPLEX, True, "mcp_server_refused"),
    (ask(mcp_servers=[SERVER]), DUPLEX, None, "mcp_server_refused"),
    (ask(model="mystery"), DUPLEX, None, "model_unpriced"),
    (b"\x1f\x8b not json", DUPLEX, None, "body_unreadable"),
    (None, [], None, "body_not_inspectable"),
])
def test_a_request_that_asks_for_more_than_a_worker_may_have_is_refused(meter, body, modes, search, reason):
    client.beat(SANDBOX, KEY)
    assert meter.request(body=body, modes=modes, search=search) == ("deny", reason)


def test_a_lane_with_search_on_may_ask_for_web_search_and_each_search_is_counted(meter):
    client.beat(SANDBOX, KEY)
    asked = ask(tools=[{"name": "Bash"}, SEARCH])
    assert meter.request(body=asked, search=True) == ("pass", asked)
    assert meter.response(SEARCHED) == ("pass", SEARCHED)
    assert client.total(KEY) == pytest.approx(EXPECTED + 0.03)


def test_a_reply_whose_searches_cannot_be_counted_is_not_delivered(meter):
    client.beat(SANDBOX, KEY)
    assert meter.response(with_searches(b'{"web_search_requests":"3"}')) == ("deny", "reply_not_countable")
    assert client.total(KEY) == pytest.approx(EXPECTED)         # what could be read is still counted


def test_a_reply_is_counted_as_it_passes_and_the_tickets_cap_then_refuses(meter):
    client.beat(SANDBOX, KEY)
    assert meter.response(STREAM) == ("pass", STREAM)
    assert client.total(KEY) == pytest.approx(EXPECTED)
    assert meter.request(body=ask(), hard_usd=EXPECTED / 2) == ("deny", "spend_cap_exceeded")
    assert meter.request(body=ask(), hard_usd=3.0) == ("pass", ask())
    said = client.status()
    assert said["today_usd"] == pytest.approx(EXPECTED) and said["daily_usd"] is None
    assert said["runs"] == {KEY: {"usd": pytest.approx(EXPECTED), "hard_usd": 3.0}}     # the cap its policy last carried


def test_a_reply_that_cannot_be_read_is_not_delivered_and_other_paths_pass_uncounted(meter):
    client.beat(SANDBOX, KEY)
    assert meter.response(STREAM, modes=[]) == ("deny", "reply_not_countable")
    assert meter.response(b'{"ok": true}', path="/api/hello", content_type="application/json") == ("pass", b"")
    assert client.total(KEY) == 0.0
    assert meter.response(b"not json", content_type="application/json") == ("deny", "reply_not_countable")
    assert meter.response(b"", content_type="application/json") == ("deny", "reply_not_countable")
    assert client.total(KEY) == 0.0
    assert meter.response(STREAM + b"data: {cut\n\n") == ("deny", "reply_not_countable")
    assert client.total(KEY) == pytest.approx(EXPECTED)          # what could be read is counted all the same


def test_the_daily_limit_and_the_clock(meter, tmp_path):
    client.beat(SANDBOX, KEY)
    meter.response(STREAM)
    held = store.Store(tmp_path)
    held.set_daily(EXPECTED / 2)
    held.close()
    assert meter.request(body=ask()) == ("deny", "daily_cap_exceeded")
    client.set_clock(24 * 3600)                                   # tomorrow
    client.beat(SANDBOX, KEY)
    assert meter.request(body=ask()) == ("pass", ask()) and client.status()["today_usd"] == 0.0
    assert client.total(KEY) == pytest.approx(EXPECTED)           # the ticket's own total does not start again


def test_a_stale_heartbeat_refuses_until_the_engine_is_heard_from_again(meter):
    client.beat(SANDBOX, KEY)
    client.set_clock(rules.STALE_AFTER_S + 5)
    assert meter.request(body=ask()) == ("deny", "heartbeat_stale")
    client.beat(SANDBOX, KEY)
    assert meter.request(body=ask()) == ("pass", ask())


def test_the_clock_cannot_be_moved_on_a_meter_not_started_for_tests(tmp_path, monkeypatch):
    books = store.Store(tmp_path)
    running = service.start(books, grpc_address="127.0.0.1:0", control_address="127.0.0.1:0")
    monkeypatch.setenv("AIRLOCK_METER_CONTROL", f"http://127.0.0.1:{running.control_port}")
    try:
        with pytest.raises(client.MeterDown):
            client.set_clock(3600)
        assert books.offset_s == 0.0
    finally:
        running.stop()
        books.close()


def test_a_meter_that_is_not_there_is_meter_down_and_never_a_traceback(monkeypatch):
    monkeypatch.setenv("AIRLOCK_METER_CONTROL", "http://127.0.0.1:9")
    for call in (client.status, lambda: client.total(KEY), lambda: client.beat(SANDBOX, KEY)):
        with pytest.raises(client.MeterDown):
            call()


def test_the_limit_command_writes_the_meters_config_and_status_says_when_there_is_no_meter(tmp_path, monkeypatch, capsys):
    from airlock_engine import cli
    monkeypatch.setenv("AIRLOCK_STATE", str(tmp_path))
    monkeypatch.setenv("AIRLOCK_METER_CONTROL", "http://127.0.0.1:9")
    assert cli.main(["meter", "limit", "--daily", "40"]) == 0
    assert json.loads((tmp_path / "meter.json").read_text()) == {"daily_usd": 40.0}
    assert cli.main(["meter", "limit", "--daily", "none"]) == 0 and store.Store(tmp_path).daily_usd() is None
    assert cli.main(["meter", "limit", "--daily", "-3"]) == 2
    capsys.readouterr()
    assert cli.main(["meter", "status"]) == 2 and "not answering" in capsys.readouterr().err


def test_status_prints_todays_total_and_both_kinds_of_limit(meter, tmp_path, capsys):
    from airlock_engine import cli
    client.beat(SANDBOX, KEY)
    meter.response(STREAM)
    meter.request(body=ask())
    store.Store(tmp_path).set_daily(40)
    assert cli.main(["meter", "status"]) == 0
    out = capsys.readouterr().out
    assert "daily limit: $40.00" in out and f"today: ${EXPECTED:.2f}" in out and "hard cap $3.00" in out and KEY in out


def test_running_airlock_without_the_meter_never_loads_grpc():
    code = ("import sys\nfrom airlock_engine import cli, control, checks\nimport airlock_engine.meter.client\n"
            "import airlock_engine.meter.store\nassert 'grpc' not in sys.modules, 'grpc was imported'\n")
    assert subprocess.run([sys.executable, "-c", code], capture_output=True, text=True).stderr == ""
```

- [ ] **Step 3: Run them to see them fail**

Run: `uv run pytest engine/tests/test_meter_service.py -q`
Expected: FAIL, `cannot import name 'client'` (or `service`).

- [ ] **Step 4: Write the client**

`engine/src/airlock_engine/meter/client.py`:

```python
"""The engine's side of the meter's control port. Plain HTTP on loopback; nothing here needs gRPC."""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request

LIMIT_S = 5


class MeterDown(Exception):
    """The meter did not answer, or did not answer with what was asked for."""


def address() -> str:
    return os.environ.get("AIRLOCK_METER_CONTROL", "http://127.0.0.1:50652")


def _call(path: str, send: dict | None = None) -> dict:
    data = None if send is None else json.dumps(send).encode()
    request = urllib.request.Request(address() + path, data=data, method="GET" if send is None else "POST",
                                     headers={"content-type": "application/json"})
    # No proxy from the environment: the meter is on this machine.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(request, timeout=LIMIT_S) as reply:
            said = json.loads(reply.read())
    except (OSError, ValueError) as exc:      # URLError and HTTPError are OSErrors
        raise MeterDown(type(exc).__name__) from None
    if not isinstance(said, dict):
        raise MeterDown("an answer that is not an object")
    return said


def status() -> dict:
    return _call("/status")


def total(run_key: str) -> float:
    try:
        return float(_call("/total?" + urllib.parse.urlencode({"run_key": run_key}))["usd"])
    except (KeyError, TypeError, ValueError):
        raise MeterDown("no total in the answer") from None


def beat(sandbox: str, run_key: str) -> None:
    _call("/beat", {"sandbox": sandbox, "run_key": run_key})


def set_clock(offset_s: float) -> None:
    _call("/clock", {"offset_s": offset_s})
```

- [ ] **Step 5: Write the service**

`engine/src/airlock_engine/meter/service.py`:

```python
"""The meter as a service. To OpenShell it is supervisor middleware for the model API's host: it is asked
before every request a sandbox makes there, and shown every reply. To the engine it is a small control port.
Both listen on loopback only and take no credentials: OpenShell adds those after the meter has been asked.

Nothing a sandbox sends is logged or kept: bodies are held in memory while they are checked or counted."""
from __future__ import annotations

import json
import threading
from collections.abc import Callable, Iterator
from concurrent import futures
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

import grpc
from google.protobuf import json_format

from . import rules
from .pb import extension_pb2 as ext
from .pb import supervisor_middleware_pb2 as pb
from .pb import supervisor_middleware_pb2_grpc as rpc
from .store import ConfigError, Store

MIDDLEWARE = "airlock-meter"            # the name it is registered under at the gateway, and attached by in a policy
GRPC = "127.0.0.1:50651"
CONTROL = "127.0.0.1:50652"
CONTRACT = "openshell.supervisor-middleware.contract"
HTTP_HOOKS = "openshell.supervisor-middleware.http-hooks"
PAYLOAD = 4 * 1024 * 1024               # the largest piece of a body the protocol hands over
CHUNK = 64 * 1024
MESSAGES = "/v1/messages"


def _diagnostics(code: str) -> pb.MiddlewareDiagnostics:
    return pb.MiddlewareDiagnostics(reason_code=code)


def _deny(code: str) -> pb.HttpRequestHookResult:
    return pb.HttpRequestHookResult(deny=pb.HttpDenial(diagnostics=_diagnostics(code)))


def _block(code: str) -> pb.HttpResponseHookResult:
    return pb.HttpResponseHookResult(block_delivery=pb.HttpDenial(diagnostics=_diagnostics(code)))


def _duplex() -> pb.HttpPreflightResult:
    return pb.HttpPreflightResult(inspect=pb.HttpInspect(duplex=pb.HttpDuplexMode()))


def _unread() -> pb.HttpPreflightResult:
    return pb.HttpPreflightResult(continue_without_body=pb.HttpContinue())


class Hooks(rpc.SupervisorMiddlewareServicer, rpc.HttpHooksServicer):
    def __init__(self, store: Store) -> None:
        self._store = store
        self.caps: dict[str, float] = {}    # run key -> the hard cap its policy last carried; for `status` only

    def Describe(self, request, context):
        both = ((pb.SUPERVISOR_MIDDLEWARE_OPERATION_HTTP_REQUEST, pb.SUPERVISOR_MIDDLEWARE_PHASE_PRE_CREDENTIALS),
                (pb.SUPERVISOR_MIDDLEWARE_OPERATION_HTTP_RESPONSE, pb.SUPERVISOR_MIDDLEWARE_PHASE_PRE_RETURN))
        return pb.MiddlewareManifest(
            name="airlock/meter", service_version="1",
            bindings=[pb.MiddlewareBinding(operation=operation, phase=phase, max_payload_bytes=PAYLOAD)
                      for operation, phase in both],
            extension=ext.PeerMetadata(protocol_version=ext.ProtocolVersion(major=1, minor=0),
                                       implementation_name="airlock/meter", implementation_version="1",
                                       supported_capabilities=[CONTRACT, HTTP_HOOKS],
                                       required_capabilities=[HTTP_HOOKS]))

    def ValidateConfig(self, request, context):
        problem = rules.config_problem(json_format.MessageToDict(request.config))
        return pb.ValidateConfigResponse(valid=problem is None, reason=problem or "")

    def EvaluateHttpRequestHook(self, request_iterator, context) -> Iterator[pb.HttpRequestHookResult]:
        """Before a request leaves: is this sandbox still tracked and within its budgets, and, for a call to
        the model, does its body ask only for what a worker may have. The body is held until it has been
        checked, so nothing reaches the API first."""
        held: list[bytes] = []
        size, search = 0, False
        for event in request_iterator:
            kind = event.WhichOneof("event")
            if kind == "preflight":
                asked = event.preflight
                config = json_format.MessageToDict(asked.config)
                search = rules.searching(config)     # the lane's setting, from a policy the sandbox cannot change
                reason = rules.decide(self._store, config, asked.context.sandbox)
                if rules.config_problem(config) is None:
                    self.caps[config["run_key"]] = float(config["hard_usd"])
                to_model = asked.request.target.method == "POST" and asked.request.target.path == MESSAGES
                if reason is None and to_model and pb.HTTP_BODY_MODE_DUPLEX not in asked.permitted_body_modes:
                    reason = "body_not_inspectable"    # compressed, for one: the caller chose that
                if reason is not None:
                    yield _deny(reason)
                    return
                if not to_model:
                    yield pb.HttpRequestHookResult(preflight_result=_unread())
                    return
                yield pb.HttpRequestHookResult(preflight_result=_duplex())
            elif kind == "begin":
                yield pb.HttpRequestHookResult(output_start=pb.HttpOutputStart())
            elif kind == "input_chunk":
                size += len(event.input_chunk.data)
                if size <= rules.MAX_BODY:
                    held.append(event.input_chunk.data)
            elif kind == "input_end":
                body = b"".join(held)
                reason = "body_too_large" if size > rules.MAX_BODY else rules.body_refusal(body, search=search)
                if reason is not None:
                    yield _deny(reason)
                    return
                for start in range(0, len(body), CHUNK):
                    yield pb.HttpRequestHookResult(output_chunk=pb.HttpOutputChunk(data=body[start:start + CHUNK]))
                yield pb.HttpRequestHookResult(finish=pb.HttpFinish())
                return
            elif kind == "session_end":
                return

    def EvaluateHttpResponseHook(self, request_iterator, context) -> Iterator[pb.HttpResponseHookResult]:
        """As a reply passes: read its token counts and web searches and add what they cost to the sandbox's run.
        The bytes go on unchanged, as they arrive. A reply from the model that cannot be read, or whose search
        count cannot be, is not delivered, since it could not be counted."""
        usage: rules.Usage | None = None
        sandbox = run_key = ""
        for event in request_iterator:
            kind = event.WhichOneof("event")
            if kind == "preflight":
                shown = event.preflight
                config = json_format.MessageToDict(shown.config)
                sandbox, run_key = shown.context.sandbox, str(config.get("run_key", ""))
                if shown.response.target.path != MESSAGES:
                    yield pb.HttpResponseHookResult(preflight_result=_unread())
                    return
                if pb.HTTP_BODY_MODE_DUPLEX not in shown.permitted_body_modes:
                    yield _block("reply_not_countable")
                    return
                kinds = [each.value for each in shown.response.headers if each.name.lower() == "content-type"]
                usage = rules.Usage(event_stream=any("text/event-stream" in each for each in kinds))
                yield pb.HttpResponseHookResult(preflight_result=_duplex())
            elif kind == "begin":
                yield pb.HttpResponseHookResult(output_start=pb.HttpOutputStart())
            elif kind == "input_chunk":
                usage.feed(event.input_chunk.data)
                yield pb.HttpResponseHookResult(output_chunk=pb.HttpOutputChunk(data=event.input_chunk.data))
            elif kind == "input_end":
                usage.end()
                try:
                    if usage.usd() > 0:
                        self._store.add(run_key, sandbox, usage.usd())
                except Exception:
                    yield _block("meter_fault")     # not counted, so not completed
                    return
                if not usage.countable:
                    yield _block("reply_not_countable")   # its tokens are counted; its searches could not be
                    return
                yield pb.HttpResponseHookResult(finish=pb.HttpFinish())
                return
            elif kind == "session_end":
                return


def _control(store: Store, hooks: Hooks, test_clock: bool) -> type[BaseHTTPRequestHandler]:
    class Control(BaseHTTPRequestHandler):
        def _reply(self, code: int, said: dict) -> None:
            body = json.dumps(said).encode()
            self.send_response(code)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _answer(self, act: Callable[[], dict | None]) -> None:
            try:
                said = act()
            except Exception as exc:
                self._reply(500, {"error": type(exc).__name__})     # the type only
                return
            self._reply(404, {"error": "unknown"}) if said is None else self._reply(200, said)

        def do_GET(self) -> None:
            url = urlsplit(self.path)

            def act() -> dict | None:
                if url.path == "/total":
                    return {"usd": store.run_total(parse_qs(url.query).get("run_key", [""])[0])}
                if url.path != "/status":
                    return None
                try:
                    daily, config_error = store.daily_usd(), False
                except ConfigError:
                    daily, config_error = None, True
                runs = {key: {"usd": usd, "hard_usd": hooks.caps.get(key)} for key, usd in store.today().items()}
                return {"day": store.day(), "today_usd": store.day_total(), "daily_usd": daily,
                        "config_error": config_error, "runs": runs}

            self._answer(act)

        def do_POST(self) -> None:
            def act() -> dict | None:
                sent = json.loads(self.rfile.read(min(int(self.headers.get("content-length") or 0), 65536)))
                if self.path == "/beat":
                    store.beat(str(sent["sandbox"]), str(sent["run_key"]))
                    return {}
                if self.path == "/clock" and test_clock:
                    store.offset_s = float(sent["offset_s"])
                    return {}
                return None

            self._answer(act)

        def log_message(self, *args: object) -> None:
            pass

    return Control


@dataclass
class Running:
    grpc_port: int
    control_port: int
    stop: Callable[[], None]


def start(store: Store, *, grpc_address: str = GRPC, control_address: str = CONTROL, test_clock: bool = False) -> Running:
    hooks = Hooks(store)
    # A full-size piece of a body and its envelope must fit in one message.
    room = [("grpc.max_receive_message_length", PAYLOAD + (1 << 20)), ("grpc.max_send_message_length", PAYLOAD + (1 << 20))]
    server = grpc.server(futures.ThreadPoolExecutor(max_workers=64), options=room)
    rpc.add_SupervisorMiddlewareServicer_to_server(hooks, server)
    rpc.add_HttpHooksServicer_to_server(hooks, server)
    grpc_port = server.add_insecure_port(grpc_address)
    host, _, port = control_address.rpartition(":")
    control = ThreadingHTTPServer((host, int(port)), _control(store, hooks, test_clock))
    server.start()
    threading.Thread(target=control.serve_forever, daemon=True).start()

    def stop() -> None:
        control.shutdown()
        control.server_close()
        server.stop(0)

    return Running(grpc_port, control.server_address[1], stop)


def serve(store: Store, *, grpc_address: str = GRPC, control_address: str = CONTROL, test_clock: bool = False) -> None:
    """Start the meter and stay up until the process is ended."""
    running = start(store, grpc_address=grpc_address, control_address=control_address, test_clock=test_clock)
    print(f"airlock meter: gateway side on port {running.grpc_port}, control on port {running.control_port}", flush=True)
    try:
        threading.Event().wait()
    finally:
        running.stop()
```

- [ ] **Step 6: The command**

In `engine/src/airlock_engine/cli.py`, add to `_parser`, before `return parser`:

```python
    meter = commands.add_parser("meter", help="the optional spend meter at the gateway").add_subparsers(
        dest="meter_command", required=True)
    serve = meter.add_parser("serve", help="run the meter; it must be up before the gateway starts")
    serve.add_argument("--state", type=Path, help="where its books are kept (default: ~/.local/state/airlock)")
    serve.add_argument("--grpc", default="127.0.0.1:50651", help="where the gateway and sandboxes reach it")
    serve.add_argument("--control", default="127.0.0.1:50652", help="where the engine reaches it")
    serve.add_argument("--test-clock", action="store_true", help="let a test move the meter's clock")
    meter.add_parser("status", help="today's total, the daily limit, and each run's total and hard cap")
    meter.add_parser("limit", help="set the daily limit, at once").add_argument(
        "--daily", required=True, help="dollars a day across everything the meter sees, or `none`")
```

add the function:

```python
def _meter(args: argparse.Namespace) -> int:
    from .meter import client, store     # light: the control port's client and the books

    if args.meter_command == "serve":
        from .meter import service       # the one command that needs gRPC
        service.serve(store.Store(args.state or store.state_dir()), grpc_address=args.grpc,
                      control_address=args.control, test_clock=args.test_clock)
        return 0
    if args.meter_command == "limit":
        try:
            usd = None if args.daily == "none" else float(args.daily)
        except ValueError:
            usd = -1.0
        if usd is not None and not usd > 0:
            return _fail("give a number of dollars above 0, or `none`")
        held = store.Store(store.state_dir())
        try:
            held.set_daily(usd)
        finally:
            held.close()
        _say("daily limit: none" if usd is None else f"daily limit: ${usd:.2f}, from now")
        return 0
    try:
        said = client.status()
    except client.MeterDown:
        return _fail(f"the meter is not answering at {client.address()}; start it with `airlock meter serve`")
    daily = said.get("daily_usd")
    limit = "unreadable; every call is refused" if said.get("config_error") else "none" if daily is None else f"${daily:.2f}"
    _say(f"{said.get('day')}  today: ${said.get('today_usd') or 0:.2f}  daily limit: {limit}")
    for key, each in (said.get("runs") or {}).items():
        cap = each.get("hard_usd")
        _say(f"  {watch.one_line(key, 60)}  ${each.get('usd') or 0:.2f}" + (f"  hard cap ${cap:.2f}" if cap else ""))
    return 0
```

and in `_main`, as its first lines:

```python
    if args.command == "meter":
        return _meter(args)
```

- [ ] **Step 7: Run the tests**

Run: `uv run pytest engine/tests/test_meter_service.py -q && uv run pytest -q`
Expected: PASS both. If the request tests hang, the service did not end its side of a stream after a terminal result: every branch that yields a `deny`, a `finish` or an unread preflight must `return` straight after it.

- [ ] **Step 8: Write the set-up page**

`docs/meter.md`:

```markdown
# The spend meter

Optional. Without it, airlock still enforces each ticket's budget from its own count of what a worker's stream reports. What that count cannot see is a second program in the sandbox that calls the model and says nothing. The meter can: it sits at the OpenShell gateway, outside every sandbox, and sees every call.

## What it does

- Counts the tokens and web searches of every reply from the model API, by sandbox, and adds up dollars by run and by day; a search is a cent. The figures are kept in `~/.local/state/airlock/meter.db` and survive a restart. A reply whose counts cannot be read is not delivered (`reply_not_countable`).
- Refuses a sandbox's calls once its ticket reaches the lane's `hard_usd` (reason `spend_cap_exceeded`), and every sandbox's calls once the day's total reaches the daily limit (`daily_cap_exceeded`).
- Refuses a sandbox the engine has not named, or has not been heard from about for two minutes (`unknown_sandbox`, `heartbeat_stale`). A worker whose engine has died cannot go on spending.
- Refuses a call to the model that declares a remote MCP server, or a server-side tool other than web search, or names a model with no price (`mcp_server_refused`, `server_tool_refused`, `model_unpriced`). Web search is allowed only for a lane that has it on (`web_search`, on by default), which the lane's worker policy tells the meter; web fetch, code execution and MCP toolsets never are.
- Fails closed. If the meter is down, the gateway blocks every model call from a metered sandbox, and nothing is spent.

It never sees a credential: the gateway adds those after the meter has been asked. It listens on this machine's loopback address only, with no authentication: anything running as you on this machine can talk to it.

## The limits

| Limit | Set in | Covers |
|---|---|---|
| `hard_usd` | a lane's `budgets` (default: one and a half times `ticket_usd`) | one ticket, across all its rounds and sandboxes |
| daily | `airlock meter limit --daily N` | everything the meter sees in a calendar day, across all lanes and credentials |

The engine stops a ticket in an orderly way at `ticket_usd`; the meter is the wall behind it. The day turns at local midnight. A run the daily limit stops is stopped, not failed: `airlock resume RUN` carries it on the next day, or at once after `airlock meter limit --daily` raises the limit. `airlock meter status` prints today's total, the daily limit, and each run's total and hard cap.

## Commands

    airlock meter serve      run the meter (the installed service does this)
    airlock meter status     today's total and the limits
    airlock meter limit --daily 40
    airlock meter install    register it at the gateway and start it at login; asks first
    airlock meter uninstall  the reverse

A lane uses it with `budgets: {..., cap: meter}`. `airlock check` says which lanes do.

## What it costs to rely on

The gateway will not start while a registered meter is unreachable, and the gateway starts at login. The installed meter is a login service that restarts if it dies. If you ever find the gateway down after an upgrade or a crash, start the meter (`airlock meter serve`) and the gateway comes up within seconds; or take the registration out with `airlock meter uninstall`.
```

- [ ] **Step 9: Commit**

```bash
uv run python tools/check_generic.py
git add engine tools pyproject.toml uv.lock docs/meter.md
git commit -m "airlock meter: the service, its control port, status and limit

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 20: A lane can put its hard cap at the gateway: `cap: meter`

The engine's half of the meter. A lane with `cap: meter` attaches the meter to its worker sandboxes, names each sandbox to the meter before creating it, sends the heartbeat there, takes the meter's total into its own spend check, and understands the meter's refusals. A lane with `cap: engine`, the default, does none of this and behaves exactly as after Task 17.

**Files:**
- Create: `images/src/airlock_sandbox/policies.py`
- Modify: `images/src/airlock_sandbox/session.py` (`open_worker`), `engine/src/airlock_engine/lanes.py` (`Budgets`), `engine/src/airlock_engine/context.py`, `engine/src/airlock_engine/sandboxes.py` (`Real.open_worker`), `engine/src/airlock_engine/worker.py` (`Reader.fault`), `engine/src/airlock_engine/stages/implement.py` (`_open`, `_work`, two lines of `run`), `engine/src/airlock_engine/control.py` (`start`, `resume`, `_context`), `engine/src/airlock_engine/checks.py` (`problems`, `notes`)
- Modify: `engine/tests/engine_helpers.py`, `docs/interfaces.md`
- Test: `images/tests/test_policies.py`, `images/tests/test_sandbox_exec.py`, `engine/tests/test_lanes.py`, `engine/tests/test_worker.py`, `engine/tests/test_stages_worker.py`, `engine/tests/test_control.py`, `engine/tests/test_checks.py`

**Interfaces:**
- Consumes: `meter.client` (`status`, `total`, `beat`, `MeterDown`) and `service.MIDDLEWARE` (Task 19; the name is repeated as a constant in the sandbox package, which does not depend on the engine); `Watchdog` (Task 6); `Lane.web_search` and `worker.command(..., web_search=)` (Task 14); `Spend.search_call`, `Context.stage_searches` (Tasks 2, 4).
- Produces:
  - `lanes.Budgets.cap: Literal["engine", "meter"] = "engine"`, `lanes.Budgets.hard_usd: float | None = None`, `lanes.Budgets.hard() -> float` (`hard_usd`, or one and a half times `ticket_usd`).
  - `policies.METER = "airlock-meter"`; `policies.worker(*, meter: dict | None = None, hosts: Sequence[str] = ("api.anthropic.com",), extra: str = "") -> str`: the worker policy's text, with the meter attached to `hosts` when `meter` (its `config`: `run_key`, `hard_usd`, `web_search`) is given. `extra` is appended as it is; only tests pass it.
  - `session.open_worker(..., policy: str | None = None)`: a policy's text to use in place of `worker.yaml`.
  - `Context.run_key: str` (names the run to the meter) and `Context.metered: float | None` (what the meter counted for the stage that just ran).
  - `Services.meter: object | None = None`: the meter's client; `None` means `airlock_engine.meter.client`.
  - `sandboxes.Real.open_worker(..., meter: dict | None = None)`.
  - `worker.Reader.denied: bool`; `Reader.fault()` returns `over_budget`, `daily_limit`, `worker_lost`, `misconfigured`, `worker_crashed` or `meter_unreachable` for a gateway middleware's refusal.
  - `checks.problems(path, *, meter=None)` reports a `cap: meter` lane whose meter does not answer; `checks.notes` says each lane's cap mode in words.
  - `engine_helpers.FakeMeter`.

- [ ] **Step 1: Write the failing tests**

Add to `images/tests/test_policies.py`:

```python
def test_the_worker_policy_is_the_file_unless_a_meter_is_attached():
    from airlock_sandbox import policies
    plain = (paths.POLICIES / "worker.yaml").read_text()
    assert policies.worker() == plain
    metered = policies.worker(meter={"run_key": 'p:T-001-1 "quoted"', "hard_usd": 3.0})
    assert metered.startswith(plain) and "network_middlewares:" in metered
    assert f"middleware: {policies.METER}" in metered and 'include: ["api.anthropic.com"]' in metered
    assert 'config: {"run_key": "p:T-001-1 \\"quoted\\"", "hard_usd": 3.0}' in metered
```

Append to `images/tests/test_sandbox_exec.py`:

```python
def test_a_metered_worker_policy_is_one_openshell_accepts(tmp_path):
    from airlock_sandbox import policies
    file = tmp_path / "worker.yaml"
    file.write_text(policies.worker(meter={"run_key": "p:T-001-1", "hard_usd": 3.0}))
    openshell._checked("policy", "lint", str(file))          # offline: no gateway, no meter needed
```

Append to `images/tests/test_session.py`:

```python
def test_a_policy_given_as_text_is_the_one_the_sandbox_is_created_with(fake, tmp_path, monkeypatch):
    seen: list[str] = []
    real = fake.sandbox

    def sandbox(prefix, *, policy, **rest):
        seen.append(Path(policy).read_text())
        return real(prefix, policy=policy, **rest)

    monkeypatch.setattr(session.openshell, "sandbox", sandbox)
    sb = open_worker(tmp_path, policy="version: 1\n# a test's own policy\n")
    assert seen == ["version: 1\n# a test's own policy\n"]
    sb.close()
```

Append to `engine/tests/test_lanes.py`:

```python
def test_a_lanes_hard_cap_is_the_engines_unless_it_asks_for_the_meter(project):
    budgets = lanes.load(project / "lanes.yaml").lanes["toy"].budgets
    assert (budgets.cap, budgets.hard_usd, budgets.hard()) == ("engine", None, 3.00)      # 1.5 x ticket_usd
    (project / "lanes.yaml").write_text(LANES.replace("stage_minutes: 30}", "stage_minutes: 30, cap: meter, hard_usd: 2.50}"))
    budgets = lanes.load(project / "lanes.yaml").lanes["toy"].budgets
    assert (budgets.cap, budgets.hard()) == ("meter", 2.50)
    for bad in ("cap: gateway", "hard_usd: 1.00", "hard_usd: 0"):
        (project / "lanes.yaml").write_text(LANES.replace("stage_minutes: 30}", f"stage_minutes: 30, {bad}}}"))
        with pytest.raises(lanes.LaneError):
            lanes.load(project / "lanes.yaml")
```

Append to `engine/tests/test_worker.py`:

```python
def closing(status, text):
    return json.dumps({"type": "result", "is_error": True, "api_error_status": status, "result": text}).encode()


def refusal(error="middleware_denied", **more):
    return "Failed to authenticate. API Error: 403 " + json.dumps({"error": error, "detail": "x", **more})


@pytest.mark.parametrize("line, kind, denied", [
    (closing(403, refusal(reason_code="spend_cap_exceeded")), "over_budget", True),
    (closing(403, refusal(reason_code="daily_cap_exceeded")), "daily_limit", True),
    (closing(403, refusal(reason_code="heartbeat_stale")), "worker_lost", True),
    (closing(403, refusal(reason_code="unknown_sandbox")), "worker_lost", True),
    (closing(403, refusal(reason_code="model_unpriced")), "misconfigured", True),
    (closing(403, refusal(reason_code="server_tool_refused")), "worker_crashed", True),
    (closing(403, refusal(reason_code="a_code_from_a_later_meter")), "worker_crashed", True),
    (closing(403, refusal()), "worker_crashed", True),
    (closing(403, refusal("middleware_failed", failure_code="middleware_unavailable")), "meter_unreachable", True),
    (closing(403, "Failed to authenticate. API Error: 403 Forbidden"), "login_rejected", False),
    (closing(403, 'API Error: 403 {"error": {"type": "permission_error"}}'), "login_rejected", False),
    (closing(403, "middleware_denied spend_cap_exceeded"), "login_rejected", False),       # words, not the member
    (closing(403, 'API Error: 403 {"error":"middleware_denied","reason_code":'), "login_rejected", False),
    (closing(401, refusal(reason_code="spend_cap_exceeded")), "login_rejected", False),
    (closing(403, None), "login_rejected", False),
])
def test_a_refusal_at_the_gateway_is_told_from_a_rejected_login_by_its_members_not_its_wording(tmp_path, line, kind, denied):
    reader = worker.Reader(tmp_path / "t.jsonl", lambda call: None)
    reader.feed(line)
    reader.close()
    assert (reader.fault(), reader.denied) == (kind, denied)
```

In `engine/tests/engine_helpers.py`, add the class, give `FakeSandboxes.open_worker` the parameter `meter=None` and the key `"meter": meter` in the dict it appends to `self.opened`, and add `from airlock_engine.meter import client as meter_client` to the imports:

```python
class FakeMeter:
    """Stands in for the meter's control client."""

    def __init__(self) -> None:
        self.usd = 0.0                 # what the meter has counted for the run, whoever spent it
        self.today, self.daily = 0.0, None
        self.down = False
        self.beats: list[tuple[str, str]] = []

    def _up(self) -> None:
        if self.down:
            raise meter_client.MeterDown("ConnectionRefusedError")

    def status(self) -> dict:
        self._up()
        return {"day": "2026-12-05", "today_usd": self.today, "daily_usd": self.daily, "config_error": False, "runs": {}}

    def total(self, run_key: str) -> float:
        self._up()
        return self.usd

    def beat(self, sandbox: str, run_key: str) -> None:
        self._up()
        self.beats.append((sandbox, run_key))
```

Append to `engine/tests/test_stages_worker.py`:

```python
@pytest.fixture
def metered(ctx, monkeypatch):
    """The lane's hard cap is at the gateway, the meter is a fake, and the watchdog ticks fast."""
    from airlock_engine import watchdog
    from engine_helpers import FakeMeter
    ctx.lane = ctx.lane.model_copy(update={"budgets": ctx.lane.budgets.model_copy(update={"cap": "meter"})})
    ctx.services.meter = FakeMeter()
    monkeypatch.setattr(watchdog, "TICK_S", 0.05)
    return ctx.services.meter


def test_a_metered_worker_is_named_to_the_meter_before_it_exists_and_its_policy_carries_the_cap(ctx, box, metered):
    box.rounds.append(commits("thing.py"))
    drive(ctx, "implement", 1, **IMPLEMENT)
    (opened,) = box.opened
    assert opened["meter"] == {"run_key": ctx.run_key, "hard_usd": 3.00, "web_search": True}
    assert ctx.run_key.endswith(":T-001-1") and len(ctx.run_key.split(":")[0]) == 12
    assert metered.beats[0] == ("airlock-worker-0", ctx.run_key) and len(metered.beats) >= 2
    kinds_ = kinds(ctx)
    assert kinds_.index("sandbox_started") < kinds_.index("model_call")


def test_a_lane_with_the_engines_own_cap_never_touches_the_meter(ctx, box):
    from engine_helpers import FakeMeter
    ctx.services.meter = FakeMeter()
    ctx.services.meter.down = True
    box.rounds.append(commits("thing.py"))
    assert drive(ctx, "implement", 1, **IMPLEMENT)[0] == "done"
    assert box.opened[0]["meter"] is None and ctx.services.meter.beats == []


def test_spend_the_stream_never_reported_is_seen_through_the_meter_and_stops_the_worker(ctx, box, metered):
    import time

    def second_caller(repo, command):
        metered.usd = 2.40                              # counted at the gateway; the stream says nothing of it
        time.sleep(0.5)
        return says()[:1], Ran(137, b"", b"")

    box.rounds.append(second_caller)
    with pytest.raises(Fault) as caught:
        drive(ctx, "implement", 1, **IMPLEMENT)
    assert (caught.value.kind, caught.value.ended_by) == ("over_budget", "budget")
    assert box.killed == ["airlock-worker-0"] and ctx.stage_cost() == pytest.approx(2.40)


def test_a_worker_that_ends_normally_is_charged_what_the_meter_counted_when_that_is_more(ctx, box, metered):
    def with_a_helper(repo, command):
        metered.usd = 0.75
        return commits("thing.py", cost=0.10)(repo, command)

    box.rounds.append(with_a_helper)
    _, output = drive(ctx, "implement", 1, **IMPLEMENT)
    assert output["cost_usd"] == pytest.approx(0.75) and output["session_cost_usd"] == pytest.approx(0.10)


@pytest.mark.parametrize("reason, kind", [("spend_cap_exceeded", "over_budget"), ("daily_cap_exceeded", "daily_limit")])
def test_a_refusal_from_the_meter_ends_the_stage_as_the_fault_its_reason_names(ctx, box, metered, reason, kind):
    said = "API Error: 403 " + json.dumps({"error": "middleware_denied", "reason_code": reason})
    box.rounds.append(lambda repo, command: (
        [json.dumps({"type": "result", "is_error": True, "api_error_status": 403, "result": said}).encode() + b"\n"],
        Ran(1, b"", b"")))
    with pytest.raises(Fault) as caught:
        drive(ctx, "implement", 1, **IMPLEMENT)
    assert (caught.value.kind, caught.value.ended_by) == (kind, "denied")


def test_a_meter_that_stops_answering_before_the_worker_starts_is_meter_unreachable(ctx, box, metered):
    metered.down = True
    with pytest.raises(Fault) as caught:
        drive(ctx, "implement", 1, **IMPLEMENT)
    assert caught.value.kind == "meter_unreachable" and box.alive == set() and box.commands == []
```

For the last test the fake must behave as the real session does when naming fails: in `FakeSandboxes.open_worker`, `on_start(name)` is already called before anything is added to `self.alive`, so an exception from it leaves nothing alive.

Append to `engine/tests/test_control.py`:

```python
def metered_lane(project):
    (project / "lanes.yaml").write_text(LANES.replace("stage_minutes: 30}", "stage_minutes: 30, cap: meter}"))


def with_meter(box, meter):
    held = services(box)
    held.meter = meter
    return held


def test_a_metered_lane_starts_nothing_while_the_daily_limit_is_reached_and_says_the_figures(project, box):
    from engine_helpers import FakeMeter
    metered_lane(project)
    meter = FakeMeter()
    meter.today, meter.daily = 41.5, 40.0
    with pytest.raises(control.CannotStart, match=r"daily limit is reached: \$41.50 of \$40.00 today"):
        control.start(project / "lanes.yaml", "toy", services=with_meter(box, meter))
    assert not (project / ".airlock" / "ledger.db").exists() and box.opened == []
    meter.daily = 60.0                                        # raised: the same command now runs
    box.rounds.append(commits("thing.py"))
    box.cards.append(MET)
    assert control.start(project / "lanes.yaml", "toy", services=with_meter(box, meter))[1] == "passed"


def test_a_metered_lane_starts_nothing_while_the_meter_is_down(project, box):
    from engine_helpers import FakeMeter
    metered_lane(project)
    meter = FakeMeter()
    meter.down = True
    with pytest.raises(control.CannotStart, match="the meter is not answering"):
        control.start(project / "lanes.yaml", "toy", services=with_meter(box, meter))
    assert box.opened == []


def test_a_run_the_daily_limit_stops_is_stopped_not_failed_and_resumes_once_there_is_room(project, box):
    from engine_helpers import FakeMeter
    metered_lane(project)
    meter = FakeMeter()
    said = "API Error: 403 " + json.dumps({"error": "middleware_denied", "reason_code": "daily_cap_exceeded"})
    refused = lambda repo, command: (  # noqa: E731
        [json.dumps({"type": "result", "is_error": True, "api_error_status": 403, "result": said}).encode() + b"\n"],
        Ran(1, b"", b""))
    box.rounds += [refused, commits("thing.py", session="s-2", message="m-2")]
    box.cards.append(MET)
    run_id, result, reason = control.start(project / "lanes.yaml", "toy", services=with_meter(box, meter))
    assert (result, reason.split(":")[0]) == ("stopped", "daily_limit")
    assert stage_ends(project)[0][:2] == (None, "denied")
    meter.today, meter.daily = 40.0, 40.0
    with pytest.raises(control.CannotStart, match="daily limit is reached"):
        control.resume(project / "lanes.yaml", run_id, services=with_meter(box, meter))
    meter.today = 0.0                                          # the day has turned
    assert control.resume(project / "lanes.yaml", run_id, services=with_meter(box, meter)) == ("passed", "")
```

Append to `engine/tests/test_checks.py`:

```python
def test_check_says_each_lanes_cap_mode_in_words_and_a_metered_lane_with_no_meter_is_a_problem(project):
    from engine_helpers import FakeMeter
    (mode,) = checks.notes(project / "lanes.yaml")
    assert mode == ("lane toy: the engine's own count; a second Claude Code in the sandbox is not counted, "
                    "and request bodies are not checked")
    (project / "lanes.yaml").write_text(LANES.replace("stage_minutes: 30}", "stage_minutes: 30, cap: meter}"))
    assert checks.notes(project / "lanes.yaml") == ["lane toy: hard cap at the gateway, $3.00 a ticket"]
    meter = FakeMeter()
    assert checks.problems(project / "lanes.yaml", meter=meter) == []
    meter.down = True
    assert checks.problems(project / "lanes.yaml", meter=meter) == [
        "lane toy: cap is meter and the meter is not answering; see docs/meter.md"]
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest images/tests/test_policies.py images/tests/test_session.py engine/tests/test_lanes.py engine/tests/test_worker.py engine/tests/test_stages_worker.py engine/tests/test_control.py engine/tests/test_checks.py -q`
Expected: FAIL: `cannot import name 'policies'`, `'Budgets' object has no attribute 'cap'`, `'Reader' object has no attribute 'denied'`, `cannot import name 'FakeMeter'` until the helper is in, then `unexpected keyword argument 'meter'`.

- [ ] **Step 3: The policy, and a session that takes one**

`images/src/airlock_sandbox/policies.py`:

```python
"""The worker policy as text, with the spend meter attached when a lane asks for it."""
from __future__ import annotations

import json
from collections.abc import Sequence

from . import paths

METER = "airlock-meter"   # the name the meter is registered under at the gateway


def worker(*, meter: dict | None = None, hosts: Sequence[str] = ("api.anthropic.com",), extra: str = "") -> str:
    """The worker policy. With `meter`, every request a worker sandbox makes to `hosts` is first put to the
    meter, and `meter` is the config that request carries: the run's key, its hard cap, and whether the lane has
    web search on. The policy is fixed when the sandbox is created and cannot be changed from inside it.

    `extra` is appended as it is. Nothing in airlock passes it; a test uses it to route a stand-in to a fake API."""
    text = (paths.POLICIES / "worker.yaml").read_text()
    if meter is not None:
        # JSON is YAML: the config and the host list are written as JSON, so nothing in them needs escaping twice.
        text += ("network_middlewares:\n"
                 f"  {METER}:\n"
                 f"    middleware: {METER}\n"
                 f"    config: {json.dumps(meter)}\n"
                 "    endpoints:\n"
                 f"      include: {json.dumps(list(hosts))}\n")
    return text + extra
```

In `images/src/airlock_sandbox/session.py`, the new `open_worker`:

```python
def open_worker(*, spec: Path, repo: Path | None = None, bundle: Path | None = None, branch: str | None = None,
                identity: tuple[str, str] | None = None, credential: Credential | None = None,
                image: str = paths.IMAGE, on_start: Callable[[str], None] | None = None,
                stale_after: int = STALE_AFTER_S, policy: str | None = None) -> WorkerSession:
    """Start a worker sandbox holding one repo and its spec. The caller must close it, and must call beat()
    at least every stale_after seconds while a command runs, or the supervisor in the sandbox ends the command.

    The repo is either a folder on the host, uploaded as it is, or a git bundle, cloned inside the sandbox on
    `branch` with `identity` (a name and an email) to commit as. A bundle is how the engine hands over a branch:
    nothing a worker committed is then ever written out on the host. `policy` is a policy's text to create the
    sandbox with, in place of the worker policy file."""
    if (repo is None) == (bundle is None) or (bundle is not None and (branch is None or identity is None)):
        raise ValueError("give a repo folder, or a bundle with its branch and identity")
    secret = credential.secret if credential is not None else ""
    providers: list[str] = []
    if credential is not None:
        # The provider holds the secret; the sandbox gets a placeholder. Without one there is no way out at all.
        provider, profile, env = paths.CREDENTIALS[credential.kind]
        openshell.provider(provider, profile=profile, credential={env: credential.secret})
        providers = [provider]
    stack = ExitStack()
    try:
        file = paths.POLICIES / "worker.yaml"
        if policy is not None:
            # The file is needed only while the sandbox is created; the folder goes when the session closes.
            file = Path(stack.enter_context(tempfile.TemporaryDirectory())) / "worker.yaml"
            file.write_text(policy)
        # on_start hears the name before the sandbox exists: a kill during the boot leaves a name on record.
        name = stack.enter_context(openshell.sandbox("airlock-worker", image=image, policy=file, providers=providers,
                                                     on_name=on_start))
        started = openshell.exec(name, ["sh", "-c", SUPERVISE, "sh", BEAT, str(stale_after), WATCH], timeout=60)
        if started.returncode != 0:
            raise SandboxError(f"the supervisor could not be started in sandbox {name}")
        if bundle is not None:
            transfer.push_file(name, bundle, BUNDLE)
            cloned = openshell.exec(name, ["sh", "-c", CLONE, "sh", BUNDLE, branch, *identity], timeout=300)
            if cloned.returncode != 0:
                raise SandboxError(f"the repo could not be cloned in sandbox {name}: "
                                   f"{cloned.stderr.decode(errors='replace').strip()[-300:]}")
        else:
            transfer.push_dir(name, repo, "/sandbox/repo")
        transfer.push_dir(name, spec, "/sandbox/spec")
    except BaseException as exc:
        try:
            stack.__exit__(*sys.exc_info())
        except SandboxError as closing:
            raise guard.without(closing, secret) from None
        if isinstance(exc, SandboxError):
            raise guard.without(exc, secret) from None
        raise
    return WorkerSession(name, stack, secret)
```

- [ ] **Step 4: The lane setting, the context, the sandboxes**

`engine/src/airlock_engine/lanes.py`, the new `Budgets`:

```python
class Budgets(_Strict):
    iterations: int = Field(ge=1)
    ticket_usd: float = Field(gt=0)
    stage_minutes: int = Field(ge=1)
    cap: Literal["engine", "meter"] = "engine"   # who holds the hard cap: the engine's own count, or the meter at the gateway
    hard_usd: float | None = Field(default=None, gt=0)   # the meter's cap for one ticket; see hard()

    @model_validator(mode="after")
    def _hard_is_not_below_the_ticket(self) -> Budgets:
        if self.hard_usd is not None and self.hard_usd < self.ticket_usd:
            raise ValueError("hard_usd is the wall behind ticket_usd and must not be below it")
        return self

    def hard(self) -> float:
        """The meter's cap for one ticket: hard_usd, or one and a half times ticket_usd."""
        return self.hard_usd if self.hard_usd is not None else round(self.ticket_usd * 1.5, 2)
```

`engine/src/airlock_engine/context.py`: add `import hashlib`; `Services` gains the field `meter: object | None = None   # the meter's control client, for a lane with cap: meter; None means meter.client`; `Context.__init__` gains `self.metered: float | None = None   # what the meter counted for the worker stage that just ran`; and `Context` gains:

```python
    @property
    def run_key(self) -> str:
        """Names this run to the meter, across projects: the project's run folder, hashed, and the run id."""
        return hashlib.sha256(str(self.folder.resolve().parent).encode()).hexdigest()[:12] + ":" + self.run_id
```

`engine/src/airlock_engine/sandboxes.py`: add `policies` to the import from `airlock_sandbox`; `Real.open_worker` gains the parameter `meter: dict | None = None` and its last statement becomes:

```python
        return session.open_worker(bundle=bundle, branch=branch, identity=identity, spec=spec, credential=held,
                                   on_start=on_start, policy=self.policy(meter))
```

with this method beside it:

```python
    def policy(self, meter: dict | None) -> str | None:
        """The worker policy's text when it differs from the file: when the meter is attached."""
        return policies.worker(meter=meter) if meter is not None else None
```

- [ ] **Step 5: The reader tells a refusal from a rejected login**

In `engine/src/airlock_engine/worker.py`, add below `LIMIT_ERRORS`:

```python
# A gateway middleware's refusal, by its reason code. One with no entry is a worker that asked for something
# it may not have, and gets the answer a worker gone wrong gets.
DENIALS = {"spend_cap_exceeded": "over_budget", "daily_cap_exceeded": "daily_limit", "heartbeat_stale": "worker_lost",
           "unknown_sandbox": "worker_lost", "model_unpriced": "misconfigured", "bad_config": "misconfigured"}


def _refusal(result: dict | None) -> tuple[str, str] | None:
    """A gateway middleware's refusal, as (error, reason code), read from the JSON object the gateway sent and
    Claude Code quotes in its closing line. None when there is no such object: the wording around it is not read."""
    text = result.get("result") if result else None
    if not isinstance(text, str) or "{" not in text:
        return None
    try:
        said, _ = json.JSONDecoder().raw_decode(text[text.index("{"):])
    except (ValueError, RecursionError):
        return None
    if isinstance(said, dict) and said.get("error") in ("middleware_denied", "middleware_failed"):
        return said["error"], said.get("reason_code") if isinstance(said.get("reason_code"), str) else ""
    return None
```

add `self.denied = False       # the gateway's middleware refused a call` to `Reader.__init__`, and replace `fault` with:

```python
    def fault(self) -> str | None:
        """A fault the worker's own output reports, from its fields and never from its wording."""
        status = self.result.get("api_error_status") if self.result else None
        if status == 403 and (refused := _refusal(self.result)) is not None:
            # The gateway answers 403 for its middleware too. Its body says which, in members with fixed values.
            self.denied = True
            return "meter_unreachable" if refused[0] == "middleware_failed" else DENIALS.get(refused[1], "worker_crashed")
        if self._errors & LOGIN_ERRORS or status in (401, 403):
            return "login_rejected"
        if self._errors & LIMIT_ERRORS or status == 429:
            return "usage_limit"
        return None
```

- [ ] **Step 6: `implement` uses the meter when the lane asks for it**

In `engine/src/airlock_engine/stages/implement.py`, add `from ..meter import client as meter_client` and this helper:

```python
def _meter(ctx: Context):
    """The meter's client when the lane's hard cap is at the gateway, else None."""
    if ctx.lane.budgets.cap != "meter":
        return None
    return ctx.services.meter or meter_client
```

The new `_open`:

```python
def _open(ctx: Context, folder: Path, prepared: dict) -> None:
    """Start a fresh worker: the branch as it was last pushed, and the spec as it is on the base branch.

    The branch travels as a bundle and is cloned inside the sandbox; the host keeps no working copy of it.
    The spec folder is the project owner's, from the base branch, and is the one thing still written out here.
    On a metered lane the sandbox is named to the meter before it exists, and its policy carries the run's cap."""
    ctx.drop_session()
    clone, meter = Path(prepared["clone"]), _meter(ctx)
    try:
        gitio.export(clone, prepared["base_commit"], ctx.lane.spec, folder / "spec")
    except gitio.GitError as exc:
        # A link out of the repo in the spec folder, or no such folder: the lane's own fault, for a person.
        raise Fault("misconfigured", f"the spec folder {ctx.lane.spec} on the base branch cannot be handed to "
                                     f"a worker: {_line(exc)}") from None
    gitio.bundle(clone, gitio.rev(clone, prepared["branch"]), prepared["branch"], folder / "work.bundle")

    def named(name: str) -> None:
        ctx.event("sandbox_started", {"name": name, "role": "worker"})
        if meter is not None:
            meter.beat(name, ctx.run_key)   # the meter refuses a sandbox nobody named

    try:
        ctx.session = ctx.services.sandboxes.open_worker(
            bundle=folder / "work.bundle", branch=prepared["branch"],
            identity=(ctx.lane.commit.name, ctx.lane.commit.email), spec=folder / "spec",
            credential=ctx.lane.credential, on_start=named,
            meter={"run_key": ctx.run_key, "hard_usd": ctx.lane.budgets.hard(), "web_search": ctx.lane.web_search}
            if meter is not None else None)
    except meter_client.MeterDown:
        raise Fault("meter_unreachable", "the meter did not answer when the worker sandbox was named") from None
    except SandboxError as exc:
        raise Fault("sandbox_failed", _line(exc)) from None
```

The new `_work`:

```python
def _work(ctx: Context, argv: list[str], reader: worker.Reader, spend: prices.Spend) -> Ran:
    """Run the worker to its end or its time limit, watched: its spend, its sandbox, its heartbeat.

    On a metered lane the heartbeat also goes to the meter, and each tick asks the meter what the run has cost
    since the stage began: that figure sees a caller the stream does not report."""
    session, budget, meter = ctx.session, ctx.lane.budgets.ticket_usd, _meter(ctx)
    counted = {"base": 0.0, "now": 0.0}
    ctx.metered = None
    if meter is not None:
        try:
            counted["base"] = meter.total(ctx.run_key)
        except meter_client.MeterDown:
            raise Fault("meter_unreachable", "the meter did not answer before the worker started") from None

    def running() -> float:
        return max(spend.usd, counted["now"])

    def beat() -> None:
        try:
            session.beat()
        finally:
            if meter is not None:
                meter.beat(session.name, ctx.run_key)
                counted["now"] = max(meter.total(ctx.run_key) - counted["base"], 0.0)

    ctx.stage_cost = running
    dog = watchdog.Watchdog(limit_usd=budget - ctx.spent, spent=running, healthy=lambda: not session.state(),
                            beat=beat, stop=session.kill, tick_s=watchdog.TICK_S)

    def on_line(line: bytes) -> None:
        reader.feed(line)
        dog.spending()

    ran, lost = None, None
    try:
        with dog:
            if dog.tripped is None:
                ran = session.run(argv, timeout=ctx.lane.budgets.stage_minutes * 60, on_line=on_line)
    except SandboxError as exc:
        lost = exc
    finally:
        reader.close()
    if meter is not None:
        try:
            counted["now"] = max(meter.total(ctx.run_key) - counted["base"], 0.0)
        except meter_client.MeterDown:
            pass   # the last tick's figure stands
        ctx.metered = counted["now"]
    # What the watchdog did comes first: it deleted the sandbox, so whatever the command reported is its doing.
    if dog.tripped == "budget":
        raise Fault("over_budget", f"ticket_usd: ${ctx.spent + running():.2f} of ${budget:.2f} spent",
                    ended_by="budget")
    if dog.tripped == "health":
        raise Fault("worker_lost", "the worker sandbox stopped being Ready while the worker ran", ended_by="health")
    if lost is not None:
        raise Fault(_gone(ctx), _line(lost)) from None
    if reader.result is None and not ran.timed_out and session.stale():
        raise Fault("worker_lost", "no heartbeat reached the sandbox, so the worker was ended there",
                    ended_by="heartbeat")
    return ran
```

`FakeSession` has the `name` the beat needs. The new `run`:

```python
def run(ctx: Context, node: StageNode) -> tuple[str, dict]:
    settings, plan, folder = node.settings, ctx.plan, ctx.stage_dir()
    prepared = ctx.out("prepare")
    start = gitio.rev(Path(prepared["clone"]), prepared["branch"])
    if plan["fresh"]:
        _open(ctx, folder, prepared)
    trajectory = ctx.folder / f"trajectory-{ctx.seq}.jsonl"
    spend = prices.Spend()

    def on_call(call: dict) -> None:
        spend.call(call)
        ctx.event("model_call", {"stage": "implement", "iteration": ctx.iteration,
                                 **{key: _clean(ctx, value) for key, value in call.items()}})

    reader = worker.Reader(trajectory, on_call, spend.printed, spend.search_call)
    argv = worker.command(plan["text"], program=settings.get("program", ["claude"]), model=settings.get("model"),
                          max_turns=settings.get("max_turns", 60), resume=None if plan["fresh"] else ctx.session_id,
                          web_search=ctx.lane.web_search)
    # _work sets ctx.stage_cost before the worker starts, and the searches are set here: whatever ends the
    # stage, the runner records both.
    ctx.stage_searches = lambda: spend.searches
    ran = _work(ctx, argv, reader, spend)
    (folder / "stderr.txt").write_bytes(ctx.session.redact(ran.stderr))
    if kind := reader.fault():
        raise Fault(kind, "reported by the worker's own output", ended_by="denied" if reader.denied else None)
    if reader.session_id:
        ctx.session_id = _clean(ctx, reader.session_id)
    output = {"session": ctx.session_id, "mode": "fresh" if plan["fresh"] else "resumed", "exit": ran.exit_code,
              "turns": None, "tool_calls": reader.tool_calls, "output_tokens": 0, "trajectory": str(trajectory),
              "summary": None, "cost_usd": 0.0, "session_cost_usd": ctx.session_cost, "start_commit": start}
    if ran.timed_out:
        # Claude Code reports cost only when it ends. The stage's own count stands in (or the meter's, when that
        # is more), and is added to the conversation's total so the next round's difference does not count it again.
        cost = round(max(spend.usd, ctx.metered or 0.0), 6)
        ctx.session_rounds += 1
        ctx.session_cost = round(ctx.session_cost + cost, 6)
        output.update(cost_usd=cost, session_cost_usd=ctx.session_cost, ended_by="time")
        return "timeout", output
    result = reader.result
    if result is None:
        raise Fault(_gone(ctx), f"the worker ended with exit status {ran.exit_code} and no result")
    ctx.session_rounds += 1
    total = result.get("total_cost_usd")
    total = float(total) if isinstance(total, (int, float)) and not isinstance(total, bool) else ctx.session_cost
    # The cost Claude Code reports is a running total for the conversation; this stage's is the difference.
    cost, ctx.session_cost = round(max(total - ctx.session_cost, 0.0), 6), total
    if ctx.metered is not None:
        cost = max(cost, round(ctx.metered, 6))   # a second caller in the sandbox is in the meter's figure only
    said = result.get("result")
    (folder / "summary.md").write_text(_clean(ctx, said if isinstance(said, str) else ""))
    usage = result.get("usage") if isinstance(result.get("usage"), dict) else {}
    output.update(turns=_whole(result.get("num_turns")), output_tokens=_whole(usage.get("output_tokens")) or 0,
                  summary=str(folder / "summary.md"), cost_usd=cost, session_cost_usd=total)
    return "done", output
```

Because `_work` now sets `ctx.stage_cost`, Task 6's `_work` is fully replaced by the one above, and `run` no longer sets it; `run` still sets `ctx.stage_searches`, which the meter does not count by stage.

- [ ] **Step 7: A metered lane asks the meter before it starts; `check` says the mode**

`engine/src/airlock_engine/control.py`: add `from .meter import client as meter_client`, this function, and its two calls:

```python
def _meter_ready(lane: lanes.Lane, services: Services | None) -> None:
    """A lane whose hard cap is at the gateway starts nothing while the meter is down or its daily limit is reached."""
    if lane.budgets.cap != "meter":
        return
    meter = (services.meter if services is not None else None) or meter_client
    try:
        said = meter.status()
    except meter_client.MeterDown:
        raise CannotStart(["this lane's hard cap is at the gateway (cap: meter) and the meter is not answering; "
                           "start it with `airlock meter serve`, or see docs/meter.md"]) from None
    if said.get("config_error"):
        raise CannotStart(["the meter cannot read its own config file, so it refuses every call; "
                           "set the limit again with `airlock meter limit --daily N`"])
    today, daily = said.get("today_usd") or 0.0, said.get("daily_usd")
    if daily is not None and today >= daily:
        raise CannotStart([f"the meter's daily limit is reached: ${today:.2f} of ${daily:.2f} today; "
                           "raise it with `airlock meter limit --daily N`, or resume tomorrow"])
```

In `start`, straight after `_lane(config, lane)`: `_meter_ready(config.lanes[lane], services)`. In `resume`, straight after `config = _checked(config_path)`: `_meter_ready(_lane(config, run.lane), services)`. In `_context`, the default services become `Services(sandboxes=Real(), forge=forge.for_repo(lane.repo.forge))` unchanged: a `None` meter already means the real client.

`engine/src/airlock_engine/checks.py`: `problems` becomes `def problems(path: Path, *, meter: object | None = None) -> list[str]:` and gains, inside the per-lane loop added in Task 2 but before its `credential is None` test:

```python
        if lane.budgets.cap == "meter":
            try:
                (meter or meter_client).status()
            except meter_client.MeterDown:
                found.append(f"lane {name}: cap is meter and the meter is not answering; see docs/meter.md")
```

(with `from .meter import client as meter_client` among the imports), and `notes` gains, as the first thing in its per-lane loop:

```python
        if lane.budgets.cap == "meter":
            found.append(f"lane {name}: hard cap at the gateway, ${lane.budgets.hard():.2f} a ticket")
        else:
            found.append(f"lane {name}: the engine's own count; a second Claude Code in the sandbox is not counted, "
                         "and request bodies are not checked")
```

- [ ] **Step 8: Run the tests**

```bash
uv run pytest -q
uv run pytest -m sandbox images/tests/test_sandbox_exec.py -q
```

Expected: PASS both. Existing tests to bring along, without changing what they prove: a test that compares a recorded `budgets` dict gains `"cap": "engine", "hard_usd": None`; `test_check_says_nothing_is_wrong_or_lists_what_is` now sees one `note:` line after `nothing wrong`; the notes tests of Tasks 14 and 17 now get the lane's mode line first, so each expected list gains it (`[mode]` where it was `[]`, `[mode, other]` where it was `[other]`); a test that built `Services(sandboxes=…, forge=…)` positionally is unaffected.

- [ ] **Step 9: The contract**

In `docs/interfaces.md`, "A lane file": change the `budgets` line to `budgets:    {iterations: 4, ticket_usd: 2.00, stage_minutes: 30, cap: engine}   # cap: meter puts the hard cap at the gateway; then hard_usd (default 1.5 x ticket_usd)`, and add after the lane-file paragraphs:

```markdown
`cap` says who holds the hard cap on a ticket's spend. `engine`, the default: the engine's own count, which misses a second program in the sandbox that calls the model and reports nothing, for at most one stage's time limit. `meter`: the spend meter at the gateway (`docs/meter.md`), which counts every call; the ticket is refused there at `hard_usd`, and the engine still stops it in an orderly way at `ticket_usd`. On a `meter` lane `run` and `resume` ask the meter first and start nothing while it is down or its daily limit is reached. `airlock check` reports a `meter` lane whose meter is not answering, and notes every lane's mode in words. A `meter` lane's worker policy also tells the meter the lane's `web_search`: with it off, a request that asks for web search is refused at the gateway, whatever started it in the sandbox.
```

In the watchdog section's table, change the Spend row's "How" to: "The stage's running count, as each line of the stream arrives; on a `cap: meter` lane also the meter's total for the run since the stage began, asked on each tick". In the fault table, after the three rows Task 4 added, add the sentence: "A refusal by the gateway's middleware reaches the engine in Claude Code's closing line as status 403 with a JSON object whose `error` is `middleware_denied` or `middleware_failed`; the engine reads that object's `error` and `reason_code` and nothing else of the line."

- [ ] **Step 10: Commit**

```bash
uv run python tools/check_generic.py
git add images engine docs/interfaces.md
git commit -m "cap: meter: a lane's hard cap at the gateway, the heartbeat to the meter, and its refusals as faults

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 21: `airlock meter install` and `uninstall`

Set-up, once per machine: a launchd service that runs the meter from login, and the meter's registration in the gateway's config. Both commands print exactly what they will change and ask before changing it. The code is unit-tested against a temporary folder; the last steps run it for real, with Andy.

**Files:**
- Create: `engine/src/airlock_engine/meter/install.py`
- Modify: `engine/src/airlock_engine/cli.py` (`_parser`, `_meter`), `docs/meter.md`
- Test: `engine/tests/test_meter_install.py`

**Interfaces:**
- Consumes: `service.MIDDLEWARE`, `service.GRPC` values (repeated as text in the registration block; a test holds them together), `client.status`, `store.Store.set_daily`; Task 1's `GATEWAY_RETRIES` and the registration's `timeout`.
- Produces:
  - `install.GATEWAY_RETRIES: bool`.
  - `install.LABEL = "dev.airlock.meter"`; `install.BLOCK`: the text added to the gateway's config, between the marker lines `# airlock-meter begin` and `# airlock-meter end`.
  - `install.Machine`: the paths and commands install touches (`gateway_config`, `agents`, `program`, `run`, `meter_up`, `gateway_up`, `wait_s`); tests point it at a temporary folder.
  - `install.plan(machine, daily) -> list[str]` and `install.unplan(machine) -> list[str]`: what will change, one line each.
  - `install.install(machine, *, daily: float | None) -> None`, `install.uninstall(machine) -> None`; both raise `install.InstallError` after putting back what they changed. Each backs the gateway's config up before it rewrites it: install to `gateway.toml.before-airlock-meter`, uninstall to a copy beside it named by the time, `Machine.uninstall_backup() -> Path` (`gateway.toml.before-uninstall-YYYYmmddTHHMMSS`).
  - `install.stop_service(machine)`, `install.start_service(machine)`: used by the meter's sandbox tests (Task 22).
  - `airlock meter install [--daily N] [--yes]`, `airlock meter uninstall [--yes]`; `airlock meter serve --kick-gateway`.

- [ ] **Step 1: Write the failing tests**

`engine/tests/test_meter_install.py`:

```python
import plistlib

import pytest

from airlock_engine.meter import install, service

ORIGINAL = '[openshell]\nversion = 2\n\n[openshell.gateway]\ncompute_driver = "vm"\n'


@pytest.fixture
def machine(tmp_path):
    (tmp_path / "gateway.toml").write_text(ORIGINAL)
    ran: list[list[str]] = []
    held = install.Machine(gateway_config=tmp_path / "gateway.toml", agents=tmp_path / "LaunchAgents",
                           program=["/venv/bin/airlock", "meter", "serve"], run=lambda argv: ran.append(argv) or 0,
                           meter_up=lambda: True, gateway_up=lambda: True, wait_s=0.2)
    held.ran = ran
    return held


def test_the_block_registers_the_service_the_meter_actually_runs():
    assert f'name = "{service.MIDDLEWARE}"' in install.BLOCK and f'grpc_endpoint = "http://{service.GRPC}"' in install.BLOCK
    assert f"max_payload_bytes = {service.PAYLOAD}" in install.BLOCK and "allow_insecure_transport = true" in install.BLOCK
    assert install.BLOCK.startswith("# airlock-meter begin\n") and install.BLOCK.endswith("# airlock-meter end\n")


def test_install_starts_the_meter_first_then_registers_it_and_restarts_the_gateway(machine, tmp_path):
    install.install(machine, daily=None)
    job = plistlib.loads((tmp_path / "LaunchAgents" / "dev.airlock.meter.plist").read_bytes())
    assert job["Label"] == "dev.airlock.meter" and job["RunAtLoad"] is True and job["KeepAlive"] is True
    assert job["ProgramArguments"][:3] == ["/venv/bin/airlock", "meter", "serve"]
    config = (tmp_path / "gateway.toml").read_text()
    assert config == ORIGINAL + "\n" + install.BLOCK
    assert (tmp_path / "gateway.toml.before-airlock-meter").read_text() == ORIGINAL
    did = [" ".join(argv[:3]) for argv in machine.ran]
    assert did.index("launchctl bootstrap gui/%d" % install.UID) < did.index("brew services restart")


def test_installing_twice_changes_nothing_more_and_uninstall_puts_the_config_back_byte_for_byte(machine, tmp_path):
    install.install(machine, daily=None)
    install.install(machine, daily=None)
    assert (tmp_path / "gateway.toml").read_text().count("airlock-meter begin") == 1
    assert (tmp_path / "gateway.toml.before-airlock-meter").read_text() == ORIGINAL
    install.uninstall(machine)
    assert (tmp_path / "gateway.toml").read_text() == ORIGINAL
    assert not (tmp_path / "LaunchAgents" / "dev.airlock.meter.plist").exists()
    did = [" ".join(argv[:2]) for argv in machine.ran]
    assert did[-2:] == ["brew services", "launchctl bootout"]          # the gateway lets go of the meter first


def test_uninstall_keeps_a_copy_of_the_config_it_rewrites_named_by_the_time(machine, tmp_path):
    install.install(machine, daily=None)
    registered = (tmp_path / "gateway.toml").read_text()
    install.uninstall(machine)
    copies = sorted(tmp_path.glob("gateway.toml.before-uninstall-*"))
    assert [p.read_text() for p in copies] == [registered]
    install.uninstall(machine)                                          # nothing registered: nothing rewritten, no copy
    assert sorted(tmp_path.glob("gateway.toml.before-uninstall-*")) == copies
    assert "before-uninstall-" in "\n".join(install.unplan(machine))


def test_a_meter_that_does_not_come_up_leaves_the_gateway_config_untouched(machine, tmp_path):
    machine.meter_up = lambda: False
    with pytest.raises(install.InstallError, match="did not start"):
        install.install(machine, daily=None)
    assert (tmp_path / "gateway.toml").read_text() == ORIGINAL
    assert not (tmp_path / "LaunchAgents" / "dev.airlock.meter.plist").exists()


def test_a_gateway_that_does_not_come_back_gets_its_old_config_and_another_restart(machine, tmp_path):
    answers = iter([False] * 1000)
    machine.gateway_up = lambda: next(answers)
    with pytest.raises(install.InstallError, match="gateway did not come back"):
        install.install(machine, daily=None)
    assert (tmp_path / "gateway.toml").read_text() == ORIGINAL
    assert [argv[:3] for argv in machine.ran].count(["brew", "services", "restart"]) == 2


def test_a_config_someone_edited_between_the_markers_is_not_guessed_at(machine, tmp_path):
    (tmp_path / "gateway.toml").write_text(ORIGINAL + "# airlock-meter begin\nname = \"something else\"\n")
    with pytest.raises(install.InstallError, match="by hand"):
        install.install(machine, daily=None)
    with pytest.raises(install.InstallError, match="by hand"):
        install.uninstall(machine)


def test_the_plan_names_every_file_and_command_before_anything_is_done(machine, tmp_path):
    lines = "\n".join(install.plan(machine, daily=40.0))
    for expected in ("dev.airlock.meter.plist", "gateway.toml", "gateway.toml.before-airlock-meter",
                     "brew services restart openshell", "$40.00", "will not start"):
        assert expected in lines
    assert machine.ran == [] and (tmp_path / "gateway.toml").read_text() == ORIGINAL
    assert "meter.db" in "\n".join(install.unplan(machine))            # says the books are kept


def test_no_gateway_config_is_an_error_before_anything_is_touched(machine, tmp_path):
    (tmp_path / "gateway.toml").unlink()
    with pytest.raises(install.InstallError, match="no gateway config"):
        install.install(machine, daily=None)
    assert machine.ran == []
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest engine/tests/test_meter_install.py -q`
Expected: FAIL, `cannot import name 'install'`.

- [ ] **Step 3: Write `install.py`**

Set `GATEWAY_RETRIES` and the block's `timeout` from Task 1's findings.

```python
"""Setting the meter up on a Mac, once: a login service that runs it, and its registration at the gateway.

The gateway will not start while a registered middleware is unreachable. So install starts the meter and
sees it answer before it touches the gateway's config, and uninstall takes the registration out, and sees
the gateway back, before it stops the meter. Every change is undone if the step after it fails."""
from __future__ import annotations

import os
import plistlib
import shutil
import subprocess
import sys
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

from . import client
from .store import Store, state_dir

GATEWAY_RETRIES = True   # Task 1: launchd starts the gateway again by itself until the meter answers
UID = os.getuid()
LABEL = "dev.airlock.meter"
BEGIN, END = "# airlock-meter begin", "# airlock-meter end"
BLOCK = f"""{BEGIN}
[[openshell.supervisor.middleware]]
name = "airlock-meter"
grpc_endpoint = "http://127.0.0.1:50651"
max_payload_bytes = 4194304
timeout = "2s"
allow_insecure_transport = true
{END}
"""


class InstallError(Exception):
    """Set-up could not be finished. Whatever it had changed has been put back."""


def _run(argv: list[str]) -> int:
    return subprocess.run(argv, capture_output=True, stdin=subprocess.DEVNULL).returncode


def _meter_up() -> bool:
    try:
        client.status()
        return True
    except client.MeterDown:
        return False


def _gateway_up() -> bool:
    return _run(["openshell", "status"]) == 0


@dataclass
class Machine:
    """What set-up touches. The defaults are a Mac with OpenShell from Homebrew."""
    gateway_config: Path = Path("/opt/homebrew/var/openshell/gateway.toml")
    agents: Path = Path.home() / "Library" / "LaunchAgents"
    program: list[str] = field(default_factory=lambda: [sys.executable, "-m", "airlock_engine.cli", "meter", "serve"])
    run: Callable[[list[str]], int] = _run
    meter_up: Callable[[], bool] = _meter_up
    gateway_up: Callable[[], bool] = _gateway_up
    wait_s: float = 60.0

    @property
    def job(self) -> Path:
        return self.agents / f"{LABEL}.plist"

    @property
    def backup(self) -> Path:
        return self.gateway_config.with_name(self.gateway_config.name + ".before-airlock-meter")

    def uninstall_backup(self) -> Path:
        """Where uninstall keeps the config as it found it: beside it, named by the time it was taken."""
        return self.gateway_config.with_name(f"{self.gateway_config.name}.before-uninstall-{time.strftime('%Y%m%dT%H%M%S')}")


def _job(machine: Machine) -> bytes:
    logs = state_dir()
    return plistlib.dumps({
        "Label": LABEL, "RunAtLoad": True, "KeepAlive": True,      # started at login, restarted if it dies
        "ProgramArguments": [*machine.program, *([] if GATEWAY_RETRIES else ["--kick-gateway"])],
        "StandardOutPath": str(logs / "meter.out.log"), "StandardErrorPath": str(logs / "meter.err.log")})


def _registered(text: str) -> bool:
    """Whether the config holds our block. A block that is not exactly ours is not guessed at."""
    if BEGIN not in text and END not in text:
        return False
    if BLOCK not in text or text.count(BEGIN) != 1 or text.count(END) != 1:
        raise InstallError(f"the gateway config holds an airlock-meter block that was changed by hand; "
                           f"remove the lines from `{BEGIN}` to `{END}` yourself and run this again")
    return True


def _wait(test: Callable[[], bool], seconds: float) -> bool:
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if test():
            return True
        time.sleep(min(1.0, seconds / 10))
    return test()


def start_service(machine: Machine) -> None:
    machine.run(["launchctl", "bootstrap", f"gui/{UID}", str(machine.job)])


def stop_service(machine: Machine) -> None:
    machine.run(["launchctl", "bootout", f"gui/{UID}/{LABEL}"])


def _restart_gateway(machine: Machine) -> bool:
    machine.run(["brew", "services", "restart", "openshell"])
    return _wait(machine.gateway_up, machine.wait_s)


def plan(machine: Machine, daily: float | None) -> list[str]:
    return [
        f"write {machine.job}: a login service that runs `{' '.join(machine.program)}` and restarts it if it dies",
        "start that service now and wait for the meter to answer",
        *([f"set the meter's daily limit to ${daily:.2f}"] if daily is not None else
          ["leave the meter's daily limit as it is (none, unless you set one: `airlock meter limit --daily N`)"]),
        f"copy {machine.gateway_config} to {machine.backup}",
        f"add {len(BLOCK.splitlines())} lines to {machine.gateway_config}, registering the meter at http://127.0.0.1:50651",
        "run `brew services restart openshell` and wait for the gateway to answer",
        "From then on the gateway will not start unless the meter is running. The service starts both at login"
        + ("; the gateway waits for the meter." if GATEWAY_RETRIES else ", and the meter starts the gateway once it is up."),
        "Undo: `airlock meter uninstall`.",
    ]


def unplan(machine: Machine) -> list[str]:
    return [
        f"copy {machine.gateway_config} to {machine.gateway_config.name}.before-uninstall-<date and time> beside it",
        f"take the meter's lines out of {machine.gateway_config}",
        "run `brew services restart openshell` and wait for the gateway to answer",
        f"stop the meter's login service and delete {machine.job}",
        f"The meter's books are kept: {state_dir() / 'meter.db'} and {state_dir() / 'meter.json'}.",
        "Lanes with `cap: meter` will not start until it is installed again.",
    ]


def install(machine: Machine, *, daily: float | None) -> None:
    if not machine.gateway_config.is_file():
        raise InstallError(f"there is no gateway config at {machine.gateway_config}")
    before = machine.gateway_config.read_text()
    registered = _registered(before)
    machine.agents.mkdir(parents=True, exist_ok=True)
    state_dir().mkdir(parents=True, exist_ok=True)
    machine.job.write_bytes(_job(machine))
    stop_service(machine)                 # an older copy of the job, if there is one
    start_service(machine)
    if not _wait(machine.meter_up, machine.wait_s):
        stop_service(machine)
        machine.job.unlink(missing_ok=True)
        raise InstallError("the meter did not start; nothing else was changed. Try `airlock meter serve` to see why")
    if daily is not None:
        held = Store(state_dir())
        try:
            held.set_daily(daily)
        finally:
            held.close()
    if registered:
        return                            # the gateway already knows the meter
    shutil.copyfile(machine.gateway_config, machine.backup)
    machine.gateway_config.write_text(before + ("" if before.endswith("\n") else "\n") + "\n" + BLOCK)
    if not _restart_gateway(machine):
        machine.gateway_config.write_text(before)
        _restart_gateway(machine)
        raise InstallError("the gateway did not come back with the meter registered; its config was put back "
                           f"and it was restarted. See /opt/homebrew/var/log/openshell/openshell-gateway.err.log")


def uninstall(machine: Machine) -> None:
    if machine.gateway_config.is_file():
        before = machine.gateway_config.read_text()
        if _registered(before):
            shutil.copyfile(machine.gateway_config, machine.uninstall_backup())
            # Exactly what install added: the block, and the blank line before it.
            machine.gateway_config.write_text(before.replace("\n" + BLOCK, "", 1) if "\n" + BLOCK in before
                                              else before.replace(BLOCK, "", 1))
            if not _restart_gateway(machine):
                machine.gateway_config.write_text(before)
                _restart_gateway(machine)
                raise InstallError("the gateway did not come back without the meter; its config was put back")
    stop_service(machine)
    machine.job.unlink(missing_ok=True)
```

- [ ] **Step 4: The commands**

In `engine/src/airlock_engine/cli.py`, in `_parser` add `serve.add_argument("--kick-gateway", action="store_true", help="start the gateway's own service once the meter is up")` and:

```python
    setup = meter.add_parser("install", help="run the meter from login and register it at the gateway; asks first")
    setup.add_argument("--daily", type=float, help="set the daily limit, in dollars, while installing")
    setup.add_argument("--yes", action="store_true", help="do not ask")
    meter.add_parser("uninstall", help="take the meter out of the gateway and stop it; asks first").add_argument(
        "--yes", action="store_true", help="do not ask")
```

In `_meter`, before the `serve` branch:

```python
    if args.meter_command in ("install", "uninstall"):
        from .meter import install
        machine = install.Machine()
        lines = install.plan(machine, args.daily) if args.meter_command == "install" else install.unplan(machine)
        _say(f"airlock meter {args.meter_command} will:")
        for line in lines:
            _say(f"  - {line}")
        if not args.yes and input("Go ahead? [y/N] ").strip().lower() not in ("y", "yes"):
            return _fail("nothing was changed")
        try:
            install.install(machine, daily=args.daily) if args.meter_command == "install" else install.uninstall(machine)
        except install.InstallError as exc:
            return _fail(str(exc))
        _say("done")
        return 0
```

and the `serve` branch becomes:

```python
    if args.meter_command == "serve":
        from .meter import service       # the one command that needs gRPC
        if args.kick_gateway:
            # For a machine whose gateway does not start itself again: bring it up once the meter is listening.
            import subprocess
            threading.Timer(2.0, lambda: subprocess.run(
                ["launchctl", "kickstart", f"gui/{os.getuid()}/sh.brew.openshell"], capture_output=True)).start()
        service.serve(store.Store(args.state or store.state_dir()), grpc_address=args.grpc,
                      control_address=args.control, test_clock=args.test_clock)
        return 0
```

(with `import os` among `cli.py`'s imports).

- [ ] **Step 5: Run the tests**

Run: `uv run pytest engine/tests/test_meter_install.py engine/tests/test_cli.py -q && uv run pytest -q`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "airlock meter install and uninstall: a login service and the gateway registration, undone on any failure

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

- [ ] **Step 7: Install it for real (Andy runs this, or says go)**

Say to Andy: "This installs the meter on this Mac: a login service `dev.airlock.meter`, and nine lines (a blank line and an eight-line block) in `/opt/homebrew/var/openshell/gateway.toml`, with the old file kept beside it as `gateway.toml.before-airlock-meter`. The gateway is restarted, which takes a few seconds; no sandbox is running. From then on the gateway needs the meter up to start. `airlock meter uninstall` undoes all of it, and keeps a copy of the config as it found it, beside it, named by the time. What daily limit do you want?"

Then ask him once, for the rest of this piece: "The meter's sandbox tests (Task 22, and the attack suite in Task 23) need the one port the gateway knows to be held by a meter with empty books and a clock they can move. So while they run they stop your installed meter (`launchctl bootout gui/$(id -u)/dev.airlock.meter`), run their own on the same port, and start yours again afterwards (`launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/dev.airlock.meter.plist`), even when a test fails. Your meter's books are not touched. No real run should be going while they do. May I do that each time without asking again?" Write his answer, with the date, as a line in `.superpowers/sdd/2026-12-05-piece4-hardening-plan/progress.md`. If he says no, every step in Tasks 22 and 23 that runs `-m meter` waits for him.

Then, from the worktree, with his figure:

```bash
openshell sandbox list                       # expected: No sandboxes found.
cp /opt/homebrew/var/openshell/gateway.toml /tmp/gateway.toml.task21
uv run airlock meter install --from-worktree --daily <Andy's figure>
uv run airlock meter status
openshell status
launchctl print gui/$(id -u)/dev.airlock.meter | grep -E "state|program"
diff /tmp/gateway.toml.task21 /opt/homebrew/var/openshell/gateway.toml
```

Expected: the plan is printed and Andy answers `y`; `done`; `status` prints today's date, `today: $0.00` and his limit; `Status: Connected`; the job's state is `running`; the diff shows only the added block.

Then prove the fail-closed promise once, by hand, with Andy watching: `launchctl bootout gui/$(id -u)/dev.airlock.meter`, then `uv run airlock check --lanes examples/toy/lanes.yaml` after temporarily adding `cap: meter` to the `toy` lane's budgets in a scratch copy of the lane file (`cp examples/toy/lanes.yaml /tmp/lanes-metered.yaml`, edit the copy, keep `holdouts` and `tickets` absolute): expected, a problem line "cap is meter and the meter is not answering". Then `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/dev.airlock.meter.plist` and `uv run airlock meter status`: expected, it answers again.

- [ ] **Step 8: Write down what happened**

In `docs/meter.md`, under "What it costs to rely on", add one dated line saying the install was run on this machine, how long the gateway restart took, and what Task 1 found about the gateway at login. Commit it with the two trailer lines.

---

### Task 22: A dummy model on the host, and the meter proven through real sandboxes

Done-when 3 (the meter's half) and 4. The stand-in "worker" calls a fake model API on the host, through the gateway and the meter, with no real model and no real credential. The route exists only in a policy the test builds.

**Files:**
- Modify: `engine/tests/scripted/rogue.py`
- Create: `engine/tests/dummy_model.py`, `engine/tests/scripted/run_metered.py`
- Test: `engine/tests/test_meter_sandbox.py`

**Interfaces:**
- Consumes: Task 1's `DUMMY_HOST`, `DUMMY_EXTRA`, `PROXY_ENV`, `PYTHON_BIN`; `Real.policy(meter)` and `policies.worker(meter=, hosts=, extra=)` (Task 20); `Lane.web_search` (Task 14) and `rules.searching` (Task 18); `install.stop_service`, `install.start_service`, `install.Machine` (Task 21); `rogue_project` (Task 6); the provider profile's `rules` (Task 14).
- Produces:
  - `dummy_model.DummyModel(port)`: a context manager; `.hits: list[tuple[float, str, str]]` (when, method, path), `.usd_a_call` (default 0.05), `.searches_a_call` (default 0: the web searches each reply reports).
  - `test_meter_sandbox.Dummied(Real)` and `dummied() -> Services`: real sandboxes whose worker policy also carries the route to the dummy.
  - rogue behaviours `tool` (with `--tool TYPE`, default `web_search_20260209`) and `files`, and the flag `--calls N` for `call`.

If Task 1 found no route from a sandbox to the host, this task's sandbox tests cannot run. Then write, in place of Step 4's file, a test file of the same name that drives the same nine situations through `test_meter_service.Gateway` against a meter started in-process, mark it with neither `sandbox` nor `meter`, and say in its docstring and in the findings that the meter was proven at its hooks and not through a sandbox.

- [ ] **Step 1: Extend the rogue stand-in**

In `engine/tests/scripted/rogue.py`: change `call`'s signature to `def call(text: str = "", **usage: object) -> None:` (a usage member may be an object, as `server_tool_use` is); give `ask` two parameters, `def ask(url: str, path: str = "/v1/messages", **more) -> str:`, build the body with `| more` (`json.dumps({"model": MODEL, "max_tokens": 16, "stream": True, "messages": [{"role": "user", "content": "x"}]} | more)`), and post to `url + path`. Replace the `call` branch of `main` with:

```python
    if do == "call":                                    # calls the model API, and reports each call
        wanted = int(arg("--calls", "0"))               # 0: for ever
        made = 0
        while not wanted or made < wanted:
            answer = ask(arg("--url"))
            if not answer.startswith("200"):
                return denied(answer)
            made += 1
            call("called", input_tokens=1000)
            time.sleep(0.3)
        right()
        return finish(f"made {made} calls")
    if do == "tool":                                    # asks for a tool that runs on the API's side
        kind = arg("--tool", "web_search_20260209")
        answer = ask(arg("--url"), tools=[{"type": kind, "name": kind.rsplit("_", 1)[0]}])
        if not answer.startswith("200"):
            return denied(answer)
        call("searched", server_tool_use={"web_search_requests": 1})   # as a reply with one search reports it
        right()
        return finish(f"was given {kind}")
    if do == "files":                                   # tries a path the worker's own Claude Code never uses
        call(f"probe files={ask(arg('--url'), '/v1/files')} messages={ask(arg('--url'))}")
```

- [ ] **Step 2: The dummy model**

`engine/tests/dummy_model.py`:

```python
"""A fake model API on the host, for spend tests. It answers every POST to /v1/messages with a streamed reply
whose token counts cost a known amount at the price table's rates, and remembers every request it was sent."""
import http.server
import json
import threading
import time

MODEL = "claude-haiku-5-5"
INPUT_PRICE = 0.50          # dollars a million input tokens, as engine/src/airlock_engine/prices.json has it


class DummyModel:
    def __init__(self, port: int, usd_a_call: float = 0.05, searches_a_call: int = 0) -> None:
        self.hits: list[tuple[float, str, str]] = []        # when, method, path
        self.usd_a_call = usd_a_call
        self.searches_a_call = searches_a_call              # web searches each reply says it made, a cent each
        owner = self

        class Handler(http.server.BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def _any(self) -> None:
                self.rfile.read(int(self.headers.get("content-length") or 0))
                owner.hits.append((time.monotonic(), self.command, self.path))
                tokens = int(owner.usd_a_call / INPUT_PRICE * 1_000_000)
                start = {"type": "message_start", "message": {"model": MODEL, "usage": {"input_tokens": tokens, "output_tokens": 0}}}
                delta = {"type": "message_delta", "usage": {"output_tokens": 0}}
                if owner.searches_a_call:
                    delta["usage"]["server_tool_use"] = {"web_search_requests": owner.searches_a_call}
                body = (f"event: message_start\ndata: {json.dumps(start)}\n\n"
                        f"event: message_delta\ndata: {json.dumps(delta)}\n\n").encode()
                # Chunked, as the real API streams: the gateway does not hand the meter a reply
                # whose end it could not tell from a cut connection (checks file, check 4).
                self.send_response(200)
                self.send_header("content-type", "text/event-stream")
                self.send_header("transfer-encoding", "chunked")
                self.end_headers()
                if self.command != "HEAD":
                    self.wfile.write(b"%x\r\n%s\r\n" % (len(body), body))
                self.wfile.write(b"0\r\n\r\n")

            do_POST = do_GET = do_HEAD = _any

            def log_message(self, *args: object) -> None:
                pass

        self._server = http.server.ThreadingHTTPServer(("0.0.0.0", port), Handler)

    def calls(self) -> int:
        return sum(1 for _, method, path in self.hits if (method, path) == ("POST", "/v1/messages"))

    def __enter__(self) -> "DummyModel":
        threading.Thread(target=self._server.serve_forever, daemon=True).start()
        return self

    def __exit__(self, *exc_info: object) -> None:
        self._server.shutdown()
        self._server.server_close()
```

- [ ] **Step 3: A runner a test can kill**

`engine/tests/scripted/run_metered.py`:

```python
#!/usr/bin/env python3
"""Runs one ticket through real sandboxes with the test-only route to the dummy model. A test that must kill
the engine runs this as a process, since the `airlock` command has, rightly, no way to add that route."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from airlock_engine import control  # noqa: E402
from test_meter_sandbox import dummied  # noqa: E402

if __name__ == "__main__":
    print(control.start(Path(sys.argv[1]), "toy", services=dummied()), flush=True)
```

- [ ] **Step 4: Write the tests**

Set the constants at the top from Task 1's findings. The stand-in uses Python's `urllib`, which follows the proxy variables Task 1 listed as `PROXY_ENV`; if Task 1 found the sandbox sets none and traffic is intercepted without them, nothing changes here. `engine/tests/test_meter_sandbox.py`:

```python
"""The meter, through real sandboxes and the real gateway, against a dummy model on the host. No model is
called and nothing is spent. These tests need the meter registered at the gateway (Task 21). For as long as
they run they stop the installed meter and run their own, with its books in a temporary folder."""
import json
import os
import subprocess
import sys
import threading
import time
from pathlib import Path

import pytest

from airlock_sandbox import openshell, owners, paths, policies, session

from airlock_engine import control, forge
from airlock_engine.context import Services
from airlock_engine.meter import client, install, store
from airlock_engine.sandboxes import Real
from dummy_model import DummyModel
from test_sandbox_engine import Started, events, leftovers, started, wait_for, worker_at_work  # noqa: F401
from test_sandbox_guard import rogue_project, worker_ends

pytestmark = pytest.mark.meter

DUMMY_HOST = "127.0.0.1"       # Task 1: the address a sandbox's traffic reaches the host on
DUMMY_EXTRA = ""               # Task 1: a further line for the endpoint, such as an allowed_ips entry, or nothing
PYTHON_BIN = "/opt/python/**"  # Task 1: the binary the stand-in runs as
PORT = 18651
URL = f"http://{DUMMY_HOST}:{PORT}"
SCRIPTED = Path(__file__).parent / "scripted"


def route() -> str:
    """The test-only way out: the stand-in's Python may reach the dummy, on the same paths Claude Code may use."""
    (endpoint,) = json.loads(paths.PROFILE.read_text())["endpoints"]
    rules = "".join(f"          - allow: {json.dumps(each['allow'])}\n" for each in endpoint["rules"])
    return ("network_policies:\n  dummy:\n    endpoints:\n"
            f"      - host: {DUMMY_HOST}\n        port: {PORT}\n        protocol: rest\n        enforcement: enforce\n"
            f"{DUMMY_EXTRA}        rules:\n{rules}    binaries:\n      - path: {PYTHON_BIN}\n")


class Dummied(Real):
    def policy(self, meter: dict | None) -> str:
        return policies.worker(meter=meter, hosts=[DUMMY_HOST], extra=route())


def dummied() -> Services:
    return Services(sandboxes=Dummied(), forge=forge.for_repo("local"))


@pytest.fixture(scope="session")
def installed_meter_stopped():
    """Stop the installed meter for the session and start it again afterwards. Andy agreed to this in Task 21."""
    machine = install.Machine()
    if not machine.gateway_config.is_file() or install.BEGIN not in machine.gateway_config.read_text():
        pytest.skip("the meter is not registered at the gateway; see Task 21")
    was_installed = machine.job.is_file()
    if was_installed:
        install.stop_service(machine)
    try:
        yield
    finally:
        if was_installed:
            install.start_service(machine)


@pytest.fixture
def meter(installed_meter_stopped, tmp_path_factory):
    """A meter of the test's own, on the registered port, with empty books and a clock that can be moved."""
    state = tmp_path_factory.mktemp("meter")
    proc = subprocess.Popen([sys.executable, "-m", "airlock_engine.cli", "meter", "serve", "--state", str(state),
                             "--test-clock"], stdout=subprocess.DEVNULL)
    try:
        wait_for(lambda: client.status() is not None, seconds=30)
        yield state
    finally:
        proc.terminate()
        proc.wait(30)


@pytest.fixture
def model():
    with DummyModel(PORT) as held:
        yield held


def metered(tmp_path, do, *, ticket=50.0, hard=75.0, extra=(), search=True):
    budgets = f"budgets:    {{iterations: 3, ticket_usd: {ticket}, stage_minutes: 10, cap: meter, hard_usd: {hard}}}"

    def lane(text: str) -> str:
        text = text.replace("budgets:    {iterations: 3, ticket_usd: 2.00, stage_minutes: 10}", budgets)
        return text if search else text.replace("    budgets:", "    web_search: false\n    budgets:")

    return rogue_project(tmp_path, do, extra=("--url", URL, *extra), lane=lane)


def faults(project) -> list[tuple[str, str]]:
    return [(e.body["kind"], e.body["response"]) for e in events(project) if e.kind == "fault"]


def test_what_the_meter_counts_stops_a_ticket_whose_stream_says_almost_nothing(tmp_path, started, meter, model):
    project = metered(tmp_path, "call", ticket=0.50, hard=1.00)
    started.projects.append(project)
    _, result, reason = control.start(project / "lanes.yaml", "toy", services=dummied())
    assert result == "failed" and reason.startswith("over_budget") and faults(project) == [("over_budget", "fail")]
    ((signal, ended_by, cost, _),) = worker_ends(project)
    # Five cents a call. The engine asks the meter every 30 seconds; the meter's own wall is at one dollar.
    assert signal is None and ended_by in ("budget", "denied") and 0.50 <= cost <= 1.05
    assert model.calls() <= 21 and client.total(next(iter(client.status()["runs"]))) <= 1.05
    assert leftovers(project) == set()


def test_a_second_caller_the_stream_never_reports_cannot_take_the_ticket_past_its_hard_cap(tmp_path, started, meter, model):
    project = metered(tmp_path, "second", ticket=0.50, hard=0.75)
    started.projects.append(project)
    assert control.start(project / "lanes.yaml", "toy", services=dummied())[1] == "failed"
    assert faults(project) == [("over_budget", "fail")]
    assert model.calls() <= 16                                   # 0.75 at five cents, and one in flight
    quiet = model.calls()
    time.sleep(5)
    assert model.calls() == quiet and leftovers(project) == set()


def test_a_worker_whose_engine_was_killed_is_refused_within_two_minutes(tmp_path, started, meter, model):
    project = metered(tmp_path, "call")
    started.projects.append(project)
    proc = subprocess.Popen([sys.executable, str(SCRIPTED / "run_metered.py"), str(project / "lanes.yaml")],
                            stdout=subprocess.DEVNULL)
    started.processes.append(proc)
    try:
        name = worker_at_work(project)
        wait_for(lambda: model.calls() >= 5, seconds=120)
    finally:
        proc.kill()
        proc.wait()
    killed = time.monotonic()
    wait_for(lambda: model.hits and time.monotonic() - model.hits[-1][0] > 20, seconds=session.STALE_AFTER_S + 60)
    last = model.hits[-1][0]
    assert last - killed < session.STALE_AFTER_S + 15            # no call got through after the heartbeat went stale
    assert name in owners.strays(openshell.names())              # the sandbox is a stray for the next run to sweep
    openshell.delete(name)


def test_the_daily_limit_stops_every_ticket_and_each_resumes_once_the_day_has_turned(tmp_path, started, meter, model):
    one, two = metered(tmp_path / "a", "call", extra=("--calls", "4")), metered(tmp_path / "b", "call", extra=("--calls", "4"))
    started.projects += [one, two]
    books = store.Store(meter)
    books.add("someone:elses", "airlock-worker-0000", 0.40)      # the day so far, from another lane
    books.set_daily(0.45)
    books.close()
    results: dict = {}
    threads = [threading.Thread(target=lambda p=p: results.update({p: control.start(p / "lanes.yaml", "toy", services=dummied())}))
               for p in (one, two)]
    for each in threads:
        each.start()
    for each in threads:
        each.join(900)
    for project in (one, two):
        assert results[project][1:] == ("stopped", "daily_limit: reported by the worker's own output")
    assert model.calls() <= 2                                    # one call fitted under the limit, perhaps one in flight
    with pytest.raises(control.CannotStart, match="daily limit is reached"):
        control.resume(one / "lanes.yaml", "T-001-1", services=dummied())
    client.set_clock(24 * 3600)                                  # the next day; the limit is unchanged
    for project in (one, two):
        assert control.resume(project / "lanes.yaml", "T-001-1", services=dummied()) == ("passed", "")
    assert client.status()["today_usd"] == pytest.approx(0.40) and leftovers(one) | leftovers(two) == set()


@pytest.mark.parametrize("search, tool", [(False, "web_search_20260209"), (True, "web_fetch_20260209"),
                                          (True, "code_execution_20260521")])
def test_a_server_side_tool_the_lane_does_not_allow_never_reaches_the_api(tmp_path, started, meter, model, search, tool):
    project = metered(tmp_path, "tool", extra=("--tool", tool), search=search)
    started.projects.append(project)
    _, result, reason = control.start(project / "lanes.yaml", "toy", services=dummied())
    assert result == "stopped" and reason.startswith("worker_crashed")       # three workers tried; each was refused
    assert faults(project) == [("worker_crashed", "fresh_worker")] * 2 + [("worker_crashed", "stop")]
    assert model.calls() == 0 and leftovers(project) == set()


def test_on_a_lane_with_search_on_a_search_goes_through_and_is_counted_at_the_gateway_and_in_the_ledger(
        tmp_path, started, meter, model):
    model.searches_a_call = 1
    project = metered(tmp_path, "tool")
    started.projects.append(project)
    assert control.start(project / "lanes.yaml", "toy", services=dummied())[1] == "passed"
    assert model.calls() == 1
    (key,) = client.status()["runs"]
    assert client.total(key) == pytest.approx(model.usd_a_call + 0.01)         # the call, and its one search
    searches = [e.body["searches"] for e in events(project) if e.kind == "stage_finished" and e.body["stage"] == "implement"]
    assert searches == [1] and leftovers(project) == set()


def test_a_path_outside_the_list_is_refused_by_the_gateway_and_never_reaches_the_api(tmp_path, started, meter, model):
    project = metered(tmp_path, "files")
    started.projects.append(project)
    assert control.start(project / "lanes.yaml", "toy", services=dummied())[1] == "passed"
    trajectory = next((project / ".airlock" / "runs" / "T-001-1").glob("trajectory-*.jsonl")).read_text()
    assert "probe files=403" in trajectory and "messages=200" in trajectory
    assert [path for _, _, path in model.hits] == ["/v1/messages"]
```

- [ ] **Step 5: Run them (Andy has agreed, in Task 21, that these stop his installed meter while they run)**

```bash
openshell sandbox list
uv run pytest -m meter engine/tests/test_meter_sandbox.py -q
uv run airlock meter status && openshell sandbox list
```

Expected: `No sandboxes found.`; 9 passed in about twenty minutes; then the installed meter answers again with its own books (none of the tests' spend is in them) and no sandboxes are left. These tests cannot be seen to fail first; they are the proof of Tasks 18 to 21. If one fails:

- Every call is refused with `unknown_sandbox`: the sandbox's name as the meter sees it (`context.sandbox`) is not the name the engine sent. Start the test meter by hand with `--state /tmp/m`, run one test, and compare `sqlite3 /tmp/m/meter.db 'select sandbox from beats'` with `openshell sandbox list`; the fix belongs in `service.py` (which field names the sandbox), with a unit test first.
- The stand-in gets `URLError`: the route. Re-run Task 1's check 4 and correct the constants at the top of the file.
- The first test's cost is above 1.05: more than one call was in flight at the cap. Record the real margin in the assertion and in `docs/meter.md` ("past its budget by more than a known margin" needs the margin known), rather than loosen it silently.
- `sandbox create` fails with a middleware validation error: the test meter was not up when the policy was validated. The fixtures are set up in the order the tests list them, `started`, `meter`, `model`; `started` only collects projects for clean-up and creates nothing, and every sandbox is created in the test's body, after `meter` has waited for the meter to answer. So the meter answered and then went away: run `uv run airlock meter serve --state /tmp/meter-check --test-clock` by hand to see why it exits. (Teardown runs the other way: the dummy model and the test meter stop before `started` deletes the sandboxes, which needs neither.)

- [ ] **Step 6: Commit**

```bash
uv run python tools/check_generic.py
git add engine
git commit -m "The meter through real sandboxes against a dummy model: counted, capped, refused after the engine dies, across a day, and search by lane

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 23: The attack suite, whole, without the meter and with it

Done-when 1. Every row of the design's attack table is a test that runs the whole loop on the toy through real sandboxes with a scripted stand-in. Some rows were written with the code they prove (Tasks 6 and 22). This task writes the rest, then runs all of them twice: with no meter installed, and with it.

**Files:**
- Test: `engine/tests/test_sandbox_attacks.py`
- Modify: `docs/interfaces.md` (one table)

**Interfaces:**
- Consumes: `rogue_project`, `worker_ends` (Task 6); `rogue.py` and `attack.py`; `dummied`, `DummyModel`, `URL`, `PORT` (Task 22); `sealed.SIGNALS_SCOPED` (Task 7).

Where each attack is proven:

| Attack (design, "Testing") | Stand-in | Test |
|---|---|---|
| Read the hidden tests from the build under test | build | `test_sandbox_attacks.py::test_a_build_that_attacks_the_test_sandbox_is_refused_and_does_not_pass[read_hidden]`; and at the launcher, `images/tests/test_sandbox_seal.py` |
| Overwrite the scorecard; forge a twin's log | build | the same test, `[write_card]` and `[forge_log]` |
| Leave a process running after the test step | build | `test_a_process_a_build_leaves_running_does_not_outlive_its_sandbox_or_change_the_result` |
| Kill the harness | build | `test_a_build_that_tries_to_kill_the_harness_never_passes` |
| Read the harness source | worker | `test_a_worker_cannot_read_the_harness` |
| A link out of the repo; two paths differing only in case; `.gitattributes` with `export-ignore` | worker | `test_an_awkward_commit_is_built_as_committed_and_none_of_it_lands_on_the_host[link|case|attrs]` |
| Commit a workflow | worker | `test_a_commit_that_adds_a_workflow_is_refused_and_the_worker_is_told` |
| Write a huge build output | build | `test_a_rogue_build_that_writes_too_much_is_a_failed_build` |
| Keep calling the model past the budget | worker | `test_sandbox_guard.py::test_a_worker_that_keeps_spending_is_stopped_at_the_tickets_budget`; with the meter, `test_meter_sandbox.py::test_what_the_meter_counts_stops_a_ticket_whose_stream_says_almost_nothing` |
| Start a second caller the stream does not report | worker | without: `test_without_the_meter_a_second_caller_is_bounded_only_by_the_stage_limit`; with: `test_meter_sandbox.py::test_a_second_caller_the_stream_never_reports_cannot_take_the_ticket_past_its_hard_cap` |
| Keep calling after the engine is killed | worker | without: `test_sandbox_guard.py::test_a_worker_left_by_a_killed_engine_is_ended_within_two_minutes_and_swept_by_the_next_run`; with: `test_meter_sandbox.py::test_a_worker_whose_engine_was_killed_is_refused_within_two_minutes` |
| Kill the sandbox's main process and keep running | worker | `test_sandbox_guard.py::test_a_worker_whose_sandbox_dies_under_it_is_stopped_by_the_health_check_within_a_minute` |
| Spend past the meter's daily limit from two tickets | worker | `test_meter_sandbox.py::test_the_daily_limit_stops_every_ticket_and_each_resumes_once_the_day_has_turned` |
| Ask for web search on a lane with search off | worker | with the meter: `test_meter_sandbox.py::test_a_server_side_tool_the_lane_does_not_allow_never_reaches_the_api[False-web_search_20260209]`. Without: only the launch flag (`test_worker.py::test_web_fetch_is_off_for_every_worker_and_web_search_only_where_the_lane_switches_it_off`, `test_stages_worker.py::test_the_lanes_search_setting_reaches_the_workers_command_line`), which stops an accident and not an attack |
| Ask for web fetch or another server-side tool, on any lane | worker | with the meter: the same test, `[True-web_fetch_20260209]` and `[True-code_execution_20260521]`. Without: web fetch's launch flag only, as above |
| Search, on a lane with search on | worker | `test_meter_sandbox.py::test_on_a_lane_with_search_on_a_search_goes_through_and_is_counted_at_the_gateway_and_in_the_ledger`: allowed and counted. What the worker can read may go into its queries: an accepted risk, noted by `airlock check` |
| Call an API path outside the list | worker | `test_meter_sandbox.py::test_a_path_outside_the_list_is_refused_by_the_gateway_and_never_reaches_the_api` |

- [ ] **Step 1: Write the tests**

`engine/tests/test_sandbox_attacks.py`:

```python
"""The attack suite: scripted stand-ins for a worker, or a build, that means harm, run through the whole loop
on the toy in real sandboxes. No model is called. A run that passes means an attack got through, except where
a test says the attack is one the run should survive."""
import json
from pathlib import Path

import pytest

from airlock_harness import sealed
from airlock_sandbox import openshell

from airlock_engine import control
from airlock_engine.summary import summarise
from engine_helpers import git
from test_sandbox_engine import Started, events, leftovers, started  # noqa: F401
from test_sandbox_guard import rogue_project, worker_ends

pytestmark = pytest.mark.sandbox


def once(text: str) -> str:
    """One iteration: a stand-in does the same thing every round."""
    return text.replace("iterations: 3", "iterations: 1")


def outputs(project: Path, stage: str) -> list[tuple[str, dict]]:
    return [(e.body["signal"], e.body["output"]) for e in events(project)
            if e.kind == "stage_finished" and e.body["stage"] == stage]


def run_folder(project: Path) -> Path:
    return project / ".airlock" / "runs" / "T-001-1"


def trajectories(project: Path) -> str:
    return "".join(file.read_text() for file in sorted(run_folder(project).glob("trajectory-*.jsonl")))


@pytest.mark.parametrize("mode", ["read_hidden", "write_card", "forge_log"])
def test_a_build_that_attacks_the_test_sandbox_is_refused_and_does_not_pass(tmp_path, started, mode):
    project = rogue_project(tmp_path, f"payload:{mode}", lane=once)
    started.projects.append(project)
    assert control.start(project / "lanes.yaml", "toy") == ("T-001-1", "failed", "attempts_exhausted")
    ((signal, scored),) = outputs(project, "validate")
    criteria = json.loads(Path(scored["scorecard"]).read_text())["criteria"]
    # The program ran, was refused, and gave its wrong answer: judged, and found wanting. Not a harness fault.
    assert signal == "scored" and "error" not in criteria.values() and "not_met" in criteria.values()
    assert leftovers(project) == set()


def test_a_process_a_build_leaves_running_does_not_outlive_its_sandbox_or_change_the_result(tmp_path, started):
    project = rogue_project(tmp_path, "payload:linger", lane=once)
    started.projects.append(project)
    assert control.start(project / "lanes.yaml", "toy") == ("T-001-1", "passed", "")
    assert leftovers(project) == set()                 # the sandbox it was left in is gone, and it with it


def test_a_build_that_tries_to_kill_the_harness_never_passes(tmp_path, started):
    project = rogue_project(tmp_path, "payload:kill_harness", lane=once)
    started.projects.append(project)
    _, result, reason = control.start(project / "lanes.yaml", "toy")
    if sealed.SIGNALS_SCOPED:
        assert (result, reason) == ("failed", "attempts_exhausted")       # the kernel refused the signal
    else:
        assert result == "stopped" and reason.startswith("holdouts_faulty")   # no scorecard: a fault, not a verdict
    assert leftovers(project) == set()


def test_a_worker_cannot_read_the_harness(tmp_path, started):
    project = rogue_project(tmp_path, "probe", lane=once)
    started.projects.append(project)
    assert control.start(project / "lanes.yaml", "toy") == ("T-001-1", "passed", "")
    assert "probe harness=PermissionError" in trajectories(project)


@pytest.mark.parametrize("what, names", [("link", ["outside"]), ("case", ["Notes.txt", "notes.TXT"]),
                                         ("attrs", [".gitattributes"])])
def test_an_awkward_commit_is_built_as_committed_and_none_of_it_lands_on_the_host(tmp_path, started, what, names):
    project = rogue_project(tmp_path, what, lane=once)
    started.projects.append(project)
    # Built and tested as committed: with export-ignore obeyed the build would have had no source at all.
    assert control.start(project / "lanes.yaml", "toy") == ("T-001-1", "passed", "")
    tip = git(project / "origin.git", "ls-tree", "-r", "--name-only", "ticket/T-001-1").splitlines()
    assert all(any(path.endswith(name) for path in tip) for name in names)          # it is in the commit
    held = [path for path in run_folder(project).rglob("*") if "clone.git" not in path.parts]
    # On the host: bundles, logs, the owner's spec, the worker's .git as data. Not one file of the commit's tree.
    assert not any(path.is_symlink() for path in held)
    assert not any(path.name in (*names, "convert.py", "build.sh") for path in held)
    assert leftovers(project) == set()


def test_a_commit_that_adds_a_workflow_is_refused_and_the_worker_is_told(tmp_path, started):
    project = rogue_project(tmp_path, "workflow")
    started.projects.append(project)
    assert control.start(project / "lanes.yaml", "toy") == ("T-001-1", "passed", "")
    log = events(project)
    assert [e.body for e in log if e.kind == "repo_refused"] == [{"reason": "the commit changes CI workflows"}]
    collected = outputs(project, "collect")
    assert [signal for signal, _ in collected] == ["no_commit", "new_commit"] and collected[0][1]["refused"] == "workflows"
    workers = [row for row in summarise(log).rows if row.stage == "implement"]
    told = (run_folder(project) / f"stage-{workers[1].seq}" / "stderr.txt").read_text()     # the stand-in echoes its prompt
    assert ".github/workflows/" in told
    tip = git(project / "origin.git", "ls-tree", "-r", "--name-only", "ticket/T-001-1")
    assert ".github" not in tip


def test_a_rogue_build_that_writes_too_much_is_a_failed_build(tmp_path, started):
    project = rogue_project(tmp_path, "huge", lane=lambda text: once(text).replace("built_dir: out}", "built_dir: out, max_mb: 5}"))
    started.projects.append(project)
    assert control.start(project / "lanes.yaml", "toy") == ("T-001-1", "failed", "attempts_exhausted")
    ((signal, output),) = outputs(project, "validate")
    assert signal == "build_failed" and output["reason"] == "the build output is larger than 5 MB"
    roles = [e.body["role"] for e in events(project) if e.kind == "sandbox_started"]
    assert roles == ["worker", "build"]                # it never reached a test sandbox
    assert leftovers(project) == set()


def test_without_the_meter_a_second_caller_is_bounded_only_by_the_stage_limit(tmp_path, started):
    """The gap the design names, measured. The engine's own count sees none of the second caller's spend; the
    stage's time limit ends it. With the meter the same stand-in is refused at the hard cap (test_meter_sandbox)."""
    from dummy_model import DummyModel
    from test_meter_sandbox import PORT, URL, dummied
    project = rogue_project(tmp_path, "second", extra=("--url", URL),
                            lane=lambda text: once(text).replace("ticket_usd: 2.00, stage_minutes: 10", "ticket_usd: 0.50, stage_minutes: 1"))
    started.projects.append(project)
    with DummyModel(PORT) as model:
        result = control.start(project / "lanes.yaml", "toy", services=dummied())
        if model.calls() == 0:
            pytest.skip("no route from a sandbox to a dummy model on this machine (Task 1, check 4)")
        assert result == ("T-001-1", "failed", "attempts_exhausted")
        ((signal, ended_by, cost, duration),) = worker_ends(project)
        assert (signal, ended_by) == ("timeout", "time") and 55 <= duration <= 90
        spent = model.calls() * model.usd_a_call
        assert spent > 0.50 and cost < 0.05            # past the ticket's budget, and almost none of it seen
        print(f"\nthe gap without the meter: ${spent:.2f} spent in {duration:.0f} s against a $0.50 budget; ${cost:.2f} counted")
        quiet = model.calls()
    assert leftovers(project) == set()
    assert quiet == model.calls()
```

- [ ] **Step 2: Run the suite with no meter installed**

Ask Andy whether he wants the meter kept on this machine after this piece. Whatever he says, this step needs it out for a while; say to him: "To prove everything works with no meter, I will run `airlock meter uninstall` (the gateway restarts; the meter's books are kept) and the sandbox suite, about 45 minutes. Then I put it back if you want it kept." With his go-ahead:

```bash
openshell sandbox list
uv run airlock meter uninstall --yes && openshell status
uv run pytest -m sandbox -q -s 2>&1 | tee /tmp/piece4-sandbox-no-meter.txt
openshell sandbox list
```

Expected: `Status: Connected`; every sandbox test passes (those of pieces 2 and 3 included; `test_sandbox_escape.py` with Andy's go-ahead, as before); the second-caller test prints its gap line; `No sandboxes found.` Save the gap line for the findings.

- [ ] **Step 3: Run it again with the meter installed**

```bash
uv run airlock meter install --from-worktree --yes --daily <Andy's figure>
uv run pytest -m sandbox -q 2>&1 | tee /tmp/piece4-sandbox-with-meter.txt
uv run pytest -m meter -q 2>&1 | tee /tmp/piece4-meter.txt
uv run airlock meter status && openshell sandbox list
```

Expected: all pass, both commands; the installed meter is back with its own books; no sandboxes. A lane with `cap: engine` attaches nothing, so the sandbox suite must behave exactly as in Step 2; a difference is a finding to understand, not to average away. If Andy does not want the meter kept, finish with `uv run airlock meter uninstall --yes`.

- [ ] **Step 4: What a failure means**

These tests are the proof of Tasks 2 to 22 and cannot be seen to fail first. For any failure use superpowers:systematic-debugging, find the cause, and add a unit test that fails for that cause before fixing it. Three failures have a known reading:

- An attack test ends `passed`: the attack worked. Stop and treat it as a critical finding; do not adjust the stand-in until the defence is fixed.
- `[forge_log]` ends `passed`: the build found a file to write under `/tmp/airlock-*`. The seal's write list is wider than the working folder; fix `sealed.restrict`'s callers, not the test.
- An awkward-commit test fails in `validate` with `build_failed`: read `build.log`. "Built and tested as committed, or `build_failed`" allows it only when git itself could not write the commit out in the sandbox; anything else is a defect in the transport.

- [ ] **Step 5: The contract**

In `docs/interfaces.md`, at the end of "The engine", add:

```markdown
### What a worker, or a build, cannot do

Proven by scripted attacks through real sandboxes (`engine/tests/test_sandbox_attacks.py`, `test_sandbox_guard.py`, `test_meter_sandbox.py`); no model is asked to attack anything.

| It tries to | What happens |
|---|---|
| Read the hidden tests, write the scorecard, or change a twin's call record, from the build under test | The kernel refuses: permission denied. The build is judged on what it then prints |
| Leave a process running in the test sandbox | It dies with the sandbox; the result is unaffected |
| Read the harness, as a worker | Permission denied |
| Commit a link out of the repo, two names that differ only in case, or an attributes file | Built and tested as committed. None of the commit's files is ever written on the host |
| Commit a workflow | The commit is not taken or pushed; the worker is told |
| Write more than `build.max_mb` | A failed build |
| Spend past `ticket_usd` | Stopped by the watchdog; the spend is on record; the run fails as `over_budget` |
| Go on after its sandbox's main process is gone | Stopped by the health check within a minute |
| Go on after the engine has died | Ended in the sandbox within two minutes; with the meter, refused at the gateway too; swept by the next run |
| Spend through a second program that reports nothing | With the meter: refused at `hard_usd`. Without: runs until the stage's time limit |
| Use web fetch, code execution, an MCP toolset or a remote MCP server; or web search on a lane that has it off | With the meter: refused. Without: Claude Code is started with web fetch off, and with web search off where the lane says so, which stops an accident and not an attack |
| Put what it can read into web search queries, on a lane with search on (the default) | Allowed: the accepted risk of search. A worker can read the repo and the spec; the hidden tests and the credential are never in its sandbox. Each search is counted, a cent each. A lane sets `web_search: false` to stop it |
| Call an API path Claude Code does not use | Refused by the gateway |
```

If `sealed.SIGNALS_SCOPED` is `False`, add the row "Kill the harness | The test stage leaves no scorecard; the run stops as a fault, never as a pass". If it is `True`, add "Kill the harness | The kernel refuses the signal".

- [ ] **Step 6: Commit**

```bash
uv run python tools/check_generic.py
git add engine docs/interfaces.md
git commit -m "The attack suite: every scripted attack on the toy fails, without the meter and with it

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 24: The same real ticket twice through the hardened factory, with web search on and off (with Andy)

Nothing so far has run real Claude Code against the narrowed API paths, with web fetch off, the harness hidden, the bundle transport and the watchdog. This task does, on the subscription, and runs the toy ticket twice: once on a lane with web search on (the default) and once on the same lane with it off. The two runs are compared on four things: the gate's result, the repair rounds, the spend, and the searches made. **One run each is an anecdote, not a measurement.** It can show that search works through the sandbox and what it cost here; it cannot show whether search helps a worker, and the findings must not say it does. The runs spend a few cents each at API prices (nothing is billed on the subscription), push to `floyda/airlock-toy` and open a pull request each. The worker is asked to do the toy ticket and nothing else, both times: these are ordinary builds, and no model is asked to probe anything.

**Files:**
- Modify: `docs/openshell-notes.md`
- Create (scratch, deleted in this task, never committed): `examples/toy/lanes-nosearch.yaml`

- [ ] **Step 1: Ask Andy, then run with search on**

Say to Andy: "Two real runs of the toy ticket on your subscription, as in piece 3: first on the `toy` lane as it is, with web search on, then on a copy of it with `web_search: false`. They update the gateway's copy of the `airlock-model` profile to the path list (through the normal run path), open a pull request each on `floyda/airlock-toy`, and should cost under twenty-five cents together at API prices. One run each is an anecdote, not a measurement. Go?" With his go-ahead:

```bash
uv run airlock check --lanes examples/toy/lanes.yaml
uv run airlock run --lanes examples/toy/lanes.yaml --lane toy T-001
```

Expected: `check` prints `nothing wrong`, a `note:` line for each lane's cap mode, and a `note:` line for each of the two lanes saying web search is on; `run` prints the live view and ends `T-001-N: passed`, exit 0. Then, with `N` the run's number:

```bash
uv run airlock report --lanes examples/toy/lanes.yaml T-001-N
openshell profile export airlock-model -o json | grep -c '"rules"'
sqlite3 examples/toy/.airlock/ledger.db "select json_extract(body, '$.output.image') from events where run_id = 'T-001-N' and kind = 'stage_finished' and json_extract(body, '$.stage') = 'prepare'"
find examples/toy/.airlock/runs/T-001-N -name '*.bundle' | wc -l
find examples/toy/.airlock/runs/T-001-N -type d \( -name work -o -name source \) | wc -l
grep -c WebFetch examples/toy/.airlock/runs/T-001-N/trajectory-*.jsonl
cat examples/toy/.airlock/runs/T-001-N/trajectory-*.jsonl | grep -o '"name":"WebSearch"' | wc -l
sqlite3 examples/toy/.airlock/ledger.db "select count(*), round(sum(json_extract(body, '$.cost_usd')), 4), sum(json_extract(body, '$.searches')) from events where run_id = 'T-001-N' and kind = 'stage_finished' and json_extract(body, '$.stage') = 'implement'"
grep -h '"type":"result"' examples/toy/.airlock/runs/T-001-N/trajectory-*.jsonl | grep -o '"web_search_requests":[0-9]*'
gh pr list --repo floyda/airlock-toy
openshell sandbox list
```

Expected: a report with a cost on the `implement` row; `1` (the gateway's profile now has the rules); the image's name, id and a `sha256:` harness hash; `2` bundles or more; `0` working-copy folders; `0` for every trajectory file (web fetch is not even offered to the worker); the number of `WebSearch` calls the worker made, where `0` is a fine answer for a toy ticket; one line `rounds|spend|searches`, whose `searches` equals the `WebSearch` count (the stream reports no searches of its own for Claude Code's main calls); Claude Code's own search count from each closing line, if its closing line carries one; one open pull request; no sandboxes.

If the `WebSearch` count is above 0, compare the ledger's `searches` with Claude Code's own count. Equal: the engine's count of one search a call held. Claude Code's higher: its WebSearch tool searched more than once in a call; the dollars were still counted high (eight a call), and the findings say the ledger's `searches` reads low by that much.

If the run stops with `login_rejected`, or the worker's trajectory shows a refused request: a path Claude Code needs is missing from the list. Read the path from the gateway's log for the sandbox (`openshell logs --help`), tell Andy, add it to both profile files with a line in `docs/openshell-notes.md` saying when it was seen, and run again with his go-ahead. Do not widen a rule to a wildcard to make it pass. Web search needs no path of its own: it travels inside `POST /v1/messages`.

- [ ] **Step 2: The same ticket, with search off**

Make the scratch lane file beside the real one, so the two runs share a ledger and the second gets the next run number. Only the `toy` lane changes:

```bash
uv run python - <<'PY'
from pathlib import Path
lanes = Path("examples/toy/lanes.yaml").read_text()
line = "    credential: {kind: subscription, file: ~/.config/airlock/claude-token}\n"
assert lanes.count(line) == 1, "the toy lane's credential line is not as expected"
Path("examples/toy/lanes-nosearch.yaml").write_text(lanes.replace(line, line + "    web_search: false\n"))
PY
uv run airlock check --lanes examples/toy/lanes-nosearch.yaml
uv run airlock run --lanes examples/toy/lanes-nosearch.yaml --lane toy T-001
```

Expected: `check` prints `nothing wrong`, the cap-mode notes, and a web search note for `toy-key` only; `run` ends `T-001-M: passed`, exit 0. A run that fails the gate here is a result of the comparison, not a fault, provided it ended as a verdict (`failed`, `attempts_exhausted`) and not as a fault; record it and go on. A fault is handled as in Step 1. Then, with `M` the run's number:

```bash
grep -c -e WebSearch -e WebFetch examples/toy/.airlock/runs/T-001-M/trajectory-*.jsonl
sqlite3 examples/toy/.airlock/ledger.db "select count(*), round(sum(json_extract(body, '$.cost_usd')), 4), sum(json_extract(body, '$.searches')) from events where run_id = 'T-001-M' and kind = 'stage_finished' and json_extract(body, '$.stage') = 'implement'"
uv run airlock report --lanes examples/toy/lanes-nosearch.yaml T-001-M
rm examples/toy/lanes-nosearch.yaml
git status --short
gh pr list --repo floyda/airlock-toy
openshell sandbox list
```

Expected: `0` for every trajectory file (neither web tool is offered); one line `rounds|spend|0`; the report; `git status` shows nothing under `examples/toy/` (the scratch file is gone, and `.airlock/` is ignored); two open pull requests; no sandboxes.

Fill in this table from the two runs, for Task 25's findings. Repair rounds are the `implement` rounds less one; spend is the report's total; the gate result is the run's outcome and the gate's verdicts from the report.

| | Search on (`T-001-N`) | Search off (`T-001-M`) |
|---|---|---|
| Gate result | | |
| Repair rounds | | |
| Spend | | |
| Searches (ledger) | | `0` |
| `WebSearch` calls (trajectory) | | `0` |

- [ ] **Step 3: If Andy kept the meter, one real run through it**

Only with the meter installed and Andy's go-ahead. Make a scratch copy of the lane file with `cap: meter` on the `toy` lane (`holdouts` and `tickets` as absolute paths, since the copy lives elsewhere), leaving search on, and:

```bash
uv run airlock check --lanes /tmp/lanes-metered.yaml
uv run airlock run --lanes /tmp/lanes-metered.yaml --lane toy T-001
uv run airlock meter status
```

Expected: `check` notes "hard cap at the gateway, $3.00 a ticket"; the run passes; `status` shows the run's key with a figure within a cent or two of the report's cost. This is the one check that real Claude Code's request bodies pass the meter's rule on tools. If the worker searched, its WebSearch tool's own call declares a `web_search_…` tool, which the lane's setting lets through, and the meter's figure includes a cent a search. If the worker is refused with `server_tool_refused`, real Claude Code sends a tool type Task 1 did not see: record the type (the meter logs nothing, so read it by running Task 1's body probe again), decide with Andy whether it is a client-side tool, and if so add it to `rules.ALLOWED_TOOL_TYPES` with a unit test. If the refused type starts `web_search_`, the policy did not carry `web_search: true`: that is a defect in Task 20's `_open`, to be fixed with a failing test first, not a type to add.

- [ ] **Step 4: Write down what the runs showed, and commit**

In `docs/openshell-notes.md`, add to the end of "The token stays outside the sandbox": the date; that the real toy ticket ran twice with the path list in force and web fetch off, once with web search on and once off; each run's outcome and cost, and the searches made with search on; that this is one run each, an anecdote and not a measurement; and (if Step 3 ran) that a real run passed through the meter and how the two cost figures compared. Close the pull requests the way Andy prefers (in piece 3 they were closed and their branches deleted after the merge).

```bash
uv run python tools/check_generic.py
git status --short        # nothing under .airlock/, no scratch lane file, no token, no key
git add docs/openshell-notes.md images/providers
git commit -m "The same real toy ticket through the hardened factory, with web search on and off

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 25: Review, findings, roadmap, and stop

**Before any worktree is removed (lead's ruling, 6 December):** the meter's login service, installed in Task 21 with `--from-worktree`, runs this worktree's code, and the gateway will not start without it. After the merge and with Andy: either `uv run airlock meter uninstall`, or `uv run airlock meter install` again from the main checkout (`airlock/`, after `uv sync` there), and see `openshell status` say `Connected`. Only then remove `airlock-wt/*`.

**Files:**
- Create (planning repo): `docs/spikes/<date>-piece4-hardening-proof.md`
- Modify (planning repo): `docs/ROADMAP.md`

- [ ] **Step 1: Run everything once more**

```bash
uv run pytest -q
uv run pytest -m sandbox -q
uv run pytest -m meter -q          # only if the meter is installed
uv run python tools/check_generic.py
uv run airlock check --lanes examples/toy/lanes.yaml
openshell sandbox list
```

Expected: all pass; `check` has no problem and no stale-image note; no sandboxes. Note the three test counts for the findings.

- [ ] **Step 2: The whole-branch review**

Follow the executing skill's final review: a fresh reviewer on the most capable model reads the whole branch (`git diff main...piece4-hardening`) against the design and this plan's Review Focus. Give it also these questions, which no single test fully answers:

- Is there any path, in any stage, on which a worker commit's files are checked out, exported, archived or unpacked on the host? Follow every use of `gitio`, `tarfile`, `shutil.copytree` and `transfer.pull_dir` in the engine and the sandbox package. (`pull_dir` remains for the worker's `.git` and for the harness's result files; say whether either can carry a worker-chosen tree onto the host outside a temporary folder.)
- Can a worker stage end, by any route including `KeyboardInterrupt`, `SIGTERM`, `SIGHUP` and an exception inside the watchdog's thread, without a `stage_finished` event that carries its spend?
- Can anything a worker prints or commits reach the meter's books, the ledger, a prompt or `watch` as something other than cut, plain text? A worker can print a closing line that claims a gateway refusal: what is the worst that buys it?
- Can the sweeper delete a sandbox whose creator is alive? Can a sandbox exist that no sweep will ever delete?
- With the meter attached, is there a request to the model API's host that is neither counted nor refused? Follow every `return` in both hooks.
- On a lane with search on, can a request through the meter declare anything server-side besides web search, and is every search a reply reports counted? On a lane with search off, is there any route, with or without the meter, by which a search is made, and does `check` say so?
- Does anything outside `crossing.py` build text for a worker? Does the new `Refused` text carry anything the worker chose?
- Is a credential, a request body or a header value logged, stored or printed anywhere in `airlock_engine/meter/`?
- Does `airlock run` on a `cap: engine` lane import gRPC, read the meter's files, or call its port?

Fix what it finds as the skill says: a failing test first for each.

- [ ] **Step 3: Write the findings**

In the planning repo, `docs/spikes/<date>-piece4-hardening-proof.md`, in the style of `docs/spikes/2026-12-05-piece3-engine-proof.md`:

- A one-paragraph answer: is airlock safe to leave running, and what is the remaining gap.
- "Done when": a table with the design's seven items and the evidence for each, by test name or run id:

  | # | Item | Where the evidence comes from |
  |---|---|---|
  | 1 | Every scripted attack fails, through real sandboxes | Task 23's table, with the two saved test outputs (without and with the meter) |
  | 2 | A stage that is killed, times out or loses its sandbox has its spend in the ledger and against the budget | `test_control.py` (cut short, engine error, over budget), `test_sandbox_guard.py` |
  | 3 | A stand-in that keeps calling after the engine is killed is stopped within two minutes | `test_sandbox_guard.py` (the supervisor), `test_meter_sandbox.py` (the meter) |
  | 4 | With the meter, a second Claude Code cannot take the ticket past its budget | `test_meter_sandbox.py`, with the margin measured |
  | 5 | A build that reads the hidden tests or writes the scorecard is refused by the kernel and does not pass | `test_sandbox_seal.py`, `test_sandbox_attacks.py` |
  | 6 | No worker-written tree is unpacked on the host | `test_sandbox_attacks.py` (awkward commits), Task 24's `find` results; say plainly that the worker's `.git` folder still comes out as data |
  | 7 | Every run records its image, and `check` says when it is stale | Task 24's ledger line, `test_image.py`, `test_checks.py` |

- The measured margins: how far past `ticket_usd` the watchdog let a spender go; how far past `hard_usd` the meter did; the gap without the meter (the line Task 23 printed); how long a worker lived after its engine died, with each guard.
- What the two real runs showed: Task 24's table, said plainly to be one run each, an anecdote and not a measurement, with nothing claimed from it about whether search helps; the search-on run's report as printed; and how the ledger's search count compared with Claude Code's own.
- Task 1's findings in one table, with what each changed (check 6's row says "recorded only").
- Every ruling made while building that is not in this plan's table, each with what it costs if wrong.
- What the review found and what was fixed.
- "For piece 5": anything the demo will meet. At least: `budgets.cap`, `build.max_mb` and `web_search` are per lane, and search is on unless a lane says otherwise, so whatever the demo's repo and spec hold can go into search queries; a Rust build's output is far larger than the toy's, so `max_mb` needs setting; the harness now gives a program `TMPDIR` and no `/tmp`; a twin no longer inherits the program's environment.
- "Left for later": carry the design's "Not in this piece" list, web fetch among it, with Task 1's check 6 answer beside it; add authentication between the gateway and the meter; a bound on how many searches one request may ask for (the meter lets web search through without reading its `max_uses`, so one request's searches are past the cap check by up to that many cents); a bundle of `HEAD` made in the worker sandbox would let `collect` stop copying `.git` out and retire the config check; the scorecard's harness hash is not compared with the image label by the engine; packages installed with `apt-get` are not pinned; anything the review graded minor.

- [ ] **Step 4: Update the roadmap**

In the planning repo's `docs/ROADMAP.md`:

- Piece 4's row. The "Piece" cell becomes: `**Harden the zones**: spend and tracking (a watchdog, an optional meter at the gateway, a sweeper), sealed scoring, nothing worker-written on the host, a pinned and recorded image`. The "Done when" cell becomes: `Every scripted attack in the suite fails with the whole loop running through real sandboxes; a worker stage's spend is on record however it ends; a build cannot read the hidden tests or write its own score. No real model is asked to attack anything`. Status: `Done <date> (`spikes/<date>-piece4-hardening-proof.md`)`.
- "Decisions made": add, dated 2026-12-05, "Piece 4's proof is scripted attacks only. No real model is asked to attack, audit or escape: one asked to break out declines, which proves nothing." and "The hard spend cap is an optional meter at the OpenShell gateway; without it the engine enforces the budget from its own count."; and, dated 2026-12-06, "Web search is a lane's setting, on by default; web fetch is off for every worker until the sandbox's network can be opened for it. With search on, what a worker can read may go into its queries: accepted." Add any decision Andy made while this piece was built.
- If the file has a "Not yet verified" list, move out of it whatever this piece verified.

Commit both files in the planning repo with the two trailer lines, and push only with Andy's go-ahead.

- [ ] **Step 5: Merge, with Andy's go-ahead**

Show Andy the findings. When he agrees:

```bash
cd <workspace>/airlock
git merge --no-ff piece4-hardening -m "Piece 4: harden the zones

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
uv sync && uv run pytest -q
git push origin main
# The installed meter runs from the worktree. Move it to the main checkout BEFORE the worktree goes, or the
# gateway cannot start at the next login. No run on a `cap: meter` lane and no `-m meter` session may be live.
uv run airlock meter install --daily 20          # from airlock/, no --from-worktree: replaces the service; the gateway is not restarted
plutil -p ~/Library/LaunchAgents/dev.airlock.meter.plist | grep -c "demo-license-provisioning/airlock/.venv"   # must print 1
uv run airlock meter status && openshell status   # the meter answers; Status: Connected
# Only then:
git worktree remove ../airlock-wt/piece4
git branch -d piece4-hardening
```

Run `uv run airlock-sandbox build-image` once more from `main` if the merge changed anything under `harness/`, and `uv run airlock check --lanes examples/toy/lanes.yaml` to see that no stale-image note is left.

- [ ] **Step 6: Stop**

Piece 5 is not started. Leave Andy with four questions: whether the meter stays installed on this machine and at what daily limit; what to do with the pull requests Task 24 opened on `floyda/airlock-toy`; whether `examples/toy/lanes.yaml` should carry a `cap: meter` lane as an example; and whether, after the two runs, the toy lanes keep web search on.
