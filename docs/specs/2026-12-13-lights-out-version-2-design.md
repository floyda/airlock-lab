# lights-out, version 2: build the factory, do not do its work

Proposed on 13 December 2026 by the operator, after Andy played version 1. **Not approved until Andy merges it.** No spec, case or ticket for version 2 is written before then. This is a plan for the notebook, not a change to airlock.

## What Andy said

Andy played the page on 13 December. In his words:

- "is it fun... not particularly". "it works but the act of placing the work onto each person is dull."
- "the same person that worked on it can't review!"
- "the principles are there". What needs adding: "different rooms, different desk setups, servers, staff happiness, and generally building a software factory per person or per team".
- "plenty of direction still to travel".

Later the same evening, on reading this note's first draft:

- "the time for example should just run through the day". He might "see a kanban board of tickets (if open that portion)".
- "each desk if opened could have a technology tree type setup where i choose what tools they have available. Currently there is no nod to AI tools at all?"
- Ideas he wants room for: the parts of a software factory, and the things around it such as support tickets. "so many ideas but how to progressively add them".
- "I am wondering if perhaps this thread of tickets focuses on the game engine, I might then do the front end drawing elsewhere or outside of the airlock setup".

## What is wrong with version 1

The player has one kind of decision, and makes it many times a day: put this person on that job. That is the work of a factory, done by hand. It is the same every day, and the right answer is usually plain.

In the games this one looks up to, the player never tells a doctor which patient to see. The player builds rooms, hires people, sets a few rules, and then watches what the building does. The fun is in the building, the watching, and the surprise when it goes wrong.

It is also the point of a software factory. Nobody in a real one hands each ticket to a person. Somebody designs the line, and the line moves the work.

**So version 2 changes who places the work. The player builds the factory. The factory places the work.**

## This thread builds the engine. The drawing is Andy's

Andy's proposal, and the operator agrees with it.

- **Here, with airlock:** the rules engine. It stays a program with no screen: a game and the player's moves in, the game and a **view** out, all JSON. Hidden tests judge every rule.
- **Elsewhere, outside airlock:** the front end that draws the floor. Andy builds it how he likes.
- **What joins them:** the view, and one file. The view already says everything a screen may show and every move that can be made now, so a front end holds no rules. The build also leaves the engine as **one JavaScript file** a page can load, with `newGame`, `step` and `render`. The view becomes the engine's promise to the front end, and a change to it is written down in the spec.
- The plain page of version 1 stays in the product as a **test bench**: ugly, complete, and enough to play a slice the day it is built.

What this buys: hidden tests fit rules well and drawings badly. Each side is judged by the thing that can judge it.

## Time runs by itself

Version 1 waits for a button at the end of each day. In version 2 **time runs through the day** and the player watches, pauses, and changes things.

- The engine's turn becomes an **hour** of the working day, not a day. A day is eight turns; wages, arrivals and the day's sums still fall at fixed hours.
- The engine has no clock of its own. The front end calls `step` on a timer, at the speed the player picks, and stops calling it on pause. The same game and moves still give the same answer, which is what lets readers agree and a saved game replay.
- A `step` with no moves is the usual one. Moves are things the player changed in that hour.

## Windows the player opens

The view is split so a front end can draw it as things the player opens:

- **The floor:** rooms, desks, who sits where, a mood for each person.
- **The board:** a kanban board of every job, in columns by stage, with who has it and how long it has waited. Looked at when wanted, never needed to keep work moving.
- **A desk:** the person, and the tools on that desk (below).
- **The books:** money in and out, the token bill, income per person.

## What changes

### 1. Rooms and desks, and work that moves by itself

- The floor has **rooms**: a workshop (building), a test room, a review room. Each room has **desks**. A desk costs money to buy and a little each day to keep.
- A member of staff sits at one desk. The player's move is to **seat** someone, not to give them a job.
- Each day, each person takes the oldest job waiting for their room. The hand-made `assign` move goes. A single **"do this one first"** mark on a job stays, so the player can still step in.
- The dark choice becomes a **switch on the review room**: read everything, or ship unread when nobody is free to read. One decision, made once, with results the player watches.
- The rule Andy met stays, and the game applies it for him: nobody reads a job they built. With one person the factory cannot read at all. That is true of real review, and it is the first reason to hire or to go dark.

This is the slice that removes the dull part. It comes first, and Andy plays it before anything else is added.

### 2. Staff happiness

- Each person has **morale**. It falls with long queues, with days of nothing but reading, with a colleague being fired, and with incidents. It rises with rest, a break room, and work that ships clean.
- Low morale means slower work and more faults. Very low means the person leaves, with a note.
- This is where the people and the jokes live, which is what sets the game apart.

### 3. Tools on a desk, and the first AI

Version 1 has one nod to AI: shipping work nobody read. That is too thin for a game about a software factory.

Each desk has a **tool tree**. The player opens a desk and chooses what it has. A tool costs money to buy, some cost **tokens** every hour they run, and each needs the one before it.

- **By hand:** a second screen, a quiet corner. Small and cheap.
- **An assistant:** the person builds faster. A little more goes wrong unless the work is tested.
- **An agent:** the desk builds with nobody sitting at it, fast, at a token price, with more faults hidden in the work. It is only as good as the test room and the reading behind it.
- **A reading bot** in the review room: reads everything, cheaply, and misses the odd fault a person would catch.
- **A test writer** in the test room: catches more, costs tokens.

The lesson the numbers must carry: AI makes a good line faster and a bad line worse. A workshop full of agents with no test room ships quickly and then drowns in incidents.

The **token bill** is a line in the books, and it can be the biggest one.

### 4. Servers

- Shipped work runs on **servers**. Servers cost money and have a size. Too much on too few means more incidents.
- A **monitoring desk** finds an incident sooner, so it costs less.

### 5. A factory for one person, then for a team

- A **line** is a set of rooms with its rules. One person can watch only so many lines before faults slip through. Past that the company needs a line a team runs, with a lead.
- This is Andy's first idea from 12 December. It needs slices 1 to 3 under it, so it comes last.

### Later rungs, not planned in detail

Each is a room, a meter or an event that stands for something real, and each is one slice when its turn comes:

- **Support desk.** Incidents and unhappy customers arrive as support tickets. Unanswered ones cost reputation.
- **Reputation**, beside money, as the first plan said. Customers of different tempers.
- **The spec room.** A vague job costs rework later. Someone who writes it down first saves it.
- **The sealed test room.** Tests the builders never see, which is airlock's own idea.
- **Debt.** Rushed work slows everything built on it.
- **On call.** Who is woken by an incident, and what that does to morale.
- **Knowledge.** Who understands which part. Fire the only one who does, and the next fault there costs double.
- **Juniors grow.** Time beside a senior turns one into the other.
- **Connectors** to the company's other systems, each making one room better.
- **Events.** A model goes down for a day. Token prices rise. An auditor visits.

## Ideas from the other game

A similar public game exists (Dark Factory, by James Carr). On 13 December Andy asked the operator to read it: "i dont want to copy it but i want to use it for inspiration on the game engine rules. I want it to look completely different and also play with humour involved, not have some wired up boxes".

The operator read its front page only (the README), not its rules document and not its code. The repository shows no licence, so nothing of it may be reused: no text, name, number, picture or code. What follows are ideas about how software work behaves, put in this game's own terms. Its game is about parts and wires. Ours is about people and rooms.

Ideas worth having, and where each would live here:

- **You start by doing everything yourself.** The player is the founder, with only so many hours in a day. Every hire, room and tool takes one job off the founder's hands. Running out of your own hours is the first pressure, before money. This gives slice 1 its opening: on day one you are the builder, the tester and the reader.
- **A market, not a queue of paid jobs.** Customers want features. Money comes from customers who stay while the product has what they want and while it works. Requests wait in a backlog with a rough sign of how much they are wanted. Building the wrong thing is a way to lose.
- **Three ends for shipped work:** it works, it hides a fault that shows later, or it breaks the release there and then. Bigger products and bigger releases break more often. So small releases are a choice with a price.
- **You only know what you pay to measure.** A number shows on the screen only while someone or something is measuring it, and it arrives late and roughly. Without a monitoring desk the first you hear of a fault is an angry customer.
- **Incidents interrupt.** Some are your own escaped faults, some come from outside. Each stops something until a person, or a tool, answers it.
- **Things arrive with scale.** A support desk makes sense only once there are enough customers. Some rooms unlock by size, not by money.
- **The four delivery numbers as the score:** how long a change takes, how often you release, how many releases fail, how long a failure lasts. With them, the longest run of days the factory shipped with the lights out.
- **A bot that plays.** A command that plays a named plan for a number of days from a seed, with no screen, and prints the sums. It lets the operator tune the numbers without Andy playing every change, and it is one more thing hidden tests can judge.

What is not taken: parts on a shelf, wires and ports, its screen, its names, its numbers, its words.

## How ideas are added

One rung at a time, and the same four steps each time:

1. A slice adds **one** thing the player can decide and **one** thing that can go wrong because of it.
2. It is built, and the test bench page shows it the same day.
3. Andy plays it and says whether it earned its place.
4. Only then is the next rung chosen. The list above is a menu, not a promise.

## The order, and what each slice costs

| Slice | What Andy gets to play | Guess at cost |
|---|---|---|
| 1 | Hours that run by themselves, rooms, desks, work that moves by itself, the review switch, the board | $10 to $15, a day |
| 2 | Morale, the break room, people leaving | $5 to $8 |
| 3 | Tools on a desk, the first AI, the token bill | $8 to $12 |
| 4 | Servers and monitoring | $5 to $8 |
| 5 | Lines and teams | $8 to $12 |

Version 1 cost about $16.50 in all, for six tickets that each passed at the first attempt. The guesses assume the same: a spec section, new cases agreed by two readers, one or two tickets.

After each slice the built page goes to Andy, and the operator stops until he has played it. Fun is judged only by him.

## What stays the same

- No service, the rules in TypeScript, a seed in the game, the same answer for the same game and moves.
- Every rule is judged by hidden tests made from cases two readers agreed. No hidden test is written by hand.
- The operator's free hand, the log, and the limits of $50 a day and $300 a week.

## The test bench page

Version 1's page stays, plain, as the engine's test bench. The spelling check is told about CSS words so it can have colour. It gains a clock with pause and speed, and a panel for each window of the view. It is not the game's real face: that is Andy's front end.

## What this does to version 1's tests

Slice 1 removes `assign` and makes a turn an hour. Most of the 336 hidden tests then describe a game that no longer exists. They are replaced, not patched: new cases, agreed afresh. The parts that do not change (numbers, the form of input, refusals, `new`, the random draw) keep their cases, agreed again on the new spec.

This is also a test of airlock: a spec that changes shape under a product that already passes.

## Risks

- **Watching may be dull too.** If the factory runs itself and nothing surprises, slice 1 fixes one bore with another. Slice 2 (people) and events are the answer, and the stop after slice 1 is there to find out early.
- **Too many numbers.** Each slice adds rules. The page must show why something happened, not only that it did. Version 1's "what happened in the day" list grows with each slice.
- **Balance.** The numbers are guesses until played. They sit in one section of the spec so that changing them is cheap.

## Questions for Andy

0. Which of the ideas from the other game do you want, and should the founder's own hours open slice 1?

1. **Is the main idea right: the player builds, seats and equips, and no longer hands out each job?**
2. Is the split right: the engine and its view here, the drawing with you, joined by one JavaScript file?
3. Is an hour the right size of turn?
4. Is the order right, with rooms and the clock first, people second, AI tools third?
5. Should the rule that nobody reads their own work stay? The note assumes yes.
