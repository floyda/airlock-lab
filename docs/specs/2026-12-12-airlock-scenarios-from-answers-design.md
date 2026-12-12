# airlock: hidden tests written when a chunk is agreed

Proposed on 12 December 2026, from the second worked example. **Not yet approved.** Nothing is built until Andy agrees this note (its questions are settled; approval is merging it). Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## Why

The agreement lane stops at `agreed.json`. Turning those answers into scenarios is left to the project, "for example with a generator" (`docs/your-project.md`), and airlock never writes into a hidden-tests folder. On the second worked example, phase 1 agreed 220 answers for $2.80 in an evening. Then the next step was a script, written by hand, outside airlock: the slow, unwatched part the agreement lane was meant to remove.

That step is mechanical. Each answer becomes "run with these arguments and this input, expect this exit status and this output". It needs no model. It needs one template, written once by the project, and a last stage in the agreement lane that applies it to every agreed answer the same way every time.

## The stage

An agreement lane gains an optional setting, and with it one more stage after `compare`:

```yaml
lanes:
  parcel-agree:
    agree:
      spec: ../../parcel-spec
      cases: ../../parcel-holdouts/cases
      answers: ../../parcel-holdouts/answers
      format: ../../parcel-holdouts/cases/answer.schema.json
      readers: [{model: claude-sonnet-5-5}, {model: claude-opus-5-5}]
      scenarios:                                   # optional
        template: ../../parcel-holdouts/cases/scenarios.yaml
        holdouts: ../../parcel-holdouts/holdouts
```

1. When `compare` finds every case agreed, the run goes on to `scenarios`. On a hand-back it does not.
2. `scenarios` applies the template (below) to each case of the chunk and its agreed answer, in case order, on the host, with no model. It writes one scenario for each case to `<holdouts>/scenarios/answers--<chunk>--<case stem>.yaml`, where the stem is the case id without its extension.
3. It then checks the whole hidden-tests folder as `airlock-harness validate` does. A folder that does not validate fails the run as `scenarios_invalid`, with the problems in the run's folder. The answers stay written, since they were agreed.
4. The stage shows on the dashboard and in the replay like any other, with counts only: scenarios written, scenarios removed. Never a scenario, a case or an answer.

A lane with no `scenarios` setting ends at `compare`, as today.

**One chunk's scenarios at a time.** Before writing, the stage removes every `answers--<chunk>--*.yaml` that starts with the fixed first line (below), then writes the chunk afresh. Agreeing a chunk again therefore replaces its scenarios. A file of that name without the fixed line stops the stage, and nothing is removed or written. Every other scenario, written by hand or generated, is left alone.

**Each scenario says which spec it came from.** Its fixed first line is `# Written by airlock from <chunk>/<run id>, spec <commit or sha256:hash>. Do not edit: change the template and agree the chunk again.`

**Mixed specs are refused where it matters.** Chunks are agreed one at a time, and the spec can change between them, as it did in the worked example. So:
- `airlock check` refuses an agreement lane whose `answers--*.yaml` files name more than one spec, or a spec other than the spec folder as it is now, naming the chunks to agree again;
- `run` and `resume` of a ticket or joint lane whose hidden tests hold such files refuse to start for the same reason, as `lane_file`, so no build is judged on tests from two readings of the spec.

**Deterministic.** The same cases, answers and template give the same bytes. YAML is written with sorted keys and no anchors.

**Run once by hand, too.** `airlock run --lane NAME CHUNK` already agrees a passed chunk again; with `scenarios` set, that also rewrites its scenarios. No separate command is needed.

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
- A case must be a JSON object for `from: case` to work. A case that is not one, or lacks a named member, fails the stage, naming the case in the run's folder only.
- `criteria` is a fixed list, or `{from: case, member: M, map: {...}}`: the case's member, looked up in the map. A value missing from the map fails the stage. Every criterion must be in the manifest.
- `when` holds when the answer holds every member it names, as `json_has` matches. No rule holds: the stage fails, naming the case in the run's folder only.
- The scenario written is then checked exactly as a written scenario is. The template cannot make anything a scenario file could not already say.

## What crosses

Nothing new, to anyone. The scenarios are hidden tests. A worker sees only the counts it sees today. No model is asked anything: the stage runs on the host, like `compare`. The template and the scenarios never reach a reader.

## The one rule this changes

`docs/your-project.md` says airlock never writes into a hidden-tests folder, and the agreement lane's note says the same. With `scenarios` set, an agreement run's last stage does, and only `scenarios/answers--*.yaml` files carrying the fixed first line. No ticket or joint lane run ever writes there. The sentence becomes: "Only an agreement lane's `scenarios` stage writes into a hidden-tests folder, and only the scenarios it makes." The guards that keep cases and answers apart from a build worker are unchanged: `airlock check` still refuses `cases` or `answers` inside hidden tests, and the template is held to the same rule.

## Changes, by file

- `engine/src/airlock_engine/scenarios.py`: the template, writing and removing a chunk's scenarios, the spec record.
- `engine/src/airlock_engine/agreement.py`: the `scenarios` stage after `compare`.
- `engine/src/airlock_engine/lanes.py` and `checks.py`: the setting, and the mixed-spec refusal in `check`, `run` and `resume`.
- `engine/src/airlock_engine/view.py`: the stage's counts for the dashboard and the replay.
- `docs/interfaces.md` (the setting, the stage, the template), `docs/your-project.md` (the step after agreement), `docs/clean-room.md` (a row: no model, nothing crosses, naming its test).
- The toy: `examples/toy/agree/scenarios.yaml`, and a test that the toy's agreed answers give scenarios that pass on the good build and fail every stub.

## Testing

Unit tests, written first, with test names as sentences:

- each agreed answer gives one scenario, by the first rule whose `when` it holds;
- a hole puts the member's JSON value in whole, and a case whose text looks like YAML or a placeholder changes nothing else in the scenario;
- a chunk handed back writes no scenarios;
- agreeing a chunk again replaces its scenarios and touches no other chunk's;
- a file named like the stage's but without its fixed first line stops the stage, and nothing is removed;
- a case with no rule that holds, a member missing, or a clause not in the map fails the stage, naming the case only in the run's folder;
- a scenario written by hand, or a generator, is never touched;
- the same inputs give the same bytes;
- a folder that does not validate after writing fails the run as `scenarios_invalid`, and the agreed answers stay;
- `check` refuses, and a ticket lane's `run` refuses to start, when the hidden tests hold scenarios from two specs or from a spec that has since changed;
- the stage's counts reach the dashboard and the replay, and no scenario, case or answer does;
- the toy's scenarios from answers pass on the good build and fail on every stub.

Then the default suite, `check_generic` and `check_docs`. No sandbox, meter or model is needed to prove the stage itself.

## Effort

About two days: a day and a half for the stage, the spec refusal and their tests, half a day for the dashboard's counts, the docs and the toy.

## The demo, from the start

Once this is merged, the second worked example starts again from phase 1, watched on the dashboard. The first try is moved aside, not deleted (see question 1). The order:

1. Phase 1: the agreement lane, chunk by chunk, with any hand-back fixed and fed back.
2. Phase 2 happens inside phase 1: each agreed chunk writes its own scenarios. Then `airlock-harness stubs`. The reference's checker and its few scenarios are still written once, by hand, since a random reference has no agreed answer.
3. Phase 3 and 4 as planned.

## Open questions for Andy

1. ~~Start again from draft 1 or draft 2?~~ Settled by Andy, 12 December: from draft 1, as if the first try had never happened. The first try's ledger, answers, feedback and notifications are moved aside on the host to `parcel-trial-2026-12-12/`, ignored by git; `parcel-spec` is back at draft 1, with draft 2 kept on the local branch `trial-draft-2`, never pushed.
2. ~~Is the rule change agreed?~~ Agreed by Andy, 12 December: "the rule change is ok, this is a step to having an end to end factory".
