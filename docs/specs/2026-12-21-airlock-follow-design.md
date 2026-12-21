# airlock: wait for merges with no model, and start the next run

Proposed on 21 December 2026, from [floyda/airlock#67](https://github.com/floyda/airlock/issues/67). Approved by Andy on 21 December by merging airlock-lab PR 91. Nothing new crosses to a worker. It changes when runs start, not what any worker is told.

The idea came from comparing airlock with AWS Kiro Crew, whose CI watcher is a plain script that spends no tokens.

## Why

Inside a run, nothing waits on a model. The `pipeline` stage asks the forge about CI every 30 seconds with no model. But between runs, a model session does the waiting: the operator session (the game's, the parcel demo's) wakes up, asks whether the pull request has merged, and runs `airlock run` for the next ticket. That spends tokens on waiting. On the owner's Mac, the Claude app also stops a session after an hour with no new message, so on 19 December the game stalled three times until someone noticed.

airlock already knows everything that waiting needs. `control._awaiting_review` asks the forge whether the last ticket's pull request is still open, and refuses with `lane_held` while it is. `airlock run --lane` with no chunk already takes every chunk not yet agreed.

## The change

### `airlock run` follows by default

Andy prefers no new command or flag that has to be remembered. So following is what `airlock run` does:

```
airlock run --lane game          # runs, then waits and runs the next, until something needs a person
airlock run --lane game --once   # one run, as today
airlock run --lane game T-007    # a named ticket is one run, as today
```

`--once`, and naming a ticket or a chunk, keep today's behaviour and exit statuses. `resume` and `feedback` carry on one run, as today, and do not follow.

When it follows, after each run ends, `run` decides what to do next with no model:

| How the last run ended | What `run` does next |
| --- | --- |
| Passed, pull request open | Waits. Asks the forge every 60 seconds whether the pull request is merged or closed (`forge.pr_state`, as `lane_held` does). Then starts the next ticket with no run yet. |
| Passed on a lane with no pull request to wait for (local forge merged, joint lane) | Starts the next ticket at once. |
| Agreement pool agreed | Runs again if any chunk is still not agreed on the current spec, else ends. |
| Handed back, failed, or stopped for a fault that needs a person | Ends. The person's step (feedback, a fix) comes first. |
| Stopped as `daily_limit` | Waits until the meter's day turns, then resumes the same run. |
| Stopped as `usage_limit` | Waits 30 minutes, then resumes the same run. After 12 such waits in a row it ends. |
| No ticket left | Ends. |

When it ends, it exits with the status of the last run it made (0 passed, 1 failed, 2 stopped or could not start), and 0 when it ended because no ticket was left or it was asked to stop.

It never merges anything. Merging stays with the person, or with an operator they have allowed to merge.

The longest it waits for one pull request is the lane's `budgets.follow_hours`: 1 to 168, 24 when left out. Then it ends with `follow_ended`, reason `waited_too_long`, and a later `airlock run` picks up where it left off.

### Stopping it

- Ctrl-C ends it at once; a run in flight is closed as `run` closes it today, and `airlock resume` carries it on.
- `airlock stop --lane NAME` ends it from another terminal: after the run in flight, or at once while it is waiting. `--now` also stops the run in flight, which `airlock resume` carries on later. `stop` writes `.airlock/stop-follow-<lane>`, which the follower reads, so the two need not share a terminal. It prints whether a follower was found.
- The dashboard stays read-only. It shows that a lane is following, and the `airlock stop` line to paste.

### What the person sees

- A new notification kind, `follow_waiting`, when it starts waiting, with `run_id`, the pull request's address and what it waits for (`merge`, `meter_day`, `usage_limit`).
- `follow_ended`, when it ends, with a reason code from a fixed list: `handed_back`, `failed`, `stopped`, `no_ticket_waiting`, `waited_too_long`, `asked_to_stop`, `forge_unreachable`.
- The dashboard shows the lane as "following: waiting for PR #N to merge" or "following: running T-007". This comes from a small status file, `.airlock/follow-<lane>.json`, that the follower rewrites at each change. It is not a run, so it is not in the ledger. Each run it starts is in the ledger as today.

Only one follower per lane: a second `airlock run` on the same lane is refused with `run_still_going`, as a second runner on one run is.

### Running it on the Mac

The follower is a plain process. The Claude session that starts it can end. It needs no model and no session wake-ups. `docs/operating.md` gets one zsh line to start it in the background with its output in a log file:

```
nohup airlock run --lanes factory/game/lanes.yaml --lane game > .airlock/follow-game.log 2>&1 &
```

The meter, the daily limit and every lane budget still apply to each run it starts.

## Andy's answers (21 December)

1. **Where it lives:** following is the default of `airlock run`; `--once` gives one run.
2. **Limits:** wait out `usage_limit` and `daily_limit`, then carry on.
3. **Longest wait for a merge:** 24 hours by default, set per lane with `budgets.follow_hours`.
4. **Stopping:** the dashboard stays read-only; `airlock stop` stops a follower.

## What changes for people already using `airlock run`

A script or operator session that runs `airlock run --lane X` and expects it to return after one run must add `--once`. The game's and the parcel demo's runbooks are updated in the same pull request as the build. `docs/operating.md` says it in its first line about `run`.

## Out of scope

- Merging. airlock never merges.
- Starting runs from a webhook or a schedule. Following covers the waiting; a schedule can be added later if one is needed.
- Following several lanes in one process. Start one follower per lane.

## Testing

Unit tests, written first, with test names as sentences, using the `local` forge and the fake model:

- `airlock run --lane` with no ticket follows, and `--once` or a named ticket gives one run with today's exit status;
- after a passed run, a follower waits while the pull request is open and starts the next ticket once it is merged;
- a closed pull request lets the next ticket start too;
- a handed-back or failed run ends the follower with that reason, and starts nothing;
- a run stopped by the daily limit is resumed once the day turns, with a fake clock;
- a run stopped by the usage limit is resumed after the wait, and the follower ends after twelve waits in a row;
- `airlock stop` ends the follower while it waits, and after the run in flight while one runs; `--now` stops the run in flight too;
- `budgets.follow_hours` outside 1 to 168 is refused;
- a second follower on the same lane is refused;
- a follower that has waited its lane's hours ends with `waited_too_long`;
- each new notification kind holds exactly its named fields;
- an agreement lane's follower runs the pool again while chunks are not agreed, and ends when all are.

Then the default suite, `check_generic` and `check_docs`.
