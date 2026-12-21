# airlock: wait for merges with no model, and start the next run

Proposed on 21 December 2026, from [floyda/airlock#67](https://github.com/floyda/airlock/issues/67). **Not yet approved.** Nothing new crosses to a worker. It changes when runs start, not what any worker is told.

The idea came from comparing airlock with AWS Kiro Crew, whose CI watcher is a plain script that spends no tokens.

## Why

Inside a run, nothing waits on a model. The `pipeline` stage asks the forge about CI every 30 seconds with no model. But between runs, a model session does the waiting: the operator session (the game's, the parcel demo's) wakes up, asks whether the pull request has merged, and runs `airlock run` for the next ticket. That spends tokens on waiting. On the owner's Mac, the Claude app also stops a session after an hour with no new message, so on 19 December the game stalled three times until someone noticed.

airlock already knows everything that waiting needs. `control._awaiting_review` asks the forge whether the last ticket's pull request is still open, and refuses with `lane_held` while it is. `airlock run --lane` with no chunk already takes every chunk not yet agreed.

## The change

### `airlock run --follow`

Andy prefers no new command that has to be remembered. So this is a flag on `run`, the command already in use:

```
airlock run --lane game --follow
```

With `--follow`, after each run ends, `run` decides what to do next with no model:

| How the last run ended | What `--follow` does |
| --- | --- |
| Passed, pull request open | Waits. Asks the forge every 60 seconds whether the pull request is merged or closed (`forge.pr_state`, as `lane_held` does). Then starts the next ticket with no run yet. |
| Passed on a lane with no pull request to wait for (local forge merged, joint lane) | Starts the next ticket at once. |
| Agreement pool agreed | Runs again if any chunk is still not agreed on the current spec, else ends. |
| Handed back, failed, or stopped for a fault that needs a person | Ends. The person's step (feedback, a fix) comes first. |
| Stopped as `daily_limit` | Waits until the meter's day turns, then resumes the same run. |
| Stopped as `usage_limit` | Waits 30 minutes, then resumes the same run. After 12 such waits in a row it ends. |
| No ticket left | Ends. |

It never merges anything. Merging stays with the person, or with an operator they have allowed to merge.

The longest it waits for one pull request is 24 hours. Then it ends with `follow_ended`, reason `waited_too_long`.

### Stopping it

- Ctrl-C ends it at once; a run in flight is closed as `run` closes it today, and `airlock resume` carries it on.
- A file `.airlock/stop-follow-<lane>` ends it after the run in flight, or at once while it is waiting. The dashboard's lane row gets a "stop following" button that writes that file. The owner can stop it from a phone through the dashboard, with no terminal.

### What the person sees

- A new notification kind, `follow_waiting`, when it starts waiting, with `run_id`, the pull request's address and what it waits for (`merge`, `meter_day`, `usage_limit`).
- `follow_ended`, when it ends, with a reason code from a fixed list: `handed_back`, `failed`, `stopped`, `no_ticket_waiting`, `waited_too_long`, `asked_to_stop`, `forge_unreachable`.
- The dashboard shows the lane as "following: waiting for PR #N to merge" or "following: running T-007". This comes from a small status file, `.airlock/follow-<lane>.json`, that the follower rewrites at each change. It is not a run, so it is not in the ledger. Each run it starts is in the ledger as today.

Only one follower per lane: a second `run --follow` on the same lane is refused with `run_still_going`, as a second runner on one run is.

### Running it on the Mac

The follower is a plain process. The Claude session that starts it can end. It needs no model and no session wake-ups. `docs/operating.md` gets one zsh line to start it in the background with its output in a log file:

```
nohup airlock run --lanes factory/game/lanes.yaml --lane game --follow > .airlock/follow-game.log 2>&1 &
```

The meter, the daily limit and every lane budget still apply to each run it starts.

## Choices for Andy

1. **Where it lives.** A flag on `airlock run` (recommended), or a lane-file setting `follow: true` that every `run` obeys.
2. **Limits.** Waiting out `usage_limit` and `daily_limit` and then resuming (recommended), or ending at either and leaving the resume to a person.
3. **Longest wait for a merge.** 24 hours (recommended), or no limit.
4. **Stop button on the dashboard.** Yes (recommended): the dashboard writes only the stop file. Or no, if the dashboard should stay read-only.

## Out of scope

- Merging. airlock never merges.
- Starting runs from a webhook or a schedule. `--follow` covers the waiting; a schedule can be added later if one is needed.
- Following several lanes in one process. Start one follower per lane.

## Testing

Unit tests, written first, with test names as sentences, using the `local` forge and the fake model:

- after a passed run, a follower waits while the pull request is open and starts the next ticket once it is merged;
- a closed pull request lets the next ticket start too;
- a handed-back or failed run ends the follower with that reason, and starts nothing;
- a run stopped by the daily limit is resumed once the day turns, with a fake clock;
- a run stopped by the usage limit is resumed after the wait, and the follower ends after twelve waits in a row;
- the stop file ends the follower while it waits, and after the run in flight while one runs;
- a second follower on the same lane is refused;
- a follower that has waited 24 hours ends with `waited_too_long`;
- each new notification kind holds exactly its named fields;
- an agreement lane's follower runs the pool again while chunks are not agreed, and ends when all are.

Then the default suite, `check_generic` and `check_docs`.
