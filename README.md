# airlock-lab

The working record of building [airlock](https://github.com/floyda/airlock), and the operator's side of its worked example.

airlock is a software factory on one Mac: a model codes each ticket in a sandbox, and tests it never sees decide whether the work passes. This repository is the notebook kept while it was built: every design, plan, experiment, review and result, in the order they happened, wrong turns included. airlock's own pages say what is true now and link here for the evidence.

## What stood out

From the worked example: two command-line programs, a licence issuer in Rust and a licence verifier in Python, built to [one specification](https://github.com/floyda/licence-spec).

- **The specification did the work.** A one-line ticket passed all 185 hidden tests, on Sonnet 5.5 and Haiku 5.5 alike.
- **The cost is the hidden tests, not the model.** Both programs cost $0.93 of model work; writing the tests took from 6 to 8 December.
- **Nothing failed, so the repair loop went untested.** Every run on the real specification passed first time.
- **A model told only what fails can still say what is unclear.** Of six statements blurred on purpose, it settled four alone.
- **An unclear specification costs the wait for its owner, not the rework.** Once the specification was right, the fix took 28 seconds.
- **A smaller model was not cheaper.** Haiku 5.5 cost $0.42 to Sonnet 5.5's $0.28 on the same ticket (one run).

The runs, the figures and what is not proven: [the findings](docs/spikes/2026-12-08-piece5-licence-demo.md).

## How to read it

Start with [the roadmap](docs/ROADMAP.md): the whole project on one page, with its pieces, its repositories and a dated table of decisions. Then, by date:

| Folder | What is in it |
|---|---|
| [`docs/specs/`](docs/specs) | One design for each piece of work, written before it was built. |
| [`docs/plans/`](docs/plans) | The plan each design was built from, task by task. They are long and exact. |
| [`docs/spikes/`](docs/spikes) | Hands-on checks and experiments, and what each found. |
| [`docs/reviews/`](docs/reviews) | Reviews and audits, including [the audit before publication](docs/reviews/2026-12-08-public-audit.md). |
| [`factory/`](factory) | The operator's side of the worked example: the lane file, the tickets and the feedback given to runs. |
| [`experiments/`](experiments) | The specification made ambiguous on purpose, and what was changed in it. |
| [`docs/FACTORY_HANDOFF.md`](docs/FACTORY_HANDOFF.md) | The original brief, kept as it was. |

## The repositories

| Repository | What it is |
|---|---|
| [airlock](https://github.com/floyda/airlock) | The tool. Start there. |
| [licence-spec](https://github.com/floyda/licence-spec) | The worked example's specification and acceptance criteria. |
| [licence-issuer](https://github.com/floyda/licence-issuer), [licence-verifier](https://github.com/floyda/licence-verifier) | The two programs, written by airlock's workers and merged after review. |
| [licence-verifier-thin](https://github.com/floyda/licence-verifier-thin) | Scratch: the experiments with a one-line ticket, a smaller model and an ambiguous specification. |
| [airlock-toy](https://github.com/floyda/airlock-toy) | The small repository airlock's own example and tests use. |

The worked example's hidden tests are in a repository that stays private while the example is in use. The scenario files and their expected results are not public. How the tests were built is: [the plan for them](docs/plans/2026-12-06-piece5a-holdouts-plan.md) holds the builder's code. The brief given to the writer of the cases (the plan's Tasks 10 and 11), which listed the kinds of case for each criterion, was taken out of this repository's history before it was made public, and stays private with the hidden tests.

## A record, not a manual

Nothing here is tidied after the fact. Plans show what was intended, not always what was built; each design has a "Changed during the build" section where the two differ, and later pages correct earlier ones. Paths on the machine it was written on appear as `<workspace>` and `<scratchpad>`. No sandbox ever mounts this folder.

Released under the MIT License; see [LICENSE](LICENSE).
