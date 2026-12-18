# airlock: before handing a chunk back, read the split cases again with fresh readers

Proposed on 18 December 2026, from Andy's review of how airlock performed in its first busy week. **Approved when merged.** Nothing new crosses to a reader: fresh readers are handed what any reader is.

## Why

When two readers split on a case, the chunk is handed back to the owner. A split has two causes, and they need opposite cures:

- **A gap.** The specification can be read two ways. The owner must settle it in words.
- **A slip.** The specification is clear and one reader misread it. Running the chunk again is the cure, and a spec edit only adds noise.

From outside they look the same. In the game this week, 10 chunks were handed back. Four were slips (c02-029, chunk-14-4, c19-017, c22-039). Three real gaps took five hand-backs. The operator once ruled a real gap a slip, ran the chunk again, and was handed back the same way, paying for a second run (chunk-12-3, then chunk-12-4: $2.54). The explainer cannot tell them apart either: it is told never to say which reading is right, and it called both kinds "ambiguous" (log finding 18).

The owner's question is always the same: would two fresh readers split again?

## What it does

A new optional stage for an agreement lane, `relook`, after `compare` and before `explain`.

1. **Only the split cases.** When `compare` finds cases that disagreed or were undecided, and no more than `relook.max` of them (default 10), two fresh readers read only those cases. They are the lane's readers, in fresh sandboxes, handed the specification and those cases' inputs, as in any round. They never see the earlier answers, or that there were any.
2. **Agreed on the second look.** When the two fresh readers agree on a case, that answer stands. The case is agreed and its scenario is written as usual.
3. **Split on the second look.** When they split again, the case stays split. If any case is still split, the chunk is handed back as now, with the explainer.

`agreed.json` lists the cases agreed on a second look under `relooked`, so they can be found. The ledger records how many were relooked and how many held, never which. `airlock report` says "6 cases split; on a second look 5 agreed and 1 split again".

A split that holds on a second look is very likely a gap. The report says so, and the owner can spend their time on the specification.

## What it costs

A reader's session costs about $0.25 for one to five cases (Sonnet $0.14 and Opus $0.35 for the pair, from the ledger's small runs). So a second look costs about $0.50. It replaces an owner's decision and often a whole round: a slip handed back today costs a full run of the chunk, $1 to $2.50 for the game's chunks.

`max` stops a run from relooking a chunk with many splits. Many splits mean a reader missed something big (as when the second reader never opened `SPEC.md`), or a real gap, and the owner should look.

## Settings

```yaml
      relook: {max: 10}   # optional; without it, a split chunk is handed back at once, as now
```

## What is not changed

- A feedback round still reads every case.
- The two original readers' split answers stay in the run's folder, with `disagreements-1.json` as now.
- `recheck` must not carry a case that split on the chunk's last run, even when the second look agreed it (see airlock-lab PR 63's recheck sample note; one line to add there).

## Questions for Andy

1. **Two fresh readers, or one?** Settled 18 December by Andy's yes to the note: two, so the case is agreed by two readers who agree with each other, as any case is. One fresh reader that sides with one of the first two is cheaper, but it lets three readers outvote one, which agreement never does today.
2. **Default on for the game's lane?** Settled 18 December by Andy's yes to the note: yes, with `max: 10`.

## Tests

- A chunk whose split cases agree on a second look is agreed, and its scenarios are written.
- A case that splits again on a second look hands the chunk back with the explainer.
- The fresh readers are handed only the split cases and never the earlier answers.
- A chunk with more split cases than max is handed back at once.
- Agreed answers list the cases agreed on a second look.
- The ledger records how many cases were relooked and held, never which.
- A lane without relook hands back a split chunk at once, as before.
