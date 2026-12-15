"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Code2,
  FolderGit2,
  ShieldCheck,
  Sparkles,
  Workflow,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Routes } from "@/lib/routes";

const TUTORIAL_STEPS = [
  {
    title: "1. Pick a Codebase to Scan",
    subtitle: "Connect GitHub, paste a public repo URL, or upload a ZIP",
    icon: FolderGit2,
    accent: "text-cyan-500",
    points: [
      "Click New Investigation from the Overview page or sidebar.",
      "Choose Import from GitHub (OAuth), Paste GitHub URL, or Upload ZIP.",
      "Select a branch/commit and click Start Investigation.",
    ],
    ctaLabel: "Open New Investigation",
    ctaHref: Routes.investigate(),
  },
  {
    title: "2. How the Scan Pipeline Works",
    subtitle: "Deterministic Semgrep rules + Gemini AI verification",
    icon: Workflow,
    accent: "text-emerald-500",
    points: [
      "Jobs run in the background worker (started automatically with npm run dev:all).",
      "Semgrep checks custom taint rules (semgrep.yml) + auto rulesets first.",
      "Gemini verifies findings, explains the root cause, and builds an attack path.",
    ],
    ctaLabel: "View Investigations",
    ctaHref: Routes.investigations(),
  },
  {
    title: "3. Read the 3-Pane Investigation IDE",
    subtitle: "Explorer on the left, Code/Risk Map in the center, AI Copilot on the right",
    icon: Code2,
    accent: "text-amber-500",
    points: [
      "Left (Explorer): Click any file or flagged vulnerability to jump to the line.",
      "Center: Toggle between Source Editor (Monaco) and Repository Risk Map (React Flow graph).",
      "Right (AI Security Copilot): Inspect the root cause, exploit path, and secure code fix.",
    ],
    ctaLabel: "Browse Findings",
    ctaHref: Routes.findings(),
  },
  {
    title: "4. Runtime Guardrails, Red-Team & Compliance",
    subtitle: "Test live AI safety policies beyond static code scanning",
    icon: ShieldCheck,
    accent: "text-cyan-500",
    points: [
      "Runtime Guardrails: Simulate block, redact, and log-only prompt/PII policies.",
      "DAST Red-Team: Probe endpoints or built-in mock://vulnerable and mock://hardened targets.",
      "Compliance: Generate and export EU AI Act & India DPDP audit reports (JSON/MD/HTML).",
    ],
    ctaLabel: "Open Runtime Guardrails",
    ctaHref: Routes.guardrails(),
  },
] as const;

export function TutorialButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const step = TUTORIAL_STEPS[stepIndex];
  const Icon = step.icon;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setStepIndex(0);
          setOpen(true);
        }}
        className={className}
      >
        <BookOpen className="w-3.5 h-3.5 mr-1.5" />
        How to Use
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="proofsec-tutorial-title"
        >
          <div className="w-full max-w-xl rounded-2xl border border-border bg-background text-foreground shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface/60">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-500" />
                <span className="text-sm font-semibold">ProofSec Quick-Start Guide</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close tutorial"
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step Pills */}
            <div className="flex items-center gap-1.5 px-5 pt-4">
              {TUTORIAL_STEPS.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => setStepIndex(idx)}
                  className={`flex-1 h-1.5 rounded-full transition-colors ${
                    idx === stepIndex
                      ? "bg-cyan-500"
                      : idx < stepIndex
                      ? "bg-emerald-500/70"
                      : "bg-border"
                  }`}
                  aria-label={`Step ${idx + 1}`}
                />
              ))}
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-surface border border-border shrink-0">
                  <Icon className={`w-5 h-5 ${step.accent}`} />
                </div>
                <div>
                  <h2
                    id="proofsec-tutorial-title"
                    className="text-lg font-heading font-semibold tracking-tight"
                  >
                    {step.title}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">{step.subtitle}</p>
                </div>
              </div>

              <ul className="space-y-2.5 text-sm text-muted-foreground bg-surface/60 border border-border rounded-xl p-4">
                {step.points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-cyan-500 shrink-0" />
                    <span className="text-foreground/90 leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-border bg-surface/40">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={stepIndex === 0}
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Back
                </Button>
                <span className="text-xs font-mono text-muted-foreground">
                  {stepIndex + 1} / {TUTORIAL_STEPS.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Link href={step.ctaHref} onClick={() => setOpen(false)}>
                  <Button type="button" variant="outline" size="sm">
                    {step.ctaLabel}
                  </Button>
                </Link>
                {stepIndex < TUTORIAL_STEPS.length - 1 ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setStepIndex((i) => i + 1)}
                  >
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button type="button" size="sm" onClick={() => setOpen(false)}>
                    Done
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
