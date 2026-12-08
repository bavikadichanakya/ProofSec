import { NextResponse } from "next/server";
import { requireApiOrSessionAuth } from "@/lib/auth/server";
import { guardrailStore } from "@/lib/guardrails/guardrailStore";
import { WorkflowPolicySchema } from "@/lib/guardrails/types";

export async function GET(req: Request) {
  const auth = await requireApiOrSessionAuth(req);
  if (!auth.ok) return auth.response;

  const policies = await guardrailStore.listPolicies();
  return NextResponse.json({ success: true, policies });
}

export async function PUT(req: Request) {
  const auth = await requireApiOrSessionAuth(req);
  if (!auth.ok) return auth.response;

  const rawBody = await req.json();
  const parsed = WorkflowPolicySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation Error", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const updated = await guardrailStore.upsertPolicy(parsed.data);
  return NextResponse.json({ success: true, policy: updated });
}
