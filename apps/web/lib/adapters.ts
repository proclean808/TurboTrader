// Adapter status is derived from environment configuration ONLY.
// We never fabricate market data, and we never claim an adapter is "live"
// unless the env vars that gate it are present.

export type AdapterStatus = "configured" | "not-configured" | "disabled";

export type AdapterDescriptor = {
  id: string;
  label: string;
  category: "marketdata" | "rag" | "state" | "broker";
  envVars: string[];
  status: AdapterStatus;
  notes: string;
};

function present(value: string | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export function describeAdapters(): AdapterDescriptor[] {
  const env = process.env;

  return [
    {
      id: "tradingview-widget",
      label: "TradingView Embedded Widget",
      category: "marketdata",
      envVars: ["NEXT_PUBLIC_TRADINGVIEW_SYMBOL"],
      status: present(env.NEXT_PUBLIC_TRADINGVIEW_SYMBOL) ? "configured" : "not-configured",
      notes:
        "Public TradingView widget script (charting UI only). Does NOT expose raw market data to the agent mesh."
    },
    {
      id: "tradingview-datafeed",
      label: "TradingView Charting Library / Datafeed (licensed)",
      category: "marketdata",
      envVars: ["TRADINGVIEW_DATAFEED_URL", "TRADINGVIEW_DATAFEED_TOKEN"],
      status:
        present(env.TRADINGVIEW_DATAFEED_URL) && present(env.TRADINGVIEW_DATAFEED_TOKEN)
          ? "configured"
          : "not-configured",
      notes:
        "Requires a licensed TradingView Charting Library / Broker API integration or an external market-data vendor. Not configured = fail-closed."
    },
    {
      id: "perplexity-rag",
      label: "Perplexity MCP (RAG validator)",
      category: "rag",
      envVars: ["PERPLEXITY_API_KEY", "PERPLEXITY_MCP_URL", "PERPLEXITY_MCP_ENABLED"],
      status:
        env.PERPLEXITY_MCP_ENABLED === "true" && present(env.PERPLEXITY_API_KEY)
          ? "configured"
          : env.PERPLEXITY_MCP_ENABLED === "false"
            ? "disabled"
            : "not-configured",
      notes: "Validates news/macro claims. Required for News RAG Validator agent."
    },
    {
      id: "membrain",
      label: "MemBrain (Redis-backed state)",
      category: "state",
      envVars: ["REDIS_URL", "MEMBRAIN_MODE", "MEMBRAIN_NAMESPACE"],
      status:
        env.MEMBRAIN_MODE === "memory"
          ? "configured"
          : present(env.REDIS_URL)
            ? "configured"
            : "not-configured",
      notes:
        "Set MEMBRAIN_MODE=memory for process-local state (dev/preview). Production should point REDIS_URL at a managed Redis."
    },
    {
      id: "broker",
      label: "Broker / Order Router",
      category: "broker",
      envVars: [],
      status: "disabled",
      notes:
        "Live broker mutation is DENIED by default. Requires explicit human approval + Risk Governor + MCP policy allowlist."
    }
  ];
}
