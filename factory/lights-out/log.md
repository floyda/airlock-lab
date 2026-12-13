# The operator's log: lights-out

Newest last. Each entry: what was done, what it cost, any choice made on Andy's behalf (with both readings), and any
airlock finding.

## 13 December 2026

- Spec draft 1 written: `lights-out-spec` `e633ad1` (branch `claude/project-thread-qce3nu`; the repository has no
  `main` yet). 20 criteria in six pieces. Choices: work items in the game are called "jobs"; chance is one small
  generator, `rng` × 37 + 11 mod 1009, so that a reader can work a draw out by hand.
- A private simulation of draft 1's numbers over 300 seeds (not kept): three staff who read before shipping won
  66% to 78% of games; shipping everything unread about 50%; one junior alone 10%; four seniors hired on day 1 went
  broke by day 3.
- The hidden side set up: `lights-out-holdouts` `d428102`: case rules, the answer format, the scenarios template,
  the manifest, and 44 case inputs for chunk-01 (piece 1), written by a separate case writer (Sonnet 5.5) from the
  specification alone. `airlock-harness validate` passes on the empty hidden-tests folder.
- The case writer raised 17 questions about draft 1 (`lights-out-holdouts/notes/`). Choice: draft 1 is left as it
  is for round 1, so that the run shows which of them the readers trip on.
- No run yet. The machine's airlock and base image are being brought up to date by the parcel demo's thread first.
- Spend so far: $0.
- The product's skeleton: `lights-out` `b6e44cd`: a build script, image definitions for Node 26.15.0 and TypeScript
  7.0.2, and a placeholder program. No dependency at run time or to build, so the lane lists no package host. The
  build script was tried in the cloud with that compiler. The images have not been built: that needs Docker on the
  machine and Andy's OK.
- The ticket lane `lights-out` and ticket T-001 (piece 1: AC-01 to AC-04) written. No pipeline gate yet: the product
  has no workflow of its own. To add once the first ticket has passed without one.
- `main` pushed in each of the three repositories, with Andy's OK (08:21): `lights-out` `b6e44cd`, `lights-out-spec`
  `e633ad1`, `lights-out-holdouts` `d428102`. Each repository's default branch is still the working branch: only
  Andy can change that, in the repository's settings.
- The first run on the machine is held: the parcel demo found that the spec folder's `.git` is in the spec hash and
  is copied to readers and workers. Waiting for Andy's choice on fixing that first.
- Andy asked (08:21) for the scaffolding a real project has: static analysis, pre-commit hooks, dynamic analysis,
  formatting and spelling, as his work project has. Added to the skeleton as `lights-out` pull request 1: one script,
  `check.sh` (Biome, typos in British spelling, shellcheck, strict `tsc`, `node --test` with coverage thresholds, the
  build), run by a pre-commit hook and by a workflow on every push. Dynamic analysis here means coverage and
  invariant tests from fixed seeds; a memory or thread checker has nothing to find in this language.
- So the ticket lane now uses the pipeline gate (`pipelines: gate`, graph `gate`): an attempt that meets its
  criteria must also pass the project's own workflow. Ticket T-001 tells the worker to run `check.sh` and not to
  loosen a check.
- `lights-out` pull request 1 merged by the operator (`main` is now `b9df036`), after its own workflow passed on
  GitHub with Node 26.15.0. Seen there: a push to a branch with an open pull request starts the workflow twice (once
  for the push, once for the pull request), and adding `dependabot.yml` started two Dependabot runs. To watch on
  the first ticket: which of these the pipeline gate counts.
- Andy asked (08:31) whether the checks run in the build sandbox. They did not: the build command was `sh build.sh`.
  Changed: the lane's build command is now `sh check.sh`, so every attempt is checked in the sealed build sandbox
  before the hidden tests, and a failure goes back to the worker as a failed build with the end of its output.
  The workflow on GitHub stays as the second run.
- Finding to raise: `check.sh`, `build.sh` and the tools' settings are in the product's repository, so a worker can
  loosen them. airlock guards `.github/` only. The ticket forbids it and the operator reads those files in each
  pull request; a lane setting that names paths a worker may not change would make it a rule.
- Andy (08:38): the gap is accepted for now. A worker can change `check.sh` and the tools' settings; it cannot
  change the workflow file itself, since the lane does not set `allow_workflows`. The operator reads any change to
  `check.sh`, `build.sh`, `biome.json`, `tsconfig*.json` and `_typos.toml` in each pull request before merging.
- Order on the machine agreed with the parcel demo (08:50): the fix that keeps the spec's `.git` out of runs merges
  (airlock pull request 31, merged 08:59), the parcel demo agrees its five chunks again, then the machine is the
  game's. One run at a time.
- Case inputs for chunk-02 (42 cases: wages, draws, new job, end of day) and chunk-03 (42: hire, fire, refusals)
  written by the case writer and merged (`lights-out-holdouts` pull request 1, `main` `63e4f28`). Its questions on
  draft 1 are in `notes/`. Plan: chunk-01 runs on draft 1 as it is. Before chunk-02 and chunk-03 run, the spec
  settles the real gaps the case writer found: an id used twice when `next_staff` or `next_job` meets an id already
  there, firing someone who is reading a job, and the queue limit when a job comes back from the bench.
- Andy (09:00): yes to building the game's two images on the machine. The three repositories are cloned beside the
  others there.
- First build failed: Node 26 needs `libatomic.so.1`, and airlock's base image does not hold it. Both Dockerfiles now
  install `libatomic1` (`lights-out` pull request 4, merged by the operator).
- Second build failed at `npm install`: "Class extends value undefined is not a constructor or null". The base image
  holds Node 22.11.0 and its npm in `/usr/local` for Claude Code. Node 26 unpacked over it mixed two npm versions in
  one folder. Shown outside Docker with the two Node archives. Both Dockerfiles now remove the old `npm` and
  `corepack` first (`lights-out` pull request 5, merged by the operator, `main` `e4129f6`).
- Third build passed (09:15): dev `airlock-layer:cf79c127daafa051118f`, run `airlock-layer:afeb47b18e5f7c963426`.
  Claude Code in the dev image still starts on Node 26 (`claude --version` prints 2.1.314). `airlock check` on the
  machine: "nothing wrong", with its usual notes. Nothing spent.
- Findings to raise, none stopping the game: a project image that wants a newer Node has to know the base holds one
  and needs `libatomic1`, and the project contract does not say so; every project image build warns
  `InvalidDefaultArgInFrom` for `ARG AIRLOCK_BASE`.
- Choice: `web_search: false` on the ticket lane. `airlock check` noted that search was on. A very similar game is
  public, and this one must be built from its own spec. The readers of the agreement lane never had search.
- Two Dependabot pull requests are open in `lights-out` (2: `actions/checkout`, 3: `actions/setup-node`), both
  green. Left for after the first ticket, so the workflow does not change under it.
