# airlock: refuse every criterion id in commits, and criterion ids in a plain-body ticket

Proposed on 14 December 2026, from [floyda/airlock#41](https://github.com/floyda/airlock/issues/41). **Not yet approved.** Nothing is built until Andy agrees this note. Part 1 changes what a refusal can tell a worker, so it needs Andy's agreement on that point. Part 2 only refuses more. Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## Why

With `footprint: {criteria: true}`, every criterion id is taken out of the worker's summary, but `collect` refuses a commit only for the ticket's own gate ids (`words.for_lane` with `gate`). That is deliberate: a refusal names the word it found, so a worker must never learn from one an id it was not told. Two routes stay open:

1. **Later criteria in the specification.** When a task is split into a stack of tickets, the first ticket's worker reads the whole specification, including ids that later tickets will gate on. A comment such as `# not yet: AC-12` is not refused, because `AC-12` is not in this ticket's gate.
2. **The ticket body.** On a `body: plain` lane the ticket's title and body go into the pull request as written. `airlock check` notes a ticket that names a criterion id or a refused word, but the run still goes ahead.

## 1. `criteria: all`

A third value beside `true` and `false`, chosen by the owner. In a commit, `collect` refuses every criterion id in the hidden tests' manifest, not only the gate's. The refusal uses today's words ("holds "AC-12", which may not be committed") and names only the id the worker wrote itself.

**What a refusal could teach.** A refusal tells the worker that a string it wrote is refused. If the worker had not read that id anywhere, the refusal would confirm that the hidden tests have a criterion of that name, which is an oracle on the hidden tests, however small. So:

- `airlock check` **refuses** `criteria: all` unless every criterion id in the manifest appears, as a whole word, in the specification folder that the worker is given. Then the worker has read every id it could be refused for, and a refusal teaches it nothing. That is the case the issue describes: ids written in the specification.
- `prepare` makes the same check at the start of every run, since the spec or the hidden tests can change after `check`. A run whose spec no longer names every id stops as `misconfigured` before any worker starts, with fixed words that name no id.
- The docs say plainly what `all` is for, and that `true` stays the right choice when the specification does not name its criteria.

**The simpler alternative, which already works.** A project can give every id a prefix that no ordinary text uses, such as `AC-`, and list the prefix in `words`. The docs will show that pattern first, as it needs no new setting. `all` is for projects whose ids have no such prefix.

## 2. Refuse, not note, a plain-body ticket that carries an id

On a lane with `body: plain` and `criteria` set (`true` or `all`), or with `words` set:

- `airlock check` **refuses**, rather than notes, a ticket whose title or body holds a criterion id or a refused word. The words stay as today's note, which names the ticket and the word: "reword the ticket, for example by naming the behaviour, not the criterion".
- `intake` refuses the same ticket at the start of a run, as it refuses a ticket whose gate names no hidden tests today. The reason is in the ledger only, on the host, before any worker starts.
- airlock never changes the owner's words. The owner rewords the ticket.

## What crosses

Part 1: with `all`, a refusal can name an id outside the gate, but only one the worker wrote, and only when the specification already names every id (checked by `check` and `prepare`). Nothing new reaches the worker that it had not read. `crossing.py` is unchanged: the refusal words are today's. `docs/clean-room.md` gains a row naming the tests for the check.

Part 2: nothing. It refuses earlier.

## Changes, by file

- `engine/src/airlock_engine/lanes.py`: `footprint.criteria` takes `true`, `false` or `all`.
- `engine/src/airlock_engine/words.py`: `for_lane` drops the gate limit when `criteria` is `all`.
- `engine/src/airlock_engine/checks.py`: the spec-names-every-id check for `all`. `_plain_body_notes` moves from `notes` to `problems`.
- `engine/src/airlock_engine/stages/prepare.py`: the same spec check at the start of a run.
- `engine/src/airlock_engine/stages/intake.py`: the ticket refusal.
- Docs: `docs/interfaces.md` (the setting) and `docs/your-project.md` (the prefix pattern first, then `all`).

## Testing

Unit tests, written first, with test names as sentences:

- with `criteria: all`, a commit holding a later ticket's criterion id is refused, naming only that id;
- with `criteria: true`, the same commit is not refused, as today;
- `check` refuses `criteria: all` when the specification does not name every criterion id, and accepts it when it does;
- a run whose specification no longer names every id stops as misconfigured before any worker starts, with words that name no id;
- on a plain-body lane, `check` refuses a ticket whose title or body holds a criterion id or a refused word;
- `intake` refuses the same ticket, and no worker starts;
- a refused word used as a prefix in `words` refuses every id that starts with it.

Then the default suite, `check_generic` and `check_docs`. No real run is needed.
