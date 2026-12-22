# airlock: faster agreement, and how we prove it does no harm

Proposed on 22 December 2026, from Andy's question about getting more through airlock. **Approved when merged**, as [What merging approves](#what-merging-approves) says. Andy's condition: "we need to make sure we have a good way to test it and prove that it hasn't had a negative affect."

Four changes, each on its own:

1. **Side by side.** The readers of a run work at the same time, not one after the other.
2. **Stubs once.** The hidden tests are tried against the stubs once for each `airlock run`, not after every pool.
3. **Kept programs.** A reader keeps the program it wrote to work out the answers, and brings it up to date after a spec edit instead of writing it again.
4. **Pools at once.** An option to run a few groups of chunks (pools) at the same time, not one after the other. Added after Andy asked to explore it.

Changes 1, 2 and 4 leave what a reader is told, and what is compared, as they are. Change 3 does not, so it stays off until a trial with limits set in advance has passed.

## Why

From the game's ledger, 13 to 22 December (agreement lanes):

| | |
|---|---|
| Agreement | about 34 hours of stages, $514 |
| Building tickets | about 6 hours, $38 |
| Readers, one after the other | 21.2 hours; side by side they would have taken 12.0 |
| Reader spend on chunks that had been run before | 87% |
| Reader sessions that wrote a program of over 8 KB | 456 of 533 |

Since 19 December every pool has also ended by trying **all** the hidden tests against the stubs, about 7 to 9 minutes each time. That came to 9.9 hours; once for each `airlock run` would have been 2.5.

The 22 `airlock run`s from the afternoon of 19 December to 22 December took 22.4 hours from start to end. Changes 1 and 2 together would have made that a little over 10. (Runs that followed each other within three seconds are counted as one `airlock run`.) The last one, on draft 25, took 118 minutes; it would have taken about 55.

Change 3 is about money. That same run read only 175 cases again and cost $17.67, because in each of its six pools both readers read the whole specification and most wrote the game's rules out as a program, which was then thrown away.

## 1. Readers side by side

The readers of one round start together, each in its own sandbox as now, and `compare` waits for them all. Each is given the same bytes and the same prompt as now. Neither can see the other, or that there is another.

[Decision 11](https://github.com/floyda/airlock/blob/main/docs/decisions.md) turned this down because "readers in turn are seen by the cost limit as worker stages are". So the limit has to see both:

- **One limit for the run.** Each reader's watchdog compares `ticket_usd` with what the run had spent before the round plus what **all** its readers have spent so far. When it is reached, every reader is stopped. The run can go over by the cost of the calls in flight when it stops, now from two readers.
- **The meter.** It already adds up a run's sandboxes, so `hard_usd` holds with no change. Its limit of 8 calls in flight is for the run, so the readers share it. It keeps its figures by sandbox; its control address must now give them, so each reader's cost is recorded as its own.
- **One reader fails.** If the fault is one airlock answers by running the stage again, only that reader is run again and the others carry on. If the fault stops the run, the others are stopped too and what they spent is recorded.
- **The dashboard, `watch`, `report` and the replay** show readers that overlap. A run's time is the clock's, not the sum of its stages.

Agreement runs are never resumed, so nothing changes there.

Running whole pools side by side is change 4.

## 2. Stubs once for each `airlock run`

`airlock run --lane NAME` on an agreement lane runs its pools one after another in one process. Each pool goes on writing its scenarios and checking that the folder loads. The stubs, and the judge of the base branch, move to the end, after the last pool, on the folder as it then is.

- **The same check.** It is the same command on the same final folder, and it makes the same `stubs` record. What is lost is only the check of folders that the next pool was about to change.
- **A ticket is still never judged on untried tests.** A ticket run already refuses hidden tests with no passed record for their hash. If airlock is killed before the end, there is no record, and the ticket lane says to run `airlock stubs`.
- **A weak test.** Today the pool's scenarios are put back. Now every scenario this `airlock run` wrote is put back, the agreed answers stay, and `stubs-problems.txt` names the weak ones as now. So one weak test undoes more scenarios, but no reading is paid for again.
- **A run that ends early**, by a limit, a fault or `airlock stop`, still tries the stubs on what was written. `airlock stop --now` does not.

## 3. Kept programs

With a new lane key, `keep`, off unless set:

1. **Keep.** When a chunk or pool agrees, each reader's program is taken out of its sandbox as **one file of at most 1 MB**, checked for the credential, and kept in `.airlock/kept/<lane>/reader-<n>`. The host stores its bytes. It never unpacks, reads or runs them.
2. **Give back.** On the next spec edit, reader *n* is handed its own program, the change to the spec as a diff, and the specification. It is told to read the specification in full, bring the program up to date, and run it on **every** case. It is never handed another reader's program. A different model in the lane file means the program is thrown away.
3. **Read afresh.** A third reader, with no program and no diff, reads as one is read today. It takes every new case, every case whose answer the other two changed, every case the checker says the edit could touch, and at least 10% of the rest, chosen at random. Its model alternates between the lane's two. If these are more than one session can hold, more fresh sessions share them.
4. **Compare.** An answer is agreed only when everyone who answered the case gave the same one. If the fresh reader differs on any case, the programs are thrown away and the chunks concerned are read from scratch by two readers. If those split, the chunk is handed back, as now.

`airlock run --whole` ignores kept programs, as you should before a release.

### What could go wrong

- **A gap in the spec is hidden.** This is the main risk. An edit makes a rule unclear, but both programs still hold the old rule, so both give the same answer and nobody notices. Only a reader who has never seen the old spec can notice, which is why step 3 sends the touched cases to one.
- **An old mistake lives on.** If only one program has it, the readers split, as now. If both have it, only the fresh reader can find it. With a 10% sample, a mistake touching 22 cases is found about 9 times in 10, and one touching 5 cases about 4 times in 10. Reading from scratch before each release is for the rest.
- **A program that stores answers** instead of working them out. The prompt forbids it, and the fresh reader's cases would show it once the answers go out of date. airlock cannot check it directly, because the host does not open the file.

### What it might save

A guess, to be measured. Draft 25's last run cost $17.67. With kept programs it would need two updating sessions, one or two fresh ones and the checkers: perhaps $8 to $10. The saving is largest when an edit changes the answer format, which today means reading every case again.

## 4. Pools at once

`airlock run --lane NAME` splits the waiting chunks into pools and runs them one after another. A new lane key, `pools_at_once`, says how many may run together: 1 unless set, 4 at most. I recommend 3 for the game.

### What it would save

The same 22 `airlock run`s, worked out again from the ledger. This assumes a pool takes as long beside others as it does alone, which has not been measured.

| | All 22 | The nine with six or more pools | Draft 25's last (six pools) |
|---|---|---|---|
| As they were | 22.4 h | 16.7 h | 118 min |
| Changes 1 and 2 | 10.3 h | 7.0 h | 53 min |
| and two pools at once | 7.4 h | 4.7 h | 35 min |
| **and three** | **6.4 h** | **3.9 h** | **31 min** |
| and four | 6.0 h | 3.5 h | 27 min |
| and eight | 5.3 h | 2.9 h | 24 min |

After three there is little left to gain: the stubs still run once at the end, and the slowest pool sets the pace. An `airlock run` of one pool gains nothing.

It saves time, not money. The same readers read the same cases.

**Pools, not single chunks.** Every reader session reads the whole specification first, so a chunk on its own costs more than its share of a pool. On draft 25, a chunk alone cost $1.13 and $1.21, and a pool of six cost $3.42, about $0.57 a chunk. The chunks differ, so this is a guide only.

### What must change

- **Writing hidden tests takes turns.** Every pool writes into one folder, checks that the whole folder loads, and puts its own files back if it does not. Two pools doing that at once could each see the other's half-written files. One lock covers write, check and put back. It takes seconds once change 2 has moved the stubs to the end.
- **The stubs wait for every pool**, then run once as in change 2.
- **Setting up the credential takes turns.** Every reader's start updates the same OpenShell provider, and an update is refused if another got in first. Change 1 needs this too.
- **Stopping stops them all.** `airlock stop --now` and Ctrl-C reach one run today. They must end every pool's readers. A plain `airlock stop` starts no new pool and lets those running end.
- **Following the lane** waits for every pool before it decides what to do next.

Some parts already allow it, from reading the code: each run has its own lock, folder, meter key and limit of 8 calls in flight; the ledger takes one writer at a time; and one run's clean-up leaves alone a sandbox that another live run owns.

### What could go wrong

- **More is lost when something stops.** If one pool hits its limit, no new pool starts, but the others are already going. They are let finish, since their answers are good. If the subscription's allowance or the day's limit runs out, all of them stop, and an agreement run cannot be resumed. With the game's $5 limit for a run, that is up to about $15 with three, against $5 today.
- **The subscription's five-hour allowance.** A batch uses the same amount, only sooner. The game's busiest five hours so far came to $53 by the meter, and no run in its ledger was stopped by the allowance. Three pools of draft 25's size came to about $10. A limit on calls each minute could still show up: the real check looks for it.
- **The Mac.** Three pools with two readers each is six sandboxes at once, where there has been one. How much memory that takes is not known. The real check measures it, and `pools_at_once` is lowered if the Mac cannot hold them.

## How we prove it does no harm

"Harm" is one of three things, worst first:

- **A wrong answer is agreed.** It becomes a hidden test that fails good work. Nobody is told.
- **A gap in the spec is missed.** The readers agree when they should have split.
- **More false alarms.** The readers split when nothing is wrong, and a person's time is spent.

### The answer key

We already have one. All 1,792 of the game's cases are agreed on draft 25 of its spec (`8dd8c7a`), and the operator checked them against a simulator written separately: 1,273 played hours and 172 views, with no difference. Draft 24's agreed answers are in the hidden tests' git history. So a trial can replay the real edit from draft 24 to draft 25 and mark every answer. Trials run in a copy of the folders with their own ledger; the game's own answers and tests are not touched.

### Change 1: side by side

| Check | Passes when | Cost |
|---|---|---|
| Tests with stand-in readers | Every test listed below passes | none |
| Same input | The bytes and prompt each reader is given are the same as when they run in turn | none |
| Real pools of draft 25's cases (the three in change 4's check) | No agreed answer differs from the answer key | see change 4 |
| One pool with a $1 limit | Both readers stop, and the run goes over by no more than the calls in flight | about $1 |

### Change 2: stubs once

| Check | Passes when | Cost |
|---|---|---|
| Old way and new way on the same three chunks, with stand-in readers | Same hidden tests' hash, same `proved` list | none |
| A weak test planted in the **first** of three pools | It is caught, everything written is put back, and a ticket refuses to start | none |
| airlock killed after the second pool | A ticket refuses to start | none |

### Change 3: kept programs

**First, a free check before building anything.** The programs from draft 25's readers are in the saved records of their sessions. Run them in a sandbox with no network on all 1,792 cases and mark them with the answer key. This needs no model. If most of them cannot answer cases they were not written for, stop here: there is nothing worth keeping.

**Then the trial**, against today's way of reading:

| Check | How | Passes when |
|---|---|---|
| Wrong answers | Write programs on draft 24, update them to draft 25, answer all 1,792 cases | **No** wrong answer is agreed. Every difference from the key is looked at by hand |
| Hidden gaps | Six deciding sentences are taken out of a copy of the spec, one for each of six rules. Read the cases those rules decide (one pool), both ways, twice each | Kept programs catch at least as many gaps as today's way |
| A mistake in one program | Six wrong rules are put into one reader's kept program | All six split |
| The same mistakes in both | The same six are put into both programs | Reported, not passed or failed: it shows how good the fresh reader is |
| False alarms | Count the splits on the real draft 25 | No more than today's way gave on the same edit |
| Saving | Time and cost from the ledger | At least a third cheaper than the $17.67 run |

If any of the first three fails, `keep` is not released. The rules and sentences to be planted are written down and committed **before** the trial, so they cannot be chosen to suit it.

No wrong answer in 1,792 would mean the true rate is probably under 1 in 600. It cannot prove zero, and it is one product. The parcel demo's 220 cases are the second one to try before `keep` is recommended for other projects.

I expect the trial to cost $30 to $45. It is stopped at $50.

### Change 4: pools at once

| Check | Passes when | Cost |
|---|---|---|
| The same six pools in turn, then three at once, with stand-in readers that end in a different order each time, 50 times | Same agreed answers, same hidden tests' hash and same `proved` list every time | none |
| One pool of three writes scenarios that do not load | Only its own files are put back, and the other two pools' are whole | none |
| One pool of three is handed back | The other two agree, as they do in turn | none |
| `airlock stop --now` with three pools going | No sandbox is left, and each run records what it spent | none |
| Three real pools of draft 25's cases at once | No agreed answer differs from the answer key; no call is refused for going too fast; no pool takes more than a quarter longer than it did alone | about $10 |

The last check reads its cases in full, with changes 1 and 2 in place, so it is the real check of change 1 as well. If the answers are right but the pools are slowed, `pools_at_once` stays at 1 or 2 and nothing else changes.

### After it is switched on

- `airlock report` says how many cases the fresh reader read, and how many it disagreed on when the two kept programs had agreed. That second number is the harm we are watching for. Anything above 0 throws the programs away without being asked.
- `agreed.json` says for each case whether it was answered by a kept program, afresh, or both.
- Taking `keep` out of the lane file goes back to today's way at once. The agreed answers have the same form, so nothing has to be redone.

## Order

1. Changes 1 and 2, in two pull requests. No new images.
2. Change 4, which needs both. Then the real checks of 1 and 4 together, and a release.
3. The free check for change 3.
4. If it passes, build `keep`, off by default, and run the trial. Andy decides from its results.

## What merging approves

- Building changes 1, 2 and 4, and spending about $11 on their real checks. Without `pools_at_once` in its lane file, a lane still runs its pools in turn.
- Setting `pools_at_once: 3` on the game's agreement lanes if those checks pass.
- The free check for change 3, which starts a sandbox on the Mac.

It does **not** approve switching change 3 on, or the trial's cost.

## Questions for Andy

1. **May a reader be handed its own earlier program and the change to the spec?** Both are new to a reader. Recommended: yes for the trial only, and decide again from the results.
2. **May the trial spend up to $50?** Asked again when the free check is done, with a better figure.
3. **On a weak test, put back everything the run wrote?** Recommended: yes. The other way is to put back only the weak test's chunk, which then needs the stubs run again.

## Tests

Side by side:

- The readers of a round are given the same files and prompt as when they ran in turn.
- A reader's sandbox holds nothing of the other reader's.
- Two readers that together reach the run's limit are both stopped.
- Each reader's cost is recorded as its own when both spend at once.
- A reader that is lost is run again while the other carries on.
- A fault that stops the run stops every reader and records what each spent.
- A run's time is the clock's when its readers overlap.

Stubs once:

- A run of three pools tries the stubs once, on the folder the last pool left.
- A weak scenario from the first pool puts back every scenario the run wrote and keeps the agreed answers.
- A run killed before the stubs leaves no record, and a ticket refuses to start.
- A run that ends early at a limit still tries the stubs on what it wrote.
- The base branch is judged once, after the stubs.

Pools at once:

- Pools at once leave the same hidden tests and agreed answers as pools in turn.
- Two pools never write scenarios at the same time.
- A pool whose scenarios do not load puts back its own files and no other pool's.
- A pool stopped by a limit starts no new pool and lets the others end.
- Stopping now ends every pool's readers and leaves no sandbox.
- The stubs are tried once, after the last pool ends.
- A lane without `pools_at_once` runs its pools in turn.

Kept programs:

- A lane without keep hands a reader what it does today.
- A reader is handed its own program and never another's.
- The host stores a kept program without unpacking or running it.
- A kept program over 1 MB, or holding the credential, is not kept.
- A program is kept only from a run that agreed.
- The fresh reader is handed no program and no change.
- The fresh reader is given every new, changed and touched case and a sample of the rest.
- A fresh reader that differs throws the programs away and the chunks are read from scratch.
- A changed model throws that reader's program away.
