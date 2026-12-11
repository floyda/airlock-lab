# A run viewer and a live dashboard for airlock: design

Draft for approval, 11 December 2026. Every open question was settled with Andy the same day; approval is the merge of this note.

## What is wanted

Andy wants a frontend that shows people what airlock does: a ticket going through its path, the repair loop going round, the count of criteria met moving, the cost adding up, and a run handed back and carried on after feedback. It is for demonstrating the idea, not for running the factory.

It comes in two stages, each approved before it is built:

- **Stage A, a replay viewer.** `airlock export RUN` writes one file that tells a run's story. A page plays it back: no server, no network, no spend.
- **Stage B, a live dashboard.** `airlock serve` shows every lane and run on this machine as they happen, in the same page, read-only.

Done when, for A: a recorded run plays back in a browser from one file, with its graph, each iteration, the criteria met, the cost, faults, hand-back and feedback rounds, and the pull request; and the tests below pass. For B: a run started in a terminal can be followed live in the browser, from its first stage to `run_closed`, and nothing in the page can change a run.

## What does not change

The viewer only reads. Nothing it does starts, stops, resumes or gives feedback to a run; that stays on the command line. Nothing crosses to a worker, so `crossing.py` and `stages/filter.py` are untouched. The host never runs, builds or unpacks anything a worker wrote. airlock stays generic: no word of the worked example goes into the viewer, and `check_generic` stays clean.

## The clean room, for what leaves the host

Today, what leaves the host is a pull request. An export is a second way out: a file that will be shown on a screen, and may be sent on. So it gets the same rule issue #9 proposes for notifications, built once and used by both:

- **One module decides what goes in.** `engine/src/airlock_engine/view.py` turns a run's events and trajectories into a fixed list of items. Every field is named in that module; nothing is copied through whole. A new field is a change to that module and its tests, as a new word to a worker is a change to `crossing.py`.
- **Of the hidden tests, only what a worker already sees.** For each gate criterion: its id, met or not met, and how many of its checks fail. Never a scorecard, a scenario's name, input or output, a build log or `harness.log`.
- **Worker text as `watch` shows it.** For each worker action: its time, the tool's name and one short input (a command, a file path, a pattern), cut and made plain exactly as `watch.action_line` does. The worker's closing summary is in too: it is in the pull request already.
- **No secrets.** The export is scanned for the lane's credential before it is written, as a worker's output is (`airlock_sandbox/guard.py`); a hit withholds the file and says why. Absolute paths on the host are not included: folders are named relative to the lane file.
- **A version.** The file says `schema: 1`. Added fields keep it; a changed meaning raises it. The viewer refuses a schema it does not know.

The ledger's event bodies stay what they are: airlock's own, not a promise. Only the export's format is a promise.

**With run notifications (issue #9, design in airlock-lab PR #3).** That design uses the same `view.py`. Two things follow. The result's reason is the fixed code PR #3 adds to `graph_result` (`code`), never `graph_result`'s free-text `reason`, which can hold a fault's detail. And `view.py` has two sets of fields: a narrow one for notifications, which leave the machine, and a wider one for exports, which also carry the owner's own text (the ticket's body, feedback) and the worker's summary, all already in the pull request. Neither ever holds hidden-test detail.

**Build order.** Notifications first, as PR #3 proposes: they are smaller and settle `view.py`'s run summary and reason codes, which stage A then reuses. Stage A's `view.py` line below shrinks to about half a day.

## Stage A: the export

```
airlock export [--lanes FILE] [RUN] [--out FILE] [--html]
```

`RUN` defaults to the latest, as `status` does. It opens the ledger read-only and writes nothing under `.airlock/`.

The file holds:

| Part | What |
|---|---|
| `run` | id, ticket id, title and body, lane, the forge's kind, the pull request's address and whether it is a draft, the result and its reason code (`graph_result.code`) |
| `graph` | the lane's graph as declared: its stages, the loop with its `max`, the choice's branches. Enough to draw the ticket's path for any lane, not only the default |
| `budgets` | iterations, `ticket_usd`, `stage_minutes` |
| `items` | in ledger order, each with its `seq` and time: run started (and round), stage started and finished (signal, duration, cost), sandbox started (role only), each worker action, verdicts after `filter`, fault (kind and response, never its detail), iteration restarted, repo refused (reason code only), feedback given (round, and the owner's text), result, run closed |
| `totals` | wall time, model time, cost, iterations, rounds |
| `source` | `recorded`, or `simulated` when the ledger came from a fake worker (see "Footage"); the viewer shows the latter on every frame |

`--html` writes one self-contained page: the viewer with the export inside it, as JSON in a `<script type="application/json">` element with every `<` written `<`. One file to open, mail or put on a slide machine. Without `--html` it writes the JSON alone.

## Stage A: the page

A clickable mock-up of both screens, with made-up data, is in the project's artifacts ("airlock run viewer mock-up"). It is a sketch of the layout, not the build.

One HTML file with its own script and styles: no build step, no framework, no font or script from the network. It lives in airlock, under `engine/src/airlock_engine/viewer/`, and is shipped in the package.

What it shows:

- **The ticket's path**, drawn from `graph`: intake and prepare, the loop of implement, collect, validate and filter, then deliver or hand back. The stage running lights up; the loop shows which iteration it is on, out of how many allowed.
- **Criteria met**, one row per gate criterion, met or not, with its count of failing checks; and a small chart of failing checks by iteration, so the repair loop's progress can be seen.
- **The worker's actions**, a running list beside the graph, as `watch` shows them.
- **Cost and time**, adding up against the ticket's budget.
- **Faults, hand-back and feedback** as marks on a timeline: a fresh worker, a draft opened `[not passing]`, feedback starting round 2.
- **The result** and a link to the pull request.

The page must not get crowded. Settled by Andy, 11 December: the export may hold everything that is safe to show, but the page shows by default only what the mock-up shows. The ticket's body, the owner's feedback, the worker's summary and a fault's kind open on a click, beside the step they belong to, and close again.

Playing it back: play, pause, a speed (1x to 50x), long waits squeezed to a few seconds and marked so, and a timeline to jump to any point. Light and dark, from the reader's setting, as the diagrams are.

All text goes into the page as text (`textContent`), never as HTML. The page sets a strict content security policy (no network, no script but its own), so a worker that wrote `<script>` into a file name shows as that text and nothing more.

## Stage B: the live dashboard

```
airlock serve [--lanes FILE] [--port 8470]
```

A small server from Python's standard library: no new dependency. It answers on `127.0.0.1` only, and refuses a request whose `Host` is not `127.0.0.1` or `localhost` with its port, so a web page elsewhere cannot read it through a renamed address. It has no route that writes, no CORS headers, and serves no file from `.airlock/`: every answer is made by `view.py`.

| Address | Answer |
|---|---|
| `/` | the same page as stage A, in live mode |
| `/runs` | every run: id, ticket, lane, state, cost, pull request |
| `/runs/RUN` | that run's export |
| `/runs/RUN/items?after=SEQ` | a stream (server-sent events) of new items as the ledger and trajectory grow, using the reading that `watch.Follower` does now |

The page's first screen lists the lanes and their runs; choosing one opens the same view as the replay, following it. It reads the ledger read-only in write-ahead mode, so a runner is never blocked.

Showing it to people in a room is a screen share. Serving it beyond this machine is not part of this design.

## Footage: a run worth showing

The code is the smaller problem. Every real run so far passed first time, so no recorded run shows the repair loop with a real worker (the roadmap lists this as not proven). What there is, in the ledgers on Andy's Mac, not in git:

- the piece 5 runs: a ticket passing first time, and the joint lane;
- the ambiguous-specification experiment on 8 December: hand-back, feedback, round 2. The best existing story.

Three ways to show the repair loop, in order of preference:

1. **A real run that has to repair.** A toy ticket whose first attempt is likely to miss a criterion. A few dollars on the meter, under its $20 daily limit, and it would also prove a roadmap item. Andy's call, since `airlock run` spends money.
2. **The recorded runs as they are**, with the hand-back and feedback round carrying the loop.
3. **A simulated run**: the engine's tests already drive whole runs with a fake worker and a local forge. An export from one is marked `simulated` and shown so. Free, but a demo of a fake.

**Settled by Andy, 11 December: assume a real run that has to repair will be available.** That likely needs a ticket with a slightly richer set of requirements than the toy's, so that a first attempt misses something. What makes the loop go round, without making the specification unclear (an unclear one ends in a hand-back, which is the other story):

- more criteria in one gate, seven or so, where the toy has few;
- criteria that meet at a boundary: limits, rounding, ordering, an empty input, a time window's edge;
- two criteria that pull against each other, so fixing one can break the other for a round;
- hidden checks spread unevenly, so the count of failing checks falls round by round rather than all at once.

Choosing that ticket and its specification is its own small design, written before the run. `simulated` stays in the format for tests and for a page shown before any real run exists.

## Tests

Each claim gets a test, named as a sentence:

- An export holds no scorecard content: a ledger and run folder whose scorecard, build log and harness log hold marker strings, exported, and no marker is in the file.
- A fault's detail, a refused repository's text and a worker's summary are not in an export.
- An export holding the credential is withheld.
- Worker text is cut and made plain as `watch` does it (shared with `watch`'s tests).
- The page shows a worker's `<script>` as text, and loads nothing from the network: a browser test, marked so it runs only when asked, like the sandbox tests.
- The page refuses an unknown schema.
- `serve` refuses a foreign `Host`, has no route that writes, and answers nothing from `.airlock/` but through `view.py`.
- A live run's items arrive in order, once each, from `stage_started` to `run_closed`.

## Effort

Built by agents from a plan, as airlock is, with Andy's reviews between.

| Stage | Work | Days |
|---|---|---|
| A | `view.py` and its tests | 1.5 |
| A | `airlock export`, `--html`, the credential scan | 1 |
| A | the page: graph, verdicts, actions, timeline, playback | 2 to 3 |
| A | docs (`interfaces.md`, a section in `operating.md`), final review | 1 |
| B | `airlock serve`, the stream, the host check | 2 to 3 |
| B | live mode in the page, the run list | 2 |
| B | tests, docs, final review | 1.5 |

About 6 to 7 days for A, then 5 to 7 for B: two to three weeks in all. Doing them together saves a day or two over doing them apart, because B reuses A's module, page and tests whole; it does not change the plan. Footage is separate: a real repairing run is an afternoon once a ticket is chosen.

## Questions for Andy (all settled 11 December)

1. ~~**Ticket body, feedback text and the worker's summary.**~~ Settled by Andy, 11 December: an export carries all three; the page keeps them folded away (see "Stage A: the page").
2. ~~**Worker actions' detail.**~~ Settled by Andy, 11 December: commands and file paths stay.
3. ~~**Footage.**~~ Settled: a real run that repairs (see "Footage").
4. ~~**Issue #9.**~~ Aligned with its design (PR #3): one `view.py`, notifications built first.
5. ~~**The port.**~~ Settled by Andy, 11 December: 8470.

## Not in this design

Starting runs, resuming them or giving feedback from the browser; logins and users; serving beyond this machine; trends across many runs (the roadmap's later "dashboards and trends"). Stage B's run list is a first step towards the last.

## Amendment, 11 December 2026 (evening): what changed in airlock today

Six changes merged into airlock after this note was drafted, and the second worked example (airlock-lab PR 9) now plans to be watched in the dashboard. What each means here:

| Change | What the viewer must do |
|---|---|
| Run notifications (#9, airlock PR 17) | `view.py` now exists, with a narrow set of fields and a docstring that says the ticket's body, feedback and the worker's summary never leave. The export's wider set (settled above) is a second, named set in the same module, and the docstring is changed to say which set may carry the owner's own text. Neither set ever holds hidden-test material. `graph_result.code` is there to use |
| The pipeline gate (#13, airlock PR 18) | A `pipeline` stage at the end of the loop on a `gate` lane, `passed` or `failed`, with a wait of up to `pipeline_minutes` that does not count against `stage_minutes`. The graph shows it; the timeline shows the wait as waiting, not as the worker; a red attempt is told apart from a missed criterion; the pipeline's address is shown. A failed job's name and stage may be shown; its log tail is not exported (it is the project's text, and it may be long). `view.py`'s attempts do not yet count a red pipeline as an attempt: this adds it, for notifications too |
| Hidden checkers (#8, airlock PR 19) | Nothing new on screen: a criterion judged by a checker still shows as met or not, with counts. The export test's marker strings must include a checker's own output |
| The change's size in the pull request (#11, airlock PR 15) | The size line can be shown with the result, folded away like the other long text |
| No trace of the tool (#14, airlock PR 20) | The branch is named by the lane's template, so the viewer takes it from the ledger and never builds `ticket/<run id>` itself. A plain body is shown as written. The page and the export are airlock's own and say so; they live on the host and never go into the product's repository |
| An agreement lane (#10, being built) | A run of another shape: `read` for each reader, then `compare`, by chunk and round, with counts of agreed, disagreed and undecided cases. The export holds the counts and never a case or an answer, with a test. The page draws this path from the graph, as it does any other |

**Effort, again.** `view.py`'s first half is built, which saves about a day in stage A. The pipeline stage, footprint names and the agreement run add about two to three days. Stage A is about 7 to 8 days, stage B 5 to 7 as before.

**Stage B is now on the demo's path.** PR 9's phase 3 waits for the dashboard, so B is no longer "later": both stages are needed before ticket 1 of the second worked example is run.

## Also to settle before the plan (11 December, late)

Proposed answers, each written into the item: older ledgers export with unknowns; `--lanes` may be given more than once; the agreement part is built against #10's design and checked once #10 merges, and nothing else waits for it; `check_generic` and `check_docs` are widened to read `.html` and `.js`; times are shown in the viewer's zone, named. The browser test: settled by Andy, 11 December: Playwright as a development dependency only, one test marked `browser`, run only when asked.

- **Older ledgers.** Runs recorded before `graph_result.code` and the `pipeline` stage existed (the 8 December runs among them) must still export: a missing field is shown as unknown, never guessed from free text.
- **More than one lane file.** `serve` reads one lane file. If the second worked example keeps its agreement lane and its ticket lane in different files, `serve` takes `--lanes` more than once.
- **The agreement lane comes first.** Its events are not built yet; the viewer's part for it waits for #10, or is built against its design and checked once #10 merges.
- **A browser test needs a browser.** airlock has none in its tests today. The page's escaping and its no-network rule are proven by one test marked `browser`, run only when asked; adding Playwright as a development dependency is Andy's call.
- **A new kind of file in airlock.** The page is plain HTML and JavaScript with no build step and no package. `check_generic` and the docs check must read it, and its sample data in tests must stay generic.
- **Times.** The ledger is in UTC; the page shows the viewer's own time zone and says so.
