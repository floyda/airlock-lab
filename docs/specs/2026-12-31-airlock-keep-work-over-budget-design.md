# airlock: a ticket that runs out of money keeps its work

Proposed on 31 December 2026, after ticket T-065 of the worked example. Nothing is built until this note is merged. It adds one fixed sentence that a worker is told, so it needs the owner's agreement by name: see [What crosses](#what-crosses).

Andy, 31 December: "I don't like that the last ticket was finished by hand this kinda defeats the point", and "If it was just a budget thing then work shouldn't have been lost". Later the same day: "Could we have an option to just auto accept limit increases when they get to 80%? This is a subscription token so not governed by costs in the same way as a platform api token". Then: "we need higher limits or a better way of controlling spending", and "burn rate should be over a 2 hour period as shouldn't link it to subscription period", "No 2 hours is for the burn rate", and "this is calculated every 30 seconds". Parts 4b, 4c and 6 were added for these.

## In short

When a worker reaches the ticket's limit, airlock today deletes its sandbox with everything in it, commits included. Proposed:

1. **Take the work out first**, committed or not, then delete the sandbox.
2. **Test it and hand it back** as a draft pull request. This costs no model money.
3. **Carry it on through airlock** when the owner allows more: `airlock resume RUN --usd N`. No hand finish.
4. **At 80%, warn, or raise the limit by itself.** A lane may say `auto_raise: true`. Its limits then go up in steps, never past the lane's `hard_usd`.
5. **Watch the burn rate**: how fast all lanes together are spending, in dollars an hour, measured over the last two hours and worked out again every 30 seconds. Going too fast pauses new work, and loses nothing.
6. **Count better before stopping.** Today airlock can stop a session for money it has not spent. It asks the meter first.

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
| At $4.00 | nothing | A notification: 80% spent, and the command that allows more. With `auto_raise`, the limit becomes $7.50 and the worker carries on |
| At the limit, if it is still reached | sandbox deleted | worker stopped, work taken out, then sandbox deleted |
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

### 4a. Warn at 80%

`limit_near` and `airlock allow RUN --usd N` exist for agreement runs. Both are opened to tickets, with the same rules: only ever upwards, never above `hard_usd`, for that run alone. If nobody answers, the limit works as above. Nothing waits.

### 4b. Raise the limit by itself

A new optional setting, off unless a lane has it:

```yaml
budgets: {ticket_usd: 5.00, hard_usd: 10.00, cap: meter, auto_raise: true}
```

**The ticket's limit.** When a run has spent 80% of its limit, airlock raises the limit by half of `ticket_usd`, and again at 80% of the new one, until it reaches `hard_usd`. With the figures above:

| Spent | The limit becomes |
|---|---|
| $4.00 | $7.50 |
| $6.00 | $10.00, the ceiling |
| $10.00 | the worker is stopped, and its work is kept as in 1 to 3 |

**The reviewer's and the saboteurs' own limits.** Each of these sessions has a small cap of its own (`quality.review.usd`, `whole_usd`, `sabotage.usd`), and today's stopped review was one of them. With `auto_raise` such a cap goes up in the same way, by half at 80%, to at most twice what the lane says. It never goes past what is left of the ticket's ceiling. A review of $0.75 may so reach $1.50.

**Agreement runs** may have the setting too, for the run's limit. The caps of a checker and of the explainer stay as they are.

**What bounds it:**

- **`hard_usd` is the ceiling, for all of a ticket's rounds together.** On a `cap: meter` lane the meter refuses every call past it, whatever airlock's own count says. It is fixed when the sandbox is made, so nothing raises it while a ticket runs. Left out, it is one and a half times `ticket_usd`.
- **The burn rate** (4c) and **the meter's daily limit** hold for all lanes together.
- **Attempts and minutes** stay: `iterations` and `stage_minutes` end a worker that goes round in circles, whatever money is left.
- **The subscription's usage window** is what a long run really uses up. A ticket that goes on for longer leaves less of it for the next one, and for the owner's own work.

**Nothing is raised in silence.** Each raise is in the ledger, sends the 80% notification with the old limit, the new one and the ceiling, and is a line in the report and the pull request. So a ticket that was too large is still seen.

**Why not just a higher `ticket_usd`?** It would stop at the same place. The difference is that the lane keeps saying what a ticket should cost, and the owner hears when one costs more.

**An API key** is billed for each call. `airlock check` allows the setting there, and adds a note that raises on that lane spend real money up to `hard_usd` for a ticket.

### 4c. The burn rate

**One limit on how fast everything spends**, all lanes and tickets together, in dollars an hour. It is meant to be the main control. A ticket's own limit is then only a guard for one that has gone wrong.

```
airlock meter limit --burn-rate 20     # dollars an hour; none takes it off
```

- **It is a speed, not a budget.** The burn rate is what was spent in the last two hours, divided by two. Two hours is only how far back it looks: long enough that a short burst does not trip it. No allowance is handed out for two hours, and nothing resets at the end of them. Quiet time counts, so the rate falls as soon as less is spent.
- **It is worked out again every 30 seconds**, while sessions work and while airlock is paused. That is how often airlock looks at the meter today (`TICK_S` in `watchdog.py`), so it costs nothing more. The dashboard and `airlock meter status` show the latest figure.
- **It follows no other clock**: not the subscription's five-hour window, and not the calendar day.
- **It pauses, and never stops a session.** When the rate reaches the limit, the owner is told at once, and airlock starts no new session that costs money. It says when it expects to go on, and goes on by itself at the first 30-second look that finds the rate under the limit.
- **Nothing is lost.** A session at work is left to finish, so its work is collected as usual. The rate can go over the limit by what the sessions already at work still spend, and each of those has its own limit. When the pause comes in the middle of a ticket its sandbox is closed, and a fresh worker goes on from the branch.
- **A pause is not a failure.** It uses up no attempt. `airlock stop` ends it, and `airlock resume` carries the run on.
- **It needs the meter**, the one place that sees every lane. Today the meter keeps only a total for each day (`spend` in `meter/store.py`), so it must also keep when each amount was booked. `airlock check` says that a `cap: engine` lane is outside the limit. The owner's own use of Claude is outside it too: the meter does not see it.

**The figure.** From the game's log of 30 December:

| Work | Spent | Time | Burn rate |
|---|---|---|---|
| The agreement run | $65.49 | 2 h 14 min | about $29 an hour |
| The six tickets, one after another | $21.22 | 3 h 58 min | about $5 an hour |
| T-065, the fastest of them | $4.94 | 21 min | about $14 an hour |

| Limit | Tickets | An agreement run like that one takes |
|---|---|---|
| $12.50 an hour | paused only if T-065's pace went on for most of two hours | about 4 h 30 min |
| **$20 an hour, proposed** | not paused at these paces | about 2 h 50 min |
| $30 an hour | not paused at these paces | no longer than now |

The last column takes the spending as even, which it is not quite. Tickets that start straight after an agreement run may wait first, until its spending has dropped out of the last two hours. The figure is one command to change, at any time.

**Why not a burn rate for each ticket?** It would stop the wrong ones. T-064 went back and forth for seven attempts at about 5 cents a minute, the slowest of the six. T-065 was doing good work at about 24 cents, the fastest. What shows a ticket in trouble is its attempts and its total, and those limits stay.

**When the subscription's own window runs out all the same**, the model stops answering. That is the usage limit in the next part: the work is kept, and `airlock run` tries again every half hour, as it does now.

### 5. The other limits

A usage limit of the subscription, or the meter's daily limit, loses the running attempt in the same way: the run can be resumed, but with a fresh worker from the last collected commit. The work is taken out there too, by the same steps. It is not tested then: the resumed run's next worker goes on from it.

### 6. Ask the meter before stopping for money

**What happened.** On 31 December the review in the second round of run T-066-1 was stopped at its $0.75 with $0.63 booked by the meter. It was writing its findings. The figures are from the game's operator, who read the run's records.

**Why.** airlock asks the meter every 30 seconds. In between it adds its own estimate (`metered.py`). The estimate prices output by the size of each line the session prints, three bytes to a token (`printed` in `prices.py`). It takes the whole line, so it also counts the long encrypted signature that comes with each block of the model's thinking. The estimate is meant to run about a third high; for this review the operator found it nearly three times the real cost of the output. A short session with a small cap is hurt most: its whole life may be only a few looks at the meter.

**Proposed, two changes:**

1. **On a `cap: meter` lane, ask the meter once more before stopping a session for money.** The estimate then stands only for the call that is still open. If the new figure is under the limit, the session goes on. If the meter does not answer, the session is stopped, as today. It asks at most once for each model call.
2. **Give signatures a price of their own.** They should not simply be left out: thinking is billed as output, and where a session prints no thinking text the signature is the only trace of it. Left out, the count on a `cap: engine` lane could run low, and a worker overspend. The build compares recorded sessions with what they really cost, which is free, and sets the figure so that the estimate still runs high, by about a third.

The first alone is likely to have saved today's review, since most of the gap was in calls that had ended. That is a reading of the code and of the operator's figures, not a trial.

## What crosses

**To the worker, one new fixed sentence**, and only when the branch ends in unfinished work:

> The last attempt was stopped before it was finished. Its unfinished work is on this branch, and may not build: read it first, keep what is good, and finish the ticket.

It does not mention money. With it goes what any worker is told after a failed attempt: the criteria met, the counts, or the build failure. Nothing the earlier worker said is passed on, and nothing of a hidden test. The branch is the ticket's own work, which a fresh worker is given today after any attempt.

**To the owner:** the fixed lines in the draft pull request and the notification at 80%, in figures and airlock's own words.

## Questions for Andy

1. **May the worker be told that sentence?** Proposed: yes. Without it, a worker would find a half-done change and take it for finished.
2. **Should the usage limit and the daily limit keep the work too?** Proposed: yes. It is the same loss and nearly the same code.
3. **How far may `auto_raise` go?** Andy asked for the option on 31 December. Proposed: to `hard_usd`, in steps of half of `ticket_usd`, and to twice their own cap for the reviewer and the saboteurs. Off in every lane that does not name it.
4. **Turn it on for the game's tickets once it is built?** Proposed: yes, with `ticket_usd` left at $5 and `hard_usd` raised from $7.50 to $10.

Merging takes the proposed answers unless the pull request says otherwise.

5. **What burn rate is too fast?** Andy chose on 31 December to measure it over two hours, every 30 seconds. Proposed: $20 an hour. The daily limit stays where it is set.

## Left out

- **Asking a worker near its limit to finish up.** A worker that is running cannot be told anything today, and making that possible is a larger change.
- **Tying the pace to the subscription's five-hour window.** Andy turned it down: it does not fit a working day of seven and a half hours.
- **No ceiling at all.** Even on a subscription a worker that has gone wrong would use up the usage window and hold up every ticket behind it.
- **Larger tickets.** T-065 was too large, and the game's log says so. A better split is still the first remedy; this note is for when the split was wrong.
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
- With `auto_raise`, a worker at 80% has its limit raised and goes on; it is raised again at 80% of the new limit; it never passes `hard_usd`, and at the ceiling the work is kept.
- Without it, nothing is raised.
- A reviewer's cap and a saboteur's are raised to at most twice their setting, and never past what is left of the ticket's ceiling.
- Each raise is in the ledger, the notification, the report and the pull request.
- At the burn-rate limit no paid session starts, on any lane; one at work finishes and its work is collected; the run goes on by itself once the rate has come down.
- The rate is worked out every 30 seconds, during a session and during a pause, and the run goes on at the first look that finds it under the limit.
- The rate is right across midnight and a restart of the meter, and falls while nothing is spent.
- A short burst that leaves the two-hour average under the limit pauses nothing.
- A pause uses up no attempt, is told to the owner once with the expected time, and can be ended and resumed.
- With no burn-rate limit set, nothing is paused.
- `check` notes the setting on a lane with an API key.
- A session whose estimate passes its limit while the meter's figure and its open call do not is not stopped; when the meter does not answer, it is.
- The estimate for a session with thinking stays above its real cost, with and without the thinking's text.
- The next worker is told the fixed sentence only when the branch ends in unfinished work.
- After a usage limit or the daily limit, `resume` goes on from the work that was taken out.

## How we would know it works

A real toy ticket with a limit too low to finish: it stops, the work is on a draft, and `resume --usd` finishes it with no hand edit. A second one with `auto_raise` passes its first limit and finishes by itself. About $2 together, a guess, and it waits for Andy's word when it is built.
