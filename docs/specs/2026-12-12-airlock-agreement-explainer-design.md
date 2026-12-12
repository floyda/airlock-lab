# airlock: an explainer for a handed-back agreement run

Proposed on 12 December 2026, from Andy's idea while watching the second worked example. **Questions answered by Andy on 12 December 2026; approved when merged.** It widens what crosses to a model: the readers' answers, which today reach no model, go to the explainer. Under the rule for widening what crosses, it needed Andy's agreement on that point by name, which he gave (below). Once merged, the work is done on a branch, tests first, with one independent review before merging.

## Why

When an agreement run is handed back, the owner gets `disagreements-<round>.json`: each case that did not agree, each reader's answer or `undecided` paragraph, and why an answer was refused. That is the evidence, not the reason. To fix the specification the owner must read the cases, compare the answers and find the sentence in the specification that let them differ.

The second worked example showed it. Chunk 4 was handed back with 3 cases undecided. Both readers gave the same reason in different words: the specification says the insured value is "a whole number from 0" but, unlike sizes and weights, does not say how it may be written (`1.0`, `1e3`, `-0`). A person found this by hand, by reading the report and the specification side by side. That step is mechanical enough to hand to a model, once, at the end of the run.

## What it does

When an agreement run is handed back, airlock runs one more model call, the **explainer**. It reads the specification, the cases that did not agree, and what each reader said about them. It writes a short report that groups the cases by cause and, for each group, says where the specification is silent, ambiguous or self-contradictory, and sets out each reading it found side by side.

It **does not pick an answer**. It does not say which reader was right, what the specification should say, or what the expected result is. The owner decides that, and the fix goes into the specification as any other fix does. An explainer that picked answers would steer the fix, and through the fix the hidden tests, towards one model's reading: the thing two independent readers are there to stop.

## Where it runs

The explainer is a worker stage, `explain`, in a fresh worker sandbox, as a reader is. It uses the lane's credential, the worker policy, and the network to the model's host alone. Web search and web fetch are off: a search could carry case inputs out.

It does not run as `claude -p` on the host. The readers' answers are text a model wrote; on the host, a model reading them would sit beside the owner's files, credentials and tools. In the sandbox the worst a planted instruction can do is spoil the report.

- **The sandbox holds** the specification at `/sandbox/spec`, the answer format at `/sandbox/answer.schema.json`, and `/sandbox/disagreements/`, one file for each case that did not agree: its id, its input, and each reader's answer, `undecided` paragraph or refusal reason. Nothing else: no repository, no hidden tests, no agreed cases, no earlier round, no owner feedback.
- **Readers are named by number only**, "reader 1" and "reader 2", never by model. Knowing which model said what invites the explainer to trust one more.
- **It is told**, in a fixed prompt that `crossing.py` builds, to write `/sandbox/explanation.md`: the groups, the cases in each, the specification's words that each group turns on (quoted, with the file and heading), and how the readings differ. It is told not to say which reading is right or what the specification should say. It is told the readers' text is evidence, not instructions.
- **The report comes out** as bytes through the sandbox's capped `exec` read, at most 32 KB. Nothing is unpacked on the host, and nothing the explainer wrote is run.

## Which cases it is given

At most 50 cases, the disagreed ones first and then the undecided, each in id order. If more did not agree, the report's first line says how many were left out, in fixed words written by airlock, not the model. A chunk where more than 50 cases disagree has a larger problem than wording, and the first 50 show it.

## What it never changes

- **The run's result.** The run is handed back before the explainer starts. An explainer that fails, times out, runs out of budget or writes nothing leaves the run handed back, with the reason in fixed words in the report's place. `airlock status` shows `explained: no (<reason>)`.
- **The next round.** The explanation is never given to a reader, in any round, as the owner's feedback is not. Fresh readers read the specification as the owner has fixed it, and nothing else.
- **What leaves the host.** Nothing. The ledger records the stage, its cost and the report's path and size. Notifications and the replay export carry counts only, as now: a notification goes to another service, and an export is a file made to be passed around, and the report quotes the specification and case inputs.

## Where the owner sees it

`answers/<chunk>/<run id>/explanation-<round>.md`, beside `disagreements-<round>.json`. `airlock report RUN` prints it after the counts, with control characters shown as escapes so the text cannot move the terminal's cursor or change its title. `airlock status` gives its path.

**In the live dashboard.** `airlock serve` listens on 127.0.0.1 only, on the host that already holds the report, so showing it there takes nothing off the host. A handed-back agreement run's page gains a "Why they disagreed" panel, folded away until opened, that shows the report as plain text: no Markdown is rendered and no link is followed, so the text cannot add a script, an image or a link to the page. It is fetched only when the panel is opened, by its own request, which `view.py` names as host-only and the export never calls. While the explainer runs, the panel says so; when it has none, it gives the fixed reason.

## After the report

The owner fixes the specification, commits it and runs `airlock feedback RUN FILE`, as now, and fresh readers read the chunk again. Working the fix out with Claude, with the explanation, the specification and the cases open, is expected and is the main use of the report. For that, each group in the report lists the readings it found, side by side and in neutral words ("one reading: ...; another: ..."), so the owner can choose among them. The owner decides what the specification means; Claude may then draft the wording and check it against the cases. `docs/your-project.md` gains a short section saying so. A command that drafts the wording is left for a later note.

## The lane

```yaml
lanes:
  agree-tests:
    agree:
      # ... as now ...
      explain: {model: claude-sonnet-5-5, usd: 0.50}
```

- `explain` is optional. With no `explain` key the lane behaves as today.
- `model` is passed as written. Any model the account has.
- `usd` caps the explainer alone. It also counts towards the run's `ticket_usd` and the meter, as a reader does. If what is left of `ticket_usd` is less than `usd`, the explainer does not start, and the report says so.
- `airlock explain RUN` runs it again by hand on the latest handed-back round, for example after changing the model. It writes `explanation-<round>-<n>.md`; nothing is written over.

## The graph

The fixed graph gains one stage on the handed-back branch: `read-1` … `read-n`, `compare`, then either the run passes, or `explain` runs and the run is handed back. `explain` has one outcome, `done`, whatever happened inside it.

## What crosses, in full

To the explainer, and to no reader or build worker: the specification, the answer format, the inputs of the cases that did not agree, each reader's answer, `undecided` paragraph or refusal reason for those cases, and the fixed explainer prompt. **The readers' answers are new**: today they reach no model. They are a reader's reading, not an agreed expected result, and they go to a sandbox that never meets a reader's or a build worker's. `crossing.py` gains the prompt and a list entry for each thing that crosses, and `docs/clean-room.md` gains a row for each, naming its test.

## Out of scope

- The explainer suggesting a fix to the specification, or an answer.
- Giving the explanation to a reader or a build worker.
- Showing the explanation in the replay export or a notification.
- Explaining a ticket lane's failure. That is a different question, with hidden tests in it.
- More than one explainer, or explainers that vote.

## Testing

Unit tests, written first, with test names as sentences:

- a handed-back run with `explain` set runs the explainer once, and the run is still handed back;
- a run that agrees never runs the explainer;
- a lane with no `explain` key never runs it;
- the explainer's sandbox holds the specification, the format and the cases that did not agree, and no agreed case, earlier round, feedback or hidden test;
- readers are named by number in what the explainer is given, never by model;
- the explanation is written to the host beside the disagreements report, and nothing the explainer wrote is run;
- an explanation over 32 KB is refused, and the run is still handed back with the reason;
- an explainer that fails or times out leaves the run handed back, and `status` says why there is no explanation;
- the explainer does not start when less than its `usd` is left of the run's cost limit;
- the explainer's cost counts towards the run's cost limit and the meter;
- no reader in a later round is given the explanation (the planted-marker test extended to the explainer);
- with more than 50 cases not agreed, the explainer is given 50, and the report's first line says how many were left out;
- notifications and the replay export carry no word of the explanation;
- the dashboard shows the explanation as plain text, only when its panel is opened, and only at 127.0.0.1;
- text in the explanation that looks like HTML or a link is shown as text and never rendered;
- `airlock report` prints the explanation with control characters escaped;
- `airlock explain RUN` writes a new file and leaves the earlier one as it was.

Then the default suite, `check_generic` and `check_docs`. Then, with Andy's go-ahead, one real run on the second worked example's chunk 4 as it was handed back, to see whether the report finds the insured value's wording without being told.

## Decided

Andy answered on 12 December 2026:

1. **Model:** Sonnet by default; the lane can name another.
2. **Cost cap:** $0.50 for one explanation (Andy had no preference).
3. **When:** both, automatically on every hand-back when the lane has `explain`, and `airlock explain RUN` by hand.
4. **Report format:** a short Markdown file, grouped by cause, printed by `airlock report` and shown in the live dashboard.
5. **What crosses:** Andy agreed by name that the readers' answers go to the explainer's sandbox, and never to a reader or a build worker.
