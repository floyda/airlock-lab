# airlock: feedback on a run

Approved by Andy in conversation on 8 December 2026. A bounded change to airlock, built on a branch, tests first, one independent review before merging. It follows `2026-12-08-airlock-feedback-loop-fixes-design.md`.

## Why

A run that is handed back opens a draft pull request and ends. The only way to answer it was a new ticket, and a ticket starts from the base branch, so the handed-back work had to be merged while failing or thrown away. The same gap exists after a run passes: a reviewer who wants a change has no way to send the worker back to the same pull request.

## The command

```
airlock feedback RUN FILE [--lanes LANES]
```

The operator gives a run that has ended an answer, and the same run carries on: the same ticket, run id, branch and pull request.

**Which runs.** A run of a ticket lane that ended either handed back (a `hand_back` stage gave `handed_back`) or delivered (passed). Refused, with a reason and nothing changed, when: the run is still going, or was stopped and can be resumed (resume it first); it ended any other way (no pull request to carry on); the lane is a joint lane; its pull request is merged or closed, or its state cannot be asked; the branch on the forge is not at the commit airlock last pushed ("the branch has commits airlock did not make"); the ticket's cost limit is already spent.

**The file.** The operator's words, as text: UTF-8, not empty, at most 16,000 bytes, with control characters other than newline and tab refused. They are trusted as a ticket's body is. The text is kept in the run's folder and its hash in the ledger.

**A round.** Feedback opens a new round. The run's first round is round 1; each feedback adds one. A round allows the lane's `iterations` again, and iteration numbers carry on from the last (a run that used 5 goes on at 6). The ticket's cost limit and the meter's cap count across all rounds of the run. The count of no-commits running starts again at each round.

**What the worker is told.** Every worker stage of the round, and of later rounds, uses the repair prompt with: the ticket; every round's feedback so far, in order, as written, under a fixed heading that says it is from the ticket's owner; a fixed sentence that the specification may have changed and should be read again where the feedback points; and what crossed before (the last verdict with its counts, or the build failure, or no commit). `crossing.py` stays the only module that builds text for a worker, and its list of what may cross gains "the owner's feedback on the run". The spec folder is copied fresh for each stage, as now.

**How a round ends.** As a first round does, through the lane's graph: converged goes to `deliver`, exhausted or stuck to `hand_back`. Both work on the run's existing pull request:

- `deliver` marks a draft ready, takes `[not passing] ` off its title and writes the body anew;
- `hand_back` turns a ready pull request into a draft, puts `[not passing] ` on its title and writes the body anew.

The body gains a section, `## Feedback from the owner`, with each round's text under `Round 2`, `Round 3`, as written. "Checks failing after each tested attempt" gives one list for each round. Iterations, time and cost are the run's totals.

A round that is stopped by a fault is resumed with `airlock resume`, as any run is.

## The waiting rule

A run that was handed back and whose pull request is still open now holds its lane, as a passed run with an open pull request does: another ticket of the lane does not start until it is merged, closed or passed after feedback. `airlock feedback` itself is not held by the run it is given to.

## Shown

`airlock status`, `list`, `report` and the watch view show the round a run is in and that feedback was given. `docs/interfaces.md` describes the command, the rounds and what crosses.

## The meter

The meter is a login service installed from this code. If a run that has ended cannot spend again under the same cap without a change to the meter's own modules, the implementer stops and reports before changing them: restarting the meter is the owner's call.

## Out of scope

Carrying on from a different ticket; feedback read from an issue tracker or from pull request comments (the command is where that will plug in); feedback on a joint lane's run.

## Testing

Unit tests for each rule, written first, including: every refusal above; a handed-back run given feedback that then passes (draft made ready, title and body rewritten, feedback section present); one that is handed back again (two trend lists); a passed run given feedback that passes again, and one that ends stuck (ready turned to draft); the feedback text reaches every prompt of the round and nothing of a scorecard but the counts does (the planted-marker test extended); the no-commit count starts again; a round interrupted and resumed; the waiting rule for a handed-back run. `tools/check_generic.py` clean; default suites pass. Then, by the controller: the real-sandbox suite alone, and run G-001-2 given feedback.

## Changed during the build

- **A passed run whose worker makes no change after feedback keeps its pull request ready.** The design turned it into a `[not passing]` draft; that would mark passing work as failing. The body says in a fixed sentence that the worker made no change in answer to the feedback. It applies however the round ended.
- **A run that fails on its cost limit is handed back**, in any round: the runner runs the graph's `hand_back` stage before the run ends, and the draft gives the reason in fixed words. Found in review: without it a round stopped by the limit left the pull request as the round before wrote it.
- **Feedback that was recorded but whose round never started is resumed** with `airlock resume` (found in review).
- **A feedback file is refused** when it lies inside the run records, hidden tests, a tickets folder or a credential's folder, when it is not a regular file, and when it holds a lone carriage return; Windows line endings are accepted.
- **airlock owns the title and body of its pull requests** and rewrites them whenever it finds one. Hand edits are lost; comments are not.
- Left for later, listed in the findings: a hand-back that itself fails after a cost stop leaves a stale pull request; "time" includes the time a pull request waited for its owner; feedback read from an issue tracker.
