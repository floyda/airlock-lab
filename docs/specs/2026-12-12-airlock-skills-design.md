# airlock: skills for the owner, shipped with airlock and installed by a command

Proposed on 12 December 2026, beside the explainer note (`2026-12-12-airlock-agreement-explainer-design.md`). **Questions answered by Andy on 12 December 2026; approved when merged.**

## Why

Some steps in airlock are the owner's, done with Claude beside them: fixing a specification after an agreement run is handed back is the first. A Claude Code skill makes that step the same every time. It should live with airlock, change with airlock's formats, and be installed by airlock, because there will be more than one.

## Where skills live

In the engine package, `engine/src/airlock_engine/skills/<name>/SKILL.md`, shipped as package data. They are generic: `check_generic` reads them as it reads the rest of airlock. The repository's own `.claude/` is left alone, as it is for an agent working on airlock, not for someone using it.

The first skill is `fix-agreement-spec`: it reads a handed-back run's report and explanation, the specification and the cases, sets out each reading side by side, asks the owner to choose, then drafts the smallest spec change, checks it against the cases and writes the feedback file. It never chooses the meaning and never runs `airlock feedback` itself.

## The command

```
airlock skills list                  # each skill shipped, and whether it is installed and current
airlock skills install [NAME ...]    # all of them when none is named
```

- **Where it installs:** `~/.claude/skills/airlock-<name>/` by default, so it is there in every Claude Code session on the host. `--project DIR` installs into `DIR/.claude/skills/` instead.
- **Never into a worker's view.** `--project` refuses a folder inside a checkout of any repository a lane names, a spec folder, a tickets folder or a hidden-tests folder. A skill in the product's repository would reach the build worker's sandbox, which would widen what crosses.
- **The `airlock-` prefix** keeps airlock's skills apart from the owner's own.
- **Updating:** `install` writes a skill that is missing or that airlock installed and nobody has changed since (it keeps a hash beside the skill). A skill changed by hand is left alone and named; `--force` writes over it.
- **Nothing runs.** Installing copies text files. airlock never starts Claude Code.
- `airlock check` says, as a note and not a failure, when an installed skill is older than the one shipped.

## Out of scope

- Skills for a build worker or a reader. What a worker is told stays in `crossing.py`.
- Installing into claude.ai account skills.
- A skill that runs `airlock run` or `airlock feedback`.

## Testing

Unit tests, written first, with test names as sentences:

- `skills list` names each shipped skill and whether it is installed and current;
- `skills install` writes every skill into `~/.claude/skills/airlock-<name>/` when none is named;
- a skill changed by hand is left as it is and named, and `--force` writes over it;
- `--project` refuses a checkout of a lane's repository, a spec folder, a tickets folder and a hidden-tests folder;
- every shipped skill passes `check_generic`;
- `airlock check` notes an installed skill older than the one shipped.

## Decided

Andy answered on 12 December 2026:

1. **Default place:** the user folder, `~/.claude/skills`. The one other place is `--project DIR`, for example the folder that holds the lane file, where the skills appear only when Claude Code is opened there.
2. **Build order:** built with the explainer, in one PR.
