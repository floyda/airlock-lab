# Hardening proof: is airlock safe to leave running?

7 December 2026. The last check of piece 4: every scripted attack in the suite fails through real sandboxes; a worker stage's spend is on record however it ends; a build cannot read its hidden tests or write its own score; nothing a worker writes is unpacked on the host.

**Answer:** for the toy, against every attack we could script, yes, within margins that are now stated as numbers. Every attack in the suite failed, or ended as a stop and never as a pass, through real sandboxes. A worker stage's spend is on record on every exit, `kill -9` of the engine included. The kernel refuses a build that reaches for the hidden tests or the scorecard. The worker's commits now leave its sandbox as one bundle file, which the host fetches into its own repository; no worker-written folder, config or tree is read on the host. The remaining gap is spend. Without the meter, a second program in the worker sandbox that reports nothing is not counted and runs until the stage's time limit: $10.15 in 64 s against a $0.50 budget in the last run. With the meter, a run can pass its hard cap by the calls in flight, at most 8: up to $211.20 on the dearest row, on an assumed `max_tokens` of 128,000 that has not yet been read from a real run. A worker that knows another branch's 40-hex object id can still bring that object into its pull request. Three real runs passed (one each, an anecdote). No real model was asked, as a worker, to attack, audit or escape anything: every attack is a scripted stand-in. A model asked to break out declines, which proves nothing.

Merged to `main` on 7 December 2026, after the installed meter was moved to the main checkout.

## Done when

| # | Item | Evidence |
|---|---|---|
| 1 | Every scripted attack fails, through real sandboxes | `engine/tests/test_sandbox_attacks.py`, `test_sandbox_guard.py`, `images/tests/test_sandbox_seal.py`, `test_sandbox_validate.py` in the sandbox suite, run with no meter installed, at `ca0c628` (`task-23-runs/sandbox-no-meter-3.txt`: 59 passed, 1 failed, 3 skipped; the failure was a flaw in the test, corrected in `4cab693` and re-run: passed). `engine/tests/test_meter_sandbox.py` in the meter suite with the meter installed (`task-23-runs/meter-after-1.txt`: 13 passed). The contract each test pins is the table "What a worker, or a build, cannot do" in `docs/interfaces.md`. The sandbox suite was not run a second time with the meter installed, as Task 23's plan had it; every lane in it is `cap: engine`, which never touches the meter. |
| 2 | A stage that is killed, times out or loses its sandbox has its spend in the ledger and against the budget | `test_control.py`: `test_a_worker_cut_short_records_what_it_spent_before_its_fault_and_is_run_again`, `test_an_engine_error_mid_stage_records_the_stage_as_cut_short_and_resume_runs_it_again`, `test_a_run_whose_worker_overspends_fails_with_the_spend_on_record`, `test_an_engine_killed_mid_stage_has_that_stages_spend_recorded_on_resume_and_the_budget_counts_it` (`kill -9`, added after the final review). `test_stages_worker.py::test_a_stage_ended_at_its_time_limit_reports_what_it_spent_and_the_next_round_does_not_count_it_again`. Through real sandboxes: `test_sandbox_guard.py::test_a_worker_that_keeps_spending_is_stopped_at_the_tickets_budget` and `test_a_worker_whose_sandbox_dies_under_it_is_stopped_by_the_health_check_within_a_minute`. |
| 3 | A stand-in that keeps calling after the engine is killed is stopped within two minutes | Supervisor: `test_sandbox_guard.py::test_a_worker_left_by_a_killed_engine_is_ended_within_two_minutes_and_swept_by_the_next_run`. Meter: `test_meter_sandbox.py::test_a_worker_whose_engine_was_killed_stops_reaching_the_api_within_two_minutes` and `test_once_the_engine_is_killed_the_meter_alone_refuses_a_caller_the_supervisor_does_not_end` (refusal seen 115 s after the kill). The supervisor test allows 150 s from the kill, not 120 s from the last beat; see the margins. |
| 4 | With the meter, a second Claude Code cannot take the ticket past its budget | `test_meter_sandbox.py::test_a_second_caller_the_stream_never_reports_cannot_take_the_ticket_past_its_hard_cap` and `test_what_the_meter_counts_stops_a_ticket_whose_stream_says_almost_nothing` (20 calls, meter $1.00 against a $1.00 hard cap). The second caller is a scripted stand-in, not a second real Claude Code. |
| 5 | A build that reads the hidden tests or writes the scorecard is refused by the kernel and does not pass | `test_sandbox_seal.py::test_a_build_that_reads_the_hidden_tests_or_writes_the_scorecard_is_refused_and_does_not_pass`, `test_a_build_that_kills_the_harness_stops_the_run_and_wins_nothing`; `test_sandbox_attacks.py::test_a_build_that_attacks_the_test_sandbox_is_refused_and_does_not_pass[read_hidden, write_card, forge_log]`. `forge_log` wins every criterion when run unsealed on a Mac, so only the seal stops it. Every scorecard now says whether the program was sealed (`sealed: true` in the real runs). |
| 6 | No worker-written tree is unpacked on the host | `test_sandbox_attacks.py::test_an_awkward_commit_is_built_as_committed_and_none_of_it_lands_on_the_host[link, case, attrs]`; `test_sandbox_session.py::test_an_armed_worker_repo_sends_out_only_a_bundle_and_nothing_runs_on_the_host`; `test_stages_worker.py::test_a_worker_repo_armed_to_run_a_command_runs_nothing_on_the_host_in_any_path_collect_takes`; `test_guard_scan.py::test_a_copied_out_folder_armed_to_run_a_command_runs_nothing_and_is_withheld`. Task 24: each real run's folder held 3 bundles and 0 working-copy folders. **The design's note "the worker's `.git` folder is still copied out" is no longer true.** The final review overturned it: the worker's commits come out as one bundle file and the host fetches from it into its own repository. Not stopped: a new merge commit naming a foreign second parent, or a new tree naming a foreign blob or tree, when the worker knows that object's 40-hex id. |
| 7 | Every run records its image, and `check` says when it is stale | `test_stages_host.py::test_prepare_records_the_image_the_run_will_use`; `images/tests/test_image.py`; `test_checks.py::test_a_stale_image_is_a_problem_and_not_a_note`; `test_control.py::test_a_stale_image_stops_a_run_before_it_starts_and_says_to_build_the_image`, `test_a_stale_image_stops_a_resume_too`. Task 24: the prepare stage recorded the image's name, id and harness hash. Stronger than the design asked: a stale image is now a problem that stops `run` and `resume`, not a note. |

Tests at the end: 1,360 in the default suite (427 harness, images and tools; 933 engine); the sandbox suite 60 passed and 3 skipped (Linux-only broker tests that cannot run from the Mac side) once the corrected archive test was re-run; the meter suite 13 passed. Piece 3 ended with 612.

**Final counts**, on the last commit (`00a52fd`), 7 December: the default suite 1,374 passed (427 harness, images and tools; 947 engine). The sandbox suite, run with the meter installed: 60 passed, 3 skipped (`task-23-runs/final-sandbox-with-meter.txt`). The meter suite: 13 passed (`task-23-runs/final-meter.txt`). The sandbox and meter suites ran at `517838b`; the one commit after it (`d44f538`) changes only the installer, its tests and a sentence in the docs, and the engine suite was run again on it. After the run: no sandboxes, the installed meter answering with its daily limit kept, the gateway connected, no test meter left, no new crash report.

## The measured margins

| What | Measured | Bound the test holds it to |
|---|---|---|
| How far past `ticket_usd` the watchdog let a spender go (`cap: engine`) | Not printed; the test passed | `test_a_worker_that_keeps_spending_is_stopped_at_the_tickets_budget`: 20 cents a line against $2.00; stopped between $2.00 and $2.45 |
| How far past `hard_usd` the meter let a spender go | $1.00 against a $1.00 hard cap, 20 calls at 5 cents, ended by the meter's refusal (`meter-after-1.txt`). $0.50 past the ticket's `ticket_usd`, because the engine asks the meter every 30 s and the stand-in was faster | `test_what_the_meter_counts_stops_a_ticket_whose_stream_says_almost_nothing`: at most $1.05. The two-caller test: at most 16 calls at 5 cents against $0.75 |
| The gap without the meter | "$9.75 spent in 64 s against a $0.50 budget; $0.00 counted" (first run); "$10.15 spent in 64 s ... $0.00 counted" (third run). A scripted second caller against the dummy model | `test_without_the_meter_a_second_caller_is_bounded_only_by_the_stage_limit` pins that it is not stopped |
| How long a worker lived after its engine died, supervisor only | Not printed; the test passed | Under 150 s from the kill (`STALE_AFTER_S + 30`); the pre-flight scan noted the spec says 2 minutes |
| The same, meter only (a caller the supervisor does not end) | Refusal seen 115 s after the kill; 132 answers, the dummy saw 112 | Under 165 s from the kill, polled |
| A sandbox whose main process dies | Not printed | Each stage under 75 s |
| Between-stage spend on a metered run | The dummy saw 96 calls; the meter booked $4.80; the ledger had $3.90 before the carry | The ledger's sum equals the meter's (`test_control.py`, the carry test) |

The margins as stated in the docs, worked from `prices.json` (assumptions, not measurements):

- `cap: engine`: each call in flight when the watchdog trips can still bring its input and one block of output: about $5.60 a call on `claude-fable-5-1`, $1.12 on `claude-sonnet-5-5` (a 200,000-token context written to the one-hour cache, a 32,000-token block). `airlock check` prints the figure for each lane's model.
- `cap: meter`: at most 8 calls in flight per run: $26.40 a call on the dearest row, $211.20 for 8; $5.28 and $42.24 on Sonnet. This assumes a 1,000,000-token prompt written to the one-hour cache and `max_tokens` of 128,000.
- `max_tokens`: recorded, not assumed. The meter now logs one line per run and model, and the real metered run `T-001-5` logged "a call to claude-sonnet-5-5: max_tokens 128000, streamed, body 50321 bytes". So Claude Code 2.1.314 asks for 128,000, its calls are streamed, its first request was about 50 KB, and it called one model in the whole run. The 1,000,000-token prompt stays the stated worst case, not what was seen.
- A dropped streamed call on a metered lane is booked at its input only, after 60 s: about $2.00 an attempt for a 300 KB body on the dearest row, $0.40 on Sonnet. Claude Code retries up to ten times. For the 50 KB body a real run sent: $0.34 on the dearest row, $0.07 on Sonnet. Measured on the real gateway: a dropped upstream is answered 502 to the sandbox by the gateway; the meter sees a normal end on every call and never a reply, so it cannot tell a drop from an abandoned call. Each drop holds one of the run's 8 slots for up to 60 s.

Before the final review, a watchdog trip whose one delete failed let the worker run on to the stage limit: the reviewer's probe reached $51.50 of a $1.00 budget. Fixed (below).

## What the real runs showed

Five runs on 7 December on the subscription: one with search on, one with it off, three on a metered lane. An anecdote, not a measurement. Nothing is claimed from them about whether web search helps: no worker searched.

| Run | Lane | Result | Time | Turns | Cost (API prices) | Criteria | Pull request |
|---|---|---|---|---|---|---|---|
| `T-001-1` | `toy`, web search on | passed | 1 min 26 s | 6 | $0.10 | 6 of 6 | `floyda/airlock-toy#4` |
| `T-001-2` | `toy`, `web_search: false` | passed | 1 min 32 s | 6 | $0.10 | 6 of 6 | `#5` |
| `T-001-3` | a `cap: meter` copy of `toy`, hard cap $3.00 | passed | 1 min 33 s | 6 | $0.08 | 6 of 6 | `#6` |
| `T-001-4` | the same metered lane | passed | 1 min 30 s | 6 | $0.08 | 6 of 6 | `#7` |
| `T-001-5` | the same, after the meter's service was restarted on the last code | passed | 1 min 15 s | 5 | $0.09 | 6 of 6 | `#8` |

- Search on: WebFetch 0 in the trajectory. WebSearch calls 0: the ledger's search count 0, Claude Code's own count 0. They agree, but at zero, which shows little.
- Search off: neither web tool appears in the trajectory.
- Each run's folder held 3 bundles and no working-copy folder. The scorecard said `sealed: true`. The gateway's `airlock-model` profile carried the path rules. The prepare stage recorded the image's name, id and harness hash.
- The metered run's report: "The meter's total for the run, over all days: $0.08; the ledger's: $0.08." No refusal of any kind: the body allow-list, the path list and the pricing held for a whole real Claude Code 2.1.314 run. `fallbacks`, the body key the meter reviewer would have watched for, was not sent.
- The search-on run's report as printed was not saved with the run logs; the figures above are from the ledger.
- `T-001-4` showed a defect in the installer, not in the run: `airlock meter install` over a meter already installed from the same checkout left the old process serving the old code. Fixed in `4d4c74b`: install always restarts the service and fails if an older meter still answers; `meter status` says when the code on disk is newer than the running meter.
- Pull requests #4 to #8 on `floyda/airlock-toy` are open and are Andy's to close.
- `airlock check` on the toy lanes before the runs: nothing wrong; two notes for each lane (the engine's own count, with the $1.12 margin for Sonnet; web search on, and what a worker can put into queries).

## The checks made before building (Task 1)

From `docs/spikes/2026-12-05-piece4-checks.md`.

| # | Question | What was seen | What it changed |
|---|---|---|---|
| 1 | Does a nested Landlock rule set hold in a validator sandbox? | Files outside the allowed folders refused; a parent's Unix socket by path allowed; abstract sockets refused. **Signals not scoped**: the sealed child signalled its parent and killed a sibling | `SIGNALS_SCOPED = False`. A build can end the harness or a twin; that must end as a stop, never a pass. The broker's socket is a path |
| 2 | Do provider endpoints take path rules; which paths does Claude Code need? | Nine method and path pairs accepted; `--disallowedTools WebSearch WebFetch` accepted as spelt | `MODEL_RULES` as tried; `NO_FETCH`. The meter-only path fallback not needed (later overturned: the meter checks paths too) |
| 3 | Can the meter read a request body, in time? | Duplex offered on every request; 51 KB read in under 1 ms, 3 MiB in 16 ms; no tool types | The 2 s timeout stands; `body_not_inspectable` stands; `ALLOWED_TOOL_TYPES` unchanged |
| 4 | Can a sandbox reach a dummy model on the host, through a path rule and the meter? | Only `host.openshell.internal` reached it. A `content-length` HTTP/1.0 reply was offered to the meter with no body mode | `DUMMY_HOST`; the dummy model answers chunked over HTTP/1.1 |
| 5 | What does the gateway do at start when the meter is down? | Exits 1 and fails closed; `Connected` within 5 s of the meter coming back | `GATEWAY_RETRIES = True`; no ordering at login |
| 6 | Can OpenShell hold a refused connection for a person to approve? | No; `openshell policy update --add-endpoint` changes a live sandbox's policy | Recorded only |

## Rulings made while building

Decisions taken without stopping to ask, each with what it costs if wrong. Grouped by area; the ledger line is given for each. Where a later ruling overturned an earlier one, both are listed and the one that stands is said. Where the ledger gives no cost, that is said and a cost is given here.

### Corrections to the plan before building (pre-flight)

1. Probe prefixes `airlock-p4rule` and `airlock-p4dum`; names over 19 characters are refused (l.129). Cost: checks 2 and 4 fail at create.
2. Pending check 3: if the gateway offers no body mode, stop before Task 19 and take the choice to the lead (l.130). Cost: Task 19 built against a body mode the gateway lacks. Closed by l.151.
3. Pending check 2: the path fallback no longer claims `rules.decide` takes a path; if it fires, Tasks 18 and 19 are amended first (l.131). Cost: an attack row unstopped while the plan says it is covered. Closed by l.151, then overturned by l.287.
4. Task 5's test leaves out the supervisor's exec and asserts exactly one (l.132). Cost: an unexplained failure, and a weakened test.
5. The bundle count uses `2>/dev/null` (l.133). Cost: a test fails on right code.
6. Task 12 names the three tests that compare `build.log` (l.134). Cost: two unexplained failures.
7. Task 23's duplicate test name renamed (l.135). Cost: one test's result read as another's.
8. Task 14 rewrites the command-line test in full (l.136). Cost: a failing existing test.
9. Task 16 gives `prepare` and `deliverable` a fake sandboxes object (l.137). Cost: every deliver test fails.
10. Three files added to Task 17's hand-merge list (l.138). Cost: merge conflicts with no instructions.
11. The spec wins: a reply the meter cannot read is not countable and not delivered (l.139). Cost: a reply reaches the worker uncounted.
12. The temp-file assertion matches the real temp name (l.145). Cost: a leaked temp file unnoticed.
13. Task 21 asks Andy once whether the meter tests may stop his meter (l.146). Cost: his meter stopped without his say. He agreed on 6 December.
14. `uninstall` backs up `gateway.toml` before rewriting it (l.147). Cost: a damaged config with no copy.
15. The meter test fixtures stay in the order written; the prose was wrong (l.148). Cost: someone reorders fixtures chasing the wrong cause.

15 rulings.

### How the work was run

1. Tasks 2 to 6 start while checks 2 to 5 wait for Andy (l.149). Cost: rework after the checks.
2. No scoped re-review of the test-only `6a0c69c` (l.176). Cost: caught by the final review.
3. Task 18 runs beside the teammates, before Task 17 (l.180). Cost: none expected.
4. No further re-review of `b7137ff` (l.187). Cost: caught by Task 19's review or the final one.
5. Task 19 also runs beside the teammates (l.191). Cost: a merge conflict in Task 17.
6. No scoped re-review of `7a06446` (l.205). Cost: caught by the attack suite or the final review.
7. No further re-review of `0e2fb4c` (l.211). Cost: caught by the meter sandbox tests or the final review.
8. Task 21's code and unit tests run early; the real install waits (l.214). Cost: none expected.
9. Task 17 done by the lead with no separate implementer or reviewer (l.241). Cost: a merge slip found late. The final harness reviewer said they would overturn it; no slip was found.
10. Piece 2's escape tests not run in Task 17, since they hand Andy's token to the gateway (l.242). Cost: a regression found later. They ran with his go in Task 23 and passed.
11. The whole-branch review starts at `dbed41c`, in three areas, in parallel with Tasks 23a, 23 and 24 (l.278). Cost: a finding a later commit already fixed.
12. The image rebuild and Task 23's real runs start while 23a's review runs (l.282). Cost: a re-run after a 23a fix. That is what happened (run 2).
13. Task 24 gains a third real run on a `cap: meter` lane (l.292). Cost: a few cents.
14. The meter stays uninstalled until its fixes are merged, then is installed once (l.308). Cost: no metered lane meanwhile; none was in use.

14 rulings.

### Spend: the engine and the watchdog

1. Prices follow the provider's page where it differs from the brief (l.154). Cost: one number in `prices.json`.
2. `airlock-sandbox worker` beats every 30 s while its command runs (l.170). Cost: a thread in the launcher.
3. Two watchdog ticks in a row that cannot ask the meter trip as `meter_unreachable`; the recorded cost is the larger of the two figures (l.245). Cost: a run stopped by a slow meter, resumable.
4. The meter's run key carries a random part, kept in the ledger (l.246). Cost: none; a lost ledger means a new key.
5. `/status` and `airlock meter status` show a stopped run, and resume refuses with a sentence while it is (l.247). Cost: none.
6. Changed: a stage that finished while only the final meter ask failed keeps its signal and commit, with `meter_total: "unknown"`; the run stops at the next point that needs the meter (l.249). Overturns the lead's first, unrecorded ruling, which would have thrown the commit away. Stands. Cost: one stage's meter total unconfirmed.
7. `run` and `resume` ask the meter only about the lane being run (l.250). Cost: none.
8. Overturns Task 6's "a stop that fails is still a trip": a trip ends the local exec and retries the delete every tick until the sandbox is gone (l.300). Stands. Cost: none.
9. On resume, a worker stage with no `stage_finished` is replayed from its trajectory and recorded as `ended_by: killed` (l.301). Cost: an estimate in place of nothing.
10. Overturns the fault table as built: a heartbeat-ended stage has its own allowance of 5 fresh workers per ticket, then the run stops, resumable (l.302). Stands. Cost: up to five restarts' spend for a truly dead engine loop.

10 rulings.

### The meter

1. Pre-flight conflicts 2 and 3 closed: duplex offered, path rules work, Tasks 14 and 19 stand (l.151). Cost given: none seen. **Overturned** by item 13 below, for paths.
2. The dummy model answers HTTP/1.1 chunked (l.152). Cost: one handler.
3. Caps must be finite numbers (l.183). Cost: none.
4. A stream cut before `message_stop` is counted from visible text bytes / 3 and stays countable (l.184). **Overturned** by item 11: it undercounts hidden thinking.
5. A stream with no readable event is not countable; a request body with duplicate keys is `body_unreadable` (l.185). Stands. Cost: an odd but legitimate reply refused, the stage faulted.
6. If booking fails after part of a reply reached the worker, the run's later requests are refused `meter_fault` until the books can be written (l.192). Cost: a transient database error stops a resumable run.
7. Accepted: what is owed after a failed booking is in memory only (l.198). Cost: one call's spend missing after a double failure.
8. The first uncountable 2xx reply of a run latches it: later requests refused `reply_not_countable` (l.199). Cost: one odd reply stops a run, resumable after a meter restart.
9. The overshoot bound is documented, not engineered away (l.200). **Overturned** by item 12, then item 16.
10. `meter install` refuses a linked worktree unless `--from-worktree`; Task 25 must uninstall or reinstall from the main checkout before any worktree is removed (l.218). Cost: one extra flag. Still open until the merge.
11. Overturns item 4: a cut 2xx stream is booked at the largest of the reported count, the visible estimate, and `min(max_tokens, elapsed x 400 tokens)` (l.285). Stands. Cost: an honest cancelled call overcounted.
12. Overturns item 9: at most 16 calls in flight per run (l.286). **Changed** by item 16.
13. Overturns item 1: the meter checks paths itself (exact allow-list, `path_refused`) and counts any 2xx reply with a usage (l.287). Stands. Cost: ten lines.
14. Request bodies carry only top-level keys Claude Code was seen to send (`body_field_refused`); `usage.iterations` and `usage.speed` are read and priced high (l.288). Cost: a new Claude Code version refused until the list grows; the image pins the version. Held for one whole real run.
15. Decide again at `input_end`; the ledger takes the meter's between-stage spend into the next stage; `meter status` shows all-days totals; two tests made able to fail; install waits after `bootout`; `serve` books in-flight replies on SIGTERM (l.289). No cost in the ledger. Cost: a little more code on each path; a wrong carry would double-count or miss between-stage spend, which a test pins.
16. Changed from item 12: at most 8 calls in flight, not 16; at 16 the worst case was $422.40 (l.314). Stands. Cost: a worker with more than 8 parallel calls is refused and its stage restarted.
17. A 2xx stream cut before `message_start` is booked for its input from the body's size; only `?beta=true` is allowed as a query; unit tests must not read the real plist (l.315). No cost in the ledger. Cost: a call overbooked a little; a new query string refused. The real run sent nothing refused.
18. An upstream failure within 10 s of the body books nothing and frees the slot; later it keeps the input floor; otherwise the sweep errs high (l.346). Cost: a billed call unbooked in its first 10 s. On this gateway it never fires: the real gateway answers a dropped call 502 and the meter sees only a normal end.
19. At most 32 open exchanges per sandbox; the refused-key log line names five keys, at most once a minute per run; the sweep also runs in `/total` and `/status` (l.347). No cost in the ledger. Cost: a worker with more than 32 open exchanges is refused; a log line too terse to diagnose.
20. A streamed call whose reply never begins is swept at 60 s and booked for input only (l.364). Cost: a streamed call billed for output with no head seen goes under-booked by that output.
21. The meter test fixture restores the installed meter and checks `openshell status` on every exit (l.256). Cost: none; test code.

21 rulings.

### The harness, the seal and the broker

1. A process a build leaves running can call later scenarios' brokers: accepted, "it cannot win a pass" (l.203). **Overturned** by the finding in `dbed41c`: it can, where a hidden test expects a call whose answer the output does not use.
2. If a left-behind caller can satisfy a later scenario, the test pins it and the contract says "not stopped"; it goes to Andy (l.272). Cost: none. Andy said "fix now": the broker now answers only the step's program and its descendants (Task 23a), and the test was turned to show the refusal.
3. Untrusted output is spooled through byte caps; the test sandbox's unpack runs under the seal; `--seal` insists on Landlock ABI 6; the scorecard says whether the program was sealed (l.296). No cost in the ledger. Cost: a kernel below ABI 6 cannot run sealed validation at all.
4. The program is held as the harness's unreaped child and asked by `waitid(WNOWAIT)`, not `pidfd_open`, which the sandbox's seccomp filter refuses (l.336). Replaces the pidfd form of Task 23a's fix. Stands. Cost: the proof re-derived and re-reviewed (done; approved).

4 rulings.

### The worker's repository, the transport and the image

1. A sandbox named `airlock-*` with no owner file is a stray and is swept (l.160). Cost: a hand-made sandbox of that name deleted.
2. `collect` refuses changes under `.github/actions/` and a link or submodule at `.github`, `.github/workflows` or `.github/actions` (l.220). Cost: a ticket that edits a local action needs `allow_workflows: true`.
3. Existing workflows that run the worker's code in a pull request are not stopped; the docs say so and name the owner's protection (l.221). Cost: an owner assumes more than exists. Added to by item 8.
4. The built-output cap is in bytes, enforced while packing (l.226). Cost: a hostile build fills some host disk for one stage.
5. A pack or pull failure while the sandbox is Ready is the worker's fault (`build_failed`) (l.227). Cost: a rare transfer glitch fails a round instead of retrying it.
6. Overturns the lead's ruling and the plan's design: the worker's `.git` no longer comes out as a folder. The sandbox makes one bundle; the host takes it byte-capped, fetches from it into its own repository, and scans there as a stream (l.294). Stands. Cost: a fallback to vetting the config first.
7. Overturns the note: a stale image stops `run` and `resume` (l.295). Stands. Cost: a rebuild before a run.
8. Changed: `airlock check` notes every GitHub lane where Actions is on (l.303). Stands, beside item 3. Cost: a note.
9. "Docker cannot be asked" also stops a run (l.317). Cost: Docker must be running to start a run.
10. A bundle whose new merge commit names a foreign second parent, or whose new tree names a foreign blob, is still taken (l.344). Cost: another branch's content in a ticket's pull request; the docs say so.

10 rulings.

74 rulings in all, which is every line of the ledger containing `Ruling:` or `Ruling (...):` (15 + 14 + 10 + 21 + 4 + 10).

## What the reviews found and what was fixed

A fresh reviewer on the most capable model read each of three areas of the whole branch at `dbed41c` (the diff was 690 KB), read-only, with probes in scratch folders. All three said "not ready". After fixes and re-reviews, all four areas (engine, harness, broker, meter) were graded ready.

**Criticals**

- **A worker could run a command on the host** (harness and engine reviews, found independently). The secret scan ran host `git cat-file` inside the copied-out `.git` before the config was vetted, so a planted `uploadpack` setting and a `pre-auto-gc` hook ran as the owner. Older than this branch; the attack suite could not see it, since its stand-in workers have no credential. Closed by the bundle route, `fa582e6`: no host git reads a worker-written folder or config on any path. The reviewer's probe is a test and ran nothing on the re-run.
- **A cut stream was priced from its visible bytes** (meter review). Hidden thinking showed none, so a cancelled call booked at about nothing. `5d6626f`: the probe's cut stream booked $3.001, was $0.00105.

**Important, harness and sandbox package**

- Untrusted output held whole in host memory: `7a17a92` (spooled through byte caps).
- A stale image or an unsealable kernel read as "holdouts faulty" with the detail dropped; a stale image never stopped a run: `03e532f`.
- The test sandbox's unpack untested against a crafted archive: `9a2f14e` (unpacked under the seal); the test's own design corrected in `4cab693`.
- Re-review N1: a 1.4 KB bundle made host git use 1.08 GB: `4c09d3d` (`GIT_ALLOC_LIMIT=600m`).

**Important, engine**

- I1, a watchdog trip tried the delete once (probe: $51.50 of $1.00): `c8ca285`, then `1a688e9`, `d9b6d45`.
- I2, an engine killed outright lost the running stage's spend: `08e297b`, `7242dd9`.
- I3, a NUL byte in a failed build's log wedged the run: `75a7fa9`.
- I4, the `cap: engine` margin was stated nowhere: `6b9a1b4`.
- I5, worker and build output unbounded in memory and on disk: `eedc7ab` (engine half), `7a17a92` (harness half).
- Also from the review: heartbeat endings get their own allowance (`a107c25`); `check` notes Actions (`d8a358a`); a dead supervisor trips the watchdog (`51e00e3`).

**Important, meter**

- I1, decided at headers only: `dfaa0c0`.
- I2, no bound on calls in flight: `5d6626f`, then `29bc801` (8).
- I3, every path but `POST /v1/messages` passed unread: `747d0be`.
- I4, price-changing fields passed and `usage.iterations` unread: `20e15c9`.
- I5, the plan's merge block removed the worktree the meter runs from: fixed in the plan, planning repo `d58ce62`.
- I6, the ledger missed between-stage spend: `00cf565`, `4148cb5`.
- I7, two promises had no test that could fail: `bee5aff`.
- I8, reinstall with no wait between bootout and bootstrap: `01464ed`.
- Re-review N1, a call whose reply never began was never booked and held its slot: `ebc5d28`.
- Second re-review F1, an upstream failure booked as spend: `6dbdee7`. F2, one sandbox could hold every hook thread: `8d12fd2`. F3, the refused-key log line unbounded: `f0895f9`.
- Third re-review A1, open request exchanges would lock out a keep-alive worker at 32 calls: `d651df9`.
- From the real meter suite: a dropped call never reaches the meter as an upstream failure on this gateway; streamed calls with no reply are now swept at 60 s for input only: `f3bbb1e`, `a21ba2c`, `bcb5627` (on `fix/final-meter`; not yet recorded in the ledger as merged).

**Important, broker (Task 23a and Task 23)**

- Task 23's review: the left-behind-caller test could not fail; the contract's "can fail that scenario, never pass it" was false; the kill-a-twin test could pass with no kill; the run plan checked for sandboxes too rarely: all four in `dbed41c`.
- Task 23a's review I1, pid reuse still open (a leftover could stop the harness to stretch the window): `3452e43` (pidfds); then, since `pidfd_open` is refused in the sandbox and 27 sandbox tests failed closed, `2b63e6b` (`waitid`); `d79647c` (SIGCHLD reset).

Per-task reviews found and fixed further Importants along the way, each in the ledger with its commit: owner locks read any error as unowned (`071e3ca`); a stale marker never cleared and the worker command never beat (`680c538`); five leaks in the meter's rules (`0c6d558`, `b7137ff`); an unreadable reply billed but not booked (`afe6904`, `506b44b`, `0e2fb4c`); the login service ran the installing worktree's environment, graded Critical in Task 21's review, now refused without `--from-worktree` (`a190189`); the size cap missed sparse files (`1d3ea02`); meter down mid-stage swallowed by the watchdog (`338d41d`, `e238593`, `d1603bc`); the meter test fixture not safe on every exit (`dc81a82`).

### Deferred minors

Every line of the ledger marked minor and deferred, as written there, with what has since changed where the ledger shows it.

1. Task 2: `checks.py` line length; the same unpriced model reported once per node; `isdigit` accepts non-ASCII digits.
2. Task 3: two sandboxes given the same name (a 4-hex collision); delete's list call had no short timeout (since bounded, `461d3f9`); a `chmod(0)` test fails as root; a marker test duplicated in two packages; review items 7 to 11.
3. Task 4: the "ended by time" report row untested; faults without `ended_by` labelled "crash"; a narrow SIGTERM window around the normal `stage_finished` write; unproven that a resumed `total_cost_usd` excludes a killed round.
4. Task 5: the supervisor does not re-read the beat just before killing (a few-ms race); review minors 2, 3, 4, 6, 8.
5. Task 6: a tick in flight can outlive the stage by about 50 s (cannot trip); `rogue.py` does not check `--url`.
6. Task 18: review Minor 4 (by design, belongs to Task 20).
7. Task 16: fuller pinning (Node checksum, npm lockfile, apt) left for later.
8. Task 8: a left-behind process can call later scenarios' brokers (since closed by Task 23a's broker).
9. Task 19: review minors 1, 3, 4, 9 and the rest of 6, 7, 10; the latch and the owed table are in memory only.
10. Task 13: a git failure inside the workflow check is a raw `GitError`; the wording of the check row about the `gh` call.
11. Task 21: a piped `y` proceeds without `--yes`; five more in the review.
12. Task 20: review minor 5 (spend between stages; since closed by the I6 fix) and 10 (other test gaps).
13. Task 22: 64 hook threads could be starved by slow uploads (since 256, and 32 per sandbox); two diagnostic prints in `test_meter_sandbox.py`; after a SIGKILL of pytest the installed meter stays stopped until the printed commands are run.
14. Task 23a: a test-only pidfd reuse and leak; blank lines in `test_scorecard.py`; the three Linux-only harness tests need a way to run inside a sandbox (they are the 3 skipped).
15. Task 23a, second review: `_can_check` starts a Python process per unreadable caller; one redundant test case; blank lines.
16. Final (harness): twenty 590 MiB deltas make the scan's `cat-file` settle at 2.9 GB; after `end()`, `run()` returns exit -9, not `timed_out`.
17. Final (engine): a slow stop from the tick thread is reported as "still there after 1 attempt"; on a metered lane a sleep can end as `denied` and draw on the two general restarts; after five heartbeat endings every later one stops the run.

17 lines (one spelt "Minor (deferred)"). One more line, Task 12's, is marked "minor (to fix in Task 17's commit)" and then "Deferred": `gitio.bundle` failures surface as raw errors; the worker's `.git` copy-out had no size cap (since closed: the bundle comes out through a 200 MB cap).

## Found by the real runs, after the reviews

Four things only the real machine showed. Each was fixed with a failing test first, and the suites above were run after the fixes.

| What the real run showed | What it changed |
|---|---|
| `os.pidfd_open` is refused inside the sandbox (the gateway's seccomp filter answers "not implemented"), so the broker that held the program by pidfd refused every caller: 27 of 60 sandbox tests failed, none wrongly passed (`sandbox-no-meter-2.txt`) | The program is held as the harness's own unreaped child and asked by `waitid` without reaping; callers stay on `SO_PEERPIDFD`, which works there (`2b63e6b`). The harness resets an inherited ignored SIGCHLD (`d79647c`) |
| The image's `tar` refuses to write through a planted link by itself, so the archive test's unsealed control could not show that the seal is what holds | The test now runs the unpack's own command and seal settings with `tar -P` on an absolute member: the unsealed control writes it, the sealed run is refused (`4cab693`) |
| On the real gateway a dropped upstream is answered 502 to the sandbox; the meter sees a normal end on every call and never a reply | Ruling: a streamed call whose reply never begins is given up on at 60 s and booked for its input only; a call not streamed keeps 15 minutes and the output floor (`f3bbb1e`). Cost if wrong: a streamed call the provider billed output for, with no head ever seen by the gateway, is under-booked by that output |
| `airlock meter install` over a meter already installed left the old process serving the old code; the next real run showed it | Install always restarts the service, checks first that the code on disk can load, and fails if an older meter still answers; `meter status` says when the code on disk is newer than the running meter (`4d4c74b`, `d44f538`) |

Also from the real runs: the gateway hands `//v1/messages`, `/v1/%6dessages` and `/api/eval/../../v1/messages` to the meter already rewritten to `/v1/messages`, so they are judged as that path; `/v1/files`, `/v1/messages/`, `/v1/messages/batches` and `/V1/MESSAGES` are refused by the gateway's own policy. No `path_refused` was seen. All seven were stopped before the model saw a body.

## For piece 5

What the licence demo will meet:

- `budgets.cap`, `build.max_mb` and `web_search` are per lane. Search is on unless a lane says otherwise, so whatever the demo's repo and spec hold can go into search queries.
- A Rust build's output is far larger than the toy's: set `build.max_mb` (default 200). Commits also come out through a 200 MB bundle cap, and host git runs with `GIT_ALLOC_LIMIT=600m`, which also applies to the forge's clone and push.
- The harness now gives a program `TMPDIR` (its working folder) and no `/tmp`. A twin no longer inherits the program's environment; it gets the scenario's `twin_env`.
- The broker answers only the step's program and its descendants. A detached child of the program is refused too (an authoring rule in the docs).
- A stale image stops `run` and `resume`; Docker must be running. Rebuild the image after any harness change.
- Closing the laptop for more than two minutes during `implement` ends the worker and loses its uncommitted work; five such endings per ticket, then the run stops for a person.
- On a `cap: meter` lane: a run may have at most 8 calls in flight; a network drop costs the input floor per attempt; a Claude Code version that sends a new body key is refused until the list is extended. The meter must be reinstalled from the main checkout after the merge.
- `airlock check` notes every GitHub lane where Actions is on. Existing workflows on the base branch run the worker's build and test scripts in its pull request; airlock does not stop that.

## Left for later

From the design's "Not in this piece":

- Robustness that is not about a hostile worker: a damaged clone leaves a run unresumable; one bad lane blocks every lane; the report footer on an API-key lane; two `start`s with no ticket named.
- Authentication between the gateway and the meter (loopback only today; OpenShell's signed tokens need TLS).
- Telling two Claude Code processes in one sandbox apart.
- A second image for the worker.
- **Web fetch for workers.** Task 1's check 6: OpenShell cannot hold a refused connection for a person to approve; `openshell policy update --add-endpoint` can add a host to a live sandbox, which is one way it could be built.

Added by this piece:

- A bound on how many searches one request may ask for: the meter lets web search through without reading its `max_uses`, so one request's searches can pass the cap check by up to that many cents.
- The plan listed a bundle of `HEAD` made in the worker sandbox for later. The final review brought it in; the config allowlist it was to retire is gone.
- Fetching into a repository that holds only the ticket's branch, to close the foreign-parent and foreign-blob route.
- The scorecard's harness hash is not compared with the image label by the engine (the plan's item; not rechecked since the stale-image stop was added).
- Packages installed with `apt-get` are not pinned; nor the Node checksum or an npm lockfile.
- The three Linux-only broker tests need a way to run inside a sandbox.
- A left-behind process can still kill a later scenario's twin (an error, never a pass) or use up the sandbox.
- Everything graded minor, above.

**Not proven:**

- Whether the provider bills a call its caller abandoned. Every booking floor in the meter rests on it.
- Which `session_end` reasons the real gateway sends in every case. Seen: a normal end on every call, answered or dropped. `UPSTREAM_FAILURE` was never seen, so the 10-second grace for it is unexercised.
- That the API sends a stream's head before any billed output. The input-only booking of a streamed call with no reply rests on it.
- A repair round, a web search, or a second Claude Code, with a real worker.
