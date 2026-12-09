# Public audit of the six repositories, 8 December 2026

## Summary

Six private repositories were audited before they are made public: `floyda/airlock`, `floyda/licence-demo` (the planning repository), `floyda/licence-spec`, `floyda/licence-verifier`, `floyda/licence-issuer` and `floyda/licence-verifier-thin`. Each was cloned fresh from GitHub with `git clone --mirror`, so every branch and every pull-request ref (including closed, unmerged ones) was covered. No secret, no credential value, no personal e-mail address and no other person's or employer's name was found in any commit, pull request or repository setting. No credential needs rotating. One finding (8) may call for a history rewrite of the planning repository, if Andy chooses that remedy; nothing else does.

| Repository | Refs scanned | Commits scanned | Findings needing a decision |
|---|---|---|---|
| `airlock` | 1 (`main`) | 272 | 2 (1, 3) |
| `licence-demo` | 1 (`main`) | 75 | 4 (8, 1, 2, 3) |
| `licence-spec` | 1 (`main`) | 10 | 1 (1) |
| `licence-verifier` | 3 (`main`, `refs/pull/1/head`, `refs/pull/2/head`) | 5 | 1 (1) |
| `licence-issuer` | 2 (`main`, `refs/pull/1/head`) | 4 | 1 (1) |
| `licence-verifier-thin` | 11 (`main`, four `ticket/*` branches, three `refs/pull/*/head`, three `refs/pull/*/merge`) | 19 | 1 (1) |

Finding 8 is the serious one: a plan in the planning repository writes out part of the hidden tests (their builder and some judge wording, no scenario). It and findings 1 to 3 need a decision. Findings 4 to 7 are recorded so that the reasoning can be seen; each is proposed as *leave*.

## What was searched and how

All work was done on fresh mirrors in a scratch folder, never on the local working clones. `$S` below is that scratch folder; `$n` is each repository name in turn.

**Clones.**

```bash
git clone --mirror https://github.com/floyda/$n.git $S/$n.git
git -C $S/$n.git for-each-ref                      # refs scanned
git -C $S/$n.git rev-list --all | wc -l            # commits scanned
```

**Step 1: secret scanner over every commit.**

```bash
docker run --rm -v "$S/$n.git:/repo:ro" -v "$S/reports:/out" zricethezav/gitleaks:v8.21.2 \
  git /repo --log-opts="--all" --redact --no-banner --report-format json --report-path /out/$n.json
```

The report was written to a mounted folder rather than `/dev/stdout`. Gitleaks scans the diff of every non-merge commit (234 in `airlock`, 74 in `licence-demo`, 10, 4, 3 and 16 in the others). Merge commits carry no content of their own except where a conflict was resolved; the combined diffs of all 43 merge commits were dumped with `git log --all --merges --cc` and searched with the patterns of step 2 (442 lines, all in `airlock`, clean).

**Step 2: text search over every commit and every ref's tree.**

```bash
git -C $S/$n.git log --all -p --format='COMMIT %h%n%B' > $S/logs/$n.log   # all diffs and all messages
grep -cF -- "<pattern>" $S/logs/$n.log
git -C $S/$n.git grep -nE '<patterns>' <ref>                              # for each ref from for-each-ref
git -C $S/$n.git log --all --format='%an <%ae> | %cn <%ce>' | sort | uniq -c
```

Patterns searched: `/Users/`, `/private/tmp`, `floyda@`, `gmail`, `andyfloyd`, `claude-token`, `sk-ant`, `ghp_`, `github_pat_`, `Bearer `, `ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`, `.config/airlock`, `Claude-Session:`; private-key shapes (`BEGIN .*PRIVATE`, a JWK `"d"` member, `seed`, `SECRET`, `from_private_bytes`, 64-hex-digit strings next to key words, the RFC 8032 test key in hex and base64url); `AKIA…`, `xox[abp]-`, `oat01`, `api03`, `password`; assignments of the form `*_TOKEN=`, `*_KEY=`, `*_SECRET=`; every e-mail address (`[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}`); every URL host; every IPv4 address; every `floyda/<repo>` name. For people and employers: every capitalised word pair, and every capitalised word checked against the system's lists of English words and proper names, then read.

**Hidden-test search (done separately, by the controller, so that no agent was given a path into the hidden tests).** The names of the 496 scenario files, and the two halves of each composed system scenario name, gave 529 ids of ten characters or more. These were searched for, as fixed strings, in every commit of `airlock` and of the planning repository (`git log --all -p | grep -c -F -f ids`, and `git grep -n -F -f ids` on each ref). Then every line of 40 characters or more in the hidden tests' own files was searched for, word for word, in the planning repository's tracked files. Only counts and locations were recorded. Result: finding 8.

**Step 3: what is on GitHub but not in git.** For each repository:

```bash
gh pr list -R floyda/$n --state all --limit 200 --json number,title,body,comments,reviews,state,headRefName
gh api "repos/floyda/$n/issues?state=all&per_page=100"
gh api "repos/floyda/$n/pulls/comments?per_page=100"        # inline review comments
gh api repos/floyda/$n                                       # description, topics, visibility, has_wiki, has_pages
gh api repos/floyda/$n/branches
gh api repos/floyda/$n/releases
gh api repos/floyda/$n/actions/secrets                       # names only
gh api repos/floyda/$n/actions/variables
gh api repos/floyda/$n/environments
gh api "repos/floyda/$n/actions/runs?per_page=20"
gh api repos/floyda/$n/deployments
gh api repos/floyda/$n/hooks
gh api --paginate "repos/floyda/$n/events?per_page=100"     # push SHAs, checked to be in the mirror
```

Every pull-request title, body, comment and review was read.

**Step 4: files that would be published by accident.**

```bash
git -C $S/$n.git log --all --format= --name-only | sort -u                 # every path ever committed
git -C $S/$n.git rev-list --objects --all \
  | git -C $S/$n.git cat-file --batch-check='%(objecttype) %(objectname) %(objectsize) %(rest)' | sort -k3 -n | tail -20
# each ref's tree, exported and checked against its own .gitignore:
git -C $S/$n.git archive <ref> | tar -x -C <dir>; git -C <dir> init -q; git -C <dir> add -f -A
git -C <dir> ls-files -ci --exclude-standard
```

The path list was searched for `.env`, `*.pem`, `*.key`, `*.p12`, `id_rsa`, `.airlock/`, `.superpowers/`, `__pycache__`, `*.pyc`, `target/`, `.venv`, `node_modules/`, `.DS_Store`, crash and core files, logs, databases and archives.

## Findings

No finding needs a history rewrite or a rotated credential.

### 8. Part of the hidden tests is written out in a plan (decision needed; the most serious finding)

- **Repository:** `licence-demo`, `docs/plans/2026-12-06-piece5a-holdouts-plan.md`, added in `4b33b7e` and on `main` since. Three further lines are in `docs/plans/2026-12-07-piece5b-airlock-project-images-plan.md`.
- **What it is:** the plan from which the hidden tests were built. It carries the code of their builder in full, as plans in this project do. Measured word for word against the hidden tests' own files, by lines of 40 characters or more:

| Part of the hidden tests | Distinct long lines | Found in the planning repository |
|---|---|---|
| Scenarios (all three suites) | 1,184 | 0 |
| Judge rubrics | 63 | 16 |
| Case files and their contract | 1,373 | 70 |
| Builder, stubs, tools and proofs (code) | 3,238 | 1,399 |
| The hidden tests' READMEs and coverage page | 91 | 22 |

  Two of the 529 scenario ids appear, on 25 lines, both as worked examples of the case format. `airlock` has none in any commit.
- **How sure:** certain of the counts. What they mean is a judgement: no scenario, input or expected output is published, but the method is. A reader would learn how cases are shaped, how expected results are derived, and a quarter of the judge's wording.
- **Why it matters:** the design keeps the hidden tests private until the worked example is retired. Publishing this plan publishes part of them early. A worker in a sandbox cannot reach GitHub, so the path to a worker is indirect: a person, or a later model trained on the public page.
- **Proposed remedy:** one of three, for Andy to choose.
  1. *Leave, and accept it.* The scenarios stay hidden, and that is what a worker would need. Cheapest; it weakens the claim "nothing of the hidden tests is public" to "no test is public".
  2. *Hold the notebook back.* Make `airlock` public first and the notebook later, together with the hidden tests. No rewrite. airlock's pages would link to evidence that is not yet readable, so the README would have to stand without those links for a time.
  3. *Rewrite history* to remove the one file (and the three lines), and keep a copy with the hidden tests. Every commit hash in the notebook from `4b33b7e` on changes; nothing else links to those hashes but the notebook's own pages and the session links. This is the only remedy that keeps both the claim and the notebook.

### 1. `Claude-Session` links in commit trailers (decision needed)

- **Repositories and counts.** Commits carrying a `Claude-Session: https://claude.ai/code/session_…` trailer: `airlock` 246 of 272, `licence-demo` 66 of 75, `licence-spec` 4 of 10, `licence-verifier` 1 of 5, `licence-issuer` 2 of 4, `licence-verifier-thin` 1 of 19. Three distinct sessions in all. The same links also appear in the text of three plans on `licence-demo`'s `main` (49 lines): `docs/plans/2026-12-05-piece4-hardening-plan.md` (27, e.g. line 22), `docs/plans/2026-12-06-piece5a-holdouts-plan.md` (21, e.g. line 22), `docs/plans/2026-12-08-airlock-in-the-open-plan.md` (1, line 22).
- **What it is.** Links to Claude Code sessions. Only Andy, signed in, can open them; to anyone else they lead to a sign-in page. They are not credentials. They do tell a reader which commits were written with Claude, which the `Co-Authored-By` trailers say already.
- **How sure.** Certain of the counts.
- **Proposed remedy: leave.** Removing them from the trailers means rewriting the history of all six repositories: every commit hash changes, every hash quoted in the planning repository's documents goes stale, and the pull-request refs on GitHub keep the old commits anyway. Removing them from the three plans alone would be a new commit, but leaves them in history, so it buys little.

### 2. Machine paths in the planning repository (decision needed)

- **Repository.** `licence-demo` only. History: 62 lines with `/Users/`, 11 with `/private/tmp`. On `main`: 40 lines in seven plans. No other repository has any.
- **Examples.** `docs/plans/2026-12-04-piece2-harness-sandboxes-plan.md:74` (`cd <workspace>/airlock`); `docs/plans/2026-12-06-piece5a-holdouts-plan.md:18` (the local path of the hidden-test repository); `docs/plans/2026-12-05-piece4-hardening-plan.md:285` (a path into the session's scratch folder).
- **What it is.** Only two prefixes occur: `<workspace>` (66 occurrences) and `<scratchpad>/<a local session folder id>/scratchpad` (10). They reveal the macOS user name `floyda` (the same as the GitHub handle), the user id 501, the workspace folder and a local Claude Code session folder id. That id is a folder name on this machine, not a link and not a credential.
- **How sure.** Certain.
- **Proposed remedy: leave.** Nothing in them is not already public through the handle. The plans are the working record, and the paths make the commands in them exact. Rewriting would cost the planning repository's whole history for no gain in privacy.

### 3. Links to the private repository `floyda/airlock-toy` (decision needed)

- **Repositories.** `airlock` `main`: `examples/toy/lanes.yaml:8` and `:18`, `engine/tests/test_real_toy.py:20`. `licence-demo` `main`: 32 lines, for example `docs/specs/2026-12-04-piece3-engine-design.md:86`, `docs/spikes/2026-12-07-piece4-hardening-proof.md:52`.
- **What it is.** The toy project that airlock's real end-to-end test runs against. It is private and is not one of the six repositories audited. Once `airlock` is public, its example lane and its real test name a repository readers cannot see, and the spikes cite pull requests on it (`floyda/airlock-toy#3`, `#4` to `#8`) that readers cannot open. `licence-demo` also names `floyda/licence-holdouts` (12 lines); that one is private by design and is named, not linked to content.
- **How sure.** Certain that it is private (`gh repo view floyda/airlock-toy`: `PRIVATE`).
- **Proposed remedy: leave**, and decide separately whether `airlock-toy` goes public too; if it does, it needs an audit of its own first. If it stays private, a line in airlock's docs saying the toy repository is private (and that the example lane must be pointed at one's own) would stop readers looking for it; that is a new commit, not a fix to history.

### 4. A compiled Python file on a closed pull request of `licence-verifier`

- **Repository, commit, file.** `licence-verifier`, commits `410efc4` and `9f878d5`, `tests/__pycache__/test_verify.cpython-314.pyc` (15.9 KB). Reachable only through `refs/pull/1/head` (pull request 1, closed unmerged); not on `main`.
- **What it is.** Byte code the worker committed by mistake in the first verifier run. Its only path is `/sandbox/repo/tests/test_verify.py`, the sandbox's own folder. Nothing in it is private.
- **How sure.** Certain.
- **Proposed remedy: leave.** It is harmless. Pull-request refs cannot be deleted by the owner; removing it would take a request to GitHub Support.

### 5. The RFC 8032 test signing key, committed as a test vector

- **Where.** `licence-demo`: `docs/plans/2026-12-03-piece1-licence-spec-plan.md:390` (from `2db669f`), `docs/plans/2026-12-06-piece5a-holdouts-plan.md:1139` and `:1430` (from `a5871bc`, `4b33b7e`). `licence-verifier-thin`: `tests/test_cli.py:16` (from `4ab25a2`, on `ticket/G-001-2` and pull request 3) and `tests/test_licence_verify.py:21` (from `872f2b9`, on `ticket/H-001-1` and pull request 2).
- **What it is.** The private key of RFC 8032, section 7.1, test 1: a key published in the RFC itself. `licence-spec`'s `SPEC.md` (lines 428 to 432 on `main`) says the worked example uses that key and that "That key's secret is public. Never trust it in production." Every other private key in the six repositories is made at run time (`os.urandom(32)`, `bytes(range(32))`) and never committed. No PEM key, no JWK with a `d` member other than a synthetic one in a verifier test, and no `.key` or `.pem` file exists in any history.
- **How sure.** Certain: the committed bytes are the RFC's test-1 key.
- **Proposed remedy: leave.** It is a public test vector, and the specification says so.

### 6. A made-up subscription token in a plan

- **Where.** `licence-demo`, `64a125d`, `docs/plans/2026-12-05-piece3-engine-plan.md:4712` (still on `main`).
- **What it is.** A token passed to a throw-away provider to check an error mapping by hand. It has the subscription-token prefix followed by four short English words joined by hyphens, 16 characters in all, where a real token is far longer and random. The plan says on the line before that it is made up.
- **How sure.** Certain it is not a real credential.
- **Proposed remedy: leave.**

### 7. A folder tracked although the `.gitignore` excludes it

- **Where.** `licence-demo` `main`: the five files under `experiments/spec-ambiguous/` (first committed in `6db3ebc`). The `.gitignore` begins with `/*` and re-includes only `.gitignore`, `README.md`, `docs/`, `tools/` and `factory/`, so these files were added with `-f`.
- **What it is.** The ambiguous copy of the specification for the vague-ticket experiment. It looks deliberate and holds nothing private. The risk is only that a later file in that folder is silently left out.
- **How sure.** Certain it is tracked and ignored; the intent is inferred.
- **Proposed remedy: leave**, or add `!/experiments/` to the `.gitignore` in a new commit to make the intent plain.

## Checked and found clean

- **Commit identities.** Author and committer over all refs: `2824846+floyda@users.noreply.github.com` everywhere, under the names Andy Floyd, `floyda` and `airlock worker`; GitHub's own `noreply@github.com` as committer of the web merges. No personal gmail address and no other address appears as author or committer in any repository.
- **E-mail addresses in content.** Only `noreply@anthropic.com` (trailers), the GitHub no-reply address, `git@github.com`, and test addresses at `example.invalid`. The personal address does not occur anywhere; the only hit for `gmail` or `andyfloyd` is the search list in the plan for this audit.
- **Tokens and keys by name.** `claude-token`, `.config/airlock`, `ANTHROPIC_API_KEY` and `CLAUDE_CODE_OAUTH_TOKEN` occur in `airlock` and `licence-demo` only as names, file paths (`~/.config/airlock/claude-token`, `api-key`, `key`) and environment-variable names. Every value next to them is a test fixture (`tok-12345`, `key-98765`, `tok-fake`) asserted on in `tests/`. `Bearer ` occurs only in the specification's rule for the service's `Authorization` header. `ghp_`, `github_pat_`, `AKIA`, `xox*`, `api03`: no hits except the search list in this audit's plan.
- **Gitleaks hits.** Eight, none real:

| Repository | Commit | File and line | Rule | Verdict |
|---|---|---|---|---|
| `airlock` | `4148cb5` | `engine/tests/test_report.py:176` | generic-api-key | Fixture: a run's meter key in a test event, the 16 hex digits in order, asserted on two lines later. |
| `airlock` | `338d41d` | `engine/tests/test_stages_worker.py:534` | generic-api-key | Fixture: the same synthetic meter key in a test fixture, asserted on. |
| `licence-demo` | `6db3ebc` | `experiments/spec-ambiguous/spec/SPEC.md:468` | jwt | Fixture: the worked-example licence file of the specification, signed with the RFC 8032 test key. |
| `licence-demo` | `4b33b7e` | `docs/plans/2026-12-06-piece5a-holdouts-plan.md:638` | generic-api-key | False positive: `"key": "rfc8032-test1"` is a key id, not a key. |
| `licence-demo` | `4b33b7e` | `docs/plans/2026-12-06-piece5a-holdouts-plan.md:773` | generic-api-key | False positive: the same key id. |
| `licence-spec` | `42276cf` | `SPEC.md:420` | jwt | Fixture: Appendix A's licence file. |
| `licence-issuer` | `67eabf4` | `tests/cli.rs:12` | jwt | Fixture: Appendix A's licence as a test constant. |
| `licence-verifier-thin` | `67b7477` | `tests/test_example.sh:6` | jwt | Fixture: Appendix A's licence in the smoke test. |

- **Names.** No person other than Andy Floyd, and no employer or client, is named in any commit, message or pull request. Other names are tools and products (Anthropic, Claude and its model names, GitHub, OpenShell, Docker, Jira, Restic, Maven, Kubernetes and the like), and `floyda.dev/projects/ellery/`, Andy's own public site. `floyda/ntsb-probable-cause`, named as a model to follow, is public.
- **Hosts and addresses.** URL hosts are public (`files.pythonhosted.org`, `pypi.org`, `github.com`, `claude.ai`, `nodejs.org`, `sh.rustup.rs`, `docs.astral.sh`, `platform.claude.com`, `floyda.dev`), local (`127.0.0.1`, `localhost`) or reserved (`example.invalid`, `example.com`, `packages.example`). IP addresses are loopback, documentation ranges (`192.0.2.1`, `10.0.0.1` as a test input), public resolvers (`1.1.1.1`, `8.8.8.8`) and one public GitHub address (`140.82.112.3`), used as "outside" addresses in sandbox tests. No internal hostname.
- **Accidental files.** No `.env`, key or certificate file, no tracked `.airlock/` or `.superpowers/` folder, no `target/`, `.venv`, `node_modules/`, `.DS_Store`, crash or core file in any history; the one `__pycache__` file is finding 4. The largest blobs are documents and lock files: `licence-demo`'s piece 4 plan (about 508 KB), `uv.lock` (121 KB), `airlock`'s `docs/interfaces.md` (83 KB). The only binary file in any history is the one in finding 4.
- **Pull requests.** `airlock`, `licence-demo` and `licence-spec` have none. `licence-verifier` has 2, `licence-issuer` 1, `licence-verifier-thin` 3; no inline review comments anywhere. The bodies are airlock's ticket text, a verdict table of acceptance-criterion ids (public in `ACS.md`), run times and costs, the owner's feedback rounds and the worker's own summary. None holds a path outside the sandbox, a token, or a test name or scenario-like id that cannot be placed. The one human comment (`licence-verifier` pull request 1) gives a count of hidden scenarios passed, not ids.
- **Issues.** None in any repository (the issues endpoint returned only the pull requests above).
- **Settings.** All six private, no wiki, no Pages, no homepage, no topics. `licence-verifier` and `licence-issuer` have no description; that is a gap to fill, not a leak. No releases, no Actions secrets, variables or environments, no workflow runs (so no logs would become public), no deployments, no webhooks.
- **Branches.** GitHub's branch lists match the mirrors: `main` only, except `licence-verifier-thin`, which also has `ticket/G-001-1`, `ticket/G-001-2`, `ticket/H-001-1` and `ticket/T-001-1` (open pull requests 1 to 3 and one branch without one).
- **Force-pushed commits.** Every commit named in the repositories' recent push events is in the mirror.

Clean in one line each: **`licence-spec`**, **`licence-issuer`**: nothing beyond finding 1 and their fixtures above.

## What was not searched and why

- **The hidden tests' scenario and case ids** were searched for separately by the controller, who alone reads `licence-holdouts`; see finding 8. `factory/feedback/` in `licence-demo` was covered by that search and has no hit.
- **`floyda/licence-holdouts`** and the local folder of that name: off limits to this audit, and staying private.
- **`floyda/airlock-toy`**: not one of the six; see finding 3.
- **The local working clones** and anything not pushed to GitHub: local-only branches, stashes and untracked files were not looked at, because only what is on GitHub will be published. Anything pushed later needs the same checks.
- **Commits GitHub holds but no ref reaches** (for example after a force push or a deleted branch with no pull request): a mirror cannot see them, though GitHub still serves them by hash. The events API shows only the last 90 days and at most 300 events, so this check is partial; every push it listed was in the mirror.
- **GitHub-side content not reachable by the API calls above**: traffic and insights, Dependabot or code-scanning alerts, repository rulesets, and anything in the owner's account rather than the repositories (gists, Codespaces, Projects).
- **The content of `refs/pull/*/merge`** in `licence-verifier-thin` was scanned with `git grep` (step 2), but these refs are test merges GitHub makes and may change; they were scanned as they stood on 8 December 2026.
- **Names of people** were searched by word lists and by reading; a name that is also an ordinary English word could be missed.

## Andy's decisions, 8 December 2026

- **Finding 8 (part of the hidden tests in a plan):** leave. The clean-room page says "no test is public", not "nothing of the hidden tests is public".
- **Finding 1 (session links):** leave.
- **Finding 2 (machine paths):** not to stay. On `main` every such path is now written `<workspace>` or `<scratchpad>` (examples quoted in this report included). The old text is still in the notebook's history; whether to rewrite that history is on the list for going public.
- **Finding 3 (`airlock-toy`):** publish it with the rest, after the same audit.

## Addendum: floyda/airlock-toy

Audited on 8 December 2026 by the same method as the six above: a fresh `git clone --mirror` into `<scratchpad>/audit/airlock-toy.git`, gitleaks over all refs, the step 2 pattern searches over `git log --all -p` and `git grep` on every ref, author and committer e-mails, every path ever committed, the largest blobs, each ref's tree against its own `.gitignore`, and the step 3 GitHub calls (pull requests with bodies, comments and reviews, inline review comments, issues, repository settings, branches, releases, Actions secrets, variables, environments, runs, workflows and permissions, deployments, hooks, push events).

**Summary.** Clean. No secret, no personal detail, no machine path, no accidental file. Nothing needs a history rewrite, a new commit or a rotated credential. No finding needs a new decision: the one session link is covered by the decision on finding 1.

| Repository | Refs scanned | Commits scanned | Findings needing a decision |
|---|---|---|---|
| `airlock-toy` | 12 (`main`, `refs/pull/1/head` to `refs/pull/11/head`) | 13 (no merges) | 0 |

**Findings.**

- **A1. One session link, in a commit and in a pull-request body.** Commit `f838dbe` (the skeleton, the only commit on `main`) has a `Claude-Session` trailer, and the body of pull request 1 (the hand-run spike of piece 3) ends with the same link. None of the 12 worker commits has one. Proposed remedy: *leave*, as decided for finding 1. The pull-request body could be edited on GitHub without touching git, if wanted.
- **A2. The worker code lives only on pull-request refs.** `main` holds only the skeleton (spec, build script, placeholder program, README, `.gitignore`). The 12 worker commits, from 4 to 8 December, are reachable only through `refs/pull/1/head` to `refs/pull/11/head`; their `ticket/*` branches have been deleted. Once the repository is public, every attempt stays readable through its closed pull request. Nothing in them is private: `src/convert.py`, `build.sh` and small shell tests. Proposed remedy: *leave*. Pull-request refs cannot be removed by the owner.

**Checked and found clean.**

- **Gitleaks:** no leaks in 13 commits.
- **Commit identities:** 12 commits as `airlock worker` and 1 as Andy Floyd, all `2824846+floyda@users.noreply.github.com` as author and committer. The only other address in content is `noreply@anthropic.com` in `Co-Authored-By` trailers (Claude Sonnet 5.5 on the worker commits).
- **Patterns:** no hits for `/Users/`, `/private/tmp`, `floyda@`, `gmail`, `andyfloyd`, `claude-token`, `sk-ant`, `ghp_`, `github_pat_`, `Bearer `, `ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`, `.config/airlock`, `BEGIN `, `oat01`, `api03`, `password`, `seed` or `secret`, in history or on any ref. No IP address. The only URL host is `claude.ai` (finding A1).
- **Names:** no person but Andy Floyd and no employer is named. The capitalised words are ordinary English, tool names and Claude's model names.
- **Files:** eight paths in all history: `.gitignore`, `README.md`, `build.sh`, `spec/SPEC.md`, `src/convert.py`, `tests/rates_ok.sh`, `tests/run.sh` and `tests/smoke.sh`. No binary file. The largest blob is `spec/SPEC.md` at 4 KB. No ref tracks a file its own `.gitignore` (`out/`, `__pycache__/`) excludes.
- **Pull requests:** 11, all closed, none merged, none a draft, and no inline review comments. Every body was read. Pull request 1 is the piece 3 hand-run spike; 2 to 11 were opened by airlock runs (T-001-1 to T-001-5 over 5 to 8 December). The bodies hold the ticket text, a verdict table of AC-01 to AC-06 (public in `spec/SPEC.md`), run times and costs, and the worker's own summary. There is no path outside the sandbox, no token, and no test name or id that cannot be placed. The comments are Andy's three closing notes (on 1, 10 and 11).
- **Stale branches and open pull requests from test runs:** none. GitHub lists only `main`. The pull requests that earlier documents describe as left open (4 to 8) are closed.
- **Issues:** none; the issues endpoint returned only the 11 pull requests.
- **Settings:** private, described as "Toy project that airlock builds (spike)". No wiki, Pages, homepage or topics. Actions is disabled, with no workflows and no runs. No releases, Actions secrets, variables, environments, deployments or webhooks.
- **Push events:** every commit named in the recent push events is in the mirror.

**Not checked.** The same gaps as for the six (see "What was not searched and why"): commits GitHub holds but no ref reaches (the events check is partial); traffic, alerts and rulesets; and anything only in a local clone. `airlock-toy` has no hidden tests, so there was no id search to make.

## Correction to finding 8, 8 December 2026 (found by the final reader)

Finding 8 said that no scenario, input or expected output is in the plan. That was measured by matching lines of the hidden tests' files word for word, and the measure missed something. The same plan (`docs/plans/2026-12-06-piece5a-holdouts-plan.md`, Tasks 10 and 11) holds the brief given to the writer of the cases: a table that says, criterion by criterion, which kinds of case each must have, down to particular values, and one worked example case with its inputs. No scenario file and no expected result is in it, but a reader learns what the tests try.

This is more than "part of the method". The decision to leave it was made on the earlier, narrower description, so it is put to Andy again. The tool's pages now claim only that the scenario files and their expected results are private, and name this plan.

## After the audit, 9 December 2026

Andy chose to rewrite this repository's history before publication. Tasks 10 and 11 of the plan for the hidden tests, and this machine's paths, were removed from every commit. Commit hashes quoted in this report, and line numbers in that plan after line 4266, are from before the rewrite and no longer resolve. Findings 8 (as corrected) and the one on machine paths are closed by it.
