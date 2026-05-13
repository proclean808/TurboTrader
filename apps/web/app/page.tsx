import { AgentRegistry } from "@/components/AgentRegistry";
import { AdapterStatusCards } from "@/components/AdapterStatusCards";
import { ScanConsole } from "@/components/ScanConsole";
import { TradingViewWidget } from "@/components/TradingViewWidget";
import { Panel } from "@/components/Panel";

export const dynamic = "force-dynamic";

export default function Page() {
  const symbol = process.env.NEXT_PUBLIC_TRADINGVIEW_SYMBOL;

  return (
    <main className="mx-auto max-w-[1600px] space-y-3 p-3 lg:p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-bg-border pb-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg-primary">
            TurboTrader <span className="text-fg-dim">/</span>{" "}
            <span className="text-accent-cyan">Agent Terminal</span>
          </h1>
          <p className="mt-1 text-[12px] text-fg-muted">
            Hierarchical multi-agent execution mesh · paper-only by default · live
            mutation gated by Risk Governor + human approval
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-fg-dim">
          <span>
            mode: <span className="text-fg-primary">{process.env.MEMBRAIN_MODE ?? "redis"}</span>
          </span>
          <span>
            node: <span className="text-fg-primary">{process.version}</span>
          </span>
        </div>
      </header>

      <ScanConsole />

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        <Panel
          title="TradingView Chart"
          subtitle="UI integration only · not a programmatic datafeed"
          className="xl:col-span-2"
        >
          <TradingViewWidget symbol={symbol} />
        </Panel>

        <div className="xl:col-span-1">
          <AgentRegistry />
        </div>
      </div>

      <AdapterStatusCards />

      <footer className="border-t border-bg-border pt-3 text-[11px] text-fg-dim">
        TurboTrader does NOT fabricate prices, signals, or news. Any panel showing
        empty / loading / not-configured state means the corresponding adapter is
        unwired — by design. Configure adapters via env vars to surface live data.
      </footer>
    </main>
  );
}
