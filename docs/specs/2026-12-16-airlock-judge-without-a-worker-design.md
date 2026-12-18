# airlock: judge a commit with the hidden tests, with no worker

Proposed on 16 December 2026, from a review of airlock's feedback loops that Andy asked for after the carried-gate note (airlock-lab PR 59). It closes two of the gaps found, which need the same piece. **Approved when merged.** Nothing crosses to a worker: no worker is started.

## Why

The hidden tests judge a commit only inside a ticket run, at the moment the worker made it. Two things change after that moment, and nothing judges again:

1. **The hidden tests change.** After a spec change the agreement lane agrees the touched chunks again and its `scenarios` stage rewrites their hidden tests. The base branch was built against the old reading. Nothing says which delivered criteria it now fails until the next ticket's worker meets them, mid-run, with the owner's money already spent. Nor does anything show a spec change that broke more than the owner meant.
2. **The base branch moves.** A ticket is tested on its base branch as it was when `prepare` cloned it (`base_commit`, in the ledger). If another change lands on that branch before the owner merges, the pull request is never tested on what it will actually be merged into. While tickets run one at a time and each is merged before the next, this is rare; it grows with more tickets in flight, and with people merging their own work beside airlock's.

## What is there already

A joint lane does nearly this: `gather` clones each input at its base branch, `assemble` builds each in a build sandbox and runs every hidden test in a test sandbox with no network, and `verdict` reads every criterion. No model, nothing built on the host. It is meant for products made of several repositories, and it passes only when *every* criterion is met, which a sliced build's base branch never does until the last ticket.

## What it does

One command, `airlock judge`, on a ticket lane, built from the joint lane's stages:

- `airlock judge --lane NAME` judges the lane's base branch as it is now.
- `airlock judge --lane NAME RUN` judges a passed run's pull request branch merged into the base branch as it is now. The merge is made in the host's clone by `git merge --no-ff --no-commit` and nothing else: no build, no hook, nothing the worker wrote is run on the host. A merge that does not apply cleanly stops with "the branch no longer merges cleanly into BASE", and judges nothing.

Either way the commit is built in a build sandbox on the lane's dev image and tested in a test sandbox on its run image, as `validate` does for a worker's commit, and every hidden test runs.

**What it is judged on.** The criteria the lane has delivered, as the carried-gate note works them out from the ledger (less retired and `by_person` ones), and for `RUN` also that run's own gate. A criterion no ticket has delivered yet is not judged: failing it is expected.

**What the owner gets.** A run in the ledger, named `judge-N`, with the scorecard kept on the host, and in `airlock report`, the dashboard and a notification:

> Judged main at 4f2a91c on hidden tests from spec sha256:…: 33 of 35 delivered criteria met. Now failing: AC-05 (2 of 14 checks), AC-06 (1 of 9 checks).

Each id is one the owner already has; nothing is sent to a forge. It never changes a branch, a pull request or a ticket.

**When it runs.**

- By hand, whenever the owner wants.
- After a chunk's scenarios are written, by default (Andy, 16 December). The agreement lane judges the base branch of every ticket lane in the lane file that uses the same hidden tests. Then the owner learns at once what the spec change broke on the base branch, before the next ticket is written. A ticket lane that has delivered nothing yet is skipped, with one line saying so, since there is nothing to judge (an agreement lane that comes before any code). `judge: false` on the agreement lane turns it off. The agreement run's result does not change: a run that agreed is still agreed.
- `airlock list` shows, beside each passed run whose pull request is still open, when the base branch has moved past the run's `base_commit` (one `git ls-remote`, no clone): "main has moved since this was tested; `airlock judge --lane NAME RUN`".

## What it does not do

- It does not mend anything. What it finds is for the owner to turn into a ticket, which the carried gate will then judge on the failing criteria anyway.
- It does not merge, rebase or push.
- It does not start a forge pipeline: the project's own CI on the merged result is the forge's business (GitLab's merged-results pipelines, or GitHub's "require branches to be up to date").

## Cost

No model. A build and a test run in sandboxes: for the game, about what one `validate` takes in a ticket run (a minute or two). The meter is not asked, since nothing calls a model.

## Questions for Andy

1. **Run it after scenarios are written by default?** Settled 16 December, Andy: yes. The worry that some agreement lanes come before any code is met by skipping a lane that has delivered nothing. The cost is a build and a test for each agreed chunk (several in a row when a spec change touches several chunks), with no model.
2. **Also judge every open passed pull request after the scenarios stage?** Recommended not yet: one run per open pull request could be many. `airlock list` says which ones need it.

## Tests

- Judging the base branch builds and tests it in sandboxes and runs nothing on the host.
- Judging a run merges its branch into the base branch in the host's clone and builds the result in a sandbox.
- A branch that no longer merges cleanly is not judged, and the run says so.
- Judging reads only the criteria the lane has delivered, and for a run also its own gate.
- A criterion no ticket has delivered is not judged.
- The report names each delivered criterion that now fails, with its counts.
- After the scenarios stage, an agreement lane judges the base branch of every ticket lane that uses the same hidden tests.
- A ticket lane that has delivered nothing is skipped, and the run says so.
- With judge false the agreement lane judges nothing.
- The agreement run's result does not depend on what judging finds.
- List says when the base branch has moved past a passed run's tested base commit.
- Judging starts no worker and calls no model.
