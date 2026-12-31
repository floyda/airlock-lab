# airlock: a ticket that runs out of money keeps its work

Proposed on 31 December 2026, after ticket T-065 of the worked example. Nothing is built until this note is merged. It adds one fixed sentence that a worker is told, so it needs the owner's agreement by name: see [What crosses](#what-crosses).

Andy, 31 December: "I don't like that the last ticket was finished by hand this kinda defeats the point", and "If it was just a budget thing then work shouldn't have been lost".

## In short

When a worker reaches the ticket's limit, airlock today deletes its sandbox with everything in it, commits included. Proposed:

1. **Take the work out first**, committed or not, then delete the sandbox.
2. **Test it and hand it back** as a draft pull request. This costs no model money.
3. **Carry it on through airlock** when the owner allows more: `airlock resume RUN --usd N`. No hand finish.
4. **Warn at 80%**, so the owner can allow more before anything is stopped.

## Why the work was lost

T-065 had $5.00. Its only attempt was stopped after 21 minutes, with $4.94 recorded. The small leftovers were committed; the main work was not. No branch and no pull request came out of it.

In the code, on airlock `e3ffecf`:

| Step | What happens | Where |
|---|---|---|
| 1 | The limit is reached. The watchdog ends the worker **and deletes its sandbox**. The worker's repository exists nowhere else. | `_stopper` in `stages/implement.py` |
| 2 | The stage ends in the fault `over_budget`, not in a signal. So the next stage, `collect`, never runs. It is the only stage that takes commits out. | `_work` in `stages/implement.py`, `stages/collect.py` |
| 3 | The fault's fixed response is `fail`. The run goes to `hand_back`, which finds the branch where it started and opens nothing. | `RESPONSES` in `faults.py`, `run` in `stages/hand_back.py` |
| 4 | A failed run cannot be resumed, and `--usd` is refused for a ticket. Running the ticket again starts from nothing. | `_resume` in `control.py` |

**Was it intended? The stop was. The loss was not a decision anyone wrote down.**

- The hardening note of 5 December says that a worker at its limit has its sandbox deleted, "which ends everything in it". That was about being sure the spending stops. It says nothing of the work.
- A worker that reaches its **time** limit keeps its work: the sandbox stays, `collect` runs, and the attempt is tested. A test holds that (`test_a_worker_ended_at_its_time_limit_is_a_signal_and_the_sandbox_is_kept`). No test says that work is to be dropped at the money limit.
- The note of 23 December, "Keep the work when a limit is reached", mended this for **agreement runs** only. It does not mention tickets.

Tried on 31 December with the test suite's stand-in worker, which commits one file and is then stopped:

| Stopped by | Stages that ran after the worker | Result |
|---|---|---|
| time | collect, validate, filter, deliver | the commit was tested and delivered |
| money | none | failed, and the commit was gone |

What is already safe: commits from **earlier** attempts. They are on the host by then, and a run that ends on money hands them back. Only the attempt that is running is lost. T-065 had one attempt, so that was everything.

## T-065, today and with this note

| | Today | With this note |
|---|---|---|
| At $4.00 | nothing | A notification: 80% spent, and the command that allows more |
| At the limit | sandbox deleted | worker stopped, work taken out, then sandbox deleted |
| On the branch | no branch | the leftovers as the worker committed them, then one commit "Unfinished work" |
| Tested | no | yes, by the hidden tests, for no model money |
| What the owner gets | "failed: over_budget" | a draft pull request: what is done, which criteria are met, and how to carry on |
| To finish it | rebuild from the run's record, then by hand | `airlock resume T-065-1 --usd 7.50`: a fresh worker goes on from the branch, and the reviewer and saboteurs run as usual |

The run's record shows the work was one check short of passing the project's own checks, with the tests for the new words still to write. Whether $2.50 would have been enough is a guess. If not, the work would have been kept again.

## What it does

### 1. Take the work out, then delete the sandbox

When the limit is reached:

1. **The worker is ended**, as at a time limit: its process and all it started.
2. **What it had not committed is committed in the sandbox**, by the sandbox's own git, as one commit on top of the worker's. The message is fixed: "Unfinished work". Files the project ignores are left out, and the project's hooks are not run. With nothing uncommitted there is no such commit.
3. **The commits come out as one bundle**, by the same road and through the same checks as any attempt: the size cap, the credential scan, CI configuration, protected paths and refused words. If the unfinished commit is refused, the worker's own commits are tried without it.
4. **The sandbox is deleted**, whatever happened in 2 and 3, and at most two minutes after the stop.

If the sandbox does not answer, it is deleted at once and the work is lost, as today. The ledger, the report and the run's last line then say so: "the unfinished work could not be taken out".

**The spending limit gets slightly looser.** Today the deletion ends everything at once. A program that the worker had hidden from step 1 could go on calling the model for up to two minutes more. On a `cap: meter` lane those calls are counted, and refused at `hard_usd`. On a `cap: engine` lane they are not counted. At the hardening note's worst rate, a dollar a minute, that is $2. The heartbeat stops at the same moment, so the sandbox's own supervisor ends any Claude Code process within about the same time.

The same is done when the meter refuses the worker at `hard_usd`.

### 2. Test it and hand it back

- The attempt is built and judged by the hidden tests, as after a time limit. No model is called: no review, no saboteurs, no further worker.
- **It is never delivered, even when it meets every criterion.** Its worker had not said it was finished, and no reviewer has seen it.
- The draft pull request says that the work is unfinished and why, which criteria are met, and which commit is the unfinished one. Its title starts `[not finished]`, or `Draft:` on a lane with a footprint.
- The run still ends `failed: over_budget`, so nothing that reads results changes.
- When an earlier attempt had already passed and may be delivered under today's rules, it is, as today. The unfinished work then stays in the run's folder and not on the branch.

### 3. Carry it on

`airlock resume RUN --usd N` works for a ticket's run that ended on its cost limit, `over_budget` or `budget_spent`, and was handed back.

- `N` is the most the run may spend in all. It must be above what is spent and not above the lane's `hard_usd`. The lane file is not touched, so no other ticket gets more.
- It is the same run, branch and pull request, in a new round. A fresh worker starts from the branch, unfinished commit included.
- Everything after that is as usual: hidden tests, the project's CI, size, review, saboteurs, delivery.
- It is refused, with nothing changed, when the pull request is closed or someone else has pushed to the branch, as for `airlock feedback`.
- `airlock feedback RUN FILE` takes `--usd N` too, for an owner who also wants to say something.

If the work needs more than `hard_usd`, the owner raises that in the lane file, or splits what is left into new tickets.

### 4. Warn at 80%

`limit_near` and `airlock allow RUN --usd N` exist for agreement runs. Both are opened to tickets, with the same rules: only ever upwards, never above `hard_usd`, for that run alone. If nobody answers, the limit works as above. Nothing waits.

### 5. The other limits

A usage limit of the subscription, or the meter's daily limit, loses the running attempt in the same way: the run can be resumed, but with a fresh worker from the last collected commit. The work is taken out there too, by the same steps. It is not tested then: the resumed run's next worker goes on from it.

## What crosses

**To the worker, one new fixed sentence**, and only when the branch ends in unfinished work:

> The last attempt was stopped before it was finished. Its unfinished work is on this branch, and may not build: read it first, keep what is good, and finish the ticket.

It does not mention money. With it goes what any worker is told after a failed attempt: the criteria met, the counts, or the build failure. Nothing the earlier worker said is passed on, and nothing of a hidden test. The branch is the ticket's own work, which a fresh worker is given today after any attempt.

**To the owner:** the fixed lines in the draft pull request and the notification at 80%, in figures and airlock's own words.

## Questions for Andy

1. **May the worker be told that sentence?** Proposed: yes. Without it, a worker would find a half-done change and take it for finished.
2. **Should the usage limit and the daily limit keep the work too?** Proposed: yes. It is the same loss and nearly the same code.
3. **Should airlock go on by itself up to `hard_usd`?** Proposed: no. `ticket_usd` would then mean nothing. It stops, keeps the work and asks.

Merging takes the proposed answers unless the pull request says otherwise.

## Left out

- **Asking a worker near its limit to finish up.** A worker that is running cannot be told anything today, and making that possible is a larger change.
- **Raising the limits.** T-065 was too large, and the game's log says so. A better split is still the first remedy; this note is for when the split was wrong.
- **Work lost to a crash, a sandbox that died, a dropped connection or Ctrl-C.** A dead sandbox has nothing to take out. For a dropped connection Andy chose a fresh worker on 20 December, and this leaves that alone. They can follow if the same steps prove sound.
- **Rebuilding work by replaying the run's record**, as was done for T-065. It worked once, but it runs a worker's commands again and is no road to rely on.

## Tests

- A worker that has committed and is then stopped at the limit: the commit is on the branch and a draft pull request is open.
- One with uncommitted files, new and changed: they are in one last commit, "Unfinished work"; ignored files are not.
- A git lock left behind by the stopped worker does not lose the work.
- A project's commit hook is not run for that commit.
- An unfinished commit that holds a refused word, a protected path or CI configuration is left out, and the worker's own commits are kept.
- One that holds the credential goes no further.
- The worker is ended before anything is taken out, and the sandbox is gone within two minutes, also when taking the work out hangs or fails.
- A sandbox that does not answer is deleted at once, and the owner is told that the work was lost.
- The unfinished attempt is tested, no model is called for it, and it is not delivered though every criterion is met.
- An earlier attempt that passed and may be delivered still is.
- `resume --usd` carries the run on from the unfinished commit, in the same pull request, and a pass is reviewed and delivered.
- It is refused at or below what is spent, above `hard_usd`, on a closed pull request, and on a branch someone else pushed to.
- `allow` and the 80% notice work for a ticket, and a worker at work uses the raised limit.
- The next worker is told the fixed sentence only when the branch ends in unfinished work.
- After a usage limit or the daily limit, `resume` goes on from the work that was taken out.

## How we would know it works

A real toy ticket with a limit too low to finish: it stops, the work is on a draft, and `resume --usd` finishes it with no hand edit. About $1, a guess, and it waits for Andy's word when it is built.
