# Hand run: one toy ticket, end to end

4 December 2026. A spike before piece 3's design: run one toy ticket by hand through a real worker, the validator, a hand-made verdict, a repair round and a pull request, to learn what the engine must automate. Everything scripted for it was throwaway and lives outside the repos.

**Answer:** the loop works with the two commands piece 2 built, and nothing in them has to change for a first engine. The engine's own work is the glue listed below. Three decisions came out of it: the host should push, not the worker; the account's GitHub plan cannot protect `main`; and a worker can end its own sandbox by accident, which the launcher must report and recover from.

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

The first worker run failed after 56 seconds. The launcher reported `sandbox ... is not ready (phase: Error)` when it tried to copy the repo out, and kept nothing. Run again, the same command worked.

**Most likely cause: the worker killed the sandbox's keep-alive process.** Every sandbox is started with `sleep infinity` as its main process, running as the same user as the worker. The toy spec has a 5-second timeout, so a worker testing it starts `sleep` commands of its own. Running `pkill -x sleep` inside a test sandbox reproduced the failure exactly: the same error text, and OpenShell reports `phase: Error`, `exit_code: 143`, and the condition `MainProcessFailed: Canonical main process exited with status 143`.

This cannot be proved for the run that failed, because its output and its sandbox were both gone before anyone looked. What the gateway log does show fits: the worker's command ran for 52 seconds and returned normally, and the very next command was refused. It also rules out my first guess; the log shows no fault from the other sandboxes I was starting at the time.

How it was tracked down, for next time:

- `openshell sandbox get NAME -o json` gives `phase`, `exit_code` and a list of conditions with a reason and message. This is where the cause is stated. It is gone once the sandbox is deleted.
- `openshell logs NAME` gives the sandbox's own log; its last line was `Canonical process exited`.
- The gateway log is `/opt/homebrew/var/log/openshell/openshell-gateway.out.log`. It records every command sent to a sandbox with a timestamp, but not why a sandbox failed.
- Each live sandbox has a folder under `~/.local/state/openshell/vm-driver/sandboxes/<id>/` with a console log and a supervisor log. Deleted with the sandbox.

What the launcher should do about it, for piece 3's design:

- **Say why.** When a sandbox command is refused, read the sandbox's phase, exit code and conditions before deleting it, and put them in the error. Today the launcher deletes first and the reason is lost.
- **Keep the output.** The worker's output was already in the launcher's hands when the copy-out failed, and was thrown away.
- **Recover the work.** `openshell sandbox stop` then `start` brought the test sandbox back to Ready. The help text says stop preserves the workspace; whether the repo is really still there was not checked. If it is, the launcher can restart and copy the repo out, and no work is lost.
- **Make the accident less likely.** A keep-alive that is not called `sleep` would not be caught by a worker tidying up its own `sleep` commands. It cannot be made safe against a worker that means to kill it, since both run as the same user.
- **Count it correctly.** The engine should record this as "the worker ended its own sandbox", distinct from a failed gate and from a fault in OpenShell.

Other facts found on the way:

- A sandbox has 2 CPUs and 2 GB of memory with no swap. `/tmp` is held in memory (995 MB), and the worker's home folder is under `/tmp`. `sandbox create` takes `--cpu` and `--memory`.
- A process that used up all the memory was killed and the sandbox carried on, so running out of memory in one process does not by itself produce this failure.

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

## Resuming a worker's conversation

Checked after the hand run, because keeping a worker alive across repair rounds is now wanted. Three headless runs in one worker sandbox:

| Run | Command | Reply |
|---|---|---|
| 1 | `claude -p "<a code word>"` | noted |
| 2 | `claude -p --resume <session id from run 1> "what was the code word?"` | the code word |
| 3 | `claude -p "what was the code word?"` with no resume | none |

So `--resume` works in the sandbox through the provider, and a run without it starts with no memory. The session id is in the JSON of the first run. The conversation is a file under the worker's home folder, `/tmp/home/.claude/projects/`, which is held in memory and lasts only as long as the sandbox.

### What Claude Code reports for a resumed run

A second check chained three runs on one session and printed the figures from each run's JSON:

| Run | `total_cost_usd` | `usage` cache read / write | `modelUsage` cache read |
|---|---|---|---|
| 1 | $0.0017 | 16,858 / 0 | 16,858 |
| 2, resumed | $0.0171 | 13,371 / 3,499 | 30,229 |
| 3, resumed, two turns | $0.0219 | 33,771 / 127 | 64,000 |

- `total_cost_usd` and `modelUsage` are running totals for the whole session. The cost of one run is the difference from the run before: $0.0017, $0.0154 and $0.0048 here.
- `usage` is for that run alone, summed over its turns: input, output, cache read and cache write tokens.
- The JSON also gives `num_turns`, `duration_ms`, `duration_api_ms`, `session_id` and the model's context window. The transcript file has the same token counts for every single message.
- The same first prompt cost $0.0165 in the earlier check and $0.0017 in this one, ten minutes later. The difference is the prompt cache: the second time, Claude Code's own instructions were already cached and were read, not written. So the cost of an identical step depends on what ran shortly before it.
- With the subscription token these dollar figures are what the same tokens would cost at API prices. Nothing is billed per run.

Today's launcher deletes the sandbox after one command, so keeping a worker alive needs a change to it.

## What is left behind

- `floyda/airlock-toy`, private, with branches `main`, `ticket/T-001` and `ticket/T-001-b`, and pull request 1 (open, not for merging).
- Nothing else: the deploy key, its private half, the SSH image and every sandbox were deleted.
