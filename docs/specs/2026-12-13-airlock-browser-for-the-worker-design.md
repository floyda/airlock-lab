# airlock: a browser the worker can look through

Proposed on 13 December 2026, from Andy's question after version 1 of the third worked example shipped a page nobody had seen in a browser. **Andy chose this direction on 13 December 2026 ("browser in the dev image"); approved when merged.** It widens nothing that crosses to a worker. Once merged, the trial below comes first, and the airlock changes are made on a branch, tests first, with one independent review before merging.

## Why

Andy asked whether running the build in a different sandbox stops a worker from changing, building and iterating, above all when it wants a headless browser for front-end work.

It does not stop it today. The worker's sandbox starts from the lane's dev image, which is the same image the judging build runs in. A worker can run the build command, and every check the project has, as often as it likes before it commits. The third worked example's tickets tell the worker to run `check.sh`.

What it lacks is a way to **see** what it built. Version 1's page passed every hidden test and every project check, and nobody, the worker included, had looked at it. A worker that can take a screenshot of its own page and open the picture can catch a blank page, a broken layout or a missing colour before a person has to.

## Why the judging build stays separate

The build that is judged runs in a fresh sandbox, from the commit alone. That gives three things this note keeps:

- **What is judged is what is committed.** Nothing left in the worker's folder, built by hand or downloaded, can reach the hidden tests. The pull request holds exactly what passed.
- **The judging build never talks to the model.** The worker's sandbox is the one with a route to the model's host. The build sandbox reaches only the lane's package hosts, and the test sandbox nothing.
- **The build log may cross to the worker,** because the build sandbox never holds the hidden tests (decision 4 and the crossing list).

Turned down: dropping the separate build and judging what the worker built in its own sandbox. It saves one build. It loses all three points above.

## What changes

### In a project (no airlock change)

A project that wants its worker to look at a page puts a headless browser in its **dev image**. The run image, where the hidden tests run, is not touched.

- **The browser.** Chromium, for Linux on both x86-64 and arm64, since the Mac's sandboxes are arm64. Ubuntu 24.04, which the airlock base is built on, ships Chromium only as a snap, which does not run in an image. So the definition downloads a pinned build (Playwright's Chromium builds cover both machines; Chrome for Testing has no Linux arm64), checks it against a hash written in the definition, and unpacks it under `/usr/local/lib`. It also installs the shared libraries Chromium needs and one font package, from the base's own archive.
- **A launcher on the default path,** `/usr/local/bin/chromium-headless`, a small script that starts the browser with the flags a sandbox needs. `ENV` lines do not reach a sandbox, so the flags cannot be set any other way. The flags to start with: `--headless`, `--no-sandbox` (the browser's own sandbox needs kernel features the sandbox does not give; the airlock sandbox is the boundary), `--disable-dev-shm-usage` (`/dev/shm` is not writable), `--disable-gpu`, and `--user-data-dir` under `/tmp`.
- **How the worker uses it.** `chromium-headless --screenshot=/tmp/page.png --window-size=1280,800 file:///sandbox/repo/out/web/index.html`, then it opens `/tmp/page.png`. Claude Code can read a picture. A ticket says when to do this ("before you finish, take a screenshot of the page and look at it"). Screenshots go in `/tmp`, not the repository, so they are never committed.
- **Clicking, not just looking.** Driving the page (click a button, then take a screenshot) needs a script: Playwright's library, or the browser's DevTools protocol. A project that wants that installs the library in the dev image too, at a fixed version, as lights-out already installs its other tools. That is the project's choice. A fake DOM in Node (happy-dom or jsdom) is a cheaper way to test clicks in the project's own checks, but it draws nothing, so it does not replace the screenshot.

Image size goes up by about 300 to 400 MB, once, on the dev image only.

### In airlock

Small, and none of it touches `crossing.py` or `stages/filter.py`:

1. **The project contract says so.** `contract.py` gains a short section, "Checking the work in the worker's sandbox": the worker's sandbox runs the dev image and may run the build command and any tool the image holds, and a tool the worker uses to check its own work, a browser included, belongs in the dev image, never the run image. It names no browser or toolchain, so `check_generic` stays clean. `docs/project-contract.md` is generated again. The worker is given the contract already, so it learns this through the same channel.
2. **The worker prompts say it plainly.** `prompts/implement.md` and `prompts/repair.md` say today: "test your own work thoroughly". They would gain one fixed sentence: "Your sandbox holds the same image as the build: run `@BUILD@` yourself before you finish." That is a fixed sentence and carries nothing from the host, so it widens nothing, but the prompts are part of what crosses and Andy should agree to the words.
3. **Only if the trial needs it: the sandbox policy.** If Chromium will not start under the worker policy as it is, even with the flags above, the smallest change that lets it (for example `/dev/shm` writable, or `/sys` readable) goes into `images/policies/worker.yaml`, and the same into the build sandbox's policy only if the project's checks run the browser too. The test sandbox's policy is not changed. Any such change re-runs the sandbox attack tests (`test_sandbox_attacks.py`) and is listed in the clean-room page. If the trial needs nothing, nothing changes here.

### Later, not in this note

- **An MCP server for the browser** (Playwright MCP or Chrome DevTools MCP), so the worker clicks and looks through tools rather than scripts. airlock starts Claude Code with fixed flags and no MCP configuration, so this would be a lane setting and its own note. The meter refuses MCP servers that run at the model provider. A local server inside the sandbox is a different thing and would need checking.
- **A browser in the hidden-test sandbox,** so hidden tests can drive the page: "layer 2" of the game's plan. The harness would have to seal a browser. Its own note, when a project needs it.

## The trial, before any airlock change

No model is called and nothing is spent. It needs Andy's OK, because it builds a Docker image and starts sandboxes on the Mac.

1. Add the browser and launcher to lights-out's dev image on a branch, and build it on the Mac with `airlock images` (an operator change in lights-out, under Andy's standing OK for that repository).
2. Start a worker sandbox from that image with no model: `AIRLOCK_IMAGE=<the dev layer> uv run airlock-sandbox worker --repo <lights-out> --spec <lights-out-spec> --out <tmp> -- sh -c 'sh build.sh && chromium-headless --screenshot=/tmp/page.png file:///sandbox/repo/out/web/index.html && cp /tmp/page.png /sandbox/repo/'`.
3. Pass: `page.png` comes out and shows the page. Fail: note what Chromium says, and try the policy change in point 3 above, one step at a time.
4. The same, in a build sandbox, if lights-out's checks are to run the browser.

What the trial shows is written up in this note before the airlock work starts.

## What crosses

Nothing new. The browser runs inside the worker's sandbox, on the worker's own files. The screenshot is a picture of the worker's own work and goes to the model as any file the worker opens does. The hidden tests, the scorecard and the run image are not touched. Nothing new leaves the sandbox, and the host runs nothing the worker wrote.

## Cost

A screenshot read by the model costs about as much as a page of text. A few per attempt add cents to a ticket.

## Testing

- The contract section and the prompt sentence: the existing tests that hold the contract page and the prompts (`test_crossing.py` and the contract test) are updated first.
- A policy change, if one is needed: the attack tests through real sandboxes, marked `sandbox`, run on the Mac with Andy's OK. They are not part of the default suite.
- airlock itself names no browser, so no airlock test starts one. The trial above is the proof for the worked example, and the operator's log records it.

## Effort

The airlock part is small: a contract section, one sentence in two prompts, their tests. The project part is a dev-image change and one Mac build. The trial is about half an hour on the Mac.

## For the third worked example

Andy has wondered, in the game thread, whether airlock tickets should build the game's engine only, with the drawing done outside airlock. If so, lights-out needs the browser less. The airlock changes above still stand for any project with a page. The project half can wait for that choice.

## What the trial showed (14 December 2026)

Run on the Mac (arm64) with no model and no token. The branch was lights-out `claude/project-thread-bb2mme`, and the image was `airlock-layer:d0e0812ca925d40e4e75`, built on `airlock-base:dev`. airlock PR 38 (the contract section and the prompt sentence) was merged the same morning.

- **The image.** Playwright 1.66.0 now fetches Chrome for Testing's headless shell (160.0.8195.19, for linux-arm64), and the binary is named `chrome-headless-shell`, not `headless_shell`. The first build failed on that name. With both names matched, the image builds, and its screenshot step passes as root.
- **First run in a worker sandbox: Chromium crashed.** Even with `--no-sandbox`, the zygote that forks the GPU and renderer processes failed (`credentials.cc:365 ... Operation not permitted`), followed by `GPU process isn't usable` and a trap. The worker runs as uid 1000 and the sandbox refuses the namespace call. In the Docker build, as root, it worked.
- **With `--no-zygote --single-process` added to the launcher, it works.** The build passed, and the command-line screenshot and the Playwright script both ran (`{"ok":true,"problems":[]}`). The script started a game and played one day, and three screenshots came out (static 99 KB, started 123 KB, one day 147 KB). stderr held only dbus and udev notices. `--in-process-gpu` was not needed.
- **So the sandbox policy does not change.** Point 3 under "In airlock" is not needed, and nothing in `images/policies/` is touched.
- **A small finding.** `airlock-sandbox worker` refuses a `--token-file` that does not exist, and with no `--token-file` it reads the default credential file. A run with no model needs an empty file. A `--no-token` flag would be plainer, for a later change.

The launcher in the project's dev image is now `--no-sandbox --no-zygote --single-process --disable-dev-shm-usage --disable-gpu --user-data-dir=/tmp/chromium-profile`. A project that runs the browser in its own checks gets the same launcher in the build sandbox, since both start from the dev image. That case was not tried.

What is left is the project's: merging the browser into lights-out's dev image on main and rebuilding the lane's images (Andy's OK, since it is a Docker build), then asking for screenshots in a ticket.

## Open questions for Andy

Answered by Andy on 14 December 2026: yes to all three ("Yes to all although check in game progress").


1. Do you agree to the sentence in the worker prompts: "Your sandbox holds the same image as the build: run `@BUILD@` yourself before you finish."?
2. If the trial needs a policy change for the worker sandbox, may it go ahead (re-run attack tests, listed in the clean-room page), or do you want to see it first?
3. Should the trial wait until you decide whether the game's drawing stays in airlock?
