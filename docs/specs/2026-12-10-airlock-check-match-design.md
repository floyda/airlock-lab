# airlock: a `check` match that runs a hidden checker

Proposed on 10 December 2026, from [floyda/airlock#8](https://github.com/floyda/airlock/issues/8). **Not yet approved.** Nothing is built until Andy agrees this note. Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## Why

A scenario judges a step's output against an answer fixed in advance: `exact`, `json`, `json_has`, `file` or `not_empty` (`harness/src/airlock_harness/compare.py`). That fails when many outputs are right and a property, not a value, makes them right:

- a signature or key from a randomised algorithm, which differs on every run but must verify;
- output whose contents the program chooses, such as test cases that each declare their own expected result;
- a list in any order, or with extra entries allowed.

Today the only ways round this are to name every case in the spec or to give the program a deterministic test mode. Both leak test design into what the worker sees.

## The match

A new kind of match, `check`, which names a checker listed in the manifest:

```yaml
# airlock.yaml
checkers:
  verifies-with-test-key: checkers/verifies-with-test-key
  every-case-agrees:      checkers/every-case-agrees

# a scenario step
expect:
  exit: 0
  stdout: {check: verifies-with-test-key}
  files:  {cases.json: {check: every-case-agrees}}
```

- **Named, like twins.** `checkers` maps a name to an executable's path in the hidden-tests folder, as `twins` does. A match gives the name, not a path, so `validate` can find every checker and refuse a name that is not listed.
- **Input.** The bytes being judged go to the checker on standard input. For `stdout` and `stderr` these are the step's output. For a file, they are the file as the harness already reads it for the other matches, with the same size limit. The checker gets no arguments and no path into the program's working folder.
- **Verdict.** Exit status `0` means the match holds and `1` means it does not. Any other status, a signal, a failure to start or a run past the time limit is an `error` for the scenario, never a pass. That is the rule a twin that fails already follows.
- **Order.** A step's matches are judged in their present order (`exit`, `stdout`, `stderr`, `files`, `twin_calls`), and the first one that fails gives the reason. A checker runs only when every match before it has held.

## The five questions

**1. Sealing.** A checker runs sealed, through the same launcher as the program under test (`sealed.command`). It may read the system folders and the hidden-tests folder, and write only a fresh temporary folder of its own, which is also its working folder and its `HOME`. It cannot read the program's working folder or the built folder. Its environment is the same small one a step starts with (`PATH`, `HOME`, `LANG`). It also gets the program's other limits: the file-size limit, its own process group, and the whole group killed when it ends or runs out of time. The test sandbox already has no network.

Landlock plus those limits is enough, for this reason. The checker is the owner's code and its input is bytes, not code. The danger is crafted output that exploits a bug in a checker's parser. The seal stops an exploited checker from writing the scorecard or anything else of the harness's. It cannot reach out, since there is no network. It could still signal the harness, since signal scoping is not used (`SIGNALS_SCOPED = False`), but that ends the run as a fault, never a pass, as it does for the program. What the seal cannot stop is an exploited checker exiting `0`. That is the same trust the harness already places in its own `compare.py`. The docs will say plainly that a checker must treat its input as hostile and stay small.

Where the harness runs unsealed (a local run on a kernel without Landlock 6), the checker runs unsealed too, as the program does. The scorecard's `sealed: false` already tells such a run apart.

**2. What crosses to the worker.** Nothing changes. The filter stage reads each scenario's `criteria` and whether its `result` is `pass` (`stages/filter.py`). `crossing.py` takes the scorecard's criteria map and those counts, and nothing else. A checker's verdict decides a scenario's result, so it moves the counts, as any match does. What a checker prints is not kept in the scorecard: the reason is in fixed words, such as `stdout: checker verifies-with-test-key said no` or `file cases.json: checker every-case-agrees failed (exit status 3)`. Neither `crossing.py` nor `stages/filter.py` changes. One correction to the issue: since 8 December a worker also sees, for each criterion not met, how many of its scenarios fail (`docs/decisions.md`). This note does not change that.

**3. Determinism.** A checker must give the same verdict for the same input, as a generator must for the same seed. It cannot be checked at `validate`, which has no build. `mutants` is where it is proven: the good build must pass every check and each broken build must fail its criteria, so a checker that wrongly accepts or rejects shows up there. The docs ask for determinism; the harness does not enforce it, and does not run a checker twice.

**4. Files or streams.** Standard input only, one file or stream per match, in this first version. A check over several files can be had by a step that bundles them. A checker that needs the whole working folder, read-only, can be added later with a `read` setting, but it widens what the checker reads from the untrusted side, so it is left out.

**5. Cost.** A checker has its own time limit, not the step's: the step's `timeout` stays the program's. It is 60 seconds for each run of a checker, the same as a generator. A checker's run time counts in the scenario's `duration_s`. The test stage's own limit (the lane's `stage_minutes`, or a joint lane's `test_minutes`) still bounds the whole harness run.

## Changes, by file

- `harness/src/airlock_harness/models.py`: `Manifest.checkers: dict[Ident, RelPath] = {}`; `Match.kind` gains `check`, whose value is an `Ident`.
- `harness/src/airlock_harness/loader.py`: `check_manifest` requires each checker to be present and executable, as for twins and generators; `check_scenarios` refuses a `check` that names a checker not in the manifest, in written and generated scenarios alike.
- `harness/src/airlock_harness/compare.py` stays pure. A new `harness/src/airlock_harness/checkers.py` runs one checker sealed and returns held, not held, or an error. `runner.py` calls it for a `check` match and turns an error into an `error` outcome.
- `docs/interfaces.md`: the `checkers` key, the `check` match, its exit statuses, how a checker is sealed and limited, and that nothing it prints is kept or crosses. `docs/clean-room.md` gains a row naming the test that proves this.
- Nothing in the engine changes.

## Out of scope

- A checker that reads the program's working folder or the built folder.
- Arguments given to a checker from the match.
- A check on a twin's calls.
- Running a checker more than once to check its determinism.

## Testing

Unit tests, written first, with test names as sentences:

- a checker that exits 0 holds the match, and one that exits 1 fails the scenario with the fixed reason;
- a checker that exits with any other status, is killed by a signal, cannot be started or runs past 60 seconds gives `error`, never a pass;
- a sealed checker can read the hidden-tests folder, cannot write outside its own temporary folder, and cannot read the program's working folder (on a kernel with Landlock 6; otherwise skipped, saying why);
- a checker's output is in neither the scorecard nor the filter's output, so a planted marker printed by a checker reaches no prompt (the planted-marker test in the engine extended);
- `validate` refuses a `check` that names a checker missing from the manifest, and a listed checker that is missing or not executable;
- a generated scenario's `check` is held to the same rule;
- `mutants` catches a broken build through a checker.

Then the default suite, `check_generic` and `check_docs`. The real-sandbox suite is run once by Andy, or with his go-ahead, because the seal is proven only on the sandbox's kernel.
