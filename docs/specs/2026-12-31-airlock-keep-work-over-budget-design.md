# airlock: limits catch a real problem, and never cost the work

Proposed on 31 December 2026, after ticket T-065 of the worked example. Nothing is built until this note is merged. It adds one fixed sentence that a worker is told, so it needs the owner's agreement by name: see [What crosses](#what-crosses).

Andy, 31 December: "I don't like that the last ticket was finished by hand this kinda defeats the point", and "If it was just a budget thing then work shouldn't have been lost". Later the same day: "Could we have an option to just auto accept limit increases when they get to 80%? This is a subscription token so not governed by costs in the same way as a platform api token". Then: "we need higher limits or a better way of controlling spending", and "burn rate should be over a 2 hour period as shouldn't link it to subscription period", "No 2 hours is for the burn rate", and "this is calculated every 30 seconds". Last: "I only want to catch real issues not prevent work from completing". Part 4 is written for these.

## In short

The aim is to catch real issues, and not to prevent work from completing. So:

1. **A ticket is ended when it has stopped getting anywhere**, judged from what its attempts achieved. Not for being fast, and not for passing the cost we guessed.
2. **Cost and speed tell the owner, and stop nothing.** With `auto_raise` on, coming near `ticket_usd` is a message. So is a high burn rate, measured over the last two hours and worked out every 30 seconds.
3. **One high ceiling stays**, `hard_usd`, for the case nobody foresaw.
4. **Whatever ends a ticket, its work is kept**: taken out of the sandbox, tested, and handed back as a draft. Today it is deleted, commits included.
5. **It is carried on through airlock**, `airlock resume RUN --usd N`. No hand finish.
6. **airlock counts better.** Today it can stop a session for money it has not spent.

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
| At $4.00 | nothing | A message: 80% of the $5 expected is spent. The worker may go on, up to $25 |
| At $5.00 | sandbox deleted, all lost | nothing: the worker carries on |
| If it had reached the ceiling, $25 | - | worker stopped, work taken out, then sandbox deleted |
| On the branch | no branch | the leftovers as the worker committed them, then one commit "Unfinished work" |
| Tested | no | yes, by the hidden tests, for no model money |
| What the owner gets | "failed: over_budget" | a draft pull request: what is done, which criteria are met, and how to carry on |
| To finish it then | rebuild from the run's record, then by hand | `airlock resume T-065-1 --usd N`: a fresh worker goes on from the branch, and the reviewer and saboteurs run as usual |

The run's record shows the work was one check short of passing the project's own checks, with the tests for the new words still to write. So it would most likely have finished a little past $5, which is a guess.

## What it does

### 1. Take the work out, then delete the sandbox

When a worker is stopped for money:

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

### 4. What ends a ticket, and what only tells

| What airlock sees | What it does |
|---|---|
| The ticket reaches 80% of `ticket_usd`, with `auto_raise` on | tells the owner, and goes on |
| All lanes together burn faster than the lane owner's figure | tells the owner, and goes on |
| Three attempts in a row without progress, on every lane | ends the ticket, keeps the work, hands it back with what it saw |
| `iterations`, `stage_minutes` | as today, but set high: guards, not plans |
| `hard_usd` | ends the ticket, keeps the work |

### 4a. How progress is judged

**By the host, from what is already in the ledger. No model is asked, and nothing of it is told to a worker.** Each attempt is compared with the best one so far in its round. The steps, from low to high:

| Step reached | What is counted on that step |
|---|---|
| 1. It does not build | - |
| 2. It builds, and hidden tests fail | failing checks |
| 3. Every criterion is met, and the project's CI fails | failing jobs |
| 4. CI passes, and a file is too long or the reviewer sent findings back | what was sent back and is not yet put right |
| 5. Nothing is left: it is delivered | - |

**An attempt has made progress when** it reaches a higher step than the best so far, or the same step with less left. On step 4 it is also progress when everything sent back last time was put right, though the reviewer then found something new.

**It has not, whatever else is true, when:**

- it made no new commit;
- its files are the same as those of an earlier attempt: the work has gone in a circle;
- a finding comes back that had been put right: the same file and the same question, as `raised.py` compares them today.

**After three attempts in a row without progress the ticket ends as `stuck`.** The two attempts in a row without a commit that end a run today stay as they are. One bad attempt, or two, costs nothing: a repair often breaks something before it mends it.

The draft pull request says what was seen, in fixed words: "Three attempts brought it no further. The best was attempt 4: every criterion met, one finding open. The same finding came back in attempts 5 and 7."

**Inside one attempt** progress cannot be judged this way: nothing is tested until the worker finishes. A worker that goes round in circles there is ended by `stage_minutes`, its commits are kept as today, and the attempt is judged like any other.

**Against the game's tickets of 30 December**, by what the log says of them:

| Ticket | What happened | With this rule |
|---|---|---|
| T-061, T-062, T-063 | two or three attempts, and each time what was sent back was mended | never ended |
| T-064 | seven attempts, a move done and undone, handed back once | likely handed back sooner, as a circle |
| T-065 | one attempt, one check from the end | never ended, and it could finish |

T-064 met every criterion from its first attempt. What went round was a move that the ticket itself had asked for and that could not work. It passed once a person told the worker to undo it, so an earlier hand-back is what it needed.

The log does not give every attempt, so this is a reading and not a trial. The first step of the build runs the rule over the recorded ledgers, which is free. It must end no ticket whose next attempts did get further. If it does, the number three is raised before anything is switched on.

### 4b. The ticket's cost

```yaml
budgets: {iterations: 12, ticket_usd: 5.00, hard_usd: 25.00, cap: meter, auto_raise: true}
```

`auto_raise` is a new optional setting, off unless a lane has it. With it:

- **`ticket_usd` is what a ticket is expected to cost.** At 80% of it, airlock accepts the raise by itself, up to `hard_usd`, tells the owner once, and carries on.
- **`hard_usd` is the ceiling**, for all of a ticket's rounds together. The meter refuses every call past it, whatever airlock's own count says. A ticket that costs five times what was expected is worth a look. Its work is kept, so stopping there loses nothing.
- **The reviewer's and the saboteurs' own caps** (`quality.review.usd`, `whole_usd`, `sabotage.usd`) work the same way: at 80% they go up to five times what the lane says, and never past the ticket's ceiling. A review is then not cut off while it writes its findings.
- **An agreement run** may have the setting too, for the run's own limit.

Every raise is in the ledger, in the report and in the pull request, so a ticket that was too large is still seen.

Without `auto_raise` a ticket stops at `ticket_usd` as now, but keeps its work. It then gets the notification at 80% and `airlock allow RUN --usd N`, which only agreement runs have today. A lane with an API key, which is billed for each call, may well want that. `airlock check` notes `auto_raise` on such a lane.

### 4c. The burn rate

**How fast all lanes together are spending**, in dollars an hour. It tells the owner, and stops nothing.

```
airlock meter limit --burn-rate 40     # dollars an hour; none takes it off
```

- **It is what was spent in the last two hours, divided by two**, worked out again every 30 seconds. That is how often airlock looks at the meter today (`TICK_S` in `watchdog.py`). Two hours is only how far back it looks: no allowance is handed out, and nothing resets.
- **When it goes over the figure, one message** says how fast, which runs, and how each is getting on: its attempt, and whether the last one made progress. The next message comes only after the rate has been back under the figure.
- **The dashboard and `airlock meter status`** always show it.
- **It needs the meter**, the one place that sees every lane. Today the meter keeps only a total for each day (`spend` in `meter/store.py`), so it must also keep when each amount was booked. The owner's own use of Claude is not in it.

**Why it may not stop anything.** Speed does not show trouble. T-064 went round in circles at about 5 cents a minute, the slowest of the six tickets. T-065 did good work at about 24 cents, the fastest. A rule that needs both, fast and without progress, would have let T-064 go on.

**The figure.** From 30 December:

| Work | Spent | Time | Burn rate |
|---|---|---|---|
| The agreement run | $65.49 | 2 h 14 min | about $29 an hour |
| The six tickets, one after another | $21.22 | 3 h 58 min | about $5 an hour |

Worked out from the recorded sessions, the highest two-hour rate of that night was about $33 an hour, just as the agreement run ended.

Proposed: **$40 an hour**, above everything that night, so that a message means something unusual.

The game's operator read the subscription's figures from the recorded sessions: a five-hour window holds roughly $125 to $135 at the meter's prices, an estimate from two evenings. So at $40 an hour it would be full in a little over three hours.

**When the subscription's own window runs out**, the model stops answering. That is no fault of the ticket: the work is kept, as the next part says, and `airlock run` tries again every half hour, as it does now.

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

**To the owner:** the fixed lines in the draft pull request and the messages of part 4, in figures and airlock's own words.

## Questions for Andy

1. **May the worker be told that sentence?** Proposed: yes. Without it, a worker would find a half-done change and take it for finished.
2. **Should the usage limit and the daily limit keep the work too?** Proposed: yes. It is the same loss and nearly the same code.
3. **How many attempts without progress are too many?** Proposed: three in a row, checked against the recorded tickets first.
4. **Turn `auto_raise` on for the game's tickets once it is built?** Proposed: yes, with `ticket_usd` left at $5, `hard_usd` raised from $7.50 to $25, and `iterations` from 6 to 12, since lack of progress now ends a ticket first.

5. **What burn rate is worth a message?** Andy chose on 31 December to measure it over two hours, every 30 seconds. Proposed: $40 an hour.
6. **The meter's daily limit** still stops work part way, for all lanes together. Proposed: leave it where Andy set it, since the work is now kept and carried on the next day.

Merging takes the proposed answers unless the pull request says otherwise.

## Left out

- **Asking a worker near its limit to finish up.** A worker that is running cannot be told anything today, and making that possible is a larger change.
- **Pausing or stopping for speed.** An earlier version of this note paused new work above a burn rate. It would have held up the agreement run of 30 December, which had nothing wrong with it.
- **A model that judges progress.** It would cost money at each attempt and could be wrong; what the tests, CI and the reviewer already say is enough to start with.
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
- With `auto_raise`, a worker that passes `ticket_usd` goes on, the owner is told once, and nothing passes `hard_usd`; there the work is kept.
- Without it, a ticket stops at `ticket_usd` and its work is kept.
- A reviewer's cap and a saboteur's go up to at most five times their setting, and never past the ticket's ceiling.
- Three attempts in a row without progress end the ticket as `stuck`, with its work on a draft that says what was seen; two do not.
- Fewer failing checks, a higher step, or everything sent back put right each count as progress and start the count again.
- An attempt whose files are those of an earlier one is no progress, and neither is one in which a finding that had been put right comes back.
- The count is the same after a resume, and starts again after feedback.
- Nothing about progress reaches a worker.
- The rule, run over the recorded tickets, ends none that went on to get further.
- The burn rate is worked out every 30 seconds over two hours, is right across midnight and a restart of the meter, and falls while nothing is spent.
- Going over it sends one message and stops, pauses and delays nothing.
- `check` notes the setting on a lane with an API key.
- A session whose estimate passes its limit while the meter's figure and its open call do not is not stopped; when the meter does not answer, it is.
- The estimate for a session with thinking stays above its real cost, with and without the thinking's text.
- The next worker is told the fixed sentence only when the branch ends in unfinished work.
- After a usage limit or the daily limit, `resume` goes on from the work that was taken out.

## How we would know it works

A real toy ticket with a limit too low to finish: it stops, the work is on a draft, and `resume --usd` finishes it with no hand edit. A second one with `auto_raise` passes its expected cost and finishes by itself. About $2 together, a guess, and it waits for Andy's word when it is built.
