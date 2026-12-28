"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ShieldCheck,
  Code2,
  Cpu,
  Eye,
  Workflow,
  Search,
  Terminal,
  Loader2,
  CheckCircle2,
  FolderSearch,
  ShieldAlert,
  FileCheck2,
  Sparkles,
  Menu,
  X,
} from "lucide-react";
import Link from "next/link";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Routes } from "@/lib/routes";
import {
  BlurFade,
  MagneticButton,
  ShinyText,
  SpotlightCard,
  useInViewPause,
} from "@/components/ui/motion-primitives";
import { LiveBackground } from "@/components/ui/live-background";
import { ThemeToggle } from "@/components/ui/theme-toggle";

type SectionId = "investigation" | "engine" | "architecture";

const NAV_ITEMS: Array<{ id: SectionId; label: string; href: string }> = [
  { id: "investigation", label: "Investigation", href: "#investigation" },
  { id: "engine", label: "The Engine", href: "#engine" },
  { id: "architecture", label: "Architecture", href: "#architecture" },
];

const SQLI_INSPECTOR_STEPS = [
  {
    id: "source",
    label: "1. Tainted Source",
    badge: "req.body.email",
    badgeClass: "text-amber-400 border-amber-500/30 bg-amber-500/10",
    highlightLine: 14,
    detail:
      "Untrusted HTTP body field `req.body.email` enters `loginHandler` without schema validation or parameterization.",
  },
  {
    id: "sink",
    label: "2. SQL Sink",
    badge: "db.query(query)",
    badgeClass: "text-rose-400 border-rose-500/30 bg-rose-500/10",
    highlightLine: 15,
    detail:
      "Interpolated template literal reaches `db.query(query)` directly—allowing `' OR '1'='1` to alter query structure.",
  },
  {
    id: "verdict",
    label: "3. SSAE Verdict",
    badge: "CWE-89 Verified",
    badgeClass: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
    highlightLine: 14,
    detail:
      "CanonicalFinding emitted: CRITICAL (CWE-89 / OWASP A03:2021). Remediation: use parameterized `$1` / `?` bindings.",
  },
] as const;

const INVESTIGATION_STAGES = [
  {
    step: "01",
    title: "Raw Source",
    icon: Terminal,
    accent: "text-rose-400",
    borderActive: "border-rose-500/40",
    code: `const input = req.query.id;\ndb.exec(input);`,
    summary: "Captures exact file, line range, and untrusted entry point from Semgrep.",
  },
  {
    step: "02",
    title: "AST Taint Graph",
    icon: Workflow,
    accent: "text-cyan-400",
    borderActive: "border-cyan-500/40",
    nodes: [
      { label: "Source", value: "req.query.id", tone: "text-rose-400" },
      { label: "Assignment", value: "const input", tone: "text-amber-400" },
      { label: "Sink", value: "db.exec()", tone: "text-cyan-400 font-semibold" },
    ],
    summary: "Traces data-flow edges from source to sink and checks for sanitizer nodes.",
  },
  {
    step: "03",
    title: "AI Verification",
    icon: Cpu,
    accent: "text-emerald-400",
    borderActive: "border-emerald-500/40",
    headline: "SQL Injection Confirmed",
    summary:
      "The AST graph confirms un-sanitized input from `req.query.id` reaches `db.exec()` with zero sanitizer nodes in path.",
  },
] as const;

const ENGINE_CAPABILITIES = [
  {
    icon: Code2,
    title: "Language Agnostic AST",
    tag: "Multi-Language",
    desc: "Parse Python, TypeScript, JavaScript, Go, and Rust into a unified semantic graph for cross-language analysis.",
    span: "md:col-span-2 lg:col-span-1",
  },
  {
    icon: Workflow,
    title: "Data Flow Tracking",
    tag: "Taint Analysis",
    desc: "Follow variables through complex reassignments, helper functions, and module boundaries without losing context.",
    span: "md:col-span-1",
  },
  {
    icon: ShieldCheck,
    title: "Sanitizer Awareness",
    tag: "Low Noise",
    desc: "Recognize parameterized queries, `path.basename`, and allow-list validators to halt false-positive traces.",
    span: "md:col-span-1",
  },
  {
    icon: Eye,
    title: "Progressive Disclosure",
    tag: "XAI Telemetry",
    desc: "Start with severity and CWE classification, then drill into the exact source-to-sink trace and attack path.",
    span: "md:col-span-1",
  },
  {
    icon: Cpu,
    title: "Local Evaluation Model",
    tag: "Container Ready",
    desc: "Run Semgrep and verification inside your own Docker container or VPS so source code stays in your boundary.",
    span: "md:col-span-1",
  },
  {
    icon: Search,
    title: "Zero-Noise Output",
    tag: "CanonicalFinding",
    desc: "Every finding is normalized with CWE, OWASP, deterministic evidence, and concrete remediation steps.",
    span: "md:col-span-2 lg:col-span-1",
  },
] as const;

const SSAE_NODES = [
  {
    id: "discovery",
    label: "File Discovery",
    icon: FolderSearch,
    role: "WorkspaceManager",
    detail:
      "Extracts repositories or ZIP archives into isolated temp directories with Zip Slip, null-byte, and symlink rejection.",
  },
  {
    id: "semgrep",
    label: "Semgrep Static Analysis",
    icon: Terminal,
    role: "SemgrepEngine",
    detail:
      "Spawns `semgrep` via `child_process.execFile` (no shell interpolation) using custom `semgrep.yml` taint rules + `auto`.",
  },
  {
    id: "fallback",
    label: "AI Fallback",
    icon: Sparkles,
    role: "GeminiProvider",
    detail:
      "Analyzes context where deterministic rules do not fire, fencing untrusted code inside per-call random nonce XML tags.",
  },
  {
    id: "evidence",
    label: "Evidence Extraction",
    icon: Search,
    role: "EvidenceExtractionStage",
    detail:
      "Maps raw rule hits to exact file paths, highlight lines, and surrounding code snippets for deterministic proof.",
  },
  {
    id: "verification",
    label: "Verification Layer",
    icon: ShieldAlert,
    role: "EvidenceVerificationStage",
    detail:
      "Validates exploitability and reachability against extracted traces before promoting a finding to verified status.",
  },
  {
    id: "canonical",
    label: "Canonical Finding Builder",
    icon: FileCheck2,
    role: "CanonicalFindingBuilder",
    detail:
      "Emits standardized `CanonicalFinding` JSON with CWE, OWASP category, attack path steps, and remediation.",
  },
] as const;

export default function LandingPage() {
  const [activeSection, setActiveSection] = useState<SectionId>("investigation");
  const [isScrolled, setIsScrolled] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(false);
  const [activeSqliStep, setActiveSqliStep] = useState<number>(0);
  const [activeStage, setActiveStage] = useState<number>(1);
  const [activeArchNode, setActiveArchNode] = useState<number>(1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const router = useRouter();
  const heroBadgeRef = useRef<HTMLDivElement>(null);
  const heroCardRef = useRef<HTMLDivElement>(null);
  const investigationRef = useRef<HTMLElement>(null);
  const isHeroBadgeInView = useInViewPause(heroBadgeRef);
  const isInvestigationInView = useInViewPause(investigationRef);

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroCardRef,
    offset: ["start end", "end start"],
  });
  const heroParallaxY = useTransform(heroScroll, [0, 1], [12, -16]);

  // Track scroll position for compact pill styling & active section via IntersectionObserver
  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const sectionIds: SectionId[] = ["investigation", "engine", "architecture"];
    const observers: IntersectionObserver[] = [];

    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (!el) continue;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            setActiveSection(id);
          }
        },
        { rootMargin: "-35% 0px -50% 0px", threshold: 0.05 }
      );
      obs.observe(el);
      observers.push(obs);
    }

    return () => {
      window.removeEventListener("scroll", onScroll);
      observers.forEach((o) => o.disconnect());
    };
  }, []);

  const handleStartInvestigation = async () => {
    setIsCheckingAuth(true);

    const hasSupabase = Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );

    if (!hasSupabase) {
      router.push(Routes.dashboard());
      return;
    }

    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        router.push(Routes.dashboard());
      } else {
        router.push("/login");
      }
    } catch {
      router.push("/login");
    }
  };

  const currentSqli = SQLI_INSPECTOR_STEPS[activeSqliStep];
  const currentArch = SSAE_NODES[activeArchNode];

  return (
    <div className="relative min-h-screen bg-background text-foreground overflow-x-hidden selection:bg-cyan-500/30 selection:text-foreground font-sans">
      <LiveBackground />

      {/* Dynamic Floating Glass Pill Navbar */}
      <header className="fixed top-4 inset-x-0 z-50 px-4 flex justify-center pointer-events-none">
        <div
          className={`pointer-events-auto flex items-center justify-between gap-3 md:gap-6 px-3.5 md:px-5 py-2 rounded-full border backdrop-blur-md transition-all duration-300 max-w-4xl w-full ${
            isScrolled
              ? "bg-background/90 border-border shadow-[0_8px_30px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]"
              : "bg-background/70 border-border/80"
          }`}
        >
          <Link href="/" className="flex items-center gap-2 shrink-0 group">
            <div className="w-7 h-7 rounded-full bg-foreground flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
              <ShieldCheck className="w-4 h-4 text-background" strokeWidth={2.5} />
            </div>
            <span className="font-heading font-semibold tracking-tight text-sm md:text-[15px] text-foreground">
              ProofSec <span className="text-muted-foreground font-normal">XAI</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 text-[13px] font-medium">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setActiveSection(item.id)}
                  className={`relative px-3.5 py-1.5 rounded-full transition-colors ${
                    isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-surface-active border border-border"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 md:gap-2.5 shrink-0">
            <ThemeToggle />
            <Link
              href="/login"
              className="hidden sm:inline-flex text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors px-2 py-1"
            >
              Sign In
            </Link>
            <MagneticButton
              onClick={handleStartInvestigation}
              disabled={isCheckingAuth}
              className="h-8 px-3.5 md:px-4 rounded-full bg-foreground text-background text-[12px] md:text-[13px] font-medium hover:opacity-90 disabled:opacity-75"
            >
              {isCheckingAuth ? "Starting..." : "Launch Console"}
            </MagneticButton>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="md:hidden p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Responsive Mobile Menu Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="pointer-events-auto md:hidden absolute top-16 inset-x-4 mx-auto max-w-md rounded-2xl border border-border bg-background/98 backdrop-blur-xl p-3 shadow-2xl flex flex-col gap-1"
            >
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    activeSection === item.id
                      ? "bg-surface-active text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-surface-hover"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              <div className="h-px bg-border my-1" />
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors"
              >
                Sign In
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* HERO SECTION */}
      <section className="relative z-10 pt-32 pb-16 md:pt-44 md:pb-24 px-4 sm:px-6 flex flex-col items-center text-center max-w-6xl mx-auto">
        <BlurFade delay={0.04}>
          <div
            ref={heroBadgeRef}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/90 px-3.5 py-1 text-xs font-mono text-foreground mb-7"
          >
            <span
              className={`w-2 h-2 rounded-full bg-emerald-500 ${
                isHeroBadgeInView ? "animate-pulse" : ""
              }`}
            />
            <span>Engine v2.0 Online</span>
            <span className="text-muted-foreground">|</span>
            <span className="text-cyan-600 dark:text-cyan-400">Semgrep + Gemini SSAE</span>
          </div>
        </BlurFade>

        <BlurFade delay={0.1}>
          <h1 className="font-heading font-semibold tracking-tighter text-5xl sm:text-6xl md:text-[84px] leading-[0.95] text-foreground mb-6 max-w-4xl">
            Don&apos;t guess.
            <br />
            <ShinyText className="pb-1">Prove it.</ShinyText>
          </h1>
        </BlurFade>

        <BlurFade delay={0.18}>
          <p className="text-base sm:text-lg md:text-xl text-muted-foreground max-w-2xl leading-relaxed mb-9">
            The Investigation Operating System built for security engineers. Deterministic AST
            taint extraction paired with verified AI attack-path reasoning.
          </p>
        </BlurFade>

        <BlurFade delay={0.24}>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 mb-14 w-full sm:w-auto">
            <MagneticButton
              onClick={handleStartInvestigation}
              disabled={isCheckingAuth}
              className="w-full sm:w-auto h-12 px-7 rounded-full bg-foreground text-background font-medium text-sm hover:opacity-90 shadow-[0_0_24px_rgba(56,189,248,0.16)] disabled:opacity-80"
            >
              {isCheckingAuth ? (
                <>
                  <span>Initializing...</span>
                  <Loader2 className="w-4 h-4 animate-spin" />
                </>
              ) : (
                <>
                  <span>Start Investigation</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </MagneticButton>
            <Link
              href="#engine"
              className="w-full sm:w-auto h-12 px-7 rounded-full border border-border bg-surface/80 text-foreground font-medium text-sm inline-flex items-center justify-center hover:bg-surface-hover transition-colors"
            >
              Read the Docs
            </Link>
          </div>
        </BlurFade>

        {/* Interactive Hero SQLi Inspector Card */}
        <BlurFade delay={0.3} className="w-full max-w-4xl">
          <motion.div ref={heroCardRef} style={{ y: heroParallaxY }} className="transform-gpu">
          <SpotlightCard className="w-full text-left shadow-xl shadow-slate-900/5 dark:shadow-black/60 bg-white/95 dark:bg-surface/92">
            {/* IDE Header */}
            <div className="min-h-12 border-b border-border flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-slate-50/90 dark:bg-zinc-950/90">
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5" aria-hidden>
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-zinc-700" />
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-zinc-700" />
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-zinc-700" />
                </div>
                <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-white dark:bg-zinc-900 border border-border text-[11px] font-mono text-slate-700 dark:text-zinc-300 shadow-2xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>src/api/auth.ts</span>
                </div>
              </div>

              {/* Interactive Source / Sink / Verdict Tabs */}
              <div className="flex flex-wrap items-center gap-1">
                {SQLI_INSPECTOR_STEPS.map((step, idx) => {
                  const active = idx === activeSqliStep;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setActiveSqliStep(idx)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors ${
                        active
                          ? "bg-sky-50 dark:bg-zinc-800 text-sky-700 dark:text-cyan-300 border border-sky-300 dark:border-cyan-500/40 font-semibold"
                          : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 border border-transparent"
                      }`}
                    >
                      {step.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Code Body (scroll-safe on 390px mobile) */}
            <div className="p-4 sm:p-6 md:p-8 font-mono text-xs sm:text-[13px] md:text-sm leading-relaxed overflow-x-auto bg-slate-50/70 dark:bg-[#070709]">
              <div className="min-w-[320px] space-y-1">
                {[
                  {
                    ln: 12,
                    content: (
                      <span className="text-sky-700 dark:text-cyan-400">
                        export const <span className="text-slate-900 dark:text-zinc-100">loginHandler</span> = async (req, res) =&gt; {"{"}
                      </span>
                    ),
                  },
                  {
                    ln: 13,
                    content: (
                      <span className="pl-4 text-slate-400 dark:text-zinc-500">
                        // Untrusted req.body.email flows into raw SQL template
                      </span>
                    ),
                  },
                  {
                    ln: 14,
                    content: (
                      <span className="pl-4 text-slate-800 dark:text-zinc-200">
                        const query ={" "}
                        <span
                          className={`rounded px-1 ${
                            activeSqliStep === 0 || activeSqliStep === 2
                              ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-1 ring-rose-500/35"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {`\`SELECT * FROM users WHERE email = '\${req.body.email}'\``}
                        </span>
                        ;
                      </span>
                    ),
                  },
                  {
                    ln: 15,
                    content: (
                      <span className="pl-4 text-slate-800 dark:text-zinc-200">
                        const user = await{" "}
                        <span
                          className={`rounded px-1 ${
                            activeSqliStep === 1
                              ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 ring-1 ring-amber-500/35"
                              : "text-slate-800 dark:text-zinc-200"
                          }`}
                        >
                          db.query(query)
                        </span>
                        ;
                      </span>
                    ),
                  },
                  {
                    ln: 16,
                    content: (
                      <span className="pl-4 text-emerald-700 dark:text-emerald-400">
                        return <span className="text-slate-800 dark:text-zinc-200">res.json(user)</span>;
                      </span>
                    ),
                  },
                  {
                    ln: 17,
                    content: <span className="text-sky-700 dark:text-cyan-400">{"}"}</span>,
                  },
                ].map((row) => {
                  const isHighlighted = row.ln === currentSqli.highlightLine;
                  return (
                    <div
                      key={row.ln}
                      className={`flex items-start gap-3 px-2 py-0.5 rounded transition-colors ${
                        isHighlighted ? "bg-slate-200/70 dark:bg-zinc-900/80" : ""
                      }`}
                    >
                      <span className="w-5 shrink-0 text-right select-none text-slate-400 dark:text-zinc-600">
                        {row.ln}
                      </span>
                      <div className="whitespace-pre-wrap break-words">{row.content}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Verdict Strip */}
            <div className="border-t border-border bg-slate-50/90 dark:bg-zinc-950/90 px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono border ${currentSqli.badgeClass}`}
                >
                  {currentSqli.badge}
                </span>
                <p className="text-xs sm:text-[13px] text-slate-700 dark:text-zinc-300">{currentSqli.detail}</p>
              </div>
            </div>
          </SpotlightCard>
          </motion.div>
        </BlurFade>
      </section>

      {/* SECTION 1: Evidence Before Intelligence (#investigation) */}
      <section
        id="investigation"
        ref={investigationRef}
        className="relative z-10 py-20 md:py-28 border-y border-border bg-surface/60"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12 md:mb-16">
            <p className="text-xs font-mono uppercase tracking-widest text-cyan-600 dark:text-cyan-400 mb-3">
              Deterministic Pipeline
            </p>
            <h2 className="font-heading font-semibold text-3xl sm:text-4xl md:text-5xl tracking-tight text-foreground mb-4">
              Evidence Before Intelligence.
            </h2>
            <p className="text-muted-foreground text-base md:text-lg max-w-2xl mx-auto">
              LLMs can hallucinate. Compilers and ASTs do not. Select any stage below to inspect
              how ProofSec proves exploitability before generating an explanation.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 items-stretch">
            {INVESTIGATION_STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isActive = activeStage === idx;
              return (
                <React.Fragment key={stage.step}>
                  <button
                    type="button"
                    onClick={() => setActiveStage(idx)}
                    className={`lg:col-span-3 text-left rounded-2xl border p-5 transition-all duration-200 transform-gpu ${
                      isActive
                        ? `bg-background ${stage.borderActive} shadow-[0_0_24px_rgba(56,189,248,0.08)]`
                        : "bg-surface/80 border-border hover:border-foreground/30"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
                      <span className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-foreground">
                        <Icon className={`w-4 h-4 ${stage.accent}`} />
                        {stage.step}. {stage.title}
                      </span>
                      {isActive && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-surface-active text-cyan-600 dark:text-cyan-300">
                          ACTIVE
                        </span>
                      )}
                    </div>

                    {"code" in stage && stage.code && (
                      <pre className="font-mono text-xs text-slate-800 dark:text-zinc-200 bg-slate-100/90 dark:bg-zinc-950 border border-border rounded-lg p-3 mb-3 overflow-x-auto">
                        {stage.code}
                      </pre>
                    )}

                    {"nodes" in stage && stage.nodes && (
                      <div className="space-y-1.5 font-mono text-[11px] mb-3">
                        {stage.nodes.map((node) => (
                          <div
                            key={node.label}
                            className="px-2.5 py-1.5 rounded bg-background border border-border flex items-center justify-between"
                          >
                            <span className={node.tone}>{node.label}</span>
                            <span className="text-muted-foreground">{node.value}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {"headline" in stage && stage.headline && (
                      <div className="mb-3 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          {stage.headline}
                        </span>
                      </div>
                    )}

                    <p className="text-xs text-muted-foreground leading-relaxed">{stage.summary}</p>
                  </button>

                  {idx < INVESTIGATION_STAGES.length - 1 && (
                    <div
                      aria-hidden
                      className="hidden lg:flex lg:col-span-1 items-center justify-center"
                    >
                      <div className="w-full h-px bg-border relative overflow-hidden">
                        <motion.div
                          className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 origin-left"
                          animate={
                            isInvestigationInView
                              ? { scaleX: activeStage >= idx ? 1 : 0.25, opacity: 1 }
                              : { scaleX: 0.25, opacity: 0.4 }
                          }
                          transition={{ duration: 0.35, ease: "easeOut" }}
                        />
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 2: Uncompromising Precision Bento Grid (#engine) */}
      <section id="engine" className="relative z-10 py-20 md:py-28 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-12 md:mb-16">
          <p className="text-xs font-mono uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-3">
            Static + Semantic Engine
          </p>
          <h2 className="font-heading font-semibold text-3xl sm:text-4xl md:text-5xl tracking-tight text-foreground mb-4">
            Uncompromising Precision.
          </h2>
          <p className="text-muted-foreground text-base md:text-lg max-w-2xl mx-auto">
            Every capability is engineered for deterministic proof and low-noise developer triage.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ENGINE_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <SpotlightCard key={cap.title} className={`p-6 ${cap.span}`}>
                <div className="flex items-center justify-between mb-5">
                  <div className="w-10 h-10 rounded-xl bg-background border border-border flex items-center justify-center text-cyan-600 dark:text-cyan-400">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full border border-border bg-background/80 text-muted-foreground">
                    {cap.tag}
                  </span>
                </div>
                <h3 className="font-heading font-semibold text-lg mb-2 text-foreground tracking-tight">
                  {cap.title}
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{cap.desc}</p>
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: Sequential Security Analysis Engine Architecture (#architecture) */}
      <section
        id="architecture"
        className="relative z-10 py-20 md:py-28 border-t border-border bg-surface/60"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <p className="text-xs font-mono uppercase tracking-widest text-cyan-600 dark:text-cyan-400 mb-3">
              SSAE Pipeline
            </p>
            <h2 className="font-heading font-semibold text-3xl sm:text-4xl md:text-5xl tracking-tight text-foreground mb-4">
              Containerized Verification Architecture.
            </h2>
            <p className="text-muted-foreground text-base max-w-2xl mx-auto">
              Select a pipeline stage to inspect how `POST /api/scan` orchestrates local Semgrep
              execution and Gemini verification.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
            {SSAE_NODES.map((node, idx) => {
              const Icon = node.icon;
              const isSelected = activeArchNode === idx;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setActiveArchNode(idx)}
                  className={`relative rounded-xl border p-3.5 text-left transition-all duration-200 ${
                    isSelected
                      ? "bg-background border-cyan-500/50 text-foreground shadow-[0_0_20px_rgba(56,189,248,0.12)]"
                      : "bg-surface/80 border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <Icon
                      className={`w-4 h-4 ${isSelected ? "text-cyan-500" : "text-muted-foreground"}`}
                    />
                    <span className="text-[10px] font-mono text-muted-foreground">0{idx + 1}</span>
                  </div>
                  <div className="text-xs font-medium leading-snug">{node.label}</div>
                </button>
              );
            })}
          </div>

          <SpotlightCard className="p-5 sm:p-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentArch.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-600 dark:text-cyan-300">
                      {currentArch.role}
                    </span>
                    <h3 className="font-heading font-semibold text-base text-foreground">
                      {currentArch.label}
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    Stage {activeArchNode + 1} of {SSAE_NODES.length}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{currentArch.detail}</p>
              </motion.div>
            </AnimatePresence>
          </SpotlightCard>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative z-10 py-20 md:py-28 border-t border-border">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="font-heading font-semibold text-4xl md:text-6xl tracking-tight text-foreground mb-5">
            Start Investigating.
          </h2>
          <p className="text-muted-foreground text-base md:text-lg mb-9 max-w-xl mx-auto">
            Launch the investigation console locally or in Docker to inspect findings, runtime
            guardrails, and compliance telemetry.
          </p>
          <MagneticButton
            onClick={handleStartInvestigation}
            disabled={isCheckingAuth}
            className="h-12 px-8 rounded-full bg-foreground text-background font-medium text-sm hover:opacity-90 shadow-[0_0_24px_rgba(56,189,248,0.16)] disabled:opacity-80"
          >
            {isCheckingAuth ? (
              <>
                <span>Initializing...</span>
                <Loader2 className="w-4 h-4 animate-spin" />
              </>
            ) : (
              <>
                <span>Enter Console</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </MagneticButton>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative z-10 py-10 px-4 sm:px-6 border-t border-border bg-background">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-heading font-semibold tracking-tight text-foreground">
            <ShieldCheck className="w-4 h-4 text-cyan-500" strokeWidth={2.5} />
            <span>ProofSec XAI</span>
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            System Status: <span className="text-emerald-500">Operational</span>
          </div>
          <div className="flex gap-6 text-xs text-muted-foreground font-medium">
            <Link href="#engine" className="hover:text-foreground transition-colors">
              Engine
            </Link>
            <Link href="#architecture" className="hover:text-foreground transition-colors">
              Architecture
            </Link>
            <Link href="/dashboard" className="hover:text-foreground transition-colors">
              Console
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
