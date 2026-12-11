# Run notifications for airlock: design

Draft for approval, 11 December 2026. From floyda/airlock issue #9.

## What is wanted

A stuck run mostly waits for a person who does not yet know they are needed: the owner of a handed-back draft, or the operator of a run a fault or the meter stopped. airlock tells nobody today. The ways to know are watching `airlock watch` or checking the forge.

airlock should hand a fixed summary of each run event to a command the operator names, and know nothing about chat tools, trackers or dashboards.

Done when: a lane file can name a `notify` command; it is given one JSON object for each run started, each attempt and each run ended, and for each run refused before it starts; nothing but the fields below leaves the host; a receiver that fails, hangs or is missing never changes a run; `airlock check` refuses a receiver a worker could have written; and `airlock notify --test` sends one made-up event. The tests below pass.

## What does not change

Nothing crosses to a worker, so `crossing.py` and `stages/filter.py` are untouched. The ledger's event bodies stay airlock's own, not a promise; only the notification's format is. The host never runs anything a worker wrote. No new dependency, no credential, no network code in airlock: the receiver does its own sending. airlock stays generic and `check_generic` stays clean.

## The lane file

```yaml
notify: {command: [notify/hook], events: [run_started, attempt, run_ended, run_refused]}
```

- At the top level, beside `base_image`: one receiver for the lane file. Every event names its `lane`, so a receiver can send each lane's events to a different place. A per-lane `notify` can be added later without breaking this one.
- `command` is a list, run with no shell. A program given as a relative path (one with a `/`) is found from the lane file's folder; a bare name is looked up on `PATH`.
- `events` defaults to all four.

## What leaves the host

One module decides: `engine/src/airlock_engine/view.py`, the module the run viewer design (airlock-lab PR #2) proposes for exports. Every field is named there and nothing is copied through whole. A new field is a change to that module and its tests, as a new word to a worker is a change to `crossing.py`. Whichever of the two is built first builds `view.py`; the other adds to it.

Every event:

| Field | What |
|---|---|
| `schema` | `1`. Added fields keep it; a changed meaning raises it |
| `kind` | `run_started`, `attempt`, `run_ended` or `run_refused` |
| `run_id`, `seq`, `at` | the run, the ledger sequence number of the event that caused this, and its time (UTC, ISO 8601) |
| `ticket`, `lane`, `round` | as in the ledger |
| `title` | the ticket's title, cut to 120 characters and made plain (control characters out). The owner's text, already in the pull request's title |

By kind:

| Kind | Sent after | Fields |
|---|---|---|
| `run_started` | the `run_started` event, on a first start and on each resume or round | `resumed` |
| `attempt` | `filter`'s `stage_finished` (tested), `assemble`'s that failed (`build_failed`), or `collect`'s with no commit (`no_commit`) | `iteration`, `outcome`; when tested, `criteria_met`, `criteria_total`, `failing_all`: the counts the worker already sees |
| `run_ended` | `graph_result` | `result` (`passed`, `failed`, `stopped`), `reason` (a code, below), `pull_request` (`url`, `draft`) or null, `pipeline` (its address) or null, `iterations`, `rounds`, `wall_s`, `cost_usd` |
| `run_refused` | any refusal by `run`, `resume` or `feedback` before anything starts; no ledger event | `command`, `reason` (a code, below), `held_by` (a run id) for `lane_held`. No `seq`; `run_id` when a run was named; `ticket` and `title` when one is known |

Nothing else: no scorecard content (scenario ids, inputs, outputs), no build log, no fault detail, no worker output or summary, no ticket body, spec or feedback text.

### The reason code

`graph_result`'s `reason` is free text today. A fault's ends `kind: detail`, and a stage that stopped the run adds its output's `reason`. Neither may leave. `run_ended.reason` is one of:

- `""` for a pass;
- a fault's kind, from the closed list in `faults.py` (`budget_spent`, `over_budget`, `meter_unreachable` and the rest);
- `stage_signal`, with `stage` and `signal` beside it: both are names airlock fixes, never text a stage made;
- `graph`, with the `fail` node's declared reason from the lane file: the operator's own words.

`graph_result` gains a `code` field with this, so the code is recorded once at the source and not parsed back out of text.

### Refusals

`run_refused` covers every refusal, not only the meter's, because the one running these commands may be an agent on a loop rather than a person reading the terminal. Each is a fixed code; the refusal's own words (which hold paths and figures) never leave:

| Code | When |
|---|---|
| `meter_down`, `meter_unreadable`, `meter_unclear`, `daily_limit`, `meter_stopped_run` | the meter is not answering, cannot read its config, answered with figures that are not numbers, has its daily limit reached, or has stopped the run |
| `lane_held` | an earlier run's pull request in the lane is still open; `held_by` names that run |
| `no_ticket_waiting`, `no_such_ticket`, `no_such_lane`, `no_such_run` | nothing to run, or a name that is not there |
| `lane_file` | the lane file's checks failed (a missing folder, a credential program not found and the rest); `problems` gives how many |
| `run_ended` | `resume` of a run that has ended |
| `run_still_going` | `feedback` for a run that has not ended |
| `joint_lane` | a ticket named for a joint lane, or a joint lane's run resumed or given feedback |
| `feedback_missing` | a round's feedback is no longer in the run's folder as it was given |
| `feedback_unreadable` | the feedback file is not a regular file, cannot be read, or is in a place it may not come from |
| `other` | any refusal not listed; a test fails if `control.py` raises one without a code |

`CannotStart` gains a `code`, set where it is raised, so the code is never read back out of the words.

A refusal can only be sent when the lane file can be read and its `notify` passes its own check (below). A lane file that cannot be parsed, or whose receiver is refused, sends nothing; the refusal is on standard error as today, and an agent on a loop sees the exit status.

### The pull request

Its address is already in `deliver`'s and `hand_back`'s `stage_finished` output (`url`), and the pipeline's is in the `pipeline` event. Whether it is a draft is not recorded and cannot be told from the stage: `hand_back` leaves a pull request ready when the owner has not yet answered feedback. Both stages add `draft` to their output.

## Running the receiver

- **After the ledger.** airlock sends an event only once the event that caused it is written.
- **It never changes the run.** Working folder: the lane file's folder. Environment: `PATH`, `HOME`, `LANG` and `TZ` only, and no credential. The JSON on standard input, then standard input closed. Standard output and error discarded. At most 10 seconds, then the whole process group is ended, so a child the receiver started cannot hold the run.
- **Failures are recorded, not raised.** A command that cannot start, exits non-zero or times out adds a `notify_failed` event (`kind`, and `exit_status` or `timed_out`), and the run carries on. `run_refused` has no run to record it in, so its failure is one line on standard error.
- **At least once.** A resumed run may send an event again. `seq` lets a receiver put events in order and drop repeats.
- **Slow work is the receiver's.** One that posts to a service should queue the event and return.

A run killed outright sends no `run_ended`. Its `resume` sends `run_started` with `resumed: true`.

## Never running what a worker wrote

`airlock check` resolves the program and refuses it if it is inside, or is a link into, any of: the lane's `.airlock` folder (the run records and the host's clone of the worker's branch are there), a spec folder, hidden tests, a tickets folder, or a credential file's folder. Each is asked of the file system (`inside`), as the spec folder's checks are. `check` never runs the command.

`run` and `resume` make the same check before the run starts, since the file system can change after `check`. A receiver that fails it is a `misconfigured` fault, and the run does not start.

What this does not cover, said in the docs: a receiver kept in the product's own repository, pulled after a worker's pull request is merged, runs what was merged. That is the operator's choice, as with any merged code.

## Testing a receiver

```
airlock notify --test [--lanes FILE] --lane NAME [--kind run_ended]
```

Sends one made-up event of the kind, with `test: true` and `run_id: "test"`, to the lane file's receiver; prints its exit status, or that it timed out; writes nothing to the ledger. The made-up event is built by `view.py` from a fixed sample, so it has every field a real one has.

## Tests

Each claim gets a test, named as a sentence:

- A notification holds no scorecard content: a run whose scorecard, build log, harness log, fault detail and worker summary hold marker strings sends no marker.
- A run's end gives a reason code and never the fault's detail.
- A handed-back pull request that stays ready is sent as not a draft.
- A receiver that exits non-zero, hangs past 10 seconds or cannot start adds `notify_failed`, and the run ends as it would have.
- A receiver that starts a child that never ends does not hold the run past 10 seconds.
- A receiver is given no credential in its environment.
- `check` refuses a receiver in the `.airlock` folder, a spec folder, hidden tests, a tickets folder or a credential's folder, and one linked into any of them.
- `run` refuses a receiver moved into the `.airlock` folder after `check`.
- A resumed run sends `run_started` again with the same `run_id` and a later `seq`.
- A run the meter refuses sends `run_refused` with its code.
- Every `CannotStart` in `control.py` carries a code from the list, and none of a refusal's own words is sent.
- A lane held by an open pull request sends `lane_held` naming the run that holds it.
- A lane file that cannot be parsed sends nothing and exits as today.
- `notify --test` sends one event with every field and writes nothing to the ledger.

All run with the local forge and a fake worker: no sandbox, meter, money or Docker.

## Effort

| Work | Days |
|---|---|
| `view.py`'s notification fields, reason codes, `code` on `graph_result`, `draft` on the pull request | 1 |
| Running the receiver, `notify_failed`, the four sending points | 1 |
| The `check` and start-of-run refusals | 0.5 |
| A code on every refusal, `run_refused` from `run`, `resume` and `feedback` | 0.5 |
| `airlock notify --test` | 0.5 |
| Docs (`interfaces.md`, a section in `operating.md`), contract, review | 0.5 |

About four days. It is built before the run viewer's stage A, which then adds to `view.py`.

## Open questions for Andy

1. ~~**Order.**~~ Settled by Andy, 11 December: notifications are built before the run viewer's stage A, and settle `view.py`'s run summary and reason codes, which the viewer then reuses.
2. ~~**The ticket's title.**~~ Settled by Andy, 11 December: in, cut to 120 characters and made plain.
3. ~~**`run_refused`.**~~ Settled by Andy, 11 December: every refusal, since an agent on a loop may be running the commands (see "Refusals").

## Not in this design

Built-in support for any chat or tracker service; retries or a queue inside airlock; events for each stage or each model call; a receiver per lane.
