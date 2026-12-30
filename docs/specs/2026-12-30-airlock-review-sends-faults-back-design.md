# airlock: a fault the reviewer finds goes back to the worker

Proposed on 30 December 2026, from [floyda/airlock#82](https://github.com/floyda/airlock/issues/82). **Agreed by the owner on 30 December 2026, when [PR 150](https://github.com/floyda/airlock-lab/pull/150) was merged.** The ending when the limits run out was changed by him the same day (see 4 and question 4). It lets the reviewer's own words about a fault cross to the ticket's worker, which nothing does today, so it needs the owner's agreement by name. That is set out under "What crosses".

## Why

The quality review of 0.7.0 only reports (design note `2026-12-26-airlock-code-quality-design.md`). That was right for a first version, and the note said a later one would decide whether the reviewer may send work back.

The 0.7.0 trial on three real tickets of the worked example answered sooner than planned:

- The reviewer gave 12 findings on the three changes and 7 on the whole project. The person running the lane judged them fair.
- One of the 7 was a real fault that the ticket had just brought in: the page would have shown wrong information for one kind of work. No hidden test saw it, and the ticket was delivered as passed.
- It was put right only because someone read `airlock report` and wrote it into the next ticket by hand.

Three things let it through:

1. **The review runs once the build loop has ended.** No attempt is left to act on it.
2. **The reviewer is told not to look for wrong behaviour.** Its prompt says "Its tests have passed: do not look for wrong behaviour." So a fault is found only by chance, and is not marked as one.
3. **The fault came from the reading of the whole project.** That reading runs after the run's result is recorded, and its findings are not in the pull request. Whoever merges never sees them.

So sending back only the change review's findings would not have caught this one. All three have to change.

## What it does

### 1. The reviewer marks a fault, and rates each finding's risk

Each finding gains two fields, `kind` and `risk`. The first is:

- **`fault`**: the code does, or would do, the wrong thing against the specification or the ticket. A fault must also say **when it shows**: an input, a step or a state, in one sentence (`shows`). A finding marked `fault` without it is kept as an ordinary finding.
- **`care`**: what the five questions look for today. Code that works but costs the next person work.

The second, `risk`, is the reviewer's view of what leaving it would cost (Andy, 30 December: "get the feedback prioritised and risked so once reaches low items they can be reported and not fixed"):

- **`high`**: it will cause wrong behaviour, lost data or a security hole, or make the next change in that part likely to break something.
- **`medium`**: it will cost the next person real work, or hide a mistake later.
- **`low`**: worth knowing, but leaving it costs little.

The prompt gives these three in fixed words, and asks for the findings in order of risk. Two rules are the host's, not the reviewer's:

- **A `fault` is never `low`.** One marked `low` is taken as `medium`, because wrong behaviour is never cheap to leave.
- **A finding with no `risk`, or one the host cannot read, is `low`.** So a sloppy answer is reported, not sent round.

The prompt's "do not look for wrong behaviour" is replaced. The reviewer still does not hunt for bugs, and is told so: the hidden tests do that. But when it sees one while reading, it says so and marks it. The whole-project reading is asked the same.

The host keeps its checks as today: the file and line must be in the commit, and the text is parsed, cleaned, held to the lane's refused words and cut to length. `shows` is held to the same rules as `what` and `why`.

### 2. The review moves inside the build loop

Today the order is: build loop (implement, gate, pipeline, size) → sabotage → review → deliver.

Proposed: the change review becomes the loop's last stage, after `size`, on an attempt that met its gate, passed the project's CI and passed the size limit. So it reads the attempt that would otherwise be delivered.

- **No fault:** the loop ends as it does today, and the review's findings go in the pull request as they do now.
- **A fault:** the worker is sent round again, told the faults (see "What crosses"). The next attempt is built, judged by the hidden tests, put through CI, the size limit and the review like any other.

**Round until everything passes** (Andy, 30 December). The loop goes on until an attempt passes the hidden tests, CI, the size limit and the review with no fault left. A review is part of what "passed" means, as the hidden tests are. Only the lane's own limits end it sooner: its attempts and its money (see 4).

So that a wrong reviewer cannot keep a ticket going round for ever:

- **A disputed fault is not sent again.** If the worker says a fault is not real and commits nothing for it, the host marks that finding disputed. A later review that reports the same file and question again does not send it back; it goes in the pull request under "Disputed", or, when its risk is `high`, the ticket comes back to the owner (see 4). Only a new fault sends the worker round.
- **The reviewer sees what was sent before.** From the second review on, the reviewer is also told which faults it raised earlier and whether the worker changed them or disputed them, so it checks the fix and does not repeat itself.

### 3. The whole-project reading, when due, comes before delivery

When `whole_every` says a whole reading is due, it runs in the same place as the change review, on the same attempt, before delivery. It is counted from the ledger, as now. It costs the same; it only happens earlier.

- A fault it finds **in a line the ticket changed** (from `git diff` of the base commit and the attempt, read on the host as data) is treated as the change review's fault: it sends the worker round in the same way.
- **Any other fault** it finds goes in the pull request, under "Found elsewhere in the project", so whoever merges sees it. It sends nothing back, because the ticket did not make it.
- Its findings of `care` stay where they are today: in `airlock report` and on the dashboard.

If a ticket is sent round, the whole reading is not run again. The change reviews that follow judge each new attempt.

### 4. Nothing is delivered over an open finding

The worker is told the reviewer may be wrong. If it checks and disagrees, it says so in its summary and commits nothing.

- **No new commit:** the finding is disputed (see 2). If its risk is `medium` or lower and nothing else is open, the attempt passes and is delivered, with the finding under "Disputed".
- **A disputed finding of a `high` risk** comes back to the owner, as an open one does (Andy, 30 December: "I think that should come back to me"). When the worker committed nothing, that is at once. When it changed something else, the next review decides: the ticket is held if the reviewer reports the finding again as `high`, and not if it withdraws it or lowers its risk.
- **A new attempt that fails** the hidden tests or CI: the loop goes on, as after any failed attempt.
- **The attempts or the money run out** with a finding still open that `send_back` covers (`high` or `medium` by default, a fault or `care`): nothing is delivered. The ticket stops and comes back to the owner, as a draft pull request with every open finding at the top. A round is started only when what is left would pay for one like the last.
- **No later attempt passes**, or a worker is stopped for its cost: the same. The branch stays at the last commit, and no earlier version is put back.
- **The review that was to check a repair could not be done:** the same, since nobody has seen the finding put right.
- **Only findings below `send_back` are left:** the attempt is delivered, with them listed.

This replaces the first version of this note, which delivered the last attempt that had passed with the open faults at the top of its pull request. Andy, 30 December: "surely this could leak issues". The hidden tests passing does not make a known fault safe to deliver.

The hidden tests judge every new attempt, so a "fix" that breaks a criterion is caught. The reviewer can still be wrong. The owner decides: merge the draft as it is, or give feedback, after which it stays a draft until a review finds nothing open. The cost is that more tickets stop and wait for a person.

### 5. The size limit goes round until it passes too

For the same reason, the size limit loses its once-only rule: a file over the limit that the ticket made longer sends the worker round until it is within the limit, or the attempts or money run out, when the last passing attempt is delivered with a line saying so, as today. A length alone never stops a delivery. A finding still open does, whatever the length.

When the size limit and a fault both want a round on the same attempt, one round carries both: the size sentence and the faults.

### 6. The factory learns from what was sent back

Self improvement is more than one ticket. What the reviewer sends back, and how each finding ended (changed or disputed), is recorded in the ledger, and two things already in airlock use it:

- **Lessons.** The lessons drafter (`lessons`) is already given the words a lane's workers were told. Findings sent back are among them, so when the same kind of finding comes back on two or more tickets, it can propose a lesson, which the owner approves as today. Later workers then avoid it before the reviewer has to say so.
- **Guidelines.** `airlock report` counts findings sent back by question and file. When one kind has been fixed twice, the report says it is worth a rule in the project's guidelines, as the quality note planned. The owner adds the rule; no model adds one by itself.

So a fault found once is fixed in the ticket; a fault found twice becomes a lesson or a rule, and should stop coming back.

## Settings

```yaml
quality:
  review: {model: claude-opus-5-5, usd: 0.50, whole_every: 5, whole_usd: 1.50, send_back: medium}
```

`send_back` is new. It names the lowest risk that is sent back; anything below it is reported only, in the pull request, `airlock report` and the dashboard:

- `medium` (proposed default): `high` and `medium` findings go back, faults and `care` alike, for self improvement (Andy, 30 December). `low` ones are reported, not fixed.
- `high`: only `high` findings go back.
- `low`: every finding goes back.
- `none`: report only, as in 0.7.0.

A finding the worker disputes is not sent again, whatever its risk, so taste cannot keep a ticket going round. A disputed one of a `high` risk stops the ticket instead.

A lane without `quality.review` runs exactly as now.

## What crosses

**To the ticket's worker, one new thing.** After each attempt whose review found something new to send back (each finding at or above `send_back`'s risk):

- a fixed opening sentence (`REVIEW_FAULT`), saying that a reviewer who read the change thinks it does the wrong thing, and that the reviewer may be wrong;
- for each finding sent back, at most five, highest risk first: its file, its line, its risk, and the reviewer's own `what`, `why` and, for a fault, `shows`, as the host cleaned them (one line each, no link, no mention, no refused word, no credential, at most 500 characters);
- a fixed closing sentence (`REVIEW_ASK`): check it, put it right if it is real, and if it is not, say so in the summary and commit nothing.

This is the widening: **one model's words reach a worker**. What makes it safe:

- **No hidden test can be in them.** The reviewer is given the repository, the ticket, the specification and the guidelines, all of which the worker already has. It never gets a hidden test, a scenario, an answer, a scorecard, a sabotage result or the worker's conversation. That does not change.
- **Nothing of the owner's is told that the worker did not have.** The reviewer read only what the worker can read.
- **The code it read was the worker's own.** If that code tried to steer the reviewer, the worst that comes back to the worker is its own words, after the host's cleaning, and the hidden tests still judge what it does next.
- **The worker is never told how many findings there were, or anything from the whole reading outside its own lines.** Nor is it told the findings below `send_back`'s risk.

**To the reviewer:** from the second review of a ticket, the faults it raised before, each with whether the worker changed or disputed it, in fixed words. That is its own earlier output and the worker's commits, which it can already see. It is told to mark faults and say when they show.

**To the owner:** the pull request gains three headings, "Findings still open" (at the top), "Disputed" and "Found elsewhere in the project", both in the host's fixed words around the cleaned findings.

## Cost

Each round costs one more worker attempt and one more change review (at most `usd`, $0.50 by default). Sending back only faults, the trial would have gone round on one ticket in three. Sending back every finding, nearly every ticket would go round, since the reviewer gave 12 findings on 3 changes. With `send_back: medium` it will be in between; the trial's findings were not rated, so the first step of the trial below rates them. At most about one extra round a ticket, so up to roughly $0.80 to $2.50 more a ticket on the game's figures. `ticket_usd` and the lane's attempts cap the whole loop, as they do for hidden-test repairs today. The game's rounds cost $0.28 to $1.99. The whole reading costs what it costs today. Both count towards `ticket_usd`, and a round that does not fit is not started.

## How we would know it works

The trial's ticket is an answer key. Before `send_back` is on in any lane:

1. The change review, with the new prompt, is run on that ticket's delivered commit. It should mark the fault the whole reading found as a `fault`, with a `shows` that names the kind of work it was wrong for. The owner also rates the trial's 19 old findings by hand, and the reviewer's risks are compared with the owner's.
2. The whole reading is run on the same commit, and should place that fault in a line the ticket changed.
3. A real ticket on the toy is run with a planted fault the hidden tests cannot see, and should go round and come back fixed.

Steps 1 and 2 cost about $2 by the caps; step 3 about $1. This waits for Andy's word when it is built.

**First run on 30 December, $1.49.** Step 1 missed the fault. Step 2 found it, but in a file the ticket had not changed, so it would not have gone back. In step 3 the worker fixed the planted fault before the review; run again with the first worker told to put it in, it went round and came back fixed. What follows from it is proposed in `2026-12-30-airlock-review-finds-what-a-change-broke-design.md`.

## Questions for Andy

1. **May a reviewer's words about a fault cross to the worker?** Proposed: yes, as set out above. This is the agreement the rules ask for.
2. **Which findings go back by default?** Proposed: `medium` and `high` risk (`send_back: medium`), faults and `care` alike; `low` ones are reported, not fixed.
3. **Should the whole reading, when due, run before delivery?** Proposed: yes, so its faults in the ticket's own lines can go back, and the rest are in the pull request.
4. **When the limits run out with a fault open, deliver or fail?** Settled by Andy on 30 December, after the merge: stop and hand the ticket back to him, with the open findings at the top of a draft. The note first proposed to deliver the last attempt that passed.

Settled by Andy on 30 December: the worker goes round until everything has passed, not once only.

Merging takes the proposed answers unless the pull request says otherwise.

## Left out

- **Dropping a ticket's work over a finding.** A reviewer cannot be judged right by anything but a person or a test, so a ticket with a finding open is handed to a person with its work on the branch.
- **Turning a fault into a hidden test.** That would be the right end for a real fault, but it needs the agreement lane and the owner, and is a note of its own.
- **A second model to confirm a fault before it goes back.** It halves the risk of a wrong round at twice the cost. Worth trying only if wrong rounds turn out to be common.

## Tests

- A review with a fault, on an attempt that met its gate and passed CI and the size limit, sends the worker round, told the fixed words, each fault's file, line, `what`, `why` and `shows`, and nothing else of the review.
- A new fault found after that round sends the worker round again; the loop ends only when a review finds no fault left.
- A fault the worker disputed by committing nothing is not sent again, and goes in the pull request under "Disputed".
- The second review is told the faults raised before and whether each was changed or disputed.
- A `fault` without `shows` is kept as a `care` finding.
- Under `send_back: medium`, `high` and `medium` findings go back and `low` ones are only reported; under `high`, only `high` ones go back.
- A `fault` marked `low` is sent back as `medium`; a finding with no readable `risk` is `low`.
- Findings sent back are listed highest risk first.
- A finding sent back and its end (changed or disputed) are in the ledger, and the lessons drafter is given them.
- `airlock report` says a kind of finding is worth a guideline once it has been fixed on two tickets.
- Under `send_back: none` nothing reaches a worker, as in 0.7.0.
- A worker that commits nothing after a fault round has its attempt delivered when nothing else is open, with the fault under "Disputed", unless its risk is `high`: then the ticket is handed back.
- A `high` finding the worker left while it changed another file hands the ticket back when the reviewer reports it again as `high`, and not when it withdraws it or lowers its risk.
- When the attempts or money run out with a finding open, nothing is delivered: the ticket is handed back as a draft with the open findings at the top.
- When no attempt after a finding passes, the same, and no earlier version is put back.
- When the review of a repair could not be done, the same.
- When only findings below `send_back` are left, the attempt is delivered with them listed.
- After feedback, a ticket with a finding open stays a draft until a review finds nothing open.
- A file over the size limit sends the worker round until it is within it, or the limits run out.
- No round is started when no attempt, or too little money, is left.
- A size breach and a fault on the same attempt go back in one round.
- A due whole reading runs before delivery, and a fault in a line the ticket changed can send the worker round.
- A whole reading's fault outside the ticket's lines goes in the pull request under "Found elsewhere in the project", and is not sent back.
- The reviewer is still given no hidden test, scenario, answer, scorecard, sabotage result or worker's conversation.
- A fault's text that holds the credential is withheld; one that holds a link or a mention is cleaned before it crosses.
- A lane without `quality.review` runs the same stages as before.
