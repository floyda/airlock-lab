# airlock: a map of the rules in a growing specification

Proposed on 28 December 2026, from Andy's questions about how to cope with a specification that keeps growing. **Approved when merged**, as [What merging approves](#what-merging-approves) says: a free experiment and some housekeeping, not a change to what any model reads.

Every reader reads the whole specification, so the cost of checking grows with the whole product and not with the change. This note proposes giving each rule a name and a label that says what it reads and what it changes. The labels make a map. The map can then show what an edit reaches, and later let a reader open only the rules it needs.

## Why

The game's specification, all files together:

| 13 Dec | 19 Dec | 25 Dec | 28 Dec |
|---|---|---|---|
| 57 KB | 130 KB | 311 KB | 434 KB |

It is not about to run out of room. Both readers' models hold 1,000,000 tokens, and the fullest reader of draft 36 reached 425,000. The trouble is elsewhere:

- **Cost.** A reader pays to read every rule, then carries it all through 20 to 50 more calls. I estimate that this is about half of what a pair of readers costs.
- **Attention.** Models can miss details in very long inputs. We have not measured whether ours do.
- **Upkeep.** A rule is said in several places, and an edit must find them all.

## An example, followed through

One real rule, with a made-up case.

**The rule.** The *harness* is how well kept the agents' instructions are. At the end of every day 2 is taken from it, stopping at 0.

**The case.** A founder is alone, in the last hour of a day, with a harness of 20. What is the game after that hour?

**Today.** Two readers each read all 434 KB and each say 18. The rule itself is in three sections of `SPEC.md` (the end of the day, writing the agents, the table of numbers) and again in the acceptance criteria.

**Draft 36** added four sentences to the rule, to say exactly when the harness wears. The meaning did not change. But nearly 1,500 cases play the last hour of a day, so a checker could not be sure of them, and many went back to the readers. Of the roughly 1,470 agreed answers to those cases, 1,442 already had a harness lower by 2.

**With a map**, the rule would have one home and a label:

> **HARNESS-2: It wears**
> When: end of day. Reads: `harness`. Changes: `harness`.

Two questions can then be answered without a model:

- *What does an edit to HARNESS-2 reach?* The rules that read `harness`: how well agents build, when they go round in circles, when they stop. Not the wages, which only change `cash`.
- *What does a reader of this case need?* The rules of the end of a day, and what they read.

**What the map does not mend** is the reworded sentence. Every one of those cases does reach HARNESS-2, so the map would rightly list them. The cure there is the rule already in the game's `README.md`: leave an old rule's words alone unless the meaning changes.

## What the specification gives us now

I looked at `SPEC.md` with two short scripts.

- **Links between sections are no use as a map.** 45 numbered sections hold about 215 links. Follow them all, and almost any section leads to about 75% of the file.
- **Shared names are better.** The file sets 734 names in code type, and about 75% of them are in three sections or fewer.

| Name | Sections | Share of the file |
|---|---|---|
| `HARNESS_WEAR` | 3 | 14% |
| `fortune` | 3 | 6% |
| `harness` | 11 | 43% |
| `cash` | 26 | 70% |

A name in many sections says little until we know who reads it and who changes it. That is what the label adds.

## The proposal

### 1. Housekeeping in the game's specification

Done a little at a time, only in sections a version changes anyway. A rewrite in one go would make a change of over 128 KB, and every older case would be read again.

- **Each rule has one home.** Other places point to it by its ID.
- **Each rule has a label**: an ID, when it happens, what it reads, what it changes.
- **No history in the rules.** The file says how the game works now. Git holds what it was.
- **Sources are kept apart.** The list of research behind the rules is 61 KB, 14% of the whole, and decides no case. First to check: the page links to it, so whoever builds the page must still be able to see it.

### 2. A script that keeps the labels honest

A label can go stale. The script, with no model, compares each label with the names in the rule's own text, and fails when a name is in one and not the other. It prints the map: for a rule, every rule that reads what it changes. It lives in the specification's repository and runs in its CI.

### 3. A free experiment: is the map right?

Before any reader depends on the map, we find out what it misses. The game's finished engine makes that free:

1. Change one rule in a copy of the engine.
2. Run every agreed case, and note which answers changed.
3. Ask the map which cases that rule reaches.
4. Repeat for at least 20 rules, picked before the first run, some of them about the order things happen in.

| Measure | Passes when |
|---|---|
| Cases that changed and the map did not reach | None |
| Cases the map reached | Under half of all cases, for at least half of the rules |

The first is about safety and the second about being worth it. If the map reaches nearly everything, readers would gain nothing from it and we stop there.

### 4. Later, with its own note: readers that open what they need

Not proposed for building now. If the experiment passes, the shape would be:

- **Each reader chooses for itself**, from an index of the rules. One choice made for both would give both the same blind spot, and two readers who missed the same rule would agree on the same wrong answer.
- **The whole specification stays within reach.** The index is a place to start, not a fence.
- **The 10% sample is still read with everything.**
- **The builder always gets the whole specification.** Its cost is small ($4.22 of draft 36's $103.30). If readers miss a rule, their wrong answer becomes a hidden test, and a builder who has read that rule fails it. So the mistake shows. This is a rule, not a setting.

It changes what a reader is told, which is why it needs Andy's agreement by itself.

## What it might save

Less than I first thought, and it is worth saying so before anyone builds it.

- Reading and carrying the specification is about half of a pair of readers' $3 to $8. If a reader opened a third of it, that is perhaps $1.50 off a pair.
- With [one pool for every format](2026-12-27-airlock-one-pool-for-every-format-design.md), a quiet version needs about two pairs. So the saving would be about $3 of about $20.
- **The two ideas pull against each other.** A pool gives one reader 300 cases from every feature, and those may need nearly every rule. Cases would have to be sorted by the rules they need before they are shared out. The map could do that, but it is more to build.

So the reason to do this is not this month's bill. It is that the cost stops growing with the product, that a person can see what an edit reaches, and that readers have less to miss. One pool comes first.

## Turned down

- **Vector search (RAG).** It finds the text most like the question. We need every rule that applies, and a rule can matter while sharing no words with the case. The specification also fits in the models' context. It might help later as a backstop that only adds rules, never takes them away.
- **Following the links between sections.** It leads to 75% of the file.
- **One model that sorts the rules for both readers.** The same blind spot for both.
- **Marking an edit as "same meaning"**, so that no case is read again for it but the sample. It would have saved most of draft 36's extra cost, but if the mark is wrong only the sample stands behind it. Not rewording is safer and free.
- **Using the engine to say which rules a case meets.** The builder wrote the engine. The readers would then depend on the work they are there to check. It is used here only to test the map.

## What merging approves

- The housekeeping, in the sections each new version of the game changes anyway.
- The script, and the free experiment. No model runs, and nothing is paid for.
- **Not** any change to what a reader, a checker or a builder is told or given.
- **Not** any paid run.
