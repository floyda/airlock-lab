# airlock: larger agreement cases, and a limit on a chunk

Proposed on 14 December 2026. Andy has a real agreement case whose input is one 128 KB file, and airlock refuses it: a case may be at most 64 KB. **Approved when merged.** Nothing new crosses to a worker: no prompt changes.

## Why

The 64 KB limit came with the agreement lane on 11 December. No reason was recorded beyond matching airlock's other 64 KB limits. It guards nothing real. The real concern is how much a reader must hold in its context, and a chunk may hold 1,000 cases of 64 KB, which is 64 MB, far past any model's context. So the per-case limit refuses a sensible case and lets through a hopeless chunk.

A limit on what a chunk holds in total is the honest guard. The per-case limit stays as a sanity check, but the lane may raise it.

## What it does

Two optional keys in an agreement lane's `agree`:

```yaml
lanes:
  my-agree:
    agree:
      case_kb: 128    # the most one case may be; default 64, from 1 to 1024
      chunk_kb: 384   # the most a chunk's cases may come to together; default 384, from case_kb to 4096
```

- `case_kb` replaces the fixed 64 KB. A lane without it behaves as today.
- `chunk_kb` is new. 384 KB is about 100,000 tokens, half of a 200,000-token context, leaving room for the specification, the answers and the reader's own work. A lane whose readers have a larger context may raise it.
- `chunk_kb` below `case_kb` is refused when the lane file is read.
- Both are checked wherever a chunk's cases are listed: `airlock check`, each reader, the recheck checker, the explainer, the scenarios stage and `airlock feedback`'s quote check. A chunk over either limit is refused in fixed words naming the chunk (and, for `check`, the case), as a case over 64 KB is today.
- Every chunk in the worked example and the game is under 100 KB, so the new default refuses none of them.

## Knock-on limits

- **The reader's turns.** Claude Code reads a large file in parts: its file reader stops at about 25,000 tokens a call, and a shell command's output at 30,000 characters. A 128 KB case takes four or five reads where a small one takes one. So a reader gets one more turn for each 32 KB of cases it is handed: 60, plus two a case, plus one for each 32 KB. A chunk of 46 small cases gets the same turns as now, plus one or two.
- **The recheck checker and the explainer.** Both are handed case inputs and have a fixed 80 turns. Each gets the same one more turn for each 32 KB of cases it is handed. The chunk limit also bounds what they are handed, since both see at most one chunk.
- **The answer limit.** An answer still comes out of the sandbox through a 64 KB limit, and the reader is told so. A large input does not need a large answer, so this stays. Raising it would change what the reader is told, which needs its own note.
- **The explainer's report.** Still capped at 32 KB. It describes the gaps; it does not quote whole cases.
- **The dashboard and replay.** Neither reads case inputs, so nothing changes there.
- **The lane's hash.** Adding either key changes the lane's recorded hash, as any lane edit does. It does not make agreed chunks stale: staleness follows the specification, the cases and the format.

## Tests

- A case over 64 KB is refused when the lane sets no case_kb.
- A case of 128 KB is taken when the lane sets case_kb to 128.
- A chunk whose cases come to more than chunk_kb is refused, naming the chunk.
- A lane whose chunk_kb is below its case_kb is refused.
- A reader is given one more turn for each 32 KB of cases it is handed.
- The checker and the explainer are given one more turn for each 32 KB of cases they are handed.
- The list of what may cross to a worker is unchanged.

The docs (`docs/interfaces.md`, "Chunks and cases" and "The run") change with the build, in one airlock pull request.
