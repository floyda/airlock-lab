# Piece 1: Licence Spec Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the `licence-spec` repo with `SPEC.md`, `ACS.md` and `api/openapi.yaml`, complete enough that two people could build the format without talking to each other.

**Architecture:** Three documents in a new git repo at `licence-spec/` inside the planning folder, plus a check script kept in the planning repo. Every worker reads this repo, so it describes the product only and never the held-out tests. A team review at the end acts as the "two people" test.

**Tech Stack:** Markdown, OpenAPI 3.1, Python 3 (standard library only) for the check script, `uv` for one throwaway example script, OpenSSL 4 for an independent signature check, `npx @redocly/cli` to lint the API file.

**Spec:** `docs/specs/2026-12-03-piece1-licence-spec-design.md` (approved). Read it in full before Task 1. The overview is `docs/ROADMAP.md`.

## Running this plan

- **Where:** a Claude Code CLI session started in `~/Workspace/demo-license-provisioning`. The planning repo is that folder. `licence-spec/` is a separate git repo inside it, which the planning repo ignores.
- **Who:** the lead session does Tasks 1 to 6 itself. Only Task 7 uses an agent team. With agent teams switched on, every helper agent becomes a teammate, so do not start helpers for the other tasks.
- **If usage runs out:** every task ends with a commit, and the plan's checkboxes are ticked as you go. To resume, read this plan, run `git -C licence-spec log --oneline`, and continue at the first unticked step.
- **Andy approves:** creating anything on GitHub (Task 8), and which review findings to accept (Task 7).

## Global Constraints

- UK spelling for the noun: **licence**, `licence-*`. The verb and adjective "license", "licensed" are also UK-correct; leave them.
- Clean room: no company names, specs, keys or product names anywhere.
- Worker-visible: nothing in `licence-spec` may mention holdouts, scenarios, broken builds or mutants, test families, judges, the planning repo or `licence-holdouts`. The check script enforces this.
- Every value below is copied exactly from the design doc: 64 KiB file limit, 1 to 64 characters from `A-Z a-z 0-9 . _ -`, 0 to 64 entitlements, times from 0 to 2^53 − 1, `typ` `licence+jws`, format version `1`.
- Standards cited by number: RFC 7515 (JWS), RFC 7517 (JWK), RFC 8037 (Ed25519 in JOSE), RFC 8032 (Ed25519), RFC 8785 (JSON canonicalisation), RFC 9864 (fully specified algorithms).
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

Inputs the design implies but does not settle, where two implementations would most likely disagree. Each is pinned as an explicit rule in Task 3 and as AC-23 in Task 5.

1. **Loose base64url.** Padding `=`, `+` or `/`, or non-zero unused bits are accepted by one side and rejected by the other. Expected: all three parts are decoded strictly, and anything else is `MALFORMED`.
2. **Duplicate JSON keys.** Two `dev` fields: Python's `json` keeps the last one, other parsers keep the first. Expected: duplicate keys in the header or payload are `MALFORMED`.
3. **Times that aren't plain integers.** `1767225600.0` or `1.7672256e9`. Expected: times must be JSON integers with no fraction or exponent; anything else is `MALFORMED` in a file and `MALFORMED_REQUEST` in a request.
4. **Bytes around the token.** A trailing newline added by an editor, a byte-order mark, surrounding whitespace. Expected: the file is exactly the compact JWS; any other byte is `MALFORMED`.
5. **Entitlement order and output order.** Unsorted `ent` in a file; `active` reported in a different order by each side. Expected: `ent` must be strictly ascending by name (byte order), else `MALFORMED`; `active` is always sorted the same way.

---

### Task 1: Repo skeleton and check script

The check script lives in the **planning repo**, not in `licence-spec`. Workers can read all of `licence-spec`, and the script names the words that must never appear there.

**Files:**
- Create: `licence-spec/README.md`, `licence-spec/.gitignore`
- Create: `tools/check_spec.py` (planning repo)
- Modify: `.gitignore` (planning repo): track `tools/`

**Interfaces:**
- Produces: `python3 ../tools/check_spec.py .`, run from `licence-spec/`. It checks whichever of the three files exist, reports each missing one, and exits 0 only when all three exist and every check passes. Later tasks run it after each document.

- [ ] **Step 1: Create the repo**

```bash
cd ~/Workspace/demo-license-provisioning
mkdir -p licence-spec/api tools
cd licence-spec && git init -b main
printf '.DS_Store\n' > .gitignore
```

- [ ] **Step 2: Write `licence-spec/README.md`**

```markdown
# licence-spec

The specification for signed device licences.

- `SPEC.md`: the licence file format, the rules, and the command-line test entry points.
- `ACS.md`: the acceptance criteria. Each one stands alone.
- `api/openapi.yaml`: the HTTP API of the issuing service.

Where the files disagree, `SPEC.md` wins.
```

- [ ] **Step 3: Write `tools/check_spec.py` in the planning repo**

```python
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
    "MALFORMED_REQUEST", "BAD_VALUE", "BAD_WINDOW", "TOO_MANY_ENTITLEMENTS",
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
```

- [ ] **Step 4: Track `tools/` in the planning repo**

In the planning repo's `.gitignore`, add the line `!/tools/` after `!/docs/`.

- [ ] **Step 5: Run it and see it fail**

Run (from `licence-spec/`): `python3 ../tools/check_spec.py .`
Expected: exit 1, printing `missing: SPEC.md`, `missing: ACS.md` and `missing: api/openapi.yaml`, and nothing else.

- [ ] **Step 6: Commit both repos**

```bash
git add .gitignore README.md && git commit -m "Add licence-spec skeleton

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
cd .. && git add .gitignore tools/check_spec.py && git commit -m "Add licence-spec consistency check

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && cd licence-spec
```

---

### Task 2: Settle the two open library questions

The design leaves two points to confirm. Settle them before writing `SPEC.md`, because the answers go into it.

**Files:**
- Modify: `docs/specs/2026-12-03-piece1-licence-spec-design.md` (planning repo): add a `## Resolved while planning` section at the end.

**Interfaces:**
- Produces: the header `alg` value (`EdDSA` or `Ed25519`), and one named RFC 8785 library per language. Task 3 uses them.

- [ ] **Step 1: Decide the `alg` value**

Check what these libraries accept as the JWS `alg` for Ed25519, using their current docs or source:
- Python: `joserfc`, `jwcrypto`.
- Rust: `josekit`, `jsonwebtoken`.

Rule: if both a Python and a Rust library accept `Ed25519` (the RFC 9864 name), use `Ed25519`. Otherwise use `EdDSA`. Neither side is required to use a JOSE library: the verifier can split, decode and check the signature with `cryptography` directly. The value still has to be one fixed string.

- [ ] **Step 2: Confirm the canonical JSON libraries**

Candidates: Python `rfc8785` (PyPI); Rust `serde_json_canonicalizer` or `serde_jcs` (crates.io). For each, confirm from its docs or tests that:
- it implements RFC 8785;
- it is maintained (a release within the last two years);
- it serialises integers up to 2^53 − 1 exactly, with no exponent. For example, 9007199254740991 must stay as written.

Pick one per language.

- [ ] **Step 3: Record the answers**

Append to the design doc:

```markdown
## Resolved while planning

- **`alg` value:** `<EdDSA or Ed25519>`, because <one sentence: which libraries accept it>.
- **Canonical JSON:** Python `<library>`, Rust `<crate>`. Both checked for integers up to 2^53 − 1.
```

Fill in the angle brackets from Steps 1 and 2. Then commit in the planning repo:

```bash
cd ~/Workspace/demo-license-provisioning
git add docs/specs/2026-12-03-piece1-licence-spec-design.md
git commit -m "Piece 1: settle alg value and canonical JSON libraries

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Write `SPEC.md`

**Files:**
- Create: `licence-spec/SPEC.md`

**Interfaces:**
- Consumes: the `alg` value and library names from Task 2.
- Produces: the reason-code names (exactly the sets in `check_spec.py`), the command-line contracts, and the environment variables. Tasks 5 and 6 use these names.

Write it in plain, short sentences. Use tables for rules. Use these sections, in this order. Sections 1 to 6 come straight from the design doc. The **bold rules** are new: they settle points the design left open, and they are listed for Andy at the end of this task.

- [ ] **Step 1: Sections 1 to 3: purpose, terms, file format**

1. **Purpose.** One paragraph: a service issues licences bound to one device, with a validity window and entitlements; a device verifies them offline.
2. **Terms.** Licence, entitlement, window, device ID, key ID, signer, trusted key set, last time seen, reason code.
3. **File format.** The header, payload, field table and signature from the design doc, with the Task 2 `alg` value. Add:
   - **The file is exactly the compact JWS: ASCII, no byte-order mark, no whitespace, no trailing newline.**
   - **base64url per RFC 7515: no padding, only `A-Z a-z 0-9 - _`, unused trailing bits zero. The signature decodes to exactly 64 bytes.**
   - **The header has exactly the keys `alg`, `kid`, `typ`, and nothing else.**
   - **`kid` uses the same 1 to 64 character rule as device IDs.**
   - **No duplicate keys anywhere in the header or payload.**
   - **Times are JSON integers: no fraction, no exponent, no leading zeros, no sign.**
   - **An entitlement has both `nbf` and `exp`, or neither.**
   - **`ent` is sorted strictly ascending by name in byte order.**
   - **`lid` = base64url (no padding) of SHA-256 over the RFC 8785 bytes of the validated request with `ent` sorted by name. Two requests that differ only in entitlement order get the same licence.**
   - **The issuer writes the payload with RFC 8785 using the named library.**

- [ ] **Step 2: Sections 4 to 6: value rules, signer, verification order**

4. **Value rules.** The design's table, including the entitlement-window rule (equal edges allowed).
5. **Signing authority.** The design's two operations, plus:
   - **`<cmd> key-id` prints the key ID and a newline; `<cmd> sign` reads all of stdin and prints the base64url signature and a newline.**
   - **Exit status other than 0, output that is not one line, or a signature that is not 64 bytes is `SIGNER_FAILED`.**
   - **The issuer calls `key-id` once per licence, before building the header.**
6. **Verification order.** The design's 13 checks and codes, unchanged, plus:
   - **Check 2 covers: strict base64url for all three parts; header is a JSON object with exactly the three keys and no duplicates; signature is 64 bytes.**
   - **Check 6 covers: payload is a JSON object with no duplicate keys, every field present with the right type, no unknown fields, times that are plain integers, values inside the rules, `ent` sorted and unique, each entitlement having both or neither of `nbf`/`exp`.**
   - The rule that an entitlement outside its own window is not a rejection.
   - The rule that the last time seen moves only after every check passes.
   - **A licence whose `exp` is after the last time seen is unaffected by an older `nbf`; only the clock is compared to the last time seen.**

- [ ] **Step 3: Section 7: reason codes**

Two tables, every code in backticks so the check script finds it.

Verifier codes, one line each with when it applies: `TOO_LARGE`, `MALFORMED`, `BAD_ALG`, `UNKNOWN_KEY`, `BAD_SIGNATURE`, `UNSUPPORTED_VERSION`, `WRONG_DEVICE`, `NO_CLOCK`, `CLOCK_ROLLBACK`, `BAD_ENTITLEMENT_WINDOW`, `NOT_YET_VALID`, `EXPIRED`.

**Issuer codes, checked in this order, with the first failure deciding:**

| # | Check | Code |
|---|---|---|
| 1 | Body is a JSON object of at most 64 KiB with exactly `dev`, `nbf`, `exp`, `ent` of the right types, no duplicate keys, times as plain integers | `MALFORMED_REQUEST` |
| 2 | Every string and time inside the value rules | `BAD_VALUE` |
| 3 | `exp` after `nbf` for the licence and for each entitlement that has a window; each entitlement has both or neither | `BAD_WINDOW` |
| 4 | At most 64 entitlements | `TOO_MANY_ENTITLEMENTS` |
| 5 | Entitlement names unique | `DUPLICATE_ENTITLEMENT` |
| 6 | Each entitlement window inside the licence window | `ENTITLEMENT_OUTSIDE_LICENCE` |
| 7 | Signer command succeeded | `SIGNER_FAILED` |

The request's `ent` may be in any order; the issuer sorts it.

Service only: `UNAUTHORIZED` for a missing or wrong bearer token.

- [ ] **Step 4: Section 8: test entry points**

The three contracts from the design doc, plus:

- **`licence-issue`:** on refusal prints `{"code": "<issuer code>", "message": "<text>"}` and exits 1.
- **`licence-verify`:**
  - The output is always one JSON object `{"valid": bool, "reason": code or null, "lid": string or null, "active": [names]}`.
  - `active` is sorted by name and is empty on rejection.
  - `lid` is set only when valid.
  - `--keys` is a JWK Set; each key has `kty` `OKP`, `crv` `Ed25519`, `x` and `kid`. A duplicate `kid` or any other key type is a usage error (exit 2).
  - `state.json` is `{"last_seen": <integer>}`. If missing, it is treated as no last time seen. If unreadable or not in this shape, it is a usage error (exit 2).
  - On a valid result with a clock, `last_seen` is set to the larger of its old value and `--now`.
  - Note for device builders: deleting the state file removes rollback protection, so the device must protect it. Out of scope here.
- **`licence-signd`:** configured by environment variables:
  - `LICENCE_SIGND_TOKEN` (required) is the bearer token.
  - `LICENCE_SIGND_SIGNER_CMD` (required) is the signer command.
  - `LICENCE_SIGND_PORT` (default `8080`).

  Status codes:

  | Status | When |
  |---|---|
  | 200 | Licence issued; the body is the licence with content type `application/jose`. The same request gets 200 every time. |
  | 400 | Issuer codes 1 to 6 |
  | 401 | `UNAUTHORIZED` |
  | 502 | `SIGNER_FAILED` |

  `GET /healthz` returns 200 `ok` with no auth. The Docker image listens on `LICENCE_SIGND_PORT`.

- [ ] **Step 5: Sections 9 and 10: libraries, versioning**

9. **Libraries.** The design's list, with the Task 2 library names. Hand-written cryptography is not allowed.
10. **Versioning.** Only `v` 1 exists. A later version adds a new `v` value; verifiers keep accepting every earlier version. The `kid` lets keys rotate without a format change.

Leave a heading `## Appendix A: Worked example` with no body; Task 4 fills it.

- [ ] **Step 6: Run the check script**

Run (from `licence-spec/`): `python3 ../tools/check_spec.py .`
Expected: exit 1 with exactly two lines, `missing: ACS.md` and `missing: api/openapi.yaml`. Any `SPEC.md:` line is a failure to fix now.

- [ ] **Step 7: Commit**

```bash
git add SPEC.md
git commit -m "Add SPEC.md: format, rules, reason codes, entry points

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 8: Tell Andy about the new rules**

List the **bold** rules from Steps 1 to 5 in one short message, as decisions taken while writing. They are defaults and he may overturn any of them.

---

### Task 4: Worked example, checked independently

One complete example in `SPEC.md`, signed with the public test key from RFC 8032 section 7.1, test 1. That key's secret is published, so it is safe to print. The generating script is throwaway and is **not** committed to any repo.

**Files:**
- Modify: `licence-spec/SPEC.md` (Appendix A)
- Create (scratch, not committed): `$SCRATCH/example/make_example.py`, where `$SCRATCH` is the session's scratchpad directory.

**Interfaces:**
- Consumes: the format rules and `alg` value from Task 3.

- [ ] **Step 1: Write the example script**

```python
# make_example.py: throwaway. Prints a worked licence example for SPEC.md.
import base64
import hashlib
import json
import sys

import rfc8785
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

ALG = sys.argv[1]  # the Task 2 value: EdDSA or Ed25519
SECRET = bytes.fromhex(
    "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60"
)  # RFC 8032, section 7.1, test 1
KID = "rfc8032-test1"


def b64u(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


request = {
    "dev": "device-0001",
    "nbf": 1767225600,  # 2026-01-01T00:00:00Z
    "exp": 1769904000,  # 2026-02-01T00:00:00Z
    "ent": [
        {"name": "export-pdf"},
        {"name": "beta-sync", "nbf": 1767225600, "exp": 1767830400},
    ],
}
normalised = dict(request, ent=sorted(request["ent"], key=lambda e: e["name"].encode()))
lid = b64u(hashlib.sha256(rfc8785.dumps(normalised)).digest())
payload = {
    "v": 1,
    "lid": lid,
    "dev": normalised["dev"],
    "nbf": normalised["nbf"],
    "exp": normalised["exp"],
    "ent": normalised["ent"],
}
header = {"alg": ALG, "kid": KID, "typ": "licence+jws"}
signing_input = (b64u(rfc8785.dumps(header)) + "." + b64u(rfc8785.dumps(payload))).encode("ascii")
signature = Ed25519PrivateKey.from_private_bytes(SECRET).sign(signing_input)

print("request (canonical):", rfc8785.dumps(request).decode())
print("lid:", lid)
print("header (canonical):", rfc8785.dumps(header).decode())
print("payload (canonical):", rfc8785.dumps(payload).decode())
print("signing input:", signing_input.decode())
print("licence file:", signing_input.decode() + "." + b64u(signature))
open("signing_input.bin", "wb").write(signing_input)
open("signature.bin", "wb").write(signature)
```

The request deliberately lists `ent` unsorted, so the example shows the sorting rule.

- [ ] **Step 2: Run it**

```bash
cd "$SCRATCH/example"
uv run --with rfc8785 --with cryptography python make_example.py <ALG from Task 2>
```

Expected: six labelled lines, plus `signing_input.bin` and `signature.bin` written.

- [ ] **Step 3: Check the signature with OpenSSL, independently of Python**

```bash
printf '302a300506032b6570032100d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a' | xxd -r -p > pub.der
openssl pkey -pubin -inform DER -in pub.der -out pub.pem
openssl pkeyutl -verify -pubin -inkey pub.pem -rawin -in signing_input.bin -sigfile signature.bin
```

Expected: `Signature Verified Successfully`. The hex is the DER prefix for an Ed25519 public key followed by the RFC 8032 test 1 public key. Then flip one byte of `signing_input.bin` and run the last command again. Expected: verification fails.

- [ ] **Step 4: Check the canonical JSON by hand**

Read the printed header and payload and confirm:
- keys sorted;
- no spaces;
- integers written in full;
- `ent` with `beta-sync` before `export-pdf`.

- [ ] **Step 5: Fill Appendix A**

Show the request, the canonical header, the canonical payload, the signing input, the full licence file, and the key as a JWK:

```json
{"kty":"OKP","crv":"Ed25519","kid":"rfc8032-test1","x":"11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo"}
```

Then add three expected verifier results, using `--device-id device-0001`:

| `--now` | Result |
|---|---|
| `1767225600` | Valid, `active` = `["beta-sync","export-pdf"]` |
| `1767830400` | Valid, `active` = `["export-pdf"]` (beta-sync ended) |
| `1769904000` | Rejected, `EXPIRED` |

Mark the example key: "Test key from RFC 8032. Its secret is public. Never trust it in production."

- [ ] **Step 6: Commit**

```bash
git add SPEC.md
git commit -m "Add worked example to SPEC.md, checked with OpenSSL

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Write `ACS.md`

**Files:**
- Create: `licence-spec/ACS.md`
- Modify: `docs/specs/2026-12-03-piece1-licence-spec-design.md` (planning repo): add AC-23 to the ticket table's T5 gate.

**Interfaces:**
- Consumes: the reason codes from Task 3.
- Produces: AC-01 to AC-23, one `## AC-NN: <title>` heading each, which the engine's filter will parse in piece 2.

- [ ] **Step 1: Write the file**

Start with:

```markdown
# Acceptance criteria

Each criterion stands alone: you can tell whether software meets it from its own wording and `SPEC.md`. Numbers never change. A criterion that stops applying stays listed, marked "Retired".
```

Then, one section each, in this exact form:

```markdown
## AC-01: Trusted keys only

A licence verifies only when its header `kid` names a key in the trusted key set and the signature checks against that key. An unknown `kid` is rejected as `UNKNOWN_KEY`; a signature that does not check is rejected as `BAD_SIGNATURE`.
```

The 23 criteria:

| AC | Title | Statement |
|---|---|---|
| 01 | Trusted keys only | As above. |
| 02 | Any change breaks it | Changing, adding or removing any byte of a valid licence file makes it fail verification. |
| 03 | One device | A licence is valid only when `--device-id` equals its `dev`; otherwise it is rejected as `WRONG_DEVICE`. |
| 04 | Licence window | With a clock, a licence is valid from `nbf` inclusive up to `exp` exclusive: before `nbf` it is `NOT_YET_VALID`, at or after `exp` it is `EXPIRED`. |
| 05 | Entitlement window | An entitlement with a window appears in `active` only when the clock is at or after its `nbf` and before its `exp`. |
| 06 | Inherited window | An entitlement with no window appears in `active` whenever the licence is valid. |
| 07 | Windows inside the licence | Issuing refuses a request whose entitlement window starts before or ends after the licence window, with `ENTITLEMENT_OUTSIDE_LICENCE`. |
| 08 | Never crashes | For any input file, `licence-verify` prints one JSON result and exits 0 or 1 within 1 second; it never exits with an unhandled error. |
| 09 | Earlier versions | Every licence file valid under an earlier format version is still valid under the current verifier. |
| 10 | Clock rollback | A `--now` earlier than the last time seen is rejected as `CLOCK_ROLLBACK`; no `--now` is rejected as `NO_CLOCK`. |
| 11 | Same request, same licence | Issuing the same request twice with the same signer returns byte-identical licence files, from the command and from the service. |
| 12 | Every rejection has a reason | Every rejection and refusal carries exactly one reason code from `SPEC.md`, chosen by the check order there. |
| 13 | No private key in the issuer | The issuer has no private key: every signature in its output came from the signer command, over exactly the signing input in that output. |
| 14 | One algorithm | The verifier accepts only the `alg` value in `SPEC.md`; any other value, including `none`, is rejected as `BAD_ALG`. |
| 15 | Size limit | A file over 64 KiB is rejected as `TOO_LARGE` without being parsed. |
| 16 | Exact bytes | For a given request and signer, the issuer's output is byte-for-byte the file `SPEC.md` describes. |
| 17 | Strict about the unknown | A licence with an unknown field or unknown format version is rejected, as `MALFORMED` or `UNSUPPORTED_VERSION`. |
| 18 | Invalid requests refused | Issuing refuses requests that break the value rules, with the issuer reason code that `SPEC.md` assigns. |
| 19 | Service errors | The service answers a missing or wrong token with 401 `UNAUTHORIZED`, and an invalid request with 400 and its issuer code, in the documented error shape. |
| 20 | Concurrent issuing | Concurrent identical requests to the service all get the same licence; concurrent different requests each get their own correct licence. |
| 21 | Last time seen | The last time seen moves forward only when a licence is valid, and never moves backward. |
| 22 | Vetted cryptography | The verifier checks signatures with the `cryptography` library and contains no hand-written cryptography. |
| 23 | Strict encoding | Padded or non-base64url encoding, duplicate JSON keys, non-integer times, unsorted entitlements, and any bytes outside the compact JWS are rejected as `MALFORMED`. |

- [ ] **Step 2: Run the check script**

Run: `python3 ../tools/check_spec.py .`
Expected: exit 1 with exactly one line, `missing: api/openapi.yaml`.

- [ ] **Step 3: Update the ticket table in the design doc**

In the planning repo, change the T5 row's gate to `AC-08, AC-15, AC-17, AC-23`, and change "Proposed: 22 criteria" to "Final: 23 criteria".

- [ ] **Step 4: Commit both repos**

```bash
git add ACS.md && git commit -m "Add ACS.md: 23 acceptance criteria

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
cd .. && git add docs/specs/2026-12-03-piece1-licence-spec-design.md && git commit -m "Piece 1: add AC-23 to ticket gates

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && cd licence-spec
```

---

### Task 6: Write `api/openapi.yaml`

**Files:**
- Create: `licence-spec/api/openapi.yaml`

**Interfaces:**
- Consumes: issuer codes, status codes and environment variables from Task 3.

- [ ] **Step 1: Write the file**

```yaml
openapi: 3.1.0
info:
  title: licence-signd
  version: 1.0.0
  description: >
    Issues signed licence files. SPEC.md defines the file format, the value
    rules and the order in which a request is checked.
servers:
  - url: http://localhost:8080
security:
  - bearer: []
paths:
  /licences:
    post:
      operationId: issueLicence
      summary: Issue a licence
      description: >
        The same request always gets a byte-identical licence while the
        signing key is unchanged.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/LicenceRequest"
      responses:
        "200":
          description: The licence file, a compact JWS.
          content:
            application/jose:
              schema:
                type: string
                pattern: "^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$"
        "400":
          $ref: "#/components/responses/Error"
        "401":
          $ref: "#/components/responses/Error"
        "502":
          $ref: "#/components/responses/Error"
  /healthz:
    get:
      operationId: health
      summary: Liveness check
      security: []
      responses:
        "200":
          description: The service is up.
          content:
            text/plain:
              schema:
                type: string
                const: ok
components:
  securitySchemes:
    bearer:
      type: http
      scheme: bearer
  responses:
    Error:
      description: The request was refused. `code` says why.
      content:
        application/json:
          schema:
            $ref: "#/components/schemas/Error"
  schemas:
    Name:
      type: string
      pattern: "^[A-Za-z0-9._-]{1,64}$"
    Time:
      type: integer
      minimum: 0
      maximum: 9007199254740991
    Entitlement:
      type: object
      additionalProperties: false
      required: [name]
      properties:
        name:
          $ref: "#/components/schemas/Name"
        nbf:
          $ref: "#/components/schemas/Time"
        exp:
          $ref: "#/components/schemas/Time"
      dependentRequired:
        nbf: [exp]
        exp: [nbf]
    LicenceRequest:
      type: object
      additionalProperties: false
      required: [dev, nbf, exp, ent]
      properties:
        dev:
          $ref: "#/components/schemas/Name"
        nbf:
          $ref: "#/components/schemas/Time"
        exp:
          $ref: "#/components/schemas/Time"
        ent:
          type: array
          maxItems: 64
          items:
            $ref: "#/components/schemas/Entitlement"
    Error:
      type: object
      additionalProperties: false
      required: [code, message]
      properties:
        code:
          type: string
          enum:
            - MALFORMED_REQUEST
            - BAD_VALUE
            - BAD_WINDOW
            - TOO_MANY_ENTITLEMENTS
            - DUPLICATE_ENTITLEMENT
            - ENTITLEMENT_OUTSIDE_LICENCE
            - SIGNER_FAILED
            - UNAUTHORIZED
        message:
          type: string
```

- [ ] **Step 2: Lint it**

Run: `npx --yes @redocly/cli lint api/openapi.yaml`
Expected: no errors. Warnings are acceptable (for example, no `info.license`), but list them in the commit message body.

- [ ] **Step 3: Run the check script**

Run: `python3 ../tools/check_spec.py .`
Expected: `check_spec: all checks passed`, exit 0.

- [ ] **Step 4: Commit**

```bash
git add api/openapi.yaml
git commit -m "Add OpenAPI description of licence-signd

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Team review: could two people build it without talking?

This is the real test of piece 1. Three teammates read **only** `licence-spec/`, never the planning docs. They report the points where they would have to guess.

**Files:**
- Create: `docs/reviews/2026-12-03-piece1-review.md` (planning repo)
- Modify: `licence-spec/SPEC.md`, `ACS.md`, `api/openapi.yaml` as Andy decides

- [ ] **Step 1: Create the findings file first**

The file exists before the team starts, so a usage stall loses nothing already reported:

```markdown
# Piece 1 review findings

| # | From | File and section | Finding | Andy's decision |
|---|---|---|---|---|
```

- [ ] **Step 2: Start the team**

Ask for an agent team with three teammates. Each teammate's spawn prompt:

> Read only the files in `licence-spec/`. Do not read anything else in this folder, and do not edit any file. Your role: <role>. Report each finding to the lead as: file and section, what is unclear or wrong, and the two readings you could see. Stop after at most 15 findings, most serious first.

Roles:
1. **Rust implementer** of `licence-issue` and `licence-signd`: where would you have to guess?
2. **Python implementer** of `licence-verify`: where would you have to guess?
3. **Attacker:** find a file or request the spec accepts but shouldn't, or one where a careful Rust build and a careful Python build would give different answers.

As each finding arrives, the lead appends it to the findings file at once.

- [ ] **Step 3: Close the team and show Andy**

Shut down the teammates. Show Andy the findings table, with duplicates merged, and wait for his decision on each: fix, reject, or later.

- [ ] **Step 4: Apply accepted fixes**

Edit the spec files. Run: `python3 ../tools/check_spec.py .`
Expected: `check_spec: all checks passed`.

- [ ] **Step 5: Commit both repos**

```bash
git add SPEC.md ACS.md api/openapi.yaml && git commit -m "Apply piece 1 review fixes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
cd .. && git add docs/reviews && git commit -m "Piece 1 review findings and decisions

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && cd licence-spec
```

---

### Task 8: Put both repos on GitHub (private) and close piece 1

Only after Andy says yes in chat to creating these two repos.

**Files:**
- Modify: `docs/ROADMAP.md` (planning repo): piece 1 status

- [ ] **Step 1: Ask Andy**

Say exactly what will be created: private repos `licence-demo` (this planning folder) and `licence-spec`, under his account, each with its local `main` pushed. Wait for a yes.

- [ ] **Step 2: Create and push**

```bash
cd ~/Workspace/demo-license-provisioning
gh repo create licence-demo --private --source . --push
gh repo create licence-spec --private --source licence-spec --push
gh repo view licence-demo --json visibility,url
gh repo view licence-spec --json visibility,url
```

Expected: both report `"visibility":"PRIVATE"`.

- [ ] **Step 3: Close piece 1 in the roadmap**

Set the piece 1 status to `Done <date>`. Commit and push:

```bash
git add docs/ROADMAP.md && git commit -m "Piece 1 done

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push
```

Piece 2 starts with its own design doc. Do not begin it in this run.
