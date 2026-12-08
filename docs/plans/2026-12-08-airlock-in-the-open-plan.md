# airlock in the open: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** airlock's repository tells a stranger what it is, why it is built this way and what stood out, each kind of reader has a document, and every repository that is to be public has been audited and made fit for it. Andy makes them public himself.

**Architecture:** Two public repositories side by side. `airlock` holds the tool, a README that leads with learnings and four diagrams, and one document for each reader; it stays generic. The planning repository, renamed `airlock-lab`, is the notebook with the full trail and the worked example's detail. airlock's pages link to the notebook for evidence and never retell the journey.

**Tech stack:** Markdown and Mermaid; Python 3.14, `uv`, pytest for two small tools and one test fix; GitHub Actions; gitleaks (run from its Docker image locally, from its action in CI); pre-commit.

**Spec:** `docs/specs/2026-12-08-airlock-in-the-open-design.md` (in this repository).

## Global constraints

- **Clean room.** Nothing from `licence-holdouts` appears in any document, diagram, audit report or commit: no case text, input, expected output or scenario id. Counts and criterion ids are allowed. No agent working on documents is given a path into `licence-holdouts`.
- **airlock stays generic.** `uv run python tools/check_generic.py` is clean before every commit in airlock. airlock's pages never name the worked example's products or use the banned words; they say "the worked example" (two command-line programs, one in Rust and one in Python, built to one specification) and link to `airlock-lab`, which names everything. airlock links to no repository but `airlock-lab`.
- **Learnings before history.** A page says what is true now and what was learned, and links to the notebook for how it came to be. No page retells the build piece by piece, lists every decision or lists every finding.
- **Every figure and every "proven" links to its evidence**: a test, a results page in the notebook, or a run. Nothing is described that the code does not do; what is planned sits under a heading that says so.
- **Plain words.** Short sentences, British spelling, no term the page has not explained, no first person in airlock's pages (the project page, later, is Andy's voice).
- **No real model is asked to attack, audit, escape or probe anything**, and no adversarial prompt or worker escape output is reproduced in any document. The clean-room page describes the scripted tests by what they check.
- **Nothing is made public, and no history is rewritten, by this plan.** The audit reports; Andy decides. Renaming the planning repository is in the plan (approved with it).
- **Commits:** `user.email` is `2824846+floyda@users.noreply.github.com` in every repository; every commit ends with the two trailer lines `Co-Authored-By: Claude <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01GMADDxPwcXdAyi7kyH5FfP`. Work in airlock is on a branch `in-the-open`, merged after the final read.
- **By hand on the product repositories:** Task 6 adds a README paragraph to `licence-spec`, `licence-verifier`, `licence-issuer` and `licence-verifier-thin` on their base branches. Approving this plan approves those four commits and nothing else by hand there.
- **No software is installed on the machine.** gitleaks runs from its Docker image; Mermaid is checked with `npx -y @mermaid-js/mermaid-cli`, which downloads into npm's cache only.
- Default suites only (`uv run pytest -q harness images tools`, then `uv run pytest -q engine`), in the foreground. The one `real` test this plan touches (Task 5) is run alone by the controller.

## Review focus

1. **A page that reads as a diary.** A stranger has to get the point in the first screen of every page. The final reader (Task 7) is asked for this by name.
2. **A claim with no evidence behind its link**, or a link that goes nowhere: `tools/check_docs.py` (Task 2) fails on a relative link that does not resolve; the final reader opens each external one.
3. **A diagram that says more than the code does** (an arrow for something that cannot happen, or a missing one for something that can): each diagram is checked against `docs/interfaces.md` and the policies in `images/` by the reviewer of Task 2.
4. **The generic rule broken by the licence file or by a description of the worked example**: Task 2 changes the check, tests first, so that the file `LICENSE` and the words "MIT License" pass and nothing else new does.
5. **Something private found only after publication.** The audit (Task 1) covers every commit, every branch, and the pull requests; its report says what was searched and how, so a gap in the search can be seen.

---

### Task 1: The audit

Read-only. Changes nothing in any repository.

**Files:** Create (planning repository): `docs/reviews/2026-12-08-public-audit.md`.

**Interfaces:** Produces the audit report and a list of findings for Andy; Task 8's list depends on his decisions.

- [ ] **Step 1: Scan every commit for secrets.** For each of `airlock`, the planning repository, `licence-spec`, `licence-verifier`, `licence-issuer` (local clones in the workspace root) and `licence-verifier-thin` (clone it into the scratchpad first):

```bash
docker run --rm -v "$PWD:/repo:ro" zricethezav/gitleaks:v8.21.2 git /repo --log-opts="--all" --redact --no-banner --report-format json --report-path /dev/stdout
```

Expected: a JSON list, empty or not. Read every entry it gives; a finding is real, a false positive, or a test fixture (say which and why).

- [ ] **Step 2: Search every commit for what a scanner does not know.** In each repository, over all history (`git log --all -p` piped to `grep -n`, and `git grep` on each branch tip):

  - `/Users/`, `/private/tmp`, `floyda@`, `gmail`, `andyfloyd`, any e-mail address but the no-reply one and `noreply@anthropic.com`;
  - `claude-token`, `sk-ant`, `ghp_`, `github_pat_`, `Bearer `, `ANTHROPIC_API_KEY`, `.config/airlock`;
  - names of people or employers other than Andy Floyd and Anthropic's products;
  - in the planning repository and airlock only: scenario and case ids of the hidden tests. Get the list of ids to search for from `licence-holdouts` with a command that prints only ids (`ls` of the scenario folders), search for them, and record only the count of hits and the file and line of each, never the surrounding text of the hidden tests' own files.

- [ ] **Step 3: Read what is not in git.** For each product repository and the scratch one: `gh pr list --state all --json number,title,body,comments` and read every title, body and comment. For each repository: `gh api repos/floyda/<name>` for its description and topics, and `gh api repos/floyda/<name>/branches` so that no branch is missed.

- [ ] **Step 4: Check what would be published by accident.** In each repository: `git ls-files` against its `.gitignore` for run records (`.airlock/`), ledgers (`.superpowers/`), caches and compiled files; the largest twenty files in history (`git rev-list --objects --all | git cat-file --batch-check='%(objecttype) %(objectname) %(objectsize) %(rest)' | sort -k3 -n | tail -20`).

- [ ] **Step 5: Write the report.** Sections: what was searched and how (the exact commands); findings, each with repository, commit, file and line, what it is, and a proposed remedy (leave, remove in a new commit, or rewrite history, with the reason); what was not searched and why. Commit and push in the planning repository.

- [ ] **Step 6: Stop for Andy.** He decides each finding. A history rewrite, if any, is planned separately and is not part of this plan.

### Task 2: The README, its diagrams, and the two checks

**Files (airlock, branch `in-the-open`):**
- Modify: `README.md`, `tools/check_generic.py`, `tools/test_check_generic.py`
- Create: `tools/check_docs.py`, `tools/test_check_docs.py`, `LICENSE`

**Interfaces:** Produces the voice and the claims every later page follows; `tools/check_docs.py [root]` (exit 0 and `check_docs: clean`, or 1 with one line for each relative link that does not resolve); the link form for evidence in the notebook: `https://github.com/floyda/airlock-lab/blob/main/<path>`.

- [ ] **Step 1: The generic check lets the licence file through, test first.** In `tools/test_check_generic.py` add tests that a tracked file named `LICENSE` holding the MIT text is clean, that a line `Released under the MIT License; see LICENSE.` in `README.md` is clean, and that `docs/licence-notes.md`, a line `the license server` and a line `see LICENSES` are still reported. Run `uv run pytest -q tools`: the first two fail. Then in `check_generic.py` add `"LICENSE"` to `SKIP` and remove the exact strings `MIT License` and the word `LICENSE` (as a whole word, upper case) from a line before `BANNED` is searched. Run again: pass.

- [ ] **Step 2: `LICENSE`.** The MIT text, `Copyright (c) 2026 Andy Floyd`, as in `ntsb-probable-cause/LICENSE`.

- [ ] **Step 3: The link check, test first.** `tools/test_check_docs.py`: a temporary tree with a README linking to an existing file, a missing file, a heading anchor that exists and one that does not, an `https://` link (ignored) and a link inside a code fence (ignored); expect exactly the two bad ones reported. Then write `tools/check_docs.py` over every tracked `*.md`. Run `uv run pytest -q tools`: pass.

- [ ] **Step 4: Write the README.** Sections, in this order, and nothing else:

  1. **Title and three sentences**: what airlock is.
  2. **The question**: can a worker in a sandbox build real software against tests it never sees, what does it cost, and what does a person still have to do?
  3. **What stood out**: the six learnings of the design, each one or two sentences with one figure and one link to the notebook's findings (`docs/spikes/2026-12-08-piece5-licence-demo.md`). Then one table of at most six rows (the two products, the joint run, the one-line ticket on two models, the ambiguous-specification run), with columns for what was built, result, iterations, time and cost.
  4. **How it is built, and why**: the four diagrams in the order of the design, each a Mermaid block followed by one short paragraph: the decision, and the reason.
  5. **What is not proven**: the four gaps that matter most, and a link to the full list.
  6. **The hidden tests are private for now**: three sentences, as the design says.
  7. **Where to go next**: one line for each reader with a link (links to pages Task 3 and 4 will write are added now; `check_docs` will fail on them until those tasks land, which is expected on this branch).
  8. **Status and terms**: what it needs to run (macOS, OpenShell, Docker, a Claude subscription), that nothing else has been tried, `Released under the MIT License; see LICENSE.`

  Length: what can be read in one sitting; aim for 900 to 1,300 words outside the diagrams.

- [ ] **Step 5: The diagrams.** Source each from the code, not from memory: the zones from `images/src/airlock_sandbox/policies.py` and `docs/interfaces.md` (what each sandbox can reach); the ticket's path from `engine/src/airlock_engine/templates/lanes.yaml` and `runner.py`; what crosses from the list at the top of `engine/src/airlock_engine/crossing.py`; the hand-back loop from `stages/hand_back.py` and `control.feedback`. Then check each renders:

```bash
awk '/^```mermaid/{n++; f=sprintf("/tmp/d%d.mmd",n); next} /^```/{f=""} f{print > f}' README.md   # into the scratchpad, not /tmp
npx -y @mermaid-js/mermaid-cli -i d1.mmd -o d1.svg
```

Expected: an SVG for each, no parse error. Look at each image. A diagram that cannot be made clear in Mermaid is redrawn as `docs/img/<name>.svg` and embedded.

- [ ] **Step 6: Checks and commit.** `uv run python tools/check_generic.py` clean; `uv run pytest -q tools` passes. Commit.

- [ ] **Step 7: Review, then stop for Andy.** A reviewer (read only) checks Review focus 1, 3 and 4 and every figure against the findings page. Then Andy reads the README (published to him as a page as well) before Task 3 starts. His changes are made here, and the voice he approves is what Tasks 3 and 4 are told to match.

### Task 3: The documents for the operator and the project owner

**Files (airlock):** Create `docs/getting-started.md`, `docs/operating.md`, `docs/your-project.md`.

**Interfaces:** Consumes the README's voice and its link form. Each page opens with one line: who it is for and what they will be able to do after it.

- [ ] **Step 1: `getting-started.md`.** What is needed (macOS, OpenShell at the version in `docs/openshell-notes.md`, Docker, `uv`, a Claude subscription token and where airlock expects it, a GitHub login for `gh`); building the image; `airlock check` on the toy lane; running the toy ticket to a pull request; what it costs; what to do when the first run stops. Every command is one the writer has run on this machine in this task, with its real output trimmed, except any that spends money or needs the credential: those are copied from `docs/interfaces.md` and marked as not run here.
- [ ] **Step 2: `operating.md`.** The lane file by example (each setting in one line, linking to `interfaces.md` for the rest); each command (`check`, `init`, `images`, `run`, `watch`, `status`, `list`, `report`, `resume`, `feedback`, `meter`) with when to use it; budgets and the meter; reading a pull request airlock opened, including a `[not passing]` draft; a short "when a run stops" table from the fault kinds in `engine/src/airlock_engine/faults.py`.
- [ ] **Step 3: `your-project.md`.** What a project supplies: a specification with acceptance criteria that stand alone; hidden tests, how they are written (two readers who do not see each other's answers), proved (stub builds that must fail) and kept from the worker; the two images and the build script (linking `project-contract.md`); repository guidelines (today: say them in the ticket; planned: under a "Planned" heading); how to review and give feedback. It ends with the cost found so far: the hidden tests are the work.
- [ ] **Step 4:** `check_generic` clean, `check_docs` clean for these pages, commit.

### Task 4: The documents for the security reader, the contributor and a colleague

**Files (airlock):** Create `docs/clean-room.md`, `docs/architecture.md`, `docs/decisions.md`, `docs/trying-it-at-work.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CLAUDE.md`.

- [ ] **Step 1: `clean-room.md`.** A table of the zones (what each holds, what it can reach); then each claim as one line with the test that proves it (file and test name, found by reading `engine/tests`, `images/tests` and the notebook's `docs/spikes/2026-12-07-piece4-hardening-proof.md`); what crosses to a worker, from `crossing.py`; what is not claimed; what was measured about the sandbox that surprised (from `docs/openshell-notes.md`). No attack is described in a way that would help someone make one, and no prompt or output of one is quoted.
- [ ] **Step 2: `architecture.md`.** The three packages and what each owns; one run from `airlock run` to a pull request, stage by stage, naming the module for each; the ledger and why it only appends; where each rule of the clean room lives in the code. One diagram at most, reusing the README's.
- [ ] **Step 3: `decisions.md`.** About ten decisions that shape airlock, chosen from the notebook's `ROADMAP.md` table, each with: what was chosen, what was turned down, why, and a link to the notebook page behind it. Candidates: tests the worker never sees; a fixed graph, not an agent choosing its next step; one module for every word a worker is given; counts cross, test content never does; the host never runs what a worker wrote; the specification is handed over from the host, not kept in the product's repository; images named by their content; a run that cannot pass is handed back to a person; feedback goes to the run, and the answer into the specification; the tool stays generic. The foot of the page links to the full dated table.
- [ ] **Step 4: `trying-it-at-work.md`.** What it needs from a team (a specification, someone to write hidden tests who is not the worker's operator, a repository, a reviewer); what it cost here; what must be settled first (the findings' five points); what is unproven; a suggested first trial (one small, well-specified component).
- [ ] **Step 5: `SECURITY.md`, `CONTRIBUTING.md`, `CLAUDE.md`.** `SECURITY.md` in the form of `ntsb-probable-cause/SECURITY.md`, naming the credential file and that it is never committed. `CONTRIBUTING.md`: how to run the suites, the three markers and what each needs, `check_generic` and `check_docs`, that a change to what crosses to a worker needs a design note. `CLAUDE.md`: the same for an agent, in under forty lines, plus the rules an agent must not break (never read the credential file; never run `real`, `sandbox` or `meter` tests unasked; never put demo words in the tool).
- [ ] **Step 6:** `check_generic` and `check_docs` clean for the whole tree (every link the README promised now resolves); default suites pass; commit.

Tasks 3 and 4 touch no file in common and may be written by two agents at once, after Task 2 is approved.

### Task 5: Scanning, CI, and the toy test's clean-up

**Files (airlock):** Create `.pre-commit-config.yaml`, `.github/workflows/ci.yml`; modify `engine/tests/test_real_toy.py`.

- [ ] **Step 1: pre-commit.** Hooks: gitleaks (`gitleaks-docker`, pinned to the tag used in Task 1), `check_generic`, `check_docs`. `pre-commit run --all-files` passes.
- [ ] **Step 2: CI.** One workflow on push and pull request: check out; install `uv`; `uv sync`; `uv run python tools/check_generic.py`; `uv run python tools/check_docs.py`; `uv run pytest -q harness images tools`; `uv run pytest -q engine`; gitleaks over the pushed range. Third-party actions pinned to a commit. `permissions: contents: read`. No secret is given to it. Push the branch and read the run: `gh run watch`. Expected: green. If a default test cannot pass on the hosted Linux runner for a reason that is about the runner and not the code, mark it with a skip that names the reason, and list it in the report.
- [ ] **Step 3: The real toy test cleans up, test first.** The test today leaves its pull request open, and the next run of the suite fails on the branch it left. Change it so that, whatever the outcome, it closes the pull request it opened and deletes that branch (a `finally`, through `gh`), and so that before it starts it fails with a plain message if a branch `ticket/T-001-1` is already on the forge. Run it alone (`uv run pytest -q -m real engine/tests/test_real_toy.py`, by the controller, with no other sandbox work going): passes, and `gh pr list -R floyda/airlock-toy --state open` is empty afterwards. Run it a second time: passes again.
- [ ] **Step 4:** commit.

### Task 6: The notebook and the worked example's repositories

- [ ] **Step 1: Rename.** `gh repo rename airlock-lab -R floyda/licence-demo`; `git remote set-url origin https://github.com/floyda/airlock-lab.git` in the local clone; `git fetch` works. The local folder keeps its name. Search this repository for `licence-demo` and put each link right.
- [ ] **Step 2: The notebook's README.** What the repository is (the working record of building airlock, and the operator's side of its worked example); how to read it (the roadmap first; then `docs/specs`, `docs/plans`, `docs/spikes` and `docs/reviews` by date; `factory/` and `experiments/`); the six learnings in one line each, linking the findings; that it is a record and is not kept tidy after the fact. Commit and push.
- [ ] **Step 3: The four READMEs, by hand.** In `licence-spec`, `licence-verifier`, `licence-issuer` and `licence-verifier-thin`: one paragraph at the top of each README saying what the repository is, that its code (where there is any) was written by airlock workers from the specification and reviewed as pull requests, and linking to airlock and to the notebook. One commit on each base branch, nothing else touched. For `licence-verifier-thin`, say that it is scratch and what each open pull request shows.
- [ ] **Step 4: Descriptions.** `gh repo edit` sets a one-line description on each of the six.

### Task 7: The stranger's read

- [ ] **Step 1:** A fresh reader on the most capable model, given only the airlock branch and the notebook (never the hidden tests), reads as each of the six readers in turn and reports: what a stranger would not understand; what they would not believe and what evidence is missing; any page that reads as a diary; any link that leads nowhere or to something that does not say what the page claims; anything the code does not do. Read only.
- [ ] **Step 2:** One pass of fixes for what it finds that matters; the rest listed. `check_generic`, `check_docs` and the default suites pass. Merge `in-the-open` into airlock's `main` and push.

### Task 8: The release, the outline and Andy's list

- [ ] **Step 1: Tag.** `git tag -a v0.1.0 -m "airlock 0.1.0: the first documented release"` on airlock's `main`; push the tag. (A GitHub release is drafted, not published: publishing notifies nobody while the repository is private, and Andy publishes it with the repository.)
- [ ] **Step 2: The project page's outline.** `docs/notes/project-page-outline.md` in the notebook: the eight sections of the Ellery page, each with the facts, figures and links it would draw on for airlock, leading with what stood out. No prose in Andy's voice.
- [ ] **Step 3: Andy's list.** `docs/notes/going-public.md` in the notebook: each repository in the order to make it public, what to check on its settings first (Actions, branch protection, secret scanning, the description), what the audit decided for it, and the two things that change afterwards (a later run of the demo is not a clean test; the hidden tests stay private until the demo is retired). Update `docs/ROADMAP.md`. Commit and push.
