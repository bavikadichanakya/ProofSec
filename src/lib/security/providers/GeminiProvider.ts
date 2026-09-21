import { AIProvider, AIAnalysis } from "./AIProvider";
import { VerifiedEvidence } from "../context/AnalysisContext";
import { GoogleGenAI } from "@google/genai";

export class GeminiProvider implements AIProvider {
    private ai: any;

    async initialize(): Promise<void> {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) throw new Error("GEMINI_API_KEY is missing");
        this.ai = new GoogleGenAI({ apiKey });
    }

    private async openRouterFallback(prompt: string): Promise<string> {
        const apiKey = process.env.OPENROUTER_API_KEY;
        if (!apiKey) throw new Error("OPENROUTER_API_KEY is missing");
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                "HTTP-Referer": "http://localhost:3000",
                "X-Title": "ProofSec XAI"
            },
            body: JSON.stringify({
                model: "google/gemini-1.5-flash",
                max_tokens: 8000,
                messages: [{ role: "user", content: prompt }]
            })
        });
        
        if (!res.ok) {
            const errBody = await res.text();
            throw new Error(`OpenRouter Error: ${res.status} ${res.statusText} - ${errBody}`);
        }
        
        const data = await res.json();
        const content = data.choices[0]?.message?.content;
        if (!content) throw new Error("Empty response from OpenRouter");
        return content;
    }

    async analyze(input: VerifiedEvidence[]): Promise<AIAnalysis[]> {
        if (!input.length) return [];
        
        const promptContext = JSON.stringify(input.map(e => ({
           rule: e.rawResult.ruleId,
           file: e.rawResult.file,
           line: e.rawResult.line,
           snippet: e.rawResult.snippet,
           message: e.rawResult.message
        })), null, 2);

        const prompt = `
You are a strict, highly technical Senior Application Security Engineer performing a secure code review.
You are given verified evidence of potential vulnerabilities.
Adopt a rigorous vulnerability-focused tone. Do NOT discuss code style, performance, or general bugs unless they directly lead to an exploitable security vulnerability.
Focus entirely on the exploitability, root cause, and remediation of the security defect.
For each finding, provide a structured analysis.
Return ONLY a valid JSON array of objects, with each object matching this structure exactly:
{
  "semanticExplanation": "string (Why this vulnerability exists conceptually)",
  "engineeringRootCause": "string (The technical mistake in the code)",
  "attackPath": [{ "step": "string", "description": "string" }],
  "impact": "string",
  "remediation": {
    "currentCode": "string (The vulnerable snippet)",
    "secureReplacement": "string (The secure code snippet to replace it)",
    "rationale": "string (Why the replacement fixes the issue)",
    "secureCodingPrinciple": "string (e.g., Input Validation, Parameterized Queries)",
    "relatedCWE": "string (e.g., CWE-89)"
  }
}
Ensure the array length exactly matches the number of findings provided. Do not include markdown formatting or backticks around the JSON.

Findings to analyze:
${promptContext}
`;
        
        let text = "";
        try {
            const response = await this.ai.models.generateContent({
                model: "gemini-3.6-flash",
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    temperature: 0.2,
                }
            });
            text = response.text;
        } catch (error: any) {
            console.warn(`[GeminiProvider] Primary API failed during analyze: ${error.message}. Attempting OpenRouter Fallback...`);
            text = await this.openRouterFallback(prompt);
        }

        if (!text) throw new Error("Empty response from AI");

        const cleanJsonText = text.replace(/```json\n?|\n?```/g, '').trim();
        const results = JSON.parse(cleanJsonText) as AIAnalysis[];
        return results;
    }

    async discoverVulnerabilities(code: string, fileName: string): Promise<any[]> {
        if (!code.trim()) return [];

        const prompt = `
You are a strict, highly technical Senior Application Security Engineer performing a secure code review.
Analyze the following source code and find all distinct security vulnerabilities.
Adopt a rigorous vulnerability-focused tone. Your ONLY objective is to discover exploitable security vulnerabilities.
Do NOT report code smells, stylistic issues, performance problems, or general bugs.
If a vulnerability is found, describe it using a sharp, technical security tone.
Look for: SQL Injection, Command Injection, Path Traversal, Reflected XSS, Hardcoded Secrets, Weak Authentication, Broken Access Control, Information Disclosure, etc.

Return ONLY a valid JSON array of objects, with each object matching this structure exactly:
{
  "engine": "Gemini-Fallback",
  "ruleId": "string (e.g. sql-injection)",
  "file": "${fileName}",
  "line": number (the exact line number where the vulnerability occurs),
  "message": "string (brief description of the vulnerability)",
  "cwe": "string",
  "owaspCategory": "string",
  "confidence": "High" | "Medium" | "Low",
  "source": "AI_DISCOVERED"
}
If no vulnerabilities are found, return []. Do not include markdown formatting or backticks around the JSON.

Source Code:
<source_code>
${code}
</source_code>
`;
        
        try {
            let text = "";
            try {
                const response = await this.ai.models.generateContent({
                    model: "gemini-3.6-flash",
                    contents: prompt,
                    config: {
                        responseMimeType: "application/json",
                        temperature: 0.1,
                    }
                });
                text = response.text;
            } catch (error: any) {
                console.warn(`[GeminiProvider] Primary API failed during discoverVulnerabilities: ${error.message}. Attempting OpenRouter Fallback...`);
                text = await this.openRouterFallback(prompt);
            }

            if (!text) return [];

            const cleanJsonText = text.replace(/```json\n?|\n?```/g, '').trim();
            const results = JSON.parse(cleanJsonText);
            return results.map((r: any) => ({ ...r, source: "AI_DISCOVERED" }));
        } catch (error) {
            console.error("AI Fallback Scan Error:", error);
            return [];
        }
    }

    async dispose(): Promise<void> {}
}
