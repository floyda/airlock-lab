# lights-out, version 2: the founder decides, the company runs

Proposed on 13 December 2026 by the operator, after Andy played version 1 and gave three rounds of feedback the same evening. **Not approved until Andy merges it.** No spec, case or ticket for version 2 is written before then. This is a plan for the notebook, not a change to airlock.

## What Andy said

After playing the page:

- "is it fun... not particularly". "it works but the act of placing the work onto each person is dull."
- "the principles are there". Add "different rooms, different desk setups, servers, staff happiness, and generally building a software factory per person or per team".

On the first draft of this note:

- "the time for example should just run through the day". He might "see a kanban board of tickets (if open that portion)". "each desk if opened could have a technology tree type setup where i choose what tools they have available. Currently there is no nod to AI tools at all?"
- "I am wondering if perhaps this thread of tickets focuses on the game engine, I might then do the front end drawing elsewhere or outside of the airlock setup".

On the second draft:

- "i like the founder starting idea, but i want any hired staff to act autonomously, and me the founder will be presented with choices, maybe given options of priorities, or technical choices, or time to build a software factory, or add features to a software factory."
- "Essentially I want the game engine to run with minimal effort, so it should be slightly random."
- "I like almost all of what you suggested though".

On the aim, later the same evening:

- "i think the goal is to go almost dark with as few people as possible but gaining as much money as possible".

## The aim

**Go almost dark: as much money as possible, with as few people as possible.** Andy set this on 13 December. It replaces the aim of the first plan, where fewer people was "the temptation, not the goal".

The first plan feared that such a goal makes the best play "fire everyone", and the people and jokes go first. The rules answer that fear instead of the goal:

- **You need people to build the factory that replaces them.** Every piece is built with somebody's hours. Fire too early and it is never built.
- **"Almost" is the game.** A company with nobody left cannot mend what breaks, answer what the machines cannot, or notice what nothing measures. Fully dark runs well for a while and then ends badly. The skill is finding who the last few are.
- **The people know it.** Staff see the factory being built around them. Morale, traits and leaving notes react to it. That is where the humour lives, and it is darker than version 1's.
- **The score says it plainly:** money made, people on the payroll, **money per person**, and the longest run of days shipped with the lights out. The game ends when the money runs out; until then the score is what a player brags about.

## The game in one paragraph

You are the founder of a small software company. At first you do every job yourself, and there are not enough hours in your day. You hire people, and **they get on with it without being told**. The clock runs by itself. What the game asks of you is **choices**: what matters most this week, which way to solve a problem, whether to spend people's time on the product or on the factory that builds the product. Leave a choice alone and the company picks for you, not always well. Each piece of factory you have built takes one more job off somebody's hands, until the company ships on a day nobody touched it, and you start to wonder how many people you still need. People, luck and customers decide whether your choices were good ones.

## What is wrong with version 1

The player has one decision, made many times a day: put this person on that job. That is the factory's work, done by hand. In the games this one looks up to, the player never tells a doctor which patient to see.

## Who builds what

Andy's proposal, and the operator agrees.

- **Here, with airlock:** the rules engine. No screen. A game and the player's choices in; the game and a **view** out; all JSON. Hidden tests judge every rule.
- **Elsewhere, outside airlock:** the front end that draws it. Andy builds it how he likes: rooms, people, jokes on the walls. Not boxes joined by wires.
- **What joins them:** the view, and one file. The view says everything a screen may show and every choice open now, so a front end holds no rules. The build leaves the engine as **one JavaScript file** with `newGame`, `step` and `render`. A change to the view is written down in the spec.
- Version 1's plain page stays in the product as a **test bench**: ugly, complete, enough to play a slice the day it is built.

## The rules, in five ideas

### 1. Time runs, and the engine needs nobody

- A turn is an **hour** of the working day. The front end calls `step` on a timer, at the speed the player picks. The engine keeps no clock.
- A `step` with no input is the usual one. A game left alone for a month plays itself to some end.
- Everything random comes from the seed in the game. The same game and the same choices always give the same answer. That keeps it testable and lets a saved game replay.

### 2. People act for themselves

- Each person has a **job title** (builder, tester, reader, support and so on), a **skill**, and one or two **traits** drawn when they are hired: careful, quick, gossip, hates meetings.
- Each hour, each person picks their own work from what is waiting, by title, by the company's priorities, and partly by luck and trait. Nobody is assigned.
- People have **morale**. It moves with overload, dull weeks, firings, incidents and wins. Low morale means slow, faulty work. Very low means a leaving note.
- The founder is a person too, with a setting for how they spend their own day: build, test, read, talk to customers, or work on the factory.
- Nobody reads their own work. With one person in the company, nothing is read.

### 3. The founder is given choices

A **choice** is a card: a few lines saying what has come up, two or three options, and what each is likely to cost. Choices come from the state of the company and from the seed.

- **Priorities.** New features, old faults, tidying up, or the factory: where the next weeks go.
- **Technical choices.** Write tests now or later. One big release or many small ones. A cheap tool or a good one. Let the new assistant commit by itself, or not.
- **People.** Hire, fire, a pay rise, who leads.
- **Trouble.** An incident, an angry customer, a tool that went down.
- **Factory work.** Start building a piece of factory, or improve one.

A choice left unanswered runs out after a time, and the company takes a default that depends on its people. A careful team waits. A quick one presses on. So the game needs little effort, and attention is rewarded.

Standing settings (priorities, the founder's day, the price) stay as set until changed. There are few of them.

### 4. The factory is built, piece by piece, by the people

A piece of factory is not bought off a shelf. It is **work**: somebody spends hours building it, hours they do not spend on the product. Then it costs a little to keep, and it takes one job off people's hands or makes one step better. That is the choice Andy named: time on the product, or time on the factory.

The pieces are the ordinary parts of real software work. This is the menu, in the order work flows. Each becomes a room, a desk or a machine with its own joke, and each has one real effect:

- **Deciding what to build:** a backlog; a feedback box; writing the job down properly first; splitting a big job into small ones; customer research.
- **Building:** a second screen and a quiet corner; an AI assistant; an AI agent that builds with nobody at the desk; a written prompt the agents work from; a shared notebook of how the code works.
- **Checking:** unit tests; integration tests; a build server that runs them on every change; a second reader; a reading bot; a sealed test room the builders never see; a check that the tests can really catch faults; paths an agent may not touch.
- **Releasing:** a release button; small releases on a timer; a switch that turns a feature off; a way to go back to yesterday.
- **Running:** servers; monitoring; a cost meter; an on-call rota; an incident desk; the write-up after an incident that becomes a new check.
- **Deciding by machine:** go back by itself when errors rise; stop releasing when the month's faults are spent; send easy jobs to a cheap model and hard ones to a dear one. Each needs the meter that tells it what is happening.
- **Around the product:** a support desk; a price; a launch; a test of two versions on real customers.
- **Around the AI:** a token budget; trials of a new model before trusting it; a gateway with a spare supplier; a guard on what customers' messages can make an agent do.

Three rules keep the menu honest:

- **You only know what you measure.** A number is in the view only while something is measuring it, and it comes late and roughly. Without monitoring, the first sign of a fault is a customer leaving.
- **No piece fixes everything.** Work can be wrong in four ways: it has a bug, it is the wrong thing, it falls over in use, it is a mess to change. Each piece helps with some and not others.
- **AI makes a good line faster and a bad line worse.** Agents with no checks ship fast and then drown the company in incidents. The token bill can be the biggest line in the books.

### 5. A product, customers and luck

- Customers want features. They come when the product has what they want and stay while it works. Money is what they pay each month.
- Shipped work ends one of three ways: it works, it hides a fault that shows later, or it breaks the release there and then. Bigger releases and a bigger product break more.
- Outside events come from the seed: a model goes down for a day, token prices rise, a rival ships your best idea, an auditor visits.
- The game ends when the money runs out. Until then there is a score, not a win: the four delivery numbers (how long a change takes, how often you release, how many releases fail, how long a failure lasts), income per person, and the longest run of days the company shipped with the lights out.

## What the view gives a front end

Windows the player may open, each a part of the view:

- **The floor:** rooms, desks, who is where, what they are doing, a mood for each.
- **The choices:** open cards, with their options and how long each has left.
- **The board:** a kanban board of every job by stage.
- **A desk or a room:** the person, their tools, what could be built next here.
- **The books:** money in and out, the token bill, the score. Only the numbers something is measuring.
- **The day's news:** what happened this hour and why, in words, for the jokes.

## Where the ideas came from

The parts of a factory above are public, everyday terms of software work. To gather them, Andy asked the operator on 13 December to read a similar public game, Dark Factory by James Carr: "i dont want to copy it but i want to use it for inspiration on the game engine rules. I want it to look completely different and also play with humour involved, not have some wired up boxes", and later "read from that other repo all the different components on the factory it had listed, these are all public terms".

The operator read its front page and its rules document, not its code. Its repository shows no licence, so nothing of it is reused: no text, name, number, picture or code. Its game is a floor of parts the player joins with wires. This one has no wires and no parts shelf: people act for themselves, the founder answers choices, and factory pieces are built with people's time. Ideas it shares with this note, such as the founder starting by hand, paying to measure, and the delivery numbers as score, are ideas about how software work behaves, written here as this game's own rules.

## The order, and what each slice costs

One slice at a time. Each adds a few kinds of choice and a few ways for things to go wrong. Andy plays each on the test bench before the next is chosen. The list after slice 1 is a menu, not a promise.

| Slice | What Andy gets to play | Guess at cost |
|---|---|---|
| 1 | The clock; the founder doing everything by hand; hiring people who act for themselves; choice cards for priorities and people; cards that run out; the floor, the board and the news in the view | $12 to $18, a day |
| 2 | Morale, traits, people leaving | $5 to $8 |
| 3 | The first factory pieces, built with people's time: tests, a build server, a second reader, a release button | $8 to $12 |
| 4 | Running it: hidden faults, incidents, servers, monitoring, going back, "you only know what you measure" | $8 to $12 |
| 5 | AI: assistants, agents, the token budget, the reading bot, model events | $8 to $12 |
| 6 | Customers: a market, a backlog, a price, the support desk | $8 to $12 |
| 7 | Scale: teams, leads, a factory for a team | $8 to $12 |

Version 1 cost about $16.50 in all, for six tickets that each passed at the first attempt.

**A bot that plays.** From slice 1 the program has a command that plays a named plan (answer nothing; always pick the first option; always the careful one) for a number of days from a seed and prints the sums. The operator tunes the numbers with it. Hidden tests judge it like any other command.

## What stays the same

- No service, the rules in TypeScript, a seed in the game, the same answer for the same game and choices.
- Every rule is judged by hidden tests made from cases two readers agreed. No hidden test is written by hand.
- The operator's free hand, the log, and the limits of $50 a day and $300 a week.

## What this does to version 1

Version 2 is a new game on the same bones. `assign` goes, a turn becomes an hour, paid jobs give way to a product. Most of the 336 hidden tests describe a game that no longer exists. They are replaced, not patched: new cases, agreed afresh. The parts that do not change (numbers, the form of input, refusals, the random draw) keep their cases.

This is also a test of airlock: a spec that changes shape under a product that already passes.

## Risks

- **Luck and tests.** "Slightly random" must still be exact: every draw comes from the seed in a fixed order, or two readers cannot agree a case. More draws an hour means longer cases and more chances for a reader to slip. Slice 1 will show what this costs.
- **Watching may be dull too.** If choices are rare or plain, one bore replaces another. The stop after slice 1 is there to find out early.
- **Too much.** The menu is long. One slice at a time, and a piece stays out until Andy has played what is there.
- **Why did that happen?** A company that runs itself must explain itself. The day's news is part of every slice.
- **Balance.** The numbers are guesses until played. They sit in one section of the spec, and the bot is there to try them.

## Questions for Andy

1. **Is this the game: the founder answers choices, people act for themselves, the factory is built with their time?**
2. Is slice 1 the right first thing to play?
3. Should an unanswered choice run out and be decided by the team? The note assumes yes.
4. Is an hour the right size of turn?
5. The aim is now yours: almost dark, few people, most money. Is "money per person, and the longest run of lights-out days" the right way to score it, with the game ending only when the money runs out?
