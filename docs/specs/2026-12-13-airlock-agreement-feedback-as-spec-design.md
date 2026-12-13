# airlock: feedback on an agreement run becomes part of the specification

Proposed on 13 December 2026, from Andy's question after both worked examples. **Approved when merged.** It widens nothing that crosses: the owner's words reach the readers only as part of the specification, which every later worker is also handed.

## Why

On an agreement lane, `airlock feedback RUN FILE` keeps the owner's text in the run's folder and the ledger, and starts round 2. No reader ever gets the text (`agreement.py`, `feedback`: "never handed to a reader"). Round 2 readers get the same specification and one fixed sentence: "The specification may have changed since it was last read. Read it afresh, and answer every case again."

So round 2 is a fresh roll of the dice, not a correction. Both worked examples showed it:

- The game's `chunk-01-4`: the second reader never opened `SPEC.md`. The owner's feedback said so, and round 2 was handed back the same way, because the reader never saw the feedback.
- The parcel demo: two rounds settled by "read again, no spec change". They agreed the second time by chance, not because anything was said to the readers.

Two operators read `airlock feedback` as reaching the readers. The name says it does.

The rule behind today's behaviour is right: a reader sees only what a worker will later see. The hidden tests come from the readers' answers. If the owner's words reached the readers but not the specification, a test could rest on words no worker ever reads. The fix is to keep that rule and put the words where both will see them: in the specification.

## What changes

On an agreement lane, `airlock feedback RUN FILE` does what an owner does by hand when they edit the specification, and then starts round 2.

1. **Checks the text** as today: UTF-8, not empty, at most 16,000 bytes, no control characters. It also refuses text that names a case id of the lane (`c01-004`, `c02-029.json`). A case id means nothing to a worker, and it would point the readers at one case's answer rather than at a rule.
2. **Checks the spec folder.** It must be inside a git checkout, on a branch, with nothing uncommitted under the spec folder. Otherwise airlock refuses, says why in fixed words, and changes nothing. Changes elsewhere in the checkout are left alone and are not in the commit.
3. **Writes the text** to the end of `CLARIFICATIONS.md` in the spec folder, under a heading airlock writes: `## Clarification, 13 December 2026`. The file is made if it is not there. The heading names no run, chunk, case or round.
4. **Commits that one file** in the spec's checkout, with the owner's own git identity and a fixed message: `Clarify the specification`. airlock does not push. The owner pushes the spec as after any edit.
5. **Records** a `feedback` event in the ledger, as today, with the commit, the old and new spec hash, and a copy of the text in the run's folder.
6. **Starts round 2.** Both readers are handed the specification as it now is, `CLARIFICATIONS.md` included, with today's fixed sentence. Nothing else in round 2 changes.

On a ticket lane nothing changes: feedback goes to the worker, as now.

## What crosses

Nothing new. The clarification is part of the specification, so it reaches the readers in round 2 and every worker after them, in the same words. The readers are not told it came from feedback, which case started it, or which reader disagreed.

The reader prompt already tells a reader that the specification is every file in its folder and to read every one (airlock PR 34). `CLARIFICATIONS.md` needs no new sentence.

## Writing a clarification

A clarification is specification text, not a message to a reader. "An insured value is written in digits only: `1.0`, `1e3` and `-0` are not well formed" is a clarification. "Reader 2, you missed SPEC.md" is not one, and should not be committed. The owner decides what the specification means. The `fix-agreement-spec` skill already helps draft the wording from the explanation. It gains a line saying the result goes to `airlock feedback`, and must read as part of the specification.

A clarification may give an example input and its result, as any specification may. If it gives the very input of a case that disagreed, that case's agreement then shows only that both readers read the example. `airlock feedback` cannot see that, since it refuses case ids but not inputs. `docs/your-project.md` says so in one sentence.

## Other chunks

A new commit in the spec folder changes the spec's hash. As after any spec edit, every other chunk's written scenarios are then from another spec, and `airlock check` says so. After the commit, `airlock feedback` lists the chunks that are now stale, with the cost of their last agreement run, so the owner sees what the clarification costs.

Item 1 of the backlog (re-checking only the cases a spec change touches) will make this cheap. This note does not wait for it.

## What can go wrong

- **The commit fails** (a hook refuses it, or git is missing): `CLARIFICATIONS.md` is put back as it was, nothing is recorded, and round 2 does not start.
- **The spec folder is not in a git checkout:** refused. Spec folders in both worked examples are checkouts, and a spec that is not under version control cannot be traced to the tests built from it.
- **Round 2 fails to start** after the commit (the run's cost limit is spent, say): the commit stays, since it is a correct change to the specification. The ledger records it, and `airlock status` says round 2 did not start and why.

## Tests

Tests first, as for every airlock change. Each name is a sentence.

- Feedback on an agreement run commits the text to CLARIFICATIONS.md and starts round 2.
- The round 2 readers are handed the specification with the clarification in it.
- The round 2 readers are handed no other words from the owner.
- Feedback naming a case id is refused and changes nothing.
- Feedback on a spec folder with uncommitted changes is refused and changes nothing.
- Feedback on a spec folder outside a git checkout is refused.
- A failed commit leaves CLARIFICATIONS.md as it was and starts no round.
- The ledger records the commit and the old and new spec hash.
- Feedback lists the chunks the new spec hash makes stale.
- Feedback on a ticket lane still goes to the worker.

## Questions for Andy

1. **File:** one `CLARIFICATIONS.md` in the spec folder, newest last (proposed), or appended to the end of the main spec file? A separate file keeps the owner's own text untouched and makes clarifications easy to fold in later.
2. **Push:** airlock commits but does not push (proposed), as for every other spec edit. Or should it push the spec branch too?
