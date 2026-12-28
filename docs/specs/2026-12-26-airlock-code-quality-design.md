# airlock: a quality stage, for what hidden tests cannot see

Proposed on 26 December 2026, after a review of the third worked example's code. **Approved when merged.** It adds one new kind of model run and two fixed sentences to what a worker may be told, both set out under "What crosses".

## Why

Hidden tests decide whether a program does the right thing. They say nothing about whether the next person, or the next worker, can read and change it. Code can pass every hidden test and still be a mess.

This has been on the roadmap in three pieces since 8 December, and none is built:

- the project's own guidelines, with an optional lint stage (first on the list to settle before production use, in `spikes/2026-12-08-piece5-licence-demo.md`);
- a model that reviews error messages and API shape;
- which model that reviewer should be (an open decision).

This note joins the three.

### What the review found

The game's rules engine was written by workers, 26 merged tickets so far. Its page was written by hand, outside airlock.

| Finding | Would a tool see it? | Would a reader of one change see it? |
|---|---|---|
| The engine is tidy: strict types, no function over the project's complexity limit, almost nothing copied | Yes. The project's own checks keep it so, because its CI is part of the gate | |
| One engine file grew to 1,879 lines and now does several jobs | Yes, by counting lines | Not easily: each ticket added a little |
| The page picks its words by matching the engine's English sentences, so a reworded sentence breaks it with no test failing | No | Only one who also reads the page |
| The page repeats the engine's prices and limits | No | The same |
| A few leftovers of a rule that was removed | Partly | Yes, in the change that removed the rule |

So three different things are needed: the project's own tools, a limit on size, and a reader.

### Two limits tried on the game's history

Measured on the 26 ticket merges, on the engine's source without its tests:

- **File size.** With a limit of 800 lines, 15 of the 26 tickets made a file that was over the limit longer, or took one over it. The first was the eleventh ticket, when the big file went from 715 to 847 lines. That was the moment to split it.
- **Copied blocks.** A check for blocks of eight or more repeated lines fired on none of the 26. It would have cost work to build and caught nothing.

So this note builds the first and leaves out the second.

## What it does

### 1. The project's own tools stay the first line

Lint, types, complexity, unused code and copied code each need a tool that knows the language. airlock names no language, so it does not run them. They belong in the project's check script, which the project's CI runs and which `protected` keeps a worker from loosening. This already works.

Nothing is built for this part. `your-project.md` gains a short list of what a check script should hold, with unused code added, since the game's script looks for unused names inside a file but not for exports that nothing uses.

### 2. A file size limit that can send work back, once

After an attempt has met its gate and passed the project's CI, the host counts the lines of the files the ticket changed. It reads them from git as data and runs nothing.

- A file breaks the limit when it is over `file_lines` **and** longer than it was at the ticket's base commit. A file that was already too long may stay so, but may not grow.
- The worker is then sent round once more, with a fixed sentence naming the file, its length and the limit. The next attempt is built, tested and put through CI like any other.
- **Once only.** If the limit is still broken after that round, the work goes on to delivery with a line in the pull request. The same happens when no iteration is left, or too little money. A size limit never turns finished work into a failed ticket by itself.

The risk is that the tidying round breaks something. Then the hidden tests or the CI say so, and the loop goes on as it does today after any failed attempt. A run whose tidying round never gets back to passing delivers the files of the attempt that did pass, with a line saying why. The branch may already be pushed and airlock never forces a push, so the host adds one commit whose tree is exactly the passing attempt's. The hidden tests' verdict on that tree stands; the project's CI runs again on the new commit, and must pass.

### 3. A reviewer that reads the change and only reports

Before delivery, on the commit about to be delivered, one model reads the change in a fresh sandbox.

It is asked five questions, in a fixed prompt:

1. Is there code here that nothing needs any more?
2. Does this repeat something the project already has: a rule, a number, a helper?
3. Does one part now depend on something in another that could change without a test noticing?
4. Is anything in the wrong place, or doing several jobs?
5. Can a caller understand its error messages and its interface?

It gives at most five findings, the most important first. Each has a file, a line, which question it answers, what is wrong and why it matters. "Nothing to report" is a good answer, and the prompt says so.

The host drops a finding whose file or line is not in the commit. What is left goes in the pull request under "Review notes", and in `airlock report` and the dashboard. Nothing the reviewer says stops or changes the ticket.

The owner can act on a finding with what exists today: `airlock feedback` sends it to the same run.

### 4. Now and then, it reads the whole project

A reader of one change misses slow growth, and misses code that no ticket wrote. So on every `whole_every`-th delivered ticket (5 by default) the reviewer is also asked the same five questions of the whole repository. That is the reading that found the problems above.

It is counted from the ledger and runs in the graph, so nobody has to remember it. Its findings, at most ten, go in the report and on the dashboard, not in the ticket's pull request, because most will not be about that ticket.

### 5. The project's guidelines, in one named file

A lane may name `guidelines`, a file in the repository. The worker is told to follow it, and the reviewer is told to hold the change to it. It is read at the base commit and is protected, as if it were listed under `protected`. Without it, the reviewer uses the five questions alone.

**Where the rules come from.** The owner decides every one, and no model adds a rule by itself.

- **The first draft** is written by a Claude session from the project's code and its past reviews. It is short, and each rule says which real problem it would have prevented. The owner approves it by merging its pull request.
- **Later rules** come from the reviewer's findings. When the owner has acted on the same kind of finding twice, it is worth a rule, added in a pull request like the first.
- **A rule a tool can check** goes in the project's check script instead, where it cannot be missed. The file holds only what needs judgement.
- **A number**, such as the size limit, is tried on the project's past tickets before it is set.

The rules live in the repository because a worker in its sandbox can read nothing else of the owner's, and because their history is kept with the code they govern. They are not the `lessons` file: lessons say how to go about the work, and guidelines say what the finished code should look like.

## Settings

```yaml
lanes:
  game:
    quality:                                     # optional; each part can be left out
      guidelines: docs/guidelines.md
      size:   {files: ["src/**"], skip: ["src/**/*.test.*"], file_lines: 800}
      review: {model: claude-opus-5-5, usd: 0.50, whole_every: 5, whole_usd: 1.50}
```

A lane without `quality` runs exactly as now. The engine places the steps, as it places `sabotage`, so no lane's graph has to be edited.

## Which model reviews

The first brief asked for a different model family from the worker's, since a model shares its own blind spots. airlock has only one family to call today. Proposed: a **different model** from the worker's, and `airlock check` prints a note when the two are the same. A fresh sandbox with none of the worker's conversation gives some of the independence. If another family can be used later, only the lane file changes.

## What crosses

**To the ticket's worker, two new things:**

- in its brief, when the lane names one: the path of the guidelines file, in a fixed sentence. The file is in the repository it already has;
- after an attempt breaks the size limit: a fixed sentence with each file's path, its length and the limit. All of it comes from the worker's own commit and the lane file, and nothing from the hidden tests.

The reviewer's findings do **not** cross to a worker unless the owner sends one as feedback.

**To the reviewer:** the repository at the attempt's commit and at the base commit, the ticket, the specification and the guidelines. The ticket's worker already had all of these. The reviewer never gets a hidden test, a scenario, an answer, a scorecard, a saboteur's result or the worker's conversation. It has no web search, and it can push nothing.

The reviewer reads code a worker wrote, so that code could try to talk to it. The worst result is a silly or missing note to the owner. What it writes is treated as text from outside: parsed as data, scanned for the credential, held to the lane's refused words, cut to length, and cleaned so that it cannot mention anyone or hide a link in the pull request.

## Cost

The size limit costs nothing unless it fires, and then one more round. The reviewer's figures are guesses until the trial: up to $0.50 a ticket and $1.50 for a whole read, so at most about $0.80 a ticket on average. The game's tickets cost $0.28 to $1.99 up to 18 December. Both caps count towards `ticket_usd`, and a review that does not fit in what is left is skipped and says so.

## How we would know it works

The review of 26 December is an answer key. Before the stage is turned on for any lane:

1. The whole read is run on the commit that review read. It should find at least three of these four: the oversized file, the page matching sentences, the repeated prices, the leftovers.
2. The change review is run on five of the game's past tickets, and the owner marks each finding useful or not.

This spends money, about $4 by the caps, so it waits for Andy's word when the stage is built.

## Questions for Andy

1. **May the size limit send work back?** Proposed: yes, once for each ticket, and never fail a ticket for it.
2. **Should the reviewer ever send work back by itself?** Proposed: not yet. Report only until ten or so tickets have been reviewed. If most findings were worth acting on, a later note proposes it, because it would let one model's words cross to a worker.
3. **Are the two new things a worker is told all right?** The guidelines' path, and the size sentence.

Merging takes the proposed answers unless the pull request says otherwise.

## Left out

- **A score for quality.** A number would be argued with, or worked towards. Findings with a file and a line can be checked.
- **Criteria decided by reading source**, such as "uses a vetted library". They are a gate, with the owner's own rubric, and need a note of their own. The reviewer's sandbox could serve them later.
- **Fixing the game.** Its page is written outside airlock. Bringing it under the project's own checks is separate work.

## Tests

- A file over the limit that the ticket made longer sends the worker round again, told its path, its length and the limit.
- A file already over the limit that did not grow sends nothing back.
- A second broken size limit is delivered with a note, and never fails the ticket.
- A tidying round that never passes again delivers the passing attempt's exact tree in a new commit, with no forced push, once CI has passed on it.
- Files outside `files`, or under `skip`, are not counted.
- The host reads file lengths from git and runs nothing the worker wrote.
- A worker's commit that changes the guidelines file is refused.
- A worker is told the guidelines' path, and nothing of a review.
- The reviewer is given no hidden test, scenario, scorecard or worker's conversation.
- The reviewer runs on the commit about to be delivered, after the gate and the pipeline have passed.
- A finding about a file or line that is not in the commit is dropped.
- A reviewer's text that holds the credential is withheld, and one that mentions a person or holds a link is cleaned.
- A reviewer that crashes, or runs out of money or time, never stops the ticket.
- Every fifth delivered ticket is followed by a whole read, counted from the ledger.
- A lane without `quality` runs the same stages as before.
