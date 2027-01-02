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
- airlock-lab pull request 22 merged by Andy (09:19): the log to 09:15 and `web_search: false`.
- The parcel demo said the machine was free (09:25). First agreement run, `chunk-01-1`, on spec draft 1
  (`lights-out-spec` `e633ad1`): 44 cases, 0 disagreed, 0 undecided, round 1, $0.41, 1 min 27 s. airlock wrote 44
  scenarios and `airlock-harness validate` passed. Spend on the game today: $0.41.
- `airlock-harness stubs`: the six usage scenarios (c01-001 to c01-006) passed the `exit-2-stderr` stub. The spec
  fixes no more for a usage error than exit 2, an empty standard output and something on standard error, so the
  six are listed under `may_pass`. Stubs then pass and prove AC-02, AC-03 and AC-04. Answers, scenarios and
  `may_pass` merged as `lights-out-holdouts` pull request 2 (`main` `6b2a546`).
- Seen: the machine's own permission check stopped the session's `git commit` there, and the session held the push
  for Andy's word. Andy ran the commit and push himself (10:04) and has added the commands to his allow list.
- The parcel demo's ticket P-001 has the machine next (10:05). The game's first ticket waits for it.
- Choice: settle the spec before the first ticket, not after. Draft 2 (`lights-out-spec` pull request 1, `main`
  `f406b61`) changes no rule of play. Each line gives the two readings and the one chosen:
  - A number such as `1E2` or one of twenty digits: out of range, or not of the right form? Chosen: not of the right
    form; a whole number has at most nine digits.
  - A value outside a range the tables give (`day` 31, `rng` 1009, `left` above `size`): well formed and played, or
    `BAD_INPUT`? Chosen: `BAD_INPUT`; a range is part of the form.
  - 256 KB: 256000 or 262144 bytes? Chosen: 262144. Empty input, a byte order mark and bytes that are not UTF-8 are
    `BAD_INPUT`, for `new` as well as `step`.
  - `next_job` equal to a job's number, so a new job repeats an id: played, or not well formed? Chosen: not well
    formed (new rule 5: `next_staff` and `next_job` pass every id in use).
  - A builder is fired with `QUEUE_LIMIT` jobs already queued: does the job return? Chosen: it always returns; the
    limit is on arrivals only.
  - A reader is fired or stopped: does the job go back a stage, or stay? Chosen: it stays in `review`, with nobody on
    it.
  - A wrong `status` or a game that is not well formed, when the game is finished: `GAME_OVER` or `BAD_INPUT`?
    Chosen: `BAD_INPUT` first, as section 8 already ordered. More than 100 moves likewise.
  - Does a hire see the room and cash an earlier fire in the same day left? Chosen: yes, each move sees the game the
    moves before it left.
  - `built_by` naming nobody ever hired: checked? Chosen: form only.
  - Cash of exactly 0 at the end of the day: still playing. A day with no staff: runs in full.
- What follows from draft 2: the spec's hash has changed, so chunk-01 is agreed again before any ticket runs
  (about $0.40). Case c02-029, written to show the repeated id, is now a `BAD_INPUT` case.
- Andy (10:10): the operator may commit, push and merge in the three game repositories without asking, "to keep
  things moving". The operator reads that to cover pull requests here that touch only `factory/lights-out/`, and
  told him so. Andy (10:11): stop for him on airlock issues and on manual verification points.
- A lesson from the parcel demo's first ticket, passed on by its operator (10:28): a hand-written hidden test held a
  wrong expected answer, and neither `validate` nor `stubs` can see that. Rule taken here: no hand-written hidden
  test. Every input goes past the two readers as an ordinary case. The game has none hand-written so far.
- Agreement runs on spec draft 2 (10:23 to 10:30), all agreed at round 1 with 0 disagreed and 0 undecided:
  `chunk-01-2` 44 cases $0.34, `chunk-02-1` 42 cases $0.48, `chunk-03-1` 42 cases $0.54. To agree a chunk again the
  chunk is named after the lane: `airlock run ... --lane lights-out-agree chunk-01`.
- `validate`: 128 scenarios. `stubs`: ok, proves AC-02 to AC-10 and AC-18. Merged as `lights-out-holdouts` pull
  request 3 (`main` `68aa445`). Spend on the game today: $1.77.
- Worth noting for Andy: 172 reader-pairs of answers so far and not one disagreement. Either draft 2 and the cases
  are plain, or two readers of the same family read alike. The first ticket will show which: a worker that reads the
  spec another way will fail hidden tests the readers agreed on.
- The parcel demo has the machine for a feedback round on its ticket; T-001 starts when it ends.
- FIRST TICKET: `T-001-1` passed at the first attempt (10:33 to 10:39): 4 of 4 criteria, 5 min 26 s, $0.36, one
  worker attempt of 8 turns, 837 lines added in 11 files. The meter and the ledger agree. All three sandboxes were
  gone afterwards. Spend on the game today: $2.13.
- The pipeline gate waited 123 s for one workflow run, the `push` run of `check` on the worker's commit, and judged
  it green. The `pull_request` run started only at delivery and was not counted, as `airlock check` says. No
  Dependabot run on the ticket's branch. So the two questions from 08:31 are answered: the gate counts the push run
  only.
- Read before merging (`lights-out` pull request 6): the diff touches only `src/`. No change to `check.sh`,
  `build.sh`, `biome.json`, `tsconfig*.json`, `_typos.toml`, `package.json`, `images/` or `.github/`, and no comment
  that switches a rule off. Both workflow runs green. Merged by the operator (`main` `b11e0fa`). The operator did
  not build or run the worker's code on its own machine: airlock's rule is that the host never runs what a worker
  wrote.
- The worker's notes on the spec, none needing a change: a lone surrogate escape is accepted as RFC 8259 allows;
  input nested too deep is `BAD_INPUT`.
- Choice: the second ticket takes pieces 2 and 3 together and asks for all six parts of the day, not only wages,
  the new job and the end of the day. Reason: the agreed cases for those pieces are whole days, and nine of them
  hold a builder or a job in review, so a worker that left the work, the test room and incidents empty would fail
  them. Its gate is AC-05 to AC-10 and AC-18. The third ticket then takes the moves `assign`, `stop` and `ship`,
  judged on AC-11 to AC-17 once chunks 4 to 6 are agreed, which also judge the parts of the day written now.
- SECOND TICKET: `T-002-1` passed at the first attempt (10:47 to 10:52): 7 of 7 criteria (114 hidden checks),
  4 min 09 s, $0.32, 12 turns. The gate waited 2 min 03 s for the push run of `check`, green. No sandbox left. Read
  before merging (`lights-out` pull request 7): only `src/`, 465 lines added, no check loosened, no rule switched
  off. Merged by the operator (`main` `3352c32`). Spend on the game today: $2.45.
- Seen on the machine: `git pull` in this notebook's checkout was refused, because the parcel demo had an edit to
  its own README there that was not committed. The game's folder was taken alone
  (`git checkout origin/main -- factory/lights-out`) and the parcel demo's operator told, who then put the file back.
  Two operators share one checkout: worth a thought for airlock's runbooks, not a fault in airlock.
- A gap in the spec, found twice in one hour, by the case writer and by the T-002 worker: a job in `shipped` with
  `faults` 0 is well formed, and the incident rule would take its faults below 0. The worker chose by itself to
  charge the incident and remove the job. Not settled yet: see the next entry.
- Choice: the spec is not changed now. Any edit to the spec folder changes its hash, and every chunk must then be
  agreed again (about $0.45 a chunk). So the gaps are gathered and settled in one draft 3, after chunks 4 to 6 have
  run on draft 2 and shown what else the readers trip on. Held for draft 3: the shipped job with no faults; someone
  already on a `review` job that they built. Finding for airlock, already on its list: agreeing again only the
  chunks a spec change touches.
- Case inputs for chunk-04 (48: the bench), chunk-05 (20: the test room) and chunk-06 (50: reading, shipping,
  incidents) written by the case writer from draft 2 and merged (`lights-out-holdouts` pull request 4, `main`
  `1e538bf`). Its seven questions are in `notes/`.
- Ticket T-003 written: the moves `assign`, `stop` and `ship`, judged on AC-11 to AC-18, and told to read the day's
  code against the spec, since the parts of the day written under T-002 have not met a hidden test yet.
- Andy (11:30): "Yes go ahead": the game's agreement runs and ticket runs go without asking him, within $50 a day.
  The machine's own permission check had refused to spend on runs that only the operator asked for, and 40 minutes
  went by before his answer.
- Agreement runs on draft 2 (11:31 to 11:38), all agreed at round 1 with 0 disagreed and 0 undecided: `chunk-04-1`
  48 cases $0.64, `chunk-05-1` 20 cases $0.44, `chunk-06-1` 50 cases $0.56. `validate`: 246 scenarios. `stubs`: ok,
  proves AC-02 to AC-18. Merged as `lights-out-holdouts` pull request 5. Spend on the game today: $4.09.
- THIRD TICKET: `T-003-1` passed at the first attempt (12:05 to 12:09): 8 of 8 criteria (160 hidden checks),
  3 min 56 s, $0.28, 11 turns. Read before merging (`lights-out` pull request 8): four files under `src/`, 185 lines
  added, no check loosened. Merged by the operator (`main` `f7a1938`). Spend today: $4.37.
- Note on T-003: the worker changed nothing in the day's code written under T-002, and all of AC-12 to AC-17 passed.
  So the T-002 worker had the whole day right with no hidden test on it. The parcel demo saw the same: a worker
  builds the whole spec unless a ticket forbids it.
- Findings for airlock from the gate, seen on all three tickets: the gate waits its two settling minutes even when
  the one workflow run a push started has already ended green (22 s on T-003), which is over half of each ticket's
  time; and the dashboard shows "Pipeline #? waiting on the forge" during that wait although the ledger already
  holds the run's number. Andy asked what the forge was doing (12:08).
- Spec draft 3 merged (`lights-out-spec` pull request 2, `main` `5fd9f62`). Each line gives the two readings and the
  one chosen:
  - A job at `shipped` with no faults: an incident takes it below 0, or charges and removes it (what two workers
    chose), or the game is not well formed? Chosen: not well formed (rule 6), since a shipped job with no faults
    has left `jobs`.
  - Someone already on a `review` job they built: they read it, or the game is not well formed? Chosen: not well
    formed (rule 7), to match `OWN_WORK`.
  - `built_by` at or above `next_staff`, so a new hire shares a builder's id: counted in rule 5 or not? Chosen: not
    counted; `built_by` is checked for form only.
  - A second `ship` of one job in a step: `WRONG_STAGE` if it stayed in `jobs`, `UNKNOWN_JOB` if it left.
  - A job that reaches the bench with `left` 0 is built that day, with its draw.
  - Work is done one member of staff at a time, each on the game the one before left.
- Case inputs for chunk-07 (40 mixed days) written by the case writer and merged (`lights-out-holdouts` pull
  request 6, `main` `0cfb361`). No case in chunks 1 to 7 breaks rule 6 or 7.
- Ticket T-004 written: bring the program to draft 3, judged on AC-01 to AC-18 with all seven chunks, as the last
  ticket of the rules engine. Before it: every chunk agreed again on draft 3.
- Agreement runs on draft 3 (12:13 to 12:28), all seven chunks agreed at round 1 with 0 disagreed and 0 undecided:
  `chunk-01-3` 44 $0.42, `chunk-02-2` 42 $0.49, `chunk-03-2` 42 $0.54, `chunk-04-2` 48 $0.59, `chunk-05-2` 20
  $0.46, `chunk-06-2` 50 $0.63, `chunk-07-1` 40 $0.50. 286 cases, $3.63. `validate`: 286 scenarios. `stubs`: ok,
  proves AC-02 to AC-18. Merged as `lights-out-holdouts` pull request 7 (`main` `47dca1b`).
- FOURTH TICKET: `T-004-1` passed at the first attempt (12:28 to 12:33): 18 of 18 criteria (663 hidden checks),
  4 min 52 s, $0.45, 17 turns. Read before merging (`lights-out` pull request 9): five files under `src/`, 251
  lines added, no check loosened. Merged by the operator (`main` `bd2ea1e`).
- THE RULES ENGINE IS DONE against spec draft 3: four tickets, each passed at its first attempt, $1.41 for the
  workers in 19 minutes of run time. The readers cost $7.04 over 17 agreement runs (two full passes were forced by
  spec edits). Spend on the game today: $8.45 of $50.
- What the day showed about airlock, for Andy. None stopped the game:
  1. Any edit to the spec folder makes every chunk stale. Agreeing only the chunks a change touches would have
     saved about $5 of the $7 the readers cost.
  2. The pipeline gate waits two settling minutes even when the push's one workflow run has already ended. That was
     8 of the 19 minutes of ticket time.
  3. The dashboard shows "Pipeline #? waiting on the forge" through that wait, though the ledger holds the run's
     number.
  4. Readers named their answer files `<id>.json.json` when case ids end in `.json`. It still agrees.
  5. A project image that brings its own Node must remove the base image's npm and add `libatomic1`. The project
     contract does not say so. Every project image build warns `InvalidDefaultArgInFrom`.
  6. A worker can change `check.sh` and the tools' settings; airlock guards `.github/` only (accepted for now).
  7. No budget for one project by day or week; the operator adds it up by hand.
  8. Zero disagreements in 532 pairs of answers. Two readers of one model family may read alike; the four tickets
     passing first time say the spec was plain enough, but a third reader of another family would test it.
  9. Tickets do not hold a worker to a piece: the T-002 worker wrote the whole day, right, with no test on most of
     it. The split into pieces was for the hidden tests, not for the worker.
- What the day showed about running it: the machine's own permission checks stopped the operator three times (a
  commit, a push, a spend) until Andy answered, about 75 minutes of waiting in all; two operators share one
  checkout and one machine, and took turns by message.
- THE SCREEN (12:40 on). No new design note was needed: the merged plan already sets how the screen is judged (a
  `render` command checked by hidden tests, then the page, then Andy playing). Spec draft 4 merged
  (`lights-out-spec` pull request 3, `main` `47031de`): `SCREEN.md` part A `render`, part B the page; AC-21 to
  AC-23 for hidden tests, AC-24 and AC-25 judged by a person playing. Choices, with both readings:
  - Does the view show a job's `faults`? Shown, the player could never be surprised; hidden, shipping unread is a
    real gamble. Chosen: hidden, with `rng` and `next_*`.
  - What does "can be done now" mean for a button? A looser hint, or exactly what a one-move `step` would accept.
    Chosen: exactly what `step` would accept, so hidden tests can check it.
- 50 `render` case inputs (chunk-08) written by the case writer and merged with the answer form and the template
  (`lights-out-holdouts` pull request 8, `main` `a9a0aa7`). Tickets T-005 (`render`) and T-006 (the page) written.
  T-005's header was refused as "not YAML" because its title held a colon; the title is now quoted.
- The product's workflow now keeps the built page as an artifact named `page` (`lights-out` pull request 10,
  `main` `ea5f624`), so the page can reach Andy without the host building what a worker wrote.
- Agreement runs on draft 4 (12:50 to 13:15), round 1. Agreed with 0 disagreed and 0 undecided: `chunk-03-3` 42
  $0.62, `chunk-04-3` 48 $0.64, `chunk-05-3` 20 $0.47, `chunk-06-3` 50 $0.62, `chunk-07-2` 40 $0.68, `chunk-08-1`
  50 $0.61 (branch commit `9660e9c`). `validate`: 336 scenarios. `stubs`: ok, proves AC-02 to AC-18 and AC-21 to
  AC-23.
- FIRST HAND-BACKS. `chunk-01-4` ($0.83): the second reader never opened `SPEC.md` and called 20 cases undecided.
  `chunk-02-3` ($0.65): one case, `c02-029`, `next_job` 3 beside job `j12`; the first reader played the day,
  though rule 5 of section 3 makes the game not well formed. Both readings: a spec gap to mend with words, or a
  reader's slip. Chosen: a slip in both, no spec change; a sentence after rule 5 is held for draft 5.
- The operator asked Andy for feedback and a second round (he agreed, 14:29). `chunk-01-4` round 2 was handed back
  again ($0.79): the second reader listed the folder through `head -50`, the 44 case names filled the lines, it
  never saw `SPEC.md`, and it called 35 cases undecided. Handed back twice, so the operator STOPPED for Andy.
  `chunk-02-3` round 2 and T-005 have not run. Spend on the game today: $14.36 of $50.
- What this showed about airlock, for Andy (continuing the list above):
  10. The reader prompt does not name the spec files or say to read every one. One reader of two missed the main
      file twice in a day.
  11. Feedback on an agreement run is kept on file and never handed to a reader; a later round gives readers one
      fixed sentence. So a reader's slip cannot be corrected, only run again. The operator had read "feedback" as
      reaching the readers, and so had the second worked example.
  12. On the machine, `airlock feedback` asked by the operator alone was refused by the permission check; a fourth
      wait for Andy.
- Andy chose to mend airlock's reader prompt (14:56). `floyda/airlock` pull request 34, merged by Andy (`d6268e0`): a
  reader is told that the specification is every file in its folder, to list that folder on its own, and to read
  every file in full. With it, `chunk-01-5` (44, $0.49) and `chunk-02-4` (42, $0.58) agreed at round 1, and both
  readers opened all four files. All eight chunks agreed on draft 4: 336 scenarios (`lights-out-holdouts` pull
  request 9, `main` `f81f2b2`). The two hand-backs are kept there as a record.
- FIFTH TICKET: `T-005-1` (`render`) passed at the first attempt: 21 of 21 criteria, about 4 minutes, $0.28. Read
  before merging (`lights-out` pull request 11, `main` `e1d4417`): `src/` only; the view asks the rules of `step`
  what can be done and repeats none.
- SIXTH TICKET: `T-006-1` (the page) passed at the first attempt: 21 of 21 criteria, 7 min 8 s, $0.70. Read before
  merging (`lights-out` pull request 12, `main` `8230df1`). Changes outside `src/`, all accepted: `build.sh` makes
  `out/web/index.html` with a new `scripts/bundle.mjs`; `check.sh` leaves `src/browser.ts` out of the coverage count
  (thresholds unchanged) and tests the built page after the build. The worker left colour out of the page because
  the spelling check refuses the CSS word; the operator owes a change to the spelling settings.
- A new session on the machine does not know Andy's standing answers and asks him again: a fifth and sixth wait
  (T-006's start, and the download of the page, which Andy did himself with one line).
- ANDY PLAYED THE PAGE (19:55). It opens and plays. His verdict: not much fun; placing each job on each person is
  dull; the principles are there; add rooms, desk setups, servers, staff happiness, a factory for a person or a
  team. Version 1 is done: six tickets, each passed at its first attempt, about $16.41 in the day. A design note
  for version 2 is proposed for his approval (`docs/specs/2026-12-13-lights-out-version-2-design.md`).
- VERSION 2 (20:00 on, 13 Dec). Andy's direction, in his words: time "should just run through the day"; hired
  staff "act autonomously, and me the founder will be presented with choices"; the engine "should be slightly
  random"; the goal is "to go almost dark with as few people as possible but gaining as much money as possible";
  the tickets here are for the engine, and he may draw the front end outside airlock. The design note was merged by
  Andy at 22:28 (`airlock-lab` pull request 36): seven slices, the first being the clock, the founder, people who
  pick their own work, and choice cards. Andy let the operator read the similar public game's README and rules
  page for ideas; no text, name, number or code of it is used.
- Spec draft 5 merged (`lights-out-spec` pull request 4, `main` `7321cc9`): a turn is an hour, eight to a day;
  moves are `answer`, `fire` and `founder`; `step` prints the game and the news. Choices, with both readings:
  - A card nobody answers: it could wait for ever, or run out with a set result. Chosen: it runs out after eight
    hours (an applicant leaves; a review is shipped under `speed` and waits under `care`; the week keeps its focus),
    so the game runs with no player at all.
  - A person with no work of their own role: idle, or help in the other role. Chosen: help on a draw under 50.
  - Is there a win? Chosen: none; the score is cash for each person and the longest run of dark days.
  - AC-11 (placing a job by hand) is retired; AC-26 to AC-33 are new.
- 409 case inputs for draft 5 in chunks 11 to 17, written by three case writers who saw inputs only
  (`lights-out-holdouts` pull request 10); the version 1 cases, answers and scenarios were removed.
- `airlock run` refused all seven chunks: tickets T-003 to T-006 name AC-11 in their gates, and the hidden tests no
  longer listed it. Mended by keeping AC-11 listed as retired (`lights-out-holdouts` pull request 11).
- Agreement runs on draft 5 (22:45 to 23:02), all agreed at round 1 with 0 disagreed and 0 undecided: `chunk-11-1`
  74 $1.09, `chunk-12-1` 69 $1.06, `chunk-13-1` 60 $0.89, `chunk-14-1` 61 $0.90, `chunk-15-1` 52 $0.97,
  `chunk-16-1` 53 $0.85, `chunk-17-1` 40 $0.99; $6.75 in all. `validate`: 409 scenarios, 33 criteria. `stubs`: ok,
  proves AC-02 to AC-10, AC-12 to AC-18, AC-21 to AC-23, AC-26 to AC-33 (`lights-out-holdouts` pull request 12).
- Tickets T-007 (the rules and the view rewritten to draft 5; the version 1 page removed) and T-008 (a test bench
  page with a clock) merged (`airlock-lab` pull request 41); the review size is raised to 4000 added lines, since
  T-007 rewrites the engine. The spelling settings now let CSS words through in HTML (`lights-out` pull request
  13), so the page can have colour.
- Andy's leave for the night (22:28): agreement and ticket runs, commits, pushes and merges in the three game
  repositories, within $50 a day.
- What this showed about airlock, for Andy (continuing the list above):
  13. A criterion that any old ticket names must stay listed in the hidden tests, or every run is refused, and
      the complaint from `check` reads as harmless. A retired criterion has no home.
  14. `check` wants an `answers` folder to exist before the first agreement run of a new set of chunks.
  15. A new session on the machine does not know Andy's standing answers (as noted at T-006); the operator kept one
      session alive through the night for that reason.
- Put off: the bot that plays the game by itself, promised in the design note for slice 1.
- SEVENTH TICKET: `T-007-1` (version 2 of the rules and the view) passed at the first round: 28 of 28 criteria on
  409 hidden tests, 10 min 57 s, $1.52; 2161 lines added, 2454 removed. Read before merging (`lights-out` pull
  request 14, `main` `192609b`): outside `src/`, only the page lines of `build.sh` and `check.sh` went, as the
  ticket asked.
- EIGHTH TICKET: `T-008-1` (the test bench page with a clock) passed at the first round: 28 of 28, 9 min 22 s,
  $0.65. Read before merging (`lights-out` pull request 15, `main` `9f49b24`): `build.sh` builds the page again;
  `check.sh` leaves `src/browser.ts` out of the coverage count and checks the built page; thresholds unchanged. The
  worker had no browser and says so. Slice 1 is built; Andy playing it is the judge of AC-24 and AC-25.
- SLICE 2 (what people are like). Spec draft 6 merged (`lights-out-spec` pull request 5, `main` `71f0de0`): a
  trait and morale for each member of staff, the day's mood, people who leave, a `bonus` card; AC-34 to AC-37.
  Choices, with both readings:
  - Does the shifted draw change `rng`? Chosen: no; the draw is made as ever and only the table is read elsewhere,
    so a trait never changes what happens to anyone else.
  - Is the shifted draw held to 0 to 99 after each shift or once? Chosen: once, after every shift (a case writer
    asked).
  - Does a person at morale 0 leave at once? Chosen: no, only at the end of a day, so the founder has a day to act.
- Inputs for draft 6 (`lights-out-holdouts` pull request 13, `main` `a659074`): the 409 cases gained a trait and
  morale by script (inputs only; every answer is worked again by the readers); `chunk-18`, 61 new cases from a
  case writer. The writer's purpose lines gave away results in 41 cases, against its brief; the operator rewrote
  them before any reader saw them. Ticket T-009 written (rules, view and page for draft 6).
- SLICE 2 AGREEMENT (23:31 on 13 Dec to 01:00 on 14 Dec): three whole passes, because any change to the spec
  changes its hash and every chunk must then be agreed again.
  - Pass 1 (draft 6, `71f0de0`), $8.97: chunks 11 to 17 agreed; `chunk-18-1` handed back, 2 of 61 disagreed. The
    question: does a quick founder build faster, a careful founder find more? Section 5.4 opened with "never
    used", but its Speed and Reading lines said "a person". A real gap. Chosen: the founder's trait changes nothing
    (`lights-out-spec` pull request 6, `88fd2c5`).
  - Pass 2, $8.75: seven agreed; `chunk-12-3` handed back, 2 of 69. The question: is a job shipped by an `answer`
    move news? The operator ruled it a reader's slip ("The moves are not news") and ran the chunk again:
    `chunk-12-4` handed back the same way ($1.30). The ruling was wrong: the dark day's words, "shipped in this
    hour, by a move", fairly read the other way. Handed back twice; the operator did not wait for Andy, because
    the cure was to settle what the spec means, which is the operator's to do, and not a third try of the same
    thing. Chosen: nothing a move does is news (pull request 7, `99abf64`).
  - Pass 3, $9.08: seven agreed; `chunk-14-4` handed back, 4 of 61. The question: does `since` become the hour when
    someone takes a job from the queue? Section 4 says so outright ("whenever a job comes to a stage") and both
    readers had said so on four passes. Ruled a slip; `chunk-14-5` agreed ($1.12). The next draft should still say
    it again in part 2 of the hour.
  - End: 470 scenarios, 37 criteria; `stubs` ok, proves AC-02 to AC-10, AC-12 to AC-18, AC-21 to AC-37
    (`lights-out-holdouts` pull request 16, `main` `f0cfbce`).
- NINTH TICKET: `T-009-1` (traits, morale, leaving, the bonus card; rules, view and page) passed at the first
  round: 32 of 32 criteria on 470 hidden tests, 8 min 56 s, $1.10. Read before merging (`lights-out` pull request
  16, `main` `bdc35e3`): outside `src/`, the README and three lines of the page check.
- The night (22:28 to 01:15): two slices built, three tickets, each passed at its first round. $39.25: readers
  $36, workers $3.27.
- What this showed about airlock, for Andy (continuing the list above):
  16. The whole-spec hash was the night's cost. One sentence changed in the spec meant 470 cases read again, about
      $9 a pass, three passes. Agreeing again only the chunks a change touches would have saved about $20.
  17. Readers are not steady: each whole pass shook out a split in cases both readers had agreed on before (four
      passes in one case). The more often everything is read again, the more often a slip stops the line.
  18. A slip and a gap look the same from outside. The explainer called both "ambiguous"; the operator guessed
      wrong once. A second round with the same words to the same readers settles neither.
  19. `check` does not say that a chunk of cases has no answers at all; only `validate`'s count shows it.
  20. Case writers put results in the line that says what a case is for (41 of 61), which a reader would see.
      Nothing checks that line.
- ANDY PLAYED SLICES 1 AND 2 (07:36 on 14 Dec): "its a bit better now. why are there builders and readers? a dev
  should do both". He reached dark days but could not see why a day was dark.
- SLICE 3. Andy approved four pieces of factory on a decision card (07:44): tests, a build server, a reading bot, a
  way back. Spec draft 7 merged (`lights-out-spec` pull request 8, `main` `610a2cb`), with all three changes in
  one draft so that the cases are read again once. Choices, with both readings:
  - With no roles, what does an idle person look for first? Always reading, always building, or by the week's
    focus. Chosen: by the focus (`care` reads first, `speed` builds first), which gives the week card a point.
  - Is a piece of factory bought or built? Chosen: built, as a job with no pay that people spend hours on, as the
    design note says.
  - Which piece does a card offer? In table order, or by a draw. Chosen: a draw among those on offer, and no draw
    when none is.
  - Does the `tests` shift reach the founder? Chosen: yes; traits do not touch the founder, but the factory does.
  - Does the bot read before or after people? Chosen: after people pick and work, before the test room, and only
    jobs that have waited two hours, so people who find more faults get the first chance.
- Inputs (`lights-out-holdouts` pull request 17, `main` `286353a`): 435 cases changed by script (roles out, factory
  members in; `helping` cases become `picking`); `chunk-19`, 92 new cases. Ticket T-010 written.
- SLICE 3 RUN (07:47 to 08:36 on 14 Dec). All nine chunks agreed on draft 7 at round 1, 562 cases, 0 disagreed and 0
  undecided, $12.00: `chunk-19-1` 92 $1.91, `chunk-13-5` 60 $1.23, `chunk-12-6` 69 $1.32, `chunk-11-5` 74 $1.27,
  `chunk-14-6` 61 $1.29, `chunk-15-5` 52 $1.15, `chunk-16-5` 53 $0.88, `chunk-17-5` 40 $1.22, `chunk-18-4` 61
  $1.73. `validate`: 562 scenarios, 39 criteria. `stubs`: ok, 32 criteria proved (`lights-out-holdouts` pull
  request 18, `main` `4919ed9`). The draft carried every clarification the night had taught, and no pass was lost.
- TENTH TICKET: `T-010-1` (no roles, lit days, the factory; rules, view and page) passed at the first round: 33 of
  33 criteria, 11 min 01 s, $1.68. Read before merging (`lights-out` pull request 17, `main` `e9233ad`): outside
  `src/`, the README and the page check. The day so far: $34.77 on the meter, all of it the game.
- ANDY PLAYED SLICE 3 (23:07 on 15 Dec): "it kinda works ok, whats possible to build is a bit simple and I don't see
  much affect from people moods or choosing speed and careful. Also dark factory to me is where the developers
  haven't had to touch anything". Offered the AI slice next (which would change what dark means) or the planned
  slice 4; he chose slice 4, "running it", and approved its plan and a rebuild of the game's images with the
  headless browser (two decision cards, 23:08).
- SLICE 4. Spec draft 8 merged (`lights-out-spec` pull request 9, `main` `396da05`). Choices, with both readings:
  - A shipped fault: a fixed bill at the day's end, as before, or something that happens. Chosen: each hour a
    shipped job has a small chance that a fault goes off and opens an incident, which costs every hour until a
    person mends it.
  - Who mends it? Whoever is idle, or whoever is first. Chosen: the first member of staff not on an incident, who
    drops their job: at first that is the founder. The rota makes it the last.
  - What does monitoring buy? Chosen: an incident is seen as it opens; without it nobody knows for six hours, and
    the view holds no sign of it.
  - What do the focus and the mood change? Chosen: `speed` adds 1 to everyone's speed, `care` adds 1 to what a
    reading finds, and someone with low morale does no work in odd hours; the view says each person's numbers.
  - "Dark" keeps its meaning until the AI slice, where it becomes "no developer touched the work", as Andy said.
- Inputs (`lights-out-holdouts` pull request 19, `main` `772220f`): 527 cases changed by script; `chunk-20`, 96 new
  cases. The case writer's eight questions were answered in the draft before any reader saw it.
- The dev image gains a headless browser from the browser trial (`lights-out` pull request 18, `main` `5563bb9`).
  Ticket T-011 written; it asks the worker to look at the page it builds.
- THE PASS ON DRAFT 8 (23:20 on 15 Dec to 00:35 on 16 Dec): the game's two images rebuilt with Andy's leave (dev
  `airlock-layer:0ff58fc84e537966f97c`, run `airlock-layer:33fa905e88015586cf6c`); the browser took a screenshot in
  the dev image. Nine chunks agreed at round 1 (`chunk-20-1`, `15-6`, `13-6`, `18-5`, `17-6`, `12-7`, `14-7`,
  `16-6`, `11-6`). `chunk-19-2` was handed back on one case of 92, `c19-017`: one reader gave the `shipped` news
  item `pay` 0 for a job with pay 300, while adding the 300 to cash. Two readings: the spec does not say when the
  pay is read, or a reader's slip. Ruled a slip, because 5.3 says "the job's `pay`" and the reader's own cash
  agreed; `chunk-19-3` then agreed with no change. Ten chunks, 658 cases, $18.00. `validate`: 658 scenarios, 43
  criteria. `stubs`: ok, 36 criteria proved (`lights-out-holdouts` pull request 20, `main` `e1e2fd9`).
- ELEVENTH TICKET: `T-011-1` (running it: servers, incidents, focus and mood) passed at the first round: 37 of 37
  criteria, 10 min 48 s, $1.77. Read before merging (`lights-out` pull request 19, `main` `42be599`, check green):
  outside `src/`, the README, one style in the page, and two things worth a note.
  - `images/dev.Dockerfile`: the worker took `style="color:red"` out of the browser's build test, because the
    spelling check refused it and `main` had been red since pull request 18. That was my mistake, and the ticket
    said not to change `images/`; the change is harmless and was kept. The dev image is now stale by one line.
  - `scripts/check-page.mjs` no longer refuses the word "fault" on the page, because the page now says how many
    faults each person finds. Accepted: the hidden tests still hold that the view shows no job's faults.
  - The worker says it played 70 hours in the headless browser and mended one run-together line it saw there.
- Slice 4 cost $19.77. Airlock findings to add: 21, the meter on the Mac says its code changed since it started on
  13 Dec and wants a reinstall; 22, `airlock check` notes that four lines of `ACS.md` quote a case's input word
  for word; 23, one large push of answers kept dropping, and went up as one commit a chunk.
- STOPPED for Andy to play slice 4.
- ANDY PLAYED SLICE 4 (06:41 on 16 Dec): a junior and a senior are enough, no outage seen, the queue never builds;
  "how do we measure the sucess of whats being shipped? or is it maybe the seed?". He chose a slice on balance and a
  score before the AI slice, and asked for the bot to run on his Mac.
- THE BALANCE BOT (`tools/balance.mjs`, the operator's, not a ticket): ten fixed styles of play over 300 seeds, run
  on the Mac inside the game's dev image with no network, so the host runs no worker's code. About a second a run.
  What it showed at 30 days: a junior and a senior lose 0.3 of 100 games and end with 14,650; hiring everyone loses
  28.7 and half the staff hours are idle; skipping the factory ends richer (19,020); shipping everything unread
  ends richest (24,850); never renting a server costs little. Work arrived at a fixed rate whatever the player did.
- A FLAW OF MINE in the spec since draft 1: the draw, (rng × 37 + 11) mod 1009, repeats after 72 draws, in 14 loops
  whose share of job-bringing draws runs from 18 to 38 in 100, and one value never moves. Found by the Mac session
  reading the formula; checked by me.
- SPEC DRAFT 9 (`lights-out-spec` pull request 10, `main` `eacc243`). Choices, with both readings:
  - The draw: keep the small modulus with a better multiplier (cases keep their range, the period is still 1,008),
    or a large prime. Chosen: rng × 1234567 mod 999999937, `rng` from 1 to 999999936, a new game's `rng` = seed + 1.
  - How is success measured? A scorecard of counts only, or a reputation that also drives demand. Andy chose the
    reputation (card, 06:50). Shipping a paid job adds 1; a fault going off takes 3, a complaint 5, a job turned
    away 1, an outage 5. The chance of a job each hour is 5 + reputation div 2, and its kind is the draw's last
    digit.
  - Should an unseen incident lower the reputation the player can see? It tells the player something is wrong.
    Chosen: yes, and the spec says it is the one tell; customers know before the company does.
  - The weekly scorecard is the page's, worked out from what it has seen; the engine holds only `reputation`.
- Cases (`lights-out-holdouts` pull request 21, `main` `b5d3527`): 623 inputs gain `reputation`; each step case's
  `rng` was picked again by script, from the agreed draft 8 answers, so that its draws fall where the old ones did
  (a go-off stays a go-off, the same job comes, the same applicant). `chunk-21`: 83 new cases by a case writer; its
  seven questions were answered in the draft, and 23 notes that hinted at a result were rewritten.
- Ticket T-012 written (pull request 60). Started on the Mac at 07:00: image rebuild, eleven chunks, the ticket.
- THE PASS ON DRAFT 9 (07:00 to 08:05 on 16 Dec): the dev image rebuilt (`airlock-layer:c841b5c16b180d9a810c`). All
  eleven chunks agreed at round 1: 741 cases, $18.32 (`chunk-21-1`, `20-2`, `15-7`, `13-7`, `19-4`, `18-6`, `17-7`,
  `12-8`, `14-8`, `16-7`, `11-7`). `validate`: 741 scenarios, 44 criteria. `stubs`: ok, 37 criteria proved
  (`lights-out-holdouts` pull request 22, `main` `fabda45`). The script that picked each case's `rng` again lost no
  chunk.
- TWELFTH TICKET: `T-012-1` (reputation, demand, the new draw, the five-day scorecard) passed at the first round: 38
  of 38 criteria, 10 min 15 s, $1.31. Read before merging (`lights-out` pull request 20, `main` `ed317f1`, check
  green): outside `src/`, the README, one style, and the page check, which now plays forty hours to reach the
  scorecard. The worker never saw a reputation change with its reason on screen: left for Andy's play.
- THE BOT ON DRAFT 9 (300 seeds, 30 days; the outputs are on the Mac under `.airlock/balance-2026-12-16/`): a junior
  and a senior, careful: none lost, 15,010, reputation 68. Hiring whenever the queue holds four: none lost, 22,240,
  reputation 100. Shipping unread: 23 of 100 lost. Never renting: reputation 0, and every game lost by day 60.
  Still wrong: skipping the factory ends richer (19,800), and a focus on speed while always waiting on review cards
  loses 36 of 100. Both are for the next slice.
- Slice 5 cost $19.63; the day so far $24.92. Airlock findings to add: 24, the dev image's browser now ends with
  exit 133 after saving its picture in 3 launches of 50, which failed the first image build; 25, `airlock check`
  notes that `ACS.md` quotes case inputs word for word (as 22), and a worker reads that file.
- STOPPED for Andy to play slice 5 (told 08:20).
- 17 Dec, 22:02: Andy played slice 5: "seems to play alright". Asked him by card to approve the AI slice: agents as
  staff, and a dark day meaning no person touched the work. He said yes at 22:14 and asked for it to be set from
  real software factories, from the engineering blogs of large companies.
- SLICE 6, drafts 10 and 11 (`lights-out-spec` pull requests 11, 12 and 13, `main` `27c5b79`). Draft 10: a staff
  kind `agent` that builds only and is not a person, an `agent` card, the pieces `ai_assistant` and `ai_agents`, a
  third focus `lights_out` under which idle people take no work, and `today.touched` in place of `today.moves`.
  Choices settled by the operator, with the other reading:
  - What is a dark day? No move by the player (as before), or no person doing any work. Chosen: no person touched
    any work and something shipped. It is Andy's own meaning (15 Dec).
  - May an agent read? Yes, as a cheap reader, or never. Chosen: never. Reading is by people or the reading bot,
    so the review column is where agents pile work up.
- DRAFT 11, from the reading (Stripe, OpenAI, Spotify, StrongDM, Google's DORA reports and two Google papers; links
  in the thread). Four changes:
  - `ai_agents` is offered only once `tests` and `build_server` are built. Every company that wrote about agents
    had the tests and the build first. Other reading: any order, and let the player find out. Not chosen: the
    player would only see more faults and not know why.
  - `ai_assistant` takes `ASSIST_SHIFT` 10 from a person's draw. DORA found speed up and stability down in both
    years. Other reading: a measured speed-up of about a fifth (Google's trial) in place of 1 more; not chosen,
    because whole-number speeds make a fifth impossible without a rule about odd and even hours.
  - An agent has `AGENT_BIG_SHIFT` 20 taken on a job larger than 16. Other reading: agents refuse larger jobs. Not
    chosen: under lights out the larger jobs would fill the queue for good.
  - `ai_agents` costs 40 a day to keep.
  Not taken into the game yet: the weekly tidy-up of agents' work that OpenAI describes, and Stripe's two rounds
  and then back to a person.
- Cases (`lights-out-holdouts` pull requests 23 and 24, `main` `be3bab9`): 701 inputs carried to the new `today`;
  `chunk-22` has 115 new inputs by two case writers, whose questions (13 and 5) were answered in the drafts.
  Ticket T-013 written (pull requests 65 and this one).
- 17 Dec, 22:25: the pass on draft 11 started on the Mac (twelve chunks, then T-013).
- 17 Dec, 22:28 to 23:20, Andy on the research. (1) Agents may review all the code, but people still judge intent
  and design ("taste"), so a team of juniors does badly. Proposed and accepted ("Sounds good"): a hidden drift that
  rises with each job shipped that nobody with taste looked at; seniors lower it; high drift means more faults and
  a falling reputation. That is slice 7. (2) More of a software factory's parts, such as compute for CI: "more test
  equal more compute". Proposed: rented runners, test work that grows with the tests built, test selection, a build
  cache, flaky tests. His answer: "Probably its own slice". That is slice 8. (3) A standing rule: "whatever we add
  to the game engine now it should be based on real life research or experiences people have had and discussed".
  It is now in the README's limits. Each new rule's log entry names its sources.
- Sources for draft 11's four rules: Stripe, "Minions" parts 1 and 2 (stripe.dev/blog); OpenAI, "Harness
  engineering" (openai.com/index/harness-engineering); Spotify, "Background coding agent, part 1" and "Coding is no
  longer the constraint" (engineering.atspotify.com); StrongDM's software factory as described by Simon Willison
  (simonwillison.net/2026/Feb/7/software-factory); Google's DORA reports for 2024 and 2025 (cloud.google.com/blog);
  Google's papers arXiv 2410.12944 and 2501.06972.
- THE PASS ON DRAFT 11 (17 Dec, 22:25 to 23:33): all twelve chunks agreed at round 1: 856 cases, $22.21
  (`chunk-22-1`, `21-2`, `20-3`, `15-8`, `13-8`, `19-5`, `18-7`, `17-8`, `12-9`, `14-9`, `16-8`, `11-8`).
  `validate`: 856 scenarios, 45 criteria. `stubs`: ok (`lights-out-holdouts` pull request 25, `main` `ff9e93b`).
- THIRTEENTH TICKET: `T-013-1` (agents, lights out) passed at the first round: 39 of 39 criteria, 8 min 58 s,
  $1.63. Read before merging (`lights-out` pull request 21, `main` `404e0f8`, check green): outside `src/` only
  the README and one line of the page check. Slice 6 cost $23.84, all of it on 17 Dec.
- THE BOT ON DRAFT 11 (19 styles; 500 games of 30 days, 300 of 90; outputs on the Mac under
  `.airlock/balance-2026-12-17/`). Over 90 days: a junior and a senior 78,220; with agents and people still
  reading 90,750, reputation 100; lights out once the reading bot and an agent are in: 29,410, reputation 72, 54
  dark days in a row, 32 incidents, 61 jobs turned away. Wrong: the first agent comes about day 30, because three
  pieces each wait on a random card every three days. A junior and a senior never lose.
- Airlock findings to add: 26, one push of 880 files failed with "remote end hung up" and git then said
  "Everything up-to-date"; a push for each chunk worked. 27, `airlock check` says the installed
  fix-agreement-spec skill is older than the one airlock ships. The meter still says it runs old code.
- 17 Dec, 23:35 to 23:53, Andy. After each slice: give the link to play, run a load of bots, and go straight on
  to the next slice without waiting for him. The game's daily limit is $100 ("see where we land"); the week's
  stays $300. "Seems a bit simple if all you need is a senior and a junior to win the game!" Then: could the
  pressure come from the product's users, "more users more feature requests and more defects and so on"? Answer
  given: yes, as the next slice (users), ahead of CI compute; this slice's toil is the first half of it.
- SLICE 7, draft 12 (`lights-out-spec` pull requests 14 and 15, `main` `6e4fa54`): taste and toil.
  - Drift: rises by 1 when a job ships that no senior or founder read, by 1 more for an agent's work; weighs
    `drift` div 4 on every fault draw, twice for an agent; a `tidy` card and a tidy-up only a senior or the founder
    does; pieces `house_rules` and `gardener`. Sources: OpenAI, "Harness engineering" (agents copy what is there,
    a fifth of the week spent tidying until cleanup agents did it, taste written into linters); Thoughtworks,
    "Code review is dead, long live code review" (people review intent and design; seniors frame it); The New
    Stack, "The code review taste problem" (a quarter of review comments are judgement, the rest can be written
    down as rules); arXiv 2510.10165 (after an assistant came, experienced developers reviewed 6.5% more and
    wrote 19% less); GitClear's 2026 report (duplicated blocks up 81%, refactoring moves down 70%).
    Choice, with the other reading: does the founder have taste? Yes, or seniors only. Chosen: yes, or a company
    of one would rot from the first job.
    Choice: under lights out, may a senior still tidy? No (dark means dark), or yes and the day is lit. Chosen:
    yes. It makes "nearly dark" the stable state, which is what Andy asked the goal to be.
  - Toil: last in each hour a chore may come, with a chance of `shipped` div 8, at most 50; `automation` halves
    it; anyone clears a chore, an agent too. Sources: Google's SRE book, chapter 5, "Eliminating toil" (toil
    "scales linearly as a service grows", fills all the time if left, a 50% limit, about a third measured);
    Stripe's developer survey with Harris Poll (42% of developers' time on maintenance and technical debt).
    Choice: a chore's draw could sit with the new job's draw in part 5. Chosen: last of the hour, so that no
    earlier draw of any existing case moves.
  - `FACTORY_HOURS` 24 to 8, from the bot's measurement. Section 3's list of piece names held seven: mended.
- Cases (`lights-out-holdouts` pull request 26, `main` `ca99d48`): 816 inputs gain `drift` 0 by script;
  `chunk-23` (taste, 80) and `chunk-24` (toil, 50) by two case writers, whose sixteen questions were answered in
  the draft. Ticket T-014 written; the bot gains tidy answers and counts drift and chores.
- THE PASS ON DRAFT 12 (18 Dec, 00:03 to about 01:10): twelve of fourteen chunks agreed at round 1 (866 cases);
  `chunk-15-9` (6 cases) and `chunk-13-9` (18) were handed back, $29.26 in all. One gap: is taking a job in
  `review` news? One reader gave a `took`, the other none; the games were equal. Settled by the operator: it is
  news. Every earlier agreed answer of both chunks, and the program, give the item, and the news table says "when
  someone takes a job". Other reading: only a job taken from the queue. Draft 12 now says so in two places
  (`lights-out-spec` pull request 16).
- The agreement lane now has `recheck` set, so that this edit, and later ones, read again only the cases they
  touch. It should have been set when airlock 0.4.0 came: every pass since then read every case of every chunk.

- THE SECOND PASS ON DRAFT 12 (18 Dec, 07:40 to about 08:50, after Andy's "Yes run the fourteen agreement chunks
  and T014"): all fourteen chunks agreed, $19.48, with `recheck` on. Two chunks were read whole (13, 15); in the
  rest the checker picked from 0 to 30 cases and the others were carried. `chunk-22-3` was handed back on
  c22-039 (one reader played an hour with an agent on a review job, against rule 17): ruled a reader's slip, run
  again once, `chunk-22-4` agreed. `validate`: 986 scenarios, 47 criteria; stubs ok.
- T-014-1 PASSED at the first round: 41 of 41 criteria, $1.99, 17 min 15 s. `lights-out` pull request 22 read
  (no change to the checks or the build) and merged, `main` `0f47554`, page run 50261403637. Answers and
  scenarios: `lights-out-holdouts` pull request 27, `main` `63b3900`. Slice 7 cost $50.73.
- The bot on slice 7 (300 games of 90 days): junior + senior, careful, loses 0.3% and ends on $66,920 (draft 11:
  $78,220); with agents and people reading $85,020; lights out when ready 20.3% lost and $7,500, and 94% lost
  when it never tidies. Taste bites the dark company, not the small team. Never renting a server loses every game.
- Airlock findings, for Andy (not mended here): (28) the Mac's permission check let a first batch of runs go and
  then stopped identical later ones until Andy typed a line himself; (29) recheck carried c20-021, a case the
  edit names (its answer was right); (30) the checker's list for the same edit differs from run to run (18, then
  6 cases of chunk-22); (31) c22-039, which two readers had just disagreed on, was carried on the next run, so
  the chunk agreed without the disagreement being read again; (32) about 7 of the ticket's 17 minutes were the
  worker waiting on a reminder it set itself; (33) `airlock check` notes that ACS.md quotes a case input in four
  lines; (34) large pushes from the Mac sometimes fail, one commit at a time works.
- Andy, 18 Dec: 07:58 "Today you may push to the lights-out repos and run lights-out agreement and ticket runs
  for the users, AI levels and CI compute slices, within $100." 08:24 people should work 9 to 17:00 and go home,
  the factory runs on overnight and reviews pile up (a nights slice). 09:13 "A senior and junior team shouldn't
  be able to keep up if the product is popular with users though? Should need to cope with hiring to build a
  factory and keep user base happy". Order of slices: 8 users, 9 nights, 10 levels of AI use per desk, 11 CI
  compute.
- SLICE 8, USERS: spec DRAFT 13 (`lights-out-spec` pull requests 17 and 18, `main` `d0ab958`). The rules and
  what each rests on:
  - `users` rises by 20 when a paid job ships, and at the end of a day by (`users` × `reputation`) div 2500,
    and falls by `users` div 50: level at a reputation of 50. Sources: SaaStr, "What percent of my revenue
    should come from referrals and word of mouth?" (20 to 50% of new customers come from existing ones; HubSpot
    33%, Toast 20%, Bill.com about 50%); Lenny's Newsletter, "Monthly churn benchmarks" (3 to 5% a month is
    good for small-business software).
  - Users leave after an outage (a tenth), a complaint (a fiftieth), a job turned away (a fiftieth) and for
    each chore left waiting at the end of a day (a hundredth). Sources: Xurrent and Dynata's survey of 1,000 US
    adults (29% leave after two or fewer outages); Zendesk's benchmark figures (over half switch after one bad
    experience, 73% after several); Intercom, "The right way to respond to feature requests" (not every request
    can be built, and saying no has a cost).
  - The users decide the chance of a job (5 + `users` div 20, at most 80), the go-off chance (8 + `users` div
    250, at most 30), the chance of a chore (`users` div 100, at most 50) and the load (1000 users a server).
    Sources: Hyrum's Law ("with a sufficient number of users ... all observable behaviors of your system will be
    depended on by somebody"); Ko and Chilana on Mozilla's bug reports (more reporters, more reports, most of
    them noise to triage); Google's SRE book, chapter 5 (toil grows in line with the service); Helpshift's
    definition of contact rate (support contacts as a share of active users).
  - The users pay `users` div 2 a day, and a job pays half what it did. Choice, with the other reading: keep the
    job's pay and add a small payment from users. On the operator's private simulator that left a junior and a
    senior comfortable at any size (about $125,000 in 90 days), which is what Andy says is wrong. Chosen: the
    company lives by its users. On the simulator the small team then stays near 1,500 users and a fifth of the
    cash of a company that hires, and the company with agents sits between.
  - Choice: should falling behind end the game for a small team? Chosen: no. It turns work away, loses users
    and stays small; it does not go under while it is careful. To be judged by the bot and by Andy.
- Cases (`lights-out-holdouts` pull request 28, `main` `315afce`): 946 inputs gain `users` by script. The script
  tries `reputation` × 10 first (the same chance of a job as before), then values from `shipped`, and keeps the
  first under which the operator's private simulator gives the same news as draft 12 did: 706 cases keep their
  news, 7 do not, 233 are not hours played. `chunk-25` (80 inputs, a case writer) covers the users. The case
  writer's four real questions were settled in the draft (the limit is applied to the whole sum; word of mouth
  works on the users the waiting chores left; the reputation after the outage; a draw equal to a chance brings
  nothing). Ticket T-015 written; the bot counts users and what they paid, and gains "juniors only, careful".
- SLICE 8 RESULT (18 Dec): T-015 passed after airlock issue #53 (the harness left a thread per scenario and the
  sandbox ran out of open files near 1,024; fix airlock PR 54, tested on the Mac with 1,100 scenarios and the
  ticket's 1,066, merged by Andy). T-015-1: 42 of 42, $1.66; `lights-out` pull request 23 merged, page run
  50310270531. Bots (300 x 90): junior + senior $64,940, 1,447 users, 0% lost, turns away about 185 jobs;
  hiring at a queue of four $413,481, 24,951 users; junior + senior + agents with people reading $169,598; lights
  out $11,417 at reputation 3; junior + senior shipping unread $153,165, more than reading. Andy (15:15, card):
  "Tune users first". Andy 15:25: "I am happy to extend the budget both for the day by $50 and weekly by $200"
  (today $150, the week $500).
- DRAFT 14 (`lights-out-spec` pull request 19): (1) agents have places of their own, `AGENT_LIMIT` 8 beside
  `STAFF_LIMIT` 8 people (rule 19). Source: Stripe, "Minions" (many agents run side by side; the limit on them is
  machines, not desks). Other reading: keep one shared limit and raise it; chosen: two limits, so the factory is
  how a company grows past eight people. (2) Users leave when a fault goes off, `users` div 50. Source: Xurrent
  and Dynata's outage survey (29% leave after two or fewer). Before, users left only on a complaint, so shipping
  unread paid. (3) At the end of a day each customer's paid job waiting in the queue 8 hours or more takes
  `users` div 100. Source: Zendesk's benchmark figures (over half switch after one bad experience). Other reading:
  count turned-away jobs harder; chosen: the wait, which a small team cannot hide by turning work away.
  Operator's simulator (90 days): junior + senior about $56,000 and 1,000 users; reading with agents about
  $193,000, as much as hiring; shipping unread now below reading; lights out about $29,000, left for nights.
  `chunk-26`: 50 inputs by a case writer. Ticket T-016.
- DRAFT 14 RESULT (18 Dec): all 16 chunks agreed with recheck ($25.67; 1,116 scenarios, 48 criteria). T-016-1 was
  handed back 41 of 42 ($1.29, draft pull request 24, now closed): `c22-084`, a `render` case, still held draft
  13's answer (the view's `add` refused for `TOO_MANY_STAFF`), but under draft 14 agents have their own places and
  the answer is `NO_CASH`. Recheck had carried it. Settled: re-read `chunk-22` in full (`chunk-22-8`, $2.37; only
  `c22-084` changed; `lights-out-holdouts` `main` `4c1b07a`). Andy, 17:49: "Yes run that ticket again on the Mac".
  T-016-2 passed first round, 42 of 42 ($1.14, 11 min 30 s); `lights-out` pull request 25 merged (`main`
  `2070c82`, page run 50355990716). The worker also seeded every fourth invariant game with 3,000 users so that
  outages still happen (read and accepted), and noted that `SCREEN.md` still says "Draft 12" at the top (mend in
  the next draft). Spend 18 Dec: $114.99.
- Bots on draft 14 (300 games x 90 days; the bot now gives agents their own eight places, as the rule does):
  junior + senior careful 0.3% lost, $62,009, 1,219 users, turns away 133 jobs; hiring at a queue of four 7% lost,
  $373,398, 22,465 users; junior + senior + agents with people reading 0.3% lost, $277,652; lights out $38,467,
  reputation 60; junior + senior shipping unread $136,812, still twice careful play. Next: nights (lights out
  should pay when agents work while people are away), and shipping unread needs a harder cost.
- Airlock findings, for Andy (not mended here): (35) recheck carried a case that a spec edit changed only through
  the view's `refused` (`c22-084`), and so did the Mac's own look at carried answers; (36) on issue #52 the Mac
  noted that a count of open files cannot see the harness leak (a count of threads can), and that a program the
  harness cannot start counts as a fail, not an error.
- DRAFT 15, NIGHTS (18 Dec evening; written in the cloud, nothing run). Andy, 18 Dec 08:24 (look thread): people
  work 9 to 17:00 and go home; "if the factory is built then jobs would continue overnight, but reviews would
  pile up". Rules (section 5.12): at the end of each day, first of all, `NIGHT_HOURS` 16 night hours with the clock
  stopped; only agents build and the reading bot and test room work; no person works, no job or chore arrives.
  Then one go-off draw for each shipped job (the users use the product at night). Then, with `rota` built, the one
  on call is woken for each seen incident, mends it, loses `ONCALL_GLOOM` 10 of morale and lights the day. Without
  `rota` an incident waits for the morning and costs every hour of the night. Sources: OpenAI, "Harness
  engineering" (https://openai.com/index/harness-engineering/: agents work long runs unattended); Stripe,
  "Minions" (agents run unattended, people review in the morning); Google, SRE book, "Being On-Call"
  (https://sre.google/sre-book/being-on-call/: out-of-hours pages are a cost to people, so they are limited).
  Choices, with the other readings: (1) the night as one step at the end of the day, not a 24-hour clock; the
  other reading (24 hours a day, 16 of them dark) would change every hour-based number and every case; chosen
  the step, so only last-hour cases change. (2) Jobs tested in the night wait in review for the morning (the
  bot reads only jobs that waited `BOT_WAIT` hours, and the clock stands still): the morning pile Andy described.
  (3) One go-off draw for the whole night, not sixteen: other reading would triple faults going off.
  (4) The one on call takes every call of the night.
- Also in draft 15: the focus `speed` no longer adds 1 to everyone's speed; it only changes what people pick
  first. Draft 14's bots: a pair under `speed` made $137,089 against $62,009 careful. On the operator's simulator
  the +1 speed was the whole of that gap (it doubles a junior and the founder); without it, speed makes less than
  care and loses more games. Source: Kuutila and others, "Time pressure in software engineering: a systematic
  review" (Information and Software Technology, 2020, https://arxiv.org/abs/1901.05771): pressure trades quality
  and well-being for little speed. The other reading (keep +1 and add a daily morale cost) did not bite: the bots
  pay bonuses.
- Operator's simulator, 90 days, 30 games, draft 15: junior + senior careful $55,048; speed $48,272 (23% lost);
  hire when busy $197,518 (26% lost); junior + senior + agents reading $301,697; lights out $151,227 (0% lost,
  was $29,426): lights out now pays, but still below agents with people reading. `chunk-27`: 60 inputs by a case
  writer; two of its questions settled in the draft (the one on call takes every call; a piece finished in the
  night works at once). Ticket T-017. Every last-hour case changes (a `night` item), so the pass needs a whole
  re-read, not recheck: about $35.
- DRAFT 15 RESULT (18-19 Dec night, Andy 19:38: "after 11pm you can start the lights-out agreement and ticket
  runs and push to the lights-out repos"): all 17 chunks agreed round 1, re-read whole ($38.14; holdouts PR 33,
  1,176 scenarios, 49 criteria). Run on airlock bb1876e, kept there on purpose though PRs 56 and 57 merged
  mid-evening. T-017-1 passed 43 of 43 ($1.18); `lights-out` pull request 26 merged (`main` `7bbc8e8`, page run
  50422707344). The worker's unclear points: how long the page shows the night (it holds it three pauses); and a
  night cost that takes cash below 0 (it ends the game, as part 8 would). Then the Mac moved to airlock `main`
  `7ed5571` with Andy's OK ("yes you have my ok for the image rebuild"); base and lane images rebuilt. Manifest:
  AC-11 and AC-27 `retired`, AC-24 and AC-25 `by_person` (holdouts PR 34). AC-19 and AC-20 have no hidden tests,
  so ticket runs are refused until they do.
- Bots on draft 15 (300 x 90): lights out with agents $157,399, 0% lost (was $38,467); agents with people
  reading $316,166; speed $58,690 (18% lost, was $137,089); shipping unread $45,936 (34% lost). Still wrong:
  never tidying under lights out gives 68 dark days at reputation 1 and $97,250 (neglect pays); the one on call is
  almost never woken (0.1 a game).

## 19 December: draft 16, AI at the desk (slice 10)

- Andy (18 Dec 07:52): people's desks should start from "how people use AI for software development ... the levels
  of use". Draft 16 gives each person a `level` 0 to 3 in place of the company-wide `ai_assistant` effect.
  Sources: Dan Shapiro, "The five levels: from spicy autocomplete to the software factory"
  (https://www.danshapiro.com/blog/2026/01/the-five-levels-from-spicy-autocomplete-to-the-software-factory/,
  summarised at https://simonwillison.net/2026/Jan/28/the-five-levels/): autocomplete, intern, junior pair,
  developer as full-time reviewer, engineering team writing specs for agents, dark factory. Steve Yegge's eight
  levels (Pragmatic Engineer newsletter): from no AI to many agents, with spec drift and review collapse at the
  top. METR's 2025 trial (https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/): experienced
  open-source developers were 19% slower with AI while believing they were 20% faster.
- Choices, with the other reading of each:
  (1) Four levels, not six: 0 none, 1 assistant as they type, 2 pairing with an agent, 3 writing down what is
  wanted and letting agents build (Shapiro's 4 to 5 are the company's agents and lights out, already in the game).
  (2) Level 1 adds speed for a junior only: a senior or the founder is no faster and still makes more mistakes
  (METR). Other reading: everyone faster at level 1; rejected, it makes the first step free.
  (3) A senior or the founder at level 3 is a lead: agents' draws get `LEAD_SHIFT` 10 while one is on staff
  (Shapiro's "engineering team": humans write specs, agents build). A level-3 junior is faster but makes more
  mistakes (shift 20) and is no lead: taste stays the seniors'. Other reading: lead per agent; rejected, harder
  to follow.
  (4) Levels come by a `train` card dealt each day while `ai_assistant` is built, naming people in turn
  ((day) mod n of those below 3), no draw. Other reading: the player picks whom; rejected, cards have no
  free-text choice. Cost `TRAIN_COST` 300.
  (5) Existing cases: people get level 2 where `ai_assistant` is built (exactly draft 15's +1 speed and shift
  10), else 0. Every answer changes (a new member), so the pass re-reads whole.
- Operator's simulator, 90 days, 60 games: training when cash is at least 1,500: junior + senior careful $86,468
  (10% lost; untrained $12,485); agents with people reading $324,810; lights out $195,925 (10% lost), and $122,353
  with `LEAD_SHIFT` 0: the lead is what makes lights out pay. Untrained companies pay `ai_assistant`'s upkeep for
  nothing, so styles that skip training lose more than on draft 15.
- `chunk-29`: 65 inputs by a case writer. Its three questions settled in the draft: a lead counts whatever they
  are doing; a lead fired by a move has gone, one made by a move counts at once; after a `train` card is removed
  a new one can be dealt the same day end. Ticket T-018; its gate adds AC-19, AC-20 and AC-50.
- DRAFT 16 RESULT (19-20 Dec; Andy 19 Dec 08:27 run line, then 20 Dec 00:03 "Today you may run lights out
  agreement and ticket runs and push to the repo", job capped at $20): all 19 chunks agreed round 1, every case
  read, no real disagreement (holdouts PR 38). chunk-19 handed back once because a reader lost the network
  (EAI_AGAIN); rerun. Three runs died when the desktop app's Remote Control idle sweep stopped the Mac session
  after 60 minutes without a new turn (remote-control.log 10:10, 17:23, 18:54); long Mac work now runs as a
  detached job with a keep-alive check every 35 minutes. T-018-1 passed 46 of 46 (AC-19 and AC-20 judged for the
  first time), $1.76; `lights-out` pull request 27 merged (`main` `c8279ee`, page run 50562367110). Worker's
  unclear point: a train card naming someone already at the top level (not well formed by rule 20).
- Bots on draft 16 (300 x 90), draft 15 in brackets: junior + senior careful 91,653 (58,030) but 11.7 lost (0);
  agents with people reading 341,221 (315,287), 9.3 lost (0.3); lights out with agents 216,449 (157,785), 9.7
  lost (0); never train 8,787, 22.3 lost; seniors only collapsed to 74.7 lost (37.3); no factory unchanged
  (34,697, none lost). Richer but riskier wherever the factory is built. Likely cause, not yet tested:
  `ai_assistant` keeps its upkeep of 50 a day but does nothing until people are trained, and the bot trains only
  with 1,500 in hand. Neglect no longer pays: lights out without tidying 130,938 against 216,449 with it.

## 20 December: draft 17, cheaper AI assistant and training

- Andy (20 Dec 08:26, "Sounds like a good plan") to: find why draft 16's careful companies go bust, then tune.
  Operator's simulator, 200 games: the careful games lost go bust on days 13 to 27, having built nearly every piece
  (upkeep about 340 a day against about 225 from users) with people still at level 0 or 1. Draft 15's
  `ai_assistant` gave everyone speed at once; draft 16 makes that wait for training, and level 1 gives a senior or
  the founder nothing (METR: experienced developers slower at first). The dip is meant; its depth is not.
- Choice: `ai_assistant` upkeep 50 -> 20 and `TRAIN_COST` 300 -> 150. Simulator, 150 games x 90 days: careful
  junior + senior 10% lost $91k -> 4% $95k; agents with people reading 10% $338k -> 2% $349k; lights out with
  agents 12% $209k -> 4% $220k; seniors only 61% -> 46%. Other readings tried: upkeep 20 alone (8%, 6%, 8%);
  training 150 alone (7%, 5%, 6%). Grounding: an AI coding seat is priced per user per month (GitHub Copilot
  Business, https://github.com/features/copilot/plans), small against a developer's wage, so 50 a day against a
  junior's 120 was too dear. A numbers-only draft: old inputs stay valid; `chunk-30` adds four inputs at the new
  training price's edges. Ticket T-019; the bot's `TRAIN_COST` follows.
- DRAFT 17 RESULT (20 Dec; Andy 08:37 standing OK "You have permission to run light out agreement and tickets runs
  push to repo when needed within daily budget"): pooled recheck, all 20 chunks agreed round 1, 201 of 1,292 old
  cases re-read plus `chunk-30` (holdouts PR 40), $15.99. T-019-1 passed 46 of 46, $0.22; `lights-out` pull request
  28 merged (`main` `b125f1d`, page run 50612679558). Bots (300 x 90), draft 16 in brackets: careful junior + senior
  97,191, 4 lost (11.7); agents with people reading 355,508, 3 lost (9.3); lights out with agents 222,841, 3.3 lost
  (9.7); never train 11,369, 12.3 lost; seniors only 62.7 lost (74.7); speed 33 lost; shipping unread 59 lost.
  Andy: "Looks about right, wouldn't want it to be too easy".

## 20 December: draft 18, running the tests (slice 11), and the sources on the page

- Andy (20 Dec 23:06): "Can we look at CI compute and then loose ends overnight". 23:09: link the research from the
  game, to show what he has been reading. Taken as: a "Why it works like this" panel on the page with every source
  as a link, each piece and card linking to its own; the sources live in the spec (`SCREEN.md`, part C) so the
  worker copies them; the page still fetches nothing. Rules of drafts 5 to 10 that rest on no reading are listed
  there as first guesses, rather than given sources after the fact.
- The rules and what each rests on (draft 18, section 5.14):
  - The suite weighs `shipped` div 50, at most 20; each job the test room takes costs 30 x the weight to run, by
    day and by night. Sources: Stripe, "Selective test execution at Stripe"
    (https://stripe.dev/blog/selective-test-execution-at-stripe-fast-ci-for-a-50m-line-ruby-monorepo: about 1.2
    million tests, running them all would take months of machine time); Uber, "Slashing CI costs at Uber"
    (https://www.uber.com/blog/slashing-ci-costs-at-uber/: CI resource use down 53%).
  - `test_selection` (a quarter of the cost). Sources: Meta, "Predictive test selection"
    (https://engineering.fb.com/2018/11/21/developer-tools/predictive-test-selection/: a third of the dependent
    tests run, over 99.9% of regressions still caught, test infrastructure twice as efficient); Stripe (about 5%
    of tests run on average); Shopify, "Spark joy by running fewer tests"
    (https://shopify.engineering/spark-joy-by-running-fewer-tests).
  - `build_cache` (half the cost). Source: Uber, "How we halved Go monorepo CI build time"
    (https://www.uber.com/blog/how-we-halved-go-monorepo-ci-build-time/).
  - Flaky runs: chance 2 x the weight, at most 40; a flaky run is paid twice and lets a real fault through.
    Sources: Google Testing Blog, "Flaky tests at Google and how we mitigate them"
    (https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html: 1.5% of runs flaky, 16% of tests
    with some flakiness, 84% of pass-to-fail changes involved a flaky test, so people rerun and stop believing
    failures); "Where do our flaky tests come from?"
    (https://testing.googleblog.com/2017/04/where-do-our-flaky-tests-come-from.html). `quarantine` stops it.
- Choices, with the other reading of each:
  (1) A flaky run lets a fault through. Other reading: the job stays in test an hour. Tried first on the
  simulator: `quarantine` then made no difference (lights out $204k with it, $203k without). With the fault let
  through it is worth about $28k to a lights-out company.
  (2) The cost is taken at once, not in the day's bills. Other reading: a daily runner bill. Chosen: each run is
  news, so the player sees it grow.
  (3) The view lists the three pieces only once the suite weighs something (or one is offered, building or
  built). Other reading: always fifteen. Chosen so that old cases' views stay as they were and only cases with
  `shipped` of 50 or more change: about nine of 1,292 old inputs.
- Operator's simulator, 60 games x 90 days, draft 17 in brackets: careful junior + senior $88,031, 5% lost
  ($91,998, 3%), CI spend $3,987; agents with people reading $344,211, 0% ($347,239), CI $8,032; lights out
  $206,744, 1% ($219,306), CI $9,573. Never building the three test pieces: $62,581, $270,138, $95,108, with CI
  spend $33k, $72k and $97k. Without `quarantine` alone, lights out $178,184.
- Cases: `chunk-31`, 50 inputs written by the operator with draws aimed by the simulator (inputs only); topic
  `ci` for AC-51. AC-52 (the sources panel) is judged by Andy. Ticket T-020; the bot reports what the tests cost
  and gains three styles that never build the test pieces.

## 21 December: draft 19, loose ends (a rotting codebase, nights without a rollback)

- Andy (20 Dec 23:06): "CI compute and then loose ends overnight". The two loose ends from the bots of drafts 15
  to 17: the one on call was almost never woken (0.1 a game), and companies with nobody of taste (juniors, or the
  founder alone, with agents under lights out) made more than a careful junior + senior at a poor reputation.
- On call: `way_back` rolled back every incident the moment `monitoring` saw it, night too, so there was never
  anyone to wake. Rule: nothing is rolled back in the night; deciding to roll back is the first thing the one on
  call does, not something that happens with nobody there. Sources: Google Cloud, "Reliable releases and
  rollbacks (CRE life lessons)"
  (https://cloud.google.com/blog/products/gcp/reliable-releases-and-rollbacks-cre-life-lessons/); Jennifer Mace,
  "Generic mitigations" (https://www.oreilly.com/content/generic-mitigations/: rolling back is the on-call's first
  generic mitigation); Google SRE book, "Being on-call". Other reading: in the morning `way_back` rolls back what
  the night left. Not chosen: more text for little play; people mend it as any seen incident.
  Simulator: people woken per game, careful junior + senior 0 -> 0.8; lights out 0 -> 2.9; juniors + agents 6.7.
- Rot: while `drift` is at least `ROT_AT` (24), building customers' work goes at half pace (odd hours, and even
  night hours). Source: Tornhill and Borg, "Code Red: the business impact of code quality"
  (https://arxiv.org/abs/2203.04374: 39 codebases; work in low-quality code took on average 124% longer and had 15
  times more defects). Other reading: rot doubles chores. Not chosen: agents clear chores, so it hardly bit.
- Simulator, 40 games x 90 days, both rules (draft 18 in brackets): careful junior + senior $91,295 (91,475);
  agents with people reading $342,424 (341,608); lights out $225,122 (209,983); juniors + agents, lights out
  $116,120 (137,552) at reputation 83; founder alone + agents $73,874 (87,867), 12% lost. Only companies with no
  taste are touched. Still open, not a rule: one senior + agents loses 17% by over-building the factory early
  (upkeep about 350 a day by day 20); a bot choice, left for the player to learn.
- Cases: `chunk-32`, 26 inputs (operator, draws aimed by the simulator); topic `rotting` for AC-53; AC-41's
  wording now says "by day". Ticket T-021.

## 21 December: draft 20, every rule with a source (pay, hiring, notice)

- Andy (21 Dec 07:04): "anything without research or a source we need to do that retrospectively". SCREEN's
  part C had a row C9 "First guesses": pay, hiring, letting people go, morale, traits, incidents, servers,
  tests, reputation. Each was looked up; most held, four numbers did not.
- Changed, with sources:
  (1) Senior wage 300 -> 210, junior stays 120: ITJobsWatch UK medians, junior developer £43,250, senior
  £74,999, a ratio of 1.73 (https://www.itjobswatch.co.uk/jobs/uk/junior%20developer.do and
  .../senior%20developer.do). The old ratio was 2.5. Other reading: keep 300 for "seniors cost more than pay"
  (recruiting, retention). Not chosen: hiring cost is its own number below.
  (2) `HIRE_FEE` 300 -> 1200: SHRM puts the average cost per hire near $4,700
  (https://www.shrm.org/topics-tools/news/talent-acquisition/real-costs-recruitment), about 20 junior days; 300
  was about 8 times too cheap. 1200 is half of that (5 junior days at the game's wage scale x 2), listed as
  kinder than life. Other readings: the full ~2,500 (simulator: 60% of games lost, juniors almost never hired);
  keep 300 and call it a simplification. Card put to Andy; built on his recommended option meanwhile.
  (3) `SEVERANCE_DAYS` 2 -> 5: GOV.UK, one week's statutory notice for one month to two years of service
  (https://www.gov.uk/dismissal/notice-periods-payments); a working week is 5 days.
  (4) `START_CASH` 3000 -> 4500: not research, a game choice so a careful founder can still afford the first
  hire at the dearer fee. Listed in C15.
- Kept, with sources now in SCREEN part C (C9 to C14): rent (CoworkingCafe UK dedicated desk £248 a month);
  morale and leaving after a layoff (Graziotin et al. on unhappy developers, arXiv 1701.05789 and 1707.00432;
  Leadership IQ, 74% of survivors less productive; Trevor and Nyberg, 56% more likely to quit); traits (SEI
  "Programmer Moneyball"); incidents, monitoring, rollbacks, postmortems, on call (SRE book ch 6, 15; Google CRE;
  PagerDuty; ITIC 2024; New Relic 2024; The Fast Mode on brownouts); servers (SaaStr, hosting 5-10% of revenue,
  the game runs about 6%; SRE ch 21, 22); tests and the build server (Nagappan et al., TDD at Microsoft; Hilton
  et al. on CI; McIntosh et al. MSR 2014 on review coverage); the reading bot (Google, ML resolves about 52% of
  review comments); reputation (Xurrent; Zendesk).
- New row C15 "Where the game is kinder than life": seniors twice a junior's speed; full speed from the day of
  hire (Google's onboarding research says months); `HIRE_FEE` half the average; start cash a game choice.
  AC-52 names it.
- Simulator, 40 games x 90 days, all four changes: careful junior + senior $100,669, 0% lost; hire-everyone 47%
  lost; agents with people reading $353k; lights out $231k; seniors only 12% lost; one senior + agents 0%;
  never reading 25%; speed over care 32%. Senior 210 with start 3000: careful J+S 15% lost, hence (4).
- Cases: `chunk-33`, 10 inputs (operator): hiring at cash 1199, 1200, 1201, views at 1199 and 1200, firing a
  senior and a junior, last-hour pay with seniors. Topics hire, fire, view, pay. Old inputs keep their answers
  except where they hire, fire or pay a senior; the pooled recheck finds those. Ticket T-022; the bot report gains
  a "people woken on call" line.

## 21 December: draft 21, a senior's wage from big-tech total pay

- Andy (21 Dec 10:18), on draft 20's senior wage of 210: "Why are senior wages lower? What research found that!!!????" Draft 20 had taken
  the ratio of UK salary medians (ITJobsWatch: junior £43,250, senior £74,999, 1.73), which leaves out bonus and
  shares. Offered: keep 210, or take total pay at large technology companies. Levels.fyi, "Big tech software
  engineer levels compared" (https://www.levels.fyi/blog/big-tech-engineering-levels-compared.html), US medians
  of total pay: Google L3 $200,000 and L5 $414,000 (2.07); Meta E3 $186,300 and E5 $460,000 (2.47); Amazon SDE I
  $182,000 and SDE III $388,000 (2.13). Andy (10:20): "Let's go with big tech".
- Chosen: 260 a day (120 x 2.2, the mean of the three ratios, rounded to ten). Other reading: 300 (the top of
  the range, as draft 19). Not chosen: Meta alone sets it.
- Simulator, 40 games x 90 days, hire 1200, start 4500, notice 5 days; senior 210 / 260 / 300: careful junior +
  senior $100,669 0% / $95,890 0% / $85,262 7% lost; seniors only 12% / 45% / 50%; hire everyone 47% / 57% / 70%;
  agents with people reading $353k / $347k / $330k (5% lost at 300); one senior + agents 0 / 0 / 5%. At 260
  careful play stays safe and a company of seniors is no longer the easy road.
- Cases: no new chunk. Old cases that pay a senior change answer; the pooled recheck finds them. Ticket T-023.

## 22 December: draft 22, running the AI (tokens, a rival, a research desk)

- Andy (21 Dec 23:20): "i think the token budget is an intersting one and would make the game a fair bit harder,
  and easier to go broke! or dialing in between going fast and spending lots on token but then going bust, or not
  spending enough and loosing out to competitors for users", and a board from a research agent with user feedback or
  competitor news. Sources to be from the last 6 to 9 months. The research is in the project's files
  (`lights-out-research/running-the-ai.md`); its links are rows C16 to C19 of SCREEN part C. Andy's two choices on
  cards: the rival "start at what the evidence allows"; the difficulty "as the evidence suggests".
- Rules, and what each rests on (both readings where there was a choice):
  (1) **Metered tokens in place of the agent's wage of 60.** Jellyfish: spend a person up about 25% a month, March
  to August 2026. So the price of an hour rises by a quarter of its start every 30 days (not compounding: a
  game of 90 days would otherwise double it). Large 5 an hour (120 for a full day), small 1: the five-to-one list
  price gap (Unblocked). Other reading: 2.5 an hour keeps today's cost; not chosen, it squeezes nobody.
  (2) **Budget, and a runaway without one.** Uber spent a year's budget in four months and capped people; The
  Pragmatic Engineer reports weeks at ten times the usual bill. 3 days in 100 and ten days' burn are guesses, and
  C15 says so.
  (3) **Flat out**: four times the tokens, no faster, never idle. Jellyfish: about twice the changes for about ten
  times the tokens. Other reading: speed 2 for ten times the cost; not chosen, it made flat out the only good way to
  play. In its place an idle agent builds ideas of its own, which bring users and no pay.
  (4) **Small model**: takes 20 off the draw above size 8 (arXiv 2610.13668: a cheap reviewer finds 43% where the best
  finds 72%).
  (5) **The rival**: behind by 5 or more, users drift away a third faster (`CHURN_DIV` 50 to 37). Revenue kept fell
  from 88% to 84% (Aleph and Benchmarkit); G2 and Stripe measure only what people say. The whole third is the top of
  what that allows. Other reading: twice as fast; Andy chose the evidence.
  (6) **The research desk**: wrong 1 time in 4 (arXiv 2605.06635: the best agent's sources back it 77% of the time);
  about half of finds are worth doing (Brex, 33 of 71); cheap to run.
- Settled by the operator: the rival's day comes after the desk's post, so that what the desk calls true is the same
  as what the day's users felt. Other reading: before it; then a level company was nearly always told it was behind.
  `behind` is never shown, in the view or in the news. A budget of 0 stops the agents; no budget is `null`.
  `WISH_DIV` 100, not 50: at 50, acting on every wish was worth 2,800 users.
- Simulator, 80 games x 90 days, junior + senior + agents with people reading (lost of 100, middle cash, middle users):
  tight budget of 200 a day 2, $186k, 4,837; large steady 2, $323k, 18,187; no budget 3, $316k, 18,194; small flat out
  2, $328k, 18,891; large flat out from day 1 25, $219k, 20,947, and 36 with no budget; large flat out once $20k is
  banked 2, $237k, 21,537. Lights out: tight 85, large steady 6 ($191k), small flat out 5 ($68k, reputation 24),
  large flat out from day 1 100. No agents, careful: 5, $88k, 1,537.
- Four lines of the specification that quoted a case's input word for word (`airlock check`) are reworded: two in
  SPEC, one in SCREEN, one in AC-33.
- Cases: `chunk-34`, 99 inputs (operator, draws aimed by the simulator). A script gave every old game `tokens` (budget
  100000, so no old case makes the runaway draw) and `behind` 0. The answer schema changed, so every chunk is
  read again. Ticket T-024; the bot report gains eleven styles and three lines on tokens, posts and the rival.
- Result: all 24 chunks agreed in the first round (1,481 cases, $18.58), T-024 passed all 52 criteria on its first
  attempt ($3.33), lights-out PR 35 merged (main 73ee792). $21.91 in all.
- Bots, every style, 300 games x 90 days on that main (lost of 100, middle cash, middle users). With agents and people
  reading: large steady 3.7, $325k, 18,183; small flat out 3.7, $326k, 18,320; tight budget of 200 a day 3.3, $193k,
  5,173; no budget 4, $320k; large flat out from day 1 27.3, $219k, 21,145, and 37.3 with no budget; large flat out once
  $20k is banked 3.7, $235k, 21,628; act on every post 3.7, $347k, 19,746; ignore every post 4, $320k, 17,611. Lights
  out: large steady 4.7, $198k; small flat out 5, $69k; tight budget 79.3; large flat out from day 1 100. No agents:
  junior + senior, careful 4.7, $88k, 1,572 (draft 21: 2.3, $91k); never train 15.3 (5.7); juniors only 15.
- What the bots show: going flat out on the large model from day 1 is the quick way to go bust; once $20k is banked it
  is as safe as steady, and buys about a fifth more users for over a quarter less cash. No budget costs little over 90
  days (a runaway comes about twice a game). Acting on every post pays: $347k against $320k for ignoring them all.
- **Corrected the same day.** This log first said the rival was ahead on 71 to 77 days in 100 whatever the pace. That was
  the bot report's mistake: it looked after the rival's day, when `behind` has just risen by 2 to 8, and not when the
  day's users felt it. The simulator, which looks at the right moment, has a company with agents at 5 or more behind on
  about 21 days in 100, and a careful one without agents on 64. The report now takes the rival's day off first.

## 22 December: draft 23, a gentler start, and money in dollars

- Andy (22 Dec 07:58, on a phone): "in terms of token budget I think people will likely understand more in dollars and
  maybe rather than an open number we should provide a selectable range", and "it seems to ask about building factory
  bits before I have even hired anyone! Doesn't feel like there is a gradual progression into the game".
- **Dollars.** Read as: every sum in the game, not the budget alone. The other reading, a dollar price for tokens beside
  another unit for cash, would give the player two kinds of money. Page only: the engine's numbers are the same.
- **Budget.** Chosen from none, $60, $120, $240, $480, $960 and $1,920 a day. $120 is one agent for a day and a night,
  large and steady. The engine still takes any whole number.
- **A gentler start.** Two rules. No `factory` card before the company has begun its factory: a second person on the staff, a
  piece built, or five days alone (`SOLO_HOURS` 40). And a card offers only what is needed by then: tests and the build
  server; then watching, rolling back, automation, the reading bot and AI at the desk; a rota with two people; write-ups
  after a first incident; agents after AI at the desk. The view lists only what is needed or under way.
  Other readings: (a) never offer to a founder alone; not chosen, a founder who works with agents alone could then
  never start (all 80 simulated games lost). (b) A fixed order by day; not chosen, needs follow from what the player did.
- What it rests on (row C20): Hyperping (30 Mar 2026), Sherdil Cloud (30 Jun 2026), Runframe (24 Mar 2026) and a guide to
  the first engineering hire (4 Oct 2026). All are advice from people who sell or advise, not studies, and the last would
  have tests before the first hire. C15 says so.
- Simulator, 80 games x 90 days, draft 22 then 23 (lost of 100, middle cash): junior + senior, careful 5, $88k then 0,
  $82k; with agents, people reading 2, $323k then 1, $293k; lights out 6, $191k then 2, $173k; one senior + agents 0,
  $267k then 0, $234k; founder + agents 7, $45k then 3, $30k; seniors only 38 then 32; hire everyone 58 then 38. The first card
  comes on day 2 (day 4 at the slow end), with the first hire. Four pieces are built by day 13, not day 9.
- Cases: `chunk-35`, 64 inputs. No old input changes, but about 160 old steps and 150 old views give another answer, and
  the answer format now lets a view list two pieces, so every chunk is read again. Ticket T-025. The bot report gains a line on
  the first hire, the first card and the fourth piece.
- Result: all 25 chunks agreed in the first round ($20.80), T-025 passed all 53 criteria on its first attempt ($2.07),
  lights-out PR 37 merged (main e121404). $22.87 in all.
- Bots, 39 styles, 300 games x 90 days on that main, draft 22 then 23 (lost of 100, middle cash): junior + senior, careful 4.7,
  $88k then 0.3, $82k; with agents, people reading 3.7, $325k then 0.7, $297k; lights out 4.7, $198k then 1.7, $177k; one senior
  + agents 4.3, $178k then 0, $151k; founder + agents 3.7, $47k then 5.7, $29k; seniors only 61 then 33; hire everyone 79 then
  67; large flat out from day 1 27.3 then 14.3; lights out on a tight budget 79.3 then 90. 29 styles lose fewer games, 6 more.
- **Speed first got harder:** junior + senior, speed 34 then 61.3. The simulator shows the same (34 then 51) and why: the reading
  bot and monitoring now come around day 16, not 10, and those are what save a company that does not read its work. With both
  offered from the start again it is about 30. Left as it is: careful play is safer than before, and skipping the
  reading should cost something.

## 22 December: draft 24, training comes early, and writing the agents is a job of its own

- Andy (22 Dec 08:11): "training new hires should come quite quickly, needs to be a good seperation between a person using
  AI, and then a person writing the factories ai agents, but this can perhaps come after if you have already started". It
  comes after draft 23.
- **Training.** Read as: a new hire can be taught from the first days, with nothing to build first. A `train` card comes at
  the end of any day once the company has begun its factory, for the person with the lowest level. The other reading, that
  the training itself should be quick, is met too, but not for nothing: a step takes `TRAIN_HOURS` 8, one working day, and
  $150 as before. Steps of one, two and three days were tried and not chosen: 30 of 100 careful games with agents were lost.
- **Two jobs.** A person's `level` is about their own desk. Writing the agents is a job the player puts them on (`put`), at
  level 2 or more. They leave customers' work, are the only ones who can build `ai_agents`, `reading_bot`, `gardener` and
  `research_desk`, and look after the harness. Other reading: a second level to train beside the first; not chosen, it would be
  one more number to raise and nobody would have to give anything up for it.
- **The harness**, 0 to 40, takes the place of the lead of draft 16. Below 10 agents lose every other hour, at 0 they stop.
  Without that last rule, taking the builder off for good once the agents were built was the best way to play.
- **People's AI is bought, not built.** Andy (22 Dec 08:26): "companies pay for the AI assitant tooling and tokens, they don't
  build anything, not for coding tools at least". `ai_assistant` is gone, and each person costs `AI_COST` 1, 5 or 15 a day at
  level 1, 2 or 3, rising a quarter of that a month as the agents' tokens do. As shares of a junior's 120 a day that is 1%, 4% and
  13%. From life: a seat alone is $19 to $40 a month (under 1% of a US developer's median pay of about $11,170); an engineer who
  mixes tools $200 to $600 (2 to 5%; DX, 12 Jun 2026); the top tenth $691 (6%; Jellyfish, 15 Apr 2026) and Uber's cap $1,500 for
  each tool (13%; TechCrunch, 2 Jun 2026). Other reading: put people's AI inside the player's token budget; not chosen, the
  budget is for the agents, and what a person uses is settled by how far the player trains them.
- What it rests on (row C21): Ramp (5.5 people keep the agent that 99% of about 300 engineers use; 26 Aug and 1 Dec 2026), The
  Pragmatic Engineer on agent infrastructure as a discipline (6 Oct 2026), NextDev on the harness engineer (8 Jun 2026),
  and for teaching people early, Thoughtgears (24 Aug 2026) and OpenAI (15 Sep 2026). None of them measures what either is worth, so
  the day, the scale, the wear and the two limits are guesses, and C15 says so.
- Simulator, 80 games x 90 days, draft 23 then 24 (lost of 100, middle cash): agents with people reading 1, $293k then 1,
  $323k; lights out 2, $173k then 7, $261k; one senior + agents 0, $234k then 0, $314k; founder + agents 3, $30k then 1, $34k;
  junior + senior, careful 0, $82k then 0, $95k; seniors only 32 then 26; hire everyone 38 then 32. The builder taken off for
  good: $91k with people reading, and lights out loses 55. Paying for people's AI takes about 5% off a company of three without agents. The first train card comes on day 2, not day 15; the first agent on
  day 14, not day 21.
- **Write-ups wait for monitoring.** The worker on T-025 saw that draft 23 contradicts itself: `write_ups` was needed once
  `next_incident` passed 1, so its line in the view gave away an incident nobody had seen, which `SCREEN.md`, A2 forbids. It is
  now needed once `monitoring` is built: nobody writes up what nobody saw. Other reading: once an incident has been seen; not
  chosen, the game does not remember that, and a new member for it is not worth its cost. The simulator's balance hardly moves.
- **Harder.** Andy (22 Dec 11:32), on draft 23's bots: "the numbers now make it look like its a bit too easy, i think we should
  target that all types of play should loose at least 1 in 10". `START_CASH` is 2200, not 4500: about 17 days of what a founder
  alone pays out (rent and a server, 130 a day). From life: 43% of 760 owners of small US firms hold less than a month's
  costs, 20% one to two weeks', 12% less than one (Bluevine, 3 Nov 2026; row C22). Read as: every style of the bot report that is
  a way to play. Other readings: every style of any player, which starting money cannot do (below); or an average of 1 in 10.
  Tried and not chosen: more rent or less from each user, which sink companies with agents two or three times as often as careful
  ones; a dearer incident, which careful play hardly feels; fewer first users, which loses 6 in 10 careful games.
- Simulator at 2200 (lost of 100; 100 to 300 games, spending like the bots): junior + senior, careful 20; no factory 12; three
  juniors 24; agents with people reading 36; lights out 49; one senior + agents 32; founder + agents 15; a budget of 200 a day 39;
  seniors only 53; hire everyone 77; speed 90. Most careful losses come in the first ten days, those with agents around day 15.
- **Skill counts.** Lights out loses 28 to 34, not 52, if the third piece and the first agent wait for $4,000 in the bank. But a careful
  company without agents that always keeps $500 in hand loses 11, with $900 in hand 2, and nobody is in danger after about day 25.
  Starting money cannot mend that: it takes things that go wrong later on, which is what the next slice should bring (outages, a
  supplier that fails, poisoned messages).
- The bots: "alone, careful" now puts the founder on the agents now and then, or nothing it builds is ever read or shipped; and two
  new styles wait for money before they build.
- Cases: `chunk-36`, 110 inputs. A script gave every old game a `harness` of 20 (no shift), a `learning` of 0 and an `on` of
  `customers`, and took `ai_assistant` out of about 70. All 1,457 old games it could check are as well formed, or as badly,
  as before. Every answer changes shape, so every chunk is read again. Ticket T-026. The bot report puts somebody on the
  agents in every style that has them, and gains four styles.

### Draft 24: the run on the Mac

- All 26 chunks agreed first time on draft 24 (871736e), $25.45. A simulator of my own gave the same result for 1,170 played hours and
  161 views; the 62 refusals it does not check were read by hand. Holdouts PR 53, main 3729aa1. The stubs passed.
- **T-026 stopped at the ticket's $5 limit** in its first try, 14 minutes in ($5.00 by airlock's record; $4.00 by the meter: airlock
  guesses high for a worker it cuts off). The rules and the view were written, by the worker's own account, and the page check was
  not. Nothing was committed, so nothing is kept. 89 model calls, each reading again up to 364,000 tokens.
- **Split in two**, each inside the $5 limit: T-026 is the rules and the view, T-027 the page. Both now tell the worker to commit as
  soon as the checks pass and to keep what its commands print short. Other reading: raise the limit to $10 for this one ticket;
  not chosen, a stop would lose twice as much. A whole slice in one ticket no longer fits $5.
- **Both passed first time.** T-026 56/56, 21 min, $2.82 (lights-out PR 38); T-027 56/56, 14 min, $0.67 (PR 39, main 33dfac9). The
  whole of draft 24 cost $33.94: reading $25.45, building $8.49, of which $5.00 on the run that was stopped.
- Read as meant: an idle agent builder looks after the harness when they have no learning left; the harness wears after the tidy
  card; `put` on `agents` is `NOT_READY` below level 2 even for somebody already there. A `train` card links to C21.
- **Bots, 300 games x 90 days, 45 styles** (lost of 100, draft 23 in brackets): junior + senior careful 24.3 (0.3); no factory 17 (0);
  three juniors 29.7 (0.3); alone 52.7 (5.3); agents, people read 41 (0.7); lights out 51.3 (1.7), waiting for $4,000 30.3; one
  senior + agents 39.3 (0); founder + agents 19 (5.7). 44 of 45 lose at least 1 in 10, as Andy asked; the one that does not keeps
  $500 in hand (3). My simulator said 20, 12, 36, 49 and 15 for five of these. Most losses are early: the middle lost game of the
  careful pair ends on day 5. So a careful player is still safe later on, which is what draft 25 is for.

## 22 December: draft 25, trouble (outages, break-ins, and getting over them)

- Andy (22 Dec 11:54): "outages and security issues maybe? but there needs to be a way that a company can navigate through them,
  and other times struggle to recover". It answers what draft 24 left open: nobody was in danger after about day 25.
- **What a break-in is.** `holes` come with age (one every second day) and with work no person read. The chance is a quarter of
  them, at most 10 a day, from 700 users. Half are scares. A breach takes half the users away, costs $1,500 a day and $2 a user,
  and stops everybody's work until it is mended. Other reading: the whole cost at once; tried, and it killed companies the same day,
  with nothing to steer through.
- **Ways through.** Patching beforehand, four pieces (backups, scanner, failover, a spare supplier), and outside help at $250 an
  hour. A company that is quick gets nearly all its users back (24 in 25); each day it takes, an eighth of them are gone for good.
- What it rests on (row C23): The Reality Department (500 UK consumers, 12 Oct 2026: 46% stop until they are sure, 4% for good),
  Sophos (2,158 firms, 9 Jun 2026: 55% back in a week, 83% in a month), the UK government's survey (30 Apr 2026), IBM 2026,
  Veracode (28 Jul 2026), Control Plane on clouds and Digidai on three AI suppliers down at once (6 Sep 2026). How often, how
  dear and how much work are guesses, and C15 says so.
- **`trouble` is a member a game gets on day 20**, not one every game has. Two reasons. A small product is left alone in the
  first weeks, so there is one thing fewer to learn at the start. And the 1,655 old cases keep their form and nearly all their answers, so
  they can be checked and carried at a few cents a chunk (`recheck`), where drafts 22 to 24 each read every case again for about $21.
  For the same reason the new cases have a lane and an answer format of their own (`lights-out-agree-trouble`), most of
  the change is in one section, and the change to the specification is kept under the 64 KB the check allows (it is just under). Other reading:
  the member from hour 1, as `harness` was; not chosen, it would cost a full reading and say nothing more.
- **A new start.** `START_USERS` 200 and `START_CASH` 3500, not 500 and 2200. With 500 users a founder alone earned more than they
  spent, so waiting was free and a company that kept money in hand hardly ever lost. Now waiting costs money. $3,500 is 27 days of a
  founder's costs, still under Bluevine's month (row C22).
- Simulator, 60 games x 90 days (lost of 100, spending at once): junior + senior 33; no factory 13; three juniors 38; agents 63,
  not ready for trouble 85; lights out 76 and 88; one senior + agents 68 and 98; founder + agents 36 and 90. After day 25: agents 5 when
  ready, 25 when not; lights out 11 and 23; founder + agents 10 and 66. Junior + senior keeping $900 in hand loses 13; three juniors
  doing the same still lose none.
- **Two choices while a supplier is down** (Andy asked at 12:34 what the player decides; the cloud and the AI supplier gave them
  nothing to decide). `outage`: give the users their money back for each day the cloud is down, and one in 60 leaves a day, not one in
  20. `supplier`: pay $500 and 10 of the harness to move the agents at once, or lose a day and a night. Other reading: leave
  them as things that happen; not chosen, a player should have something to do about each trouble. Sources: SaaStr (7 Nov 2026, a
  customer who was offered no credit after two days down and will not forget it) and InfoWorld (26 Oct 2026, prompts tuned to one
  model are dead weight on another). The sizes are guesses, and C15 says so.
- From the same positions on day 40, 30 days on: money back keeps about 70 to 160 more users for a company with agents
  and is not worth it for a small careful one; the switch gains about $3,000 under lights out and costs about $360 with
  three agents. Neither changes how many games are lost (within 3 in 100).
- Cases: `cases-trouble/chunk-37` and `chunk-38`, 70 and 67 inputs (one chunk of 137 at first: it was stopped at the lane's $5 on
  22 December with the second reader nearly done, $5.03 lost; the limit was kept and the chunk halved), every one played on the simulator, whose answers fit the new format. No old case
  stands on the last hour of day 20, the only hour at which an old game changes. Tickets T-028 (the rules) and T-029 (the page). The bot report patches and calls for help,
  has four styles that are not ready for trouble, and counts games lost after day 25.
- The start was looked at again after draft 24's bots. With $4,000 and 200 users companies with agents lose 40 in place of 63, but
  a company with no factory loses 5, under Andy's 1 in 10. $3,500 stays: of the seven starts tried, only it and
  $5,500 with 100 users meet the target there, and the second is no kinder to agents (61). Agents losing 6 in 10 when they spend at once is hard, and is left for Andy to judge by playing.
- **Break-ins made likelier and dearer, before the readers had agreed anything** (22 December, 15:45). The drawn game's own self-play
  style lost none of 30 on draft 24, and a search of the simulator showed why: a company with no agents that keeps $1,000 to
  $2,000 in hand lost 0 to 10 in 100, almost none after day 20, on draft 24 and on draft 25 as first written. The break-in
  chance is now `holes` (it was `holes` div 4), still at most 10, and a day of a breach costs $4,000 (it was $1,500). 80 games x 90
  days, lost of 100, ready for trouble and not: two people 11 and 28; up to four 11 and 28; up to six 28 and 56; up to four with
  agents from $8,000 21 and 63; up to six with agents 31 and 60. Before the change the same were 1 to 8 and 5 to 36.
  Source: the ITRC's survey of 556 small firms (Help Net Security, 17 Dec 2026): seven in ten broken into in a year, most more than
  once, nearly one in four paying from the owner's own savings. How that maps to a chance in a day is a guess (C15).
  Other readings tried: a rival who takes more users (hits the large company and leaves the pair alone), subscriptions worth less while
  behind (the same), and a limit of 20 (no difference to those who patch, and 80 in 100 lost for those who do not).
- The bot report gains six patient styles, which hire and build by the cash in the bank.
- **Agreed, first try** (spec 8dd8c7a): chunk-37 (70 cases, $3.20) and chunk-38 (67, $3.62). Checked by hand against the simulator: 103
  played hours, one difference, and the readers were right (the hour trouble begins also deals a `patch` card, as 5.2, part 6,
  says: the holes start at 10 and the card comes at 8). The simulator was mended.
- chunk-11 was rechecked and carried, not read again: 60 of 74 cases kept, 14 read (7 the change could touch, 7 at random), $1.13.
  Alone, a chunk costs that much because both readers read the whole specification again; so the rest run in pools.
- Lost: $5.03 on chunk-37 as one chunk of 137, and $0.35 stopped on purpose when the break-ins changed.
- **All 28 chunks agreed** (22 December, 22:50; holdouts PR 58). The 26 old ones were rechecked and carried: about one case in seven was read again and the
  rest kept. Only 15 of the old answers changed, all of them `new` games (cash 2200 to 3500, users 500 to 200). Checked
  against the simulator: 1,273 played hours and 172 views, no difference.
- **It was not cheap.** The agreement cost $42.51 by airlock's record, more than draft 24's $25.45, though little was read again. $12.39 bought
  nothing: chunk-37 stopped at its $5 as one chunk of 137, and by hand when the break-ins changed; the pool of 16 to 19 stopped at its $5
  when chunk-19's recheck reached its own $0.30 and fell back to a whole reading; chunk-19 handed back once (one reader left out
  the harness's daily wear, which 5.18 says outright: a slip, no change to the specification). And a pool costs $2.25 to $3.70 even when 30
  cases are read, because both readers read the whole specification first. Next time: chunks of 110 cases or fewer, difficulty settled on the
  simulator before the first run, and chunk-19 run alone.
- **T-028 (the rules) passed first time**: 60 of 60, 21 min, $2.19 (lights-out PR 42, main 63af009). Read and merged: nothing in `game/` or the
  checks changed. Found by the worker, for the next draft of the specification (an edit now would mean checking every chunk again): section 3
  says `trouble` has "exactly four members" and lists five; 5.3 still says "eighteen things"; and it could say outright that `credit` does
  nothing when `failover` is built while the cloud is down.
- **T-029 (the page) passed first time**: 60 of 60, 19 min, $0.92 (lights-out PR 44, main 262c55f). Read and merged: no rule, view or check changed
  but the count of links, and no old sentence was reworded. The worker says it did not finish four checks in the browser (the switch
  pressed, a patch played through, a two-day outage played, a last look); they are being done by hand on the built page.
- **Draft 25 cost $45.62 in all**: agreement $42.51, T-028 $2.19, T-029 $0.92.
- **The bots** (54 ways, 300 games x 90 days, main 63af009). 53 of 54 lose at least 1 game in 10; the other is two patient people with no agents, 3.7 in 100.
  Trouble does what Andy asked: ready or not is 12.7 against 45 for a patient team of four, and 48 against 70 for a careful junior and senior.
  But the game is now harsh: 41 of 54 ways lose more than half, most of them in the first two weeks, because of the start ($3,500, 200 users).
- **Other starts, same engine, 100 games each** (`balance.mjs` now takes cash and users). Mean lost of 100: $2,500 and 200 users 85; $3,500 and 200
  (now) 72; $5,000 and 300 48; $8,000 and 500 33; $12,000 and 500 26. Money mostly removes the early losses; the late ones stay at 14 to 24.
  At $12,000 a player who never makes a move never loses, so that is too kind. No single start meets 1 in 10 for every way of
  playing and is also kind to a beginner. So levels are put to Andy, who raised the idea on 22 December: easy $8,000 and 500, normal as now, hard $2,500 and 200.
  The drawn pages can set them on a new game, so the specification does not change and nothing is agreed again. Other reading: one gentler start for all
  ($5,000 and 300 users); not proposed, nine ways of playing would lose fewer than 1 in 10. The three sums are guesses set by the bots.

## 23 December: draft 26, a gentler start, lower prices, and a bill for a data breach

- **The start.** Andy, 22 December, on a card: no levels, one gentler start for everyone, $5,000 and 300 users. The drawn pages have set it since then by a
  line of their own; the engine gets it with this draft, so that the old answers are checked once and not twice.
- **Why the two rules.** With that start a careful company almost never loses (four people 1 in 100 on the simulator), and Andy's target is that every way
  of playing loses at least 1 in 10. So the danger comes later: customers want lower prices while the rival is ahead (5.20), and a breach has a bill from day 30 (5.19).
- **Choices made in the specification**, each with its other reading:
  - The player chooses to cut or to hold. Other reading: prices only fall. Left out: it hits agents hardest, and gives the player nothing to do.
  - The fall is 60 in 100 of the rival's lead. That customers ask is reported (CIO, Irish Times); that prices have fallen is not, and a survey of 174 agencies
    found no more asking than before. Row C24 and the guesses in C15 say so.
  - `job_chance` in the view does not follow `hold`, and the page says so in words. Other reading: it follows, and then the lead of the rival can be worked out from it.
  - Prices begin on day 23 and not 24: one old case ends day 24, and its answer would no longer fit the old format.
  - The new cases have a lane and a format of their own (`lights-out-agree-prices`), as those about trouble do.
- **Tried and left out:** insurance that pays half the bill (careful teams fall to 5 in 100); a bill without a limit (large companies with agents lose 55 to 70).
- **Words.** Andy, 23 December: "break-ins seems like the wrong terminology". The big one is a data breach and the small one a security incident, on every page.
- **Mended in the text:** twelve slips in draft 25, found by a review of the specification and by T-028's worker. The draft history stays in `SPEC.md`: taking it out
  alone would put the change over the 64 KB that a recheck allows. The change is 63,171 bytes.
- **The simulator**, lost of 100 games x 90 days, always cut / always hold: two people 26 / 20; four 11 / 12; six 16 / 15; a careful pair 18 / 17 (these three over 240 games,
  the rest over 60); no factory 15 / 15; four with agents from $8,000 38 / 33; six with agents 41 / 36; agents at once 53 / 46; four not ready for trouble 45 / 48.
- Cases: chunk-39, 74 inputs. Of the 1,543 old played hours, none changes; 37 new games do. Tickets: T-030 (rules and view), T-031 (page, with eight faults in the words of draft 25's).
- **Andy said yes on the card on 23 December, 19:30.** Everything below ran that evening on airlock 0.6.0.
- **All 29 chunks agreed in the first round, no disagreement, $18.27** (holdouts PR 60). chunk-39 $3.24; the 26 old chunks as one run $11.15, 345 of 1,655 cases read again;
  chunks 37 and 38 $3.88, 79 of 137 read again, because the checker marked 66 of the 67 cases of chunk-38 as touched. 169 old cases were read as a random sample and
  none differed. Only 15 old answers changed, all of them `new` games. Checked against the simulator: no difference. The old chunks' run came close to its $12 limit.
- **T-030 (the rules) passed first time**: 62 of 62, 18 min, $0.77 (lights-out PR 46, main 1752309). **T-031 (the page) passed first time**: 62 of 62, 18 min, $1.22
  (PR 47, main 45e8c72). Both read and merged: nothing in `game/`, the checks or the build changed, but for the count of links and two sums in `check-page.mjs`.
  To mend later: one title in C23 still says "broken into"; the money given back in an outage is worked out by the page and can be a dollar out.
- **Draft 26 cost $20.26 in all**, against $45.62 for draft 25.
- **The bots** (60 ways, 300 games x 90 days, main 1752309). 57 of 60 lose at least 1 game in 10. The others are juniors only 7.7, and a careful junior and senior 9, twice.
  40 of 60 lose more than half. Cut or hold matters to two people (36 against 21) and hardly to anybody else. Companies with agents still lose the most
  (40 to 46 when patient, 56 when people read, 70 with the lights out), so the next slice should give them something in return.

## 23 December: draft 27, a data breach a company can survive, and a security agent

- **Why.** Andy lost to a data breach with more than $15,000 in hand and a big team: "because of all staff i couldnt afford to fix the problem myself".
  The simulator agrees: big teams holding $15,000 to $22,000 survived 0 of 8 breaches, because the whole bill landed at once.
- **Paying over time.** The bill is $20 for each user away, at most $40,000, paid over 20 days: 9 of 9 of the same teams survive.
  Other reading: a smaller bill at once ($12). Left out: it does not help the big teams, and makes the danger smaller for everybody else.
- **The security agent** (`guard`) gives companies with agents something back: they lost the most with draft 26.
- **Fixing unreliable tests costs nothing a day** (Andy: "the regualr $10 a day oesnt make sense"), and the page says that they are fixed, never set aside.
  Not done, and put to Andy: the same for `write_ups` and `house_rules`. It would change 37 more old answers.
- **The simulator** on the exact rules, lost of 100 over 60 to 80 games: careful 11, four people 11, four with agents 15 and 18, six with agents 13, a big team 17,
  six careful 11, four careful 10, pairs 33, a pair with agents 65. All at 1 in 10 or more.
- Cases: chunk-40, 70 inputs. Of 1,474 old cases played on the simulator 10 change: two of chunk-31 and eight of chunk-39. chunk-39 is read again whole, because its format has changed.
- Tickets: T-032 (rules and view), T-033 (page, with seven faults of draft 26's page).
- **Andy said yes on the card on 23 December, 23:01**, to about $20 to $25; the run stops at $30.
- **The agreement, 24 December, 00:25 to 01:30.** Chunks 39 and 40 (144 cases, read whole) $4.21, 18 min 40 s; chunks 11 to 36 $8.83, 27 min 19 s, 220 of 1,655 old cases read again;
  chunks 37 and 38 $4.30, 17 min 59 s. No case split but one, c38-060. The second look (`relook`) was used once and did not save the hand-back, rightly: the specification contradicts itself.
- **The contradiction**: rule 23 says that only a person may have a patch on the bench; section 5.19, new in this draft, says that an agent may. My mistake: the rule was not changed with the section.
  5.19 is what is meant, because agents build patches with `guard`. Two ways to go on: mend rule 23 now, which has all 30 chunks checked again (about $14 and an hour, past the $30 Andy was told);
  or settle the meaning in T-032, take that one case out until the next draft, and mend the sentence there. Chosen: the second. The case is in `notes/waiting/` of the holdouts.
- **OWED in draft 28**: strike "a job whose `piece` is `patch` and whose stage is `bench` has a person on it" from rule 23, and put c38-060 back.
- **All 30 chunks agreed by 01:59, $20.92.** chunk-38 the second time: 66 cases, no split, $3.58, 23 min 58 s. Compared with the simulator: no difference. Only 14 old answers changed,
  eight for the bill and six for the $10 a day of `quarantine` (holdouts PR 63).
- **T-032 (rules) passed first time**: 63 of 63, 16 min, $0.99 (lights-out PR 50, main ac518d2). **T-033 (page) passed first time**: 63 of 63, 26 min, $1.66 (PR 52, main 9fb302ec).
  Both read and merged. T-033 changed `scripts/check-page.mjs`: quoted https addresses are no longer read as module syntax, and there are 120 links.
- **Draft 27 cost $23.58 in all**, against $20.26 for draft 26; $3.58 of it was my contradiction.
- **The bots** (61 ways, 300 games x 90 days, main ac518d2). 58 of 61 lose at least 1 game in 10. The others: juniors only 5.7; four juniors who hold their prices 9.3; a careful junior and senior who
  keep $500 9.7. 26 of 61 lose more than half (draft 26: 40 of 60). Four patient people with agents from $8,000 lose 10.7, 29 without the security agent, 45.7 with draft 26.
- **Speed.** Andy asked whether agreements are getting quicker, and wants every idea in one list before anything in airlock changes. The list is with Andy: 65 of the 141 minutes were tests that use no model.

## 24 December: draft 28, hiring when you want to, a research desk worth reading, and attacks that vary

- **Why.** Andy, 11:37: the research bot "just tells me the same thing each day about playing catch up with the competitor, its quite boring"; "can i ask to say i am hiring and say when
  i am not? or maybe choose the hires from a hiring board?"; "can we vary when the data breach happens, ensure the player at least has enough money, then vary the time after which it happens?
  maybe use some other factors like speed vs quality, and if things are reviewed". The look, the people and the word "runway" are the UI thread's.
- **Hiring.** Both of Andy's ideas: say whom you look for (nobody, a junior, a senior), and choose from a board of up to three who wait three days. $20 a day for the advert; a senior is found half as
  often; four in ten come able to use AI and cost $300 more a level. Sources: Ashby 2026 (about 300 applicants for each one hired; 42 to 62 days), Pin, 16 December 2026 ($150 to $300 a month for a small firm's advert),
  PwC, 15 June 2026 (62% more pay for people with AI skills). Other reading: a senior and a junior advert at once. Left out: one choice is simpler to play.
- **The desk.** Five kinds of find for two, never one of the last two, silent on half the days: the rival's customers to win over after it was down, a big order with a day it is due, a poisoned part. Sources: Rework, 29 June 2026
  (alerts that do not matter teach people to ignore them all), Xurrent, 4 August 2026, BriefGlance on incident.io, 13 May 2026, MentorCruise, 14 September 2026, BleepingComputer, 4 August 2026 (a worm in 868 packages).
- **Attacks.** From day 16, after a quiet time that is drawn. The first is always a warning. A breach waits until the company could pay for its first days, or has been warned three times. Speed, unread work, a junior's reading of larger work, old holes
  and more users bring one sooner. Sources: Tenable on Verizon's 2026 report, 19 May 2026; Coalition, 5 March 2026; Faros, 18 September 2026. Other reading of "ensure the player has enough money": never a breach without it.
  Left out: staying poor would then be the safe way to play.
- **The simulator**, exact rules, lost of 100 over 90 days, 100 games: careful 13, four people 17, juniors only 31 and 40, six 41, four with agents 26 and 32, six with agents 46, a pair with agents 52, four with agents who spend at once 38, no factory 56. Nearly nobody is lost before day 20.
  In the middle game the first incident comes about day 33 and the first breach about day 43, but anywhere from day 20 to 53. Not patching loses 30 to 58, against 5 to 10 for the same people who do.
- **A slip of mine, mended.** Draft 27's paragraphs on the bill for a breach went into section 5.15, and draft 26's old one was left in 5.19, so the specification said two things. The readers and the workers all built what was meant,
  and the simulator agrees with the agreed answers, so the game was never wrong.
- `write_ups` and `house_rules` cost nothing a day (one-off work, as Andy said of the unreliable tests). 40 old answers change by $10 or $20, and nothing else in them does: every old case was replayed on the simulator.
- The first try at the edit was 161,248 bytes, and the recheck carries at most 65,536: every chunk would have been read whole. The new rules now stand in sections of their own, which say what they replace: 57,894 bytes.
- **Cases**: chunks 41 to 43, 241 inputs, a folder, a format and a lane (`lights-out-agree-hiring`) of their own. The 15 good new games moved there from chunks 11, 21 and 28, because the old format has no room for the new members;
  those three chunks (193 cases left) are read whole once more. c38-060 is back as c43-063.
- Tickets: T-034 (rules and view), T-035 (page; the "Why it works like this" rows lose their code names). Six more bot styles.
- It runs on Andy's standing OK of 20 December, inside $100 a day; the job stops at $30. airlock is main f58530a, with the hidden tests side by side.
- **The agreement**: 33 parts, no split, 12:15 to 14:09, $44.24. Twice my own stop was too low ($30, then $38, $43 and $48): new rules that replace old ones cost $30 or more to agree.
  **The recheck missed ten changed answers.** Two rows of the upkeep table went from $10 to $0; the checker, run twice on one chunk, listed 2 cases and then 38. A comparison of every upkeep, and my simulator, found them;
  five chunks were read whole ($11.28) and exactly those ten changed. No answer was edited by hand. An airlock finding: a comparison with no model could run after every agreement.
- **T-034 (rules) passed first time**: 66 of 66, 16 min, $2.12 (lights-out PR 62, main 7be8122). **T-035 (page) passed first time**: 66 of 66, 19 min, $2.26 (PR 64, main 70e7eec). Both read and merged. The page's checks changed with it:
  the desk is silent on half the days, so the check plays on until it posts, and there are 131 links. 2,161 hidden tests, four at a time, took 2 minutes, against 6 for 1,935 last night; none was tried twice.
- **Draft 28 cost $48.62 in all**, against $23.58 for draft 27. The drawn page is PR 63 (main 5f22473), merged by Andy.
- **The bots** (66 ways, 300 games x 90 days, main 7be8122). 65 of 66 lose at least 1 game in 10; four juniors who hold their prices lose 4.7. But 45 of 66 lose more than half (draft 27: 26 of 61). Careful people 11 to 24;
  a junior, a senior and agents, all work read, 77.7 (26.7), and 68.7 of those went under with a breach open; four with agents and no security agent 87 (29). A company with agents grows fast, and a day of a breach costs $2 a user without limit.
  My last trial used only careful styles, so it did not show this: try the plain styles too. "Takes those who use AI" is the same as its base in every figure: that style's bot needs a look.

## 24 December: draft 29, winning customers

- **Why.** Andy, 12:29: "Could we run advertising campaigns when behind rival or drop prices or introduction pricing all the usual tricks to win customers". 12:36: "we are only really looking at cause and effect and hopefully some comic
  effect for enjoyment". 12:48: a tap on "Yes, all four tricks". 13:41 and 13:42: "Nah just extend the budget to 1000" (the week) and "Nah just go up to 200 a day, I want it built".
- **The rules.** One menu, four tricks, one at a time, then five days' rest: an ad campaign, an introductory price, a price cut, refer a friend. Each has one catch. Sources are in SCREEN.md, C25.
- **A day of a breach costs at most $14,000**, which answers the bots above. On the simulator, 120 to 160 games: a junior, a senior and agents, played plainly, go from 94 lost in 100 to 60; six people from 46 to 13; careful people stay as they were.
  At $11,000 the plain ones lose 24, but four and six people with agents nearly never lose, and Andy wants every way of playing to lose 1 in 10. At $17,000 the plain ones lose 84. One rich, slow style (six, agents only with $15,000 in hand) loses none at $14,000: watch it in the bots.
- No old case changes its answer: all 1,560 steps of draft 28 were replayed with the new rules on the simulator. So any old answer that moves in the agreement is a mistake.
- Cases: chunk 44, 115 inputs, with a folder, a format and a lane of their own. Ten good new games left chunk 41, which is read whole once more. Tickets T-036 (rules, view) and T-037 (page).
- It runs on the same standing OK, inside $200 a day and $1,000 a week. The meter stays at $150 a day.
- **The agreement**: 34 parts, all in the first round, 15:02 to 15:46, $18.03. None of the 2,151 old answers changed, as the simulator said, and the 115 new ones match it. Draft 28 took two hours and $44.24: new rules that replace nothing are cheap to agree.
- **T-036 (rules) passed first time**: 68 of 68, 10 min, $0.70 (lights-out PR 66, main 0df1887). **T-037 (page) passed first time**: 68 of 68, 13 min, $0.94 (PR 67, main 48c5788). Both read and merged. 2,266 hidden tests in about 2 minutes, none tried twice.
- **Draft 29 cost $19.68 in all.**
- **The bots** (90 ways, 300 games x 90 days, main 0df1887). 30 of the 66 older ways lose more than half (draft 28: 45), and none does worse: that is the limit on a day of a breach. A junior, a senior and agents, all work read, 23.3 (77.7).
  **It went too far for the best**: six people with agents from $8,000 lose 1 in 100 (43), four with agents 8, and four juniors who hold their prices still 4.7. Andy wants at least 10. Next draft.
  The tricks: 21 of 24 ways of using them lose a little more than not using them. Price cuts bring the most users and the most trouble (14.3 to 29.7 for four juniors). Teams with agents end with more money whichever they use.

## 24 December 2026, evening: draft 30, agents that go wrong

- **What Andy said yes to** (18:16, "Yes, both troubles"): an agent promises a customer something, with three answers (honour it, say sorry, put a person on it); and the agents' model is retired with ten days' notice (try it first, swap now, do nothing). Plan: `draft-30-design.md` in the project's files.
- **Where it differs from the plan, and why.** In the plan the promise only cost money if it was honoured. On the simulator nobody rich ever lost to a bill they could refuse, so what the first customers have had already is gone at once, and half as much again goes each night until it is settled. The first promise in a game never takes more than half of the money, so it is a warning and not an end.
- **Only a large company feels it.** Below 7,000 users a promise costs 500 dollars; above that, 8 dollars more for each user. The other reading, a cost that grows from the first user, sank small teams with agents (33 to 56 in 100) before it touched the richest.
- **The simulator** (90 days, 200 games): six people with agents from $8,000 lose 17 in 100 (2 before), four with agents 16 (9). 60 games: a pair with agents 55 (53), four who rush to agents 30 (30). Without agents nothing changes at all: no draw is made.
- **The security agent** halves the chance. An agent never takes either of the two jobs, and they go to the front of the queue: the other reading, the end of the queue like a patch, left a promise running for days behind work the player could not move.
- **No old answer changes**: every agreed step and view of drafts 28 and 29 replayed the same. The ten good new games moved from chunk 44 to chunk 45, so chunk 44 is read whole once.
- **The bots**: ten more ways that answer the two cards differently. Two older ways never differed from the way they were made from, and are mended: "takes those who use AI" now hires nobody else, and "never a big order" now has the agents a research desk needs.
- **The agreement**: 36 parts, all in the first round, 58 minutes, $25.28. None of the 2,256 old answers changed, and the 137 new ones match the simulator on every step and view. airlock refused the first start: I had left AC-74 to AC-76 out of
  `criteria:` in `holdouts/airlock.yaml`, and the six new topics out of `cases/scenarios.yaml`. A pull request that adds cases must add both.
- **T-038 (rules and view) passed first time**: 71 of 71, 10 min 30 s, $1.07 (lights-out PR 69, main ec65396). **T-039 (page) passed first time**: 71 of 71, 20 min, $1.00 (PR 71, main 061f8cc). Both read and merged. 2,393 hidden tests, four at a time, in 112 seconds, none tried twice.
- **Two sentences of SCREEN.md, B7, were unclear to the worker.** "What it has cost so far" is not in the news, which holds one night's sum: the page adds the nights up, so a game loaded in the middle of a promise counts from the load.
  "Costs that much again" was read as the cost so far, which is true only on the first night. Both are words on the page, not rules. To settle in the next draft.
- **Draft 30 cost $27.36 in all.**
- **The bots** (100 ways, 300 games x 90 days, main 061f8cc). Lost in 100, draft 29 then draft 30: six people with agents from $8,000, 1 then 16; four, 8 then 10.7; a junior, a senior and agents, all work read, 23.3 then 32.7. 47 ways did not move in any figure, as expected without agents.
  32 of 100 ways lose more than half. **Three ways still lose fewer than 10**: four juniors, no agents, who hold their prices 4.7; four with agents who wait until the model is off 7; the same four who always say sorry 8.3.
  Waiting costs only about ten hours a game of agents standing still; my reading is that this is cheaper than a day of a person's work. The biggest jump is four with agents who cut prices when the rival is ahead, 11.3 then 43.7: cheap customers, and an agent that promises them things.

## 24 December 2026, night: draft 31, customers who make their own

- **What Andy said yes to** (21:37, "Yes, build it"): some customers say that they can make their own version with AI over a weekend; the player gives a discount, builds what they are missing, or wishes them luck. Plan and sources: `draft-31-design.md` in the project's files.
- **What it is for.** Four juniors without agents who hold their prices lose 4.7 games in 100, and Andy wants every way of playing to lose at least 10. On the simulator, 200 games of 90 days: 6 then 11 with a mix of answers, 12 always a discount, 12 always building, 20 always luck. Two careful people who hold their prices, 12 then 19. Six people, four and six with agents stay between 11 and 19.
- **Two numbers moved from the plan**: a discount costs 3 dollars for each customer and not 2, and the chance is 5 in 100 a night and not 4. At 2 dollars a discount was always the right answer, and changed nothing (6 then 8).
- **Losing customers hurts nobody by itself.** Fewer users also means fewer attacks, servers and chores. What hurts is that new requests fall by 40 in 100 for ten days. The other reading, that only the users go, made four juniors safer (7 then 3, 60 games).
- **Holding prices doubles the chance**, because a dearer product is the one worth copying. It is a guess, and marked so in the game.
- **The job goes to a person, never an agent**, like the two of draft 30: they have asked for somebody to listen. The other reading, any builder, would have made it free for a company with agents.
- **The page does not say that they come back.** The view holds how many are away and not for how long, so the joke is a surprise.
- Two sentences of the page in B7 are settled: a promise says what it cost that night, not so far, and honouring pays the sum on the button.
- **No old answer changes**: all 1,873 older steps that can be played gave the same game and the same news with the new rules. The ten good new games moved from chunk 45 to chunk 47, so chunk 45 is read whole once.
- Cases: chunks 47 and 48, 115 inputs, with a folder, a format and a lane of their own (`lights-out-agree-diy`). Tickets T-040 (rules, view) and T-041 (page). Nine more bot styles.

## 26 December 2026: draft 31 grows, the rival hits back

- **The paid run of the night of 24 December did not start.** Andy took the Mac travelling. Nothing was spent, so there was room to add to the draft before its answers are agreed.
- **What Andy said** (08:27, playing at day 64): "There doesn't seem to be enough consequence for "going after the rival"". I read that as the research desk's card, whose button says "Go after them", and not as the four tricks of draft 29, which have their catches.
- **The rule** (`SPEC.md`, section 5.27): it wins one user for every ten, not every twenty, about three times in four; and either way the rival undercuts the company for five days, so that new work pays a fifth less. A member of its own, `feud`, so no old answer changes.
- **The simulator** (90 days, 100 games): four people with agents who always go after them lose 22 in 100, 17 before and 13 if they never do; six 19, 14 before and 15 if never. They end richer when they last (51,000 dollars at six, 37,000 if never). So it is a gamble, and not one that is always right or always wrong. At three tenths off, or for ten days, it sank a pair with agents (73 in 100) and was always wrong.
- **It hits back even when nobody came over.** The other reading, only when it worked, made it a free try one time in four.
- **Replay**: 1,877 older steps, 0 different. New cases: chunk 49, 53 inputs, in `cases-diy`. New criterion AC-79. Four more bot styles.
- **Also on 26 December**: Andy chose an ending for 30 lights-out days in a row, "The agents let you go". It hangs on what the view shows already, so it is drawn on the other page and is no rule here.

## 26 December 2026: draft 31 built

- **Agreement**: 39 chunks, 2,551 cases, 64 minutes and three for the stubs, 29.10 dollars. The 168 new cases agreed in the first round; none of the 2,383 older answers changed; nothing was handed back. In six cases of chunk 44 the two readers first differed on the harness alone, and two fresh readers settled them on the old answers.
- **T-040 (rules and view) passed first time**: 74 of 74, 12 min 39 s, $1.00 (lights-out PR 74, main a8e5e4f). Read and merged.
- **On battery.** Andy had the Mac on their lap. The mains rule was a precaution of ours, so the short runs, and then the long one, may start on battery at 50 in 100 or more, and stop cleanly at 30.

## 26 December 2026: draft 32, the ending, big moments, news of the rival

- **What Andy said**: at day 64 the game "starts to get a bit repetitive" (08:28); "Yes, all four" to four big moments from day 45 (09:21); and of the ending, drawn that morning on the other page: "Is the ending work not part of the engine? Feels like we are starting to code a lot of the gameplay into the frontend" (09:48), "Yes get it moved" (09:50), "I would rather it never ships and maybe just becomes its own piece of work" (10:16), "I still want the piece of work as soon as we can" (10:17).
- **The rule from this: a rule of the game goes into the engine, never only into a page.** So the ending (`SPEC.md`, 5.29) and "win customers only on news of the rival" (5.30) are rules now, with the big moments (5.28).
- **Order**: the ending is a ticket of its own and goes first, T-042, rules and page together. T-043 is the rules of the rest, T-044 its page. All three share one agreement, since every new draft has all chunks agreed again.
- **Four big moments**, each once a game and ten days apart: the rival offers to buy the company; the agents choose a boss; a customer wants to meet the team, which is agents (hire actors, or say so); the best person is asked away. A fifth, the law asking for a named human, was dropped: Andy was "not entirely convinced by the "fun"".
- **Selling ends the game.** So the target, that every way of playing loses one game in ten, is measured on those who play on: a player who always sells is seldom broke.
- **A won game ends only if the player leaves.** The other reading, that thirty days end it, would take a good company away from somebody who likes it.
- **Marks are told once a game**, not once a run: the other reading repeats a joke.
- **The simulator** (90 days, 60 games, lost of 100, without then with the moments): a careful pair 45 then 58, four 13 then 17, six 12 then 18, four with agents 12 then 15, six with agents 20 then 22.
- **Replay**: 1,990 older steps the same, 0 different. Cases: chunks 50 to 53, 261 inputs, in `cases-moments`, with a lane of their own (`lights-out-agree-moments`). The ten good new games moved from chunk 47 to chunk 52. The cases of the ending hold no big moments but for three, which are under the moments' criterion, so that T-042 can pass without them. Criteria AC-80 to AC-83.

## 26 December 2026: draft 31's page and bots

- **T-041 (page) passed**: 74 of 74, $2.07 (lights-out PR 75). One try was lost to a dropped connection, $1.05 of that. **Draft 31 cost $32.17 in all.**
- **The bots** (113 ways, 300 games x 90 days, draft 30 then 31). For the first time **no way loses fewer than 10 in 100**; the lowest is 11.3. Four people with agents 10.7 then 16.7; six 16 then 24.7. Always giving the discount loses 24.7 and always building 15.7 (four with agents), so the cheap answer now is the dear one.

## 26 December 2026: draft 32 built

- **Agreement**: 43 chunks, 84 minutes, $39.50. The 261 new cases agreed in the first round, none of the 2,541 older answers changed, and every step, refusal and view is as on the simulator.
- **T-042 (the ending) failed 1 of 75 at first, through my ticket.** It said to leave out the words of section 5.28, but the specification lets any `answer` move name those options in any game, and refuses them later. One round of `airlock feedback` put it right in 9 minutes for 33 cents: $2.17 in all (lights-out PR 76, main 4b5430d).
  The lesson: when a ticket puts off part of a section, the form of a move is not part of what is put off.
- **T-043 (rules of the big moments and news of the rival) passed first time**: all 2,802 hidden tests, 12 minutes, $1.43 (PR 78, main 5fabf1a). Read and merged. Its own long test takes the news of the rival out of two games in three, and the big moments out of three in four, so that the older kinds of news are still seen; the hidden tests cover both.
- **Is 30 lights-out days in a row possible?** Andy asked (13:46), and I should have before I agreed the number. On the simulator, 800 games that play for nothing else: the best plan gets 15 days in about half of its games, 20 in a third, 30 in 1 of 15; the longest run is 38. A run ends with a data breach, which the founder helps with, or a fault that needs a person.
  I put it to Andy: 20 days in the next draft (my advice), 30 as it is, or 20 at once for about $40.
- **T-044 (page of the big moments) passed first time**: 2,802 of 2,802, 14 minutes, $1.22 (PR 79, main 415b3d5). Read and merged. **Draft 32 cost $44.32 in all**: $39.50 for the answers, $4.82 for three tickets.
- Two small things to settle in the next draft: the card for the best person names them by their id; and C15's guess on the thirty days, where the ticket and SCREEN.md say different things and the worker kept to the ticket.
- **The bots** (125 ways, 300 games x 90 days, main 5fabf1a). **Of the ways that play on, none loses fewer than 10 in 100**; the lowest is 12.3. The same 113 ways lose 45.2 on average, 42.7 before. Three patient ways that take the rival's offer lose 1 to 6, and sell for 289,000 to 532,000 dollars in the middle: selling is the safe way out, as planned.
  Of 100 games the offer came in 56, the boss in 35, the best person asked away in 35, and the visit in none, since it needs five lights-out days and nobody but the founder.
- **A way that plays only for the thirty days, on the real engine** (300 games of 150 days): 20 in a row in 116, 30 in 21, the longest 42. My simulator said a third and 1 in 15, so they agree. There the visit came in 217 games. **Every one of those companies went broke**, the middle on day 85: a company that needs nobody does not last. To think about in the next draft.
  My plan as I first wrote it never went dark: it waited for the house rules, which need a senior, and grew with juniors only.

## 26 December 2026: draft 33, offers with a catch, the first hire, the letter at twenty

- **What Andy said**, testing the game: nobody came by day 4, and "someone should turn up at least within a day. Otherwise, it's a bit boring" (17:05); "if you just always pick the selected decision you generally win, it needs some decisions putting up when just going with the obvious will cause some issues" (17:18); of the four offers, "Yes perfect I especially like the database one, and the famous person" (17:26); "No keep one option highlighted with risk" (17:34); "Go, I've done enough testing for now" (17:41). The letter at twenty was chosen at 15:13.
- **The bright answer is the first one, and it carries the risk.** I had meant to have all answers drawn alike, so that nothing looks like advice. Andy chose the other reading. So on each new card the tempting answer comes first (`allow`, `accept`, `share`, `start`), and what warns the player is on the card.
- **The first hire is certain only while nobody is hired and nobody is on the board.** The other reading, that every advert brings somebody, was tried: six people then lose 36 games in 100, where it was 21.
- **The price after the free AI is on the card.** I had written "to be confirmed" as small print, for the joke. Andy: "Wait what ai costs double? Player doesn't see that" (17:44). A catch that cannot be seen is not a choice, so the card says "Then double, until you change model".
- **Harmless and harmful asks sound alike**, and the view does not say which is which: six in nine are harmless. Refusing a harmless one costs a little, so "no" to everything is not the safe answer either.
- **The simulator** (90 days, 60 games, lost of 100: yes to every offer, reading the card, no to every offer): four who act four times a day 91, 28, 47; four with agents 76, 18, 15; six with agents 38, 23, 28. A player who only presses the first answer was broke by day 90 in 39 of 40 games, and in about 4 of 10 before.
- **Replay**: 2,163 older steps. The first hire and the offers change none. The letter at twenty changes five, all in chunk 53, whose cases were changed to match; two new ones there keep the letter at twenty covered.
- **Cases**: chunks 54 to 56, 254 inputs, in `cases-offers`, with a lane of their own (`lights-out-agree-offers`). The ten good new games moved from chunk 50 to chunk 54. Criteria AC-84 and AC-85.
- **Tickets**: T-045 is the rules and the view, with the words of the letter and the marks, because the other page finds the letter by the mark that has no words. T-046 is the rest of the page.
- **Bots**: seven new ways (yes and no to every offer, and one that presses the first answer on everything). "Hands off" now answers nothing at all: since draft 31 it had been answering the newer cards.
- **T-045 (rules) passed on its second try**: 3,048 of 3,048, 18 minutes, $1.41 (PR 85). The first try drew twice to pick an offer and missed 18 cases. **T-046 (page) passed first time**: 16 minutes, $1.35 (PR 86, main 22de303). **Draft 33 cost $56.54 in all.**
- **Two runs at once**: T-046's hidden tests took 215 seconds beside draft 34's readers, against 214 and 217 for T-045 alone.
- **Bots** (300 games of 90 days, 132 styles; lights-out-holdouts, `notes/bots-draft-33`), games lost of 100: four with agents 10 reading the cards, 72 saying yes to every offer, 22 saying no; six with agents 17, 17, 19; four juniors without agents 21, 19, 20; pressing the first answer on everything 81. So the catch bites a small company with agents and hardly touches the others. Saying yes means 34 days at double price; that this is the cause was not tested apart. Six careful ways that play on, all four people with agents, lose fewer than 10 (the least 4.3), below the target. Two styles reach the letter at twenty, in 3 or 4 games of 100.

## 26 December 2026: draft 34, a door that locks, four kinds of company, starting again

- **What a player said**, passed on by Andy (19:30): "it would be interesting if you got to choose the type of software company, and also if you get an offer to sell your company you can then start all over again with that money and keep increasing yr wealth", and "the data breaches and the fact you can't do anything to avoid them and that was what eventually ended the game for him". Andy chose all three together (19:33) and "Just build it As soon as possible" (20:02).
- **The player was right about the breaches.** In the simulator every game had one, even with no holes at all, and nearly every lost game was lost after one. Now a scanner and fewer than ten holes lock the door, holes come every day, and one time in five somebody clicks the link. The other reading, a door that never opens, was not taken: people let attackers in too (SCREEN.md, C33).
- **A careful first company can be won.** That is outside the target that every way of playing loses one game in ten. Andy was told so before the go. The difficulty moves to the companies after it: the rival is quicker each time.
- **One difference for each kind.** A bank: users pay half as much again, a breach costs twice. A games studio: four times the crowd, gone twice as fast. Office software: jobs pay half as much again, and every third paid job brings back a small one for nothing. An app: none of these.
- **The fortune is the score, and safe.** What a company ends with goes in when it is sold, or when the agents let the founder go. At most 25,000 of it can go into the next company. The other reading, that all of it must go in, makes one bad company the end of everything.
- **`new` with a seed alone is as it was**, so that no older answer changes. The page always gives a kind.
- **The simulator** (90 days, 24 games, lost of 100: four people; four with agents; six with agents). First company: app 0, 0, 0; bank 0, 0, 0; games studio 12, 50, 4; office software 4, 8, 0. Later ones: the second app 0, 0, 0; the fourth 0, 29, 79; the third bank 4, 0, 4; the fourth 4, 4, 38; the third studio 8, 50, 0; the third office company 4, 4, 0. With no defences 88 to 100. A careful company has about five who try the door, one click and half a breach in a game.
- **Cases**: chunks 57 to 59, 248 inputs, in `cases-company`, with a lane of their own (`lights-out-agree-company`). No older case changes on purpose. Criteria AC-86 to AC-90.
- **Tickets**: T-047 is the rules, `new` and the view. T-048 is the page.
- **Bots**: with an engine that knows the kinds, every way of playing is an app, the first company, and there are 34 more: three careful crews in each kind, first, third and with no defences, and one with 25,000 put in.
- **Budget**: Andy raised the day to $400 (20:04). The agreement runs beside T-046, in folders of its own.
- **Agreed first time**: 49 chunks in 1 hour 28 minutes, $44.56; no case in dispute, and none of the 3,048 older answers changed. **T-047 (rules) passed first time**: 3,296 of 3,296, 10 minutes, $0.83 (PR 88). **T-048 (page) passed first time**: 19 minutes, $2.24 (PR 89). **T-049 passed first time**: 8 minutes, $0.29 (PR 90). It puts right three sentences that said the wrong thing; one of them because T-048 asked for it (money back in a bank). **Draft 34 cost $47.91 in all.**
- **Bots** (300 games of 90 days, 166 styles; lights-out-holdouts, `notes/bots-draft-34`): **too easy for a careful player.** Of 100 games as an app the average style loses 19, where it was 39; the patient styles that do not sell lose 4, where it was 23. Pressing the first answer on everything loses 15, where it was 81, so the catch in the offers now costs money and not the game. With no defences 59 to 100 are lost. The third company is hardly harder but for an app with agents (22 and 10). Office software brings 76 to 160 small changes in a game. My simulator had shown the easy first company, but its games studio and its later companies lost more than the engine's do.
- **A way to make it harder, tried in the simulator only** (12 to 16 games each, so rough): the chance that somebody clicks the link is 10 in 100 plus 10 for each person or agent on the staff. Lost of 100: pressing the first answer on everything 37, four people 0, four with agents 0, six with agents 12; the third company 8, 50 and 41. Not in any specification: Andy chooses after playing.

## 27 December 2026: draft 35, breaches that do less and come more often, insurance, and later companies that are harder

- **What Andy said** (all 27 December): "Hmmmm ok are there any other knobs we can tune? Clicking more often for larger teams won't work for a bot" (08:16), so the idea above was dropped; "Later companies should definitely be harder, maybe the breaches happen but less severe, or harder with less human staff" (08:20); "What about the addition of insurance for data breaches?" (08:38); "Can we tune them to be about the same?" (08:39), of the four kinds; and "You have my go" (08:57), for one paid run of about $45 to $50.
- **A locked door is no longer nearly safe.** Six in ten of those who try it get in, where it was two, and they do half the damage. The other reading, fewer breaches with all of the damage, is what draft 34 did, and it was too easy.
- **Too few people, more damage.** Each person short of three adds a quarter. The founder counts, and agents do not: a company run by agents alone has nobody to notice.
- **They have heard of you.** Each company after the first adds a fifth. The source for this one is weak (`SCREEN.md`, C39), and the page's sources say so.
- **Insurance is a control and not a card.** A card would make "yes" the bright answer. It pays half, and nothing when the door was open. In the simulator, taking it before there is about $10,000 in the bank loses more games than it saves. The page does not say so: that is for the player to find.
- **An agent with the keys leaves the door open.** Ten more holes after each of the three harmful asks. It is what makes the first answer on everything a bad way to play: 1 to 18 games lost of 100 before, 23 to 36 with it, in a first company.
- **The kinds are nearer to each other.** A bank's users pay a fifth more (was a half), a studio gets twice the crowd (was four times), and office jobs pay two fifths more (was a half).
- **A mistake in the simulator, mended.** Its "first answer on everything" answered each offer twice, was refused, and so skipped the offers. The numbers given for that way of playing before 08:56 were wrong. The engine's own bots were right.
- **The simulator** (90 days, 60 games, lost of 100: app, bank, studio, office). Three careful crews together, first company 1, 0, 3, 4; third company without insurance 23, 22, 20, 15; insured from $10,000 16, 13, 10, 17 (tried before the rule about the keys). Everybody but the agents let go on day 40, first company 26, 31, 33, 15. The first answer on everything, first company 35, 23, 26, 36, third 95 to 100.
- **Behind a member, `cover`**, that `new` gives with a kind. A game without it is as it was, so no older answer changes on purpose.
- **Cases**: chunks 60 to 62, 263 inputs, in `cases-cover`, with a lane of their own (`lights-out-agree-cover`). Seventeen good new games with a kind moved there from chunk 59, because they now have `cover`. Criteria AC-91 to AC-95.
- **Tickets**: T-050 is the rules and the view. T-051 is the page.
- **Bots**: with an engine that knows insurance there are 40 more: three careful crews in each kind, first and third, insured from $10,000; everybody but the agents let go on day 40; the first answer on everything in each kind, first and third; and one insured from day 1.
- **Agreed first time**: 52 chunks, $58.83, 68 minutes with two lanes at a time, each in folders of its own; 263 new answers and none of the 3,279 older ones changed. 13 older cases split at first (12 of them on how the harness wears, chunks 41 to 43) and fresh readers settled them as before: the next specification should say that more clearly. That is $9 to $14 more than Andy had been told, and Andy was told so.
- **T-050 (rules) passed first time**: 3,542 of 3,542, 10 minutes, $0.91 (PR 92). **T-051 (page) passed first time**: 16 minutes, $1.63 (PR 93). It did not read the specification in full and played only a bank in the browser, and said so. I read every new sentence. **Draft 35 cost $61.38 in all.**
- **Bots** (300 games of 90 days, 206 styles; lights-out-holdouts, `notes/bots-draft-35`), games lost of 100. A careful first company: 0 to 2.7 in every kind, as meant. A careful third company: four people and agents 34 to 45 (was 1 to 22), six people and agents 12 to 24 (was 0 to 10), four people without agents 2 to 13 (was 0 to 1). Everybody but the agents let go on day 40, first company 40, 47, 45, 14. The first answer on everything, first company 29, 27, 23, 21 (an app was 15), third 98 to 100. Breaches a game 2.1, where it was 0.5, each about half as bad.
- **Insurance is a bad buy in a first company and a good one later.** In a first company it saves no game and costs 3,000 to 39,000 of the money at the end. In a third it saves games in 11 of 12 careful crews: a bank with four and agents 34 to 20. The simulator had said it about pays for itself in a first company: it does not.
- **`balance.mjs`** counted a game with no breach as one with a harm of 0; the harm is now the mean over breaches.

## 27 December 2026: draft 36, two surprises for each kind of company, and some of the founder's own money

- **What Andy said** after playing draft 35: "What would be good is if on say your second company, if lights go out you can inject more cash from your fortune to keep it going" and "I think I'd like to increase the random invents similar to the famous person. Maybe tweak them to the type of company." (17:59). Andy chose both, in one paid run of about $65 to $70, at 18:23.
- **The rescue is $10,000, once in each company.** The other reading, as much and as often as the player likes, was tried in the simulator: with three of $25,000 no careful third company was ever lost, and later ones are meant to be harder. It is not kept for the second company on: the first has no fortune, so it never comes up there.
- **It is asked when the money runs out, and not before.** One hour more is played with a card. The other reading, a button to press at any time, would let a player top a company up, and is one more control to find.
- **Eight surprises, two for each kind**: an app taken down by a robot, and a redesign; a bank that pays twice, and a billionaire by mistake; a famous streamer, and a bug that lets players fly; a form with 300 questions, and a customer's spreadsheet. Each has a real source from the last six to nine months (`SCREEN.md`, C40 to C43).
- **What decides them is in the view for six, and luck for two.** The first answer is the daring one, as Andy asked on 26 December: one option stays highlighted, and carries a risk.
- **What comes of it is known the same evening.** The other reading, days later, would be nearer to life, but the player would have forgotten the cause.
- **They come beside the four offers and not in their place.** From day 10, half the days, never within eight days of the last and never the same one twice running: seven or eight in a game of 90 days.
- **Behind two members, `surprises` and `rescue`**, that `new` gives with a kind. A game without them is as it was, so no older answer changes on purpose.
- **The simulator** (90 days, 100 games, lost of 100: four people, four with agents, six with agents). A careful first company 0 to 6 as an app, a bank or office software; a studio with four and agents 13 to 16. A third company with one rescue 0 to 21, and about one in four of them used it.
- **The harness** (section 5.18): how it wears is said more clearly, because 12 older cases split on it last time. The meaning is the same.
- **Cases**: chunks 63 to 66, 312 inputs, in `cases-surprises`, with a lane of their own (`lights-out-agree-surprises`). Nineteen good new games with a kind moved there from chunk 62. Criteria AC-96 to AC-100.
- **Tickets**: T-052 is the rules and the view. T-053 is the page, and gives the other page a headline and a tone for the end of each surprise, old and new, so that it can say them large.
- **Bots**: with an engine that knows surprises there are 28 more: three careful crews in each kind that dare everything, and nothing; and a third company with a fortune of 50,000, careful and pressing the first answer.
- **Agreed**: 56 chunks, $99.08, about 107 minutes in all. The 312 new answers were agreed first time ($13.18, 24 minutes) and are the same as the simulator's. None of the 3,523 older ones changed, and nothing was handed back; two cases of chunk 62 split at first and fresh readers settled them. That is $30 more than Andy had been told. The older chunks cost $86 where draft 35's cost $45: the change of words in sections 5.18, 6 and 7 made the checker have about half of the older cases read again, and one run cut off at $12 lost about $5 of reading. I stopped at $85 and asked; Andy said "Yes, up to $120" and "Just run until complete" (20:38). **Next time**: say the cost of the older chunks as a range up to twice the last one, and leave out of a specification every change of words that is not needed.
- **airlock finding 36**: with two sets of folders whose ledgers have a common past, a new run can be given a number that its ledger already holds, and airlock then refuses to start it. The operator's script steps over it. Nothing was lost.
- **T-052 (rules) passed first time**: 3,835 of 3,835, 15 minutes, $1.32 (PR 95). It did not read the older sections of the specification, and said so.
- **Bots** (300 games of 90 days, 246 styles; lights-out-holdouts, `notes/bots-draft-36`), games lost of 100. **The rescue does what it was meant to do, and does not save a careless company.** A careful third company whose founder has 50,000: four people with agents 9 to 27 (31 to 48 without a fortune), six people with agents 1 to 7 (13 to 23), four people without agents 0 to 4 (1 to 15). It was used in one careful game in five, and two times in three the company was still going at the end. The first answer on everything still loses 90 to 98.
- **Surprises**: eight in a game. A careful first company loses 0 to 6, much as before. Daring is a gamble: 57 to 67 in 100 go well. Always daring costs a games studio with agents 10,000 to 28,000 of the money at the end, against never; it is worth 2,000 to 12,000 to office software, and about nothing to an app or a bank. For a careful player who reads the card, office software and a studio gain the most.
- **T-053 (the page's words) passed first time**: 3,835 of 3,835, 24 minutes, $2.90 (PR 96). It said that it had not read `ACS.md` or all of `SPEC.md`, and that it had seen the bad end of only five of the eight surprises on the page. I read every new sentence against the rules' tables. One small thing is wrong, and waits for the next version: when a bank asks for its money back and it goes well, the good name falls by 5 and the page's line gives no reason (`movesName` in `src/landedwords.ts` leaves that case out).
- **Whole cost of draft 36: $103.30**: the agreement $99.08, the tickets $4.22. That is nearly half as much again as the $70 first said.

## 27 December 2026: what the older chunks cost, looked at again

- **The $12 limit cost about $15 in draft 36, not the $5 written above.** The lane `lights-out-agree` reached it twice and was started again each time: two pairs of readers cut short ($7.80), 17 checkers paid for twice ($1.98), and one more pair of readers than the cases needed. `airlock resume` could not carry it on, because `hard_usd` was the same as `ticket_usd`. It is now $20 (Andy, 27 December).
- **The sentence about the harness (5.18) had most of the 1,300 or so listed cases read again.** The rule for the next draft is in `README.md`: change no words of an older rule unless its meaning changes.
- **Every lane starts readers of its own**, if only for the 10% sample. Draft 35 had 19 cases to read again and cost $45. The proposal is `docs/specs/2026-12-27-airlock-one-pool-for-every-format-design.md`.

## 28 December: two tickets that tidy the engine

- **T-054** splits `src/bench.ts` (2,741 lines), makes a job in one place where 14 did it by hand, and takes out what nothing uses. **T-055** names the tests for what they test and cuts the README to about a third. Neither changes a rule or a word, so there is no new draft, no agreement and no stubs: the 3,835 hidden tests that are there check them. The page's words are not in the hidden tests, so T-054 has the worker compare them before and after. Andy tapped "Run both now" (14:54, about $3 to $6, $5 a ticket). The thread that wrote them reads each result before it is merged.
- **Both passed first time.** T-054: 3,835 of 3,835, 15 minutes, $1.13 (PR 106). `src/bench.ts` is 520 lines; the rest is in 13 files named for what they do, and jobs are made in `src/jobs.ts`. The worker's comparison, 43,000 lines of names, news and card words, was the same but for the six names it was to take out. T-055: 12 minutes, $0.56 (PR 107). 940 tests before and after; `README.md` went from 38 KB to 10.5 KB. **$1.69 in all**, against the $3 to $6 first said. The thread that wrote the tickets read each before it was merged, and mends two wrong references to `SCREEN.md` in comments itself.
- A ticket that changes no rule is cheap: no agreement, and the hidden tests that are there do the checking. What they do not see is the page's words, so such a ticket needs a comparison of its own.

## 28 December: twelve agreement lanes become one

- Andy chose it, after the trial of airlock PR 79: "Yes, move it first", before draft 37 is built. airlock now keeps the agreed answers when an answer format has only grown, so a new feature needs no lane of its own.
- **Moved, not changed.** All 56 chunks are in `cases/` and `answers/` of `lights-out-holdouts`, each with the content it had. All 3,835 agreed answers fit the one format, which is draft 36's. No hidden test changed.
- **Limits**: $50 a run and $65 at most, since one run does what twelve did. The trial of 49 chunks would have cost $37 to $40 with nothing cut off.
- **The first version in the one lane samples 1 case in 5**, not 1 in 10, of those the checkers leave out. After draft 37, take `sample: 0.2` out of `lanes.yaml`.

## 28 December 2026: draft 37, answers that go wrong should hurt, and say why

- **What Andy said**: a careless pick should really hurt, and "I think that should definitely come in on the second or third company." (10:19); "I think it's important that when it does go wrong that the player understands what has happened and why" (10:47); and "Can we split them into multiple tickets?" (19:55). The go for the paid run came at 22:56 the same day, "Bigger still: the next version", as the real test of airlock 0.7.0.
- **From the second company, not the third.** A daring answer that goes wrong costs 3,000 dollars and 5 of the good name on top in a second company, 4,000 and 10 in a third, and so on, to 8,000. The first company stays as gentle as it was.
- **Only a daring answer that goes wrong.** The other reading, that every wrong choice costs more, would also punish somebody who reads the card and is unlucky with their servers. Luck still plays a part in two of the twelve.
- **The card says so before.** From the second company on, the extra is written beside the daring answer. On an agent's ask it is the same line whatever is asked for, so it gives nothing away.
- **The news says what it cost in all**, in a `wrong` of its own, in a first company too. The older items are left as they were, so that no older answer changes. The reason is one line for each of the twelve words, and names what was on the card.
- **What sank it** is three sums: thieves, wrong answers and the agents' promises. The other reading, a list of the worst days with their dates, needs the game to remember events, and was more to read at the end than anybody would.
- **Harder third company**: each earlier company makes a breach 40 in 100 worse (was 20), a bank's users pay half more (was a fifth), office jobs pay 30 in 100 more (was 40).
- **Behind a member, `toll`**, that `new` gives with a kind. No words of an older rule were changed.
- **The simulator** (20 games, two crews, four kinds; lost of 100: reads the cards, always the first answer, always the second, a mix). First company 4, 3, 4, 3; second 6, 21, 12, 11; third with a fortune 29, 72, 42, 41.
- **Sources**: `SCREEN.md`, C45: a study of how people approve what AI agents ask, and one of how a respected firm is judged for its own mistakes. How much more it costs is a guess, and C15 says so.
- **Cases**: chunks 67 to 69, 209 inputs, in the one folder and the one lane, with `toll` and `wrong` added to the one format. The 21 good new games with a kind in chunk 65 get a `toll` in their answers, so they are real cases that the checkers have to find. Criteria AC-101 to AC-104. Chunks 68 and 69 hold no answer that goes wrong, so that the first ticket can be tested before the second is built.
- **Three tickets**: T-056, the sums and the harder numbers; T-057, the answers that go wrong; T-058, the words. They run one after another.
- **Bots**: with an engine that knows `toll` there are 108 more: three careful crews in each kind, in a second, third and fourth company with a fortune, who read the cards, or always press the first answer, or always the second.
- **From play, the same evening**: a player read "It adds up now. It brought 2 chores." and could not tell what it meant, or that it was the end of the spreadsheet event ("Ok that wasn't very obvious that it was related to the spreadsheet event"). So B17 now asks every end of a surprise to say what it is the end of, in plain words, in every game, and "chores" goes from those lines. It is in T-058. No rule and no case changes.
- **And the bad end of the same event**: "final_FINAL_3?" and then "It's not a great joke, could be much better". The file name goes. The bad end now says that nobody had time to do it properly, and that the spreadsheet adds up to a different number each time. Headlines have to be understood without the card too.
- **Then the whole event**: "Not sure that's very funny". A new story was offered, and "That's definitely better" was the answer: one customer has rebuilt the product in a spreadsheet of 40 tabs, one of them called "DO NOT TOUCH", that only Keith understands. Well, Keith goes on holiday; badly, somebody touched the tab and Keith has resigned; said no, Keith is promoted. It replaces the "different number" joke of the line above. The bad end still says why: too many jobs were waiting. The rule and its numbers are the same.
- **The quality stage is on** for the three tickets (`docs/guidelines.md`, files of 800 lines at most, a review by a model), for the first time.
- **T-056** passed: $2.22, two attempts, 24 minutes, lights-out PR 111. The first attempt met every criterion. The second was the quality stage's: `src/game.ts` was over 800 lines (1,092 of them old), and the worker moved the rules of a well-formed game into `src/wellformed.ts`. The review found a real fault that no test saw: the page would have said that every office job "came at a lower price", because its stand-in for the game leaves `toll` out. What the review found in `src/` is now in T-057 and T-058.
- **T-057** passed first time: $0.95, 16 minutes, lights-out PR 112, all 4,048 hidden tests. The review's three findings are in T-058.
- **`src/browser.ts` is left out of the size limit** for now. It has 1,154 lines, and T-058 has to change it, but what a worker moves out of it would fall under the test coverage of `check.sh`, which touches no browser and which a worker may not change. To be put right by hand, or that page retired.
- **T-058** passed first time: $2.72, 26 minutes, lights-out PR 113, all 4,048 hidden tests. The worker did not list every sentence it changed, though it was asked to; the pull request's changes to `src/landedwords.ts` and `src/tollwords.ts` have them. The review's five findings are one thing written in several places: the page's own copy of when a `wrong` follows an item, the three harmful asks, the daring answer of each card, three comments that do not sit on what they describe, and a daring button that falls back to the spreadsheet's for a word it does not know. They go into the next ticket that touches those files.
- **The bots** (354 styles, 300 games of 90 days each, $0; `notes/bots-draft-37` in the hidden tests' repository). Lost of 100, three careful crews, over the four kinds: second company, reads the cards 1 to 4, always the first answer 31 to 47, always the second 3 to 7; third, 17 to 30, 56 to 80, 29 to 42; fourth, 42 to 55, 70 to 94, 54 to 84. A first company with no kind is the same to the last number in all 132 styles. Reading the cards is best in all 12 places, though not for every crew: four juniors without agents do up to 4 in 100 better with another answer in six places.
- **The whole version**: $54.56 (the agreement $48.67, the tickets $5.89), 3 hours 20 minutes, against $60 said and a stop at $80. airlock 0.7.0 ran the agreement and three tickets with nothing handed back.
- `sample: 0.2` is out of `lanes.yaml` again.

## 29 December: shorter cards

- **From play**: "My only issue is that these cards now say quite a lot. Maybe too much to read" (Andy, 09:00, on the drawn page of draft 37). The page's own notices were cut the same morning. The cards' words are the engine's, so **T-059** cuts those: 40 words at most for a card, 14 for an answer. The words are written in the ticket, because they are what a player judges.
- **No new draft and no agreement**: no rule and no view changes, and the hidden tests do not see the page's words. The two limits go into `SCREEN.md` with the next draft, since a change of the specification has the older answers looked at again.
- **"Reputation"** everywhere, as at the top of the screen, and no longer "the good name" in half of the sentences.
- **T-059** passed first time on airlock 0.7.0 as released: $1.33, 16 minutes, all 4,048 hidden tests, lights-out PR 115. The longest card is 40 words, the longest answer 13. Three sentences differ from the ticket, for good reasons: the spreadsheet says "a small job if at most 2 wait", which is what the rule counts; the rescue's second answer has one "if"; and the door is said in fewer words.
- **Left for the next ticket that touches these files**: the warning about keys on an `ask` was to be shorter, and lives in `src/companywords.ts`, which the ticket did not name; which asks do harm is written in `src/offers.ts`, `src/offerswords.ts`, `src/cover.ts` and `src/companywords.ts`; the two answers of a surprise still take "the first is the daring one" from their order; casts and fallbacks in `saidSurpriseCard`. And `src/tally.ts` now gives "an agent did harm" for the `server` ask too, which costs money and no reputation by itself, so in a first company it can stand beside the true reason for a fall.

## 30 December: draft 38, more events of its own and four choices about the AI

**From play and from reading the words**: "We need a bit more variation in random events for each type of company"; "random events involving agents would be fun, good if backed by research"; "I wonder if some of them can happen without a decision, or one decision then has a few more consequences after"; "We should also make the setting ai limit a decision at least once"; "surely it should be x amount per job". The words of all 17 events were read line by line before the rules were written: "I am happy with all of those now".

**What is in it** (SPEC 5.37 and 5.38, SCREEN A25, A26, B18, B19, C46 to C51, AC-105 to AC-114): 17 new events, seven that just happen and ten decisions; none comes twice until all have come; twelve come back five days later. And four choices about the AI: the best with no limit, the best with a limit on each job, the AI picked by the job, the cheap one for everything.

**Choices I made, with the other reading:**

- **A limit on a job counts the work done on it**, not the hours an agent was paid for. The other way, a slow AI would hit the limit sooner on the same job, which nobody would guess.
- **The reply to all costs $600 and the thank you brings $3,000**, as the agreed words say. The simulator had tried half of that; the words win.
- **Two events need two agents** (the vows and the thank you), and the critic needs a person on the team. Otherwise the story has nobody to be about.
- **An event comes back exactly five days after it landed.** The day it lands does not count as one of the five.
- **A headline shortened** to five words: "Thank you from the shop".
- **`new` with a kind gives the new members**, so every new game on the page plays draft 38. Games kept from before play on as they were.
- **Six tickets, one after another**, not side by side: the events use the news and the end of the day that the ticket before them changes. The first gives new games an empty bag that nothing looks at until the second, so that the 23 older inputs that make a game with a kind change once.

**Added at midday: the rival asks again** (SPEC 5.39, SCREEN A27, B20, C52, AC-115, AC-116). From play: "if an offer to buy the company is rejected then another offer never comes in and then it eventually goes bust". Both halves were looked at. An offer comes once in a company: true. The refusal is what sinks it: not so; without the copying that follows, as many went bust in the simulator. A long game gets harder, and after a refusal the only good ending left was twenty lights-out days in a row. Asked, the answer was: the rival comes back about every 30 days, and the price moves with how well the company has kept up.

- **The first offer pays what it did**, 90 dollars a customer. One that comes back pays 120 to a company level with the rival, down to 60. In the simulator a first company does better by waiting about half of the time, and a later one mostly worse, but it has a way out. The other reading, a price that follows the last one, would let the sum run away in a long game.
- **It shares its draw with the other big moments**, so it comes at 30 days or a few more, never to the day.
- **A second refusal copies nothing more**: the rival gains no faster than after the first.

**The inputs**: chunks 71 to 78, 581 inputs. The answer format grew and lost nothing; it is committed before any chunk is agreed on it. Chunks 71 to 73 hold no `bag`, so the first ticket can be tested alone; chunk 74 lands none of the ten decisions.

**Marks for the map**: three files, for the events, the AI and the offer, written before the agreement run. By the rule for marks, all three changes touch only games that have the new members, and no older input has them. So all three mark only the making of a new game, and the refused inputs: about 15 in 100 of the older tests. What to look at afterwards is how many older tests the checkers list against that.

**Left out on purpose**: the tidying of older sentences in the specification (the sign of `users` in two tables, a breach's bill of 0 against `owed`, 2200 against 5000 in the introduction, "eighteen things" in 5.3, `level` on an applicant's card, the example in A9, four case titles). Rewording an older rule has every older answer it touches read again, and draft 36 showed what that costs.

**The go, 30 December 20:53**: "Yes, build it tonight, about $85", with a stop to ask at $97, and "make sure airlock is fully up to date and we will be using all new features". airlock on the Mac is at `e3ffecf` (0.7.0 and the five changes after it: the reviewer's findings go back to the worker, a declined model is named). `airlock features` was read line by line for both lanes:

- **`sabotage` is on for the ticket lane**, two criteria a ticket, at most $0.40 each. It only reports.
- **`lessons` is on**, with `lessons.md`: the advice on small steps that every ticket repeated, and what the fault in T-056 taught (a new kind was left out of a list that names the others). The section is out of the tickets.
- **A gate now names only the ticket's own criteria.** The 99 older ones are carried from the ledger, as T-059 delivered them, so nothing less is judged, and the saboteurs try what is new.
- **Left off, with reasons**: `footprint` (the project does not hide airlock), `packages` and `lock` (no dependencies), `web_search` (a similar game is on the web), `allow_workflows` (a worker must not change the checks), `credential.command` and `agree.image` (not needed).

**The answers** (30 December, 21:02 to 23:16): $65.49. 1,035 cases read by both readers, 581 new and 454 older, without one disagreement. 23 older answers changed, all of them inputs that make a game with a kind: c65-041 to 045, c65-047 to 062, c69-022 and c69-025. My guess of the cost was too low, so the limit for the whole version went from $97 to $110, asked and agreed.

**The map, first of two trials**: the marks picked 616 of 4,048 older tests (15 in 100) and missed none of the 23. The checkers listed 26, the 23 among them. So the marks were safe, and the checkers picked far fewer.

**T-060 was handed back, and the reviewer was right**: $4.07, 34 minutes, all 103 criteria met. The worker had left the new `spend` card out of what the pages draw, because the drawn page had no words for it and the ticket forbade any change there. So the engine dealt a card that no player could see. The reviewer called it a high fault; the worker disputed it, as the ticket told it to do what it did.

- **The ticket was the fault, so I mended the work by hand** (lights-out PR 121): the card is shown, with its words from SCREEN B19. The other reading, to merge it as it was and let T-065 mend it, would have delivered a fault that a reviewer had found.
- **T-061 to T-065 now say it**: never keep something from the player for want of words, and `game/cards.ts` may get the few lines it needs. `lessons.md` has it too.
- **AC-105 to AC-108 are in T-061's gate**, since a ticket that was handed back does not count as delivered and its criteria are not carried. Once T-061 is delivered they are.
- **For airlock**: an agreement run is refused while a ticket's gate names criteria whose tests that very run would write; and a ticket that ends on a disputed finding is written down as `attempts_exhausted`, which is not what happened.

**T-061**: $3.21, 54 minutes, three attempts, all 105 criteria met. The reviewer sent six findings back and the worker mended them all. The two that mattered: it had built the whole of T-062 and T-063 as well, and it had typed prices into the words of the cards.

- **The browser tests failed on GitHub**, for the bank and for office software: the first event of the test's company is now a new one, with no source on the page (T-065) and no outcome (T-062). Those tests run on a pull request only, so no worker sees them. I had the test look for an event that has its source (lights-out PR 123): it tests what it did, and the new events join it when T-065 gives them theirs. The other reading, to merge with the failure and mend it at the end, would have hidden any other failure until then.
- **Saboteurs**: one of two caught. The one that got away: a `spend` card answered with another choice while the free AI of `trial` runs should end the trial, and no hidden test plays that. The code does it right. A case for the next draft.

**T-062**: $3.71, 36 minutes, two attempts, all 108 criteria met, both saboteurs caught. One fault sent back and mended: the reasons for a change of reputation did not know the ten new decisions. The reading of the whole project ($1.08) found nothing high. Its small findings, and those left from T-061, are the first commit of T-063, which works in the same files.

**T-063**: $1.76, 27 minutes, two attempts, all 109 criteria met, its saboteur caught. Sent back for `src/rules.ts`, one line over its limit, and for a sum worked out in a third place. T-064 now begins by moving the numbers of the surprises into a file of their own, since it would have run into the same limit.

**T-064**: $3.53, 66 minutes, seven attempts, all 111 criteria met from the first, both saboteurs caught. About $2 of it was my doing. I had asked for the numbers of the surprises to move out of `src/rules.ts` and be passed on from there, which the script that joins the pages cannot read. The worker moved them back and forth, and disputed the last finding rightly. Handed back once; told to undo the move, it passed. The reviewer also caught tests of the price that used an example where the old and the new price are the same.

- **`src/rules.ts` is at 793 lines of 800.** T-065 adds nothing to it. Splitting it needs a change to `scripts/bundle-modules.mjs`, by hand, before the next draft.

**T-065 ran out of its money**: $4.94 in one attempt of 21 minutes. The ticket was too large: seventeen events' words, the AI choices, the rival, the sources and six small leftovers. Only the leftovers were committed when it stopped, and airlock keeps nothing of an attempt that ends over its budget, so there was no branch at all.

- **The work was rebuilt for nothing**: the run's record holds each of the worker's 153 commands, and replaying them in a sealed container from the same commit gave the same files. It was one check short of the end.
- **I finished it by hand** (lights-out PR 127), in place of splitting it into two or three new tickets for about $10 more. What that loses is the reviewer and the saboteurs, so I read the whole change myself and wrote the tests for the new words, which the worker had not got to. The hidden tests judge rules, not words, and are run on main afterwards.
- **What the read and the checks found**: the page still said "tokens" and "model" in a game with the new AI choice; the drawn page would have lost the reason for a fall in reputation, and its large notice no longer said why a wrong answer went wrong. The specification says that the story has the reason already, but that notice shows no story. So the engine still gives the reason, and only a page that shows the story leaves it out. The other reading, no reason at all, breaks what was asked for: that the player understands what went wrong and why.
- **For the next draft**: a ticket for words is as large as one for rules. One ticket for each kind of thing on the page, and the leftovers in one of their own.
- **For airlock**: a worker that runs over its budget loses everything, even what it has committed.

**The bots** (434 styles, 300 games each, 90 days, on 1b939d4): no error. Games lost of 100, for players who read the cards, third company: app 37 (25 in draft 37), bank 37 (30), games studio 24 (18), office software 23 (17). First companies are still lost less than 6 times in 100 by careful players. In a third company "best AI, no limit" is the worst of the four choices nearly everywhere; "by the job" is best for a crew of four, and "cheap" as good as any for a crew of six. So no choice is right for everybody, which is what was wanted, but the first answer on the card is the one that costs most later. The rival's second offer came in about half of the games and was nearly always worth taking. The tables are on branch `bots-draft-38` of the hidden tests' repository.

**T-065 is done again through airlock.** The owner did not like that it was finished by hand: "this kinda defeats the point". They chose to have it redone in two tickets. The hand-finished work came off main (lights-out PR 129), and two tickets take T-065's place: T-066 has the seventeen events, T-067 the AI choices and the rival that asks again. Four of the six leftovers are in them; the types of `saidSurpriseCard` and `wrongFollows` wait for the next draft.

- **What the tickets say that T-065 did not**: the order of the work, one look at the page at the end in place of about twenty, and what the checks on the first try found (the drawn page's list of reasons, and the notice that needs its why). They do not hold any of the code of the first try, and the workers start from main without it.
- **From now on** a ticket that runs out of its money is split or run again, or goes to the owner. It is not finished by hand.

**T-066 was handed back twice, and neither time for its work.** The first round met all 111 criteria for $3.31, and the reviewer found three medium and two low faults. airlock would not send them back to the worker, since $1.69 was less than the first round had cost. I sent them myself with `airlock feedback`, with one that I had found (it said "good name" where the page says "reputation"). The worker mended them for $0.30. Then the reviewer was stopped at its cap of $0.75 before it could write what it had found.

- **The owner raised the limits for these two tickets**: $7 a ticket and $1.25 a review. They go back to $5 and $0.75 afterwards. The other reading, to merge the mended work without a review, would have been the fault of T-065 again.
- **For airlock**: the reviewer had spent $0.63, not $0.75. Between two looks at the meter airlock adds an estimate from the size of each line, encrypted signatures included, and here it was nearly three times too high for the output. The 5-hour window had nothing to do with either stop: it stood at 3 and 4 in 100.
- **For airlock**: the rule for one more round counts on it costing as much as the last. A first round writes everything and a second mends a little: here $2.73 against $0.30.

**GitHub stopped starting jobs** at about 09:15 on 31 December: "recent account payments have failed or your spending limit needs to be increased". T-066's third round had met every criterion, and airlock took the job that never started for a failed one and sent the worker to look for a fault that was not there ($0.15). I had the run stopped.

- **The owner chose to go on without GitHub's checks for today.** So the lane is at `pipelines: ignore`, and the graph has no pipeline stage. Hidden tests, review, saboteurs and lessons run as before. What GitHub would have run, `check.sh` and the browser tests, I run by hand on each ticket's work before it is merged.
- **To put back when GitHub starts jobs again**: `pipelines: gate`, `pipeline_minutes: 15`, `{stage: pipeline}` as the build loop's last stage and `until: {pipeline: passed}`. The browser tests are to be green on GitHub before a release.
- **For airlock**: a job that GitHub never started has no steps and no log. That is for a person, not for the worker.

**T-066 was handed back a third time**, six cents short of the round it needed, with one medium finding open (a sentence written twice). A round is started only if the last worker's cost and the whole cap of a review are left, so the higher cap for a review made rounds harder to get. The reviews themselves cost $0.50 to $0.63.

- **The review's cap is now $0.85**, between the $0.75 that cut one off and the $1.25 the owner allowed. It lowers a limit, so nobody had to be asked.
- **I was wrong about `check.sh`**: the lane's build step is `sh check.sh`, so airlock runs it at every attempt, with or without GitHub. Only the browser tests are run by hand. They passed on f9daaeb, 80 of 80.

**T-066 is merged** (lights-out PR 130) as a handed-back ticket, by the owner's word: $6.57 of $7, five attempts in four rounds. All 111 criteria are met. Its last review found no fault and left four notes on tidiness, one of them medium. airlock's estimate stopped that review on its closing line, at $0.74 of $0.85, so for airlock the ticket is not reviewed, and no money was left for a round.

- **The owner chose**: merge it, or allow about $1 more for one more round. They chose to merge. Nobody mended anything by hand. Two of the four notes are now items of T-067. Two are left: a line may mix words and figures, and the page decides for itself which ends say why.
- **What it lacks**: the saboteurs and the lessons, which come after a review that passes. A handed-back ticket's criteria are not carried, so AC-109 to AC-114 are in T-067's gate.
- **Browser tests by hand** on the final version, 99919a3: 79 of 80 at the first try. One slow test ran out of its 30 seconds while six ran at once on four cores. Alone it passed twice.
- **Each review finds new notes** on a change of 1,400 lines, so T-067 tells its worker what they were.

**T-067 was handed back twice, and not for its work.** The first round met all 111 criteria for $3.05. Its review found one real fault of medium risk (the board did not say that nobody can finish a stopped job while people are at an incident, in a breach or learning) and three notes. airlock held it: another round needed $3.90 and $3.33 was left. I sent all four back with two of my own, and the worker mended them for $0.53. Then the review was stopped at $0.74 of $0.85, before it had written anything.

- **The owner chose one more round** over merging it as it is: about $1.40, within the $7. It puts right "as AIs change" and adds the panel to the test that a game with `spend` never speaks of models.
- **The review's cap is back at $1.25**, which the owner had allowed for these two tickets. I was wrong to lower it to $0.85: three of today's seven reviews were stopped by the estimate below their cap.
- **Browser tests by hand**: 80 of 80 on both versions, 00e746c and 83c47a3.

**T-067's third round** cost $0.82 ($0.13 for the worker, $0.69 for the review). The review finished, found no fault and left five notes, one of medium risk: the number of the flat-out pace is typed into the page. airlock held the ticket again, $0.15 short of one more round, so it is a handed-back ticket: $5.77 of $7, three attempts, all 111 criteria met. The browser tests passed by hand on it, 80 of 80.

**The saboteurs were run by hand** on T-067's last version (0232dad), which holds T-066's work too, since the owner asked whether that could be done. A small script on the Mac called airlock's own stage, with the lane's model, words, cap and sandboxes, on copies and with a ledger of its own. Four criteria were drawn, two from each ticket's, for $0.30.

- **AC-109, escaped, a real gap in the hidden tests**: when the bag of surprises is emptied, the one that came last may not come again at once. With that rule taken out all 4,629 hidden tests still pass. Five of them empty the bag, and in each the draw falls the same way with and without the last one. **The next draft needs a case where it does not.** The code is right.
- **AC-111, caught**.
- **AC-115, escaped by airlock's count and caught in fact**: three tests of AC-116 failed. airlock looks only at the criterion that the saboteur was given.
- **AC-108, escaped, and no break at all**: a runaway costs nothing or at least $240, so "more than 1" is the same as "more than 0".
- **For airlock**: say when another criterion's tests caught an escaped break.

**The lane's limits are back** at $5 a ticket and $0.75 a review. `pipelines: ignore` stays until GitHub starts jobs again.

**New limits for the game's tickets**, from airlock PR 90, as agreed in [the design note](../../docs/specs/2026-12-31-airlock-keep-work-over-budget-design.md). A ticket that nears $5 now sends one message and goes on, to $25 at most, with up to 12 attempts. Three attempts that bring it no further end it. The review's and the saboteurs' caps go up by themselves too, to five times their setting. Work that a limit cuts short comes back as a tested draft, and `airlock resume RUN --usd N` carries it on. Tried on the toy for $0.91; no ticket of the game has run with it yet.

**T-067 is merged** (15:28, `lights-out` pull request 132, main 618cd59) on the owner's word, since airlock had held it for $0.15. With T-066 that ends the redo. The whole of draft 38 cost about $99.50 of the $110 allowed.

**The drawn page**, `lights-out` pull request 128, was brought up to that main and played by the owner, who found two things:

- **People stood in the office all night.** When a night began from a closing drawer or card, nobody was told to go to the lift. Fixed, with browser tests for a day that ends with nothing waiting, with a choice, and with something that just happened.
- **The new cards looked like a separate thing** beside the decisions and the notices under the top bar. What just happened, how an answer went and what comes back later are now cards in the decision drawer with one answer, "Carry on", ahead of the choices.

Both are in version 0.0.411 (9f5ea58), checked by hand, since GitHub starts no jobs until its billing is put right. It waits for the owner to play and merge it. **No public release before GitHub's own checks, browser tests included, have passed.**

**Merged** (22:58, version 0.0.413, main 68d365a). The hold on a public release stays until GitHub's own checks have passed on main.

## 31 December, evening: draft 39, decisions through the day

The owner, playing 0.0.412: all the decisions appeared at the end of the day, and it was home time as soon as they were answered. "I think spread them out through the day because some things come back an hour later." They found nothing else, and at 22:58 allowed this version: about $45, stop and ask at $55.

**What it is** (SPEC 5.40): the decisions worked out in the last hour of a day are held for the night and come one at a time through the next day. Measured on main 618cd59 over 1,289 days of 40 bot games: apart from a job that waits to be read, every card was dealt in a day's last hour, up to five at once.

**What I settled**, with the other reading:

- **Held, not drawn at other hours.** The draws stay in the last hour, so which cards come and how often does not change, nor does how hard the game is. The other reading, a draw in each hour, would change every chance in the game.
- **Twelve kinds still come at once**: what is urgent (a breach, an outage, the supplier, a promise, the money running out), what needs an answer to go on (a job to be read, a server, how the AI is paid), and what has its own clock (the model, the letter, customers who make their own, a post).
- **An applicant comes at once to a founder with nobody to help.** The owner said on 26 December that nobody turning up in the first days was dull. With somebody on the staff it is held like the rest.
- **A card keeps its full stay**: what it waits is added to when it runs out.
- **The player is not told that something is still to come.** The other reading, a count of what is waiting, would bring back the pile.
- **An older game goes on as it was**, so the player sees this from the next company they start. This follows every earlier draft.

**The inputs**: 159, in chunks 79 to 81, with two gaps left by draft 38 (the bag emptied where the draw would fall elsewhere; the card about the AI in the free and the dear days).

**The map, trial 2**: the marks were written and merged before the run. They pick 681 of 4,629 older tests (15 in 100): the 36 that make a new game, and those whose input was refused. What changed and what was missed is counted once the answers are in.

**Tickets**: T-068 is the rule and its source, and T-069 the notes that reviewers left on draft 38. T-068's gate also names AC-105 to AC-116, since both tickets that met them were handed back and nothing carries them.

- **GitHub's checks are back in the loop** (`pipelines: gate`) from these tickets on. GitHub started jobs again on 1 January: main 68d365a passed its checks and the browser tests.
- **`hard_usd` is $12 a ticket for this draft**, not $25, so that one ticket cannot use up what the owner allowed.

**The answers are agreed** (run pool-86, $42.49, no disagreement, nothing handed back). It stopped at my limit of $38 with 49 cases left. The two readers that were cut off had to start again, which cost $3.87 for nothing. The owner then allowed $47 for the run and $60 for the draft.

- **I put the stop too low.** I had guessed $25 to $35, and draft 38 had cost $65. A stop in the middle of a pair of readers throws that pair away.
- **23 older answers changed**, each only by `spread`: c65-041 to 045, c65-047 to 062, c69-022 and c69-025.

**The map, trial 2**: the marks picked 681 of 4,629 and missed none of the 23. The checkers listed 31, with all 23 among them, for about $5. Another 489 were read again as a sample, and none of them differed. The same 23 tests changed in draft 38 and for the same reason, so the two trials say little about a change to an older rule. The decision is now the owner's.

**T-068 passed** (1 January, `lights-out` pull request 133, $2.23 of the $5 expected, 39 minutes, two attempts). All 114 criteria are met. The review sent it back once, with one point of medium risk and one of low, and the second review left one note about a comment, which is now item 8 of T-069. Both saboteurs were caught. One was AC-109's, which had escaped in draft 38. It stayed far below $5, so `auto_raise` has still not been tried on a real ticket.

**The browser tests and T-068** (1 January). GitHub's browser tests failed on pull request 133: five tests, nine runs over the two screen sizes. Four of them expected the old hours (a choice in the evening, an older company made without taking out `spread`), and one read the AI window's words with the clock running, which a slow computer loses. The page and the rule were right. The ticket may not touch `browser-tests/`, and airlock's own checks don't run them, so nothing in the loop could have told the worker. Choice: the tests are mended by hand in a pull request of their own (134), which holds T-068's three commits unchanged, and a new test holds that a choice in the middle of the day opens by itself and stops the clock. The other reading was to send the ticket back; but it had done all it was asked. `main` is now `1a53ed0`, all checks green.

**Bots** (1 January, `lights-out-holdouts` branch `bots-draft-39`): 300 games of 90 days for 434 styles on both drafts. The mean of games lost is 31.9 of 100, and was 31.1. Careful players are within 2 of 100 of where they were in a first, second, third and fourth company. 32 styles lose over 5 of 100 more, mostly ones that lean on one decision that now comes some hours later. The balance is left as it is. The first run was thrown away: the script puts its games together itself and had not given them `spread`, so it gave draft 38's numbers again. It gives it now, and `PART=1/4` plays a quarter of the styles, so that four runs side by side take four minutes.

**T-069 passed** (1 January, `lights-out` pull request 135, $1.42, 38 minutes, first attempt). All 114 criteria are met and all eight items are done. The review left two low notes, kept for the next version: no test reads the words the page now writes into the flat-out choice, and an older test in `src/toll-page.test.ts` holds an item of news the game can never give. AC-118's saboteur was caught. AC-117's escaped, but it changed nothing a player or a test could see: it counted the new cards a few parts of the hour later, and no card is dealt in those parts. That is the second time a saboteur's change has changed nothing.

**The whole of draft 39** cost $46.14 of the $60 the owner allowed: $42.49 for the answers and $3.65 for the two tickets. Neither ticket came near $5, so `auto_raise` and `hard_usd` have still not been tried on a real ticket. `hard_usd` is back at the $25 the owner merged on 31 December; it was $12 for this version only.

**The bots** now see only open cards, as a player does (`tools/balance.mjs`).

## 2 January 2027: an API, so that an AI agent can play

`lights-out` issue 131. The owner allowed $40; it cost **$5.41**: $0.74 for the answers, $2.88 for T-070 and $1.79 for T-071. No rule of the game changed.

- **Kept apart from the game's specification.** The API has its own short specification (branch `api` of `lights-out-spec`), its own two lanes, its own tickets (`api-tickets/`) and its own hidden tests (`lights-out-holdouts`, folder `api`). The other reading was a chapter in the game's own specification. That would have had the game's older tests checked again, for about $25 to $35.
- **The answers**: 65 of 65 agreed, one of them after fresh readers. The 62 tests from whole games are made by the game's own engine, and the hidden side was tried first on a throwaway API (all passed) and on broken ones (each caught).
- **T-070 passed on its second go.** The first was handed back as stuck, and the fault was mine: the specification didn't say what the log's hash is of before any play is accepted. One sentence in the specification, two more tests, and the second go met 12 of 12.
- **T-071 passed** with 13 of 13 in each of its four attempts. Its review sent it back three times over points of care.
- **Two saboteurs escaped**: starting again after the end of a game (now a hidden test), and a request of exactly the greatest length (now an ordinary test in `lights-out`).
- **The container was tried on the machine** before its pull request was merged (`lights-out` 142). The game's container reaches nothing outside its network, only one port answers, and a player in another container played whole games. An agent's container on an ordinary Docker network can reach services on the machine itself, so the guide warns of it.
- **Afterwards**, `airlock judge` on both lanes: the game 114 of 114, the API 13 of 13.

**A fixed step from now on**: before a game version is merged, make the API's whole-game tests again (`lights-out-holdouts`, `api/README.md`) and run `airlock judge` on lane `lights-out-api`. It is free.
