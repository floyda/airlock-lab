# airlock: after a spec edit, read the touched cases of every stale chunk in one go

Proposed on 18 December 2026, from Andy's review of how airlock performed in its first busy week. **Approved when merged.** Nothing new crosses to a reader: each reader is handed the same specification and case inputs as now, from more than one chunk.

## Why

Readers were 92% of what the game cost this week: $222 of $243. A reader's first job in every run is to read the whole specification, whatever it then answers. So a run that answers two cases costs nearly as much as one that answers twenty.

The ledger shows it. Runs that read 5 cases or fewer cost $0.49 on average for both readers. Runs of 60 cases or more cost $1.69. On 18 December the game's second pass on spec draft 12 used `recheck`: chunk-12-13 read 2 cases and cost $1.04; chunk-24-2 read 4 and cost $1.03. Each of the 14 chunks paid for the specification again.

`recheck` cut what each chunk reads. This cuts how many times the specification is read.

## What it does

A new form of the agreement run: `airlock run --lane NAME --stale`. It takes every chunk whose agreed answers are from another spec, and runs them as one run, `pool-<n>`.

1. **Check each chunk.** The `recheck` stage runs once for each chunk, as now, each checker in its own sandbox with only its own chunk's cases. A chunk whose check says `whole` (for any reason) has all its cases read.
2. **Read once.** Each reader is one worker stage, as now, handed the specification and the touched cases of every chunk at `/sandbox/cases/<chunk>/<case id>`. It writes `/sandbox/answers/<chunk>/<case id>.json`. The run's cases must fit the lane's `chunk_kb`; when they do not, the chunks are split into as few pools as fit, in name order, run one after another.
3. **Compare and write by chunk.** `compare` and `scenarios` run on each chunk's cases on their own, as if each chunk had had its own run. Each chunk gets its own `answers/<chunk>/<run id>/agreed.json` or `disagreements-1.json`, with the pool's run id. A chunk that does not agree is handed back on its own; the others keep their answers.

Feedback on a pool works as on a chunk, and starts a new round for the chunks that were handed back only.

## What it saves

On the game's second pass on draft 12 (14 chunks, $19.48), one pool would have read the specification twice in all, not 28 times. Taking the fixed cost of a reader's session as the cost of a run of 5 cases or fewer ($0.49 for both), that is about $6 to $7 saved on a $20 pass, and perhaps half an hour of the pass's 47 minutes, since each run also starts and stops its own sandboxes.

It saves nothing when every case has changed. On 18 December a script gave every game case a new `users` field. The cases' hash changed, so each chunk was read whole (reason `cases_changed`). That was right: the answers changed too. A pool of whole chunks larger than `chunk_kb` is split, and saves only the sessions it merges.

## What the owner sees

`airlock status` and the dashboard show a pool as one run, with a line for each chunk: touched, carried, agreed or handed back. `airlock list` for the lane shows each chunk's latest run as the pool's id.

## Questions for Andy

1. **Default or by hand?** Proposed: by hand, with `--stale`. Running a single chunk stays as it is.
2. **One reader prompt for many chunks.** The prompt gains one sentence: "The cases are in folders by chunk; answer every case in every folder." Acceptable?

## Tests

- A run with stale lists every chunk whose answers are from another spec and runs them as one run.
- Each chunk is checked on its own, and a checker is handed only its own chunk's cases.
- Each reader reads the specification once for every chunk in the pool.
- Each chunk's agreed answers are written to its own answers folder under the pool's run id.
- A chunk that does not agree is handed back while the others keep their agreed answers.
- Feedback on a pool starts a new round for the chunks that were handed back only.
- Cases over the lane's chunk_kb are split into as few pools as fit.
- A chunk the checker sends whole is read whole inside the pool.
