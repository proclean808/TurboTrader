#!/usr/bin/env python3
"""
TurboTrader — Webull OpenAPI read-only ledger core.

Calls the Webull OpenAPI MCP provider in read-only mode and prints
account balance + positions. No order placement, modification, or
cancellation is performed by this module, by design.

Required environment variables:
  WEBULL_APP_KEY      Webull OpenAPI application key.
  WEBULL_APP_SECRET   Webull OpenAPI application secret.
  WEBULL_ACCOUNT_ID   Webull account identifier (numeric or UUID string).

Optional:
  WEBULL_REGION       Region code (default: "us").
  WEBULL_MCP_BASE_URL Override the Webull MCP/OpenAPI base endpoint when
                      the package's default endpoint is not desired.

The exact import surface of `webull-openapi-mcp` is not pinned to a
specific public API contract here; the loader tries the documented
client entry points and degrades gracefully if a name has changed.
"""

from __future__ import annotations

import json
import os
import sys
from typing import Any


REQUIRED_VARS = ("WEBULL_APP_KEY", "WEBULL_APP_SECRET", "WEBULL_ACCOUNT_ID")


def _require_env() -> dict[str, str]:
    missing = [name for name in REQUIRED_VARS if not os.environ.get(name)]
    if missing:
        raise SystemExit(
            "Missing required Webull env vars: " + ", ".join(missing)
        )
    return {name: os.environ[name] for name in REQUIRED_VARS}


def _load_client(creds: dict[str, str]) -> Any:
    """Instantiate the Webull OpenAPI client.

    Tries the most likely public entry points exposed by
    `webull-openapi-mcp` / the upstream Webull OpenAPI SDK. Raises a
    clear error if no compatible client class is found so that operators
    can pin a version that matches.
    """
    region = os.environ.get("WEBULL_REGION", "us")
    base_url = os.environ.get("WEBULL_MCP_BASE_URL")

    kwargs: dict[str, Any] = {
        "app_key": creds["WEBULL_APP_KEY"],
        "app_secret": creds["WEBULL_APP_SECRET"],
        "region": region,
    }
    if base_url:
        kwargs["base_url"] = base_url

    candidates = (
        ("webull_openapi_mcp", "WebullOpenAPIClient"),
        ("webull_openapi_mcp", "Client"),
        ("webull_openapi", "WebullOpenAPIClient"),
        ("webull_openapi", "Client"),
    )

    last_err: Exception | None = None
    for module_name, attr in candidates:
        try:
            module = __import__(module_name, fromlist=[attr])
            cls = getattr(module, attr)
            return cls(**kwargs)
        except (ImportError, AttributeError, TypeError) as exc:
            last_err = exc
            continue

    raise SystemExit(
        "Could not load a Webull OpenAPI client. Install the provider "
        "package (e.g. `uvx webull-openapi-mcp` or `pip install "
        "webull-openapi-mcp`) and verify the client class name. "
        f"Last loader error: {last_err!r}"
    )


def _coerce(value: Any) -> Any:
    """Best-effort conversion for SDK response objects -> plain dict/list."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, dict):
        return {k: _coerce(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_coerce(v) for v in value]
    for attr in ("model_dump", "to_dict", "dict"):
        fn = getattr(value, attr, None)
        if callable(fn):
            try:
                return _coerce(fn())
            except TypeError:
                continue
    return str(value)


def _get(obj: Any, key: str, default: Any = None) -> Any:
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)


def fetch_balance(client: Any, account_id: str) -> dict[str, Any]:
    fn = getattr(client, "get_account_balance", None)
    if fn is None:
        raise SystemExit(
            "Webull client has no `get_account_balance` — verify provider version."
        )
    return _coerce(fn(account_id=account_id))


def fetch_positions(client: Any, account_id: str) -> list[dict[str, Any]]:
    fn = getattr(client, "get_account_positions", None)
    if fn is None:
        raise SystemExit(
            "Webull client has no `get_account_positions` — verify provider version."
        )
    raw = _coerce(fn(account_id=account_id))
    if isinstance(raw, dict):
        for key in ("positions", "items", "data"):
            if key in raw and isinstance(raw[key], list):
                return raw[key]
        return [raw]
    if isinstance(raw, list):
        return raw
    return []


def _print_balance(balance: dict[str, Any]) -> None:
    net_liq = _get(balance, "net_liquidation", _get(balance, "netLiquidation"))
    upl = _get(
        balance,
        "unrealized_profit_loss",
        _get(balance, "unrealizedProfitLoss", _get(balance, "unrealizedPnl")),
    )
    print("=== Webull Account Balance ===")
    print(f"  net_liquidation        : {net_liq}")
    print(f"  unrealized_profit_loss : {upl}")


def _print_positions(positions: list[dict[str, Any]]) -> None:
    print("=== Webull Positions ===")
    if not positions:
        print("  (no open positions)")
        return
    for pos in positions:
        symbol = _get(pos, "symbol", _get(pos, "ticker"))
        quantity = _get(pos, "quantity", _get(pos, "qty"))
        cost_price = _get(pos, "cost_price", _get(pos, "costPrice"))
        market_value = _get(pos, "market_value", _get(pos, "marketValue"))
        print(
            f"  {symbol}: qty={quantity} cost_price={cost_price} "
            f"market_value={market_value}"
        )


def main() -> int:
    creds = _require_env()
    account_id = creds["WEBULL_ACCOUNT_ID"]

    client = _load_client(creds)

    try:
        balance = fetch_balance(client, account_id)
        positions = fetch_positions(client, account_id)
    except Exception as exc:  # pragma: no cover - surface SDK errors verbatim
        print(f"Webull read-only call failed: {exc!r}", file=sys.stderr)
        return 1

    _print_balance(balance)
    _print_positions(positions)

    if os.environ.get("WEBULL_ENGINE_JSON") == "1":
        json.dump(
            {"balance": balance, "positions": positions},
            sys.stdout,
            indent=2,
            default=str,
        )
        sys.stdout.write("\n")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
