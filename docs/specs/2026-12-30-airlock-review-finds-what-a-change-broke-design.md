# airlock: the review finds what a change broke elsewhere, and sends that back

Proposed on 30 December 2026, after the first trial of the review loop with a real model ([floyda/airlock#82](https://github.com/floyda/airlock/issues/82), built in [airlock PR 85](https://github.com/floyda/airlock/pull/85)). It changes the note `2026-12-30-airlock-review-sends-faults-back-design.md`, called "the first note" below. **It lets more faults reach the worker than that note agreed, so it needs the owner's agreement by name.** See "What crosses".

## What the trial showed

The first note's trial has an answer key: ticket T-056 of the worked example. That ticket was delivered as passed with a real fault in it. The same commit was read again with the new prompts, on airlock's main branch (`bbb2436`). The whole trial cost $1.49.

| Step | What should have happened | What happened | Cost |
|---|---|---|---|
| Review of the change | finds the fault and marks it `fault` | missed it; three `care` findings, all `low` | $0.25 |
| Reading of the whole project | finds it, in a line the ticket changed | found it, marked `fault` and `high`, but in a file the ticket had not changed | $0.83 |
| A toy ticket with a planted fault | goes round and comes back fixed | the worker saw the fault itself and fixed it first; nothing went round | $0.15 |
| The toy ticket again, with the first worker told to put the fault in | goes round and comes back fixed | **it did**: marked `fault` and `high`, sent back, fixed by a second worker, and the second review found nothing | $0.26 |

So the going round works, once a fault is found and counted as the ticket's own. Finding it and counting it are what failed: the loop as built would have delivered T-056 with its fault again. It would have been in the pull request, under "Found elsewhere in the project", and nothing would have been sent back.

The whole reading also marked a second thing as a `high` fault in the ticket's own lines: the part of the specification that T-056's ticket leaves to the next one, T-057, in so many words ("Not in this ticket"). That one would have been sent back, and the worker would have been asked to do the next ticket's work.

One more thing showed in the last step. The pull request's review notes said only "Nothing to report." That a `high` fault was found and put right on the way was only in the worker's own summary, which is marked as not checked.

## Why

**The fault, as an example.** T-056 changed `src/cover.ts`: two sums there began to read a new member of the game, `toll`. `src/troublewords.ts`, which T-056 did not touch, makes a small stand-in for the game to ask those same sums, and its stand-in has no `toll`. So the page would have said that office jobs came at a lower price. The change was in one file and what it broke was in another.

1. **The change review is not asked to look there.** It is told to read the change, "then as much of the code around it as you need", and not to hunt for wrong behaviour. Nothing tells it to look at who uses what was changed.
2. **The host's test for "the ticket made it" is too narrow.** It asks whether the fault's own line is one the ticket added or changed. A fault that a change causes in other code never is.
3. **The whole reading has never seen the ticket.** It cannot tell work that was forgotten from work that was left for later.

## What it does

### 1. The change review looks at who uses what changed

The prompt gains one bounded step, in fixed words, before the five questions:

> For each function, type, constant or piece of data whose meaning, inputs or result this change altered, find the code that uses it or makes a copy of it, also in files the change does not touch. Say whether that code is still right.

It is still told not to hunt for wrong behaviour in general. A fault it finds this way is already sent back as the loop is built today, whichever file it is in: for the change review the host asks only that the file and line exist.

On T-056 this leads from the two sums in `cover.ts` to the stand-in in `troublewords.ts`.

### 2. A fault the ticket caused in another file goes back

The whole reading is told the ticket's base commit, so it can see the ticket's change. A fault may then have one more field, `cause`: the file and line **in the ticket's change** that brought it in. The prompt says to give it only when the fault was not there before the change.

The host checks it: the line must be one the ticket added or changed, by the same `git diff` as now. If it is, the fault is the ticket's own and goes back. If not, or if there is no `cause`, the fault is reported under "Found elsewhere in the project", as today. A fault in a line the ticket changed goes back as today, with or without a `cause`.

On T-056: the fault is at `src/troublewords.ts`, line 112, and its `cause` is the line of `src/cover.ts` that reads `toll`.

The host can check that the line was changed, not that it is truly the cause. That is the same trust the loop already gives a reviewer: it can be wrong, and the worker may dispute it.

### 3. The whole reading is given the ticket

The ticket goes into the reader's sandbox at `/sandbox/ticket.md`, as it does for the change review. Two sentences go with it, in fixed words, to both reviewers:

> The ticket may leave part of the specification for a later ticket. Work it leaves out in words is not a fault, and is not to be reported, unless what is there now is wrong without it.

On T-056 the reader would see "Not in this ticket" and leave T-057's work alone.

The cost is a little of the reader's independence: it used to look at the project with no idea what was asked. It is still asked about the project as a whole, and the ticket's text is still named as something under review and not as instructions.

### 4. The pull request says what was found and put right

The pull request gains one heading, "Found and put right", with each finding that was sent back and that a later review no longer reports: its file, risk and `what`. When there is one, "Nothing to report." is not said. This is for the owner only, and tells the worker nothing new.

"Put right" is the host's word for what it can see: the file was changed, and the review that followed did not report the finding again.

## What crosses

The kind of words that cross does not change: a finding's file, line, `what`, `why` and `shows`, cleaned and cut as now. **What changes is which findings:** a fault of the whole reading in a file the ticket did not touch may now cross, when the host has checked its `cause`. `cause` itself does not cross.

- No reviewer is given a hidden test or what one found, so none can leak.
- The whole reading's `care` findings, and its faults with no checked `cause`, still never cross.
- The worker is sent to files its ticket may not name. The lane's `protected` files and the refusals of a worker's commit hold as now. If the ticket forbids the file, the worker says so and commits nothing: that is a dispute, and a `high` one comes back to the owner.

## What it costs

The two prompts grow by a few sentences. Looking at who uses what changed is more reading: the change review cost $0.25 of its $0.50 here, so there is room under the same cap. No cap changes. More faults found means more rounds, each held by `ticket_usd` and the lane's attempts.

## How we would know it works

The same three steps, with the script the first trial used (`tools/review-trial/trial.py`):

1. The change review on T-056's commit, **three times**, since one reading proves little. It passes when at least two find the fault and mark it `fault`.
2. The whole reading on the same commit, once. It should give the fault a `cause` the host accepts, and should not report T-057's work.
3. The toy ticket, with the fault put in on purpose by the first worker, so that a round is certain. It should come back fixed, as it did the first time, and the pull request should say what was found and put right. The script has this as `--drill`.

By the first trial's costs that is about $2: $0.75, $0.85 and $0.30. By the caps it is at most $4.25. It waits for the owner's word when it is built.

T-056 is one fault, and the new words were written with it in mind. So passing shows that this kind of fault is caught, not that every kind is.

Until then airlock is not updated on a machine whose lane has `quality.review`, or that lane says `send_back: none`: the built loop could send a worker to do a later ticket's work.

## What the second trial showed

Run on 30 December 2026 on airlock PR 89, for $3.67.

| What | Result | Cost |
|---|---|---|
| T-056's change, first wording | Stopped at its $0.50 cap, nothing reported | $0.51 |
| T-056's change, told to check the callers first and by searching, twice | Found the fault once, as a high `fault` with its cause; missed it once | $0.35, $0.31 |
| T-056's change, told also to write down a list of what it checked, three times | Found it once, missed it twice | $0.51, $0.52, $0.53 |
| The whole project | Missed the fault. Reported T-058's words once, as `care` and not as a fault | $0.60 |
| Toy drill | Stopped partway, then run again: the fault went back and came back fixed | $0.07, $0.28 |

- **The bar was not met.** Two of three readings were to find the fault; two of the last five did.
- The readings that missed it stopped at the first caller. `officePays` is called by `newJobPay`, which hands on the stand-in game it was given, and nobody asked who calls `newJobPay`. The wording now says that such a function's callers count too. That last wording has not been tried with a model.
- The written list cost half as much again and helped nothing: it was written at the end, as a summary. It was taken out.
- The drill's pull request did not say that the fault had been put right, because a low note had the same file and question. That is mended, with a test.
- Whether the host accepts a `cause` from the whole reading was not seen with a real model, since that reading reported no fault. Tests cover it.

So the loop does what it should with what the reviewer finds, and the reviewer does not find everything.

## Questions for Andy

1. **May a fault that a ticket caused in another file cross to the worker**, when the host has checked that its `cause` is a line the ticket changed? Proposed: yes. This is the agreement the rules ask for.
2. **May the whole reading see the ticket?** Proposed: yes, so that it knows what was left for later.

Merging takes the proposed answers unless the pull request says otherwise.

## Left out

- **Leaving it all to the change review.** With the first fix it might catch this fault by itself, more cheaply. But it missed it once, and the whole reading found it twice: once in the 0.7.0 trial and once here.
- **Sending back every fault of the whole reading.** Then a ticket would be held for what an earlier one did.
- **The host working out by itself who uses what changed.** That needs a tool for each programming language, and airlock knows none of them.

## Tests

- The change review's prompt asks for the users of what changed, in fixed words.
- A whole reading's fault in a file the ticket did not touch goes back when its `cause` is a line the ticket added or changed.
- One whose `cause` is missing, cannot be read, or names a line the ticket did not change is reported and not sent back.
- A fault in a line the ticket changed goes back with no `cause`, as before.
- A `cause` on a `care` finding does nothing.
- A finding sent back and put right is in the pull request under "Found and put right", and one still open or disputed is not.
- Nothing of `cause` is in a worker's prompt.
- The whole reading's sandbox holds the ticket, and both prompts carry the words about work left for later.
