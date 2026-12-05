# Piece 3 design: the engine

Status: draft for Andy's review, 4 December 2026. "Observing a run" added 5 December.
Part of `docs/ROADMAP.md`, piece 3. Rests on two spikes: `docs/spikes/2026-12-04-piece3-hand-run.md` (one toy ticket run by hand) and `docs/spikes/2026-12-04-zeroshot-study.md` (ideas borrowed from zeroshot).

## Goal

Build the third generic part of airlock: the **engine**, which takes a ticket and drives it to a pull request with no manual step. It starts a worker, gets the worker's commit, has it validated against the hidden tests, tells the worker only which criteria are met, and repeats until the gate passes or a limit is reached. It records everything it does.

It is proven on the **toy project**, like piece 2.

**Done when:**

1. A toy ticket goes from the tickets folder to gate passed and an open pull request, with a real worker and no manual step.
2. A scripted worker that gets the work wrong on the first round and right on the second shows a repair round passing on the second iteration.
3. A run killed part-way finishes after `airlock resume`.
4. `airlock report` shows time, tokens and cost per stage per iteration, the total, and a flag where a resumed worker's cache had gone cold.
5. One real ticket has run on a Console API key in place of the subscription token.
6. `airlock watch` follows a real run as it happens, and every worker stage leaves a trajectory file on the host.

## Not in this piece

- **Hardening.** Piece 4. The known gaps in the sandboxes and launcher stay as listed in `docs/spikes/2026-12-04-piece2-sandbox-test.md`.
- **The ratchet** (a criterion met before a ticket must stay met). Piece 5, where tickets build on each other. The toy's ticket gates on every criterion.
- **Parallel tickets, and an agent team inside a worker.** Later.
- **A stage where a person approves.** Later, for the work lane. The graph format leaves room for it.
- **Jira and GitLab.** Later. Intake and forge are written as adapters with one implementation each.
- **A judge model.** Piece 5.
- **Dashboards, OpenTelemetry export, and trends across runs.** Later, once there are many real runs to look at. "Observing a run" keeps the door open.
- **Anything licence-related.** Piece 5.

## Decisions made while designing

| Decision | Why |
|---|---|
| Build the runner from scratch in Python; do not fork zeroshot | The hand run showed the loop is a few fixed steps around two commands that exist. zeroshot is a large Rust system built for cloud and many harnesses. Its ideas are borrowed; see below |
| **The host pushes**, not the worker | A pushing worker needs a write key inside the sandbox, and on the free GitHub plan nothing can stop that key pushing to the base branch. The host copies the repo out and pushes each attempt. This departs from the original brief |
| The worker is **kept alive** between rounds and its conversation resumed | A repair round does not re-read the repo and spec from cold. Resume was checked in a worker sandbox. A fresh worker is the fallback |
| The flow is a **small declared graph** in `lanes.yaml` | A different lane can use a different flow without changing the runner. Sequence, one loop, one choice; no parallel branches |
| Credential is a lane setting: subscription token or Console API key | Andy stays on the subscription for now and wants both to work |
| Costs are recorded per model call | So the report can show cost per stage per iteration and where the prompt cache went cold |
| Every worker stage's **trajectory** is kept, and a run can be **watched live** | Without it, what a worker did inside a stage is lost and a long stage shows nothing until it ends. Cheap now, awkward to add later |
| The ratchet is left to piece 5 | It needs the base commit validated first, and the toy does not exercise it |

Borrowed from zeroshot: an append-only ledger with status worked out from it; resuming only at stage boundaries; worker outcomes kept apart from infrastructure faults, each fault with one fixed response; one contract for every stage; the graph's result recorded before clean-up; a check-only mode; a hash identifying the graph a run used; model names passed through as written; per-stage choice of fresh or continued conversation.

## Layout

```
airlock/
  engine/                      new package: airlock-engine, command `airlock`
    src/airlock_engine/
      lanes.py                 load and check lanes.yaml and its graphs
      tickets.py               intake adapter: tickets from a folder
      graph.py                 the graph's parts and the checks on them
      runner.py                walk the graph; record; route
      stages/                  one module per stage
      worker.py                run and resume Claude Code; read its output
      crossing.py              the only place text for a worker is built
      ledger.py                SQLite: runs and events
      forge.py                 forge adapter: GitHub through git and gh
      report.py                status and the cost table
      watch.py                 follow a run live; reads only
      cli.py
      prompts/                 implement.md, repair.md
    tests/
  images/                      changed: a worker that can be held open; a second provider profile
  examples/toy/
    lanes.yaml                 new
    tickets/T-001.md           new
    holdouts/                  as now
```

The engine imports the sandbox package (`airlock_sandbox`) and calls its functions. It reads scorecards as JSON and the hidden-tests manifest as YAML; it does not import the harness.

Run files live beside `lanes.yaml` in `.airlock/`, ignored by git: `ledger.db`, and one folder per run holding the host's clone, each worker's output and trajectory, each scorecard and each build log. Scorecards never leave the host.

## A lane

`lanes.yaml` holds each project's settings and the graph it runs.

```yaml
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
```

Paths are relative to the file. `credential.kind` is `subscription` or `api_key`; the file holds the secret and is never read into a log, a ledger or a prompt.

## A ticket

A Markdown file with a short header:

```markdown
---
id: T-001
title: Write convert
gate: [AC-01, AC-02, AC-03, AC-04, AC-05, AC-06]
---
Write the `convert` program described in `spec/SPEC.md`.
...
```

- `gate` lists the criteria the ticket must meet. The criteria's wording lives in the spec, not the ticket.
- The body is given to the worker as written.
- No plan is needed; planning is the worker's job.
- "The next ticket" is the first file, in name order, with no run in the ledger.
- A ticket whose run failed is not picked up again by itself. Naming it (`airlock run --lane toy T-001`) starts a new run, `T-001-2`, from the base branch. `airlock list` shows failed tickets.

The precondition that matters is outside the ticket: every criterion in the gate must already have hidden tests, written from the spec by someone other than the worker.

## The graph

```yaml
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

The parts:

- **A sequence** of stages, run in order.
- **A loop** with a name, a body, an `until` condition on one stage's signal, and a required `max`. It ends `converged` or `exhausted`. `max` is a number or the name of a budget.
- **A choice** on a loop's ending.
- **Endings.** Reaching the end of the graph is `passed`. `fail: <reason>` ends the run as `failed`. A `stop_on` signal ends it as `stopped`, which means a person is needed.
- **`repeat_on`**, inside a loop: these signals end the iteration there, and the loop starts the next one.

Each stage's other settings (model, turn limit, session) are data on its line. Model names are passed to Claude Code as written; the engine keeps no list of models.

`session: continue` resumes the worker's conversation on each iteration. `fresh_after: 2` starts a fresh worker after two iterations in a row that did not pass. `session: fresh` starts a fresh worker every time.

### Checks before a run

`airlock check` starts nothing. It refuses a file where:

- a stage name is unknown, or a setting is one the stage does not take;
- a loop has no `max`, or its `until` names a stage outside its body or a signal that stage cannot emit;
- a stage has a signal that does not continue and is not listed in its `repeat_on` or `stop_on` (the `until` stage is the exception: its other signals start the next iteration);
- `repeat_on` is used outside a loop;
- a choice does not cover both of its loop's endings;
- a lane setting is missing or a path does not exist;
- a ticket has no id or gate, or its gate names a criterion the hidden-tests manifest does not list.

`airlock run` makes the same checks first. Every run records a SHA-256 hash of the lane and graph it ran.

## Stages

A stage is a Python function registered under a name. It is given the run's state so far and returns an output (JSON) and exactly one signal from its fixed list. The runner records both and routes on the signal. A stage that cannot do its job because something outside the work failed raises a fault instead (see Faults).

| Stage | Does | Signals (the first continues) |
|---|---|---|
| `intake` | Reads the ticket; checks its gate against the hidden-tests manifest | `accepted`, `refused` |
| `prepare` | Makes a clean clone of the repo on the host at the base branch; creates the branch `ticket/<run id>`; sets the commit name and email | `ready` |
| `implement` | Starts a worker, or resumes the one it has, with the prompt for this iteration | `done`, `timeout` (both continue) |
| `collect` | Copies the repo out of the worker sandbox; fetches the branch into the host's clone; checks there is a commit that was not there before; pushes the branch | `new_commit`, `no_commit` |
| `validate` | Exports that exact commit and runs the build sandbox and the test sandbox on it | `scored`, `build_failed` |
| `filter` | Reduces the scorecard to the gate criteria | `passed`, `not_passed`, `untestable` |
| `deliver` | Opens the pull request, or finds the one already open for the branch | `delivered` |

What each stage's output holds:

| Stage | Output |
|---|---|
| `intake` | ticket id, title, gate, and the body's hash; or the reason it was refused |
| `prepare` | the path of the host's clone, the branch name, the base commit |
| `implement` | session id, whether fresh or resumed, exit status, turns, tool calls, the paths of the trajectory and closing summary |
| `collect` | the commit before and after, and whether it was pushed |
| `validate` | the commit validated, the paths of the scorecard and build log, the harness's exit status |
| `filter` | the verdict list (each gate criterion's id and `met` or `not met`) and the scorecard's `holdouts_hash` |
| `deliver` | the pull request's number and URL, and whether it was opened or found |

Details that matter:

- **`implement` after a timeout.** The sandbox is still up, so the run goes on to `collect`. Work the worker committed before the time ran out is validated like any other, and the trajectory up to that point is already on the host.
- **`collect` never trusts the worker's copy of git.** It fetches from the copied-out repo into the host's own clone and pushes from there, so the hooks and settings in the worker's `.git` are not used.
- **`prepare`** clones from GitHub, so GitHub faults can arise in `prepare`, `collect` and `deliver`.
- **`validate`** is piece 2's `validate`, unchanged. The build runs in a sandbox with no hidden tests; the built folder comes back to the host and goes into a second sandbox with the hidden tests. Neither sandbox has any network.
- **`filter`** gives `passed` when every gate criterion is `met`; `untestable` when any is `error` or `not_tested`, which is a fault in the tests and not in the work; otherwise `not_passed`.
- **`deliver`** opens a pull request titled `<ticket id>: <ticket title>`. Its body has the ticket's body, the verdict list as a table, the number of iterations, the time and cost, and the worker's closing summary under its own heading. It never merges.

### What may cross to a worker

Everything a worker is told is built in one module, `crossing.py`, and this is the whole list:

- the ticket's body and the spec folder;
- the verdict list: each gate criterion's id and `met` or `not met`;
- "no new commit was found";
- "the build failed", with the last 100 lines of the build log.

The build log is safe to show: it comes from the build sandbox, which never holds the hidden tests. Nothing from the scorecard other than the verdict list crosses, and a test checks that no scenario id, reason or step number can.

### The worker

- The first iteration starts a worker sandbox and runs `claude -p <prompt>` in streaming JSON mode. Later iterations run `claude -p --resume <session id> <prompt>` in the same sandbox.
- The first prompt is `prompts/implement.md` with the ticket. A repair prompt is `prompts/repair.md` with the ticket and what crossed from the last iteration. Both start from the prompts used in the hand run.
- A fresh worker is started when: it is the first iteration; `fresh_after` is reached; the sandbox was lost; or the stage says `session: fresh`. A fresh worker in a later iteration gets the repair prompt and the repo at the last pushed commit.
- Each line Claude Code prints is redacted and added to the stage's trajectory file on the host as it arrives (see Observing a run).
- The worker commits; it never pushes and has no route to GitHub.
- The worker's closing summary is kept in the run's folder, printed by `airlock report`, and included in the pull request. It is where a worker says what it found unclear in the spec.

## Faults

A fault is something other than the work failing. Each kind has one fixed response, in a table in the code:

| Fault | Response |
|---|---|
| The worker sandbox was lost, or was ended from inside | Start a fresh worker from the last pushed commit |
| Claude Code exited abnormally or its output could not be read | The same. The two share one count: at most two fresh-worker restarts per run |
| A build or test sandbox failed to start or was lost, or validation ran past `stage_minutes` | Retry the stage; at most twice |
| GitHub could not be reached | Retry the failed push or call, not the whole stage, after 30 seconds, 2 minutes and 5 minutes |
| The login was rejected, or the usage limit was reached | Stop. Never retried automatically |
| The hidden tests are faulty (`untestable`, or the harness exits 2) | Stop |
| The dollar budget is spent | End the run as `failed`, with the budget named |

Fault retries do not count against the loop's `max`. A fault that is out of retries stops the run. Faults are told apart by structured signals (OpenShell's phase and conditions, Claude Code's result fields, exit statuses), not by matching message text. git gives the same exit status when GitHub is unreachable and when the login is rejected, so after a failed push or call the forge adapter asks `gh auth status`: a rejected login stops the run, anything else is treated as unreachable.

A `stopped` run says what it needs from a person and can be continued with `airlock resume` once that is fixed.

## The ledger

A SQLite file with two tables:

```sql
CREATE TABLE runs   (run_id TEXT PRIMARY KEY, ticket TEXT NOT NULL, lane TEXT NOT NULL,
                     graph_hash TEXT NOT NULL, created_at TEXT NOT NULL) STRICT;
CREATE TABLE events (run_id TEXT NOT NULL, seq INTEGER NOT NULL, at TEXT NOT NULL,
                     kind TEXT NOT NULL, body TEXT NOT NULL,
                     PRIMARY KEY (run_id, seq)) STRICT;
```

Events are only ever added. A run id is the ticket id and a counter (`T-001-1`) and is never reused.

| Event | Holds |
|---|---|
| `run_started` | ticket, lane, graph hash, budgets |
| `stage_started` | stage, iteration, what it was given (for a worker: the prompt's hash, whether fresh or resumed, and the path of its trajectory file) |
| `sandbox_started` | the sandbox's name and its role (worker, build or test) |
| `model_call` | stage, iteration, session id, time, model, input, output, cache-read and cache-write tokens |
| `stage_finished` | stage, iteration, signal, output, duration; for a worker: turns, tool calls, the session's running cost, this stage's cost |
| `fault` | kind, what was read from the sandbox or tool, the response taken |
| `graph_result` | `passed`, `failed` or `stopped`, with the reason |
| `run_closed` | what clean-up did |

`graph_result` is written before any clean-up, so a failed clean-up cannot change it. Status, totals and reports are worked out by reading the events; nothing is stored twice. The file is opened in write-ahead mode, so a reader never blocks the runner.

## Costs and the cache

What Claude Code reports was measured in the hand-run spike:

- its cost and per-model figures are running totals for the session, so a stage's cost is the difference from the stage before;
- its token counts are per run, and its streaming mode gives them per model call.

So for each worker stage the ledger holds every model call, the stage's cost, and the gap since the session's previous call. The report marks a resumed stage **cold** when its first call read less than half of its input from the cache, and prints the gap beside it. On the toy, rounds are about 30 seconds apart, so a cold stage will mostly follow a fault, a resume or a long validation; it will matter more when builds are slow.

```
T-001-1                    time    turns   in / out     cache r / w        cost
iteration 1
  implement (fresh)        62 s      9     ...          ...               $0.10
  collect                   3 s
  validate                 25 s
  filter                    0 s
iteration 2
  implement (resumed)      20 s      5     ...          ...               $0.14   cold after 7 min 40 s
    fault: GitHub could not be reached; retried twice
  ...
total                     ...
```

Every stage gets a row. A stage's time is the whole stage by the clock, including starting a sandbox and copying files. Faults are listed under the stage they happened in. A cold stage costs more than a warm one, because the conversation is written to the cache again.

With the subscription token, the dollar figures are what the tokens would cost at API prices; nothing is billed per run.

## Observing a run

One rule: **everything a viewer needs is an event in the ledger or a file an event points to, and a viewer only reads.** `status`, `report` and `watch` follow it now. A dashboard or an export to another tool can be added later without touching the runner.

### The trajectory

Every worker stage leaves a trajectory: the lines Claude Code prints in streaming JSON mode, one JSON object per line. They hold each thing the worker said, each tool call with its input, each tool result, and the token counts of each model call.

- The file is `trajectory-<seq>.jsonl` in the run's folder, where `<seq>` is the number of the stage's `stage_started` event. A stage run again after a fault or a resume gets a new file; the old one stays.
- Lines are written as they arrive, so a stage that times out or loses its sandbox still leaves what it did up to then.
- Every line is redacted for the credential before it is written, like all other worker output.
- The ledger holds the file's path and the counts (turns, tool calls). It does not hold the lines.
- A trajectory cannot hold anything from the hidden tests, because the worker never sees them. It stays on the host all the same, and nothing from it crosses to a later worker.

The build and test sandboxes have no trajectory. Their record is the build log and the scorecard, which stay on the host as now.

### Watching

`airlock watch` follows a run until it closes. It can be started and stopped at any time, in another terminal, without affecting the run.

```
T-001-1  toy  iteration 2 of 4  12 min 05 s  $0.10 so far
10:41:07  iteration 1  implement (fresh)   started
10:41:19    read   spec/SPEC.md
10:41:31    edit   src/convert.py
10:41:40    bash   sh build.sh                         ok
10:42:09    bash   git commit -m "Write convert"       ok
10:42:11  iteration 1  implement           done   62 s  9 turns  $0.10
10:42:14  iteration 1  collect             new_commit 9016b75
10:42:39  iteration 1  validate            scored
10:42:39  iteration 1  filter              not_passed  4 of 6 met
10:42:40  iteration 2  implement (resumed) started
```

- Stage lines come from the ledger. The indented lines come from the trajectory of the worker stage now running: the tool, a short form of its input, and whether it succeeded. What the worker says is shown as its first line only.
- Faults and their responses are printed as they happen.
- Token counts are live. Dollars are as of the last finished worker stage, because Claude Code reports its cost when a run of it ends.
- During `validate` there is only a stage line and a clock. `watch` never reads a scorecard, so it shows no more of the hidden tests than the verdict list.

## Budgets

Set per lane: `iterations`, `ticket_usd`, `stage_minutes`. Turns are set per stage.

- `iterations` is the loop's `max`.
- `ticket_usd` is checked before each worker stage starts. A stage already running is limited by its turns and minutes, since it cannot be stopped at an exact dollar figure.
- `stage_minutes` is a time limit, not a budget that ends a run. A worker stage that reaches it gives the signal `timeout` and the run carries on to `collect`. Validation that reaches it is a fault and is retried.
- Only the dollar budget and the loop's `max` end a run: the first as a fault, the second through the graph's `exhausted` branch.

## Resume

`airlock resume <run>` reads the ledger and carries on from the first stage that started and did not finish. That stage is run again from its start.

- `collect` pushing a commit that is already pushed changes nothing.
- `deliver` looks for an open pull request on the branch before opening one.
- A worker stage whose sandbox is gone starts a fresh worker from the last pushed commit.
- The name of every sandbox a run starts is recorded in the ledger, and `resume` first deletes any that are still there.
- A lock file per run stops two runners working on the same run.
- A `stopped` run has no unfinished stage. `resume` runs again the stage that stopped it: `intake` after a refused ticket, `validate` after faulty hidden tests, and otherwise the stage the fault happened in. The ticket, lane and hidden tests are read afresh, and the new graph hash is recorded.

## Commands

```
airlock check   [--lanes FILE]
airlock run     --lane NAME [TICKET]        the named ticket, or the next one
airlock status  [RUN]
airlock watch   [RUN]                       follow a run live; the latest if none is named
airlock report  RUN
airlock resume  RUN
airlock list
```

`run` exits 0 when the run passed, 1 when it failed, 2 when it stopped or could not start.

- `list` prints one line per ticket in the lane: its id, title, and the state of its latest run (none, running, passed, failed, stopped).
- `run` prints the same live view as `watch`; `--quiet` prints only the result.
- `status` prints, for one run or the latest, the stage it is in, the iteration, the time and cost so far, and for a stopped run what it needs from a person.

## Changes to the sandbox package

- **The launcher fixes** found in the hand run (say why a sandbox failed; keep the worker's output when the copy-out fails; a keep-alive not called `sleep`) are being made now on `fix/launcher-diagnostics` and merge before this piece's work starts.
- **A worker that can be held open.** A worker session object: start a sandbox with the repo and spec; run a command and get its exit status and output; copy the repo out; read the sandbox's state; close. Output redaction and the scan of the returned repo stay as they are and apply to every command and every copy-out. `airlock-sandbox worker` keeps its contract and is rebuilt on the session.
- **A second provider profile** for a Console API key, chosen by the lane's credential kind.
- **Output as it arrives.** The worker session can hand a command's output to its caller line by line while the command runs, each line redacted first. The token has no line break in it, so redacting by line misses nothing.
- **Sandbox names are reported.** The worker session and `validate` tell their caller the name of each sandbox as it starts, so the engine can record it.

## GitHub

- The host uses the `gh` login already on the machine. No GitHub credential enters any sandbox.
- Each iteration's commit is pushed to `ticket/<run id>`. The host never pushes to the base branch, never force-pushes, and never merges.
- The account is on the free plan, which cannot protect a branch on a private repo. Since the host is the only pusher this is acceptable; a ruleset is the right backstop if the plan changes.
- `floyda/airlock-toy` is reset to its skeleton: the spike's pull request is closed and its branches deleted.

## To settle first

Small checks before the build, because the design leans on them:

1. Claude Code's streaming JSON mode works in a worker sandbox and gives token counts per model call, and the cost difference between resumed runs still holds in that mode. Also whether `openshell sandbox exec` passes the lines to the host as they are printed or holds them until the command ends.
2. A Console API key held by a provider reaches the model API from a worker sandbox. The key travels in a different header from the subscription token.
3. Whether killing a process group behaves the same in a worker sandbox and the test sandbox. The first hand-run worker reported it was denied.

If 1 fails, the per-call figures and the trajectory come from the session's transcript file, copied out with the repo. If the lines arrive only when the command ends, the trajectory is still kept, but `watch` shows a worker stage's actions only once it finishes. If 2 fails, the API key is out of this piece and done-when 5 with it; Andy decides.

## Testing

- **Unit tests** with fakes for the sandbox package and GitHub: graph checks, the runner's routing, the ledger, the filter, what crosses, budgets, fault responses, resume.
- **Observing**: the trajectory file is written line by line and redacted; `watch` prints the same lines from a ledger and trajectory read part-way and read whole; nothing in `watch` or `report` writes to the ledger.
- **A scripted worker**: a plain program, used in place of Claude Code, that commits a wrong answer on the first round and the right one on the second. It drives the whole loop through real sandboxes and a local bare repo, with no model and no cost.
- **Fault tests** with the scripted worker: a worker sandbox killed mid-stage gets a fresh worker; an engine killed mid-stage finishes after `resume`.
- **One real end-to-end test** against `floyda/airlock-toy`, run only on request because it spends money and opens a pull request.
- `tools/check_generic.py` covers the engine: no licence words in airlock.

A toy ticket usually passes first time, which is why the repair loop is proven with the scripted worker and not by waiting for a real worker to fail.

## Build order

1. Merge the launcher fixes. Make the three checks in "To settle first".
2. The worker session in the sandbox package.
3. Ledger, lanes and graph checks, tickets.
4. Runner and stages, against fakes; then the scripted worker through real sandboxes.
5. Forge adapter and `deliver`; reset the toy repo.
6. Report, cold-cache flag, trajectory and `watch`.
7. Resume and fault tests.
8. The real end-to-end run on the subscription; then one on the API key.
9. Sandbox findings and roadmap update. Stop and review with Andy before piece 4.

Agent teams may build parts with fixed interfaces in parallel once the plan is approved (ledger, graph checks, forge adapter, report), as the roadmap allows. The plan says which.
