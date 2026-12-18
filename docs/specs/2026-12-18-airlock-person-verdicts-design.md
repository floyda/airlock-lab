# airlock: keep a person's verdict on a criterion only a person can judge

Proposed on 18 December 2026, from Andy's review of how airlock performed in its first busy week (item 7). **Approved when merged.** Nothing crosses to a worker.

## Why

Some criteria cannot be tested by a program. The game's AC-24 and AC-25 say the page plays well; only a person playing it can say so. The carried-gate note (airlock-lab PR 63) lists them under `by_person` in the manifest. Then every passed run's report says "For a person to judge: AC-24, AC-25", so they are not forgotten. That note stops there: "airlock does not record the person's verdict".

So the verdict lives in a chat. Andy played the game five times this week, and his verdicts ("not much fun", "it kinda works ok", "seems to play alright") are in the project chat and the operator's log. Nothing in airlock knows whether AC-24 was ever met, on which commit, or how long ago. It is the only feedback loop with no record.

## What it does

**A verdict is an event in the ledger.** `airlock judged --lane NAME AC-24 met|not_met "<one line>"` records a `person_verdict` event: the criterion, the verdict, the line, the commit of the lane's base branch it was judged on (read with `git ls-remote`, or `--commit SHA`), the git identity of whoever ran it, and the time. It runs nothing and calls no model. The criterion must be under `by_person`, or it is refused: every other criterion is judged by hidden tests.

**The owner does not have to type it.** Andy does not want commands that are easily forgotten. The operator, or any Claude session working for the owner, records the verdict when the owner gives it in words ("seems to play alright" on slice 5 becomes `met`; "not much fun" becomes `not_met`), and tells the owner what it recorded. airlock ships this as a short skill, `record-verdict`, installed by `airlock skills install`, as `fix-agreement-spec` is. The skill reads the verdict back to the owner before recording it, and never records one the owner did not give.

**Reports say where each one stands.** The "For a person to judge" line on a passed run becomes one line for each criterion:

- `AC-24: met (Andy, 17 Dec, on ed317f1): "seems to play alright"`
- `AC-24: met on ed317f1, 4 merges ago; judge it again` when the base branch has moved past the judged commit
- `AC-25: never judged`
- `AC-24: NOT MET (Andy, 13 Dec, on 8230df1): "not much fun"`

The dashboard shows the same. `airlock list` gives each `by_person` criterion's latest verdict.

**A not-met verdict stops nothing.** It is the owner's own finding, for them to turn into a ticket. airlock reports it on every passed run until a later verdict says `met`.

## What it does not do

- It never makes a `by_person` criterion part of a ticket's gate. A worker is never told a person's verdict.
- It does not ask the owner to play: it only keeps what they said.
- `airlock judge` (the command from PR 63, which tests the base branch with no worker) does not use these verdicts.

## Questions for Andy

1. **The skill records for you.** Settled 18 December, Andy: yes, when there is an operator; it reads back what it recorded. Without an operator, the owner runs the command.
2. **"Judge it again" after how much change?** Settled 18 December, Andy: a verdict is old as soon as there is another merge to the base branch.

## Tests

- A verdict on a by-person criterion is recorded with its commit, identity, time and line.
- A verdict on a criterion that is not by-person is refused.
- A passed run's report gives each by-person criterion's latest verdict, or says it was never judged.
- A verdict on a commit the base branch has moved past is reported as needing a new judgement.
- A not-met verdict is reported and stops no run.
- No worker prompt holds a person's verdict.
