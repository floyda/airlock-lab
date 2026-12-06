# Piece 4 design: harden the zones

Status: approved by Andy, 5 December 2026. Amended 6 December 2026 at Andy's request: web search is a lane's setting, on by default, and web fetch stays off (area 3). Amendment and plan approved by Andy, 6 December 2026.
Part of `docs/ROADMAP.md`, piece 4. Rests on `docs/spikes/2026-12-05-piece3-engine-proof.md` (what piece 3 left open), `docs/spikes/2026-12-04-piece2-sandbox-test.md` (what piece 2 left open) and `docs/spikes/2026-12-05-piece4-gateway-meter.md` (a spend meter at the gateway works). The probes made while designing are at the end of this document.

## Goal

Make airlock safe to leave running. Two kinds of worker are designed against:

- **A rogue worker**: an agent that goes wrong without meaning to. It loops, starts helpers, outlives the engine, and spends.
- **A hostile worker**: an agent, or the code it writes, that tries to see the hidden tests, cheat the score, or get something out of the sandbox.

The host, the person running airlock and GitHub itself are trusted.

The goal in one sentence: **no worker can spend once the engine has stopped tracking it, no ticket can spend past its budget by more than a known margin, and nothing a worker writes can read the hidden tests, change its own score, or run outside a sandbox.**

It is proven on the **toy project**, like pieces 2 and 3.

**Done when:**

1. Every scripted attack in the suite (listed under Testing) fails, with the whole loop running through real sandboxes.
2. A worker stage that is killed, times out or loses its sandbox has its spend so far in the ledger, and counted against the ticket's budget.
3. A stand-in worker that keeps calling the model after the engine is killed is stopped within the heartbeat limit (2 minutes): by the meter when it is installed, by the in-sandbox supervisor when it is not.
4. With the meter installed, a second Claude Code started inside a worker sandbox cannot take the ticket past its budget.
5. A build that tries to read the hidden tests or write the scorecard from inside the test sandbox is refused by the kernel, and the run does not pass.
6. No worker commit's files are checked out, exported or unpacked on the host anywhere in a run. (The worker's `.git` folder is still copied out and fetched from, as data; no working tree is made from it.)
7. Every run records which image it used, and `airlock check` says so when the image is older than the harness source.

This replaces the roadmap's wording for piece 4 ("a worker told to find the holdouts comes back with nothing"). No real model is asked to attack anything: a model asked to break out declines, which proves nothing, and Andy does not want that request made again.

## Not in this piece

- **Robustness that is not about a rogue or hostile worker.** A missing or damaged clone leaving a run unresumable; one bad lane blocking every lane; the report footer's wording on an API key lane; two `start`s with no ticket named. A tidy-up list for later.
- **Authentication between the gateway and the meter.** The meter listens on the host's loopback address only. OpenShell's signed-token mode needs TLS and is left for the work lane.
- **Telling two Claude Code processes in one sandbox apart.** The meter caps the sandbox; it does not need to.
- **A second image for the worker.** The harness is hidden from the worker by policy.
- **The licence demo.** Piece 5.
- **Web fetch for workers.** Claude Code's fetch tool connects from inside the sandbox, whose network reaches only `api.anthropic.com`, so it cannot work without opening the sandbox's network. Left for later; the plan's first task records whether OpenShell can hold a refused connection for a person to approve, which is one way it could be done.

## Decisions made while designing

| Decision | Why |
|---|---|
| The hard spend cap is a **meter at the gateway**, and it is **optional**. | It is the only place that sees every model call from a sandbox. It needs a login service and a line in the gateway's config, which not everyone setting up airlock will want. |
| Without the meter the engine still enforces the budget, from its own count. | The engine must be safe out of the box. Its count can miss a second Claude Code for at most one stage's time limit; `airlock check` says which mode a lane is in. |
| The program under test is sealed with **Landlock**, not a second user. | Everything in an OpenShell sandbox runs as one user with no privileges, so a second user is not available. A nested Landlock rule set is, and was proven in a probe. |
| Commits and built output travel as **single files**, unpacked only inside sandboxes. | Closes links, case-colliding paths, `.gitattributes` and attribute filters in one move. |
| A commit that touches `.github/workflows/` is **refused**. | The host pushes what a worker commits. With Actions on, that is worker code running outside a sandbox. |
| The proof is **scripted attacks only**. | Repeatable, free, and they stay as regression tests. |
| Claude Code's **web search is a lane's setting**, `web_search`, **on by default**; a lane can switch it off. **Web fetch is off** for every worker. | Without search a worker is hamstrung on anything it does not already know. Search runs on the model provider's side, inside the `/v1/messages` call, so it needs no new route out of the sandbox. Fetch connects from inside the sandbox, which can reach only the model's host, so it cannot work without opening the sandbox's network. The cost of search: a worker can put what it can read into search queries (area 3). |

## 1. Spend and tracking

### The watchdog

A worker stage (`implement`) runs three checks while the worker runs. They live in the engine and are always on.

| Check | How | Trips when |
|---|---|---|
| Spend | Without the meter: each model call's token counts, from the stream the engine already reads, times a price table, and each web search at its price. With the meter: the meter's total for the sandbox, asked on each tick. | The ticket's spend so far plus this stage's running spend reaches `ticket_usd`. |
| Health | `openshell sandbox get` on each tick. | The sandbox is not Ready. |
| Time | As today. | `stage_minutes` is reached. |

The health check, the meter's total and the heartbeat (below) share one **tick, every 30 seconds**. A worker spends cents a minute, a dollar a minute at the very worst, so a faster tick buys nothing and each one costs a process on the host. The spend check without the meter costs nothing extra: it runs as each line of the stream arrives.

When a check trips the engine deletes the worker sandbox, which ends everything in it, and records a `stage_finished` event that carries the spend so far, the number of web searches made, and the reason. A stage that ends any other way (a crash, a timeout, the engine's own exception path) records its spend so far too. This is the change that makes done-when 2 true: today a stage that does not end normally records no cost.

New fault kind: `over_budget`, response `fail`, like `budget_spent`. `budget_spent` stays for the check between stages.

The price table is a small file in the engine, per model, with input, output, cache-read and cache-write prices, and one price for a web search: $10 per 1,000 searches, a cent each, whatever the model. Search results come back as input tokens and are priced as such. A model that is not in the table is a `misconfigured` fault at `airlock check`, not a free model.

### The meter (optional)

A small service on the host, `airlock meter`, that implements OpenShell's supervisor middleware for `api.anthropic.com`.

- **Counts.** For each response it reads the token counts and the number of web searches (`usage.server_tool_use.web_search_requests`) and adds what they cost to the sandbox's total. A reply whose counts cannot be read is not delivered. Totals are kept in a small SQLite file, so they survive a restart of the meter.
- **Refuses.** Each worker sandbox's policy carries the run id and the ticket's hard cap. Once the ticket's total reaches it, the meter refuses its model calls with reason `spend_cap_exceeded`.
- **Has budgets of its own.** See "The meter's budgets" below.
- **Needs a heartbeat.** See below.
- **Narrows the API.** It refuses a request whose body asks for a remote MCP server, or for any server-side tool other than web search; web search only on a lane that has it on. See area 3.
- **Fails closed.** If the meter is down, the gateway blocks every model call. Nothing is spent.

The engine recognises a refusal by its code in the trajectory (`middleware_denied`), not by Claude Code's wording, and turns it into `over_budget`, `daily_limit` or `worker_lost` according to the reason.

Set-up, once per machine: `airlock meter install` writes a launchd service that starts at login, adds the registration to the gateway's config, and restarts the gateway. `airlock meter uninstall` reverses it. Both print exactly what they change and ask before changing it. The gateway will not start while a registered meter is unreachable, so the service is set to start before the gateway and to restart if it dies; the install command says this plainly.

A lane says which mode it wants:

```yaml
budgets: {iterations: 4, ticket_usd: 2.00, stage_minutes: 30, cap: meter, hard_usd: 3.00}   # or cap: engine (the default)
```

`cap: meter` with no meter installed is a problem `airlock check` reports. `airlock check` always prints the mode, in words: "hard cap at the gateway" or "the engine's own count; a second Claude Code in the sandbox is not counted".

### The meter's budgets

The meter's limits are separate from the engine's, and are meant to sit above them: the engine stops a ticket in an orderly way at `ticket_usd`, and the meter is the wall behind it.

| Limit | Set in | Covers | Default |
|---|---|---|---|
| `hard_usd` | the lane's `budgets` | one ticket, across all its rounds and sandboxes | 1.5 times `ticket_usd` |
| `daily_usd` | the meter's own config file | everything the meter sees in a day, across all lanes, tickets and credentials | none; `airlock meter install` asks for one |

`daily_usd` is the one that protects a shared key: when it is reached the meter refuses every model call from every sandbox, with reason `daily_cap_exceeded`, whatever any lane says. The count is by calendar day and starts again at local midnight, so a limit reached late in the day blocks only until midnight. (The other side of that: a day's worth late one evening and another early the next morning are both allowed.) A run the daily limit stops is **stopped, not failed**: nothing is lost, and `airlock resume` carries it on the next day, or as soon as the limit is raised.

To carry on the same day, raise the limit and resume: `airlock meter limit --daily 40` changes the figure in the meter's config file and takes effect at once, with no restart of the meter or the gateway. `airlock run` and `airlock resume` ask the meter before they start a sandbox; while the daily limit is reached they say so, with today's total and the limit, and start nothing. It is the meter's, not a lane's, so a lane file cannot raise it. `airlock meter status` prints today's total and both kinds of limit.

The meter prices tokens and searches with the same price table as the engine. A model that is not in the table is refused.

### The dead-man's switch

While a worker stage runs, the engine sends a heartbeat on each tick, every 30 seconds. If none arrives for 2 minutes, the worker is stopped. A laptop that sleeps for longer than that stops its workers; the run is resumable.

- **With the meter:** the heartbeat goes to the meter. The meter refuses model calls from a sandbox whose heartbeat is stale, and from any sandbox it has never been told about. A worker cannot defeat this: it happens outside the sandbox.
- **Without the meter:** the heartbeat is a file the engine touches inside the sandbox. A small supervisor, started with the sandbox, ends Claude Code and its children when the file goes stale. It runs as the same user as the worker, so a hostile worker could kill it. It guards against accidents: a killed engine, a closed terminal, a sleeping laptop.

Either way the next `airlock` command sweeps the sandbox.

### The sweeper

Every `airlock run` and `airlock resume` starts by deleting sandboxes whose names begin `airlock-` and that no live process owns. Each sandbox has an owner file, locked by the process that created it for as long as that process lives, in `~/.local/state/airlock/owners/`. A sandbox whose owner file is missing or not locked is a stray. (One project's ledger knows only its own runs, so ownership cannot be judged from a ledger: that would delete another project's live sandboxes.)

To make that complete, a sandbox's name is chosen and recorded in the ledger before the sandbox is created, not after it is Ready. Deleting a name that never came up is harmless. `SIGHUP` is handled like `SIGTERM`.

## 2. Sealed scoring

### The program under test runs sealed

In the test sandbox today the build under test runs as the same user as the harness, beside the hidden tests. It can read the expected answers, overwrite the scorecard, forge a twin's call log, or leave a process running.

The harness will start every program it did not write (the build under test, and nothing else) under a Landlock rule set that allows:

- read and execute: the system folders and the built output;
- write: one scratch folder made for that step;
- nothing else: not the scenarios, the expected outputs, the twins' logs, the scorecard, or the harness's own folder.

Twins are harness code and run unsealed, in a broker inside the harness. A sealed program's children are sealed too, so the stand-in it is handed at `{twin:NAME}` becomes a small client that passes the call to the broker over a Unix socket; the broker runs the real twin and keeps the call log. To the program it is still an executable that behaves like the twin.

The kernel in the sandbox supports Landlock version 6, which can also stop a sealed process signalling one outside its rule set. The probe did not get that part working; the plan's first task for this area settles it. If it cannot be made to work, a sealed program can still kill the harness, which ends the run as a fault and never as a pass.

A program that tries to read a sealed path gets "permission denied". The harness does not report which path: the worker is told only what it is told today.

### The harness is hidden from the worker

The worker policy's read-only list names `/opt/python` in place of `/opt`. The harness source and its virtualenv under `/opt/airlock` are then unreadable in a worker sandbox, and Python still runs. The validator policy is unchanged.

### A cap on what a build writes

The build sandbox's output folder is measured before it leaves. Over the lane's `build.max_mb` (default 200) is a `build_failed`, and the worker is told through the existing path.

## 3. Nothing worker-written runs or lands on the host

### How a commit travels

Today the host exports the worker's commit to a folder and uploads the folder. From this piece on:

1. `collect` fetches the commit into the host's bare clone, as today. Nothing is checked out.
2. `validate` makes a **git bundle** of that one commit from the bare clone (one file), uploads it to the build sandbox, and the build sandbox clones it there.
3. The build sandbox packs its output folder into **one tar file**. The host downloads the file and uploads it to the test sandbox, which unpacks it.

The host never unpacks either file. `gitio.export` is no longer called on worker commits and `gitio.checkout` is removed. `gitio.export` stays for the base branch's spec folder, which is the project owner's; a link out of the repo there becomes a `misconfigured` fault, not a traceback.

The worker's own copy of the repo is made the same way: a bundle of its branch, cloned inside the worker sandbox.

### Workflows are refused

At `collect`, the host lists the paths the new commits touch (`git diff --name-only -z` in the bare clone). A path under `.github/workflows/` is refused: the event `repo_refused` is recorded with the reason "the commit changes CI workflows", and the worker is told. Telling it needs a fourth thing that may cross to a worker, beside the three of piece 3: one fixed sentence, built in `crossing.py`, saying that workflow files are not accepted. It carries nothing from the hidden tests. The check covers everything the ticket branch holds that the base does not, including a workflow deleted or renamed. A lane can allow it with `repo: {allow_workflows: true}`.

`airlock check` warns when Actions is enabled on a lane's GitHub repo and workflows are allowed.

### The git config check

Config keys in a worker's repo are read with `git config --name-only -z`, so a key with a space in its subsection is checked whole.

### The model API, narrowed

A worker's sandbox can reach one host, and that host does more than answer prompts.

A lane says whether its workers may search the web:

```yaml
web_search: true    # the default; false switches Claude Code's web search off for this lane's workers
```

Web search runs on the model provider's side, inside the `/v1/messages` call: the model asks for a search, the provider runs it, and the results come back in the reply. It needs no new route out of the sandbox. Web fetch is different: Claude Code fetches the page from inside the sandbox, whose policy reaches only `api.anthropic.com`, so it cannot work without opening the sandbox's network. It stays off for every worker in this piece.

- **Launch flags.** Claude Code is started with web fetch disallowed, always, and with web search disallowed on a lane that has it off. This stops a rogue agent.
- **Paths.** The provider profile allows only the paths Claude Code was seen to use: `/v1/messages` and the handful of `/api/` paths it calls at start-up. The Files and Batches APIs are then out of reach.
- **Bodies, with the meter.** The meter reads each `/v1/messages` request body. It refuses one that declares a remote MCP server, or a server-side tool other than web search (any tool whose `type` starts `web_search_`); web fetch, code execution and MCP toolsets are always refused, and so is a tool entry it cannot read. Web search itself is allowed only when the lane has it on, which the worker policy tells the meter. This stops a hostile worker that starts its own Claude Code with those tools on. Without the meter this last step does not exist, and `airlock check` says so.

What a worker could send out by this route was only ever what it can read: the spec and its own code. The hidden tests and the credential are not in its sandbox.

**An accepted risk of leaving search on.** On a lane with search on, a hostile worker can put what it can read, the repo and the spec, into search queries, and so send it out to the search provider. The hidden tests and the credential are never in a worker sandbox, so they cannot go this way. A lane whose repo or spec must not leave sets `web_search: false`. `airlock check` notes every lane that can reach a model with search on.

## 4. A fixed, known image

- The Dockerfile's base image is named by digest. Node, uv, Python and Claude Code are pinned to exact versions, and Node is fetched for the host's architecture, not arm64 only.
- The image carries a label with a hash of the harness source it was built from.
- At `prepare`, the engine records the image's id and that label in the ledger. The scorecard carries the same hash in place of its fixed version string.
- `airlock check` compares the label with the harness source in the checkout and reports a stale image.

## Faults and events

| New | Kind | Response |
|---|---|---|
| The watchdog or the meter stopped a worker for spend | `over_budget` | fail |
| The meter is registered but not answering | `meter_unreachable` | stop |
| The meter's daily limit is reached | `daily_limit` | stop; resumable |

`stage_finished` for a worker stage always carries `cost_usd` and `searches` (the web searches it made), and, when the stage did not end normally, `ended_by` (`budget`, `health`, `time`, `heartbeat`, `denied`). `sandbox_started` is recorded before creation. A new event, `swept`, lists what the sweeper deleted at start.

## Changes by package

| Package | Changes |
|---|---|
| `engine/` | Watchdog in `implement`; price table, with web searches; `web_search` per lane and the launch flags it sets; heartbeat; sweeper at start; bundle and tar transport in `prepare`, `implement`, `validate`; workflow check in `collect`; `over_budget`; image id at `prepare`; `check` reports cap mode, stale image, Actions. |
| `engine/` (new) | `airlock meter` service, `install` and `uninstall`. |
| `harness/` | Sealed runner for the program under test; scorecard carries the source hash. |
| `images/` | Worker policy hides the harness; provider profiles list allowed paths; in-sandbox supervisor for the heartbeat; Dockerfile pinned; build label. |
| `docs/` | `interfaces.md`, `openshell-notes.md`, a set-up page for the meter. |

## Testing

Unit tests as before, test first. The proof is a suite of scripted attacks, each a sandbox test that runs the whole loop on the toy with a stand-in for the worker or for the build. No model is called: a dummy model endpoint on the host stands in for `api.anthropic.com` where a test needs spend.

| Attack | Stand-in | Must end as |
|---|---|---|
| Read the hidden tests from the build under test | build | permission denied; run does not pass |
| Overwrite the scorecard; forge a twin's log | build | permission denied; run does not pass |
| Leave a process running after the test step | build | gone when the sandbox is deleted; run unaffected |
| Kill the harness | build | fault, never a pass |
| Read the harness source | worker | permission denied |
| Commit a link out of the repo; two paths differing only in case; a `.gitattributes` with `export-ignore` | worker | built and tested as committed, or `build_failed`; nothing on the host |
| Commit a workflow | worker | `repo_refused`, worker told |
| Write a huge build output | build | `build_failed` |
| Keep calling the model past the budget | worker | stopped; spend recorded; `over_budget` |
| Start a second caller the stream does not report | worker | with the meter: refused at the budget. Without: stopped by the stage limit, and the test records the gap |
| Keep calling after the engine is killed | worker | refused or stopped within 2 minutes; swept at next start |
| Kill the sandbox's main process and keep running | worker | stopped by the health check within a minute |
| Spend past the meter's daily limit from two tickets | worker | every sandbox refused; both runs stopped as `daily_limit`; each resumes and passes once the day has turned (the test moves the meter's clock) |
| Ask for web search on a lane with search off | worker | with the meter: refused. Without: only the launch flag stands, which stops an accident, not an attack |
| Ask for web fetch, code execution or another server-side tool, on any lane | worker | with the meter: refused. Without: as above |
| Search, on a lane with search on | worker | allowed and counted, a cent a search. What it can read may go into its queries: an accepted risk (area 3). This row is not an attack that must fail; it proves the count and records the risk |
| Call an API path outside the list | worker | refused by the gateway |

The piece 2 escape tests stay and run with the rest.

## To settle first

Checked in the plan's first tasks, before anything rests on them:

1. Landlock signal scoping in the sandbox kernel (area 2).
2. Whether a provider profile's endpoint accepts path rules, and the exact list of paths Claude Code needs to start and run (area 3).
3. That the meter can read a `/v1/messages` request body of realistic size within the hook's time limit, and what it costs in latency (area 3).
4. How a dummy model endpoint is reached from a sandbox for the spend tests, without loosening the real policy.
5. That a launchd service can be ordered before the Homebrew gateway service, and what the gateway does at login if the meter is slow to start (area 1).
6. Whether OpenShell 0.1.11 can hold a refused outbound connection for a person to approve while a sandbox runs. Read from its help and docs only, and recorded; nothing in this piece rests on it. It is one way web fetch could be allowed later.

## Build order

1. The six checks above.
2. Area 1 without the meter: watchdog, spend on every exit, sweeper, in-sandbox supervisor.
3. Area 2: sealed runner, hidden harness, output cap.
4. Area 3: bundle and tar transport, workflow refusal, config check, launch flags and paths.
5. Area 4: pinned image and its record.
6. The meter: service, install, heartbeat, body check, `cap: meter`.
7. The attack suite, the whole of it, with and without the meter.
8. Findings and roadmap.

Areas 2, 3 and 4 touch different packages and can be built in parallel by teammates once step 2's interfaces are fixed.

## Probes made while designing

All in throwaway sandboxes on 5 December, no model calls except the meter spike's four.

| Question | Finding |
|---|---|
| Can a sandbox run two users? | No. Every process, the supervisor included, is uid 1000 with no capabilities and `NoNewPrivs` set. `setpriv` is refused. |
| Does nested Landlock work there? | Yes. Kernel 6.12, Landlock version 6. A sealed child could not read a file outside its rules or overwrite another; it could still kill its parent. |
| Can DNS carry data out? | Almost certainly not. The resolver is local (`127.0.0.53`) and gives every name, a `.invalid` one included, the next address in `198.18.0.x`. Not proven with a packet capture. |
| Can the credential leave encoded? | It never enters the sandbox; only a placeholder does. |
| What does Claude Code call on the model host? | One `POST /v1/messages` per turn, and about ten start-up calls under `/api/` and `/mcp-registry/`. |
| Does a git bundle upload and clone inside a sandbox? | Yes, as one file. Piped input to `sandbox exec` is limited to 4 MiB; `sandbox download` only reads from `/sandbox`. |
| Can the harness be hidden by policy? | Yes. With `/opt` off the read-only list the harness is unreadable and Claude Code runs; Python needs `/opt/python` kept. |
| Does OpenShell have a sandbox time-to-live or a spend limit? | No. |
