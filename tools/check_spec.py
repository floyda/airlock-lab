#!/usr/bin/env python3
"""Consistency checks for the licence-spec repo. Standard library only.

Usage: check_spec.py <path to licence-spec>
Exit 0 if all three files exist and every check passes, 1 otherwise.
"""
import re
import sys
from pathlib import Path

FILES = ("SPEC.md", "ACS.md", "api/openapi.yaml")

AC_HEADING = re.compile(r"^## (AC-\d{2}): \S", re.M)
AC_REF = re.compile(r"\bAC-\d{2}\b")

VERIFIER_CODES = {
    "TOO_LARGE", "MALFORMED", "BAD_ALG", "UNKNOWN_KEY", "BAD_SIGNATURE",
    "UNSUPPORTED_VERSION", "WRONG_DEVICE", "NO_CLOCK", "CLOCK_ROLLBACK",
    "BAD_ENTITLEMENT_WINDOW", "NOT_YET_VALID", "EXPIRED",
}
ISSUER_CODES = {
    "MALFORMED_REQUEST", "BAD_VALUE", "BAD_WINDOW", "WINDOW_TOO_LONG",
    "TOO_MANY_ENTITLEMENTS",
    "DUPLICATE_ENTITLEMENT", "ENTITLEMENT_OUTSIDE_LICENCE", "SIGNER_FAILED",
}
SERVICE_CODES = ISSUER_CODES | {"UNAUTHORIZED"}

# Words that would tell a worker about the hidden tests or the host side.
BANNED = re.compile(
    r"holdout|mutant|broken build|licence-demo|scenario|\bjudge", re.I
)


def check(texts: dict[str, str]) -> list[str]:
    """Run every check whose files are present in texts."""
    errors: list[str] = []
    spec = texts.get("SPEC.md")
    acs = texts.get("ACS.md")
    api = texts.get("api/openapi.yaml")

    ids: list[str] = []
    if acs is not None:
        ids = AC_HEADING.findall(acs)
        expected = [f"AC-{i:02d}" for i in range(1, len(ids) + 1)]
        if ids != expected:
            errors.append(f"ACS.md: criteria must run AC-01, AC-02, ... in order; found {ids}")
        if not 15 <= len(ids) <= 25:
            errors.append(f"ACS.md: {len(ids)} criteria; need 15 to 25")
        for ref in sorted(set(AC_REF.findall(acs)) - set(ids)):
            errors.append(f"ACS.md: refers to {ref}, which it does not define")

    if spec is not None:
        if acs is not None:
            for ref in sorted(set(AC_REF.findall(spec)) - set(ids)):
                errors.append(f"SPEC.md: refers to {ref}, which ACS.md does not define")
        for code in sorted(VERIFIER_CODES | SERVICE_CODES):
            if f"`{code}`" not in spec:
                errors.append(f"SPEC.md: reason code `{code}` is not defined")

    if api is not None:
        for code in sorted(SERVICE_CODES):
            if code not in api:
                errors.append(f"api/openapi.yaml: error code {code} is missing")

    for name, text in texts.items():
        match = BANNED.search(text)
        if match:
            errors.append(f"{name}: mentions '{match.group(0)}'; workers must not see this")
    return errors


def main() -> int:
    if len(sys.argv) != 2:
        print("usage: check_spec.py <path to licence-spec>")
        return 2
    root = Path(sys.argv[1])
    texts: dict[str, str] = {}
    errors: list[str] = []
    for name in FILES:
        path = root / name
        if path.exists():
            texts[name] = path.read_text(encoding="utf-8")
        else:
            errors.append(f"missing: {name}")
    errors += check(texts)
    for line in errors:
        print(line)
    if not errors:
        print("check_spec: all checks passed")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
