# Hand run: one toy ticket, end to end

4 December 2026. A spike before piece 3's design: run one toy ticket by hand through a real worker, the validator, a hand-made verdict, a repair round and a pull request, to learn what the engine must automate. Everything scripted for it was throwaway and lives outside the repos.

**Answer:** the loop works with the two commands piece 2 built, and nothing in them has to change for a first engine. The engine's own work is the glue listed below. Three decisions came out of it: the host should push, not the worker; the account's GitHub plan cannot protect `main`; and a sandbox can die mid-run, so the engine must retry.

## What was run

| Step | Result | Time | Cost |
|---|---|---|---|
| Worker builds ticket T-001 from an empty skeleton | Committed `9016b75`; 9 turns | 276 s (62 s of it Claude Code) | $0.10 |
| Validator on `9016b75` | All six criteria met, 61 hidden tests pass | 25 s | none |
| Validator on a commit seeded with three faults | AC-02, AC-03 and AC-06 not met | about 25 s | none |
| Repair worker, told only which criteria were met and not met | Fixed all three; 5 turns | 27 s | $0.06 |
| Validator on the repaired commit | All six met | about 25 s | none |
| Host pushes the branch and opens a pull request | `floyda/airlock-toy` pull request 1 | seconds | none |

Both workers ran on Claude Sonnet 5.5, Claude Code's default with the subscription token. The 214 seconds of the first run not spent in Claude Code are unexplained; the repair run had 7 seconds of overhead.

The toy repo is `floyda/airlock-toy`, private. It holds the spec, a build script and a placeholder program. The ticket named the six criteria as its gate.

## What the engine has to do

Each of these was done by hand or with a few lines of shell:

1. Read a ticket: its text and the criteria in its gate.
2. Make a working copy on a new branch, with no remote and a commit identity set.
3. Build the worker's prompt from a template and the ticket; on a repair, add the verdict list.
4. Run `airlock-sandbox worker`. Afterwards check three things the exit status does not tell: that `repo/` came back, that the branch has a new commit, and that the work tree is clean.
5. Fetch the worker's branch into a clean clone on the host and note the commit.
6. Export exactly that commit to a folder (`git archive`) and run `airlock-sandbox validate` on it.
7. Cut the scorecard down to one line per gate criterion: the id and "met" or "not met".
8. Decide: all met, so push and open the pull request; otherwise repair, until the attempts or the money run out.
9. Record every step.

The build command and the built folder (`sh build.sh`, `out`) and the hidden-tests folder belong to the project, not the ticket. They want a place in the lane configuration.

## What the ledger needs

From what had to be looked up by hand afterwards: ticket id, attempt number, the prompt sent (or its hash), worker exit status, turns, seconds, cost and model from Claude Code's JSON, the commit before and after, whether the repo came back, the validator's exit status, the scorecard's path and its `holdouts_hash`, the verdicts sent to the worker, and the branch and pull request.

## Who pushes

Both ways were tried and both work.

| | Host pushes | Worker pushes |
|---|---|---|
| How | The host fetches the worker's commit from the copied-out repo and pushes it | The worker runs `git push` over SSH with a write deploy key for the one repo |
| Credential in the sandbox | None | The deploy key's private half |
| Image | Unchanged | Needs an SSH client added |
| Worker network | Unchanged: the model API only | One more rule: `/usr/bin/ssh` to `github.com:22` |
| Checked | Pushed `ticket/T-001`, opened the pull request | Pushed `ticket/T-001-b` from a sandbox; the same key was refused on another `floyda` repo |

**Recommendation: the host pushes.** A deploy key with write access can push to any branch, and on this account nothing can stop it pushing to `main` (see the next section). With the host pushing, the worker sandbox holds no GitHub credential and has no route to GitHub, and the host pushes only a commit that passed the gate. This departs from the original brief, which had the worker push.

Other things learnt on the way:

- git over HTTPS works from a sandbox through the proxy when the rule names `/usr/lib/git-core/git-remote-http`. `curl` to the same host is refused, and git to another host is refused.
- SSH passes the proxy. A probe that waited for the server to speak first timed out; a client that sends its banner first, as real SSH does, gets through.
- Deploy keys are SSH only. An HTTPS push would need a token limited to one repo, which was not tried.

## GitHub plan

The account is on the free plan. Creating a ruleset on the private toy repo is refused: "Upgrade to GitHub Pro or make this repository public to enable this feature." So `main` cannot be protected on a private repo today. With the host as the only pusher this matters less: the engine simply never pushes to `main`. A ruleset is still the right backstop if the plan changes.

## The sandbox that died

The first worker run failed after 56 seconds: the sandbox went into an error state while the worker was running, and the launcher reported `sandbox ... is not ready (phase: Error)`. Run again, alone, the same command worked. I had been starting and deleting other sandboxes at the time, but a later test doing exactly that next to an idle sandbox did not disturb it, so the cause is not known.

Two things follow for the engine:

- A sandbox error is not a worker failure. It should be retried, and counted separately from repair attempts.
- When this happens the launcher keeps nothing, by design, so there was no output to diagnose from. Piece 3 should decide whether the launcher keeps the output it already holds when the repo cannot be copied out.

## The repair round

The worker fixed three faults given only this:

```
- AC-01: met
- AC-02: not met
- AC-03: not met
- AC-04: met
- AC-05: met
- AC-06: not met
```

It ran in a fresh sandbox with no memory of the first attempt; the repo's history was all it had, and that was enough.

This was an easy test and should not be over-read:

- The faults were simple and sat in a 97-line program.
- My commit message for the seeded commit said it held three faults, and the worker could read it. The verdict list named three criteria anyway.
- A real repair round, where the worker's own misreading of the spec is the fault, has not been seen: the honest first attempt passed everything.

That last point matters for the plan. A toy ticket this small will usually pass first time, so the repair loop cannot be tested by hoping a real worker fails. The engine's tests need a scripted stand-in for the worker that fails on purpose.

## Smaller findings

- The worker's closing summary listed two places where it found the spec unclear. That is the signal the brief wants routed to Andy as a possible spec bug; the engine should keep the summary.
- Neither worker added test files, though the prompt invited it. Both tested by hand.
- The first worker reported that killing a process group was denied in its sandbox. If the validator sandbox behaves differently, a build can pass a worker's own check and fail the hidden tests, or the reverse. Worth one check in piece 3.
- My hand filter turned every result other than `met` into "not met". The harness also gives `error` and `not_tested`, which are faults in the tests, not in the build. The engine should stop and tell the operator on those, not send the worker to repair.
- The host ran git against a repo a worker had written to. I fetched from it into a clean clone and never ran `git push` inside it, so its hooks and settings were not used. A hostile `.git` is already on the piece 4 list.
- Sandbox start, copy in and copy out cost about 7 seconds a run when all is well; validation about 25 seconds.

## What is left behind

- `floyda/airlock-toy`, private, with branches `main`, `ticket/T-001` and `ticket/T-001-b`, and pull request 1 (open, not for merging).
- Nothing else: the deploy key, its private half, the SSH image and every sandbox were deleted.
