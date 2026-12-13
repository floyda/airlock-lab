# airlock: feedback on an agreement run becomes part of the specification

Proposed on 13 December 2026, from Andy's question after both worked examples. **Questions answered by Andy on 13 December 2026; approved when merged.** It widens nothing that crosses: the owner's words reach the readers only as part of the specification, which every later worker is also handed.

## Why

On an agreement lane, `airlock feedback RUN FILE` keeps the owner's text in the run's folder and the ledger, and starts round 2. No reader ever gets the text (`agreement.py`, `feedback`: "never handed to a reader"). Round 2 readers get the same specification and one fixed sentence: "The specification may have changed since it was last read. Read it afresh, and answer every case again."

So round 2 is a fresh roll of the dice, not a correction. Both worked examples showed it:

- The game's `chunk-01-4`: the second reader never opened `SPEC.md`. The owner's feedback said so, and round 2 was handed back the same way, because the reader never saw the feedback.
- The parcel demo: two rounds settled by "read again, no spec change". They agreed the second time by chance, not because anything was said to the readers.

Two operators read `airlock feedback` as reaching the readers. The name says it does.

The rule behind today's behaviour is right: a reader sees only what a worker will later see. The hidden tests come from the readers' answers. If the owner's words reached the readers but not the specification, a test could rest on words no worker ever reads. The fix is to keep that rule and put the words where both will see them: in the specification.

## What changes

On an agreement lane, `airlock feedback RUN NOTE` commits the owner's fix to the specification, records what changed, and starts round 2, in one step. The specification files stay the one specification in use; `CLARIFICATIONS.md` is the record of what was changed and why.

1. **The owner edits the specification first**, in place, as for any fix. The `fix-agreement-spec` skill helps draft the wording. The edit is left uncommitted.
2. **The owner writes a short note**, NOTE: what was changed and why, as specification text. For example: "An insured value is written in digits only; `1.0`, `1e3` and `-0` are not well formed."
3. **airlock checks the note** as it checks feedback today: UTF-8, not empty, at most 16,000 bytes, no control characters. It also refuses a note that names a case id of the lane (`c01-004`, `c02-029.json`). A case id means nothing to a worker, and it would point the readers at one case's answer rather than at a rule.
4. **airlock checks the spec folder.** It must be inside a git checkout, on a branch, and there must be uncommitted changes under the spec folder: the owner's edit. With no change there, airlock refuses ("edit the specification first, then run feedback"), and nothing happens. Changes elsewhere in the checkout are left alone and are not in the commit.
5. **airlock adds the note** to the end of `CLARIFICATIONS.md` in the spec folder, under a heading airlock writes: `## 13 December 2026`. The file is made if it is not there. The heading names no run, chunk, case or round.
6. **airlock commits** the owner's edit and `CLARIFICATIONS.md` together, in the spec's checkout, with the owner's own git identity. The commit message is the note's first line. airlock does not push. The owner pushes the spec as after any edit.
7. **airlock records** a `feedback` event in the ledger, as today, with the commit, the files it changed, the old and new spec hash, and a copy of the note in the run's folder.
8. **airlock starts round 2.** Both readers are handed the specification as it now is, `CLARIFICATIONS.md` included, with today's fixed sentence. Nothing else in round 2 changes.

On a ticket lane nothing changes: feedback goes to the worker, as now.

## What crosses

Nothing new. The edit and the note are part of the specification, so they reach the readers in round 2 and every worker after them, in the same words. The readers are not told they came from feedback, which case started them, or which reader disagreed.

The reader prompt already tells a reader that the specification is every file in its folder and to read every one (airlock PR 34). `CLARIFICATIONS.md` needs no new sentence. Since the edit and the note say the same thing in two places, the two must agree: a note that says something the edit does not is a second, hidden rule. The skill drafts both from one decision.

## Writing the edit and the note

Both are specification text, not a message to a reader. "Reader 2, you missed SPEC.md" is neither, and should not be committed. The owner decides what the specification means. The `fix-agreement-spec` skill already drafts the wording from the explanation. It gains a step: draft the edit, draft the one-paragraph note, then run `airlock feedback`.

An edit may give an example input and its result, as any specification may. If it gives the very input of a case that disagreed, that case's agreement then shows only that both readers read the example. `airlock feedback` cannot see that, since it refuses case ids but not inputs. `docs/your-project.md` says so in one sentence.

## Other chunks

A new commit in the spec folder changes the spec's hash. As after any spec edit, every other chunk's written scenarios are then from another spec, and `airlock check` says so. After the commit, `airlock feedback` lists the chunks that are now stale, with the cost of their last agreement run, so the owner sees what the clarification costs.

Item 1 of the backlog (re-checking only the cases a spec change touches) will make this cheap. This note does not wait for it.

## What can go wrong

- **The commit fails** (a hook refuses it, or git is missing): `CLARIFICATIONS.md` is put back as it was, the owner's edit is left uncommitted as it was, nothing is recorded, and round 2 does not start.
- **The spec folder is not in a git checkout:** refused. Spec folders in both worked examples are checkouts, and a spec that is not under version control cannot be traced to the tests built from it.
- **Round 2 fails to start** after the commit (the run's cost limit is spent, say): the commit stays, since it is a correct change to the specification. The ledger records it, and `airlock status` says round 2 did not start and why.

## Tests

Tests first, as for every airlock change. Each name is a sentence.

- Feedback on an agreement run commits the owner's spec edit and the note in CLARIFICATIONS.md together, and starts round 2.
- The round 2 readers are handed the specification with the edit and the note in it.
- The round 2 readers are handed no other words from the owner.
- Feedback naming a case id is refused and changes nothing.
- Feedback with no uncommitted change in the spec folder is refused and changes nothing.
- Changes outside the spec folder are not in the commit.
- Feedback on a spec folder outside a git checkout is refused.
- A failed commit leaves CLARIFICATIONS.md and the owner's edit as they were, and starts no round.
- The ledger records the commit and the old and new spec hash.
- Feedback lists the chunks the new spec hash makes stale.
- Feedback on a ticket lane still goes to the worker.

## Andy's answers, 13 December 2026

1. **Where the words go:** both. The owner's edit goes into the specification files, which stay the specification in use. `CLARIFICATIONS.md` keeps a dated note of each change and why.
2. **Push:** airlock commits but does not push.
