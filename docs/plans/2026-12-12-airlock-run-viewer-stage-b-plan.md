# The run viewer, stage B (live dashboard): implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `airlock serve` shows every run of one or more lane files in a browser on this machine, and follows a run live as it goes: the same page as the replay, fed as the ledger and the worker's trajectory grow, so a person can watch the repair loop while it runs.

**Architecture:** A small server from Python's standard library (`http.server`, `ThreadingHTTPServer`) in a new `engine/src/airlock_engine/serve.py`. It answers on `127.0.0.1` only and refuses any `Host` but `127.0.0.1` or `localhost` with its port. Every answer is made by `view.py` from the ledger, opened read-only, and the run's own files, read through `replay.py`'s limits; it serves no file from `.airlock/`. A run's new items come as server-sent events, read with the same incremental reading `watch.Follower` uses. The page from stage A gains a live mode and a first screen listing the runs; in replay mode it is unchanged.

**Tech stack:** Python 3.14, `uv`, pytest; the standard library's HTTP server; the stage A page (plain HTML, CSS and JavaScript, no build step). No new dependency.

**Spec:** `docs/specs/2026-12-11-airlock-run-viewer-design.md`, "Stage B: the live dashboard", with its amendments. Approved 11 December 2026 (PR 2 merged). Stage A: airlock PR 22, merged 12 December. The look follows the prototype "airlock run viewer mock-up" (dashboard and live run view).

## Global constraints

- **Read only.** No route writes. The ledger is opened read-only (`Ledger(path, readonly=True)`, write-ahead mode), so a runner is never blocked. Nothing under `.airlock/` is written, and no file in it is served as it is: every byte that leaves is made by `view.py`.
- **This machine only.** The server binds `127.0.0.1`, never `0.0.0.0` or `::`. A request whose `Host` is not `127.0.0.1:PORT` or `localhost:PORT` gets 403 and nothing else, so a page elsewhere cannot reach it through a renamed address. No CORS header is ever sent. Serving beyond this machine is not part of this design.
- **Nothing leaves that may not.** The same fields as an export (`view.EXPORT_FIELDS`), nothing wider. Each answer is scanned for the lane's credential before it is sent, as an export is; a hit sends a plain refusal instead.
- **The page loads nothing from elsewhere.** Its policy now allows `connect-src 'self'` and nothing more, so the live page can ask its own server and nothing else. In replay mode (a file opened from disk) there is nothing to connect to.
- **Nothing crosses to a worker that did not before.** `crossing.py` and `stages/filter.py` are not touched.
- **airlock stays generic.** `check_generic` and `check_docs` clean before every commit; test data is made up and generic.
- **Tests first** for every behaviour. Test names are sentences.
- **Suites:** `uv run pytest -q harness images tools`, then `uv run pytest -q engine` in the foreground. No agent runs a test marked `sandbox`, `real`, `meter` or `docker`, or `airlock run`. Browser tests (`-m browser`) are run by the controller only.
- **Commits:** on the session's branch; `user.email` is `2824846+floyda@users.noreply.github.com`; the usual trailers.
- **Software.** Nothing new is installed.

## Review focus

1. **Reaching the server from elsewhere.** The bind address, the `Host` check (with and without a port, upper case, a trailing dot, an IPv6 form, a missing header), no CORS header, no route that writes or takes a body.
2. **A path into `.airlock/`.** No route takes a file name; a run id is looked up in the ledger and never joined to a path. A run id holding `/`, `..` or a NUL is refused.
3. **A leak through the stream.** The stream sends only items `view.py` built, with the same fields as an export.
4. **A runner held up.** Many viewers on one run while it writes: the runner is never blocked, and the server's reads are bounded per poll.
5. **The page in live mode.** Still text only, still one link function; a lost connection says so and reconnects from the last item it had.

---

### Task 1: An export built a piece at a time

**Files:** modify `engine/src/airlock_engine/view.py` and `replay.py`; tests in `engine/tests/test_view_export.py`.

**Interfaces:** `view.items_after(events, sources, *, after: int) -> list[dict]`: the items for events after `seq`, exactly as `export()` would give them, with a worker stage's actions coming as they are read. `replay.Reader(config, ledger, run)`: holds what `build()` works out once (the ticket, the graph, the forge's vouching) and gives `export()` and `items_after()`.

- [ ] **Step 1: tests.** Items built in three pieces, one after another, equal the items of one export of the whole run, in order, with no item twice; a worker stage cut in the middle gives its actions so far, and the rest next time.
- [ ] **Step 2:** run; fail. Implement by splitting `build()`. Run; every export test still passes. Commit.

### Task 2: `airlock serve`

**Files:** new `engine/src/airlock_engine/serve.py`; modify `cli.py`; tests in `engine/tests/test_serve.py` (new; a real server on a free port, asked with `http.client`).

**Interfaces:** `airlock serve [--lanes FILE]... [--port 8470]`. `--lanes` may be given more than once. Prints `serving on http://127.0.0.1:PORT/`, and ends quietly on Ctrl-C with status 0. A port in use is one plain message, status 2.

| Address | Answer |
|---|---|
| `/` | the page, in live mode |
| `/runs` | every run of every lane file: id, ticket, title, lane, state, stage, cost, pull request (vouched), started, and whether a runner holds it |
| `/runs/RUN` | that run's export, as `airlock export` makes it |
| `/runs/RUN/items?after=SEQ` | server-sent events: each new item as it is built, then `event: closed` once the run closes and its trajectory is read to the end |

- [ ] **Step 1: tests for the rules.** It listens on `127.0.0.1` only; a foreign `Host`, a missing one, and each odd form in the review focus get 403; no answer has an `Access-Control-` header; `POST`, `PUT`, `DELETE` and `PATCH` get 405; an unknown address gets 404; a run id with `/`, `..`, `%2F` or a NUL gets 404; an answer holding the lane's (made-up) credential is refused with words that name none of it.
- [ ] **Step 2: tests for what it answers.** `/runs` lists runs from two lane files; `/runs/RUN` equals `airlock export`'s JSON; the page at `/` is the stage A page with its slot empty and live mode on.
- [ ] **Step 3:** run; fail. Implement. Run; pass. Commit.

### Task 3: The stream

**Files:** `serve.py`; tests in `engine/tests/test_serve.py`.

**How:** one thread per open stream, polling the ledger and the running worker's trajectory every half second with `Reader.items_after`, reading no more per poll than `watch.Follower` does. A comment line every 15 seconds keeps the connection open. At most 16 streams at once; the 17th gets 503.

- [ ] **Step 1: tests.** A made-up run written event by event while a client follows it: the client gets every item from `run_started` to `run_closed`, in order, once each, then `closed`; a client that reconnects with `after` gets only what it missed; while 16 clients follow one run, a writer adds 200 events with no wait over 100 ms; the 17th stream is refused.
- [ ] **Step 2:** run; fail. Implement. Run; pass. Commit.

### Task 4: The page, live

**Files:** `engine/src/airlock_engine/viewer/index.html`; tests in `test_viewer_page.py` and `test_viewer_browser.py`.

**What changes:** with no run in its slot and served over `http://127.0.0.1`, the page asks `/runs` and shows the first screen: the lanes, each run with its state lamp, ticket, title, cost and age, the running ones first. Choosing a run opens the run view, following it through `EventSource`; the timeline grows, play follows the newest step unless the person has stepped back, and a "Live" lamp shows whether the connection is open. A lost connection says so and reconnects from the last item it has. The policy gains `connect-src 'self'` only. A file opened from disk behaves exactly as in stage A.

- [ ] **Step 1: plain tests.** The policy's only change is `connect-src 'self'`; `fetch` and `EventSource` appear only with a path starting `/runs`; still no `innerHTML` and the like.
- [ ] **Step 2: browser tests** (marked `browser`), against a real `serve` on made-up runs: the first screen lists them; a run being written appears and moves on screen; a worker's `<script>` in its actions shows as text; a request to another address is blocked; stopping the server shows the lost-connection note.
- [ ] **Step 3:** build to pass. Controller runs the browser tests. Commit.

### Task 5: Docs

**Files:** `docs/interfaces.md` (the command and its four addresses), `docs/operating.md` (watching a run in the browser: start `airlock serve`, open the address, share the screen to show it), `docs/clean-room.md` (the server's rules and the tests that prove them), `docs/architecture.md` (`serve.py` in the map and the rules table).

- [ ] **Step 1:** write them in the existing pages' plain words. Every "proven" names a test that exists. Both checks clean; commit.

### Task 6: Final review and a live run

- [ ] **Step 1:** an independent review against the review focus above.
- [ ] **Step 2:** on Andy's Mac: `airlock serve` over the worked example's lane file, a recorded run opened from the first screen, then, only with Andy's go-ahead for `airlock run`, one real run watched live from start to end. Nothing is published from it without Andy's OK.

## Effort

| Task | Days |
|---|---|
| 1. An export built a piece at a time | 1 |
| 2. `airlock serve` and its rules | 1.5 |
| 3. The stream | 1 |
| 4. The page, live | 2 |
| 5. Docs | 0.5 |
| 6. Review and a live run | 0.5 |

About 6 to 7 days, within the design's 5 to 7. The live run in task 6 needs Andy's Mac and his go-ahead.

## Not in this plan

Starting, resuming or giving feedback from the browser; logins; serving beyond this machine; trends across runs. Agreement runs need nothing new: stage A's export and page already show them, counts only, and the live page uses the same.
