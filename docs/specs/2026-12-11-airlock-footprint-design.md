# airlock: leave no trace of the tool in the product's repository and pull requests

Proposed on 11 December 2026, from [floyda/airlock#14](https://github.com/floyda/airlock/issues/14). **Not yet approved.** Nothing is built until Andy agrees this note. Once agreed, the work is done on a branch, tests first, with one independent review before merging. It may be built in parts, in the order of the sections below.

## Why

A team trying airlock on a real product may need the product to show no sign of the tool. The trial may stop or not be accepted, and the repository and its merge requests should then read as if a person had made them. Today airlock leaves its name and terms in several places that stay with the product. The issue's table is accurate; checked against the code on 11 December:

- the image definitions say `ARG AIRLOCK_BASE` and `FROM ${AIRLOCK_BASE}` (`airlock_sandbox/layers.py`, `BASE_ARG`);
- `airlock init` writes `PROJECT-CONTRACT.md`, two image definitions and a `.gitignore` naming `.airlock/` into the repository (`cli.py`, `_init`);
- branches are `ticket/<run id>` (`stages/prepare.py`);
- the body ends `Opened by airlock, run <id>. Review before merging.`, has a verdict table naming every criterion and a heading naming "the worker" (`stages/deliver.py`, `body`);
- a handed-back draft's title is `[not passing] <ticket id>: <title>` (`stages/hand_back.py`).

The worker's prompts (`prompts/implement.md`, `repair.md`) do not name the tool. The project contract handed to a worker does (`contract.py`), and the criterion ids reach the worker in every repair prompt. So a worker may write either into a commit.

None of this leaks hidden tests. It is a footprint.

## The setting

One optional lane key. Each part can be set alone. With none set, nothing changes.

```yaml
footprint:
  images:   host                          # read the image definitions from the host, not the repository
  base_arg: BASE_IMAGE                    # the build argument the definitions begin with
  branch:   "feature/{ticket}-{counter}"  # the ticket's branch name
  body:     plain                         # a pull request body with no tool words
  words:    [airlock, worker]             # refused in what the worker commits
  criteria: true                          # also refuse the hidden tests' criterion ids in commits
```

## 1. Images from the host

- With `images: host`, `images.dev` and `images.run` are paths on the host, relative to the lane file. They are held to the same rules as today: a definition begins with the base argument, has one `FROM`, no here-document and no build context. `airlock check` refuses one that is inside a spec folder, a hidden-tests folder or a tickets folder.
- Nothing in the repository then names the base image. A worker can no longer propose a change to the images in its pull request: the owner changes them on the host and runs `airlock images`. The body's line about a changed image definition is no longer written for such a lane.
- **What is lost:** the base branch no longer records which images built a run. The ledger keeps each image's name, and so its hash, as `prepare` records it today. The body does not, in plain mode.
- `base_arg` names the build argument in place of `AIRLOCK_BASE`, for a repository that keeps its images and wants a neutral name. It must match `[A-Z][A-Z0-9_]{0,63}`, and `layers.problems` checks for it in place of the fixed one.

## 2. Branch names

- A template with `{ticket}` (the ticket's id), `{counter}` (the run's number for that ticket) and `{run}` (the run id). It must hold `{run}`, or both `{ticket}` and `{counter}`, so two runs can never get the same name. `airlock check` refuses a template that could repeat.
- The name it makes must pass `git check-ref-format --branch`, which is checked on the host's own text with no repository. It must also not be the lane's base branch. `check` tries the template with the lane's ticket ids. Every place that now builds `ticket/<run id>` asks the lane instead: `prepare`, and `control.py` for the waiting rule.

## 3. A plain pull request body

With `body: plain`:

- the ticket's body, as now;
- one result line in fixed words: `Acceptance: passed (N of N).`, or on a draft `Acceptance: not passing (M of N met).` N counts criteria. There are no criterion ids, no table and no counts of hidden checks;
- `Specification: commit <hash>.`, the pipeline line, the size line from #11 when built, and the iterations, time and cost line, as now;
- the worker's summary under `## Notes from the author`, still quoted line by line. A worker that has just read the contract and its repair prompts may name the tool, "hidden tests" or a criterion id there, so with `words` or `criteria` set the same list is applied to the summary on the host before the body is written. Each match is replaced with `[removed]`, and the ledger records that it happened and how many times, not the words. It is the plain string match of section 4, so nothing slow runs over the worker's text;
- `## Why this needs a person` keeps its fixed sentences, reworded so they name neither the tool nor the worker. It drops the per-attempt counts of failing checks ("Checks failing after each tested attempt: 6, 5, 4"): they are counts of hidden checks. It says only how many attempts were tested. The trend stays in `airlock report` on the host;
- `## Feedback from the owner` keeps the owner's text, which is the owner's own responsibility, but its heading and the line for each round follow plain mode too: `## Feedback` and `Round N.`, with no per-round counts of checks;
- no `Opened by ...` line. The run id stays in the ledger, and `airlock report` gives the full verdict table on the host;
- a handed-back run's title is `Draft: <title>` in place of `[not passing] <ticket id>: <title>`. `deliver` takes `Draft: ` off as it takes `[not passing] ` off today. GitLab also reads `Draft:` as marking a draft, which matches what the merge request already is.

**What a reviewer loses** (issue question 1): without the table, a reviewer on the forge sees totals only. This note proposes totals and the host report. Neutral labels the owner chooses for each criterion are left out of this first version. They would be one more mapping to keep in step with the hidden tests.

## 4. Words a worker may not commit

- `words` is a list of plain strings, matched case-insensitively. Each is 2 to 64 characters, with at most 50 strings. They are not regular expressions: a pattern supplied by the owner would run over the worker's text on the host, and a plain match cannot be made slow.
- `criteria: true` adds every criterion id of the lane's hidden tests, matched as whole words.
- `collect` refuses a commit when a word is in its message, in a path it adds, or in a line it adds, compared with the base commit. This is the same way it refuses a commit that changes CI configuration today. The check reads the commits through the same scan that looks for the credential, which reads git objects and never checks the commit out on the host.
- **The worker is told,** in fixed words, which word matched and where (the commit, or the file and line). It can then commit again. The word is the owner's and the worker has seen it already, so naming it widens nothing.
- **The worker is also told the rule** up front (issue question 3), in one fixed sentence added to the brief: "Do not name the tools used to run this work, or the acceptance criteria's ids, in anything you commit." That makes the check rarely fire. The list itself is not shown, and it never appears in the pull request.
- **The contract the worker reads is neutral too.** With `footprint` set, the project contract handed to the worker (`contract.py`) is built with neutral words, such as "the system running this work", in place of the tool's name, so the worker is not asked not to name a tool that the page beside the request names throughout. The text is fixed, like the contract today. This narrows what crosses and widens nothing. The contract in airlock's own docs keeps the tool's name.

## 5. `airlock init --no-contract`

It writes the lane file and the tickets folder on the host, and nothing into the repository. The owner then writes the image definitions (on the host with `images: host`), the build command and the `.gitignore` themselves. `docs/project-contract.md` says what the repository must provide.

## What else reaches the forge

Issue question 4. `ci.skip` is a push option on GitLab, not text in the repository or the merge request. Commits carry the lane's `commit` name and email, which the owner sets. Calls to the forge go through `gh` and `glab`, with their own user agents, not airlock's. airlock adds no label, trailer or note to a commit or pull request beyond the body and title above. The tests check this for the plain body and the commit refusal. The user agents are named in the docs, not tested.

## What crosses

Only the fixed sentence in section 4, and the matched word with its place when a commit is refused. Both are the owner's words or fixed text. `crossing.py` gains them as two entries. The neutral contract replaces the usual one and adds nothing.

## Testing

Unit tests, written first, with test names as sentences:

- with host images, no file in the repository names the base argument, and the images build and are named as before;
- a definition with `base_arg` set must begin with that argument, and one beginning with `AIRLOCK_BASE` is refused;
- branch names follow the lane's template, `check` refuses a template that could repeat or makes a name git refuses, and the waiting rule finds the branch by the template;
- a plain body holds no tool name, no criterion id and no verdict table, on a passed run and on a handed-back one, and the handed-back title is `Draft: <title>`;
- `deliver` takes `Draft: ` off a ready pull request's title;
- a plain body never holds a listed word or a criterion id that came from the worker's summary, each is replaced with `[removed]`, and the ledger records how many;
- a plain body's hand-back section has no per-attempt counts of failing checks, and its feedback section's heading and round lines name no tool and give no counts;
- with `footprint` set, the contract the worker is given does not name the tool;
- a commit whose message, added path or added line holds a listed word is refused, and the worker is told the word and where;
- with `criteria: true`, a criterion id in an added line is refused, and the same text inside a longer word is not;
- the brief has the fixed sentence when `words` or `criteria` is set, and the list itself reaches no prompt;
- `init --no-contract` writes nothing into the repository;
- a lane without `footprint` behaves exactly as today.

Then the default suite, `check_generic` and `check_docs`. Then, with Andy's go-ahead, one real run on the toy repository with every part set.
