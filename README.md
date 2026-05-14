# TurboTrader

A hierarchical multi-agent execution terminal for market-signal analysis,
real-time RAG validation, and deterministic supervisor routing.

> ⚠️ **Paper-only by default.** TurboTrader does NOT place live trades. Live
> mutation requires explicit human approval, Risk Governor approval, an MCP
> policy allowlist match, an audited event in Redis/MemBrain, and the
> Supervisor's final route approval. Broker and wallet endpoints are denied
> by default policy.
>
> ⚠️ **No fabricated market data.** Sub-agents and the dashboard never invent
> prices, quotes, news, or order-book state. When a market-data adapter is
> not configured, the runtime fails closed (HTTP 503 / explicit
> "not-configured" panels) instead of substituting synthetic values.

---

## Overview

TurboTrader is a Turborepo workspace composed of:

- a **CLI terminal** (`apps/terminal-ui`) that dispatches prompts through the
  agent mesh,
- a **Next.js dashboard** (`apps/web`) — a polished dark-mode trading/agent
  terminal UI, Vercel-ready,
- an **MCP gateway** (`packages/mcp-gateway`) that exposes mesh tools to
  Claude Code over stdio,
- an **event mesh** (`packages/event-mesh`) that implements the AG-UI event
  contract and the supervisor's Minimax selection,
- a **MemBrain cache** (`packages/cache`) backed by Redis with a
  process-local memory fallback for offline development.

The supervisor dispatches ten specialist sub-agents (Liquidity Sniper,
Sentiment Analysis, Order Book Validator, Macro Catalyst, Volatility
Sentinel, News RAG Validator, Risk Governor, Tape Reader, Execution Sim,
Anomaly Detector), normalizes their `AgentSignal` responses, runs Minimax
selection, and either routes, rejects, or escalates the winning signal.

## Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│                              Claude Code                                  │
│                          (MCP host / operator)                            │
└──────────────────┬─────────────────────────────────────────────────────────┘
                   │ stdio MCP
                   ▼
        ┌──────────────────────┐     ┌──────────────────────────┐
        │  @turbotrader/       │     │  apps/web (Next.js)      │
        │  mcp-gateway         │     │  Vercel-ready dashboard  │
        │  • mesh.dispatch     │     │  • dark agent terminal   │
        │  • mesh.read_state   │     │  • TradingView widget    │
        │  • localdb.readonly  │     │  • adapter status cards  │
        │  • rag.validate      │     │  • /api/scan, /api/...   │
        │  • code.run_allow…   │     └──────────┬───────────────┘
        └──────────┬───────────┘                │
                   │                            │
                   ▼                            ▼
          ┌────────────────────────────────────────────┐
          │       @turbotrader/event-mesh              │
          │  Supervisor + Minimax scoring + AG-UI events│
          │                                            │
          │  score = sig*0.35 + conf*0.25 + fresh*0.15 │
          │        + srcQ*0.15 − risk*0.20 − lat*0.10  │
          └──────────┬─────────────────────────────────┘
                     │
                     ▼
          ┌─────────────────────────────┐    ┌──────────────────────┐
          │  @turbotrader/cache         │    │ agents/*.agent.md    │
          │  MemBrain (Redis | memory)  │    │ static registry      │
          └──────────────┬──────────────┘    └──────────────────────┘
                         │
              ┌──────────┴──────────┐
              ▼                     ▼
        Redis 7+                    in-process Map
        (production)                (MEMBRAIN_MODE=memory)
```

### Directory tree

```
TurboTrader/
├── agents/                       # Markdown agent definitions (static registry)
│   ├── supervisor.agent.md
│   ├── liquidity-sniper.agent.md
│   ├── …                         # 10 sub-agents
│   └── anomaly-detector.agent.md
├── apps/
│   ├── terminal-ui/              # CLI: `turbotrader-terminal scan …`
│   └── web/                      # Next.js dashboard (Vercel-ready)
│       ├── app/
│       │   ├── page.tsx          # Dashboard composition
│       │   └── api/
│       │       ├── agents/                # static registry
│       │       ├── adapters/status/       # adapter readiness
│       │       ├── marketdata/status/     # fail-closed datafeed boundary
│       │       └── scan/                  # mesh dispatch
│       ├── components/           # Panel, ScanConsole, TradingViewWidget…
│       └── lib/                  # agents.ts, adapters.ts
├── packages/
│   ├── cache/                    # MemBrain (Redis + memory fallback)
│   ├── event-mesh/               # Supervisor + Minimax + AG-UI types
│   └── mcp-gateway/              # MCP stdio server for Claude Code
├── scripts/
│   ├── boot-terminal.sh
│   └── healthcheck.ts
├── .mcp.json                     # MCP server registration
├── AGENTS.md                     # Runtime contract & policy
├── turbo.json                    # Turborepo pipeline (envMode: strict)
├── vercel.json                   # Monorepo Vercel build config
└── README.md
```

## Prerequisites

- **Node.js** ≥ 20.x (this repo is verified on Node 20.20.x)
- **pnpm** 9.15+ (declared via `packageManager`)
- **Docker** (optional, for Redis) — or use the in-memory fallback
- **Claude Code** CLI for MCP usage (optional)

## Boot

### Standard boot (Redis + Docker)

```bash
pnpm install
docker run --name turbotrader-redis -p 6379:6379 -d redis:7
cp .env.example .env       # then edit
pnpm turbo run build
pnpm dev                   # runs all packages in dev mode
```

### Offline / no-Docker fallback

If you don't have Docker or a managed Redis available, run with the
process-local MemBrain mode. State is ephemeral and not shared across
processes, but the mesh works end-to-end:

```bash
export MEMBRAIN_MODE=memory
pnpm install
pnpm turbo run build
pnpm dev
```

### Run only the dashboard

```bash
pnpm --filter @turbotrader/web dev    # http://localhost:3000
```

### Run only the CLI

```bash
pnpm --filter @turbotrader/terminal-ui start -- scan -t AAPL "liquidity sweep + macro risk"
```

## Sample scan command

```bash
pnpm --filter @turbotrader/terminal-ui start -- \
  scan --ticker AAPL --timeframe intraday \
  "Check for liquidity sweep after the last macro print and validate via RAG"
```

Output is the supervisor's Minimax decision JSON:

```json
{
  "runId": "…",
  "winningAgent": "risk-governor",
  "score": 0.42,
  "risk": "low",
  "action": "route",
  "reason": "Highest minimax-adjusted signal selected.",
  "signal": { … }
}
```

## Claude Code MCP usage

`.mcp.json` registers two MCP servers:

- `turbotrader-agent-terminal` — local stdio server that wraps
  `mesh.dispatch`, `mesh.read_state`, `mesh.write_state`,
  `localdb.readonly_query`, `rag.validate`, and `code.run_allowlisted`.
- `perplexity-rag` — HTTP MCP target used by the `news-rag-validator` agent.
  Requires `PERPLEXITY_API_KEY` and `PERPLEXITY_MCP_URL`.

Start a Claude Code session in the repo root:

```bash
claude
```

Inside the session, the tools above are available to Claude under the MCP
allowlist defined by `MCP_ALLOWED_ENDPOINTS`
(`perplexity,localdb,redis` by default). Denied tools include
`broker.place_order`, `broker.cancel_order`, `wallet.transfer`,
`shell.exec_unrestricted`, `filesystem.write_outside_repo`, and
`network.call_unapproved_endpoint`.

## TradingView integration notes

TurboTrader integrates with TradingView in two well-scoped, opt-in ways. We
**do not** claim TradingView exposes a public raw market-data API, and we
never use TradingView output to populate fake prices for the agent mesh.

1. **Embedded chart widget (UI only).** `apps/web/components/TradingViewWidget.tsx`
   loads the public `embed-widget-advanced-chart.js` script. It renders a
   chart for the symbol configured via `NEXT_PUBLIC_TRADINGVIEW_SYMBOL`
   (e.g. `NASDAQ:AAPL`). If the env var is not set, the panel renders an
   explicit "not configured" state instead of guessing a symbol. This is a
   chart-only integration — no data flows from the widget into the agent
   mesh.
2. **Adapter boundary (`/api/marketdata/status`).** Programmatic raw market
   data requires a **licensed** TradingView Charting Library / Broker API
   integration, or an alternative market-data vendor. The route reads
   `TRADINGVIEW_DATAFEED_URL` and `TRADINGVIEW_DATAFEED_TOKEN`; if either is
   missing, it responds with **HTTP 503** and `status: "not-configured"` —
   fail-closed by design. When configured, it forwards to the adapter URL
   verbatim; TurboTrader does not synthesize bars/quotes.

The Adapter Status panel in the dashboard surfaces both integrations and
their current readiness.

## Safety constraints

- **No live trades by default.** All ten sub-agents declare
  `mutationRights: false`. The Risk Governor is the only path to escalate a
  mutation, and even then human approval is mandatory.
- **No fabricated market data.** Empty / loading / error / not-configured
  states in the UI mean the corresponding adapter is unwired — by design.
- **MCP allowlist.** Endpoints are gated through
  `MCP_ALLOWED_ENDPOINTS`; arbitrary network calls are denied.
- **Read-only SQL.** `localdb.readonly_query` rejects any statement that is
  not a `SELECT` or that contains mutating keywords.
- **Code execution allowlist.** `code.run_allowlisted` only accepts script
  paths declared in `MCP_CODE_ALLOWLIST`.
- **Audit trail.** Every dispatch emits AG-UI events
  (`RUN_STARTED`, `STEP_STARTED`, `TEXT_MESSAGE_CONTENT`, `STATE_DELTA`,
  `RUN_FINISHED`, `RUN_ERROR`) into `session:{runId}:events`.

## Environment variables

| Var | Required | Purpose |
| --- | --- | --- |
| `REDIS_URL` | conditional | Redis connection. Required unless `MEMBRAIN_MODE=memory`. |
| `MEMBRAIN_MODE` | optional | `redis` (default) or `memory`. |
| `MEMBRAIN_NAMESPACE` | optional | Prefix for all MemBrain keys. |
| `AGENT_CONFIG_DIR` | optional | Path to `agents/*.agent.md`. |
| `LOCAL_DB_PATH` | optional | Path to the SQLite DB used by `localdb.readonly_query`. |
| `PERPLEXITY_API_KEY` | conditional | Required when `PERPLEXITY_MCP_ENABLED=true`. |
| `PERPLEXITY_MCP_URL` | conditional | HTTP MCP endpoint for the RAG server. |
| `PERPLEXITY_MCP_ENABLED` | optional | `true` to enable `rag.validate`. |
| `MCP_ALLOWED_ENDPOINTS` | optional | Comma list. Default `perplexity,localdb,redis`. |
| `MCP_CODE_ALLOWLIST` | optional | Comma list of allowed script paths. |
| `NEXT_PUBLIC_TRADINGVIEW_SYMBOL` | optional | Symbol for the embedded chart, e.g. `NASDAQ:AAPL`. |
| `TRADINGVIEW_DATAFEED_URL` | optional | Licensed datafeed URL. Without this the marketdata route fails closed. |
| `TRADINGVIEW_DATAFEED_TOKEN` | optional | Bearer token for the licensed datafeed. |
| `WEBULL_APP_KEY` | conditional | Required for the Webull OpenAPI / MCP integration. |
| `WEBULL_APP_SECRET` | conditional | Required for the Webull OpenAPI / MCP integration. |
| `WEBULL_ACCOUNT_ID` | conditional | Required for the Webull OpenAPI / MCP integration. |
| `WEBULL_REGION` | optional | Webull region code, default `us`. |
| `WEBULL_MCP_BASE_URL` | optional | Override the upstream Webull OpenAPI base URL. |
| `WEBULL_MCP_PACKAGE` | optional | `uvx` package name, default `webull-openapi-mcp`. |

## Webull OpenAPI / MCP integration (read-only)

TurboTrader can read account balance and positions from Webull via the
`webull-openapi-mcp` provider. The integration is **read-only by
policy** — broker mutation tools (`place_order`, `cancel_order`,
`replace_order`, `withdraw_funds`, `transfer_funds`) are denied by the
gateway regardless of what the upstream provider exposes.

### Termux quick start

```bash
# one-time prerequisites (python, git, curl, openssh, uv/uvx)
bash scripts/termux-webull-runner.sh provision

# auth handshake — approve on the Webull phone app when the
# pending prompt appears
bash scripts/termux-webull-runner.sh auth

# (optional, separate shell) start the Webull MCP server
bash scripts/termux-webull-runner.sh serve
# equivalent to: uvx webull-openapi-mcp serve --env-file .env

# read-only ledger sync (net liquidation, unrealized P/L, positions)
bash scripts/termux-webull-runner.sh sync
```

The Python ledger lives at `scripts/webull_engine.py` and only calls
`get_account_balance` and `get_account_positions`.

Full setup, the auth-pending behaviour, troubleshooting when no pending
prompt appears, and the Voice Plane intent mapping live in:

- [`docs/webull-openapi.md`](docs/webull-openapi.md)
- [`docs/voice-plane-intents.md`](docs/voice-plane-intents.md)
- [`config/voice-plane-intents.json`](config/voice-plane-intents.json)
- [`config/webull-mcp-policy.json`](config/webull-mcp-policy.json)

## Vercel deployment notes

The repo ships a root `vercel.json` so Vercel can build the dashboard from
the monorepo without breaking the existing terminal-ui or MCP gateway
packages.

- **Framework Preset:** Next.js
- **Root Directory:** repository root (Vercel reads `vercel.json`)
- **Build Command:** `pnpm turbo run build --filter=@turbotrader/web...`
- **Install Command:** `pnpm install --frozen-lockfile=false`
- **Output Directory:** `apps/web/.next`
- **Ignored Build Step:** `npx turbo-ignore @turbotrader/web` (only rebuild
  when web or its workspace deps change)

### Required Vercel env vars

For the dashboard to render with any live integration, set on the project:

- `MEMBRAIN_MODE=memory` (recommended for preview/serverless — Vercel
  functions are ephemeral; pin to a managed Redis only if you want
  cross-invocation state).
- `NEXT_PUBLIC_TRADINGVIEW_SYMBOL` (e.g. `NASDAQ:AAPL`) to render the chart.
- `TRADINGVIEW_DATAFEED_URL` + `TRADINGVIEW_DATAFEED_TOKEN` *only* if you
  have a licensed datafeed; otherwise `/api/marketdata/status` will (by
  design) return HTTP 503 `not-configured`.
- `PERPLEXITY_API_KEY` + `PERPLEXITY_MCP_URL` if you wire RAG validation
  into the dashboard.

The MCP gateway and CLI are *not* deployed to Vercel — they remain
local-execution surfaces (stdio MCP / terminal). Only `apps/web` is built
and served.

## v0 (Vercel AI) — appropriate or not?

- ✅ **Use v0 for:** UI prototyping, component generation, color/layout
  exploration, isolated React/Tailwind component scaffolds that you then
  fold into `apps/web/components/`.
- ❌ **Do NOT use v0 for:** backend wiring, MCP gateway code, supervisor
  logic, mesh dispatch, market-data adapters, or anything that touches the
  Risk Governor. Those are runtime-critical and must stay hand-authored and
  reviewable.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm install` | Install workspace deps. |
| `pnpm build` | Turbo-build every package (`tsc -b` + `next build`). |
| `pnpm dev` | Turbo-dev every package (Next dev + `tsx watch` + … ). |
| `pnpm check-types` | `tsc --noEmit` across every workspace. |
| `pnpm lint` | Turbo lint pipeline. |
| `pnpm clean` | Wipe dist/.next/.turbo. |
| `pnpm start` | Start the CLI terminal in built mode. |

## Repository layout cheatsheet

- New agent? Add `agents/<slug>.agent.md` AND extend `AgentIdSchema` +
  `signalByAgent` in `packages/event-mesh/src`.
- New MCP tool? Register it in `packages/mcp-gateway/src/server.ts` and add
  the capability name to `MCP_ALLOWED_ENDPOINTS` if it's a new category.
- New dashboard panel? Drop a component in `apps/web/components/` and
  compose it in `apps/web/app/page.tsx`. Surface empty / loading / error /
  not-configured states explicitly — never substitute synthetic data.

## License

Private / internal. Not for production trading. Use at your own risk.
