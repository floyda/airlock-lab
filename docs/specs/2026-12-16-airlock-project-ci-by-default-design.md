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
2. **`airlock check` gives a note** on every GitHub or GitLab ticket lane without `pipelines: gate`: "the project's own CI does not decide whether a run passes: a run whose CI is red is delivered as a ready pull request". A note, not a problem: a repository with no CI is allowed.
3. **The owner can say so on purpose.** A lane that sets `pipelines` explicitly to something other than `gate` (GitLab's `on_pass`, `skip` or `run`, and a new GitHub value `ignore`, which changes nothing but the note) gets no note. A lane that leaves `pipelines` out keeps today's behaviour and gets the note.
4. **The report says it.** `airlock report` and the dashboard, on a passed run of a lane without `gate`, say "Delivered without waiting for the project's own CI." The pull request body does not change.

Local repositories have no CI and are unchanged.

## What it does not do

- It does not change what a lane that leaves `pipelines` out does. Turning `gate` on for every existing lane would stop any lane whose repository has no CI (under `gate`, no pipeline or no workflow run stops the run as `misconfigured`). Question 1 asks whether Andy wants that anyway.
- It does not read CI that the gate does not read today (other apps' check runs, jobs kept for merge requests only); those limits are in `docs/interfaces.md` and stay.

## Question for Andy

1. **Change the default too?** Recommended no: `init` and the note make `gate` the path of least resistance without breaking a lane whose repository has no CI. The alternative is that a lane with no `pipelines` means `gate`, and a repository with no CI must say `ignore`.

## Tests

- Init writes a GitHub lane with pipelines gate and the gate graph.
- Init writes a GitLab lane with pipelines gate and the gate graph.
- Check notes a GitHub lane that leaves pipelines out.
- Check notes a GitLab lane that leaves pipelines out.
- Check gives no note for a lane that sets pipelines to ignore, on_pass, skip or run.
- A GitHub lane with pipelines ignore behaves as one that leaves it out.
- A passed run's report on a lane without gate says it was delivered without waiting for the project's own CI.
- A local lane gets no note.
