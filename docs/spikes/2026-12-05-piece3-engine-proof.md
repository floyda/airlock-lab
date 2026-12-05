# Engine proof: does a ticket go through the factory on its own?

5 December 2026. The last check of piece 3: the engine takes a toy ticket from the tickets folder to a passed gate and an open pull request, with a real worker and no manual step.

**Answer:** it does, on the subscription and on an API key. Both real runs passed on the first round in under a minute and a half, for under ten cents each. Two things were not seen with a real worker, because it got the work right first time: a repair round, and a cold cache. Both rest on tests. The final review found one clean-room hole (a worker's `.git` held earlier runs' branches); it is fixed.

The code is on `airlock` branch `piece3-engine` at `9ac4005` (40 commits on `723bbda`), not yet merged.

## Done when

| # | Item | Evidence |
|---|---|---|
| 1 | A toy ticket goes from the tickets folder to gate passed and an open pull request, with a real worker and no manual step | Run `T-001-1`, lane `toy`: passed, 6 of 6 criteria met, pull request `floyda/airlock-toy#2`. |
| 2 | A scripted worker wrong on round one and right on round two shows a repair round passing on the second iteration | `engine/tests/test_sandbox_engine.py`, the repair test, through real sandboxes (48 s). It also asserts what crossed to the worker: round 1 is the first prompt, round 2 is the repair prompt with only criterion ids and met / not met. **Not seen with a real worker.** |
| 3 | A run killed part-way finishes after `airlock resume` | Same file: the engine is killed during a worker stage, `resume` sweeps the old sandbox and finishes (110 s). A second test kills the worker's sandbox instead (141 s). |
| 4 | `airlock report` shows time, tokens and cost per stage per iteration, the total, and a cold-cache flag | Reports of both real runs, below. The cold flag is proven by unit tests only; Andy accepted that on 5 December rather than wait an hour mid-run. |
| 5 | One real ticket has run on a Console API key | Run `T-001-2`, lane `toy-key`: passed, pull request `floyda/airlock-toy#3`. The key went through a second gateway provider, `airlock-model-key`. |
| 6 | `airlock watch` follows a real run as it happens, and every worker stage leaves a trajectory file | `watch` ran in a second process beside `T-001-1`, printed the same lines to the end and exited 0. Each run's folder holds its trajectory file. |

Tests at the end: 612 in the default suite; all 19 sandbox tests; no sandboxes left after any run.

## The real runs

Subscription. The cost is Claude Code's own figure at API prices; nothing was billed.

```
T-001-1  toy  passed
                                    time  signal       turns        in       out     cache r     cache w     cost
  intake                             0 s  accepted
  prepare                            1 s  ready
iteration 1
  implement (fresh)                 55 s  done             6        12     3,558     112,459      11,414    $0.09
  collect                            2 s  new_commit
  validate                          26 s  scored
  filter                             0 s  passed
then
  deliver                            3 s  delivered
total                         1 min 27 s                   6                                                $0.09

Cache written with a one-hour life.

Costs are Claude Code's own figures at API prices. A subscription is not billed per run.
```

API key. $0.07 of real spend.

```
T-001-2  toy-key  passed
                                    time  signal       turns        in       out     cache r     cache w     cost
  intake                             0 s  accepted
  prepare                            1 s  ready
iteration 1
  implement (fresh)                 45 s  done             6        12     3,156     110,633      10,382    $0.07
  collect                            2 s  new_commit
  validate                          25 s  scored
  filter                             0 s  passed
then
  deliver                            3 s  delivered
total                         1 min 16 s                   6                                                $0.07

Cache written with a five-minute life.

Costs are Claude Code's own figures at API prices. A subscription is not billed per run.
```

The one difference between the two: the subscription wrote the cache with a one-hour life, the API key with five minutes. A repair round on an API key that starts more than five minutes after the last one will pay for a cold cache.

The worker's closing summary on the first run said, unprompted, that the sandbox refused its call to kill a process group, so its 5-second timeout kills only the direct child. That is the same limit task 1 worked around in the harness.

## What the final review found

A fresh reviewer read the whole branch. No critical findings; three important, all closed.

- **A worker's `.git` held every other branch's objects.** The host made the work copy with a local clone, which carries the whole object store. Run `T-001-2`'s sandbox therefore held `T-001-1`'s passing commit. Its trajectory shows the worker never looked. Fixed: the work copy is cloned with `--no-local --single-branch`, and a test counts the objects.
- **A link pointing outside the repo broke a run.** A virtualenv in the worker's tree made `collect` report the worker lost; a committed one ended `validate` and `resume` in a traceback. Fixed: `collect` copies out only `.git`; a commit that cannot be exported is a failed build the worker is told about.
- **The two escape tests of piece 2 had not been run on this branch.** Run with Andy's go-ahead; both pass.

Found by the per-task reviews and fixed along the way, the ones worth remembering:

- The host fetched from whatever `.git` the worker left, so a decoy could make it fetch from any repo on the host. Now a strict fetch from the vetted `.git`, with an allow-list of config keys.
- Hidden-test text could reach the ledger through a fault's detail (a harness error line, a manifest parse error). Fault details from the test stage are now fixed text.
- A worker could print a line that looked like one of the engine's in `watch`. Worker lines now carry a marker no engine line uses.
- A run stopped at `collect` could not be resumed; a resumed run was shown as stopped.
- The whole suite had not collected in one run since two test files shared a name. A test now forbids that.

## Rulings made while building

Decisions taken without stopping to ask, each with what it costs if wrong.

1. The worktree was made before task 1. Costs nothing.
2. A task whose files do not overlap the one under review starts while that review runs. Costs a fix commit landing out of order.
3. The stream fix also covered output held open by a child after a kill. A slightly larger fix.
4. The session redacts its own error messages, not only the launcher. A small change to the plan's code.
5. A worker command is stopped on any exception, and its pid file removed. Little.
6. `airlock check` reports five kinds of hand-written mistake that the plan's code let crash or pass. One fix round.
7. A 16,000-byte cap on the log tail sent to a worker, and a guard against deeply nested JSON. Little.
8. The fetch from a worker's repo was rebuilt on the trust boundary (see above), with time limits and find-before-open on a pull request retry. One larger fix round.
9. `deliver` pushes before opening the pull request. The same commit is already pushed, so nothing on the normal path.
10. A failed session close is recorded as an event, not passed over silently. One event kind.
11. An exception in a stage that is not a known fault ends the run like a killed engine: swept, resumable, no reason in the ledger.
12. A test stage that ends with no results is `holdouts_faulty` with fixed text and stops the run. A passing harness crash is no longer retried.
13. A restarted iteration is recorded as `iteration_restarted`. One event kind.
14. `watch` keeps printing fault details, cleaned and capped. A transfer error could in theory still quote tool output.
15. Worker lines in `watch` carry a fixed marker. The look differs a little from the design's sketch.
16. A resume reruns `implement` when the run stopped at `collect`. One repeated worker round in a rare case.
17. The lock is per run. Two `start`s with no ticket named could pick the same ticket.
18. A result from before a resume is dropped by every reader. Any reader relying on it must be checked.
19. The `toy-key` lane was added in task 17, not 19, with task 17's budgets. Up to a dollar more on a run that goes badly.
20. The collection clash was fixed in its own commit before task 18's review. Renames only.
21. The scripted worker echoes its prompt so the repair test can assert what crossed. A few lines.
22. The escape tests were left unrun in task 18. **Withdrawn**: the final reviewer disagreed, Andy approved, they ran and passed.

## For piece 4 (hardening)

Carried from piece 2:

- The harness source is readable at `/opt/airlock` in the worker sandbox.
- A program the harness kills in a sandbox can leave children running until the sandbox is deleted.
- The program under test runs as the same user as the harness in the test sandbox.
- No size limit on what a build writes.

New from piece 3:

- **Worker trees are written to the host between sandboxes.** This is the root of several items: a link in the built folder reads as a sandbox failure; `git archive` obeys the worker's `.gitattributes`, so the tested tree can differ from the commit; host-global attribute filters could run on a worker's tree; two paths differing only in case collapse on macOS and crash `validate`. Streaming `git archive` straight into the sandbox would close them together.
- **Worker-written GitHub Actions workflows** are pushed to the project's repo. Actions is now off on `floyda/airlock-toy`; the general rule (refuse such commits, or require Actions off) is undecided.
- **Money spent in a killed, timed-out or faulted worker stage is not counted** against the ticket's budget; a timed-out stage's cost shows up in the next stage or not at all.
- **A dead sandbox keeps spending.** When a sandbox's main process dies, OpenShell lets the running command finish, so a real worker runs on until it ends or hits the stage limit, and its commit is then lost.
- A sandbox's name is recorded only once it is Ready, so an engine killed outright during a boot leaves a sandbox no ledger names. Closing the terminal (SIGHUP) leaves the worker sandbox up until `resume`.
- Config keys in a worker's repo are split on whitespace when checked against the allow-list.
- Two lanes with different credential files of one kind share one gateway provider.
- The forge adapter treats every failure that is not a rejected login as "unreachable", a rejected push included.
- Under a graph where an untestable criterion does not stop the run, the worker is told it is "not met".

## Left for later

- **Never seen for real:** a repair round with a real worker; a cold cache on real figures; Claude Code's fault shapes other than a rejected login (usage limit, rate limit); how `gh auth status` behaves offline.
- A missing or damaged clone leaves a run unresumable, with a traceback. A link in the base branch's own spec folder does the same in `implement` (a three-line fix).
- Any failed fetch from a worker's repo reads as "no commit".
- A problem in any lane's settings blocks every lane in the file.
- The report's footer says a subscription is not billed per run, on an API key lane too.
- Two simultaneous `start`s with no ticket named can run the same ticket twice.
- The ledger does not check that a run exists before adding an event, and nothing enforces append-only.
- `resume`'s rule for rerunning `implement` looks at every iteration, not only the latest; `control` reaches into a private function of the runner.
- About forty smaller notes from the reviews (test gaps, cosmetic output, unbounded buffers in the stream reader) are in the build ledger and were read by the final reviewer, who graded none above minor.

## Still open on the toy

- Pull requests `#2` and `#3` on `floyda/airlock-toy` are open. `#1` (the hand run) was closed and its branches deleted before the runs.
- The gateway provider `airlock-model-key` holds Andy's API key, encrypted, until it is deleted.
