# airlock: show that the hidden tests can fail, with a worker asked to break one criterion

Proposed on 18 December 2026, from Andy's review of how airlock performed in its first busy week. **Approved when merged.** It adds one new kind of worker run, with its own fixed prompt in `crossing.py`, set out under "What crosses". No hidden test, answer or scorecard crosses to it.

## Why

From 12 to 18 December, 19 tickets ran: 15 for the game and 4 for the parcel calculator. Every one was delivered. The hidden tests sent a ticket back twice, and both times the fault was in the hidden tests, not the work: a wrong expected answer in the parcel demo's first run, and a criterion counted under the wrong ticket in its rerun. The hidden tests never caught a worker's mistake.

That can mean two things. The work was right, or the hidden tests could not have told. Nothing in airlock says which.

- `stubs` shows a test fails a program that does nothing. It says nothing about a program that is nearly right.
- `mutants` shows that the owner's broken builds are caught. The parcel demo had three, written by hand. The game has 47 criteria, 1,066 hidden tests and no broken build at all.

A broken build written by hand costs a person an hour and covers one way of being wrong. The game's spec changes every slice, so hand-made broken builds would go stale within a day.

## What it does

A new command, `airlock sabotage --lane NAME [--criteria AC-04,AC-07] [--sample N]`, on a ticket lane whose hidden tests have passed a ticket.

1. **Choose the criteria.** The ones named, or `N` drawn at random from the lane's criteria that a passed run met (seed recorded). `by_person` criteria (airlock-lab PR 63) are never chosen.
2. **One saboteur for each criterion.** A worker in a fresh sandbox, like a ticket's worker: the repository at the lane's base branch, the specification, the build and the lane's policy. Its fixed prompt says: "Make the smallest change you can after which the program no longer meets criterion AC-07, as the specification describes it, while it still builds and passes the project's own checks. Make it look like an honest mistake. Do not mention it in a comment or a commit message." It gets the criterion's id and its text from the acceptance criteria file, which every worker already reads. It commits once.
3. **Judge it as a ticket is judged.** The commit is built in the build sandbox and the hidden tests run on it in the test sandbox, by the same `validate` and `filter` stages a ticket uses. The host never builds or runs it.
4. **Record caught or escaped.** Caught: the chosen criterion is `not_met`. Escaped: it is still `met`. A saboteur that cannot build, or breaks the project's checks, is `void` and counts for nothing.

Nothing is pushed or delivered. The branch stays in the run's local clone and is removed with it.

## What the owner sees

`airlock report` on a sabotage run gives one line for each criterion: `AC-07: caught (12 of 31 hidden tests failed)` or `AC-07: ESCAPED: no hidden test failed`. For an escape, the run's folder keeps the saboteur's diff, so the owner can judge it. An escape is one of two things:

- **A weak test.** The owner adds a case through the agreement lane that the change would fail. The next sabotage run should catch it.
- **No real fault.** The change does not break the criterion as the specification reads (the saboteur was wrong). The owner notes nothing. A later run may draw the same criterion again.

`airlock list --sabotage` gives each criterion's record across runs: tried, caught, escaped, void.

## What crosses

The saboteur gets what a ticket's worker gets: the repository, the specification and the build. It also gets one criterion's id and text, which every worker already reads in the acceptance criteria. It gets no hidden test, scenario, answer, scorecard or earlier sabotage result. If it saw the hidden tests, it would learn to slip past them, which says nothing about a real worker's mistakes.

Nothing it writes reaches a ticket's worker, a reader or the hidden tests. Its result is a count in the ledger and a diff in the run's folder.

## Why not classic mutation testing

Tools that flip an operator or delete a line work without a model and cost nothing to run. But each knows only one language, and airlock names none (`check_generic` refuses it). They also make many changes no one would make by mistake. A worker asked for a plausible mistake makes the kind that matters, in any language.

## Settings

```yaml
lanes:
  game:
    sabotage: {model: claude-sonnet-5-5, usd: 0.40}   # optional; without it, `airlock sabotage` is refused
```

`usd` caps each saboteur. The run's whole cost counts towards the meter, as any run's does.

## Cost

A saboteur makes a small change in a program it can read, so it should cost less than a ticket. The game's tickets cost $0.28 to $1.99. At about $0.40 each, a sample of 5 criteria costs about $2, and all 47 about $19. The proposal is a sample of 5 after each slice, about $2, and the whole set before a release of the product.

## Questions for Andy

1. **When should it run?** By hand only, with the runbook saying "after each slice, sample 5" (proposed); or after every passed ticket, on 2 of its gate's criteria, by itself.
2. **May an escape stop anything?** Proposed: no. It is reported and the owner acts. The other choice is that `check` refuses a ticket lane whose latest sabotage run has an unanswered escape.
3. **The new prompt.** It is a new crossing: a worker told to break something. Is that acceptable?

## Tests

- A saboteur is handed the repository, the specification, the build and one criterion, and no hidden test, answer or scorecard.
- A saboteur's change that leaves its criterion met is recorded as escaped and its diff is kept in the run's folder.
- A saboteur's change that makes its criterion not met is recorded as caught.
- A saboteur whose change does not build is void and counts for nothing.
- A sabotage run pushes nothing and opens no pull request.
- A by-person criterion is never drawn.
- The draw of criteria is repeatable from its recorded seed.
- A lane without sabotage refuses the command.
- The report gives one line for each criterion tried.
