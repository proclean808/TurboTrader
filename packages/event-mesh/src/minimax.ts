import type { AgentSignal, SupervisorDecision } from "./types.js";

function latencyPenalty(latencyMs: number): number {
  return Math.min(latencyMs / 5000, 1);
}

function classifyRisk(signal: AgentSignal): "low" | "medium" | "high" {
  if (signal.mutationRequested || signal.riskPenalty >= 0.75) return "high";
  if (signal.riskPenalty >= 0.4) return "medium";
  return "low";
}

export function scoreSignal(signal: AgentSignal): number {
  const raw =
    signal.signalStrength * 0.35 +
    signal.confidence * 0.25 +
    signal.freshness * 0.15 +
    signal.sourceQuality * 0.15 -
    signal.riskPenalty * 0.2 -
    latencyPenalty(signal.latencyMs) * 0.1;

  return Number(Math.max(0, Math.min(1, raw)).toFixed(4));
}

export function selectMinimax(runId: string, signals: AgentSignal[]): SupervisorDecision {
  if (!signals.length) {
    throw new Error("MINIMAX_NO_SIGNALS");
  }

  const ranked = signals
    .map((signal) => ({
      signal,
      score: scoreSignal(signal),
      risk: classifyRisk(signal)
    }))
    .sort((a, b) => b.score - a.score);

  const winner = ranked[0];

  if (!winner) {
    throw new Error("MINIMAX_EMPTY_RANKING");
  }

  if (winner.signal.mutationRequested) {
    return {
      runId,
      winningAgent: winner.signal.agentId,
      score: winner.score,
      risk: "high",
      action: "escalate",
      reason: "Mutation requested. Human approval required.",
      signal: winner.signal
    };
  }

  if (winner.risk === "high") {
    return {
      runId,
      winningAgent: winner.signal.agentId,
      score: winner.score,
      risk: "high",
      action: "reject",
      reason: "Risk penalty exceeded supervisor threshold.",
      signal: winner.signal
    };
  }

  return {
    runId,
    winningAgent: winner.signal.agentId,
    score: winner.score,
    risk: winner.risk,
    action: "route",
    reason: "Highest minimax-adjusted signal selected.",
    signal: winner.signal
  };
}

