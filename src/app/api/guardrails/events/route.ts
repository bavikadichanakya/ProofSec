import { NextResponse } from "next/server";
import { requireApiOrSessionAuth } from "@/lib/auth/server";
import { guardrailStore } from "@/lib/guardrails/guardrailStore";

export async function GET(req: Request) {
  const auth = await requireApiOrSessionAuth(req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit") || 50)));
  const action = url.searchParams.get("action") || undefined;

  const events = await guardrailStore.listEvents(limit, action);
  return NextResponse.json({ success: true, count: events.length, events });
}
