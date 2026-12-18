# airlock: test the recheck by reading a sample of the cases it carried

Proposed on 16 December 2026, from a review of airlock's feedback loops that Andy asked for after the carried-gate note (airlock-lab PR 59). **Approved when merged.** Nothing new crosses to a reader or a worker.

## Why

With `recheck` set, after a spec edit one model (the checker) reads the change beside a chunk's case inputs and lists the cases the change could alter. Only those are read again. Every other case keeps the answer agreed on the old spec, is stamped with the new spec's hash, and becomes a hidden test again (`docs/interfaces.md`, "Agreeing again only what a spec edit touches"). Andy chose this on 13 December to stop paying to read every case again after each small edit (the night of 13 December cost $36 in re-agreement).

What the checker leaves off its list is never looked at again. If it misses a case, a hidden test now expects the old reading, and the next ticket's worker is judged against it. The worker cannot see why and is told only "not met". The docs ask the owner to "agree every chunk whole before a release of the product". That is a step taken by hand, and it does not say how often the checker has been wrong in the meantime.

Nothing measures the checker. The ledger records what it carried, but never whether a carried answer was still right.

## What it does

**A sample of the carried cases is read again.** When the checker's list leaves cases to carry, the host draws `sample` of them at random (by default 10% of the carried cases, at least 2, or all of them if fewer). It adds them to the cases the readers read. The draw uses a seed recorded in the ledger, so it can be repeated.

- The checker never knows which cases were drawn: it has already finished.
- The readers do not know either. They get a list of cases, as now, and never see an old answer (unchanged).
- The sample is drawn after the checker's list is read, from the cases it did not list, so the checker cannot shape it.

**After `compare`, the sample is checked.** For each sampled case on which the readers agree, the host compares their answer with the carried one, by the same rule `compare` uses (equal as JSON values).

- **All the same**: the carried answers stand, as now. The ledger records how many were sampled and that none differed.
- **Any different**: the checker missed a case the change altered, so its other carried cases cannot be trusted either. The run reads every case not yet read, in the same run, as a `whole` chunk does (a new reason, `sample_differs`). It then agrees or hands back as usual. The ledger records how many sampled cases differed, never which, and the run's folder names them for the owner.
- A sampled case the readers disagree on is handed back like any other case. That is a spec question, not a miss by the checker.

**The owner sees the checker's record.** `airlock report` on an agreement run with `recheck` says "Carried 52 cases; read 6 of them again as a sample; none differed." Across runs, `airlock list` for an agreement lane gives the totals: sampled, differed, and chunks read whole because of it. That shows whether the checker can be trusted on this spec.

## Settings

`recheck: {model, usd, sample: 0.10}`. `sample` is a share of the carried cases from 0 to 1, with at least 2 read when it is above 0. `sample: 0` turns this off, and `airlock check` notes a lane that does so: "what recheck carries is never checked".

## Cost

For the game's chunks (40 to 74 cases), a typical edit touches a few cases. 10% adds about 5 cases to each reader's read. The cost is a little more reading in a session the readers are already running, not a new session. When the sample finds a miss, the rest of the chunk is read, which is what the owner would have paid without `recheck`.

## Settled

1. **10%, at least 2?** Settled 16 December, Andy: yes. It is cheap, and on a 60-case chunk where the checker missed one case in ten carried, it finds a miss often enough to show up in the totals within a few edits. It cannot promise to catch any single miss, so "agree every chunk whole before a release" stays in the docs.
2. **Read the rest of the chunk in the same run when the sample differs?** Settled 16 December, Andy: yes. The alternative is to hand back and let the owner choose, which costs a person's time for a decision that is almost always "read it all".

## Tests

- With recheck and a sample, the readers read the listed cases and a drawn sample of the carried ones.
- The draw is made after the checker's list is read and only from the cases it did not list.
- The seed of the draw is recorded and the same seed draws the same cases.
- Readers are not told which cases were drawn.
- A sample whose agreed answers equal the carried ones leaves the carried answers standing.
- A sampled case whose agreed answer differs makes the run read every case not yet read, with the reason sample_differs.
- The ledger records how many sampled cases differed, never which, and the run's folder names them.
- A sampled case the readers disagree on is handed back as any case is.
- Sample zero reads only the listed cases, and check notes it.
- The report says how many cases were carried, sampled and found different.
