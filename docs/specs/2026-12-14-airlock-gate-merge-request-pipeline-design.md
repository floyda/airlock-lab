# airlock: gate on the merge request's pipeline once one is open

Proposed on 14 December 2026, from [floyda/airlock#40](https://github.com/floyda/airlock/issues/40). **Not yet approved.** Nothing is built until Andy agrees this note. Andy agreed on 14 December that a merged-results pipeline is judged too (below). Once agreed, the work is done on a branch, tests first, with one independent review before merging.

## In short

Today `gate` on GitLab always starts a **branch pipeline**. After the first delivery the merge request is open, and a project using GitLab's own recommended `workflow:rules` runs no branch pipeline while a merge request is open. So every later round (`feedback` on a delivered or handed-back run, or `resume`) is refused with a 400 and stops as `misconfigured`, with words that are wrong: the project's pipeline does run for the branch, as a merge request pipeline.

With this note, when the ticket's branch has an open merge request, the `pipeline` stage starts a **merge request pipeline** and judges it in the same way. With none open, it starts a branch pipeline as today. That also brings the merge-request-only jobs (a changelog check, a secret scan over the merge request's commits) into the loop for later rounds, which closes part of the known limit.

## The three kinds of pipeline, in plain terms

1. **Branch pipeline.** Tests the branch as it is. What `gate` runs today, and still runs before the first delivery.
2. **Merge request pipeline.** The same code, started for the merge request, so jobs kept for merge requests run too.
3. **Merged-results pipeline.** GitLab makes a throwaway merge of the branch into the target branch as it is now, and tests that. Nothing lands on the target branch, and the merge request stays open. Example: the branch uses `config.timeout`, and since the branch was made someone renamed it on `main` to `config.timeout_s`. Kinds 1 and 2 go green; kind 3 goes red.

airlock does not pick between 2 and 3. GitLab's endpoint for a merge request's pipeline (`POST /projects/:id/merge_requests/:iid/pipelines`) makes a merged-results pipeline when the project has them on, and a plain merge request pipeline when not. The pipeline that runs after someone presses merge, on the target branch itself, is beyond airlock and this note.

## Decided: a merged-results pipeline is judged

Andy agreed on 14 December. It is the check the project would run before merging anyway, so red there is a real problem. The catch is that a red merged-results pipeline may come from the target branch, not the worker's code, and the worker's sandbox holds the branch, not the merge. So:

- When the pipeline judged is a merged-results one, the worker is told so in one more fixed sentence: "This pipeline tested your branch merged with the target branch as it is now, so a failure may come from changes made there since your branch began." Nothing else about the target branch crosses.
- airlock never rebases or merges the target branch into the ticket's branch. If the worker cannot repair it, the loop ends stuck or exhausted and hands back as today.

## Changes, by file

- `engine/src/airlock_engine/forge.py`: `start_branch_pipeline` becomes `start_gate_pipeline(name, branch, commit)`. It looks for the branch's open merge request with `_find` (as `pipeline_for` does under `on_pass`). With one open, it posts to the merge request's pipelines endpoint; else to `pipeline?ref=` as today. It returns the pipeline's number and its kind: `branch`, `merge_request` or `merged_result`, read from GitLab's answer (`ref` of `refs/merge-requests/<iid>/head` or `.../merge`). A 400 still returns None.
- **The commit check.** Today the answer must carry the branch tip's `sha`. A merged-results pipeline's `sha` is GitLab's throwaway merge commit, not the tip. For that kind, the check is instead that the merge request's `sha` (its head) is the tip, read from the same answer or the merge request itself. A pipeline that is for neither the tip nor a merge whose head is the tip is not judged, and the run stops as `pipeline_unfinished`, as an answer that cannot be read does today.
- `engine/src/airlock_engine/stages/pipeline.py`: records the kind in `pipeline_started`. `resume` asks again about the recorded pipeline as now. The `misconfigured` words on a 400 say which kind was asked for. When a merge request was open, they add that the project's rules may skip such pipelines.
- `engine/src/airlock_engine/crossing.py`: the fixed sentence above, given only when the kind is `merged_result`. It is fixed text and names nothing from the target branch, so it widens nothing that crosses beyond this sentence. `docs/clean-room.md` gains a row naming its test.
- Docs: `docs/interfaces.md` ("Pipelines on GitLab") says which pipeline `gate` runs before and after the first delivery. It also says that a merge request pipeline in a project without forks gets the same variables as a branch pipeline of the same branch, so protected variables still do not reach an unprotected branch. The known-limit paragraph narrows: merge-request-only jobs are judged from the second round on, not in the first.

## Out of scope

- Opening the draft merge request before the first gate pipeline, so that even the first round runs merge-request-only jobs. It changes the pull request's whole life, and stays the next step.
- Merge trains.
- GitHub. Its gate already waits on every workflow run that the push started, whatever the event.

## Testing

Unit tests, written first, with GitLab faked as the forge tests do now:

- with no open merge request, the stage starts a branch pipeline, as today;
- with an open merge request, the stage starts the merge request's pipeline and judges it with the same states, jobs and log tails;
- a project whose rules refuse branch pipelines while a merge request is open passes a feedback round, where today it stops as misconfigured;
- a merged-results pipeline whose merge request's head is the tip is judged, and one whose head is not is not judged;
- the worker is told the fixed merged-results sentence only when the pipeline was merged results;
- a 400 on a merge request's pipeline stops as misconfigured, with words that name a merge request pipeline;
- `resume` asks again about the recorded pipeline, of whichever kind.

Then the default suite, `check_generic` and `check_docs`. Then, with Andy's go-ahead, one real feedback round on gitlab.com on a project using GitLab's recommended rules, once with merged results off and once on.
