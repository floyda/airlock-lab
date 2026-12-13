# The operator's log: lights-out

Newest last. Each entry: what was done, what it cost, any choice made on Andy's behalf (with both readings), and any
airlock finding.

## 13 December 2026

- Spec draft 1 written: `lights-out-spec` `e633ad1` (branch `claude/project-thread-qce3nu`; the repository has no
  `main` yet). 20 criteria in six pieces. Choices: work items in the game are called "jobs"; chance is one small
  generator, `rng` × 37 + 11 mod 1009, so that a reader can work a draw out by hand.
- A private simulation of draft 1's numbers over 300 seeds (not kept): three staff who read before shipping won
  66% to 78% of games; shipping everything unread about 50%; one junior alone 10%; four seniors hired on day 1 went
  broke by day 3.
- The hidden side set up: `lights-out-holdouts` `d428102`: case rules, the answer format, the scenarios template,
  the manifest, and 44 case inputs for chunk-01 (piece 1), written by a separate case writer (Sonnet 5.5) from the
  specification alone. `airlock-harness validate` passes on the empty hidden-tests folder.
- The case writer raised 17 questions about draft 1 (`lights-out-holdouts/notes/`). Choice: draft 1 is left as it
  is for round 1, so that the run shows which of them the readers trip on.
- No run yet. The machine's airlock and base image are being brought up to date by the parcel demo's thread first.
- Spend so far: $0.
