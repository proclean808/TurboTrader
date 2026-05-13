import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Market data adapter boundary.
 *
 * TurboTrader does NOT fabricate prices. TradingView's public widget script
 * is a charting/UI integration only — it does not expose a public raw market
 * data API to the agent mesh. A real raw datafeed requires a licensed
 * TradingView Charting Library / Broker API integration, or a separate
 * licensed market-data vendor.
 *
 * If the relevant env vars are not present, this endpoint fails CLOSED with
 * HTTP 503 so downstream agents/UI surfaces cannot silently substitute fake
 * prices.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol")?.trim();

  if (!symbol) {
    return NextResponse.json(
      { error: "MISSING_SYMBOL", message: "Query param `symbol` is required." },
      { status: 400 }
    );
  }

  const datafeedUrl = process.env.TRADINGVIEW_DATAFEED_URL;
  const datafeedToken = process.env.TRADINGVIEW_DATAFEED_TOKEN;

  if (!datafeedUrl || !datafeedToken) {
    return NextResponse.json(
      {
        status: "not-configured",
        symbol,
        error: "MARKETDATA_ADAPTER_NOT_CONFIGURED",
        message:
          "No licensed market data adapter is configured. Set TRADINGVIEW_DATAFEED_URL and TRADINGVIEW_DATAFEED_TOKEN (licensed TradingView Charting Library / Broker API integration) or wire an alternative market-data vendor. Fake prices are NEVER returned.",
        embeddedWidget: {
          available: Boolean(process.env.NEXT_PUBLIC_TRADINGVIEW_SYMBOL),
          note: "The public TradingView widget can still render a chart in the UI for the configured symbol, but it is a chart-only integration — not a programmatic datafeed for agents."
        }
      },
      { status: 503 }
    );
  }

  // If we get here, an operator has explicitly wired a licensed adapter.
  // We still do not invent data — we forward to the adapter URL and surface
  // its response verbatim (the adapter is responsible for the contract).
  try {
    const response = await fetch(
      `${datafeedUrl}?symbol=${encodeURIComponent(symbol)}`,
      {
        headers: { Authorization: `Bearer ${datafeedToken}` },
        cache: "no-store"
      }
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          status: "adapter-error",
          symbol,
          upstreamStatus: response.status,
          error: "MARKETDATA_ADAPTER_UPSTREAM_ERROR"
        },
        { status: 502 }
      );
    }

    const body = await response.json();
    return NextResponse.json({ status: "ok", symbol, source: "adapter", data: body });
  } catch (err) {
    return NextResponse.json(
      {
        status: "adapter-error",
        symbol,
        error: "MARKETDATA_ADAPTER_FETCH_FAILED",
        message: err instanceof Error ? err.message : "unknown error"
      },
      { status: 502 }
    );
  }
}
