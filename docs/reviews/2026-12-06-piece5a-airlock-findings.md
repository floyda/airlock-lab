# Piece 5a: what the licence demo's hidden tests asked of airlock

Found while writing the hidden tests, before any product existed. Nothing in `airlock/` was changed. The hidden tests are private, so this page is in general terms: it names no case, no scenario, no fixture and no expected outcome. Each entry says what the tests needed, what the harness or the image can or cannot do today, the smallest change that would lift it, and what is held back meanwhile.

Entries 1 to 9 are about airlock. Entries 10 and 11 are about how the work was done, and are for whoever runs the next piece like this.

## 1. Matching a JSON document whole

**Needed.** To check one named member of a program's JSON output (for example the code of a refusal) while leaving another member, a free-text message, unchecked.
**Today.** A `json` match is equal as JSON for the whole document. Member order and whitespace are ignored, but every member must be given.
**Smallest change.** A match that checks the named members and ignores the rest.
**Held back meanwhile.** The code of every issuer refusal goes unchecked: a refusal is checked only as a refusal. The cases that turn only on which code a request gets are agreed by two readers but are not generated: 16 of them. Three criteria are tested only as "refused or not", and one in part. How much those criteria are worth as gates today is a question for the owner.

**Closed, 8 December.** Piece 5b added `json_has`, a match on named members. Every issuer refusal is now checked on its code (73 scenarios), and the 16 cases that turn only on the code are generated. One gap remains, and it is a follow-up for airlock: the shape of a refusal's output (one line, a `message` member, no members beyond those the specification gives) cannot be stated, because `json_has` ignores every member it is not given.

## 2. Servers

**Needed.** To test the service, `licence-signd`: start a long-lived program, wait until it is ready, send it HTTP requests (some of them at once), and stop it.
**Today.** The harness runs a program to its end and checks its exit status, its output and its files. It cannot start a server, reach one, or send several requests at the same time.
**Smallest change.** A harness extension, to be designed in the rest of piece 5: a step that starts a program and leaves it running, a request step with a status, headers and body to match, and a way to send several requests together.
**Held back meanwhile.** Two criteria wholly, and the service side of six more. Nothing in the hidden tests mentions the service.

## 3. A verifier under test cannot run in a validator sandbox yet

**Needed.** The verifier is a Python program that checks a signature, so a build of it needs the `cryptography` library at run time.
**Today.** The validator image has no `cryptography`, and a validator sandbox has no network to fetch it.
**Smallest change.** Decide where a product's run-time dependencies come from: into the image, or into the built folder by the product's own build.
**Held back meanwhile.** The hidden tests were proved with stubs, which need no library. A real verifier cannot be run against them in a sandbox until this is decided. The signer stand-in, which signs for the issuer's tests, has the same problem and does it differently: it holds no key and replays signatures that were made on the host, ahead of time, for the exact signing inputs the cases call for; for any other input it prints a fixed wrong signature.

## 4. A twin still running when its step ends is an error

**Needed.** A slow signer stand-in, to test that the issuer waits a fair time for it and gives up on a hung one.
**Today.** A twin still running when its step reaches its time limit makes the step's result `error`, which the harness treats as a fault in the hidden tests, not a failure of the program.
**Smallest change.** Let a scenario say that an unfinished twin is the program's failure.
**Held back meanwhile.** A stand-in's sleeps are kept to a total that fits inside the step's limit, so that a program that never gives up fails and does not turn the result into an error.

## 5. The time limit covers starting the program

**Needed.** A requirement of "within one second" for the verifier.
**Today.** A step's time limit covers starting the program in a sandbox as well as running it,.
**Smallest change.** Report a step's own run time, or allow a start-up allowance.
**Held back meanwhile.** Such a requirement is tested with a 2-second limit. A program that takes between one and two seconds passes.

## 6. File permissions

**Needed.** A file the program cannot read, and a folder it cannot write to, to test that usage errors come before any work.
**Today.** A file a scenario places has one fixed mode, and there is no way to set another.
**Smallest change.** A mode for a placed file.
**Held back meanwhile.** A missing file and a folder stand in for an unreadable file; a state path that can never be written stands in for one that cannot be saved. They are not the same fault, so a program that treats them differently is not fully tested.

## 7. A step cannot expect that a file is absent

**Needed.** To show that nothing was written.
**Today.** The expected files of a step are matched by content; absence cannot be said.
**Smallest change.** An `absent` match for `expect.files`.
**Held back meanwhile.** "Nothing was written" is shown only indirectly, by a later step whose result would differ if something had been.

## 8. Generators and fixtures

**Needed.** Bulk inputs: a large spread of changed files, a corpus of junk.
**Today.** A generator prints scenarios but cannot make fixture files, and fixtures are read before generators run.
**Smallest change.** Let a generator write files into a scratch fixtures folder.
**Held back meanwhile.** The bulk inputs are built ahead of time by the authoring tools and committed as fixtures. The folders are checked against a rebuild so that they cannot drift.

## 9. A criterion judged by reading source needs a judge stage

**Needed.** Two criteria are about what the source contains, not what the program does. A black-box test cannot see them.
**Today.** Rubrics are written, one per criterion, with verdicts `met` and `not_met`. There is no judge stage that reads a product's source and applies them, and the model family for the judge is not chosen.
**Smallest change.** The judge stage, as designed for the rest of piece 5.
**Held back meanwhile.** Those two criteria are not gated. The rubrics still need the owner's reading on two borderline questions, put to the owner with the plan.

### What a worker is told

A scenario id and a fixture name appear in a scorecard. They must never cross to a worker, because a name can describe what is being tested and a worker could use it to aim. Today the engine sends a worker only per-criterion verdicts, by criterion id. The hidden tests rely on that: they name scenarios and fixtures freely and are checked for it. Any future change that sends a worker more of a scorecard (a scenario's name, its input, a diff, a log line) breaks that reliance and needs the hidden tests renamed first.

**Closed, 8 December.** Piece 5b decided it: a product's run-time dependencies go into the built folder by the product's own build, which may download from the lane's package hosts; the test sandbox still has no network. The first real verifier run (V-001-1, 8 December) was built and scored this way in a sandbox, against all 185 scenarios.

## What was proved, and what is owed

The hidden tests were proved against six stub builds (three per side) so that every scenario can be seen to fail. The sandbox proof was run with airlock `main`'s launcher against an image that already holds the harness of the coming release, not of `main`. It is owed again, against that release's own launcher and image, after the release merges. Until then the sandbox proof shows that the scenarios work in a validator sandbox, but not that they work with `main` as it will stand.

**Paid, 8 December.** The sandbox proof was run again on airlock `main` at `cee4bc1`, with its own launcher and image: 496 scenarios (verifier 185, issuer 105, and a system suite of 206 added since), 0 problems.

## About the process

### 10. A session's shared scratch folder is not a safe home for a blind reader

The plan put the second reader's folder in the session's scratch folder. That folder is shared by every agent in the session and held the first reader's helper files, with expected outcomes in them. The second reader would have had them beside it. It was moved to a fresh folder outside the workspace and outside any shared scratch, one for each round, with nothing but the packet, the specification and the contract. A reader that must not see something needs a folder that nothing else is ever put in.

### 11. A tool that saves long output creates a path outside the reader's folder

When a reader's tool output is too long to show, the tool saves a copy elsewhere and gives the reader a path to it. That is a path outside the reader's folder. Here it was harmless: it held only the reader's own output (copies of the specification and the contract it had been given). The risk is real wherever the output might include something the reader should not have; the check to make is whether a saved copy holds more than the reader's own output.
