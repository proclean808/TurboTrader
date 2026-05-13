import { NextResponse } from "next/server";
import { AGENT_REGISTRY } from "@/lib/agents";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ agents: AGENT_REGISTRY });
}
