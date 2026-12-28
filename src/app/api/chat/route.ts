import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/server";
import { getEnv, requireGeminiKey } from "@/lib/env";
import { fetchWithTimeout } from "@/lib/resilience/circuitBreaker";
import { logger } from "@/lib/logger";

const ChatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.string().min(1),
        content: z.string().min(1),
      })
    )
    .min(1, "At least one message is required"),
  context: z
    .object({
      title: z.string().optional(),
      severity: z.string().optional(),
      category: z.string().optional(),
      rootCause: z.string().optional(),
      unsafeCode: z.string().optional(),
      recommendedFix: z.string().optional(),
    })
    .optional(),
});

const SYSTEM_PROMPT = `
You are an expert Application Security Engineer acting as an AI Assistant within the ProofSec platform. 
You are chatting with a developer about a specific security vulnerability detected in their code.
You will be provided with the context of the vulnerability.
Answer their questions clearly, concisely, and accurately.
Provide code examples if they ask for how to fix it or write tests.
If they ask to "Explain like I'm a beginner", use simple analogies.
`;

export async function POST(req: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await req.json();
    const parsed = ChatRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.issues },
        { status: 400 }
      );
    }

    const { messages, context } = parsed.data;

    if (process.env.AI_PROVIDER === "local") {
      const env = getEnv();
      const baseUrl = (env.LOCAL_AI_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (env.LOCAL_API_TOKEN) {
        headers["X-ProofSec-Token"] = env.LOCAL_API_TOKEN;
      }

      const lastUserMessage = [...messages].reverse().find((m) => m.role === "user")?.content ?? messages[messages.length - 1].content;
      const res = await fetchWithTimeout(
        `${baseUrl}/chat`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            message: lastUserMessage,
            finding: context ?? null,
          }),
        },
        90_000
      );

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`Local Cyber-RAG /chat failed (HTTP ${res.status}): ${errText}. Start it with: python api_server.py`);
      }

      const data = (await res.json()) as { reply?: string; sources?: string[] };
      const reply = data.reply ?? "";
      const sources = Array.isArray(data.sources) ? data.sources : [];
      return NextResponse.json({
        success: true,
        reply,
        sources,
        data: { reply, sources },
      });
    }

    const ai = new GoogleGenAI({ apiKey: requireGeminiKey() });

    const fullContext = `
Here is the context of the vulnerability we are discussing:
Title: ${context?.title ?? "N/A"}
Severity: ${context?.severity ?? "N/A"}
Category: ${context?.category ?? "N/A"}
Description: ${context?.rootCause ?? "N/A"}
Vulnerable Code:
${context?.unsafeCode ?? "N/A"}

Recommended Fix:
${context?.recommendedFix ?? "N/A"}

User Message History:
${messages.map((m) => `${m.role === "user" ? "Developer" : "AI Assistant"}: ${m.content}`).join("\n")}
`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: fullContext,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.5,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        reply: response.text,
      },
    });
  } catch (error: unknown) {
    logger.error("Chat completion error", error, { route: "/api/chat" });
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
