import { NextResponse } from "next/server";
import { AgentEventMesh } from "@turbotrader/event-mesh";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const mesh = new AgentEventMesh();

export async function POST(request: Request) {
  let body: { ticker?: string; timeframe?: string; prompt?: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON", message: "Body must be valid JSON." },
      { status: 400 }
    );
  }

  const prompt = body.prompt?.trim();
  if (!prompt) {
    return NextResponse.json(
      { error: "MISSING_PROMPT", message: "`prompt` is required." },
      { status: 400 }
    );
  }

  try {
    const result = await mesh.dispatch({
      ticker: body.ticker,
      timeframe: body.timeframe ?? "intraday",
      prompt
    });

    return NextResponse.json({
      runId: result.runId,
      decision: result.decision,
      signals: result.signals
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "MESH_DISPATCH_FAILED",
        message: err instanceof Error ? err.message : "unknown error"
      },
      { status: 500 }
    );
  }
}
