import { z } from "zod";

export const AgentIdSchema = z.enum([
  "supervisor",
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
]);

export type AgentId = z.infer<typeof AgentIdSchema>;

export const AgUiEventTypeSchema = z.enum([
  "RUN_STARTED",
  "STEP_STARTED",
  "TEXT_MESSAGE_CONTENT",
  "TOOL_CALL_START",
  "TOOL_CALL_END",
  "STATE_DELTA",
  "RUN_FINISHED",
  "RUN_ERROR"
]);

export type AgUiEventType = z.infer<typeof AgUiEventTypeSchema>;

export const AgentSignalSchema = z.object({
  runId: z.string(),
  agentId: AgentIdSchema,
  ticker: z.string().optional(),
  thesis: z.string(),
  signalStrength: z.number().min(0).max(1),
  confidence: z.number().min(0).max(1),
  freshness: z.number().min(0).max(1),
  sourceQuality: z.number().min(0).max(1),
  riskPenalty: z.number().min(0).max(1),
  latencyMs: z.number().nonnegative(),
  citations: z.array(z.string()).default([]),
  mutationRequested: z.boolean().default(false),
  humanApprovalRequired: z.boolean().default(false)
});

export type AgentSignal = z.infer<typeof AgentSignalSchema>;

export const SupervisorDecisionSchema = z.object({
  runId: z.string(),
  winningAgent: AgentIdSchema,
  score: z.number(),
  risk: z.enum(["low", "medium", "high"]),
  action: z.enum(["route", "reject", "escalate"]),
  reason: z.string(),
  signal: AgentSignalSchema
});

export type SupervisorDecision = z.infer<typeof SupervisorDecisionSchema>;

export type AgUiEvent<TPayload = unknown> = {
  type: AgUiEventType;
  runId: string;
  timestamp: string;
  source: AgentId | "terminal" | "mcp-gateway";
  payload: TPayload;
};

