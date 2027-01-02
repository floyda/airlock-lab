# airlock: a map picks the older tests, before the checker

Proposed on 29 December 2026, after a free spike that Andy asked for. **Approved when merged**, as [What merging approves](#what-merging-approves) says: the plan and three choices, not a paid run and not a build. **Not being built:** its trial failed twice, as [What the trial showed](#what-the-trial-showed-29-december) says. Marks by whoever writes the change were tried next, as a report only, and passed. What is to be built is in [the design note of 1 January 2027](2027-01-01-airlock-map-of-marks-design.md), which replaces this one.

After an edit to the specification, airlock asks a cheap model, the *checker*, which older tests the edit could alter. It shows the checker every older test, so the bill grows with the product. This note puts a sieve in front. A map of which code each test uses picks the tests the edit could reach, and the checker looks only at those.

## An example, followed through

Draft 28 of the game cut the daily price of two tools, *write-ups* and *house rules*, from $10 to $0. 61 of 1,914 older answers changed.

| Step | Today | With the sieve |
|---|---|---|
| 1. Mark | Nothing | One model reads the edit and the game's code. It marks the places the edit touches: where bills are paid, and where the screen lists prices |
| 2. Trace | Nothing | Every older test is played once, in a sealed sandbox with no model. airlock keeps the tests that use a marked place: 1,006 of 1,914 |
| 3. Check | 30 checkers, one for each chunk, look at all 1,914 | 9 checkers look at the 1,006 |
| 4. Sample | 1 in 10 of the tests left alone are read again, wherever they are | As many are read, but most come from the 1,006, where a mistake would be |
| 5. Read | Two readers answer what was listed and sampled | The same |

In draft 28 the checkers missed ten changed answers, which were found by hand. **The sieve would not have mended that by itself.** All ten were among the 1,006, but a checker could still have left them off its list. Step 4 is what gives a better chance of catching them.

## What the spike showed

19 past versions of the game were replayed. The marks were written from the edit alone, before any scoring, by a Claude session that knew how many answers had changed and not which. The pass marks are those of [the map's design note](2026-12-28-airlock-spec-map-design.md).

| Measure | Passes when | Result |
|---|---|---|
| Changed answers the map did not pick | None | None of 1,025 |
| Tests the map picked | Under half, for at least half of the versions | Under half in 11 of 19 |

- **It is narrow when a version adds, and wide when it changes the core.** Seven of the last eight versions picked 14% to 17%. A change to how bills are paid picked 95%. No design avoids that.
- **Conditions failed.** Some marks were also tried with an "only when" written by hand, such as "only when the company has the tool". That missed 15 changed answers, so this note does not use them.
- **The map alone would not save reading.** In the 16 versions where `recheck` was on, airlock read 7,520 older tests again. The map picks 11,854. It has to stand before the checker, not replace it.

**A correction.** The first report of the spike said 12 of 19, and 15% for draft 36. Draft 36 had also reworded a rule on how the agents' instructions wear out. I had left it unmarked, because its meaning had not changed. The map's design note turned that shortcut down, rightly: if the judgement is wrong, only the sample stands behind it. With it marked, draft 36 picks 53%. The rule below is therefore that **every edited sentence is marked, reworded ones too**. I have checked the last eight versions for this, and not the eleven before them.

**What it does not prove.** The marks came from one Claude that knows the game well. One mark's name was corrected after the first scoring. About ten versions could not be used, because a script had rewritten most of their older tests. The trial below is there to answer this.

## The change

A new optional setting, `sieve`, inside `recheck`. It works inside the agreement run, so there is no command to remember.

### 1. Mark

One worker, the *marker*, in a fresh sandbox, once for each older specification the chunks were agreed on.

- **It is handed** the change to the specification, the specification as it is now, and the product's code on its base branch.
- **It is never handed** a test, an answer or an agreed result.
- **It writes** a list of places in the code, each a file and a function, with the edited sentence that led there. A new feature is marked at the old places it joins. It may also mark "inputs that are refused", since a new kind of input was refused before.
- The host checks that every place exists, and that every edited sentence has a place or a reason for having none. The reasons are shown to the owner.

### 2. Trace

Each older test is played in a test sandbox, which has no network and no model. A command that the project's owner keeps beside the hidden tests says which places each test used. The host never runs the product, and treats what comes out as data: known test ids and known places only.

A test is picked when:

- it used a marked place; or
- its result there is not its agreed answer, since the code then cannot speak for it; or
- there is no trace of it.

### 3. Check, in packs

The picked tests go to checkers in packs of at most 120, whichever chunk they are from. That is about the largest chunk in the game today (115 tests), so no checker has more to look at than one has now. Without packs the sieve saves little: in the last eight versions the picked tests were spread over about three quarters of the chunks.

### 4. Sample where a mistake would be

The sample stays the same size. Three quarters of it comes from tests that the map picked and the checker did not list, or more when the map picked more than three quarters. The rest comes from tests the map left out, to keep the map honest.

| | One changed answer the checker missed | One changed answer the map missed |
|---|---|---|
| Today | 10% chance of being caught | No map |
| A version that picks 15% | about 50% | about 3% |
| A version that picks half | about 15% | about 5% |

The last column is the price. It is why the map must show that it misses nothing before it is turned on.

When a sampled answer from outside the map has changed, the map was wrong. The run then drops it and gives every remaining test to the checkers, as today.

### When anything fails

The marker stops, a place does not exist, or the trace cannot be made: the run goes on as if there were no sieve. A failure never leaves a test out.

## What it might save

An estimate, from checkers at $0.25 to $0.35 each.

| | Checkers today | With the sieve |
|---|---|---|
| A version that adds a feature | about 50, or $12 to $17 | 3 to 5, or $1 to $2, and the marker |
| A version like draft 36 | about 50, or $12 to $17 | 16, or $4 to $6, and the marker |

- **The marker's cost has not been measured.** I would cap it at $1.50.
- **The readers' bill hardly changes.** It is the larger part of a version, so this is a saving of roughly $10 on a version that costs about $40.
- The number of checkers would follow the size of the edit, and no longer the number of tests.

## Three choices, with what I recommend

1. **A checker may be given tests from several chunks.** Andy turned this down on 23 December as riskier. I recommend it here, with the cap of 120 tests, because the saving depends on it.
2. **A model that helps choose tests may read the product's code.** This is new. The map's design note turned down using the engine to tell *readers* which rules a case meets, because they would then depend on the work they check. Here no reader or checker is told anything about the code or the map. The code only helps decide which tests are looked at again. The risk left is a test that is wrongly left alone.
3. **Most of the sample moves to where the map points.** It catches the checker's mistakes better, and the map's mistakes less well.

## How we prove it

1. **A blind trial of the marker.** Run it on the 11 versions from draft 14 to draft 28 in the spike, which hold 1,022 of the 1,025 changed answers. It knows nothing of the game or of the results. At most $16.50, at the $1.50 cap, and asked for by itself.
2. **Report only.** If that passes, build the sieve so that it can be set to `report`. It then says what it would have left out, and changes nothing. Use it on the game's next two versions.
3. **Turn it on**, if both versions pass.

| Check | Passes when |
|---|---|
| Changed answers the map did not pick | None, in every step |
| Tests picked | Under half, for at least half of the trial's versions |
| The marker's cost | Under $1.50 a version |

One missed answer stops it. We look at why before anything else is paid for.

Draft 37 is no test of the map. It adds a feature that older games do not have, and I already know that the answers it changes are those for new games.

### What the trial showed (29 December)

**It did not pass.** The marker missed nothing, but it marked too much for the sieve to save anything. All 19 versions were run, not only the 11 above, because the money allowed it and the newer versions were needed for a fair second check. It cost $5.43.

| Check | Passes when | Result |
|---|---|---|
| Changed answers the map did not pick | None | None of 1,025. In 12 versions every test was picked, so a miss was impossible there |
| Tests picked | Under half, for at least half of the versions | **Failed.** Under half in 2 of 19. 35,858 of 38,057 tests in all (94%) |
| The marker's cost | Under $1.50 a version | $0.06 to $0.68, $0.29 on average |

- **Where a version changed numbers in old rules, it did about as well as the spike.** Drafts 15, 17, 19, 20 and 23 picked 46% to 82%, and missed none of their 881 changed answers.
- **Where a version added a feature, it picked nearly everything.** It marked the places a new feature joins, such as the code that reads the game file, and nearly every test uses those.
- **So the spike's good result came partly from its author.** Those marks picked 15,153 tests (40%). They left out places where a new feature joins, on the judgement that older tests do not have the feature.

### The second try (29 December)

Andy approved one more try, at most $8, with the sieve dropped if it failed. The marker was also told that older tests cannot hold anything the change adds, so a feature that only happens for something new touches no older test. Nothing else changed but the cost stops. **It did not pass either.** It cost $4.26 for the same 19 versions.

| | First try | Second try |
|---|---|---|
| Changed answers the map did not pick | None of 1,025 | None of 1,025 |
| Tests picked | 35,858 of 38,057 (94.2%) | 35,698 of 38,057 (93.8%) |
| Versions under half | 2 of 19 | 2 of 19 |
| Average cost | $0.29 a version | $0.22 a version |

- **The added fact changed little.** 15 of the 19 versions picked exactly as many tests as before.
- **It picked 99% or 100% in the seven versions where no older answer had changed.**
- **Tests of refused inputs are not the main cause.** Scored again as if the marker had left them out, it still picks 91%.
- This try was less blind than the first: it used the same versions, and its added fact came from the first try's result.

**The sieve with a model for a marker is dropped.** airlock keeps its checkers and its random sample as they are. The idea works on paper, since marks by someone who knows the game picked 40% and missed nothing, but a model that does not know the product marks too widely.

### What is tried next: marks by whoever writes the change

Andy agreed this on 29 December. On the game's next version, the Claude session that writes the rule change also writes its marks, since it knows the change best. **It is a report only.** No test is skipped, airlock is told nothing about it, and there is no paid run. The steps are in `factory/lights-out/README.md`, and `factory/lights-out/tools/marks.mjs` does the counting.

- The marks are committed before the agreement run, so they cannot be fitted to its result.
- Afterwards they are held against the answers that really changed. The pass marks are the same: none missed, and under half of the tests picked.
- The checkers and readers stay as they are, and know nothing of the marks. The session that writes a rule must not be the only one to say what it touches.
- After two versions Andy decides whether airlock gets the sieve, with these marks in place of the marker's. One missed answer ends it.

## Turned down

- **The map in place of the checker.** It would have read 11,854 tests where airlock read 7,520.
- **"Only when" conditions.** They missed 15 changed answers.
- **Leaving a reworded sentence unmarked.** See the correction above.
- **Andy writes the marks by hand.** It would be one more step to forget, and it asks the owner to know the code.
- **Labels in the specification as the only map.** They are still worth having. But by shared names, a rule that changes `cash` reaches 2,696 tests where the trace reaches 67.

## Limits

- It fits a product whose tests each play one input through a program that can say which code it used. A project without such a command leaves `sieve` out, and nothing changes.
- A rule that was never built has no place in the code. The marker must then mark where it should have been.

## What merging approves

- The plan, and the three choices above.
- Getting the marker's trial ready, which is free.
- **Not** the paid trial: Andy is asked before it.
- **Not** building it in airlock: that waits for the trial to pass, and for airlock 0.7.0 to be tagged.

## Tests, when it is built

- The marker is handed the change, the specification and the code, and no test, answer or agreed result.
- A place that does not exist, or an edited sentence with neither a place nor a reason, sends every test to the checkers.
- A test with no trace, or whose result is not its agreed answer, is picked.
- The product is traced only in a sandbox with no network, and never on the host.
- A pack holds at most 120 tests, all agreed on the same specification and answer format.
- A checker and a reader are told nothing about the map.
- The sample is as large as before, and part of it always comes from outside the map.
- A changed answer from outside the map drops the map for that run.
- With `report`, the same tests are read as with no sieve.
- The ledger and the report give counts, and never a test.
