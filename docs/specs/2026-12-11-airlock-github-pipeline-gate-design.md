# airlock: the pipeline gate on GitHub

Proposed on 11 December 2026, after Andy asked whether the pipeline gate is GitLab only. It is: [floyda/airlock#13](https://github.com/floyda/airlock/issues/13) asked for GitLab, and [floyda/airlock#18](https://github.com/floyda/airlock/pull/18) built `pipelines: gate` on GitLab's API. This note carries the same gate to GitHub Actions. **Not yet approved.** Nothing is built until Andy agrees this note.

It widens what crosses to a worker by a new source: text from a failed GitHub Actions job, under the rules Andy already chose for GitLab on 11 December 2026 (option 3 of [the GitLab note](2026-12-11-airlock-pipeline-gate-design.md): the log tail of every failed job, cleaned, capped, withheld whole if it holds the credential). It also adds one fixed sentence, for a commit message that would skip CI. Under the rule for widening what crosses, Andy's agreement to this note is that agreement for GitHub. Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## Why

On a GitHub lane the project's own workflows are outside the repair loop, as GitLab's pipeline was before `gate`. A change can meet every hidden criterion and still fail the project's linter, type checker, own tests or secret scan, and the owner copies the failure into `airlock feedback` by hand. Most projects people will try airlock on are on GitHub, so leaving the gate on GitLab alone was an oversight.

## What stays the same

Everything the GitLab gate settled, unless this note says otherwise:

- The setting: `pipelines: gate` on the lane's `repo`, with `budgets.pipeline_minutes` (1 to 240, 30 when left out) and `pipeline_log: {lines, job_kb, total_kb}` with the same defaults and maximums.
- The graph: the build loop ends with `filter` (its `not_passed` in `repeat_on`) then `pipeline`, `until: {pipeline: passed}`. `check` refuses any other shape, and `airlock init` writes the `gate` graph for a GitHub lane too.
- The stage runs nothing unless `filter` passed in the same iteration, so a workflow never stands in for the hidden tests.
- Green ends the loop converged, and `deliver` writes `Pipeline: <address>` under the verdict table. Red counts as an attempt not passed, uses an iteration and counts against the cost limit, and the next worker is told the same fixed sentence, then each failed job.
- Anything else stops the run for a person as `pipeline_unfinished`. `resume` asks again about what the ledger recorded (on GitHub airlock starts nothing, so a run GitHub no longer has stays `pipeline_unfinished`).
- airlock never retries a job or a run. A handed-back run whose last attempt was red says `The last pipeline failed: <address>.`
- `crossing.pipeline_failed` does the cleaning, redaction, caps and fixed words. The GitHub side only feeds it jobs.

## What is different on GitHub

Two things change, and they shape the design.

1. **A push cannot skip CI.** GitLab takes `ci.skip` as a push option. GitHub has no push option for it; only `[skip ci]` (and its like) in the commit message. So on GitHub, the repository's workflows that run `on: push` already run at every `collect`, as `docs/interfaces.md` says today.
2. **There is no one pipeline.** Each workflow file is its own run, with its own jobs. Other apps can add check runs too (a code scanner, an outside CI).

Andy decided on 12 December 2026 that what runs is the repository's own business: its workflows and their `on: push` triggers, the same for every lane. airlock starts nothing. The gate waits for the runs the push of the passing commit started, and judges them.

## The setting

```yaml
repo: {forge: github, name: owner/project, base: main, pipelines: gate}
budgets: {iterations: 6, ticket_usd: 3.00, stage_minutes: 30, pipeline_minutes: 40}
```

On a GitHub repo, `pipelines` takes only `gate`. `on_pass`, `skip` and `run` stay GitLab only, since GitHub cannot skip a push's workflows. There is no list of workflows in the lane: the pipeline is every workflow run the repository's own settings start for the push.

## The flow

The commit `filter` judged was pushed at that iteration's `collect`, so GitHub has usually made its runs, and often finished them, by the time `filter` passes. When `filter` finds every criterion met:

1. `pipeline` lists the workflow runs for that commit from a push to the ticket's branch: `GET /repos/{owner}/{repo}/actions/runs?head_sha=COMMIT&branch=BRANCH&event=push`. It records each run's id in the ledger as it first sees it (`pipeline_started`, with the commit).
2. **Settling.** GitHub makes a push's runs a moment after the push, not all at once. The set of runs counts as complete once two minutes have passed since the push and no new run has appeared in the last minute. Only then can the gate be green. This is the cost of not naming workflows: the gate cannot tell a run GitHub has not made yet from one that will never come, so it waits a fixed time. The times are airlock's own, not lane settings.
3. **No runs at all**: if no run has appeared once settled, the run stops as `misconfigured`: "no workflow runs for a push to the ticket's branch; gate needs one that does". This covers Actions being off, no `on: push` workflow, or one whose `branches` leave the ticket's branch out.
4. It asks about every run every 30 seconds, for at most `pipeline_minutes` from the time `filter` passed, through `GET /repos/{owner}/{repo}/actions/runs/{id}`.
5. When the set is settled and every run has ended:
   - **Green**: every run's conclusion is `success` (or `neutral`, which GitHub itself counts as passing). `deliver` writes one `Pipeline:` line per run, each address airlock's own, `https://github.com/OWNER/REPO/actions/runs/N`, built from the id.
   - **Red**: any run's conclusion is `failure` or `timed_out`, and none of the others is in the list below. What crosses is read from every red run.
   - **Anything else** (`cancelled`, `skipped`, `action_required`, `startup_failure`, `stale`, or a run GitHub no longer has): `pipeline_unfinished`.
   A `401`, `403` or `429` is GitHub that could not be asked: `pipeline_unfinished`.

**A worker cannot skip the gate.** `[skip ci]`, `[ci skip]`, `[no ci]`, `[skip actions]`, `[actions skip]` or `skip-checks: true` in a commit message would stop GitHub making the runs, and the gate would find none. On a `gate` lane, `collect` refuses a commit whose message holds any of these, as it refuses a change to the workflows, and the worker is told in fixed words: "Your last commit was not taken, because a commit message holds a marker that skips CI. Rewrite that commit so its message does not, and commit again." This is a new fixed sentence that crosses. A run that still finds no runs stops for a person; it never passes.

**Re-runs.** If someone re-runs a failed job in GitHub, the run's id stays the same and its conclusion changes. `airlock resume` reads it afresh, so a person can retry a flaky job and resume, as on GitLab. airlock itself never re-runs anything.

**Workflows that run only on pull requests.** A push run has no pull request, so jobs kept for `pull_request` do not run before delivery. This is the same known limit as GitLab's merge-request-only jobs, said in the docs the same way: a `gate` repository should run those jobs on push too.

**Check runs from other apps.** A code scanner or an outside CI reports check runs on the commit, not through a workflow run. This version does not read them: they are not part of the gate, and nothing of theirs crosses (Andy agreed, 12 December). A later note could add them.

## What crosses

The same as on GitLab, under the owner's choice of 11 December (every failed job's log tail):

- Only jobs whose conclusion is `failure` or `timed_out`, in the push runs for the commit `filter` passed, listed with `GET /repos/{owner}/{repo}/actions/runs/{id}/jobs`, page by page, at most 1,000 in all (more is `pipeline_unfinished`).
- Each job's **name**, and in place of GitLab's stage, its **workflow's name**: both the project's configuration. The name of the job's first failed step goes with them, on the same terms: one line, at most 100 characters, control characters and backticks taken out.
- **The log tail.** Each job's log is read through `GET /repos/{owner}/{repo}/actions/jobs/{job_id}/logs`, which answers with a short-lived address of a plain text file. It is read as bytes and only the last `job_kb` and 4 KB more is kept; at most 64 MB is read from any one log, and a longer log is "Its log could not be read." The cleaning adds two things for GitHub: the timestamp GitHub puts at the start of every line, and GitHub's own markers (`##[group]`, `##[endgroup]`, `##[error]` and the like, the same role as GitLab's section markers) are taken out. Then the same redaction as today: a log that holds the lane's credential is withheld whole.
- **Never the run's log archive.** GitHub also serves a whole run's logs as one zip. airlock never fetches it: the host would have to unpack it, and the host never unpacks what a worker's code made. A job's own log is one plain text file and needs no unpacking.
- **Never artifacts, annotations, or a check run's summary text.** Artifacts for the same reason as on GitLab. Annotations and summaries are what the worker's code or a tool printed, through GitHub's text: they could be added later as their own choice, as GitLab's test report was.

GitHub hides its own registered secrets in logs as `***`. That is GitHub's guard, and airlock does not count on it: the credential scan is airlock's.

`crossing.py` keeps one fixed sentence for both forges. Only each job's line changes: today it reads ``- `NAME` (stage `STAGE`)``; on GitHub it reads ``- `NAME` (workflow `WORKFLOW`, failed step `STEP`)``, the step left out when GitHub names none.

## The login and what it may do

A GitHub lane has no forge credential of its own. The host's `gh` login does everything, as it does today, and airlock never reads its token. The lane's `credential` is the model's, and is the one scanned for in logs.

What the gate asks of the `gh` login:

| Call | Classic token | Fine-grained token |
|---|---|---|
| List a commit's runs, read a run, its jobs, a job's log | `repo` | Actions: read |

`gh auth login` gives a classic token with `repo` by default, so a login that opens pull requests today can already do all of this. A fine-grained token needs Actions: read added. airlock starts nothing, so it needs no write permission on Actions. `check` cannot see a token's scopes reliably, so a refused call says which permission is likely missing.

## Security

Nothing new runs. The repository's push workflows already run the worker's scripts on GitHub's runners at every `collect`, with whatever the repository gives a push to an unprotected branch, its secrets included; `check` already says so for every GitHub lane with Actions on. `gate` only reads what those runs found. The guard on `.github/workflows/` and `.github/actions/` stays as it is, so a worker cannot change what runs, and the guard on skip markers above stops it skipping them.

## Testing

Unit tests, written first, test names as sentences, against GitHub faked as the forge tests fake `gh` now:

- an attempt that meets every criterion and whose push runs are all green is delivered with one `Pipeline:` line for each, and airlock starts no run;
- an attempt whose `lint` run is red is not delivered, and the worker is told each failed job's name, workflow, failed step and log tail;
- nothing from a job that passed or was skipped, or from another commit's runs, reaches the worker;
- a run that appears after the first look, inside the settling time, is waited for, and the gate is not green before it ends;
- a commit with no runs once settled stops the run as `misconfigured`;
- a commit message with a skip marker is refused at `collect` on a `gate` lane, the worker is told in the fixed words, and a lane without `gate` takes it as today;
- GitHub's line timestamps and `##[...]` markers are taken out of a log tail;
- a log holding the lane's credential is withheld whole;
- a log longer than 64 MB is said to be unreadable and is not kept;
- the run's log archive and artifacts are never fetched;
- a run that is cancelled, skipped, needs approval or fails to start stops the run as `pipeline_unfinished`, and `resume` reads the same runs again, taking a re-run job's new conclusion;
- a refused login or permission is `pipeline_unfinished`, never red;
- `check` refuses `on_pass`, `skip` and `run` on a GitHub repo, and a GitHub `gate` lane whose graph does not end with `filter` then `pipeline`;
- the GitLab gate's tests pass unchanged.

Then the default suite, `check_generic` and `check_docs`.

**For real, on floyda/airlock-toy, with Andy's go-ahead** (it is a `real` test: it spends money and opens a pull request, which it closes again):

1. Andy agreed (12 December) that airlock-toy gets a workflow and Actions turned on for this. A person, not a worker, adds `.github/workflows/gate.yml` to the toy's `main`: `on: push` for `ticket/**` branches, and one `lint` job that fails on something the spec does not ask for and a worker is likely to write at first, such as `ruff check --select D` (missing docstrings). Actions must be on for the repo.
2. A new lane in `examples/toy` with `pipelines: gate`.
3. A new test beside `test_real_toy.py`: the toy ticket passes the hidden tests, the first passing commit's run goes red on `lint`, the next worker is told the job's name and log tail, fixes it, and the run is delivered with a green `Pipeline:` line. The test also asserts that the lane's credential is in no crossed text.

If the first worker happens to write docstrings, the run still passes, with one green pipeline; the test then says so and is run again, rather than tuned to force a failure.

## Decided

On 12 December 2026 Andy answered the first version's questions:

1. What runs is set by the repository (its push workflows), not started by airlock.
2. No list of workflows in the lane: it is the same workflow whatever the lane.
3. The failed step's name crosses with the job's and workflow's names.
4. Check runs from other apps are left out of this version.
5. airlock-toy gets a test workflow and Actions on, when the build is ready.

## Questions for Andy

1. Is a fixed settling time of two minutes after the push, with no new run in the last minute, all right?
2. Refuse a commit whose message would skip CI, with the fixed sentence above? I suggest yes.
