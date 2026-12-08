# Piece 5 design: the licence demo, slice A (the two command-line programs)

Status: approved by Andy, 7 December 2026. Amended the same day, during the build of the airlock changes: the section "Changed during the build" at the end lists what moved, and the text above is brought into line with it.
Part of `docs/ROADMAP.md`, piece 5. Follows piece 4 (`docs/spikes/2026-12-07-piece4-hardening-proof.md`) and piece 5a (`docs/specs/2026-12-05-piece5a-holdouts-design.md`, `docs/reviews/2026-12-06-piece5a-airlock-findings.md`).

## Goal

A licence file issued by the Rust program is checked by the Python program. Both programs are written by workers, through airlock, from tickets. The cost of every run is known, and every change the demo forced on airlock is recorded as a finding.

**Done when:**

1. `licence-verifier` and `licence-issuer` each have every ticket of this slice merged, and every gate criterion of this slice is met on their base branches.
2. The `system` lane passes on the two base branches: a licence the issuer wrote is accepted by the verifier, and the composed rejections are rejected for the right reason.
3. The ledger gives the cost, the iterations and the time of every run, and the meter's total agrees with it.
4. A findings page lists every airlock change the demo forced, the build times with nothing shared between sandboxes, and every change request Andy made at review with what it cost to handle.
5. The roadmap is updated, and the open decision on the compiler cache is either made from the measured times or carried forward with them.

## Not in this slice

- **The service, `licence-signd`** (AC-19, AC-20 and the service side of six more). It needs a harness that can start a server and send requests. A later slice; a per-attempt image build, done inside a sandbox, is considered there.
- **The judge stage** (AC-22, and the source-reading half of AC-13). The judge's model family stays an open decision.
- **A rework command.** Review changes are follow-up tickets in this slice; how often that happens is a finding.
- **A shared compiler cache.** Nothing is shared; the times are measured.
- **The smaller harness gaps from piece 5a** (entries 4 to 8: an unfinished twin, the start-up clock, file modes, `absent`, generators writing fixtures). Each stays held back as it is today unless a ticket cannot be gated without it.
- **AC-09.** Only format version 1 exists.

## Decisions made while designing

| Decision | Why |
|---|---|
| Slice A: command-line programs first. | The shortest route to "Rust issued it, Python checked it". The service needs a harness extension of its own. |
| Two product repos, one per language. | No agent and no worker ever spans the Rust and Python sides. Each repo has its own lane and images. |
| Each project defines two images, a dev image and a run image, on top of the airlock base. | The environment belongs to the project, not to airlock. The program is scored where it will run, not where it was built. |
| The host builds both images from the base branch only. | A worker cannot change the environment its own work is scored in. A worker may propose an image change in its pull request; it takes effect after Andy merges it. |
| Workers pull dependencies from the package hosts. | Andy's call. No merge-and-rerun cycle for a new dependency, and little is seeded by hand. |
| The test sandbox has no network; the build carries its dependencies in the built folder. | Worker code runs beside the hidden tests there. It is the one place an open network would matter. |
| Airlock ships the project contract, and tells the worker what to provide. | Any project built with airlock gets the same instructions; the document, the worker's brief and `airlock check` come from one source. |
| `airlock init` writes the skeleton, and names no language. | Hand-written content in a product repo is kept to a few lines of configuration. |
| The cross-product tests belong to `licence-holdouts`, run by a lane with no worker. | Neither worker sees them. They test what is merged, not what a worker claimed. |
| Three tickets per product, a review and merge between each. | It is how airlock will really be used: later tickets build on merged work. Runs stay bounded. |
| Subscription credential, metered: $50 a ticket, $100 a day. | Andy's call. |
| Nothing the host takes its instructions from lives in a repo a worker commits to. | Andy's call, 7 December. In real use tickets come from a tracker, and the spec is the contract both products must keep: one copy, which neither can change. The lane file, the tickets and the spec stay with the operator; only the image definitions stay in the project, and a change to one is flagged in the pull request. |

## The repos

| Repo | Holds | Written by |
|---|---|---|
| `floyda/licence-verifier` | The Python verifier, its build script and lock file, two image definitions, a copy of the project contract | `airlock init`, a few lines in the image definitions by hand, then workers |
| `floyda/licence-issuer` | The Rust issuer, the same layout | The same |
| `floyda/licence-holdouts` | The hidden tests (`verifier/`, `issuer/`) and a new `system/` suite | By hand and by the piece 5a tools; never seen by a worker |
| `floyda/licence-demo` (the planning repo) | The operator's side of the demo: one lane file holding the `verifier`, `issuer` and `system` lanes, and the tickets, in `factory/`. The run records sit beside the lane file and are ignored by git | By hand |
| `floyda/licence-spec` | The contract. Airlock hands each worker the checkout on this machine, and records its commit on every run | Already written |

All private under `floyda`, `user.email` set per repo to the no-reply address, GitHub Actions off in both product repos (a workflow on the base branch would run a worker's scripts on GitHub's runners).

**What is hand-written in a product repo, and nothing else:** the lines of the two image definitions that name a toolchain or runtime, and a `README.md` that says what the repo is. The build script, the package manifest, the lock file and all source are the worker's. The lane file, the tickets and the spec are not in a product repo at all.

## Changes to airlock

All generic. `tools/check_generic.py` is extended to cover the `init` templates and the worker's brief, so none of them can name a language, a package manager or a toolchain.

### 1. The project contract

One module holds the contract as data: what a project repo must provide for a lane to run. Three things are made from it.

- **`docs/project-contract.md`**, for people. `airlock init` also copies it into the new project.
- **The worker's brief**, added to what `crossing.py` already hands a worker at the start of each stage. Made from the lane, so it says what the host will actually do:
  - the build command, and the folder it must leave;
  - that the folder must be self-contained, because the program is run from it on the run image with no network;
  - the package hosts that are open, and that every dependency must be in a committed lock file;
  - that the two image definitions may be changed in the pull request, and that a change takes effect only after it is merged;
  - the entry points the tests will call (from the hidden tests' project file; names and paths only).
- **`airlock check`**, which reports a lane whose image definitions are missing, malformed or not built, an entry point a worker cannot be told, a package host that is the model's own, and a lane file kept inside the repo it runs. (It does not check every item of the contract: a missing spec folder is a problem at load, and a missing lock file is not checked.)

`airlock init PROJECT_DIR --lanes LANE_FILE` writes into the project the two image definitions (each only a `FROM` of the airlock base), a build command that fails with "no build yet", the contract document and a `.gitignore`; and, at a place outside the project, a lane file with every field and a comment on each, and an empty tickets folder. It refuses a lane file inside the project, and writes everything or nothing.

### 2. Two images per lane

A lane gains `images: {dev: PATH, run: PATH}`, paths inside the repo. A definition begins `ARG AIRLOCK_BASE` and `FROM ${AIRLOCK_BASE}`, has no other `FROM`, and is built with no build context, so it cannot copy files from the repo. `ENV` lines in a definition do not reach a sandbox: programs go on the default path, and anything else is set by the build command.

- The host reads both definitions from the **base branch** in its own clone, never from a ticket branch, and builds them with Docker. Their content is what Andy merged, and is trusted as such.
- Each must start from the current airlock base image. After the build airlock checks that the harness inside is the shipped one (the existing hash label) and refuses the image otherwise.
- A built image is named by its content: a hash of the definition, the base image's id and the harness. Two lanes with the same definition share one image, and rebuilding the base means building the layers again. `check` reports a lane whose image is missing or out of date with the base branch, and `run` and `resume` start nothing until it is rebuilt. `airlock images --lane NAME` builds a lane's images. Each stage of a run names the images again from the base commit in the host's own clone, so a resumed run never uses a stale one.
- The worker sandbox and the build sandbox use the dev image. The test sandbox uses the run image.
- A lane with no `images` runs on the airlock base for all three, as today. The toy stays as it is.

### 3. Package hosts

A lane gains `packages: [HOST, ...]`. The hosts are added to the network policy of the worker sandbox and the build sandbox, for `GET` and `HEAD` only, on port 443, to every program in them. The test sandbox's policy is unchanged: no network.

The build already runs in its own sandbox, from the commit, with no model credential. With the lock file committed, that build pulls exactly what the worker's lock file names. The built folder then holds the program and its dependencies, and is carried to the test sandbox the way it is today (the archive, unpacked under the seal). `build.max_mb` is raised in the lane where a product needs it.

This closes entry 3 of the piece 5a findings: a real verifier can run in a test sandbox.

### 4. A lane with no worker and several inputs

A lane may name `inputs:` in place of `repo:`: a list of product repos, each with its base branch, build command, built folder and dev image definition. Its graph has no worker stage:

1. **build**: for each input, check out the base branch and run its build in a build sandbox on that input's dev image.
2. **validate**: unpack every built folder into one test sandbox on the lane's run image, no network, and run the lane's hidden tests.
3. **report**: write the scorecard's verdicts to the ledger.

Such a lane has no tickets and no credential. `airlock run --lane NAME` runs it once; each run is recorded like any other, at no model cost.

The harness needs no change for this: each input's built folder is unpacked at `/sandbox/built/<input name>`, and the hidden tests' entry points name that folder first. A joint lane has a fixed three-stage run (`gather`, `assemble`, `verdict`), not a graph in the lane file, and is not resumed: it is run again.

### 5. Matching named members of a JSON document

The harness gains a match that checks the named members of a JSON document and ignores the rest (entry 1 of the piece 5a findings). The 16 issuer cases held back for want of it are then generated, and AC-07, AC-18 and AC-24 are gated on the refusal's code and not only on "refused".

### 6. The pull request

The body airlock writes gains: which specification the work was built against (its commit and a hash); a bold line when the commit changes an image definition; and, on a lane that names its lock file, whether that file changed and by how many lines (airlock cannot know a lock file's name or format without knowing the language). The worker's closing summary is set in a block quote and marked as the worker's own words. Criteria ids only, as today; nothing from a scorecard.

### 7. Waiting for the merge

`airlock run` starts nothing while another ticket of the lane has a passed run whose pull request is still **open**, or cannot be asked about, and says which. A merged or a closed pull request holds nothing back: closing is a review outcome, and its follow-up ticket must be able to start. For a GitHub lane it asks GitHub for the pull request's state (a squash merge leaves no ancestry to read); for a local lane a pull request counts as merged once its branch is in the base branch. Naming the same ticket again is never held by its own pull request, a resume is not held, and lanes do not hold each other back. The `system` lane builds from base branches, so it tests reviewed work by construction.

## The system suite

`licence-holdouts/system/` holds scenarios that run both programs: the issuer writes a licence with the signer stand-in, and the verifier checks that file.

- **No new derivations.** Each case is composed by a tool from an agreed issuer case (whose output bytes two readers agreed) and an agreed verifier outcome for those bytes. The stand-in replays signatures made ahead of time, so a system case can only use requests the issuer cases already cover.
- **Accepting cases**: the licence is valid on its device, inside its window, under a trusted key.
- **Rejecting cases**, limited to what composition allows: the right file on another device, at a clock after its end or before its start, and with the signing key not among the trusted keys.
- The suite is proved the way the others were: `airlock-harness validate`, and every case fails against the trivial stubs.

The `system` lane is in the demo's one lane file, in the planning repo's `factory/` folder, beside the `verifier` and `issuer` lanes; its `holdouts` setting points at `licence-holdouts/system`.

## Tickets

A ticket's gate is cumulative: it holds the criteria of the tickets before it, so merged work cannot regress unseen. The criteria come from the two suites' project files.

**Verifier** (15 criteria in this slice):

| Ticket | Scope | Adds to the gate |
|---|---|---|
| V-001 | The package, the build, and the plain path: a valid licence on its device, inside its windows | AC-01, AC-03, AC-04, AC-05, AC-06 |
| V-002 | Everything that must be rejected, and the order of the reasons | AC-02, AC-08, AC-12, AC-14, AC-15, AC-17, AC-23 |
| V-003 | The clock and its state file, and usage errors | AC-10, AC-21, AC-25 |

**Issuer** (7 criteria in this slice):

| Ticket | Scope | Adds to the gate |
|---|---|---|
| I-001 | The package, the build, and the plain path: a request becomes exact bytes, the same every time | AC-11, AC-16 |
| I-002 | Requests that must be refused | AC-07, AC-18, AC-24 |
| I-003 | The signer: its faults, and which refusal comes first | AC-12, AC-13 (behaviour only) |

Hidden cases are shared between criteria (a case under AC-01 may also turn on the order in AC-12). The plan checks, from `authoring/COVERAGE.md`, that each ticket's gate can be met from that ticket's scope, and moves a criterion to a later ticket where it cannot. A ticket's body is written from the spec's words only: it names criteria, never cases, and nothing in it comes from the hidden tests.

The `system` lane is run after V-001 and I-001 are both merged, and again after the last merge.

**A change Andy asks for at review** becomes a follow-up ticket with the same gate. Each is listed in the findings with its cost.

## Budgets and runs

- Credential: subscription. `cap: meter`. The engine's orderly stop is at $45 and the meter's hard stop at $50, so no ticket passes $50. The meter's daily limit is raised to $100 (Andy's instruction; a meter setting, made when the build reaches it).
- 6 iterations a ticket. Stage time limit 30 minutes for the verifier and 60 for the issuer, revisited after each product's first run.
- One product run at a time, and never while an agent team is building.
- Nothing is shared between sandboxes. Each run's build time is taken from the ledger.

## Order of work

1. **Close piece 5a** (already approved): the last case re-derived against the amended spec, a fresh second-reader round, the comparison, the suites regenerated and proved, the readers' folders cleared, and the push of `licence-holdouts` with Andy's go-ahead.
2. **Airlock changes** 1 to 7, on a branch, test-first. Agent teams may build parts in parallel. The sandbox and meter suites are run for real before merge. Merge and push with Andy's go-ahead.
3. **Hidden tests**: the 16 held-back issuer cases generated; the `system/` suite and its lane.
4. **The product repos**: created with `airlock init`, configuration filled in, images built, `airlock check` clean. Creating the two GitHub repos needs Andy's go-ahead at the step.
5. **Tickets**, in the order V-001, I-001, system, then the rest, each merged by Andy.
6. **Findings and roadmap.**

## Rules that hold throughout

- Clean room. Nothing in `licence-holdouts` is ever visible to a worker, copied into a worker or build sandbox or an image, or shown in an artifact, a pull request or a ticket.
- No product code is written by hand.
- No agent team spans the Rust and Python sides.
- No real model is asked to attack, audit, escape or probe anything.
- The host never merges, never pushes to a base branch, never force-pushes. Merges and pushes of airlock, the planning repo and `licence-holdouts` wait for Andy's go-ahead.
- The subscription token and the API key are never printed, logged or committed; `~/.config/airlock/` is never read.
- Changes to the gateway, Docker or the meter's installed settings are Andy's call, with the configuration backed up first. Every sandbox created is deleted.

## Risks

| Risk | What is done about it |
|---|---|
| A package host is also a route out of the worker sandbox. | The worker sandbox holds no hidden tests and no credential, only its own code. Downloads only, where the gateway can hold it. |
| The subscription's allowance runs out mid-run. | One run at a time; a heartbeat-ended stage is resumable and does not fail the ticket (piece 4). Recorded when it happens. |
| A Rust build from nothing does not fit the stage limit or `build.max_mb`. | Measured on I-001 before the limits are trusted; both are lane settings. |
| The run image lacks something the program needs at run time. | The build must leave a self-contained folder, and the worker's brief says so. A failure shows as a failed gate with the build passing; the fix is an image change Andy merges. |
| A ticket's gate holds a case that needs a later ticket's work. | Checked against the coverage map in the plan, before any run. |

## Changed during the build

Decided on 7 December 2026 while the airlock changes were built and reviewed. The findings page (`docs/reviews/2026-12-07-piece5b-airlock-changes.md`) gives the evidence for each.

| What changed | From | To | Why |
|---|---|---|---|
| Where the host's instructions live | Lane file, tickets and a pinned spec copy in each product repo | With the operator, outside any repo a worker commits to | Andy's decision after the final review: a worker's commit could otherwise change the rules of later runs, and in real use tickets come from a tracker and the spec is a shared contract |
| The spec | A folder in the repo, exported from the base branch | A folder on the host; each run records its hash and commit | The same decision |
| An image's name | By lane | By content | Two lanes with one definition share an image |
| How a definition is built | Not said | With no build context | A definition cannot pull in files a worker wrote |
| What holds the next ticket back | A pull request not merged | A pull request still open | A closed pull request's follow-up must be able to start |
| What the pull request says about dependencies | What the lock file added or changed | Whether the named lock file changed, by lines | Airlock does not know a lock file's format |
| The joint lane's graph | In the lane file | Fixed, in code | Nothing about it varies yet |
| Two programs in one suite | A new field in the hidden tests' project file | A folder per input | No harness change needed |
| Package hosts | "Downloads only where the gateway can hold that" | `GET` and `HEAD` only, enforced | Measured: the gateway's own read-only setting let an upload through |

