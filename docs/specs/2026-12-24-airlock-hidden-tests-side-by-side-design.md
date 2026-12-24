# airlock: hidden tests side by side, and the stubs once a draft

Proposed on 24 December 2026, from the timings of the game's draft 27. Andy agreed to both ideas that morning. **The details below are approved when this is merged.** Both are built, and wait in one airlock pull request.

A build of the game took 141 minutes, and 59 of them went on hidden tests run one at a time, with no model at work.

## 1. Several hidden tests at once

The harness runs up to four scenarios at the same time, one for each processor of the test sandbox. This covers every place the hidden tests run: the stubs check, a ticket's tests, and `airlock judge`.

- **Walls.** Each scenario already has its own folder, twins and seal. Ports are the one thing they shared, so beside others a sealed program may not use a TCP port at all.
- **A busy Mac cannot fail good work.** A pass counts. Anything else is run again with nothing beside it, and only that result counts.
- **Processors.** OpenShell gives every sandbox 2 unless told otherwise, which limits the gain to about two times. It ignores a request for more from one sandbox (tried on the Mac, 24 December). Its gateway has one setting for all sandboxes, `vcpus`, which is the owner's to change. Andy agreed to 4 on his Mac on 24 December.
- **A way out.** `at_once: 1` in the hidden tests' `airlock.yaml` runs them one by one. A project needs it if its twins share a fixed port or file, or if its program uses UDP.

### What it changes in what a run proves

- **A program that works only some of the time gets a second try**, so it is a little more likely to pass than today. The scorecard records each second try (`beside`).
- **A stub's failure counts at once**, unless the stub was cut short. The built-in stubs use nothing that a neighbour could take. A project's own stubs still run one at a time.

### Measured

In the cloud, on 4 processors, with samples of the game's own hidden tests:

| | One by one | Four at once |
|---|---|---|
| The finished game, 150 tests | 26.9 s | 8.1 s |
| The same, with 8 other busy programs | not measured | 12.1 s |
| The 5 stubs, about 76 tests | 22.4 s | 5.8 s |

Results were the same each time, and no test needed a second try.

On the Mac, in real sandboxes, on all 1,935 of the game's hidden tests. Each figure is one run, with other work going on:

| | Before, 2 processors | After, 2 processors | Before, 4 processors | After, 4 processors |
|---|---|---|---|---|
| Stubs check | 594.6 s | 347.0 s | 689.0 s | 167.5 s |
| Tests on the finished game | 381.9 s | 218.2 s | 396.7 s | 116.8 s |

- **Every report was the same**, and no test needed a second try. So the second try has not been used on the game's real tests.
- **More processors do nothing for the old harness.** The gain needs both the setting and this change: together, over three times faster.
- **Memory held.** With four at once, a sandbox with 1,989 MB never had less than 1,674 MB available. The Mac's free memory stayed at 30% or more.
- **Not tried:** a real worker in a sandbox with 4 processors.

When every test fails, the second tries make a run slower than today: 10.4 s against 8.5 s for 150.

## 2. The stubs once a draft

The game has three agreement lanes that write to one hidden-tests folder, and each `airlock run` ended by trying all the tests on the stubs. After a spec edit, the stubs now wait until no chunk from the older spec is left in the folder, on any lane. The run that agrees the last of them tries everything.

- **Nothing goes untried.** While the folder holds two specs, every ticket lane already refuses it, and a ticket still needs a passed stubs record for the exact tests it is judged on.
- **A chunk handed back also waits**, until it is agreed.
- **New chunks hold nothing up.** A chunk never agreed does not delay the stubs, so tickets can start on the chunks agreed so far. Agree new chunks first after a spec edit, or the stubs run once more for them.
- **A weak test shows later**, at the last run. That run's own scenarios are put back, as now. A weak one from an earlier run stays in the folder, where it goes on blocking tickets, and its chunk is marked to be written again. The message names the lanes to run once the template is mended. Nothing is read or paid for again.

## Before it is merged

Checked on the Mac on 24 December, from the pull request's branch. With 2 processors the results passed and the time did not. With 4, both passed. The checks went through the launcher, not `airlock stubs`, to leave the game's ledger alone:

1. Build the base image again, since the harness has changed. Andy agreed.
2. With 4 processors, check that a test sandbox has memory enough for four programs at once.
3. Try the stubs on the game's tests before and after. **It passes if both reports are the same and the second takes less than half the time.**
4. Run the hidden tests on the game's main branch before and after. **It passes if every criterion has the same verdict.**

No model runs in any of these, so they cost nothing.
