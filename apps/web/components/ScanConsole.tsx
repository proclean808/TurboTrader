"use client";

import { useState } from "react";
import { Panel, Empty, StatusDot } from "./Panel";

type Signal = {
  agentId: string;
  thesis: string;
  signalStrength: number;
  confidence: number;
  freshness: number;
  sourceQuality: number;
  riskPenalty: number;
  latencyMs: number;
};

type Decision = {
  runId: string;
  winningAgent: string;
  score: number;
  risk: "low" | "medium" | "high";
  action: "route" | "reject" | "escalate";
  reason: string;
  signal: Signal;
};

type ScanResult = {
  runId: string;
  decision: Decision;
  signals: Signal[];
};

export function ScanConsole() {
  const [prompt, setPrompt] = useState("");
  const [ticker, setTicker] = useState("");
  const [timeframe, setTimeframe] = useState("intraday");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          ticker: ticker.trim() || undefined,
          timeframe
        })
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.message ?? body.error ?? "scan failed");
      }
      setResult(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "scan failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
      <Panel
        title="Dispatch"
        subtitle="Route a prompt through the supervisor mesh"
        className="xl:col-span-1"
      >
        <form onSubmit={submit} className="space-y-2">
          <label className="block">
            <span className="text-[10px] uppercase tracking-wider text-fg-dim">
              Prompt
            </span>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. scan AAPL for liquidity sweep + macro risk"
              rows={4}
              className="mt-1 w-full rounded border border-bg-border bg-bg-base px-2 py-1.5 text-[12px] text-fg-primary placeholder:text-fg-dim focus:border-accent-cyan focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[10px] uppercase tracking-wider text-fg-dim">
                Ticker
              </span>
              <input
                value={ticker}
                onChange={(e) => setTicker(e.target.value)}
                placeholder="AAPL"
                className="mt-1 w-full rounded border border-bg-border bg-bg-base px-2 py-1.5 text-[12px] text-fg-primary placeholder:text-fg-dim focus:border-accent-cyan focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[10px] uppercase tracking-wider text-fg-dim">
                Timeframe
              </span>
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className="mt-1 w-full rounded border border-bg-border bg-bg-base px-2 py-1.5 text-[12px] text-fg-primary focus:border-accent-cyan focus:outline-none"
              >
                <option value="intraday">intraday</option>
                <option value="swing">swing</option>
                <option value="position">position</option>
              </select>
            </label>
          </div>
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="w-full rounded border border-accent-cyan/40 bg-accent-cyan/10 px-3 py-1.5 text-[12px] font-semibold uppercase tracking-wider text-accent-cyan transition hover:bg-accent-cyan/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "dispatching…" : "dispatch scan"}
          </button>
          {error ? (
            <div className="rounded border border-accent-red/40 bg-accent-red/10 p-2 text-[11px] text-accent-red">
              {error}
            </div>
          ) : null}
        </form>
      </Panel>

      <Panel
        title="Minimax Decision"
        subtitle="Supervisor selection result"
        className="xl:col-span-1"
      >
        {!result ? (
          <Empty>
            No dispatch yet. Submit a prompt to populate the decision panel.
          </Empty>
        ) : (
          <DecisionView decision={result.decision} />
        )}
      </Panel>

      <Panel
        title="Risk Gate"
        subtitle="Mutation gating · paper-only by default"
        className="xl:col-span-1"
      >
        <RiskGate decision={result?.decision ?? null} />
      </Panel>

      <Panel
        title="Event Timeline"
        subtitle="Signals emitted during the most recent run"
        className="xl:col-span-3"
      >
        {!result ? (
          <Empty>
            Event timeline is empty. Dispatch a scan to stream agent signals.
          </Empty>
        ) : (
          <SignalsTable signals={result.signals} winningAgent={result.decision.winningAgent} />
        )}
      </Panel>
    </div>
  );
}

function DecisionView({ decision }: { decision: Decision }) {
  const tone =
    decision.action === "route"
      ? "text-accent-green"
      : decision.action === "escalate"
        ? "text-accent-amber"
        : "text-accent-red";
  return (
    <div className="space-y-2 text-[12px]">
      <div className="flex items-center justify-between">
        <span className="text-fg-dim">winningAgent</span>
        <span className="text-fg-primary">{decision.winningAgent}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-fg-dim">score</span>
        <span className="text-fg-primary">{decision.score.toFixed(4)}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-fg-dim">risk</span>
        <span
          className={
            decision.risk === "low"
              ? "text-accent-green"
              : decision.risk === "medium"
                ? "text-accent-amber"
                : "text-accent-red"
          }
        >
          {decision.risk}
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-fg-dim">action</span>
        <span className={`uppercase ${tone}`}>{decision.action}</span>
      </div>
      <div className="mt-2 rounded border border-bg-border bg-bg-raised p-2 text-fg-muted">
        {decision.reason}
      </div>
      <div className="text-[10px] text-fg-dim">runId: {decision.runId}</div>
    </div>
  );
}

function RiskGate({ decision }: { decision: Decision | null }) {
  const blocked = !decision || decision.action !== "route";
  return (
    <div className="space-y-2 text-[12px]">
      <div className="flex items-center gap-2">
        <StatusDot status={blocked ? "warn" : "ok"} />
        <span className="text-fg-primary">
          {blocked
            ? decision
              ? `Gate is HOLDING · action=${decision.action}`
              : "Gate idle · no dispatch"
            : "Gate is OPEN for paper-route"}
        </span>
      </div>
      <ul className="space-y-1 text-fg-muted">
        <li>• Mutation rights default to <span className="text-accent-red">denied</span> for all sub-agents.</li>
        <li>• Live mutation requires human approval + Risk Governor + MCP allowlist.</li>
        <li>• <code className="text-accent-cyan">broker.place_order</code> and <code className="text-accent-cyan">wallet.transfer</code> are denied by policy.</li>
      </ul>
    </div>
  );
}

function SignalsTable({
  signals,
  winningAgent
}: {
  signals: Signal[];
  winningAgent: string;
}) {
  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full border-collapse text-[12px]">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-wider text-fg-dim">
            <th className="border-b border-bg-border py-1.5 pr-3 font-medium">Agent</th>
            <th className="border-b border-bg-border py-1.5 pr-3 font-medium">Thesis</th>
            <th className="border-b border-bg-border py-1.5 pr-3 font-medium">Signal</th>
            <th className="border-b border-bg-border py-1.5 pr-3 font-medium">Conf</th>
            <th className="border-b border-bg-border py-1.5 pr-3 font-medium">Risk</th>
            <th className="border-b border-bg-border py-1.5 font-medium">Latency</th>
          </tr>
        </thead>
        <tbody>
          {signals.map((s) => (
            <tr
              key={s.agentId}
              className={`border-b border-bg-border/40 ${
                s.agentId === winningAgent ? "bg-accent-cyan/5" : ""
              }`}
            >
              <td className="py-1.5 pr-3 align-top text-fg-primary">
                {s.agentId}
                {s.agentId === winningAgent ? (
                  <span className="ml-2 rounded bg-accent-cyan/20 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-accent-cyan">
                    winner
                  </span>
                ) : null}
              </td>
              <td className="py-1.5 pr-3 align-top text-fg-muted">{s.thesis}</td>
              <td className="py-1.5 pr-3 align-top text-fg-primary">
                {s.signalStrength.toFixed(2)}
              </td>
              <td className="py-1.5 pr-3 align-top text-fg-primary">
                {s.confidence.toFixed(2)}
              </td>
              <td className="py-1.5 pr-3 align-top text-accent-amber">
                {s.riskPenalty.toFixed(2)}
              </td>
              <td className="py-1.5 align-top text-fg-dim">{s.latencyMs}ms</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
