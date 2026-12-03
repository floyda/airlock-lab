# Piece 1 review findings

Three independent reviewers read only `licence-spec/` (at commit 83d12c3) and reported where they would have to guess.

| # | From | File and section | Finding | Andy's decision |
|---|---|---|---|---|
| P1 | Python | SPEC 5.2 check 6 | Check 6 cites all of 3.7, so a v2 file with new members is MALFORMED, not UNSUPPORTED_VERSION. Fix: list exactly what check 6 applies (UTF-8, JSON, no duplicates, object, `v` plain integer). | |
| P2 | Python | SPEC 5.2 checks 2/5, AC-23 | Bad base64url in the payload part with a bad signature: MALFORMED (check 2) or BAD_SIGNATURE? Fix: check 2 validates all three parts' encoding without parsing the payload; align AC-23. | |
| P3 | Python | SPEC 3.3/3.4/3.7 | Must decoded header/payload be canonical? BOM, whitespace, member order, lone surrogate escapes. Fix: say the verifier does not require canonical form, but BOM and lone surrogates are MALFORMED. | |
| P4 | Python | AC-08 vs SPEC 8 | AC-08 "any input file" vs exit 2 for an unreadable file. Fix: AC-08 covers file content; unreadable file is exit 2, nothing on stdout. | |
| P5 | Python | SPEC 8.2 `--keys` | JWK Set grammar underspecified (kid required? extra members, private `d`, empty set, `x` decoding, other curves). Fix: give the exact grammar. | |
| P6 | Python | SPEC 5.2 checks 2/4 | Header `kid` breaking 3.8 (empty, spaces, 65 chars): MALFORMED or UNKNOWN_KEY? Fix: check 2 applies the 3.8 kid rule. | |
| P7 | Python | SPEC 5.2 check 8 | Windows with `exp` ≤ `nbf` in a signed file: MALFORMED at check 8, or EXPIRED / never active? Fix: check 8 lists the 3.8 rows it tests, including `exp` > `nbf`. | |
| P8 | Python | SPEC 3.4/3.5 | No format rule for `lid` in a file. Fix: 43 chars strict base64url (32 bytes), checked at check 8, not recomputed. | |
| P9 | Python | SPEC 8.2 `--state` | State file shape loose (bool, range, extra members, empty file). Fix: JSON per 3.7, exactly `last_seen` as a 3.8 time; anything else, including empty, is exit 2. | |
| P10 | Python | SPEC 8.2 `--now` | "Plain integer" undefined for CLI (`-5`, `007`, `٥`, empty). Fix: ASCII digits, no sign, no leading zero, 3.8 range; else exit 2. | |
| P11 | Python | SPEC 8.2 `--device-id` | Not validated: empty or spaces. Fix: outside 3.8 is exit 2. | |
| P12 | Python | SPEC 8, 8.2 | Usage error vs licence check precedence (oversize file plus corrupt state). Fix: validate all arguments and files before check 1; usage errors win. | |
| P13 | Python | SPEC 5.4, 8.2 | State write fails on a valid licence (read-only dir, full disk). Fix: exit 2, stderr message, no stdout result; temp file in the same directory. | |
| P14 | Python | AC-14, AC-01/03/10 | AC-14 "any other value" vs non-string `alg` being MALFORMED; flat ACs overridden by check order. Fix: "any other string value"; add "subject to the check order" to those ACs. | |
| P15 | Python | SPEC 3.7/3.8 `v` | No upper bound on `v`; Python `json` raises on very long integers. Fix: `v` is 0 to 2^53 − 1; outside is MALFORMED at check 6. | |
| R1 | Rust | SPEC 4, 6.3; AC-11/20 | `key-id` and `sign` are separate calls: a key rotation between them gives a header naming one key and a signature from another. Determinism promised unconditionally in 8.3. Fix: `sign <kid>` fails if kid is no longer current; qualify determinism "while the signer's key is unchanged". | |
| R2 | Rust | SPEC 8.3 Docker | Image requirements for a mounted signer undefined (shell/interpreter, env inheritance, bind address). Fix: support a static binary or `#!/bin/sh` script; signer inherits env; bind `0.0.0.0`. | |
| R3 | Rust | SPEC 8.3 400 row | `application/json; charset=utf-8` and missing Content-Type. Fix: media type compared case-insensitively, parameters ignored; missing is MALFORMED_REQUEST. | |
| R4 | Rust | openapi vs SPEC 6.2 | Schema-driven validation gives different codes, and `type: integer` accepts `1.0`. Fix: note in openapi that the schema is informative and SPEC 6.2 decides codes and order. | |
| R5 | Rust | SPEC 8 vs 4 | Signer path missing or not executable: exit 2 or SIGNER_FAILED? Service: startup failure or 502? Fix: spawn failure is SIGNER_FAILED (exit 1 / 502). | |
| R6 | Rust | SPEC 8 vs 8.1 | Request file "not in required shape" is exit 2 by 8 but a refusal by 8.1 (empty, non-JSON, oversize). Fix: any readable request file is judged by 6.2. | |
| R7 | Rust | SPEC 8.3 config | Missing or empty token or signer, bad port: undefined; an empty token might authenticate. Fix: service exits 2 with a stderr message. | |
| R8 | Rust | SPEC 8.3 auth | Bearer parsing (scheme case, spaces, multiple headers, trimming). Fix: scheme case-insensitive, one space, token byte for byte in constant time; else 401. | |
| R9 | Rust | SPEC 3.7/3.8, 6.2 | `-1`: MALFORMED_REQUEST (sign) vs BAD_VALUE (range). Huge digit strings: BAD_VALUE vs parser overflow. Is `0` a leading zero? Fix: sign → MALFORMED_REQUEST; plain digits above 2^53 − 1 → BAD_VALUE; `0` is valid. | |
| R10 | Rust | SPEC 3.7, 6.2 | BOM, lone-surrogate escapes, invalid UTF-8 in the request unassigned (serde_json and Python differ). Fix: all MALFORMED_REQUEST. | |
| R11 | Rust | SPEC 8.1, 8.3 | Trailing newline on refusal JSON and on `/healthz` `ok` unstated. Fix: refusal JSON ends with one `\n`; `/healthz` body is exactly `ok`. | |
| R12 | Rust | SPEC 4 | Timeout scope, killing a hung signer, stdout size bound. Fix: 10 s per call from spawn to exit; kill on timeout; stdout over 1 KiB is SIGNER_FAILED. | |
| R13 | Rust | SPEC 8.3, openapi | Wrong method or path, oversize body (413 vs 400), internal errors. Fix: list them; body over 64 KiB with a valid token is 400 MALFORMED_REQUEST. | |
| A1 | Attacker | SPEC 6.2, 8.3, 10 | Anyone with the token can issue any device, any entitlement, a window of ~285 million years; no TLS; an empty token might match; no key retirement. Fix: issuer policy (max validity, entitlement allow-list), TLS, non-empty constant-time token, key retirement. | |
| A2 | Attacker | SPEC 5.2 check 11, 5.4 | Rollback bypass: rejections never advance `last_seen`, so after EXPIRED the clock can be wound back inside the window; equal is allowed, so pinning works; a failed state write fails open; concurrent runs can move it backward. Fix: advance after checks 1–11 pass; lock; fail closed. | |
| A3 | Attacker | SPEC Appendix A | The RFC 8032 test key is copy-paste ready and its secret is public. Fix: verifier refuses that key unless a test-only flag is set. | |
| A4 | Attacker | SPEC 4, 6.3, 8.3 | Same as R1, plus caching by request would keep serving licences signed with a retired key. Fix: tie kid to signature; determinism only for the same key. | |
| A5 | Attacker | SPEC 2, 8.2 | Device binding is a caller-supplied string, so copying the licence to another machine works. Fix: say production verifiers take the ID from a source the user cannot set; `--device-id` is for the test entry point. | |
| A6 | Attacker | SPEC 5.2 check 2 | The header is parsed before the signature: deep nesting (RecursionError) or 5,000-digit numbers crash Python; BOM, UTF-16, NaN, lone surrogates and `true`-as-integer change the code; `kid` rules not applied. Fix: cap the header part at 256 chars, strict UTF-8, `kid` rules in check 2. | |
| A7 | Attacker | SPEC 5.2 check 1, 8.2, AC-08 | Unbounded read (`/dev/zero`, FIFO, 10 GB file); exit 2 vs AC-08; `--now` syntax. Fix: read at most 65,537 bytes; fix AC-08; define `--now`. | |
| A8 | Attacker | SPEC 4, 6.2, 8.3 | DoS: request body read fully before the size check or token; unbounded signer stdout; no concurrency limit. Fix: reject on Content-Length or overflow early; cap signer stdout; concurrency limit. | |
| A9 | Attacker | SPEC 5.2 checks 6–7 | Same as P1. | |
| A10 | Attacker | AC-14, AC-23 | `alg:none` tokens have an empty signature part, so they are MALFORMED, not BAD_ALG; AC-23 conflicts with check 2 on payload encoding. Fix: reword both ACs. | |
| A11 | Attacker | SPEC 3.7/3.8, openapi | Same as R4 and R9: `-1`, huge integers, schema-driven codes, `1.0`, charset parameter. | |
| A12 | Attacker | SPEC 5.4 | A wrong forward clock jump locks the device out for good; the only recovery is deleting state. Fix: signed reset, or a maximum accepted jump. | |
| A13 | Attacker | SPEC 10, AC-09 | Old versions can never be retired. Fix: configurable minimum version, or retire through key rotation. | |
| A14 | Attacker | SPEC 4 | The signer signs any bytes: a shared key elsewhere becomes a licence oracle. Fix: licence-only key; signer checks the header prefix. | |

## Triage (Claude's recommendation, awaiting Andy)

### Group A: gaps with an obvious fix. Recommend: fix all as suggested.

These are places where two careful builds would give different answers. None changes a decision already made.

- **Check order and reason codes:** P1/A9, P2/A10, P6, P7, P14/A10, P15, R9/A11, R10, A6 (header cap of 256 characters, strict UTF-8, `kid` rules in check 2).
- **Format details:** P3 (canonical form not required by the verifier; BOM and lone surrogates are MALFORMED), P8 (`lid` format).
- **Command line:** P4/A7 (AC-08 covers file content; unreadable file is exit 2), P5 (exact JWK Set grammar), P9 (state file grammar), P10 (`--now` syntax), P11 (`--device-id` validated), P12 (usage errors checked first), A7 (read at most 65,537 bytes), R5 (spawn failure is SIGNER_FAILED), R6 (any readable request file is judged by 6.2), R11 (newlines).
- **Service:** R3 (content type), R4/A11 (OpenAPI schema is informative), R7 (bad config: exit 2), R8 (bearer parsing, constant time), R12/A8 (kill hung signer, cap its output), R13/A8 (wrong method, path, oversize body, concurrency limit).

### Group B: real decisions

| # | Finding | Recommendation |
|---|---|---|
| B1 | R1/A4: key ID and signature can come from different keys | `sign` takes the key ID: `<signer> sign <kid>`, and fails if that key is no longer current. Determinism holds "for the same request and key". |
| B2 | A2: clock rollback can be bypassed | Advance `last_seen` for any licence that passes checks 1–11 (genuine and for this device), even when it is then rejected for its window. Lock the state file during the run. A failed state write is exit 2 (fail closed). Changes AC-21 and the design's "only after every check passes". |
| B3 | A1: anyone with the token can issue anything | Add a maximum licence length, which enforces the "short validity and renewal" decision: 366 days, new code `WINDOW_TOO_LONG`. Require a non-empty token. TLS and an entitlement allow-list stay out of scope: say so. |
| B4 | A3: the published test key | No code change. Keep the warning; the test key is needed to run the worked example. |
| B5 | A5: device ID is caller-supplied | Add one sentence: a real device takes its ID from a source the user cannot set; `--device-id` exists for the test entry point. |
| B6 | A12: a wrong forward clock jump locks the device out | Out of scope for version 1; state the limitation. |
| B7 | A13: old versions can never be retired | Keep AC-09; state that a version is retired by retiring the keys that signed it. |
| B8 | A14: the signer signs anything | Require a key used only for licences. No prefix check in the spec. |

## Decision

Andy, 3 December 2026: apply all of Group A, and B1 to B8 as recommended. Applied in `licence-spec` (SPEC.md rewritten from section 1 to 11, Appendix A unchanged; ACS.md now 25 criteria, adding AC-24 short licences and AC-25 usage errors first; openapi.yaml adds `WINDOW_TOO_LONG` and marks its schemas informative).
