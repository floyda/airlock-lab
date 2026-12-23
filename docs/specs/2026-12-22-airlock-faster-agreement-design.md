# airlock: faster agreement, and how we prove it does no harm

Proposed on 22 December 2026, from Andy's question about getting more through airlock. **Approved when merged**, as [What merging approves](#what-merging-approves) says. Andy's condition: "we need to make sure we have a good way to test it and prove that it hasn't had a negative affect."

Four changes, each on its own:

1. **Side by side.** The readers of a run work at the same time, not one after the other.
2. **Stubs once.** The hidden tests are tried against the stubs once for each `airlock run`, not after every pool.
3. **Kept programs. On hold.** A reader keeps the program it wrote to work out the answers, and brings it up to date after a spec edit instead of writing it again.
4. **Fuller sessions.** After a spec edit, check every chunk first, then hand all the touched cases to one pair of readers, where today each pool of a few chunks has a pair of its own.

Change 4 took the place of an earlier idea, to run several pools at once, after Andy said that more sandboxes will not go far on his Mac: "scaling inside them might be the answer". The ledger says he is right. No change here needs more than two sandboxes at a time.

Changes 1, 2 and 4 leave what a reader is told, and how answers are compared, as they are. Change 3 does not. Change 4 saves more than change 3 was expected to, so 3 waits until 4 has been used for a while.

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

Changes 3 and 4 are about money. That same run read only 175 cases again and cost $17.67, because in each of its six pools both readers read the whole specification and most wrote the game's rules out as a program, which was then thrown away.

## 1. Readers side by side

The readers of one round start together, each in its own sandbox as now, and `compare` waits for them all. Each is given the same bytes and the same prompt as now. Neither can see the other, or that there is another.

[Decision 11](https://github.com/floyda/airlock/blob/main/docs/decisions.md) turned this down because "readers in turn are seen by the cost limit as worker stages are". So the limit has to see both:

- **One limit for the run.** Each reader's watchdog compares `ticket_usd` with what the run had spent before the round plus what **all** its readers have spent so far. When it is reached, every reader is stopped. The run can go over by the cost of the calls in flight when it stops, now from two readers.
- **The meter.** It already adds up a run's sandboxes, so `hard_usd` holds with no change. Its limit of 8 calls in flight is for the run, so the readers share it. It keeps its figures by sandbox; its control address must now give them, so each reader's cost is recorded as its own.
- **One reader fails.** If the fault is one airlock answers by running the stage again, only that reader is run again and the others carry on. If the fault stops the run, the others are stopped too and what they spent is recorded.
- **The dashboard, `watch`, `report` and the replay** show readers that overlap. A run's time is the clock's, not the sum of its stages.

Agreement runs are never resumed, so nothing changes there.

Two sandboxes at once is one more than today. The first real check measures the Mac's memory. If it cannot hold two, the readers go back to taking turns.

## 2. Stubs once for each `airlock run`

`airlock run --lane NAME` on an agreement lane runs its pools one after another in one process. Each pool goes on writing its scenarios and checking that the folder loads. The stubs, and the judge of the base branch, move to the end, after the last pool, on the folder as it then is.

- **The same check.** It is the same command on the same final folder, and it makes the same `stubs` record. What is lost is only the check of folders that the next pool was about to change.
- **A ticket is still never judged on untried tests.** A ticket run already refuses hidden tests with no passed record for their hash. If airlock is killed before the end, there is no record, and the ticket lane says to run `airlock stubs`.
- **A weak test.** Today the pool's scenarios are put back. Now every scenario this `airlock run` wrote is put back, the agreed answers stay, and `stubs-problems.txt` names the weak ones as now. So one weak test undoes more scenarios, but no reading is paid for again.
- **A run that ends early**, by a limit, a fault or `airlock stop`, still tries the stubs on what was written. `airlock stop --now` does not.

## 3. Kept programs (on hold)

Merging this note approves nothing in this section. It is kept for later: change 4 brings draft 25's last run to about $5.60, where this was guessed at $8 to $10.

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

## 4. Fuller sessions

### What a reader's money and time go on

A reader reads the whole specification, writes the rules out as one program, and runs the program over the cases. The first two are nearly all of the cost, and they are the same for 20 cases as for 300. From the game's ledger since 19 December:

| Cases in the session | Mean cost, reader 1 and reader 2 | Mean minutes, reader 1 and reader 2 |
|---|---|---|
| 15 to 29 | $0.85 and $1.59 | 3.4 and 2.9 |
| 30 to 59 | $0.74 and $1.86 | 3.0 and 3.7 |
| 60 to 99 | $0.72 and $1.90 | 3.1 and 4.2 |
| 200 to 316 | $0.75 and $1.97 | 4.3 and 5.2 |

So a session that is not full is mostly wasted. After a spec edit they are never full: a pool is filled by the size of its **whole** chunks, before the checkers have said which cases the edit touches. Draft 25's last run read 175 cases in six pairs of sessions. One pair could have read them all.

### The change

1. `airlock run --lane NAME` becomes one run over every waiting chunk. The checkers go first, one for each chunk as now, two at a time.
2. The touched cases, the 10% sample, and every case of a chunk that must be read whole are then shared out among **as few pairs of readers as can hold them**: at most the lane's `chunk_kb` of cases, and at most 300 cases (the most tried so far is 316). More than one pair take turns.
3. Each chunk is compared, agreed or handed back on its own, as now.

A reader is given the same prompt, the same folders and the same kind of cases as in a pool today.

### What it would save

The five `airlock run`s since 20 December that began with checkers and went to the end:

| | Time | Readers and checkers |
|---|---|---|
| As they were | 8.4 h | $85 |
| Changes 1 and 2 | 3.7 h | $85 |
| and fuller sessions | 2.6 h | $32 |
| and checkers two at a time | 2.1 h | $32 |

Draft 25's last run would go from 118 minutes and $17.67 to about 28 minutes and $5.60. These take $2.72 for a pair of sessions, the average of the full ones.

When every case must be read again, because the answer format changed, sessions are already nearly full and this saves little.

### What could go wrong

- **Fewer looks at the spec.** Six pairs of readers are six chances to stumble over an unclear rule; one pair is one. Each case is still read by two readers, and when every case is read again today a pair already holds about 200 on average and up to 316. So this is no thinner than a full reading is now, but it is thinner than a reading after an edit is now. It is still the main risk, so the check below plants gaps to measure it.
- **One bad session spoils more.** A reader that goes wrong spoils up to 300 cases, not 30. They are read again for about $2.70.
- **The run's limit.** One run now holds the cost of all the checkers (up to $0.30 a chunk) and the readers. The game's $5 would stop it. Its agreement lanes need `ticket_usd: 8.00` and `hard_usd: 12.00`. A run like draft 25's last then costs less in all, but one that goes wrong can lose $8 where a pool lost $5.

### Subagents and agent teams

Andy asked whether the agent inside a reader's sandbox could start others and gather their work in one place.

- **Agent teams cannot be used.** [Claude Code's documentation](https://code.claude.com/docs/en/agent-teams) says that with `-p`, which is how airlock runs every worker, "Claude doesn't spawn teammates". They are also experimental.
- **[Subagents](https://code.claude.com/docs/en/sub-agents) would work**, and take no more sandboxes. airlock does not offer readers the tool for them today. But the work does not split: one program answers 300 cases as easily as 30. A subagent starts fresh, so it would read the whole specification again. A fork starts with what its parent has read, but there is only one program to write.
- **Two subagents can never be the two readers.** They would share a parent and a folder, so their agreeing would prove nothing.
- **A model never writes the hidden tests.** airlock compares the answers and writes the tests itself, outside any sandbox. Readers already write all their answers to one place, `/sandbox/answers`.

Subagents would be worth another look for a product whose cases need judgement one by one, where no program can answer them.

### Turned down: more sandboxes at once

Three pools at once would have brought draft 25's last run to about 31 minutes, with six sandboxes and no money saved. Fuller sessions do as well with two.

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
| Real readers on draft 25's cases (change 4's replay) | No agreed answer differs from the answer key, and the Mac's memory holds two sandboxes | see change 4 |
| One pool with a $1 limit | Both readers stop, and the run goes over by no more than the calls in flight | about $1 |

### Change 2: stubs once

| Check | Passes when | Cost |
|---|---|---|
| Old way and new way on the same three chunks, with stand-in readers | Same hidden tests' hash, same `proved` list | none |
| A weak test planted in the **first** of three pools | It is caught, everything written is put back, and a ticket refuses to start | none |
| airlock killed after the second pool | A ticket refuses to start | none |

### Change 3: kept programs (on hold)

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

### Change 4: fuller sessions

| Check | Passes when | Cost |
|---|---|---|
| Today's pools and fuller sessions on the same chunks, with stand-in readers and checkers | Every case is given to both readers once; same agreed answers and same hidden tests' hash | none |
| One chunk of ten is handed back | The other nine agree, and only that one is waiting | none |
| Replay the real edit from draft 24 to draft 25 | **No** agreed answer differs from the answer key, and it costs under $9 | about $6 |
| Hidden gaps: six deciding sentences are taken out of a copy of the spec, and one full session pair reads 300 cases that include the ones those rules decide | All six gaps show, as a split or as undecided | about $3 |

The sentences to take out are written down and committed before the check. If a gap is missed, nothing is released until the same cases have been read in today's small pools too, to see whether they miss it as well. That would cost about $15, and Andy is asked first.

### After it is switched on

- For changes 1, 2 and 4, `airlock report` says how many cases each session held and what each pair cost, so a rise in splits or in hand-backs can be set against the size of the sessions.
- For change 3, if it is ever built: the report says how many cases the fresh reader disagreed on when the two kept programs had agreed. Anything above 0 throws the programs away. `agreed.json` says for each case whether it was answered by a kept program, afresh, or both. Taking `keep` out of the lane file goes back to today's way at once.

## Order

1. Changes 1 and 2, in two pull requests. No new images.
2. Change 4, which needs both.
3. The real checks of 1 and 4 together, then a release.
4. Change 3 only if agreement still costs too much after that, and only when Andy asks for it.

## What merging approves

- Building changes 1, 2 and 4, and spending about $10 on their real checks. These start sandboxes on the Mac.
- If those checks pass, raising the limit of one run on the game's agreement lanes from $5 to $8, and the meter's from $7.50 to $12. The day's and the week's limits stay as they are.

It does **not** approve any part of change 3.

## Question for Andy

**On a weak test, put back everything the run wrote?** Recommended: yes. The other way is to put back only the weak test's chunk, which then needs the stubs run again.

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

Fuller sessions:

- Every touched, sampled and new case is handed to both readers exactly once.
- Cases that fit one session are read by one pair of readers.
- Cases over the limit are split into the fewest sessions that hold them.
- A chunk that must be read whole has every case read, beside the touched cases of others.
- One chunk handed back leaves the others agreed.
- No more than two sandboxes are ever open at once.
- The checkers' cost and the readers' cost are both counted in the run's limit.

Kept programs, if they are built:

- A lane without keep hands a reader what it does today.
- A reader is handed its own program and never another's.
- The host stores a kept program without unpacking or running it.
- A kept program over 1 MB, or holding the credential, is not kept.
- A program is kept only from a run that agreed.
- The fresh reader is handed no program and no change.
- The fresh reader is given every new, changed and touched case and a sample of the rest.
- A fresh reader that differs throws the programs away and the chunks are read from scratch.
- A changed model throws that reader's program away.
