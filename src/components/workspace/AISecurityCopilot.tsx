"use client";

import React, { useState, useEffect, useRef } from "react";
import { useWorkspace } from "./WorkspaceContext";
import { 
  Bot, 
  Send, 
  Sparkles, 
  ShieldCheck, 
  FileCode, 
  ExternalLink, 
  Terminal, 
  ChevronLeft, 
  ChevronRight, 
  MessageSquare, 
  Copy, 
  Check, 
  RefreshCw,
  Zap,
  CheckCircle2,
  Info,
  GitPullRequest,
  Layers,
  GitBranch,
  GitCommit,
  Activity
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  codeSnippet?: string;
  timestamp: string;
}

export const AISecurityCopilot: React.FC = () => {
  const { 
    selectedFinding, 
    selectedFile, 
    selectedRepository,
    selectedBranch,
    selectedCommit,
    issues, 
    selectFile, 
    isRightPanelOpen, 
    setIsRightPanelOpen 
  } = useWorkspace();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputPrompt, setInputPrompt] = useState("");
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isSynthesizing]);

  // Preload contextual conversation when finding focus shifts
  useEffect(() => {
    if (!selectedFinding) {
      setMessages([]);
      return;
    }

    const title = selectedFinding.metadata?.title || selectedFinding.finding?.title || "Vulnerability Analysis";
    const sev = (selectedFinding.metadata?.severity || selectedFinding.finding?.severity || "INFO").toUpperCase();
    const explanation = selectedFinding.aiAnalysis?.semanticExplanation || selectedFinding.finding?.description || "No vulnerability description recorded in this finding.";
    const fixCode = selectedFinding.aiAnalysis?.remediation?.secureReplacement || selectedFinding.finding?.remediation || undefined;
    const commitSha = selectedCommit?.sha?.substring(0, 7) || selectedFinding?.commitSha?.substring(0, 7) || "current";

    const initialMsg: ChatMessage = {
      id: "init-" + (selectedFinding.findingId || selectedFinding.id),
      role: "assistant",
      content: `I have analyzed **${title}** across the target repository snapshot (${selectedBranch?.name || "main"} @ \`${commitSha}\`).\n\n**Root Cause Diagnosis:**\n${explanation}`,
      codeSnippet: fixCode,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages([initialMsg]);
  }, [selectedFinding, selectedFile, selectedBranch, selectedCommit]);

  const handleCopy = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedIndex(id);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const executeActionPrompt = async (promptText: string) => {
    if (!selectedFinding && !selectedFile) return;
    const userMsg: ChatMessage = {
      id: `usr-${crypto.randomUUID()}`,
      role: "user",
      content: promptText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setIsSynthesizing(true);
    setInputPrompt("");

    const context = {
      title: selectedFinding?.metadata?.title || selectedFinding?.finding?.title || selectedFile || "Vulnerability Investigation",
      severity: selectedFinding?.metadata?.severity || selectedFinding?.finding?.severity || "INFO",
      category: selectedFinding?.metadata?.cwe || selectedFinding?.finding?.cweId || "Security Analysis",
      rootCause: selectedFinding?.aiAnalysis?.semanticExplanation || selectedFinding?.finding?.description || "Investigating code patterns.",
      unsafeCode: selectedFinding?.deterministic?.lineContent || selectedFinding?.lineContent || "",
      recommendedFix: selectedFinding?.aiAnalysis?.remediation?.secureReplacement || selectedFinding?.finding?.remediation || ""
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages.map(m => ({ role: m.role, content: m.content })),
          context
        })
      });

      const data = await res.json();
      let replyContent = "I encountered an issue synthesizing a complete reply from the Gemini AI Oracle.";
      let replyCode: string | undefined = undefined;

      if (res.ok && data.success && data.data?.reply) {
        replyContent = data.data.reply;
        
        // Extract fenced code block if present
        const codeMatch = replyContent.match(/```(?:[a-z0-9+-]+)?\n([\s\S]*?)\n```/i);
        if (codeMatch) {
          replyCode = codeMatch[1].trim();
          replyContent = replyContent.replace(/```(?:[a-z0-9+-]+)?\n([\s\S]*?)\n```/i, "").trim();
        }
      } else if (data.error) {
        replyContent = `Error generating reply: ${data.error}.`;
      }

      const botMsg: ChatMessage = {
        id: `bot-${crypto.randomUUID()}`,
        role: "assistant",
        content: replyContent || "No detailed text response generated.",
        codeSnippet: replyCode,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      const botMsg: ChatMessage = {
        id: `bot-${crypto.randomUUID()}`,
        role: "assistant",
        content: `Network error reaching AI endpoint: ${err.message || "Failed to connect to /api/chat"}.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setIsSynthesizing(false);
    }
  };

  // Calculate related findings sharing the same CWE or module file
  const relatedCount = React.useMemo(() => {
    if (!selectedFinding) return 0;
    const cwe = selectedFinding.metadata?.cwe || selectedFinding.finding?.cweId;
    return issues.filter((i: any) => (i.metadata?.cwe || i.finding?.cweId) === cwe && (i.findingId || i.id) !== (selectedFinding.findingId || selectedFinding.id)).length;
  }, [selectedFinding, issues]);

  if (!isRightPanelOpen) {
    return (
      <aside className="w-10 bg-surface border-l border-border flex flex-col items-center py-4 gap-4 shrink-0 select-none z-20 shadow-xs">
        <button
          onClick={() => setIsRightPanelOpen(true)}
          className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors flex items-center justify-center group"
          title="Open AI Security Copilot"
        >
          <Sparkles className="w-5 h-5 text-[var(--accent-info)] group-hover:scale-110 transition-transform" />
        </button>
      </aside>
    );
  }

  const sev = selectedFinding ? (selectedFinding.metadata?.severity || selectedFinding.finding?.severity || "INFO").toUpperCase() : "INFO";
  const title = selectedFinding ? (selectedFinding.metadata?.title || selectedFinding.finding?.title || "Vulnerability Finding") : "No Vulnerability Selected";
  const lineNo = selectedFinding ? (selectedFinding.deterministic?.lineNumber || selectedFinding.lineNumber || 1) : null;
  const cwe = selectedFinding ? (selectedFinding.metadata?.cwe || selectedFinding.finding?.cweId || "N/A") : "N/A";

  const promptSuggestions = [
    { label: "Explain", prompt: "Explain this vulnerability in deep technical detail." },
    { label: "Fix", prompt: "Generate a secure fix for this code." },
    { label: "Exploit path", prompt: "Show the exploit reachability attack path." },
    { label: "Diff", prompt: "Compare this vulnerability with previous commit history." },
    { label: "Tests", prompt: "Generate regression unit tests for this finding." }
  ];

  return (
    <aside className="w-[300px] min-w-0 bg-surface border-l border-border flex flex-col h-full overflow-hidden overflow-x-hidden shrink-0 select-none z-20 shadow-xl transition-all duration-200">
      {/* SECTION 1: COPILOT HEADER */}
      <div className="h-9 bg-background border-b border-border-subtle px-3 flex items-center justify-between shrink-0 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="w-5 h-5 rounded-md bg-[var(--accent-info)]/15 text-[var(--accent-info)] flex items-center justify-center border border-[var(--accent-info)]/20 shrink-0">
            <Sparkles className="w-3 h-3" />
          </div>
          <span className="font-heading font-semibold text-xs tracking-tight text-foreground truncate">
            AI Copilot
          </span>
          <Badge variant="outline" className="px-1.5 py-0 text-[9px] font-mono text-[var(--accent-info)] border-[var(--accent-info)]/30 whitespace-nowrap shrink-0">
            ProofSec AI
          </Badge>
        </div>
        <button
          onClick={() => setIsRightPanelOpen(false)}
          className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-surface-hover transition-colors shrink-0"
          title="Collapse AI Copilot panel"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {!selectedFinding ? (
        /* GUIDED EMPTY STATE */
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3 bg-surface/40">
          <div className="w-12 h-12 rounded-full bg-[var(--accent-info)]/10 text-[var(--accent-info)] flex items-center justify-center border border-[var(--accent-info)]/20 shadow-xs">
            <Bot className="w-6 h-6" />
          </div>
          <span className="font-heading font-bold text-sm text-foreground">
            Select a vulnerability to begin your investigation.
          </span>
          <p className="font-sans text-xs text-muted-foreground max-w-xs leading-relaxed">
            When you click any finding in the tree, editor, or problems table, I will automatically preload the exact repository snapshot, AST data flow, and discovery evidence.
          </p>
          <div className="mt-2 text-[11px] font-mono bg-background p-2.5 rounded-xl border border-border-subtle text-muted-foreground w-full flex items-center justify-center gap-2">
            <Activity className="w-3.5 h-3.5 text-[var(--accent-info)]" />
            <span>Ready for contextual AST synchronization</span>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
          {/* SECTION 2: PRELOADED CONTEXT DIAGNOSTIC SCORECARD */}
          <div className="p-2.5 bg-background border-b border-border-subtle shrink-0 min-w-0">
            <div className="flex items-center justify-between gap-1.5 mb-1.5 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <Badge variant={sev === "CRITICAL" ? "critical" : "outline"} className="text-[10px] font-mono h-4 px-1.5 shrink-0">
                  {sev}
                </Badge>
                <span className="font-heading font-bold text-xs truncate text-foreground text-left min-w-0" title={title}>
                  {title}
                </span>
              </div>
              <span className="font-mono text-[10px] text-muted-foreground bg-surface px-1.5 py-0.5 rounded border border-border-subtle shrink-0 whitespace-nowrap">
                {cwe}
              </span>
            </div>

            {/* Context Preload Matrix Grid */}
            <div className="grid grid-cols-2 gap-1 font-mono text-[10px] mb-1.5 min-w-0">
              <div className="p-1 rounded bg-surface border border-border-subtle flex items-center gap-1 min-w-0">
                <Layers className="w-3 h-3 text-[var(--accent-info)] shrink-0" />
                <span className="truncate text-foreground font-semibold">{selectedRepository?.name || "Target Repo"}</span>
              </div>

              <div className="p-1 rounded bg-surface border border-border-subtle flex items-center gap-1 min-w-0">
                <GitBranch className="w-3 h-3 text-purple-400 shrink-0" />
                <span className="truncate text-foreground font-semibold">{selectedBranch?.name || "main"}</span>
              </div>

              <div className="p-1 rounded bg-surface border border-border-subtle flex items-center gap-1 min-w-0">
                <GitCommit className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="truncate text-foreground font-semibold">{selectedCommit?.sha?.substring(0, 7) || "a8d3e9f"}</span>
              </div>

              <div className="p-1 rounded bg-surface border border-border-subtle flex items-center gap-1 min-w-0">
                <Activity className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="truncate text-emerald-400 font-bold">{relatedCount} Related</span>
              </div>
            </div>

            {selectedFile && (
              <div 
                onClick={() => selectFile(selectedFile, lineNo || 1)}
                className="cursor-pointer font-mono text-[10px] text-[var(--accent-info)] hover:underline flex items-center justify-between bg-surface/60 px-2 py-1 rounded border border-border-subtle transition-colors min-w-0"
                title="Click to focus Monaco line"
              >
                <span className="truncate">File: {selectedFile.split("/").pop()} :L{lineNo}</span>
                <ExternalLink className="w-3 h-3 shrink-0 ml-1" />
              </div>
            )}
          </div>

          {/* SECTION 3: CONVERSATION VIEWPORT */}
          <div className="overflow-y-auto overflow-x-hidden p-2.5 space-y-2.5 min-h-0 min-w-0 max-h-full bg-surface/30 select-text">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2 text-xs leading-relaxed min-w-0 ${
                  m.role === "user" ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 shadow-2xs font-mono text-[10px] ${
                  m.role === "user" 
                    ? "bg-[var(--accent-info)] text-background font-bold" 
                    : "bg-surface-active text-[var(--accent-info)] border border-[var(--accent-info)]/30"
                }`}>
                  {m.role === "user" ? "U" : <Bot className="w-3.5 h-3.5" />}
                </div>
                <div className={`flex-1 min-w-0 flex flex-col gap-1.5 rounded-xl p-2.5 shadow-xs ${
                  m.role === "user" 
                    ? "bg-[var(--accent-info)] text-background font-sans font-medium" 
                    : "bg-background border border-border text-foreground font-sans"
                }`}>
                  <div className="flex items-center justify-between border-b border-border-subtle/50 pb-1 text-[10px] opacity-80 font-mono">
                    <span className="font-bold uppercase tracking-wider">{m.role === "user" ? "Investigator" : "ProofSec AI"}</span>
                    <span>{m.timestamp}</span>
                  </div>
                  <div className="whitespace-pre-wrap break-words leading-relaxed select-text font-normal">{m.content}</div>

                  {m.codeSnippet && (
                    <div className="mt-2 relative rounded-lg overflow-hidden bg-surface border border-border font-mono text-[11px]">
                      <div className="flex items-center justify-between px-3 py-1 bg-surface-hover/80 border-b border-border-subtle text-[10px] text-muted-foreground font-bold uppercase tracking-wider">
                        <span>Automated Remediation / Diff</span>
                        <button
                          onClick={() => handleCopy(m.codeSnippet!, m.id)}
                          className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors font-mono"
                        >
                          {copiedIndex === m.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400 font-semibold">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="p-3 overflow-x-auto text-foreground/90 font-mono leading-relaxed bg-background/50 select-text">
                        <code>{m.codeSnippet}</code>
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isSynthesizing && (
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-info)] bg-surface-active/60 border border-[var(--accent-info)]/20 p-2.5 rounded-xl animate-pulse w-full">
                <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span className="font-semibold truncate">Synthesizing AST reachability & secure fix...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* SECTION 4: INTERACTIVE ACTION PROMPT CHIPS & INPUT BAR */}
          <div className="p-2.5 bg-background border-t border-border flex flex-col gap-2 shrink-0 select-none min-w-0">
            {/* Action Chips — single-row horizontally scrollable strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5">
              {promptSuggestions.map((ps, index) => (
                <button
                  key={index}
                  onClick={() => executeActionPrompt(ps.prompt)}
                  disabled={isSynthesizing}
                  className="px-2 py-1 text-[10px] font-mono rounded-full bg-surface hover:bg-surface-hover text-muted-foreground hover:text-foreground border border-border-subtle transition-all duration-150 disabled:opacity-50 flex items-center gap-1 shadow-2xs hover:border-border whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-2.5 h-2.5 text-[var(--accent-info)] shrink-0" />
                  <span>{ps.label}</span>
                </button>
              ))}
            </div>

            {/* Prompt Text Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (inputPrompt.trim() && !isSynthesizing) executeActionPrompt(inputPrompt.trim());
              }}
              className="flex items-center gap-1.5 min-w-0"
            >
              <input
                aria-label="Ask AI about this finding"
                type="text"
                placeholder="Ask ProofSec AI about this finding..."
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                disabled={isSynthesizing}
                className="flex-1 min-w-0 bg-surface border border-border-subtle rounded-lg px-2.5 py-1.5 text-xs text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-[var(--accent-info)] disabled:opacity-50 transition-all shadow-2xs font-sans"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!inputPrompt.trim() || isSynthesizing}
                className="h-8 w-8 p-0 rounded-lg bg-[var(--accent-info)] hover:bg-[var(--accent-info)]/90 text-background shrink-0 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
              </Button>
            </form>
          </div>
        </div>
      )}
    </aside>
  );
};
