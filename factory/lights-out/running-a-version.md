# Running a version of the game, from a note to a release

For a Claude session that takes over as the operator. It says what to do, in what order, and who decides.
`README.md` beside this has the commands of each run. `log.md` has the reasons, version by version: read its last two
versions before you start, not all of it.

Some of what you need is in no repository. It is in the project's shared files, under `lights-out-research/`: the
simulator (`sim39/`), the small scripts for the cloud (`cloud-scripts/`) and the design of each draft.

A version is called a draft, after the draft of the specification it builds. Draft 39 is the example throughout.

## Who does what

| Who | Does | Never |
|---|---|---|
| **The owner** | Says what is wrong after playing. Allows each paid run. Merges the page's pull requests and anything in airlock. Presses release | |
| **The operator**, you, in a cloud session | Designs the rule, writes the specification, cases, marks and tickets. Settles what the specification means. Reads and merges tickets that pass. Keeps the log | Writes the engine's code, or finishes a ticket by hand |
| **The session on the Mac**, a second Claude | Runs airlock, watches the money, reports | Merges, mends, raises a limit, or runs a ticket again unasked |
| **The page's session** | Draws `game/`, runs the browser tests, keeps the preview up to date | Puts a rule of the game in the page |
| **airlock's readers and workers** | Work out the answers, and write the engine | See the hidden tests, the log or this file |

Where a note from play goes: if it changes what can happen, it is a rule and yours. If it changes only how something
looks, it is the page's. If it is about airlock, it goes to the owner as a finding.

## What needs the owner's word

- **Every paid run.** One card for the whole version: what it builds, the cost as a range, where you will stop and ask,
  how long it takes, and that the Mac stays open and on power. A yes covers that version only. An idea they like, or
  "let's make those changes", is not that yes.
- **More money** than they allowed. Ask while the run still has room, not when it has stopped: they may be away.
- **Merging a ticket that airlock handed back**, and what to do with one that ran out of money.
- **Any change to airlock, a rebuild of its images, and a public release.**

You need not ask to settle a meaning, write or push to the game's three repositories, merge a ticket that passed after
you read it, or try something free in the cloud. Log the choice, with the other reading.

**A tap on a card does not reach the session on the Mac.** When it has to spend, ask for a typed line in the thread and
give the words to type. On draft 39 the run waited 50 minutes for want of this.

## One version, step by step

| | Step | Draft 39 | Cost |
|---|---|---|---|
| 1 | Hear the note, and measure it | "Spread them out through the day". 1,289 days of bot games: every choice but one kind came in the day's last hour | 0 |
| 2 | Design, sources, a trial in a simulator | Hold the choices for the night, give them out the next day | 0 |
| 3 | Collect the rest of the notes, then the card | "About $45, up to $55" | 0 |
| 4 | Specification, answer format, cases, marks | SPEC 5.40, three criteria, 159 inputs in chunks 79 to 81 | 0 |
| 5 | Tickets, lane and log | T-068 the rule, T-069 tidying | 0 |
| 6 | Agree the answers, on the Mac | 23 older answers changed, as expected | $42.49 |
| 7 | Tickets, one at a time; read and merge each | Both passed | $3.65 |
| 8 | Bots | Lost 32 games of 100, was 31 | 0 |
| 9 | Page, preview, play link | 0.0.430 | 0 |
| 10 | Log, and hand over the release | The owner presses it | 0 |

### 1 and 2. The note and the design

- **Measure before you design.** Play the built engine and count. The fault is often not where the note puts it. "Refuse
  the offer and you go bust" was half true: the offer never came back, but the refusal was not what sank the company.
- **Every new rule rests on research or on what people have written up.** Keep the links: they go in `SCREEN.md`, part C,
  and a number that is a guess is called one.
- **Cause and effect, and a joke.** The owner does not want a detailed simulation. Jokes that landed had a named person
  and a small story. The player must be able to see what went wrong and why.
- **Show the words early.** Every sentence a player reads was gone through by the owner before draft 38 was built, and
  many changed. A change of words afterwards costs a ticket.
- **Try it in the simulator** before the specification is written: does it do what was asked, and how many careful
  players does it sink?
- Write the design in one page: what is wrong now, the rule, what was tried, sources, cost.

**The simulator** is the whole rules in Python, as the operator reads them. No reader or worker sees it, or is told what
it gives. `lib.py` has the rules, `s43.py` is the newest plan for measuring balance, and the `patch`, `spec` and `tick`
scripts were each used once.

- For the next draft, copy `sim39/` to `sim40/` and to `/tmp/c64`, where its scripts look for each other. Keep the old
  `lib.py` in another folder.
- Put the new rule in `lib.py` so that a game without the new member plays exactly as before.
- Before the run, play every older input on the old and the new `lib.py` (`replay37.py` is the pattern). Those that
  differ are the answers the run should change.
- After the run, compare the new inputs with the agreed answers (`cmp79.py`). A difference means that the simulator, the
  specification or the readers are wrong. Find out which.
- Nothing compares it with the engine step by step.

### 3. The cost

- **Most of the money is the older tests, whatever the size of the change.** So collect notes into one version. Two small
  versions cost far more than one.
- Look at the last versions, and give a range. The answers cost $99 in draft 36, $49 in 37, $65 in 38 and $42 in 39.
  Most rule tickets cost $1 to $4.
- **Guesses have been far too low as well as right.** Draft 36 was said to cost $70 and cost $103; draft 38, $85 and
  $99.50. A stop in the middle of a pair of readers throws that pair's work away: draft 39's, at $38, wasted $3.87.

### 4. Specification, cases and marks

- **Put a new rule behind a new member of the game**, which `new` gives only to a game with a kind. Older inputs lack it,
  so their answers stand. A member that every older input needs has every case read again.
- **Change no older words** unless the meaning changes (`README.md`, "Before paying to agree a new draft"). Say outright
  what happens at each limit, in what order, and when there is none. Keep readers' small doubts in a list for the next
  version that changes that rule.
- **Cases hold inputs only.** The line that says why a case is there must not give its result: a reader sees it. Put
  cases on both sides of each limit, and cases where the rule must do nothing. Keep each small enough to work by hand.
- **The operator writes the cases, with a script.** `build80.py` is the newest. It plays each input on the simulator to see
  that it reaches the limit it is meant for, and marks those that do not `BAD`. With `write` it writes the files, **and
  deletes those chunks' folders first**.
- Before you commit them: no `BAD`; `valid79.py` is clean; no older file or id has changed; each new topic is in
  `scenarios.yaml`; each chunk has its row in `cases/README.md`; the answer format has gained optional members only.
- **Order the chunks so that each ticket can be tested alone**: no case for the first ticket may need the second.
- **Write down which older answers should change, and why, before the run.** In drafts 38 and 39 it was the same 23. Any
  other is a fault in the specification or the format.
- List the new criteria in `holdouts/airlock.yaml` before the run. It was forgotten in drafts 38 and 39. A retired one
  stays listed.
- Commit the answer format before a chunk is agreed on it, and the marks before the run starts.
- **The order on `main`**: format, cases, marks and specification; then the run; then the answers; only then the tickets.

### 5. Tickets

- **One kind of thing to a ticket.** T-065 had seventeen events' words, two features and six leftovers. It ran out of
  money, and had to be done again as two tickets, for $12.65.
- **Forbid what comes later.** A worker builds whatever the specification holds. T-061 built the next two tickets as well.
- **Name the section, the order of work, and the files.** Say which files are near the 800-line limit, and where new code
  goes instead.
- **Never forbid something the player needs.** T-060 was told not to touch the page, so it hid a card it had no words
  for. Say: give it a plain sentence.
- **Check that what you ask can be done.** T-064 was asked for an export that the bundler cannot read, and went round
  seven times.
- **The gate names the new criteria only.** Older ones are carried. A ticket that was handed back carries nothing, even
  when you merge it: name its criteria again in the next gate.
- Put the reviewer's leftover notes in the next ticket that opens those files.
- Hold ticket files back from `main` until the answers are agreed. airlock refuses the agreement run while a gate
  names criteria that have no tests yet.

### 6 and 7. Working through the Mac

The session there knows only what you send it. Start it with the folder already approved for the project. Each message
says:

1. **What the owner allowed**: their exact words, when, and what it does not cover.
2. **The commits** each folder must be on. Pull, fast-forward only; if something is in the way, stop and tell me.
3. **One thing to run**, and the free check before it (`airlock check`).
4. **The money**: spent so far, where to stop, and that no limit is raised by hand.
5. **What to send back**: result, cost by stage, attempts, criteria met, every finding word for word, the saboteurs, the
   pull request and its commit, the worker's summary.
6. **What not to do**: merge, mend, start again, or touch programs it did not start.

If it is refused permission, it waits for the owner. It does not look for another way round.

**It cannot be sent a plain message.** Each brief is a new start of Remote Control, and a new session there knows nothing
of earlier ones.

**The game runs from the folder `.worktrees/draft-36`, whatever the draft.** It holds the only ledger of drafts 36 to 39,
and tickets carry older criteria from it. Never delete it, and never start a fresh one.

**Something must watch a long run.** The session there wrote itself small scripts for this. They are on the Mac only, if
they still exist, and nobody else has read them. So ask for what they do:

- start `airlock run` in the background with its output in a log, and `caffeinate -i` beside it;
- add up the spend from the ledger, and look at the run at intervals;
- stop it cleanly at the sum you give, or when the battery is at 30%;
- say when something changes.

**When answers are handed back**, a reader slipped or the specification reads both ways. When the explanation calls it
unclear, mend the specification. In draft 6 it was called a slip and run again: the same two cases split again.

**When a ticket comes back**, answer with `airlock feedback RUN FILE`. The file goes to the worker word for word:

> The work is good and nearly done. Two small things are left. Change nothing else. Run `sh check.sh` once, commit, and
> stop. You need not open the browser.
>
> 1. `src/piecewords.ts`, what the harness wears by: it says "as AIs change". It should say "as the AI changes". Test both.

Name the file, what it says, and what it should say. A round like that costs $0.13 to $0.53. Never tell it what a
hidden test holds. Handed back twice: stop, and ask the owner.

**Before you merge a ticket**, in this order:

1. airlock's verdict: passed, every criterion met. **If it was handed back, stop**: only the owner's own word merges it.
2. What the review found and what became of each point. What the saboteurs changed, and whether an escape matters.
3. The files changed. Read first anything outside `src/` and `README.md`, above all a check or its settings. Then read
   the whole change against the ticket and the specification. Look for a new kind of thing left out of a list that names
   the others, something hidden from the player, and a number typed where the engine has it.
4. The worker's closing summary: what it found unclear in the specification.
5. GitHub's checks on that exact commit, **the browser tests too**. No worker and no airlock stage runs those. When they
   fail because they expect the old rule, mend the tests by hand in a pull request of their own that holds the worker's
   commits unchanged. When the page is wrong, it is not the tests.
6. Merge, naming the full commit (`mergewhen.sh` waits for the checks and does this). Check `main`, tell the page's
   session and write the log. Then send the Mac the new commit: the next ticket starts from it.

### 8. Bots

Teach `tools/balance.mjs` the new rule first: it puts its games together itself. Draft 39's first batch gave draft 38's
numbers again, to the last digit, because it had not been given the new member. In a cloud container, from a folder outside the repositories:

```
P="$(dirname "$(readlink -f "$(which node)")"):$(dirname "$(which tsc)"):/usr/bin:/bin"
(cd <lights-out> && env -i HOME=/tmp PATH="$P" unshare -rn sh build.sh)
env -i PATH="$P" PART=1/4 \
  unshare -rn node <airlock-lab>/factory/lights-out/tools/balance.mjs <lights-out>/out/lib 300 90 > part-1.json
```

`unshare -rn` takes the network away, since a worker wrote the engine. Run parts 1 to 4 side by side. Try 5 games a
style first. Build and play the last draft the same way, and join the parts with `bots-cmp.mjs`, which has its own paths
written in it. Compare with the last draft for careful players in a first, second, third and fourth company. Results go in
`notes/bots-draft-NN` of `lights-out-holdouts`.

### 9 and 10. Page, play link and release

- Tell the page's session **before the first ticket merges**: what the view gains, and to keep `src/`, `check.sh` and
  `scripts/check-page.mjs` out of its merges until the last ticket is in.
- **No release from the first ticket's merge until the page can show what it adds.** Tell the owner when that starts and
  when it ends. Draft 39 needed no page change, and so no hold.
- The play link goes to the owner with: what is new, how to see it (usually "start a new company"), whether it is harder,
  the whole cost, and anything done by hand.
- The release waits for GitHub's checks on `main`, and the owner presses it.
- `log.md` gets each choice with its other reading, each run's cost, what went wrong, and what the next version takes up.
  Put back any setting that was for this version only.

## What goes wrong

| What you see | Why | What to do |
|---|---|---|
| The Mac session goes quiet | It is paused after an hour with no message | Long runs go in a job of their own, not in the session. Write to it to wake it |
| `heartbeat_stale`, a reader or worker lost | The Mac slept. A closed lid does it even with `caffeinate` | Lid open, on power. `airlock resume` |
| A run nears its limit | | `airlock allow` while it goes, `airlock resume` once it has stopped. Never start it again: everything is paid for twice |
| A push from the Mac breaks part-way | Uploads over about 30 KB fail there | Push in small commits. Leave the network settings alone |
| GitHub's check fails with no steps and no log | The job never started | It is not the worker's fault. Stop the run, and tell the owner |
| A carried answer is wrong | The checkers missed it | Agree that chunk again with `--whole`, then run the ticket again |
| A saboteur "escaped" | A gap in the tests, or a change that does nothing, or another criterion's tests caught it | Read its change first. A real gap is a case for the next version |
| Two sessions want the Mac | One run at a time | Ask in the other thread before you start, and say when you have ended |
