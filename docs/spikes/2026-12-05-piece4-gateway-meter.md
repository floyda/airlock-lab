# Spike: can a meter at the gateway cap what a sandbox spends?

5 December 2026, before the piece 4 design. Throwaway code; nothing was kept.

**Answer:** yes. OpenShell 0.1.11's supervisor middleware lets a service on the host see every model request a sandbox makes, read the token counts from each response, and refuse further requests. It runs outside the sandbox, never sees the credential, and blocks traffic when it is down. One gap: it cannot tell two Claude Code processes in the same sandbox apart, which does not matter for a cap per sandbox.

## How it was run

A small Python gRPC service on the host implemented the middleware protocol's HTTP hooks. It was registered in the gateway's config, attached to `api.anthropic.com` in a copy of the worker policy, and tested against one worker sandbox using the existing `airlock-model` provider. Four real one-word model calls were made (about $0.004 at API prices); three more were refused before reaching the API.

Registration that worked, in `gateway.toml`, followed by a gateway restart:

```toml
[[openshell.supervisor.middleware]]
name = "spend-meter"
grpc_endpoint = "http://127.0.0.1:50051"
max_payload_bytes = 0
allow_insecure_transport = true
```

Attachment that worked, in the sandbox policy:

```yaml
network_middlewares:
  spend-meter:
    middleware: spend-meter
    config: {}          # reaches every hook call, so a budget or run id can ride here
    endpoints:
      include: ["api.anthropic.com"]
```

## What was found

| Question | Answer |
|---|---|
| Does the hook fire for model calls made through the provider? | Yes, for every request: 11 per one-turn `claude -p` run, of which one is `POST /v1/messages`. |
| What does it see? | Method, path, host, sandbox id and name, the calling program's path, header names. No credential header: credentials are added after the hook. The process id is always 0. |
| Can it read token usage? | Yes, from the streamed response (`message_start`, `message_delta`). OpenShell already asks for an uncompressed response. Totals matched Claude Code's own `usage` exactly on all four runs. |
| Does streaming still work? | Yes: 74 chunks about 20 ms apart for a 601-token reply. The meter added under 1 ms a request. |
| Can it refuse? | Yes. The sandbox gets `403 {"error":"middleware_denied","reason_code":...}`. Claude Code exits 1 after one attempt, no retry, and words it as "Failed to authenticate". |
| A second Claude Code in the same sandbox? | Counted under the same sandbox, total correct. The two cannot be told apart reliably. |
| The meter dies mid-run? | Requests are blocked (`middleware_unavailable`), nothing is spent, and traffic recovers when the meter is back, with no restart of the gateway or sandbox. |
| A slow meter? | A 700 ms delay in the hook is a timeout and blocks the request. The default limit is 500 ms an exchange. |

Other facts:

- The request hook needs no body, so the 4 MiB payload limit never applies.
- The supervisor inside the MicroVM reaches the host's `127.0.0.1` directly.
- Plaintext mode has no authentication: anything that can reach the port on the host can call the service. The authenticated mode (TLS and a signed token from the gateway) was not tried.

## What it costs to rely on

- **The gateway will not start while a registered service is unreachable**, and the gateway starts at login. A permanent meter must start before it, every time.
- **The meter is on the path of every model call.** If it dies, every worker stops until it is back.
- **Registration is a change to the gateway's config and a restart.** It is a one-time set-up step on each machine.
- **The API is marked as still changing** between OpenShell versions.
- **Totals must be kept on disk.** The spike kept them in memory, so they reset when the meter restarted.
- **airlock must recognise the refusal by its code** (`middleware_denied`), not by Claude Code's wording.

## Clean-up

The gateway config was restored and compared byte for byte; the gateway was restarted and is healthy; no sandboxes, no meter processes; providers and the airlock repo unchanged.

Sources: OpenShell 0.1.11 docs, "Supervisor Middleware" and "Supervisor Middleware Configuration" (docs.nvidia.com/openshell/v0.1.11/extensibility/supervisor-middleware).
