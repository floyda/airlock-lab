# airlock: the size of the change in the pull request body

Proposed on 11 December 2026, from [floyda/airlock#11](https://github.com/floyda/airlock/issues/11). **Not yet approved.** Nothing is built until Andy agrees this note. Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## Why

A team that reviews a stack of pull requests keeps each one under a size it can review. The owner splits work into tickets to fit, but only learns whether a ticket came out the right size by opening the diff. The body already has a `## For the reviewer` section (`stages/deliver.py`, `changes`), which says whether the image definitions or the lock file changed. It says nothing about the size of the change as a whole.

## The line

One more fixed line under `## For the reviewer`, always written, in fixed words:

```
This change adds A lines and removes R lines in F files.
```

- **Counted** by `git diff --numstat --no-renames BASE TIP` in the run's clone, where BASE is the run's base commit and TIP the commit the body describes. This is the same call `gitio.line_counts` makes for the lock file, with the same `SAFE` options and environment, so no diff driver, `textconv` or hook from the worker's commit is run. Git only reads the objects; nothing the worker wrote is run, built or unpacked.
- **A file git takes for binary** shows `-` for its line counts. It counts as a changed file and adds no lines. When there is one, the line says so: `… in F files, B of them binary.`
- **The lock file and the image definitions** are counted in the totals, like any file. The lock file's own line stays as it is, so a reviewer can subtract it. Leaving them out would make two numbers that do not add up. A lane cannot name other files as generated in this first version.
- **`## For the reviewer` is always present** from now on, because the size line is always written. Today the section appears only when there is something to say about the images or the lock file.
- **If the count cannot be had** (git fails or runs past its time limit), the line says `The size of this change could not be counted.` The run is never failed or stopped for it.

## The review size

An optional lane setting:

```yaml
review: {max_added_lines: 1500}
```

- A whole number from 1 upwards. `review` takes no other key in this first version, so a later one can be added without a change of meaning.
- When the change adds more lines than that, the size line ends with a fixed note: `This is over the lane's review size of 1500 added lines.`
- It never fails or stops a run, it is not a gate, and it changes nothing about how a run ends. It is there to tell the owner to split the tickets that have not run yet.
- It is for ticket lanes. A joint lane opens no pull request and takes no `review` key: the lane file refuses it, as it refuses any key a joint lane does not take.

## Where it is written

- **A delivered pull request**, for the commit delivered.
- **A handed-back draft**, for the branch's tip, the commit its body describes. A hand-back that ends with `nothing` (no commit was ever collected) opens no pull request, so it has no line.
- **A pull request rewritten after feedback**, counted afresh for the new tip, against the run's base commit, not against the round before.

## What the worker is told

Nothing. Neither the size nor the review size reaches a worker, at the start of a stage or after an attempt. A worker cannot split a ticket, so telling it the limit could only push it to cut corners. `crossing.py` and `stages/filter.py` do not change.

## Changes, by file

- `engine/src/airlock_engine/gitio.py`: `change_size(clone, base, tip)` returns added, removed, files and binary files, or `None` when it cannot be counted.
- `engine/src/airlock_engine/stages/deliver.py`: `changes` gains the size line and the note. `hand_back.py` already calls `changes` and needs no change of its own.
- `engine/src/airlock_engine/lanes.py`: `Lane.review: Review | None`, with `Review.max_added_lines: int >= 1`. A joint lane's model does not gain the key.
- `docs/interfaces.md` (the body, a lane file) and `docs/operating.md` (reading a pull request airlock opened).

## Out of scope

- Files named as generated and counted separately.
- Any gate on size.
- A size check before the pull request, for example in `filter`.

## Testing

Unit tests, written first, with test names as sentences:

- a delivered pull request states the lines added and removed and the files changed;
- a binary file counts as a changed file with no lines, and the line says how many were binary;
- a change over the lane's review size gets the note, and the run still passes;
- a change at exactly the review size gets no note;
- a lane without the setting gets the count and no note;
- a handed-back draft states the size of the commit its body describes;
- a pull request rewritten after feedback is counted against the run's base commit;
- a count that fails writes the fixed sentence and the run carries on;
- nothing about size reaches the worker (the planted-marker test extended);
- the lane file refuses `review` on a joint lane, and a `max_added_lines` below 1.

Then the default suite, `check_generic` and `check_docs`. No sandbox, meter or real test is needed for this change.
