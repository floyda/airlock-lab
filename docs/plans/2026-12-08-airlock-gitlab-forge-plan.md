# airlock on GitLab: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** airlock delivers a ticket's work to a project on GitLab (gitlab.com or self-hosted) as it does to GitHub, runs one pipeline on work that has passed, and refuses a worker's change to the project's CI configuration.

**Architecture:** A third `Forge` class, `GitLab`, beside `GitHub` and `Local` in `engine/src/airlock_engine/forge.py`, talking to GitLab's REST API through `glab api` on the host. The lane's `repo` gains `host` and `pipelines`. The rule that refuses a change to CI files, today fixed to GitHub's folders, asks the forge which paths are CI configuration. Nothing above the forge layer changes shape.

**Tech stack:** Python 3.14, `uv`, pytest; `glab` 1.136 on the host (already installed and logged in to gitlab.com); GitLab REST API v4.

**Spec:** `docs/specs/2026-12-08-airlock-gitlab-forge-design.md` (in this repository). Approved 8 December 2026.

## Global constraints

- **No credential in a sandbox, a file or a log.** Only the host runs `glab`. Never print, read or store a token; `glab auth status` output is never written to a ledger or a test log. Never read `~/.config/airlock/` or `glab`'s own config.
- **Clean room.** No agent opens the hidden-tests folder. Nothing in this work needs it.
- **airlock stays generic.** `uv run python tools/check_generic.py` and `uv run python tools/check_docs.py` are clean before every commit.
- **GitHub and the local mode behave exactly as before.** Every existing test passes unchanged, except where a test constructs a forge from a kind and must now pass the repo (Task 1).
- **Tests first** for every behaviour: write the test, see it fail for the right reason, then the code.
- **Suites:** `uv run pytest -q harness images tools`, then `uv run pytest -q engine`, in the foreground (the engine suite takes about nine minutes; write its output to a file and read the tail). No agent runs a test marked `sandbox`, `real` or `meter`, creates a sandbox, or calls a model: the controller runs those, alone.
- **The outside world.** Agents create, change and delete nothing on gitlab.com or GitHub. The controller creates the one project the design allows (`airlock-toy` on gitlab.com, private) and runs the measurements and the real test.
- **Commits:** work on branch `gitlab-forge` in a worktree; `user.email` is `2824846+floyda@users.noreply.github.com`; each message ends with the trailers `Co-Authored-By: Claude <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01GMADDxPwcXdAyi7kyH5FfP`. Match the surrounding code's style: its comment density, its long plain test names, its one-line docstrings.
- **No software is installed.** PyYAML is already a dependency of the engine.

## Review focus

1. **A path that lets a worker change what a pipeline runs:** a configuration path with odd case or `./`, a renamed configuration path in the project's settings, an include reached through another include, an include given as a glob, a link or submodule standing in for the file or a folder above it. Each is a test in Task 3.
2. **A second pipeline for one run:** a resume after a lost reply, feedback that makes a draft ready, a retry of `deliver`. Task 4 finds a pipeline for the commit before starting one.
3. **Text from GitLab trusted as structure:** an answer that is not JSON, a list where an object was expected, a `web_url` on another host. The adapter raises `Unreachable` or `ForgeError`, never an unexplained `KeyError`.
4. **A host or project path used to build a command or an address:** `host` and `name` are validated in the lane file (Task 1) and URL-encoded where they enter an API path; a name beginning with `-` can never be read as an option.
5. **GitHub changed by accident:** the push options, the CI rule and `check` for a `forge: github` lane are byte for byte what they were. One test in each task pins it.

---

### Task 1: The lane file, and a forge built from the repo

**Files:** modify `engine/src/airlock_engine/lanes.py`, `forge.py` (`for_repo` only), `checks.py`, `control.py`, `joint.py`, `cli.py`, `templates/lanes.yaml`; tests in `engine/tests/test_lanes.py`, `test_forge.py` and wherever `for_repo` is called in tests.

**Interfaces (produces):**
- `Repo.forge: Literal["github", "gitlab", "local"]`; `Repo.host: str | None` (only with `gitlab`; `None` means `gitlab.com`; exposed as `Repo.gitlab_host -> str`); `Repo.pipelines: Literal["on_pass", "skip", "run"] | None` (only with `gitlab`; `None` means `on_pass`; exposed as `Repo.pipeline_rule -> str`).
- `forge.for_repo(repo: Repo, sleep=time.sleep, *, timeout=gitio.LIMIT) -> Forge`. For `gitlab` it returns `GitLab(host=repo.gitlab_host, pipelines=repo.pipeline_rule, ...)`; Task 2 supplies the class, so in this task `gitlab` raises `Fault("misconfigured", "gitlab is not built yet")` behind the same signature.

- [ ] **Step 1: tests for the lane file.** A `gitlab` repo with `name: group/project` and with `name: group/sub/deeper/project` is accepted; `host` defaults to `gitlab.com`; `host: gitlab.example.com` is accepted. Refused, each with a plain message: `host` or `pipelines` on a `github` or `local` repo; a `host` with a scheme, a path, a port, a user, upper case, a single label, or a numeric address (reuse the `HOST` pattern); a `name` with one part, an empty part, a part starting with `-` or `.` or ending in `.git` or `.atom`, a part with a character outside `A-Z a-z 0-9 . _ -`, or a leading or trailing `/`; `pipelines: sometimes`. A joint lane whose inputs are on two different GitLab hosts is refused.
- [ ] **Step 2:** run them; they fail. Implement in `lanes.py`. Run; pass.
- [ ] **Step 3: `for_repo` takes the repo.** Change the signature and its six callers (`checks.py:158`, `control.py:209, 399, 548`, `joint.py:37`, `cli.py:103`); `joint.py` passes one input's repo. Tests that call `for_repo("local")` pass a `Repo`. Add a test that a `github` and a `local` repo give the classes they gave before.
- [ ] **Step 4:** `templates/lanes.yaml` gains one comment line showing the GitLab form. Both suites pass; both checks clean; commit.

### Task 2: The GitLab adapter

**Files:** modify `engine/src/airlock_engine/forge.py`; tests in `engine/tests/test_forge_gitlab.py` (new), with a `fake_glab` fixture modelled on `fake_gh` in `test_forge.py` (a shell script named `glab` first on `PATH` that logs its arguments and answers by case).

**Interfaces (produces), all on `GitLab(Forge)`:**
- `__init__(self, sleep=time.sleep, *, timeout=gitio.LIMIT, host="gitlab.com", pipelines="on_pass")`.
- `_url(name) -> f"https://{host}/{name}.git"`; `_git_options() -> ["-c", "credential.helper=", "-c", "credential.helper=!glab auth git-credential"]`.
- `_api(method, path, *fields, body_file=None) -> bytes`: the one place `glab` is run: `glab api --hostname HOST -X METHOD PATH [-f key=value ...] [-F description=@FILE]`, with the same handling of a timeout, a missing program (`Fault("misconfigured", "glab is not installed")`) and a non-zero exit (`Unreachable`, last 300 characters of stderr) as `_gh_bytes`. `PATH` always begins `projects/{quote(name, safe='')}`.
- `_login_ok()`: `glab auth status --hostname HOST`, as `gh`'s.
- `_find(name, branch) -> {"number": iid, "url": web_url, "draft": bool} | None` from `merge_requests?source_branch=…&state=opened`.
- `_open(...)`: `POST merge_requests` with `source_branch`, `target_branch`, `title` (prefixed `Draft: ` when draft), `description` from a temporary file; returns `{"number": iid, "url": web_url}`; a reply without an integer `iid` and an `https://HOST/` `web_url` is a `ForgeError`.
- `_rewrite(name, found, title, body, draft)`: `PUT merge_requests/IID` with the title (prefix as above) and the description. One call sets both the words and the draft state.
- `pr_state(name, branch) -> "open" | "merged" | "closed" | None` from `state=all`; `opened` and `locked` count as open; anything unreadable is `Unreachable`.
- `read_file(name, base, path) -> str | None`: `repository/files/{quote(path, safe='')}/raw?ref={quote(base, safe='')}`; `404` in the error is `None`; bytes decoded as UTF-8 exactly, or `Unreachable`.
- `ci_settings(name) -> {"enabled": bool | None, "config_path": str}` from `GET projects/ID`: `enabled` from `builds_access_level != "disabled"` (falling back to `jobs_enabled`; `None` when it cannot be asked), `config_path` from `ci_config_path` or `.gitlab-ci.yml` when empty or null.
- On the base class, used by later tasks: `Forge.push_options(self) -> list[str]` (default `[]`; `GitLab` returns `["-o", "ci.skip"]` unless `pipelines == "run"`), and `Forge.push` passes them to `git push`.

- [ ] **Step 1: tests,** one behaviour each, named as the existing ones are: finds the open merge request and writes its title and body anew; opens one when there is none, as a draft and not; the draft prefix goes on and comes off in a rewrite, and is never doubled; a nested project path and another host reach `glab` URL-encoded and with `--hostname`; state for opened, locked, merged, closed, none, and an unreadable answer; a file read byte for byte, a 404, and bytes that are not UTF-8; a rejected login told from an unreachable forge; a reply that is not a merge request is a clear error; `ci_settings` for a project with pipelines off, with a renamed configuration path, and one that cannot be asked; `push_options` for each of the three rules; and that `GitHub().push_options()` and `Local().push_options()` are empty and their `git push` command line is what it was.
- [ ] **Step 2:** run; fail. Implement; make `for_repo` return the class. Run; pass.
- [ ] **Step 3:** both suites pass; both checks clean; commit.

### Task 3: The CI rule asks the forge

**Files:** modify `engine/src/airlock_engine/gitio.py`, `forge.py`, `stages/prepare.py` (or wherever `prepared` is recorded), `stages/collect.py`, `crossing.py`; tests in `engine/tests/test_gitio.py`, `test_collect*.py`, `test_crossing.py`, `test_forge_gitlab.py`.

**Interfaces:**
- `gitio.changes_ci(clone, base, tip, *, folders: tuple[str, ...], files: tuple[str, ...]) -> bool`: true when anything under a folder or at a file path differs between the commits, compared without regard to case and after normalising `./` and doubled slashes; or when, in the tip, a file path or any folder above it, or a folder or anything above it, is a link or a submodule. `changes_workflows` stays as a thin call of it with GitHub's folders, so its tests stand.
- `Forge.ci_rule(self, name, clone, base_commit) -> dict | None`: what CI configuration a worker may not change, worked out once from the base commit. `GitHub`: `{"folders": [".github/workflows/", ".github/actions/"], "files": [], "what": "`.github/workflows/` or `.github/actions/`"}`. `Local`: the same as GitHub (unchanged behaviour). `GitLab`: `files` is the configuration path from `ci_settings` when it is a path in this repository (a value containing `@` or `://` names another project or an address and gives no file), plus every `include: local:` reached from it, read with `git show BASE:PATH` from the clone and parsed with `yaml.safe_load`, followed through included files to a depth of 10; an include written as a glob (`*`) gives its folder prefix as a folder; a configuration that cannot be parsed gives the file itself and a folder for every `local:` string found by a plain search, erring towards refusing. `what` names the configuration path.
- The `prepared` record gains `ci_rule` (the dict above), so a resumed run uses the rule it started with. `collect` reads it; a run prepared before this change, with no `ci_rule`, uses GitHub's.
- `crossing`'s fixed sentence for a refused commit takes `what` from the rule. For GitHub it is word for word today's sentence.

- [ ] **Step 1: tests in `gitio`** with real git repositories built in `tmp_path`: a changed, added, removed and renamed configuration file; a different case; `./.gitlab-ci.yml`; a change under an included folder; a link at the file, at a folder above it, a submodule at either; and a commit that changes none of these.
- [ ] **Step 2: tests for `GitLab.ci_rule`** with a stand-in `glab` and a real bare clone: the default path; a renamed path from settings; a path in another project (no file from it, and the test says why); one local include; an include of an include; a glob; a list of includes of mixed kinds (`local`, `project`, `remote`, `template`: only `local` counts); a configuration that is not valid YAML; no configuration file at all (the default path is still guarded, so a worker cannot add one).
- [ ] **Step 3: tests for `collect` and `crossing`:** a GitLab lane refuses a commit that adds `.gitlab-ci.yml` and tells the worker so in a sentence that names the file; `allow_workflows: true` lets it through; a GitHub lane's refusal and sentence are unchanged; a run resumed from a ledger with no `ci_rule` behaves as before.
- [ ] **Step 4:** run; fail. Implement. Run; pass. Both suites; both checks; commit.

### Task 4: One pipeline, on a pass

**Files:** modify `engine/src/airlock_engine/forge.py`, `stages/deliver.py`, `stages/hand_back.py`, the summary that writes the pull request's body (`summary.py`); tests in `test_forge_gitlab.py`, `test_deliver*.py`, `test_hand_back*.py`.

**Interfaces:**
- `Forge.pipeline_for(self, name, branch, commit) -> dict | None` (default: `None`, meaning this forge starts none). `GitLab`, when `pipelines == "on_pass"`: look first (`GET pipelines?sha=COMMIT&ref=BRANCH`); if one exists return `{"url": web_url, "started": False}`; otherwise `POST pipeline?ref=BRANCH` and return `{"url": web_url, "started": True}`. If the project has pipelines off or the forge answers that there is nothing to run (HTTP 400 naming no jobs or a missing configuration), return `{"url": None, "why": <one plain line>}`. Any other failure is caught the same way: a pipeline never fails a run. With `skip` or `run` it returns `None`.
- `deliver`, and the branch of `hand_back` that makes a pull request ready (line 110 today), call it after the push and before the pull request is written, record a `pipeline` event in the ledger with the result, and pass the result to the body. The handed-back draft path never calls it.
- The body gains one line under the verdicts when the result is not `None`: `Pipeline: <url>` or `Pipeline: not started (<why>)`.

- [ ] **Step 1: tests** with a stand-in: one pipeline started on a pass; found, not started again, on a second call for the same commit; none for `skip` and `run`; none on a hand-back; one when feedback turns a draft into a pass; pipelines off and "no jobs" each give a line in the body and a passed run; a timeout from the forge gives the same; a GitHub and a local lane write the body they wrote before, with no pipeline line.
- [ ] **Step 2:** run; fail. Implement. Run; pass. Both suites; both checks; commit.

### Task 5: `airlock check` on a GitLab lane

**Files:** modify `engine/src/airlock_engine/checks.py`; tests in `engine/tests/test_checks*.py`.

- [ ] **Step 1: tests.** The product clone's remote is matched against `host` and `name` for https and ssh forms, with and without `.git`, and a mismatch is a problem as it is for GitHub. For a GitLab lane `check` reports, as notes: that pipelines are on for the project and where their configuration lives, or that this could not be asked; under `on_pass`, that one pipeline runs the worker's build and test scripts on the instance's runners once the hidden tests have passed; under `run`, that a pipeline runs them at every push with whatever the project gives unprotected branches, and airlock does not stop that; under `skip`, that none is started; with `allow_workflows: true`, that a configuration a worker commits would run outside any sandbox; when the configuration lives in another project or at an address, that airlock does not guard it. `glab` missing or not logged in to the host is a problem that names the command to run (`glab auth login --hostname HOST`). A GitHub lane's lines are unchanged.
- [ ] **Step 2:** run; fail. Implement, taking the forge as a parameter where `check` takes `actions` today, so tests need no `glab`. Run; pass. Both suites; both checks; commit.

### Task 6: The real test, the measurements and the documents

Steps 1 to 3 and 6 are the controller's. Steps 4 and 5 are an agent's.

- [ ] **Step 1 (controller): the toy project.** `glab repo create airlock-toy --private` under Andy's gitlab.com account; push the same three files the GitHub toy holds (`README.md`, `build.sh`, `spec/SPEC.md`) to `main`. Nothing else is created.
- [ ] **Step 2 (controller): measure pipelines,** on a scratch branch of that project with a one-job `.gitlab-ci.yml` on `main`: a push with `-o ci.skip` (expect: no pipeline); a plain push (expect: one); opening a merge request for a skipped branch (record what happens); marking a draft ready (record); `POST pipeline?ref=` (expect: one). Record each result with the API's answer in `docs/spikes/2026-12-09-gitlab-pipelines.md` in the notebook. If GitLab starts a pipeline where the design says none, or two where it says one, stop and amend the design with Andy before going on. Remove the scratch branch and merge request.
- [ ] **Step 3 (controller): the real test.** `engine/tests/test_real_gitlab_toy.py`, marked `real`, written by the agent of Step 4 as a copy in shape of `test_real_toy.py` using the clean-up helpers in `engine/tests/toy_clean_up.py` given a `glab` runner: the toy ticket to a passed gate and an open merge request, then closed and its branch deleted. Run it alone, twice. Then, by hand, one handed-back run and `airlock feedback` on the same project, to see `Draft: [not passing]` go on and come off and one pipeline start on the pass.
- [ ] **Step 4 (agent): the test file and the example.** The test of Step 3; an example lane file `examples/toy/lanes-gitlab.yaml` that the test uses, with the project name read from the environment variable `AIRLOCK_GITLAB_TOY` so that no account name is committed; the clean-up helpers extended, tests first, to take either forge's runner.
- [ ] **Step 5 (agent): the documents.** `docs/interfaces.md`: the lane file's `repo` (the three forges, `host`, `pipelines`), `check`'s new lines, the refused-commit sentence, the `pipeline` ledger event. `docs/operating.md` and `docs/getting-started.md`: what a GitLab lane needs on the host (`glab`, logged in to the lane's host) and the three pipeline rules in one short table. `docs/clean-room.md`: the pipeline rules as claims with their tests, and under "What is not claimed" exactly the limits the design lists. `docs/trying-it-at-work.md` and the README's status line: GitLab is built; a self-hosted instance has not been tried. `docs/decisions.md` is not changed. Both checks clean.
- [ ] **Step 6 (controller):** both default suites; the real-sandbox suite alone; CI green on the branch; merge to `main`; tag `v0.2.0`. The roadmap and a short findings note in the notebook say what was proven on gitlab.com and that the self-hosted instance is unproven.

## Self-review

- **Design coverage:** the adapter (Task 2), the lane file (1), drafts and words (2), pipelines rule 1 (2 and 4), rule 2 (3), rule 3 (5), what is checked for real (6), documents (6). "Not in this piece" stays out.
- **Names agree across tasks:** `for_repo(repo)`, `gitlab_host`, `pipeline_rule`, `push_options`, `ci_settings`, `ci_rule`, `changes_ci`, `pipeline_for`.
- **Review focus** items 1 to 5 each have named tests in Tasks 1 to 4.
