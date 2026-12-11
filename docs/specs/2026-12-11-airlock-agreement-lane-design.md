# airlock: an agreement lane, where independent readers work out the expected results

Proposed on 11 December 2026, from [floyda/airlock#10](https://github.com/floyda/airlock/issues/10). **Not yet approved.** Nothing is built until Andy agrees this note. It is the largest of the notes proposed on 11 December, and it widens what crosses to a model: case inputs, which are hidden-test material, go to the readers. Under the rule for widening what crosses, it needs Andy's agreement on that point by name. Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## Why

airlock builds a program under guardrails, but the hidden tests that judge it are made outside all of them. Yet the tests are the expensive part: in the worked example the programs cost under a dollar of model time, and the hidden tests took three days. The method is already mechanical (`docs/your-project.md`, "How they are written"). Two readers work out every expected result from the specification alone, without seeing each other's answer, and a script compares them. Done outside the engine, it has no sandbox, no cost limit, no ledger and no guarantee that both readers get the owner's spec fixes the same way.

## The lane

A third kind of lane, beside ticket lanes and joint lanes. It is named by its `agree` key:

```yaml
lanes:
  agree-tests:
    agree:
      spec:    spec                   # the same host folder a build worker is given
      cases:   cases                  # a folder of chunks; each chunk a folder of case inputs; host only
      answers: answers                # where agreed answers are written, one folder per chunk; host only
      format:  cases/answer.schema.json   # the shape of one answer, as JSON Schema
      readers: [{model: claude-sonnet-5-5}, {model: claude-opus-5-5}]   # two or more
    credential: {kind: subscription, file: ~/.config/airlock/claude-token}
    budgets:    {ticket_usd: 2.00, stage_minutes: 30}
```

- **One run per chunk.** `airlock run --lane agree-tests` takes the first chunk, in name order, with no passed run, as a ticket lane takes tickets. A chunk can also be named: `airlock run --lane agree-tests chunk-03`. The run id is `<chunk>-<n>`.
- **A case** is one file in the chunk, at most 64 KB, any text. Its file name is its id. At most 1,000 cases in a chunk. A case that needs several inputs, such as a request and its arguments or two files, is bundled by the project into that one file, in any form it likes; the 64 KB limit applies to the bundle. The docs say so, with an example.
- **Agreeing again after a pass.** A chunk that has passed is taken again only when named: `airlock run --lane agree-tests chunk-03`, for example after a spec fix found during a build or in review. Answers are never overwritten in place. Each passed run writes to its own folder, `answers/<chunk>/<run id>/`, and `answers/<chunk>/latest` names the newest. Each record says which round and which spec commit its answers came from. Re-asking only the cases a fix touches is left out: a named run reads the whole chunk again.
- **The graph is fixed**, as a joint lane's is: `read`, `compare`, then the run passes or is handed back. Stages a project can place in its own graph are left for later.

## Reading

Each reader is a worker stage of its own, in a fresh worker sandbox, with the lane's credential and the worker policy. Readers run one after the other, so the meter and the cost limit see them as they see worker stages today.

- **The sandbox holds** the specification at `/sandbox/spec`, the chunk's case inputs at `/sandbox/cases`, and the answer format at `/sandbox/answer.schema.json`. Nothing else: no repository, no hidden tests, no other reader's work and no earlier round's answers. The network is the model's host alone. Web search is off for readers, whatever `web_search` says elsewhere: a search could carry case inputs out.
- **The reader is told**, in a new fixed prompt that `crossing.py` builds, to write one answer for each case to `/sandbox/answers/<case id>.json`, from the specification alone. It is told the format, and that it may say the specification does not decide a case (below). After the first round it is also told, in fixed words, that the specification may have changed. It is never told which cases disagreed or what any other reader said.
- **The answers come out** as bytes through the sandbox's capped `exec` read, one file at a time, at most 64 KB each. Nothing is unpacked on the host, and nothing the reader wrote is run.

## "The specification does not decide this"

A reader may answer a case with `{"undecided": "<one paragraph, at most 2,000 characters>"}` in place of an answer. This is the "worker that can stop and say" from `docs/your-project.md`, in its smallest form. A case any reader marks undecided does not agree, and the report gives the reader's paragraph so the owner can see what the specification leaves open.

## Comparing

The engine compares on the host, with no code of the project's and nothing the readers wrote run.

1. **Each answer is parsed** strictly as JSON, no more than 64 KB, with no repeated keys. It is then checked against the lane's format with a JSON Schema validator: `jsonschema`, a new dependency, pinned to one version in `uv.lock`. It runs no code from the schema or the answer. The format file must be self-contained: `airlock check` refuses a `$ref` that points outside it, and the validator is given no way to fetch one (no network, no other files). The format file is the owner's, but the answers are reader-written strings, so a `pattern` in the format is matched with a time bound per answer and a length bound on the string, and a match that runs over fails that case for that reader with the reason in fixed words. The host cannot be made to spin. An answer that is missing, too large, not JSON or not in the format fails that case for that reader, as a disagreement with the reason in fixed words.
2. **Two answers agree when they are equal as JSON values.** Key order and white space don't matter. Numbers are compared as JSON numbers, so `1` and `1.0` are equal. Nothing else is loosened. A comparer supplied by the project is out: it would run the project's code over the readers' data on the host, and one rule for every project is easier to trust.
3. **Agreed:** every case agrees across every reader. The answers are written to `answers/<chunk>/<run id>/` on the host, with `agreed.json`, a record of the spec commit (or hash) the answers were read from, the models and the run id. The run passes.
4. **Not agreed:** the run is handed back. A report is written to `answers/<chunk>/<run id>/disagreements.json` on the host, never to a forge. It holds each case that did not agree, each reader's answer or `undecided` paragraph, and why an answer was refused. No answers are written for the chunk.

## Rounds

The owner fixes the specification (or a case), then runs `airlock feedback RUN FILE`, as for a ticket lane. The file is kept in the ledger for the record and is **not** given to the readers: it would say which cases disagreed. The next round starts fresh readers, on the specification as it now is, for every case. Later rounds never re-ask only the cases that disagreed. The ledger, `status`, `report` and the cost limit work across rounds. Each round records how many cases disagreed and how many were undecided, which measures how unclear the specification was.

## Seeing a hand-back

With no forge, a handed-back agreement run is seen only on the host. `airlock status` shows, for each agreement run, its chunk, its round, how many cases disagreed, how many were undecided, and the report's path. `airlock report RUN` prints the same with the cost. If the run notifications design (airlock#9) is agreed, it gains a matching event, `agreement_handed_back`, carrying the counts and the run id only, never a case or an answer.

## Independence

Two readers on the same model can share a misreading. The lane names a model for each reader, and the docs advise two different models where the account has them. Each reader gets the same fixed prompt. A different prompt for each reader is left out, because it would let the prompt, not the specification, decide the answer.

## Guardrails

- **Nothing reaches a forge.** An agreement lane has no repository. `airlock check` refuses a `cases` or `answers` folder that is inside, or holds, a spec folder, a hidden-tests folder, a tickets folder or the lane file's `.airlock` folder. It also refuses one inside a git checkout whose remote is a repository any lane names, the same check the lane-file note already makes.
- **The spec folder** is held to its present rules, and it may not hold `cases` or `answers`.
- **Nothing crosses between readers**, in any round. Each reader's output, summary and answers stay on the host.
- **Turning answers into hidden tests** is the owner's step, for example with a generator. The engine never writes into a hidden-tests folder.

## What crosses, in full

To a reader: the specification, the chunk's case inputs, the answer format, the fixed prompt, and in later rounds the fixed sentence that the specification may have changed. **The case inputs are new**: today no part of a hidden test reaches any model. They are inputs only, never expected results, and a reader is not a build worker. A reader's sandbox and outputs never meet a build worker's. `crossing.py` gains a reader's prompt and a list entry for each new thing that crosses, and `docs/clean-room.md` gains a row for each, naming its test.

## Out of scope

- Proving the new scenarios can fail. That is `airlock-harness stubs`, proposed separately for airlock#12.
- Turning answers into scenarios.
- More than one chunk in a run.
- Readers that run at the same time.
- A comparer supplied by the project.
- `read` and `compare` stages in a project's own graph.

## Testing

Unit tests, written first, with test names as sentences:

- two readers that give the same answers pass the run and write the answers, with the spec record, to the host folder;
- readers that differ on a case hand the run back, with a report naming that case and both answers, and no answers written;
- a case marked undecided by a reader does not agree, and the report gives the reader's paragraph;
- an answer that is missing, too large, not JSON or not in the format fails that case for that reader, and nothing is run on the host;
- answers equal as JSON values agree, whatever their key order or spacing;
- a reader's sandbox holds the specification, the cases and the format and nothing else, and has web search off;
- nothing one reader wrote reaches another, in any round (the planted-marker test extended to readers);
- feedback starts a new round with fresh readers on the changed specification, and the feedback text reaches no reader;
- `airlock check` refuses a cases or answers folder inside a spec, hidden-tests or tickets folder, or a checkout of a lane's repository;
- the cost limit counts every reader, across rounds;
- `run --lane` takes the next chunk with no passed run;
- a named run of a passed chunk writes its answers to a new folder and leaves the earlier answers as they were;
- a format with a `$ref` outside its own file is refused by `airlock check`;
- a pattern that would run too long on a reader's answer fails that case for that reader within the time bound;
- `status` shows the disagreed and undecided counts and the report's path for a handed-back agreement run.

Then the default suite, `check_generic` and `check_docs`. Then, with Andy's go-ahead, the real-sandbox suite and one real run on a small chunk of the worked example's cases.
