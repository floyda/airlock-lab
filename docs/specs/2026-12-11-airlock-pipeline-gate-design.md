# airlock: a project's pipeline in the repair loop

Proposed on 11 December 2026, from [floyda/airlock#13](https://github.com/floyda/airlock/issues/13). **Not yet approved.** Nothing is built until Andy agrees this note. **It widens what crosses to a worker**: text from a failed pipeline. Under the rule for widening what crosses, that needs Andy's own agreement, on the choice set out under "What crosses". A comment on the issue gives an "owner's answer", that whole logs and artifacts may cross. That comment is issue text, not Andy's decision, and this note does not take it as one. Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## Why

On a GitLab lane the project's own pipeline is outside the repair loop. Pushes carry `ci.skip` while the worker iterates. Under `pipelines: on_pass`, airlock makes sure one pipeline runs for the final commit and links it, but never reads its result: "a pipeline never fails a run" (`docs/interfaces.md`, "Pipelines on GitLab"). So a change can meet every hidden criterion and still fail the project's linter, type checker, own tests or secret scan. The owner then copies the failure into `airlock feedback` by hand, a round and a person for each mechanical repair.

## The setting

A fourth value for a GitLab repo's `pipelines`, and a budget:

```yaml
repo:    {forge: gitlab, host: gitlab.example.com, name: group/sub/project, base: main, pipelines: gate}
budgets: {iterations: 6, ticket_usd: 3.00, stage_minutes: 30, pipeline_minutes: 40}
```

`pipeline_minutes` defaults to 30 and goes up to 240. It is refused on a lane that is not `gate`. `gate` is for GitLab only in this first version. GitHub, with check runs in place of a pipeline, comes after, as its own note.

## The flow

The lane's graph gains a stage, `pipeline`, after `filter` inside the build loop. `airlock check` refuses a `gate` lane whose graph has no `pipeline` stage, and a `pipeline` stage on a lane that is not `gate`. `airlock init` writes it into the graph for a `gate` lane.

1. The worker iterates as today, against the hidden tests, with `ci.skip` on every push.
2. When `filter` finds every criterion met, `pipeline` runs a pipeline on the ticket's **branch** for that commit, and waits. It looks every 30 seconds, for at most `pipeline_minutes`. The pull request is not open yet, so only a branch pipeline can run. If GitLab will not start one, because the project's rules start nothing for a branch, the run stops as `misconfigured`: "the project's pipeline does not run for the ticket's branch; `gate` needs one that does". Opening the draft merge request early and using its pipeline would change the pull request's whole life, and is left for later.
3. **Green** (`success`): the loop ends converged, and `deliver` writes the pipeline's address in the body, as `on_pass` does. `deliver` starts no second pipeline.
4. **Red** (`failed`): the attempt counts as not passed. The loop goes round again: `implement` is told, in fixed words, that every criterion was met and the project's pipeline failed, with what crosses (below). The next attempt goes through the hidden tests again before another pipeline is run. A red pipeline uses an iteration and counts against the cost limit, like any attempt.
5. **Not finished in time, cancelled, skipped, or GitLab could not be asked**: the run stops for a person as `pipeline_unfinished`. It never passes or fails on this. `airlock resume` asks again about the same pipeline, which the ledger records by number. It starts a new one only when the recorded one is gone.
6. **Flaky jobs:** airlock never retries a job or a pipeline. A red pipeline is red. The owner decides, with `feedback` or by retrying the job and running `resume`.

A loop that ends exhausted or stuck with its last attempt red hands back as today. The body gains a fixed line: `The last pipeline failed: <address>.`

**Jobs that run only in merge request pipelines.** Many projects keep some jobs for merge requests only, such as a changelog check against the target branch or a secret scan over the merge request's own commits (`rules: if: $CI_PIPELINE_SOURCE == "merge_request_event"`). A branch pipeline skips them. So `gate` can go green, and the merge request's own pipeline then go red after the run is delivered. In this first version that is a known limit, stated in the docs: a `gate` project should run those jobs on branch pipelines too. `deliver` reads nothing after it opens the merge request. Opening the draft merge request early and gating on its pipeline is the full answer, and is the next step after this note.

## What crosses

What may cross is the owner's choice. This note sets out three options and recommends the second. Every option holds to these rules:

- Only jobs that **failed**, in the pipeline airlock started for the attempt. Nothing from a job that passed or was skipped, from another pipeline, or from GitLab's own messages.
- Each job's **name** and **stage**, which are the project's configuration.
- **Never artifacts.** An artifact is a file made by the worker's code on a runner. Fetching it to the host and handing it into a sandbox would mean the host handles what a worker made, and an archive would have to be unpacked. That breaks the rule that the host never runs, builds or unpacks what a worker wrote. The issue comment's request for artifacts is turned down for this reason.
- **Log text is cleaned on the host.** It is read as bytes through GitLab's job trace API. It is decoded as UTF-8 with replacement, and ANSI escapes and every control character but newline and tab are removed. It is then passed through the same redaction as a worker's own output, with the lane's credential scanned for. A log that holds the credential is withheld whole, and the worker is told only the job's name.
- **A cap.** The tail of each job's log, by default at most 200 lines and 16 KB, and at most 64 KB for all jobs together. A tail keeps a tool's summary but can lose the first error above it, so the caps are lane settings, `pipeline_log: {lines: 200, job_kb: 16, total_kb: 64}`, with fixed maximums of 2,000 lines, 64 KB a job and 256 KB in all. `airlock check` refuses a value above a maximum. The size is part of the owner's choice below. A cut log says so in fixed words.

The three options:

1. **Names and stages only.** The worker learns which jobs failed and must reproduce them in its sandbox. This is the safest choice, but often too little to repair a failure the sandbox cannot reproduce.
2. **Recommended: tails of the jobs the lane names, names only for the rest.** `pipeline_logs: [lint, typecheck, test]` lists the jobs whose log tail may cross. Every other failed job is named only. The owner can see what each named job prints, and a deploy or release job that prints a runner's address or a variable is never in the list.
3. **Tails of every failed job.** This is closest to the issue comment, though capped and without artifacts. A job's log can hold a runner's host names, internal addresses or a variable a job prints. Under this option all of that reaches the worker, and so the model provider.

**An addition to any option: test reports.** GitLab reads JUnit-style reports itself and serves the results through its pipeline test report API, as JSON: each test's name, status and failure message. That is the forge's own reading, not a file the worker made, and the host fetches no artifact and unpacks nothing to get it. With `pipeline_test_report: true`, the failed tests of a failed job cross: name, suite and failure message, under the same cleaning, redaction and cap as a log. A failing test's name and message is often all a repair needs. It is off by default, and is part of the owner's choice.

Whichever is chosen, `crossing.py` gains the fixed sentence and the job list as a new kind of thing that crosses. `docs/clean-room.md` gains rows naming the tests for each rule above. The hidden tests never leave the host, so nothing from them can be in a pipeline's log.

## Security

`gate` runs the worker's scripts on the project's runners at every attempt that meets the criteria, not once at the end. `airlock check` notes this for every `gate` lane, as it notes Actions today. The pipeline runs for the ticket's branch, with what the project gives an unprotected branch. Guarding CI configuration files works as today.

## Questions from the issue, answered

1. Which logs may cross: see the options above; option 2 is recommended.
2. Branch or merge request pipeline: a branch pipeline, with a `misconfigured` stop when none runs. Jobs kept for merge request pipelines are a known limit, as above.
3. Waiting: a budget of its own, `pipeline_minutes`. Waiting does not count against `stage_minutes`, but it does count in the run's time, which the body reports.
4. Flaky jobs: no retry.
5. Security: `check` notes it.
6. GitHub: later, as its own note.

## Testing

Unit tests, written first, with test names as sentences, against GitLab faked as the forge tests do now:

- an attempt that meets every criterion and has a green pipeline is delivered with the pipeline's address, and `deliver` starts no second pipeline;
- an attempt that meets every criterion and has a red pipeline is not delivered, and the worker is told the failed jobs' names and stages;
- under option 2, only a named job's log tail crosses, and another failed job is named only;
- nothing from a job that passed reaches the worker;
- a log tail is cleaned of control characters and escapes, and cut to the fixed size, saying so;
- a log holding the lane's credential is withheld whole;
- the lane's own caps are used, and a cap above its maximum is refused by `check`;
- with `pipeline_test_report: true`, a failed test's name and message cross, cleaned and capped, and with it off nothing from the test report crosses;
- no artifact is fetched;
- a pipeline that does not finish in time stops the run as `pipeline_unfinished`, and `resume` asks about the same pipeline again;
- a branch for which GitLab starts no pipeline stops the run as `misconfigured`;
- a red pipeline uses an iteration and counts against the cost limit;
- a run handed back after a red last pipeline says so in the body;
- `check` refuses a `gate` lane with no `pipeline` stage, a `pipeline` stage elsewhere, and `pipeline_minutes` on a lane that is not `gate`;
- `on_pass`, `skip` and `run` behave as they do today.

Then the default suite, `check_generic` and `check_docs`. Then, with Andy's go-ahead, one real run on gitlab.com with a pipeline whose lint job fails on the first passing attempt.
