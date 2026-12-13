# lights-out, version 2: build the factory, do not do its work

Proposed on 13 December 2026 by the operator, after Andy played version 1. **Not approved until Andy merges it.** No spec, case or ticket for version 2 is written before then. This is a plan for the notebook, not a change to airlock.

## What Andy said

Andy played the page on 13 December. In his words:

- "is it fun... not particularly". "it works but the act of placing the work onto each person is dull."
- "the same person that worked on it can't review!"
- "the principles are there". What needs adding: "different rooms, different desk setups, servers, staff happiness, and generally building a software factory per person or per team".
- "plenty of direction still to travel".

## What is wrong with version 1

The player has one kind of decision, and makes it many times a day: put this person on that job. That is the work of a factory, done by hand. It is the same every day, and the right answer is usually plain.

In the games this one looks up to, the player never tells a doctor which patient to see. The player builds rooms, hires people, sets a few rules, and then watches what the building does. The fun is in the building, the watching, and the surprise when it goes wrong.

It is also the point of a software factory. Nobody in a real one hands each ticket to a person. Somebody designs the line, and the line moves the work.

**So version 2 changes who places the work. The player builds the factory. The factory places the work.**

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

### 3. Servers

- Shipped work runs on **servers**. Servers cost money and have a size. Too much on too few means more incidents.
- A **monitoring desk** finds an incident sooner, so it costs less.

### 4. Desk setups

- Kinds of desk and kit with a price and an effect: a second screen, a quiet corner, a standing desk nobody uses. Small rules, many jokes. Cheap tickets once the rooms exist.

### 5. A factory for one person, then for a team

- A **line** is a set of rooms with its rules. One person can watch only so many lines before faults slip through. Past that the company needs a line a team runs, with a lead.
- This is Andy's first idea from 12 December. It needs slices 1 to 3 under it, so it comes last.

## The order, and what each slice costs

| Slice | What Andy gets to play | Guess at cost |
|---|---|---|
| 1 | Rooms, desks, work that moves by itself, the review switch | $8 to $12, half a day |
| 2 | Morale, the break room, people leaving | $5 to $8 |
| 3 | Servers and monitoring | $5 to $8 |
| 4 | Desk setups | $3 to $5 |
| 5 | Lines and teams | $8 to $12 |

Version 1 cost about $16.50 in all, for six tickets that each passed at the first attempt. The guesses assume the same: a spec section, new cases agreed by two readers, one or two tickets.

After each slice the built page goes to Andy, and the operator stops until he has played it. Fun is judged only by him.

## What stays the same

- One page, no service, the rules in TypeScript, turns of a day, a seed in the game.
- Every rule is judged by hidden tests made from cases two readers agreed. No hidden test is written by hand.
- The operator's free hand, the log, and the limits of $50 a day and $300 a week.

## The page

Version 1's page is plain on purpose, and has no colour because the spelling check refused the CSS word. For version 2:

- The spelling check is told about CSS words (an operator's change).
- The page draws the floor as rooms with desks in them, in plain HTML and CSS. No art yet.

## What this does to version 1's tests

Slice 1 removes `assign` and changes what a day does. Most of the 336 hidden tests then describe a game that no longer exists. They are replaced, not patched: new cases, agreed afresh. The parts that do not change (numbers, the form of input, refusals, `new`, the random draw) keep their cases, agreed again on the new spec.

This is also a test of airlock: a spec that changes shape under a product that already passes.

## Risks

- **Watching may be dull too.** If the factory runs itself and nothing surprises, slice 1 fixes one bore with another. Slice 2 (people) and events are the answer, and the stop after slice 1 is there to find out early.
- **Too many numbers.** Each slice adds rules. The page must show why something happened, not only that it did. Version 1's "what happened in the day" list grows with each slice.
- **Balance.** The numbers are guesses until played. They sit in one section of the spec so that changing them is cheap.

## Questions for Andy

1. **Is the main idea right: the player builds and seats, and no longer hands out each job?**
2. Is the order right, with rooms first and teams last?
3. Should the rule that nobody reads their own work stay? The note assumes yes.
