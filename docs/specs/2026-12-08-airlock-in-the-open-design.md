# airlock in the open: documentation and public repositories

Status: draft for Andy's approval, 8 December 2026. Agreed in conversation the same day; this page is the record of it.

## Goal

airlock is built in the open. A visitor to its repository learns what it is, why it is designed as it is, and the few things that stood out from building it, and can check each claim. The reader is not walked through the journey or through every decision: the full trail is in the notebook for whoever wants it. Every kind of reader has a document written for them. The repositories are fit to be public, and Andy makes each one public himself.

The model is `floyda/ntsb-probable-cause`: a README that makes the argument and publishes the results that went against expectation, every claim pointing at evidence, the working record public, the exploratory work in a second repository, and the basics in place (a licence, a security policy).

**Done when:**

1. airlock's README tells someone who has never seen the project what it is, why it is built this way and what was learned, with four diagrams, in a length that can be read in one sitting.
2. Each of the six readers below has a document, linked from the README, that answers what they came for.
3. An audit of every commit of every repository that is to be public has been read by Andy, and everything it found is dealt with.
4. airlock has a licence, a security policy, secret scanning and its default tests running in CI.
5. The notebook repository is renamed and its links are right.
6. airlock has a tagged release, and the notebook holds an outline for a project page on floyda.dev.
7. Andy has a short, ordered list of what to make public and in what order. Making them public is his action, not part of this work.

## The repositories

| Repository | Role | Public |
|---|---|---|
| `airlock` | The tool: the code, the README, the documents for each reader. Stays generic: nothing in it is about the licence demo, and `tools/check_generic.py` keeps it so | First |
| `licence-demo`, renamed `airlock-lab` | The notebook, as it stands and with its real history: the roadmap, every design, plan, finding and review, the operator's folder (`factory/`), the ambiguous-specification experiment | With airlock |
| `licence-spec` | The worked example's contract | With airlock |
| `licence-verifier`, `licence-issuer` | The worked example: code written by workers, and the pull requests that show how | With airlock |
| `licence-verifier-thin` | The scratch repository of the experiments; its pull request 3 is the hand-back path in one place | With airlock |
| `licence-holdouts` | The hidden tests | Private while the demo is live. Published, frozen and dated, when the demo is retired |

Rules that follow:

- **The real history is published.** Wrong turns, review fixes and reversals stay. History is rewritten only where the audit finds something that must not be public, and only that.
- **While the hidden tests are private, the README says so** and says what can be checked meanwhile: the counts, the stub proofs, the two-reader method, the coverage page.
- **Once the product repositories are public, a later run of the demo is not a clean test** if the worker can search the web: it could find the finished code. The README says so. Runs made before publication are the evidence.
- **Once the hidden tests are public, no run against them counts.** That is why they wait.
- The notebook is not moved into airlock. It would need two histories joined and an exception to the generic rule. The README links to the notebook's pages by name.

## The README

Written for the engineer who has never heard of the project, and the main work of this piece. In order:

1. **What it is**, in three sentences.
2. **The question it tests**: can a worker in a sandbox build real software against tests it never sees, what does it cost, and what does a person still have to do?
3. **What stood out**: five or six learnings, each a sentence or two with one figure and one link to its evidence. Chosen for what a reader would not have guessed, and not softened where they went against expectation. As things stand:
   - the specification did the work: neither the ticket's wording nor the size of the model changed whether the code was right;
   - the cost is the hidden tests, not the model: days against cents;
   - nothing failed, so the feedback loop went untested until the specification was made ambiguous on purpose;
   - a worker told only how many checks fail can still say exactly what is unclear, and was right both times;
   - an unclear specification costs the wait for its owner, not the rework: once it was answered, the fix took seconds;
   - a smaller model was not cheaper.

   One small table of the runs behind them follows; the full table stays in the notebook's findings.
4. **Why it is designed this way**: four diagrams, each followed by the decision it shows and the reason for it.
5. **What is not proven**: the three or four gaps that matter most, with a link to the full list.
6. **Where to go next**: one line for each reader, linking their document.

**The diagrams**, in Mermaid, so that GitHub draws them and they stay as text beside the code:

| Diagram | Shows | The decision |
|---|---|---|
| The zones | The worker, build and test sandboxes and the host; what each can reach (network, hidden tests, credentials) | The worker never holds the tests; the tests never see the network; the host never runs what a worker wrote |
| One ticket's path | implement, collect, validate, filter, round again; then deliver or hand back | A fixed graph, not an agent deciding what to do next |
| What crosses to the worker | The ticket, the specification, criterion ids with met or not met, counts, the owner's feedback; nothing else | One module builds every word a worker is given |
| The hand-back loop | stuck, a draft pull request, the owner answers in the specification, the same run carries on | A person is asked a specific question, and the answer goes into the contract |

A diagram that cannot be drawn clearly in Mermaid is drawn as a committed SVG instead.

## A document for each reader

In airlock's `docs/`, each linked from the README and each opening with who it is for.

| Reader | Came to find out | Document |
|---|---|---|
| The curious engineer | What this is and whether it works | The README |
| The operator | How to run it on my machine, and what it costs | `getting-started.md` (what is needed, the toy ticket from nothing to a pull request); `operating.md` (the lane file, each command, feedback and resume, the meter and costs, what to do when a run stops) |
| The project owner | What my repository must supply, and what I do at review | `your-project.md` (the specification, the hidden tests and how they are written and proved, the images, repository guidelines, reading a pull request, giving feedback); `project-contract.md` stays the generated reference |
| The security reader | What stops a worker cheating or getting out | `clean-room.md` (each zone and what it can reach; each claim with the test that proves it; what is not claimed; what was measured about the sandbox); `SECURITY.md` for reports |
| The contributor, and an agent working on it | How it fits together and how to change it | `architecture.md` (the packages, a run from start to end, the ledger, where each rule lives); `interfaces.md` as now; `decisions.md` (the ten or so decisions that shape it, with the reason for each); `CONTRIBUTING.md`; `CLAUDE.md` |
| A colleague weighing a trial | Whether to try it on real work | `trying-it-at-work.md` (what it needs from a team, what it costs to set up, what must be settled first, what is unproven) |

Rules for all of them:

- Every figure and every claim of "proven" links to a test, a results page or a run.
- Nothing is described that the code does not do. What is planned is under a heading that says so.
- Plain words, short sentences, no jargon the page has not explained.
- **Learnings before history.** A page says what is true now and what was learned, and links to the notebook for how it came to be. No page retells the build piece by piece, and none lists every decision or every finding. If a reader has to scroll past the journey to reach the point, the page is wrong.
- `docs/openshell-notes.md` and `docs/meter.md` stay as reference and are linked from `operating.md` and `clean-room.md`.

`decisions.md` holds only the decisions that shape airlock, about ten, each with what was chosen, what was turned down and why. It is not the dated table in the notebook's `ROADMAP.md`, which stays there as the full record and is linked from the foot of the page.

## Making the repositories fit to be public

**The audit comes first and changes nothing.** For every repository in the table but the hidden tests, over every commit and not only the current tree: secrets and tokens (a scanner, then by reading what it flags); personal details beyond Andy's name and the no-reply address; paths on Andy's machine; anything quoted from the hidden tests (case text, inputs, expected outputs: counts and criterion ids are allowed); names of other people or employers; anything a worker wrote that should not be public. Pull request titles, bodies and comments on the product repositories are read too. The report lists each finding with its commit and a proposed remedy; Andy decides each.

**In airlock:** an MIT licence (copyright Andy Floyd); `SECURITY.md` in the form the NTSB repository uses; a secret scanner in pre-commit and in CI; the default test suites, `check_generic` and the linter in CI on every push (no test that needs a sandbox, a credential or money runs there); the real toy test made to clean up its own pull request, since a public CI badge beside a suite that trips on its own leftovers would be a poor start.

**In the notebook:** renamed `airlock-lab`; a README of its own that says what the repository is and how to read it (the roadmap first, then the pieces in order); links to the old name put right; the local remote updated.

**In the product repositories and the specification:** each README says what it is, that its code was written by airlock workers, and links to airlock.

## Order of work

1. The audit, and Andy's decisions on it.
2. airlock's README with its diagrams, for Andy's review before anything else is written: it sets the voice and the claims.
3. The documents for each reader.
4. The licence, security policy, scanning and CI; the toy test's clean-up.
5. The notebook's rename and README; the other repositories' READMEs.
6. A final read of everything by a reader who has not seen the project, asked to find what a stranger would not understand or would not believe, and anything that reads as a diary where a learning was wanted.
7. A tagged release of airlock, and the outline for the project page.
8. The ordered list for Andy of what to make public.

## Later: a project page on floyda.dev

Andy will eventually want a page for airlock like `https://floyda.dev/projects/ellery/`: a first-person essay of about 1,200 words in numbered sections (how it began, what it is, where it stands, what was built and the calls made, how the numbers are known to hold, what is not done, how the work was done, a summary), with a line giving the date, the repository and the release its figures come from.

It is not built in this piece: it lives in the site's own repository and is in Andy's voice. This piece is shaped so that it can be written from what is here without new research:

- the README's learnings and its "not proven" list are the page's "where it stands" and "what isn't done yet";
- the four diagrams can be reused as they are;
- `decisions.md` and the notebook's findings are "the calls I made" and "how I know";
- airlock gets a tagged release when the documents are done, so the page's figures can name the version they come from.

The last step of this piece leaves an outline for that page in the notebook, section by section, each with the facts and links it would draw on. Like the README, it leads with what stood out, not with the order things happened in. The prose is left to Andy.

## Not in this piece

- Making any repository public.
- A website. The README is the front page.
- New features, and the items the findings list as deferred, except the toy test's clean-up.
- Making airlock installable by someone else as a package, or runnable on anything but macOS with OpenShell. The getting-started guide says plainly what it needs and that nothing else has been tried.
- The hidden tests' publication, which waits for the demo's retirement.
