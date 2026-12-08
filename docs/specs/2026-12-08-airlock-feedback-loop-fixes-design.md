# airlock: three fixes to the feedback loop

Approved by Andy in conversation on 8 December 2026 (counts may cross to a worker; all three fixes). A bounded change to airlock, built on a branch, tests first, one independent review before merging.

## Why

Run G-001-1 (an ambiguous copy of the licence specification, `experiments/spec-ambiguous/`) was the first run in which a worker was sent back. It failed with `attempts_exhausted`. Failing hidden scenarios went 6, 5, 4 over three tested attempts while the same four criteria stayed "not met"; the worker then made no commit three times and the loop spent its last three iterations asking the same question. The run ended as a plain failure with no pull request.

Four weaknesses: the worker cannot see progress; one misreading shows as several criteria because scenarios are shared; the loop wastes iterations when the worker has nothing to try; nothing tells the operator that a person is needed, or that the specification is the likely cause.

## Fix 1: counts cross to the worker

Today a worker is told each gate criterion's id with "met" or "not met". It is now also told, as whole numbers and nothing else:

- for each gate criterion that is not met: how many of the hidden checks under it fail, and how many there are;
- how many distinct checks fail in all under the gate's criteria, with a fixed sentence that one check can count under more than one criterion;
- the same total after the tested attempt before, when there was one.

A "check" is one scenario of the scorecard. A scenario counts under a criterion when it names it; it fails when its result is anything but `pass`. The words "scenario", ids of scenarios and anything else in the scorecard still never cross.

Shape of the text (repair prompt, in place of today's list):

```
- AC-01: met
- AC-23: not met (3 of 21 checks fail)

In all, 4 checks fail under these criteria. One check can count under more than one criterion.
After the attempt before this one, 5 failed.
```

Rules:

- The `filter` stage computes the numbers from the scorecard and writes them in its output beside each verdict (`failing`, `checks`) and once for the gate (`failing_all`). They are counts only; the filter's output stays "all of a scorecard that later stages see".
- `crossing.py` stays the only module that builds text for a worker. The type that carries verdicts refuses anything but a criterion id, one of the two words, and whole numbers from 0 to 1,000,000 with `failing <= checks`. A met criterion shows no numbers.
- A filter output without numbers (a run recorded by an older airlock, then resumed) gives today's lines, with no numbers and no totals.
- The first prompt and the repair prompt say that the worker will be told which criteria are met and how many checks fail under each one that is not; the repair prompt adds that a falling total means the last change helped.
- `docs/interfaces.md` (what crosses to a worker), the module's own list and `docs/project-contract.md` where it speaks of this are brought into line.

What this gives away: the number of hidden checks under a criterion, and whether a change moved a count. No test, input or expected output. Accepted by Andy.

## Fix 2: stop when the worker has nothing more to try

In a loop, when `collect` gives `no_commit` in two iterations running, the loop ends as **stuck** and does not use its remaining iterations. The first no-commit still sends the worker round once more with "no new commit was found" (a worker may have forgotten to commit, and the next session may be a fresh one).

- A commit refused for changing CI workflows is not a plain no-commit and does not count.
- The count is read from the run's recorded signals, so a resumed run counts the same way.
- A `choice` in a graph may have a third branch, `stuck`, beside `converged` and `exhausted`. A graph without one takes `exhausted` when a loop ends stuck, so existing lane files keep working.
- The repair prompt's last line already asks the worker to say plainly when it cannot find the fault; it now also says that making no commit is the right thing to do then.

## Fix 3: a run that is exhausted or stuck is handed back to a person

A new stage, `hand_back`, for the `exhausted` and `stuck` branches. The lane template's graph becomes:

```yaml
    - choice: build
      converged: [{stage: deliver}]
      exhausted: [{stage: hand_back}, {fail: attempts_exhausted}]
      stuck:     [{stage: hand_back}, {fail: worker_stuck}]
```

The run still ends `failed`, with that reason. Before it does, `hand_back`:

- pushes the ticket branch at the last commit that was collected and opens a **draft** pull request titled `[not passing] <ticket id>: <title>`; with no collected commit it opens nothing and gives the signal `nothing`;
- writes the body from the same parts as `deliver` (the ticket body, the verdict table, iterations, time and cost, the specification line, "For the reviewer", the worker's last summary in a block quote as untrusted text), with the numbers of fix 1 in the verdict table, and one new section:

```
## Why this needs a person

This run did not pass: <the worker made no new commit twice running | every attempt was used>.
Checks failing after each tested attempt: 6, 5, 4.
<only when the count fell at least once and the last tested attempt still fails:>
The count fell and then stopped. Where a worker makes progress and then cannot find the fault, the specification is often unclear at the criteria that still stand: read what the worker says below about what it found unclear.
```

- with no tested attempt at all (every build failed), the section says so and gives no trend.

Other rules:

- `Forge` learns to open a draft (`gh pr create --draft`; the local forge records it). An existing pull request for the branch is reused, as `deliver` does.
- A handed-back run is not "passed", so the waiting rule does not hold the lane for it. That is left as it is and listed as an open question for the findings.
- `airlock report`, `airlock status` and the watch view show the pull request's address for a handed-back run as they do for a delivered one.
- `airlock check` knows the stage and the `stuck` branch; `hand_back` in a `converged` branch, or `deliver` in `exhausted` or `stuck`, is refused.
- `factory/lanes.yaml` in the planning repo is changed by the controller after the merge, not by the implementer.

## Testing

Unit tests for each rule above, written first, including: numbers that are not whole or out of range are refused by the crossing type; a scorecard's scenario ids and texts never appear in a prompt (a test that plants a marker string in a scorecard and searches every prompt and the pull request body for it); two no-commits end the loop, one does not, a refused commit between them does not count, and a resume counts the same; a graph with no `stuck` branch takes `exhausted`; the draft pull request body for a falling-then-stalled trend, a flat trend, and no tested attempt. `tools/check_generic.py` stays clean. The default suites pass.

Then, by the controller: the real-sandbox suite alone; the ambiguous-specification ticket run again, compared with G-001-1.

## Changed during the build

- **The note about the specification is narrower than written above.** It is printed only when the count of failing checks fell at least once and then either the run ended stuck or the last tested count is not lower than the one before. Counts that fell at every attempt until the attempts ran out (6, 5, 4, every attempt used) get no note: that worker was still making progress, and more iterations are the likelier answer than a better specification. The same counts in a run that ended stuck do get it.
- **A count that fell and then rose** gets its own fixed line: "The count fell and then rose: the last change undid some of what had been gained."
- **A draft whose branch tip is later than the last tested attempt says so** in a fixed sentence: the commit on the branch did not build, or was not tested, and the table and counts are for an earlier commit (found in review).
- **`airlock status` and `airlock report` show a run's pull request address**, for a delivered run as well as a handed-back one. Before, only the watch view did.
- **A scorecard with no readable list of scenarios is a fault in the hidden tests** (`holdouts_faulty`), since the counts cannot be made from it.
- Left for later, listed in the findings: a run that stops on its budget is not handed back; a commit that was made and not taken (other than for CI workflows) counts as "no new commit"; a handed-back draft does not hold the lane.
