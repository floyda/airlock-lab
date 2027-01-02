# factory/lights-out

The operator's side of the third worked example, a management game with the working title lights-out
(`docs/specs/2026-12-12-third-worked-example-game-design.md`). Nothing here is given to a worker or a reader.

- `lanes.yaml`: the lanes. `lights-out-agree` is the agreement lane; `lights-out` builds the game from the tickets.
- `tickets/`: one ticket for each piece of work in the specification's `ACS.md`, written just before it is run.
- `lessons.md`: short advice that every ticket's worker is given. A model may draft more into
  `.airlock/lessons-suggested.md` after a run; the operator takes one over only after reading it.
- `notify/to-log`: the notify receiver. It appends each event to `notifications.jsonl` here and shows a macOS
  notification with the event's kind and run. It sends nothing off the machine.
- `running-a-version.md`: what the operator does from a note to a release, in order. Start there when you take
  this over.
- `log.md`: the operator's log. Every choice made on Andy's behalf, every cost and every airlock finding.
- `.airlock/`: the ledger and each run's files, made by airlock, ignored by git.

The spec is the `lights-out-spec` checkout and the cases are in the `lights-out-holdouts` checkout, both beside
`licence-spec` in the folder above this notebook's `factory/` (ignored by this notebook's `.gitignore`). Both are
private repositories on GitHub. The product will be `lights-out`.

## Who runs it

An operator, a Claude session, runs every step here. Andy gives ideas and says what he thinks after playing. The
operator's limits:

- **Each version has a sum of its own**, which Andy allows on a card before its paid run, with the sum at which the
  operator stops and asks (`running-a-version.md`). A yes covers one version. The first limits, $50 a day and $300 a
  week, were raised many times in December: `log.md` has each.
- The limits of one run are in `lanes.yaml`: $50 an agreement run, which holds every chunk of every draft, and $65 when
  that will finish it (step 7 below); $5 a ticket, which may go on by itself to $25.
- The subscription token. One run at a time on the machine, and the parcel demo's runs go first.
- The operator settles what the specification means and merges product pull requests that pass, and logs each
  choice in `log.md`. It never changes airlock: a finding goes to Andy.
- It stops and asks when a ticket is handed back twice, when a limit is reached, and when airlock must change.
- Every rule added to the game's engine rests on research, or on experience people have written up and
  discussed (Andy, 17 December). The log names the sources for each new rule, with links.

The operator adds up each day's and week's spend from `airlock report`, since airlock has no limit for one project.

## Before the first run

1. `lights-out-spec` and `lights-out-holdouts` are cloned beside `licence-spec`, each on the commit named in `log.md`.
2. airlock is at `main`, `uv sync` has been run, and `uv run airlock check --lanes ../factory/lights-out/lanes.yaml`
   says the base image is current. A stale image is rebuilt only with Andy's OK, and never while another run is
   in flight.
3. `mkdir -p ../lights-out-holdouts/answers`.

## A ticket run

Run from `../airlock`. `uv run airlock run --lanes ../factory/lights-out/lanes.yaml --lane lights-out` runs the next
ticket, waits with no model for its pull request to be merged, and starts the one after, until something needs a
person. No session need stay awake for the waiting. Add `--once` for one run.

The lane's `protected` list names the project's own checks and build settings. A worker's commit that changes one is
refused. When a ticket needs such a change, make it on the base branch first.

`uv run airlock stop --lanes ../factory/lights-out/lanes.yaml --lane lights-out` ends it after the run in flight. One run
at a time on the Mac: a lane being followed starts its next run by itself, so stop it before starting another lane's.

## An agreement run, step by step

Run from `../airlock`. Keep the Mac's lid open: closing it puts the Mac to sleep, and a reader is lost.

1. **One new chunk first, by name**: `uv run airlock run --lanes ../factory/lights-out/lanes.yaml --lane
   lights-out-agree --once chunk-NN`. A mistake in the new rules then costs one chunk and not a whole run. Then the
   same line with no chunk named takes every chunk not yet agreed, new and old, as one run. Without `--once`, airlock reads any chunk still not agreed when that run ends, waits
   out the usage limit and the daily limit, and ends when a chunk is handed back. Two readers side by
   side, then `compare`, then, once a chunk is agreed, `scenarios`. When 1 to 10 cases split, fresh readers read
   those cases once more before anything is handed back (`relook`).
2. **Agreed**: the answers are in `../lights-out-holdouts/answers/<chunk>/<run id>/agreed.json` and the chunk's
   hidden tests are written. Commit both in `lights-out-holdouts`.
3. **Handed back**: read `explanation-<round>.md` and `disagreements-<round>.json`. For each case decide whether a
   reader slipped or the specification reads both ways. If it reads both ways, pick the reading that suits the
   game, change `SPEC.md`, commit, and write both readings and the choice in `log.md`. Then
   `uv run airlock feedback <run id> <a file saying what changed>`.
4. After each round, write the counts from `airlock status` (cases, disagreed, undecided) and the cost in `log.md`.
5. A spec fix can change what an earlier chunk agreed. Once the chunks for a piece have passed, run `airlock check`
   and agree again each chunk it names.
6. Then `uv run airlock-harness validate ../lights-out-holdouts/holdouts` and
   `uv run airlock-harness stubs --holdouts ../lights-out-holdouts/holdouts`. A scenario that passes a stub is a
   weak test: fix the template and agree the chunk again, or list it under `may_pass` with a reason.
7. **Near the limit.** At 80% of $50 the run says so (`limit_near`), with how many cases are left. When $65 will
   finish it, allow it while it goes:
   `uv run airlock allow <run id> --usd 65 --lanes ../factory/lights-out/lanes.yaml`. When it has already stopped,
   carry it on: `uv run airlock resume <run id> --usd 65 --lanes ../factory/lights-out/lanes.yaml`. Never start it
   again: a new run pays for its checkers and readers a second time. In draft 36 that cost about $15.

## Before paying to agree a new draft

- **Change no words of an older rule unless its meaning changes.** One clearer sentence about the harness in draft 36
  had about 4 in 10 of the older cases read again, and changed no answer. A sentence that readers split on is worth
  mending, but put it in a draft that changes that rule anyway, or say in `log.md` what it is expected to cost.
- **Keep the change to the specification under 128 KB.** `airlock check` says how large it is. Over that, airlock does
  not ask the checkers and reads every older case. Draft 36's was 57 KB.
- **Add to the one answer format, and commit it before a chunk is agreed on it.** A new member goes into
  `cases/answer.schema.json` as an optional one, so that every older answer still fits. airlock finds an older format
  in the repository's history. One it cannot find has its chunk read whole.

## Marks for the map, a report only

For the next two drafts after 37 (Andy, 29 December; `docs/specs/2026-12-29-airlock-map-sieve-design.md`). A *mark* says
"this rule change touches this function of the game". The session that writes the change to the specification writes
them. Nothing is skipped because of them, and no reader, checker or worker is told of them.

1. **When the change is final and before the agreement run**, write `notes/marks-draft-NN.json` in `lights-out-holdouts`:
   `{"places": [{"place": "hour.ts:pay", "because": "<the edited sentence>"}], "refused_inputs": true, "no_place": [{"item": "...", "why": "..."}]}`.
   - Go through every edited sentence, reworded ones too. Each gets a place, or a line in `no_place` saying why not.
   - Mark the narrowest functions whose result could change **for an older test**. Something that only happens for a new
     field or a new answer touches no older test. A place that only joins the new code to the old is not a mark.
   - `refused_inputs` is true when the change lets in an input that was refused before.
2. In a cloud container, never on the Mac, see what they pick:
   `node tools/marks.mjs <lights-out> <commit> <lights-out-holdouts> <commit> <marks file>`. With `-` for the marks file
   it lists the functions that can be marked. A mark that nearly every test runs is worth a second look, but never
   take one out only to make the count smaller.
3. **Commit the marks before the run starts**, and do not change them afterwards.
4. Once the new answers are merged, run the same line with the new holdouts commit at the end. Write in `log.md` how many
   were picked, how many answers changed and how many of those the marks missed. Tell Andy.
5. **After the second of the two drafts, put the decision to Andy**, with both drafts' counts: build the sieve in airlock
   on these marks, or remove this section and `tools/marks.mjs`. Do it before a third draft is agreed. If the marks miss
   an answer in the first draft, ask then.
