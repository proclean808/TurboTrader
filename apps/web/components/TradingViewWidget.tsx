"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  symbol?: string;
};

/**
 * Embeds the public TradingView Advanced Chart widget.
 *
 * This is a UI-only integration: TradingView serves the chart, and no raw
 * market data is ever piped from this widget into the TurboTrader agent mesh.
 * If `symbol` is not configured we render an explicit not-configured state
 * rather than substituting a default.
 */
export function TradingViewWidget({ symbol }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!symbol || !containerRef.current) return;

    const container = containerRef.current;
    container.innerHTML = "";

    const widgetHost = document.createElement("div");
    widgetHost.className = "tradingview-widget-container__widget h-full w-full";
    container.appendChild(widgetHost);

    const script = document.createElement("script");
    script.src =
      "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.type = "text/javascript";
    script.async = true;
    script.onerror = () => setError("Failed to load TradingView script.");
    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol,
      interval: "15",
      timezone: "Etc/UTC",
      theme: "dark",
      style: "1",
      locale: "en",
      enable_publishing: false,
      allow_symbol_change: true,
      hide_top_toolbar: false,
      hide_legend: false,
      withdateranges: true,
      support_host: "https://www.tradingview.com"
    });

    container.appendChild(script);

    return () => {
      container.innerHTML = "";
    };
  }, [symbol]);

  if (!symbol) {
    return (
      <div className="flex h-[420px] items-center justify-center rounded border border-dashed border-bg-border bg-bg-base/40 p-4 text-center text-[12px] text-fg-muted">
        <div className="max-w-md space-y-1">
          <div className="text-fg-primary">TradingView chart not configured.</div>
          <div className="text-fg-dim">
            Set <code className="text-accent-cyan">NEXT_PUBLIC_TRADINGVIEW_SYMBOL</code>{" "}
            (e.g. <code className="text-accent-cyan">NASDAQ:AAPL</code>) to render the
            embedded chart. This integration is chart-only — it does NOT expose raw
            market data to the agent mesh.
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-[420px] items-center justify-center rounded border border-dashed border-accent-red/50 bg-bg-base/40 p-4 text-center text-[12px] text-accent-red">
        {error}
      </div>
    );
  }

  return (
    <div className="tradingview-widget-container h-[420px] w-full" ref={containerRef} />
  );
}
