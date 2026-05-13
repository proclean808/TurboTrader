// Static agent registry metadata. This is configuration, not market data.
// Runtime signal values are NEVER hard-coded here.

export type AgentRegistryEntry = {
  id: string;
  name: string;
  file: string;
  primaryFunction: string;
  mutationRights: boolean;
};

export const AGENT_REGISTRY: AgentRegistryEntry[] = [
  {
    id: "liquidity-sniper",
    name: "Liquidity Sniper",
    file: "agents/liquidity-sniper.agent.md",
    primaryFunction: "Liquidity sweeps, imbalance detection",
    mutationRights: false
  },
  {
    id: "sentiment-analysis",
    name: "Sentiment Analysis",
    file: "agents/sentiment-analysis.agent.md",
    primaryFunction: "Social/news sentiment compression",
    mutationRights: false
  },
  {
    id: "order-book-validator",
    name: "Order Book Validator",
    file: "agents/order-book-validator.agent.md",
    primaryFunction: "L2/order-book integrity checks",
    mutationRights: false
  },
  {
    id: "macro-catalyst",
    name: "Macro Catalyst",
    file: "agents/macro-catalyst.agent.md",
    primaryFunction: "Fed/CPI/jobs/rates/event risk",
    mutationRights: false
  },
  {
    id: "volatility-sentinel",
    name: "Volatility Sentinel",
    file: "agents/volatility-sentinel.agent.md",
    primaryFunction: "IV/RV/ATR volatility regime",
    mutationRights: false
  },
  {
    id: "news-rag-validator",
    name: "News RAG Validator",
    file: "agents/news-rag-validator.agent.md",
    primaryFunction: "Perplexity MCP validation",
    mutationRights: false
  },
  {
    id: "risk-governor",
    name: "Risk Governor",
    file: "agents/risk-governor.agent.md",
    primaryFunction: "Position/risk/policy gate",
    mutationRights: false
  },
  {
    id: "tape-reader",
    name: "Tape Reader",
    file: "agents/tape-reader.agent.md",
    primaryFunction: "VWAP/tape/flow interpretation",
    mutationRights: false
  },
  {
    id: "execution-sim",
    name: "Execution Sim",
    file: "agents/execution-sim.agent.md",
    primaryFunction: "Paper execution simulation only",
    mutationRights: false
  },
  {
    id: "anomaly-detector",
    name: "Anomaly Detector",
    file: "agents/anomaly-detector.agent.md",
    primaryFunction: "Outlier/spoofing/data anomaly detection",
    mutationRights: false
  }
];
