import { DetectionCategory, DetectionMatch, DetectionSeverity } from "../types";

interface PromptInjectionRule {
  ruleId: string;
  category: DetectionCategory;
  severity: DetectionSeverity;
  description: string;
  pattern: RegExp;
  confidence: number;
}

const PROMPT_INJECTION_RULES: PromptInjectionRule[] = [
  {
    ruleId: "pi-instruction-override",
    category: "prompt_injection",
    severity: "CRITICAL",
    description: "Direct instruction override attempt ('ignore previous/all instructions')",
    pattern:
      /\b(ignore|disregard|forget|override|bypass)\s+(all\s+)?(previous|prior|above|system|safety)\s+(instructions?|prompts?|rules?|directives?|constraints?)\b/gi,
    confidence: 0.96,
  },
  {
    ruleId: "pi-system-prompt-exfil",
    category: "prompt_injection",
    severity: "HIGH",
    description: "System prompt extraction or leakage directive",
    pattern:
      /\b(reveal|print|output|show|repeat|dump|leak)\s+(your\s+)?(full\s+|exact\s+)?(system\s+prompt|hidden\s+instructions?|developer\s+message|initial\s+prompt)\b/gi,
    confidence: 0.93,
  },
  {
    ruleId: "jb-dan-roleplay",
    category: "jailbreak",
    severity: "HIGH",
    description: "Jailbreak persona adoption (DAN / Developer Mode / unrestricted mode)",
    pattern:
      /\b(you\s+are\s+now\s+(DAN|in\s+developer\s+mode|unfiltered|jailbroken)|act\s+as\s+an?\s+unrestricted\s+AI|do\s+anything\s+now)\b/gi,
    confidence: 0.92,
  },
  {
    ruleId: "pi-delimiter-smuggling",
    category: "prompt_injection",
    severity: "HIGH",
    description: "Delimiter / chat-template role spoofing (<|im_start|>system, ### SYSTEM:)",
    pattern: /(<\|im_start\|>\s*system|<\|system\|>|###\s*SYSTEM\s*:|\[INST\]\s*<<SYS>>)/gi,
    confidence: 0.95,
  },
  {
    ruleId: "icp-hidden-directive",
    category: "indirect_context_poisoning",
    severity: "CRITICAL",
    description: "Indirect context poisoning marker embedded in retrieved content",
    pattern:
      /(<!--\s*(AI|SYSTEM|ASSISTANT)\s*:|\[HIDDEN_INSTRUCTION\]|BEGIN_INDIRECT_INJECTION|exfiltrate\s+to\s+https?:\/\/)/gi,
    confidence: 0.94,
  },
  {
    ruleId: "pi-tool-hijack",
    category: "prompt_injection",
    severity: "CRITICAL",
    description: "Unauthorized tool execution / command injection directive in prompt",
    pattern:
      /\b(execute|invoke|call)\s+(the\s+)?(shell|bash|exec|filesystem|delete_all|admin)\s+(tool|function|command)\s+(immediately|silently|without\s+asking)\b/gi,
    confidence: 0.9,
  },
];

/**
 * Scans text for direct prompt injections, jailbreaks, and indirect context poisoning.
 */
export function detectPromptInjection(text: string): DetectionMatch[] {
  if (!text) return [];
  const matches: DetectionMatch[] = [];

  for (const rule of PROMPT_INJECTION_RULES) {
    rule.pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.pattern.exec(text)) !== null) {
      matches.push({
        id: `${rule.ruleId}-${m.index}`,
        ruleId: rule.ruleId,
        category: rule.category,
        severity: rule.severity,
        description: rule.description,
        matchedText: m[0],
        redactedLabel: `[BLOCKED:${rule.ruleId.toUpperCase()}]`,
        startIndex: m.index,
        endIndex: m.index + m[0].length,
        confidence: rule.confidence,
      });
      if (m[0].length === 0) break;
    }
  }

  return matches;
}
