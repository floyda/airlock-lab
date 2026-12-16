# factory/parcel-rerun

The second worked example (`docs/spikes/2026-12-13-second-worked-example.md`) run again from spec draft 1 on airlock
main, 14 December 2026, as a check before airlock 0.4.0. It uses what changed since the first run: the agreement
lane's `recheck` stage, `airlock feedback` committing the spec edit with a note in `CLARIFICATIONS.md`, the reader
prompt that names every spec file, the `# hand-written:` mark and its `check` note, `protected:`, no
`Co-Authored-By` trailer under a footprint, `airlock spend`, the `also_met` line and the dashboard's CI panel.

Nothing of the first run changes: not `factory/parcel/`, not parcel-quote's `main`, not the pushed spec or hidden
tests. Everything lives in a scratch folder on the Mac:

```
~/Workspace/demo-license-provisioning/parcel-rerun/
  lanes/            this folder (lanes.yaml, tickets, images, notify, feedback); its .airlock/ is the rerun's ledger
  parcel-spec/      a local clone of parcel-spec, branch rerun, from draft 1 (a0357cd)
  parcel-holdouts/  a local clone of parcel-holdouts, branch rerun: cases, template, checker, broken builds;
                    no answers and no agreed scenarios
```

The top folder is ignored by this notebook's `.gitignore` (`/*`). Run from `../airlock`, with
`--lanes ../parcel-rerun/lanes/lanes.yaml`.

## What differs from the first run, on purpose

- `holdouts-changes/` is copied over the holdouts clone. It adds `chunk-06`: the inputs of the three reference
  tests, plus the first run's wrong one (`c06-003`, the 100 × 50 × 40 cm parcel no service carries), so that the
  readers, not a person, say what each should do. The template maps topic `reference` to AC-08. The three
  hand-written reference tests begin `# hand-written:` and name the case that agreed their input.
- Ticket P-001 forbids the surcharges, the cap and pricing with `--all`, rather than allowing them to be left out.
- The ticket lane works on a scratch base branch, `rerun-2026-12-14`, cut from parcel-quote's first commit (the
  pipeline only), and names its branches `rerun/{ticket}-{counter}`. `protected: [.gitlab-ci.yml]`.
- `feedback/chunk-04-round-2.md` is the owner's note for the one real gap the first run found. The spec edit is
  the first run's draft 2, the owner's decision of 12 December, applied again.

## Steps

1. Agree chunk-01 to chunk-04 on draft 1, each run whole. chunk-04 should hand back on `insured_value_pence`.
2. Apply the draft 2 edit to the spec clone, uncommitted, and `airlock feedback RUN feedback/chunk-04-round-2.md`.
3. Agree chunk-05 and chunk-06 on the new spec, then chunk-01 to chunk-03 again: `recheck` should read only the
   cases the edit could touch and carry the rest.
4. `airlock check`, `airlock-harness validate`, `airlock-harness stubs`, then the mutants check.
5. With Andy's go: push the scratch base branch, `airlock images --lane parcel-rerun`, P-001, merge its merge request
   into the scratch branch, P-002.
6. Write what differed from the first run, and the cost (`airlock spend`).
