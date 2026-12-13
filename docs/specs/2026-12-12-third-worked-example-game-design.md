# A third worked example: a game about running a software factory

Proposed on 12 December 2026. **Questions answered by Andy on 12 and 13 December; approved when merged.** This is a plan for the notebook, not a change to airlock. No repository is made, nothing is drafted, run or spent until Andy agrees it.

## Why

Andy wants a project that runs for a long time and that he can point at: "this is what I built with airlock". The two worked examples so far cannot be that. The licence demo is two command-line programs, each written in one run from one ticket. The parcel calculator is small on purpose.

A first shortlist (a spreadsheet formula engine, a small SQL database, a plain-text accounts tool, a tax calculator for a made-up country) was set aside on 12 December for Andy's own idea: **a management game, of the kind he loved in Theme Hospital, about building and running a software factory**. Loosely based on airlock, so that playing it explains what airlock is.

Why it fits:

- **A game never runs out of tickets.** Every room, kind of staff, event and level is a ticket with its own criteria.
- **Its rules are precise and meet at edges.** Who is paid when, what happens to work in hand when a worker is fired, which queue goes first. A first draft will leave edges open, which is what the agreement lane is for.
- **It is made up.** No model knows the answers already, as with the parcel rates.
- **People can play it from a link.** No other worked example can be shown to someone who does not write software.

**What sets it apart: people.** A search on 12 December found that the idea is in the air: there is at least one other browser game about wiring up a software factory of agents. Ours is about the people in the building, as Theme Hospital was about its staff and patients: who is hired and fired, who is tired, who cuts a corner, and the jokes that come from that. Nobody working on this game reads another game's design or code.

It must be **our own game**: its own name, rules, art and jokes. It copies nothing from Theme Hospital or any other game.

## The aim of the game

Agreed by Andy, 12 December.

**The aim is money and reputation. Fewer people is the temptation, not the goal.** If the goal were as few people as possible, the best play would be to fire everyone, and the people and the jokes would be the first thing a good player removed.

- People are the biggest cost. Every month the cheapest move is to fire someone and switch another line to dark.
- People are also the only ones who understand the code, spot the odd fault and calm an angry customer. A factory that goes too dark runs well for a while, then breaks in a way nobody left can mend.
- Each level has a target in money and reputation.
- The end-of-level screen shows **income per person** as the number to brag about, with awards such as a whole month with the lights out. The lean challenge is there for a player who wants it, and never forced.

**The game should teach.** Andy's hope is to learn from it what a software factory takes. So each room, meter and event stands for something real (a quality gate, monitoring, a safer release, incident response), behaves as the real thing does, and where the reading gives a source, the note for that ticket names it. Such things are common ideas from real software work: the game takes them from there and writes its own rules for them.

## The shape: a rules engine and a screen

The game is two parts, and airlock treats them differently.

**The rules engine.** No screen. It takes the state of a game and the player's moves, as JSON, and gives back the new state, as JSON. One command, `step`: state and one day's moves on standard input, the new state on standard output, or a refusal with a code. It is played in **turns, one turn a day**, and every random choice comes from a **seed held in the state**. So the same state and moves always give the same answer. That is what lets two readers agree an answer, and lets a saved game be replayed as a test.

**The screen.** One HTML page that holds the engine and draws the state. The player clicks, the page builds the day's moves, calls the engine and draws the result.

## The platform

Andy suggested an HTML page, perhaps started from a background service, and does not mind the language.

**Recommended: one HTML page, no service, the engine in TypeScript.**

- The same engine runs in two places: under Node as the `step` command, where the hidden tests judge it, and inside the page, where the player uses it. There is one set of rules, not two.
- Nothing to install. A saved game lives in the browser. The page can be put on a web address (GitHub Pages) and sent as a link.
- A long-lived service is the one kind of program airlock's harness cannot test yet (`docs/trying-it-at-work.md`, "What is not proven"). The first version should not wait on that.
- A service comes later, when the game has a reason for one: shared saves or a table of high scores. It would then be the worked example for the harness learning to test a service, which is already owed to the licence demo.

No dependencies at run time. The dev image needs Node and the TypeScript compiler, put there before the first run (the rule of 8 December: a tool a ticket needs is in the dev image by hand).

## The first version (MVP)

One factory floor, one kind of company, played in days.

- **Tickets** arrive in a queue. Each has a size and a payment.
- **Workers** are hired and fired. Two kinds: cheap and careless, or dear and careful. Each costs money every day.
- **Three rooms.** The workbench, where work is done and picks up faults the player cannot see. The test room, which catches some faults. The review desk, which catches more, but is slow, so work queues at it.
- **Shipping** a ticket pays. A fault that gets out becomes an **incident**, which costs money.
- **Winning and losing.** Reach a target sum in 30 days to win. Run out of money and lose.
- **The screen** is plain boxes, numbers and buttons. No art.

Left for later, each as its own tickets:

| Later | What it is | Where the idea comes from |
|---|---|---|
| The type of company, picked at setup | A start-up, an agency and a bank differ in tickets, money and rules | Andy |
| More than one factory, then teams | One developer's attention covers only so many factories; past that the factory must be one a team can run | Andy |
| Connectors | Links to a company's own systems (tracker, chat, monitoring). Each helps the workers, costs upkeep and can leak | Andy; the PostHog piece below |
| A light switch on every line | Lit: a person reads the work. Dark: nobody does. Dark is fast, and fills a hidden "nobody understands this" meter | Osmani |
| The sealed test room | Workers who can see the tests cheat | airlock itself; Willison |
| The twin workshop | Fake copies of outside systems, so tests are fast and free | Willison, on StrongDM |
| The token bill and the meter room | Spend as the health bar; a runaway worker in the night | Willison; airlock's meter |
| Production bites back | Shipped products send incidents and complaints into the queue | the PostHog piece |
| Research | Small batches, a platform team, written rules: more workers in a messy factory make more mess | DORA |
| Events | A model upgrade day, a provider outage, a price rise, a rival who copies a feature, an inspector | several |
| Art, sound, a campaign of levels | | |

Reading behind the table: Addy Osmani, [Software Factories, Light and Dark](https://addyosmani.com/blog/software-factories/); Simon Willison on [StrongDM's software factory](https://simonwillison.net/2026/Feb/7/software-factory); PostHog, [Can software factories actually work?](https://posthog.com/newsletter/software-factories); InfoQ on [the DORA report](https://infoq.com/news/2026/03/ai-dora-report/); The New Stack, [the verification gap](https://thenewstack.io/ai-code-verification-gap/). The last and the PostHog piece are written by companies with something to sell: their figures are colour for the game, not facts to quote.

## The first tickets

A sketch, to be settled when the specification is drafted. Each ticket has its own criteria and its own cases.

| # | Ticket | Part |
|---|---|---|
| 1 | A new game from a seed; `step` with no moves advances one day | engine |
| 2 | Tickets arrive in the queue, by the seed | engine |
| 3 | Hire and fire; wages each day | engine |
| 4 | The workbench: assigning work, progress by kind of worker, hidden faults | engine |
| 5 | The test room | engine |
| 6 | The review desk and its queue; shipping and payment | engine |
| 7 | Incidents; winning and losing | engine |
| 8 | The page: draw a state | screen |
| 9 | The page: moves by clicking, end the day | screen |
| 10 | The page: save and load in the browser | screen |

## How each part is judged

**The engine**, by what airlock has now. A case writer writes case inputs (a state and a day's moves). The agreement lane's two readers each work out the new state from the specification. The scenarios stage turns agreed answers into hidden tests. Cases stay short, one day and a small state, so a reader can work them out.

**Long games**, which readers cannot work out by hand, by properties: a hidden checker plays a recorded game of many days and checks what must always hold (money is never created from nothing, no worker is paid after being fired, a finished game accepts no move).

**The screen** has three layers, and only the first exists today.

1. *What is on the page.* The page gets a second command, `render`: a state in, the page's text and controls out as JSON. Hidden tests can judge that as they judge anything else.
2. *The page in a real browser.* Hidden tests that drive a browser inside the test sandbox. New to airlock.
3. *Whether it is fun.* Andy plays it and says what he thinks. As he put it, this is just a feedback loop, and airlock has one. His notes become feedback on a run, or new tickets.

## What airlock would have to gain

This is the point of a third example: each of these is a finding waiting to happen.

- **Many tickets in a row on one product.** Every product so far was one ticket. A ticket names its own `gate` criteria, so the form allows it; it has not been done.
- **Earlier criteria held while later tickets run.** Whether a ticket's gate should also hold every criterion already met, so that ticket 6 cannot break ticket 3. To check in airlock before the first run; this note has not verified how it behaves today.
- **A specification that grows.** Each new ticket adds clauses. Only the cases a change touches should be agreed again.
- **A browser in the test sandbox**, for the second layer of the screen.
- **Feedback about feel**, not about a failed test, and in bulk: perhaps read from an issue tracker, which the roadmap's next slice already names.
- **Trends across runs** on the dashboard: the cost of each merged ticket, over months.
- **Later: a long-lived service under test.**

## Risks

- **The screen is the weak point.** Hidden tests cannot say whether a page looks right. The plan keeps the screen plain until airlock has a way to judge it.
- **Readers slip on long sums.** A day with many workers and queues is a lot to work out by hand. Keep case states small; watch the hand-back rate in the first chunk.
- **A game that is correct and dull.** Passing every hidden test does not make it fun. Only play does, and that depends on Andy's time.
- **The specification becomes very large.** The game's rules are the whole product. It needs a shape (a file for each room or system) that lets a worker be given only what its ticket needs. That may be a widening or narrowing of what crosses, and so needs its own note.
- **Balance numbers churn.** Wages, payments and fault rates will change often as Andy plays. They belong in one data file, so that a change to a number is not a change to a rule.

## Who runs it

Andy's wish, 12 December: this is a shake-out for airlock, and he would like to hand the running of it to an agent session. His part is the ideas and the feedback from playing.

So the factory gets an **operator**: one agent session that takes the game through its tickets.

| Who | Does |
|---|---|
| Andy | Gives ideas. Plays each new version and says what he thinks. Reads the operator's report. Agrees any change to airlock. |
| The operator | Turns an idea into clauses of the specification and a ticket. Has the cases written. Runs the agreement lane. Settles a hand-back. Runs the ticket. Merges a product pull request that passed. Puts the new page where Andy can play it. Writes down every airlock finding. |
| Case writer, readers, workers | As now, each a separate model in its own sandbox. The operator is never one of them. |

What this changes from the first two examples:

- **The operator settles what the specification means.** Until now that was Andy's alone. For a game the rule is: the operator picks the reading that suits the game, writes the clause, and logs the choice with both readings. Andy can overturn any of them later; that is then an idea like any other.
- **Nobody reads the product's code.** A product pull request that passes its gate and the project's pipeline is merged by the operator. In the game's own words this is a dark factory, and seeing where it hurts is part of the shake-out.
- **airlock stays lit.** The operator never changes airlock itself. A finding becomes an issue or a design note for Andy, as now. If a finding blocks the game, the operator stops and says so.

Limits on the operator:

- **Money.** Set by Andy, 13 December. The meter's daily limit, which covers every lane, was raised from $20 to $100. Within it the game may spend **$50 a day and $300 a week**. Each ticket has a stop of $5, the lane's `ticket_usd` (proposed, not yet agreed). airlock has a limit for a ticket and for a day, but none for one project's day or week: the operator keeps those two itself, from the ledger's figures, and stops when one is reached. Whether airlock should hold them is a finding to record.
- **The subscription's window.** Settled by Andy, 13 December: the game's lanes use the subscription token, not an API key of their own. So the dollars are counted and not billed, and the limit that bites is the five-hour window he shares with them. The game may run beside the parcel demo, but not two runs at the same moment at first, and the parcel demo goes first. Runs may start at any hour for now (Andy, 13 December); he will say if that gets in his way. A run that meets the window's end waits for it to reset and is not tried again in a loop. How airlock stops in that case has not been tested.
- **It stops and asks** when a run is handed back twice on the same ticket, when a limit is reached, when airlock itself must change, and before anything is made public for the first time.
- **A report** after every ticket, and a summary each week: what shipped, what it cost, each choice made on Andy's behalf, each finding, and a link to play.

Where it runs: real runs start sandboxes, which today exist only on Andy's Mac. So the operator is a session on the Mac, or one that drives the Mac, and works only while the Mac is awake. How that session is started and kept going (and whether airlock should gain a command that runs a queue of tickets unattended) is a design question of its own, for a later note.

## Questions for Andy, and his answers

1. **The name.** Settled by Andy, 12 December: `lights-out` as the working title, for private repositories `lights-out-spec`, `lights-out-holdouts` and `lights-out`. A dark factory runs with the lights out. It is not a public name: a well-known puzzle game of 1995 has it, and "Theme" and "Sim" belong to the old series. The public name is chosen when the game is ready to show.
2. **TypeScript and one page with no service.** Agreed by Andy, 13 December.
3. **Where it lives.** Settled by Andy, 12 December: private repositories on GitHub for now. On the free plan a private repository cannot serve a page, so until it is made public Andy plays by opening the built page on his own machine; the link to send people waits for that.
4. **The size of the first version.** Agreed by Andy, 13 December.
5. **When it starts.** Andy, 13 December: once the round of airlock fixes now in hand is merged, and not before. The operator is a Claude session in the Airlock demo project, which Andy leaves to manage the run.
6. **The operator's free hand.** Settled by Andy, 12 December: a free hand on the game, with a log for him. The operator settles what the specification means and merges product pull requests that pass, and logs each choice. Changes to airlock itself still come to Andy.
