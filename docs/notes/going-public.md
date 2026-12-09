# Going public: the order, and what to check

For Andy to carry out. Nothing in the work so far made a repository public; all eight are private on 8 December 2026. The audit behind this list is [`docs/reviews/2026-12-08-public-audit.md`](../reviews/2026-12-08-public-audit.md).

## Decided, 9 December 2026

1. **The plan for the hidden tests.** Andy chose to rewrite this repository's history: Tasks 10 and 11 of [`docs/plans/2026-12-06-piece5a-holdouts-plan.md`](../plans/2026-12-06-piece5a-holdouts-plan.md) (the brief to the writer of the cases) are gone from every commit. The builder's code and the stubs in the same plan stay, as decided on 8 December.
2. **Machine paths** are gone from every commit (written `<workspace>`, `<scratchpad>`, `<home>`).

Every commit hash in this repository changed. The rewritten history was pushed to a new GitHub repository of the same name; the old one was renamed and stays private, so no old commit can be fetched from the public one. Five repositories (rows 1 to 4 below) were made public on 9 December at Andy's request.

## The order

Make each public in GitHub's settings (Settings, General, Danger zone, Change visibility), in this order, so that no public page links to a private one for long.

| Order | Repository | Before making it public | What the audit decided |
|---|---|---|---|
| 1 | `licence-spec` | Description is set. Nothing else. | Clean. Session links in four commit trailers: leave. |
| 2 | `licence-issuer`, `licence-verifier` | Description is set. Each has closed pull requests that stay readable. | Clean. One compiled file on the verifier's closed pull request 1: leave. |
| 3 | `licence-verifier-thin` | Three pull requests are open on purpose; the README says what each shows. | Clean. |
| 4 | `airlock-toy` | Eleven closed pull requests from test runs stay readable (13 after today's two). | Clean. |
| 5 | `airlock-lab` (this one) | The two decisions above. Then: description is set; no Actions, no secrets. | Finding 8 and its correction; findings 1 to 3. |
| 6 | `airlock` | Settings, Code security: turn on **private vulnerability reporting** (`SECURITY.md` relies on it) and secret scanning with push protection. Settings, Branches: protect `main` (require the CI checks `tests` and `gitleaks`). Check Actions is limited to the pinned actions. Then publish the drafted release `v0.1.0` (Releases, the draft, Publish). | Clean. Session links in 246 of 272 commit trailers: leave. |

`licence-holdouts` stays private. It is published, frozen and dated, when the worked example is retired.

## What changes afterwards

- **A later run of the worked example is not a clean test.** The finished programs, and the plan for the hidden tests, can be found by a worker that can search the web. Figures from runs before publication stand; new claims need a new example.
- **The hidden tests stay private until the worked example is retired.** Do not paste a scenario, an expected result or a hidden test's name into an issue, a pull request or a page.
- **CI runs on every push to `airlock`**, including pull requests from forks. It is given no secret and has read-only permissions. The tests marked `sandbox`, `real` and `meter` never run there.
- **The toy test pushes to `airlock-toy`** and cleans up after itself; its closed pull requests accumulate in public.
- **Commit trailers.** New commits can drop the `Claude-Session` line if the links, which only Andy can open, are not wanted in public history.

## Not covered by the audit

Commits that no branch or pull request reaches; traffic, alerts and rulesets; anything that exists only in a local clone; `licence-holdouts`.

## After that

The project page on floyda.dev: [`project-page-outline.md`](project-page-outline.md).
