#!/usr/bin/env node
import { Command } from "commander";
import { AgentEventMesh } from "@turbotrader/event-mesh";

const program = new Command();
const mesh = new AgentEventMesh();

program
  .name("turbotrader-terminal")
  .description("TurboTrader hierarchical multi-agent execution terminal")
  .version("0.1.0");

program
  .command("scan")
  .description("Dispatch a ticker or market prompt through the agent mesh")
  .option("-t, --ticker <ticker>", "Ticker symbol")
  .option("-f, --timeframe <timeframe>", "Timeframe", "intraday")
  .argument("<prompt...>", "Dispatch prompt")
  .action(async (promptParts: string[], options: { ticker?: string; timeframe: string }) => {
    const prompt = promptParts.join(" ");
    const result = await mesh.dispatch({
      ticker: options.ticker,
      timeframe: options.timeframe,
      prompt
    });

    console.log(JSON.stringify(result.decision, null, 2));
  });

await program.parseAsync(process.argv);

