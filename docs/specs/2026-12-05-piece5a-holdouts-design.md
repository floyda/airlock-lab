# Piece 5a design: the hidden tests for the licence demo

Status: approved by Andy, 6 December 2026. He also gave the go-ahead to create the private `licence-holdouts` repo under `floyda` when the build starts.
Part of `docs/ROADMAP.md`, piece 5. This is the part of piece 5 that does not depend on piece 4, so it is designed and built beside it. It touches nothing in `airlock/`.

## Goal

Create `licence-holdouts`: the hidden tests that will grade the demo's verifier and issuer against `licence-spec/ACS.md`. Prove the tests are sound **before any worker has built anything**, without writing the product to do it.

Two ideas carry the design:

- **A scenario is data, not code.** "This file, with this clock and this device, is rejected as `EXPIRED`" is read off the spec. No verifier has to exist to write it down.
- **Two readers must agree.** Every expected outcome is derived twice, by two agents who cannot see each other's answer. Where they differ and the spec cannot settle it, the spec is at fault and Andy decides.

**Done when:**

1. The licence builder reproduces the worked example in `SPEC.md`, Appendix A, byte for byte.
2. Every scenario's expected outcome is agreed by two blind derivations, or settled by a spec clarification Andy approved. The open disagreements, if any, are listed and their scenarios are out of the gate.
3. Both hidden-tests folders pass `airlock-harness validate`, and every scenario fails against at least one trivial stub build, run in a validator sandbox on today's image.
4. Every criterion in `ACS.md` is mapped to scenarios, to the judge, to "later, with the service", or to "not testable yet", with a reason.
5. `licence-holdouts` is a private repo under `floyda`, with `user.email` set to the no-reply address.

## Not in this piece

- **The service, `licence-signd`.** The harness can only run a program to completion. It cannot start a server, send HTTP requests, or send several at once. The service's tests wait for a harness extension, designed in the rest of piece 5 and recorded as a finding the demo forced on airlock.
- **The judge stage.** Airlock machinery, not built yet. This piece fixes only the rubric files it will read. The judge's model family stays an open decision.
- **Broken builds made from real code.** They are made after a worker's build first passes, from that build.
- **A reference implementation.** Deliberately none. See "Decisions".
- **The Rust toolchain in the image, the ratchet, the product repos, the tickets.** The rest of piece 5.

## Decisions made while designing

| Decision | Why |
|---|---|
| No hidden reference implementation. | It would be the product written once already, by the same model family that will write it again as a worker. That undercuts the demo's claim, and agreement between the two would hide a shared misreading. |
| The only code that overlaps the product is a **licence builder**. | A verifier cannot be tested without licence files, and the exact-bytes criteria need expected bytes. There is no way round it; it is kept to encoding and signing. |
| Expected outcomes are derived twice, blind, on different models. | The checker has to be checked by something other than the thing it checks. |
| A disagreement the spec cannot settle goes to Andy as a proposed clarification. | The spec is what every worker reads; fixing it there fixes it for all of them. |
| Trivial stubs prove each scenario can fail. | Catches a scenario that would pass anything, at almost no cost and with no real logic written. |
| "Contains no signing code" and "no hand-written cryptography" go to the judge. | They are about what the source contains, which a black-box test cannot see. |
| Two hidden-tests folders, `verifier/` and `issuer/`. | A lane points at one folder, and each product has its own lane. |
| No device twin. | The verifier has nothing outside itself to fake. The device is its arguments and files: fixtures. |

## The repo

```
licence-holdouts/
  verifier/            a hidden-tests folder (airlock's format)
    airlock.yaml
    scenarios/
    fixtures/          licence files, key sets, state files
  issuer/              a hidden-tests folder
    airlock.yaml
    scenarios/
    fixtures/          request files, expected licence files
    twins/signer       the signer twin
  judge/               one rubric file per judged criterion
  authoring/           never uploaded to any sandbox
    builder/           the licence builder
    cases/             every test case as a recipe: the source of scenarios and fixtures
    derivations/       both agents' expected outcomes and the comparison
    stubs/             the trivial builds
    keys/              test key pairs
    README.md          how to rebuild and re-prove everything
```

Only `verifier/` or `issuer/` is ever handed to a validator sandbox, by the lane's `holdouts` setting. Nothing in this repo is ever copied into a worker sandbox, a ticket, a prompt or the spec repo. The keys are test keys, made for this repo and used nowhere else.

## The parts

### Cases

A case is one YAML file in `authoring/cases/`: an id, the criteria it tests, the spec sections it rests on, a recipe for each input, the steps to run, and the expected outcome of each step. Scenarios and fixtures are generated from cases; nobody edits those by hand.

A recipe says how to make an input from a base, for example: "the standard valid licence; then replace the payload's `exp` with 1700000000 and re-sign", or "the standard valid licence; then flip bit 3 of byte 40, without re-signing".

### The builder

A small Python tool, `authoring/builder/`, that turns recipes into bytes: canonical JSON as section 3.7, base64url as section 3.2, the licence ID as section 3.5, Ed25519 through the `cryptography` library. It can also build things that are deliberately wrong (padding, duplicate members, unsorted entitlements, a signature by an untrusted key).

It is trusted only after:

- it reproduces Appendix A byte for byte;
- its Ed25519 output matches the test vectors of RFC 8032;
- running it twice gives identical fixtures, and a check in the repo's tests fails if the committed fixtures differ from a rebuild.

It has no verifier logic: it never decides whether a licence is valid.

### Fixtures

The harness reads every fixture before any scenario runs, and a generator can print scenarios but not files. So every input file is built ahead of time and committed, including:

- for AC-02, a spread of tampered copies of one valid licence: each kind of change (flip, insert, delete) at positions across all three parts;
- for AC-08, a junk corpus: empty, one byte, random bytes, almost-valid shapes, and files well over the size limit.

That a generator cannot emit files is noted as a possible airlock finding; this piece works within it.

### The signer twin

`issuer/twins/signer` implements section 4's two calls with a test key. Settings in `twin_env` make it misbehave, one behaviour per scenario: exit non-zero, hang, print more than 256 bytes, return a key ID that breaks the value rules, change key between `key-id` and `sign`, return a signature of the wrong length, or return a **recognisable fixed signature**. The last is the behaviour test for AC-13: the issuer's output must carry exactly the bytes the signer returned, and `twin_calls` must show `key-id` once and `sign <kid>` once with exactly the signing input on stdin.

### Stubs

Built folders with the entry point the manifest names, and no real logic:

| For | Stubs |
|---|---|
| Verifier | accepts everything; rejects everything as `MALFORMED`; always a usage error |
| Issuer | prints nothing and exits 0; always refuses with `MALFORMED_REQUEST`; prints one fixed licence |

`authoring/` holds a script that runs the harness against each stub and fails if any scenario passes against all of them.

### Judge rubrics

`judge/AC-13.yaml` and `judge/AC-22.yaml`: the criterion id, the question, what counts as evidence for yes and for no, and which files of the product the judge should be shown. The judge stage decides how it uses them; the format is fixed here so that stage has something to read. A rubric never crosses to a worker.

## How expected outcomes are agreed

1. **Agent A** writes the cases, with expected outcomes, citing the spec section for each.
2. A script writes **B's packet**: the same cases with every expected outcome removed.
3. **Agent B**, on a different model from A, derives each outcome from the spec and the packet alone. It is told nothing about what A expected.
4. A script compares, field by field: exit status, and for the verifier `valid`, `reason`, `lid`, `active` and the resulting state file; for the issuer the refusal code or the output bytes, and the signer calls.
5. Each mismatch is read against the spec by the lead:
   - one agent misread: the case is corrected, and the correction and its spec citation are recorded;
   - the spec reads both ways: it goes to Andy as a proposed clarification, with both readings, the spec text and a suggested wording. The scenario is left out of the folder until he chooses. An approved clarification is a small change in `licence-spec`, and both agents re-derive the affected cases.
6. `authoring/derivations/` keeps both agents' answers and every comparison, so the agreement can be re-checked.

Neither agent ever works as a demo worker, and neither sees the other's reasoning before the comparison.

For the exact-bytes criteria the "expected outcome" is the builder's output. Agent B's part there is to derive, by hand from the spec, the header, payload and licence ID of a handful of cases, which the comparison checks against the builder's.

## Coverage

| Where | Criteria |
|---|---|
| Verifier scenarios | AC-01, 02, 03, 04, 05, 06, 08, 10, 12, 14, 15, 17, 21, 23, 25 |
| Issuer scenarios | AC-07, 11, 12, 13 (behaviour), 16, 18, 24 |
| Judge rubric | AC-13 (no private key, no signing code), AC-22 (vetted cryptography) |
| Later, with the service | AC-19, AC-20, and the service side of AC-07, 11, 12, 13, 18, 24 |
| Not testable yet | AC-09 (earlier versions: only version 1 exists). AC-15's "reads no more than 65537 bytes": the size limit is tested, the read count cannot be observed from outside. |

Each manifest lists only the criteria its folder has scenarios for. Which criteria a ticket gates on is decided with the tickets, in the rest of piece 5.

## Who does what

| Part | Who |
|---|---|
| Repo, builder, signer twin, stubs, generation and proof scripts | One agent, test first |
| Cases with expected outcomes | Agent A |
| Blind derivation | Agent B, a different model |
| Comparison, corrections, proposed clarifications | Lead |
| Clarifications | Andy |

Agent A and Agent B work at the same time as the builder is written; all three work only in `licence-holdouts`, away from piece 4's worktrees. No agent on this piece reads worker output, and no worker ever sees this repo.

## Testing

- The builder and the scripts have unit tests, written first.
- Appendix A and RFC 8032 vectors check the builder against sources outside this project.
- `airlock-harness validate` on each folder; the stub proof in a validator sandbox; the piece 2 escape tests are not affected.

## What this leaves open

Until a worker's build first passes, a failing scenario may be a wrong test or a wrong build. Two agreeing derivations and the stub proof make a wrong test less likely, not impossible. When it happens it is triaged by hand; the engine already has a fault for a faulty hidden test (`holdouts_faulty`).
