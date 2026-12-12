# airlock: hidden tests written from agreed answers

Proposed on 12 December 2026, from the second worked example. **Not yet approved.** Nothing is built until Andy agrees this note. Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## Why

The agreement lane stops at `agreed.json`. Turning those answers into scenarios is left to the project, "for example with a generator" (`docs/your-project.md`), and airlock never writes into a hidden-tests folder. On the second worked example, phase 1 agreed 220 answers for $2.80 in an evening. Then the next step was a script, written by hand, outside airlock: the slow, unwatched part the agreement lane was meant to remove.

That step is mechanical. Each answer becomes "run with these arguments and this input, expect this exit status and this output". It needs no model. It needs one template, written once by the project, and a command that applies it to every agreed answer the same way every time.

## The command

```
uv run airlock scenarios [--lanes FILE] --lane NAME --template FILE --holdouts DIR [--replace]
```

1. It reads the agreement lane's `cases` and `answers` folders from the lane file. For each chunk it takes the run named in `answers/<chunk>/latest`, and that run's `agreed.json`.
2. **One spec.** Every chunk's `agreed.json` must name the same `spec_commit` (or, with no commit, the same `spec_hash`), and that must be the spec folder as it is now. Otherwise it stops, naming the chunks that differ: "agree them again on the current spec". This is the runbook's step 6, made a rule.
3. **Whole chunks only.** Every chunk in `cases` must have a passed run, and each case in it an answer. A chunk with no passed run stops the command.
4. For each case, in chunk then case order, it applies the template (below) to the case and its answer, and writes one scenario to `<holdouts>/scenarios/answers--<chunk>--<case stem>.yaml`, where the stem is the case id without its extension.
5. Then it runs `airlock-harness validate` on the hidden-tests folder and prints its result. It never runs `stubs`: that is the owner's next step, and its report is what the owner reads.

Exit `0`: every scenario written and the folder valid. `1`: written, but `validate` found a problem. `2`: nothing written (a chunk, the spec, the template or a case did not fit).

**Never over the owner's work.** It writes only files named `answers--*.yaml`, and each starts with a fixed comment line: `# Written by airlock scenarios from <chunk>/<run id>, spec <commit>. Do not edit: change the template and run it again.` Without `--replace` it stops if any `answers--*.yaml` is already there. With `--replace` it first removes every `answers--*.yaml` that starts with that line, and stops, removing nothing, if one does not. Every other scenario, written by hand or generated, is left alone.

**Deterministic.** The same cases, answers and template give the same bytes. YAML is written with sorted keys and no anchors.

## The template

A YAML file of the owner's, kept beside the cases, on the host only. For the worked example:

```yaml
id: "{chunk}-{stem}"
criteria: {from: case, member: clause, map: {"SPEC.md 1": [AC-01], "SPEC.md 2": [AC-02], "SPEC.md 3": [AC-03]}}
rules:                                  # the first whose `when` the answer holds is used
  - when: {exit: 0}
    steps:
      - run: quote
        args:  {from: case, member: args}
        stdin: {from: case, member: stdin}
        expect:
          exit:   {from: answer, member: exit}
          stdout: {json_has: {from: answer, member: stdout}}
  - when: {exit: 1}
    steps:
      - run: quote
        args:  {from: case, member: args}
        stdin: {from: case, member: stdin}
        expect:
          exit:   1
          stdout: {json: {from: answer, member: stdout}}
          stderr: {not_empty: true}
  - when: {exit: 2}
    steps:
      - run: quote
        args:  {from: case, member: args}
        stdin: {from: case, member: stdin}
        expect: {exit: 2, stdout: {exact: ""}, stderr: {not_empty: true}}
```

- The template is a scenario with holes. A hole is a mapping `{from: case | answer, member: NAME}`: that member's value, as JSON, put in whole. It is never spliced into a string, so no case's text can change the scenario's shape. `member` names a top-level member only, in this first version.
- `{chunk}` and `{stem}` are the only text placeholders, and only in `id`.
- A case must be a JSON object for `from: case` to work. A case that is not one, or lacks a named member, stops the command, naming the case.
- `criteria` is a fixed list, or `{from: case, member: M, map: {...}}`: the case's member, looked up in the map. A value missing from the map stops the command. Every criterion must be in the manifest.
- `when` holds when the answer holds every member it names, as `json_has` matches. No rule holds: the command stops, naming the case.
- The scenario written is then checked exactly as a written scenario is. The template cannot make anything a scenario file could not already say.

## What crosses

Nothing new, to anyone. The scenarios are hidden tests. A worker sees only the counts it sees today. No model is asked anything: the command is the host's, like `stubs`. The template and the scenarios never reach a reader.

## The one rule this changes

`docs/your-project.md` says airlock never writes into a hidden-tests folder. This command does, when the owner runs it, and only `scenarios/answers--*.yaml`. The engine still never does so during a run: no stage calls it. That sentence becomes: "No run writes into a hidden-tests folder. `airlock scenarios`, run by the owner, writes the scenarios it makes there, and nothing else." `airlock check` and the agreement lane's guards are unchanged.

## Changes, by file

- `engine/src/airlock_engine/scenarios.py`: reading the answers, the spec rule, the template, writing.
- `engine/src/airlock_engine/cli.py`: the command.
- `docs/interfaces.md` (the command, the template), `docs/your-project.md` (the step after agreement), `docs/clean-room.md` (a row: no model, nothing crosses, naming its test).
- The toy: `examples/toy/agree/scenarios.yaml`, and a test that the toy's agreed answers give scenarios that pass on the good build and fail every stub.

## Testing

Unit tests, written first, with test names as sentences:

- each agreed answer gives one scenario, by the first rule whose `when` it holds;
- a hole puts the member's JSON value in whole, and a case whose text looks like YAML or a placeholder changes nothing else in the scenario;
- chunks agreed on different specs, or on a spec that has changed since, stop the command and write nothing;
- a chunk with no passed run stops the command and writes nothing;
- a case with no rule that holds, a member missing, or a clause not in the map stops the command, naming the case;
- without `--replace`, an existing `answers--*.yaml` stops it; with it, only files carrying the fixed first line are removed;
- a scenario written by hand, or a generator, is never touched;
- the same inputs give the same bytes;
- the scenarios written are checked by `validate`, and the command's exit status follows it;
- the toy's scenarios from answers pass on the good build and fail on every stub.

Then the default suite, `check_generic` and `check_docs`. No sandbox, meter or model is needed to prove any of it.

## Effort

About a day and a half: a day for the command and its tests, half a day for the docs and the toy.

## The demo, from the start

Once this is merged, the second worked example starts again from phase 1, watched on the dashboard. Today's runs are kept, moved aside with their ledger, not deleted. The order:

1. Phase 1: the agreement lane, chunk by chunk, with any hand-back fixed and fed back.
2. Phase 2: `airlock scenarios`, then `airlock-harness stubs`. The reference's checker and its few scenarios are still written once, by hand, since a random reference has no agreed answer.
3. Phase 3 and 4 as planned.

## Open questions for Andy

1. Start again from spec draft 1, so chunk 4's hand-back happens again on the dashboard, or from draft 2?
2. Is the rule change above, "no run writes into the hidden tests; the owner's `airlock scenarios` may", agreed?
