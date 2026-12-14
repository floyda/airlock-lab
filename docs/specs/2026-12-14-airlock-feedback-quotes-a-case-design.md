# airlock: refuse a spec edit or note that quotes a case's input

Proposed on 14 December 2026, from [floyda/airlock#39](https://github.com/floyda/airlock/issues/39). **Not yet approved.** Nothing is built until Andy agrees this note. It narrows what can reach a worker, and widens nothing. Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## Why

On a handed-back agreement run, the owner edits the specification with the disagreements report (or the explainer's report) open beside it. `airlock feedback RUN FILE` then commits the edit and the note (`CLARIFICATIONS.md`) into the spec's checkout. Today it refuses a note that names a case id (`clarify.named_cases`), and nothing else.

If the edit or the note quotes a case's input word for word, for example "the value `ab12x00123` is refused", that case, and in effect its expected answer, is now in the specification. Every later reader and every build worker reads the specification, so a worker can fit its code to that one case. The edit is drafted in the same sitting as reading the report, often with a model's help, so copying a line across is the easy mistake. The owner is the one person who sees both, at that moment, so a mechanical check then is worth more than a review rule.

## What counts as a case's input

Every case of the lane, in every chunk, not only the run's chunk or the cases that disagreed. A later chunk's case in the specification is just as bad.

- A case that parses as JSON gives each of its string values, at any depth, and each object key.
- Any other case gives each of its lines, with white space trimmed at both ends.
- A piece counts only if it is at least `quote_min` characters long, default 6. Short common values such as `true`, `0` or `GB` would otherwise refuse ordinary text. `quote_min` is an `agree` setting from 4 to 64. `airlock check` refuses a value outside that range.
- Matching is exact and case-sensitive, a plain substring search with no patterns, so nothing slow runs on the host.

## Why not a prefix

A prefix that the owner chooses works for criterion ids, because the owner names them (see the note for airlock#41). A case's input is test data that must look like real input to the product, so it cannot carry a marker. The minimum length is the tuning point instead.

## What is checked, and when

`airlock feedback` on an agreement run checks, after the case id check and before it commits anything:

- the note;
- every line the owner's edit adds, across every file under the spec folder: the uncommitted changes to tracked files, and every line of an untracked file. Removed lines are not checked.

A spec file that is not UTF-8 text is read with replacement, so a binary file cannot hide a match and cannot fail the check either.

## The refusal

Nothing is committed, and the owner's edit is left in place. The command exits non-zero with fixed words that name the file and line, or "the note" and its line, and never the case's id or the quoted text:

> `spec/rules.md` line 42 quotes a case's input word for word. Write it as a rule of the specification, in general terms; nothing was changed.

The owner can find the text on that line. The words name no case, so the message is safe in a terminal log.

## `airlock check`

For an agreement lane, `check` notes, but does not refuse, a spec folder that already holds a case's input, with the same words. A specification written before the lane existed may hold one innocently, and the owner should decide. A note is the right level here: refusing would stop every run on a spec that the owner may have meant.

## Changes, by file

- `engine/src/airlock_engine/clarify.py`: `case_pieces(cases, quote_min)` and `quoted(text, pieces)`, which gives the first line that quotes a piece; `added_lines(spec)`, read with git on the host's own checkout. That is the owner's checkout, not anything a worker wrote.
- `engine/src/airlock_engine/agreement.py`: `feedback` calls them after `named_cases`.
- `engine/src/airlock_engine/lanes.py`: `agree.quote_min`.
- `engine/src/airlock_engine/checks.py`: the note.
- `docs/interfaces.md` (feedback on an agreement run, `quote_min`) and `docs/clean-room.md` (a row for each test below).

## Out of scope

- Checking the build worker's own text or a reader's answers. Neither is the specification.
- Near matches: a case's input reworded, split across lines or with its case changed. The check catches the easy mistake, not a determined one. The docs say so.

## Testing

Unit tests, written first, with test names as sentences:

- a note that quotes a case's input word for word is refused, naming the note's line and neither the case nor the text;
- a spec edit whose added line quotes a case's input is refused, naming the file and line, and nothing is committed;
- a case from another chunk counts as much as the run's own;
- a removed line that quoted a case is not refused;
- a new, untracked spec file is checked line by line;
- a piece shorter than `quote_min` does not refuse ordinary text, and `quote_min` outside 4 to 64 is refused by `check`;
- a JSON case gives its string values and keys, and any other case gives its trimmed lines;
- `check` notes a spec folder that already holds a case's input, and does not refuse it;
- a feedback that quotes nothing is committed as today.

Then the default suite, `check_generic` and `check_docs`. No real run is needed: nothing here reaches a sandbox.
