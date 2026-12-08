# Piece 5b: what was changed in airlock for real projects

Written 8 December 2026, after the final review. Plan: `docs/plans/2026-12-07-piece5b-airlock-project-images-plan.md`. Design: `docs/specs/2026-12-07-piece5-licence-demo-design.md`. The working ledger, with every review file, is `.superpowers/sdd/2026-12-07-piece5b-airlock-project-images-plan/` in this repo's working folder (not committed).

## What was built

| Design item | Built | Where |
|---|---|---|
| 1. The project contract | One module renders the document for people and the worker's brief; `airlock init PROJECT_DIR --lanes LANE_FILE` writes the project skeleton and the lane file to separate places; a check keeps the contract, the templates and the prompts free of any language's name | `engine/src/airlock_engine/contract.py`, `docs/project-contract.md`, `tools/check_generic.py` |
| 2. Two images per lane | `images: {dev, run}`; a definition is a layer on the airlock base, built with no context from the base branch's text, named by content, and given its name only after the harness inside is checked; each stage of a run names the images again from the base commit | `images/src/airlock_sandbox/layers.py`, `engine/src/airlock_engine/lane_images.py`, `airlock images` |
| 3. Package hosts | `packages: [HOST]` opens hosts to the worker and build sandboxes for `GET` and `HEAD` on port 443; the test sandbox never has a network | `images/src/airlock_sandbox/policies.py` |
| 4. A lane with no worker | A joint lane: several repos built apart from their base branches, tested together in one sealed sandbox; a fixed three-stage run | `engine/src/airlock_engine/joint.py`, `stages/gather.py`, `assemble.py`, `verdict.py`, `launcher.validate_joint` |
| 5. Named members of a JSON document | The `json_has` match | `harness/src/airlock_harness/compare.py` |
| 6. The pull request | Names the specification the work was built against; a bold line for a changed image definition; the named lock file's change by lines; the worker's summary in a block quote | `engine/src/airlock_engine/stages/deliver.py` |
| 7. Waiting for review | The next ticket starts nothing while another ticket's pull request is open or cannot be asked about | `engine/src/airlock_engine/control.py`, `forge.py` |
| Added by Andy's decision after the final review | The spec is a folder on the host, never in the repo; its hash and commit are recorded on each run; `check` refuses a spec folder that holds or sits inside anything a worker may not see, and notes a lane file kept inside the repo it runs | `engine/src/airlock_engine/lanes.py`, `stages/implement.py`, `checks.py` |

Ten tasks, each implemented by one agent and reviewed by another; eight of the ten needed at least one fix round before approval. A final review of the whole branch on the most capable model, a fix pass, and two further rounds on what that pass itself introduced.

## Measured on the real gateway before the build (7 December, no model)

| Question | Answer |
|---|---|
| How is a host opened in a policy file? | `network_policies`, with `endpoints` and `binaries`; `openshell policy lint` checks the shape offline |
| Is a rule with no `binaries` open to every program? | No: to none |
| Does `binaries: [{path: "/**"}]` open it to every program? | Yes |
| Does `access: read-only` stop an upload? | No: a `POST` reached the host |
| What does? | `protocol: rest`, `enforcement: enforce`, rules for `GET` and `HEAD` only: a `POST` gets `403 policy_denied` from the proxy, and installs still work |
| Does OpenShell start from a local image layered on the base? | Yes: 36 s the first time, 2 s after |
| Do `ENV` lines in an image reach a command in the sandbox? | No: the path is the fixed default and other variables are absent |

## What the reviews caught, fixed before merge

- **Package hosts:** the host pattern accepted numeric spellings of an address (`0x7f.0x0.0x0.0x1`).
- **Image definitions:** a tab, a Docker parser directive, or an even number of trailing backslashes could hide a second `FROM` from the shape check; an image was given its name before its harness was checked; a failed check removed the image by id, which for a definition that adds nothing is the base image itself.
- **Using the images:** a resumed run used the image names recorded at its start; the GitHub read of a definition translated line endings, so `check` and the run could name different images for one file; no test showed the images come from the base branch and not the ticket's.
- **The pull request:** a path written `./images/...` in the lane file made a changed image definition go unflagged.
- **Waiting for review:** an answer from `gh` that could not be read was a traceback or was taken for "no pull request"; on a local repo the hold could never be lifted.
- **`airlock init`:** a half-written skeleton when a folder name was taken by a file; a lane name YAML reads as a number or a boolean; no `.gitignore`, so the run records, scorecards among them, could be committed and reach the next worker's clone.
- **The spec on the host** (the change added last): the folder could hold the run records, a credential file or part of the hidden tests, and be handed whole to a worker; and a path differing only in letter case got past the first fix on this file system.
- **Found only by the real runs:** a stand-in used by the real attack tests overrode the worker policy with the old signature.

## Decisions taken during the build

Each was the controller's, recorded in the ledger at the time, with what it costs if wrong. The final reviewer agreed with all but one (it would key the waiting rule on the repo and base branch, not the lane's name; not held to be worth changing now).

- **Build:** Tasks 1, 2 and 3 are dispatched side by side in three worktrees — they share no source file (1: harness; 2: engine/lanes.py; 3: images) and only docs/interfaces.md in different places — a wrong call costs one hand merge.
- **Build:** Task 2's fix round was re-checked by the controller, not by a dispatched re-review — the change is one lookahead and eight test cases, and a direct run of the pattern on 14 bad and 6 good hosts gave no wrong answer — a wrong call costs a missed regex edge that the final review can still catch
- **Build:** minors 5-7 of Task 4's review are fixed in the fix round rather than deferred — they are in the same few lines as the Important fixes and two of them decide whether a wrongly named image can be taken for a good one — costs one slightly larger fix diff
- **Build:** implement and validate work the lane's image names out again at each stage, from the run's own clone at prepare's base commit, rather than trusting what prepare recorded (review I1) — a resumed run must use the image that is right after a rebuild, and must never fall back to the airlock base when the lane names images; re-checking the recorded tag alone would leave a run that could never be resumed after a harness rebuild — costs one `git show` and one `docker image inspect` per role per stage
- **Build:** the stricter path rule (no `.` part, no empty part, no trailing slash) applies to the three new settings only, not to `spec` or `build.built_dir` — existing lane files must keep loading — costs two rules for paths in one file
- **Build:** `resume` is not held back by another ticket's open pull request — it carries on work already started on its own branch, and holding it would strand a run a person has chosen to continue — costs: a resumed ticket 2 can finish while ticket 1 is still in review, on the base it started from
- **Build:** a passed run on another lane of the same lane file holds nothing back — lanes are separate queues, even on one repo — costs: two lanes on one repo can produce pull requests that conflict; the reviewer sees that at merge
- **Build:** all five of Task 6's minors are fixed in the fix round — each is a line or two in files already open, and two of them make the worker's brief say only what is true — costs a larger fix diff for the re-review
- **Build:** five of Task 9's six minors are fixed in one small round rather than deferred — one is a crash path `airlock check` would accept (a joint stage named in a ticket lane's graph), one is a Review Focus item whose tests were incomplete (the second input failing; an unpack failure blamed on the right input) — costs one more suite run and one more real run
- **Build:** the stand-in's policy override was fixed by the controller directly, not through an implementer and reviewer — it is a three-line change to a test helper, shown right by five real tests passing — the final review still reads it
- **Build:** the kill test's one failure is taken as load on the machine, not a regression — it passed twice alone and nothing this piece changed is on its path — costs: if it is a real intermittent fault it will show again in the final runs, where it would be looked into
- **Final:** the grades stand as given: I1 (a local forge's hold can never be lifted) and I2 (init writes no .gitignore, so scorecards can be committed) are fixed in the fix pass; I3 (a pull request that changes the lane file or the tickets is not flagged) is Andy's decision between flagging and moving host files out of the repo, and is put to him.
- **Final:** minors 1, 2, 5, 6, 9, 10, 11 and the two newcomer lines (the template's header pointing at the docs; init's "next" line naming the base image) go into the one fix pass — each is a few lines, and several are sentences a person or a worker is told that are not quite true — costs a wider re-review
- **Final:** a second round of the fix pass, against the skill's one-pass rule — N1 is Important, it is in code this pass itself wrote, and it is the one place this branch moved a trust boundary; shipping it and noting it would be wrong — costs one more round of suites and a second scoped re-review
- **Final:** R1 is fixed before the merge although it is graded Minor — it is the same boundary as N1, the run-time fault has the same gap, and the fix is one helper that asks the file system — costs one more unit suite run; the real suites are run once, on its commit
- **Final:** R1: commit f7d41ff (lanes.inside asks the file system); engine → 1201 passed; harness images tools → 526 passed; six caseless cases failed first. R1's fix is not sent back for a third scoped re-review — it is one helper with tests that failed first on this machine, and the whole real suite is run on its commit — costs: a slip in the helper would be found only by a later review

## Evidence

All on the branch's last commit, `f7d41ff`, whose tree is exactly what was merged to `main` as `cee4bc1` (pushed 8 December 2026).

| Run | Result |
|---|---|
| `tools/check_generic.py` | clean |
| Default suite: harness, sandbox package, tools | 526 passed |
| Default suite: engine | 1,201 passed |
| Real-sandbox suite, alone on the machine, base image `sha256:5fb33552…` built from the branch | 69 passed, 3 skipped (the Linux-only broker tests), 28 minutes; no sandbox and no layer image left |
| Meter suite, with the installed meter | 13 passed, 14 minutes; no sandbox left |
| One real toy run (7 December, with Andy's go-ahead): T-001 on the subscription, `cap: meter`, one package host on the lane | Passed in 60 s, one iteration, 6 of 6 met, $0.07 by the ledger and by the meter. It shows the model's provider, the meter and a package rule on one worker sandbox together. Its pull request (floyda/airlock-toy#9) was closed and its branch deleted |

The toy run was made before the fix pass. Nothing in the fix pass changes how a worker sandbox's policy is built for a lane with a credential, the meter and package hosts; the real-sandbox and meter suites above cover the rest.

After the merge `airlock meter status` says the meter's code has changed since it started. That is the file times, which the merge moved: the meter imports only its own modules and the price table, and the branch changed neither. Installing the meter again would clear the line; it restarts a login service, so it is Andy's call.

## Deferred, knowingly

Thirty minor findings, none judged to affect the boundary. By task:

- **Task 1:** the "must not match" json_has assertions are bare truthiness checks, not the exact reason
- **Task 1:** no json_has test for a named number against true in the output
- **Task 1:** an empty nested object in a json_has match means "must be an object"; the docs line does not say so
- **Task 3:** worker(packages=..., extra=...) would write two network_policies keys if a test's extra declares one; no caller does
- **Task 3:** the real-sandbox PUT assertion checks 403 only, not the proxy's policy_denied body
- **Task 3:** package_rule given a bare string writes one rule per character; callers pass lists
- **Task 2:** the comment above HOST is one long line
- **Task 4:** `COPY --chown=1 --from=x` is refused because --from= must be the first flag; strict, not unsafe
- **Task 4:** `docker build` has no time limit
- **Task 4:** a narrow window between _discard's name check and its removal when two builds of the same cached definition run at once; costs one rebuild; wants a docstring note
- **Task 4:** an interrupt between a finished build and reading its id leaves one unnamed image
- **Task 5:** `check` and `run` ask every lane's forge about its images, so one lane's unreachable forge blocks another lane in the same file
- **Task 5:** a 404 for a repository the login cannot see reads as "not on the base branch"
- **Task 5:** a resume after the base branch has moved and a definition changed faults with "run `airlock images`", which builds the tip's definition and cannot help; the message should add "if the base branch has moved on, start a new run"
- **Task 5:** gitio.show with a trailing-slash path returns git's folder listing; harmless today because the layer checks refuse that text
- **Task 8:** `_awaiting_review` reads every run's whole event history on every start; fine until a ledger is large
- **Task 7:** a lock file replaced by a link, a submodule or a folder is reported as "was deleted"; the change is still flagged, the word is wrong
- **Task 7:** the --literal-pathspecs line in gitio.line_counts is longer than its neighbours
- **Task 7:** a mode-only change to the lock file reads "0 lines added, 0 removed"
- **Task 8:** when one pull request is open and a later run cannot be asked about, only the "could not be asked" line is reported; the open one found first is dropped (return [*found, message])
- **Task 6:** `airlock init` prints a traceback (and writes nothing) when a folder above the target is a file
- **Task 6:** tickets.entry_points still accepts `./.` and `a/./b`
- **Task 6:** `airlock check` says an entry point "is not a plain name and path" when the manifest itself cannot be read, beside the real problem
- **Task 9:** a joint lane with a stray key skips the rest of its checks, so its other faults show only on the next `airlock check`
- **Final:** 3 (every joint input with images needs its run image built though only run_on's is used: said in the docs in the fix pass, not changed)
- **Final:** 4 is fixed as a docs line only (a joint lane's test_minutes is also each build's limit)
- **Final:** 7 (a fork's branch of the same name can hold a lane on a public repository; a nuisance, no bypass; the demo's repos are private)
- **Final:** 8 (one gh call per passed run of the lane on every start)
- **Final:** 12 (`airlock check` does not check the contract's other items, the spec folder and the lock file on the base branch; the design line is brought into line instead)
- **Final:** a newcomer's first `check` says the image definition "is not on the base branch" while the repo is still OWNER/REPO

## Not proven

- A query string to a package host can carry text out of a worker or build sandbox. Accepted: those sandboxes hold the repository and the spec, never the hidden tests or a credential.
- The shape check on an image definition follows BuildKit's rule for continued lines as the reviewer read it; it was not tried against a real `docker build` with a hostile definition. Here-documents are refused outright.
- The harness check on a built image asks the Python inside the image. It guards against an accident in merged content, not against a definition written to deceive it.
- A joint lane whose inputs sit on different kinds of forge is refused at load; nothing was tried with two GitHub accounts.
- One real test (`test_kill_takes_the_sandbox_away_under_a_running_command`) failed once in a full run while two review agents were also working, and passed every time since.
- Whether a fork's branch of the same name can hold a lane on a public repository (the demo's repos are private).

## For the demo run (piece 5c)

- The lane file, the tickets and the run records live in this repo's `factory/` folder; the spec is the `licence-spec` checkout; the product repos hold the product and two image definitions.
- A tool in an image must be on the default path and need no environment variable: this decides how the Rust toolchain is installed.
- Rebuilding the base image means building every lane's images again (`airlock images`).
- The verifier lane's `lock` is set after its first ticket is merged, when the worker has chosen how it packages.
