"""Score the real checks. Reads files only.

    python3 score.py replay <trial folder>   every agreed answer against the key
    python3 score.py gaps <trial folder>     which of the six missing rules showed"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def latest(answers: Path, chunk: str) -> dict:
    folder = answers / chunk
    return json.loads((folder / (folder / "latest").read_text().strip() / "agreed.json").read_text())


def replay(trial: Path) -> bool:
    wrong, compared, read, stale, reports = [], 0, 0, [], []
    for folder in sorted((trial / "key").glob("chunk-*")):
        chunk = folder.name
        key, made = latest(trial / "key", chunk), latest(trial / "holdouts" / "answers", chunk)
        if made["spec_hash"] != key["spec_hash"]:
            stale.append(chunk)     # still draft 24's answers: this chunk was not agreed in the replay
            reports += [str(each.relative_to(trial)) for each in
                        (trial / "holdouts" / "answers" / chunk).glob("*/disagreements-*.json")
                        if not (trial / "key" / chunk / each.parent.name / each.name).exists()]
            continue
        read += len(key["answers"]) - (made.get("carried") or {}).get("cases", 0)
        for case in sorted(set(key["answers"]) | set(made["answers"])):
            compared += 1
            if key["answers"].get(case) != made["answers"].get(case):
                wrong.append(f"{chunk}/{case}")
    print(f"{compared} agreed answers compared with the key, {read} of them read afresh; {len(wrong)} differ")
    for each in wrong:
        print("  differs:", each)
    print("chunks not agreed:", ", ".join(stale) or "none")
    for each in reports:
        print("  report:", each)
    return not wrong and compared > 0 and not stale


def gaps(trial: Path) -> bool:
    split, agreed = {}, {}
    said = json.loads((HERE / "gaps.json").read_text())
    for chunk in said["chunks"]:
        for path in (trial / "gap-answers" / chunk).glob("*/*.json"):
            record = json.loads(path.read_text())
            for each in record.get("disagreed", []):
                split[each["case"].removesuffix(".json")] = each["readers"]
            agreed.update({case.removesuffix(".json"): value for case, value in record.get("answers", {}).items()})
    if not split and not agreed:
        print("no answers yet")
        return False
    known = {case for each in said["gaps"] for case in each["decides"] + each["views"]}
    good = True
    for each in said["gaps"]:
        own = each["only_this"]
        shown = [case for case in own if case in split]
        undecided = [case for case in shown if any("undecided" in reader for reader in split[case])]
        good = good and bool(shown)
        print(f"gap {each['gap']} ({each['rule']}): {'SHOWN' if shown else 'MISSED'}; {len(shown)} of its {len(own)} "
              f"own cases did not agree, {len(undecided)} of them called undecided")
    print("cases that did not agree and that no gap decides:", ", ".join(sorted(set(split) - known)) or "none")
    return good


if __name__ == "__main__":
    passed = {"replay": replay, "gaps": gaps}[sys.argv[1]](Path(sys.argv[2]).expanduser().resolve())
    print("PASS" if passed else "NOT PASSED")
    raise SystemExit(0 if passed else 1)
