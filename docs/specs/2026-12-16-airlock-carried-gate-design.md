# airlock: every ticket keeps the criteria earlier tickets delivered

Proposed on 16 December 2026, after Andy's answer in the project chat: "yes i think thats important, otherwise the hidden tests aren't really a regression suite". **Approved when merged.** This widens what crosses to a worker (more gate ids and their verdicts, of the kind it is already told), so it needs Andy's explicit agreement under the rule in airlock's `CLAUDE.md`.

## Why

A ticket's gate is the list of criteria in its header, and nothing else. The hidden tests run every scenario on every attempt, but `filter` keeps only the gate's criteria: a run passes when those are met, whatever else broke. So a ticket that breaks what an earlier ticket delivered still passes, unless its owner remembered to list the earlier criteria again.

Both worked examples show the owner doing that by hand, and once not doing it:

- Parcel: P-001 gated on AC-01 to AC-08; P-002 listed all 13 again.
- The game: T-002 gated on AC-05 to AC-10 and AC-18, and left out T-001's AC-01 to AC-04. T-003 gated on AC-11 to AC-18 and left out AC-01 to AC-10. Nothing broke, but nothing would have stopped it. From T-004 on the operator listed every earlier criterion; T-011's gate names 37 criteria, 33 of them earlier tickets'.

Hand lists go wrong in two ways: a criterion is forgotten, or a retired one is kept. The game's log records the second (finding 13): AC-11 was retired at draft 5, but tickets T-003 to T-006 name it, so it had to stay in the manifest or every run was refused, and "a retired criterion has no home".

## What is true today (checked against airlock `main`, af27cce)

The question in the project chat was answered from notes. Checked against the code, these parts need correcting:

- **`criteria: all` is not a gate setting.** It is a `footprint` setting from #41 (airlock PR 42): in a commit, `collect` refuses every criterion id in the manifest, not only the gate's. It never changes which criteria judge a run. There is no way today to say "gate on everything".
- **What does judge everything** is a joint lane's `verdict` stage, which takes every criterion in the manifest. It has no tickets.
- **`also_met`** (backlog item 5, `stages/filter.py` `also_met`) is read from the whole scorecard after a run *passes*, for the owner only. It lists criteria outside the gate whose scenarios all passed. An earlier criterion that broke is simply missing from that line: nothing says it broke, and the run is still delivered.
- **The mixed-spec refusal** (`checks.spec_problems`, asked by `control.py` before a ticket run) is right as described: a ticket lane's hidden tests may not hold scenarios written from two specs, or from a spec other than the lane's spec folder as it is now. So every criterion a run is judged on is judged on one reading of the spec.
- **A spec change** is re-agreed by the agreement lane (with `recheck`, only the cases the change could alter are read again) and its `scenarios` stage rewrites that chunk's scenario files. That part was right.
- **Which ticket is next**: the first file in name order with no run of that lane in the ledger (`docs/interfaces.md`, tickets). The ledger keeps every run by ticket and lane, and each run's `intake` output records the gate it ran on.

## What it does

### The gate a run is judged on

At `intake`, a ticket's gate becomes:

> the criteria earlier tickets delivered (**carried**), and the ticket's own `gate`, less any `retired` criterion.

- **Delivered** means: a run of an earlier ticket, on a ticket lane with the same `repo` and `holdouts` as this lane, whose `graph_result` is `passed`. Its criteria are the gate that run was judged on, read from its `intake` output in the ledger, so a ticket file edited or deleted later does not change what it delivered, and carrying is transitive (T-003 carries what T-002 carried).
- Same `repo` and `holdouts`, not the same lane name, so two lanes building one product (say one with `pipelines: gate` and one without) carry each other's tickets. Agreement and joint lanes have no tickets and carry nothing.
- A ticket run again (`T-004-2`) carries what *other* tickets delivered; its own earlier runs add nothing it does not already list.
- The list is ordered as the manifest orders it, each id once. A ticket's own gate may now name only what it adds: T-011's header could be `gate: [AC-40, AC-41, AC-42, AC-43]`. Today's full lists still work; an id both carried and listed counts once.

Nothing new is run. The hidden tests already run every scenario; only the line `filter` draws changes.

### Turning it off or narrowing it

It is on by default, so nobody has to remember it. The owner can step out of it in two places, each written down where it is read later:

- **A lane**: `carry: false` in the lane file, for a product whose tickets are meant to stand alone. `airlock check` notes a ticket lane with it off.
- **A ticket**: `leave_out: [AC-07]` in its header, with `because: "..."` (required, plain text, one line). The criteria are not judged in that run. They are not retired: the next ticket carries them again, because they were delivered and never taken back. This is for a ticket that knowingly breaks something for one step, such as T-007, which rewrote the whole engine for version 2.

A criterion that should stop being judged for good is retired instead (below), not left out ticket after ticket.

### Retired criteria

The manifest (`holdouts/airlock.yaml`) gains an optional list beside `criteria`:

```yaml
criteria: [AC-01, ..., AC-43]
retired: [AC-11, AC-27]
```

- A retired id stays a known criterion, so old tickets and the ledger still read, and `check` no longer refuses an old ticket for naming it. This gives AC-11 its home (game finding 13).
- It is never carried, and never judged: it is taken out of a run's gate even when the ticket's own header names it.
- A ticket that is *next* to run and names a retired id in its own gate is refused at `intake`, in fixed words: it is asking for something the hidden tests no longer test.
- `airlock check` refuses a manifest that lists a retired id with scenarios still under it, or an id under `retired` that is not under `criteria`.
- A joint lane's `verdict` leaves retired ids out too. Today a joint lane over the game's manifest would be `untestable`, since AC-11 and AC-27 have no scenarios.

### A carried criterion with no hidden tests

When a carried criterion is not retired and has no scenarios left (its chunks were removed and nothing replaced them), the run would end `untestable` after the worker had spent money. Instead `intake` refuses the ticket before any worker starts: "AC-07 was delivered by an earlier ticket and has no hidden tests now; retire it in the manifest, or give it hidden tests". The ids named are all already in the ledger's gates, so this is for the owner's terminal and the ledger only, like every intake refusal.

### Criteria nothing tests (added 16 December 2026, after the merge, at Andy's ask)

A review of airlock's feedback loops found the same kind of gap one step earlier. Nothing says when a criterion in the manifest has no hidden tests at all. `check` and `intake` ask only whether a gate's ids are *in the manifest*, not whether any scenario is under them. So:

- In the game, AC-19 ("the same input, the same output") and AC-20 ("never crashes") are in the spec and the manifest, have no scenarios, and no ticket has gated on them. Nothing has ever tested them, and nothing said so.
- AC-24 and AC-25 are "judged by a person playing it". airlock has nowhere to say that, so they look the same as the two above.
- A ticket whose gate names a criterion with no scenarios passes `check` and `intake`, pays for a worker attempt, and only then stops at `filter` as `untestable`.

What it adds:

- **A third list in the manifest**, beside `criteria` and `retired`: `by_person: [AC-24, AC-25]`, for criteria the owner judges by hand. Like a retired one, a `by_person` criterion is never carried and may not be in a ticket's own gate (refused by `check` and `intake`, in fixed words: airlock cannot judge it). Unlike a retired one, it is still part of the product: `airlock report` and the dashboard list it on every passed run, "For a person to judge: AC-24, AC-25", so it is not forgotten. airlock does not record the person's verdict; that is outside this note.
- **Every other criterion must have hidden tests.** `airlock check` counts the written scenarios under each criterion (reading the files, running nothing). A criterion that is neither retired nor `by_person` and has none is a problem, not a note, so `run` starts nothing until it is fixed: "AC-19 has no hidden tests; write some, or list it under by_person or retired". When the manifest has generators, `check` cannot know what they print without running them, so a criterion with no written scenario is a note instead, and `airlock-harness validate`, which does run them, makes it an error.
- **`intake` asks the same for the run's gate**, own and carried, before any worker starts, as already proposed above for carried criteria. The scorecard's `not_tested` at `filter` stays as the last net.
- `check` also refuses a manifest whose `by_person` names an id that is not under `criteria`, that is also retired, or that has scenarios.

For the game this means AC-19 and AC-20 need hidden tests (both suit a generator: run each input twice; feed random input) or a choice to retire them, and AC-24 and AC-25 go under `by_person`. Parcel's hidden tests are on GitLab and were not looked at for this.

Added tests:

- Check refuses a criterion that has no written scenario and is neither retired nor judged by a person.
- With generators in the manifest, a criterion with no written scenario is a note from check and an error from validate.
- A criterion judged by a person is never carried and is refused in a ticket's own gate.
- A passed run's report lists the criteria for a person to judge.
- Intake refuses a gate criterion with no hidden tests before any worker starts.

### Criteria whose scenarios were rewritten

When the spec changes and the agreement lane rewrites a chunk's scenarios, a carried criterion is judged on the new reading. That is the point: the regression suite follows the spec. The mixed-spec refusal already makes sure the run never mixes readings. The ticket that brings the code up to the new draft (the game's T-004, T-007, T-009 to T-011) is the one that will meet the change, and its body should say what changed, as those tickets already do.

A criterion whose meaning was split or renamed is handled by retiring the old id and adding the new ones.

### What the worker is told

Today the worker is told each gate criterion's id with `met` or `not met`, and for each not met how many of its checks fail. With carrying, the list is longer, and each carried id is marked so the worker knows why it is there:

> AC-05: not met (2 of 14 checks fail). Met by earlier work: keep it met.

That fixed sentence and the carried ids are new crossings. They are of the same kind as today's (ids and whole-number counts, never a scenario), and with `footprint: {criteria: true}` the carried ids are refused in commits like the rest of the gate. On a lane whose spec does not name its criteria, the worker learns ids an earlier worker was told but it was not. Andy is asked to agree this crossing by merging this note.

### What the owner sees

- `airlock report` and the dashboard: one line for the gate's makeup, "Judged on 37 criteria: 4 its own, 33 carried from T-001 to T-010 (left out: AC-07, because ...)."
- On a run that did not pass, the verdict table marks carried criteria, so the owner sees at once that the work broke earlier work rather than failed its own.
- `also_met` is unchanged in meaning (criteria outside the gate, all scenarios passing). With carrying, it shrinks to criteria no ticket has delivered yet, which is what it was for: seeing whether a split held.
- On a `body: plain` lane the merge request's `Acceptance: passed (N of N).` counts the whole gate, carried ones too. No id is named, as now.
- `airlock check` says, for each ticket lane, what the next ticket would carry: "lane lights-out: the next ticket (T-012) carries 37 criteria from 11 delivered tickets".

## Questions for Andy

1. **Passed or merged?** The proposal counts a ticket as delivered when its run passed, read from the ledger with no network. A passed run whose pull request was then closed without merging would still be carried, and the next ticket would be asked to build it again. Asking the forge whether each pull request merged would be exact, but adds a network call to every `intake` and has no answer on a local repo. Recommended: passed, from the ledger, with `leave_out` for the rare closed one.
2. **On by default for existing lanes?** Recommended yes. The game's next tickets already list everything, so nothing changes for them; parcel is finished.
3. **The new crossing** (carried ids marked "Met by earlier work: keep it met"). Recommended yes; the alternative is one unmarked list, which crosses the same ids without the sentence.

## Related, not designed here

After a spec change, before any ticket runs, run the new hidden tests against the base branch as it is (built in the build sandbox, as `validate` builds a worker's branch; no model, nothing on the host) and tell the owner which delivered criteria now fail. That is the list the next ticket will have to mend, known before money is spent on a worker, and it would show a spec change that broke more than intended. It reuses `validate`, `assemble` and `filter`, and could be an owner-run lane or a last stage of the agreement lane after `scenarios`. A design note of its own if Andy wants it.

## Tests

Tests first. Each name is a sentence.

- A ticket's gate carries the criteria every earlier passed ticket of the lane was judged on.
- A ticket that never passed carries nothing to later tickets.
- What is carried is read from the ledger, so a ticket file changed after it passed carries what it was judged on.
- A lane with the same repo and hidden tests carries the other lane's delivered tickets.
- A lane with other hidden tests carries nothing from this one.
- An id both carried and in the ticket's own gate is judged once.
- With carry set to false a ticket is judged on its own gate only.
- A ticket's leave out takes those criteria out of its run and the next ticket carries them again.
- A leave out without a because is refused.
- A retired criterion is never carried and never judged.
- A next ticket that names a retired criterion in its own gate is refused at intake.
- Check accepts an old ticket that names a retired criterion.
- Check refuses a retired criterion that still has scenarios.
- A carried criterion with no hidden tests stops the ticket at intake before any worker starts.
- A joint lane's verdict leaves retired criteria out.
- A worker is told which gate criteria were met by earlier work, in fixed words, and nothing else new.
- A carried criterion's id is refused in a commit under criteria true.
- The report says how many criteria a run was judged on, how many were carried and from which tickets.
- A run that broke a carried criterion does not pass, and its report marks the criterion as carried.
- Also met lists no carried criterion.
- A plain merge request body counts carried criteria and names none.
- Check says what the next ticket of each ticket lane would carry.
