# OpenShell sandbox check

3 December 2026. A hands-on check before the piece 2 design. Nothing here is kept as code.

**Question:** can a sandbox on this Mac stop a process reading files outside its allowed folders and reaching hosts that are not on its allow-list?

**Answer:** yes, with the MicroVM driver, for everything tested. Three things were not tested and one did not behave as expected; see the last two sections.

## Set-up

| Item | Value |
|---|---|
| OpenShell | 0.1.11, installed by the official script as the Homebrew formula `nvidia/openshell/openshell` |
| Gateway | Homebrew service on `https://localhost:17670`; starts at login |
| Driver | MicroVM (`compute_driver = "vm"` in `/opt/homebrew/var/openshell/gateway.toml`; the original file is kept beside it as `gateway.toml.orig`) |
| Extra package | `e2fsprogs` 1.47.4 from Homebrew; the MicroVM driver needs `mke2fs` |
| Docker Desktop | 29.10.1, not used by the MicroVM driver |
| Default image | `nvcr.io/nvidia/base/ubuntu:24.04`: no curl, Python, git, Rust, Node or Claude Code |

The `openshell` package on PyPI is only the Python SDK. `uv tool install openshell` does not install the command.

## What was tested

Each sandbox is its own small virtual machine with its own Linux kernel (6.12.109), running as the unprivileged user `ubuntu` in `/sandbox`.

**Default policy** (no policy file):

| Attempt | Result |
|---|---|
| Read `/etc/passwd` | Allowed |
| Read `/etc/shadow`; list `/`, `/root`, `/home` | Denied |
| Write to `/usr`, `/etc`, `/var` | Denied |
| Write to `/tmp`, `/sandbox` | Allowed |
| Connect to `1.1.1.1:443`, `example.com:443`, `github.com:22` | Denied at `connect()` |
| Resolve `host.openshell.internal` | No address |
| `sudo` | Not installed |

**Custom policy** allowing only `example.com:443` for `/usr/bin/bash`:

| Attempt | Result |
|---|---|
| Connect to `example.com:443` | Allowed |
| Connect to `example.com:80`, `example.org:443`, `1.1.1.1:443` | Denied |

**Timing:** about 15 seconds to create the first sandbox (image download), about 3 seconds after that.

## What did not behave as expected

- **A read-only folder inside the working folder is not read-only.** The policy listed `/sandbox/spec` under `read_only` with `include_workdir: true`; a write to `/sandbox/spec/x` succeeded. Read-only material must live outside the working folder, most likely built into the image. Not yet tested.
- **`sandbox upload` nests the folder:** uploading `spec` to `/sandbox/spec` creates `/sandbox/spec/spec`.
- **`sandbox exec` needs a running sandbox.** A sandbox whose main command has exited is "Completed" and cannot be entered. Long-lived sandboxes need `--detach` and a main command that stays up.
- **`enforcement: enforce` is rejected on `protocol: tcp` endpoints.** It applies only to HTTP-aware (`rest`) endpoints.

## Not tested

- **Claude Code inside a sandbox.** No `ANTHROPIC_API_KEY` in the session, and the docs say OpenShell takes a Console API key, not a subscription login. Also needs an image with Claude Code installed.
- **Whether one sandbox can reach another.** The base image has no tool that can listen on a port. Every outbound connection not in the policy was denied, which suggests no, but that is not proof.
- **Custom images** (`--from`) with the MicroVM driver: the help text says it takes an image reference or a rootfs archive.

## Useful commands

```
openshell sandbox create --name <n> --policy <file> --detach --no-tty -- sleep 3600
openshell sandbox exec -n <n> --no-tty -- <command>
openshell sandbox upload <n> <local path> <destination>
openshell sandbox delete <n>
openshell-gateway --config <gateway.toml> config preflight
```

## To undo the install

```
brew services stop nvidia/openshell/openshell
brew uninstall nvidia/openshell/openshell
rm -rf "$(brew --prefix)/var/openshell"
```
