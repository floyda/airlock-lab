# airlock: prove every scenario can fail before a good build exists

Proposed on 11 December 2026, from [floyda/airlock#12](https://github.com/floyda/airlock/issues/12). **Not yet approved.** Nothing is built until Andy agrees this note. Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## Why

A scenario that passes anything proves nothing. `airlock-harness mutants` checks that each broken build fails the criteria it names, but it needs a good build (`--good`), so it can only run once a program exists. When hidden tests are written ahead of the work, they are reviewed and accepted with nothing to show that each one can fail. `docs/your-project.md` ("How they are proved") says airlock has no command for this. The worked example used stub builds and a script of its own.

## The command

```
uv run airlock-harness stubs --holdouts <dir> [--seed N] [--seal]
```

1. It makes a fresh temporary folder for each stub. In it, it writes one program at the path of every entry point in the manifest. Nothing is written into the hidden-tests folder, and the temporary folders are removed when the command ends, whatever happens.
2. It runs every scenario, written and generated with the seed, against each stub, through `run_suite`, as `mutants` runs a broken build. `--seal` behaves as it does for `mutants`.
3. It prints a JSON report and exits:
   - `0`: every scenario failed on every stub, or passed only where the manifest allows it (below);
   - `1`: some scenario passed on some stub and is not allowed to;
   - `2`: an error in any scenario on any stub, or a malformed folder. A scenario that errors on a stub has not been shown to fail.

The report lists, for each stub, the scenarios that passed and the scenarios that errored, each by id. It also lists each criterion where every scenario failed on every stub. The docs' example output shows this list, as it is what a reviewer of the hidden tests reads first. A scenario counts as failed if any of its steps fails. A later step is as good a proof as the first.

## The built-in stubs

Each is a POSIX shell script, `#!/bin/sh`, written with mode 0755. They use no language but the shell and no command but `cat`.

| Name | What it does |
|---|---|
| `exit-0` | prints nothing, exits 0 |
| `exit-1` | prints nothing, exits 1 |
| `exit-2-stderr` | prints `stub` to standard error, exits 2 |
| `echo` | copies standard input to standard output, exits 0 |
| `empty-json` | prints `{}`, exits 0 |

Five, as the issue asks. Each stands for a lazy program a real worker might write: one that does nothing, one that refuses everything, one that crashes, one that echoes, and one that answers with an empty object. They are fixed by name in the harness. A change to them is a change of meaning, and the docs list them.

## A project's own stubs

The manifest gains `stubs`, beside `broken_builds`:

```yaml
stubs:
  - {name: accepts-everything, path: stubs/accepts-everything}
  - {name: refuses-everything, path: stubs/refuses-everything}
```

Each is a built folder in the hidden-tests folder, run like a built-in stub. `validate` checks that the folder exists, as it does for a broken build, and that no name repeats or matches a built-in one. Unlike a broken build, a stub names no criteria: every scenario must fail on it, unless allowed.

## Scenarios that may pass a stub

Some scenarios rightly pass a trivial program. An example is "an empty input is refused with exit 1", which `exit-1` passes. The best answer is to make the scenario also check the message, which `exit-1` does not print. When that is not right, the manifest can say so:

```yaml
may_pass:
  - {scenario: SCN-EMPTY-INPUT, stub: exit-1}
```

- Only a written scenario's id can be named. A generated scenario's ids can change with the seed, so generated scenarios have no `may_pass`. If a generated scenario passes a stub, the generator must be fixed.
- The recommended fix, written or generated, is to check standard error too. When the specification decides the words of an error, check them. When it decides only that an error is printed, `stderr: {not_empty}` is the most a scenario can check, and that is enough: `exit-1` prints nothing, so it fails. The docs show this pattern beside the table of stubs.
- `validate` refuses a `may_pass` that names a scenario or stub that does not exist.
- An allowed pass is still listed in the report, marked as allowed, so a reviewer sees it.

## Later: `may_pass` for a stable generated scenario

A table-driven generator gives the same scenario for an id whatever the seed. A later version could allow `may_pass` on such an id, with `stubs` running the generator under two seeds and refusing the entry if that scenario differs. It is left out of this version: the `not_empty` pattern above covers the case without it.

## In a sandbox

`airlock-sandbox validate --stubs` is left out of this first version. `stubs` runs the hidden tests against programs the harness wrote itself, not anything a worker wrote, so running it on the host breaks no rule. That is the same reason `mutants` already runs on the host. Running it in a sandbox, as `--mutants` does, can come later if a project's twins need the sandbox's network rules.

## What crosses

Nothing. `stubs` is an operator's command for the hidden tests' author, and the engine never runs it. Its report holds scenario ids, so it is for the operator only, like the scorecard.

## Changes, by file

- `harness/src/airlock_harness/stubs.py`: makes the stub folders and runs the suite on each.
- `harness/src/airlock_harness/models.py`: `Manifest.stubs: list[Stub]`, `Manifest.may_pass: list[MayPass]`.
- `harness/src/airlock_harness/loader.py`: the checks above.
- `harness/src/airlock_harness/cli.py`: the `stubs` command.
- `docs/interfaces.md` (the command, its exit statuses, the manifest keys) and `docs/your-project.md` ("How they are proved", which stops saying airlock has no command for it).

## Testing

Unit tests, written first, with test names as sentences:

- a scenario that fails on every stub is reported as proved, and the command exits 0;
- a scenario that passes on a stub is reported with the stub's name, and the command exits 1;
- a scenario allowed to pass a stub is listed as allowed and does not change the exit status;
- a scenario that fails only at a later step counts as failed;
- a scenario that errors on a stub makes the command exit 2;
- a generated scenario that checks `stderr: {not_empty}` fails on `exit-1`;
- `validate` refuses a `may_pass` that names a generated scenario's id;
- a project's own stub, listed in the manifest, is run as well;
- `validate` refuses a stub folder that is missing, a repeated or built-in name, and a `may_pass` naming an unknown scenario or stub;
- the command needs no good build and no network;
- the stubs are made fresh in a temporary folder, never left in the hidden-tests folder, and removed after an error too;
- each built-in stub does what its row in the table says.

Then the default suite, `check_generic` and `check_docs`. One sealed run on the sandbox's kernel, with Andy's go-ahead, confirms that the stubs run under the seal.
