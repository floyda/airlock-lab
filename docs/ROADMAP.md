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
| `.` (this folder) | `airlock-lab` (was `licence-demo`) | Demo, host side | Andy and the host session only. Docs, tickets, lane config. Never mounted in a sandbox. |
| `airlock/` | `airlock` | Building blocks | Host; harness and images are installed into the sandboxes |
| `licence-spec/` | `licence-spec` | Demo | Every worker, read-only |
| `licence-issuer-rs/` | `licence-issuer-rs` | Demo | The worker on a Rust ticket |
| `licence-verifier-py/` | `licence-verifier-py` | Demo | The worker on a Python ticket |
| `licence-holdouts/` | `licence-holdouts` | Demo | The validator only |

Rules carried over from the brief:

- A worker gets `licence-spec` plus **one** implementation repo, never both, never this folder.
- No GitHub credential enters a sandbox: no deploy key, personal token or `gh` login. The host pushes (decided in piece 3).
- The host picks the commit SHA; the validator builds that SHA and never talks to GitHub.

## Pieces, in order

Each piece gets its own design doc in `specs/`, written just before it is built.

| # | Piece | Proven on | Done when | Status |
|---|---|---|---|---|
| 1 | **Licence spec**: `SPEC.md`, `ACS.md`, `api/openapi.yaml` | Demo | 15 to 25 criteria exist, and two people could implement the format without talking | Done 2026-12-03 |
| 2 | **Test harness and sandboxes**: airlock harness (scenario format, runner, scorecard, twins, broken-build runner); sandbox image, worker and validator policies, launcher | Toy | The toy's hidden tests pass on the good build and every broken build fails, inside a validator sandbox; a worker told to find the hidden tests comes back with nothing | Done 2026-12-04 |
| 3 | **Engine**: graph runner, repair loop, AC filter, ledger, budgets; GitHub plumbing (branches, pull requests); trajectory files and a live view. One toy ticket was run by hand first, to learn what to automate. | Toy | A toy ticket goes from queue to gate passed and a pull request, with a real worker and no manual step | Done 2026-12-05 (`spikes/2026-12-05-piece3-engine-proof.md`) |
| 4 | **Harden the zones**: spend and tracking (a watchdog, an optional meter at the gateway, a sweeper), sealed scoring, nothing worker-written on the host, a pinned and recorded image | Toy | Every scripted attack in the suite fails with the whole loop running through real sandboxes; a worker stage's spend is on record however it ends; a build cannot read the hidden tests or write its own score. No real model is asked to attack anything | Done 2026-12-07 (`spikes/2026-12-07-piece4-hardening-proof.md`) |
| 5 | **Licence demo**: in `licence-holdouts`, the signer and device twins, reference script and hand-checked vectors, scenarios, broken builds; then tickets through the finished factory | Demo | A file the Rust side issued has been checked by the Python side; the cost of each run is known; every airlock change the demo forced is recorded as a finding | Slice A (the two command-line programs) done 2026-12-08 (`spikes/2026-12-08-piece5-licence-demo.md`); the service and the judge stage are the next slice. See the notes below |
| later | Widen: agent team inside the worker, parallel tickets, fresh-tier rotation, dashboards and trends across runs | | Cost per verified merge can be quoted | |
| later | Take it to work: Jira and GitLab adapters, a lane where a person approves every merge | | One engine runs both projects from one `lanes.yaml` | |

**Piece 5a, hidden tests (in `licence-holdouts`, local so far).** Done: 280 cases, every expected outcome agreed by two independent readers (280 agreed, 0 corrected, 0 open; 4 optional values unconfirmed and not asserted); 175 verifier scenarios and 89 issuer scenarios generated and valid; both folders shown failing on six stub builds, on the host and in a validator sandbox; judge rubrics for the two criteria judged by reading source; a coverage page. What airlock would need is in `docs/reviews/2026-12-06-piece5a-airlock-findings.md`. Owed:

- the sandbox proof again, after piece 4 merges (it ran against an image already holding the coming release's harness);
- the 16 agreed issuer cases held back until a harness match can check one member of a JSON document (a refusal's code);
- the tests for the service `licence-signd`, which need a harness that can run and reach a long-lived program;
- the judge stage, and with it the judge's model family (still an open decision below);
- an open question with the owner: a clause on how nesting levels are counted, and two boundary cases that would follow from it.

**Piece 5, slice A (done 2026-12-08).** Each product was written by a worker in one run from one ticket and merged: `licence-verifier` (15 criteria, 185 of 185 hidden scenarios, $0.41) and `licence-issuer` (7 criteria, 105 of 105, $0.52). The joint lane passed on the two base branches: 206 of 206 scenarios, a licence the Rust side issued checked by the Python side. Of what piece 5a owed: the sandbox proof is paid (496 scenarios, 0 problems, on airlock `cee4bc1`), the 16 held-back issuer cases are generated, and the nesting question is closed in the specification (`87cdc38`). Because nothing failed, the feedback loop was then exercised on an ambiguous copy of the specification; that led to two changes in airlock the same day (counts to the worker, stop when stuck, hand back as a draft: `9871beb`; `airlock feedback`: `c2608ed`). The findings, what is not proven and what to settle before production use are in `spikes/2026-12-08-piece5-licence-demo.md`.

**In the open (done 2026-12-08).** airlock has a README, a page for each kind of reader, five diagrams, CI and a tagged release, `v0.1.0`; this repository was renamed `airlock-lab` and given a README; every repository to be public was audited (`reviews/2026-12-08-public-audit.md`). Nothing has been made public: the order and what to check are in `notes/going-public.md`, and an outline for a project page is in `notes/project-page-outline.md`. Design and plan: `specs/2026-12-08-airlock-in-the-open-design.md`, `plans/2026-12-08-airlock-in-the-open-plan.md`.

**Next slice.** The service `licence-signd` (a harness that can start and reach a long-lived program); the judge stage and its model family; a worker that can stop and say the specification does not decide something; repository guidelines supplied by the project, with an optional lint stage; feedback read from an issue tracker.

The machinery (pieces 2 to 4) is finished on a **toy project** before the demo resumes, so airlock is never tuned to the demo. The toy lives in `airlock/examples/toy/`; piece 3 gives it its own small repo and tickets.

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
| 2026-12-03 | Agent teams build **airlock**, never the demo product. Use them where several components with fixed interfaces are built at once: piece 2 (harness, image and launcher, toy scenarios drafted from the toy spec only) and piece 3 (runner, filter, ledger, adapters). Never across the Rust and Python implementations: teammates share a filesystem and a lead, which breaks the clean room. Later, possibly inside one worker sandbox on one ticket. Never as the evaluator. |

| 2026-12-03 | **Machinery before demo.** Pieces 2 to 4 build and prove airlock on a toy project; the licence demo resumes in piece 5. Every airlock change the demo then forces is recorded as a finding. |
| 2026-12-03 | airlock harness language: **Python 3.14** or later, with `uv`. |
| 2026-12-03 | Hidden tests are **data files** (YAML) with a small fixed vocabulary; generators (commands that print scenario files) cover bulk cases. |
| 2026-12-03 | Sandbox runtime: **OpenShell with the MicroVM driver**. Each sandbox is a small VM with its own kernel. No separate Linux VM is needed. Checked in `spikes/2026-12-03-openshell-sandbox-check.md`. |
| 2026-12-03 | The worker in piece 2's sandbox test uses Andy's **Claude subscription token**. |
| 2026-12-04 | The worker's credential is held by an **OpenShell provider**, not passed into the sandbox: the sandbox holds a placeholder and the proxy adds the real token. Built on 4 December as a follow-on to piece 2; details in `airlock/docs/openshell-notes.md`. |
| 2026-12-05 | The engine is **built from scratch in Python**; zeroshot is not forked. Its ideas are borrowed (`spikes/2026-12-04-zeroshot-study.md`). |
| 2026-12-05 | **The host pushes**; a worker commits and has no route to GitHub. This replaces the brief's deploy key per sandbox. |
| 2026-12-05 | A worker sandbox is **kept alive** between repair rounds and its conversation resumed; a fresh worker is the fallback. |
| 2026-12-05 | The flow is a small **declared graph** in `lanes.yaml`. |
| 2026-12-05 | The worker's credential is a **lane setting**: subscription token now, Console API key must also work. |
| 2026-12-05 | GitHub stays on the **free plan**. It cannot protect a branch on a private repo; acceptable because the host is the only pusher. |
| 2026-12-05 | Every worker stage keeps its **trajectory**, and a run can be watched live. Viewers only read the ledger and the files it points to. |
| 2026-12-05 | A worker's copy of the repo holds **only its own branch**, and the host copies back **only `.git`**. Found by piece 3's final review: earlier runs' branches were readable in a later worker's `.git`. |
| 2026-12-05 | **GitHub Actions is off** on `floyda/airlock-toy`: the host pushes whatever a worker commits, workflows included. The general rule is for piece 4. |
| 2026-12-05 | The cold-cache flag in `airlock report` is accepted on **test evidence**; a real cold round needs over an hour's wait. |
| 2026-12-05 | Piece 4's proof is **scripted attacks only**. No real model is asked, as a worker, to attack, audit or escape: one asked to break out declines, which proves nothing. |
| 2026-12-05 | The hard spend cap is an **optional meter at the OpenShell gateway**; without it the engine enforces the budget from its own count. |
| 2026-12-06 | **Web search is a lane's setting, on by default**; web fetch is off for every worker until the sandbox's network can be opened for it. With search on, what a worker can read may go into its queries: accepted. |
| 2026-12-06 | The meter's **daily limit is $20**. A run may have at most **8 calls to the model in flight** through the meter (Andy agreed 16 would cover it; the final review's worst-case figure brought it to 8). |
| 2026-12-07 | A worker's commits leave its sandbox as **one bundle file**, which the host fetches into its own repository. This replaces "the host copies back only `.git`": the final review showed git run in a worker-written folder could run a command on the host. |
| 2026-12-07 | A **stale image stops** `check`, `run` and `resume`; it is no longer a note. |
| 2026-12-07 | On a metered lane a **streamed call whose reply never begins** is booked for its input only, after 60 seconds: the real gateway gives the meter no way to tell a dropped connection from an abandoned call. |
| 2026-12-08 | **One ticket for each product**, judged on every criterion, in place of the design's three: hidden scenarios are shared between criteria, so a part of a product cannot be gated, and the first worker wrote the whole product anyway. |
| 2026-12-08 | **Counts of failing checks cross to a worker** (for each unmet criterion, and in all): whole numbers only. A widening of the clean room, accepted by Andy. |
| 2026-12-08 | **A run that is stuck, out of attempts or out of budget is handed back** as a draft pull request marked `[not passing]`, and holds its lane. |
| 2026-12-08 | **Feedback is given to the run, not in a new ticket**: `airlock feedback RUN FILE` carries the same run on, on its branch and pull request. The answer to an unclear specification goes into the specification; the feedback points at it. |
| 2026-12-08 | **A tool a ticket asks the worker to use is put in the dev image by hand before the run**; a worker's own image change is built only after its merge. |
| 2026-12-08 | **Two repositories in the open**: `airlock` (the tool, generic, learnings first) and `airlock-lab` (this notebook, the full trail). The hidden tests stay private until the worked example is retired. airlock's pages may link only to the notebook; the generic check excuses the address of such a link and nothing else. |
| 2026-12-08 | **Diagrams are drawn by a script** (`tools/draw_diagrams.py`) as light and dark SVG files, not left to Mermaid's layout. |
| 2026-12-08 | airlock's pages claim only that **no scenario file is public**: the plan for the hidden tests, with the kinds of case for each criterion, is in this notebook. Whether it stays is Andy's decision before publication. |
| 2026-12-09 | Andy's decision: the brief to the writer of the cases (Tasks 10 and 11 of the plan for the hidden tests) and this machine's paths were removed from this notebook's history before publication. Every commit hash here changed; hashes quoted in earlier notes are from before. The repository was pushed fresh, so the old history is not on the public one. |
| 2026-12-09 | **airlock 0.2.0: GitLab.** A third forge through `glab` on the host; the CI-configuration rule there; `pipelines: on_pass`, amended after measurement (opening a merge request starts the project's own pipeline, a handed-back draft's too; on a pass airlock makes sure one has run for the final commit). Tried for real on gitlab.com: a pass, a hand-back, feedback. Not tried: a self-hosted instance, an older GitLab, a pipeline whose jobs execute. Design, plan and measurements: `docs/specs/2026-12-08-airlock-gitlab-forge-design.md`, `docs/plans/2026-12-08-airlock-gitlab-forge-plan.md`, `docs/spikes/2026-12-08-gitlab-pipelines.md`. The Jira adapter and the first run at work are still to come. |

## Open decisions

| Decision | Needed by |
|---|---|
| Judge model family (used only for error-message quality and API shape) | Piece 5, next slice |
| How the compiler cache is shared between sandboxes | Carried forward on 8 December 2026 with numbers: a cold Rust build of the issuer takes 12 to 14 seconds with nothing shared. Decide when a product's cold build passes a few minutes |
| Whether a ticket may be judged on part of a criterion (a ticket `scope`) | When a product is again split into tickets that share hidden scenarios |
| Whether the scratch repo `licence-verifier-thin`, its lanes and the ambiguous specification are kept as a regression example | Andy |

## Not yet verified

From research on 2 December 2026; check before relying on them.

- OpenShell: file limits and the network allow-list were checked on 3 December 2026 (`spikes/2026-12-03-openshell-sandbox-check.md`). Everything else listed here was settled building piece 2: custom MicroVM images, Claude Code headless inside a sandbox on the subscription token, and whether a worker can reach another sandbox or the hidden tests (it cannot) — see `spikes/2026-12-04-piece2-sandbox-test.md` and `airlock/docs/openshell-notes.md`.
- Claude Code headless flags: `-p`, `--output-format json` and `--allowedTools` are in the official docs; `--max-budget-usd` was found only in community references.
- Agent teams: experimental, `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`; teammates share the lead's permissions and are not isolated.
- Engine, after piece 3 (`spikes/2026-12-05-piece3-engine-proof.md`): a repair round with a real worker and a cold cache on real figures have not been seen (both real runs passed first time); nor have Claude Code's fault shapes other than a rejected login. Verified there: a Console API key works through a second gateway provider, and writes the cache with a five-minute life where the subscription writes one hour.
- Hardening, after piece 4 (`spikes/2026-12-07-piece4-hardening-proof.md`): whether the provider bills a call its caller abandoned (every booking floor in the meter rests on it); that the API sends a stream's head before any billed output; a repair round, a web search or a second Claude Code with a real worker through the meter; the three Linux-only broker tests, which cannot run from the Mac.
- zeroshot: studied on 4 December 2026 by a subagent (`spikes/2026-12-04-zeroshot-study.md`); its claims were not checked line by line.
