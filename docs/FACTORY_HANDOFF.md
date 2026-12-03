# Local software factory: handoff brief

> **Status (3 Dec 2026):** original brief, kept for history. `docs/ROADMAP.md` is the current overview. Changed since this was written:
> - The device verifier is **Python**, not C++ (`licence-verifier-py`).
> - The file format is **JWS with Ed25519**, payload in canonical JSON (RFC 8785), not a custom TLV.
> - The engine is named **airlock** and lives in `airlock/` (was `factory/`). This file lives in the private planning repo (parent folder).
> - All repos start as **private** GitHub repos.

Written 3 December 2026 from a design conversation. This file is the full context for a new Claude Code session on Andy's Mac. Read all of it before doing anything.

## Your role in this session

You are helping Andy **build the factory**. You are the trusted, interactive, host-side session. You are not a factory worker. Andy reviews and approves what you do.

- Keep this file in the `factory/` repo only. Never copy it into the implementation repos that workers see.
- Do not write product code (the Rust issuer or the C++ verifier) by hand. The factory's workers write that. You build the engine, the spec, and the held-out set.
- Start at **Phase 0** below. Do not skip ahead to orchestration.

## The goal

A local software factory on a Mac that turns tickets into working software, where correctness is judged by tests the builder never sees.

- It is a **dummy project in a personal repo**. Later Andy adapts the engine for his company (Jira, GitLab, Confluence).
- Clean room: invent the licence format from scratch. No company specs, names, or keys in this repo.

## The core idea

1. A **worker** agent builds one ticket inside a sandbox.
2. A sealed **validator** tests the result against **held-out scenarios** the worker cannot read.
3. The **host** filters the result. The worker receives only the acceptance criterion number and "met" or "not met". It never sees the scenario, the inputs, or the expected output.
4. The worker repairs and tries again until its gate passes or the budget runs out.

If a worker cannot fix "AC-07 not met" from the wording of AC-07, the criterion is too vague. That is a spec bug and goes to Andy.

## Three trust zones

| Zone | Trust | Holds | Does not hold |
|---|---|---|---|
| Host | Trusted | Graph runner, ledger, budgets, GitHub tokens, lane policy, AC filter | — |
| Worker sandbox | Untrusted | Spec, ACs, one implementation repo, one-repo deploy key | Holdouts, any other credential |
| Validator sandbox | Sealed | Holdout scenarios, vectors, twins, read-only checkout | Git credentials, route to GitHub, route to the worker |

Rules:

- The two sandboxes have no route to each other.
- The host is mostly deterministic code. LLM calls on the host are plain API calls with no shell tools.
- Both sandboxes are built from one OpenShell base image with different policies.
- An agent team may run inside the worker sandbox. The evaluator is never a teammate.

## How code moves

1. Worker pushes a branch to GitHub using a **write deploy key for one repo**.
2. Host records the commit SHA, fetches it, and hands the validator a read-only checkout.
3. Validator builds from source and runs the scenarios. It never talks to GitHub.
4. Validator returns a raw scorecard to the host only.
5. Host AC filter maps each failure to its criterion and drops the rest. Worker gets verdicts.
6. When the gate passes, the host opens the pull request with its own token. Andy approves the merge.

Rules:

- Never put a personal access token or a `gh` login in a sandbox. Either can read the holdouts repo.
- Protect `main` with a ruleset that requires a pull request. Note: rulesets on private repos need a paid GitHub plan. Check which plan the repos are on.
- The host picks the SHA. The validator is pinned to that SHA, never to a branch name.
- Build steps run worker-written code (Cargo build scripts, CMake). Build in a stage with no holdouts mounted. Run scenarios against the built artefacts in a second stage. Discard the validator sandbox after every run.

## The product the factory builds

Licences for hardware devices.

- A licence is bound to one device.
- A licence has a validity period.
- A licence contains entitlements (features). Each entitlement may have its own validity window, which must lie inside the licence window. An entitlement with no window inherits the licence window.
- A backend service issues signed licence files. A C++ app on the device validates them.

Two implementations, two languages, one spec, **no shared code**:

- **Rust issuer**: library crate `licence-core` (encode, issue rules, signing authority trait) plus a demo HTTP service `licence-signd`, deployable with Docker.
- **C++ verifier**: library `liblicence-verify` (parse, check signature, evaluate windows) plus a device demo app.

Signing:

- The Rust service is **handed a signing authority**. It never holds a private key. Interface: bytes in, signature and key ID out.
- At work the authority is a KMS or HSM. In the validator it is a twin with throwaway keys that records every byte it was asked to sign.
- Sign an exact byte string. The verifier checks the signature over the bytes it received before parsing them. Avoid any format that must be re-serialised to verify.
- No home-made crypto. Name a vetted library per language in the spec and make using it an acceptance criterion.
- Put a format version and a key ID in every file from the first release.

## Repositories

| Repo | Audience | Contents |
|---|---|---|
| `factory/` | Host | `runner/`, `filter/`, `adapters/intake`, `adapters/forge`, `adapters/sandbox`, `images/`, `lanes.yaml`, `telemetry/`, this file |
| `licence-spec/` | Read-only in every worker | `SPEC.md`, `ACS.md`, `api/openapi.yaml`, `vectors/` (a few public examples per criterion) |
| `licence-issuer-rs/` | Worker on Rust tickets | `crates/licence-core`, `crates/licence-signd`, `Dockerfile`, `tests/`, `CLAUDE.md` |
| `licence-verifier-cpp/` | Worker on C++ tickets | `include/`, `src/`, `demo/`, `third_party/`, `tests/`, `CLAUDE.md` |
| `licence-holdouts/` | Validator only | `scenarios/`, `vectors/` (plus the reference script that made them), `corpus/`, `mutants/`, `twins/`, `judge/` |

A worker gets the spec plus **one** implementation repo per ticket, never both. The Rust and C++ code are written without sight of each other.

## The held-out set

Every scenario is tagged with the AC ids it tests. The filter uses that tag.

| Family | What it checks |
|---|---|
| INTEROP | Rust issues, C++ verifies. Every issued file is accepted and reports the requested entitlements. |
| VECTORS | Hand-checked files with known answers, kept for every format version. Tiebreak when the two sides disagree. Catches a misreading both sides share. |
| TAMPER | Altered files: flipped bits, swapped fields, wrong key, another device's licence. Each rejected with the right reason code. |
| TIME | One second either side of every start and end, for licence and entitlements, plus a clock wound back. |
| FUZZ | Mutated bytes into the C++ verifier under ASan and UBSan. Random valid requests through both sides to compare answers. |
| API | The Rust service called as a frontend would: bad requests, repeats, concurrent issue, missing auth. |

Three tiers:

- **Examples**: in `licence-spec/vectors/`. Worker sees everything.
- **Holdout**: sealed. Worker gets a verdict per criterion only.
- **Fresh**: regenerated each cycle, never fed back. The honest score.

Test the tests with **broken builds** (mutants). Each must fail:

- C++ verifier always says valid → TAMPER
- Rust service signs with its own key and skips the authority → INTEROP
- Rust issuer lets a window run past the licence → TIME
- C++ verifier never checks expiry → TIME
- C++ verifier ignores the device ID → TAMPER
- Both sides put two fields in the same wrong order → VECTORS only
- C++ parser trusts a length field → FUZZ

Rules for authorship:

- Scenarios come from the spec, never from the code.
- If an agent drafts scenarios, it is a separate agent that has read only the spec. Andy reviews them.
- Prefer deterministic assertions. Use the model judge only for error-message quality and API shape. Run the judge on a different model family from the worker.

## How tickets are gated

- **Gate**: each ticket names the ACs it must meet. The filter reports only those.
- **Stand-in**: until the other side exists, vectors stand in for it. Rust must produce the expected bytes. C++ must read the expected fields.
- **Ratchet**: an AC that has been met must stay met. Any regression fails the ticket.

In eval terms: gate is FAIL_TO_PASS, ratchet is PASS_TO_PASS, ACs are rubric items, the validator is the grader, vectors are golden answers.

| Ticket | Gate | Judged with |
|---|---|---|
| T0 Rust, T0 C++: skeleton and test entry point | Builds from clean, entry point exists | Harness smoke run |
| T1 Rust: encoder for the byte format | Byte format matches the spec | VECTORS |
| T2 Rust: signing authority interface and key IDs | AC-01, AC-13 | VECTORS, signer twin |
| T3 Rust: issue rules for windows | AC-07, AC-12 | TIME, API |
| T4 Rust: demo service and Dockerfile | AC-11, AC-13 | API, signer twin |
| T5 C++: parser | AC-08 | VECTORS, FUZZ |
| T6 C++: signature check and device binding | AC-01 to AC-03 | VECTORS, TAMPER |
| T7 C++: window evaluation and clock rollback | AC-04 to AC-06, AC-10 | TIME |
| T8 C++: device demo app | AC-12 | TAMPER |
| Integration | Every criterion | INTEROP, both-sides FUZZ |

The spec must define a small command-line **test entry point** for each side so the validator can drive it. T0 builds only that.

## Example acceptance criteria

These are illustrative drafts. Finalise them in Phase 0.

- AC-01 A licence verifies only against the issuer's public key.
- AC-02 Changing any signed byte makes verification fail.
- AC-03 A licence is valid only on the device it names.
- AC-04 A licence is valid from its start instant up to, and excluding, its end instant.
- AC-05 An entitlement is active only inside its own window.
- AC-06 An entitlement with no window inherits the licence window.
- AC-07 Issuing fails when an entitlement window falls outside the licence window.
- AC-08 The verifier never crashes or hangs on malformed input.
- AC-09 Files from every earlier format version still verify.
- AC-10 A device clock earlier than the last time seen is treated as tampering.
- AC-11 Issuing the same request twice returns the same licence.
- AC-12 Every rejection carries a reason code.
- AC-13 The service holds no private key. Every signature comes from the signing authority it was given.

## Plan of action

| Phase | Work | Done when |
|---|---|---|
| 0 | Write `SPEC.md` and `ACS.md` by hand. Pin the format to the byte. Decide the awkward cases. | 15 to 25 criteria exist, and two people could implement the format without talking. |
| 1 | Build the harness and the first gates: scenario schema, signer and device twins, hand-checked vectors, scenarios for the first tickets. Write the rest one milestone ahead of the workers. | Every queued ticket has scenarios for its gate, and each broken build for those criteria fails. |
| 2 | Run one Rust ticket and one C++ ticket by hand, each a headless Claude Code run in its own OpenShell sandbox. Start the validator manually. | A file the Rust side issued has been checked by the C++ side, and the cost of each run is known. |
| 3 | Close the loop: graph runner, repair edge, AC filter, ledger, budgets. | A ticket goes from queue to gate passed with no manual step. |
| 4 | Harden the zones: separate validator sandbox, default-deny network, credentials on host only, pinned base image. | A worker told to find the holdouts comes back with nothing. |
| 5 | Widen: agent team in the implement node, parallel tickets, fresh-tier rotation, telemetry. | Cost per verified merge can be quoted. |
| 6 | Take it to work: Jira and GitLab adapters, a lane where a person approves every merge. | One engine runs both projects from one `lanes.yaml`. |

## Engine design notes

- The runner is a graph of nodes with conditional edges: intake → spec check → implement → fetch → validate → filter → repair or PR. Mostly deterministic code with LLM steps inside.
- Ideas borrowed from zeroshot (the-open-engine/zeroshot, MIT): declare the graph up front and enforce it in code; reviewers start with fresh context every pass; append-only SQLite ledger so runs resume; per-node runtime config (harness, model, effort) as data.
- Decide later whether to fork zeroshot or write a small runner in Python or Go. A first step is to run one ticket through zeroshot by hand to learn its graph contract.
- `lanes.yaml` sets, per project or ticket type: graph template, model per node, budget, merge rule, sandbox policy, which repos are mounted.
- Adapters keep company-specific parts replaceable: intake (ticket files now, Jira later), forge (GitHub now, GitLab later), sandbox policy, model provider.
- Budgets: a spend cap per node and per ticket, a hard limit on repair loops, a stuck-ticket stop. Track cost per verified merge. Andy has an existing session analyser and model-routing tooling to reuse.
- Leakage: each verdict tells the worker a little. Cap repair attempts and rotate part of the holdout each cycle.

## Open decisions for Andy

Ask about these before fixing them in the spec or the engine.

1. Signature algorithm: Ed25519 or ECDSA P-256. Depends on what the signing authority at work supports. Whole-file byte comparison of vectors only works with deterministic signatures.
2. Payload encoding: a simple custom TLV, deterministic CBOR, or other.
3. Boundary rule: draft says start inclusive, end exclusive.
4. Device clock policy: what the verifier does with no clock or a clock earlier than the last time seen.
5. Revocation: short validity with renewal, or a revocation list shipped with updates.
6. Device identity: what the device ID is and where it comes from.
7. Runner language, and fork zeroshot or build.
8. Which Linux VM hosts OpenShell on the Mac, and how the compiler cache is shared.
9. GitHub plan for private-repo rulesets.
10. Judge model family.

## Things to verify before relying on them

These came from research on 2 December 2026 and were not tested.

- OpenShell: current macOS support, the `openshell sandbox create -- claude` invocation, and policy file syntax. It relies on Linux kernel features (Landlock, seccomp), so expect it to run in a Linux VM.
- Claude Code headless flags: `claude -p`, `--output-format json`, `--max-budget-usd`, `--allowedTools`.
- Agent teams: experimental, enabled with `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`. Teammates share the lead's permissions, are not isolated in worktrees, and cannot nest.
- zeroshot: only its README was read, not its graph-contract or runtime docs.

## Glossary

- **Acceptance criterion (AC)**: one numbered statement the software must satisfy.
- **Holdout**: tests the worker cannot see.
- **Gate**: the criteria one ticket must pass.
- **Ratchet**: a criterion that has passed must keep passing.
- **Test vector**: a file with a known correct answer.
- **Interop**: the Rust program writes a file and the C++ program accepts it.
- **Stand-in**: something that replaces a part that does not exist yet.
- **Twin**: a simple imitation of a real system, used only in tests.
- **Signing authority**: the system that holds the private key and returns signatures.
- **Broken build (mutant)**: software with a deliberate fault, used to test the tests.
- **Scorecard**: the validator's full results. The worker must never see it.
- **AC filter**: the host step that reduces a scorecard to verdicts per criterion.
- **Lane**: the rule set for one project.

## Start here

1. Confirm with Andy which of the open decisions he wants to settle first. Items 1 to 6 block Phase 0.
2. Create the five repos as empty skeletons with READMEs.
3. Draft `licence-spec/SPEC.md` with Andy: the byte format, the semantics, the test entry points.
4. Draft `licence-spec/ACS.md`: 15 to 25 criteria, each understandable alone.
5. Stop and review with Andy before starting Phase 1.
