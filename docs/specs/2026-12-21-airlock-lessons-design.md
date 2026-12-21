# airlock: lessons that reach every later worker

Proposed on 21 December 2026, from [floyda/airlock#66](https://github.com/floyda/airlock/issues/66). **Not yet approved.** It widens what crosses to a worker: one owner-written file joins the ticket worker's prompt. So it needs Andy's agreement by name before any build. Andy gave his answers to the choices on 21 December; merging this note is his agreement.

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

### 5. Suggested lessons: counted with no model, drafted by a model

Andy prefers checks to be part of the graph, not extra commands. So a ticket lane with `lessons` gets two more steps when a run ends. Neither changes how the run ended.

**Counting, with no model.** The runner reads the lane's ledger and looks for what has happened on **two or more tickets** of the lane:

- the same failed CI step (the step name already crosses);
- the same refusal of a commit (`repo_refused`: a refused word, a protected path, a workflow change);
- a first attempt whose build failed;
- the same fault kind ending an attempt;
- the owner's feedback text of any round, since the owner wrote it already.

**Drafting, by a model.** When the count finds a repeat it has not drafted for before, a `draft_lessons` stage runs once. It is one worker, like the explainer: the lane's `lessons.model`, in a fresh sandbox from airlock's reader layer, with the lane's credential, no web search or fetch, and the six tools a reader has. Its sandbox holds:

- the repeats the count found, each with its runs;
- for each of those runs, the worker's closing summary and what crossed to the worker after each attempt (the same words `crossing.py` gave it: verdicts, counts, the build log's tail, the failed CI step);
- the owner's feedback on those runs;
- the current lessons file.

Nothing else: no hidden test, no scorecard, no spec, no trajectory beyond what crossed. So the drafter knows nothing a worker was not told. It is told, in a fixed prompt (`prompts/draft_lessons.md`), to write at most five short lessons, each a plain instruction on how to work on this project, each with the runs it comes from, and never a test's name, an expected result or a criterion id.

Its draft goes to `.airlock/lessons-suggested.md`, at most 8 KB, scanned for the credential and put through the same hidden-test guards as the lessons file (section 3). A draft that fails a guard is not written, and the stage records why in fixed words. Its cost counts towards the run's `ticket_usd`, and the stage is skipped when less than `lessons.usd` (default $0.30) is left. A repeat is drafted once; it is drafted again only when it happens on a further ticket.

**The owner decides.** The owner adopts a draft by copying it into the lessons file, in their own words or as written. airlock never copies anything there. `airlock report` and the dashboard show that suggestions are waiting and how many. They never cross to a worker on their own. A new skill, `add-lesson`, shipped with `airlock skills`, can help the owner edit a suggestion and run `airlock check`.

The lane file:

```
lessons: {file: lessons.md, model: claude-sonnet-5-5, usd: 0.30}
```

## Andy's answers (21 December)

1. **Where lessons live:** a host file beside the lane file, not in the spec.
2. **How suggestions are made:** counted with no model, then drafted by a model (section 5).
3. **Who gets them:** ticket workers only.
4. **Size:** 4 KB.

## Out of scope

- Lessons that airlock adopts or retires by itself. A model only drafts; the owner adopts.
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
- the same failed CI step on two tickets starts the drafter, and on one ticket does not;
- the drafter is given the repeats, summaries, crossed words and feedback, and no hidden test, scorecard or spec;
- a draft that names a criterion id or quotes a hidden test is not written;
- the drafter is skipped when less than its cap is left of the run's limit, and its cost counts towards it;
- a repeat already drafted is not drafted again until it happens on a further ticket;
- the suggestions file never reaches a worker's sandbox.

Then the default suite, `check_generic` and `check_docs`. `docs/clean-room.md` and the "What may cross to a worker" list in `docs/interfaces.md` gain the lessons block.
