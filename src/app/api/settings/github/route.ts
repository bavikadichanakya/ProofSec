import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    return NextResponse.json({
      appUrl: process.env.NEXT_PUBLIC_GITHUB_APP_URL || null,
      appId: process.env.NEXT_PUBLIC_GITHUB_APP_ID || null,
      clientId: !!process.env.GITHUB_CLIENT_ID,
      webhookSecret: !!process.env.GITHUB_WEBHOOK_SECRET
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
