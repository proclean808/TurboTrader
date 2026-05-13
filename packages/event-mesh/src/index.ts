import { nanoid } from "nanoid";
import { MemBrain } from "@turbotrader/cache";
import { AgentSignalSchema, type AgentId, type AgentSignal, type AgUiEvent } from "./types.js";
import { selectMinimax } from "./minimax.js";

export type DispatchInput = {
  ticker?: string;
  prompt: string;
  timeframe?: string;
  context?: Record<string, unknown>;
};

const AGENTS: AgentId[] = [
  "liquidity-sniper",
  "sentiment-analysis",
  "order-book-validator",
  "macro-catalyst",
  "volatility-sentinel",
  "news-rag-validator",
  "risk-governor",
  "tape-reader",
  "execution-sim",
  "anomaly-detector"
];

export class AgentEventMesh {
  private readonly cache: MemBrain;

  constructor(cache = new MemBrain()) {
    this.cache = cache;
  }

  private async emit<TPayload>(event: AgUiEvent<TPayload>): Promise<void> {
    await this.cache.appendEvent(`session:${event.runId}:events`, event);
    await this.cache.publish(`session:${event.runId}:events`, event);
  }

  private event<TPayload>(
    type: AgUiEvent["type"],
    runId: string,
    source: AgUiEvent["source"],
    payload: TPayload
  ): AgUiEvent<TPayload> {
    return {
      type,
      runId,
      source,
      timestamp: new Date().toISOString(),
      payload
    };
  }

  async dispatch(input: DispatchInput): Promise<{
    runId: string;
    signals: AgentSignal[];
    decision: ReturnType<typeof selectMinimax>;
  }> {
    const runId = nanoid();

    await this.emit(this.event("RUN_STARTED", runId, "terminal", input));

    const signals: AgentSignal[] = [];

    for (const agentId of AGENTS) {
      const started = Date.now();

      await this.emit(
        this.event("STEP_STARTED", runId, agentId, {
          agentId,
          ticker: input.ticker,
          timeframe: input.timeframe
        })
      );

      const signal = await this.invokeAgent(agentId, runId, input, Date.now() - started);
      signals.push(signal);

      await this.cache.writeJson(`agent:${agentId}:last-signal`, signal, 3600);

      await this.emit(
        this.event("STATE_DELTA", runId, agentId, {
          agentId,
          signal
        })
      );
    }

    const decision = selectMinimax(runId, signals);

    await this.cache.writeJson(`supervisor:${runId}:decision`, decision, 86400);
    await this.cache.writeJson(`session:${runId}:state`, { input, signals, decision }, 86400);

    await this.emit(
      this.event("TEXT_MESSAGE_CONTENT", runId, "supervisor", {
        content: decision.reason,
        decision
      })
    );

    await this.emit(this.event("RUN_FINISHED", runId, "supervisor", decision));

    return {
      runId,
      signals,
      decision
    };
  }

  private async invokeAgent(
    agentId: AgentId,
    runId: string,
    input: DispatchInput,
    latencyMs: number
  ): Promise<AgentSignal> {
    const base = {
      runId,
      agentId,
      ticker: input.ticker,
      latencyMs,
      citations: [],
      mutationRequested: false,
      humanApprovalRequired: false
    };

    const signalByAgent: Record<AgentId, Omit<AgentSignal, keyof typeof base>> = {
      supervisor: {
        thesis: "Supervisor is not invoked as a sub-agent.",
        signalStrength: 0,
        confidence: 0,
        freshness: 0,
        sourceQuality: 0,
        riskPenalty: 1
      },
      "liquidity-sniper": {
        thesis: "Liquidity scan requested. Awaiting live feed adapter.",
        signalStrength: 0.52,
        confidence: 0.5,
        freshness: 0.6,
        sourceQuality: 0.45,
        riskPenalty: 0.3
      },
      "sentiment-analysis": {
        thesis: "Sentiment compression requires verified news/social adapter.",
        signalStrength: 0.44,
        confidence: 0.46,
        freshness: 0.5,
        sourceQuality: 0.4,
        riskPenalty: 0.25
      },
      "order-book-validator": {
        thesis: "Order book validation requires Level 2 adapter.",
        signalStrength: 0.5,
        confidence: 0.48,
        freshness: 0.55,
        sourceQuality: 0.42,
        riskPenalty: 0.35
      },
      "macro-catalyst": {
        thesis: "Macro event scan queued through RAG validation.",
        signalStrength: 0.47,
        confidence: 0.55,
        freshness: 0.65,
        sourceQuality: 0.6,
        riskPenalty: 0.3
      },
      "volatility-sentinel": {
        thesis: "Volatility regime requires options/ATR adapter.",
        signalStrength: 0.49,
        confidence: 0.5,
        freshness: 0.55,
        sourceQuality: 0.45,
        riskPenalty: 0.32
      },
      "news-rag-validator": {
        thesis: "Real-time RAG validation required before market claim acceptance.",
        signalStrength: 0.58,
        confidence: 0.6,
        freshness: 0.7,
        sourceQuality: 0.68,
        riskPenalty: 0.22
      },
      "risk-governor": {
        thesis: "Risk gate active. Mutation remains blocked pending explicit approval.",
        signalStrength: 0.62,
        confidence: 0.7,
        freshness: 0.8,
        sourceQuality: 0.75,
        riskPenalty: 0.18
      },
      "tape-reader": {
        thesis: "Tape/VWAP read requires live prints adapter.",
        signalStrength: 0.53,
        confidence: 0.52,
        freshness: 0.6,
        sourceQuality: 0.5,
        riskPenalty: 0.28
      },
      "execution-sim": {
        thesis: "Paper execution simulation only. No broker mutation.",
        signalStrength: 0.5,
        confidence: 0.62,
        freshness: 0.58,
        sourceQuality: 0.55,
        riskPenalty: 0.2
      },
      "anomaly-detector": {
        thesis: "No anomaly feed attached. Data-quality status unresolved.",
        signalStrength: 0.4,
        confidence: 0.42,
        freshness: 0.45,
        sourceQuality: 0.4,
        riskPenalty: 0.38
      }
    };

    return AgentSignalSchema.parse({
      ...base,
      ...signalByAgent[agentId]
    });
  }

  async readState(runId: string): Promise<unknown> {
    return this.cache.readJson(`session:${runId}:state`);
  }
}

