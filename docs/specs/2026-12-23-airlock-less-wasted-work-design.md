# airlock: less wasted work

Proposed on 23 December 2026, from Andy's question about other savings in cost or time. **Approved when merged**, as [What merging approves](#what-merging-approves) says.

Three changes, each on its own:

1. **Keep the work when a limit is reached.** Count the cost exactly, ask before stopping, and carry a stopped run on without starting again.
2. **Say which settings a lane does not use.** So a new feature is picked up, or turned down on purpose.
3. **Review a specification before paying for readers.** A skill the owner runs, which only reports.

A fourth idea, one checker for several chunks, was turned down: Andy finds it more of a risk, and the checker is what decides which cases are not read again.

## Why

Agreement on draft 25 of the worked example cost $42.51, and $12.39 of it bought nothing:

| What happened | Lost |
|---|---|
| One chunk of 137 cases stopped at its $5 with the second reader nearly done | $5.03 |
| A pool stopped at its $5 after one checker fell back to a full read | $5.04 |
| Stopped by hand, because the specification was about to change | $0.35 |
| A chunk handed back because one reader slipped, then read again | about $2 |

On 23 December a check of the faster agreement stopped at $5.02 with both readers close to the end. The meter had booked $3.81.

## 1. Keep the work when a limit is reached

### 1a. Count what was spent, not a guess

While a worker runs, airlock adds up its cost from the stream and prices output high on purpose. The meter knows the real figure, but airlock takes the higher of the two, so the guess always wins. Recomputed for nine finished pairs of readers, it is 30 to 36% above the final cost. A finished worker's guess is replaced by its real cost. Two readers side by side are both still guesses, so the same limit now stops a run sooner.

On a lane with `cap: meter`, the running cost becomes the meter's figure for each sandbox, plus the stream's estimate for the call that is still open and any after it. When the meter does not answer, today's count is used, and two misses in a row still stop the worker. `cap: engine` stays as it is. The meter's own `hard_usd` stays behind it.

This loosens a spending limit: a run may really spend its `ticket_usd`, where today it stops at about three quarters of it.

### 1b. Ask before stopping

At 80% of `ticket_usd` an agreement run sends a notification: what it has spent, what is still to be done, and the command that allows more. `airlock allow RUN --usd N` raises the limit for that run only, never above the lane's `hard_usd` or the meter's daily limit. It is recorded in the ledger. If nobody answers, the limit works as today. Nothing waits, so no sandbox is held open.

Pausing a reader until the owner answers was considered. After five minutes its prompt cache is gone, and writing it again costs a good part of what the pause would save. It also needs a way to freeze a worker inside its sandbox. It can be looked at later.

### 1c. Carry a stopped agreement run on

Today an agreement run is never resumed: after a limit, everything is read again. With this change `airlock resume RUN` works for one that stopped. It keeps what had **finished** and is already on the host:

- each checker's list of touched cases;
- the answers of each reader that finished;
- each chunk that was agreed.

Only a reader that was cut off starts again, from the beginning, in a fresh sandbox. Nothing an unfinished reader wrote is taken out of its sandbox or shown to another, so nothing new crosses.

It refuses when the specification, the cases, the answer format or the readers' models have changed since the run began. The resumed run starts with a limit the owner gives (`--usd N`), since its old one is spent.

### What each would have saved

| Loss | Exact count | Asking first | Resume |
|---|---|---|---|
| The chunk of 137 cases | probably | yes, if answered | the first reader's work |
| The pool with the checker that fell back | perhaps | yes, if answered | the checkers' lists |
| The check on 23 December | yes, or nearly | yes, if answered | nothing: neither reader had finished |

These are readings of what happened, not measurements.

## 2. Say which settings a lane does not use

Features are added switched off, so a lane written a month ago never gets them. The worked example's lanes, checked on 23 December:

| Setting | In use? | Suggested |
|---|---|---|
| `relook`: fresh readers read a few split cases before a hand-back | no | Turn on. A slip then costs a few cases, not a whole chunk |
| `protected`: paths a worker may not change | no | Turn on for the project's own checks: `check.sh`, `.github/`, the linter's and the compiler's settings. Today a worker could loosen a check and pass it |
| `sabotage`: saboteurs test whether the hidden tests can fail | no | Try on one ticket. It has never run on the worked example |
| `lessons`: the owner's advice to every ticket worker | no | Leave off. Almost every ticket passed first time, so there is little to teach |
| `recheck`, `explain`, `scenarios`, `carry`, `judge`, `pipelines: gate` | yes | Keep |

To keep doing this without anyone having to remember:

- **`airlock features --lanes FILE`** prints, for each lane, every optional setting: on, off or default, the release it came in, and one line on what it does. No model, and it starts nothing.
- A lane file may say **`reviewed: 0.5.0`** at the top. `airlock check` then adds one note when the installed airlock has settings newer than that: how many, and to run `airlock features`. It is a note, so it never stops a run. With no `reviewed` line there is no note.
- **The release steps gain one**: after updating airlock on a machine, run `airlock features` on each lane file there, choose, and move `reviewed` on.

A test holds the list to the lane file's own definition, so that a new setting without a line in it fails the suite.

## 3. Review a specification before paying for readers

Finding a gap with two readers costs a full pair, about $2.70, and a hand-back. One reading by one model can find many of them first. In the check on 23 December six rules had been taken out of a copy of the specification. The two readers together showed all six, on every case that only one of them decides. But on one gap the first reader gave an answer in all 16 cases and only the second called it undecided, and on another it was mostly the other way round. So one model's review finds most gaps and not all: it comes before the two readers and never replaces one.

**A skill, `airlock-review-spec`**, installed like the others with `airlock skills install`. The owner runs it in their own Claude Code, before the agreement lane. It reads the lane's specification folder and reports, with the file and the words quoted:

- **missing**: a rule another rule relies on, a value with no number, a choice with no order, an outcome not given;
- **contradicting**: two places that cannot both be true;
- **left behind**: after an edit, sentences that still say the old thing. It compares with the commit the chunks were last agreed on;
- **repeated**: a rule stated in full in more than one place, and which place should own it;
- **not needed**: text no criterion rests on, such as sources and the history of drafts. In the worked example that is about 37 KB of 234 KB, and every reader and checker pays to read it.

It only reports. It never chooses what the specification means and changes nothing without the owner's yes, as `airlock-fix-agreement-spec` does today. It never opens the cases, the answers or the hidden tests, so it cannot shape the specification to fit them.

**Why not a stage in every run.** It would cost something each time, and what it finds needs the owner before the run can go on. Most of its worth is just after an edit. If it proves useful it can become a stage that hands back.

**Formal specifications.** This one was written by Claude over 25 drafts, and much of the repetition comes from that. A more formal specification should have less to find at first. The part that looks for sentences left behind matters most once changes start.

## How we prove it

| Check | Passes when | Cost |
|---|---|---|
| 1a, fake stream and fake meter | The limit trips on the meter's figure plus the open call; a call that ends at a tick is never missed for longer than one tick; a silent meter still stops the worker | none |
| 1b and 1c, fake readers | A raised limit is used by the running worker; it never passes `hard_usd`; a resumed run reads only what had not finished; the agreed answers are the same as those of a run that was never stopped; a changed specification, case, format or model is refused | none |
| 1a to 1c, one real chunk of the worked example with a limit too low to finish | The run stops, is resumed, and no agreed answer differs from the known ones. The recorded cost is within 5% of the meter's | about $4 |
| 2, unit tests | Every optional setting is listed, with the right state for the example lanes | none |
| 3, the skill on the copy with six rules taken out, in a fresh session that is told nothing of them | It reports at least five of the six | about $1 |
| 3, the skill on the real draft 25 | A person marks each finding useful or not; at least half are useful | about $1 |

The two costs for the skill are guesses.

## Order

1a first, because it is small and corrects a side effect of running the readers side by side. Then 1c, 1b, 2 and 3. Changes 2 and 3 touch nothing that 1 does, so they can be built at the same time as it.

## What merging approves

- Building the three changes, each as its own pull request.
- A looser limit on a `cap: meter` lane: a run may spend its real `ticket_usd`, with `hard_usd` and the daily limit behind it as now.
- About $6 for the real checks.
- **Nothing in the worked example's lanes.** The table in section 2 is advice; its lanes are changed separately.
