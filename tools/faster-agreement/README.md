# Real checks of the faster agreement

The checks that `docs/specs/2026-12-22-airlock-faster-agreement-design.md` sets for changes 1 and 4. This folder was committed before any of them was run, so the planted gaps could not be chosen to suit the result.

## What is run

| Check | Lane file in the trial folder | Passes when |
|---|---|---|
| Replay the real edit from draft 24 to draft 25 of the worked example, 26 chunks and 1,655 cases | `replay/lanes.yaml` | every chunk agrees, no agreed answer differs from the answers agreed on draft 25, and it costs under $9 |
| Six missing rules, one full pair of readers over 280 cases (chunks 12, 20 and 22) | `gaps/lanes.yaml` | each of the six shows: at least one case that only that rule decides is split or called undecided |
| A $1 limit on one chunk | `limit/lanes.yaml` | both readers stop, and the overspend is no more than the calls in flight, about $1 |

The Mac's memory is watched while two sandboxes run. Two sandboxes at once is the most.

If a gap is missed, nothing is released until the same cases have been read in today's small pools too (about $15), and the owner is asked first.

## The six rules taken out

`plant_gaps.py` holds the exact words, 29 edits in all. The specification says most rules more than once, so every place that gives the answer was changed. `gaps.json` lists the cases each rule decides. They were found by changing that rule in the operator's simulator and seeing which answers change.

| Gap | What the specification no longer says | Cases it decides | Decided by it alone |
|---|---|---|---|
| 1 | how many users leave when a fault goes off (`FAULT_LEAVE` has no value) | 15 | 14 |
| 2 | which person an incident calls, by day and by night | 12 | 11 |
| 3 | what a `review` card does when it runs out | 6 | 5 |
| 4 | which hours are lost to low morale, a rotting codebase or a poor harness (only "every other hour") | 10 | 9 |
| 5 | the speed a person at level 2 adds | 17 | 16 |
| 6 | how many days of wage a `fire` costs (`SEVERANCE_DAYS` has no value) | 10 | 9 |

Gaps 1, 5 and 6 are a missing value, 2 is a missing choice, 3 a missing outcome and 4 a missing "which". In 2 and 4 a careless reader could guess and be right, so they are the hardest.

## Running it

    python3 make_trial.py <lights-out-spec clone> <lights-out-holdouts clone> <new trial folder>
    airlock run --lanes <trial folder>/replay/lanes.yaml --lane replay
    python3 score.py replay <trial folder>
    python3 score.py gaps <trial folder>

`make_trial.py` copies and starts nothing. No copy has a remote, so nothing can be pushed from it. Each lane file has a ledger of its own. The answers for draft 25 are in `key/`, which no lane names.

## Results, 23 December (airlock PR 72 at e1b5354)

| Check | Result | Cost by the meter |
|---|---|---|
| $1 limit | Passed. Both readers stopped at $1.01 by airlock's count, and no sandbox was left | $0.90 |
| Six missing rules, first try with a $5 limit | No result. It stopped before either reader handed in an answer | $3.81 |
| Six missing rules, second try with an $8 limit | Passed. All six showed, on all 64 cases that only one of them decides. In all 73 of 280 cases did not agree; one of them is outside `gaps.json`, and one reader tied it to gap 6 | $3.97 |
| The replay, with a $12 limit | All 26 chunks agreed in one run of 28 minutes, and none of the 1,655 answers differs. **Three cents over its mark of under $9.** 306 cases had to be read and a session holds 300, so a second pair of readers read the last 25 for $2.34 | $9.03 |

The second try used the same rules and the same cases as the first. Only the limit changed, with the owner's yes.

The replay was first planned with an $8 limit. The owner agreed to $12 before it ran, since airlock's own count runs high; it peaked at about $9.60, so $8 would have stopped it.

## The skill that reviews a specification (airlock PR 75)

| Check | Result | Cost |
|---|---|---|
| The copy with the six missing rules above, in a fresh session; at least five must be reported | **Not passed.** Three of six | $1.22 |
| The improved skill (7bab213) on a copy with six other missing rules, same mark | **Not passed.** Three of six again: a choice, how a draw picks, an undefined state. It missed a value, an "otherwise" and the order of two steps | $1.38 |
| The real draft 25; a person marks at least half the findings useful | 11 findings, not marked yet. The comparison with draft 24 was refused by the permissions it was given | $1.56 |

The second try needed other rules, or it could have passed by having been fitted to the first ones. `plant_more_gaps.py` takes out six more, each a different kind of gap. It was written after the skill was improved (PR 75 at 7bab213) and without reading that change, and before any second try. The mark stays at five of six: a gap counts only when a finding names that missing rule.

Both reviews took under three minutes and did not work through the specification rule by rule, even when told to. What they did report held up, mistakes in the real draft 25 among them. A few lines of script with no model find every named value that is used and given nowhere: two in the first copy, one in the second, none in draft 25.

## Carrying on a run that reached its limit (airlock PR 76)

One chunk of 83 cases on draft 25, with real readers and the real meter.

| Try | Result | Cost by the meter |
|---|---|---|
| 1178c1a, $2 limit | **Not passed.** It stopped as it should, but the ledger said $1.63 and the meter $2.24, and no notice came at 80%. Both faults were then fixed | $2.24 |
| e066363, $2.75 limit | Passed. It gave notice, stopped at $2.76, kept the finished reader and started only the other one again. All 83 answers match draft 25's; ledger and meter agree, $2.62 at the stop and $4.58 at the end | $4.58 |

The notice came at 91% and not 80%, 33 seconds before the stop. The reader that was cut off had spent $1.86, which was lost. The step for a call that is booked after a run has closed was not needed, so only unit tests cover it.
