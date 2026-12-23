"""Build the trial folder for the real checks of the faster agreement. It copies; it changes nothing it copies from,
starts nothing and spends nothing.

    python3 make_trial.py <lights-out-spec clone> <lights-out-holdouts clone> <new trial folder>

The trial folder then holds three lane files, each with a ledger of its own (.airlock beside it):
  replay/lanes.yaml   the edit from draft 24 to draft 25, as the real lane met it
  gaps/lanes.yaml     280 cases on the specification with six rules taken out
  limit/lanes.yaml    one chunk with a $1 limit
and key/, the answers agreed on draft 25, which no lane names."""
import json
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OLD_SPEC, NEW_SPEC = "871736e", "8dd8c7a"                 # drafts 24 and 25
OLD_ANSWERS, KEY = "3729aa11", "456085f3"                 # the hidden tests with draft 24's answers, and draft 25's
CHUNKS = [f"chunk-{number}" for number in range(11, 37)]

LANE = """version: 1
lanes:
  {name}:
    agree:
      spec:    ../{spec}
      cases:   ../{cases}
      answers: ../{answers}
      format:  ../holdouts/cases/answer.schema.json
      readers: [{{model: claude-sonnet-5-5}}, {{model: claude-opus-5-5}}]
{more}    credential: {{kind: subscription, file: ~/.config/airlock/claude-token}}
    budgets:    {{ticket_usd: {ticket}, stage_minutes: 45, cap: meter, hard_usd: {hard}}}
"""
REPLAY = """      scenarios:
        template: ../holdouts/cases/scenarios.yaml
        holdouts: ../holdouts/holdouts
      explain:   {model: claude-sonnet-5-5, usd: 0.50}
      recheck:   {model: claude-sonnet-5-5, usd: 0.30}
"""


def git(*args: str, cwd: Path | None = None) -> str:
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout


def clone(source: Path, dest: Path, commit: str) -> None:
    """A clone with no remote, so that nothing in it can be pushed anywhere."""
    git("clone", "-q", "--no-hardlinks", "--no-checkout", str(source), str(dest))
    git("checkout", "-q", "--detach", commit, cwd=dest)
    git("remote", "remove", "origin", cwd=dest)


def lane(folder: Path, **said: object) -> None:
    folder.mkdir()
    (folder / "lanes.yaml").write_text(LANE.format(**{"more": "", **said}))


def main(spec: Path, holdouts: Path, trial: Path) -> None:
    trial.mkdir(parents=True)
    clone(spec, trial / "spec", NEW_SPEC)
    git("cat-file", "-e", OLD_SPEC + "^{commit}", cwd=trial / "spec")
    clone(holdouts, trial / "holdouts", KEY)
    shutil.copytree(trial / "holdouts" / "answers", trial / "key")
    # The cases are the same in both commits; the answers go back to draft 24's.
    shutil.rmtree(trial / "holdouts" / "answers")
    git("checkout", "-q", OLD_ANSWERS, "--", "answers", cwd=trial / "holdouts")
    for chunk in CHUNKS:
        folder = trial / "holdouts" / "answers" / chunk
        said = json.loads((folder / (folder / "latest").read_text().strip() / "agreed.json").read_text())
        assert said["spec_commit"].startswith(OLD_SPEC), chunk
    lane(trial / "replay", name="replay", spec="spec", cases="holdouts/cases", answers="holdouts/answers",
         more=REPLAY, ticket="8.00", hard="12.00")

    subprocess.run([sys.executable, str(HERE / "plant_gaps.py"), str(trial / "spec"), str(trial / "gapped")], check=True)
    git("init", "-q", cwd=trial / "gapped")
    git("add", ".", cwd=trial / "gapped")
    git("-c", "user.name=trial", "-c", "user.email=trial@localhost", "commit", "-qm", "The specification",
        cwd=trial / "gapped")
    for name, chunks in (("gap-cases", json.loads((HERE / "gaps.json").read_text())["chunks"]), ("limit-cases", ["chunk-21"])):
        for chunk in chunks:
            shutil.copytree(trial / "holdouts" / "cases" / chunk, trial / name / chunk)
    for name in ("gap-answers", "limit-answers"):
        (trial / name).mkdir()
    lane(trial / "gaps", name="gaps", spec="gapped", cases="gap-cases", answers="gap-answers", ticket="5.00", hard="7.50")
    lane(trial / "limit", name="limit", spec="spec", cases="limit-cases", answers="limit-answers", ticket="1.00",
         hard="1.50")
    print(f"made {trial}; nothing in it has a remote")


if __name__ == "__main__":
    main(*(Path(each).expanduser().resolve() for each in sys.argv[1:4]))
