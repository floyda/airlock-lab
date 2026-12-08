# factory

The operator's side of the licence demo. Nothing here is ever given to a worker except a ticket's body, when its turn comes.

- `lanes.yaml`: the three lanes airlock runs: `verifier` and `issuer` (one product each, from tickets) and `system` (the two merged products tested together, no worker).
- `tickets/verifier/`, `tickets/issuer/`: the tickets, run in name order. Each is written from `licence-spec`'s words and names acceptance criteria only.
- `.airlock/`: the ledger and each run's files, made by airlock, ignored by git.

The spec the workers are handed is the `licence-spec` checkout beside this repo. The hidden tests are in `licence-holdouts`. Run airlock from `../airlock`, with `--lanes ../factory/lanes.yaml`.
