# airlock: paths a worker may not change

Proposed on 13 December 2026, from the game's operator log (finding 6) and Andy's choice of option A in the backlog. **Approved when merged.** It adds one fixed sentence to what crosses to a worker, set out under "What crosses", so under the rule for widening what crosses it needs Andy's agreement by name.

## Why

airlock refuses a commit that changes CI configuration (`.github/workflows/`, `.github/actions/`, or GitLab's CI files). Other files also decide what passes: the project's check script, its build script and its tools' settings. A worker can change those today.

In the game, T-006 changed `build.sh` and `check.sh`, and left `src/browser.ts` out of the coverage count. The operator read the change and accepted it, but nothing would have stopped a worse one, such as a check switched off. Andy accepted the gap on 13 December at 08:38, with the operator reading those files in every pull request. This closes it.

## What it does

A ticket lane may list paths a worker's commit may not change:

```yaml
lanes:
  game:
    protected: [check.sh, build.sh, biome.json, "tsconfig*.json", _typos.toml]
```

- Up to 50 entries. Each is a plain relative path in the repository, with no `.` or `..` part, no backslash and no backtick. `*`, `?` and `[...]` are patterns.
- A pattern with no slash matches a file's name in any folder; one with a slash matches the whole path. Compared without regard to case, as the CI rule is.
- `collect` compares the whole branch with the base, as it does for CI configuration. A commit that adds, changes, removes or moves a matching path is not taken and not pushed. The ledger records `repo_refused` with fixed words.
- An owner who wants one of these files changed changes it on the base branch.

## What crosses

One fixed sentence, naming the path the worker's own commit changed:

> Your last commit was not taken, because it changes `PATH`, which this lane protects: the project's own checks and build depend on it, and a worker may not change them. Undo that change and commit again.

The path is the worker's own: it changed it. It is shown only when it is plain text of at most 200 characters with no backtick; otherwise the sentence says "a file". The lane's list never crosses. Without the path the worker would have to guess which of its changes to undo. The CI refusal names no path because it guards a fixed, known set.

## Tests

- A commit that changes a protected path is refused and not pushed.
- A protected pattern with no slash matches a file by its name.
- A commit that changes no protected path is taken.
- A commit that changes a protected path is told so in fixed words naming that path only.
- A protected path must be a plain relative path in the repository.
- The list of what may cross to a worker is exactly seven things.

Built in the same airlock pull request as the rest of the backlog.
