import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { requireAuth } from "@/lib/auth/server";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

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
    const { messages, context } = await req.json();

    if (!messages || messages.length === 0) {
      return NextResponse.json({ error: "No messages provided" }, { status: 400 });
    }

    // Construct the full prompt including the vulnerability context
    const fullContext = `
Here is the context of the vulnerability we are discussing:
Title: ${context?.title}
Severity: ${context?.severity}
Category: ${context?.category}
Description: ${context?.rootCause}
Vulnerable Code:
${context?.unsafeCode}

Recommended Fix:
${context?.recommendedFix}

User Message History:
${messages.map((m: any) => `${m.role === 'user' ? 'Developer' : 'AI Assistant'}: ${m.content}`).join('\n')}
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: fullContext,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.5,
      }
    });

    const aiText = response.text;
    
    return NextResponse.json({
      success: true,
      data: {
        reply: aiText
      }
    });

  } catch (error: any) {
    console.error(JSON.stringify({
      route: "/api/chat",
      message: error.message || "Internal server error",
      stack: error.stack,
      executionStage: "chat_completion"
    }));
    return NextResponse.json({
      error: error.message || "Internal server error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 });
  }
}
