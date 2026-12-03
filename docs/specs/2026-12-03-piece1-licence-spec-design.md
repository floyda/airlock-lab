# Piece 1 design: the licence spec

Status: approved by Andy, 3 December 2026.
Part of `docs/ROADMAP.md`, piece 1.

## Goal

Write the three files every worker reads, in the `licence-spec` repo:

- `SPEC.md`: the file format, the rules, the command-line test entry points.
- `ACS.md`: the acceptance criteria, each understandable on its own.
- `api/openapi.yaml`: the issuing service's HTTP API.

**Done when** 15 to 25 criteria exist, and two people could implement the format without talking to each other.

Not in this piece: example vectors and the reference script that makes them (piece 2, because the script lives in `licence-holdouts`).

## The licence file

A licence file is a **JWS in compact form**: three base64url parts joined by dots, `header.payload.signature`, as UTF-8 text with no trailing newline.

**Header.** Fixed, serialised in canonical JSON (RFC 8785):

```json
{"alg":"EdDSA","kid":"<key id>","typ":"licence+jws"}
```

**Payload.** Canonical JSON (RFC 8785), so the same licence always has the same bytes:

```json
{
  "v": 1,
  "lid": "<licence id>",
  "dev": "<device id>",
  "nbf": 1767225600,
  "exp": 1769904000,
  "ent": [
    {"name": "export-pdf"},
    {"name": "beta-sync", "nbf": 1767225600, "exp": 1767830400}
  ]
}
```

| Field | Meaning |
|---|---|
| `v` | Format version. Only `1` exists. |
| `lid` | Licence ID: base64url of SHA-256 over the canonical request. |
| `dev` | Device ID. |
| `nbf`, `exp` | Licence window: valid from `nbf` inclusive to `exp` exclusive. |
| `ent` | Entitlements, sorted by `name`. Each may have its own `nbf` and `exp`; if absent, the licence window applies. |

**Signature.** Ed25519 over the JWS signing input (`header.payload` as ASCII bytes), as RFC 7515 and RFC 8037 define. Ed25519 is deterministic, so the whole file is byte-identical for the same request and key.

**Value rules.**

| Value | Rule |
|---|---|
| Times | Whole seconds since 1970-01-01 UTC, integers from 0 to 2^53 − 1. `exp` greater than `nbf`. |
| Device ID, entitlement name | 1 to 64 characters from `A-Z a-z 0-9 . _ -`. Avoids Unicode comparison problems. |
| Entitlements | 0 to 64 of them, names unique. An empty list means "this device is licensed" and nothing more. |
| Entitlement window | "Inside the licence window" means entitlement `nbf` ≥ licence `nbf` and entitlement `exp` ≤ licence `exp`. Equal edges are allowed. |
| File size | At most 64 KiB. |
| Unknown fields, unknown `v` | Rejected. |

## The signing authority

The issuer never holds a private key. It is given a **signer command** with two operations:

- `<cmd> key-id` prints the current key ID.
- `<cmd> sign` reads the bytes to sign on stdin and prints the base64url signature.

The key ID is asked for first because it goes into the header, which is part of what gets signed. In tests the command is a twin that uses throwaway keys and records every byte it was asked to sign. At work it would wrap a KMS.

## Verification order

The verifier runs these checks in order and stops at the first failure. That failure gives the reason code, so every implementation reports the same code for the same file.

| # | Check | Reason code on failure |
|---|---|---|
| 1 | File is at most 64 KiB | `TOO_LARGE` |
| 2 | Three base64url parts; header is valid JSON | `MALFORMED` |
| 3 | Header `alg` is `EdDSA` and `typ` is `licence+jws` | `BAD_ALG` |
| 4 | `kid` is in the trusted key set | `UNKNOWN_KEY` |
| 5 | Signature is valid over the bytes received, **before** the payload is parsed | `BAD_SIGNATURE` |
| 6 | Payload is valid JSON with every required field and no unknown ones | `MALFORMED` |
| 7 | `v` is a supported version | `UNSUPPORTED_VERSION` |
| 8 | `dev` matches this device | `WRONG_DEVICE` |
| 9 | A clock is available | `NO_CLOCK` |
| 10 | Clock is not earlier than the last time seen | `CLOCK_ROLLBACK` |
| 11 | Every entitlement window lies inside the licence window | `BAD_ENTITLEMENT_WINDOW` |
| 12 | Now is at or after `nbf` | `NOT_YET_VALID` |
| 13 | Now is before `exp` | `EXPIRED` |

An entitlement outside its own window is **not** a rejection. The licence stays valid and that entitlement is simply not active.

The last time seen is updated **only after a licence passes every check**, so a bad file cannot move the stored clock forward.

## Test entry points

Small command-line tools the validator drives. Each worker's T0 ticket builds only these.

**Issuer** (Rust):

```
licence-issue --request req.json --signer-cmd <cmd>
```

Prints the licence file on stdout. Exit 0 on success, 1 if the request is refused (JSON error with a reason code on stdout), 2 on a usage error.

A request is `{"dev": ..., "nbf": ..., "exp": ..., "ent": [...]}`, with the same value rules as the payload.

**Verifier** (Python):

```
licence-verify --file f --keys keys.json --device-id X [--now T] --state state.json
```

- `--keys` is a JWK Set (RFC 7517) of Ed25519 public keys (RFC 8037).
- Leaving out `--now` means the device has no clock.
- `state.json` holds the last time seen; it is created if missing.

Prints one JSON result on stdout:

```json
{"valid": true, "reason": null, "active": ["export-pdf"]}
```

Exit 0 if valid, 1 if rejected, 2 on a usage error.

**Service** (Rust, `licence-signd`): `POST /licences` with bearer auth, request body as above, returns the licence file. Errors are JSON `{"code": ..., "message": ...}`. Details go in `api/openapi.yaml`.

## Libraries

No hand-written cryptography.

- Verifier: `cryptography` for Ed25519.
- Issuer: no signing code at all; `sha2` for the licence ID.
- Canonical JSON: an RFC 8785 library per language, named in `SPEC.md`.

## Draft acceptance criteria

The final wording is in `licence-spec/ACS.md`. Final: 23 criteria.

| AC | Criterion |
|---|---|
| AC-01 | A licence verifies only with a trusted public key whose ID matches the header `kid`. |
| AC-02 | Changing any byte of a licence file makes verification fail. |
| AC-03 | A licence is valid only on the device it names. |
| AC-04 | A licence is valid from `nbf` inclusive up to `exp` exclusive. |
| AC-05 | An entitlement is active only inside its own window. |
| AC-06 | An entitlement with no window has the licence window. |
| AC-07 | Issuing fails when an entitlement window is not inside the licence window. |
| AC-08 | The verifier returns a result for any input, never an unhandled exception, and within 1 second. |
| AC-09 | Files of every earlier format version still verify. |
| AC-10 | A clock earlier than the last time seen is rejected as `CLOCK_ROLLBACK`; no clock is rejected as `NO_CLOCK`. |
| AC-11 | Issuing the same request twice, with the same signing authority, returns byte-identical licences. |
| AC-12 | Every rejection carries exactly one reason code from the fixed list. |
| AC-13 | The issuer holds no private key; every signature comes from the signer command. |
| AC-14 | The verifier accepts only `alg` `EdDSA`; any other value, `none` included, is rejected as `BAD_ALG`. |
| AC-15 | Files over 64 KiB are rejected as `TOO_LARGE` before any parsing. |
| AC-16 | The issuer's output for a request matches the expected bytes exactly. |
| AC-17 | Unknown fields and unknown format versions are rejected. |
| AC-18 | Issuing refuses invalid requests (bad characters, duplicate names, `exp` not after `nbf`, out-of-range times) with a reason code. |
| AC-19 | The service refuses missing or wrong auth with 401, and malformed requests with 400, in the documented error shape. |
| AC-20 | Concurrent identical requests all get the same licence; concurrent different requests each get their own. |
| AC-21 | The last time seen moves forward only after a licence passes every check. |
| AC-22 | The verifier checks signatures with the `cryptography` library and has no hand-written cryptography. |

## Tickets and their gates

Updated from the brief for Python. Final numbers follow `ACS.md`.

| Ticket | Gate | Judged with |
|---|---|---|
| T0 Rust, T0 Python: skeleton and test entry point | Builds from clean; entry point exists | Harness smoke run |
| T1 Rust: encoder | AC-16, AC-18 | VECTORS |
| T2 Rust: signer command and key IDs | AC-01, AC-13 | VECTORS, signer twin |
| T3 Rust: issue rules for windows | AC-07, AC-11 | TIME, VECTORS |
| T4 Rust: service and Dockerfile | AC-11, AC-13, AC-19, AC-20 | API, signer twin |
| T5 Python: parser and size limits | AC-08, AC-15, AC-17, AC-23 | VECTORS, FUZZ |
| T6 Python: signature and device | AC-01 to AC-03, AC-14, AC-22 | VECTORS, TAMPER |
| T7 Python: windows and clock | AC-04 to AC-06, AC-10, AC-21 | TIME |
| T8 Python: reason codes end to end | AC-12 | TAMPER |
| Integration | Every criterion | INTEROP, both-sides FUZZ |

The brief's T8 was a C++ device demo app. For Python, the verify command is the demo, so T8 becomes the reason-code ticket.

## To confirm while writing `SPEC.md`

- **`alg` value.** RFC 9864 (2025) registers `Ed25519` and deprecates `EdDSA` for new work. `EdDSA` is what most libraries accept today. Check what the chosen Rust and Python libraries support, then fix one value.
- **RFC 8785 libraries.** Pick one per language and confirm they handle integers above 2^31 correctly.
- **AC-09** is trivially true while only version 1 exists. Keep it so the ratchet holds it when version 2 arrives.

## Resolved while planning

- **`alg` value:** `Ed25519` (RFC 9864), because both Python JOSE libraries tested (`joserfc` 1.8.0, `jwcrypto` 1.6.3) sign and verify with it, and the Rust crates `jwt-simple` 0.15.1 and `jwt-compact` 0.8.0 accept it. `josekit` and `jsonwebtoken` accept only `EdDSA`, which does not matter here: the issuer builds the JWS by hand and has no signing code. The verifier accepts only `Ed25519`; `EdDSA` is rejected as `BAD_ALG`.
- **Canonical JSON:** Rust `serde_json_canonicalizer` 0.4.1 (released 2026-10-13; RFC 8785 test vectors in its repo; integers up to 2^53 − 1 written in full through `ryu-js`). It silently rounds larger integers, so the issuer checks the 2^53 − 1 limit before canonicalising. Python `rfc8785` 0.1.4 (Trail of Bits) writes 9007199254740991 exactly and raises on 2^53. It is needed only by tooling, never by the verifier, which checks the received bytes and never re-serialises.

## Changed after review

The independent review (`docs/reviews/2026-12-03-piece1-review.md`) changed these approved points. `licence-spec/SPEC.md` is now the authority.

- **Verification order** has 14 checks: the payload's version is checked before its other members.
- **Last time seen** now moves forward for any licence that passes checks 1 to 11 (genuine, for this device, clock not gone back), even one then rejected for its window. Before, it moved only after every check passed, which let an expired licence be revived by winding the clock back.
- **Signer** is called as `sign <kid>` and fails if that key is no longer current.
- **Issuing** refuses licence windows over 366 days (`WINDOW_TOO_LONG`), enforcing "short validity and renewal".
- **Acceptance criteria:** 25, adding AC-24 (short licences) and AC-25 (usage errors first). The ticket table above predates them: AC-24 belongs to T3, AC-25 to T7.
