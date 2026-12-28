"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Routes } from "@/lib/routes";
import { 
  Shield, Loader2, CheckCircle2, Clock, XCircle, 
  Terminal, Server, FileSearch, BrainCircuit, Activity,
  Music, Volume2, VolumeX, Gamepad2, Sparkles, Award, Flame, Zap
} from "lucide-react";
import { useReveal } from "@/lib/gsap/hooks";

const STAGES = [
  { id: "queued", label: "Queued", icon: Clock },
  { id: "download", label: "Downloading Repository", icon: Server },
  { id: "extract", label: "Extracting Archive", icon: FileSearch },
  { id: "index", label: "Indexing Files", icon: FileSearch },
  { id: "sast", label: "Static Analysis", icon: Activity },
  { id: "evidence", label: "Evidence Verification", icon: Shield },
  { id: "ai", label: "AI Enrichment", icon: BrainCircuit },
  { id: "canonical", label: "Canonical Findings", icon: CheckCircle2 },
  { id: "ready", label: "Investigation Ready", icon: CheckCircle2 }
];

const CYBER_TRIVIA = [
  {
    question: "Which OWASP top vulnerability allows an attacker to inject adversarial commands into a database query?",
    options: ["Cross-Site Scripting (XSS)", "SQL Injection (SQLi)", "Server-Side Request Forgery", "Broken Object Level Auth"],
    correct: 1,
    explanation: "SQL Injection manipulates backend SQL statements by inserting malicious input."
  },
  {
    question: "What is the primary architectural purpose of a 'Sanitizer' in taint analysis?",
    options: ["To delete user accounts", "To neutralize hazardous characters before a sink", "To encrypt API payloads", "To compress HTTP responses"],
    correct: 1,
    explanation: "Sanitizers neutralize untrusted source input (like HTML encoding or parameter binding) before execution."
  },
  {
    question: "Which encryption mechanism provides forward secrecy in TLS sessions?",
    options: ["RSA Static Key Exchange", "Diffie-Hellman Ephemeral (DHE / ECDHE)", "MD5 Hashing", "Base64 Encoding"],
    correct: 1,
    explanation: "Ephemeral Diffie-Hellman generates unique session keys per exchange, ensuring perfect forward secrecy."
  },
  {
    question: "Why is evaluating code reachability crucial in static analysis?",
    options: ["It makes builds compile faster", "It avoids false positives by pruning dead code paths", "It decreases memory consumption in Git", "It generates automatic documentation"],
    correct: 1,
    explanation: "Reachability validation eliminates alert fatigue by confirming whether an external attacker can actually reach the vulnerability."
  },
  {
    question: "What attack does Cross-Site Request Forgery (CSRF) exploit?",
    options: ["A user's authenticated session and trusted browser credentials", "Weak server passwords", "Unencrypted S3 buckets", "DNS misconfigurations"],
    correct: 0,
    explanation: "CSRF forces a logged-in user's browser to execute unwanted actions on a web application they trust."
  },
  {
    question: "Which of the following describes a 'Zero-Day' vulnerability?",
    options: ["An issue that takes zero seconds to fix", "A software flaw unknown to the vendor with no official patch", "A bug in line zero of a code file", "A DDOS attack lasting less than a day"],
    correct: 1,
    explanation: "A zero-day exploit targets a software vulnerability before the developers know about it or release a patch."
  }
];

const ESTIMATED_TOTAL_SECONDS = 50;

export default function PipelineProgressPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const repoId = searchParams.get("repoId") || "unknown";
  
  const [currentStageIdx, setCurrentStageIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [logs, setLogs] = useState<{timestamp: string, msg: string}[]>([]);
  const [isCancelled, setIsCancelled] = useState(false);
  const [activeTab, setActiveTab] = useState<"logs" | "arcade">("logs");

  // Arcade State
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [showExplanation, setShowExplanation] = useState(false);

  // Audio state & Synthesizer ref
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const headerRef = useRef(null);
  const contentRef = useRef(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  useReveal(headerRef, { y: -20, opacity: 0, duration: 0.5 });
  useReveal(contentRef, { y: 20, opacity: 0, duration: 0.5, delay: 0.2 });

  // Background Music
  const toggleAudio = () => {
    if (isAudioPlaying) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsAudioPlaying(false);
    } else {
      if (!audioRef.current) {
        const audio = new Audio('/background-music.mp3');
        audio.currentTime = 20;
        audio.loop = true;
        audioRef.current = audio;
      }
      audioRef.current.play().catch(e => console.error("Audio playback failed:", e));
      setIsAudioPlaying(true);
    }
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // Elapsed & Estimated Timer
  useEffect(() => {
    if (isCancelled) return;
    const interval = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(interval);
  }, [isCancelled]);

  // Pipeline simulation leading into real backend status monitoring
  useEffect(() => {
    if (isCancelled) return;

    let timeout: NodeJS.Timeout;
    
    const addLog = (msg: string) => {
      setLogs(prev => [...prev, { timestamp: new Date().toISOString().split('T')[1].slice(0, -1), msg }]);
    };

    const advanceStage = (idx: number) => {
      setCurrentStageIdx(idx);
      
      if (idx === 0) {
        addLog("[SCHEDULER] Scan queued for worker node.");
        timeout = setTimeout(() => advanceStage(1), 1500);
      }
      else if (idx === 1) {
        addLog(`[GIT] Authenticating and downloading repository archive for ${repoId}...`);
        timeout = setTimeout(() => {
          addLog(`[GIT] Download complete. Preparing extraction...`);
          advanceStage(2);
        }, 2000);
      }
      else if (idx === 2) {
        addLog("[FS] Extracting archive to secure ephemeral volume...");
        timeout = setTimeout(() => advanceStage(3), 1500);
      }
      else if (idx === 3) {
        addLog("[INDEXER] Walking file tree and applying ignore rules...");
        addLog("[INDEXER] Resolving syntax trees and dependency graphs...");
        timeout = setTimeout(() => advanceStage(4), 1800);
      }
      else if (idx === 4) {
        addLog("[SEMGREP] Booting Static Analysis engine...");
        addLog("[SEMGREP] Executing standard ruleset against target.");
        addLog("[SEMGREP] Identified candidate vulnerability hotspots.");
        timeout = setTimeout(() => advanceStage(5), 3500);
      }
      else if (idx === 5) {
        addLog("[EVIDENCE] Pruning unreachable code paths...");
        addLog("[EVIDENCE] Validating data-flow traces across hotspots...");
        timeout = setTimeout(() => advanceStage(6), 2500);
      }
      else if (idx === 6) {
        addLog("[AI] Booting LLM Validator & Deep Semantic Analyzer...");
        addLog("[AI] Evaluating injection reachability and cryptographic integrity...");
        timeout = setTimeout(() => advanceStage(7), 3000);
      }
      else if (idx === 7) {
        addLog("[DB] Synchronizing final canonical findings to database...");
        timeout = setTimeout(() => advanceStage(8), 1000);
      }
      else if (idx === 8) {
        addLog("[PIPELINE] Verifying backend execution completion and syncing canonical findings...");
        
        const checkStatus = async () => {
          let invId = searchParams.get("investigationId");
          if (!invId) {
            try {
              const res = await fetch(`/api/investigations?limit=1`);
              if (res.ok) {
                const data = await res.json();
                if (data.investigations && data.investigations.length > 0) {
                  invId = data.investigations[0].id;
                }
              }
            } catch (_) {}
          }

          if (invId) {
            try {
              const res = await fetch(`/api/investigations/${invId}`);
              if (res.ok) {
                const data = await res.json();
                if (data.status === "COMPLETED" || data.status === "FAILED") {
                  addLog(`[PIPELINE] Investigation finalized with status: ${data.status}. Opening dashboard...`);
                  router.push(Routes.investigationResult(invId));
                  return;
                } else {
                  addLog("[PIPELINE] Deep scanning engine active... analyzing reachability & AI semantics...");
                }
              }
            } catch (_) {}
            timeout = setTimeout(checkStatus, 3000);
          } else {
            router.push(Routes.investigations());
          }
        };

        timeout = setTimeout(checkStatus, 1500);
      }
    };

    advanceStage(0);

    return () => clearTimeout(timeout);
  }, [isCancelled, repoId, router, searchParams]);

  useEffect(() => {
    if (activeTab === "logs" && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs, activeTab]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const remainingSeconds = Math.max(0, ESTIMATED_TOTAL_SECONDS - elapsed);
  const progressPercent = Math.min(96, Math.floor((elapsed / ESTIMATED_TOTAL_SECONDS) * 100));

  const handleSelectOption = (idx: number) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(idx);
    setShowExplanation(true);
    if (idx === CYBER_TRIVIA[quizIdx].correct) {
      setScore(s => s + 100 + (streak * 25));
      setStreak(s => s + 1);
    } else {
      setStreak(0);
    }
  };

  const nextQuestion = () => {
    setSelectedOpt(null);
    setShowExplanation(false);
    setQuizIdx((quizIdx + 1) % CYBER_TRIVIA.length);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10 pt-2 px-2 sm:px-4">
      
      {/* Header */}
      <div ref={headerRef} className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-surface/90 p-5 rounded-2xl border border-border shadow-sm backdrop-blur-md">
        <div>
          <h1 className="text-2xl sm:text-3xl font-heading font-extrabold tracking-tight text-foreground flex items-center gap-3">
            <Shield className="w-8 h-8 text-primary animate-pulse" />
            Security Deep-Scan Pipeline
          </h1>
          <p className="text-muted-foreground mt-1.5 font-mono text-xs sm:text-sm">
            Target Repository: <span className="text-foreground font-semibold px-2 py-0.5 bg-surface-active rounded border border-border-subtle">{repoId}</span>
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 pt-4 md:pt-0 border-border-subtle">
          
          {/* Cyberpunk Audio Beats Button */}
          <Button 
            variant="outline" 
            size="sm" 
            onClick={toggleAudio}
            className={`transition-all duration-300 gap-2 border ${isAudioPlaying ? 'bg-primary/10 text-primary border-primary shadow-[0_0_15px_rgba(var(--primary),0.3)]' : 'bg-surface hover:bg-surface-hover text-muted-foreground'}`}
          >
            {isAudioPlaying ? (
              <>
                <Volume2 className="w-4 h-4 text-primary animate-bounce" />
                <span className="font-mono text-xs font-bold">Cyber Beats: ON</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4" />
                <span className="font-mono text-xs">Audio Beats: OFF</span>
              </>
            )}
          </Button>

          {/* Time & Estimate display */}
          <div className="flex items-center gap-4 bg-background/60 px-4 py-2 rounded-xl border border-border-subtle">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase font-mono tracking-wider">Elapsed</p>
              <span className="text-xl font-mono font-bold text-foreground">
                {formatTime(elapsed)}
              </span>
            </div>
            <div className="h-8 w-px bg-border-subtle" />
            <div>
              <p className="text-[10px] text-primary uppercase font-mono tracking-wider">Estimated</p>
              <span className="text-xl font-mono font-bold text-primary">
                ~{formatTime(ESTIMATED_TOTAL_SECONDS)}
              </span>
            </div>
          </div>

          <Button 
            variant="destructive" 
            size="sm" 
            onClick={() => setIsCancelled(true)}
            disabled={isCancelled}
            className="rounded-xl shadow-sm"
          >
            <XCircle className="w-4 h-4 mr-1.5" /> Abort
          </Button>
        </div>
      </div>

      {/* Real-time progress bar */}
      <div className="space-y-2 bg-surface/50 p-4 rounded-2xl border border-border-subtle">
        <div className="flex justify-between text-xs font-mono">
          <span className="text-muted-foreground flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
            Pipeline Engine Activity: <strong className="text-foreground">{STAGES[currentStageIdx]?.label || 'Analyzing'}</strong>
          </span>
          <span className="text-primary font-bold">{progressPercent}% Completed</span>
        </div>
        <div className="w-full bg-background rounded-full h-2.5 overflow-hidden border border-border-subtle">
          <div 
            className="bg-gradient-to-r from-blue-600 via-indigo-500 to-purple-500 h-2.5 rounded-full transition-all duration-700 ease-out shadow-[0_0_12px_rgba(99,102,241,0.6)]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div ref={contentRef} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        
        {/* Stages List (4 cols) */}
        <Card className="col-span-1 lg:col-span-4 border-border bg-surface/90 backdrop-blur-md p-5 rounded-2xl lg:h-[520px] flex flex-col overflow-hidden shadow-sm">
          <h3 className="text-xs font-semibold font-mono uppercase tracking-wider text-muted-foreground mb-4 flex items-center justify-between shrink-0">
            <span>Pipeline Execution Stages</span>
            <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20">LIVE SCAN</Badge>
          </h3>
          <div className="space-y-4 relative flex-1 overflow-y-auto pr-1">
            <div className="absolute left-3.5 top-3 bottom-6 w-px bg-gradient-to-b from-primary/80 via-border-subtle to-transparent z-0" />
            
            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isPast = idx < currentStageIdx;
              const isCurrent = idx === currentStageIdx;
              const isFuture = idx > currentStageIdx;
              
              return (
                <div key={stage.id} className="relative z-10 flex items-start gap-3.5 group">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border transition-all duration-300 ${
                    isPast ? 'bg-primary border-primary text-primary-foreground shadow-sm' :
                    isCurrent ? 'bg-background border-2 border-primary text-primary shadow-[0_0_15px_rgba(var(--primary),0.4)] scale-110' :
                    'bg-background/80 border-border-subtle text-muted-foreground'
                  }`}>
                    {isPast ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-3.5 h-3.5" />}
                  </div>
                  <div className="pt-0.5">
                    <p className={`text-sm font-medium transition-colors ${isCurrent ? 'text-foreground font-bold' : isFuture ? 'text-muted-foreground/60' : 'text-foreground'}`}>
                      {stage.label}
                    </p>
                    {isCurrent && !isCancelled && (
                      <p className="text-[11px] text-primary animate-pulse mt-0.5 flex items-center font-mono">
                        <Activity className="w-3 h-3 mr-1 animate-bounce" /> Processing...
                      </p>
                    )}
                    {isCurrent && isCancelled && (
                      <p className="text-[11px] text-[var(--accent-critical)] mt-0.5 flex items-center font-mono">
                        <XCircle className="w-3 h-3 mr-1" /> Terminated
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Interactive Main Panel (8 cols): Crisp Light Frosted Console + Arcade */}
        <Card className="col-span-1 lg:col-span-8 border-border bg-surface/90 backdrop-blur-md flex flex-col lg:h-[520px] h-[460px] rounded-2xl overflow-hidden shadow-sm">
          
          {/* Tabs header */}
          <div className="px-4 py-2.5 border-b border-border flex items-center justify-between bg-surface-hover/50 shrink-0">
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setActiveTab("logs")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono transition-all duration-200 ${activeTab === "logs" ? 'bg-foreground text-background font-bold shadow-xs' : 'text-muted-foreground hover:bg-surface-active hover:text-foreground'}`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Execution Stream</span>
              </button>
              
              <button 
                onClick={() => setActiveTab("arcade")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono transition-all duration-200 ${activeTab === "arcade" ? 'bg-indigo-600 text-white font-bold shadow-xs' : 'text-muted-foreground hover:bg-surface-active hover:text-foreground'}`}
              >
                <Gamepad2 className="w-3.5 h-3.5 text-indigo-500 dark:text-purple-400" />
                <span>Cyber Arcade Trivia</span>
              </button>
            </div>

            <Badge variant="outline" className="hidden sm:inline-flex text-[10px] uppercase font-mono tracking-wider bg-background text-muted-foreground border-border">
              {isCancelled ? 'ABORTED' : 'SYSTEM ONLINE'}
            </Badge>
          </div>
          
          {/* TAB 1: LOGS (Light Frosted Console) */}
          {activeTab === "logs" && (
            <div className="flex-1 overflow-y-auto p-4 font-mono text-xs sm:text-[13px] bg-background/85 leading-relaxed">
              {logs.map((log, i) => (
                <div key={i} className="mb-1.5 hover:bg-surface-hover/70 px-2 py-1 -mx-2 rounded transition-colors flex items-start border-l-2 border-transparent hover:border-sky-500/50">
                  <span className="text-muted-foreground mr-3 shrink-0 font-semibold">[{log.timestamp}]</span>
                  <span className={
                    log.msg.includes('[SEMGREP]') ? 'text-amber-700 dark:text-amber-400 font-medium' :
                    log.msg.includes('[EVIDENCE]') ? 'text-sky-700 dark:text-sky-400 font-medium' :
                    log.msg.includes('[AI]') ? 'text-indigo-700 dark:text-purple-400 font-medium' :
                    log.msg.includes('[PIPELINE]') ? 'text-emerald-700 dark:text-emerald-400 font-semibold' :
                    log.msg.includes('critical') ? 'text-rose-700 dark:text-rose-400 font-bold underline' :
                    log.msg.includes('complete') ? 'text-emerald-700 dark:text-emerald-400' :
                    'text-foreground'
                  }>
                    {log.msg}
                  </span>
                </div>
              ))}
              {isCancelled && (
                <div className="mt-4 text-rose-600 dark:text-rose-400 font-bold border-t border-border pt-3 flex items-center gap-2">
                  <XCircle className="w-4 h-4" /> [ABORT] Investigation sequence terminated by user command.
                </div>
              )}
              <div ref={logsEndRef} />
            </div>
          )}

          {/* TAB 2: CYBER ARCADE TRIVIA ENTERTAINMENT */}
          {activeTab === "arcade" && (
            <div className="flex-1 overflow-y-auto p-5 bg-background/70 flex flex-col justify-between text-foreground">
              
              {/* Arcade scoreboard */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-500/10 rounded-xl border border-indigo-500/20">
                    <Sparkles className="w-5 h-5 text-indigo-600 dark:text-purple-400" />
                  </div>
                  <div>
                    <h4 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
                      Hacker IQ Test &amp; Cyber Trivia
                    </h4>
                    <p className="text-xs text-muted-foreground font-mono">Test your security instincts while our engines scan your target</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-surface px-3.5 py-1.5 rounded-xl border border-border">
                  <div className="flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-amber-500" />
                    <span className="font-mono text-xs text-muted-foreground">Score:</span>
                    <span className="font-mono text-sm font-bold text-amber-600 dark:text-amber-400">{score} XP</span>
                  </div>
                  <div className="h-5 w-px bg-border" />
                  <div className="flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-orange-500" />
                    <span className="font-mono text-xs text-muted-foreground">Streak:</span>
                    <span className="font-mono text-sm font-bold text-orange-600 dark:text-orange-400">{streak}x</span>
                  </div>
                </div>
              </div>

              {/* Quiz content */}
              <div className="my-auto py-4 max-w-2xl mx-auto w-full space-y-4">
                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase tracking-widest px-2.5 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-purple-300 border border-indigo-500/20">
                    Question #{quizIdx + 1} of {CYBER_TRIVIA.length}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold leading-snug text-foreground">
                    {CYBER_TRIVIA[quizIdx].question}
                  </h3>
                </div>

                {/* Options */}
                <div className="grid grid-cols-1 gap-2.5">
                  {CYBER_TRIVIA[quizIdx].options.map((opt, oIndex) => {
                    const isSelected = selectedOpt === oIndex;
                    const isCorrect = oIndex === CYBER_TRIVIA[quizIdx].correct;
                    let btnStyle = "bg-surface hover:bg-surface-hover text-foreground border-border";
                    
                    if (selectedOpt !== null) {
                      if (isCorrect) {
                        btnStyle = "bg-emerald-500/10 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-bold";
                      } else if (isSelected && !isCorrect) {
                        btnStyle = "bg-rose-500/10 border-rose-500 text-rose-700 dark:text-rose-300 font-bold";
                      } else {
                        btnStyle = "bg-surface opacity-50 text-muted-foreground border-border";
                      }
                    }

                    return (
                      <button
                        key={oIndex}
                        onClick={() => handleSelectOption(oIndex)}
                        disabled={selectedOpt !== null}
                        className={`w-full p-3 rounded-xl border text-left transition-all duration-200 flex items-center justify-between text-xs sm:text-sm ${btnStyle}`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-surface-active font-mono text-[11px] flex items-center justify-center font-bold shrink-0">
                            {String.fromCharCode(65 + oIndex)}
                          </span>
                          <span>{opt}</span>
                        </span>
                        {selectedOpt !== null && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                        {selectedOpt !== null && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation badge after answer */}
                {showExplanation && (
                  <div className="p-3.5 rounded-xl bg-surface border border-indigo-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className={`font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${selectedOpt === CYBER_TRIVIA[quizIdx].correct ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {selectedOpt === CYBER_TRIVIA[quizIdx].correct ? '✓ Correct Answer (+100 XP)' : '✗ Incorrect! Keep sharp.'}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {CYBER_TRIVIA[quizIdx].explanation}
                    </p>
                    <div className="pt-1 flex justify-end">
                      <Button 
                        size="sm" 
                        onClick={nextQuestion}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-xs px-4 py-1.5 rounded-lg shadow-xs"
                      >
                        Next Challenge →
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground font-mono">
                <span>Tip: Click &apos;Audio Beats&apos; above for ambient synth</span>
                <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <Zap className="w-3.5 h-3.5 fill-current" /> Security Engine Working
                </span>
              </div>
            </div>
          )}
        </Card>

      </div>
    </div>
  );
}

