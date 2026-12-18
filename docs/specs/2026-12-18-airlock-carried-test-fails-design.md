# airlock: when a ticket fails only on carried hidden tests, stop and send the chunk back to the readers

Proposed on 18 December 2026, from Andy's review of how airlock performed in its first busy week, after the game's ticket T-016. **Approved when merged.** Nothing new crosses to a worker; it crosses less.

## Why

With `recheck` set, a case the checker leaves off its list keeps its old answer under the new specification (`docs/interfaces.md`, "Agreeing again only what a spec edit touches"). If the checker was wrong, that hidden test now expects the old reading.

T-016 showed what follows. Spec draft 14 gave agents places of their own. The checker did not list one `add` case whose old answer was a refusal for a full office, so it was carried. The worker built draft 14 correctly and met 1,115 of 1,116 hidden tests. The one failure was the carried case. airlock sent the worker round twice more with "not met" ($0.47 more), the worker rightly changed nothing, and the run was handed back as `worker_stuck`. Only a person reading the run could see that the test, not the work, was wrong.

This is the third ticket this week sent back by a wrong hidden test, and the first made by `recheck`. The recheck-sample note (airlock-lab PR 63, merged 18 December, not built yet) makes such misses rarer: it reads 10% of carried cases again. It cannot make them impossible, and today the ticket lane does not know which of its hidden tests were carried.

## What it does

1. **The scenarios stage marks carried tests.** A scenario written from a carried answer gets a second fixed first line: `# Carried from <run id> by recheck on spec sha256:<hash>.` The harness never reads it.
2. **The filter stage looks at what failed.** When a ticket's attempt fails its gate, the host reads the scorecard's failing scenarios (on the host only, as now). If every failing scenario is a carried one, the attempt is not sent back to the worker. The run stops as `carried_suspect`.
3. **The owner is told which chunks to read again.** `airlock report` says: `Every failing hidden test was carried by recheck, not read again. Agree these chunks whole: chunk-14 (1 test). Then run the ticket again.` The run's folder names the scenarios. The ledger holds the count and the chunk names only.
4. **Mixed failures go on as now.** If any failing test was read by both readers on this specification, the worker is sent round as usual, told only what it is told today.

The worker is never told that a test was carried, or which one failed. A worker that knew could learn to argue with tests.

## Options

- **Re-agree by itself.** airlock could run `airlock run --lane <agree lane> <chunk> --whole` and then the ticket again, with no person. That spends without asking, on a lane the ticket lane does not own. Not proposed now; possible once the owner trusts it.

## Questions for Andy

1. **Stop the run, or carry on and warn?** Settled 18 December, Andy: stop. Sending the worker round on a test the readers never read again wastes money and invites the worker to fit its code to a wrong answer.
2. **Re-agree by itself later?** Proposed: not now.

## Tests

- A scenario written from a carried answer begins with the carried line.
- An attempt whose every failing scenario was carried stops the run as carried_suspect and is not sent back to the worker.
- An attempt with any failing scenario that was read again goes back to the worker as before.
- The report names each chunk whose carried tests failed and how many, and the ledger holds no scenario id.
- The worker is told nothing about carried tests.
