import { NextResponse } from "next/server";
import { describeAdapters } from "@/lib/adapters";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ adapters: describeAdapters() });
}
