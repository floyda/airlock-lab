# airlock: cheaper model sessions, fewer wasted calls, and a report that shows both

Proposed on 19 December 2026, from Andy's question: "Did we review the token costs? and perhaps also caching? Also are there any wasted turns? bad tool calls?" **Approved when merged.** Nothing new crosses to a worker. One change narrows what a reader's Claude Code can do; one gives readers their own image layer.

## What the week's runs show

Read from the two ledgers on the Mac and the 457 trajectories beside them: the game (13 to 19 December, 197 runs) and the parcel demo (12 and 13 December, 16 runs). Dollars are list prices for the tokens, as Claude Code reports them; the runs used Andy's subscription.

| | sessions | cost | cache hit |
| - | -: | -: | -: |
| Game readers, Opus (`read-2`) | 176 | $186 | 90% |
| Game readers and checkers, Sonnet (`read-1`, `explain`, `recheck`) | 216 | $82 | 88% |
| Game tickets, Sonnet | 20 | $20 | 97% |
| Parcel, all | 45 | $7 | 84 to 94% |
| **All** | **457** | **$295** | |

Where the $295 went:

- **Cache writes: $173 (58%).** 99.7% of the 28.9 million tokens written to the cache were written with a one-hour life, at 1.6 times the five-minute price (Opus $8 a million, not $5; Sonnet $4, not $2.50).
- Output, mostly thinking: $78 (26%).
- Cache reads: $41 (14%).

The cache itself works. Of 4,150 model calls after a session's first, one read less than 10,000 tokens from the cache: a sub-agent the T-014-1 worker started. Each session's first call read about 17,000 tokens left by the session before it. A session writes a lot because it reads a lot: a reader writes about 80,000 tokens in its 10 or so calls, most of it the specification and the cases it has read.

The one-hour life buys nothing. No reader, checker or explainer session paused for more than 2 minutes between calls; the median reader session lasted 71 seconds (Sonnet) and 93 seconds (Opus). Of 24 ticket sessions, one paused for longer than 5 minutes, and that was T-014-1 waiting on a reminder it set itself (airlock issue #55). Claude Code asks for the hour on its own because a subscription within its plan gets it by default ([Claude Code: cache lifetime](https://code.claude.com/docs/en/prompt-caching#cache-lifetime)).

Failed tool calls: 154 of 8,661 (1.8%).

| what failed | calls | where |
| - | -: | - |
| `import jsonschema`: no such module | 51 | readers checking their answers against `answer.schema.json`, as the prompt asks them to make them fit |
| a call to a tool named `bash` (lower case), which does not exist | 25 | 25 Sonnet sessions, once each: 19 readers, 6 ticket workers |
| a reader's own simulator crashing, a case file read under the wrong name | about 70 | ordinary work |
| Playwright's browser missing | 6 | T-012-1 only; later tickets took screenshots |

Other wasted time: T-014-1 held its session open for 7 minutes after its work was done (issue #55), started a sub-agent, and its trajectory's closing line counts 2 turns where it made 73 tool calls, so `airlock report` shows 2 turns for it. One reader session (chunk-22-5) ended with no closing line.

## What airlock reports today, and what it does not

- `airlock report RUN` gives, for one run, each stage's time, turns, tokens, cache read and written, hit rate and cost, and says where a resumed session's cache had gone cold.
- `airlock spend` gives dollars by lane for today, the last 7 days and in all.
- `airlock meter status` gives today's total against the daily limit.

None of them looks across runs by role or model, says how much of the cost was cache writes or which life they had, or counts failed tool calls. The ledger cannot: `model_call` keeps input and cache tokens but not output tokens, and nothing reads `is_error` from the trajectory. This review had to read the trajectories by hand.

## What changes

### 1. Every model session asks for the five-minute cache

`worker.command` passes `"promptCacheTtl": "5m"` in the `--settings` it already builds, for every stage that runs Claude Code: implement, repair, read, recheck, explain, sabotage. A lane may set `cache: 1h` to keep the hour; airlock check refuses any other value.

On this week's tokens that is about **$65 less (22% of $295)**, taking the same tokens at the five-minute price. A run that starts more than 5 minutes after the last pays to write its 17,000-token prefix again: under $0.10 a session, a few dollars a week. Claude Code 2.1.242 or newer reads the setting; the base image has 2.1.314.

### 2. Readers get only the tools they use

For the stages whose job is fixed and narrow (read, recheck, explain), `worker.command` passes `--tools Bash,Read,Write,Edit,Glob,Grep`. Ticket stages (implement, repair, sabotage) keep Claude Code's full set, less the scheduling and messaging tools issue #55 blocks, because a ticket may need a tool no one foresaw (Andy, 19 December).

Every session today is offered about 25 tools, among them `ScheduleWakeup`, `CronCreate`, `RemoteTrigger`, `PushNotification`, `SendMessage`, `Workflow` and `Agent`. In the week readers used only Bash, Read and Write. The allow-list keeps a tool a new Claude Code adds out of the readers' sessions until airlock names it, and shortens the prefix their calls send. It does not stop the lower-case `bash` calls: those name a tool that does not exist.

### 3. Readers get a reader image with a JSON Schema library

Every agreement lane hands its readers a JSON Schema (`answer.schema.json`) and asks that each answer fit it, so readers try to check their answers, and 51 times this week `import jsonschema` failed. Andy (19 December): a line in the prompt is no guarantee it is followed; if readers always need the library, make it available, and not in every ticket worker's sandbox.

- **airlock's reader layer.** `airlock-sandbox build-image` builds `airlock-reader:<tag>` on top of the base image whenever it builds the base: the base plus a pinned `jsonschema` in its `python3`. Nothing else changes in it. No new command, and ticket sandboxes still start from the base image or the lane's dev image.
- **A lane's own reader layer.** An agreement lane may set `agree.image: <path>`, a definition kept on the host beside the lane file, as a footprint lane's images are. It starts from the reader layer, through the same build argument as a dev or run image, and is checked by the same rules. `airlock images --lane NAME` builds it; `airlock check` says when it is missing or out of date, as it does for a ticket lane's images.
- **Who uses it.** The read, recheck, relook and explain stages start their sandboxes from the lane's reader layer, or airlock's when the lane names none. Nothing new crosses: the image holds tools, not the product or its tests.

Nothing is added to the prompts.

### 4. `airlock spend` shows where the money went

No new command. Under the dollars it prints now, `airlock spend` adds, for the last 7 days, one line for each stage and model: sessions, cost, cache hit rate, the share of cost that was cache writes and how much of that was written for an hour, output tokens, failed tool calls and calls to a tool that does not exist. The dashboard's spend panel shows the same table.

For that the ledger needs two more things, both read from what the worker already prints:

- `model_call` keeps `output`, the output tokens of the call.
- A new `session_finished` event, written when a worker's output ends, keeps the closing line's turns, API time and cost, and the counts the reader makes as the lines go by: tool calls by tool name, tool calls that came back as errors by tool name, calls to unknown tools, and whether the session set a reminder.

The turns `airlock report` shows come from the tool calls counted, not the closing line's `num_turns`, which a reminder resets.

## What it does not do

- It does not change the readers' models. Andy wants two different models reading (18 December).
- It does not try to stop the model calling `bash` in lower case. Each one costs one short call, about $0.01 to $0.03: under $1 in the week.
- Pooled reading (merged 18 December, airlock PR 57) already cuts how many times the specification is read, and with it most of the cache writes. These changes stack with it. Next week's `airlock spend` shows by how much.

## Tests

- `worker.command` with a lane of no `cache` setting passes `promptCacheTtl` `5m`; with `cache: 1h` it passes `1h`.
- A read, recheck or explain stage passes `--tools` with the six tools; an implement stage passes no `--tools`.
- `airlock check` refuses `cache: 2h`.
- A read stage starts its sandbox from `airlock-reader:<tag>`, or from the lane's `agree.image` layer when it names one; an implement stage never does.
- `airlock check` reports an `agree.image` that does not start from the reader layer's build argument.
- A trajectory with a tool result marked `is_error` and a call to an unknown tool gives a `session_finished` event with both counted.
- `airlock spend` on a ledger with two models and both cache lives prints the right shares.
- A session that calls `ScheduleWakeup` in a fake trajectory still has its turns counted from its tool calls.
