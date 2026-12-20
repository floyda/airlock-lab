# airlock: when the connection drops

Proposed on 19 December 2026, after a game run on Andy's Mac lost its internet for a few minutes. **Approved when merged.** Nothing new crosses to a worker or a reader: a stage that is run again is handed what it was handed the first time.

## Why

On 19 December the Mac lost its connection while `chunk-19-11` of the game's agreement lane was being read. The second reader had made ten model calls. Its eleventh could not reach the API. Claude Code tried again ten times over about three minutes, then gave up:

```
API Error: Can't reach the API server — check your internet or DNS (EAI_AGAIN)
```

What airlock did next was wrong at every step:

1. The reader stage ended as `done`, with all 92 cases `missing` (`stage-15/taken.json`). It had cost $0.71.
2. `compare` took each missing answer as that reader's answer, so every case "disagreed".
3. The chunk was handed back, and the explainer was paid $0.54 to explain 92 disagreements that were only a dropped connection.
4. The operator had to read the report, see what had happened, and run the chunk again (`chunk-19-12`).

Nobody's reading of the specification was at fault. The connection was. A dropped connection should never look like a disagreement, a failed attempt or a rejected login, and it should never pay for a follow-on stage.

## What a drop looks like

From the reader's own output (`trajectory-15.jsonl`), every one of these is already there to be read, without reading any of its words:

- ten `system` lines with `subtype: api_retry`, `error_status: null`, delays growing from 0.5 s to 38 s;
- one last model call that Claude Code made up itself: model `<synthetic>`, with an `error` field (`server_error`);
- a closing `result` line with `is_error: true` and no `api_error_status`.

`worker.Reader` already counts a made-up call as not answered (`worker.py:164`). But it only raises `model_unreachable` when *no* call was answered (`unanswered()`, `worker.py:191`). A worker that loses its connection part way through has some calls answered, so nothing notices.

## What happens today, part by part

| Part | When the connection drops | Where |
|---|---|---|
| Reader | Ends `done` with its answers missing. `compare` counts them as disagreements; the chunk is handed back and the explainer runs. | `stages/read.py:239`, `stages/compare_answers.py:51` |
| Checker (`recheck`) | Writes no list, so the chunk is read whole. Safe, but every case is paid for again. | `stages/recheck.py:244-252` |
| Explainer | Ends `done` with "the explainer wrote no report". Its spend is lost, and nobody is told why. | `stages/explain.py:170-183` |
| Ticket worker | Ends `done` with whatever it had committed. The attempt is tested and fails, so a round is spent and the next worker is given "no new commit was found" or failing counts. Two such rounds in a row end the ticket as `stuck` and hand it back. | `stages/implement.py:366-404`, `runner.py:192` |
| Saboteur | Ends with no result: `worker_crashed`, a fresh worker. | `stages/sabotage.py:89` |
| A worker with no call answered at all | `model_unreachable`: the run stops for a person. This is right for a bad gateway setting, and too quick for a short drop at the start. | `faults.py:67` |
| Laptop asleep | Already handled: a missed heartbeat starts a fresh worker, up to 5 times a ticket, then stops. Not changed here. | `faults.py:42`, `runner.py:275` |
| Forge (push, clone, pull request) | Retried after 30 s, 2 min and 5 min, then `forge_unreachable`, which stops. Good. **But** before each retry it asks `gh auth status` (or `glab auth status`) whether the login still works. With no network those fail at once too, so a dropped connection is most likely reported as `login_rejected`, which is never retried. | `forge.py:144-155`, `forge.py:277-282`, `forge.py:603-616` |
| Pipeline gate, waiting | One look at the pipeline that cannot be made stops the run as `pipeline_unfinished`. A resume picks the same pipeline up again, so nothing is lost but a person's time. | `stages/pipeline.py:83`, `stages/pipeline.py:103-118` |
| Meter | Runs on the Mac, so a dropped internet connection does not stop it. Calls that fail upstream are not booked. Not changed here. | `meter/service.py` |
| Notifications | A receiver that fails is recorded as `notify_failed` and never tried again, so a notification sent during a drop is lost. | `notify.py:116-142` |
| Dashboard | Served on the Mac. The page reconnects every 2 s and carries on from the last item it had. Good. | `viewer/index.html:1094-1099` |

## What it should do

### One new fault: `connection_lost`

A model stage (reader, checker, explainer, ticket worker, saboteur) raises `connection_lost` when the stage's own output shows that its last model call was made up by Claude Code (`<synthetic>` or an `error` field) and the closing line is an error with no HTTP status, or a 5xx status. Only fields are read, never words, as `Reader.fault()` already does. A worker that ends without a closing line, with the same last call, counts too.

`model_unreachable` stays for a worker with no call answered **and** a network that is up (see the next part). That is a setting problem, and a person must look.

### Wait for the network, then run the stage again

On `connection_lost`, or on `model_unreachable` while the network is down:

1. **Record it.** A `fault` event with kind `connection_lost`, and the stage's spend kept, as `_cut_short` already does, with `ended_by: connection`.
2. **Wait.** The engine checks every 30 s whether the model's host can be reached from the Mac: a plain connection to the host the gateway sends calls to, with no model call and nothing spent. The ledger gets `network_waiting` and `network_back` events, so the dashboard can show "waiting for the network since 17:31".
3. **Run the stage again** once the host answers, from the start, in a fresh sandbox, handed exactly what it was handed before. A reader is a fresh reader; a ticket worker restarts the round with a fresh worker, by the path a lost worker takes now.
4. **Limits.** At most 2 such reruns in one run, on their own count (like the laptop-asleep allowance), so they never use up the two fresh-worker restarts. Each rerun is paid from the run's own `ticket_usd`. If not enough is left, the run stops; it does not fail.
5. **Give up cleanly.** If the network has not come back after 15 minutes, or the reruns are used up, the run **stops** with "the connection was lost" in plain words. A ticket run can then be resumed. An agreement run cannot be resumed today, so its chunk is run again, as now.

A run that stopped this way never hands back, never fails and never starts a paid follow-on stage.

### Per part

- **Reader.** As above. As a second guard, `compare` refuses to compare a round in which any reader took no answer at all, and the run stops as `reader_failed` in place of a disagreement (see question 4). With either guard the trigger case would have cost one more reader ($0.71) and no explainer ($0.54), and the chunk would have agreed in the same run.
- **Checker.** On `connection_lost`, wait and run the checker again once, before falling back to reading the chunk whole.
- **Explainer.** On `connection_lost`, wait and run it again once. If it still fails, its reason says "the connection was lost" in place of "the explainer wrote no report". The run is handed back as now.
- **Ticket worker.** As above. A dropped worker's round is not tested and not counted, and nothing about the drop is told to the next worker.
- **Saboteur.** As the checker: once more, then as now.
- **Forge.** Before calling a failure a rejected login, check whether the forge's host can be reached at all. If it cannot, it is a dropped connection: keep to the 30 s / 2 min / 5 min retries, then `forge_unreachable`. Only an answer from the forge that says the login is bad is `login_rejected`.
- **Pipeline gate.** A look that cannot be made is not the end. Keep looking every 30 s until the lane's `pipeline_minutes` run out, and stop as `pipeline_unfinished` only then. Record the first failed look and the first good one after it.
- **Notifications.** A notification that failed is tried again once, a minute later, on its own thread so the run does not wait. If it fails again, `notify_failed` is recorded as now.
- **Meter and dashboard.** No change, apart from showing the new waiting state.

### What the ledger and report say

- `fault` events with kind `connection_lost`, and `network_waiting` / `network_back` events with times.
- `airlock report` gives one line: "The connection was lost twice; the run waited 4 min and ran 1 reader again ($0.71)."
- `airlock spend` counts the dropped stages' spend under its own heading, "lost to dropped connections", so it can be seen over a week.

## Settings

None needed. Lane files may set:

```yaml
    network: {wait_minutes: 15, reruns: 2}   # optional; these are the defaults
```

## What is not changed

- A worker's prompt and what crosses to it. A rerun is handed exactly what the first try was.
- Claude Code's own retries (about three minutes) come first, as now.
- An agreement run is still not resumed: the reruns happen inside the run.
- The laptop-asleep allowance and the meter.
- The Claude session on the Mac that starts runs pausing while the Mac is offline is outside airlock.

## Questions for Andy

1. **How long to wait for the network before stopping?** Settled 20 December by Andy's yes: 15 minutes, checked every 30 s. Longer than most drops; short enough that a dead line does not hold the run for hours.
2. **How many reruns in one run?** Settled 20 December by Andy's yes: 2, on their own count, paid from the run's own cost limit.
3. **A ticket worker that drops: a fresh worker, or let it carry on?** Settled 20 December by Andy's yes: a fresh worker now. Nothing new crosses, and it is the path a lost worker already takes. Carrying on in the same sandbox would keep its unsaved work, but needs one new fixed line to the worker ("the connection dropped; carry on"). We can add that later if drops turn out to be common.
4. **A reader that writes no answers at all, for any reason: a disagreement, or a failed reader?** Settled 20 December by Andy's yes: a failed reader. Run it again once, then stop as `reader_failed`. Never compare it, never explain it. A reader that answered nothing has not read the spec differently; it has not read it.

## Tests

- A reader whose last call was made up by Claude Code, with an error closing line, raises `connection_lost`, not `done`.
- A reader with no answers taken is never compared, and the explainer never runs for it.
- On `connection_lost` the engine waits until the model's host answers, then runs the stage again in a fresh sandbox, handed exactly what it was handed before.
- A stage dropped by the connection is run again at most twice in a run, and never uses up the fresh-worker restarts.
- A run whose network does not come back within the wait stops, and neither fails nor hands back.
- A dropped stage's spend is recorded and counted against the run's cost limit.
- A ticket worker dropped by the connection does not spend a round, and the next worker is told nothing about it.
- A forge call that fails while the forge's host cannot be reached is retried, not reported as a rejected login.
- A pipeline look that cannot be made is retried until `pipeline_minutes`, and a later good look carries on.
- A failed notification is tried once more a minute later, without holding up the run.
- A worker with no call answered while the network is up still stops as `model_unreachable`.
