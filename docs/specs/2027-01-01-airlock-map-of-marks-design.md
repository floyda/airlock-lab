# airlock: a map of marks picks the older tests to check

Proposed on 1 January 2027. Andy chose to build the map that day, after a practice exam. **Approved when merged**, as [What merging approves](#what-merging-approves) says. It replaces [the map sieve's note](2026-12-29-airlock-map-sieve-design.md), whose marks were to come from a model.

After a rule of the specification changes, airlock must find the older tests whose answers may have changed. Today a *checker*, a cheap model, is shown every older test. With this change, whoever writes the rule also says which functions of the product it touches. These are *marks*. airlock plays every older test, sees which functions each one runs, and shows the checkers only the tests that run a marked one.

## An example, followed through

The game's rule "a junior is paid $120 a day" becomes $140.

| Step | Who | What happens |
|---|---|---|
| 1. Mark | Whoever changes the rule | Marks `wageOf`, which pays the wage, and `fire`, which pays someone off |
| 2. Hold the marks to the change | airlock, no model | Every edited passage has an entry, so nothing was forgotten |
| 3. Play | airlock, no model | Plays all 4,788 older tests on the game as it is. 2,498 run a marked function |
| 4. Check | 21 checkers, not 71 | Look at the 2,498 and list those the change could alter |
| 5. Sample | airlock | Adds 1 in 10 of every test the checkers did not list, those the map left out included |
| 6. Read | Two readers | Work out the answers afresh, as today |

In the exam this change altered 1,899 answers, and all of them were among the 2,498.

## What we know

| Trial | Older answers changed | Missed | Tests picked |
|---|---|---|---|
| 19 past versions, marks written afterwards | 1,025 | 0 | 40% |
| Drafts 38 and 39, marks written before the run | 46 | 0 | 15% |
| Practice exam: 8 pretend changes, marks by fresh Claudes that were not given the counts | 13,656 | 0 | 45% |

Two limits. Each exam change was one small change. And drafts 38 and 39 changed the same 23 tests for the same reason.

## A fault found while planning this

**The tool that counts which functions a test runs was leaving some out.** Node folds small, busy functions into the ones that call them, and its count then loses them. I held it against counters written into all 828 top-level functions of the game. Of the 413 that the tests run, 17 were undercounted, in 3,526 of 4,782 tests. A mark on `isPerson` would have picked 1,253 tests. It should pick 3,692.

- **No result above changes for draft 39 or the exam.** None of their marks was on such a function, and I counted both again. The 19 past versions and draft 38 were not counted again. They too missed nothing.
- **It is fixed here** in `factory/lights-out/tools/marks.mjs`, by turning that folding off. The count then agrees with the counters in every test.
- **airlock's own way does not have the fault.** It starts the product afresh for each test, so no function gets busy enough to be folded. See [Play](#3-play).

## The change

**The map turns itself on.** Andy asked on 2 January that it not be a manual step. Every agreement lane with `recheck` uses it when all of these hold, and otherwise goes on as today:

| What must hold | Why |
|---|---|
| The rule change has its marks | They say what to pick |
| More than 120 older tests are to be checked | Fewer fit one checker already, so there is nothing to save |
| A product is on the ticket lane's base branch | There must be something to play |
| airlock can trace the product's language | See [Play](#3-play) |
| The trial has passed | See [Play](#3-play) |

`airlock check` and the run's report say whether the map was used, and if not, which of these was missing. Nothing has to go in the lane file. These settings are for the exceptions:

```yaml
recheck:
  model: claude-sonnet-5-5
  usd: 0.60
  map: off          # never use it
  # or:
  map:
    lane:  NAME     # only when several ticket lanes use these hidden tests
    marks: PATH     # when they are not in marks.json beside the cases folder
    trace: PATH     # the owner's own tracer, for a language airlock can't trace
```

### 1. Marks

One file, kept beside the hidden tests and never in the specification, since readers are handed that folder.

```json
{"edits": [
   {"edit": "3f9a1c", "places": ["moments:wageOf", "moves:fire"], "why": "a junior's daily wage"},
   {"edit": "b20d77", "places": [], "why": "an example in words; it decides no answer"}],
 "refused_inputs": false}
```

An *edit* is one unbroken passage of changed lines, named by a hash of its words. Drafts 36 to 39 had 12 to 18 each.

**A skill tells the agent how to write them.** Andy raised the need for one on 2 January. Without one, each agent would work out the rules for itself, and a wrong guess is a missed test. It is called `write-marks` and ships with airlock beside `review-spec` and the others, so `airlock skills install` puts it in place. It is about a page long and says:

| Question | What the skill says |
|---|---|
| What may I put? | The name of a function in the product, as `file:function`. Nothing else: no condition, no test, no section of the specification |
| Where do I find the names? | In the product's code on the base branch. airlock keeps the list of names from the last run that played the tests, and `airlock check` holds each mark against it |
| Which function? | The narrowest one whose result could change **for an older test**. For a changed number, every function that uses it |
| What does not get a mark? | Something that only happens for a new input, and a place that only joins the new code to the old. Put no places, and say why |
| What about a reworded sentence? | It has an entry like any other. If the meaning is the same, put no places and say so |
| When is `refused_inputs` true? | When the change lets in an input that was refused before |
| How do I know I am done? | `airlock check` lists no edit without an entry and no unknown name |

It also holds the agent to three rules. Never open the tests' answers. Never take a mark out to make the count smaller. When unsure, mark it: a mark too many costs a little, and one too few can hide a wrong test.

When an edit has no entry, `airlock check` names the skill, so the step is not forgotten.

### 2. Hold the marks to the change

- **Every edit needs an entry**, a reworded one too: places, or the reason for none. A changed answer format needs one as well.
- **An edit made after the marks were written has a new name**, so its entry is missing and the map is not used. Old marks can't be used by mistake.
- `airlock check` lists the edits that have no entry, each with its name and first words. It also names any marked function missing from the list kept by the last run. It costs nothing and comes before the run. On the first run there is no list yet, so a wrong name is found once the tests are played, before a checker is paid.
- When chunks were agreed on different older specifications, each one's edits must all have entries.

### 3. Play

A new first stage, `map`. It builds the ticket lane's base branch in a build sandbox, then runs the older tests' hidden tests on it in a test sandbox with no network, just as a judge run does. It also notes which functions each one ran. No model is called, and the host runs nothing a worker wrote. airlock treats what comes back as data.

**airlock brings the tracer.** Node and Python can both report the functions a program runs, with no change to the program. airlock turns that on from outside. I tried both on 2 January:

- **Node**, on the game: 1,596 of its tests, each started afresh, against counters written into the game's functions. The two lists were the same in every test, and every answer was unchanged. At about 0.07 seconds a test, all 4,788 should take under 6 minutes one by one, and less side by side.
- **Python**, on a program of a few lines only: it listed the right functions and left the answer and exit status alone. It needs a proper try when it is built.

Neither has been tried inside the sealed test sandbox yet. That is part of the rehearsal. For another language the owner gives a `trace` program, or the lane goes on without the map.

**A test is picked when any of these holds:**

- it ran a marked function;
- its hidden test did not pass, or it has none, so the product's code can't speak for it;
- its input is refused, and `refused_inputs` is true;
- there is no trace of it.

**Can this project use the map?** That is settled before a model is paid. Andy raised this on 2 January. It takes two steps, because `airlock check` starts nothing: it can see that an image is missing, but not whether a tracer works inside it.

| Step | What it finds out | Cost |
|---|---|---|
| `airlock check` | The ticket lane's images are built, and the trial below has passed for this tracer and image | Free, starts nothing |
| The trial | The tracer works inside the real test sandbox, with no network. The product does one test at a time | Free, no model; one build and one test sandbox |

The trial plays 40 of the older tests, spread over the chunks (all of them if there are fewer), then the same 40 in the opposite order. Each test must give the same answer and the same functions both times. If not, one test is changing another, and the map can't be used. Nobody writes tests for it. The `map` stage runs it first, so it adds no command. To have the answer sooner, `airlock stubs` on the ticket lane runs it too. A pass is kept in the ledger, and is needed again only when the tracer or the test image changes.

`airlock check` then says one of these for each lane with `recheck`:

```
note: lane NAME: map: ready
note: lane NAME: map: not tried yet; run airlock stubs --lane TICKETS, or the next run tries it first
note: lane NAME: map: cannot be used, every older test will be checked: 3 of 40 tests changed when played in another order
```

These are notes and not errors, because a run without the map is still a right one.

**When it happens in a new project.** The trial can't be part of the first set-up, because there is no product to play yet:

1. Write the specification and the inputs of the first tests. The readers agree the answers, and airlock writes the hidden tests.
2. airlock tries those tests on its stubs, with no product.
3. A worker builds the first tickets, and they are merged. Now there is a product.
4. A rule changes. The Claude that changes it writes the marks, as the skill says.
5. Once more than 120 older tests are to be checked, the run does the trial first, then uses the map. Nobody turns anything on.

Before step 3, `check` says there is no product to play.

A trial of 40 tests can miss a rare case, so the full play and the sample still stand behind it.

### 4. Check, in packs

Picked tests go to checkers in packs of at most 120, whichever chunk they come from. Without packs the map saves almost nothing on a wide change, because the picked tests are spread over nearly every chunk:

| Change | Tests picked | Chunks they are in, of 71 | Packs |
|---|---|---|---|
| Draft 39's marks, on today's tests | about 700 | 44 | 6 |
| Users drift away sooner | 1,987 | 60 | 17 |
| Juniors' pay | 2,498 | 67 | 21 |
| Home an hour early | 2,775 | 69 | 24 |

A pack holds only tests agreed on the same older specification and answer format. A checker is told nothing about marks or the map. If one fails, the tests in its pack are all read.

### 5. Sample

The sample stays at 1 in 10, drawn apart from the two groups: picked but not listed, and left out by the map. A difference in the first group is a checker's miss, and is handled as today. **A difference in the second means the map was wrong.** The run then stops using it. No chunk that still relies on the map is agreed, and the same `airlock run` gives those chunks to the checkers as today.

## When something goes wrong

| What | What airlock does |
|---|---|
| An edit has no entry, or a marked function does not exist | Does not use the map; the checkers see every test, as today. The report says why |
| The build, the sandbox or the tracer fails | The same |
| A mark is missing and the sample sees it | Drops the map and checks the rest in the same command |
| A mark is missing and the sample does not see it | A hidden test keeps an old answer. Once a worker has built the new rule, that test fails. If only carried tests fail, airlock already stops the ticket for the owner |

**The last row is the real risk.** If one answer is missed, the sample has a 1 in 10 chance of seeing it, and with 20 missed, about 9 in 10. That is why the sample is not made smaller here.

## What it saves

These are estimates, at $0.25 to $0.35 a checker.

| | Checkers today | With the map |
|---|---|---|
| A narrow version, like draft 39 | about $5 | about $2 |
| A wide change, like those in the exam | $12 to $17 or more | $4 to $8 |

- **It is a modest saving.** Readers were about $37 of draft 39's $42, and the map does not touch them.
- **The larger saving would come later, from the sample.** In draft 39, 489 of the roughly 680 tests read were the sample, and that number grows with the tests. Once the map has been right in real use, fewer of the tests it leaves out could be sampled. That would be a separate question for Andy.

## Three choices, with what I recommend

1. **A checker may be given tests from several chunks.** Andy turned this down on 23 December as riskier, and the sieve's note, merged on 29 December, proposed it again. I recommend it: without it the map is not worth building.
2. **The sample stays at 1 in 10.** I recommend keeping it for at least one real version.
3. **The map is used from the game's next version**, with no further report-only version, because it turns itself on. I recommend it: two versions and the exam have been that, and every failure goes back to today's way.

## How we prove it

1. **Tests in airlock**, listed below.
2. **The exam again, free, through the built code**: the same 8 changes, and one that mixes several of them, since a real version does. Fresh Claudes write the marks again with only the skill to go by, which tries the skill too. None may be missed.
3. **A rehearsal on the Mac**, with no model: the real build and tracer in real sandboxes. I ask before it. Because the map turns itself on, steps 1 to 3 come **before** the airlock pull request is merged.
4. **The game's next version**, which is paid for anyway. Afterwards I report how many tests were picked, how many answers changed and whether any was missed.

One missed answer in steps 2 to 4 turns the map off until we know why.

## Turned down

- **A model that writes the marks inside the run.** Two trials picked 94% of the tests. The exam's fresh Claudes did well with simple changes, but that is not proof for a whole version.
- **A command of its own.** It would be forgotten.
- **Conditions on a mark**, such as "only when the company has the tool". They missed 15 answers in the December trial.
- **The map in place of the checkers.** Two different looks are safer than one.

## Limits

- **The map does not work for every project.** A project must have two things. Without them airlock checks all the older tests, as it does today.
  1. **The product can do one test at a time**: one test in, one answer out, then the next. If tests run together, airlock cannot tell which test used which function. The game does this. A website whose tests share one database may not, because one test can change the result of the next.
  2. **airlock can see which functions a test used**, such as "test 12 used `wageOf` and `fire`; test 13 used `fire` only". A mark on `wageOf` then picks test 12 and not test 13. airlock can do this for Node and Python. Another language needs a small program from the owner.
- The product's own code runs beside the counters, so a hostile product could hide a function. The sample and the hidden tests stand behind that.
- A changed table or number has no function of its own. Every function that uses it must be marked.

## What merging approves

- Building the plan above, with the three recommended choices, as a pull request in airlock for Andy to review.
- The `write-marks` skill, in the same pull request.
- The map turning itself on, for the game too, once that pull request is merged and the Mac has it.
- **Not** the rehearsal on the Mac and **not** a paid run. Each is asked for by itself.

## Tests, when it is built

- With `map: off`, or with any condition missing, a run is exactly as before, and the report says which was missing.
- With nothing in the lane file about it, a lane that meets every condition uses the map.
- The Node and Python tracers list the same functions as counters written into a program, and change no answer.
- An edit with no entry, a changed edit, or a place that does not exist sends every test to the checkers, and the report says why.
- `check` names each edit that has no entry, before anything is paid for.
- `check` names a marked function that is not in the kept list, and names the skill when an entry is missing.
- `check` says whether the map is ready, not tried, or can't be used and why, and starts nothing.
- A product whose tests change one another fails the trial, and the run goes on without the map.
- A passed trial is asked for again when the tracer or the test image changes.
- The skill is generic, gives the format airlock reads, and forbids opening the answers.
- A test with no trace, or whose hidden test does not pass, is picked.
- The product is built and played only in sandboxes, and can read neither the hidden tests nor the trace.
- Each pack holds at most 120 tests of one older specification and format.
- A checker and a reader are told nothing about the map.
- A test carried past the checkers is marked as carried, so `carried_suspect` still works.
- Part of the sample always comes from the tests the map left out, and a difference there agrees no chunk that relies on the map.
- A resumed run keeps its trace, and is refused when the marks have changed.
- The ledger and the report give counts, and never a test.
