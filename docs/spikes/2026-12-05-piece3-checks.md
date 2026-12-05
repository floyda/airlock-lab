# Piece 3: the checks made before the plan

5 December 2026. The design's "To settle first" lists three checks. Two were made today with throwaway probes; the third needs an API key file from Andy.

## 1. Streaming JSON mode in a worker sandbox: works

A worker sandbox ran `claude -p ... --output-format stream-json --verbose`, then a second run with `--resume`.

- **Lines reach the host as they are printed.** `openshell sandbox exec` does not hold them back: lines arrived 2, 3, 6, 9, 10, 12 and 13 seconds into a 14-second run. So `airlock watch` can show a worker's actions live.
- **Resume works in this mode**, and the session's `total_cost_usd` is still a running total ($0.0369 after the first run, $0.0439 after the second).
- **One model call is printed as several `assistant` lines**, one per block of its reply, all with the same `message.id` and the same `usage`. Calls must be counted by `message.id`.
- **Per-call input and cache figures are reliable; per-call output is not.** The `usage.output_tokens` on an `assistant` line is an early count (16 on calls whose final count was far higher). The stage's output total comes from the closing `result` line.
- **The cache is written with a one-hour life on the subscription**, not five minutes: every call reported `ephemeral_1h_input_tokens` and no `ephemeral_5m_input_tokens`. A resumed stage will go cold after an hour, not five minutes. The cold flag is measured from what was read from the cache, so it needs no change; the report should show which life the cache was written with. An API key may differ.
- Other lines seen: `system` (`init`, `task_started`, `task_notification`), `user` (tool results), `rate_limit_event`, `result`. The `result` line has `subtype`, `is_error`, `api_error_status`, `terminal_reason`, `num_turns`, `total_cost_usd`, `usage` and `session_id`.

## 2. API key through a provider: not yet checked

Needs a key file. One thing was settled: a provider profile with `auth_style: header` and `header_name: x-api-key` passes `openshell profile lint`.

## 3. Killing a process group: refused in every sandbox

In both the worker and the validator sandbox, a signal to a process **group** is refused with "operation not permitted" (`killpg`, or `kill` with a negative id). A signal to a single process is allowed, in the same session or another.

This uncovers a fault in piece 2's harness. When a step runs past its time limit, the harness kills the step's process group, ignores a refusal, and then waits for the process with no limit. Inside a sandbox the kill is refused, so the harness waits for as long as the program runs: a hidden test of a program that hangs would hold the test sandbox until the launcher's one-hour limit. It was not seen in piece 2 because the toy's timeout tests are of a program that gives up in time. The reading is from the code; it has not been reproduced. The fix is the plan's first task: when the group kill is refused, kill the process itself.

It also explains the first hand-run worker's report that it was denied when it tried to kill a process group.

For the engine: a worker stage that runs past its time limit cannot be ended by killing a group either. The worker session records the command's process id and ends its process tree one process at a time.

## Left behind

Nothing. Both probes deleted their sandboxes.
