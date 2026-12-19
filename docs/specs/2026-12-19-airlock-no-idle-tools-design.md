# airlock: turn off the tools that let a worker idle on a reminder

Proposed on 19 December 2026, from [floyda/airlock#55](https://github.com/floyda/airlock/issues/55). **Not yet approved.** It takes tools away from every worker and adds nothing, so nothing new crosses to a worker. The fix is small and is already up for review alongside this note, as an airlock pull request.

## Why

On 18 December a ticket worker of the worked example set itself a reminder with Claude Code's `ScheduleWakeup` tool, as a fallback while a background helper finished. A session with a reminder pending does not end. The helper and the worker were done by 08:43, but the session stayed open until the reminder fired at 08:50. About 7 of the ticket's 17 minutes were idle. Nothing was spent in that time, but the run and every run queued behind it waited.

Claude Code also offers the worker other tools a sealed sandbox has no use for: `CronCreate`, `CronDelete`, `CronList`, `RemoteTrigger`, `PushNotification`, `SendMessage`, `SendToProject` and `SendToProjectContext`.

## The change, by file

- `engine/src/airlock_engine/worker.py`: a fixed list, `IDLE`, of those nine tools. It is added to the `--disallowedTools` list that every worker already gets for `WebFetch`, and for `WebSearch` where the lane turns it off. `worker.command` builds every worker's command line, so this covers ticket workers, readers, the checker, the explainer and the sabotage worker with one change.

A worker still waits for a helper in the normal ways: in the foreground, or by the notice Claude Code gives when a background helper ends. `stage_minutes` and the cost limits still bound a helper that runs long.

## What crosses

Nothing new. A tool is taken away, and no prompt changes. `crossing.py` and `stages/filter.py` are not touched.

## Out of scope

- A list of tools the owner can extend in the lane file. Nothing yet needs one.
- Checking a trajectory for a tool name Claude Code adds later. A new tool of this kind would be added to the fixed list when it is seen.

## Testing

Unit tests, written first, with test names as sentences:

- a worker is started with the scheduling and messaging tools disallowed, with web search on and with it off;
- a reader is started with the same tools disallowed (the reader's command-line test, which now compares the whole list);
- web fetch is still off for every worker, and web search only where the lane switches it off.

Then the default suite, `check_generic` and `check_docs`.
