# Piece 5c: the licence demo run Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A licence file the Rust issuer wrote is checked by the Python verifier, both written by workers through airlock from tickets, with the cost of every run recorded.

**Architecture:** The hidden tests gain the 16 held-back issuer cases and a `system/` suite composed from cases two readers already agreed. The operator's side (one lane file, the tickets) lives in the planning repo's `factory/` folder; the spec is read from the `licence-spec` checkout; the two product repos hold only the product and its two image definitions. Six tickets run one at a time, each reviewed and merged by Andy before the next; a joint lane tests the two merged products together.

**Tech Stack:** airlock (`main`, with piece 5b merged), OpenShell 0.1.11, Docker, `gh`, Python 3.14 and `uv` for the hidden tests' tools. The products' own stacks are the workers' choice inside the tickets' limits.

**Spec:** `docs/specs/2026-12-07-piece5-licence-demo-design.md`, steps 3 to 6 of "Order of work", as amended in "Changed during the build". Approved in advance by Andy on 7 December 2026, provided it follows that design.

Workspace root below is `<workspace>`. `airlock` commands are run from `airlock/` as `uv run airlock ... --lanes ../factory/lanes.yaml`.

## Global Constraints

- **Clean room.** Nothing in `licence-holdouts` is ever visible to a worker: not copied into a worker or build sandbox or an image, not quoted in a ticket, a pull request, an artifact or a reply. Tickets are written from `licence-spec`'s words only; they name criteria, never cases.
- **No product code by hand.** In `licence-verifier` and `licence-issuer` the only hand-written content is what `airlock init` writes, the lines of the image definitions that install a toolchain or check a runtime, and a `README.md`. The build script, manifests, lock files, source and tests are the workers'.
- **Two sides, never crossed.** No agent, team or ticket works on both the Rust and the Python product. The hidden-tests tooling (Tasks 1 and 2) is neither product.
- **No real model is asked to attack, audit, escape or probe anything.**
- **Andy merges.** The host never merges, never pushes to a product repo's base branch after the skeleton commit, never force-pushes. Each ticket's pull request waits for Andy.
- **Credentials.** Never read `~/.config/airlock/`; never print, log or commit a token or key. The gateway's providers are touched only by the engine's own run path.
- **The machine.** Never edit `/opt/homebrew/var/openshell/gateway.toml` or restart the gateway or the meter. Every sandbox created is deleted; `openshell sandbox list` says `No sandboxes found.` after each task.
- **Repos.** All private under `floyda`, `user.email` set per repo to `2824846+floyda@users.noreply.github.com`, GitHub Actions off in both product repos. Commits end with the session's two trailer lines.
- **Budgets.** Subscription credential, `cap: meter`, `ticket_usd: 45`, `hard_usd: 50`, the meter's daily limit $100 (set on 7 December). One product run at a time, and none while an agent team is building.
- **Go-aheads already given by Andy (7 December):** this plan; creating the two product repos; pushing `licence-holdouts`. Not yet given, and asked at the step: nothing. Andy's review and merge of each pull request is his own act, not a go-ahead to seek.

## Review Focus

1. **A system scenario that passes for the wrong reason**: the verifier step must read the file the issuer step wrote, not a fixture. A test pins that no system scenario places a licence fixture (Task 2).
2. **A system case whose issuer output and verifier input differ by one byte** (a trailing newline): the composer refuses the pair rather than writing a scenario that can never pass (Task 2).
3. **A ticket whose gate cannot be met from its own scope** because a hidden case counts toward two criteria: checked against the coverage map before any run, and the gate is moved, not the test (Task 4).
4. **An image definition that works in `docker build` and not in a sandbox** (a tool that needs an environment variable, or lives outside the readable paths): each dev image is tried in a real sandbox under the worker policy before a ticket runs (Task 3).
5. **A run that stops for want of the subscription's allowance**: it is resumed, not started again, and the findings record it (Task 5).

---

### Task 1: Close piece 5a on the merged airlock

**Files (in `licence-holdouts`):**
- Modify: `authoring/tools/generate.py` (the cases with `needs: [refusal-code]` are written, with `json_has`)
- Modify: `authoring/cases/RECIPES.md` (how a refusal's code is expected), `authoring/README.md` ("What is held back")
- Test: `authoring/tests/` (the generator's tests)
- Generated, never edited by hand: `verifier/`, `issuer/`, `authoring/COVERAGE.md`, `authoring/proof/*.json`

**Interfaces:**
- Consumes: the harness's `json_has` match (airlock `main`); `derivations/comparison.json` at 290 agreed, 0 open, with round 10 filed (`derivations/b/round-10.yaml`, uncommitted at the start of this task).
- Produces: `verifier/` with 185 scenarios and `issuer/` with 105; both stub proofs over 290 scenarios; `licence-holdouts` pushed.

- [ ] **Step 1: Bring the repo onto the merged airlock.** `cd licence-holdouts && uv sync`, then `uv run airlock-harness --version` and `uv run python -c "from airlock_harness.models import Match; Match.model_validate({'json_has': {'a': 1}})"`. Expected: no error. `(cd ../airlock && uv run airlock check --lanes examples/toy/lanes.yaml)` prints `nothing wrong` (the base image is the one built from `main`; if it says the image is stale, run `uv run airlock-sandbox build-image` there).

- [ ] **Step 2: Write the failing generator tests.** In `authoring/tests/`, beside the generator's existing tests: (a) a case with `needs: [refusal-code]` whose expected refusal names a code is written to `issuer/scenarios/` with an expectation of the form `json_has: {<the member the contract names>: <the code>}` on the stream the contract says a refusal is printed on, and nothing about the free-text message; (b) `generate.chosen` no longer leaves such a case out; (c) a case that needs anything else unknown is still left out. Read `RECIPES.md` and `generate.py` for the exact member name and stream: they are already fixed by the contract and by how the 16 cases are written. Run: `uv run pytest -q authoring/tests -k "refusal or needs"`. Expected: the new tests fail because the cases are left out.

- [ ] **Step 3: Make the generator write them.** In `generate.py`: `chosen` lets a case through when its only need is `refusal-code`; the scenario writer turns the case's expected refusal code into a `json_has` match. Update `RECIPES.md` and the README's "What is held back" (the refusal-code entry goes). Run the generator's tests, then the whole `uv run pytest -q`. Expected: all pass except the two that compare the committed folders with a rebuild (they pass after Step 4) and the recorded sandbox proof (after Step 5).

- [ ] **Step 4: Regenerate and validate.**

```bash
cd authoring
uv run python -m tools.cases            # ok: 290 cases
uv run python -m tools.compare          # 290 agreed, 0 corrected, 0 open
uv run python -m tools.generate         # verifier: 185 scenarios, issuer: 105 scenarios
uv run python -m tools.generate --check # the folders match a rebuild
cd .. && uv run airlock-harness validate verifier && uv run airlock-harness validate issuer
```

Expected: the counts in the comments; both `validate` lines begin `ok:` and name 185 and 105 scenarios, 15 and 7 criteria.

- [ ] **Step 5: Both stub proofs, coverage, the suite.**

```bash
cd authoring
uv run python -m tools.prove_stubs local     # local: 290 scenarios, 0 problems
uv run python -m tools.prove_stubs sandbox   # sandbox: 290 scenarios, 0 problems
uv run python -m tools.coverage && uv run python -m tools.coverage --check
cd .. && uv run pytest -q                    # all pass
openshell sandbox list                       # No sandboxes found.
```

If a newly written scenario cannot fail on any issuer stub, that is a finding about the case or the stubs, not something to hide: record it, and keep that scenario out by its `needs` until it is settled.

- [ ] **Step 6: A review of the generator change** by a fresh reviewer (read only): does any of the 16 new scenarios say more than its case does, or less; could the `json_has` expectation be met by a refusal with the wrong code. Fix what is Important.

- [ ] **Step 7: Clear up and push.** Confirm `git -C ../licence-holdouts-cases log -1 --format=%H` is an ancestor of `licence-holdouts`'s `main`, then remove `licence-holdouts-cases`, every `5a-reader-b-*` folder under the scratch folder and the session scratchpad's `5a-lead/` folder. Commit in `licence-holdouts` ("Round 10; the 16 refusal-code cases are in; proofs over 290 scenarios"), record in `authoring/derivations/NOTES.md` which airlock commit and image the sandbox proof ran against, and `git push origin main`. Update the airlock findings page in the planning repo: entry 1 (matching a JSON document whole) and entry 3 (run-time dependencies) are closed, with the commits.

---

### Task 2: The system suite

**Files (in `licence-holdouts`):**
- Create: `authoring/tools/system.py` (the composer), `authoring/tests/test_system.py`
- Create: `authoring/stubs/system-*/` (pairs of the existing stubs, laid out as `issuer/` and `verifier/` folders)
- Modify: `authoring/tools/prove_stubs.py` (a third folder, `system`), `authoring/tools/coverage.py`, `authoring/README.md`
- Generated: `system/airlock.yaml`, `system/scenarios/`, `system/fixtures/`, `system/twins/`

**Interfaces:**
- Consumes: the agreed cases; `issuer/twins/signer`; a joint lane's layout: each input's built folder at `/sandbox/built/<input>/`, so the suite's entry points are `licence-issue: issuer/bin/licence-issue` and `licence-verify: verifier/bin/licence-verify`.
- Produces: `python -m tools.system` (writes `system/`), `python -m tools.system --check`; `system/airlock.yaml` with `project: licence-system` and criteria `SYS-01` (a licence the issuer wrote is accepted by the verifier) and `SYS-02` (a licence the issuer wrote is rejected by the verifier for the reason the specification gives).

**How a system case is made.** No outcome is derived afresh. The composer looks for pairs: an issuer case whose step expects a licence as its exact output (the bytes both readers agreed), and a verifier case one of whose input licences is byte for byte that output. For each pair it writes one scenario: the issuer's step, with `save_stdout: issued.jws` and the signer's settings as the issuer case has them; then each of the verifier case's steps that reads that licence, with the file argument pointing at `issued.jws` and no licence fixture placed. Every expectation is copied from the two cases. A verifier step that expects `valid` is filed under `SYS-01`; one that expects a rejection, under `SYS-02`.

- [ ] **Step 1: Write the failing tests** in `authoring/tests/test_system.py`: (a) from two small made-up cases in a temporary folder (an issuer case that outputs bytes `X`, a verifier case that reads `X` and one that reads other bytes), exactly one scenario is composed, with two or more steps, `save_stdout` on the first, and no fixture whose bytes are a licence placed in a later step; (b) a verifier case whose licence differs from the issuer's output by a trailing newline is not paired, and the composer's report lists it as "differs by one byte"; (c) a case that is not `agreed` or `corrected` in the comparison is never used; (d) the composed scenario carries the issuer case's `twin_env` and expected signer calls unchanged; (e) `--check` fails when `system/` differs from a rebuild; (f) on the real cases there is at least one `SYS-01` scenario and at least one `SYS-02` scenario for each of: another device, a clock at or after the end, a clock before the start, a key set without the signing key (assert by the reason names the verifier cases expect; if the real cases give no pair for one of the four, the test names which, and that gap is recorded in the findings rather than filled by a new derivation). Run: `uv run pytest -q authoring/tests/test_system.py`. Expected: import error.

- [ ] **Step 2: Write `tools/system.py`** to pass them, following `tools/generate.py`'s shape (all or nothing; refuses to write outside the repo's own `system/` folder unless `--out` names a folder outside the workspace; `--check`). It copies `issuer/twins` to `system/twins` and writes the manifest above. Run the tests. Expected: pass.

- [ ] **Step 3: Generate and validate.** `(cd authoring && uv run python -m tools.system && uv run python -m tools.system --check)`, then `uv run airlock-harness validate system`. Expected: `ok:` with the scenario count the composer printed and 2 criteria.

- [ ] **Step 4: Prove each scenario can fail.** Make `authoring/stubs/system-<issuer stub>+<verifier stub>/built/{issuer,verifier}/` for the pairs (`issuer-fixed`, `verifier-accept`), (`issuer-fixed`, `verifier-malformed`), (`issuer-silent`, `verifier-accept`) by copying the existing stubs' built folders (a test asserts each is a copy). Extend `prove_stubs` with the folder `system` and these three, local and sandbox (the sandbox mode uses `launcher.validate_joint` with each stub as a part). Run both. Expected: every scenario fails on at least one pair; `0 problems`.

- [ ] **Step 5: Coverage, suite, review, commit, push.** `tools.coverage` gains a short section for `SYS-01` and `SYS-02`; `uv run pytest -q` passes; a fresh reviewer (read only) checks Review Focus items 1 and 2 against the generated scenarios; commit and `git push origin main`.

---

### Task 3: The operator's folder and the two product repos

**Files:**
- Create (planning repo): `factory/lanes.yaml`, `factory/tickets/verifier/.gitkeep`, `factory/tickets/issuer/.gitkeep`, `factory/README.md`; `.gitignore` gains `factory/.airlock/`
- Create (new repos, by `airlock init`): `licence-verifier/` and `licence-issuer/` each with `images/dev.Dockerfile`, `images/run.Dockerfile`, `build.sh`, `PROJECT-CONTRACT.md`, `.gitignore`; by hand: `README.md` and the image definitions' own lines

**Interfaces:**
- Consumes: `airlock init PROJECT_DIR --lanes LANE_FILE --lane NAME`, `airlock images`, `airlock check`; `licence-spec` at its current commit; `licence-holdouts/{verifier,issuer,system}`.
- Produces: lanes `verifier`, `issuer` and `system` in `factory/lanes.yaml`; both product repos on GitHub with one skeleton commit on `main`; both lanes' images built.

- [ ] **Step 1: Create the repos.** `gh repo create floyda/licence-verifier --private` and the same for `licence-issuer`; clone each into the workspace root; `git config user.email 2824846+floyda@users.noreply.github.com` in each; switch Actions off: `gh api -X PUT repos/floyda/licence-verifier/actions/permissions -F enabled=false` (and the issuer).

- [ ] **Step 2: The skeletons.** From `airlock/`: `uv run airlock init ../licence-verifier --lanes ../factory/lanes.yaml --lane verifier`. For the issuer, `init` refuses an existing lane file, so run `uv run airlock init ../licence-issuer --lanes ../factory/issuer.tmp.yaml --lane issuer`, move its lane into `factory/lanes.yaml` by hand, and delete the temporary file and the second `tickets` folder it made. Arrange the tickets as `factory/tickets/verifier/` and `factory/tickets/issuer/`.

- [ ] **Step 3: The lane file.** `factory/lanes.yaml` holds:

```yaml
version: 1
lanes:
  verifier:
    repo:       {forge: github, name: floyda/licence-verifier, base: main}
    commit:     {name: airlock worker, email: 2824846+floyda@users.noreply.github.com}
    spec:       ../licence-spec
    holdouts:   ../licence-holdouts/verifier
    build:      {command: "sh build.sh", built_dir: out}
    tickets:    tickets/verifier
    images:     {dev: images/dev.Dockerfile, run: images/run.Dockerfile}
    packages:   [pypi.org, files.pythonhosted.org]
    credential: {kind: subscription, file: ~/.config/airlock/claude-token}
    budgets:    {iterations: 6, ticket_usd: 45.00, stage_minutes: 30, cap: meter, hard_usd: 50.00}
    graph:      product
  issuer:
    repo:       {forge: github, name: floyda/licence-issuer, base: main}
    commit:     {name: airlock worker, email: 2824846+floyda@users.noreply.github.com}
    spec:       ../licence-spec
    holdouts:   ../licence-holdouts/issuer
    build:      {command: "sh build.sh", built_dir: out, max_mb: 400}
    tickets:    tickets/issuer
    images:     {dev: images/dev.Dockerfile, run: images/run.Dockerfile}
    packages:   [crates.io, index.crates.io, static.crates.io]
    lock:       Cargo.lock
    credential: {kind: subscription, file: ~/.config/airlock/claude-token}
    budgets:    {iterations: 6, ticket_usd: 45.00, stage_minutes: 60, cap: meter, hard_usd: 50.00}
    graph:      product
  system:
    inputs:
      issuer:   {repo: {forge: github, name: floyda/licence-issuer, base: main},
                 build: {command: "sh build.sh", built_dir: out, max_mb: 400},
                 images: {dev: images/dev.Dockerfile, run: images/run.Dockerfile},
                 packages: [crates.io, index.crates.io, static.crates.io]}
      verifier: {repo: {forge: github, name: floyda/licence-verifier, base: main},
                 build: {command: "sh build.sh", built_dir: out},
                 images: {dev: images/dev.Dockerfile, run: images/run.Dockerfile},
                 packages: [pypi.org, files.pythonhosted.org]}
    run_on:       verifier
    holdouts:     ../licence-holdouts/system
    test_minutes: 60
graphs:
  product:
    - {stage: intake, stop_on: [refused]}
    - {stage: prepare}
    - loop: build
      max: iterations
      body:
        - {stage: implement, model: claude-sonnet-5-5, max_turns: 200, session: continue, fresh_after: 2}
        - {stage: collect,  repeat_on: [no_commit]}
        - {stage: validate, repeat_on: [build_failed]}
        - {stage: filter,   stop_on: [untestable]}
      until: {filter: passed}
    - choice: build
      converged: [{stage: deliver}]
      exhausted: [{fail: attempts_exhausted}]
```

The verifier lane names no `lock` yet: the worker chooses how it packages, and the lock file's path is set here after V-001 is merged. The worker model is `claude-sonnet-5-5`, as on the toy; changing it is one word here, and its price must be in `airlock_engine/prices.json`.

- [ ] **Step 4: The image definitions.** Each begins with the two lines `init` wrote. Add:
  - `licence-verifier/images/dev.Dockerfile` and `run.Dockerfile`: one line each that fails the build unless a Python 3 interpreter of version 3.12 or later is on the default path (`RUN python3 -c "import sys; assert sys.version_info >= (3, 12)"`), so that what the project relies on is said and checked. The dev image adds nothing else: the worker pulls its dependencies from the package hosts.
  - `licence-issuer/images/dev.Dockerfile`: a C toolchain from the distribution (`apt-get install -y --no-install-recommends build-essential pkg-config`), then the Rust stable toolchain installed with `rustup` into `/usr/local/rustup` with `CARGO_HOME=/usr/local/cargo` set for that `RUN` only, and the real `cargo`, `rustc` and `rustdoc` binaries of the installed toolchain linked into `/usr/local/bin` (not `rustup`'s proxies, which need an environment variable a sandbox does not have); a last line `RUN cargo --version && rustc --version`. Pin the toolchain by its exact version number.
  - `licence-issuer/images/run.Dockerfile`: nothing beyond the two lines; the built program must stand alone.

- [ ] **Step 5: The README of each repo**, six lines: what the program is in one sentence from the spec's Purpose section, that the contract is `licence-spec` and is not kept here, that the code is written by airlock workers from tickets, and that `PROJECT-CONTRACT.md` says what the project provides.

- [ ] **Step 6: Commit and push each skeleton** to `main` (the one commit a person makes there). Then from `airlock/`: `uv run airlock images --lanes ../factory/lanes.yaml --lane verifier`, the same for `issuer` and for `system` (which builds nothing new: the names are the same). Expected: each prints `dev:` and `run:` names.

- [ ] **Step 7: Try each dev image in a real sandbox**, with no model: start a sandbox from the built dev image under the worker policy with the lane's package hosts (as `images/tests/test_sandbox_packages.py` does), and run: for the verifier, make a virtual environment under `/tmp` and install one small package from the package host; for the issuer, `cargo new` under `/tmp` with `CARGO_HOME=/tmp/cargo`, add one small crate, and `cargo build --release`. Record the issuer's time for a cold build. Delete the sandboxes. If either fails, fix the image definition, commit, push, build again.

- [ ] **Step 8: `airlock check`.** `uv run airlock check --lanes ../factory/lanes.yaml`. Expected: `nothing wrong`, with notes only (the meter's cap, web search, the verifier's package hosts with no lock file named, the joint lane). Problems about missing tickets are expected until Task 4 and must be the only ones.

---

### Task 4: The six tickets

**Files:** `factory/tickets/verifier/V-001.md`, `V-002.md`, `V-003.md`; `factory/tickets/issuer/I-001.md`, `I-002.md`, `I-003.md`

**Interfaces:**
- Consumes: `licence-spec/SPEC.md` and `ACS.md`; `licence-holdouts/authoring/COVERAGE.md` (read by the lead only, to check gates; nothing from it goes into a ticket).
- Produces: six ticket files `airlock check` accepts.

Gates are cumulative. From the design:

| Ticket | Scope, in the spec's terms | Gate |
|---|---|---|
| V-001 | `licence-verify` (SPEC 8.2) for a licence that is well formed: trusted keys, the device, the licence window, active entitlements (SPEC 5.1 to 5.3) | AC-01, AC-03, AC-04, AC-05, AC-06 |
| V-002 | Every rejection and its reason, in the order of SPEC 5.2; the file format's strictness (SPEC 3); size and time limits (SPEC 8.2) | V-001's, and AC-02, AC-08, AC-12, AC-14, AC-15, AC-17, AC-23 |
| V-003 | The clock, the last time seen and its state file (SPEC 5.4); usage errors (SPEC 8.2) | V-002's, and AC-10, AC-21, AC-25 |
| I-001 | `licence-issue` (SPEC 8.1) for a request that is in order: the exact bytes of SPEC 6.3, the same for the same request | AC-11, AC-16 |
| I-002 | Requests that must be refused, with the code SPEC 6.2 and 7 give | I-001's, and AC-07, AC-18, AC-24 |
| I-003 | The signer (SPEC 4): how it is called, its faults, and which refusal comes first | I-002's, and AC-12, AC-13 |

- [ ] **Step 1: Check each gate against the coverage map.** For each ticket, list the hidden cases that count toward its gate's criteria and, from each case's own criteria list, see whether it also needs a criterion of a later ticket. Where a ticket's gate holds a case that cannot be met from that ticket's scope, move the criterion to the later ticket (for example, if cases under AC-01 turn on the order in AC-12, then either V-001's scope says "and the order of the reasons for these checks" or AC-01 waits for V-002). Write the result as a table in this plan's ledger: ticket, criterion, cases, cases needing later work, decision. Change the table above and the tickets to match. Nothing from the map is quoted in a ticket.

- [ ] **Step 2: Write the tickets.** Each has the header `id`, `title`, `gate`, and a body of this shape, in the spec's words:

```markdown
---
id: V-001
title: Verify a well-formed licence
gate: [AC-01, AC-03, AC-04, AC-05, AC-06]
---
Write `licence-verify`, the verifier's command-line entry point, as section 8.2 of `SPEC.md` describes it, for the checks in sections 5.1 to 5.3. The acceptance criteria this ticket is judged on are AC-01, AC-03, AC-04, AC-05 and AC-06 in `ACS.md`; read each one in full.

## Scope

- This is the first ticket in an empty repository. Set the project up: its package layout, its build script, a lock file for every dependency, and tests of your own.
- Later tickets will add the remaining rejections (the other checks of section 5.2), the last time seen (section 5.4) and usage errors. You may implement more of the specification than this ticket's criteria need, but nothing outside the verifier.
- The issuer (`licence-issue`) and the issuing service (`licence-signd`) are other projects. Do not write them here.

## Constraints

- Follow section 9 of `SPEC.md` on libraries.
- `sh build.sh` must leave the program in `out/`, as `PROJECT-CONTRACT.md` says, with everything it needs at run time.
- Say in your closing summary where the lock file is, and anything in the specification you found unclear.
```

V-002, V-003, I-002 and I-003 say "This ticket builds on the merged work of <the one before>; do not break the criteria already met" in place of the first Scope item. I-001 names `licence-issue`, sections 8.1, 6 and 4, and says the verifier and the service are other projects. No ticket names a language: the image the worker finds, and `PROJECT-CONTRACT.md`, say what it has to work with.

- [ ] **Step 3: `airlock check`** on `factory/lanes.yaml`. Expected: `nothing wrong`. Commit `factory/` in the planning repo and push.

---

### Task 5: The runs

**Interfaces:** consumes everything above; produces six merged pull requests, two passing `system` runs, and the ledger in `factory/.airlock/`.

Each run is `uv run airlock run --lanes ../factory/lanes.yaml --lane <lane>` from `airlock/`, in the foreground of a terminal Andy can watch (`airlock watch` from another). The order:

- [ ] **Step 1: V-001.** Before it: `uv run airlock meter status` (the meter answers; today's total leaves room for $50). Run the verifier lane. When it ends: `airlock report` for the run; `openshell sandbox list`. If it passed, tell Andy the pull request's address, its cost, iterations and time, and what the "For the reviewer" section says. If it failed or stopped, record why (`airlock status`), decide with the ledger whether it is the ticket, the tests, the image or airlock, and say so before running anything again. After Andy merges: set the verifier lane's `lock` to the path the worker's summary gave; if the worker's commit proposed an image change, run `airlock images --lane verifier` after the merge.
- [ ] **Step 2: I-001.** The same, on the issuer lane. Record the build's time from the ledger (the cold Rust build, nothing shared).
- [ ] **Step 3: The system lane, first time.** After both are merged: `uv run airlock run --lanes ../factory/lanes.yaml --lane system`. At this point only `SYS-01` and the `SYS-02` cases whose checks V-001 covers can pass; a failure is expected to name `SYS-02` and is recorded, not acted on, unless `SYS-01` fails.
- [ ] **Step 4: V-002, then I-002, then V-003, then I-003**, each as Step 1, each after Andy has merged the one before on its own lane (the two lanes do not hold each other back, so a Python and a Rust ticket may be in review at once, but only one runs at a time).
- [ ] **Step 5: The system lane, last time.** Expected: `passed`, every criterion met. This is the piece's done-when: a file the Rust side issued has been checked by the Python side.
- [ ] **Throughout:** a change Andy asks for at review becomes a follow-up ticket (`V-00Na.md`, same gate), written from his words and the spec's; each is listed with its cost. A run that stops for want of the subscription's allowance is resumed with `airlock resume`, and the stop is recorded. Budgets and time limits are revisited after each product's first run, and every change to `factory/lanes.yaml` is a commit with its reason.

---

### Task 6: Findings and the roadmap

**Files (planning repo):** `docs/spikes/2026-12-0N-piece5-licence-demo.md`, `docs/ROADMAP.md`

- [ ] **Step 1: The findings page.** The done-when table of the design, each line with its evidence; every run in a table (ticket, run id, result, iterations, time, cost by the ledger and by the meter, build time); every airlock change the demo forced, with its commit (those of piece 5b, and any made during the runs); every follow-up ticket and what it cost; the build times with nothing shared between sandboxes, and a recommendation on the compiler cache from them; what the workers found unclear in the spec; "Not proven".
- [ ] **Step 2: The roadmap.** Piece 5's row marked done for slice A, with the date; the open decisions updated (the compiler cache decided or carried forward with numbers; the judge's model family still open); the next slice named: the service, the judge stage, the rework command if the follow-up tickets argue for it.
- [ ] **Step 3: Commit and push** the planning repo.
