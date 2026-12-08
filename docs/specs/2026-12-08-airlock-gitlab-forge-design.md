# airlock on GitLab: design

Draft for approval, 8 December 2026.

## What is wanted

airlock delivers a ticket's work to a project on GitLab, on gitlab.com or a self-hosted instance, exactly as it does to GitHub today: it clones, pushes the worker's branch, opens a merge request (ready when the run passes, draft and `[not passing]` when it is handed back), rewrites it when feedback carries the run on, and reads its state. Andy wants to try airlock on a project at work, which is on a self-hosted GitLab where pipelines run on every pushed branch.

Done when: the toy ticket runs to a merged-ready merge request on a project on gitlab.com; a handed-back run opens a draft and `airlock feedback` carries it on in the same merge request; `airlock check` says what GitLab's pipelines would run; and a worker's commit that changes the project's CI configuration is refused.

## What does not change

The worker's sandbox holds no forge credential and has no route to the forge. Only the host talks to GitLab, through `glab` and its own login on the host, as it uses `gh` for GitHub. No token is given to the gateway, a sandbox or airlock's own files. Everything above the forge layer (the graph, the stages, hand-back, feedback, the ledger) is untouched.

## The adapter

`forge.py` has a base class, `Forge`, with the six things a forge must do; GitHub and the local mode each implement it. A third class, `GitLab`, is added beside them.

| The engine asks | GitLab, through `glab api` on the lane's host |
|---|---|
| Is the login good? | `glab auth status --hostname HOST` |
| Git's credential | git's helper set to `glab auth git-credential`, as `gh`'s is today |
| The branch's open merge request | `GET projects/ID/merge_requests?source_branch=…&state=opened` |
| Open one | `POST projects/ID/merge_requests` (source, target, title, description from a file) |
| Rewrite one | `PUT projects/ID/merge_requests/IID` (title, description) |
| Its state | the same list with `state=all`: open before merged before closed; GitLab's `locked` (a merge in progress) counts as open |
| A file on the base branch, byte for byte | `GET projects/ID/repository/files/PATH/raw?ref=BASE`; a 404 is "not there" |

`ID` is the project's path, URL-encoded. Every call goes through `glab api`, not `glab mr …`: the REST answers are JSON and the same on old and new GitLab, where `glab`'s own subcommands print for people and change between versions.

**Drafts.** GitLab marks a draft by the title's prefix `Draft: `. The adapter adds or removes that prefix; the engine's own title (`[not passing] ID: title`) is unchanged, so a handed-back run reads `Draft: [not passing] ID: title`.

**Words.** airlock's own output keeps saying "pull request". The address it prints is the merge request's.

## The lane file

```yaml
repo: {forge: gitlab, host: gitlab.example.com, name: group/subgroup/project, base: main}
```

- `host` is new, allowed only with `forge: gitlab`, and defaults to `gitlab.com`. It is a bare host name: no scheme, no path, no user.
- `name` is the project's full path: two or more parts, so that subgroups work. Each part is checked against GitLab's own rule for a path.
- `airlock check` compares the product clone's remote with `host` and `name`, as it does for GitHub.
- A joint lane's inputs must still all be on one kind of forge, and now also on one host.

## Pipelines: the part that needs care

Two facts decide this section. airlock pushes the worker's branch at every iteration, before the hidden tests have judged anything. And on the target instance a pipeline runs on every pushed branch. So without a rule, the instance's runners would run a worker's untested code, many times a ticket, with whatever the project gives branch pipelines.

Three rules, each on by default:

1. **airlock's pushes ask GitLab not to start a pipeline.** Every push to a GitLab forge carries the push option `ci.skip`. A new lane setting, `pipelines: skip` (the default) or `pipelines: run`, chooses. With `skip`, a person starts the pipeline from the merge request after reading the diff, as they would before merging anyway.
2. **A worker's commit that changes the CI configuration is refused,** as one that changes `.github/workflows/` is today, and the worker is told so in one fixed sentence. The configuration is the file named in the project's own settings (`ci_config_path`, read at the start of a run; `.gitlab-ci.yml` when unset), plus every file that the base branch's configuration brings in with `include: local:`, read once from the base branch. `allow_workflows: true` turns the rule off for a lane, as it does on GitHub.
3. **`airlock check` says what would run.** For a GitLab lane it reports whether pipelines are switched on for the project, where its configuration lives, and, when `pipelines: run` is set, that the pipeline will run the worker's build and test scripts on the instance's runners at every iteration with whatever variables the project gives unprotected branches.

What these do not cover, said plainly in `check` and the documents: a pipeline started by a person runs the worker's scripts, as any merge request's does; rule 2 guards the configuration files, not the scripts they call; a configuration brought in from another project or a remote address is not the worker's to change and is not checked; and whether opening a merge request starts a merge-request pipeline in spite of `ci.skip` is measured during the build (see below).

## What is checked for real

- **Unit tests** with a stand-in `glab`, as `gh` has today: each of the six operations, the draft prefix both ways, a nested project path, a host other than gitlab.com, a 404 for a missing file, a `locked` merge request, a failed login, an unreadable answer.
- **The CI rule:** a commit that changes the configuration file, a renamed configuration path, a locally included file, a link or submodule in its place; and one that changes none of them.
- **A real test on gitlab.com**, marked `real` and run alone: the toy ticket to an open merge request, then closed and its branch deleted by the test, as the GitHub one now does. It needs a toy project there: a private project `airlock-toy` under Andy's account, created by the build with `glab repo create` and filled with the same three files as the GitHub one. Approving this design approves creating that one project.
- **Measured on gitlab.com during the build, and written into the documents:** whether a push with `ci.skip` starts no pipeline when the project has a `.gitlab-ci.yml`; and whether opening the merge request then starts one. If opening does start one, the design is amended before the work is called done.
- **By hand, once:** a handed-back run and `airlock feedback` on the gitlab.com toy, to see the draft prefix go on and come off.

## Not in this piece

- **The self-hosted instance itself.** Nothing can be tested against it from here. `glab api` is used so that an older GitLab behaves the same, but the first run at work is the first proof. `glab auth login --hostname HOST` on the host is Andy's to do.
- Reading feedback from merge-request comments; Jira; approval rules; pipelines' results fed back to a worker.
- A GitLab deploy token for the hidden tests: they are read from a folder on the host, however that folder is cloned.

## Documents

`docs/interfaces.md` (the lane file, `check`, the refused-commit sentence), `docs/operating.md`, `docs/getting-started.md` and `docs/trying-it-at-work.md` say what is true once this is built; the README's status line names GitLab. The clean-room page gains the pipeline rules and what they do not cover.

## Open, for Andy

1. **`pipelines: skip` as the default.** It keeps a worker's untested code off the instance's runners. The cost is that a merge request from airlock shows no pipeline until a person starts one. Recommended.
2. **The model credential for work code** is outside this design and is for the employer's policy.
