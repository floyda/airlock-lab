# airlock: the pipeline gate on GitHub

Proposed on 11 December 2026, after Andy asked whether the pipeline gate is GitLab only. It is: [floyda/airlock#13](https://github.com/floyda/airlock/issues/13) asked for GitLab, and [floyda/airlock#18](https://github.com/floyda/airlock/pull/18) built `pipelines: gate` on GitLab's API. This note carries the same gate to GitHub Actions. **Not yet approved.** Nothing is built until Andy agrees this note.

It widens what crosses to a worker only by a new source: text from a failed GitHub Actions job, under the rules Andy already chose for GitLab on 11 December 2026 (option 3 of [the GitLab note](2026-12-11-airlock-pipeline-gate-design.md): the log tail of every failed job, cleaned, capped, withheld whole if it holds the credential). Under the rule for widening what crosses, Andy's agreement to this note is that agreement for GitHub. Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## Why

On a GitHub lane the project's own workflows are outside the repair loop, as GitLab's pipeline was before `gate`. A change can meet every hidden criterion and still fail the project's linter, type checker, own tests or secret scan, and the owner copies the failure into `airlock feedback` by hand. Most projects people will try airlock on are on GitHub, so leaving the gate on GitLab alone was an oversight.

## What stays the same

Everything the GitLab gate settled, unless this note says otherwise:

- The setting: `pipelines: gate` on the lane's `repo`, with `budgets.pipeline_minutes` (1 to 240, 30 when left out) and `pipeline_log: {lines, job_kb, total_kb}` with the same defaults and maximums.
- The graph: the build loop ends with `filter` (its `not_passed` in `repeat_on`) then `pipeline`, `until: {pipeline: passed}`. `check` refuses any other shape, and `airlock init` writes the `gate` graph for a GitHub lane too.
- The stage runs nothing unless `filter` passed in the same iteration, so a workflow never stands in for the hidden tests.
- Green ends the loop converged, and `deliver` writes `Pipeline: <address>` under the verdict table. Red counts as an attempt not passed, uses an iteration and counts against the cost limit, and the next worker is told the same fixed sentence, then each failed job.
- Anything else stops the run for a person as `pipeline_unfinished`. `resume` asks again about what the ledger recorded, and starts afresh only when GitHub no longer has it.
- airlock never retries a job or a run. A handed-back run whose last attempt was red says `The last pipeline failed: <address>.`
- `crossing.pipeline_failed` does the cleaning, redaction, caps and fixed words. The GitHub side only feeds it jobs.

## What is different on GitHub

Three things change, and they shape the design.

1. **A push cannot skip CI.** GitLab takes `ci.skip` as a push option. GitHub has no push option for it; only `[skip ci]` in the commit message, which is the worker's to write. So on GitHub, workflows that run `on: push` already run at every `collect`, as `docs/interfaces.md` says today.
2. **There is no one pipeline.** Each workflow file is its own run, with its own jobs. Other apps can add check runs too (a code scanner, an outside CI).
3. **Starting a run.** A workflow can be started through the API only if it has an `on: workflow_dispatch` trigger. Since February 2026 the dispatch call can return the new run's id ([GitHub changelog](https://github.blog/changelog/2026-02-19-workflow-dispatch-api-now-returns-run-ids)), so airlock can record it, as it records a GitLab pipeline's number.

## The setting

```yaml
repo: {forge: github, name: owner/project, base: main, pipelines: gate, workflows: [ci.yml, lint.yml]}
budgets: {iterations: 6, ticket_usd: 3.00, stage_minutes: 30, pipeline_minutes: 40}
```

On a GitHub repo, `pipelines` takes only `gate`. `on_pass`, `skip` and `run` stay GitLab only, since GitHub cannot skip a push's workflows.

`workflows` is new, GitHub only, and needed when `pipelines: gate`: the file names under `.github/workflows/` that make up "the pipeline". Without such a list, airlock could not tell a run that has not started yet from one that does not exist, and could go green too early. `check` refuses a GitHub `gate` lane without `workflows`, and `workflows` on any other lane. It reads each named file from the base branch (as it reads GitLab's configuration today) and refuses one that is missing or has no `workflow_dispatch` trigger.

## The flow

When `filter` finds every criterion met:

1. `pipeline` starts each named workflow on the ticket's branch: `POST /repos/{owner}/{repo}/actions/workflows/{file}/dispatches` with `ref` set to the branch, asking for the run's details. It records each run's id in the ledger at once (`pipeline_started`, one per workflow, with the commit).
2. It checks that each run's `head_sha` is the commit `filter` judged. A run for any other commit stops the run as `pipeline_unfinished`. airlock is the only one pushing the branch, so this should not happen.
3. It asks about every run every 30 seconds, for at most `pipeline_minutes`, through `GET /repos/{owner}/{repo}/actions/runs/{id}`.
4. When every run has ended:
   - **Green**: every run's conclusion is `success` (or `neutral`, which GitHub itself counts as passing). `deliver` writes one `Pipeline:` line per workflow, each address airlock's own, `https://github.com/OWNER/REPO/actions/runs/N`, built from the id.
   - **Red**: any run's conclusion is `failure` or `timed_out`, and none of the others is in the list below. What crosses is read from every red run.
   - **Anything else** (`cancelled`, `skipped`, `action_required`, `startup_failure`, `stale`, or a run GitHub no longer has): `pipeline_unfinished`.
5. **No dispatch possible**: GitHub's plain no (`422`, for example the workflow has no `workflow_dispatch` trigger on that branch) stops the run as `misconfigured`, naming the workflow file, as GitLab's `400` does. A `401`, `403` or `429` is GitHub that could not be asked: `pipeline_unfinished`.

**The runs a push already starts.** Workflows with `on: push` still run at every `collect`. The gate ignores them: it judges only the runs it started, for the commit `filter` passed. An owner who wants each attempt to use runner minutes only once can leave ticket branches out of `on: push` (`branches-ignore: ['ticket/**']`) and keep `workflow_dispatch`. `check` notes this for every GitHub `gate` lane.

**Workflows that run only on pull requests.** A dispatched run has no pull request, so `github.event.pull_request` is empty and jobs kept for `pull_request` do not run. This is the same known limit as GitLab's merge-request-only jobs, said in the docs the same way.

**Check runs from other apps.** A code scanner or an outside CI reports check runs on the commit, not through a workflow airlock started. This version does not read them: they are not part of the gate, and nothing of theirs crosses. A later note could add them by name.

## What crosses

The same as on GitLab, under the owner's choice of 11 December (every failed job's log tail):

- Only jobs whose conclusion is `failure` or `timed_out`, in the runs airlock started for the attempt, listed with `GET /repos/{owner}/{repo}/actions/runs/{id}/jobs`, page by page, at most 1,000 in all (more is `pipeline_unfinished`).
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
| Start a workflow (`dispatches`) | `repo` | Actions: write |
| Read a run, its jobs, a job's log | `repo` | Actions: read |
| Read a workflow file on the base branch (`check`) | `repo` | Contents: read (already needed) |

`gh auth login` gives a classic token with `repo` by default, so a login that opens pull requests today can already do all of this. A fine-grained token needs Actions: write added. `check` cannot see a token's scopes reliably, so a refused call says which permission is likely missing, and stops as `forge_unreachable` the first time, never mid-wait as a red pipeline.

## Security

`gate` on GitHub runs the worker's scripts on the project's runners at every attempt that meets the criteria, with whatever the repository gives a `workflow_dispatch` run on an unprotected branch. That includes the repository's secrets, unless an environment with required reviewers guards them. `check` notes this for every GitHub `gate` lane, in the same words it uses for Actions today, plus one line: "a dispatched run gets the repository's secrets; give ticket branches none, or use an environment with reviewers". The guard on `.github/workflows/` and `.github/actions/` stays as it is, so a worker cannot change what the gate runs.

## Testing

Unit tests, written first, test names as sentences, against GitHub faked as the forge tests fake `gh` now:

- an attempt that meets every criterion and has every named workflow green is delivered with one `Pipeline:` line for each, and `deliver` starts no further run;
- an attempt whose `lint.yml` run is red is not delivered, and the worker is told each failed job's name, workflow, failed step and log tail;
- nothing from a job that passed or was skipped, or from a workflow the lane does not name, reaches the worker;
- GitHub's line timestamps and `##[...]` markers are taken out of a log tail;
- a log holding the lane's credential is withheld whole;
- a log longer than 64 MB is said to be unreadable and is not kept;
- the run's log archive and artifacts are never fetched;
- a run for a commit other than the one `filter` judged stops the run as `pipeline_unfinished`;
- a run that is cancelled, skipped, needs approval or fails to start stops the run as `pipeline_unfinished`, and `resume` asks about the same runs again;
- a dispatch GitHub refuses with `422` stops the run as `misconfigured`, naming the workflow file;
- a refused login or permission is `pipeline_unfinished`, never red;
- `check` refuses a GitHub `gate` lane with no `workflows`, a named file missing on the base branch or without `workflow_dispatch`, and `workflows` on any other lane;
- `check` refuses `on_pass`, `skip` and `run` on a GitHub repo;
- the GitLab gate's tests pass unchanged.

Then the default suite, `check_generic` and `check_docs`.

**For real, on floyda/airlock-toy, with Andy's go-ahead** (it is a `real` test: it spends money and opens a pull request, which it closes again):

1. Andy (not a worker) adds `.github/workflows/gate.yml` to the toy's `main`: `on: workflow_dispatch` only, and one `lint` job that fails on something the spec does not ask for and a worker is likely to write at first, such as `ruff check --select D` (missing docstrings). Actions must be on for the repo.
2. A new lane in `examples/toy` with `pipelines: gate` and `workflows: [gate.yml]`.
3. A new test beside `test_real_toy.py`: the toy ticket passes the hidden tests, the first dispatched run goes red on `lint`, the next worker is told the job's name and log tail, fixes it, and the run is delivered with a green `Pipeline:` line. The test also asserts that the lane's credential is in no crossed text.

If the first worker happens to write docstrings, the run still passes, with one green pipeline; the test then says so and is run again, rather than tuned to force a failure.

## Questions for Andy

1. **Start runs, or wait for push runs?** I suggest airlock starts the named workflows itself (`workflow_dispatch`), as on GitLab. The other way, waiting for the runs a push starts, needs no workflow change but cannot tell "not started yet" from "never will". OK?
2. **Name the workflows in the lane** (`workflows: [ci.yml]`)? I suggest yes, required.
3. **Failed step name**: let it cross with the job and workflow names? I suggest yes; it is the project's configuration.
4. **Check runs from other apps** (scanners, outside CI): leave them out of this first version? I suggest yes.
5. **The real test**: may I add the `gate.yml` workflow to airlock-toy and turn Actions on there, when the build is ready?
