# airlock: one pool when the answer format grows

Proposed on 27 December 2026, from Andy's question about paying to check the older tests again on each version of the game. **Approved when merged**, as [What merging approves](#what-merging-approves) says.

When a product gains a feature, the answer format gains a field. Today that makes airlock read every older case again, so the game gives each new feature an agreement lane of its own, and each lane pays for its own readers. With this change a format that has only grown carries the older answers, so one lane can hold every chunk and one pool can read them.

## Why

Draft 36 of the game cost $103.30. Checking the older chunks again was $85.90 of it, and changed no answer.

| Draft | Lanes with older chunks | Older chunks cost |
|---|---|---|
| 30 | 5 | about $21 |
| 31 | 6 | about $24 |
| 32 | 7 | about $29 |
| 33 | 8 | about $36 |
| 34 | 9 | about $34 |
| 35 | 10 | $44.89 |
| 36 | 11 | $85.90 |

(From the ledgers on Andy's Mac. Draft 36 also paid for a reworded rule and for runs stopped at their limit, which are mended without airlock: see the game's `README.md`.)

Draft 35 shows the floor. Its checkers listed 19 of 3,193 older cases. With the 10% sample and second looks, its readers read about 460. Yet it took a pair of readers in every lane, and two in two of them, since the sample alone gives each lane something to read. A pair costs $2 to $8 whether it reads 11 cases or 300: it reads the whole specification and writes the rules out as a program first. The checkers cost only $4.25 of the $44.89.

## The change

### 1. A format that every agreed answer still fits carries them

Today a chunk whose answer format has changed at all is read whole (`format_changed`). Instead, when the format's hash differs from the one the chunk was agreed on, the host holds **every agreed answer of the chunk** to the format as it is now, with the format checker that `compare` uses: in a child process, with its time limit and no model.

- **Every answer fits**: the chunk goes to its checker as any stale chunk does. Its listed cases and its sample are read, and the rest are carried.
- **One does not, or the check fails or runs over**: `format_changed`, and the chunk is read whole, as now.

The new agreed record names the new format's hash, and `report` says `answer format changed; all N agreed answers fit it`.

This holds for the game. Its newest format accepts all 3,835 agreed answers, from all twelve lanes (checked on 27 December with `jsonschema`).

### 2. Say how near the change is to the limit

A change to the specification over 64 KB is never given to the checkers: every case is read. Draft 36's was 57 KB, and the lane would have said nothing. Reading all 3,523 older cases would have taken at least twelve pairs of readers.

- `airlock check` says how large the change is for the stale chunks, and warns above three quarters of the limit.
- The limit goes from 64 KB to 128 KB. That is about 30,000 tokens, and a checker reads it in parts already.

### 3. Show the checker what changed in the format

*Added on 28 December, agreed by Andy that day ("Yes add step 1 to 79").*

An old answer can fit the new format and still be out of date, when a new field is optional and that case should now have it. So when the format has changed, the checker is also handed:

- the change to the format, as a unified diff;
- the format as it is now, which readers are handed already;
- one more fixed paragraph, which tells it to list every case whose result should now hold a new or changed field.

It is still handed no answer. The older format is found by its hash in the git history of the folder that holds it. When it is in no commit, the chunk is read whole. All 56 of the game's chunks have theirs, and the largest change is 57 KB.

### What stays the same

What a reader or a worker is told, and what a checker is told when the format has not changed; how answers are compared; two different models; the 10% sample; a checker for each chunk; at most 300 cases to a session and two sandboxes at once. Nothing new crosses to any of them but what part 3 says. A reader is handed the newest format where it is now handed its lane's own.

## Moving the game to one lane

Once, on the Mac, with no model and nothing read:

1. Copy each `cases-*/chunk-*` and `answers-*/chunk-*` folder in `lights-out-holdouts` into `cases/` and `answers/`. No chunk's name is used twice.
2. Put the newest format at `cases/answer.schema.json`.
3. Keep the lane `lights-out-agree`, and take out the other eleven. The operator's scripts that name the old folders change with them.

The lane's limits would be $30 a run, with `hard_usd` at $40, since one run then does what twelve did. The day's limit stays.

New chunks are still agreed first, by name, before the older ones are paid for: a mistake in the new rules then costs one chunk and not a whole pool.

## What it might save

An estimate, to be measured by the trial.

| | Today | One pool |
|---|---|---|
| A quiet version, like draft 35 | $45 | about $17 to $22: the checkers, and two sessions of $6 to $8 |
| Draft 36 with the limit and the wording mended | about $52 | about $20 to $28 |
| A version that changes many older answers | about $70 | about $50 to $60 |

The saving is in sessions, so it is small when many cases must really be read. It also stops the cost growing by a pair of readers with each new feature.

## What could go wrong

- **The new format asks for something the older answers lack, and they fit all the same**, because the field is optional. The specification has to say when the field is there, so the change to it shows the checker. The sample is the second guard. An owner who wants every case read runs with `--whole`.
- **One session must know every feature.** Its program covers all of the rules, where today's covers its lane's. The company lane is the nearest we have: its readers, on games with nearly every feature, cost $6.60 for 101 cases and agreed them all. The trial is to find out.
- **A mistake in one reader's program touches chunks from every feature.** The two models still have to agree on each case, and a chunk that does not agree is handed back alone.

## Turned down

- **A pool over several lanes.** It would save the same, but a run would have several lanes' settings, limits and folders. The lanes exist only because of the format rule, so the rule is what to mend.
- **No sample, or a smaller one.** `sample: 0` would have brought draft 35 to about $17 with no change to airlock. But the sample caught a case the checker missed on 24 December. In one pool it costs little to keep.
- **One checker for several chunks.** Andy turned this down on 23 December.
- **Kept programs** (change 3 of the faster agreement note). Still on hold: it changes what a reader is told, and this does not.

## How we prove it does no harm

Without a model: the tests below, and the move done on a copy of the game's folders, after which `airlock check` must name every chunk as stale and to be checked first, and none to be read whole.

Then two paid steps on the Mac, each asked for by itself. *Changed on 28 December: the checkers are now tried alone first, and mistakes are planted for them to find.* Both run from this branch, in a copy with its own ledger, **before the airlock pull request is merged**, so what they find is mended in the same pull request.

Both replay the edit from draft 34 to draft 36 as one pool. That change is about 80 KB, more than the old limit let a checker see. Two mistakes are planted in the new specification, written down with the cases they change before anything runs:

- **A new optional field** that some of the older answers should now have.
- **A number changed in a table**, the kind of edit a checker has missed before.

A copy of the game's engine with the same two changes gives the right answer to every case, at no cost. The two are picked so that together they change 20 to 60 cases, in at least four features.

**Step A: the checkers alone.** No reader is started. About 50 checkers at about $0.12 to $0.15 each: about $7, stopped at $10.

| Check | Passes when |
|---|---|
| Cases the two planted changes alter | Every one is on a checker's list |
| Cases listed in all | Counted and reported. If over half, the saving is smaller than hoped, and Andy is told before step B |

If a checker misses one, we mend that and try again before any reader is paid for.

**Step B: the whole run**, with readers.

| Check | Passes when |
|---|---|
| Wrong answers | Every answer the readers agree in the run is the engine's |
| The planted changes | Every case they alter has its new answer |
| Handed back | No chunk, or only one where the wording is at fault |
| Cost | Under $28 |

I expect step B to cost $18 to $28. It is stopped at $35.

### What the trial showed (28 December)

**Step A** did not pass the first time: the checkers listed 72 of 75 changed cases. One had never been shown the line that mattered. The change is now handed over in small parts, and the host checks that every line was shown. Two new mistakes were planted, and the checkers then listed 99 of 100, for $9.58 over two runs.

**Step B** was not finished. It reached its $35 stop, was carried on to $47 with Andy's agreement, and lost one reader when the Mac's lid was closed.

| Check | Result |
|---|---|
| Wrong answers | None. 39 of the 49 chunks were agreed, 2,532 answers, all of them the engine's |
| The planted changes | The checkers listed 124 of 125. The 10% sample caught the other one, which was partly luck |
| Handed back | None. The readers never disagreed. 10 chunks were not agreed, because the second reader was cut off; the first had all of their cases right |
| Cost | **Over the $28.** $47.09 was spent. A run with nothing cut off would cost about $37 to $40: $13 for the checkers and $4 to $12 for each of three pairs of readers |

- **The estimate was low** because a pair of readers can cost three times what another does for as many cases. It depends on how much of a simulator they write.
- **A sentence that changes no rule is dear.** The trial left out one that draft 36 had added about how the harness wears. With it, the checkers listed about 1,330 cases. Without it, 265.
- **A checker needs more than the lanes' $0.30** on a large change. The trial allowed $0.60.

After the game moves to one lane, its first version is run with `sample: 0.2`, and the usual 10% after that.

## What merging approves

- Building changes 1 and 2 in airlock. (Change 3 was agreed on 28 December.)
- **Not** either step of the trial: Andy is asked before each.
- **Not** moving the game's lanes: that waits for the trial to pass.

## Tests

- A chunk whose agreed answers all fit a changed format is checked, and only its touched cases are read.
- A chunk with one agreed answer that does not fit the changed format is read whole.
- A format check that fails or runs over reads the chunk whole.
- The agreed record of a carried chunk names the format as it is now.
- Chunks agreed on different formats are read in one pool.
- The ledger and the report say how many answers were held to the new format, and never a case.
- `check` says how large the change to the specification is, and warns near the limit.
- A change between 64 KB and 128 KB is given to the checkers.
- The checker is shown what changed in the format, and no answer; when the format has not changed, it is told nothing of it.
- An older format is found after its chunk has moved to another folder, and a chunk whose older format is in no commit is read whole.

## Left for later

**A default value for older answers that do not fit** (Andy's question, 28 December). When every answer must hold a new field, no old one fits, and all are read again. airlock could instead fill in a value that the specification gives as the default. It is not needed for the game, whose new fields are optional. It would need three guards: the default is stated in the specification; the report says how many answers were filled in; and the sample includes some of them, with the whole chunk read again if one differs. No reader would have agreed those values, so it needs a note of its own.
