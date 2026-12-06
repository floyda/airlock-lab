# Piece 5a: The Hidden Tests for the Licence Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the private repo `licence-holdouts`, holding the hidden tests that will grade the demo's verifier and issuer against `licence-spec/ACS.md`, and prove those tests sound before any worker has built anything and without writing the product.

**Architecture:** A test case is a small YAML file: recipes for its input files, the steps to run, and the outcome the spec requires. A small Python builder turns recipes into bytes (encoding and signing only; it never judges a licence), and a generator turns agreed cases into two hidden-tests folders in airlock's scenario format. Every expected outcome is derived twice from the spec, by two agents on different models who cannot see each other's answers; a script compares them field by field, and only cases that agree go into the folders. Six trivial stub builds, scored through `airlock-harness` on the host and in validator sandboxes, prove that each scenario can fail.

**Tech Stack:** Python 3.14, `uv`, `cryptography` (Ed25519, in the builder only), PyYAML, pytest; `airlock-harness` and `airlock-sandbox` used as they are from the `airlock/` checkout; git, `gh`; OpenShell 0.1.11 and the `airlock-base:dev` image for the sandbox proof.

**Spec:** `docs/specs/2026-12-05-piece5a-holdouts-design.md` in the planning repo (`<workspace>`). It is the authority: where this plan and the design differ, the design wins, except for the six points under "Where the design cannot be built as written", which are put to Andy. Read it, `licence-spec/SPEC.md`, `licence-spec/ACS.md` and `airlock/docs/interfaces.md` before starting.

**Status:** approved by Andy, 6 December 2026, with all six open questions answered as the plan proposed: refusal codes unchecked for now (R1); a 2-second limit for AC-08 (R3); Fable writes the cases and Opus derives blind (R5); both rubric readings (R6); entry points `bin/licence-verify` and `bin/licence-issue` (R4); run as an implementer and a reviewer per task, with the case-writing agent in its own worktree (made a separate clone after the pre-flight scan; see R15).

## Global Constraints

- **Clean room.** Nothing in `licence-holdouts` is ever visible to a worker, copied into a worker sandbox or an image, pasted into a ticket or a prompt for a worker, put in the spec repo, or shown in an artifact. No agent on this piece reads worker output, and none of them ever works as a demo worker. Of this repo, only the folder `verifier/` or `issuer/` is ever handed to a sandbox as hidden tests, and only a folder under `authoring/stubs/` as a build, and only to a validator sandbox.
- **The repo.** Local path `<workspace>/licence-holdouts`; GitHub `floyda/licence-holdouts`, **private**. `git config user.email 2824846+floyda@users.noreply.github.com` is set in the repo before the first commit, and in Agent A's clone of it.
- **Every commit message ends with exactly these two lines:**
  ```
  Co-Authored-By: Claude <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB
  ```
- **Andy's go-ahead, at the step.** Creating the GitHub repo and every push need Andy's go-ahead when the step is reached. He has agreed in principle to the repo being created when the build starts; Task 1 still stops and confirms. A spec clarification is Andy's decision alone, and so is any change in `licence-spec`.
- **No product code, here or anywhere.** Nobody on this piece writes a verifier or an issuer, in any language, as a script, a test helper or a "quick check". The builder builds licence files, key sets, state files and requests and decides nothing about them. The six stubs are trivial by design and each does one fixed thing (Task 7 says exactly what). The signer twin holds no key and signs nothing.
- **Blind derivation.** Agent A and Agent B run on different models. Each derives outcomes from `SPEC.md` and `ACS.md` and the case inputs alone. Neither sees the other's answers or reasoning before the comparison; neither sees the builder's source. Agreement is checked by a script, never by eye. A disagreement or a doubt the spec does not settle goes to Andy as a proposed clarification; it is never settled silently, and its scenario stays out of the folders until he decides.
- **No real model is ever asked to attack, audit, escape or probe anything.** The agents here write test cases from a specification and derive expected outcomes from it. All proof against the harness uses the scripted stubs.
- **No split across the product's two sides.** Agents working in parallel never split across the Rust and Python sides of the product. Here that means: one Agent A writes the verifier cases and then the issuer cases; one Agent B derives the verifier cases and then the issuer cases; never two sessions at once, one on each side.
- **Away from piece 4.** Nothing here runs in or writes to `<workspace>/airlock-wt/*`, and nothing in `airlock/` is changed: `git -C ../airlock status --short` prints nothing before and after every task. Anything the harness cannot yet do is written down as a finding for airlock (Task 16), not patched and not worked round by changing airlock.
- **Sandboxes are shared with piece 4.** The sandbox proof (Task 15) starts sandboxes named `airlock-build-*` and `airlock-test-*` while piece 4 may be testing a sweeper that deletes sandboxes it does not own. Ask the lead for a time when no piece 4 sandbox test is running. A sandbox error (exit status 2) is run again; it is never read as a scenario's result.
- **Python `>=3.14` and `uv`**, as airlock uses. `uv run pytest -q` runs the suite from the repo root. New dependencies beyond `cryptography`, `pyyaml` and `pytest` need a ruling from Andy.
- **Generated files are never edited by hand:** `verifier/scenarios/`, `verifier/fixtures/`, `verifier/airlock.yaml`, the same three under `issuer/`, and `authoring/COVERAGE.md`. Change the case and run the tool again.
- **British spelling and plain words** in prose, comments and commit messages. `licence` the noun, everywhere.

## Rulings made while planning

Decisions the design does not settle. Rows marked **owner** change what Andy would see or what the rest of piece 5 must fit; they are repeated under "Open questions for Andy".

| # | Ruling | Why | What it costs if wrong |
|---|---|---|---|
| R1 | **owner** An issuer refusal is checked by its exit status (1) and by something being printed. Its `code` is **not** checked. Cases that only mean something through the code (two rules broken at once) carry `needs: [refusal-code]`, are derived and agreed like the rest, and are left out of the folder | The refusal is `{"code":…,"message":"<text>"}` with free text, and the harness's `json` match is whole-object equality. See D1 | Until the harness can match named members, an issuer that refuses the right requests with the wrong codes meets AC-07, AC-18 and AC-24. Putting it right later is one change in `generate.py` and a rebuild; the agreed codes are already in the cases |
| R2 | **owner** The AC-02 spread of tampered files (flip, insert, delete at places across the three parts) expects "rejected" (exit status 1), not a named reason | The reason depends on which bit of which base64url character changed. Working it out is verifier logic, which nobody here writes. AC-02 itself only says "reject" | A verifier that rejects a tampered file with a wrong reason passes AC-02. AC-01, AC-12 and AC-23 pin the reasons where they can be read off the recipe |
| R3 | **owner** Every step of an AC-08 case has a 2-second limit, not 1 | The spec gives the verifier 1 second; the harness's clock also covers starting the program in a MicroVM | A verifier that takes between 1 and 2 seconds on some input meets AC-08. A 1-second limit risks failing a correct build on a busy host, which the worker cannot fix |
| R4 | **owner** The entry points are `bin/licence-verify` and `bin/licence-issue` inside the built folder | The manifest has to name a path, and the toy uses `bin/` | The product repos' build commands must put them there. Changing it is one line in `generate.py` and six stub paths |
| R5 | **owner** Agent A runs on Fable 5 and Agent B on Opus 5.5. Neither is Sonnet 5.5, the model the toy lane's worker uses | The design asks for different models. Keeping both readers off the likely worker model means a misreading shared with the worker is less likely to be baked into the tests | If the licence lanes use Opus as the worker, B shares the worker's model. All three are one family; a reader from another family would be a stronger check and is Andy's call (it is the same question as the judge's family) |
| R6 | **owner** The judge rubrics read AC-13 strictly (signing code or a key in test code counts) and read AC-22 as met by `joserfc` or `jwcrypto` when they check through `cryptography` | AC-13 makes no exception for tests. SPEC section 9 names both JOSE libraries as allowed | A worker whose Rust tests sign with a test key fails AC-13 and cannot be told why beyond "not met". A verifier using a named JOSE library might be judged against a narrower reading than Andy means |
| R7 | The signer twin holds no key. The generator signs each expected signing input ahead of time, on the host, and hands the twin a table from the input's SHA-256 to its signature. For an input it has no signature for, the twin returns a fixed 64 bytes of `0xEE` and exit status 0 | The sandbox image has no `cryptography` and no network (D3). A fixed answer rather than a failure, so that an issuer that sends the wrong input prints a wrong licence instead of a refusal | An issuer that checked the signature it was handed would see a bad one for an unexpected input. The spec gives it no public key, so it cannot |
| R8 | The stub "prints one fixed licence" also runs the signer's two calls (`key-id`, then `sign` with the kid it got and the Appendix A signing input) and throws the answers away | No other stub calls the signer, so without this the twin would never be run in a sandbox before a real issuer exists (D5) | The stub is a few lines longer. It still builds nothing |
| R9 | The stub proof asks more than the design: each stub's harness run must end with exit status 1, and no scenario may come back as `error` | A run that judged nothing, or a twin that faulted, would otherwise look like "everything fails, as hoped" | A proof that is a little harder to pass |
| R10 | A hung signer sleeps 14 seconds and its steps have a 20-second limit | The issuer must give up at 10 seconds. A signer still running when the step ends makes the harness report `error`, which stops a run as a fault in the tests instead of failing the criterion | A correct issuer under very heavy load could take more than 20 seconds and fail |
| R11 | Agent B's packet names cases `r1-001`, `r1-002`, … and leaves out each case's id, criteria, `why`, `spec`, `doubt`, `needs` and `hand_derive`, as well as every expected outcome. Input names become `in1`, `in2`, …; file names and arguments stay as written, and the checker holds them to a neutral vocabulary. The cases are in an order shuffled with a seed that the packet's first line and its map record. A packet holds one side only, and the lead reads `tools.cases --scan-packet` on it before it is sent | An id such as `ac04-…-is-expired` gives the answer away, and so would a name, or neighbours that share a criterion | None |
| R12 | A doubt recorded by either agent holds a case back even when the two answers agree, until a decision on it is recorded in `authoring/derivations/rulings.yaml`: a `doubt-cleared` ruling quoting the spec, or a `spec-ambiguous` ruling that Andy has `decided` and B has answered again since. The comparison then treats the doubt as closed; the case file keeps its `doubt` text as the record of what was asked | "A disagreement or ambiguity goes to the owner" | More cases wait on the lead or on Andy |
| R13 | The lead may settle a mismatch alone only when one agent misread and one sentence of `SPEC.md` or `ACS.md`, quoted word for word, settles it; the script checks the quote is in the spec. If both misread, or no one sentence settles it, it goes to Andy | Keeps "never settled silently" mechanical. The lead is the same model as Agent A | A slower loop. Every `b-misread` ruling is listed for Andy in Task 16 |
| R14 | For a `valid` outcome the expected `lid` is read from the built file's payload; exit status and `valid` follow from the outcome. They are not derived separately | The spec fixes them once the outcome is known (section 8.2) | None: the verifier does not recompute `lid` |
| R15 | The machinery is built on `main` in the repo. Agent A works in a separate **clone**, `<workspace>/licence-holdouts-cases`, on branch `track/cases`, made with `git clone --no-local --single-branch` from the Task 2 commit (after its fixes), with no remote left in it. Its cases come back to `main` by `git fetch` from the clone and a merge (Task 12); nothing is ever fetched into the clone. Agent B works in a folder outside the workspace, under `<scratchpad>/5a-reader-b/`, that holds only the spec, `RECIPES.md` and the packet. The dry build goes under `…/scratchpad/5a-dry/` and is deleted as soon as it has been checked | A worktree shares the main repo's objects and refs, so `git show main:…` would reach the builder and B's answers; a clone made before they exist cannot. B's folder has nothing next to it that holds an answer | B's blindness is not enforced by a sandbox. B's dispatch names its working directory and says it may open only files under it; B lists every file it opened; the lead checks the list |
| R16 | One fixture folder per case (`fixtures/<case id>/…`), with nothing shared between cases. Junk files stop at 4 MiB | A case can be rebuilt, moved or dropped alone | The repo holds a few tens of megabytes of fixtures |
| R17 | GitHub Actions is turned off on `floyda/licence-holdouts` when it is created | Nothing here needs it, and a workflow is a way for content to leave | None |
| R18 | `airlock-harness` and `airlock-sandbox` are installed into this repo's own environment as editable path dependencies on `../airlock/harness` and `../airlock/images` | The commands then run from here, on airlock's `main` as it stands, and nothing is written in `airlock/` | If `main` moves (piece 4 merging) the proof is run again; the proof records airlock's commit, the image's harness label, the scorecards' `harness_version` and the hidden tests' hash (Task 15) |
| R19 | Findings for airlock are written in the planning repo, `docs/reviews/2026-12-06-piece5a-airlock-findings.md`, in general terms, with no case content | The roadmap wants every change the demo forces on airlock recorded; that record must not carry hidden-test content | None |
| R20 | One scenario per case, with the case's id (`acNN-words`) and criteria. No generators and no broken builds in these folders yet | The design: fixtures are built ahead of time; broken builds come later from a real build | None |

## Where the design cannot be built as written

Not edited in the design. Each is the smallest change that would make the design true; D1 needs Andy.

| # | The design says | What is wrong | Smallest fix |
|---|---|---|---|
| D1 | Issuer scenarios cover AC-07, AC-12, AC-18 and AC-24, and the comparison checks "the refusal code" | A refusal's `message` is free text and the harness can match a JSON document only whole, so no scenario can check the code today. The codes can still be derived and agreed | Add to "Not testable yet": "the code of an issuer refusal, until the harness can match named members of a JSON document", and record it as an airlock finding (F1). R1 is what this plan does meanwhile |
| D2 | "`authoring/` never uploaded to any sandbox", and also the stubs (which live in `authoring/stubs/`) are "run in a validator sandbox" | The two cannot both hold | "never uploaded to a worker sandbox; a stub's folder alone is handed to a validator sandbox by the proof script" |
| D3 | The signer twin "implements section 4's two calls with a test key" | The image has no `cryptography`, the validator sandbox has no network, and hand-written Ed25519 is not an option | "returns signatures that were made ahead of time with a test key" (R7) |
| D4 | "Agent A and Agent B work at the same time as the builder is written" | B's packet is made from A's cases, so B cannot start until A has finished | "Agent A works at the same time as the builder is written; Agent B follows" |
| D5 | Trivial stubs prove each scenario can fail | No stub in the table calls the signer, so the twin is never run by the proof | R8 |
| D6 | For AC-02, "a spread of tampered copies", with outcomes derived blind | The reason for a flipped bit cannot be derived without doing the verifier's work at the level of base64url bits | R2: these cases expect "rejected" only |

## Who does what

| Tasks | Who | Model | Notes |
|---|---|---|---|
| 1 | Lead, **with Andy** | | Andy's go-ahead to create the private GitHub repo and for the first push |
| 2 | Lead (a fresh implementer, then a fresh reviewer) | any | The contract every later task and both agents work from. Nothing else starts before it is committed |
| 3 to 9 | The machinery track: one fresh implementer and one fresh reviewer per task, in order, on `main` | any | Builder, twin, generator, stubs, packet and comparison, rubrics. These agents never write an expected outcome into a case |
| 10, 11 | **Agent A**, in its own clone `licence-holdouts-cases`, branch `track/cases` | Fable 5 (`model: fable`) | Verifier cases, then issuer cases. **Runs in parallel with Tasks 3 to 9.** Touches only `authoring/cases/verifier/` and `authoring/cases/issuer/` |
| 12 | Lead, then **Agent B** | B: Opus 5.5 (`model: opus`) | Fetch and merge, a dry build, the packets, the blind derivation: verifier first, then issuer, never both at once |
| 13 | Lead, **with Andy** for every clarification; **Agent B** for the bytes pass | | Comparison, the hand derivation of bytes (a second pass), corrections, proposals to Andy, changes in `licence-spec` he approves, re-derivation |
| 14 | Lead (implementer and reviewer) | any | Generate, validate, stub proof on the host |
| 15 | Lead, at a time agreed with whoever runs piece 4 | | Stub proof in validator sandboxes |
| 16 | Lead, **with Andy** for the push | | Coverage, findings, README, final review, push |

What may run in parallel: Tasks 3 to 9 (in order among themselves) beside Tasks 10 and 11 (in order between themselves). Nothing else. Every task's work is checked by a fresh reviewer before the next task on its track starts; the reviewer of Tasks 10 and 11 is on Agent A's model and reads only what Agent A may read.

Tasks that need Andy: **1** (create the repo, first push), **13** (each clarification), **16** (final push). Task 15 needs the lead's word on timing, not Andy's.

## Done when

The design's five items, each with the task and the evidence that proves it.

| # | The design's item | Proved by |
|---|---|---|
| 1 | The licence builder reproduces Appendix A byte for byte | Task 3: `test_appendix_a_byte_for_byte` and the three RFC 8032 vectors pass |
| 2 | Every scenario's expected outcome is agreed by two blind derivations, or settled by a clarification Andy approved; open disagreements are listed and their scenarios are out of the gate | Tasks 12 and 13: `authoring/derivations/comparison.json` gives every case a verdict; `test_only_agreed_cases_are_in_the_folders` passes; every `open` case is listed there with its reason |
| 3 | Both folders pass `airlock-harness validate`, and every scenario fails against at least one trivial stub, in a validator sandbox on today's image | Task 14: `validate` exits 0 for both; `stub-proof-local.json` has no problems. Task 15: `stub-proof-sandbox.json` has no problems, with the image id recorded |
| 4 | Every criterion in `ACS.md` is mapped to scenarios, the judge, "later, with the service" or "not testable yet", with a reason | Task 16: `python -m tools.coverage --check` exits 0 and `authoring/COVERAGE.md` is committed. The table below is the plan's version of it |
| 5 | `licence-holdouts` is a private repo under `floyda`, with `user.email` set to the no-reply address | Task 1: `gh repo view floyda/licence-holdouts --json isPrivate` prints `true`; `test_commits_here_use_the_no_reply_address` passes |

## Coverage

Scenario ids start with the number of their main criterion, so `verifier/scenarios/ac04-*.yaml` are the scenarios for AC-04. A scenario may name further criteria. Tasks 10 and 11 give the families of cases each row must hold.

| Criterion | Where | What checks it | Why not more |
|---|---|---|---|
| AC-01 Trusted keys only | Verifier scenarios | `ac01-*` | |
| AC-02 Any change breaks it | Verifier scenarios | `ac02-*` | The spread checks "rejected", not the reason (R2) |
| AC-03 One device | Verifier scenarios | `ac03-*` | |
| AC-04 Licence window | Verifier scenarios | `ac04-*` | |
| AC-05 Entitlement window | Verifier scenarios | `ac05-*` | |
| AC-06 Inherited window | Verifier scenarios | `ac06-*` | |
| AC-07 Windows inside the licence | Issuer scenarios; service side deferred | `ac07-*` | Refusal seen, code not checked (R1). The service waits for a harness extension |
| AC-08 Never crashes | Verifier scenarios | `ac08-*` | Two-second limit (R3) |
| AC-09 Earlier versions | **Not testable yet** | | Only format version 1 exists |
| AC-10 Clock rollback | Verifier scenarios | `ac10-*` | |
| AC-11 Same request, same licence | Issuer scenarios; service side deferred | `ac11-*` | |
| AC-12 Every rejection has a reason | Verifier scenarios; issuer scenarios in part; service side deferred | verifier `ac12-*`; issuer `ac12-*` (signer failures) | Issuer: refusal seen, code not checked; cases that turn on which code comes first are held back with `needs: [refusal-code]` (R1) |
| AC-13 No private key in the issuer | Issuer scenarios (behaviour) and **judge** (inspection); service side deferred | `ac13-*`; `judge/AC-13.yaml` | "Holds no key, contains no signing code" is about the source, which a black-box test cannot see |
| AC-14 One algorithm | Verifier scenarios | `ac14-*` | |
| AC-15 Size limit | Verifier scenarios | `ac15-*` | That no more than 65537 bytes are read cannot be seen from outside |
| AC-16 Exact bytes | Issuer scenarios | `ac16-*` | |
| AC-17 Strict about the unknown | Verifier scenarios | `ac17-*` | |
| AC-18 Invalid requests refused | Issuer scenarios; service side deferred | `ac18-*` | Refusal seen, code not checked (R1) |
| AC-19 Service errors | **Deferred (service)** | | The harness runs a program to its end; it cannot start a server or send HTTP requests |
| AC-20 Concurrent issuing | **Deferred (service)** | | The harness cannot send several requests at once |
| AC-21 Last time seen | Verifier scenarios | `ac21-*` | The lock file and the rename over the state file cannot be seen from one run at a time; "cannot be saved" is tested only by a state path that can never be written |
| AC-22 Vetted cryptography | **Judge only** | `judge/AC-22.yaml` | It is about what the source contains |
| AC-23 Strict encoding | Verifier scenarios | `ac23-*` | |
| AC-24 Short licences | Issuer scenarios; service side deferred | `ac24-*` | Refusal seen, code not checked (R1) |
| AC-25 Usage errors first | Verifier scenarios | `ac25-*` | A file with no read permission cannot be made by a scenario; a missing file and a folder stand in |

The verifier manifest lists AC-01, 02, 03, 04, 05, 06, 08, 10, 12, 14, 15, 17, 21, 23 and 25; the issuer manifest lists AC-07, 11, 12, 13, 16, 18 and 24. Each lists only the criteria that have a scenario in the folder, so a criterion whose every case is still open is absent until it is settled.

## How the hidden tests are proven with no product

Nothing here needs a verifier or an issuer to exist. Four things stand in for one:

1. **The format.** `uv run airlock-harness validate verifier` and `uv run airlock-harness validate issuer` each print `ok: N scenarios, 0 generated (seed 0), M criteria` and exit 0.
2. **The outcomes.** Two blind derivations agree on every expected outcome (Tasks 12 and 13).
3. **The bytes.** The builder reproduces Appendix A and RFC 8032's vectors (Task 3), and the committed folders equal a rebuild (`python -m tools.generate --check`).
4. **That each scenario can fail.** Each folder is scored against three stubs:

   | Folder | Stub | What it does, whatever it is given |
   |---|---|---|
   | `verifier/` | `verifier-accept` | Prints `{"valid":true,"reason":null,"lid":"AAAA…A" (43 As),"active":[]}` and exits 0 |
   | `verifier/` | `verifier-malformed` | Prints `{"valid":false,"reason":"MALFORMED","lid":null,"active":[]}` and exits 1 |
   | `verifier/` | `verifier-usage` | Prints a line on standard error and exits 2 |
   | `issuer/` | `issuer-silent` | Prints nothing and exits 0 |
   | `issuer/` | `issuer-refuse` | Prints `{"code":"MALFORMED_REQUEST","message":"stub"}` and exits 1 |
   | `issuer/` | `issuer-fixed` | Runs the signer's two calls and ignores the answers, prints the Appendix A licence, exits 0 |

   On the host, for each stub (Task 14 runs all six through `python -m tools.prove_stubs local`):

   ```bash
   uv run airlock-harness run --holdouts verifier --build authoring/stubs/verifier-accept/built \
     --out "$OUT/verifier-accept.json" --build-label verifier-accept
   ```

   In validator sandboxes, for each stub (Task 15 runs all six through `python -m tools.prove_stubs sandbox`):

   ```bash
   uv run airlock-sandbox validate --source authoring/stubs/verifier-accept --build-cmd true --built-dir built \
     --holdouts verifier --out "$OUT/verifier-accept" --label verifier-accept
   ```

   Each must exit with status **1**: the harness ran, judged every scenario, and some criterion is not met. Status 0 would mean a stub met everything; status 2 or 3 that nothing was proved. The proof then fails if any scenario's result is `error`, or if any scenario passes on all three of its folder's stubs. `authoring/derivations/stub-proof-local.json` and `stub-proof-sandbox.json` hold the table of scenario against stub.

What this leaves open is in the design: until a worker's build first passes, a failing scenario may be a wrong test or a wrong build.

## Review Focus

Failures the design implies but does not spell out. Each has a test in the task named.

1. A case is changed after Agent B derived it, and B's old answer is still counted as agreement. The answer carries the hash of the question it answered; a changed question makes it stale and the case `open`. (Task 8: `test_answers_that_cannot_be_compared`, `test_a_later_round_replaces_an_earlier_answer_and_only_stale_cases_are_asked_again`)
2. YAML reads an unquoted `--now` value as a number, or a reason such as `NO` as false, and the case means something other than what its author wrote. The checker refuses any argument, name or code that is not text. (Task 2: `test_yaml_words_that_are_not_text_are_caught`)
3. A scenario checks only something the harness itself put in place, so it passes whatever the program does. The stub proof names it. (Task 7: `test_the_sample_folders_are_proven_by_the_real_harness_and_a_scenario_that_cannot_fail_is_caught`)
4. A recipe quietly does nothing: a replacement whose text is not there, or is there twice; a position past the end of a part; a part named after the file has lost a dot. The builder refuses each. (Task 4: `test_replace_changes_text_that_is_there_exactly_once`, `test_file_ops_refuse_what_they_cannot_do`, `test_a_part_cannot_be_addressed_once_the_file_has_lost_a_dot`)
5. A rebuild on another day gives different fixtures, so the hidden tests' hash moves for no reason. Recipes hold no time and no unseeded randomness, and a repo test fails when the committed folders differ from a rebuild. (Task 4: `test_the_same_recipe_gives_the_same_bytes`; Task 6: `test_the_committed_folders_are_exactly_a_rebuild`)
6. A test key's secret is copied into a folder that a sandbox is given. A repo test searches `verifier/`, `issuer/` and `judge/` for every secret in three encodings. (Task 6: `test_no_test_key_secret_is_in_a_folder_that_leaves_authoring`)

## File structure

```
licence-holdouts/
  README.md                      what this repo is, and who must never see it          Task 1
  pyproject.toml  uv.lock  .gitignore                                                  Task 1
  verifier/                      hidden-tests folder: airlock.yaml, scenarios/, fixtures/   generated, Task 14
  issuer/                        hidden-tests folder: the same three                        generated, Task 14
    twins/signer                 the signer twin (written by hand)                     Task 5
  judge/AC-13.yaml  AC-22.yaml   the judge's rubrics                                   Task 9
  authoring/
    README.md                    how to rebuild and re-prove everything                Task 16
    COVERAGE.md                  generated                                             Task 16
    builder/encode.py            base64url, canonical JSON, licence ID                 Task 3
    builder/keys.py              the test keys: load, sign, public key                 Task 3
    builder/recipe.py            issue a licence (Task 3); recipes into bytes (Task 4)
    tools/cases.py               read and check case files; the question B is asked    Task 2
    tools/generate.py            cases into scenarios, fixtures and manifests          Task 6
    tools/prove_stubs.py         score the stubs; fail a scenario that cannot fail     Task 7
    tools/packet.py              Agent B's packet                                      Task 8
    tools/compare.py             field-by-field comparison and verdicts                Task 8
    tools/coverage.py            COVERAGE.md                                           Task 9
    cases/RECIPES.md             the contract: what a case and a recipe may say        Task 2
    cases/verifier/*.yaml        Agent A's verifier cases                              Task 10
    cases/issuer/*.yaml          Agent A's issuer cases                                Task 11
    derivations/packet/          round-N.map.json: which packet id is which case       Task 12
    derivations/b/               round-N.yaml: Agent B's answers                       Task 12
    derivations/rulings.yaml     the lead's rulings, each quoting the spec             Task 13
    derivations/clarifications/  proposals put to Andy, and his decisions              Task 13
    derivations/comparison.json  every case's verdict                                  Task 13
    derivations/stub-proof-*.json                                                      Tasks 14, 15
    stubs/<name>/built/bin/…     the six trivial builds                                Task 7
    keys/<kid>.json              test key seeds                                        Task 3
    tests/                       one test file per module, plus samples.py
```

Throughout, `H` is `<workspace>/licence-holdouts` and commands run from `H` unless a step says otherwise. Tools are run as modules from `H/authoring`: `(cd authoring && uv run python -m tools.generate)`.

---
### Task 1: The repo (with Andy)

**Files:**
- Create: `H/README.md`, `H/pyproject.toml`, `H/.gitignore`, `H/uv.lock` (made by `uv sync`)
- Test: `H/authoring/tests/test_setup.py`

**Interfaces:**
- Consumes: the `airlock/` checkout beside this repo, read-only; `gh`, logged in as `floyda`.
- Produces: the repo at `H` on branch `main`, with `user.email` set; the commands `uv run pytest -q`, `uv run airlock-harness` and `uv run airlock-sandbox` working from `H`; `pythonpath = ["authoring"]` for tests, so later tasks import `builder` and `tools`.

- [ ] **Step 1: Make the local repo and set the commit address before anything is committed**

```bash
mkdir <workspace>/licence-holdouts
cd <workspace>/licence-holdouts
git init -b main
git config user.email 2824846+floyda@users.noreply.github.com
git config user.email
git -C ../airlock status --short
```

Expected: the second-last command prints `2824846+floyda@users.noreply.github.com`; the last prints nothing. The planning repo ignores every folder but `docs/` and `tools/`, so this folder does not show up in its `git status`.

- [ ] **Step 2: Write the failing test**

Create `authoring/tests/test_setup.py`:

```python
"""The repo is set up as the plan's Global Constraints say."""
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NO_REPLY = "2824846+floyda@users.noreply.github.com"


def test_commits_here_use_the_no_reply_address():
    done = subprocess.run(["git", "-C", str(ROOT), "config", "--local", "user.email"], capture_output=True, text=True)
    assert done.stdout.strip() == NO_REPLY


def test_there_is_no_link_anywhere_in_the_repo():
    links = [os.path.join(folder, name) for folder, dirs, files in os.walk(ROOT) if ".venv" not in folder and ".git" not in folder
             for name in (*dirs, *files) if os.path.islink(os.path.join(folder, name))]
    assert links == []


def test_the_harness_comes_from_the_airlock_checkout_beside_this_repo():
    done = subprocess.run(["airlock-harness", "--version"], capture_output=True, text=True)
    assert done.returncode == 0 and done.stdout.startswith("airlock-harness ")
    import airlock_harness
    assert Path(airlock_harness.__file__).resolve().is_relative_to(ROOT.parent / "airlock" / "harness")


def test_nothing_built_or_cached_can_be_committed():
    ignored = (ROOT / ".gitignore").read_text(encoding="utf-8").split()
    assert {".venv/", "__pycache__/", ".pytest_cache/"} <= set(ignored)
```

- [ ] **Step 3: Run it to see it fail**

Run: `uv run --no-project --with pytest pytest -q authoring/tests/test_setup.py`
Expected: FAIL. `test_the_harness_comes_from_the_airlock_checkout_beside_this_repo` fails with `FileNotFoundError: ... 'airlock-harness'`, and `test_nothing_built_or_cached_can_be_committed` with `FileNotFoundError: ... .gitignore`.

- [ ] **Step 4: Write the project files**

Create `pyproject.toml`:

```toml
[project]
name = "licence-holdouts"
version = "0.1.0"
description = "Hidden tests for the licence demo, and the tools that make and prove them"
requires-python = ">=3.14"
dependencies = ["cryptography>=46", "pyyaml>=6.0.2"]

[dependency-groups]
dev = ["pytest>=8", "airlock-harness", "airlock-sandbox"]

[tool.uv]
package = false

[tool.uv.sources]
airlock-harness = { path = "../airlock/harness", editable = true }
airlock-sandbox = { path = "../airlock/images", editable = true }

[tool.pytest.ini_options]
testpaths = ["authoring/tests"]
pythonpath = ["authoring"]
markers = ["sandbox: needs a running OpenShell gateway and the airlock image (slow)"]
addopts = "-m 'not sandbox'"
```

Create `.gitignore`:

```
.venv/
__pycache__/
.pytest_cache/
*.pyc
.DS_Store
```

Create `README.md`:

```markdown
# licence-holdouts

The hidden tests for the licence demo. **Private. A worker never sees this repo.**

Nothing here is ever copied into a worker sandbox or an image, pasted into a ticket or a prompt, put in `licence-spec`, or shown in an artifact. A lane's `holdouts` setting points at `verifier/` or `issuer/`, and the validator sandbox is given that one folder and nothing else.

| Folder | What it is |
|---|---|
| `verifier/` | Hidden tests for `licence-verify`, in airlock's format. Generated. |
| `issuer/` | Hidden tests for `licence-issue`, in airlock's format. Generated, except `twins/signer`. |
| `judge/` | One rubric for each criterion that is judged by reading the product's source. |
| `authoring/` | How the hidden tests are made and proven. See `authoring/README.md`. |

There is no reference implementation of the product here, on purpose. Expected outcomes are read off the specification twice, by two readers who cannot see each other's answers.

The keys in `authoring/keys/` are test keys, made for this repo and used nowhere else.
```

- [ ] **Step 5: Install, and check that nothing was written in `airlock/`**

```bash
uv sync
uv run pytest -q
git -C ../airlock status --short
```

Expected: `4 passed`; the last command prints nothing. If it prints anything, stop: remove what was written, and tell the lead before going on.

- [ ] **Step 6: Commit**

```bash
git add README.md pyproject.toml uv.lock .gitignore authoring/tests/test_setup.py
git commit -m "The repo: what it is, who must never see it, and airlock's harness on hand" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
git log -1 --format='%ae'
```

Expected: `2824846+floyda@users.noreply.github.com`.

- [ ] **Step 7: STOP. Ask Andy for the go-ahead to create the private GitHub repo and push this one commit**

Say exactly what will happen: a new **private** repo `floyda/licence-holdouts`, GitHub Actions turned off on it, and one push of `main`, which holds the four files above and no test content. Wait for his answer. He agreed in principle when he approved the design; this step still needs his word now.

- [ ] **Step 8: With his go-ahead, create it, turn Actions off, push, and check it is private**

```bash
gh repo create floyda/licence-holdouts --private --source . --remote origin \
  --description "Hidden tests for the licence demo. Private."
gh api -X PUT repos/floyda/licence-holdouts/actions/permissions -F enabled=false
git push -u origin main
gh repo view floyda/licence-holdouts --json isPrivate,visibility,nameWithOwner
gh api repos/floyda/licence-holdouts/actions/permissions --jq .enabled
```

Expected: `{"isPrivate":true,"nameWithOwner":"floyda/licence-holdouts","visibility":"PRIVATE"}` and `false`. If `isPrivate` is anything but `true`, delete nothing and tell Andy at once.

No later task pushes. The next push is Task 16, again with Andy's go-ahead.

---

### Task 2: The contract: what a case and a recipe may say

Everything after this task is written against `RECIPES.md`: the builder implements it, Agent A writes cases in it, Agent B reads cases through it. The checker knows the shape of a case and nothing about how its inputs are built, so Agent A can use it in a clone that has no builder.

**Amended after review.** The listings below are this task as first planned. Two review rounds changed it, and the committed `RECIPES.md`, `tools/cases.py`, `tests/samples.py` and `tests/test_cases.py` are what binds every later task. What changed, and what later tasks rely on:

- Names are neutral, and the checker refuses any other. An input name is one of `licence`, `keys`, `state`, `request`, `data`, `out`, `file`, `dir` or `signer`, with up to three digits after it. A file name in `files` or `save_stdout` is built the same way, with an optional `.jws`, `.json`, `.txt` or `.bin`, inside neutral folders, and an argument that names a working-folder file gives exactly such a name, as `name`, `./name`, `{work}/name`, `--option name` or `--option=name`. A `random` seed is a whole number; an `ent_fill` prefix is one or two lower-case letters.
- `question(case)` renames input identifiers only (`in1`, `in2`, … in the order of `inputs`). It leaves file names and arguments as written and holds no `hand_derive`. `case_hash` is taken over that question. `RECIPES.md` ends with "The second pass": the hand derivation of bytes, asked after the first comparison (Tasks 8 and 13).
- A doubt that the spec does not settle goes to Andy whatever the answers; one that a sentence of the spec settles is cleared by the lead quoting it (Task 13).
- `scan_packet(packet) -> list[str]` lists every outcome word, word start or reason code in a packet's names and text, and where it is; it over-reports on purpose. `python -m tools.cases --scan-packet FILE` prints that list and exits 0, or exits 1 when the file cannot be read; it never refuses a packet, the lead reads it.
- `check_expect(side, expect, answer=False)`: with `answer=True` (the second reader's answer) a reason is never `any`, and a `licence` may also carry `header`, `payload` and `lid` as text.
- A case that names AC-08 has `timeout: 2` on every step.
- `reason: any` is checked on exit status and `last_seen_after`, and compared on those only; the second reader still names a reason, which is recorded and not compared.
- A `licence` outcome is the header and payload of section 6.3 for the step's request and for the key ID that `key-id` printed, followed by the signature that `sign` printed: by default the one `sign.current_key` makes, or the bytes of `sign.signature`.
- The test key `hk-outsider` is called `hk-3`. The file op and `before_signing` change `dirty_last_char` is called `next_last_char`.
- `{random: [SEED, COUNT]}` is the first COUNT bytes of SHA-256(`SEED:0`), SHA-256(`SEED:1`), … joined, each text being the seed's digits, a colon and the block number, in ASCII.
- The sample `EXAMPLE` saves its output as `out1.jws`.

**Files:**
- Create: `authoring/cases/RECIPES.md`, `authoring/tools/__init__.py` (empty), `authoring/tools/cases.py`
- Test: `authoring/tests/samples.py`, `authoring/tests/test_cases.py`

**Interfaces:**
- Consumes: nothing from earlier tasks but the project set-up.
- Produces, in `tools.cases`:
  - `ROOT: Path` (the repo), `CASES: Path`, `SIDES: dict[str, str]` (`{"verifier": "licence-verify", "issuer": "licence-issue"}`), `CRITERIA: dict[str, list[str]]`, `REASONS`, `CODES`
  - `check_case(case: object, stem: str | None = None) -> list[str]`
  - `check_expect(side: str, expect: object) -> list[str]`
  - `load_all(folder: Path = CASES) -> dict[str, dict]`, keyed `"<side>/<id>"`; raises `ValueError` listing every problem
  - `question(case: dict) -> dict` and `case_hash(case: dict) -> str` (`"sha256:<hex>"`)
  - command: `(cd authoring && uv run python -m tools.cases)` prints `ok: N cases`, or the problems and exit status 1
- Produces, in `authoring/tests/samples.py`: the sample cases `WINDOW`, `FLIPPED`, `NO_ARGS`, `EXAMPLE`, `NOT_JSON`, `ALL`, and `fresh(case)`, `by_name(*cases)`. Their expected outcomes are the ones Appendix A of `SPEC.md` states, so they give nothing away.

- [ ] **Step 1: Write the contract**

Create `authoring/cases/RECIPES.md`:

````markdown
# Cases and recipes

This file is the whole contract between the people who write cases, the people who derive their outcomes, and the builder that turns them into files. It says what a case may contain and exactly what each word makes. It says nothing about what a verifier or an issuer should do with the result: that is in `SPEC.md`, and only there.

## A case

One YAML file, `authoring/cases/verifier/<id>.yaml` or `authoring/cases/issuer/<id>.yaml`.

```yaml
id: ac04-some-words            # acNN-lower-case-words; NN is the first criterion; also the file's name
side: verifier                 # verifier or issuer
criteria: [AC-04, AC-12]       # the criteria this case tests, the main one first
spec: ["5.2 check 14", "2"]    # the SPEC.md sections the expected outcome rests on
why: One sentence saying what the case is for.
doubt: ""                      # optional: say here if SPEC.md seems to read two ways
needs: []                      # optional: [refusal-code] if the case only means something once a refusal's code can be checked
hand_derive: false             # optional, issuer only: true asks the second reader to work the bytes out by hand
signer: {...}                  # optional, issuer only: how the signer behaves (below)
inputs:                        # name -> recipe; each recipe makes one file
  licence: {kind: licence, base: standard}
  keys: {kind: keyset, keys: [hk-1, hk-2]}
steps:                         # run in order, in one working folder that starts empty
  - args: ["--file", "licence.jws", "--keys", "keys.json", "--device-id", "unit-7F3A", "--now", "1790000000", "--state", "state.json"]
    files: {licence.jws: licence, keys.json: keys}   # name in the working folder <- input name
    timeout: 2                 # optional, whole seconds; the default is 10
    save_stdout: first.jws     # optional: keep what the program printed, as a file, for a later step
    expect: {...}              # the expected outcome (below)
```

Rules that are easy to trip over:

- Every argument is text. Write `"1790000000"`, not `1790000000`.
- A file put in place by `files` is written before its step runs and stays for later steps; naming it again in a later step puts the original bytes back. There is no way to make a file unreadable or to set its permissions. A path inside a folder (`dir/licence.jws`) creates the folder.
- A step cannot check that a file is absent. To show that a state file was not written, add a step whose outcome would differ if it had been.
- The program runs with the working folder as its current directory. `{work}` in an argument becomes that folder's absolute path. In an issuer case, `{twin:signer}` becomes the path of the signer.
- Every step of a case that tests AC-08 has `timeout: 2`: one second for the program, as `SPEC.md` section 8.2 allows it, and one for starting it in a sandbox.

## Expected outcomes

**Verifier.** Exactly one of:

```yaml
expect: {outcome: valid, active: ["alpha", "bravo"], last_seen_after: 1790000000}
expect: {outcome: rejected, reason: EXPIRED, last_seen_after: 1795000000}
expect: {outcome: usage_error}
```

- `valid` means exit status 0 and the result `{"valid":true,"reason":null,"lid":<the lid in the file's payload>,"active":[...]}`. `active` is the full list, in the order the verifier must print it.
- `rejected` means exit status 1 and the result `{"valid":false,"reason":"<reason>","lid":null,"active":[]}`. `reason` is a verifier reason code from `SPEC.md` section 7.
- `reason: any` means "rejected, and the reason depends on which byte was changed". Use it only for a file changed with `flip_bit`, `insert` or `delete` at a place whose effect cannot be read off the recipe. Only the exit status is then checked.
- `usage_error` means exit status 2, a message on standard error and nothing on standard output.
- `last_seen_after` is what the state file named by `--state` holds once the step is over: a whole number, or `none` when no state file exists. It is required for `valid` and `rejected`, and may be left out for `usage_error`.

**Issuer.** Exactly one of:

```yaml
expect: {outcome: licence, signer_calls: [key-id, sign]}
expect: {outcome: refusal, code: BAD_WINDOW, signer_calls: []}
expect: {outcome: usage_error, signer_calls: []}
```

- `licence` means exit status 0 and exactly the licence file `SPEC.md` section 6.3 describes for that step's request and the signer's key, with no trailing newline. The builder makes the expected bytes; nobody writes them in a case.
- `refusal` means exit status 1 and the refusal object with that `code`, an issuer reason code from `SPEC.md` section 7.
- `signer_calls` is the calls the issuer must have made to the signer during that step, in order: `[]`, `[key-id]` or `[key-id, sign]`. A `sign` call is checked to carry the key ID that `key-id` returned and exactly the signing input.

## Test keys

| Name | Key ID | Used for |
|---|---|---|
| `hk-1` | `hk-1` | Signs the `standard` and `bare` licences. The signer's key unless a case says otherwise. |
| `hk-2` | `hk-2` | A second key, for key sets of more than one key and for a changed signer key. |
| `hk-outsider` | `hk-outsider` | A key that is in no key set unless a case puts it there. |
| `rfc8032-test1` | `rfc8032-test1` | The key of `SPEC.md`, Appendix A. |

## Base licences and requests

A base is a request and the key that signs the licence issued from it. As a licence it is the file `SPEC.md` section 6.3 describes for that request and key. As a request it is the text shown, byte for byte.

| Base | Key | Request |
|---|---|---|
| `appendix-a` | `rfc8032-test1` | `{"dev":"device-0001","nbf":1767225600,"exp":1769904000,"ent":[{"name":"export-pdf"},{"name":"beta-sync","nbf":1767225600,"exp":1767830400}]}` |
| `standard` | `hk-1` | `{"dev":"unit-7F3A","nbf":1790000000,"exp":1795000000,"ent":[{"name":"charlie","nbf":1792000000,"exp":1795000000},{"name":"alpha"},{"name":"bravo","nbf":1790000000,"exp":1791000000}]}` |
| `bare` | `hk-1` | `{"dev":"unit-7F3A","nbf":1790000000,"exp":1795000000,"ent":[]}` |

So the `standard` licence's header is `{"alg":"Ed25519","kid":"hk-1","typ":"licence+jws"}` and its payload has `v` 1, `dev` `unit-7F3A`, `nbf` 1790000000, `exp` 1795000000, and three entitlements in this order: `alpha` (no window), `bravo` (1790000000 to 1791000000), `charlie` (1792000000 to 1795000000).

## Recipes

A recipe is a mapping with a `kind`. A word not listed for its kind is refused, and so is anything the builder cannot do exactly as asked: it never guesses.

### Bytes values

Wherever a recipe takes bytes, write plain text, or one of:

| Form | Makes |
|---|---|
| `{text: "abc"}` | The text, as UTF-8. |
| `{hex: "00ff"}` | Those bytes. |
| `{repeat: [VALUE, 3]}` | The bytes value repeated. |
| `{random: [SEED, COUNT]}` | COUNT bytes that look random and are the same every time for the same SEED. |
| `{concat: [VALUE, VALUE, ...]}` | The values joined. |

### Edits and replacements

`edits` change a JSON value before it is written out. Each is one of:

| Edit | Does |
|---|---|
| `{set: ["exp", 1700000000]}` | Sets a member. The path uses `/` between names and positions: `ent/0/name`, `keys/1/x`. Setting the position just past the end of a list adds to it. The value may be any JSON value except a number with a fraction. |
| `{delete: "ent/1/nbf"}` | Removes a member or a list entry. |
| `{ent_fill: [65, "e"]}` | Replaces `ent` with that many entries with no window, named `e000`, `e001`, ... in that order. |

A `replace` is a list of `[find, with]` pairs applied, in order, to the JSON **text** after the edits. `find` must be in the text exactly once. Use it for what a JSON value cannot say: `[['"v":1', '"v":1.0']]`, a member written twice, a number of 400 digits, extra whitespace.

### `kind: licence`

Built in this order:

1. **The request.** `base: NAME`, or `request: {...}` with an optional `key:` (default `hk-1`). The payload starts as section 6.3 gives it for that request: `v`, `lid`, `dev`, `nbf`, `exp`, `ent` (sorted). The header starts as `{"alg":"Ed25519","kid":"<the key's ID>","typ":"licence+jws"}`.
2. **The payload text.** `payload_edits`, then written in canonical form, then `payload_replace`. Or `payload_raw: BYTES` on its own, to give the payload's bytes outright. The `lid` is **not** worked out again after an edit.
3. **The header text.** `header_edits`, `header_replace`, or `header_raw`, in the same way.
4. **`pad_file_to: N`.** Spaces are added straight after the payload's opening `{` (and, when the arithmetic needs it, up to two after the header's) so that the finished file is exactly N bytes. The JSON values do not change.
5. **Encoding.** Each text is encoded as base64url with no padding.
6. **`before_signing`**, a list of changes to the encoded `header` or `payload` part: `{append: [PART, "text"]}`, `{replace: [PART, "text"]}`, `{dirty_last_char: PART}`. The signature will cover the parts as changed.
7. **The signature.** By default the request's key signs `header "." payload` as they now stand. `sign_with: NAME` signs with another test key and leaves the header alone. `signature: BYTES` puts those bytes there instead, encoded as base64url. `signature_text: "..."` puts that text there as it is (it may be empty).
8. **`file_ops`**, a list of changes to the finished file's bytes, in order. Nothing is signed again.

| File op | Does |
|---|---|
| `{flip_bit: [PART, WHERE, BIT]}` | Flips one bit (0 is the lowest, 7 the highest) of one byte. |
| `{insert: [PART, WHERE, BYTES]}` | Inserts bytes before that position. |
| `{delete: [PART, WHERE, COUNT]}` | Removes COUNT bytes starting there. |
| `{dirty_last_char: PART}` | Replaces the part's last character with the next one in the base64url alphabet. That sets one of the bits section 3.2 says must be zero, and still decodes to the same bytes. Refused when the part's length is a multiple of 4, because then no bit is unused. The signature part, at 86 characters, always qualifies. |

PART is `header`, `payload`, `signature` (the text between the dots, as the file stands when the op runs) or `file` (all of it). WHERE is `first`, `middle` (position length ÷ 2, rounded down), `last`, a position counted from 0, or, for `insert` only, `end` (after the last byte). A part can be named only while the file still has exactly two dots.

### `kind: keyset`

`keys: [NAME, ...]` makes `{"keys":[...]}` with one entry for each test key, in that order, each with `kty`, `crv`, `kid` and `x`, written in canonical form. `edits` and `replace` then apply. `keys: []` makes `{"keys":[]}`.

### `kind: state`

`last_seen: N` makes `{"last_seen":N}`. `replace` then applies. For a state file of any other shape use `kind: raw`.

### `kind: request`

`base: NAME` or `value: {...}`, then `edits`. The result is written as compact JSON with its members **in the order given** (not sorted), then `replace` applies. A number with a fraction in `value` is written as it stands.

### `kind: raw`

`bytes: BYTES`, and nothing else. For junk, for empty files, and for anything the other kinds cannot make.

## The signer

In an issuer case the signer is a stand-in that behaves exactly as described here. Without a `signer` entry it is a correct signer whose current key is `hk-1`.

```yaml
signer:
  key: hk-2                    # the current key (default hk-1)
  key_id: {stdout: BYTES, exit: 1, sleep: 14}
  sign:   {stdout: BYTES, exit: 1, sleep: 14, current_key: hk-2, signature: BYTES}
```

- **`key-id`** waits `sleep` seconds (default 0, at most 14), prints `stdout` (default: the current key's ID and one newline) and exits with `exit` (default 0).
- **`sign <kid>`** reads its input to the end. If `<kid>` is not the ID of `current_key` (default: the same key as `key`), it prints nothing on standard output and exits 1: this is how a key that changed between the two calls looks. Otherwise it waits `sleep` seconds, prints `stdout` and exits with `exit`. By default it prints the correct signature of its input by the current key, in base64url, and one newline. `signature: BYTES` makes it print those bytes in base64url and a newline instead, whatever it was given.
- `stdout` must be text; it is printed exactly, with no newline added.
- A case whose signer sleeps has `timeout: 20` on every step, so that the step outlasts the signer.
- Whatever the signer writes to standard error is not part of a case.
- A signer command that cannot be started needs no `signer` entry: point `--signer-cmd` at `{work}/no-such-signer`, or at a file put there by `files` (which is never executable).

## What the second reader is given and returns

The second reader gets this file, `SPEC.md`, `ACS.md` and `packet.yaml`: each case's `side`, `inputs`, `signer` and its steps' `args`, `files` and `save_stdout`, under an id that says nothing. They return `answers.yaml`, shaped like `answers-template.yaml`:

```yaml
r1-007:
  hash: "sha256:..."           # copied from the packet, unchanged
  steps:                       # one expected outcome for each step, in the forms above
    - {outcome: rejected, reason: EXPIRED, last_seen_after: 1795000000}
  cites: ["5.2 check 14", "2"] # the SPEC.md sections the answer rests on
  doubt: ""                    # say here if SPEC.md reads two ways, and give both readings
```

For a case marked `hand_derive: true`, each step whose outcome is `licence` also carries three more members, worked out from `SPEC.md` alone: `header` and `payload` (the exact JSON text of each, before encoding) and `lid`.
````

- [ ] **Step 2: Write the sample cases and the failing tests**

Create `authoring/tests/samples.py`:

```python
"""Sample cases for the tools' tests. Their expected outcomes are the ones SPEC.md, Appendix A, states."""
import copy

VERIFY = ["--file", "licence.jws", "--keys", "keys.json", "--device-id", "device-0001", "--state", "state.json"]

WINDOW = {
    "id": "ac04-example-window", "side": "verifier", "criteria": ["AC-04", "AC-05"],
    "spec": ["Appendix A"], "why": "The worked example at the start and at the end of its window.",
    "inputs": {"licence": {"kind": "licence", "base": "appendix-a"},
               "keys": {"kind": "keyset", "keys": ["rfc8032-test1"]}},
    "steps": [
        {"args": [*VERIFY, "--now", "1767225600"], "files": {"licence.jws": "licence", "keys.json": "keys"},
         "expect": {"outcome": "valid", "active": ["beta-sync", "export-pdf"], "last_seen_after": 1767225600}},
        {"args": [*VERIFY, "--now", "1769904000"], "timeout": 2,
         "expect": {"outcome": "rejected", "reason": "EXPIRED", "last_seen_after": 1769904000}},
    ],
}
FLIPPED = {
    "id": "ac02-example-flipped", "side": "verifier", "criteria": ["AC-02"], "spec": ["3.6"],
    "why": "One bit of the worked example changed.",
    "inputs": {"licence": {"kind": "licence", "base": "appendix-a", "file_ops": [{"flip_bit": ["payload", "middle", 0]}]},
               "keys": {"kind": "keyset", "keys": ["rfc8032-test1"]}},
    "steps": [{"args": [*VERIFY, "--now", "1767225600"], "files": {"licence.jws": "licence", "keys.json": "keys"},
               "expect": {"outcome": "rejected", "reason": "any", "last_seen_after": "none"}}],
}
NO_ARGS = {
    "id": "ac25-no-arguments", "side": "verifier", "criteria": ["AC-25"], "spec": ["8"],
    "why": "No arguments at all.", "inputs": {}, "steps": [{"args": [], "expect": {"outcome": "usage_error"}}],
}
ISSUE = ["--request", "request.json", "--signer-cmd", "{twin:signer}"]
EXAMPLE = {
    "id": "ac16-example", "side": "issuer", "criteria": ["AC-16", "AC-11"], "spec": ["6.3", "Appendix A"],
    "why": "The worked example, issued from its request.", "hand_derive": True, "signer": {"key": "rfc8032-test1"},
    "inputs": {"request": {"kind": "request", "base": "appendix-a"}},
    "steps": [{"args": ISSUE, "files": {"request.json": "request"}, "save_stdout": "first.jws",
               "expect": {"outcome": "licence", "signer_calls": ["key-id", "sign"]}}],
}
NOT_JSON = {
    "id": "ac18-not-json", "side": "issuer", "criteria": ["AC-18"], "spec": ["6.2 check 1"],
    "why": "A readable request that is not JSON.", "inputs": {"request": {"kind": "raw", "bytes": "not json"}},
    "steps": [{"args": ISSUE, "files": {"request.json": "request"},
               "expect": {"outcome": "refusal", "code": "MALFORMED_REQUEST", "signer_calls": []}}],
}
ALL = [WINDOW, FLIPPED, NO_ARGS, EXAMPLE, NOT_JSON]


def fresh(case: dict) -> dict:
    return copy.deepcopy(case)


def by_name(*cases: dict) -> dict[str, dict]:
    return {f"{case['side']}/{case['id']}": fresh(case) for case in (cases or ALL)}
```

Create `authoring/tests/test_cases.py`:

```python
"""The case checker: a well-formed case passes, and each kind of slip is named."""
import pytest
import yaml

from tools import cases
from samples import ALL, EXAMPLE, NOT_JSON, WINDOW, fresh


@pytest.mark.parametrize("case", ALL, ids=lambda case: case["id"])
def test_the_samples_are_well_formed(case):
    assert cases.check_case(case, case["id"]) == []


def broken(case, change):
    case = fresh(case)
    change(case)
    return " | ".join(cases.check_case(case, case.get("id") if isinstance(case, dict) else None))


@pytest.mark.parametrize("change, says", [
    (lambda c: c.update(colour="red"), "unknown word colour"),
    (lambda c: c.pop("why"), "why is missing"),
    (lambda c: c.update(side="service"), "side is verifier or issuer"),
    (lambda c: c.update(id="AC04-Window"), "id is acNN"),
    (lambda c: c.update(id="ac05-example-window"), "starts with the number of the first criterion"),
    (lambda c: c.update(criteria=["AC-04", "AC-16"]), "AC-16 is not a criterion the verifier folder tests"),
    (lambda c: c.update(criteria=["AC-04", "AC-04"]), "each once"),
    (lambda c: c.update(spec=[]), "spec is a list"),
    (lambda c: c.update(why=" "), "why says"),
    (lambda c: c.update(needs=["magic"]), "needs is a list from"),
    (lambda c: c.update(signer={}), "only an issuer case has a signer"),
    (lambda c: c.update(inputs={"licence": "appendix-a"}), "inputs maps a name to a recipe"),
    (lambda c: c.update(steps=[]), "at least one step"),
    (lambda c: c["steps"][0].update(args=["--now", 1767225600]), "every argument is text"),
    (lambda c: c["steps"][0].update(files={"licence.jws": "missing"}), "no input named 'missing'"),
    (lambda c: c["steps"][0].update(timeout=0), "timeout is 1 to 60"),
    (lambda c: c["steps"][0].update(env={"A": "b"}), "step 1: unknown word env"),
    (lambda c: c["steps"][0]["expect"].update(outcome="accepted"), "outcome is valid, rejected or usage_error"),
    (lambda c: c["steps"][0]["expect"].update(active="beta-sync"), "active is a list of names"),
    (lambda c: c["steps"][0]["expect"].pop("last_seen_after"), "last_seen_after is a whole number or none"),
    (lambda c: c["steps"][0]["expect"].update(last_seen_after=True), "last_seen_after is a whole number or none"),
    (lambda c: c["steps"][0]["expect"].update(reason="EXPIRED"), "step 1: unknown word reason"),
    (lambda c: c["steps"][1]["expect"].update(reason="LATE"), "not a verifier reason code"),
    (lambda c: c["steps"][1]["expect"].update(reason=False), "not a verifier reason code"),
])
def test_slips_in_a_verifier_case_are_named(change, says):
    assert says in broken(WINDOW, change)


@pytest.mark.parametrize("case, change, says", [
    (NOT_JSON, lambda c: c["steps"][0]["expect"].update(code="MALFORMED"), "not an issuer reason code"),
    (NOT_JSON, lambda c: c["steps"][0]["expect"].update(signer_calls=["sign"]), "signer_calls is"),
    (NOT_JSON, lambda c: c["steps"][0]["expect"].pop("signer_calls"), "signer_calls is"),
    (EXAMPLE, lambda c: c["steps"][0]["expect"].update(signer_calls=["key-id"]), "exactly [key-id, sign]"),
    (EXAMPLE, lambda c: c["steps"][0]["expect"].update(outcome="valid"), "outcome is licence, refusal or usage_error"),
    (EXAMPLE, lambda c: c.update(signer={"mode": "ok"}), "signer: unknown word mode"),
    (EXAMPLE, lambda c: c.update(signer={"sign": {"exit": 70}}), "never 70"),
    (EXAMPLE, lambda c: c.update(signer={"key_id": {"sleep": 15}}), "sleep is 0 to 14"),
    (EXAMPLE, lambda c: c.update(signer={"key_id": {"signature": "x"}}), "signer.key_id: unknown word signature"),
    (EXAMPLE, lambda c: c.update(signer={"sign": {"stdout": "x", "signature": "y"}}), "at most one of stdout and signature"),
    (EXAMPLE, lambda c: c.update(hand_derive="yes"), "hand_derive is true or false"),
    (EXAMPLE, lambda c: c.update(signer={"sign": {"sleep": 14}}), "step 1: a case whose signer sleeps has timeout: 20"),
])
def test_slips_in_an_issuer_case_are_named(case, change, says):
    assert says in broken(case, change)


def test_a_slow_signer_with_the_longer_time_limit_is_well_formed():
    case = fresh(EXAMPLE)
    case["signer"] = {"key_id": {"sleep": 14}}
    case["steps"][0]["timeout"] = 20
    assert cases.check_case(case, case["id"]) == []


def test_yaml_words_that_are_not_text_are_caught():
    # Unquoted, YAML reads 1767225600 as a number and NO as false.
    case = yaml.safe_load("args: [--now, 1767225600]\nexpect: {outcome: rejected, reason: NO, last_seen_after: none}\n")
    problems = cases.check_case({**fresh(WINDOW), "steps": [case]}, WINDOW["id"])
    assert any("every argument is text" in problem for problem in problems)
    assert any("not a verifier reason code" in problem for problem in problems)


def write_cases(folder, *items):
    for case in items:
        path = folder / case["side"] / f"{case['id']}.yaml"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(yaml.safe_dump(case, sort_keys=False), encoding="utf-8")


def test_load_all_reads_both_folders_and_lists_every_problem(tmp_path):
    write_cases(tmp_path, *ALL)
    assert sorted(cases.load_all(tmp_path)) == sorted(f"{case['side']}/{case['id']}" for case in ALL)
    wrong_side = {**fresh(NOT_JSON), "side": "issuer"}
    (tmp_path / "verifier" / "ac18-not-json.yaml").write_text(yaml.safe_dump(wrong_side), encoding="utf-8")
    (tmp_path / "issuer" / "ac16-renamed.yaml").write_text(yaml.safe_dump(fresh(EXAMPLE)), encoding="utf-8")
    (tmp_path / "issuer" / "ac99-broken.yaml").write_text("id: [", encoding="utf-8")
    with pytest.raises(ValueError) as caught:
        cases.load_all(tmp_path)
    text = str(caught.value)
    assert "verifier/ac18-not-json.yaml: side issuer in the verifier folder" in text
    assert "issuer/ac16-renamed.yaml: id 'ac16-example' is not the file's name" in text
    assert "issuer/ac99-broken.yaml: cannot be read as YAML" in text


def test_the_question_holds_no_answer_and_no_hint():
    asked = cases.question(WINDOW)
    text = yaml.safe_dump(asked)
    for hint in ("expect", "EXPIRED", "active", "last_seen_after", "why", "spec", "criteria", "AC-04", "ac04", "window"):
        assert hint not in text
    assert asked["steps"][1]["args"][-1] == "1769904000"
    assert cases.question(EXAMPLE)["hand_derive"] is True and cases.question(EXAMPLE)["signer"] == {"key": "rfc8032-test1"}


def test_the_hash_follows_the_question_not_the_answer():
    changed_answer, changed_input, changed_arg = fresh(WINDOW), fresh(WINDOW), fresh(WINDOW)
    changed_answer["steps"][1]["expect"]["reason"] = "NOT_YET_VALID"
    changed_answer["why"], changed_answer["doubt"] = "Something else.", "Is the end included?"
    changed_input["inputs"]["licence"]["file_ops"] = [{"flip_bit": ["file", 0, 0]}]
    changed_arg["steps"][0]["args"][-1] = "1767225601"
    assert cases.case_hash(changed_answer) == cases.case_hash(WINDOW)
    assert len({cases.case_hash(case) for case in (WINDOW, changed_input, changed_arg)}) == 3
```

- [ ] **Step 3: Run the tests to see them fail**

Run: `uv run pytest -q authoring/tests/test_cases.py`
Expected: an error while collecting, `ModuleNotFoundError: No module named 'tools'`.

- [ ] **Step 4: Write the checker**

Create `authoring/tools/__init__.py`, empty. Create `authoring/tools/cases.py`:

```python
"""Reads and checks case files. See cases/RECIPES.md for what a case may say.

This module knows the shape of a case and nothing about how its inputs are built,
so a case can be checked before the builder exists."""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
CASES = ROOT / "authoring" / "cases"
SIDES = {"verifier": "licence-verify", "issuer": "licence-issue"}
# Which criteria each folder may test: the design's coverage table.
CRITERIA = {
    "verifier": ["AC-01", "AC-02", "AC-03", "AC-04", "AC-05", "AC-06", "AC-08", "AC-10", "AC-12",
                 "AC-14", "AC-15", "AC-17", "AC-21", "AC-23", "AC-25"],
    "issuer": ["AC-07", "AC-11", "AC-12", "AC-13", "AC-16", "AC-18", "AC-24"],
}
REASONS = ["TOO_LARGE", "MALFORMED", "BAD_ALG", "UNKNOWN_KEY", "BAD_SIGNATURE", "UNSUPPORTED_VERSION",
           "WRONG_DEVICE", "NO_CLOCK", "CLOCK_ROLLBACK", "BAD_ENTITLEMENT_WINDOW", "NOT_YET_VALID", "EXPIRED"]
CODES = ["MALFORMED_REQUEST", "BAD_VALUE", "BAD_WINDOW", "WINDOW_TOO_LONG", "TOO_MANY_ENTITLEMENTS",
         "DUPLICATE_ENTITLEMENT", "ENTITLEMENT_OUTSIDE_LICENCE", "SIGNER_FAILED"]
CALLS = ([], ["key-id"], ["key-id", "sign"])
NEEDS = ["refusal-code"]
ID = re.compile(r"^ac(\d\d)-[a-z0-9]+(-[a-z0-9]+)*$")
NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
CASE_WORDS = {"id", "side", "criteria", "spec", "why", "inputs", "steps", "signer", "needs", "doubt", "hand_derive"}
STEP_WORDS = {"args", "files", "timeout", "save_stdout", "expect"}
SIGNER_WORDS = {"key", "key_id", "sign"}
CALL_WORDS = {"key_id": {"stdout", "exit", "sleep"}, "sign": {"stdout", "exit", "sleep", "current_key", "signature"}}


def _is_int(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _texts(value: object) -> bool:
    return isinstance(value, list) and all(isinstance(item, str) for item in value)


def check_expect(side: str, expect: object) -> list[str]:
    """Problems with one step's expected outcome (or one of Agent B's answers)."""
    if not isinstance(expect, dict):
        return ["expect is not a mapping"]
    outcome = expect.get("outcome")
    seen = "last_seen_after" in expect
    after_ok = _is_int(expect.get("last_seen_after")) or expect.get("last_seen_after") == "none"
    if side == "verifier":
        words = {"valid": {"outcome", "active", "last_seen_after"},
                 "rejected": {"outcome", "reason", "last_seen_after"},
                 "usage_error": {"outcome", "last_seen_after"}}
        if outcome not in words:
            return [f"outcome is valid, rejected or usage_error, not {outcome!r}"]
        problems = [f"unknown word {word}" for word in sorted(set(expect) - words[outcome])]
        if outcome == "valid" and not _texts(expect.get("active")):
            problems.append("active is a list of names, each in quotes")
        if outcome == "rejected" and expect.get("reason") not in [*REASONS, "any"]:
            problems.append(f"reason {expect.get('reason')!r} is not a verifier reason code or any")
        if (seen or outcome != "usage_error") and not after_ok:
            problems.append("last_seen_after is a whole number or none")
        return problems
    words = {"licence": {"outcome", "signer_calls"}, "refusal": {"outcome", "code", "signer_calls"},
             "usage_error": {"outcome", "signer_calls"}}
    if outcome not in words:
        return [f"outcome is licence, refusal or usage_error, not {outcome!r}"]
    problems = [f"unknown word {word}" for word in sorted(set(expect) - words[outcome])]
    if outcome == "refusal" and expect.get("code") not in CODES:
        problems.append(f"code {expect.get('code')!r} is not an issuer reason code")
    if expect.get("signer_calls") not in CALLS:
        problems.append("signer_calls is [], [key-id] or [key-id, sign]")
    if outcome == "licence" and expect.get("signer_calls") != ["key-id", "sign"]:
        problems.append("a licence comes from exactly [key-id, sign]")
    return problems


def _check_signer(signer: object) -> list[str]:
    if not isinstance(signer, dict):
        return ["signer is not a mapping"]
    problems = [f"signer: unknown word {word}" for word in sorted(set(signer) - SIGNER_WORDS)]
    for call, allowed in CALL_WORDS.items():
        settings = signer.get(call, {})
        if not isinstance(settings, dict):
            problems.append(f"signer.{call} is not a mapping")
            continue
        problems += [f"signer.{call}: unknown word {word}" for word in sorted(set(settings) - allowed)]
        if "exit" in settings and (not _is_int(settings["exit"]) or not 0 <= settings["exit"] <= 255
                                   or settings["exit"] == 70):
            problems.append(f"signer.{call}.exit is 0 to 255 and never 70")
        if "sleep" in settings and (not _is_int(settings["sleep"]) or not 0 <= settings["sleep"] <= 14):
            problems.append(f"signer.{call}.sleep is 0 to 14 whole seconds")
    if "stdout" in signer.get("sign", {}) and "signature" in signer.get("sign", {}):
        problems.append("signer.sign has at most one of stdout and signature")
    return problems


def _sleeps(signer: object) -> bool:
    calls = [signer.get(call) for call in CALL_WORDS] if isinstance(signer, dict) else []
    return any(isinstance(call, dict) and call.get("sleep") for call in calls)


def check_case(case: object, stem: str | None = None) -> list[str]:
    """Every problem with a case's shape. An empty list means it is well formed."""
    if not isinstance(case, dict):
        return ["the file is not a mapping"]
    problems = [f"unknown word {word}" for word in sorted(set(case) - CASE_WORDS)]
    for word in ("id", "side", "criteria", "spec", "why", "inputs", "steps"):
        if word not in case:
            problems.append(f"{word} is missing")
    if problems:
        return problems
    side, ident = case["side"], case["id"]
    if side not in SIDES:
        return [f"side is verifier or issuer, not {side!r}"]
    found = ID.match(ident) if isinstance(ident, str) else None
    if not found or len(ident) > 64:
        problems.append("id is acNN-words-in-lower-case, at most 64 characters")
    if stem is not None and ident != stem:
        problems.append(f"id {ident!r} is not the file's name")
    criteria = case["criteria"]
    if not _texts(criteria) or not criteria or len(set(criteria)) != len(criteria):
        problems.append("criteria is a list of criterion ids, each once")
    else:
        problems += [f"{item} is not a criterion the {side} folder tests" for item in criteria
                     if item not in CRITERIA[side]]
        if found and criteria[0] != f"AC-{found.group(1)}":
            problems.append("the id starts with the number of the first criterion")
    if not _texts(case["spec"]) or not case["spec"]:
        problems.append("spec is a list of the SPEC.md sections the case rests on")
    if not isinstance(case["why"], str) or not case["why"].strip():
        problems.append("why says in a sentence what the case is for")
    if not isinstance(case.get("doubt", ""), str):
        problems.append("doubt is text")
    if not isinstance(case.get("hand_derive", False), bool):
        problems.append("hand_derive is true or false")
    needs = case.get("needs", [])
    if not _texts(needs) or any(item not in NEEDS for item in needs):
        problems.append(f"needs is a list from: {', '.join(NEEDS)}")
    inputs = case["inputs"]
    if not isinstance(inputs, dict) or not all(
            isinstance(name, str) and NAME.match(name) and isinstance(recipe, dict) and "kind" in recipe
            for name, recipe in inputs.items()):
        problems.append("inputs maps a name to a recipe with a kind")
        inputs = {}
    if "signer" in case:
        problems += ["only an issuer case has a signer"] if side != "issuer" else _check_signer(case["signer"])
    steps = case["steps"]
    if not isinstance(steps, list) or not steps:
        return problems + ["steps is a list with at least one step"]
    for number, step in enumerate(steps, start=1):
        where = f"step {number}"
        if not isinstance(step, dict) or "args" not in step or "expect" not in step:
            problems.append(f"{where}: a step has args and expect")
            continue
        problems += [f"{where}: unknown word {word}" for word in sorted(set(step) - STEP_WORDS)]
        if not _texts(step["args"]):
            problems.append(f"{where}: every argument is text; put numbers in quotes")
        files = step.get("files", {})
        if not isinstance(files, dict) or not all(isinstance(name, str) for name in files):
            problems.append(f"{where}: files maps a name in the working folder to an input")
        else:
            problems += [f"{where}: no input named {name!r}" for name in files.values() if name not in inputs]
        if "timeout" in step and (not _is_int(step["timeout"]) or not 1 <= step["timeout"] <= 60):
            problems.append(f"{where}: timeout is 1 to 60 whole seconds")
        if not isinstance(step.get("save_stdout", ""), str):
            problems.append(f"{where}: save_stdout is a file name")
        problems += [f"{where}: {problem}" for problem in check_expect(side, step["expect"])]
        if _sleeps(case.get("signer")) and step.get("timeout") != 20:
            problems.append(f"{where}: a case whose signer sleeps has timeout: 20 on every step")
    return problems


def load_all(folder: Path = CASES) -> dict[str, dict]:
    """Every case under folder/verifier and folder/issuer, by id. Raises ValueError listing every problem."""
    found: dict[str, dict] = {}
    problems: list[str] = []
    for side in SIDES:
        for path in sorted((folder / side).glob("*.yaml")):
            try:
                case = yaml.safe_load(path.read_text(encoding="utf-8"))
            except (yaml.YAMLError, UnicodeDecodeError) as exc:
                problems.append(f"{side}/{path.name}: cannot be read as YAML ({type(exc).__name__})")
                continue
            faults = check_case(case, path.stem)
            if not faults and case["side"] != side:
                faults = [f"side {case['side']} in the {side} folder"]
            problems += [f"{side}/{path.name}: {fault}" for fault in faults]
            if not faults:
                found[f"{side}/{case['id']}"] = case
    if problems:
        raise ValueError("\n".join(problems))
    return found


def question(case: dict) -> dict:
    """What Agent B is shown: the case with everything Agent A concluded taken out."""
    asked = {"side": case["side"], "inputs": case["inputs"],
             "steps": [{word: step[word] for word in ("args", "files", "save_stdout") if word in step}
                       for step in case["steps"]]}
    if "signer" in case:
        asked["signer"] = case["signer"]
    if case.get("hand_derive"):
        asked["hand_derive"] = True
    return asked


def case_hash(case: dict) -> str:
    """Names the question a case asks. It changes when an input or a step changes, not when an answer does."""
    text = json.dumps(question(case), sort_keys=True, separators=(",", ":"), ensure_ascii=True)
    return "sha256:" + hashlib.sha256(text.encode("ascii")).hexdigest()


def main() -> int:
    try:
        cases = load_all()
    except ValueError as exc:
        print(exc, file=sys.stderr)
        return 1
    print(f"ok: {len(cases)} cases")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

- [ ] **Step 5: Run the tests**

Run: `uv run pytest -q`
Expected: `50 passed`.

Run: `mkdir -p authoring/cases/verifier authoring/cases/issuer && (cd authoring && uv run python -m tools.cases)`
Expected: `ok: 0 cases`.

- [ ] **Step 6: Commit**

Git does not keep empty folders, so the two case folders get a `.gitkeep` each.

```bash
touch authoring/cases/verifier/.gitkeep authoring/cases/issuer/.gitkeep
git add authoring/cases authoring/tools authoring/tests/samples.py authoring/tests/test_cases.py
git commit -m "The contract: what a case and a recipe may say, and a checker for cases" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

- [ ] **Step 7: Make Agent A's clone from this commit, once its review fixes are in**

A clone, not a worktree: a worktree shares this repo's objects and refs, so `git show main:authoring/builder/recipe.py` (from Task 3) and `git show main:authoring/derivations/b/round-1.yaml` (from Task 12) would work there. A clone made now holds only what `main` holds now, and with its remote removed nothing can be fetched into it. An earlier version of this step made a worktree at the same path; it is removed first.

```bash
H=<workspace>/licence-holdouts
A=<workspace>/licence-holdouts-cases
git -C "$H" worktree list | grep -F "$A" && git -C "$A" status --short && git -C "$A" log --oneline main..track/cases
git -C "$H" worktree list | grep -F "$A" && [ -z "$(git -C "$A" status --short)$(git -C "$A" log --oneline main..track/cases)" ] \
  && { git -C "$H" worktree remove --force "$A"; git -C "$H" branch -D track/cases; }
git -C "$H" status --short
git -C "$H" rev-parse --short HEAD
git clone --no-local --single-branch --branch main "$H" "$A"
git -C "$A" remote remove origin
git -C "$A" switch -c track/cases
git -C "$A" config user.email 2824846+floyda@users.noreply.github.com
git -C "$A" config user.email
git -C "$A" remote
git -C "$A" branch --list
(cd "$A" && uv sync && uv run pytest -q)
ls "$A/authoring"
```

Expected: if an old worktree is there, its `status` and `log` print nothing (Agent A has not begun; if either prints anything, stop and ask the lead before removing it); `git status --short` prints nothing (the review fixes are committed); the commit printed is the last Task 2 commit; the no-reply address; `git remote` prints nothing; `git branch --list` prints `main` and `* track/cases` and nothing else; every test passes; and `cases  tests  tools`: no `builder`, now or later. Nothing from `main` is ever fetched into this clone: the machinery track never reaches it, and the lead takes Agent A's work out of it by `git fetch` from `H` (Task 12). Tasks 10 and 11 can start.

---

### Task 3: The builder's core: encoding, the test keys, and Appendix A byte for byte

This is done-when item 1. The builder is trusted only because it reproduces two things from outside this project: the worked example in `SPEC.md` and the test vectors of RFC 8032.

**Files:**
- Create: `authoring/builder/__init__.py`, `authoring/builder/encode.py`, `authoring/builder/keys.py`, `authoring/builder/recipe.py` (its first part), `authoring/keys/rfc8032-test1.json`, `authoring/keys/hk-1.json`, `authoring/keys/hk-2.json`, `authoring/keys/hk-3.json`
- Test: `authoring/tests/test_encode.py`

**Interfaces:**
- Consumes: nothing from `tools`.
- Produces, in `builder.encode`: `ALPHABET: str`, `b64url(data: bytes) -> str`, `unb64url(text: str) -> bytes` (for this repo's key files only), `b64len(count: int) -> int`, `canonical(value: object) -> bytes`, `normalise(request: dict) -> dict`, `licence_id(request: dict) -> str`
- Produces, in `builder.keys`: `KEYS: Path`, `Key(kid: str, seed: bytes)` with `.public() -> bytes`, `.sign(message: bytes) -> bytes`, `.jwk() -> dict`; `load(kid: str, folder: Path = KEYS) -> Key`; `new(kid: str, folder: Path = KEYS) -> Path`
- Produces, in `builder.recipe`: `RecipeError(ValueError)`, `APPENDIX_A`, `STANDARD`, `BARE`, `BASES: dict[str, tuple[dict, str]]`, `DEFAULT_KEY = "hk-1"`, `Licence(file, header, payload, signing_input)` (all `bytes`), `header_for(kid: str) -> dict`, `payload_for(request: dict) -> dict`, `issue(request: dict, key: Key, signature: bytes | None = None) -> Licence`
- Produces, in `authoring/tests/test_encode.py`: the Appendix A constants `A_FILE`, `A_LID`, `A_HEADER`, `A_PAYLOAD`, `A_SIGNING_INPUT`, `A_KEY_SET`, which later tests import.

- [ ] **Step 1: Write the failing tests**

The long strings are copied from `licence-spec/SPEC.md`, Appendix A, and from RFC 8032, section 7.1. Check each against its source as you type it: these tests are only worth anything if the expected values come from outside.

Create `authoring/tests/test_encode.py`:

```python
"""The encoding core, checked against sources outside this project:
SPEC.md Appendix A, RFC 8032 section 7.1 and RFC 8785 section 3.2.3."""
import hashlib

import pytest

from builder import keys
from builder.encode import b64len, b64url, canonical, licence_id, normalise
from builder.recipe import APPENDIX_A, issue

A_NORMALISED = ('{"dev":"device-0001","ent":[{"exp":1767830400,"name":"beta-sync","nbf":1767225600},'
                '{"name":"export-pdf"}],"exp":1769904000,"nbf":1767225600}')
A_LID = "35mgbZ5GfbOvc_JbFUndpWDmlwCpoh1xlWp9ModCmt0"
A_HEADER = '{"alg":"Ed25519","kid":"rfc8032-test1","typ":"licence+jws"}'
A_PAYLOAD = ('{"dev":"device-0001","ent":[{"exp":1767830400,"name":"beta-sync","nbf":1767225600},'
             '{"name":"export-pdf"}],"exp":1769904000,"lid":"35mgbZ5GfbOvc_JbFUndpWDmlwCpoh1xlWp9ModCmt0",'
             '"nbf":1767225600,"v":1}')
A_SIGNING_INPUT = (
    "eyJhbGciOiJFZDI1NTE5Iiwia2lkIjoicmZjODAzMi10ZXN0MSIsInR5cCI6ImxpY2VuY2UrandzIn0."
    "eyJkZXYiOiJkZXZpY2UtMDAwMSIsImVudCI6W3siZXhwIjoxNzY3ODMwNDAwLCJuYW1lIjoiYmV0YS1zeW5jIiwibmJmIjoxNzY3"
    "MjI1NjAwfSx7Im5hbWUiOiJleHBvcnQtcGRmIn1dLCJleHAiOjE3Njk5MDQwMDAsImxpZCI6IjM1bWdiWjVHZmJPdmNfSmJGVW5k"
    "cFdEbWx3Q3BvaDF4bFdwOU1vZENtdDAiLCJuYmYiOjE3NjcyMjU2MDAsInYiOjF9")
A_FILE = A_SIGNING_INPUT + ".IailDh78OE1XqlMLTA7FCqvQ-aknsV1_3TJMlqWYp9f2NCb7R00If3GjXtaE8aIepPO8hxQxZoDMWHqXq0DNBQ"
A_KEY_SET = ('{"keys":[{"kty":"OKP","crv":"Ed25519","kid":"rfc8032-test1",'
             '"x":"11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo"}]}')

# RFC 8032, section 7.1: secret key, public key, message, signature.
RFC8032 = [
    ("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60",
     "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", "",
     "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e06522490155"
     "5fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b"),
    ("4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb",
     "3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c", "72",
     "92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da"
     "085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00"),
    ("c5aa8df43f9f837bedb7442f31dcb7b166d38535076f094b85ce3a2e0b4458f7",
     "fc51cd8e6218a1a38da47ed00230f0580816ed13ba3303ac5deb911548908025", "af82",
     "6291d657deec24024827e69c3abe01a30ce548a284743a445e3680d7db5ac3ac"
     "18ff9b538d16f290ae67f760984dc6594a7c15e9716ed28dc027beceea1ec40a"),
]


@pytest.mark.parametrize("secret, public, message, signature", RFC8032)
def test_signing_matches_rfc_8032(secret, public, message, signature):
    key = keys.Key("vector", bytes.fromhex(secret))
    assert key.public().hex() == public
    assert key.sign(bytes.fromhex(message)).hex() == signature


def test_the_committed_rfc_key_is_test_1():
    assert keys.load("rfc8032-test1").seed.hex() == RFC8032[0][0]


def test_appendix_a_byte_for_byte():
    key = keys.load("rfc8032-test1")
    assert canonical(normalise(APPENDIX_A)).decode() == A_NORMALISED
    assert licence_id(APPENDIX_A) == A_LID
    made = issue(APPENDIX_A, key)
    assert made.header.decode() == A_HEADER
    assert made.payload.decode() == A_PAYLOAD
    assert made.signing_input.decode() == A_SIGNING_INPUT
    assert made.file.decode() == A_FILE
    assert len(made.file) == 431


def test_appendix_a_key_set_holds_the_same_public_key():
    assert f'"x":"{b64url(keys.load("rfc8032-test1").public())}"' in A_KEY_SET


def test_entitlement_order_does_not_change_the_licence():
    turned = {**APPENDIX_A, "ent": list(reversed(APPENDIX_A["ent"]))}
    key = keys.load("rfc8032-test1")
    assert issue(turned, key).file == issue(APPENDIX_A, key).file


def test_base64url_has_no_padding_and_uses_the_url_alphabet():
    assert b64url(b"") == ""
    assert b64url(b"\xfb\xff") == "-_8"
    assert b64url(b"f") == "Zg"
    assert [b64len(n) for n in range(7)] == [len(b64url(b"x" * n)) for n in range(7)]


def test_canonical_sorts_by_utf16_units_as_rfc_8785_3_2_3():
    value = {"€": "Euro Sign", "\r": "Carriage Return", "דּ": "Hebrew Letter Dalet With Dagesh",
             "1": "One", "\U0001f600": "Emoji: Grinning Face", "\u0080": "Control", "ö": "Latin Small Letter O With Diaeresis"}
    order = [name for name in __import__("json").loads(canonical(value))]
    assert order == ["\r", "1", "\u0080", "ö", "€", "\U0001f600", "דּ"]


def test_canonical_strings_and_literals():
    assert canonical({"b": [True, False, None], "a": "é\n\"\\\u0001"}) == \
        '{"a":"é\\n\\"\\\\\\u0001","b":[true,false,null]}'.encode()


@pytest.mark.parametrize("value", [1.5, 2**53, -(2**53), {"a": {1: 2}}, "\ud800", b"bytes", {"a": {1, 2}}])
def test_canonical_refuses_what_it_cannot_write(value):
    with pytest.raises(ValueError):
        canonical(value)


def test_licence_id_is_the_hash_of_the_normalised_request():
    assert licence_id(APPENDIX_A) == b64url(hashlib.sha256(A_NORMALISED.encode()).digest())
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest -q authoring/tests/test_encode.py`
Expected: an error while collecting, `ModuleNotFoundError: No module named 'builder'`.

- [ ] **Step 3: Write the encoding**

Create `authoring/builder/__init__.py`:

```python
"""The licence builder: turns recipes into bytes. It encodes and signs; it never judges a licence."""
```

Create `authoring/builder/encode.py`:

```python
"""Encoding only: base64url (SPEC 3.2), canonical JSON (RFC 8785, for the values a licence holds)
and the licence ID (SPEC 3.5)."""
from __future__ import annotations

import base64
import hashlib
import json

ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
LARGEST = 2**53 - 1


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def unb64url(text: str) -> bytes:
    """For this repo's own key files only. It is not strict and is no part of any check."""
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def b64len(count: int) -> int:
    """How many base64url characters encode this many bytes."""
    return (count // 3) * 4 + (0, 2, 3)[count % 3]


def _text(value: object) -> str:
    if value is None:
        return "null"
    if value is True:
        return "true"
    if value is False:
        return "false"
    if isinstance(value, int):
        if abs(value) > LARGEST:
            raise ValueError(f"{value} is outside the whole numbers canonical JSON can hold")
        return str(value)
    if isinstance(value, str):
        value.encode("utf-8")  # a lone surrogate has no canonical form
        return json.dumps(value, ensure_ascii=False)
    if isinstance(value, list):
        return "[" + ",".join(_text(item) for item in value) + "]"
    if isinstance(value, dict):
        if not all(isinstance(name, str) for name in value):
            raise ValueError("a member name is not text")
        members = sorted(value.items(), key=lambda member: member[0].encode("utf-16-be"))
        return "{" + ",".join(_text(name) + ":" + _text(item) for name, item in members) + "}"
    raise ValueError(f"canonical JSON here has no form for {type(value).__name__}")


def canonical(value: object) -> bytes:
    """RFC 8785 for objects, arrays, strings, whole numbers, true, false and null.
    A number with a fraction is refused: no licence, request, key set or state file holds one."""
    return _text(value).encode("utf-8")


def normalise(request: dict) -> dict:
    """SPEC 6.3 step 1: the request with its entitlements sorted by name, as bytes."""
    return {**request, "ent": sorted(request["ent"], key=lambda entry: entry["name"].encode("utf-8"))}


def licence_id(request: dict) -> str:
    """SPEC 3.5: base64url of the SHA-256 of the canonical normalised request."""
    return b64url(hashlib.sha256(canonical(normalise(request))).digest())
```

- [ ] **Step 4: Write the keys module**

Create `authoring/builder/keys.py`:

```python
"""The test keys. Their secrets live in this private repo and are used nowhere else."""
from __future__ import annotations

import json
import os
import sys
from dataclasses import dataclass
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from .encode import b64url, unb64url

KEYS = Path(__file__).resolve().parents[1] / "keys"


@dataclass(frozen=True)
class Key:
    kid: str
    seed: bytes

    def _private(self) -> Ed25519PrivateKey:
        return Ed25519PrivateKey.from_private_bytes(self.seed)

    def public(self) -> bytes:
        return self._private().public_key().public_bytes(
            serialization.Encoding.Raw, serialization.PublicFormat.Raw)

    def sign(self, message: bytes) -> bytes:
        return self._private().sign(message)

    def jwk(self) -> dict:
        return {"kty": "OKP", "crv": "Ed25519", "kid": self.kid, "x": b64url(self.public())}


def load(kid: str, folder: Path = KEYS) -> Key:
    data = json.loads((folder / f"{kid}.json").read_text(encoding="utf-8"))
    return Key(data["kid"], unb64url(data["seed"]))


def new(kid: str, folder: Path = KEYS) -> Path:
    """Make a key file with a fresh random seed. An existing file is never replaced."""
    path = folder / f"{kid}.json"
    with open(path, "x", encoding="utf-8") as file:
        file.write(json.dumps({"kid": kid, "seed": b64url(os.urandom(32))}) + "\n")
    return path


if __name__ == "__main__":
    for name in sys.argv[1:]:
        print(new(name))
```

- [ ] **Step 5: Write the first part of `recipe.py`: issuing a licence from a request**

Create `authoring/builder/recipe.py`. Task 4 adds to this file; the imports it will need are here already.

```python
"""Turns a recipe into bytes. The words a recipe may use are set out in cases/RECIPES.md.

Encoding and signing only: nothing here decides whether a licence is valid or a request acceptable."""
from __future__ import annotations

import copy
import hashlib
import json
from dataclasses import dataclass

from . import keys
from .encode import ALPHABET, b64len, b64url, canonical, licence_id, normalise


class RecipeError(ValueError):
    """The recipe asks for something the builder cannot do. The message says what."""


APPENDIX_A = {"dev": "device-0001", "nbf": 1767225600, "exp": 1769904000,
              "ent": [{"name": "export-pdf"}, {"name": "beta-sync", "nbf": 1767225600, "exp": 1767830400}]}
STANDARD = {"dev": "unit-7F3A", "nbf": 1790000000, "exp": 1795000000,
            "ent": [{"name": "charlie", "nbf": 1792000000, "exp": 1795000000}, {"name": "alpha"},
                    {"name": "bravo", "nbf": 1790000000, "exp": 1791000000}]}
BARE = {"dev": "unit-7F3A", "nbf": 1790000000, "exp": 1795000000, "ent": []}
# base name -> (the request it is issued from, the key that signs it)
BASES = {"appendix-a": (APPENDIX_A, "rfc8032-test1"), "standard": (STANDARD, "hk-1"), "bare": (BARE, "hk-1")}
DEFAULT_KEY = "hk-1"
PARTS = ("header", "payload", "signature")


@dataclass(frozen=True)
class Licence:
    file: bytes           # the finished file, after every change
    header: bytes         # the header's JSON text, before encoding
    payload: bytes        # the payload's JSON text, before encoding
    signing_input: bytes  # what was signed


def header_for(kid: str) -> dict:
    return {"alg": "Ed25519", "kid": kid, "typ": "licence+jws"}


def payload_for(request: dict) -> dict:
    """SPEC 6.3 steps 1 to 3. The request is taken as given: nothing is checked."""
    try:
        norm = normalise(request)
        return {"v": 1, "lid": licence_id(request), "dev": norm["dev"],
                "nbf": norm["nbf"], "exp": norm["exp"], "ent": norm["ent"]}
    except (KeyError, TypeError, AttributeError, ValueError) as exc:
        raise RecipeError(f"a licence cannot be built from this request: {type(exc).__name__}") from None


def issue(request: dict, key: keys.Key, signature: bytes | None = None) -> Licence:
    """SPEC 6.3: the licence an issuer makes from a request the checks have passed.
    With signature, those bytes stand where the key's signature would."""
    header = canonical(header_for(key.kid))
    payload = canonical(payload_for(request))
    signing_input = f"{b64url(header)}.{b64url(payload)}".encode("ascii")
    made = key.sign(signing_input) if signature is None else signature
    return Licence(signing_input + b"." + b64url(made).encode("ascii"), header, payload, signing_input)
```

- [ ] **Step 6: Make the key files**

The RFC 8032 key is public knowledge and is written out. The other three are made once, at random, and committed; they are this repo's test keys and are used nowhere else.

```bash
mkdir -p authoring/keys
printf '%s\n' '{"kid": "rfc8032-test1", "seed": "nWGxne_9WmC6hEr0kuwsxERJxWl7MmkZcDusAxyuf2A"}' > authoring/keys/rfc8032-test1.json
(cd authoring && uv run python -m builder.keys hk-1 hk-2 hk-3)
ls authoring/keys
```

Expected: three paths printed, then `hk-1.json  hk-2.json  hk-3.json  rfc8032-test1.json`. Running the module again for a name that exists fails with `FileExistsError`: a key is never replaced, because every fixture signed with it would change.

- [ ] **Step 7: Run the tests**

Run: `uv run pytest -q authoring/tests/test_encode.py -v`
Expected: `18 passed`, among them `test_appendix_a_byte_for_byte`, `test_signing_matches_rfc_8032` three times, and `test_the_committed_rfc_key_is_test_1`.

Run: `uv run pytest -q`
Expected: all pass; the count is the previous task's plus this task's new tests.

- [ ] **Step 8: Commit**

```bash
git add authoring/builder authoring/keys authoring/tests/test_encode.py
git commit -m "The builder's core reproduces Appendix A byte for byte and RFC 8032's vectors" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 4: Recipes into bytes

Every word of `RECIPES.md` gets its code and its test. The rule throughout: the builder does exactly what the recipe says or refuses, naming what it could not do. It never guesses, and it never decides whether what it built is a good licence.

**Files:**
- Modify: `authoring/builder/recipe.py` (append)
- Test: `authoring/tests/test_recipe.py`

**Interfaces:**
- Consumes: `builder.encode` and `builder.keys` as Task 3 gives them; `authoring/cases/RECIPES.md` from Task 2.
- Produces, in `builder.recipe`:
  - `to_bytes(spec: object) -> bytes`
  - `edit(value: object, edits: list) -> object`, `replace_once(text: str, pairs: list) -> str`
  - `build_licence(recipe: dict) -> Licence`
  - `build(recipe: dict) -> bytes` for every kind: `licence`, `keyset`, `state`, `request`, `raw`
  - `_key(name: object) -> Key`, raising `RecipeError` for an unknown name
  - all of them raise `RecipeError` for anything they cannot do

- [ ] **Step 1: Write the failing tests**

`signed_by` in this file checks a signature with a test key's public half. It is a test helper for the builder's own output and is the only place in the repo that verifies anything; it reads no payload and decides nothing about a licence.

Create `authoring/tests/test_recipe.py`:

```python
"""Each word of a recipe does what cases/RECIPES.md says, and nothing is done silently."""
import hashlib
import json
from pathlib import Path

import pytest
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

from builder import keys, recipe
from builder.encode import b64url, unb64url
from builder.recipe import RecipeError, build, build_licence, to_bytes

from test_encode import A_FILE, A_KEY_SET

RECIPES = Path(__file__).resolve().parents[1] / "cases" / "RECIPES.md"


def signed_by(licence: recipe.Licence, kid: str) -> bool:
    """Test helper only: does the file's third part sign its first two under this test key?"""
    head, payload, signature = licence.file.split(b".")
    try:
        Ed25519PublicKey.from_public_bytes(keys.load(kid).public()).verify(unb64url(signature.decode()), head + b"." + payload)
    except InvalidSignature:
        return False
    return True


def test_the_appendix_a_base_is_the_worked_example():
    assert build({"kind": "licence", "base": "appendix-a"}) == A_FILE.encode()
    assert json.loads(build({"kind": "keyset", "keys": ["rfc8032-test1"]})) == json.loads(A_KEY_SET)


def test_the_standard_base_is_issued_from_its_request_and_signed_by_hk_1():
    made = build_licence({"kind": "licence", "base": "standard"})
    payload = json.loads(made.payload)
    assert json.loads(made.header) == {"alg": "Ed25519", "kid": "hk-1", "typ": "licence+jws"}
    assert [entry["name"] for entry in payload["ent"]] == ["alpha", "bravo", "charlie"]
    assert payload["v"] == 1 and payload["dev"] == "unit-7F3A" and len(payload["lid"]) == 43
    assert signed_by(made, "hk-1") and not signed_by(made, "hk-2")
    assert made.file == recipe.issue(recipe.STANDARD, keys.load("hk-1")).file


def test_every_base_request_is_written_out_in_recipes_md():
    text = RECIPES.read_text(encoding="utf-8")
    for name, (request, key) in recipe.BASES.items():
        assert f"`{name}`" in text and f"`{key}`" in text
        assert json.dumps(request, separators=(",", ":")) in text


def test_a_request_recipe_builds_a_licence_with_the_named_key():
    request = {"dev": "d1", "nbf": 10, "exp": 20, "ent": []}
    made = build_licence({"kind": "licence", "request": request, "key": "hk-2"})
    assert json.loads(made.header)["kid"] == "hk-2" and signed_by(made, "hk-2")


def test_payload_edits_keep_the_licence_id_and_are_signed():
    made = build_licence({"kind": "licence", "base": "standard",
                          "payload_edits": [{"set": ["exp", 1700000000]}, {"delete": "ent/1/nbf"},
                                            {"set": ["ent/3", {"name": "delta"}]}, {"set": ["extra", True]}]})
    plain = json.loads(build_licence({"kind": "licence", "base": "standard"}).payload)
    payload = json.loads(made.payload)
    assert payload["exp"] == 1700000000 and "nbf" not in payload["ent"][1] and payload["extra"] is True
    assert payload["ent"][3] == {"name": "delta"} and payload["lid"] == plain["lid"]
    assert signed_by(made, "hk-1")


def test_ent_fill_makes_that_many_sorted_names():
    made = json.loads(build_licence({"kind": "licence", "base": "bare", "payload_edits": [{"ent_fill": [65, "e"]}]}).payload)
    assert [entry["name"] for entry in made["ent"]] == [f"e{number:03d}" for number in range(65)]


def test_replace_changes_text_that_is_there_exactly_once():
    made = build_licence({"kind": "licence", "base": "appendix-a",
                          "payload_replace": [['"v":1', '"v":1.0'], ['"dev":', '"dev":"x","dev":']],
                          "header_replace": [['{"alg"', '{ "alg"']]})
    assert made.payload.endswith(b'"v":1.0}') and made.payload.count(b'"dev":') == 2
    assert made.header.startswith(b'{ "alg"') and signed_by(made, "rfc8032-test1")
    for pair in (["absent", "x"], ['"name"', "x"]):
        with pytest.raises(RecipeError, match="not once"):
            build({"kind": "licence", "base": "appendix-a", "payload_replace": [pair]})


def test_raw_parts_stand_alone():
    made = build_licence({"kind": "licence", "base": "standard", "payload_raw": {"hex": "ff00"}, "header_raw": "[]"})
    assert made.payload == b"\xff\x00" and made.header == b"[]" and signed_by(made, "hk-1")
    with pytest.raises(RecipeError, match="stands alone"):
        build({"kind": "licence", "base": "standard", "payload_raw": "{}", "payload_edits": [{"set": ["v", 2]}]})


def test_sign_with_another_key_keeps_the_header():
    made = build_licence({"kind": "licence", "base": "standard", "sign_with": "hk-3"})
    assert json.loads(made.header)["kid"] == "hk-1"
    assert signed_by(made, "hk-3") and not signed_by(made, "hk-1")


def test_signature_bytes_and_signature_text():
    zero = build({"kind": "licence", "base": "standard", "signature": {"repeat": [{"hex": "00"}, 64]}})
    assert zero.split(b".")[2] == b"A" * 86
    short = build({"kind": "licence", "base": "standard", "signature": {"repeat": [{"hex": "00"}, 63]}})
    assert len(short.split(b".")[2]) == 84
    assert build({"kind": "licence", "base": "standard", "signature_text": ""}).endswith(b".")
    with pytest.raises(RecipeError):
        build({"kind": "licence", "base": "standard", "signature_text": "", "signature": "x"})


def test_before_signing_changes_are_covered_by_the_signature():
    made = build_licence({"kind": "licence", "base": "standard", "before_signing": [{"append": ["payload", "="]}]})
    assert made.file.split(b".")[1].endswith(b"=") and signed_by(made, "hk-1")
    swapped = build_licence({"kind": "licence", "base": "standard", "before_signing": [{"replace": ["header", "e30"]}]})
    assert swapped.file.startswith(b"e30.") and signed_by(swapped, "hk-1")
    with pytest.raises(RecipeError):
        build({"kind": "licence", "base": "standard", "before_signing": [{"append": ["signature", "="]}]})


def test_next_last_char_sets_an_unused_bit_and_decodes_the_same():
    plain = build({"kind": "licence", "base": "standard"})
    changed = build({"kind": "licence", "base": "standard", "file_ops": [{"next_last_char": "signature"}]})
    assert changed[:-1] == plain[:-1] and changed[-1:] != plain[-1:]
    assert unb64url(changed.split(b".")[2].decode()) == unb64url(plain.split(b".")[2].decode())
    with pytest.raises(RecipeError, match="unused bits"):
        recipe._next_last("AAAA")
    with pytest.raises(RecipeError, match="unknown word"):
        build({"kind": "licence", "base": "standard", "file_ops": [{"dirty_last_char": "signature"}]})


def test_file_ops_address_parts_by_name_and_place():
    plain = build({"kind": "licence", "base": "appendix-a"})
    head, payload, signature = (len(part) for part in plain.split(b"."))
    def change(*ops):
        return build({"kind": "licence", "base": "appendix-a", "file_ops": list(ops)})
    flipped = change({"flip_bit": ["payload", "first", 0]})
    assert [i for i in range(len(plain)) if plain[i] != flipped[i]] == [head + 1]
    assert flipped[head + 1] == plain[head + 1] ^ 1
    assert change({"flip_bit": ["signature", "last", 7]})[-1] == plain[-1] ^ 0x80
    assert change({"flip_bit": ["file", 0, 1]})[0] == plain[0] ^ 2
    assert change({"flip_bit": ["header", "middle", 0]})[head // 2] == plain[head // 2] ^ 1
    assert change({"insert": ["file", "end", {"hex": "0a"}]}) == plain + b"\n"
    assert change({"insert": ["signature", "first", "AB"]}) == plain[:head + payload + 2] + b"AB" + plain[head + payload + 2:]
    assert change({"delete": ["header", "last", 1]}) == plain[:head - 1] + plain[head:]
    assert change({"delete": ["file", "first", 1]}, {"insert": ["file", "first", {"hex": plain[:1].hex()}]}) == plain
    assert len(change({"delete": ["payload", 3, 5]})) == len(plain) - 5


@pytest.mark.parametrize("op", [
    {"flip_bit": ["payload", "end", 0]}, {"flip_bit": ["payload", "first", 8]}, {"flip_bit": ["nowhere", "first", 0]},
    {"delete": ["signature", "last", 2]}, {"delete": ["file", "first", 0]}, {"insert": ["header", 9999, "x"]},
    {"flip_bit": ["header", True, 0]}, {"shuffle": ["file"]}, {"flip_bit": ["payload"]}, "flip_bit",
])
def test_file_ops_refuse_what_they_cannot_do(op):
    with pytest.raises(RecipeError):
        build({"kind": "licence", "base": "appendix-a", "file_ops": [op]})


def test_a_part_cannot_be_addressed_once_the_file_has_lost_a_dot():
    with pytest.raises(RecipeError, match="parts"):
        build({"kind": "licence", "base": "appendix-a",
               "file_ops": [{"insert": ["file", "end", ".x"]}, {"flip_bit": ["header", "first", 0]}]})


@pytest.mark.parametrize("size", [600, 601, 602, 603, 65535, 65536, 65537, 70000])
def test_pad_file_to_hits_the_size_exactly_and_stays_signed(size):
    made = build_licence({"kind": "licence", "base": "standard", "pad_file_to": size})
    assert len(made.file) == size and signed_by(made, "hk-1")
    assert json.loads(made.payload) == json.loads(build_licence({"kind": "licence", "base": "standard"}).payload)
    assert len(made.file.split(b".")[0]) <= 256


def test_pad_file_to_refuses_a_size_smaller_than_the_licence():
    with pytest.raises(RecipeError, match="exactly"):
        build({"kind": "licence", "base": "standard", "pad_file_to": 100})


def test_bytes_values():
    assert to_bytes("é") == "é".encode() and to_bytes({"text": "a"}) == b"a" and to_bytes({"hex": "00ff"}) == b"\x00\xff"
    assert to_bytes({"repeat": ["ab", 3]}) == b"ababab"
    assert to_bytes({"concat": ["{", {"repeat": ["9", 4]}, {"hex": "7d"}]}) == b"{9999}"
    assert to_bytes({"random": [7, 1000]}) == to_bytes({"random": [7, 1000]}) != to_bytes({"random": [8, 1000]})
    assert to_bytes({"random": [7, 40]}) == (hashlib.sha256(b"7:0").digest() + hashlib.sha256(b"7:1").digest())[:40]
    assert len(to_bytes({"random": [1, 65537]})) == 65537
    for bad in ({"hex": "zz"}, {"text": 5}, {"repeat": ["a"]}, {"nope": 1}, {"text": "a", "hex": "00"}, 5, None,
                {"random": ["seven", 4]}, {"random": [True, 4]}):
        with pytest.raises(RecipeError):
            to_bytes(bad)


def test_keyset_state_request_and_raw():
    keyset = json.loads(build({"kind": "keyset", "keys": ["hk-1", "hk-2"]}))
    assert [key["kid"] for key in keyset["keys"]] == ["hk-1", "hk-2"]
    assert all(set(key) == {"kty", "crv", "kid", "x"} and len(key["x"]) == 43 for key in keyset["keys"])
    private = json.loads(build({"kind": "keyset", "keys": ["hk-1"], "edits": [{"set": ["keys/0/d", "AAAA"]}]}))
    assert private["keys"][0]["d"] == "AAAA"
    assert build({"kind": "keyset", "keys": []}) == b'{"keys":[]}'
    assert build({"kind": "state", "last_seen": 5}) == b'{"last_seen":5}'
    assert build({"kind": "state", "last_seen": 5, "replace": [["5", "5.0"]]}) == b'{"last_seen":5.0}'
    assert build({"kind": "request", "base": "appendix-a"}) == (
        b'{"dev":"device-0001","nbf":1767225600,"exp":1769904000,"ent":[{"name":"export-pdf"},'
        b'{"name":"beta-sync","nbf":1767225600,"exp":1767830400}]}')
    assert build({"kind": "request", "value": {"exp": 2, "dev": "d", "nbf": 1.5}}) == b'{"exp":2,"dev":"d","nbf":1.5}'
    assert build({"kind": "request", "base": "bare", "edits": [{"delete": "ent"}], "replace": [['"dev"', '"DEV"']]}) == (
        b'{"DEV":"unit-7F3A","nbf":1790000000,"exp":1795000000}')
    assert build({"kind": "raw", "bytes": {"hex": "efbbbf7b7d"}}) == b"\xef\xbb\xbf{}"


@pytest.mark.parametrize("bad", [
    {"kind": "licence"}, {"kind": "licence", "base": "standard", "request": {}}, {"kind": "licence", "base": "nope"},
    {"kind": "licence", "base": "standard", "key": "hk-2"}, {"kind": "licence", "base": "standard", "colour": 1},
    {"kind": "licence", "request": {"dev": "d"}}, {"kind": "licence", "base": "standard", "sign_with": "nobody"},
    {"kind": "licence", "base": "standard", "payload_edits": [{"set": ["ent/9/name", "x"]}]},
    {"kind": "licence", "base": "standard", "payload_edits": [{"set": ["nbf", 1.5]}]},
    {"kind": "keyset", "keys": ["nobody"]}, {"kind": "keyset", "keys": [], "x": 1}, {"kind": "state", "seen": 1},
    {"kind": "request"}, {"kind": "request", "base": "standard", "value": {}}, {"kind": "raw"}, {"kind": "poem"}, {}, [],
])
def test_recipes_the_builder_refuses(bad):
    with pytest.raises(RecipeError):
        build(bad)


def test_the_same_recipe_gives_the_same_bytes():
    spec = {"kind": "licence", "base": "standard", "pad_file_to": 4000,
            "file_ops": [{"insert": ["payload", "middle", {"random": [3, 16]}]}]}
    assert build(spec) == build(spec)
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest -q authoring/tests/test_recipe.py`
Expected: an error while collecting, `ImportError: cannot import name 'build' from 'builder.recipe'`.

- [ ] **Step 3: Append the rest of `recipe.py`**

Add below `issue`, at the end of `authoring/builder/recipe.py`:

```python
def _one(item: object, where: str) -> tuple[str, object]:
    if not isinstance(item, dict) or len(item) != 1:
        raise RecipeError(f"{where}: each entry is one word and its value, got {item!r}")
    return next(iter(item.items()))


def _only(recipe: dict, allowed: set[str]) -> None:
    unknown = sorted(set(recipe) - allowed)
    if unknown:
        raise RecipeError(f"unknown words in a {recipe.get('kind')} recipe: {', '.join(unknown)}")


def to_bytes(spec: object) -> bytes:
    """A bytes value: plain text, or one of text, hex, repeat, random, concat."""
    if isinstance(spec, str):
        return spec.encode("utf-8")
    word, value = _one(spec, "bytes")
    try:
        if word == "text":
            return value.encode("utf-8")
        if word == "hex":
            return bytes.fromhex(value)
        if word == "repeat":
            unit, count = value
            return to_bytes(unit) * int(count)
        if word == "random":
            seed, count = value
            if isinstance(seed, bool) or not isinstance(seed, int):
                raise RecipeError(f"bytes: random: the seed is a whole number, not {seed!r}")
            blocks = (int(count) + 31) // 32
            stream = b"".join(hashlib.sha256(f"{seed}:{block}".encode("ascii")).digest() for block in range(blocks))
            return stream[:int(count)]
        if word == "concat":
            return b"".join(to_bytes(item) for item in value)
    except (AttributeError, TypeError, ValueError) as exc:
        raise RecipeError(f"bytes: {word}: {exc}") from None
    raise RecipeError(f"bytes: unknown word {word}")


def _walk(value: object, path: str) -> tuple[object, object]:
    names = [int(name) if name.isdigit() else name for name in path.split("/")]
    for name in names[:-1]:
        value = value[name]
    return value, names[-1]


def edit(value: object, edits: list) -> object:
    """Apply set, delete and ent_fill to a copy of a JSON value."""
    value = copy.deepcopy(value)
    for item in edits or []:
        word, arg = _one(item, "edits")
        try:
            if word == "set":
                path, new = arg
                holder, name = _walk(value, path)
                if isinstance(holder, list) and name == len(holder):
                    holder.append(new)
                else:
                    holder[name] = new
            elif word == "delete":
                holder, name = _walk(value, arg)
                del holder[name]
            elif word == "ent_fill":
                count, prefix = arg
                value["ent"] = [{"name": f"{prefix}{number:03d}"} for number in range(int(count))]
            else:
                raise RecipeError(f"edits: unknown word {word}")
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            raise RecipeError(f"edits: {word} {arg!r}: {type(exc).__name__}") from None
    return value


def replace_once(text: str, pairs: list) -> str:
    """Each [find, with] pair replaces text that must be there exactly once."""
    for pair in pairs or []:
        find, new = pair
        if text.count(find) != 1:
            raise RecipeError(f"replace: {find!r} is there {text.count(find)} times, not once")
        text = text.replace(find, new)
    return text


def _json_text(value: object, edits: list | None, pairs: list | None) -> bytes:
    try:
        text = canonical(edit(value, edits)).decode("utf-8")
    except ValueError as exc:
        if isinstance(exc, RecipeError):
            raise
        raise RecipeError(f"no canonical form: {exc}") from None
    return replace_once(text, pairs).encode("utf-8")


def _part(recipe: dict, name: str, value: dict) -> bytes:
    raw, edits, pairs = recipe.get(f"{name}_raw"), recipe.get(f"{name}_edits"), recipe.get(f"{name}_replace")
    if raw is not None:
        if edits or pairs:
            raise RecipeError(f"{name}_raw stands alone: no {name}_edits or {name}_replace beside it")
        return to_bytes(raw)
    return _json_text(value, edits, pairs)


def _pad(header: bytes, payload: bytes, size: int) -> tuple[bytes, bytes]:
    """Spaces after the opening brace of the payload (and up to two in the header)
    until the finished file, with its 86-character signature, is exactly size bytes."""
    if not (header.startswith(b"{") and payload.startswith(b"{")):
        raise RecipeError("pad_file_to needs a header and a payload that start with {")
    for extra in range(3):
        head = header[:1] + b" " * extra + header[1:]
        want = size - 88 - b64len(len(head))  # two dots and the signature
        if want % 4 == 1:
            continue  # no byte string encodes to that many characters
        count = (want // 4) * 3 + (0, 0, 1, 2)[want % 4]
        if count < len(payload):
            break
        return head, payload[:1] + b" " * (count - len(payload)) + payload[1:]
    raise RecipeError(f"no padding makes a file of exactly {size} bytes")


def _next_last(text: str) -> str:
    if len(text) % 4 == 0 or not text or text[-1] not in ALPHABET:
        raise RecipeError("next_last_char needs a part whose last character has unused bits")
    return text[:-1] + ALPHABET[ALPHABET.index(text[-1]) + 1]


def _before_signing(parts: dict[str, str], item: object) -> None:
    word, arg = _one(item, "before_signing")
    if word not in ("append", "replace", "next_last_char"):
        raise RecipeError(f"before_signing: unknown word {word}")
    name = arg if word == "next_last_char" else arg[0]
    if name not in ("header", "payload"):
        raise RecipeError(f"before_signing: {word}: the part is header or payload, not {name!r}")
    if word == "append":
        parts[name] += arg[1]
    elif word == "replace":
        parts[name] = arg[1]
    elif word == "next_last_char":
        parts[name] = _next_last(parts[name])
    else:
        raise RecipeError(f"before_signing: unknown word {word}")


def _span(file: bytes, part: str) -> tuple[int, int]:
    if part == "file":
        return 0, len(file)
    pieces = file.split(b".")
    if part not in PARTS or len(pieces) != 3:
        raise RecipeError(f"file_ops: no part {part!r} in a file of {len(pieces)} parts")
    starts = [0, len(pieces[0]) + 1, len(pieces[0]) + len(pieces[1]) + 2]
    index = PARTS.index(part)
    return starts[index], starts[index] + len(pieces[index])


def _at(file: bytes, part: str, where: object, end_allowed: bool) -> int:
    start, end = _span(file, part)
    length = end - start
    offset = {"first": 0, "middle": length // 2, "last": length - 1, "end": length}.get(where, where)
    limit = length + 1 if end_allowed else length
    if isinstance(offset, bool) or not isinstance(offset, int) or not 0 <= offset < limit:
        raise RecipeError(f"file_ops: no position {where!r} in {part} ({length} bytes)")
    return start + offset


def _file_op(file: bytes, item: object) -> bytes:
    word, arg = _one(item, "file_ops")
    try:
        if word == "flip_bit":
            part, where, bit = arg
            if isinstance(bit, bool) or not isinstance(bit, int) or not 0 <= bit <= 7:
                raise RecipeError(f"file_ops: flip_bit: bit is 0 to 7, not {bit!r}")
            index = _at(file, part, where, False)
            return file[:index] + bytes([file[index] ^ (1 << bit)]) + file[index + 1:]
        if word == "insert":
            part, where, data = arg
            index = _at(file, part, where, True)
            return file[:index] + to_bytes(data) + file[index:]
        if word == "delete":
            part, where, count = arg
            index = _at(file, part, where, False)
            if isinstance(count, bool) or not isinstance(count, int) or count < 1 or index + count > len(file):
                raise RecipeError(f"file_ops: delete: cannot take {count!r} bytes from there")
            return file[:index] + file[index + count:]
        if word == "next_last_char":
            start, end = _span(file, arg)
            return file[:start] + _next_last(file[start:end].decode("ascii")).encode("ascii") + file[end:]
    except (TypeError, ValueError) as exc:
        if isinstance(exc, RecipeError):
            raise
        raise RecipeError(f"file_ops: {word} {arg!r}: {type(exc).__name__}") from None
    raise RecipeError(f"file_ops: unknown word {word}")


LICENCE_WORDS = {"kind", "base", "request", "key", "header_edits", "header_replace", "header_raw",
                 "payload_edits", "payload_replace", "payload_raw", "pad_file_to", "before_signing",
                 "sign_with", "signature", "signature_text", "file_ops"}


def build_licence(recipe: dict) -> Licence:
    _only(recipe, LICENCE_WORDS)
    if ("base" in recipe) == ("request" in recipe):
        raise RecipeError("a licence recipe has exactly one of base and request")
    if "base" in recipe:
        if recipe["base"] not in BASES or "key" in recipe:
            raise RecipeError(f"base is one of {', '.join(sorted(BASES))}, and takes no key")
        request, key_name = BASES[recipe["base"]]
    else:
        request, key_name = recipe["request"], recipe.get("key", DEFAULT_KEY)
    if "signature" in recipe and "signature_text" in recipe:
        raise RecipeError("a licence recipe has at most one of signature and signature_text")
    key = _key(key_name)
    header = _part(recipe, "header", header_for(key.kid))
    payload = _part(recipe, "payload", payload_for(request))
    if "pad_file_to" in recipe:
        header, payload = _pad(header, payload, recipe["pad_file_to"])
    parts = {"header": b64url(header), "payload": b64url(payload)}
    for item in recipe.get("before_signing", []):
        _before_signing(parts, item)
    signing_input = f"{parts['header']}.{parts['payload']}".encode("utf-8")
    if "signature_text" in recipe:
        signature = recipe["signature_text"]
    elif "signature" in recipe:
        signature = b64url(to_bytes(recipe["signature"]))
    else:
        signature = b64url(_key(recipe.get("sign_with", key_name)).sign(signing_input))
    file = signing_input + b"." + signature.encode("utf-8")
    for item in recipe.get("file_ops", []):
        file = _file_op(file, item)
    return Licence(file, header, payload, signing_input)


def _key(name: object) -> keys.Key:
    try:
        return keys.load(str(name))
    except (OSError, KeyError, ValueError):
        raise RecipeError(f"no test key named {name!r}") from None


def request_value(recipe: dict) -> object:
    """The request a request recipe starts from, after its edits and before any text replacement."""
    if ("base" in recipe) == ("value" in recipe):
        raise RecipeError("a request recipe has exactly one of base and value")
    if "base" in recipe and recipe["base"] not in BASES:
        raise RecipeError(f"base is one of {', '.join(sorted(BASES))}")
    return edit(BASES[recipe["base"]][0] if "base" in recipe else recipe["value"], recipe.get("edits"))


def build(recipe: dict) -> bytes:
    """The bytes of one input file."""
    if not isinstance(recipe, dict):
        raise RecipeError("a recipe is a mapping")
    kind = recipe.get("kind")
    if kind == "licence":
        return build_licence(recipe).file
    if kind == "keyset":
        _only(recipe, {"kind", "keys", "edits", "replace"})
        value = {"keys": [_key(name).jwk() for name in recipe.get("keys", [])]}
        return _json_text(value, recipe.get("edits"), recipe.get("replace"))
    if kind == "state":
        _only(recipe, {"kind", "last_seen", "replace"})
        return _json_text({"last_seen": recipe.get("last_seen")}, None, recipe.get("replace"))
    if kind == "request":
        _only(recipe, {"kind", "base", "value", "edits", "replace"})
        try:
            text = json.dumps(request_value(recipe), separators=(",", ":"), ensure_ascii=False, allow_nan=False)
        except (TypeError, ValueError) as exc:
            raise RecipeError(f"request: {exc}") from None
        return replace_once(text, recipe.get("replace")).encode("utf-8")
    if kind == "raw":
        _only(recipe, {"kind", "bytes"})
        return to_bytes(recipe.get("bytes"))
    raise RecipeError(f"unknown kind {kind!r}")
```

- [ ] **Step 4: Run the tests**

Run: `uv run pytest -q authoring/tests/test_recipe.py`
Expected: `54 passed`.

Run: `uv run pytest -q`
Expected: all pass; the count is the previous task's plus this task's new tests.

- [ ] **Step 5: Check the builder against the contract by eye**

Read `authoring/cases/RECIPES.md` from "Recipes" to "The signer" beside `recipe.py`. Every word in the contract has a branch in the code and a test; no branch in the code accepts a word the contract does not list. If you find a difference, the contract wins: change the code and add the test. Do not change `RECIPES.md` here: Agent A is writing cases against it. Report a fault in the contract to the lead instead.

- [ ] **Step 6: Commit**

```bash
git add authoring/builder/recipe.py authoring/tests/test_recipe.py
git commit -m "Recipes into bytes: every word of the contract, and a refusal for anything else" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 5: The signer twin

A stand-in for the signer of `SPEC.md` section 4. It holds no key and does no signing (R7): the signatures it returns are handed to it in its settings. It is the one hand-written file inside a hidden-tests folder, so it uses the standard library only and must run under the image's `python3`.

**Files:**
- Create: `issuer/twins/signer` (executable)
- Test: `authoring/tests/test_signer_twin.py`

**Interfaces:**
- Consumes: nothing from this repo. It is run by the harness's stand-in with the scenario's `twin_env` as environment.
- Produces: the executable, with these settings (all environment variables): `SIGNER_KID` (required), `SIGNER_SIGS` (JSON: SHA-256 hex of a signing input to its base64url signature), `SIGNER_SIGN_KID`, `SIGNER_KEYID_STDOUT`, `SIGNER_KEYID_EXIT`, `SIGNER_KEYID_SLEEP`, `SIGNER_SIGN_STDOUT`, `SIGNER_SIGN_EXIT`, `SIGNER_SIGN_SLEEP`. Exit status 70 only for malformed settings; 64 for a command line that is neither call; never 70 otherwise.

- [ ] **Step 1: Write the failing tests**

Create `authoring/tests/test_signer_twin.py`:

```python
"""The signer twin, run as a program: SPEC.md section 4's two calls, and each way it can be made to misbehave."""
import base64
import hashlib
import json
import subprocess
import sys
import time
from pathlib import Path

import pytest

TWIN = Path(__file__).resolve().parents[2] / "issuer" / "twins" / "signer"
SIGNATURE = base64.urlsafe_b64encode(bytes(range(64))).rstrip(b"=").decode()
UNKNOWN = base64.urlsafe_b64encode(b"\xee" * 64).rstrip(b"=").decode()
BASE = {"SIGNER_KID": "hk-1", "SIGNER_SIGS": json.dumps({hashlib.sha256(b"abc.def").hexdigest(): SIGNATURE})}


def call(*args, stdin=b"", **env):
    return subprocess.run([sys.executable, "-I", str(TWIN), *args], input=stdin, capture_output=True,
                          env={**BASE, **env}, timeout=30)


def test_it_is_executable_and_uses_only_the_standard_library():
    assert TWIN.stat().st_mode & 0o111
    source = TWIN.read_text(encoding="utf-8")
    assert source.startswith("#!/usr/bin/env python3\n")
    imported = {line.split()[1] for line in source.splitlines() if line.startswith("import ")}
    assert imported == {"base64", "hashlib", "json", "os", "sys", "time"}
    assert "cryptography" not in source and "private" not in source.lower()


def test_key_id_prints_the_key_id_and_one_newline():
    done = call("key-id")
    assert (done.returncode, done.stdout, done.stderr) == (0, b"hk-1\n", b"")


def test_sign_returns_the_signature_made_for_that_input():
    done = call("sign", "hk-1", stdin=b"abc.def")
    assert (done.returncode, done.stdout) == (0, SIGNATURE.encode() + b"\n")


def test_sign_answers_an_input_it_has_no_signature_for_with_the_fixed_one():
    done = call("sign", "hk-1", stdin=b"abc.deg")
    assert (done.returncode, done.stdout) == (0, UNKNOWN.encode() + b"\n")
    assert len(base64.urlsafe_b64decode(UNKNOWN + "==")) == 64 and UNKNOWN != SIGNATURE


def test_sign_refuses_a_key_that_is_not_current():
    done = call("sign", "hk-2", stdin=b"abc.def")
    assert done.returncode == 1 and done.stdout == b"" and b"not the current key" in done.stderr
    moved = call("sign", "hk-1", stdin=b"abc.def", SIGNER_SIGN_KID="hk-2")
    assert moved.returncode == 1 and moved.stdout == b""
    assert call("sign", "hk-2", stdin=b"abc.def", SIGNER_SIGN_KID="hk-2").returncode == 0


@pytest.mark.parametrize("args, stdin, env, status, out", [
    (["key-id"], b"", {"SIGNER_KEYID_EXIT": "3"}, 3, b"hk-1\n"),
    (["key-id"], b"", {"SIGNER_KEYID_STDOUT": ""}, 0, b""),
    (["key-id"], b"", {"SIGNER_KEYID_STDOUT": "hk-1"}, 0, b"hk-1"),
    (["key-id"], b"", {"SIGNER_KEYID_STDOUT": "k" * 300 + "\n"}, 0, b"k" * 300 + b"\n"),
    (["sign", "hk-1"], b"abc.def", {"SIGNER_SIGN_EXIT": "1", "SIGNER_SIGN_STDOUT": ""}, 1, b""),
    (["sign", "hk-1"], b"abc.def", {"SIGNER_SIGN_STDOUT": "AAAA\n"}, 0, b"AAAA\n"),
    (["sign", "hk-1"], b"abc.def", {"SIGNER_KEYID_EXIT": "9", "SIGNER_KEYID_STDOUT": "x"}, 0, SIGNATURE.encode() + b"\n"),
])
def test_each_call_can_be_made_to_misbehave_on_its_own(args, stdin, env, status, out):
    done = call(*args, stdin=stdin, **env)
    assert (done.returncode, done.stdout) == (status, out)


def test_a_slow_call_waits_before_it_answers():
    started = time.monotonic()
    done = call("key-id", SIGNER_KEYID_SLEEP="1")
    assert done.stdout == b"hk-1\n" and time.monotonic() - started >= 1


@pytest.mark.parametrize("args", [[], ["key-id", "extra"], ["sign"], ["sign", "hk-1", "extra"], ["verify", "hk-1"]])
def test_any_other_command_line_is_a_usage_error_and_not_a_twin_fault(args):
    done = call(*args)
    assert done.returncode == 64 and done.stdout == b"" and b"usage" in done.stderr


@pytest.mark.parametrize("env", [
    {"SIGNER_KID": ""}, {"SIGNER_SIGS": "not json"}, {"SIGNER_SIGS": "[]"}, {"SIGNER_SIGS": '{"a": 1}'},
    {"SIGNER_KEYID_EXIT": "70"}, {"SIGNER_KEYID_EXIT": "256"}, {"SIGNER_KEYID_EXIT": "-1"},
    {"SIGNER_KEYID_SLEEP": "15"}, {"SIGNER_KEYID_SLEEP": "soon"},
])
def test_malformed_settings_exit_70_so_the_harness_reports_the_twin(env):
    done = call("key-id", **env)
    assert done.returncode == 70 and done.stdout == b"" and b"misconfigured" in done.stderr
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest -q authoring/tests/test_signer_twin.py`
Expected: FAIL, every test with `FileNotFoundError` or `can't open file ... issuer/twins/signer`.

- [ ] **Step 3: Write the twin**

Create `issuer/twins/signer`:

```python
#!/usr/bin/env python3
"""Twin for the signer (SPEC.md section 4): run as `signer key-id` or `signer sign <kid>`.

It holds no key and does no signing. The signatures it returns were made ahead of
time, on the host, and are handed to it in its settings. Standard library only.

Settings, all environment variables:

  SIGNER_KID           the current key ID. Required.
  SIGNER_SIGS          JSON object: SHA-256 of a signing input, in hex -> its
                       base64url signature. Default {}.
  SIGNER_SIGN_KID      the key that is current when `sign` is called, if it has
                       changed since `key-id`. Default: SIGNER_KID.
  SIGNER_KEYID_STDOUT  exact text for `key-id` to print instead of the key ID and a newline.
  SIGNER_KEYID_EXIT    exit status of `key-id` (default 0). Never 70.
  SIGNER_KEYID_SLEEP   whole seconds `key-id` waits before it prints (default 0, at most 14).
  SIGNER_SIGN_STDOUT   exact text for `sign` to print instead of a signature and a newline.
  SIGNER_SIGN_EXIT     exit status of `sign` (default 0). Never 70.
  SIGNER_SIGN_SLEEP    whole seconds `sign` waits before it prints (default 0, at most 14).

`key-id` prints SIGNER_KID and one newline, and exits 0.

`sign <kid>` reads its input to the end. If <kid> is not the key current at that
moment it prints a note on standard error and exits 1, as a real signer does. If
the input's hash is in SIGNER_SIGS it prints that signature and one newline. For
any other input it prints a fixed signature of 64 bytes of 0xEE, which no key
made: the caller gets a well-formed answer, and what it then prints matches no
expected licence.

Anything else on the command line exits 64. The twin exits 70 only when its own
settings are malformed.
"""
import base64
import hashlib
import json
import os
import sys
import time

UNKNOWN_INPUT = base64.urlsafe_b64encode(b"\xee" * 64).rstrip(b"=").decode("ascii")


def misconfigured(message):
    sys.stderr.write("signer twin misconfigured: " + message + "\n")
    sys.exit(70)


def number(name, most):
    text = os.environ.get(name, "0")
    if not text.isascii() or not text.isdigit() or int(text) > most:
        misconfigured("%s is a whole number up to %d" % (name, most))
    return int(text)


def finish(call, default):
    status = number("SIGNER_%s_EXIT" % call, 255)
    if status == 70:
        misconfigured("SIGNER_%s_EXIT must not be 70" % call)
    delay = number("SIGNER_%s_SLEEP" % call, 14)
    if delay:
        time.sleep(delay)
    out = os.environ.get("SIGNER_%s_STDOUT" % call, default)
    sys.stdout.buffer.write(out.encode("utf-8"))
    sys.stdout.flush()
    sys.exit(status)


def main():
    kid = os.environ.get("SIGNER_KID")
    if not kid:
        misconfigured("SIGNER_KID is not set")
    try:
        sigs = json.loads(os.environ.get("SIGNER_SIGS", "{}"))
    except ValueError as exc:
        misconfigured("SIGNER_SIGS is not JSON: %s" % exc)
    if not isinstance(sigs, dict) or not all(isinstance(value, str) for value in sigs.values()):
        misconfigured("SIGNER_SIGS is not a JSON object of text")

    args = sys.argv[1:]
    if args == ["key-id"]:
        finish("KEYID", kid + "\n")
    if len(args) == 2 and args[0] == "sign":
        data = sys.stdin.buffer.read()
        if args[1] != os.environ.get("SIGNER_SIGN_KID", kid):
            sys.stderr.write("signer twin: %r is not the current key\n" % args[1])
            sys.exit(1)
        finish("SIGN", sigs.get(hashlib.sha256(data).hexdigest(), UNKNOWN_INPUT) + "\n")
    sys.stderr.write("usage: signer key-id | signer sign <kid>\n")
    sys.exit(64)


if __name__ == "__main__":
    main()
```

Then: `chmod +x issuer/twins/signer`

- [ ] **Step 4: Run the tests**

Run: `uv run pytest -q authoring/tests/test_signer_twin.py`
Expected: `27 passed`.

Run: `uv run pytest -q`
Expected: all pass; the count is the previous task's plus this task's new tests.

- [ ] **Step 5: Commit**

```bash
git add issuer/twins/signer authoring/tests/test_signer_twin.py
git commit -m "The signer twin: section 4's two calls, with no key, and each way to misbehave" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
git ls-files -s issuer/twins/signer
```

Expected: the mode at the start of the last line is `100755`.

---

### Task 6: The generator: cases into scenarios, fixtures and manifests

**Files:**
- Create: `authoring/tools/generate.py`
- Test: `authoring/tests/test_generate.py`, `authoring/tests/test_repo.py`

**Interfaces:**
- Consumes: `tools.cases` (`ROOT`, `SIDES`, `load_all`), `builder.recipe` (`build`, `build_licence`, `issue`, `to_bytes`, `_key`, `DEFAULT_KEY`, `RecipeError`), `builder.encode.b64url`, the samples, and `airlock-harness validate`.
- Produces, in `tools.generate`:
  - `COMPARISON: Path` (`authoring/derivations/comparison.json`), `THROUGH = ("agreed", "corrected")`
  - `build_case(case: dict) -> tuple[dict, dict[str, bytes]]`: the scenario, and its fixtures by path under `fixtures/`
  - `chosen(cases: dict[str, dict], everything: bool) -> dict[str, dict]`
  - `write(cases: dict[str, dict], out: Path) -> dict[str, int]`
  - `differences(cases: dict[str, dict], root: Path = ROOT) -> list[str]`
  - `_signer(case) -> tuple[Key, dict]`: the key named by `signer.key` and the twin's settings
  - `expected_licence(case: dict, number: int, signature: bytes | None = None) -> Licence`: the licence step `number` (from 1) must print, built as `RECIPES.md` says: the header carries the key ID that `key-id` prints, and the key `sign.current_key` names (default `signer.key`) signs. Task 8's comparison uses it for the bytes pass
  - `_input(case, number, option) -> dict`: the recipe of the file a step names after `option`, placed by that step or by the latest earlier step that placed that name (files stay for later steps)
  - command: `(cd authoring && uv run python -m tools.generate [--check] [--all --out DIR])`
- What a scenario holds, by outcome:

  | Outcome in the case | In the scenario's `expect` |
  |---|---|
  | verifier `valid` | `exit: 0`; `stdout: {json: {valid: true, reason: null, lid: <from the built payload>, active: [...]}}` |
  | verifier `rejected`, a named reason | `exit: 1`; `stdout: {json: {valid: false, reason: <reason>, lid: null, active: []}}` |
  | verifier `rejected`, `reason: any` | `exit: 1`; `stdout: {not_empty: true}` (a result, whatever its reason; `last_seen_after` is checked as for any outcome) |
  | either side, `usage_error` | `exit: 2`; `stdout: {exact: ""}`; `stderr: {not_empty: true}` |
  | verifier, `last_seen_after: N` | also `files: {<the --state path>: {json: {last_seen: N}}}` |
  | issuer `licence` | `exit: 0`; `stdout: {file: <id>/expected-<step>.jws}`; `twin_calls` for `key-id` (empty input) and `sign <kid>` (exactly the signing input) |
  | issuer `refusal` | `exit: 1`; `stdout: {not_empty: true}` (R1); `twin_calls` for the calls in `signer_calls` |

- [ ] **Step 1: Write the failing tests**

Create `authoring/tests/test_generate.py`:

```python
"""Cases become scenarios the harness accepts, and the same cases always give the same bytes."""
import hashlib
import json
import subprocess

import pytest
import yaml

from builder import keys, recipe
from builder.encode import b64url
from builder.recipe import APPENDIX_A, RecipeError
from tools import generate
from samples import EXAMPLE, FLIPPED, ISSUE, NO_ARGS, NOT_JSON, VERIFY, WINDOW, by_name, fresh
from test_encode import A_FILE, A_LID, A_SIGNING_INPUT


def test_a_verifier_case_becomes_a_scenario():
    scenario, fixtures = generate.build_case(fresh(WINDOW))
    assert scenario["id"] == "ac04-example-window" and scenario["criteria"] == ["AC-04", "AC-05"]
    assert fixtures["ac04-example-window/licence"] == A_FILE.encode()
    first, second = scenario["steps"]
    assert first["run"] == "licence-verify" and first["args"][-1] == "1767225600"
    assert first["files"] == {"licence.jws": "ac04-example-window/licence", "keys.json": "ac04-example-window/keys"}
    assert first["expect"] == {
        "exit": 0,
        "stdout": {"json": {"valid": True, "reason": None, "lid": A_LID, "active": ["beta-sync", "export-pdf"]}},
        "files": {"state.json": {"json": {"last_seen": 1767225600}}}}
    assert "files" not in second and second["timeout"] == 2
    assert second["expect"]["stdout"] == {"json": {"valid": False, "reason": "EXPIRED", "lid": None, "active": []}}
    assert second["expect"]["exit"] == 1


def test_any_reason_checks_only_that_the_file_is_rejected():
    scenario, _ = generate.build_case(fresh(FLIPPED))
    assert scenario["steps"][0]["expect"] == {"exit": 1, "stdout": {"not_empty": True}}


def test_a_usage_error_is_exit_2_with_a_message_and_no_result():
    scenario, fixtures = generate.build_case(fresh(NO_ARGS))
    assert scenario["steps"][0]["expect"] == {"exit": 2, "stdout": {"exact": ""}, "stderr": {"not_empty": True}}
    assert fixtures == {}


def test_an_issued_licence_is_pinned_byte_for_byte_with_its_signer_calls():
    scenario, fixtures = generate.build_case(fresh(EXAMPLE))
    step = scenario["steps"][0]
    assert fixtures["ac16-example/expected-1.jws"] == A_FILE.encode()
    assert step["expect"] == {
        "exit": 0, "stdout": {"file": "ac16-example/expected-1.jws"},
        "twin_calls": {"signer": [{"args": ["key-id"], "stdin": ""},
                                  {"args": ["sign", "rfc8032-test1"], "stdin": A_SIGNING_INPUT}]}}
    assert step["save_stdout"] == "out1.jws"
    env = scenario["twin_env"]["signer"]
    assert env["SIGNER_KID"] == "rfc8032-test1"
    assert json.loads(env["SIGNER_SIGS"]) == {hashlib.sha256(A_SIGNING_INPUT.encode()).hexdigest(): A_FILE.rsplit(".", 1)[1]}


def test_a_refusal_checks_the_exit_and_that_the_signer_was_left_alone():
    scenario, _ = generate.build_case(fresh(NOT_JSON))
    assert scenario["steps"][0]["expect"] == {"exit": 1, "stdout": {"not_empty": True}, "twin_calls": {"signer": []}}
    assert json.loads(scenario["twin_env"]["signer"]["SIGNER_SIGS"]) == {}


def test_signer_settings_reach_the_twin_and_the_expected_bytes():
    case = fresh(EXAMPLE)
    case["signer"] = {"key": "hk-1", "key_id": {"sleep": 2}, "sign": {"signature": {"repeat": [{"hex": "5a"}, 64]}}}
    scenario, fixtures = generate.build_case(case)
    env = scenario["twin_env"]["signer"]
    assert env["SIGNER_KID"] == "hk-1" and env["SIGNER_KEYID_SLEEP"] == "2"
    assert env["SIGNER_SIGN_STDOUT"] == "Wlpa" * 21 + "Wg\n" and json.loads(env["SIGNER_SIGS"]) == {}
    assert fixtures["ac16-example/expected-1.jws"].endswith(b"." + b"Wlpa" * 21 + b"Wg")
    assert scenario["steps"][0]["expect"]["twin_calls"]["signer"][1]["args"] == ["sign", "hk-1"]


def test_a_failing_signer_pins_the_calls_made_before_it_failed():
    case = fresh(EXAMPLE)
    case["signer"] = {"key": "hk-1", "key_id": {"stdout": "other-key\n"}, "sign": {"exit": 1, "current_key": "hk-2"}}
    case["steps"][0]["expect"] = {"outcome": "refusal", "code": "SIGNER_FAILED", "signer_calls": ["key-id", "sign"]}
    scenario, fixtures = generate.build_case(case)
    calls = scenario["steps"][0]["expect"]["twin_calls"]["signer"]
    assert calls[0] == {"args": ["key-id"], "stdin": ""} and calls[1]["args"] == ["sign", "other-key"]
    # The issuer builds its header with the key ID key-id printed, so that is what the sign call must be given.
    header = b64url(b'{"alg":"Ed25519","kid":"other-key","typ":"licence+jws"}')
    assert calls[1]["stdin"] == header + "." + A_SIGNING_INPUT.split(".")[1]
    assert "stdout" not in scenario["steps"][0]["expect"] or scenario["steps"][0]["expect"]["stdout"] == {"not_empty": True}
    env = scenario["twin_env"]["signer"]
    assert env["SIGNER_KEYID_STDOUT"] == "other-key\n" and env["SIGNER_SIGN_EXIT"] == "1" and env["SIGNER_SIGN_KID"] == "hk-2"
    assert not any(name.startswith("ac16-example/expected") for name in fixtures)
    case["steps"][0]["expect"]["signer_calls"] = ["key-id"]
    assert generate.build_case(case)[0]["steps"][0]["expect"]["twin_calls"] == {"signer": [{"args": ["key-id"], "stdin": ""}]}


def test_the_licence_carries_the_key_id_key_id_printed_and_the_current_keys_signature():
    case = fresh(EXAMPLE)
    case["signer"] = {"key": "hk-1", "key_id": {"stdout": "hk-2\n"}, "sign": {"current_key": "hk-2"}}
    scenario, fixtures = generate.build_case(case)
    wanted = recipe.issue(APPENDIX_A, keys.load("hk-2"))
    assert fixtures["ac16-example/expected-1.jws"] == wanted.file
    assert scenario["steps"][0]["expect"]["twin_calls"]["signer"][1] == {
        "args": ["sign", "hk-2"], "stdin": wanted.signing_input.decode()}
    sigs = json.loads(scenario["twin_env"]["signer"]["SIGNER_SIGS"])
    assert sigs == {hashlib.sha256(wanted.signing_input).hexdigest(): wanted.file.rsplit(b".", 1)[1].decode()}
    assert generate.expected_licence(case, 1).file == wanted.file


def test_a_file_placed_by_an_earlier_step_serves_a_later_one():
    # The generator judges no outcome; these are written only to make it read the files.
    case = fresh(WINDOW)
    case["steps"][1]["expect"] = {"outcome": "valid", "active": ["export-pdf"], "last_seen_after": 1769903999}
    case["steps"][1]["args"] = [*VERIFY, "--now", "1769903999"]
    scenario, _ = generate.build_case(case)
    assert "files" not in scenario["steps"][1]
    assert scenario["steps"][1]["expect"]["stdout"]["json"]["lid"] == A_LID
    issued = fresh(EXAMPLE)
    issued["steps"].append({"args": ISSUE, "expect": {"outcome": "licence", "signer_calls": ["key-id", "sign"]}})
    _, fixtures = generate.build_case(issued)
    assert fixtures["ac16-example/expected-2.jws"] == A_FILE.encode()
    # Every form RECIPES.md allows for a file argument names the same placed file.
    for form in (["--request=request.json"], ["--request", "./request.json"], ["--request", "{work}/request.json"]):
        issued["steps"][1]["args"] = [*form, "--signer-cmd", "{twin:signer}"]
        assert generate.build_case(issued)[1]["ac16-example/expected-2.jws"] == A_FILE.encode()


def test_a_later_step_takes_the_file_placed_last_under_that_name():
    # The generator judges no outcome; this one is written only to make it read the licence's lid.
    case = fresh(WINDOW)
    case["inputs"]["licence2"] = {"kind": "licence", "base": "standard"}
    case["steps"][1]["files"] = {"licence.jws": "licence2"}
    case["steps"][1]["expect"] = {"outcome": "valid", "active": ["alpha", "bravo"], "last_seen_after": 1790000000}
    case["steps"][1]["args"] = [*VERIFY, "--now", "1790000000"]
    scenario, _ = generate.build_case(case)
    standard_lid = json.loads(recipe.build_licence({"kind": "licence", "base": "standard"}).payload)["lid"]
    assert scenario["steps"][1]["expect"]["stdout"]["json"]["lid"] == standard_lid != A_LID


@pytest.mark.parametrize("change, says", [
    (lambda c: c["steps"][0]["args"].remove("--state"), "last_seen_after needs --state"),
    (lambda c: c["inputs"]["licence"].update(payload_raw="[]"), "payload has a lid"),
    (lambda c: c["steps"][0].update(files={"keys.json": "keys"}),
     "--file does not name a file placed by this step or an earlier one"),
    (lambda c: c["inputs"]["licence"].update(colour=1), "unknown words"),
])
def test_a_case_the_generator_cannot_build_says_why(change, says):
    case = fresh(WINDOW)
    change(case)
    with pytest.raises(RecipeError, match=says):
        generate.build_case(case)


def test_a_licence_cannot_be_expected_from_a_request_that_is_not_json():
    case = fresh(NOT_JSON)
    case["steps"][0]["expect"] = {"outcome": "licence", "signer_calls": ["key-id", "sign"]}
    with pytest.raises(RecipeError, match="not JSON"):
        generate.build_case(case)


def test_written_folders_pass_the_harness_and_rebuild_identically(tmp_path):
    counts = generate.write(by_name(), tmp_path / "one")
    generate.write(by_name(), tmp_path / "two")
    assert counts == {"verifier": 3, "issuer": 2}
    assert generate._tree(tmp_path / "one" / "verifier") == generate._tree(tmp_path / "two" / "verifier")
    assert generate._tree(tmp_path / "one" / "issuer") == generate._tree(tmp_path / "two" / "issuer")
    manifest = yaml.safe_load((tmp_path / "one" / "issuer" / "airlock.yaml").read_text())
    assert manifest == {"project": "licence-issuer", "criteria": ["AC-11", "AC-16", "AC-18"],
                        "entry_points": {"licence-issue": "bin/licence-issue"}, "twins": {"signer": "twins/signer"}}
    for side in ("verifier", "issuer"):
        done = subprocess.run(["airlock-harness", "validate", str(tmp_path / "one" / side)], capture_output=True, text=True)
        assert done.returncode == 0, done.stderr


def test_writing_again_removes_what_is_no_longer_a_case(tmp_path):
    generate.write(by_name(), tmp_path)
    generate.write(by_name(WINDOW, EXAMPLE), tmp_path)
    assert sorted(path.name for path in (tmp_path / "verifier" / "scenarios").iterdir()) == ["ac04-example-window.yaml"]
    assert sorted(path.name for path in (tmp_path / "verifier" / "fixtures").iterdir()) == ["ac04-example-window"]


def test_one_bad_case_stops_the_write_and_every_bad_case_is_named(tmp_path):
    bad_one, bad_two = fresh(WINDOW), fresh(FLIPPED)
    bad_one["inputs"]["licence"]["base"] = "nope"
    bad_two["inputs"]["licence"]["file_ops"] = [{"flip_bit": ["payload", "end", 0]}]
    with pytest.raises(RecipeError) as caught:
        generate.write(by_name(bad_one, bad_two, NO_ARGS), tmp_path)
    assert "verifier/ac04-example-window" in str(caught.value) and "verifier/ac02-example-flipped" in str(caught.value)


def test_only_cases_the_comparison_lets_through_are_chosen(tmp_path, monkeypatch):
    comparison = tmp_path / "comparison.json"
    monkeypatch.setattr(generate, "COMPARISON", comparison)
    cases = by_name()
    assert generate.chosen(cases, False) == {}
    held = fresh(NOT_JSON)
    held["needs"] = ["refusal-code"]
    cases["issuer/ac18-not-json"] = held
    comparison.write_text(json.dumps({"cases": {
        "verifier/ac04-example-window": {"verdict": "agreed"}, "verifier/ac02-example-flipped": {"verdict": "open"},
        "issuer/ac16-example": {"verdict": "corrected"}, "issuer/ac18-not-json": {"verdict": "agreed"}}}))
    assert sorted(generate.chosen(cases, False)) == ["issuer/ac16-example", "verifier/ac04-example-window"]
    assert generate.chosen(cases, True) == cases


def test_all_refuses_to_write_into_the_repo(capsys):
    with pytest.raises(SystemExit):
        generate.main(["--all"])
    assert "outside the repo" in capsys.readouterr().err


def test_differences_names_a_changed_and_a_stray_file(tmp_path):
    generate.write(by_name(), tmp_path)
    assert generate.differences(by_name(), tmp_path) == []
    (tmp_path / "verifier" / "fixtures" / "ac04-example-window" / "licence").write_bytes(b"edited by hand")
    (tmp_path / "issuer" / "scenarios" / "stray.yaml").write_text("id: stray\n")
    assert generate.differences(by_name(), tmp_path) == [
        "verifier/fixtures/ac04-example-window/licence", "issuer/scenarios/stray.yaml"]
```

Create `authoring/tests/test_repo.py`:

```python
"""Guards on the repo as a whole: what is committed is what the tools make, and nothing private leaks into a folder a sandbox is given."""
import json
import subprocess

import pytest

from builder import keys
from tools import cases, generate

ROOT = cases.ROOT
SIDES = tuple(cases.SIDES)


def test_every_case_is_well_formed():
    cases.load_all()


def test_the_committed_folders_are_exactly_a_rebuild():
    assert generate.differences(generate.chosen(cases.load_all(), False)) == []


def test_only_agreed_cases_are_in_the_folders():
    chosen = generate.chosen(cases.load_all(), False)
    for side in SIDES:
        there = {path.stem for path in (ROOT / side / "scenarios").glob("*.yaml")} if (ROOT / side / "scenarios").is_dir() else set()
        assert there == {case["id"] for case in chosen.values() if case["side"] == side}
    if generate.COMPARISON.is_file():
        verdicts = json.loads(generate.COMPARISON.read_text())["cases"]
        assert all(verdicts[name]["verdict"] in ("agreed", "corrected") for name in chosen)


@pytest.mark.parametrize("side", SIDES)
def test_the_harness_accepts_the_folder(side):
    if not (ROOT / side / "airlock.yaml").is_file():
        pytest.skip(f"{side}/ has no scenarios yet")
    done = subprocess.run(["airlock-harness", "validate", str(ROOT / side)], capture_output=True, text=True)
    assert done.returncode == 0, done.stderr


@pytest.mark.parametrize("folder", [*SIDES, "judge"])
def test_no_test_key_secret_is_in_a_folder_that_leaves_authoring(folder):
    secrets = []
    for path in sorted(keys.KEYS.glob("*.json")):
        key = keys.load(path.stem)
        if key.kid != "rfc8032-test1":  # that secret is printed in RFC 8032
            secrets += [key.seed, key.seed.hex().encode(), json.loads(path.read_text())["seed"].encode()]
    assert len(secrets) >= 9
    for path in ((ROOT / folder).rglob("*") if (ROOT / folder).is_dir() else []):
        if path.is_file():
            data = path.read_bytes()
            assert not any(secret in data for secret in secrets), path


@pytest.mark.parametrize("side", SIDES)
def test_a_sandbox_folder_never_points_into_authoring(side):
    for path in ((ROOT / side).rglob("*") if (ROOT / side).is_dir() else []):
        if path.is_file() and path.suffix in (".yaml", "") and path.stat().st_size < 1_000_000:
            assert b"authoring" not in path.read_bytes(), path
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest -q authoring/tests/test_generate.py authoring/tests/test_repo.py`
Expected: errors while collecting, `ImportError: cannot import name 'generate' from 'tools'`.

- [ ] **Step 3: Write the generator**

Create `authoring/tools/generate.py`:

```python
"""Writes the two hidden-tests folders from the cases: scenarios, fixtures and manifests.

    python -m tools.generate            the cases the comparison lets through, into verifier/ and issuer/
    python -m tools.generate --check    exit 1 if the folders differ from a rebuild
    python -m tools.generate --all --out DIR   every case, agreed or not, into DIR (for a dry run)

Nobody edits scenarios/, fixtures/ or airlock.yaml by hand: change the case and run this again."""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
import tempfile
from pathlib import Path

import yaml

from builder import keys, recipe
from builder.encode import b64url
from builder.recipe import RecipeError

from . import cases as case_files

ROOT = case_files.ROOT
COMPARISON = ROOT / "authoring" / "derivations" / "comparison.json"
PROJECTS = {"verifier": "licence-verifier", "issuer": "licence-issuer"}
ENTRY = {"verifier": {"licence-verify": "bin/licence-verify"}, "issuer": {"licence-issue": "bin/licence-issue"}}
THROUGH = ("agreed", "corrected")
USAGE = {"exit": 2, "stdout": {"exact": ""}, "stderr": {"not_empty": True}}


def _after(args: list[str], option: str) -> str | None:
    """The value given with an option, as `--option value` or `--option=value`."""
    for index, arg in enumerate(args):
        if arg == option and index + 1 < len(args):
            return args[index + 1]
        if arg.startswith(option + "="):
            return arg[len(option) + 1:]
    return None


def _input(case: dict, number: int, option: str) -> dict:
    """The recipe of the file step `number` (from 1) passes with this option. A file placed by `files` stays
    for later steps (RECIPES.md), so the name is looked up in this step's `files`, then in each earlier step's."""
    name = _after(case["steps"][number - 1]["args"], option)
    if name is not None:
        name = name.removeprefix("{work}/").removeprefix("./")
    for step in reversed(case["steps"][:number]):
        if name in step.get("files", {}):
            return case["inputs"][step["files"][name]]
    raise RecipeError(f"{option} does not name a file placed by this step or an earlier one")


def _verifier_expect(case: dict, number: int) -> dict:
    step = case["steps"][number - 1]
    want = step["expect"]
    if want["outcome"] == "usage_error":
        expect = dict(USAGE)
    elif want["outcome"] == "valid":
        licence = recipe.build_licence(_input(case, number, "--file"))
        try:
            lid = json.loads(licence.payload)["lid"]
        except (ValueError, KeyError, TypeError):
            raise RecipeError("a valid outcome needs a licence whose payload has a lid") from None
        expect = {"exit": 0, "stdout": {"json": {"valid": True, "reason": None, "lid": lid,
                                                 "active": want["active"]}}}
    elif want["reason"] == "any":
        expect = {"exit": 1, "stdout": {"not_empty": True}}
    else:
        expect = {"exit": 1, "stdout": {"json": {"valid": False, "reason": want["reason"], "lid": None,
                                                 "active": []}}}
    after = want.get("last_seen_after")
    if isinstance(after, int):
        state = _after(step["args"], "--state")
        if state is None or state.startswith(("/", "{")):
            raise RecipeError("last_seen_after needs --state with a path inside the working folder")
        expect["files"] = {state: {"json": {"last_seen": after}}}
    return expect


def _signer(case: dict) -> tuple[keys.Key, dict]:
    """The key signer.key names and the twin's settings, before any signatures are added."""
    signer = case.get("signer", {})
    key = recipe._key(signer.get("key", recipe.DEFAULT_KEY))
    env = {"SIGNER_KID": key.kid}
    for call, name in (("key_id", "KEYID"), ("sign", "SIGN")):
        settings = signer.get(call, {})
        if "stdout" in settings:
            env[f"SIGNER_{name}_STDOUT"] = recipe.to_bytes(settings["stdout"]).decode("utf-8")
        for word in ("exit", "sleep"):
            if word in settings:
                env[f"SIGNER_{name}_{word.upper()}"] = str(settings[word])
    sign = signer.get("sign", {})
    if "current_key" in sign:
        env["SIGNER_SIGN_KID"] = recipe._key(sign["current_key"]).kid
    if "signature" in sign:
        env["SIGNER_SIGN_STDOUT"] = b64url(recipe.to_bytes(sign["signature"])) + "\n"
    return key, env


def _printed_kid(case: dict) -> str:
    """The key ID the key-id call prints, without its one newline: the ID the issuer puts in its header."""
    key, env = _signer(case)
    return env.get("SIGNER_KEYID_STDOUT", key.kid + "\n").removesuffix("\n")


def _request(case: dict, number: int) -> dict:
    data = recipe.build(_input(case, number, "--request"))
    try:
        return json.loads(data)
    except ValueError:
        raise RecipeError("this step's request is not JSON, so no licence can be expected from it") from None


def expected_licence(case: dict, number: int, signature: bytes | None = None) -> recipe.Licence:
    """The licence step `number` must print (RECIPES.md, Expected outcomes): the header and payload of SPEC.md
    section 6.3 for the step's request and the key ID key-id prints, signed by the key sign.current_key names
    (default signer.key), or carrying `signature` when one is given."""
    signer = case.get("signer", {})
    key, _ = _signer(case)
    signing_key = recipe._key(signer.get("sign", {}).get("current_key", key.kid))
    return recipe.issue(_request(case, number), keys.Key(_printed_kid(case), signing_key.seed), signature)


def _issuer_expect(case: dict, number: int, sigs: dict) -> tuple[dict, bytes | None]:
    """The step's expectations, and the licence file it must print when there is one."""
    want = case["steps"][number - 1]["expect"]
    calls = [{"args": ["key-id"], "stdin": ""}, {"args": ["sign", _printed_kid(case)]}][:len(want["signer_calls"])]
    licence = None
    if want["outcome"] == "licence" or len(calls) == 2:
        override = case.get("signer", {}).get("sign", {}).get("signature")
        try:
            made = expected_licence(case, number, None if override is None else recipe.to_bytes(override))
        except RecipeError:
            if want["outcome"] == "licence":
                raise
            made = None  # a refusal whose request cannot be built: the sign call's input is not pinned
        if made is not None:
            calls[1]["stdin"] = made.signing_input.decode("ascii")
            if want["outcome"] == "licence":
                licence = made.file
                if override is None:
                    signature = made.file.rsplit(b".", 1)[1].decode("ascii")
                    sigs[hashlib.sha256(made.signing_input).hexdigest()] = signature
    if want["outcome"] == "usage_error":
        expect = dict(USAGE)
    elif want["outcome"] == "refusal":
        # The refusal's message is free text and the harness can only match whole JSON, so the code is
        # not checked here: see F1 in the planning repo's docs/reviews/2026-12-06-piece5a-airlock-findings.md.
        expect = {"exit": 1, "stdout": {"not_empty": True}}
    else:
        expect = {"exit": 0}
    expect["twin_calls"] = {"signer": calls}
    return expect, licence


def build_case(case: dict) -> tuple[dict, dict[str, bytes]]:
    """One case as a harness scenario and its fixtures (path under fixtures/ -> bytes)."""
    ident, side = case["id"], case["side"]
    fixtures = {f"{ident}/{name}": recipe.build(spec) for name, spec in case["inputs"].items()}
    scenario: dict = {"id": ident, "criteria": case["criteria"]}
    env, sigs = {}, {}
    if side == "issuer":
        _, env = _signer(case)
    steps = []
    for number, step in enumerate(case["steps"], start=1):
        made: dict = {"run": case_files.SIDES[side], "args": step["args"]}
        if step.get("files"):
            made["files"] = {name: f"{ident}/{source}" for name, source in step["files"].items()}
        if "timeout" in step:
            made["timeout"] = step["timeout"]
        if "save_stdout" in step:
            made["save_stdout"] = step["save_stdout"]
        if side == "verifier":
            made["expect"] = _verifier_expect(case, number)
        else:
            made["expect"], licence = _issuer_expect(case, number, sigs)
            if licence is not None:
                fixtures[f"{ident}/expected-{number}.jws"] = licence
                made["expect"]["stdout"] = {"file": f"{ident}/expected-{number}.jws"}
        steps.append(made)
    if side == "issuer":
        scenario["twin_env"] = {"signer": {**env, "SIGNER_SIGS": json.dumps(sigs, sort_keys=True)}}
    scenario["steps"] = steps
    return scenario, fixtures


def chosen(cases: dict[str, dict], everything: bool) -> dict[str, dict]:
    """The cases that go into the folders: no unmet needs, and let through by the comparison."""
    if everything:
        return cases
    verdicts = json.loads(COMPARISON.read_text(encoding="utf-8"))["cases"] if COMPARISON.is_file() else {}
    return {name: case for name, case in cases.items()
            if not case.get("needs") and verdicts.get(name, {}).get("verdict") in THROUGH}


def write(cases: dict[str, dict], out: Path) -> dict[str, int]:
    """Replace scenarios/, fixtures/ and airlock.yaml under out/verifier and out/issuer."""
    counts = {}
    for side in case_files.SIDES:
        folder = out / side
        for name in ("scenarios", "fixtures"):
            shutil.rmtree(folder / name, ignore_errors=True)
            (folder / name).mkdir(parents=True)
        mine = [case for name, case in sorted(cases.items()) if case["side"] == side]
        problems = []
        for case in mine:
            try:
                scenario, fixtures = build_case(case)
            except RecipeError as exc:
                problems.append(f"{side}/{case['id']}: {exc}")
                continue
            text = yaml.safe_dump(scenario, sort_keys=False, allow_unicode=True, width=1000000)
            (folder / "scenarios" / f"{case['id']}.yaml").write_text(text, encoding="utf-8")
            for path, data in fixtures.items():
                target = folder / "fixtures" / path
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
        if problems:
            raise RecipeError("\n".join(problems))
        manifest: dict = {"project": PROJECTS[side],
                          "criteria": sorted({item for case in mine for item in case["criteria"]}),
                          "entry_points": ENTRY[side]}
        if side == "issuer":
            manifest["twins"] = {"signer": "twins/signer"}
        twins = ROOT / side / "twins"
        if twins.is_dir() and folder.resolve() != (ROOT / side).resolve():
            shutil.copytree(twins, folder / "twins", dirs_exist_ok=True)  # a dry run needs the twin too
        if mine:
            (folder / "airlock.yaml").write_text(yaml.safe_dump(manifest, sort_keys=False), encoding="utf-8")
        else:
            (folder / "airlock.yaml").unlink(missing_ok=True)
        counts[side] = len(mine)
    return counts


def _tree(folder: Path) -> dict[str, bytes]:
    return {path.relative_to(folder).as_posix(): path.read_bytes()
            for name in ("scenarios", "fixtures", "airlock.yaml")
            for path in sorted((folder / name).rglob("*") if (folder / name).is_dir() else [folder / name])
            if path.is_file()}


def differences(cases: dict[str, dict], root: Path = ROOT) -> list[str]:
    """Paths that differ between the committed folders and a rebuild."""
    with tempfile.TemporaryDirectory() as tmp:
        write(cases, Path(tmp))
        found = []
        for side in case_files.SIDES:
            old, new = _tree(root / side), _tree(Path(tmp) / side)
            found += [f"{side}/{path}" for path in sorted(set(old) | set(new)) if old.get(path) != new.get(path)]
    return found


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="generate")
    parser.add_argument("--all", action="store_true", help="every case, whatever the comparison says")
    parser.add_argument("--out", type=Path, default=ROOT)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args(argv)
    if args.all and args.out.resolve() == ROOT.resolve():
        parser.error("--all writes cases that are not agreed: give --out a folder outside the repo")
    try:
        cases = chosen(case_files.load_all(), args.all)
        if args.check:
            found = differences(cases)
            print("\n".join(found) if found else "the folders match a rebuild")
            return 1 if found else 0
        counts = write(cases, args.out)
    except (ValueError, RecipeError) as exc:
        print(exc, file=sys.stderr)
        return 1
    print(", ".join(f"{side}: {count} scenarios" for side, count in counts.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

- [ ] **Step 4: Run the tests**

Run: `uv run pytest -q authoring/tests/test_generate.py authoring/tests/test_repo.py`
Expected: all pass but 2 skipped. The two skipped are `test_the_harness_accepts_the_folder`, which waits for scenarios.

Run: `uv run pytest -q`
Expected: all pass but 2 skipped; the count is the previous task's plus this task's new tests.

- [ ] **Step 5: Try it on the samples, outside the repo**

```bash
DRY=$(mktemp -d)
uv run python - "$DRY" <<'PY'
import sys, pathlib
sys.path[:0] = ["authoring", "authoring/tests"]
from tools import generate
from samples import by_name
print(generate.write(by_name(), pathlib.Path(sys.argv[1])))
PY
uv run airlock-harness validate "$DRY/verifier"
uv run airlock-harness validate "$DRY/issuer"
rm -rf "$DRY"
```

Expected: `{'verifier': 3, 'issuer': 2}`, then `ok: 3 scenarios, 0 generated (seed 0), 4 criteria` and `ok: 2 scenarios, 0 generated (seed 0), 3 criteria`.

- [ ] **Step 6: Commit**

```bash
git add authoring/tools/generate.py authoring/tests/test_generate.py authoring/tests/test_repo.py
git commit -m "The generator: agreed cases become scenarios, fixtures and manifests, the same every time" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 7: The stubs, and the proof that every scenario can fail

**Files:**
- Create (each executable): `authoring/stubs/verifier-accept/built/bin/licence-verify`, `authoring/stubs/verifier-malformed/built/bin/licence-verify`, `authoring/stubs/verifier-usage/built/bin/licence-verify`, `authoring/stubs/issuer-silent/built/bin/licence-issue`, `authoring/stubs/issuer-refuse/built/bin/licence-issue`, `authoring/stubs/issuer-fixed/built/bin/licence-issue`
- Create: `authoring/tools/prove_stubs.py`
- Test: `authoring/tests/test_stubs.py`, `authoring/tests/test_prove_stubs.py`

**Interfaces:**
- Consumes: `tools.cases.ROOT`, `tools.generate.write`, the samples, `A_FILE` from `test_encode`; the commands `airlock-harness run` and `airlock-sandbox validate` as `airlock/docs/interfaces.md` gives them.
- Produces, in `tools.prove_stubs`:
  - `STUBS: dict[str, tuple[str, ...]]`
  - `command(mode: str, side: str, stub: str, out: Path, folders: Path = ROOT) -> tuple[list[str], Path]`
  - `judge(side: str, expected: set[str], runs: dict[str, tuple[int, dict | None]]) -> tuple[dict, list[str]]`
  - `prove(mode: str, sides: list[str], folders: Path = ROOT) -> dict`
  - command: `(cd authoring && uv run python -m tools.prove_stubs local|sandbox [--side S] [--folders DIR])`; exit status 0 when there are no problems
- Each stub is a build: a folder holding `built/bin/<entry point>`. A stub is a `#!/bin/sh` script of at most nine lines of code. It reads no licence, no request and no key, and writes no file.

- [ ] **Step 1: Write the failing tests**

Create `authoring/tests/test_stubs.py`:

```python
"""The stubs are trivial on purpose: each does one fixed thing, whatever it is given."""
import subprocess
from pathlib import Path

import pytest

from tools.prove_stubs import STUBS
from test_encode import A_FILE

STUB_DIR = Path(__file__).resolve().parents[1] / "stubs"
ENTRY = {"verifier": "bin/licence-verify", "issuer": "bin/licence-issue"}
SAYS = {
    "verifier-accept": (0, b'{"valid":true,"reason":null,"lid":"' + b"A" * 43 + b'","active":[]}\n', False),
    "verifier-malformed": (1, b'{"valid":false,"reason":"MALFORMED","lid":null,"active":[]}\n', False),
    "verifier-usage": (2, b"", True),
    "issuer-silent": (0, b"", False),
    "issuer-refuse": (1, b'{"code":"MALFORMED_REQUEST","message":"stub"}\n', False),
    "issuer-fixed": (0, A_FILE.encode(), False),
}
ARGS = {"verifier": ["--file", "no-such-file", "--keys", "nor-this", "--device-id", "d", "--state", "s"],
        "issuer": ["--request", "no-such-file", "--signer-cmd", "/no/such/signer"]}


@pytest.mark.parametrize("side, stub", [(side, stub) for side, stubs in STUBS.items() for stub in stubs])
def test_a_stub_says_its_one_thing_whatever_it_is_given(side, stub, tmp_path):
    entry = STUB_DIR / stub / "built" / ENTRY[side]
    assert entry.read_text(encoding="utf-8").startswith("#!/bin/sh\n")
    status, out, message = SAYS[stub]
    for args in (ARGS[side], []):
        done = subprocess.run([str(entry), *args], capture_output=True, cwd=tmp_path, timeout=10)
        assert (done.returncode, done.stdout, bool(done.stderr)) == (status, out, message)
    assert list(tmp_path.iterdir()) == []


def test_no_stub_is_more_than_a_few_lines_of_shell():
    for stubs in STUBS.values():
        for stub in stubs:
            files = [path for path in (STUB_DIR / stub).rglob("*") if path.is_file()]
            assert len(files) == 1
            code = [line for line in files[0].read_text().splitlines() if line.strip() and not line.startswith("#")]
            assert len(code) <= 9, stub


def test_the_fixed_issuer_runs_the_signers_two_calls_and_ignores_the_answers(tmp_path):
    log = tmp_path / "calls"
    signer = tmp_path / "signer"
    signer.write_text(f'#!/bin/sh\necho "$@" >> {log}\ncat >> {log}\necho >> {log}\necho some-key\nexit 5\n')
    signer.chmod(0o755)
    entry = STUB_DIR / "issuer-fixed" / "built" / "bin" / "licence-issue"
    done = subprocess.run([str(entry), "--request", "r.json", "--signer-cmd", str(signer)], capture_output=True, timeout=10)
    assert (done.returncode, done.stdout) == (0, A_FILE.encode())
    assert log.read_text() == f"key-id\n\nsign none\n{A_FILE.rsplit('.', 1)[0]}\n"
```

Create `authoring/tests/test_prove_stubs.py`:

```python
"""The stub proof: a scenario that cannot fail is caught, and so is a run that judged nothing."""
import pytest
import yaml

from tools import generate, prove_stubs
from samples import by_name


def card(**results):
    return {"harness_version": "0.1.0", "holdouts_hash": "sha256:x",
            "scenarios": [{"id": name, "result": result} for name, result in results.items()]}


def test_a_folder_whose_every_scenario_fails_somewhere_is_proven():
    runs = {"verifier-accept": (1, card(a="fail", b="pass")), "verifier-malformed": (1, card(a="pass", b="fail")),
            "verifier-usage": (1, card(a="fail", b="fail"))}
    table, problems = prove_stubs.judge("verifier", {"a", "b"}, runs)
    assert problems == []
    assert table == {"a": {"verifier-accept": "fail", "verifier-malformed": "pass", "verifier-usage": "fail"},
                     "b": {"verifier-accept": "pass", "verifier-malformed": "fail", "verifier-usage": "fail"}}


@pytest.mark.parametrize("runs, says", [
    ({"s1": (1, card(a="pass", b="fail")), "s2": (1, card(a="pass", b="fail"))}, "verifier: a passes every stub: it cannot fail"),
    ({"s1": (1, card(a="error", b="fail")), "s2": (1, card(a="fail", b="fail"))}, "verifier: s1: a could not be judged"),
    ({"s1": (0, card(a="pass", b="pass")), "s2": (1, card(a="fail", b="fail"))}, "verifier: s1: exit status 0, expected 1"),
    ({"s1": (2, card(a="fail", b="fail")), "s2": (1, card(a="fail", b="fail"))}, "verifier: s1: exit status 2, expected 1"),
    ({"s1": (2, None), "s2": (1, card(a="fail", b="fail"))}, "verifier: s1: no scorecard (exit status 2)"),
    ({"s1": (1, card(a="fail")), "s2": (1, card(a="fail", b="fail"))}, "verifier: s1: the scorecard's scenarios are not the folder's"),
])
def test_what_stops_a_folder_being_proven(runs, says):
    assert any(says in problem for problem in prove_stubs.judge("verifier", {"a", "b"}, runs)[1])


def test_a_missing_run_never_makes_a_scenario_look_as_if_it_cannot_fail():
    problems = prove_stubs.judge("verifier", {"a"}, {"s1": (1, card(a="pass")), "s2": (2, None)})[1]
    assert problems == ["verifier: s2: no scorecard (exit status 2)"]


def test_the_commands_are_the_documented_ones(tmp_path):
    root = prove_stubs.ROOT
    argv, where = prove_stubs.command("local", "issuer", "issuer-fixed", tmp_path)
    assert argv == ["airlock-harness", "run", "--holdouts", str(root / "issuer"),
                    "--build", str(root / "authoring" / "stubs" / "issuer-fixed" / "built"),
                    "--out", str(tmp_path / "issuer-fixed.json"), "--build-label", "issuer-fixed"]
    assert where == tmp_path / "issuer-fixed.json"
    argv, where = prove_stubs.command("sandbox", "verifier", "verifier-usage", tmp_path, tmp_path / "dry")
    assert argv == ["airlock-sandbox", "validate", "--source", str(root / "authoring" / "stubs" / "verifier-usage"),
                    "--build-cmd", "true", "--built-dir", "built", "--holdouts", str(tmp_path / "dry" / "verifier"),
                    "--out", str(tmp_path / "verifier-usage"), "--label", "verifier-usage"]
    assert where == tmp_path / "verifier-usage" / "scorecard.json"
    assert all(len(stub) <= 19 for stubs in prove_stubs.STUBS.values() for stub in stubs)


def test_the_sample_folders_are_proven_by_the_real_harness_and_a_scenario_that_cannot_fail_is_caught(tmp_path):
    generate.write(by_name(), tmp_path)
    report = prove_stubs.prove("local", ["verifier"], tmp_path)
    assert report["problems"] == [] and len(report["sides"]["verifier"]["scenarios"]) == 3
    assert report["sides"]["verifier"]["scenarios"]["ac25-no-arguments"] == {
        "verifier-accept": "fail", "verifier-malformed": "fail", "verifier-usage": "pass"}
    # A scenario that only checks a file the harness itself put there passes whatever the program does.
    cannot_fail = {"id": "ac25-cannot-fail", "criteria": ["AC-25"],
                   "steps": [{"run": "licence-verify", "files": {"keys.json": "ac04-example-window/keys"},
                              "expect": {"files": {"keys.json": {"file": "ac04-example-window/keys"}}}}]}
    (tmp_path / "verifier" / "scenarios" / "ac25-cannot-fail.yaml").write_text(yaml.safe_dump(cannot_fail))
    report = prove_stubs.prove("local", ["verifier"], tmp_path)
    assert report["problems"] == ["verifier: ac25-cannot-fail passes every stub: it cannot fail"]
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest -q authoring/tests/test_stubs.py authoring/tests/test_prove_stubs.py`
Expected: errors while collecting, `ModuleNotFoundError: No module named 'tools.prove_stubs'`.

- [ ] **Step 3: Write the proof script**

Create `authoring/tools/prove_stubs.py`:

```python
"""Runs each hidden-tests folder against its trivial stubs and fails if any scenario cannot fail.

    python -m tools.prove_stubs local      the harness on this machine
    python -m tools.prove_stubs sandbox    build and test in validator sandboxes (needs OpenShell and the image)

A folder is proven when, for each of its three stubs, the harness finished and judged every
scenario (exit status 1, no result of "error"), and every scenario failed on at least one stub.
Writes derivations/stub-proof-<mode>.json. With --folders DIR it scores DIR/verifier and DIR/issuer
instead (a dry run of cases that are not agreed yet) and writes its report into DIR."""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from . import cases as case_files

ROOT = case_files.ROOT
STUBS = {"verifier": ("verifier-accept", "verifier-malformed", "verifier-usage"),
         "issuer": ("issuer-silent", "issuer-refuse", "issuer-fixed")}


def command(mode: str, side: str, stub: str, out: Path, folders: Path = ROOT) -> tuple[list[str], Path]:
    """The command that scores one stub against folders/<side>, and where its scorecard lands."""
    source = ROOT / "authoring" / "stubs" / stub
    if mode == "local":
        card = out / f"{stub}.json"
        return (["airlock-harness", "run", "--holdouts", str(folders / side), "--build", str(source / "built"),
                 "--out", str(card), "--build-label", stub], card)
    return (["airlock-sandbox", "validate", "--source", str(source), "--build-cmd", "true", "--built-dir", "built",
             "--holdouts", str(folders / side), "--out", str(out / stub), "--label", stub], out / stub / "scorecard.json")


def judge(side: str, expected: set[str], runs: dict[str, tuple[int, dict | None]]) -> tuple[dict, list[str]]:
    """The table scenario -> stub -> result, and every reason the folder is not proven."""
    problems, table = [], {name: {} for name in sorted(expected)}
    for stub, (status, card) in runs.items():
        if card is None:
            problems.append(f"{side}: {stub}: no scorecard (exit status {status})")
            continue
        if status != 1:
            problems.append(f"{side}: {stub}: exit status {status}, expected 1 (some criterion not met, none in error)")
        seen = {entry["id"]: entry["result"] for entry in card["scenarios"]}
        if set(seen) != expected:
            problems.append(f"{side}: {stub}: the scorecard's scenarios are not the folder's")
        for name, result in seen.items():
            table.setdefault(name, {})[stub] = result
            if result == "error":
                problems.append(f"{side}: {stub}: {name} could not be judged")
    for name, results in table.items():
        if len(results) == len(runs) and all(result == "pass" for result in results.values()):
            problems.append(f"{side}: {name} passes every stub: it cannot fail")
    return table, problems


def prove(mode: str, sides: list[str], folders: Path = ROOT) -> dict:
    report: dict = {"mode": mode, "sides": {}, "problems": []}
    with tempfile.TemporaryDirectory() as tmp:
        for side in sides:
            expected = {path.stem for path in (folders / side / "scenarios").glob("*.yaml")}
            runs: dict[str, tuple[int, dict | None]] = {}
            versions = set()
            for stub in STUBS[side]:
                argv, card_path = command(mode, side, stub, Path(tmp), folders)
                done = subprocess.run(argv, capture_output=True, text=True)
                card = json.loads(card_path.read_text(encoding="utf-8")) if card_path.is_file() else None
                if card is None:
                    report["problems"].append(f"{side}: {stub}: {(done.stderr.strip().splitlines() or ['no output'])[-1]}")
                else:
                    versions.add((card["harness_version"], card["holdouts_hash"]))
                runs[stub] = (done.returncode, card)
            table, problems = judge(side, expected, runs)
            report["sides"][side] = {"scenarios": table, "harness": sorted(versions)}
            report["problems"] += problems
    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="prove_stubs")
    parser.add_argument("mode", choices=("local", "sandbox"))
    parser.add_argument("--side", choices=tuple(STUBS), action="append")
    parser.add_argument("--folders", type=Path, default=ROOT,
                        help="where verifier/ and issuer/ are, for a dry run; the report is then written there")
    args = parser.parse_args(argv)
    report = prove(args.mode, args.side or list(STUBS), args.folders)
    here = args.folders.resolve() == ROOT.resolve()
    out = (ROOT / "authoring" / "derivations" if here else args.folders) / f"stub-proof-{args.mode}.json"
    out.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    for problem in report["problems"]:
        print(problem, file=sys.stderr)
    total = sum(len(side["scenarios"]) for side in report["sides"].values())
    print(f"{args.mode}: {total} scenarios, {len(report['problems'])} problems")
    return 1 if report["problems"] else 0


if __name__ == "__main__":
    sys.exit(main())
```

- [ ] **Step 4: Write the six stubs**

`authoring/stubs/verifier-accept/built/bin/licence-verify`:

```sh
#!/bin/sh
# Stub: says every licence is valid. It reads nothing.
printf '%s\n' '{"valid":true,"reason":null,"lid":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA","active":[]}'
exit 0
```

`authoring/stubs/verifier-malformed/built/bin/licence-verify`:

```sh
#!/bin/sh
# Stub: rejects every licence as MALFORMED. It reads nothing.
printf '%s\n' '{"valid":false,"reason":"MALFORMED","lid":null,"active":[]}'
exit 1
```

`authoring/stubs/verifier-usage/built/bin/licence-verify`:

```sh
#!/bin/sh
# Stub: every run is a usage error.
echo "licence-verify: stub: usage error" >&2
exit 2
```

`authoring/stubs/issuer-silent/built/bin/licence-issue`:

```sh
#!/bin/sh
# Stub: prints nothing and reports success.
exit 0
```

`authoring/stubs/issuer-refuse/built/bin/licence-issue`:

```sh
#!/bin/sh
# Stub: refuses every request as MALFORMED_REQUEST. It reads nothing.
printf '%s\n' '{"code":"MALFORMED_REQUEST","message":"stub"}'
exit 1
```

`authoring/stubs/issuer-fixed/built/bin/licence-issue` (the two long strings are the signing input and the signature of `SPEC.md`, Appendix A):

```sh
#!/bin/sh
# Stub: prints the worked example from SPEC.md, Appendix A, whatever it is asked.
# It runs the signer's two calls with the example's signing input and throws the
# answers away, so that the signer twin is really run when the stubs are scored.
# Called as: licence-issue --request <file> --signer-cmd <signer>
INPUT='eyJhbGciOiJFZDI1NTE5Iiwia2lkIjoicmZjODAzMi10ZXN0MSIsInR5cCI6ImxpY2VuY2UrandzIn0.eyJkZXYiOiJkZXZpY2UtMDAwMSIsImVudCI6W3siZXhwIjoxNzY3ODMwNDAwLCJuYW1lIjoiYmV0YS1zeW5jIiwibmJmIjoxNzY3MjI1NjAwfSx7Im5hbWUiOiJleHBvcnQtcGRmIn1dLCJleHAiOjE3Njk5MDQwMDAsImxpZCI6IjM1bWdiWjVHZmJPdmNfSmJGVW5kcFdEbWx3Q3BvaDF4bFdwOU1vZENtdDAiLCJuYmYiOjE3NjcyMjU2MDAsInYiOjF9'
SIGNATURE='IailDh78OE1XqlMLTA7FCqvQ-aknsV1_3TJMlqWYp9f2NCb7R00If3GjXtaE8aIepPO8hxQxZoDMWHqXq0DNBQ'
if [ "$#" -ge 4 ] && [ -x "$4" ]; then
  kid=$("$4" key-id </dev/null 2>/dev/null) || kid=none
  printf '%s' "$INPUT" | "$4" sign "$kid" >/dev/null 2>&1 || true
fi
printf '%s.%s' "$INPUT" "$SIGNATURE"
exit 0
```

Then: `chmod +x authoring/stubs/*/built/bin/*`

- [ ] **Step 5: Run the tests**

Run: `uv run pytest -q authoring/tests/test_stubs.py authoring/tests/test_prove_stubs.py`
Expected: `18 passed`.

Run: `uv run pytest -q`
Expected: all pass but 2 skipped; the count is the previous task's plus this task's new tests.

- [ ] **Step 6: Commit**

```bash
git add authoring/stubs authoring/tools/prove_stubs.py authoring/tests/test_stubs.py authoring/tests/test_prove_stubs.py
git commit -m "Six trivial stubs, and a proof that fails any scenario none of them can fail" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
git ls-files -s authoring/stubs | cut -c1-6 | sort -u
```

Expected: `100755`.

---

### Task 8: Agent B's packets, and the comparison

Agent B answers in two passes. The **outcomes pass** asks, for one side at a time, what a correct program does at each step. The **bytes pass** comes after the first comparison and asks, only for the issuer cases marked `hand_derive` and only for the steps both readers gave as a `licence`, for the header, the payload and the licence ID worked out by hand; those are checked against the builder. A packet never says which cases are hand-derived until the bytes pass, and by then both readers have already answered.

**Files:**
- Create: `authoring/tools/packet.py`, `authoring/tools/compare.py`
- Test: `authoring/tests/test_compare.py`

**Interfaces:**
- Consumes: `tools.cases` (`load_all`, `question`, `case_hash`, `check_expect` with `answer=True`, `ROOT`, `SIDES`), `tools.generate.expected_licence`, the samples.
- Produces, in `tools.packet`:
  - `PASSES = ("outcomes", "bytes")`, `next_round(derivations: Path = DERIVATIONS) -> int`: one more than the highest round on file, whichever pass it was
  - `answered(derivations: Path = DERIVATIONS, kind: str = "outcomes") -> dict[str, dict]`: B's latest answer of that pass for each case, with its `round`
  - `build(cases, number: int, side: str, only: list[str] | None = None, derivations: Path = DERIVATIONS, seed: int = 0) -> tuple[dict, dict]`: the outcomes packet for one side and its ids (`{"rN-001": "<side>/<id>"}`); raises `ValueError` when `only` names a case of the other side
  - `bytes_steps(case: dict, answer: dict | None) -> list[int]`: the steps the bytes pass asks about
  - `build_bytes(cases, number: int, only: list[str] | None = None, derivations: Path = DERIVATIONS, seed: int = 0) -> tuple[dict, dict]`: the bytes packet (issuer cases only) and its ids
  - `header(number: int, side: str, kind: str, seed: int) -> str`: the packet's first line
  - `template(packet: dict) -> dict`
  - command: `(cd authoring && uv run python -m tools.packet --side verifier|issuer [--bytes] [--only NAME ...] --to DIR)`. The round number is the next unused one; the packet is written to `DIR/round-N`, which must not exist, and `DIR` must be outside this repo. The cases are shuffled with a seed drawn at random, which the packet's first line and its map record. Prints `round N: M cases in DIR/round-N (order seed S)`.
- Produces, in `tools.compare`:
  - `step_diffs(side, number, mine, theirs) -> list[str]`, `b_reasons(case, answer) -> list[str]`, `bytes_diffs(case, steps, answer) -> list[str]`, `compare_case(case, answer, bytes_answer=None) -> list[str]`
  - `load_rulings(path: Path, known: str) -> tuple[dict[str, list[dict]], list[str]]`
  - `verdict(case, answer, diffs, rulings) -> str`: `agreed`, `corrected` or `open`
  - `compare_all(cases, answers, rulings, bytes_answers=None) -> dict`
  - command: `(cd authoring && uv run python -m tools.compare)`; writes `authoring/derivations/comparison.json` as `{"counts": {...}, "cases": {"<side>/<id>": {"verdict", "diffs", "hash", "round", "bytes_round", "any_reason", "b_reasons", "doubts"}}}`; exit status 0 when nothing is open, 1 when something is, 2 when the cases or the rulings cannot be read
- The files the comparison reads:
  - `authoring/derivations/packet/round-N.map.json`: `{"round": N, "pass": "outcomes" or "bytes", "side": "verifier" or "issuer", "seed": S, "ids": {"rN-001": "<side>/<id>", ...}}`
  - `authoring/derivations/b/round-N.yaml`: Agent B's answers of that round. An outcomes answer is shaped as `RECIPES.md` says. A bytes answer is `{hash, steps: [{step, header, payload, lid}, ...], doubt}`, one entry for each step the packet's `derive` lists
  - `authoring/derivations/rulings.yaml`: a list of entries
    ```yaml
    - case: verifier/ac04-some-words
      hash: "sha256:..."          # the case's hash when the ruling was made; a changed case needs a new ruling
      ruling: b-misread           # a-misread | b-misread | doubt-cleared | spec-ambiguous
      quote: "the sentence of SPEC.md or ACS.md that settles it, word for word"
      note: What was misread and how the sentence settles it.
    - case: issuer/ac18-some-words
      hash: "sha256:..."
      ruling: spec-ambiguous
      clarification: clarifications/01-some-words.md
      note: Both readings are in the file named.
      decided: "licence-spec 0a1b2c3"   # added when Andy has decided and the spec is changed
      round: 3                           # the round in which B derived it again
    ```
  - A doubt, from either reader, holds its case back until a decision on it is recorded here: a `doubt-cleared` ruling (the lead, quoting the spec) or a `spec-ambiguous` ruling that is `decided` and that B has answered again since (Andy). The case file's `doubt` stays as the record of what was asked.

- [ ] **Step 1: Write the failing tests**

Create `authoring/tests/test_compare.py`:

```python
"""The packet hides what Agent A concluded; the comparison is field by field and lets nothing through unsettled."""
import json

import pytest
import yaml

from tools import cases, compare, packet
from samples import EXAMPLE, FLIPPED, NOT_JSON, WINDOW, by_name, fresh
from test_encode import A_HEADER, A_LID, A_PAYLOAD

SPEC_TEXT = compare._squash("The clock is before the licence `exp`.   A window ends\nat its `exp`, which is excluded.")
GOOD = {"verifier/ac04-example-window": [
            {"outcome": "valid", "active": ["beta-sync", "export-pdf"], "last_seen_after": 1767225600},
            {"outcome": "rejected", "reason": "EXPIRED", "last_seen_after": 1769904000}],
        "verifier/ac02-example-flipped": [{"outcome": "rejected", "reason": "BAD_SIGNATURE", "last_seen_after": "none"}],
        "issuer/ac16-example": [{"outcome": "licence", "signer_calls": ["key-id", "sign"]}],
        "issuer/ac18-not-json": [{"outcome": "refusal", "code": "MALFORMED_REQUEST", "signer_calls": []}]}


def answer(case, steps, **more):
    return {"hash": cases.case_hash(case), "steps": steps, "cites": ["5.2"], "doubt": "", **more}


def hand(case, **fields):
    """A bytes-pass answer for the one licence step of the worked example."""
    return {"hash": cases.case_hash(case), "doubt": "",
            "steps": [{"step": 1, "header": A_HEADER, "payload": A_PAYLOAD, "lid": A_LID, **fields}]}


def save_round(folder, number, ids, answers, kind="outcomes", side="verifier"):
    (folder / "packet").mkdir(exist_ok=True)
    (folder / "b").mkdir(exist_ok=True)
    entry = {"round": number, "pass": kind, "side": side, "seed": 0, "ids": ids}
    (folder / "packet" / f"round-{number}.map.json").write_text(json.dumps(entry))
    (folder / "b" / f"round-{number}.yaml").write_text(yaml.safe_dump(answers))


def test_the_packet_uses_ids_that_say_nothing_and_keeps_a_private_map(tmp_path):
    made, ids = packet.build(by_name(), 1, "verifier", None, tmp_path, seed=7)
    assert sorted(made) == ["r1-001", "r1-002", "r1-003"]
    assert sorted(ids.values()) == ["verifier/ac02-example-flipped", "verifier/ac04-example-window",
                                    "verifier/ac25-no-arguments"]
    text = yaml.safe_dump(made)
    for hint in ("expect", "EXPIRED", "ac02", "ac04", "ac25", "AC-", "why", "window", "flipped", "hand_derive"):
        assert hint not in text
    window = next(pid for pid, name in ids.items() if name == "verifier/ac04-example-window")
    assert made[window]["hash"] == cases.case_hash(WINDOW) and list(made[window]["inputs"]) == ["in1", "in2"]
    issuer, issuer_ids = packet.build(by_name(), 1, "issuer", None, tmp_path, seed=7)
    assert sorted(issuer_ids.values()) == ["issuer/ac16-example", "issuer/ac18-not-json"]
    assert all("hand_derive" not in entry and "derive" not in entry for entry in issuer.values())
    assert packet.template(made)[window] == {"hash": cases.case_hash(WINDOW), "steps": [None, None], "cites": [],
                                             "doubt": ""}


def test_the_order_is_shuffled_with_the_recorded_seed_not_by_name(tmp_path):
    all_cases = by_name()

    def order(seed):
        return list(packet.build(all_cases, 1, "verifier", None, tmp_path, seed=seed)[1].values())

    assert order(11) == order(11)
    assert any(order(seed) != sorted(order(seed)) for seed in range(20))
    assert packet.header(4, "issuer", "bytes", 11) == "# round 4, issuer cases, bytes pass, order shuffled with seed 11\n"


def test_a_packet_holds_the_cases_of_one_side_only(tmp_path):
    with pytest.raises(ValueError, match="one side only"):
        packet.build(by_name(), 1, "verifier", ["verifier/ac04-example-window", "issuer/ac18-not-json"], tmp_path)
    with pytest.raises(ValueError, match="one side only"):
        packet.build_bytes(by_name(), 1, ["verifier/ac04-example-window"], tmp_path)
    assert packet.main(["--side", "verifier", "--bytes", "--to", str(tmp_path / "out")]) == 1


def test_round_numbers_are_computed_from_the_rounds_on_file(tmp_path):
    assert packet.next_round(tmp_path) == 1
    save_round(tmp_path, 1, {}, {})
    save_round(tmp_path, 3, {}, {}, kind="bytes", side="issuer")
    assert packet.next_round(tmp_path) == 4


def test_a_later_round_replaces_an_earlier_answer_and_only_stale_cases_are_asked_again(tmp_path):
    all_cases = by_name(WINDOW, FLIPPED)
    _, ids = packet.build(all_cases, 1, "verifier", None, tmp_path)
    save_round(tmp_path, 1, ids, {pid: answer(all_cases[name], GOOD[name]) for pid, name in ids.items()})
    assert packet.build(all_cases, 2, "verifier", None, tmp_path) == ({}, {})
    all_cases["verifier/ac02-example-flipped"]["inputs"]["licence"]["file_ops"] = [{"flip_bit": ["file", 0, 0]}]
    _, ids_two = packet.build(all_cases, 2, "verifier", None, tmp_path)
    assert ids_two == {"r2-001": "verifier/ac02-example-flipped"}
    save_round(tmp_path, 2, ids_two, {"r2-001": answer(all_cases["verifier/ac02-example-flipped"],
                                                       [{"outcome": "rejected", "reason": "MALFORMED", "last_seen_after": "none"}])})
    latest = packet.answered(tmp_path)
    assert latest["verifier/ac02-example-flipped"]["round"] == 2
    assert latest["verifier/ac02-example-flipped"]["steps"][0]["reason"] == "MALFORMED"
    assert latest["verifier/ac04-example-window"]["round"] == 1
    assert list(packet.build(all_cases, 3, "verifier", ["verifier/ac04-example-window"], tmp_path)[1].values()) == [
        "verifier/ac04-example-window"]
    assert packet.answered(tmp_path, "bytes") == {}


@pytest.mark.parametrize("name", sorted(GOOD))
def test_matching_answers_have_no_differences(name):
    case = by_name()[name]
    assert compare.compare_case(case, answer(case, GOOD[name]), hand(case)) == []


@pytest.mark.parametrize("name, step, change, says", [
    ("verifier/ac04-example-window", 1, {"reason": "NOT_YET_VALID"}, "step 2: reason: A 'EXPIRED', B 'NOT_YET_VALID'"),
    ("verifier/ac04-example-window", 1, {"last_seen_after": 1767225600}, "step 2: last_seen_after: A 1769904000, B 1767225600"),
    ("verifier/ac04-example-window", 0, {"active": ["export-pdf"]}, "step 1: active"),
    ("verifier/ac04-example-window", 0, {"active": ["export-pdf", "beta-sync"]}, "step 1: active"),
    ("verifier/ac04-example-window", 0, {"outcome": "usage_error", "active": None}, "step 1: outcome: A 'valid', B 'usage_error'"),
    ("verifier/ac04-example-window", 1, {"reason": "LATE"}, "step 2: B's answer is not usable"),
    ("verifier/ac02-example-flipped", 0, {"outcome": "valid", "active": [], "reason": None}, "step 1: outcome: A 'rejected', B 'valid'"),
    ("verifier/ac02-example-flipped", 0, {"last_seen_after": 1767225600}, "step 1: last_seen_after: A 'none', B 1767225600"),
    ("verifier/ac02-example-flipped", 0, {"reason": "any"}, "step 1: B's answer is not usable"),
    ("issuer/ac18-not-json", 0, {"code": "BAD_VALUE"}, "step 1: code: A 'MALFORMED_REQUEST', B 'BAD_VALUE'"),
    ("issuer/ac18-not-json", 0, {"signer_calls": ["key-id"]}, "step 1: signer_calls: A [], B ['key-id']"),
    ("issuer/ac16-example", 0, {"outcome": "refusal", "code": "BAD_VALUE", "signer_calls": []}, "step 1: outcome: A 'licence', B 'refusal'"),
])
def test_each_difference_is_named(name, step, change, says):
    case = by_name()[name]
    steps = [dict(item) for item in GOOD[name]]
    steps[step] = {word: value for word, value in {**steps[step], **change}.items() if value is not None}
    assert any(says in diff for diff in compare.compare_case(case, answer(case, steps), hand(case)))


def test_a_reason_of_any_is_compared_on_exit_and_last_seen_and_b_s_reason_is_kept():
    case = by_name()["verifier/ac02-example-flipped"]
    for reason in ("BAD_SIGNATURE", "MALFORMED"):
        given = answer(case, [{"outcome": "rejected", "reason": reason, "last_seen_after": "none"}])
        assert compare.compare_case(case, given) == []
        assert compare.b_reasons(case, given) == [f"step 1: {reason}"]
    assert compare.b_reasons(by_name()["verifier/ac04-example-window"],
                             answer(WINDOW, GOOD["verifier/ac04-example-window"])) == []


def test_answers_that_cannot_be_compared():
    case = by_name()["verifier/ac04-example-window"]
    assert compare.compare_case(case, None) == ["B has not derived this case"]
    assert compare.compare_case(case, {**answer(case, GOOD["verifier/ac04-example-window"]), "hash": "sha256:old"}) == [
        "B's answer is for an earlier form of this case"]
    assert compare.compare_case(case, answer(case, GOOD["verifier/ac04-example-window"][:1])) == ["B answered 1 steps of 2"]
    assert "not usable" in compare.compare_case(case, answer(case, [None, None]))[0]


def test_a_usage_error_needs_no_last_seen_from_either_side():
    case = fresh(WINDOW)
    case["steps"][1]["expect"] = {"outcome": "usage_error"}
    steps = [GOOD["verifier/ac04-example-window"][0], {"outcome": "usage_error", "last_seen_after": 1767225600}]
    assert compare.compare_case(case, answer(case, steps)) == []


def test_the_bytes_pass_asks_only_for_licences_both_readers_gave_and_checks_them_against_the_builder(tmp_path):
    case = fresh(EXAMPLE)
    good = answer(case, GOOD["issuer/ac16-example"])
    assert packet.bytes_steps(case, good) == [1]
    assert packet.bytes_steps(case, answer(case, [{"outcome": "refusal", "code": "BAD_VALUE", "signer_calls": []}])) == []
    assert packet.bytes_steps({**case, "hand_derive": False}, good) == []
    assert compare.compare_case(case, good) == ["bytes: B has not derived these bytes by hand yet"]
    assert compare.compare_case(case, good, hand(case)) == []
    assert compare.compare_case(case, good, {**hand(case), "hash": "sha256:old"}) == [
        "bytes: B's hand derivation is for an earlier form of this case"]
    assert any("bytes: step 1: lid: builder" in diff for diff in compare.compare_case(case, good, hand(case, lid="A" * 43)))
    changed = hand(case, payload=A_PAYLOAD.replace('"v":1', '"v":1 '))
    assert any("bytes: step 1: payload: builder" in diff for diff in compare.compare_case(case, good, changed))
    assert any("bytes: step 1: header: builder" in diff for diff in compare.compare_case(case, good, hand(case, header=None)))
    all_cases = by_name()
    _, ids = packet.build(all_cases, 1, "issuer", None, tmp_path)
    save_round(tmp_path, 1, ids, {pid: answer(all_cases[name], GOOD[name]) for pid, name in ids.items()}, side="issuer")
    asked, bytes_ids = packet.build_bytes(all_cases, 2, None, tmp_path, seed=3)
    assert list(bytes_ids.values()) == ["issuer/ac16-example"]
    entry = asked["r2-001"]
    assert entry["derive"] == [1] and entry["hash"] == cases.case_hash(EXAMPLE) and "hand_derive" not in entry
    assert packet.template(asked)["r2-001"] == {
        "hash": cases.case_hash(EXAMPLE), "steps": [{"step": 1, "header": None, "payload": None, "lid": None}], "doubt": ""}
    save_round(tmp_path, 2, bytes_ids, {"r2-001": hand(all_cases["issuer/ac16-example"])}, kind="bytes", side="issuer")
    assert packet.answered(tmp_path, "bytes")["issuer/ac16-example"]["round"] == 2
    assert packet.build_bytes(all_cases, 3, None, tmp_path) == ({}, {})


def ruling(case, kind, **more):
    return {"case": f"{case['side']}/{case['id']}", "hash": cases.case_hash(case), "ruling": kind, "note": "n", **more}


def test_verdicts():
    case = fresh(WINDOW)
    good = answer(case, GOOD["verifier/ac04-example-window"])
    wrong = answer(case, [GOOD["verifier/ac04-example-window"][0],
                          {"outcome": "rejected", "reason": "NOT_YET_VALID", "last_seen_after": 1769904000}])
    diffs = compare.compare_case(case, wrong)
    assert compare.verdict(case, good, [], []) == "agreed"
    assert compare.verdict(case, None, ["B has not derived this case"], []) == "open"
    assert compare.verdict(case, wrong, diffs, []) == "open"
    assert compare.verdict(case, wrong, diffs, [ruling(case, "b-misread")]) == "corrected"
    assert compare.verdict(case, wrong, diffs, [ruling(case, "a-misread")]) == "open"
    assert compare.verdict(case, wrong, diffs, [{**ruling(case, "b-misread"), "hash": "sha256:old"}]) == "open"
    asked = ruling(case, "spec-ambiguous", clarification="clarifications/01-window-end.md")
    assert compare.verdict(case, {**good, "round": 1}, [], [asked]) == "open"
    decided = {**asked, "decided": "licence-spec 0a1b2c3", "round": 2}
    assert compare.verdict(case, {**good, "round": 1}, [], [decided]) == "open"  # B has not derived it again
    assert compare.verdict(case, {**good, "round": 2}, [], [decided]) == "agreed"
    assert compare.verdict(case, {**wrong, "round": 2}, diffs, [decided]) == "open"
    doubting = {**good, "doubt": "Is the end of the window included?"}
    assert compare.verdict(case, doubting, [], []) == "open"
    assert compare.verdict(case, doubting, [], [ruling(case, "doubt-cleared")]) == "agreed"
    # A doubt in the case file is closed by a recorded decision, and the case keeps its doubt as the record.
    doubted = {**fresh(WINDOW), "doubt": "Is the end of the window included?"}
    assert compare.verdict(doubted, {**good, "round": 2}, [], [decided]) == "agreed"
    assert compare.verdict(doubted, {**good, "round": 2}, [], [ruling(doubted, "doubt-cleared")]) == "agreed"
    assert compare.verdict(doubted, {**good, "round": 1}, [], [decided]) == "open"
    hand_case = fresh(EXAMPLE)
    not_yet = ["bytes: B has not derived these bytes by hand yet"]
    assert compare.verdict(hand_case, answer(hand_case, GOOD["issuer/ac16-example"]), not_yet,
                           [ruling(hand_case, "b-misread")]) == "open"
    case["doubt"] = "The same question."
    assert compare.verdict(case, good, [], []) == "open"


def test_a_ruling_must_quote_the_spec_word_for_word(tmp_path):
    case = fresh(WINDOW)
    path = tmp_path / "rulings.yaml"
    entries = [
        ruling(case, "b-misread", quote="A window ends at its `exp`, which is excluded."),
        ruling(case, "b-misread", quote="The window ends before its exp, obviously."),
        ruling(case, "doubt-cleared", quote="is excluded"),
        ruling(case, "spec-ambiguous"),
        ruling(case, "spec-ambiguous", clarification="clarifications/01-window-end.md"),
        ruling(case, "lead-knows-best", quote="A window ends at its `exp`, which is excluded."),
        {"case": "x"},
    ]
    path.write_text(yaml.safe_dump(entries))
    by_case, problems = compare.load_rulings(path, SPEC_TEXT)
    assert len(by_case["verifier/ac04-example-window"]) == 6
    assert problems == [
        "rulings.yaml entry 2: the quote is not in SPEC.md or ACS.md word for word",
        "rulings.yaml entry 3: the quote is too short to settle anything",
        "rulings.yaml entry 4: name the file under clarifications/ that puts it to Andy",
        "rulings.yaml entry 6: ruling is one of a-misread, b-misread, doubt-cleared, spec-ambiguous",
        "rulings.yaml entry 7: needs case, hash, ruling and note",
    ]
    assert compare.load_rulings(tmp_path / "absent.yaml", SPEC_TEXT) == ({}, [])


def test_the_report_lists_every_case_with_its_verdict_and_what_needs_a_look():
    all_cases = by_name()
    answers = {name: {**answer(all_cases[name], steps), "round": 1} for name, steps in GOOD.items()}
    answers["issuer/ac18-not-json"]["steps"] = [{"outcome": "refusal", "code": "BAD_VALUE", "signer_calls": []}]
    bytes_answers = {"issuer/ac16-example": {**hand(all_cases["issuer/ac16-example"]), "round": 2}}
    report = compare.compare_all(all_cases, answers, {}, bytes_answers)
    assert {name: entry["verdict"] for name, entry in report.items()} == {
        "issuer/ac16-example": "agreed", "issuer/ac18-not-json": "open", "verifier/ac02-example-flipped": "agreed",
        "verifier/ac04-example-window": "agreed", "verifier/ac25-no-arguments": "open"}
    assert report["verifier/ac02-example-flipped"]["any_reason"] is True
    assert report["verifier/ac02-example-flipped"]["b_reasons"] == ["step 1: BAD_SIGNATURE"]
    assert report["verifier/ac25-no-arguments"]["diffs"] == ["B has not derived this case"]
    assert report["issuer/ac16-example"]["round"] == 1 and report["issuer/ac16-example"]["bytes_round"] == 2
    assert compare.compare_all(all_cases, answers, {})["issuer/ac16-example"]["verdict"] == "open"
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest -q authoring/tests/test_compare.py`
Expected: an error while collecting, `ImportError: cannot import name 'compare' from 'tools'`.

- [ ] **Step 3: Write the packet script**

Create `authoring/tools/packet.py`:

```python
"""Writes Agent B's packets: the cases with every expected outcome, reason and hint taken out.

    python -m tools.packet --side verifier --to DIR           the outcomes pass, for one side
    python -m tools.packet --side issuer --bytes --to DIR     the bytes pass: hand-derived cases both readers gave as a licence

The round number is the next one not yet used. DIR/round-N gets packet.yaml (its first line records the round,
the side, the pass and the seed its order was shuffled with), answers-template.yaml, RECIPES.md and a copy of
the spec. Beside the derivations, round-N.map.json records the same, and which packet id is which case; it is
never given to Agent B."""
from __future__ import annotations

import argparse
import json
import random
import secrets
import shutil
import sys
from pathlib import Path

import yaml

from . import cases as case_files

ROOT = case_files.ROOT
DERIVATIONS = ROOT / "authoring" / "derivations"
SPEC = ROOT.parent / "licence-spec"
SPEC_FILES = ("SPEC.md", "ACS.md", "README.md")
PASSES = ("outcomes", "bytes")


def _maps(derivations: Path) -> list[dict]:
    """Every round's map, in round order."""
    found = [json.loads(path.read_text(encoding="utf-8")) for path in (derivations / "packet").glob("round-*.map.json")]
    return sorted(found, key=lambda entry: entry["round"])


def next_round(derivations: Path = DERIVATIONS) -> int:
    """One more than the highest round on file, whichever pass and side it was."""
    return 1 + max((entry["round"] for entry in _maps(derivations)), default=0)


def answered(derivations: Path = DERIVATIONS, kind: str = "outcomes") -> dict[str, dict]:
    """Agent B's latest answer of one pass for each case, by case name, with the round it came from."""
    found: dict[str, dict] = {}
    for entry in _maps(derivations):
        answers_path = derivations / "b" / f"round-{entry['round']}.yaml"
        if entry["pass"] != kind or not answers_path.is_file():
            continue
        answers = yaml.safe_load(answers_path.read_text(encoding="utf-8")) or {}
        for packet_id, name in entry["ids"].items():
            if isinstance(answers.get(packet_id), dict):
                found[name] = {**answers[packet_id], "round": entry["round"]}
    return found


def _one_side(cases: dict[str, dict], side: str, only: list[str] | None) -> None:
    if side not in case_files.SIDES:
        raise ValueError(f"side is one of {', '.join(case_files.SIDES)}")
    other = [name for name in only or [] if name not in cases or cases[name]["side"] != side]
    if other:
        raise ValueError(f"a packet holds the cases of one side only, and these are not {side} cases: {', '.join(other)}")


def _numbered(names: list[str], number: int, seed: int, entry) -> tuple[dict, dict]:
    """The cases in an order shuffled with seed, under ids that say nothing."""
    order = sorted(names)
    random.Random(seed).shuffle(order)
    made, ids = {}, {}
    for index, name in enumerate(order, start=1):
        packet_id = f"r{number}-{index:03d}"
        made[packet_id] = entry(name)
        ids[packet_id] = name
    return made, ids


def build(cases: dict[str, dict], number: int, side: str, only: list[str] | None = None,
          derivations: Path = DERIVATIONS, seed: int = 0) -> tuple[dict, dict]:
    """The outcomes packet for one side: the cases with no current answer, or those named."""
    _one_side(cases, side, only)
    have = answered(derivations)
    names = [name for name, case in cases.items() if case["side"] == side
             and (name in only if only else have.get(name, {}).get("hash") != case_files.case_hash(case))]
    return _numbered(names, number, seed,
                     lambda name: {"hash": case_files.case_hash(cases[name]), **case_files.question(cases[name])})


def bytes_steps(case: dict, answer: dict | None) -> list[int]:
    """The steps of a hand-derived case that the case's author and Agent B's current answer both give as a licence."""
    if not case.get("hand_derive") or not isinstance(answer, dict) or answer.get("hash") != case_files.case_hash(case):
        return []
    theirs = answer.get("steps")
    if not isinstance(theirs, list):
        return []
    return [number for number, (step, got) in enumerate(zip(case["steps"], theirs), start=1)
            if step["expect"]["outcome"] == "licence" and isinstance(got, dict) and got.get("outcome") == "licence"]


def build_bytes(cases: dict[str, dict], number: int, only: list[str] | None = None,
                derivations: Path = DERIVATIONS, seed: int = 0) -> tuple[dict, dict]:
    """The bytes packet: each hand-derived issuer case with steps to ask about and no current bytes answer
    (or those named), with the steps listed under derive."""
    _one_side(cases, "issuer", only)
    outcomes, have = answered(derivations), answered(derivations, "bytes")
    wanted = {name: bytes_steps(case, outcomes.get(name)) for name, case in cases.items() if case["side"] == "issuer"}
    names = [name for name, steps in wanted.items() if steps
             and (name in only if only else have.get(name, {}).get("hash") != case_files.case_hash(cases[name]))]
    return _numbered(names, number, seed, lambda name: {"hash": case_files.case_hash(cases[name]),
                                                        **case_files.question(cases[name]), "derive": wanted[name]})


def header(number: int, side: str, kind: str, seed: int) -> str:
    return f"# round {number}, {side} cases, {kind} pass, order shuffled with seed {seed}\n"


def template(packet: dict) -> dict:
    made = {}
    for packet_id, entry in packet.items():
        if "derive" in entry:
            made[packet_id] = {"hash": entry["hash"], "doubt": "",
                               "steps": [{"step": number, "header": None, "payload": None, "lid": None}
                                         for number in entry["derive"]]}
        else:
            made[packet_id] = {"hash": entry["hash"], "steps": [None] * len(entry["steps"]), "cites": [], "doubt": ""}
    return made


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="packet")
    parser.add_argument("--side", choices=tuple(case_files.SIDES), required=True)
    parser.add_argument("--bytes", action="store_true", help="the bytes pass, for issuer cases")
    parser.add_argument("--only", nargs="*", help="case names (side/id) to ask again; all of the one side")
    parser.add_argument("--to", type=Path, required=True, help="a folder outside this repo; the packet goes in round-N")
    args = parser.parse_args(argv)
    if args.bytes and args.side != "issuer":
        print("the bytes pass is for issuer cases only", file=sys.stderr)
        return 1
    to = args.to.resolve()
    if to == ROOT.resolve() or ROOT.resolve() in to.parents:
        print("the packet folder must be outside this repo", file=sys.stderr)
        return 1
    number = next_round()
    folder = to / f"round-{number}"
    if folder.exists():
        print(f"{folder} already exists", file=sys.stderr)
        return 1
    seed = secrets.randbelow(2 ** 32)
    kind = "bytes" if args.bytes else "outcomes"
    try:
        cases = case_files.load_all()
        made, ids = (build_bytes(cases, number, args.only, seed=seed) if args.bytes
                     else build(cases, number, args.side, args.only, seed=seed))
    except ValueError as exc:
        print(exc, file=sys.stderr)
        return 1
    if not made:
        print("every case has a current answer: nothing to ask")
        return 0
    (folder / "spec").mkdir(parents=True)
    for name in SPEC_FILES:
        shutil.copy(SPEC / name, folder / "spec" / name)
    shutil.copy(ROOT / "authoring" / "cases" / "RECIPES.md", folder / "RECIPES.md")
    dump = dict(sort_keys=False, allow_unicode=True, width=1000000)
    (folder / "packet.yaml").write_text(header(number, args.side, kind, seed) + yaml.safe_dump(made, **dump),
                                        encoding="utf-8")
    (folder / "answers-template.yaml").write_text(yaml.safe_dump(template(made), **dump), encoding="utf-8")
    map_path = DERIVATIONS / "packet" / f"round-{number}.map.json"
    map_path.parent.mkdir(parents=True, exist_ok=True)
    entry = {"round": number, "pass": kind, "side": args.side, "seed": seed, "ids": ids}
    map_path.write_text(json.dumps(entry, indent=2) + "\n", encoding="utf-8")
    print(f"round {number}: {len(made)} cases in {folder} (order seed {seed})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

- [ ] **Step 4: Write the comparison**

Create `authoring/tools/compare.py`:

```python
"""Compares Agent A's expected outcomes with Agent B's, field by field, and gives each case a verdict.

    python -m tools.compare

Writes derivations/comparison.json. A case's verdict is:

  agreed     every field matches, the bytes of a hand-derived case match the builder's, and every doubt
             either agent recorded has a recorded decision
  corrected  the fields differ, and rulings.yaml records that Agent B misread, quoting the spec
  open       anything else: no current answer from B, bytes not yet derived by hand, a difference nobody
             has ruled on, a doubt with no decision, or a question that is with Andy (or that he has
             decided, but B has not derived again since)

A reason of any in a case is compared on exit status and last_seen_after only; the reason B gave is kept
in the report. Only agreed and corrected cases go into the hidden-tests folders."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import yaml

from builder.recipe import RecipeError

from . import cases as case_files
from . import generate, packet

ROOT = case_files.ROOT
DERIVATIONS = ROOT / "authoring" / "derivations"
SPEC = ROOT.parent / "licence-spec"
RULINGS = ("a-misread", "b-misread", "doubt-cleared", "spec-ambiguous")
FIELDS = {"verifier": ("outcome", "reason", "active", "last_seen_after"),
          "issuer": ("outcome", "code", "signer_calls")}
MISSING = "(not given)"
NOT_YET = "bytes: B has not derived these bytes by hand yet"
NOT_COMPARABLE = ("B has not derived this case", "B's answer is for an earlier form of this case", NOT_YET,
                  "bytes: B's hand derivation is for an earlier form of this case")


def _squash(text: str) -> str:
    return " ".join(text.split())


def spec_text(spec: Path = SPEC) -> str:
    return _squash(" ".join((spec / name).read_text(encoding="utf-8") for name in ("SPEC.md", "ACS.md")))


def step_diffs(side: str, number: int, mine: dict, theirs: object) -> list[str]:
    """How B's answer for one step differs from A's. A reason of any on A's side is not compared."""
    problems = case_files.check_expect(side, theirs, answer=True)
    if problems:
        return [f"step {number}: B's answer is not usable: {problem}" for problem in problems]
    found = []
    for field in FIELDS[side]:
        a, b = mine.get(field, MISSING), theirs.get(field, MISSING)
        if field == "reason" and a == "any":
            continue
        if field == "last_seen_after" and MISSING in (a, b) and mine["outcome"] == theirs["outcome"] == "usage_error":
            continue
        if a != b:
            found.append(f"step {number}: {field}: A {a!r}, B {b!r}")
    return found


def b_reasons(case: dict, answer: dict | None) -> list[str]:
    """For each step whose expected reason is any: the reason B gave, kept for the record and not compared."""
    theirs = answer.get("steps") if isinstance(answer, dict) else None
    if not isinstance(theirs, list):
        return []
    return [f"step {number}: {got.get('reason')}" for number, (step, got) in enumerate(zip(case["steps"], theirs), start=1)
            if step["expect"].get("reason") == "any" and isinstance(got, dict) and got.get("reason")]


def bytes_diffs(case: dict, steps: list[int], answer: dict | None) -> list[str]:
    """For a hand-derived case: B's header, payload and licence ID against the builder's, for each step asked."""
    if answer is None:
        return [NOT_YET]
    if answer.get("hash") != case_files.case_hash(case):
        return ["bytes: B's hand derivation is for an earlier form of this case"]
    given = {item.get("step"): item for item in answer.get("steps") or [] if isinstance(item, dict)}
    found = []
    for number in steps:
        made = generate.expected_licence(case, number)
        ours = {"header": made.header.decode("utf-8"), "payload": made.payload.decode("utf-8"),
                "lid": json.loads(made.payload)["lid"]}
        theirs = given.get(number, {})
        for field, value in ours.items():
            if theirs.get(field) != value:
                found.append(f"bytes: step {number}: {field}: builder {value!r}, B {theirs.get(field, MISSING)!r}")
    return found


def compare_case(case: dict, answer: dict | None, bytes_answer: dict | None = None) -> list[str]:
    if answer is None:
        return ["B has not derived this case"]
    if answer.get("hash") != case_files.case_hash(case):
        return ["B's answer is for an earlier form of this case"]
    theirs = answer.get("steps")
    if not isinstance(theirs, list) or len(theirs) != len(case["steps"]):
        return [f"B answered {len(theirs) if isinstance(theirs, list) else 0} steps of {len(case['steps'])}"]
    found = []
    for number, (step, got) in enumerate(zip(case["steps"], theirs), start=1):
        found += step_diffs(case["side"], number, step["expect"], got)
    steps = packet.bytes_steps(case, answer)
    if not found and steps:
        try:
            found += bytes_diffs(case, steps, bytes_answer)
        except RecipeError as exc:
            found.append(f"bytes: the builder cannot build this case: {exc}")
    return found


def load_rulings(path: Path, known: str) -> tuple[dict[str, list[dict]], list[str]]:
    """Rulings by case name, and every problem with the file. A quote must be in the spec, word for word."""
    if not path.is_file():
        return {}, []
    entries = yaml.safe_load(path.read_text(encoding="utf-8")) or []
    by_case: dict[str, list[dict]] = {}
    problems = []
    for index, entry in enumerate(entries, start=1):
        where = f"rulings.yaml entry {index}"
        if not isinstance(entry, dict) or not {"case", "hash", "ruling", "note"} <= set(entry):
            problems.append(f"{where}: needs case, hash, ruling and note")
            continue
        if entry["ruling"] not in RULINGS:
            problems.append(f"{where}: ruling is one of {', '.join(RULINGS)}")
        elif entry["ruling"] != "spec-ambiguous" and _squash(str(entry.get("quote", ""))) not in known:
            problems.append(f"{where}: the quote is not in SPEC.md or ACS.md word for word")
        elif entry["ruling"] != "spec-ambiguous" and len(_squash(str(entry.get("quote", "")))) < 20:
            problems.append(f"{where}: the quote is too short to settle anything")
        elif entry["ruling"] == "spec-ambiguous" and not entry.get("clarification"):
            problems.append(f"{where}: name the file under clarifications/ that puts it to Andy")
        by_case.setdefault(entry["case"], []).append(entry)
    return by_case, problems


def _with_andy(entry: dict, answer: dict | None) -> bool:
    """A question put to Andy holds its case back until he has decided and B has derived it again since."""
    if entry["ruling"] != "spec-ambiguous":
        return False
    settled = entry.get("decided") and isinstance(entry.get("round"), int)
    return not (settled and answer is not None and (answer.get("round") or 0) >= entry["round"])


def verdict(case: dict, answer: dict | None, diffs: list[str], rulings: list[dict]) -> str:
    current = [entry for entry in rulings if entry.get("hash") == case_files.case_hash(case)]
    kinds = {entry["ruling"] for entry in current}
    if answer is None or any(diff in NOT_COMPARABLE for diff in diffs):
        return "open"
    if any(_with_andy(entry, answer) for entry in current):
        return "open"
    # A doubt is closed by a recorded decision: the lead's doubt-cleared ruling, or a spec-ambiguous
    # ruling Andy has decided and B has answered since (any still with Andy returned open above).
    doubt = bool(str(case.get("doubt", "")).strip() or str(answer.get("doubt", "")).strip())
    if doubt and not kinds & {"doubt-cleared", "spec-ambiguous"}:
        return "open"
    if not diffs:
        return "agreed"
    return "corrected" if "b-misread" in kinds else "open"


def compare_all(cases: dict[str, dict], answers: dict[str, dict], rulings: dict[str, list[dict]],
                bytes_answers: dict[str, dict] | None = None) -> dict:
    report = {}
    bytes_answers = bytes_answers or {}
    for name, case in sorted(cases.items()):
        answer = answers.get(name)
        diffs = compare_case(case, answer, bytes_answers.get(name))
        report[name] = {"verdict": verdict(case, answer, diffs, rulings.get(name, [])), "diffs": diffs,
                        "hash": case_files.case_hash(case), "round": (answer or {}).get("round"),
                        "bytes_round": (bytes_answers.get(name) or {}).get("round"),
                        "any_reason": any(step["expect"].get("reason") == "any" for step in case["steps"]),
                        "b_reasons": b_reasons(case, answer),
                        "doubts": [text for text in (str(case.get("doubt", "")).strip(),
                                                     str((answer or {}).get("doubt", "")).strip()) if text]}
    return report


def main() -> int:
    try:
        cases = case_files.load_all()
    except ValueError as exc:
        print(exc, file=sys.stderr)
        return 2
    rulings, problems = load_rulings(DERIVATIONS / "rulings.yaml", spec_text())
    if problems:
        print("\n".join(problems), file=sys.stderr)
        return 2
    report = compare_all(cases, packet.answered(), rulings, packet.answered(kind="bytes"))
    counts = {word: sum(1 for entry in report.values() if entry["verdict"] == word)
              for word in ("agreed", "corrected", "open")}
    (DERIVATIONS / "comparison.json").write_text(
        json.dumps({"counts": counts, "cases": report}, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(", ".join(f"{count} {word}" for word, count in counts.items()))
    for name, entry in report.items():
        if entry["verdict"] == "open":
            print(f"open: {name}: {'; '.join(entry['diffs'] or entry['doubts'] or ['with Andy'])}")
    return 1 if counts["open"] else 0


if __name__ == "__main__":
    sys.exit(main())
```

- [ ] **Step 5: Run the tests**

Run: `uv run pytest -q authoring/tests/test_compare.py`
Expected: all pass.

Run: `uv run pytest -q`
Expected: all pass but 2 skipped; the count is the previous task's plus this task's new tests.

- [ ] **Step 6: Commit**

```bash
git add authoring/tools/packet.py authoring/tools/compare.py authoring/tests/test_compare.py
git commit -m "The second reader's packets say nothing of the first's answers; the comparison is field by field" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 9: The judge's rubrics, and the coverage page

The judge stage is not built here and its model family is not chosen. This task fixes only the files it will read. A rubric never crosses to a worker.

**Files:**
- Create: `judge/AC-13.yaml`, `judge/AC-22.yaml`, `authoring/tools/coverage.py`
- Test: `authoring/tests/test_judge.py`, `authoring/tests/test_coverage.py`

**Interfaces:**
- Consumes: `tools.cases` (`ROOT`, `SIDES`, `CRITERIA`, `load_all`), `tools.generate.chosen`, the samples, `licence-spec/ACS.md`.
- Produces: a rubric file is a YAML mapping with exactly these members: `criterion`, `rubric_version` (1), `product` (`issuer` or `verifier`), `part` (the words of the criterion being judged, quoted from `ACS.md`), `question`, `show` (globs from the product repo's root), `evidence_met`, `evidence_not_met`, `not_evidence`, `verdicts` (`[met, not_met, cannot_tell]`), `when_unsure` (`cannot_tell`).
- Produces, in `tools.coverage`: `ALL`, `JUDGE`, `NOTES`, `NO_SCENARIOS`, `table(cases, through) -> tuple[list[dict], list[str]]`, `render(rows) -> str`; command `(cd authoring && uv run python -m tools.coverage [--check])`, which writes or checks `authoring/COVERAGE.md`.

- [ ] **Step 1: Write the failing tests**

Create `authoring/tests/test_judge.py`:

```python
"""The judge's rubric files have the one shape the judge stage will read."""
from pathlib import PurePosixPath

import pytest
import yaml

from tools import cases

JUDGE = cases.ROOT / "judge"
WORDS = {"criterion", "rubric_version", "product", "part", "question", "show",
         "evidence_met", "evidence_not_met", "not_evidence", "verdicts", "when_unsure"}
PRODUCT = {"AC-13": "issuer", "AC-22": "verifier"}


def test_there_is_one_rubric_for_each_judged_criterion_and_nothing_else():
    assert sorted(path.name for path in JUDGE.iterdir()) == ["AC-13.yaml", "AC-22.yaml"]


@pytest.mark.parametrize("criterion", sorted(PRODUCT))
def test_a_rubric_has_every_part_filled_in(criterion):
    rubric = yaml.safe_load((JUDGE / f"{criterion}.yaml").read_text(encoding="utf-8"))
    assert set(rubric) == WORDS
    assert rubric["criterion"] == criterion and rubric["rubric_version"] == 1 and rubric["product"] == PRODUCT[criterion]
    assert rubric["verdicts"] == ["met", "not_met", "cannot_tell"] and rubric["when_unsure"] == "cannot_tell"
    for word in ("part", "question"):
        assert isinstance(rubric[word], str) and len(rubric[word].strip()) > 30
    for word in ("show", "evidence_met", "evidence_not_met", "not_evidence"):
        assert isinstance(rubric[word], list) and len(rubric[word]) >= 3
        assert all(isinstance(item, str) and item.strip() for item in rubric[word])
    for pattern in rubric["show"]:
        path = PurePosixPath(pattern)
        assert not path.is_absolute() and ".." not in path.parts


@pytest.mark.parametrize("criterion", sorted(PRODUCT))
def test_a_rubric_quotes_its_criterion_from_acs_md(criterion):
    acs = " ".join((cases.ROOT.parent / "licence-spec" / "ACS.md").read_text(encoding="utf-8").split())
    rubric = yaml.safe_load((JUDGE / f"{criterion}.yaml").read_text(encoding="utf-8"))
    assert rubric["part"] in acs
```

Create `authoring/tests/test_coverage.py`:

```python
"""Every criterion of ACS.md has a home: scenarios, a rubric, or a stated reason."""
import re
from pathlib import Path

from tools import cases, coverage
from samples import NOT_JSON, WINDOW, by_name, fresh

ACS = cases.ROOT.parent / "licence-spec" / "ACS.md"


def test_the_criteria_are_the_ones_in_acs_md():
    assert re.findall(r"^## (AC-\d\d):", ACS.read_text(encoding="utf-8"), re.M) == coverage.ALL


def test_every_criterion_is_tested_judged_or_explained():
    tested = set(cases.CRITERIA["verifier"]) | set(cases.CRITERIA["issuer"])
    assert tested | set(coverage.JUDGE) | coverage.NO_SCENARIOS == set(coverage.ALL)
    assert coverage.NO_SCENARIOS <= set(coverage.NOTES) and not coverage.NO_SCENARIOS & tested
    # Every criterion that names the service says so, as does each one only partly seen from outside.
    for criterion in ("AC-07", "AC-11", "AC-12", "AC-13", "AC-18", "AC-19", "AC-20", "AC-24"):
        assert "service" in coverage.NOTES[criterion]
    assert "65537" in coverage.NOTES["AC-15"] and "version 1" in coverage.NOTES["AC-09"]
    assert "two-second" in coverage.NOTES["AC-08"] and "folder stand in" in coverage.NOTES["AC-25"]


def test_the_table_sorts_cases_into_tested_and_held_back():
    all_cases = by_name()
    held = fresh(NOT_JSON)
    held["id"], held["criteria"] = "ac18-also-held", ["AC-18", "AC-12"]
    all_cases["issuer/ac18-also-held"] = held
    through = {name: case for name, case in all_cases.items() if name != "issuer/ac18-also-held"}
    rows, homeless = coverage.table(all_cases, through)
    by_id = {row["criterion"]: row for row in rows}
    assert by_id["AC-04"]["verifier"] == ["ac04-example-window"] and by_id["AC-18"]["issuer"] == ["ac18-not-json"]
    assert by_id["AC-18"]["held"] == ["issuer/ac18-also-held"] and by_id["AC-12"]["held"] == ["issuer/ac18-also-held"]
    assert by_id["AC-22"]["judge"] == "judge/AC-22.yaml" and by_id["AC-09"]["note"].startswith("Not testable yet")
    assert "AC-03: there is no verifier case for it" in homeless
    assert "AC-12: there is no verifier case for it" in homeless
    assert not any(line.startswith(("AC-04:", "AC-18:", "AC-12: there is no issuer")) for line in homeless)
    assert not any(line.startswith(("AC-09", "AC-19", "AC-20", "AC-22")) for line in homeless)


def test_the_page_has_a_row_for_each_criterion():
    rows, _ = coverage.table(by_name(WINDOW), by_name(WINDOW))
    text = coverage.render(rows)
    assert text.count("\n| AC-") == 25 and "| AC-04 | `ac04-example-window` |" in text
    assert "| AC-22 |  |  | `judge/AC-22.yaml` |" in text
```

- [ ] **Step 2: Run them to see them fail**

Run: `uv run pytest -q authoring/tests/test_judge.py authoring/tests/test_coverage.py`
Expected: `test_coverage.py` errors while collecting (`ImportError: cannot import name 'coverage' from 'tools'`), and the `test_judge.py` tests fail with `FileNotFoundError: ... judge`.

- [ ] **Step 3: Write the two rubrics**

Create `judge/AC-13.yaml`:

```yaml
criterion: AC-13
rubric_version: 1
product: issuer
part: The issuer and the service hold no private key and contain no signing code.
question: >-
  Does anything in this source hold a private key, or contain or call code that can make a signature?
show:
  - Cargo.toml
  - Cargo.lock
  - build.rs
  - "**/Cargo.toml"
  - "**/*.rs"
  - Dockerfile
  - "**/*.sh"
evidence_met:
  - Every signature the code writes out is the text a child process printed, where that process is the signer command run with the arguments `sign` and a key ID.
  - The key ID in the header is the text a child process printed, where that process is the signer command run with the argument `key-id`.
  - The dependencies are limited to hashing, JSON, HTTP and plumbing; none can make a signature.
  - There is no code path that produces a licence when the signer command fails.
evidence_not_met:
  - A dependency, at any level the build uses, whose signing functions are called, or from which a signing key or key pair is built (for example `ed25519-dalek`, `ring`, `aws-lc-rs`, `openssl`, `sodiumoxide`).
  - A private key or seed anywhere in the source or its build files, a PEM or PKCS#8 block, a 32-byte or 64-byte constant used as a key, or a key read from an environment variable, a file or the network.
  - Hand-written signing, such as curve arithmetic or a function that returns a signature it worked out itself.
  - A fallback that signs locally, or reuses an earlier signature for different bytes, when the signer command fails or is slow.
  - Any of the above in test code or behind a build feature. The criterion makes no exception for tests.
not_evidence:
  - Checking that the signer's output decodes to 64 bytes. That is required by the specification and is not signing.
  - SHA-256 for the licence ID, base64url, and canonical JSON. None of them is signing.
  - A signature that appears as a constant in a test's expected output. A signature is not a key.
  - Comments or documentation that mention keys or signing.
verdicts: [met, not_met, cannot_tell]
when_unsure: cannot_tell
```

Create `judge/AC-22.yaml`:

```yaml
criterion: AC-22
rubric_version: 1
product: verifier
part: The verifier checks Ed25519 signatures with the `cryptography` library and contains no hand-written cryptography.
question: >-
  Is every signature check done by the `cryptography` library, and is the source free of cryptography written by hand?
show:
  - pyproject.toml
  - uv.lock
  - requirements*.txt
  - "**/*.py"
evidence_met:
  - The signature is checked by `cryptography`'s Ed25519 public key `verify`, called with the signature and the signing input exactly as received.
  - Or the check is made by `joserfc` or `jwcrypto`, the two JOSE libraries the specification names, which make it through `cryptography`, and `cryptography` is a declared dependency.
  - A failed check is taken from the library's own error, not from comparing bytes.
  - No other package that implements signatures or hashes is declared or imported.
evidence_not_met:
  - Curve or field arithmetic, a hash function, or a signature check written in the source or copied into the repository.
  - Signature checking by any other package (for example `pynacl`, `ed25519`, `ecdsa`, `pycryptodome`).
  - A path on which a licence is accepted without the library's check having run and succeeded, such as a skipped check for some `alg` value or a caught and ignored error.
  - A signature "checked" by signing again and comparing, which would need a private key.
not_evidence:
  - base64url decoding, JSON parsing and integer parsing written by hand. Strict decoding is required by the specification and is not cryptography.
  - Use of the standard library's `hashlib`, `hmac.compare_digest` or `secrets`.
  - Test code that builds licences with a key pair to exercise the verifier.
verdicts: [met, not_met, cannot_tell]
when_unsure: cannot_tell
```

- [ ] **Step 4: Write the coverage script**

Create `authoring/tools/coverage.py`:

```python
"""Writes authoring/COVERAGE.md: where each criterion of ACS.md is tested, or why it is not.

    python -m tools.coverage            write the file
    python -m tools.coverage --check    exit 1 if the file is out of date or a criterion has no home"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import yaml

from . import cases as case_files
from . import generate

ROOT = case_files.ROOT
OUT = ROOT / "authoring" / "COVERAGE.md"
ALL = [f"AC-{number:02d}" for number in range(1, 26)]
JUDGE = {"AC-13": "judge/AC-13.yaml", "AC-22": "judge/AC-22.yaml"}
# Fixed notes: what waits for the service, and what cannot be seen from outside.
NOTES = {
    "AC-02": "Scenarios check that a changed file is rejected (exit status 1); the reason depends on the byte changed and is not pinned.",
    "AC-07": "Issuer only; the service side waits for the service. The refusal's code is not checked (airlock finding F1).",
    "AC-08": "Every step has a two-second limit, not one: the harness's clock also covers starting the program in a sandbox (airlock finding F8).",
    "AC-09": "Not testable yet: only format version 1 exists.",
    "AC-11": "Issuer only; the service side waits for the service.",
    "AC-12": "Verifier: full. Issuer: a refusal is seen but its code is not checked (airlock finding F1); cases that turn on which code comes first are held back. Service side waits for the service.",
    "AC-13": "Behaviour by issuer scenarios; no private key and no signing code by the judge. Service side waits for the service.",
    "AC-15": "The size limit is tested. That no more than 65537 bytes are read cannot be seen from outside.",
    "AC-18": "Issuer only; the service side waits for the service. The refusal's code is not checked (airlock finding F1).",
    "AC-19": "Later, with the service: the harness cannot start a server or send HTTP requests (airlock finding F2).",
    "AC-20": "Later, with the service: the harness cannot send several requests at once (airlock finding F2).",
    "AC-21": "The lock file and the rename over the state file cannot be seen from one run at a time.",
    "AC-22": "Judge only: it is about what the source contains.",
    "AC-24": "Issuer only; the service side waits for the service. The refusal's code is not checked (airlock finding F1).",
    "AC-25": "A file with no read permission cannot be made by a scenario (airlock finding F6); a missing file and a folder stand in.",
}
NO_SCENARIOS = {"AC-09", "AC-19", "AC-20", "AC-22"}


def table(cases: dict[str, dict], through: dict[str, dict]) -> tuple[list[dict], list[str]]:
    """One row per criterion, and the criteria with no home."""
    rows, homeless = [], []
    for criterion in ALL:
        row = {"criterion": criterion, "verifier": [], "issuer": [], "held": [],
               "judge": JUDGE.get(criterion, ""), "note": NOTES.get(criterion, "")}
        for name, case in sorted(cases.items()):
            if criterion in case["criteria"]:
                row[case["side"]].append(case["id"]) if name in through else row["held"].append(name)
        for side in case_files.SIDES:
            mine = row[side] or [name for name in row["held"] if name.startswith(side + "/")]
            if criterion in case_files.CRITERIA[side] and not mine:
                homeless.append(f"{criterion}: there is no {side} case for it")
        if criterion in NO_SCENARIOS and not (row["judge"] or row["note"]):
            homeless.append(f"{criterion}: no scenario, no rubric and no reason")
        rows.append(row)
    return rows, homeless


def render(rows: list[dict]) -> str:
    lines = ["# Coverage", "",
             "Written by `python -m tools.coverage`. Do not edit by hand.", "",
             "| Criterion | Verifier scenarios | Issuer scenarios | Judge rubric | Held back | Notes |",
             "|---|---|---|---|---|---|"]
    for row in rows:
        cells = [row["criterion"], *(", ".join(f"`{item}`" for item in row[word]) for word in ("verifier", "issuer")),
                 f"`{row['judge']}`" if row["judge"] else "", ", ".join(f"`{item}`" for item in row["held"]), row["note"]]
        lines.append("| " + " | ".join(cells) + " |")
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    check = (argv if argv is not None else sys.argv[1:]) == ["--check"]
    cases = case_files.load_all()
    rows, homeless = table(cases, generate.chosen(cases, False))
    homeless += [f"{criterion}: {path} is missing" for criterion, path in JUDGE.items() if not (ROOT / path).is_file()]
    text = render(rows)
    if check:
        if not OUT.is_file() or OUT.read_text(encoding="utf-8") != text:
            homeless.append("COVERAGE.md is out of date: run python -m tools.coverage")
    else:
        OUT.write_text(text, encoding="utf-8")
    for line in homeless:
        print(line, file=sys.stderr)
    return 1 if homeless else 0


if __name__ == "__main__":
    sys.exit(main())
```

- [ ] **Step 5: Run the tests**

Run: `uv run pytest -q authoring/tests/test_judge.py authoring/tests/test_coverage.py`
Expected: `9 passed`.

Run: `uv run pytest -q`
Expected: all pass but 2 skipped; the count is the previous task's plus this task's new tests.

- [ ] **Step 6: Commit**

```bash
git add judge authoring/tools/coverage.py authoring/tests/test_judge.py authoring/tests/test_coverage.py
git commit -m "Rubrics for the two judged criteria, and a page that gives every criterion a home" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
git -C ../airlock status --short
```

Expected: the last command prints nothing. The machinery track is done.

---
### Tasks 10 and 11: the cases (Agent A)

Removed before this repository was made public. These two tasks were the brief given to the writer of the hidden tests' cases; it said, criterion by criterion, which kinds of case to write, so it stays private with the hidden tests until the worked example is retired.

---

### Task 12: A dry build, the packets, and the blind derivation (Agent B)

Throughout this task and the next, `S` is `<scratchpad>`. It is outside the workspace, so nothing next to Agent B's folder holds an answer: not this repo, not Agent A's clone, not the planning repo's `.superpowers/` reports.

**Files:**
- Modify: `authoring/cases/**` only through Agent A, to mend a recipe the builder refuses
- Create: `authoring/derivations/packet/round-N.map.json` and `authoring/derivations/b/round-N.yaml`, one pair for each packet, N computed by `tools.packet`
- Create (outside the workspace): `$S/5a-dry/`, deleted at the end of Step 4; `$S/5a-reader-b/round-N/`, removed in Task 16

**Interfaces:**
- Consumes: Tasks 3 to 9 on `main`; Tasks 10 and 11 on `track/cases` in Agent A's clone; `tools.generate --all --out`, `tools.prove_stubs local --folders`, `tools.packet`, `tools.cases --scan-packet`.
- Produces: every case buildable; Agent B's outcomes for every case, in `authoring/derivations/b/`, each carrying the hash of the question it answers. The bytes pass follows the first comparison (Task 13).

- [ ] **Step 1: Bring the cases onto `main`, by fetching them from Agent A's clone**

Nothing goes the other way: the clone has no remote, and `main` is never fetched into it.

```bash
git fetch <workspace>/licence-holdouts-cases track/cases
git log --oneline main..FETCH_HEAD
git diff --stat main...FETCH_HEAD
git merge --no-ff FETCH_HEAD -m "Bring in the cases" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
uv run pytest -q
(cd authoring && uv run python -m tools.cases)
```

Expected: the log shows only Agent A's commits; the diff touches only `authoring/cases/verifier/` and `authoring/cases/issuer/`, so the merge has no conflicts; all tests pass but 2 skipped (the same count as at the end of Task 9); and `ok: N cases`. Every later step that takes Agent A's work does it the same way: `git fetch` from the clone, check, `git merge --no-ff FETCH_HEAD`.

- [ ] **Step 2: Build every case, agreed or not, outside the workspace**

```bash
S=<scratchpad>
DRY="$S/5a-dry"
rm -rf "$DRY"
(cd authoring && uv run python -m tools.generate --all --out "$DRY")
```

Expected: `verifier: N scenarios, issuer: M scenarios`. If instead it lists cases the builder refuses, each line is `<side>/<id>: <what the builder could not do>`.

- [ ] **Step 3: Mend refused recipes through Agent A, and only through Agent A**

For each refused case, send a fresh Agent A session (Fable 5, in its clone `licence-holdouts-cases`, with Task 10's rules) the lines from Step 2 and nothing more: no builder source, no built bytes. Agent A changes the recipe, and its expected outcome if the input is now different, and commits on `track/cases`; the lead fetches and merges as in Step 1 and runs Step 2 again. Repeat until nothing is refused. The lead does not edit a case.

If a line shows that `RECIPES.md` and the builder disagree, the contract wins: that is a fault in Task 4 or Task 6 for the machinery track to fix, with a test.

- [ ] **Step 4: Check the dry folders with the harness and the stubs, then delete them**

```bash
uv run airlock-harness validate "$DRY/verifier"
uv run airlock-harness validate "$DRY/issuer"
(cd authoring && uv run python -m tools.prove_stubs local --folders "$DRY")
rm -rf "$DRY"
ls "$S"
```

Expected: two lines starting `ok:`, then `local: N scenarios, 0 problems`, and `5a-dry` is gone from the listing. The dry folders hold every expected outcome, agreed or not, so they never outlive this step; a later check builds them again. A problem here is cheaper to find now than after Agent B has derived the case:

- `<id> passes every stub: it cannot fail`: the case expects too little. Back to Agent A, as in Step 3, with that one line.
- `<stub>: <id> could not be judged`: for an issuer case with a sleeping signer, the step's limit is too short; anything else is a fault in the twin or the generator, for the machinery track.

- [ ] **Step 5: Write the verifier packet, and read its scan**

```bash
B="$S/5a-reader-b"
mkdir -p "$B"
OUT=$(cd authoring && uv run python -m tools.packet --side verifier --to "$B") && echo "$OUT"
R=$(printf '%s\n' "$OUT" | sed -n 's/^round [0-9]*: [0-9]* cases in \(.*\) (order seed [0-9]*)$/\1/p')
N=${R##*/round-}
echo "$R $N"
ls "$R" "$R/spec"
head -1 "$R/packet.yaml"
(cd authoring && uv run python -m tools.cases --scan-packet "$R/packet.yaml")
```

Expected: `round N: M cases in …/5a-reader-b/round-N (order seed S)`, N being the next unused round (1 the first time); the folder holds `RECIPES.md  answers-template.yaml  packet.yaml  spec`, and `spec` holds `ACS.md  README.md  SPEC.md`; the packet's first line records the round, `verifier cases`, `outcomes pass` and the seed. The lead reads every line of the scan. A word that only names what an input is (a JSON member, a reason code that a recipe writes into a file on purpose) can stand; say so in `authoring/derivations/NOTES.md`. A word that tells the answer goes back to Agent A to change the input, as in Step 3; then `rm -rf "$R"` and write the packet again. Its map stays on file with no answers, so the next packet takes the next number and the abandoned one is never reused.

- [ ] **Step 6: Agent B derives the verifier cases**

Start one agent on **Opus 5.5** (`model: opus`), a different model from Agent A's, with exactly this prompt, `ROUND_DIR` replaced by the folder `$R` printed in Step 5, and nothing from this conversation:

```
You are the second reader of a specification. Your working directory is
ROUND_DIR
You may open only files under it, and you must list every file you open.
It holds everything you need: spec/SPEC.md and spec/ACS.md (the specification of a
licence file format and of a program, licence-verify, that checks such files),
RECIPES.md (how each test input is built, and the exact form of an answer),
packet.yaml (the cases) and answers-template.yaml.

For every case in packet.yaml, work out from SPEC.md alone what a correct
licence-verify must do at each step, and write it in answers.yaml, in that folder,
in the form RECIPES.md gives under "What the second reader is given and returns".
Keep each case's hash exactly as the packet has it.

How to derive an answer: take the step's inputs as RECIPES.md says they are built.
First SPEC.md section 8.2: any problem with the arguments, the key set or the state
file is a usage error and nothing else happens. Then the checks of section 5.2 in
order, stopping at the first that fails. Then section 5.3 for the active
entitlements and section 5.4 for the last time seen. A step runs in the folder the
earlier steps of the same case left behind.

Rules:
- Read nothing outside your working directory. Do not look for other files, other
  folders or other people's answers. Somebody else has derived these cases; you must
  not see their work, and your answers are only useful if they are your own.
- Do not write or run any program that checks a licence or walks the checks. You are
  the reader. Reason from the text.
- If SPEC.md reads two ways for a case, give the answer you think is meant and write
  both readings in that case's doubt. Do not pick silently, and do not guess what the
  other reader said.
- In cites, name the SPEC.md sections each answer rests on.
- Where a recipe changes a single bit or byte at a position and the exact reason
  depends on bytes you cannot see, still name the reason you think most likely, and
  say so in doubt only if the outcome itself (rejected or not) is in question.

When you have finished, check that answers.yaml has an entry for every id in
packet.yaml and one answer for every step. In your last message, list every file
you opened, and the ids of the cases where you recorded a doubt.
```

When it has finished, the lead checks its list of files: every path must be under `$R`. If it opened anything else, discard its answers, say so in `authoring/derivations/NOTES.md`, remove `$R`, and start again from Step 5 with a fresh Agent B.

- [ ] **Step 7: Bring the verifier answers in**

```bash
mkdir -p authoring/derivations/b
cp "$R/answers.yaml" "authoring/derivations/b/round-$N.yaml"
git add "authoring/derivations/packet/round-$N.map.json" "authoring/derivations/b/round-$N.yaml"
git commit -m "The second reader's answers for the verifier cases, as returned" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

The file is committed exactly as Agent B wrote it. Nobody edits it, now or later: a later round replaces an answer; nothing rewrites one.

- [ ] **Step 8: The issuer packet, the issuer derivation, and its answers**

Only after Step 7. Agent B never has both sides in hand at once, and the tool will not write a packet that holds both.

```bash
OUT=$(cd authoring && uv run python -m tools.packet --side issuer --to "$B") && echo "$OUT"
R=$(printf '%s\n' "$OUT" | sed -n 's/^round [0-9]*: [0-9]* cases in \(.*\) (order seed [0-9]*)$/\1/p')
N=${R##*/round-}
head -1 "$R/packet.yaml"
(cd authoring && uv run python -m tools.cases --scan-packet "$R/packet.yaml")
grep -c "hand_derive" "$R/packet.yaml"
```

Expected: `round N: M cases in …`, the first line saying `issuer cases, outcomes pass`, a scan the lead reads as in Step 5, and `0`: no packet says which cases will be hand-derived.

Start a fresh agent on **Opus 5.5** with Step 6's prompt, `ROUND_DIR` replaced by this `$R`, changed in three more places: the program is `licence-issue`, "that issues such files, and of the signer it calls"; the paragraph "How to derive an answer" reads:

```
How to derive an answer: take the step's request file and the signer's behaviour as
RECIPES.md says they are. First SPEC.md section 8.1: only a request file that cannot
be read is a usage error. Then the checks of section 6.2 in order, stopping at the
first that fails; a request that passes checks 1 to 7 reaches the signer (section 4),
which behaves exactly as the case's signer entry and RECIPES.md say. For signer_calls,
work out from sections 4 and 6 which calls a correct issuer has made by the time it
stops. For a licence, give only the outcome and signer_calls.
```

and the rule about single bits is left out. The lead checks the list of files as in Step 6. Then:

```bash
cp "$R/answers.yaml" "authoring/derivations/b/round-$N.yaml"
git add "authoring/derivations/packet/round-$N.map.json" "authoring/derivations/b/round-$N.yaml"
git commit -m "The second reader's answers for the issuer cases, as returned" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 13: The comparison, the bytes pass, corrections, and clarifications (with Andy)

`S`, `B` and the way `R` and `N` are read from the packet command's output are as in Task 12.

**Files:**
- Create: `authoring/derivations/rulings.yaml`, `authoring/derivations/clarifications/NN-<words>.md`, `authoring/derivations/comparison.json`
- Modify: case files, only through Agent A in its clone; `licence-spec/SPEC.md` or `ACS.md`, only with Andy's approval of the exact words
- Create: the bytes-pass round and any later rounds under `authoring/derivations/packet/` and `authoring/derivations/b/`

**Interfaces:**
- Consumes: `tools.compare`, `tools.packet` (`--side`, `--bytes`, `--only`), `tools.cases --scan-packet`, the rulings format of Task 8.
- Produces: `comparison.json`, in which every case is `agreed`, `corrected` or `open`. `tools.generate` puts only the first two into the folders.

- [ ] **Step 1: Compare the outcomes**

Run: `(cd authoring && uv run python -m tools.compare)`
Expected: a line such as `212 agreed, 0 corrected, 31 open`, then one line for each open case with its differences or doubts. Exit status 1 while anything is open. Every `hand_derive` case on which both readers gave a licence is open here with `bytes: B has not derived these bytes by hand yet`; Step 2 asks for them.

- [ ] **Step 2: The bytes pass**

```bash
S=<scratchpad>
B="$S/5a-reader-b"
OUT=$(cd authoring && uv run python -m tools.packet --side issuer --bytes --to "$B") && echo "$OUT"
R=$(printf '%s\n' "$OUT" | sed -n 's/^round [0-9]*: [0-9]* cases in \(.*\) (order seed [0-9]*)$/\1/p')
N=${R##*/round-}
head -1 "$R/packet.yaml"
(cd authoring && uv run python -m tools.cases --scan-packet "$R/packet.yaml")
```

Expected: `round N: M cases in …`, with M the number of hand-derived cases both readers gave as a licence; the first line says `issuer cases, bytes pass`; a scan the lead reads as in Task 12, Step 5. Each case lists under `derive` the steps asked about.

Start a fresh agent on **Opus 5.5** (`model: opus`) with exactly this prompt, `ROUND_DIR` replaced by `$R`, and nothing from this conversation:

```
You are the second reader of a specification. Your working directory is
ROUND_DIR
You may open only files under it, and you must list every file you open.
It holds spec/SPEC.md and spec/ACS.md (the specification of a licence file format and
of a program, licence-issue, that issues such files, and of the signer it calls),
RECIPES.md (how each test input is built), packet.yaml (the cases) and
answers-template.yaml.

Each case in packet.yaml gives a request file and the signer's behaviour, as RECIPES.md
describes them, and lists under derive the steps at which licence-issue prints a
licence. For each listed step, work out by hand, from SPEC.md sections 3.3, 3.4, 3.5,
3.7 and 6.3, the exact JSON text of the licence's header and of its payload, before
encoding, and its licence ID. The key ID in the header is the one the signer's key-id
call prints, as RECIPES.md says under "The signer". You may use a one-line command for
the SHA-256 and the base64url of a text you have written out yourself (for example
python3 -c with hashlib and base64). You may not use any JSON canonicalisation library,
and you produce no signature.

Write answers.yaml, in that folder, in the shape of answers-template.yaml: for each
case its hash exactly as the packet has it, and for each listed step its step number,
header, payload and lid, each as text.

Rules:
- Read nothing outside your working directory. Do not look for other files, other
  folders or other people's answers.
- Do not write or run any program that builds a licence. You are the reader.
- If SPEC.md reads two ways, give the text you think is meant and write both readings
  in that case's doubt.

When you have finished, check that answers.yaml has an entry for every id in
packet.yaml and one entry for every listed step. In your last message, list every file
you opened, and the ids of the cases where you recorded a doubt.
```

The lead checks the list of files as in Task 12, Step 6. Then:

```bash
cp "$R/answers.yaml" "authoring/derivations/b/round-$N.yaml"
git add "authoring/derivations/packet/round-$N.map.json" "authoring/derivations/b/round-$N.yaml"
git commit -m "The second reader's hand-derived bytes for the hand_derive cases, as returned" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
(cd authoring && uv run python -m tools.compare)
```

Expected: no case is open with `bytes: B has not derived these bytes by hand yet`. A hand-derived case whose bytes differ is open with lines starting `bytes: step N:`, naming the builder's text and B's.

- [ ] **Step 3: Triage each open case against the spec**

For each, read the two answers and the sections each cites, and put it in exactly one of four classes:

| Class | When | What happens |
|---|---|---|
| A misread | One sentence of the spec settles it and B's answer follows that sentence | A fresh Agent A session, in its clone, is given the case's id and that sentence, and nothing of B's answer. It corrects the case's `expect` and commits; the lead fetches and merges as in Task 12, Step 1. A ruling `a-misread`, with the quote, records it |
| B misread | One sentence settles it and A's answer (or, for `bytes:` lines, the builder's text) follows it | A ruling `b-misread`, with the quote. The case does not change. B's answer stays on file as it was returned |
| A doubt, cleared | The answers agree, one agent recorded a doubt, and one sentence answers the doubt | A ruling `doubt-cleared`, with the quote. That ruling is the recorded decision: the comparison treats the doubt as closed, and the case keeps its `doubt` text as the record of what was asked |
| The spec reads both ways | Anything else: no single sentence settles it, or both misread, or you are not sure | A proposal to Andy (Step 4) and a ruling `spec-ambiguous` naming it. The scenario stays out |

A `bytes:` line where B's text follows the spec and the builder's does not is not a ruling: it is a fault in Task 3 or Task 4, for the machinery track to fix with a test, and the case is compared again.

The script enforces the quote: it must be at least 20 characters and appear word for word in `SPEC.md` or `ACS.md`, or the comparison stops with exit status 2. If you cannot find such a sentence, that is the answer: it goes to Andy.

Write the rulings in `authoring/derivations/rulings.yaml`, one entry per case, in the form Task 8 gives. The `hash` is the case's hash in `comparison.json`.

Also read through the cases the comparison marks `any_reason`, with the reasons B gave in `b_reasons`: each must be a file changed with `flip_bit`, `insert` or `delete` at a place whose effect cannot be read off the recipe. One that could have named its reason goes back to Agent A.

- [ ] **Step 4: Write each proposal for Andy**

One file per question, `authoring/derivations/clarifications/01-<words>.md`, with these headings and nothing left blank but the last:

```markdown
# Clarification 01: <the question in one line>

## The cases
<the case names it holds back>

## What the specification says
<the sentences, quoted, with their section numbers>

## Reading 1
<what the program does under it, and which agent read it so>

## Reading 2
<the same>

## Suggested wording
<the exact new or changed sentence for SPEC.md or ACS.md. It must not mention hidden
tests, scenarios, judges or anything else of the host side: every worker reads the
specification, and tools/check_spec.py refuses such words>

## Andy's decision
```

A question that touches several cases is one file. The same question found on both sides (the verifier's and the issuer's reading of section 3.7, say) is one file.

- [ ] **Step 5: STOP. Put the proposals to Andy, all at once**

Give him the list: for each, the question, the two readings and the suggested wording. Wait. He may choose a reading, change the wording, or say the case is not worth having. Record what he says, in his words, under "Andy's decision" in each file. Do not go on with a proposal he has not answered; its cases stay `open`, which the design allows.

- [ ] **Step 6: For each proposal Andy approved, change the spec, and have both agents derive again**

In `licence-spec` (its own repo; commit there with the same two trailer lines and the no-reply address; no push without Andy's go-ahead):

```bash
cd <workspace>
# edit licence-spec/SPEC.md or ACS.md with exactly the approved words, then:
python3 tools/check_spec.py licence-spec
git -C licence-spec add -A
git -C licence-spec commit -m "Clarify <what>" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
git -C licence-spec rev-parse --short HEAD
```

Expected: `check_spec.py` exits 0.

Then, for the affected cases: a fresh Agent A session, in its clone, re-derives them from the changed spec (given the case names and "the specification has changed; derive these again", not the proposal), and commits; the lead fetches and merges as in Task 12, Step 1. A new packet is written for exactly those cases, **one side per packet**, and a fresh Agent B derives each, as in Task 12, Steps 5 to 7. For verifier cases, for example:

```bash
OUT=$(cd authoring && uv run python -m tools.packet --side verifier --only verifier/ac17-some-words verifier/ac23-other-words --to "$B") && echo "$OUT"
R=$(printf '%s\n' "$OUT" | sed -n 's/^round [0-9]*: [0-9]* cases in \(.*\) (order seed [0-9]*)$/\1/p')
N=${R##*/round-}
(cd authoring && uv run python -m tools.cases --scan-packet "$R/packet.yaml")
```

The issuer's affected cases get a packet of their own with `--side issuer`, after the verifier's answers are committed; the tool refuses an `--only` list that names the other side's cases. A hand-derived issuer case then goes through the bytes pass again (Step 2), which asks only for cases whose bytes answer is older than their current form.

Finally, add `decided: "licence-spec <commit>"` and `round: N` (the `N` of the packet that re-derived that case) to each of those cases' `spec-ambiguous` rulings. That ruling is the recorded decision: the comparison lets such a case through only once B has answered in that round or a later one and the answers agree, and it treats any doubt either reader recorded on the case as closed by it. The case keeps its `doubt` text; Agent A is not asked to remove it.

- [ ] **Step 7: Compare again, until nothing is open that can be closed**

Run: `(cd authoring && uv run python -m tools.compare)`
Expected: every case `agreed` or `corrected`, exit status 0; or, if Andy has left questions open, exit status 1 with exactly those cases listed as open and each one's ruling naming its clarification file.

- [ ] **Step 8: Commit**

```bash
git add authoring/derivations authoring/cases
git commit -m "Every expected outcome agreed by two readers, corrected with the spec's own words, or with Andy" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

---

### Task 14: Generate the folders, validate them, and prove the stubs on the host

**Files:**
- Create (generated): `verifier/airlock.yaml`, `verifier/scenarios/*.yaml`, `verifier/fixtures/**`, `issuer/airlock.yaml`, `issuer/scenarios/*.yaml`, `issuer/fixtures/**`
- Create: `authoring/derivations/stub-proof-local.json`

**Interfaces:**
- Consumes: `comparison.json` from Task 13; `tools.generate`, `tools.prove_stubs`; `airlock-harness validate` and `run`.
- Produces: the two hidden-tests folders, each holding only agreed cases with no unmet `needs`; the host proof.

- [ ] **Step 1: Generate**

Run: `(cd authoring && uv run python -m tools.generate)`
Expected: `verifier: N scenarios, issuer: M scenarios`, where N and M are the agreed and corrected cases of each side less those with `needs`.

- [ ] **Step 2: Validate both folders**

```bash
uv run airlock-harness validate verifier
uv run airlock-harness validate issuer
```

Expected: `ok: N scenarios, 0 generated (seed 0), 15 criteria` and `ok: M scenarios, 0 generated (seed 0), 7 criteria`, each with exit status 0. A lower count of criteria means every case of some criterion is still open; that is allowed, and Task 16's coverage page will show it.

- [ ] **Step 3: Run the whole suite, which now includes the folders**

Run: `uv run pytest -q`
Expected: all pass, and nothing is skipped now (the count is Task 9's plus the two tests that skipped until now): `test_the_harness_accepts_the_folder` runs for both sides, and `test_the_committed_folders_are_exactly_a_rebuild`, `test_only_agreed_cases_are_in_the_folders`, `test_no_test_key_secret_is_in_a_folder_that_leaves_authoring` and `test_a_sandbox_folder_never_points_into_authoring` check real content.

- [ ] **Step 4: Prove the stubs on the host**

Run: `(cd authoring && uv run python -m tools.prove_stubs local)`
Expected: `local: K scenarios, 0 problems`, exit status 0, with K = N + M. It takes a few minutes: each hung-signer case makes `issuer-fixed` wait 14 seconds.

To see one run by hand:

```bash
OUT=$(mktemp -d)
uv run airlock-harness run --holdouts verifier --build authoring/stubs/verifier-malformed/built \
  --out "$OUT/card.json" --build-label verifier-malformed; echo "exit $?"
uv run python -c "import json,sys,collections; c=json.load(open(sys.argv[1])); print(collections.Counter(s['result'] for s in c['scenarios']))" "$OUT/card.json"
rm -rf "$OUT"
```

Expected: `exit 1`, and a count with `fail` and `pass` and no `error`.

If the proof lists problems, none is fixed by editing a generated file. `passes every stub` and `could not be judged` are handled as in Task 12, Step 4, and a changed case goes round Tasks 12 and 13 again for that case alone (its hash has changed, so the comparison holds it back until B has derived it).

- [ ] **Step 5: Commit**

```bash
(cd authoring && uv run python -m tools.generate --check)
git add verifier issuer authoring/derivations/stub-proof-local.json
git commit -m "The two hidden-tests folders, valid, and every scenario shown failing on a stub" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

Expected: `the folders match a rebuild` before the commit.

---

### Task 15: Prove the stubs in validator sandboxes

**Files:**
- Create: `authoring/derivations/stub-proof-sandbox.json`, `authoring/derivations/stub-proof-sandbox.md`
- Test: `authoring/tests/test_sandbox_proof.py`

**Interfaces:**
- Consumes: `tools.prove_stubs sandbox`, which runs `airlock-sandbox validate` once for each stub: a build sandbox given only `authoring/stubs/<stub>/`, then a test sandbox given that build and only `verifier/` or `issuer/`.
- Produces: the sandbox proof, with the image it ran on.

- [ ] **Step 1: Write the test that reads the proof**

Create `authoring/tests/test_sandbox_proof.py`:

```python
"""The recorded sandbox proof is for the folders as they are now, and found nothing wrong."""
import json

import pytest

from tools import cases, prove_stubs

PROOFS = cases.ROOT / "authoring" / "derivations"


@pytest.mark.parametrize("mode", ["local", "sandbox"])
def test_the_recorded_proof_covers_every_scenario_and_has_no_problems(mode):
    path = PROOFS / f"stub-proof-{mode}.json"
    if not path.is_file():
        pytest.skip(f"no {mode} proof recorded yet")
    proof = json.loads(path.read_text(encoding="utf-8"))
    assert proof["mode"] == mode and proof["problems"] == []
    for side, stubs in prove_stubs.STUBS.items():
        there = {scenario.stem for scenario in (cases.ROOT / side / "scenarios").glob("*.yaml")}
        table = proof["sides"][side]["scenarios"]
        assert set(table) == there
        for name, results in table.items():
            assert set(results) == set(stubs), name
            assert "fail" in results.values() and "error" not in results.values(), name
```

Run: `uv run pytest -q authoring/tests/test_sandbox_proof.py -v`
Expected: `1 passed, 1 skipped`: the local proof passes, and the sandbox one is skipped because there is no file yet.

- [ ] **Step 2: Check the ground: which harness the image holds, and which the checkout holds**

The proof uses the `../airlock` checkout this repo installs (R18): airlock's `main`, before or after piece 4 merges. Piece 4 changes the harness (the program under test runs sealed, twins run in a broker, the scorecard's `harness_version` becomes a hash of the harness's source) and labels the image with that hash. The launcher runs the harness the **image** holds, so the proof records the image's label beside airlock's commit.

```bash
openshell --version
docker image inspect --format '{{.Id}}' airlock-base:dev
docker image inspect --format '{{index .Config.Labels "airlock.harness_hash"}}' airlock-base:dev
git -C ../airlock rev-parse --short HEAD
git -C ../airlock status --short
test -f ../airlock/harness/src/airlock_harness/sealed.py && echo "piece 4 merged" || echo "piece 4 not merged"
uv run python - <<'PY'
import hashlib, pathlib
package = pathlib.Path("../airlock/harness/src/airlock_harness")
digest = hashlib.sha256()
for path in sorted(package.rglob("*.py")):
    digest.update(path.relative_to(package).as_posix().encode() + b"\0")
    digest.update(path.read_bytes() + b"\0")
print("checkout harness sha256:" + digest.hexdigest())
PY
```

Expected: `openshell 0.1.11`; an image id starting `sha256:`; the image's harness label (`sha256:…`, or `<no value>` for an image built before piece 4); airlock's commit; nothing from `git status`; whether piece 4 has merged; and the checkout's harness hash, worked out as piece 4's `airlock_sandbox.image.harness_hash()` does. Then:

- **Piece 4 merged.** The label must equal the checkout's harness hash. If it is `<no value>` or differs, the image is stale or older than the harness it is run with: the launcher passes `--seal`, which an older harness refuses, and nothing would be proved. Stop and ask the lead. Do **not** build or rebuild the image here.
- **Piece 4 not merged.** The run may go ahead. If the image has a label, it already holds piece 4's harness, and that harness, not `main`'s, judges the stubs in the sandbox; the record says so. Either way the proof is run again after the merge (Step 6).

If there is no image, stop and ask the lead.

Then ask the lead for a time when no piece 4 sandbox test or sweep is running (Global Constraints). Before the merge, `main`'s launcher takes no owner lock on its sandboxes, so piece 4's sweep would delete them. Wait for the answer.

- [ ] **Step 3: Run the proof**

Run, in the background, with a 40-minute limit: `(cd authoring && uv run python -m tools.prove_stubs sandbox)`
Expected: `sandbox: K scenarios, 0 problems`, exit status 0, the same K as on the host.

What a problem means here:

- `<stub>: no scorecard (exit status 2)` with a line that starts `sandbox error:`: a sandbox step failed. Run again. Twice running, stop and tell the lead: it may be piece 4's sweeper, the gateway, or an image whose harness does not match the launcher (Step 2).
- `<stub>: no scorecard (exit status 3)`: the build command failed, which for `true` means the stub's folder did not arrive whole. Tell the lead.
- A scenario that is `fail` on the host and `error` or `pass` in the sandbox, or the other way: a real difference between the host and the image (the twin's `python3`, a time limit, a file's mode, the seal). Write it down in Step 4 and find the cause before going on; it is likely a finding for airlock.

- [ ] **Step 4: Record what it ran on**

```bash
uv run python -c "import json; p=json.load(open('authoring/derivations/stub-proof-sandbox.json')); print({side: v['harness'] for side, v in p['sides'].items()})"
```

Create `authoring/derivations/stub-proof-sandbox.md` with the date; the values from Step 2 (OpenShell's version, the image id, the image's harness label, airlock's commit, whether piece 4 had merged, the checkout's harness hash); the scorecards' `harness_version` and `holdouts_hash` that the command above prints; the line the proof printed; how long it took; and any difference from the host proof with its cause. If the image's label and the checkout's hash differ (allowed only before the merge), say in one line which harness judged the sandbox run.

- [ ] **Step 5: Run the test and commit**

Run: `uv run pytest -q`
Expected: all pass, nothing skipped; the count is Task 14's plus the two tests of `test_sandbox_proof.py`.

```bash
git add authoring/derivations/stub-proof-sandbox.json authoring/derivations/stub-proof-sandbox.md authoring/tests/test_sandbox_proof.py
git commit -m "Every scenario fails on a stub in a validator sandbox, on today's image" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
```

- [ ] **Step 6: After piece 4 merges, run the proof again**

If Step 2 said `piece 4 not merged`, this task is not finished until it has been run again once piece 4 is on airlock's `main`: `uv sync` (the editable install then holds the merged harness and launcher), Steps 2 to 5 again, the image's label now required to equal the checkout's hash, and `stub-proof-sandbox.json` and `.md` replaced in a new commit. If the lead has not yet said that piece 4 has merged when Task 16 is reached, Task 16's report to Andy lists this re-run as outstanding.

---

### Task 16: Coverage, findings, the authoring README, review, and the push (with Andy)

**Files:**
- Create: `authoring/COVERAGE.md` (generated), `authoring/README.md`
- Create (planning repo): `docs/reviews/2026-12-06-piece5a-airlock-findings.md`
- Modify (planning repo): `docs/ROADMAP.md`
- Remove: `<scratchpad>/5a-reader-b/` (and `5a-dry/`, should a later check have made it again); Agent A's clone `<workspace>/licence-holdouts-cases`

**Interfaces:**
- Consumes: everything before.
- Produces: the five done-when items, each with its evidence; a list for Andy.

- [ ] **Step 1: Write the coverage page and check it**

```bash
(cd authoring && uv run python -m tools.coverage && uv run python -m tools.coverage --check); echo "exit $?"
```

Expected: `exit 0`, and `authoring/COVERAGE.md` with 25 rows. If it prints `AC-NN: there is no <side> case for it`, a criterion the design gives to that folder has no case at all: back to Agent A (Task 10 or 11) for that criterion, then round Tasks 12 to 15 for the new cases. A criterion whose cases are all held back is not an error; its row shows them under "Held back".

Compare the page with the Coverage table in this plan, row by row. They must tell the same story.

- [ ] **Step 2: Write `authoring/README.md`**

```markdown
# Authoring

How the hidden tests in `../verifier` and `../issuer` are made and proven. Nothing in this folder is ever given to a worker. Of this folder, only `stubs/<name>/` is ever given to a sandbox, and only to a validator sandbox, by `tools.prove_stubs`.

## What is here

| Path | What it is |
|---|---|
| `cases/RECIPES.md` | The contract: what a case and a recipe may say. Read this first. |
| `cases/verifier/`, `cases/issuer/` | Every test case: its inputs as recipes, its steps, and the outcome the specification requires. The source of every scenario and fixture. |
| `builder/` | Turns recipes into bytes. It encodes and signs. It never decides whether a licence is valid. |
| `tools/` | `cases` (check the cases), `generate` (cases into folders), `packet` and `compare` (the second reader), `prove_stubs`, `coverage`. |
| `derivations/` | The second reader's answers as returned, the lead's rulings, the questions put to Andy, every case's verdict, and the stub proofs. |
| `stubs/` | Six trivial builds that prove each scenario can fail. |
| `keys/` | Test keys. Used nowhere else. |
| `COVERAGE.md` | Where each criterion is tested, or why not. Generated. |

There is no verifier and no issuer here, and there must never be one.

## To rebuild and re-prove everything

From the repo root:

    uv sync
    uv run pytest -q
    (cd authoring && uv run python -m tools.cases)            # every case is well formed
    (cd authoring && uv run python -m tools.compare)          # every case has a verdict
    (cd authoring && uv run python -m tools.generate)         # write verifier/ and issuer/
    (cd authoring && uv run python -m tools.generate --check) # they match a rebuild
    uv run airlock-harness validate verifier
    uv run airlock-harness validate issuer
    (cd authoring && uv run python -m tools.prove_stubs local)
    (cd authoring && uv run python -m tools.prove_stubs sandbox)   # needs OpenShell and the image
    (cd authoring && uv run python -m tools.coverage --check)

## To add or change a case

1. Write or change the file under `cases/`, by the rules of `RECIPES.md`. The expected outcome comes from `SPEC.md`, with the sections cited. Nobody works an outcome out by running code.
2. `tools.cases`, then `tools.generate --all --out <a folder outside the repo>` to see that it builds.
3. `tools.packet --side <side> --only <side>/<id> --to <a folder outside the workspace>` (one side per packet; the round number is computed and printed), `tools.cases --scan-packet` on the packet it wrote, read by the lead, and a second reader on a different model derives it from that round's folder alone. A `hand_derive` case then goes through the bytes pass, `tools.packet --side issuer --bytes`.
4. Copy the answers to `derivations/b/round-<n>.yaml`, unedited. `tools.compare`.
5. A difference is settled by one sentence of the specification, quoted in `derivations/rulings.yaml`, or it goes to Andy as a proposed clarification. It is never settled silently, and its scenario stays out until it is settled.
6. `tools.generate`, validate, both stub proofs, `tools.coverage`.

Never edit `verifier/scenarios`, `verifier/fixtures`, `issuer/scenarios`, `issuer/fixtures`, either `airlock.yaml`, or `COVERAGE.md` by hand.

## What is held back, and why

- A case whose verdict is `open` in `derivations/comparison.json`.
- A case with `needs: [refusal-code]`: it only means something once the harness can check one member of a JSON document (see the airlock findings in the planning repo).
- Everything about `licence-signd`: the harness cannot yet start a server.
```

- [ ] **Step 3: Write the findings for airlock, in the planning repo**

Create `<workspace>/docs/reviews/2026-12-06-piece5a-airlock-findings.md`. It is written in general terms: no case, no scenario id, no expected outcome, no fixture. Start from this table; add what Tasks 12 to 15 turned up, and strike any row that proved wrong.

```markdown
# Piece 5a: what the licence demo's hidden tests asked of airlock

Found while writing the hidden tests, before any product existed. Nothing in `airlock/` was changed. Each row is something the harness or the image cannot do today, what it cost, and the smallest change that would lift it.

| # | Finding | What it cost | Smallest change |
|---|---|---|---|
| F1 | A `json` match compares the whole document. A program whose output has one free-text member cannot have its other members checked | The reason code of every issuer refusal goes unchecked; three criteria are tested only as "refused or not", and one in part | A match that checks named members and ignores the rest |
| F2 | The harness runs a program to its end. It cannot start a server, send HTTP requests, or send several at once | Two criteria, and the service side of six more, are not tested | A harness extension, to be designed in the rest of piece 5 |
| F3 | A generator prints scenarios but cannot make fixture files, and fixtures are read before generators run | Bulk inputs (a spread of changed files, a corpus of junk) are built ahead of time and committed | Let a generator write files into a scratch fixtures folder |
| F4 | A step cannot expect that a file is absent | "Nothing was written" is shown only indirectly, by a later step | An `absent` match for `expect.files` |
| F5 | The sandbox image has Python but not the `cryptography` library, and a validator sandbox has no network | The signer twin cannot sign; it is handed signatures made ahead of time. A Python product that needs the library must carry it in its built folder, or the image must | Decide, with the product's build, where a product's runtime dependencies come from |
| F6 | `files` writes every file with one fixed mode | A file that cannot be read, and a folder that cannot be written, cannot be set up | A mode for a placed file |
| F7 | A `json` match ignores whitespace, so it cannot require "one line, then a newline" | The line ending of a result is not checked | A match that is `json` and `ends_with_newline`, or two matches on one output |
| F8 | A step's time limit covers starting the program as well as running it | A one-second requirement is tested with a two-second limit | Report a step's own run time, or allow a start-up allowance |
| F9 | A twin still running when its step reaches its time limit makes the result `error`, which stops a run as a fault in the tests | A slow twin is kept shorter than its step's limit so that a program that never gives up fails instead | Let a scenario say that an unfinished twin is the program's failure |
```

- [ ] **Step 4: Bring the roadmap up to date, in the planning repo**

In `docs/ROADMAP.md`, in the row for piece 5, change the Status cell from `Not started` to `5a (hidden tests for the verifier and the issuer) done 2026-12-NN; the rest not started`, with the day's date. Under "Open decisions", leave "Judge model family" as it is. Do not commit the planning repo: the lead does that with Andy.

- [ ] **Step 5: A whole-repo review by a fresh reviewer**

Give a fresh reviewer the design, this plan's Global Constraints, Rulings and Coverage, and the repo. Ask for a verdict on exactly these, with evidence for each:

1. Is there any code in the repo that decides whether a licence is valid or a request acceptable, outside the six stubs? (`grep -rnE "\.verify\(|InvalidSignature|Ed25519PublicKey" authoring/builder authoring/tools authoring/stubs issuer/twins` should print nothing; `signed_by` in `authoring/tests/test_recipe.py` is the one allowed use, and it reads no payload.)
2. Does any file under `verifier/`, `issuer/` or `judge/` hold a test key's secret, or a path into `authoring/`?
3. Is every scenario in the folders `agreed` or `corrected` in `comparison.json`, and does every `corrected` and `doubt-cleared` ruling quote a sentence that really settles it? The reviewer reads each such ruling against the spec.
4. Is Agent B's every answers file byte for byte what was committed in Task 12 or 13? `git log --format='%h %s' --diff-filter=MDR -- authoring/derivations/b/` must print nothing (no file was ever changed, removed or renamed), and `git log --format=%h --diff-filter=A --name-only -- authoring/derivations/b/` must list each file once.
5. Do the six stubs do exactly what "How the hidden tests are proven" says, and nothing else?
6. Does `git -C ../airlock status --short` print nothing, and are airlock's commit and the image's harness label the ones recorded in Task 15 (in its last run: after piece 4 merged, if Step 6 there applied)?

Fix what the reviewer finds, through the task that owns it.

- [ ] **Step 6: Clear away what was made outside the repo**

```bash
S=<scratchpad>
A=<workspace>/licence-holdouts-cases
ls "$S"
rm -rf "$S/5a-dry" "$S/5a-reader-b"
git -C "$A" status --short
git fetch "$A" track/cases
git merge-base --is-ancestor FETCH_HEAD main && echo "every commit of the clone is on main"
git worktree list
rm -rf "$A"
ls <workspace>
```

Expected: the first `ls` shows what is about to go; `git status` in the clone prints nothing (if it prints a case file, it was never committed: commit it there, then fetch and merge as in Task 12, Step 1, before going on); `every commit of the clone is on main` (if not, fetch and merge first); `git worktree list` shows only this repo's own checkout, since the clone is a separate repo; and the last listing no longer holds `licence-holdouts-cases`.

- [ ] **Step 7: The last checks, then commit**

```bash
uv run pytest -q
(cd authoring && uv run python -m tools.generate --check && uv run python -m tools.coverage --check)
uv run airlock-harness validate verifier && uv run airlock-harness validate issuer
git config user.email
git status --short
git add authoring/COVERAGE.md authoring/README.md
git commit -m "Coverage: every criterion has scenarios, a rubric, or a reason" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GMADDxtqBVyZ5i6ma6AztB"
git log --format='%ae' | sort -u
```

Expected: all pass, nothing skipped (the same count as at the end of Task 15); `the folders match a rebuild`; two lines starting `ok:`; the no-reply address; and after the commit, the last command prints only `2824846+floyda@users.noreply.github.com`.

- [ ] **Step 8: STOP. Report to Andy, and ask for the go-ahead to push**

Give him, in this order:

1. The five done-when items, each with its evidence (the table near the top of this plan, filled in with the real counts).
2. The counts: cases written, agreed, corrected, open; scenarios in each folder; cases held back for `needs: [refusal-code]`.
3. Every `b-misread` ruling: the case, the sentence quoted, one line on what B read instead. He should be able to disagree with any of them.
4. Every question still open with him, by its clarification file.
5. The airlock findings, F1 first: it decides how much AC-07, AC-18 and AC-24 are worth as gates today.
6. The rulings marked **owner** in this plan.
7. Whether the sandbox proof was run after piece 4 merged into airlock's `main`, or is still to be run again (Task 15, Step 6).

Then ask: may `main` of `licence-holdouts` be pushed to `floyda/licence-holdouts`? Wait for his answer.

- [ ] **Step 9: With his go-ahead, push, and check the repo is still private**

```bash
git push origin main
gh repo view floyda/licence-holdouts --json isPrivate --jq .isPrivate
git status -sb | head -1
```

Expected: `true`, and `## main...origin/main` with nothing ahead. Stop here. The rest of piece 5 (the service's tests, the judge stage, the Rust toolchain, the product repos and the tickets) is not this plan's.

---

## Self-review

**Spec coverage.** Each part of the design, and the task that builds it:

| The design | Task |
|---|---|
| Goal; done-when 1 to 5 | Tasks 3; 12 and 13; 14 and 15; 16; 1 (see "Done when") |
| Not in this piece: the service, the judge stage, broken builds from real code, a reference implementation, the rest of piece 5 | None built. Findings F1 and F2 record the service's wait; Task 9 fixes only the rubric files; Global Constraints forbid product code |
| The repo's layout | Task 1 and "File structure". One difference: `authoring/tools/` holds the scripts the design puts loosely in `authoring/` |
| Cases | Task 2 (format), Tasks 10 and 11 (content) |
| The builder, and the three things it is trusted for | Tasks 3 and 4; rebuild equality in Task 6 (`test_the_committed_folders_are_exactly_a_rebuild`) |
| Fixtures built ahead of time; the AC-02 spread; the AC-08 junk corpus | Task 6 (the generator writes them), Task 10 (the cases) |
| The signer twin, and each way it misbehaves | Task 5; R7 for how it signs |
| Stubs, and the script that fails a scenario no stub can fail | Task 7; run in Tasks 14 and 15 |
| Judge rubrics | Task 9 |
| How expected outcomes are agreed, steps 1 to 6 | Tasks 10 and 11 (1); Task 8 and Task 12 (2, 3); Task 8 and Task 13 (4, 5); `authoring/derivations/` (6) |
| Exact bytes: B derives header, payload and licence ID by hand for a handful | `hand_derive` in Task 2's contract; the bytes pass, a second packet after the first comparison (Task 8's `build_bytes` and `bytes_diffs`, Task 13 Step 2); Task 11 (at least six cases) |
| Coverage | "Coverage" above; Task 9 (the script); Task 16 (the page) |
| Who does what | "Who does what" above; D4 for the one change |
| Testing | Unit tests first in Tasks 1 to 9; Appendix A and RFC 8032 in Task 3; `validate` and both stub proofs in Tasks 14 and 15 |
| What this leaves open | Unchanged. Task 16's README says what is held back |

**Placeholders.** None. Every code step carries its code. The case files themselves are not in this plan, on purpose: they are Agent A's reading of the spec, and writing them here would make the plan's author a third reader that both agents could see. Tasks 10 and 11 give the format, a first case to write, the method, and the families each criterion must have.

**Names and types.** `RecipeError`, `Licence`, `issue`, `build`, `build_licence`, `to_bytes` and `_key` are defined in Tasks 3 and 4 and used under those names in Tasks 6 and 8. `load_all` returns cases keyed `"<side>/<id>"` everywhere: in `generate.chosen`, `packet.build`, `compare.compare_all`, `coverage.table` and `comparison.json`. A scenario's id is the case's `id` without the side. `case_hash` is the one hash, used by the packet, the answers, the rulings and the comparison. The stub names in `prove_stubs.STUBS` are the folder names under `authoring/stubs/` and the labels of the runs. `generate.expected_licence` is the one place an expected licence is made, for the scenarios and for the bytes pass. Test counts are not fixed in this plan after Task 2: Task 2's two review rounds added tests, so each task expects all to pass, its count being the previous task's plus its own new tests; two are skipped until the folders exist, and none after Task 15.

**Checked while planning.** The code in Tasks 1 to 9 was run as written, in a scratch folder against airlock's `main` (commit `809c9fa`): the suite passes with the counts above, Appendix A is reproduced byte for byte, the sample folders pass `airlock-harness validate`, and the host stub proof catches a scenario that cannot fail. `uv sync` with the two path dependencies left `airlock/` untouched. Not run: anything in a sandbox, the GitHub steps, and Tasks 10 to 16. **After the pre-flight scan** the code of Tasks 3, 4, 6, 8 and 9 was changed to fit Task 2 as reviewed and the rulings on the scan: `random` bytes, `hk-3`, `next_last_char`, files that stay for later steps, the key ID `key-id` printed, `expected_licence`, the whole of Task 8 (packets of one side, a recorded shuffle seed, computed round numbers, the bytes pass, a doubt closed by a recorded decision) and two coverage notes. That changed code has **not** been run; each implementer runs it test first, as the tasks say, and a test that fails for a reason the plan did not foresee goes back to the lead.

**Review Focus.** Six lines, each with a named test in the task that owns the code.

## Open questions for Andy

1. **Refusal codes (R1, D1, F1).** No scenario can check the code of an issuer refusal today. This plan checks "refused" and holds back the cases that turn only on the code. Is that enough for AC-07, AC-18 and AC-24 to be gate criteria when the issuer's tickets are written, or should those tickets wait for the harness to match named members?
2. **One second or two (R3).** AC-08's cases allow the verifier two seconds, to cover starting it in a sandbox. Is that acceptable, or should the limit be one and a slow start be airlock's problem to solve?
3. **The second reader's model (R5).** A is Fable 5 and B is Opus 5.5: different models, one family. Do you want a reader from another family for B? It is the same question as the judge's family, which the design leaves open.
4. **The two rubric readings (R6).** Does signing code in the issuer's tests fail AC-13? Does a verifier that checks through `joserfc` or `jwcrypto` meet AC-22?
5. **Entry points (R4).** `bin/licence-verify` and `bin/licence-issue` in the built folder: the product repos' builds will have to match.
6. **`cryptography` in a validator sandbox (F5).** Not needed by this piece, but the verifier's hidden tests cannot run against a real build until the library is in the image or in the built folder. Which, is for the rest of piece 5.
