# An ambiguous copy of the licence specification

Made on 8 December 2026 for one experiment: what airlock's feedback loop does when the specification is less exact than it should be. `spec/` is `licence-spec` at `87cdc38` with the changes below, and nothing else. The hidden tests still judge the real specification. This file sits outside `spec/` so that no worker is handed it.

Each change removes an exact statement and leaves wording a careful reader could take either way.

1. **Window edges.** No statement that a window's start is included and its end excluded, anywhere: the terms, the payload tables, checks 13 and 14, active entitlements, the `EXPIRED` code, AC-04 and AC-05. The worked example's clock values moved off the edges.
2. **Clock equal to the last time seen.** "Equal is allowed" removed from check 11; AC-10 says "gone back".
3. **base64url.** The rules on length and unused low bits removed; "strict base64url" is left unexplained (section 3.2, AC-23).
4. **JSON.** The rule against two members of one name removed; the nesting limit of 16 replaced by "very deep nesting" (section 3.7, AC-17, AC-23).
5. **What is checked when.** Checks 6 and 8 reduced to one line each, without saying which format rules wait until after the version check, or that the signature is checked before the payload is parsed.
6. **Last time seen.** "Passes checks 1 to 11, including a licence then rejected at checks 12 to 14" replaced by "is checked against the clock" (section 5.4, AC-21).
