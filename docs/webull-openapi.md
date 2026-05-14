# Webull OpenAPI / MCP integration

This document covers the Termux-side provisioning, the
`uvx webull-openapi-mcp` auth handshake, the read-only Python ledger,
and TurboTrader's policy posture for Webull broker tools.

> **Safety.** TurboTrader's runtime contract denies broker mutation
> tools by default (`broker.place_order`, `broker.cancel_order`,
> `broker.replace_order`, `wallet.transfer`). The Webull integration is
> wired up read-only: account balance and positions only. Live order
> placement requires the full Risk Governor + human-approval path
> defined in `AGENTS.md`, which this integration intentionally does NOT
> enable.

---

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `WEBULL_APP_KEY` | yes | Webull OpenAPI application key. |
| `WEBULL_APP_SECRET` | yes | Webull OpenAPI application secret. |
| `WEBULL_ACCOUNT_ID` | yes | Webull account ID (numeric or UUID). |
| `WEBULL_REGION` | no | Region code, default `us`. |
| `WEBULL_MCP_PACKAGE` | no | `uvx` package name, default `webull-openapi-mcp`. |
| `WEBULL_MCP_BASE_URL` | no | Override the upstream OpenAPI base endpoint. |
| `WEBULL_ENV_FILE` | no | Path to env file, default `./.env`. |

Set these in `.env` (see `.env.example`) or export them in the shell
before invoking the runner.

## Termux provisioning

The runner installs Termux prerequisites on first invocation when it
detects a Termux environment:

```bash
bash scripts/termux-webull-runner.sh provision
```

That step installs `python`, `git`, `curl`, `openssh`, and the
`astral uv` toolchain (which provides `uvx`). On non-Termux hosts the
runner skips `pkg` calls but still installs `uv` if missing.

## Auth handshake (`uvx webull-openapi-mcp auth`)

```bash
bash scripts/termux-webull-runner.sh auth
```

Under the hood this runs:

```bash
uvx webull-openapi-mcp auth --region us --env-file ./.env
```

**Expected behaviour.** The auth tool prints a *pending* state and
waits for a device-side approval prompt to be accepted in the Webull
mobile app on the registered phone. Approve the request on the phone,
and the CLI advances out of the pending state and writes credentials
into the env file referenced by `--env-file`.

The CLI shows the pending state in its own process. TurboTrader cannot
observe that terminal from outside Termux; do not assume the prompt is
visible to anyone but the operator running the command.

### Troubleshooting: no pending prompt appears

If `uvx webull-openapi-mcp auth` returns immediately or never shows a
pending state:

1. Verify `WEBULL_APP_KEY`, `WEBULL_APP_SECRET`, and `WEBULL_ACCOUNT_ID`
   are exported and correct — a bad key often produces an immediate
   error rather than a pending prompt.
2. Confirm the Webull mobile app is installed on the phone tied to the
   same Webull account and is logged in.
3. Check that the phone has network connectivity and notifications
   enabled for Webull — the approval push may be silently dropped.
4. Re-run with verbose flags: `uvx webull-openapi-mcp auth --help`
   exposes any provider-specific debug switches.
5. Re-run `uvx --refresh webull-openapi-mcp auth ...` to bypass a stale
   cached install of the provider.
6. As a last resort, inspect the upstream package's documented endpoint
   and override it with `WEBULL_MCP_BASE_URL` if the default endpoint
   is unreachable from your network.

## Start the MCP server

```bash
bash scripts/termux-webull-runner.sh serve
```

Equivalent to:

```bash
uvx webull-openapi-mcp serve --env-file ./.env
```

The server exposes the Webull OpenAPI tools over MCP. TurboTrader's
gateway policy (`config/webull-mcp-policy.json` and
`packages/mcp-gateway`) only permits the read-only subset; mutation
tools are denied at the gateway boundary even if the upstream provider
advertises them.

## Read-only Python ledger

```bash
bash scripts/termux-webull-runner.sh sync
# or directly:
python3 scripts/webull_engine.py
```

`scripts/webull_engine.py` calls `get_account_balance` and
`get_account_positions` and prints:

- `net_liquidation`
- `unrealized_profit_loss`
- per-position `symbol`, `quantity`, `cost_price`, `market_value`

Set `WEBULL_ENGINE_JSON=1` to additionally emit a JSON dump on stdout
after the human-readable summary.

The engine never imports, references, or calls order-placement
endpoints. Adding live order support is intentionally out of scope and
would require:

1. An explicit Risk Governor escalation path.
2. Human approval per `AGENTS.md`.
3. An MCP policy update (allowlist) and audit-event wiring.

## End-to-end on Termux

```bash
# one-time setup
bash scripts/termux-webull-runner.sh provision

# auth handshake — approve on phone when the pending state appears
bash scripts/termux-webull-runner.sh auth

# (optional) start the MCP server in a second session
bash scripts/termux-webull-runner.sh serve

# read-only ledger sync
bash scripts/termux-webull-runner.sh sync
```

Or the all-in-one (provision → auth → sync, no server start):

```bash
bash scripts/termux-webull-runner.sh all
```

## Caveats

- The exact `uvx` package endpoint, the Python client class name, and
  the OpenAPI base URL come from the upstream `webull-openapi-mcp`
  package. Pin a known-good version in your environment if upstream
  renames the client class — `scripts/webull_engine.py` has a small
  loader that tries the most likely names but is not exhaustive.
- This integration does not synthesize prices, balances, or positions.
  When unconfigured or when the provider errors, callers see explicit
  errors instead of fabricated values.
