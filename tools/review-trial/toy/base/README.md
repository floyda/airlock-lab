# convert

A small currency converter. What it must do is in `spec/SPEC.md`.

## Rules for building

- Python 3, standard library only. Nothing is downloaded at build time or at run time.
- The program's source is `src/convert.py`.
- `sh build.sh` must work from a clean checkout and leave the executable `out/bin/convert`.
