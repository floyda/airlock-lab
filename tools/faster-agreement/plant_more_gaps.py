"""Make a second gapped copy of the specification, for the second check of the skill that reviews a specification:
out/ gets draft 25's files with six other rules taken out. None is one of the six in plant_gaps.py, and each is a
different kind of gap: 1 a value, 2 a choice of one among several, 3 an "otherwise", 4 how a result is worked out from a
draw, 5 the order of two steps, 6 a state that other rules rely on.

    python3 plant_more_gaps.py <draft 25's specification folder> <new folder>"""
import shutil
import sys
from pathlib import Path

S, C, A = "SPEC.md", "SCREEN.md", "ACS.md"
EDITS = {
    1: [(S, "| `REST_LIFT` | 3 |\n", "")],
    2: [(S, "Otherwise deal a `train` card whose `staff` is the one in the list with the lowest `level`, the first of them when "
            "several have it. No draw is made.", "Otherwise deal a `train` card whose `staff` is one in the list. No draw is made."),
        (S, "It names one person, the one with the lowest level, and is removed", "It names one person, and is removed"),
        (A, "naming the person with the lowest level, the first in `staff` of several, among those below",
            "naming a person among those below")],
    3: [(S, "if `behind` is above 0, it worked; take `CATCH_UP` from `behind`, stopping at 0. If `behind` is 0, there was "
            "nothing to catch up with, and it did not work. No draw is made;",
            "take `CATCH_UP` from `behind`, stopping at 0. No draw is made;"),
        (A, "a `catch_up` worked when `behind` was above 0; a `wish` takes one draw", "a `wish` takes one draw")],
    4: [(S, "deal a `factory` card whose `piece` is the one at the position (draw mod the length of the list), counting from 0.",
            "deal a `factory` card whose `piece` is one from the list.")],
    5: [(S, "take `away` div `AWAY_LEAVE` from `away` (they are gone for good); then take `BREACH_COST` plus "
            "`BREACH_USER_COST` × (`users` plus `away`) from `cash`, with `away` as it now is.",
            "`away` loses `away` div `AWAY_LEAVE` (they are gone for good), and `cash` loses `BREACH_COST` plus "
            "`BREACH_USER_COST` × (`users` plus `away`).")],
    6: [(S, " (somebody has been hired, or a founder has worked alone for `SOLO_HOURS` hours)", ""),
        (S, " (part 7 says when: two people on the staff, or a piece built, or `H` at least `SOLO_HOURS`)", " (part 7)"),
        (S, " The company has begun its factory when at least one of these holds: `staff` holds two people or more (an agent "
            "is not a person; the founder is); or `factory` is not empty; or `H` is at least `SOLO_HOURS`.", ""),
        (S, ", so in most games on the day of the first hire: no piece of factory has to be built first.", "."),
        (A, " (two people on the staff, or a piece built, or `SOLO_HOURS` hours played)", "")],
}


def main(source: Path, out: Path) -> None:
    shutil.copytree(source, out, ignore=shutil.ignore_patterns(".git"))
    text = {name: (out / name).read_text() for name in (S, C, A)}
    for gap, edits in EDITS.items():
        for name, old, new in edits:
            assert text[name].count(old) == 1, (gap, name, old, text[name].count(old))
            text[name] = text[name].replace(old, new)
    for name, said in text.items():
        (out / name).write_text(said)
    print(f"six rules out, {sum(map(len, EDITS.values()))} edits")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
