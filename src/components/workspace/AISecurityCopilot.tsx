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
    // Auto-scroll removed per user request
  };

  useEffect(() => {
    // Auto-scroll removed per user request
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
    { label: "Explain this vulnerability", prompt: "Explain this vulnerability in deep technical detail." },
    { label: "Generate a secure fix", prompt: "Generate a secure fix for this code." },
    { label: "Show exploit path", prompt: "Show the exploit reachability attack path." },
    { label: "Compare with previous commit", prompt: "Compare this vulnerability with previous commit history." },
    { label: "Generate tests", prompt: "Generate regression unit tests for this finding." }
  ];

  return (
    <aside className="w-96 bg-surface border-l border-border flex flex-col h-full overflow-hidden shrink-0 select-none z-20 shadow-xl transition-all duration-200">
      {/* SECTION 1: COPILOT HEADER */}
      <div className="h-10 bg-background border-b border-border-subtle px-3.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-[var(--accent-info)]/15 text-[var(--accent-info)] flex items-center justify-center border border-[var(--accent-info)]/20 shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
          </div>
          <span className="font-heading font-semibold text-xs tracking-tight text-foreground">
            AI Security Copilot
          </span>
          <Badge variant="outline" className="px-1.5 py-0 text-[9px] font-mono text-[var(--accent-info)] border-[var(--accent-info)]/30">
            Gemini 2.5
          </Badge>
        </div>
        <button
          onClick={() => setIsRightPanelOpen(false)}
          className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-surface-hover transition-colors"
          title="Collapse AI Copilot panel"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {!selectedFinding ? (
        /* GUIDED EMPTY STATE */
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-2 bg-surface/40 opacity-80">
          <div className="w-10 h-10 rounded-full bg-[var(--accent-info)]/5 text-[var(--accent-info)] flex items-center justify-center border border-[var(--accent-info)]/10 shadow-lg relative">
             <div className="absolute inset-0 rounded-full border border-[var(--accent-info)]/20 animate-pulse opacity-30"></div>
            <Bot className="w-5 h-5" />
          </div>
          <span className="font-sans font-medium text-xs text-foreground tracking-tight mt-1">
            Awaiting Context
          </span>
          <p className="font-sans text-[11px] text-muted-foreground/80 max-w-[200px] leading-relaxed">
            Select a vulnerability to begin intelligent diagnosis.
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          {/* SECTION 2: PRELOADED CONTEXT DIAGNOSTIC SCORECARD */}
          <div className="p-3 bg-background border-b border-border-subtle shrink-0">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 overflow-hidden">
                <Badge variant={sev === "CRITICAL" ? "critical" : "outline"} className="text-[10px] font-mono h-5 shrink-0">
                  {sev}
                </Badge>
                <span className="font-heading font-bold text-xs truncate text-foreground text-left max-w-[200px]" title={title}>
                  {title}
                </span>
              </div>
              <span className="font-mono text-[11px] text-muted-foreground bg-surface px-1.5 py-0.5 rounded border border-border-subtle shrink-0">
                {cwe}
              </span>
            </div>

            {/* Context Preload Matrix Grid */}
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] mb-2">
              <div className="p-1.5 rounded bg-surface border border-border-subtle flex items-center gap-1.5 truncate">
                <Layers className="w-3 h-3 text-[var(--accent-info)] shrink-0" />
                <span className="truncate text-foreground font-semibold">{selectedRepository?.name || "Target Repo"}</span>
              </div>

              <div className="p-1.5 rounded bg-surface border border-border-subtle flex items-center gap-1.5 truncate">
                <GitBranch className="w-3 h-3 text-purple-400 shrink-0" />
                <span className="truncate text-foreground font-semibold">{selectedBranch?.name || "main"}</span>
              </div>

              <div className="p-1.5 rounded bg-surface border border-border-subtle flex items-center gap-1.5 truncate">
                <GitCommit className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="truncate text-foreground font-semibold">Commit: {selectedCommit?.sha?.substring(0, 7) || "a8d3e9f"}</span>
              </div>

              <div className="p-1.5 rounded bg-surface border border-border-subtle flex items-center gap-1.5 truncate">
                <Activity className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="truncate text-emerald-400 font-bold">{relatedCount} Related Exploit{relatedCount !== 1 ? "s" : ""}</span>
              </div>
            </div>

            {selectedFile && (
              <div 
                onClick={() => selectFile(selectedFile, lineNo || 1)}
                className="cursor-pointer font-mono text-[11px] text-[var(--accent-info)] hover:underline flex items-center justify-between bg-surface/60 px-2 py-1 rounded border border-border-subtle transition-colors"
                title="Click to focus Monaco line"
              >
                <span className="truncate max-w-[240px]">File: {selectedFile.split("/").pop()} :L{lineNo}</span>
                <ExternalLink className="w-3 h-3 shrink-0 ml-1" />
              </div>
            )}
          </div>

          {/* SECTION 3: CONVERSATION VIEWPORT */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-4 min-h-0 bg-surface/30 select-text">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 text-xs leading-relaxed ${
                  m.role === "user" ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 shadow-2xs font-mono text-xs ${
                  m.role === "user" 
                    ? "bg-[var(--accent-info)] text-background font-bold" 
                    : "bg-surface-active text-[var(--accent-info)] border border-[var(--accent-info)]/30"
                }`}>
                  {m.role === "user" ? "U" : <Bot className="w-4 h-4" />}
                </div>
                <div className={`flex-1 flex flex-col gap-2 rounded-xl p-3.5 shadow-xs ${
                  m.role === "user" 
                    ? "bg-[var(--accent-info)] text-background font-sans font-medium" 
                    : "bg-background border border-border text-foreground font-sans"
                }`}>
                  <div className="flex items-center justify-between border-b border-border-subtle/50 pb-1.5 mb-0.5 text-[10px] opacity-80 font-mono">
                    <span className="font-bold uppercase tracking-wider">{m.role === "user" ? "Investigator" : "Gemini 2.5 Oracle"}</span>
                    <span>{m.timestamp}</span>
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed select-text font-normal">{m.content}</div>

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
          <div className="p-3 bg-background border-t border-border-subtle flex flex-col gap-2 shrink-0 select-none">
            {/* Action Chips - Sleek horizontal scroll */}
            <div className="flex overflow-x-auto gap-1.5 pb-1 scrollbar-none snap-x">
              {promptSuggestions.map((ps, index) => (
                <button
                  key={index}
                  onClick={() => executeActionPrompt(ps.prompt)}
                  disabled={isSynthesizing}
                  className="px-2.5 py-1 text-[10px] whitespace-nowrap font-sans font-medium rounded-md bg-surface-active/30 hover:bg-surface-hover text-muted-foreground hover:text-foreground transition-all duration-150 disabled:opacity-50 flex items-center gap-1.5 snap-start"
                >
                  <Sparkles className="w-3 h-3 text-[var(--accent-info)]/70" />
                  <span>{ps.label}</span>
                </button>
              ))}
            </div>

            {/* Prompt Text Input - Modern Floating */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (inputPrompt.trim() && !isSynthesizing) executeActionPrompt(inputPrompt.trim());
              }}
              className="flex items-end gap-1.5 p-1 rounded-xl bg-surface/50 border border-border-subtle/50 focus-within:border-[var(--accent-info)]/30 focus-within:bg-surface focus-within:ring-2 focus-within:ring-[var(--accent-info)]/10 transition-all shadow-inner"
            >
              <textarea
                aria-label="Ask AI about this finding"
                placeholder="Message Gemini..."
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (inputPrompt.trim() && !isSynthesizing) executeActionPrompt(inputPrompt.trim());
                  }
                }}
                disabled={isSynthesizing}
                rows={1}
                className="flex-1 bg-transparent border-none px-2 py-1.5 text-xs text-foreground placeholder-muted-foreground focus:outline-hidden disabled:opacity-50 resize-none font-sans min-h-[32px] max-h-[120px]"
                style={{ overflowY: inputPrompt.split('\n').length > 1 ? 'auto' : 'hidden' }}
              />
              <Button
                type="submit"
                size="sm"
                disabled={!inputPrompt.trim() || isSynthesizing}
                className={`h-7 w-7 p-0 rounded-lg shrink-0 mb-0.5 mr-0.5 transition-all ${
                  inputPrompt.trim() ? "bg-[var(--accent-info)] hover:bg-[var(--accent-info)]/90 text-background shadow-xs" : "bg-transparent text-muted-foreground hover:bg-transparent"
                }`}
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
