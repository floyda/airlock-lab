# airlock: after a spec edit, agree again only the cases it touches

Proposed on 13 December 2026, from the game's operator log (finding 1) and Andy's choice of option C in the backlog. **Approved when merged.** It widens what crosses in one place, set out under "What crosses": a model is handed the change to the specification beside case inputs. No answer and no hidden test crosses.

## Why

Each scenario the `scenarios` stage writes records the hash of the whole spec folder. Any edit to any spec file changes that hash. `airlock check` then refuses every hidden test as being from another spec, and every chunk must be agreed again from scratch.

The game showed the cost. Spec draft 3 added two rules about jobs in `shipped` and `review`. Only chunk 6 held cases about those, but all seven chunks were run again: 286 cases, $3.63. Over the day the readers cost $7.04, and about $5 of that was forced re-runs. So the operator held spec fixes back and bundled them, and gaps stayed open longer.

The design for feedback as a spec edit (airlock-lab PR 38) makes edits more frequent, so this matters more.

## What it does

A new optional step for an agreement lane, `recheck`. When a chunk's agreed answers are from an older spec than the one in the folder now, `airlock run --lane <agree lane> <chunk>` does not run the whole chunk again. It does this instead:

1. **Finds the old spec.** The agreed answers' run recorded the spec's commit (`spec_commit`, recorded by the read stage today). The host reads the spec folder's files at that commit with git, read-only. With no commit recorded, or a commit git no longer has, airlock says so and runs the whole chunk, as today.
2. **Makes the change.** The host writes a unified diff of the spec folder, old to new, as text. If the diff is over 64 KB, the change is too large to check by parts, and the whole chunk runs.
3. **Asks a checker.** One model call, in a fresh worker sandbox like a reader's, with web search and fetch off. The sandbox holds the new specification, the diff, and the chunk's case inputs. It is told, in a fixed prompt from `crossing.py`, to list each case whose expected result the change could alter, and to list a case whenever it is unsure. It writes `/sandbox/touched.json`: a list of case ids, nothing else.
4. **Agrees the touched cases again.** Both readers read the new specification and answer the touched cases only, as in any agreement round. `compare` and `scenarios` run on those cases.
5. **Carries the rest.** For every case not listed, the agreed answer stands. Its scenario is written again with the new spec hash. The ledger records, for each carried case, that it was carried, by which check, and on which diff.

If the checker fails, runs out of budget, writes something that does not parse, or names a case id the chunk does not have, the whole chunk runs, as today. A failed check never carries a case.

## What crosses

The checker is handed the new specification, the diff, and the case inputs. These are what a reader is already handed, plus the diff, and the diff is made only from specification files. It is not handed any answer, the old agreed results, any hidden test, the owner's feedback, or which reader said what. A checker that saw the old answers could be steered by them, and they are not its business: it only says which cases the rule change reaches.

The checker's output is a list of case ids, checked against the chunk's own ids. Nothing it writes reaches a reader, a worker or the hidden tests.

## The lane

```yaml
lanes:
  game-agree:
    agree:
      # ... as now ...
      recheck: {model: claude-sonnet-5-5, usd: 0.30}
```

- `recheck` is optional. Without it, a stale chunk runs whole, as today.
- `airlock run ... --whole` runs the whole chunk even when `recheck` is set.
- `usd` caps the checker alone, and counts towards the run's `ticket_usd` and the meter.

## What the owner sees

`airlock report RUN` and the dashboard show three counts for a rechecked run: touched (agreed again), carried, and the checker's cost. `airlock status` shows which chunks are stale and whether each will be rechecked or run whole.

## The risk, and how it is held

A checker that misses a case leaves an old answer under a new spec. It is told to list a case whenever unsure, so its errors should fall on the side of re-running. Two more guards:

- A ticket run judged on carried cases will show a failure the readers never saw, as any wrong hidden test does. The run report names carried scenarios as carried, so the owner knows where to look.
- `airlock run --whole` is always there, and the runbook says to run every chunk whole before a release of the product.

A trial before merging the build: take the game's draft 2 to draft 3 change, recheck all seven chunks, and compare against the whole runs already in the ledger. The cases where the answers changed must all be listed. That trial costs about $2.

## Tests

Tests first. Each name is a sentence.

- A stale chunk with recheck set asks the checker and agrees only the touched cases again.
- A carried case's scenario is written again with the new spec hash.
- The checker is handed the new spec, the diff and the case inputs, and no answer.
- A checker that fails makes the whole chunk run.
- A checker that names an unknown case id makes the whole chunk run.
- A run with no recorded spec commit runs the whole chunk.
- A diff over 64 KB runs the whole chunk.
- Run with --whole ignores recheck.
- The ledger records each carried case and the check that carried it.
- A lane without recheck runs a stale chunk whole, as before.

## Questions for Andy

1. **Checker model:** Sonnet, capped at $0.30 a chunk (proposed), or the cheapest model the account has?
2. **Agreed earlier answers:** proposed above, the checker never sees them. Seeing them would let it judge more finely ("the answer was 120, and the new rule changes only parcels over 30 kg") but lets one model's reading of an old answer decide what is checked again. Keep them out?
