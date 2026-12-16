# airlock: new hidden tests go through `stubs` before a ticket is judged on them

Proposed on 16 December 2026, from a review of airlock's feedback loops that Andy asked for after the carried-gate note (airlock-lab PR 59). **Approved when merged.** Nothing new crosses to a worker.

## Why

`airlock-harness stubs` runs every hidden test against builds that do nothing useful (`exit-0`, `exit-1`, `exit-2-stderr`, `echo`, `empty-json`, and the project's own stubs). A test that one of them passes cannot tell a real build from a fake one, unless the owner listed it under `may_pass`. It is how the owner learns that a test is too weak to judge anything. `mutants` does the same with builds broken on purpose, against a good build.

Both are commands the owner runs by hand. Since 12 December the agreement lane's `scenarios` stage writes hidden tests on its own, and the `recheck` stage rewrites them after a spec change. The stage checks that the folder loads, as `validate` does, but no stub ever runs against what it wrote unless the owner remembers. Nothing records which version of the hidden tests last passed `stubs`, so nobody can tell whether the tests a ticket is about to be judged on ever did.

The worked examples ran `stubs` by hand after each batch (the game's log: "`stubs`: ok, proves AC-02 to AC-10, …"). Again the safe step exists, but only if someone remembers.

## What it does

1. **The `scenarios` stage runs `stubs` on what it wrote.** After the folder loads, the stage runs `airlock-harness stubs --seal` on the hidden tests, in a test sandbox with no network, as the ticket lane's test stage runs the harness. Nothing a worker wrote is in it: only the owner's hidden tests and the stubs. The stage today uses no sandbox; this gives it one, started and removed within the stage. If a scenario passes a stub it may not, the folder is put back as it was, the scenarios and stubs that failed go to `stubs-problems.txt` in the run's folder (the only place a case is named), the agreed answers stay, and the run fails as `scenarios_weak`. The owner then fixes the template, the spec or the case, or adds `may_pass` for a scenario whose right answer really is what a stub prints (the game's six usage errors: exit 2, a line on standard error).
2. **Every pass is recorded.** A `stubs` event in the ledger holds the hidden tests' hash (the same `sha256:` the scorecard carries) and the `proved` list. `airlock stubs --lane NAME`, a new owner command, runs the same thing for any lane and records the same event, for hidden tests the owner wrote or changed by hand.
3. **A ticket run asks for it.** `airlock check`, and `run` and `resume` of a ticket lane at their start, look for a `stubs` event that passed for the hidden tests' hash as it is now. With none: "the hidden tests have changed since stubs last passed on them; run `airlock stubs --lane NAME`". As a problem, so nothing starts until it has.
4. **The report says what is not proved.** `airlock report` on a ticket run lists the gate's criteria that are not in the latest `proved` list: "Not proved by stubs: AC-01 (a stub may pass some of its tests)". For the owner only.

The hash is worked out on the host by reading the hidden tests' files, as the harness does; nothing is run to get it.

## What stays by hand

`mutants` needs a good build, one that meets every criterion, and broken builds the owner makes. On a sliced build no base branch meets every criterion until the last ticket, so it cannot run after every scenario change. It stays an owner command. When `airlock judge` (`2026-12-16-airlock-judge-without-a-worker-design.md`) judges a base branch that meets every criterion, it could run `mutants` with that build as the good one; that is left for later.

## Questions for Andy

1. **A problem, or a note?** Settled 16 December, Andy: a problem (blocked). a ticket judged on tests no stub has been tried against is the gap. The cost is one `airlock stubs` after any hand edit to the hidden tests.
2. **Fail the agreement run on a weak test?** Recommended yes, with the folder put back, so a weak test never sits in the hidden tests. The alternative is to keep the scenarios and report the weak ones.

## Tests

- The scenarios stage runs stubs on the hidden tests it wrote, in a test sandbox with no network.
- A written scenario that passes a stub it may not puts the folder back and fails the run as scenarios_weak.
- A scenario under may_pass that passes its stub does not fail the run.
- The scenarios and stubs that failed are named only in the run's folder.
- A passed stubs run is recorded with the hidden tests' hash and the criteria it proved.
- The stubs command records the same event for a lane's hidden tests.
- Check refuses a ticket lane whose hidden tests have no passed stubs record for their hash.
- A ticket run refuses to start when the hidden tests changed after the last passed stubs record.
- The report lists the gate's criteria that stubs did not prove.
- Working out the hidden tests' hash runs nothing.
