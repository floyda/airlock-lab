# Outline for a project page on floyda.dev

An outline only: the facts, figures and links each section would draw on. It follows the eight sections of the Ellery page. The words are Andy's to write.

Header line: updated date; links to `floyda/airlock` and `floyda/airlock-lab`; "Figures from airlock v0.1.0".

## 01 The beginnings

- The original brief: [`docs/FACTORY_HANDOFF.md`](../FACTORY_HANDOFF.md) (the goal; why a factory "for one").
- The question the project set out to answer, as airlock's results page puts it: can a worker in a sandbox build real software against tests it never sees, what does it cost, and what does a person still have to do?
- Why a licence issuer and verifier as the example: two programs in two languages that must agree, with rules exact enough to test ([piece 1 design](../specs/2026-12-03-piece1-licence-spec-design.md)).

## 02 What airlock is

- One sentence and the overview diagram from airlock's README.
- The parts: an engine on the host, three kinds of sandbox (worker, build, test), hidden tests that never leave the host, a fixed graph for each ticket. Source: airlock `docs/how-it-works.md`.
- What it is not: not an agent that decides its own next step; not packaged; one Mac.

## 03 Where it stands

Lead with what stood out; every figure from [the findings](../spikes/2026-12-08-piece5-licence-demo.md).

- Both programs built in one run each and merged: 185 of 185 and 105 of 105 hidden scenarios; 206 of 206 for the two together; $0.93 of model work.
- A one-line ticket passed all 185, on Sonnet 5.5 ($0.28) and on Haiku 5.5 ($0.42, 40 model turns to 11).
- Nothing failed on the real specification, so the repair loop was proven only on a specification made ambiguous on purpose: a failed run ($1.57), airlock changed, then a run that passed in its third round ($1.88, about 26 minutes of work inside 217 minutes of elapsed time, a 28-second fix once the specification was right).
- Of six statements blurred on purpose, the worker settled four alone, and its account of what was unclear named the real gap both times it was handed back.
- The cost that is not in those figures: the hidden tests took from 6 to 8 December, written by models directed by one person; that cost was not recorded.

## 04 What I built, and the calls I made

About ten decisions, each with its reason and link: airlock `docs/decisions.md`; the dated table in [the roadmap](../ROADMAP.md).

- Tests the worker never sees; a build sandbox apart from the test sandbox; the host never runs what a worker wrote.
- A fixed graph, not an agent choosing its next step.
- One module builds every word a worker is given; counts cross, test content never does.
- The specification handed over from the host, not kept in the product's repository.
- A run that cannot pass is handed back as a draft with the worker's account of what was unclear; feedback goes to the same run, and the answer into the specification.
- The tool stays generic: a check bans the example's words from it.
- Changes made because of what the runs showed: [the loop fixes](../specs/2026-12-08-airlock-feedback-loop-fixes-design.md), [feedback on a run](../specs/2026-12-08-airlock-feedback-on-a-run-design.md).

## 05 How I know the numbers hold

- How the hidden tests were made and proven: two readers who cannot see each other's answers; 280 cases agreed that way; test folders shown to fail on six deliberately trivial builds ([the hidden tests' design](../specs/2026-12-05-piece5a-holdouts-design.md)).
- What the clean room claims, each with its test: airlock `docs/clean-room.md`; [the hardening proof](../spikes/2026-12-07-piece4-hardening-proof.md).
- Cost figures are the meter's and Claude Code's own, at API prices; run ids are in the findings' table.
- The honest limits: one run per comparison; the runs were made before the code was public; a later run by a worker that can search the web is not a clean test.
- What of the hidden tests is public: no scenario file, and not the brief to the writer of the cases (removed from the notebook's history on 9 December); the plan for them, with the builder's code, is ([audit, finding 8 and its correction](../reviews/2026-12-08-public-audit.md)).

## 06 What isn't done yet

From the findings' "Not proven" and "what to settle first", and the roadmap's next slice:

- A repair on a real specification; feedback on a run that had passed; more than one ticket in flight.
- Repository guidelines (linting, layout) as part of a project's contract, not the ticket.
- A judge for criteria that tests cannot decide (the model family is still an open decision).
- A larger, less well-specified piece of work; production code.

## 07 How I worked

- A design, then a plan, each approved before building; every one kept: [`docs/specs`](../specs), [`docs/plans`](../plans).
- Built with Claude Code: an implementer and an independent reviewer for each task; findings and fixes recorded in [`docs/reviews`](../reviews).
- The roadmap as the one page that stays current; "Changed during the build" at the foot of each design.
- The audit before publication, and a stranger's read of every page.

## 08 Summary

Material for a closing reflection (not written here):

- The surprise: the specification mattered more than the ticket or the model.
- Where the work really went: the hidden tests.
- What would be done differently: record the cost of writing the tests; settle repository guidelines before the first run; test the repair loop on purpose from the start.
