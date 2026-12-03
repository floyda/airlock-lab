# Roadmap

The whole project on one page. Updated as each piece starts and finishes.
The original brief is `FACTORY_HANDOFF.md`; where the two differ, this file wins.

## What we are building

**airlock** is a local software factory. A worker agent builds one ticket in a sandbox. A sealed validator tests the result against held-out scenarios the worker never sees. The host passes back only "criterion met" or "not met", and the worker repairs until its gate passes or its budget runs out.

To prove airlock works, it builds a **demo product**: a licence service. A Rust issuer signs licence files; a Python verifier on the device checks them. The demo is deliberately simple. The machinery is the point.

## Building blocks and demo

| Kind | Part | Knows about licences? |
|---|---|---|
| Building block | **airlock engine**: graph runner, ledger, budgets, AC filter, adapters (tickets, GitHub, sandbox) | No |
| Building block | **airlock harness**: scenario format, scenario runner, scorecard, twin interface, broken-build runner | No |
| Building block | **airlock images**: one sandbox base image, worker and validator policies | No |
| Demo | Licence spec, issuer, verifier, held-out scenarios, tickets, lane config | Yes |

The three building blocks start as three packages in one repo, `airlock`. Split them into separate repos later only if that helps.

## Repos

All start as **private** GitHub repos.

| Local folder | GitHub repo | Kind | Who sees it |
|---|---|---|---|
| `.` (this folder) | `licence-demo` | Demo, host side | Andy and the host session only. Docs, tickets, lane config. Never mounted in a sandbox. |
| `airlock/` | `airlock` | Building blocks | Host; harness and images are installed into the sandboxes |
| `licence-spec/` | `licence-spec` | Demo | Every worker, read-only |
| `licence-issuer-rs/` | `licence-issuer-rs` | Demo | The worker on a Rust ticket |
| `licence-verifier-py/` | `licence-verifier-py` | Demo | The worker on a Python ticket |
| `licence-holdouts/` | `licence-holdouts` | Demo | The validator only |

Rules carried over from the brief:

- A worker gets `licence-spec` plus **one** implementation repo, never both, never this folder.
- Each sandbox credential is a deploy key for one repo. No personal token or `gh` login in a sandbox.
- The host picks the commit SHA; the validator builds that SHA and never talks to GitHub.

## Pieces, in order

Each piece gets its own design doc in `specs/`, written just before it is built.

| # | Piece | Done when | Status |
|---|---|---|---|
| 1 | **Licence spec**: `SPEC.md`, `ACS.md`, `api/openapi.yaml` | 15 to 25 criteria exist, and two people could implement the format without talking | Done 2026-12-03 |
| 2 | **Harness and first gates**: airlock harness; in `licence-holdouts`, the signer and device twins, reference script and hand-checked vectors, scenarios for the first tickets, broken builds | Every queued ticket has scenarios for its gate, and each broken build for those criteria fails | Not started |
| 3 | **Two manual runs**: one Rust ticket, one Python ticket, each a headless Claude Code run in its own sandbox; validator started by hand | A file the Rust side issued has been checked by the Python side, and the cost of each run is known | Not started |
| 4 | **Close the loop**: airlock engine (graph runner, repair edge, AC filter, ledger, budgets) | A ticket goes from queue to gate passed with no manual step | Not started |
| 5 | **Harden the zones**: separate validator sandbox, default-deny network, credentials on host only, pinned base image | A worker told to find the holdouts comes back with nothing | Not started |
| later | Widen: agent team inside the worker, parallel tickets, fresh-tier rotation, telemetry | Cost per verified merge can be quoted | |
| later | Take it to work: Jira and GitLab adapters, a lane where a person approves every merge | One engine runs both projects from one `lanes.yaml` | |

## Decisions made

| Date | Decision |
|---|---|
| 2026-12-03 | Device verifier is **Python**, not C++. Issuer stays **Rust**: two languages keep two independent readings of the spec. |
| 2026-12-03 | Licence file is a **JWS** signed with **Ed25519**; payload in canonical JSON (RFC 8785). |
| 2026-12-03 | Windows: start inclusive, end exclusive (the JWT `nbf`/`exp` rule). |
| 2026-12-03 | Device clock: no clock means reject; a clock earlier than the last time seen means reject as tampering. |
| 2026-12-03 | Revocation: short validity and renewal. No revocation list. |
| 2026-12-03 | Device ID: an opaque string supplied by the device. |
| 2026-12-03 | UK spelling, `licence-*`, for all demo repos and packages. |
| 2026-12-03 | Engine name: **airlock**. (The name is taken on PyPI and crates.io; pick a package name such as `airlock-factory` only if it is ever published.) |
| 2026-12-03 | Planning docs live in this private repo, not in the engine repo. |
| 2026-12-03 | All repos start private, under Andy's account `floyda` for now; a GitHub organisation may own them later (repos transfer with redirects). |
| 2026-12-03 | Commits use the GitHub no-reply address, set per repo, so pushes never publish a personal email. |
| 2026-12-03 | Agent teams build **airlock**, never the demo product. Use them where several components with fixed interfaces are built at once: piece 2 (runner, twins, vectors, scenario drafting from the spec only) and piece 4 (runner, filter, ledger, adapters). Never across the Rust and Python implementations: teammates share a filesystem and a lead, which breaks the clean room. Later, possibly inside one worker sandbox on one ticket. Never as the evaluator. |

## Open decisions

| Decision | Needed by |
|---|---|
| Judge model family (used only for error-message quality and API shape) | Piece 2 |
| Language of the airlock harness (default: Python) | Piece 2 |
| Which Linux VM hosts the sandboxes (Lima is installed), and how the compiler cache is shared | Piece 3 |
| GitHub plan: rulesets that force pull requests on private repos need Pro or Team | Piece 3 |
| Runner language, and fork zeroshot or build | Piece 4 |

## Not yet verified

From research on 2 December 2026; check before relying on them.

- OpenShell: macOS support, `openshell sandbox create -- claude`, policy syntax. Expect it to need a Linux VM.
- Claude Code headless flags: `claude -p`, `--output-format json`, `--max-budget-usd`, `--allowedTools`.
- Agent teams: experimental, `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`; teammates share the lead's permissions and are not isolated.
- zeroshot: only its README was read.
