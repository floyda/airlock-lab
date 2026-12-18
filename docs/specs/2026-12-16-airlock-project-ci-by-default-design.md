# airlock: the project's own CI decides a pass unless the owner says otherwise

Proposed on 16 December 2026, from a review of airlock's feedback loops that Andy asked for after the carried-gate note (airlock-lab PR 59). **Approved when merged.** Nothing new crosses to a worker.

## Why

The hidden tests are one check on a worker's change. The project's own CI is another: its lint, its type checks, and its own test suite, which grows with every ticket and is the product's other regression suite. Today that second check decides a pass only when the owner chose `pipelines: gate`:

- **GitHub.** `pipelines` takes only `gate`. Without it, the repository's push workflows still run at every push (a push cannot skip them), but airlock never reads their result. A passed run is delivered as a ready pull request, red or green.
- **GitLab.** The default is `on_pass`: after a pass airlock makes sure a pipeline exists for the final commit and writes its address in the pull request, but "a pipeline never fails a run" (`docs/interfaces.md`, Pipelines on GitLab). `skip` and `run` do not read it either.
- **`airlock init`** writes a GitHub lane with no `pipelines` and `graph: default`, so a new project starts with its CI outside the loop.

Both worked examples set `pipelines: gate` (parcel: ruff and mypy in GitLab CI; the game: `check.sh` in GitHub Actions), so they are covered. They are covered because the owner knew to choose it. That is the same shape as the gap the carried gate closes: the safe behaviour exists, but only if someone remembers.

## What it does

1. **`airlock init` writes `pipelines: gate` and `graph: gate`** for a GitHub or GitLab lane. Andy's rule for new product repositories (13 December: lint, formatting, spelling, static and dynamic analysis before the first ticket) means a new repository has CI from the start, so `gate` has something to judge.
2. **`airlock check` gives a note** on every GitHub or GitLab ticket lane whose `pipelines` is set to something other than `gate`: "the project's own CI does not decide whether a run passes: a run whose CI is red is delivered as a ready pull request".
3. **`gate` is the default.** Andy chose this on 16 December. A GitHub or GitLab ticket lane that leaves `pipelines` out is a `gate` lane, and needs the `gate` graph (`airlock check` says so, as it does for a lane that sets `gate` today). A repository with no CI must say so: GitHub gains the value `ignore` (today's behaviour), and GitLab keeps `on_pass`, `skip` and `run`, any of which must now be written out.
4. **The report says it.** `airlock report` and the dashboard, on a passed run of a lane without `gate`, say "Delivered without waiting for the project's own CI." The pull request body does not change.

Local repositories have no CI and are unchanged.

## What it does not do

- An existing lane that leaves `pipelines` out and whose repository has no CI will stop as `misconfigured` at its first attempt that meets every criterion, until it says `ignore` (or a GitLab value). `airlock check` warns of this before a run for a GitHub lane when Actions is off, as it does today. The release notes say so. Both worked examples already set `gate`.
- It does not read CI that the gate does not read today (other apps' check runs, jobs kept for merge requests only); those limits are in `docs/interfaces.md` and stay.

## Settled

- 16 December, Andy: yes, `gate` is the default for a lane that leaves `pipelines` out.

## Tests

- Init writes a GitHub lane with pipelines gate and the gate graph.
- Init writes a GitLab lane with pipelines gate and the gate graph.
- A GitHub or GitLab lane that leaves pipelines out is a gate lane.
- Check refuses a lane that leaves pipelines out and whose graph is not a gate graph.
- Check notes a lane that sets pipelines to ignore, on_pass, skip or run.
- A GitHub lane with pipelines ignore reads no workflow runs, as a lane without pipelines does today.
- A passed run's report on a lane without gate says it was delivered without waiting for the project's own CI.
- A local lane gets no note.
