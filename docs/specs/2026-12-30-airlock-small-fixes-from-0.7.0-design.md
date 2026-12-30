# airlock: small fixes found while testing 0.7.0

Proposed on 30 December 2026, from [floyda/airlock#84](https://github.com/floyda/airlock/issues/84). **Not yet approved.** Eight small things, none of which lost work or gave a wrong result. Nothing here changes what crosses to a worker, a reader or a reviewer.

Each item says what is wrong and what is proposed. Most are one pull request together.

## `airlock check`

### 1. It is slow on a large lane

Over two minutes on a lane file with about 4,000 hidden tests, nearly all processor time.

**Proposed:** profile it on that lane first, then fix what the profile shows. The likely cause is reading and checking each hidden test file one by one, more than once. If it is, each file is read once per check, and the results that depend only on a file's bytes are kept by its git object id for the rest of the check. The aim is under 20 seconds on that lane. Nothing is cached between runs, so a stale answer cannot outlive a change.

### 2. On old git it gives the wrong reason

On git older than 2.44 it says every older chunk will be read whole, because "the answer format is in no commit of its checkout". The real cause is the old git, and someone could decide not to run because of it.

**Proposed:** `airlock check` already refuses git older than 2.44. It says so first, and skips every finding that needs the newer git, saying they were skipped and why. It does not print a finding it could not work out.

### 3. It names the wrong next ticket

When the lane's ledger is newer than the early tickets, it names the first ticket as the next, though it was merged long ago.

**Proposed:** the next ticket is the first one, in the lane file's order, **after** the last ticket the ledger shows as delivered. Tickets before that are taken as done. If the ledger shows none, nothing changes. A ticket after it that a run tried and did not deliver is still named, as now.

## Elsewhere

### 4. There is no `airlock --version`

**Proposed:** `airlock --version` prints the engine's and the harness's versions, and the harness's hash that base images are built for.

### 5. Browser tests can pass having tested nothing

They are skipped when no Chromium is found. On one Mac this happened with Playwright's Chromium downloaded, until `AIRLOCK_CHROMIUM` was set.

**Proposed:**

- When the tests are asked for by name (`-m browser`), a missing browser is a **failure**, saying where it looked and how to name one. In the default suite they are not selected, so nothing changes there.
- The search also looks where Playwright puts its Chromium on macOS, which is why it was missed.

### 6. A person's verdict counts for one lane only

`airlock judged` counts only for the lane it was given on, also when another lane builds the same product.

**Settled by Andy on 30 December:** a verdict counts only in its own lane, unless the person recording it says it covers other lanes too.

- `airlock judged` gains `--also-lane <name>`, which may be given more than once. The verdict is then recorded for each lane named as well as its own, as separate ledger events, each saying which lane it was first given on.
- A lane named with `--also-lane` must exist in the same lane file and build the same product repository; otherwise it is refused, in fixed words.
- Without `--also-lane`, nothing changes: the verdict counts in its own lane only. `airlock judged`'s output says which lanes it counts for, and the docs say so too.
- Nothing is shared by itself. A verdict given under one lane's hidden tests and settings counts under another's only because a person said so.

### 7. The dashboard says "compare · comparing"

**Proposed:** "compare · the readers' answers are being compared".

### 8. A size limit can clash with a protected file

A file already over `quality.size`'s limit is sent back at the first ticket that makes it longer. If a protected check script names that file, splitting it may be impossible.

**Proposed:** the docs of `quality.size` say so and suggest `skip` for such a file. `airlock check` also prints a note when a file over the limit is named in a protected path's contents. It reads the file as data and runs nothing.

## Questions for Andy

None left: item 6 was settled by Andy on 30 December (see above). Merging approves the rest as proposed.

## Tests

- `airlock check` on a lane with 4,000 hidden tests finishes in under 20 seconds (a test that makes such a lane in a temporary folder, marked slow if needed).
- On git older than 2.44, `airlock check` says the git is too old and prints no finding about chunks being read whole.
- With a ledger whose latest delivered ticket is the fifth, `airlock check` names the sixth as next.
- With an empty ledger, it names the first, as now.
- `airlock --version` prints both versions and the harness hash.
- With `-m browser` and no Chromium found, the browser tests fail with the places looked in.
- `airlock judged`'s output says which lanes the verdict counts for.
- A verdict recorded without `--also-lane` counts in its own lane only.
- A verdict recorded with `--also-lane` counts in each lane named, and says which lane it was first given on.
- `--also-lane` naming a lane that does not exist, or that builds another product, is refused.
- The dashboard shows the new words while answers are compared.
- `airlock check` notes a file over the size limit that a protected file names.
