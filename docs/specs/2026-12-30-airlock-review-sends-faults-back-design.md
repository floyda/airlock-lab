# airlock: a fault the reviewer finds goes back to the worker

Proposed on 30 December 2026, from [floyda/airlock#82](https://github.com/floyda/airlock/issues/82). **Not yet approved.** It lets the reviewer's own words about a fault cross to the ticket's worker, which nothing does today, so it needs the owner's agreement by name. That is set out under "What crosses".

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

### 1. The reviewer marks a fault

Each finding gains one field, `kind`:

- **`fault`**: the code does, or would do, the wrong thing against the specification or the ticket. A fault must also say **when it shows**: an input, a step or a state, in one sentence (`shows`). A finding marked `fault` without it is kept as an ordinary finding.
- **`care`**: what the five questions look for today. Code that works but costs the next person work.

The prompt's "do not look for wrong behaviour" is replaced. The reviewer still does not hunt for bugs, and is told so: the hidden tests do that. But when it sees one while reading, it says so and marks it. The whole-project reading is asked the same.

The host keeps its checks as today: the file and line must be in the commit, and the text is parsed, cleaned, held to the lane's refused words and cut to length. `shows` is held to the same rules as `what` and `why`.

### 2. The review moves inside the build loop

Today the order is: build loop (implement, gate, pipeline, size) → sabotage → review → deliver.

Proposed: the change review becomes the loop's last stage, after `size`, on an attempt that met its gate, passed the project's CI and passed the size limit. So it reads the attempt that would otherwise be delivered.

- **No fault:** the loop ends as it does today, and the review's findings go in the pull request as they do now.
- **A fault, and no round used yet for one:** the worker is sent round once more, told the faults (see "What crosses"). The next attempt is built, judged by the hidden tests, put through CI and through the size limit like any other.
- **After that round:** the change is reviewed once more, to fill the pull request's "Review notes" for what will really be delivered. **This second review can send nothing back.** Its faults go in the pull request under their own heading.

**Once only**, as for the size limit. A review never sends a ticket round twice.

### 3. The whole-project reading, when due, comes before delivery

When `whole_every` says a whole reading is due, it runs in the same place as the change review, on the same attempt, before delivery. It is counted from the ledger, as now. It costs the same; it only happens earlier.

- A fault it finds **in a line the ticket changed** (from `git diff` of the base commit and the attempt, read on the host as data) is treated as the change review's fault: it can send the worker round, under the same once-only rule.
- **Any other fault** it finds goes in the pull request, under "Found elsewhere in the project", so whoever merges sees it. It sends nothing back, because the ticket did not make it.
- Its findings of `care` stay where they are today: in `airlock report` and on the dashboard.

If a ticket is sent round, the whole reading is not run again. The second change review stands for the new attempt.

### 4. A wrong reviewer cannot fail a ticket

The worker is told the reviewer may be wrong. If it checks and disagrees, it says so in its summary and commits nothing.

- **No new commit:** the passing attempt is delivered as it is. The pull request lists the fault under "Sent back, not changed".
- **A new attempt that fails** the hidden tests or CI, and does not get back to passing in the attempts left: the passing attempt's files are put back, exactly as the size limit does today (the `restore` stage, one new commit, no forced push, CI run again on it). The pull request says so.
- **No attempt or too little money left** for a round: nothing is sent back, and the fault goes in the pull request. A round is started only when what is left would pay for one like the last, as for the size limit.

The hidden tests judge every new attempt, so a "fix" that breaks a criterion is caught. In no case does a review turn passing work into a failed ticket.

### 5. Size and review in one round

The size limit and a fault can both want a round on the same attempt. Then one round carries both: the size sentence and the faults. Each keeps its own once-only rule, so a ticket can be sent round at most twice in all: once for size and once for a fault, and only when they come on different attempts.

## Settings

```yaml
quality:
  review: {model: claude-opus-5-5, usd: 0.50, whole_every: 5, whole_usd: 1.50, send_back: faults}
```

`send_back` is new:

- `faults` (proposed default): only findings marked `fault` go back.
- `none`: report only, as in 0.7.0.
- `all`: every finding goes back, `care` as well. For an owner who wants the reviewer's taste to count. It is not proposed as the default, because most `care` findings in the trial were worth knowing, not worth a round.

A lane without `quality.review` runs exactly as now.

## What crosses

**To the ticket's worker, one new thing.** After an attempt whose review found a fault, and once in a run:

- a fixed opening sentence (`REVIEW_FAULT`), saying that a reviewer who read the change thinks it does the wrong thing, and that the reviewer may be wrong;
- for each fault, at most five: its file, its line, and the reviewer's own `what`, `why` and `shows`, as the host cleaned them (one line each, no link, no mention, no refused word, no credential, at most 500 characters);
- a fixed closing sentence (`REVIEW_ASK`): check it, put it right if it is real, and if it is not, say so in the summary and commit nothing.

This is the widening: **one model's words reach a worker**. What makes it safe:

- **No hidden test can be in them.** The reviewer is given the repository, the ticket, the specification and the guidelines, all of which the worker already has. It never gets a hidden test, a scenario, an answer, a scorecard, a sabotage result or the worker's conversation. That does not change.
- **Nothing of the owner's is told that the worker did not have.** The reviewer read only what the worker can read.
- **The code it read was the worker's own.** If that code tried to steer the reviewer, the worst that comes back to the worker is its own words, after the host's cleaning, and the hidden tests still judge what it does next.
- **The worker is never told how many findings there were, the `care` findings, or anything from the whole reading outside its own lines** (unless `send_back: all`).

**To the reviewer:** nothing new. It is told to mark faults and say when they show.

**To the owner:** the pull request gains two headings, "Found elsewhere in the project" and "Sent back, not changed", both in the host's fixed words around the cleaned findings.

## Cost

A fault costs one more worker round and one more change review (at most `usd`, $0.50 by default). In the trial that would have been one round in three tickets. The game's rounds cost $0.28 to $1.99. The whole reading costs what it costs today. Both count towards `ticket_usd`, and a round that does not fit is not started.

## How we would know it works

The trial's ticket is an answer key. Before `send_back` is on in any lane:

1. The change review, with the new prompt, is run on that ticket's delivered commit. It should mark the fault the whole reading found as a `fault`, with a `shows` that names the kind of work it was wrong for.
2. The whole reading is run on the same commit, and should place that fault in a line the ticket changed.
3. A real ticket on the toy is run with a planted fault the hidden tests cannot see, and should go round once and come back fixed.

Steps 1 and 2 cost about $2 by the caps; step 3 about $1. This waits for Andy's word when it is built.

## Questions for Andy

1. **May a reviewer's words about a fault cross to the worker?** Proposed: yes, as set out above. This is the agreement the rules ask for.
2. **Which findings go back by default?** Proposed: faults only (`send_back: faults`).
3. **Should the whole reading, when due, run before delivery?** Proposed: yes, so its faults in the ticket's own lines can go back, and the rest are in the pull request.

Merging takes the proposed answers unless the pull request says otherwise.

## Left out

- **Failing a ticket on a fault.** A reviewer cannot be judged right by anything but a person or a test, so it never fails work.
- **Turning a fault into a hidden test.** That would be the right end for a real fault, but it needs the agreement lane and the owner, and is a note of its own.
- **A second model to confirm a fault before it goes back.** It halves the risk of a wrong round at twice the cost. Worth trying only if wrong rounds turn out to be common.

## Tests

- A review with a fault, on an attempt that met its gate and passed CI and the size limit, sends the worker round once, told the fixed words, each fault's file, line, `what`, `why` and `shows`, and nothing else of the review.
- A second fault after that round sends nothing back, and goes in the pull request.
- A `fault` without `shows` is kept as a `care` finding.
- `care` findings never reach a worker under `send_back: faults`.
- Under `send_back: none` nothing reaches a worker, as in 0.7.0.
- A worker that commits nothing after a fault round has its passing attempt delivered, with the fault under "Sent back, not changed".
- A round that never gets back to passing has the passing attempt's files put back in one new commit, with no forced push, and CI run on it.
- No round is started when no attempt, or too little money, is left.
- A size breach and a fault on the same attempt go back in one round.
- A due whole reading runs before delivery, and a fault in a line the ticket changed can send the worker round.
- A whole reading's fault outside the ticket's lines goes in the pull request under "Found elsewhere in the project", and is not sent back.
- The reviewer is still given no hidden test, scenario, answer, scorecard, sabotage result or worker's conversation.
- A fault's text that holds the credential is withheld; one that holds a link or a mention is cleaned before it crosses.
- A lane without `quality.review` runs the same stages as before.
