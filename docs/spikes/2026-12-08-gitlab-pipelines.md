# GitLab: what starts a pipeline, measured

8 December 2026, on a private project on gitlab.com (`airlock-toy`, GitLab's hosted service, `glab` 1.136.0), for [the GitLab design](../specs/2026-12-08-airlock-gitlab-forge-design.md). Every call went through `glab api` or `git push`; each line below is what GitLab answered. Two CI configurations were tried on `main`: one job with no rules, and one with `workflow: rules` for merge-request, default-branch, `api` and `web` pipelines. Both behaved the same.

## The result that changes the design

**Opening a merge request starts a merge-request pipeline, and nothing airlock can send stops it.** The design says a handed-back draft gets no pipeline. On a project that runs merge-request pipelines, it gets one.

| What was done | What GitLab did |
|---|---|
| Push a branch with the push option `ci.skip` | A pipeline record with status `skipped`. No job runs. |
| Push again to a branch that has an open merge request, with `ci.skip` | Two records (`push` and `merge_request_event`), both `skipped`. No job runs. |
| Push a branch with no option | A `push` pipeline that runs. |
| Open a merge request through the API, draft or not, on a branch whose pushes were skipped | **A `merge_request_event` pipeline that runs.** |
| Open the merge request by the push itself (`merge_request.create`, with `ci.skip` in the same push) | **The same: a `merge_request_event` pipeline that runs.** |
| Rewrite a merge request's title and description; make a draft ready; make it a draft again | No pipeline. |
| `POST projects/ID/merge_requests/IID/pipelines` | A `merge_request_event` pipeline is created (HTTP 201). |
| `POST projects/ID/pipeline?ref=BRANCH` | Refused on this account: "Identity verification is required in order to run CI jobs". |

"Runs" here means GitLab created a pipeline that was not skipped. On this free account every such pipeline then failed at once with the identity-verification message, so no job was seen to execute; on an instance with runners it would.

## What it means

- **Iterations are safe.** `ci.skip` on every push keeps a worker's unfinished commits off the runners, including pushes to a branch that already has a merge request.
- **A passing run gets its one pipeline without airlock asking,** wherever the project runs merge-request pipelines: opening the merge request starts it. Where the project runs only branch pipelines, airlock has to start one.
- **A handed-back draft also gets one,** on the same projects, when its merge request is opened. airlock cannot open a merge request without it.
- **A skipped pipeline is still a record.** "Is there already a pipeline for this commit?" must ignore records with status `skipped`.

## Proposed amendment (for Andy)

`pipelines: on_pass` would mean:

1. Every push carries `ci.skip`, as designed.
2. Opening a merge request starts whatever the project's configuration starts for a merge request. airlock does not prevent it and says so in `check`: on a project with merge-request pipelines, a handed-back draft runs the worker's scripts once.
3. On a pass, airlock makes sure one pipeline that is not `skipped` exists for the branch's commit: if opening the merge request made one, that is the one; if not, it starts a merge-request pipeline (`POST merge_requests/IID/pipelines`), and failing that a branch pipeline.

The alternative that keeps the design's promise is not to open a merge request for a handed-back run on GitLab at all: the branch is pushed, and the hand-back text is shown by `airlock report` and `status` only. That loses the draft a reviewer can read on the forge.

## Other things measured

- **A file is returned byte for byte** by `GET …/repository/files/PATH/raw`: a JSON file with odd spacing, a file that is not UTF-8, and a path with spaces in a folder with a space. `glab` does not reformat it.
- **A missing file** answers `{"message":"404 File Not Found"}` on standard output and `glab: 404 File Not Found (HTTP 404)` on standard error, exit 1. A missing branch answers `404 Commit Not Found` the same way.
- **A JSON body sent with `--input`** arrives unchanged: a description holding `:namespace`, `:repo`, backticks, HTML and an accented letter came back as sent.
- **A draft** is made by the title prefix `Draft: ` and unmade by a title without it; the API's `draft` field follows.
- **The project's settings** answer `builds_access_level: enabled`, `jobs_enabled: true`, and an empty `ci_config_path` for the default file.
- The push option `merge_request.title` on a later push rewrote the title and dropped the draft state. airlock does not use it.

## Not measured

A self-hosted instance; an older GitLab; a pipeline whose jobs really execute (this account cannot run CI without identity verification); protected variables; merge trains.

Everything made for the measurements (four branches, three merge requests, now closed) was removed. The project keeps a one-job `.gitlab-ci.yml` on `main`, for the real test.

## What was proven after the build, 9 December 2026

With airlock 0.2.0 (the amendment accepted and built), on the same private toy project on gitlab.com:

- **A pass.** The toy ticket passed and opened a ready merge request. The push's pipeline record was `skipped`; opening the merge request made its own pipeline; airlock found that one and started no second.
- **A hand-back.** A run given one attempt and a ticket line that contradicts the hidden tests ended as `Draft: [not passing] T-001: Write convert`. The draft's own merge-request pipeline ran, as the amendment says it will.
- **Feedback.** `airlock feedback` carried the same run on; it passed; the same merge request became ready under its plain title. That round's push, to a branch with an open merge request, left two `skipped` records (one `push`, one `merge_request_event`). airlock started exactly one merge-request pipeline for the final commit and wrote its address in the body.
- The real-sandbox suite passed alone at the fix-round commit (71 passed, 3 skipped); the real GitLab test passed again at the final commit.

Still not proven: a self-hosted instance; an older GitLab; a pipeline whose jobs really execute (every pipeline here failed at once, because the account cannot run CI); merged-results pipelines; an instance slow enough that a merge request's pipeline appears more than four seconds after it is opened, where airlock could start a second.
