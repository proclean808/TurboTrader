# TurboTrader Agent Execution Mesh

## Runtime Contract

This monorepo runs a hierarchical multi-agent terminal mesh for market-signal analysis, real-time RAG validation, and deterministic supervisor routing.

The system is NOT permitted to place live trades by default.

Live mutation actions require:

1. Explicit human approval
2. Risk Governor approval
3. MCP policy allowlist match
4. Audit event persisted to Redis/MemBrain
5. Supervisor final route approval

## Supervisor

File: `agents/supervisor.agent.md`

Responsibilities:

- Dispatch tasks to sub-agents
- Normalize agent responses into `AgentSignal`
- Run Minimax selection
- Emit AG-UI lifecycle/state/tool events
- Persist session state to Redis/MemBrain
- Gate all external API, code execution, and local DB access through MCP

Selection Formula:

```txt
score =
  signalStrength * 0.35 +
  confidence * 0.25 +
  freshness * 0.15 +
  sourceQuality * 0.15 -
  riskPenalty * 0.20 -
  latencyPenalty * 0.10
```

## Sub-Agent Registry

| Agent | File | Primary Function | Mutation Rights |
| --- | --- | --- | --- |
| Liquidity Sniper | `agents/liquidity-sniper.agent.md` | Liquidity sweeps, imbalance detection | false |
| Sentiment Analysis | `agents/sentiment-analysis.agent.md` | Social/news sentiment compression | false |
| Order Book Validator | `agents/order-book-validator.agent.md` | L2/order-book integrity checks | false |
| Macro Catalyst | `agents/macro-catalyst.agent.md` | Fed/CPI/jobs/rates/event risk | false |
| Volatility Sentinel | `agents/volatility-sentinel.agent.md` | IV/RV/ATR volatility regime | false |
| News RAG Validator | `agents/news-rag-validator.agent.md` | Perplexity MCP validation | false |
| Risk Governor | `agents/risk-governor.agent.md` | Position/risk/policy gate | false |
| Tape Reader | `agents/tape-reader.agent.md` | VWAP/tape/flow interpretation | false |
| Execution Sim | `agents/execution-sim.agent.md` | Paper execution simulation only | false |
| Anomaly Detector | `agents/anomaly-detector.agent.md` | Outlier/spoofing/data anomaly detection | false |

## AG-UI Event Contract

The terminal UI consumes a streaming event bus with these canonical event types:

```txt
RUN_STARTED
STEP_STARTED
TEXT_MESSAGE_CONTENT
TOOL_CALL_START
TOOL_CALL_END
STATE_DELTA
RUN_FINISHED
RUN_ERROR
```

All events must include:

```json
{
  "type": "STATE_DELTA",
  "runId": "uuid",
  "timestamp": "ISO-8601",
  "source": "agent-id",
  "payload": {}
}
```

## State Contract

State is persisted in Redis/MemBrain using:

```txt
session:{runId}:state
session:{runId}:events
agent:{agentId}:last-signal
supervisor:{runId}:decision
```

For local development environments without Docker or Redis, set `MEMBRAIN_MODE=memory` to run the terminal mesh with process-local ephemeral state. Redis remains the default runtime mode.

## MCP Tool Policy

Allowed MCP capabilities:

```txt
mesh.dispatch
mesh.read_state
mesh.write_state
rag.validate
localdb.readonly_query
code.run_allowlisted
```

Denied by default:

```txt
broker.place_order
broker.cancel_order
wallet.transfer
shell.exec_unrestricted
filesystem.write_outside_repo
network.call_unapproved_endpoint
```

## Boot

```bash
pnpm install
docker run --name turbotrader-redis -p 6379:6379 -d redis:7
pnpm turbo run build
pnpm dev
claude
```
