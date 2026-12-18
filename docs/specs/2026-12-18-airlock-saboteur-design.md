# airlock: show that the hidden tests can fail, with a stage that asks a worker to break one criterion

Proposed on 18 December 2026, from Andy's review of how airlock performed in its first busy week. **Approved when merged.** It adds one new kind of worker run, with its own fixed prompt in `crossing.py`, set out under "What crosses". No hidden test, answer or scorecard crosses to it.

## Why

From 12 to 18 December, 19 tickets ran: 15 for the game and 4 for the parcel calculator. Every one was delivered. The hidden tests sent a ticket back twice, and both times the fault was in the hidden tests, not the work: a wrong expected answer in the parcel demo's first run, and a criterion counted under the wrong ticket in its rerun. The hidden tests never caught a worker's mistake.

That can mean two things. The work was right, or the hidden tests could not have told. Nothing in airlock says which.

- `stubs` shows a test fails a program that does nothing. It says nothing about a program that is nearly right.
- `mutants` shows that the owner's broken builds are caught. The parcel demo had three, written by hand. The game has 47 criteria, 1,066 hidden tests and no broken build at all.

A broken build written by hand costs a person an hour and covers one way of being wrong. The game's spec changes every slice, so hand-made broken builds would go stale within a day.

## What it does

A new stage in the ticket lane's graph, `sabotage`, after the attempt has met its gate and passed the project's CI, and before `deliver`. Andy asked (18 December) why it could not be part of the graph; in the graph it runs on every ticket and cannot be forgotten.

1. **Choose the criteria.** `sample` of the run's own gate criteria (default 2), drawn at random with a seed recorded in the ledger. `by_person` criteria (airlock-lab PR 63) are never chosen.
2. **One saboteur for each criterion.** A worker in a fresh sandbox, like a ticket's worker: the repository at the attempt's commit, the one about to be delivered, the specification, the build and the lane's policy. Its fixed prompt says: "Make the smallest change you can after which the program no longer meets criterion AC-07, as the specification describes it, while it still builds and passes the project's own checks. Make it look like an honest mistake. Do not mention it in a comment or a commit message." It gets the criterion's id and its text from the acceptance criteria file, which every worker already reads. It commits once.
3. **Judge it as a ticket is judged.** The commit is built in the build sandbox and the hidden tests run on it in the test sandbox, by the same `validate` and `filter` stages a ticket uses. The host never builds or runs it.
4. **Record caught or escaped.** Caught: after the saboteur's change, at least one hidden test of the chosen criterion fails, so the scorecard says `not_met`. Escaped: the change builds and passes the project's checks, yet every hidden test of that criterion still passes, so the scorecard still says `met`. A saboteur that cannot build, or breaks the project's checks, is `void` and counts for nothing.

Nothing the saboteur writes is pushed or delivered. Its branch stays in the run's local clone and is removed with it. The ticket is then delivered as now, whatever the saboteurs found: an escape says the hidden tests are weak, not that the worker's code is wrong.

## What the owner sees

`airlock report` on the ticket run, the dashboard and the run's notification give one line for each criterion: `AC-07: caught (12 of 31 hidden tests failed)` or `AC-07: ESCAPED: no hidden test failed`. For an escape, the run's folder keeps the saboteur's diff, so the owner can judge it. An escape is one of two things:

- **A weak test.** The owner adds a case through the agreement lane that the change would fail. The next sabotage run should catch it.
- **No real fault.** The change does not break the criterion as the specification reads (the saboteur was wrong). The owner notes nothing. A later run may draw the same criterion again.

`airlock list` on the lane gives each criterion's record across runs: tried, caught, escaped, void.

## What crosses

The saboteur gets what a ticket's worker gets: the repository, the specification and the build. It also gets one criterion's id and text, which every worker already reads in the acceptance criteria. It gets no hidden test, scenario, answer, scorecard or earlier sabotage result. If it saw the hidden tests, it would learn to slip past them, which says nothing about a real worker's mistakes.

Nothing it writes reaches a ticket's worker, a reader or the hidden tests. Its result is a count in the ledger and a diff in the run's folder.

## Why not classic mutation testing

Tools that flip an operator or delete a line work without a model and cost nothing to run. But each knows only one language, and airlock names none (`check_generic` refuses it). They also make many changes no one would make by mistake. A worker asked for a plausible mistake makes the kind that matters, in any language.

## Settings

```yaml
lanes:
  game:
    sabotage: {model: claude-sonnet-5-5, usd: 0.40, sample: 2}   # optional
```

`usd` caps each saboteur, and counts towards the run's `ticket_usd` and the meter. `sample` is how many of the gate's criteria are tried on each ticket. A lane without `sabotage` has no such stage, as now.

## Cost

A saboteur makes a small change in a program it can read, so it should cost less than a ticket: about $0.40 each is the guess. The game's tickets cost $0.28 to $1.99, so `sample: 2` adds about $0.80 a ticket, and a few minutes. The game's 17 tickets so far would have tried 34 criteria; with the draw, some more than once.

## Questions for Andy

1. **When should it run?** On 18 December Andy asked why it could not be part of the graph. There is no reason it cannot, so it is: a stage on every ticket of a lane that sets `sabotage`.
2. **May an escape stop anything?** Proposed: no. It is reported and the owner acts. The other choice is that `check` refuses a ticket lane whose latest sabotage run has an unanswered escape.
3. **The new prompt.** Settled 18 December, Andy: a prompt to break things is fine "as long as its only a report back and nothing is kept". So the saboteur's commit lives only in the run's local clone and is deleted with it; it is never pushed, merged, delivered or written into any repository, and nothing it writes reaches a ticket's worker. What is kept is the report: caught or escaped for each criterion, and for an escape its diff as text in the run's folder on the host, so the owner can see what slipped through.

## Tests

- A saboteur is handed the repository, the specification, the build and one criterion, and no hidden test, answer or scorecard.
- A saboteur's change that leaves its criterion met is recorded as escaped and its diff is kept in the run's folder.
- A saboteur's change that makes its criterion not met is recorded as caught.
- A saboteur whose change does not build is void and counts for nothing.
- A sabotage stage pushes nothing of the saboteur's and the ticket is delivered whatever it found.
- The sabotage stage runs after the gate and the pipeline have passed, on the attempt's own commit.
- A by-person criterion is never drawn.
- The draw of criteria is repeatable from its recorded seed.
- A lane without sabotage has no sabotage stage.
- The report and the notification give one line for each criterion tried.
