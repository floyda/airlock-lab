# airlock: lessons that reach every later worker

Proposed on 21 December 2026, from [floyda/airlock#66](https://github.com/floyda/airlock/issues/66). **Not yet approved.** It widens what crosses to a worker: one owner-written file joins the ticket worker's prompt. So it needs Andy's agreement by name before any build.

The idea came from comparing airlock with AWS Kiro Crew, where a correction becomes a lasting lesson. Kiro writes its lessons itself. Here only the owner does, because a lesson must never carry hidden-test detail.

## Why

Every worker starts fresh. What the owner taught one worker ends with its run:

- the spec, with `CLARIFICATIONS.md`, says what the product must do, not how to work on it;
- `airlock feedback` reaches the later rounds of one run, and then it is gone.

So a mistake one worker was corrected on can come back on the next ticket: a skipped lint step, a CI step that fails the same way, a section of the spec misread the same way. Nothing in airlock notices that a mistake repeats. This note does not count how often it has happened so far; the suggestions below would start to.

## The change

### 1. A lessons file, written by the owner

A ticket lane may name `lessons: FILE`, a path on the host relative to the lane file, like `tickets`. It is the owner's own file. Several lanes may name the same one.

- It is plain UTF-8 text, at most 4 KB, with no control character but newline and tab: the same rules as feedback (`crossing.feedback_text`), with a smaller limit, because it goes to every worker.
- It must not be inside the spec folder, the hidden tests or the run records, and must not be the credential file. `airlock check` refuses each, as it does for the spec folder today.
- It is **not** part of the spec. A spec edit makes every agreed chunk stale and reaches agreement readers. A lesson about how to work should do neither.

### 2. What crosses

The ticket worker's first prompt and every repair prompt get one more block, after the ticket and before the owner's feedback:

```
## Lessons from earlier work on this project

<the file's text>
```

`crossing.py` builds it, as it builds the feedback block. `implement.md` and `repair.md` get a `@LESSONS@` marker. An empty or missing file gives no block.

Readers, checkers, explainers and saboteurs get nothing new. A reader must read the spec alone, so that two readers stay independent.

### 3. Guards against hidden-test detail

`airlock check`, and `prepare` at the start of every run (the file can change after `check`), refuse a lessons file that holds:

- any criterion id in the lane's hidden-test manifest, as a whole word;
- the name of any scenario file in the hidden tests;
- any run of 40 or more characters that also appears in a hidden-test file, after white space is squeezed.

A run whose lessons file is refused stops as `misconfigured` before any worker starts. The message names the file and the kind of problem in fixed words, never the matched text.

### 4. A record of which lessons a run had

`prepare` records `lessons_hash` (sha256 of the text, or `null`). `airlock report` and the dashboard show "lessons: <first 12 of the hash>". So a change in pass rate can be set against a change in the lessons. The text itself stays out of exports and notifications.

### 5. Suggested lessons, counted with no model

Andy prefers checks to be part of the graph, not extra commands. So when a ticket run ends, the runner adds one host-side step with no model. It reads the lane's ledger and writes `.airlock/lessons-suggested.md`, listing what has happened on **two or more tickets** of the lane:

- the same failed CI step (the step name already crosses);
- the same refusal of a commit (`repo_refused`: a refused word, a protected path, a workflow change);
- a first attempt whose build failed;
- the same fault kind ending an attempt;
- the owner's feedback text of any round, word for word, since the owner wrote it already.

Each item says how many tickets and which runs. The owner adopts one by writing it into the lessons file in their own words. Nothing is copied over by airlock. The dashboard shows the count of suggestions, and `airlock report` lists them. They never cross to a worker on their own.

The `fix-agreement-spec` skill shows the pattern. A new skill, `add-lesson`, shipped with `airlock skills`, can help the owner turn a suggestion into a short lesson and run `airlock check`.

## Choices for Andy

1. **Where lessons live.** A host file named by the lane (recommended), or a file inside the spec folder, which is simpler but makes every chunk stale and reaches readers.
2. **How suggestions are made.** Counted from the ledger with no model (recommended for now). Or also a host-side model that reads workers' trajectories and drafts lessons, like the explainer. That costs money every run and needs its own note.
3. **Readers.** Lessons reach ticket workers only (recommended), or readers too.
4. **Size.** 4 KB (recommended), about 40 short lessons.

## Out of scope

- Lessons that airlock writes, adopts or retires by itself.
- Lessons shared between lane files on different machines.
- Lessons for agreement readers.

## Testing

Unit tests, written first, with test names as sentences:

- a ticket worker's first and repair prompts hold the lessons block, and a missing or empty file gives none;
- a lessons file that names a criterion id, names a scenario file or quotes a hidden test is refused by `check`, and the message holds none of the matched text;
- a lessons file changed after `check` to quote a hidden test stops the run as misconfigured before a worker starts;
- a lessons file inside the spec folder or the hidden tests is refused;
- a reader's, checker's, explainer's and saboteur's prompts are unchanged;
- `prepare` records the lessons hash, and a changed file changes it;
- the same failed CI step on two tickets is suggested, and on one ticket is not;
- owner feedback appears among the suggestions word for word, and the suggestions file never reaches a sandbox.

Then the default suite, `check_generic` and `check_docs`. `docs/clean-room.md` and the "What may cross to a worker" list in `docs/interfaces.md` gain the lessons block.
