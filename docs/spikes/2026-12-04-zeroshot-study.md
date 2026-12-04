# zeroshot study

4 December 2026. A read of zeroshot (the-open-engine/zeroshot, MIT, commit `2e297ec`) to find ideas worth borrowing for the airlock engine, which is built from scratch. The report below was written by a subagent that read the docs and parts of the source; its claims have not been checked line by line against the code. Paths are inside the zeroshot repo.


Everything below comes from reading files, and nothing was executed. The paths are under `zeroshot-src/zeroshot/`. In this clone the Rust source is in `zeroshot/src/`, with the protocol crates in `crates/`. Spots where I read only the docs and not the code are marked "(docs only)".

### 1. Graph model

**Declaration.** A graph is one JSON document (`GraphSpec`) with `profile`, `initialInput`, `policy` and `root`. Every node has a `kind`:
- executable leaves: `step` (worker) and `verifier` (worker plus named enum signals)
- structure: `seq`, `choice`, `par` (join `all`/`any`/`quorum`/`first`), `loop`, `map`
- terminals: `succeed` and `fail`

Waiting and asking a person are verifiers with host-run workers, not separate kinds. (`docs/reference/cluster/graph.md`, `docs/concepts/graphs.md`)

**Conditions.** Routing conditions use a separate guard AST (`in`, `all`, `any`, `not`, `k_of_n`, `k_of_map`). It can only read signals, errors or group controls. `graph.md` says that JavaScript, JSONPath, regexes, commands, endpoints, env vars and credentials "are not fields in this AST". Node payloads reject unknown fields, so these can't be smuggled in. Types are a closed algebra with no unions or arbitrary JSON Schema.

**Validation before the run.**
- `ProductionGraphVerifier` (`crates/openengine-cluster-server/src/graph_verifier/`) checks reachability, choice exhaustiveness, loop-exit satisfiability, typed data flow and write conflicts.
- It also checks hard ceilings: 4,096 nodes, depth 64, 100 attempts per node, 65,536 executable visits and 65,536 loop-body entries.
- It outputs a compiled IR with a SHA-256 graph identity.
- `zeroshot run --validate-only` checks the graph, runtime plan and input without starting anything.

**Enforcement.** `docs/concepts/execution.md` says: "Agents cannot add steps or increase retry limits." An agent only returns a typed value. The engine validates it, updates state through the graph's bindings, and evaluates guards. Graphs cannot represent commands, paths or credentials at all (`graph.md` "Stable references and policies").

**Loops.** They are do-while: `until` is checked after each pass, with a mandatory `maxIterations`. The loop reports `converged` or `exhausted`, and a `choice` turns that into a terminal. From `docs/guides/review-loop.md`:

```json
"until": { "kind": "all", "guards": [
  { "kind": "in", "value": { "name": "acceptance", "source": "signal", "field": "verdict" }, "labels": ["accepted"] },
  { "kind": "in", "value": { "name": "code", "source": "signal", "field": "verdict" }, "labels": ["accepted"] } ] },
"maxIterations": 4
...
"otherwise": { "kind": "fail", "name": "review_attempts_exhausted", "reason": "review_attempts_exhausted" }
```

The built-in `software-change` loop uses `CHANGE_ITERATIONS = 10` (`zeroshot/src/native_v2_templates.rs:41`).

### 2. Node contract

**Input.** Each leaf declares `input`/`output` types plus `inputBindings` (state path to input path) and `writeBindings` (node output, signal or diagnostic to state path).

**Output.** An agent's final answer is validated against a `NodeResponseContract` (`zeroshot/src/native_v2_runner/response.rs`):
- worker: `output`
- verifier: `output`, `signals` (finite enums) and `diagnostic`

The answer comes back either as a JSON message or through a provider-supplied `StructuredOutput` tool, depending on the adapter. A bad answer gets up to `MAX_OUTPUT_CORRECTIONS = 2` correction turns, then fails as `malformed`. A `filepath`-typed field is checked to exist inside the workspace.

**Agent step versus deterministic step.** A script binding (`docs/reference/runtime-plan.md` "script", local only) is a command array with no shell. It gets one JSON value on stdin and must exit 0 with exactly one JSON value on stdout.
- For a verifier, stdout is `{"output":..., "signals":{...}, "diagnostic":{...}}`.
- A non-zero exit is `crash`; bad or oversized JSON is `malformed`.
- Scripts record zero tokens and inherit almost no environment.

Verifier signals and script signals route through the same guards. That is the pattern airlock's validator and gate can copy.

### 3. Fresh context

This is set per node by `sessionScope`. `execution` (the default) opens a fresh provider session per execution and closes it. `node_instance` reuses one conversation across loop visits (`docs/reference/runtime-plan.md` "agent").

In their own review-loop example, the worker is `node_instance`, so it continues its conversation. The reviewers are `execution`, so they start fresh each pass. The guide says: "The graph state still carries the feedback explicitly either way."

So "fresh workers on repair" is not their default shape. Airlock's fresh-worker-per-repair is a deliberate departure from theirs.

What a repair pass is told is only the graph state fields bound into its input. In `software-change` these are `task`, `acceptanceFeedback`, `codeFeedback`, `deliveryFeedback` and `reviewContext`. The feedback fields hold each verifier's `diagnostic.message` from the latest pass, and each is overwritten by the next. No attempt history is carried, other than the worker's own conversation if `node_instance` is on. I did not find where the prompt text is assembled.

### 4. Ledger / event store

**Schema.** `zeroshot/src/v2_run_ledger/sqlite.rs:19-40`:

```sql
CREATE TABLE v2_runs (run_id TEXT PRIMARY KEY, submission_key TEXT UNIQUE NOT NULL,
  submission_digest TEXT NOT NULL, cursor INTEGER NOT NULL, stored_json TEXT NOT NULL) STRICT;
CREATE TABLE v2_run_events (run_id TEXT NOT NULL, sequence INTEGER NOT NULL,
  event_json TEXT NOT NULL, recorded_at_ms INTEGER, PRIMARY KEY (run_id, sequence), ...) STRICT;
```

**Behavior.**
- It is append-only, per run. The `RunLedger` trait appends "a non-empty batch in its supplied order" atomically.
- A cursor is `v2:<sequence>`.
- The `submission_key` is unique, which makes run submission idempotent. A repeat returns the existing run.
- Events are JSON, capped at 1 MiB each, with a 2 MiB cap on the admitted run.
- The header comment says: "Aggressively lean... Fencing, proofs, hash chains, and controller takeover do not belong here."

**`RunEvent` kinds** (`v2_run_ledger.rs:368`): `RunStarted`, `NodeStarted{reference, occurrence, attempt, input}`, `NodeCompleted`, `ExecutionVoided`, `SafeLog` (redacted, bounded to 16 KiB), `TokenUsageObserved`, `PrimaryGraphCompleted`, `SuspendRequested`, `Suspended`, `ForceStopRequested`, `Terminal`, and `Vector` (steers and answers). Several more handle waits, requests, delivery state and imported prior work.

**State rebuild.** Status is a projection folded from events by `apply_event`. A reducer (`full_v1_reducer/`) decides what runs next from "durable history".

**Resume.** The model is checkpoint-and-restart, not step replay (`native_v2_checkpoints.rs` header):
- Checkpoints exist only at settled boundaries "with no live executions". They are a settled ledger prefix plus a workspace snapshot.
- Resume picks the newest entry checkpoint. Its selected node "can run again, even if that node completed before the failure."
- So the unit of idempotency is the node boundary. An in-flight node is simply re-run from the last settled boundary, not repaired. External effects are the graph's concern: "This controls file snapshots, not external side effects".
- A controller that dies without a terminal record is later reported as `runtime_lost`, and only explicit `resume` or `force-stop` confirm and record it.

I did not trace the reducer line by line, so how it voids a leftover `NodeStarted` on resume is inferred from the docs.

### 5. Budgets and stop rules

- **Attempt caps:** per-node `attempts`, loop `maxIterations`, and a global 65,536 visits. The built-in agent verifier gets `MAX_AGENT_VERIFIER_ATTEMPTS = 2`; built-in steps get 1.
- **Time:** an optional per-node `timeoutMs`. "Built-in graphs omit deadlines for every node". Ask-a-person deadlines default to 7 days, with a 30-day maximum.
- **Money:** I found no spend cap anywhere. Cost reporting is token counts only (`metadata.tokenUsage`: uncached input, output, cache read, cache write, `complete` flag), summed across retries and corrections. There are no dollars.
- **Stuck detection:** I found none; I searched the docs for stuck, stall, heartbeat and idle.
- **When a cap is hit:** exhaustion is a graph-authored terminal, and the failure context lists `exhaustedLoops` (at most 5 entries). The run ends as `unhandled` with the node and error code, unless a guard somewhere reads that node's `error`.

### 6. Per-node runtime config

A `RuntimePlan` (`docs/reference/runtime-plan.md`) is a separate file from the graph, keyed by node name. It has run-level `harness`, `provider`, `size` and `workspaceCheckpoints`, plus `nodes`. Each agent binding carries:
- `lane` (a harness and provider pair; a "lane" is exactly that)
- `model` (opaque string)
- `effort` (`low` to `max`)
- `contextWindow` and `maxTokens`
- `sessionScope`
- `connections` (declared credential field names; values are never in the plan)
- `harnessConfig` (native `args` or `options`, for example `{"args":["--tools","Read,Grep,Glob"]}` for a read-only reviewer)

`harnessConfig` is passed through unvalidated. Reserved controls (model, credentials, prompt and response contract) are refused. The docs state it is not a filesystem boundary.

Cross-vendor review is just a different `lane` on the reviewers. `planning/plans/per-node-runtime-lanes-1193.md` gives the motivation: "Reviewers from the implementer's model family share its blind spots."

### 7. Failure taxonomy

There are two layers.

- **Worker errors** (closed set `timeout|crash|malformed|refusal`, `graph.md`). Guards can route on these, and each failing node gets its `attempts`.
  - Native credential rejection is `refusal/authentication_required`.
  - A rejected model is `refusal/model_unavailable`.
  - A confirmed Claude quota rejection (`rate_limit_info.status: rejected` plus a failed result) is a `refusal` that skips continuation and crash attempts. There is "no global abort, cooldown, waiting until reset, or automatic resumption".
  - Other transient throttling keeps ordinary retry behavior. A cut provider stream is `crash` with "continue-once" plus the node's attempts.
- **Engine faults** (`zeroshot/src/fault/taxonomy.rs`): 10 evidence classes, each with a fixed retry disposition and user action. Examples:
  - `Timeout`, `ProcessExited`, `Unavailable`: `RetryAfterBackoff`
  - `AuthenticationRequired`, `PermissionDenied`: `RetryAfterUserAction`
  - `IntegrityFailure`, `SessionLost`, `InvariantViolation`: `DoNotRetry`

A lost reused session fails the node with `session_lost`, with no silent replacement. A `force-stopped` node is a `refusal` with reason `stopped`.

### 8. Human in the loop

`builtin.request.ask@1` is a verifier that suspends only its branch. When every branch is blocked, the controller checkpoints and exits.
- The pending request is stored as a `RequestPrepared` event.
- A person runs `zeroshot inbox list` and `zeroshot answer RUN_ID --request-id ID --input answer.json`, where the file holds `signals` and `output`.
- The answer starts a successor run part on the retained workspace.
- A late answer takes the author's `timeout` route.
- Answers and steers are recorded as `Vector` ledger entries.
- `zeroshot suspend` and `zeroshot resume` pause and continue a run.

`docs/guides/ask-a-person.md` shows an "approve after each worker pass" graph. There is no separate approval record type; I found only vector entries.

### 9. Forge delivery

- **Who pushes.** Delivery is trusted host code (`git_delivery` binding, worker refs like `GIT_DELIVERY_PR_V2_WORKER_REF`), not an agent. The README rule is "Research agents never use Git". Agents "receive only the connection fields their own bindings declare."
- **Credentials.** The forge token (`GH_TOKEN`) goes only to the delivery node. Source credentials are separate from model connections.
- **Preflight and local mode.** There is a read-only forge check before any agent starts. Local `--push/--pr/--ship` need a clean checkout. `--worktree` uses a retained managed run branch.
- **Delivery flow.** Delivery waits on CI and required checks and "cannot override them". Human PR feedback is accepted only from users with write access, and the check is repeated on each inspection. PR creation and merge confirm by reading the forge, not by trusting the API acknowledgement.
- **Caller-owned gate.** `docs/concepts/delivery-validation.md` is the closest analogue to airlock's sealed validator. A caller executable receives `openengine.delivery-validation/v1` JSON on stdin (head revision and tree) at `publish`, `published`, `review` and `merge`. It returns exactly one verdict: `accepted`, `pending`, `repair` with a public-safe reason, or `refused`. It runs in a scratch clone of the exact head.
- **Isolation.** Local mode is not isolated. The docs say a reviewer's no-edit instruction "is not filesystem isolation". Hosted mode uses per-node UIDs and a Docker capsule.
- **No hidden tests.** I found no hidden-test or holdout concept.

### 10. Observability

- **CLI:** `list`, `status RUN`, `watch RUN [--after CURSOR]`, `logs RUN`, `attach RUN EXEC`, `checkpoints`, `vectors`, `inbox`, `answer`, `steer`, `suspend`, `resume [--restart | --from-checkpoint]`, `force-stop` and `export-workspace`.
- **Failure and exit behavior:**
  - Inspection never takes ownership of a run.
  - Failure context separates `primary` cause, recent `recorded` errors and `verifiers` results.
  - Cursors give resumable streams.
  - Logs are redacted and size-bounded.
- **UI:** a browser UI replays the ledger.
- **Manual retry:** the protocol defines `retry` (`docs/reference/cluster/lifecycle.md`). It is a same-run intent record with generation and idempotency-key checks, and "no automatic or background code path in this protocol ever calls it." The user-facing equivalent is `resume`.

### 11. Things a small build would regret not knowing

- **Run phases and terminal results.** `PrimaryGraphCompleted` is latched before post-run work. `status.graphResult` stays distinct from the final `terminalResult`, so cleanup can't rewrite the graph's verdict.
- **Process cleanup.** The docs say plainly that it differs by OS: macOS cleanup is by process group, and "descendants that detach can outlive the command there". A sandbox-per-run design avoids this.
- **Run-boundary rules.** Run IDs are never reused, operation keys make a lost reply safe to retry, and checkpoint history is rewound, not mutated.
- **Deliberate removal.** The v8 rewrite deleted the entire former Node product, compatibility aliases and migration. The changelog is a single v8.0.0 entry (the clone is shallow, so no history).
- **No model catalog.** `CLAUDE.md` says "Treat provider/model identifiers as opaque. Do not maintain model catalogs or infer harnesses."
- **Harness failure signals differ widely.** The table in `graph.md` shows Codex exposing no machine-readable auth or quota class, while Claude does. Classify infrastructure failures from structured signals, not message text.

## Worth borrowing, ranked

1. **Verdict vocabulary and caller-owned gate contract.** The `accepted | pending | repair(reason) | refused` verdicts and the requirement that the reason be public-safe map directly onto airlock's cut-down scorecard. Minimal version: validator output is a small JSON of `{id: met|not_met}` plus an optional safe reason, and nothing else crosses the boundary.
2. **Node boundary as the only resume point.** Append-only `events(run_id, seq, json)` plus a projection, with resume restarting the last unsettled node. Minimal version: a `node_started` row and a `node_completed` row, with anything started but not completed re-run on resume. Wrap each node's side effects (push, PR) in reconciliation via forge state.
3. **Two failure layers.** Keep worker outcomes (`timeout|crash|malformed|refusal`) separate from infrastructure faults, each with a fixed retry disposition and a "needs user action" flag. Minimal version: two enums and a lookup table, with "auth or model rejected" and "quota exhausted" never auto-retried.
4. **Structured output with at most two corrections, then fail as `malformed`.** Minimal version: validate the worker's final result against a schema and re-prompt twice.
5. **Per-node `sessionScope` as data.** It lets you choose fresh or continued context per node without code changes. Airlock probably wants `execution` for everything.
6. **Delivery as trusted host code and credentials declared per node.** The agent never holds the forge token. Minimal version: the host pushes from a fetched commit, as you already plan.
7. **Token usage with a `complete` flag.** It is honest about unreported usage. Minimal version: sum tokens per attempt, and compute money from a price table you own.
8. **Submission key idempotency, `--validate-only`, `status` as a projection with a "controller lost" flag, and `suspend`/`resume`.**
9. **Failure context.** Keep the primary cause apart from recorded errors and verifier results, and bound and redact the logs.

## Not worth borrowing

- The full typed graph algebra: `par`, `map`, `quorum`, the subtype rules, and the verifier's bounded-search proofs. A fixed worker, validator, gate and repair loop needs only a validated config.
- Cloud or multi-tenant features: WebSocket data plane and identity, hosted recovery v2, Platform, targets, capsules, Kubernetes and stacks.
- The UI, ACP, the Python SDK, plugins and the multi-harness registry (seven harnesses, per-harness native configuration).
- Active Memory (postmortem specialists, lesson stores), peer networks, steering, `decision` bindings, and the file-workflow, wait and ask-a-person machinery, unless airlock later adds human approval.
- Restic-backed workspace checkpoints. A git commit per attempt plus the ledger covers airlock's need.
- Their wire format as a model. It is a protocol for third-party hosts, and its verbosity (state types repeated on every node) shows the cost of generality.

## Gaps and inferences

- No spend or time-budget enforcement and no stuck detection were found, so airlock must design these itself.
- I did not read the reducer or runner internals. Behavior for a node in flight at crash, and how repair prompts are assembled from state, is taken from docs and type signatures.
- `AGENTS.md` is about 2,900 lines of runtime invariants. I read only its headings, the first ~130 lines and the critical-rules section.
- The clone is shallow, so there is no history for "mistakes corrected". The planning docs contain only the lanes plan I read.
- Sandbox isolation for hosted runs is described in docs only.
