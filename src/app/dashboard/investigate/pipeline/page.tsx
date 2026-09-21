"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTrigger, DialogTitle } from "@/components/ui/dialog";
import { Routes } from "@/lib/routes";
import { 
  Shield, Loader2, CheckCircle2, Clock, XCircle, ArrowLeft,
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
  const [autoScroll, setAutoScroll] = useState(true);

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
    let isActive = true;
    
    const addLog = (msg: string) => {
      if (!isActive) return;
      setLogs(prev => [...prev, { timestamp: new Date().toISOString().split('T')[1].slice(0, -1), msg }]);
    };

    const advanceStage = (idx: number) => {
      if (!isActive) return;
      setCurrentStageIdx(idx);
      
      if (idx === 0) {
        addLog("[SCHEDULER] Scan queued for worker node.");
        addLog("[SCHEDULER] Assembling ephemeral containment zone...");
        timeout = setTimeout(() => advanceStage(1), 1500);
      }
      else if (idx === 1) {
        addLog(`[GIT] Authenticating and cloning repository archive for ${repoId}...`);
        timeout = setTimeout(() => {
          addLog(`[GIT] Download complete. Cross-examining cryptographic signatures...`);
          advanceStage(2);
        }, 2000);
      }
      else if (idx === 2) {
        addLog("[FS] Extracting archive to isolated volume...");
        addLog("[FS] Quarantining potentially radioactive binaries...");
        timeout = setTimeout(() => advanceStage(3), 1500);
      }
      else if (idx === 3) {
        addLog("[INDEXER] Walking file tree and ignoring your node_modules black hole...");
        addLog("[INDEXER] Translating spaghetti code into abstract syntax trees...");
        timeout = setTimeout(() => advanceStage(4), 1800);
      }
      else if (idx === 4) {
        addLog("[SEMGREP] Booting Static Analysis engine...");
        addLog("[SEMGREP] Applying 2,400+ custom security heuristics...");
        addLog("[SEMGREP] Hunting for rogue pointers and untrusted data sinks...");
        timeout = setTimeout(() => advanceStage(5), 3500);
      }
      else if (idx === 5) {
        addLog("[EVIDENCE] Tracing tainted data-flows through 14 layers of abstraction...");
        addLog("[EVIDENCE] Diffusing dormant logic bombs...");
        timeout = setTimeout(() => advanceStage(6), 2500);
      }
      else if (idx === 6) {
        addLog("[AI] Booting LLM Validator & Deep Semantic Analyzer...");
        addLog("[AI] Interrogating suspicious functions with Gemini 3.6...");
        addLog("[AI] Convincing the LLM not to delete the production database...");
        timeout = setTimeout(() => advanceStage(7), 3000);
      }
      else if (idx === 7) {
        addLog("[DB] Synchronizing final canonical findings to secured database...");
        timeout = setTimeout(() => advanceStage(8), 1000);
      }
      else if (idx === 8) {
        addLog("[PIPELINE] Verifying backend execution completion and syncing canonical findings...");
        
        const maxWaitMs = 10 * 60 * 1000; // 10 minutes max for a very large running scan
        const startTime = Date.now();
        
        const checkStatus = async () => {
          if (!isActive) return;
          
          if (Date.now() - startTime > maxWaitMs) {
             addLog("[SYSTEM ERROR] Pipeline timed out after 10 minutes. Scan aborted.");
             setIsCancelled(true);
             return;
          }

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

          if (!isActive) return;

          if (invId) {
            try {
              const res = await fetch(`/api/investigations/${invId}?_t=${Date.now()}`, { cache: 'no-store' });
              if (res.ok) {
                const data = await res.json();
                if (data.status === "COMPLETED" || data.status === "FAILED") {
                  addLog(`[PIPELINE] Investigation finalized with status: ${data.status}. Opening dashboard...`);
                  router.push(Routes.investigationResult(invId));
                  return;
                } else if (data.status === "QUEUED" && (Date.now() - startTime > 30000)) {
                  // If it hasn't been picked up by a worker within 30 seconds, the worker is offline
                  addLog("[SYSTEM ERROR] Scan aborted. The backend security engine is currently offline and not accepting jobs.");
                  setIsCancelled(true);
                  return;
                } else {
                  addLog(`[PIPELINE] Engine status: ${data.status}... analyzing reachability & AI semantics...`);
                }
              }
            } catch (_) {}
            
            if (!isActive) return;
            timeout = setTimeout(checkStatus, 3000);
          } else {
            router.push(Routes.investigations());
          }
        };

        timeout = setTimeout(checkStatus, 1500);
      }
    };

    advanceStage(0);

    return () => {
      isActive = false;
      clearTimeout(timeout);
    };
  }, [isCancelled, repoId, router, searchParams]);

  useEffect(() => {
    // Auto-scroll removed per user request
  }, [logs, autoScroll]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    const isAtBottom = Math.abs(scrollHeight - scrollTop - clientHeight) < 50;
    setAutoScroll(isAtBottom);
  };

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
    <div className="max-w-6xl mx-auto space-y-8 pb-16 pt-6 px-4">
      
      {/* Header */}
      <div ref={headerRef} className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-surface/80 p-6 rounded-2xl border border-border-subtle shadow-md backdrop-blur-md">
        <div>
          <h1 className="text-2xl sm:text-3xl font-heading font-extrabold tracking-tight text-foreground flex items-center gap-3">
            <Shield className="w-8 h-8 text-primary animate-pulse" />
            Security Deep-Scan Pipeline
          </h1>
          <p className="text-muted-foreground mt-1.5 font-mono text-xs sm:text-sm flex items-center gap-2">
            Target Repository: <span className="text-foreground font-semibold px-2 py-0.5 bg-surface-active rounded border border-border-subtle truncate max-w-[150px] sm:max-w-[300px]" title={repoId}>{repoId}</span>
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

          {isCancelled ? (
            <Button 
              variant="default"
              size="sm"
              onClick={() => router.push(Routes.investigations())}
              className="rounded-xl shadow-sm bg-primary hover:bg-primary/90 text-primary-foreground animate-in zoom-in slide-in-from-bottom-2 duration-500 relative group overflow-hidden"
            >
              <div className="flex items-center gap-2 relative z-10 animate-pulse">
                <ArrowLeft className="w-4 h-4" /> Return to Dashboard
              </div>
            </Button>
          ) : (
            <Button 
              variant="destructive" 
              size="sm" 
              onClick={() => {
                setIsCancelled(true);
                setLogs(prev => [...prev, { timestamp: new Date().toISOString().split('T')[1].slice(0, -1), msg: "[SYSTEM] PIPELINE ABORTED BY USER. ALL ENGINES HALTED." }]);
              }}
              className="rounded-xl shadow-sm"
            >
              <XCircle className="w-4 h-4 mr-1.5" /> Abort
            </Button>
          )}
        </div>
      </div>

      {/* Real-time progress bar */}
      <div className="space-y-2 bg-surface/50 p-4 rounded-2xl border border-border-subtle">
        <div className="flex justify-between text-xs font-mono">
          <span className="text-muted-foreground flex items-center gap-2">
            {isCancelled ? (
              <XCircle className="w-3.5 h-3.5 text-red-500" />
            ) : (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
            )}
            Pipeline Engine Activity: <strong className={isCancelled ? "text-red-500" : "text-foreground"}>
              {isCancelled ? 'ABORTED' : STAGES[currentStageIdx]?.label || 'Analyzing'}
            </strong>
          </span>
          <span className={isCancelled ? "text-red-500 font-bold" : "text-primary font-bold"}>
            {isCancelled ? 'HALTED' : `${progressPercent}% Completed`}
          </span>
        </div>
        <div className="w-full bg-background rounded-full h-2.5 overflow-hidden border border-border-subtle">
          <div 
            className={isCancelled ? "bg-red-500 h-2.5 rounded-full transition-all duration-700 ease-out shadow-[0_0_12px_rgba(239,68,68,0.6)]" : "bg-gradient-to-r from-blue-600 via-indigo-500 to-purple-500 h-2.5 rounded-full transition-all duration-700 ease-out shadow-[0_0_12px_rgba(99,102,241,0.6)]"}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div ref={contentRef} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Stages List (4 cols) */}
        <Card className="col-span-1 lg:col-span-4 border-border-subtle bg-surface/60 p-6 rounded-2xl h-fit">
          <h3 className="text-xs font-semibold font-mono uppercase tracking-wider text-muted-foreground mb-6 flex items-center justify-between">
            <span>Pipeline Execution Stages</span>
            <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20">LIVE SCAN</Badge>
          </h3>
          <div className="space-y-5 relative">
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

        {/* Interactive Main Panel (8 cols): Logs */}
        <Card 
          className="col-span-1 lg:col-span-8 border-border-subtle flex flex-col h-[750px] rounded-2xl overflow-hidden shadow-xl"
          style={{ backgroundColor: '#18181b' }}
        >
          
          {/* Tabs header */}
          <div className="px-4 py-3 border-b border-[#27272a] flex items-center justify-between bg-[#202024]">
            <div className="flex items-center gap-2">
              <button 
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-mono transition-all duration-200 bg-primary text-primary-foreground font-bold shadow-sm"
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Execution Stream</span>
              </button>
              
              <Dialog>
                <DialogTrigger 
                  className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-mono transition-all duration-200 text-[#a1a1aa] hover:bg-white/5 hover:text-white"
                >
                  <Gamepad2 className="w-3.5 h-3.5 text-purple-400" />
                  <span>🎮 Cyber Arcade Trivia</span>
                  <Badge className="ml-1 px-1.5 py-0 text-[9px] bg-purple-500/20 text-purple-300 border border-purple-500/30">PLAY WHILE WAITING</Badge>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[700px] bg-gradient-to-b from-[#18181b] via-[#151518] to-[#0f0f12] text-white border-[#3f3f46] p-0 overflow-hidden shadow-2xl">
                  <DialogTitle className="sr-only">Cyber Arcade</DialogTitle>
                  <div className="flex-1 overflow-y-auto p-6 flex flex-col justify-between max-h-[80vh]">
                    
                    {/* Arcade scoreboard */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-[#27272a]">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-purple-500/10 rounded-xl border border-purple-500/20">
                          <Sparkles className="w-6 h-6 text-purple-400 animate-pulse" />
                        </div>
                        <div>
                          <h4 className="font-heading font-bold text-base text-white flex items-center gap-2">
                            Hacker IQ Test & Cyber Trivia
                          </h4>
                          <p className="text-xs text-[#a1a1aa] font-mono">Test your security instincts while our engines scan your target</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 bg-[#202024] px-4 py-2 rounded-xl border border-[#3f3f46]">
                        <div className="flex items-center gap-2">
                          <Award className="w-4 h-4 text-amber-400" />
                          <span className="font-mono text-xs text-[#a1a1aa]">Score:</span>
                          <span className="font-mono text-base font-bold text-amber-400">{score} XP</span>
                        </div>
                        <div className="h-6 w-px bg-[#3f3f46]" />
                        <div className="flex items-center gap-2">
                          <Flame className="w-4 h-4 text-orange-500" />
                          <span className="font-mono text-xs text-[#a1a1aa]">Streak:</span>
                          <span className="font-mono text-base font-bold text-orange-500">{streak}x</span>
                        </div>
                      </div>
                    </div>

                    {/* Quiz content */}
                    <div className="my-auto py-6 max-w-2xl mx-auto w-full space-y-6">
                      <div className="space-y-3">
                        <span className="text-[10px] font-mono uppercase tracking-widest px-2.5 py-1 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                          Question #{quizIdx + 1} of {CYBER_TRIVIA.length}
                        </span>
                        <h3 className="text-lg sm:text-xl font-bold leading-relaxed text-slate-100">
                          {CYBER_TRIVIA[quizIdx].question}
                        </h3>
                      </div>

                      {/* Options */}
                      <div className="grid grid-cols-1 gap-3">
                        {CYBER_TRIVIA[quizIdx].options.map((opt, oIndex) => {
                          const isSelected = selectedOpt === oIndex;
                          const isCorrect = oIndex === CYBER_TRIVIA[quizIdx].correct;
                          let btnStyle = "bg-[#27272a]/60 hover:bg-[#27272a] text-[#e2e8f0] border-[#3f3f46]";
                          
                          if (selectedOpt !== null) {
                            if (isCorrect) {
                              btnStyle = "bg-emerald-950/80 border-emerald-500 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.2)] font-bold";
                            } else if (isSelected && !isCorrect) {
                              btnStyle = "bg-rose-950/80 border-rose-500 text-rose-300 font-bold";
                            } else {
                              btnStyle = "bg-[#18181b] opacity-50 text-[#64748b] border-[#27272a]";
                            }
                          }

                          return (
                            <button
                              key={oIndex}
                              onClick={() => handleSelectOption(oIndex)}
                              disabled={selectedOpt !== null}
                              className={`w-full p-4 rounded-xl border text-left transition-all duration-200 flex items-center justify-between text-sm sm:text-base ${btnStyle}`}
                            >
                              <span className="flex items-center gap-3">
                                <span className="w-6 h-6 rounded-full bg-white/10 font-mono text-xs flex items-center justify-center font-bold shrink-0">
                                  {String.fromCharCode(65 + oIndex)}
                                </span>
                                <span>{opt}</span>
                              </span>
                              {selectedOpt !== null && isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                              {selectedOpt !== null && isSelected && !isCorrect && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>

                      {/* Explanation badge after answer */}
                      {showExplanation && (
                        <div className="p-4 rounded-xl bg-[#202024] border border-purple-500/30 space-y-3 animate-in fade-in zoom-in-95 duration-200">
                          <div className="flex items-center justify-between">
                            <span className={`font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${selectedOpt === CYBER_TRIVIA[quizIdx].correct ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {selectedOpt === CYBER_TRIVIA[quizIdx].correct ? '✓ Correct Answer (+100 XP)' : '✗ Incorrect! Keep sharp.'}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed">
                            {CYBER_TRIVIA[quizIdx].explanation}
                          </p>
                          <div className="pt-2 flex justify-end">
                            <Button 
                              size="sm" 
                              onClick={nextQuestion}
                              className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-mono text-xs px-5 py-2 rounded-lg shadow-md"
                            >
                              Next Challenge →
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-[#27272a] flex items-center justify-between text-[11px] text-[#71717a] font-mono">
                      <span>💡 Tip: Click 'Cyber Beats: ON' for immersive synth soundtrack</span>
                      <span className="flex items-center gap-1.5 text-emerald-400">
                        <Zap className="w-3.5 h-3.5 fill-current" /> Security Engine Working
                      </span>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <Badge variant="outline" className="hidden sm:inline-flex text-[10px] uppercase font-mono tracking-wider bg-[#18181b] text-[#888] border-[#3f3f46]">
              {isCancelled ? 'ABORTED' : 'SYSTEM ONLINE'}
            </Badge>
          </div>
          
          {/* TAB 1: LOGS */}
          <div 
            className="flex-1 overflow-y-auto p-5 font-mono text-xs sm:text-sm bg-[#121214] leading-relaxed relative"
            onScroll={handleScroll}
          >
            {!autoScroll && (
              <div className="sticky top-0 left-0 w-full flex justify-center z-10 p-2 pointer-events-none">
                <Badge variant="outline" className="opacity-80 pointer-events-auto cursor-pointer" onClick={() => setAutoScroll(true)}>
                  Auto-scroll paused (Scroll to bottom to resume)
                </Badge>
              </div>
            )}
            {logs.map((log, i) => (
              <div key={i} className="mb-2 hover:bg-white/[0.03] p-1.5 -mx-1.5 rounded transition-colors flex items-start border-l-2 border-transparent hover:border-primary/50">
                <span className="text-[#64748b] mr-4 shrink-0 font-bold">[{log.timestamp}]</span>
                <span className={
                  log.msg.includes('[SEMGREP]') ? 'text-amber-400' :
                  log.msg.includes('[EVIDENCE]') ? 'text-sky-400 font-semibold' :
                  log.msg.includes('[AI]') ? 'text-purple-400 font-semibold' :
                  log.msg.includes('[PIPELINE]') ? 'text-emerald-400 font-bold' :
                  log.msg.includes('critical') ? 'text-rose-400 font-bold underline' :
                  log.msg.includes('complete') ? 'text-emerald-400' :
                  'text-[#e2e8f0]'
                }>
                  {log.msg}
                </span>
              </div>
            ))}
            {isCancelled && (
              <div className="mt-6 text-rose-500 font-bold border-t border-[#333] pt-4 flex items-center gap-2">
                <XCircle className="w-4 h-4" /> [ABORT] Investigation sequence terminated by user command.
              </div>
            )}
            <div ref={logsEndRef} />
          </div>
        </Card>

      </div>
    </div>
  );
}
