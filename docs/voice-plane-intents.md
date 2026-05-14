# Voice Plane intent → Webull tool mapping

TurboTrader's Voice Plane intents are mapped to Webull OpenAPI tools by
`config/voice-plane-intents.json`. This document explains the mapping
and the policy posture around order intents.

## Read-only intents

| Voice Plane intent | Webull OpenAPI tool | Notes |
| --- | --- | --- |
| `portfolio.balance` | `get_account_balance` | Returns net liquidation, unrealized P/L, cash, buying power. |
| `portfolio.positions` | `get_account_positions` | Returns per-symbol quantity, cost price, market value. |
| `market.snapshot` | `get_stock_snapshot` | Per-symbol last price / quote snapshot. |

These intents are safe to expose to the supervisor mesh without
additional gating. They do not mutate broker state.

## Order intents (DISABLED BY DEFAULT)

Voice Plane order intents (e.g. `order.place`, `order.cancel`,
`order.replace`) are **not enabled** by this integration. The MCP
gateway policy lists `broker.place_order`, `broker.cancel_order`, and
`broker.replace_order` as denied. Any voice-plane utterance that maps
to an order intent must short-circuit at the supervisor with a
"requires-human-approval" response.

### Order schema reference (for future enablement only)

For options orders, Webull's 2026 OpenAPI surface expects a
`position_intent` field on each leg. The accepted values are:

- `OPEN` — open a new position.
- `CLOSE` — close an existing position.
- `OPENING` / `CLOSING` — synonym variants in some provider versions.

The shape of an options-leg order is roughly:

```jsonc
{
  "account_id": "string",
  "symbol": "string",          // root underlying
  "instrument_type": "OPTION",
  "side": "BUY" | "SELL",
  "order_type": "LIMIT" | "MARKET" | "STOP" | "STOP_LIMIT",
  "time_in_force": "DAY" | "GTC" | "IOC" | "FOK",
  "quantity": "number",
  "limit_price": "number?",
  "stop_price": "number?",
  "legs": [
    {
      "option_symbol": "string", // OCC-format option symbol
      "side": "BUY" | "SELL",
      "quantity": "number",
      "position_intent": "OPEN" | "CLOSE"
    }
  ]
}
```

**Execution is disabled.** This schema is documented so that a future
order-enablement PR can implement the Risk Governor path without
re-deriving it. Adding execution requires:

1. A Risk Governor pre-flight check (sizing, daily loss limits,
   options-approval level).
2. Human approval per `AGENTS.md`.
3. An explicit MCP policy update moving `broker.place_order` out of the
   denied set and onto an allowlist gated by `MCP_ALLOWED_ENDPOINTS`.
4. An audit event persisted to `session:{runId}:events` with the full
   intent payload and the approval chain.
