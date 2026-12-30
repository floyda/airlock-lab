# airlock: say when a model refused the work

Proposed on 30 December 2026, from [floyda/airlock#83](https://github.com/floyda/airlock/issues/83). **Not yet approved.** It records a reason the host can already see and shows it to the owner. Nothing new crosses to a worker: a refused worker is told nothing it was not told before. A refused review now stops the ticket rather than letting it through unreviewed.

## Why

In the 0.7.0 rehearsal one saboteur's try ended `void (no_commit)`. The model's safeguards had stopped the request, and the model it fell back to declined it too. The report looked the same as for a saboteur that wrote nothing.

The two mean different things to the owner:

- **Refused:** it tested nothing and will most likely be refused again. The owner may want another model for that role, or a criterion worded so that breaking it does not look like harm.
- **Wrote nothing:** another try may do better.

The same gap is in every role that runs a model, not only the saboteur. Today `worker.Reader.fault()` reads a login failure, a usage limit and a gateway's refusal from fields, and nothing else. A model that declines ends like one that finished with nothing to show.

## What it does

### 1. The host reads a refusal from fields

`worker.Reader` notes a model call whose answer says the model declined, from the answer's own fields (its stop reason, and the fallback's, as Claude Code records them in the stream), never from its wording. `Reader.refused` is true when the **last** answered call ended that way. A refusal earlier in a session that the model then got past is not counted.

The exact fields are to be read from the rehearsal's trajectory on the Mac before the code is written, since none of airlock's recorded runs in the cloud holds one. If Claude Code records no field for it, this note stops there and says so in the issue, rather than reading the model's words.

### 2. One new reason, in fixed words, for every role

| Role | Today | With this note |
|---|---|---|
| Saboteur | `void`, reason `no_commit` | `void`, reason `refused`: "the model declined to write this" |
| Ticket worker | no commit; the loop goes on, then `stuck` | new fault `model_refused`: the run stops, as for `usage_limit`, because a fresh attempt would meet the same refusal |
| Reader (agreement) | no answer file, so its cases are undecided | the chunk is handed back with reason `refused`, and the explainer is not run |
| Recheck's checker, explainer, lessons drafter | ends with nothing written | its stage records `refused` instead of its "nothing written" reason |
| Reviewer | `nothing_written`, and the ticket goes on unreviewed | new fault `review_refused`: the ticket stops and is handed back to the owner, "the model declined to review this". Nothing is delivered unreviewed |

In each case the words are airlock's, never the model's.

**A refused review stops the ticket** (Andy, 30 December: "why would just ignore a review … surely the reviews are still just as important"). Since the note of 30 December on the reviewer's faults, a review is part of what "passed" means, so a ticket whose reviewer declined has not passed. It is not delivered. The run stops with `review_refused`, the attempt that passed everything else is kept on its branch, and the owner chooses: another reviewer model in the lane file and `airlock run` again, or `airlock feedback` to say what to do. This is only for a refusal. A reviewer that fails for any other reason (its sandbox, its money, its time) is out of this note and stays as it is today.

### 3. The owner sees it

- `airlock report` and the dashboard show the reason in its fixed words, beside the role and the model.
- A notification for a stopped run names `model_refused` like any other fault.
- `airlock spend` is unchanged: the money spent is counted as now.

## What crosses

Nothing new. A refused saboteur, reader or reviewer reaches no worker. A ticket worker that is refused is not sent round, so it is told nothing more.

## Questions for Andy

1. **Should a refused ticket worker stop the run?** Proposed: yes, as a usage limit does, so money is not spent asking again. The other choice is one more attempt, then stop.

Settled by Andy on 30 December: a refused review stops the ticket and hands it back; it is never delivered unreviewed.

Merging takes the proposed answer unless the pull request says otherwise.

## Left out

- **Trying another model by itself.** The owner chooses each role's model in the lane file, so airlock says why and leaves the choice there.
- **Rewording a criterion for the saboteur.** That is the owner's, and is helped by knowing which criterion was refused, which the report shows.

## Tests

- A saboteur whose last call was declined is `void` with reason `refused`, not `no_commit`.
- A saboteur that wrote nothing and was not refused is still `void (no_commit)`.
- A declined call that the model later got past is not a refusal.
- A ticket worker whose last call was declined stops the run with fault `model_refused`.
- A refused reader hands the chunk back with reason `refused`, and no explainer runs.
- A refused reviewer stops the ticket with `review_refused`, hands it back to the owner and delivers nothing.
- The attempt that passed everything but the review is kept on its branch after a refused review.
- The report and the dashboard show the fixed words and never the model's own.
- The refusal is read from fields only: a worker's reply that merely says "I can't help with that" is not a refusal.
