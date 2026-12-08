"use client";

import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle, Loader2, ArrowRight, ShieldCheck, Database, FileCode, AlertTriangle, Code, Play, Bug, FileSearch, Shield, Check } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRouter, useSearchParams } from "next/navigation";

const steps = [
  { id: "read", title: "Parsing Repository", icon: FileCode, time: "00.2s" },
  { id: "detect", title: "Detecting Framework", icon: Code, time: "00.5s" },
  { id: "entry", title: "Finding Entry Points", icon: Play, time: "00.8s" },
  { id: "track", title: "Tracking User Input", icon: ArrowRight, time: "01.2s" },
  { id: "flow", title: "Building Data Flow", icon: Database, time: "01.7s" },
  { id: "static", title: "Running Static Analysis", icon: FileSearch, time: "02.3s" },
  { id: "ai", title: "Validating with AI", icon: Shield, time: "03.0s" },
  { id: "fix", title: "Generating Secure Fix", icon: ShieldCheck, time: "03.5s" },
  { id: "verify", title: "Completed", icon: Check, time: "03.8s" },
];

export default function TimelinePage() {
  const container = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeStep, setActiveStep] = useState(0);
  const [completed, setCompleted] = useState(false);
  
  // This ref stores our timeline so we can control it (replay, pause, etc.)
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  useGSAP(() => {
    // Initial page load animation
    gsap.from(".timeline-header", { opacity: 0, y: -20, duration: 0.5 });
    
    // Create the master sequence
    const tl = gsap.timeline({
      onComplete: () => {
        setCompleted(true);
      }
    });
    
    tlRef.current = tl;

    // For each step, we animate it in, simulate some "work", and then complete it
    steps.forEach((step, index) => {
      // 1. Reveal the step item
      tl.fromTo(`.step-item-${index}`, 
        { opacity: 0, x: -20 },
        { opacity: 1, x: 0, duration: 0.4, ease: "power2.out", 
          onStart: () => setActiveStep(index) 
        }
      );
      
      // 2. Add an artificial delay for the "processing" phase
      // This is where real WebSocket/Polling updates would drive the timeline
      tl.to({}, { duration: 1.2 + Math.random() * 0.8 }); 
      
      // 3. Mark as complete visually (we can use GSAP to animate a checkmark or change colors)
      tl.to(`.step-icon-${index}`, {
        color: "var(--color-primary)",
        scale: 1.1,
        duration: 0.3,
        yoyo: true,
        repeat: 1
      });
    });

  }, { scope: container, dependencies: [] });

  const handleViewResults = () => {
    // Redirect to the Explainable AI panel / Results page
    const scanId = searchParams.get("id");
    if (scanId) {
      router.push(Routes.investigationResult(scanId));
    } else {
      router.push(Routes.investigations());
    }
  };

  const handleReplay = () => {
    setCompleted(false);
    setActiveStep(0);
    if (tlRef.current) {
      tlRef.current.restart();
    }
  };

  return (
    <div ref={container} className="max-w-3xl mx-auto py-8">
      <div className="timeline-header mb-12 text-center">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Live AI Investigation</h1>
        <p className="text-muted-foreground">ProofSec is actively analyzing your codebase...</p>
      </div>

      <Card className="bg-card/50 backdrop-blur-sm border-border">
        <CardContent className="p-8">
          <div className="space-y-8 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const isPast = index < activeStep;
              const isCurrent = index === activeStep && !completed;
              
              return (
                <div key={step.id} className={`step-item-${index} relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active`}>
                  
                  {/* Icon Node */}
                  <div className={`step-icon-${index} flex items-center justify-center w-10 h-10 rounded-full border-4 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 ${isPast || completed ? "bg-primary border-primary/20 text-primary-foreground" : isCurrent ? "bg-background border-primary text-primary" : "bg-background border-border text-muted-foreground"}`}>
                    {isPast || completed ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : isCurrent ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </div>

                  {/* Content Card */}
                  <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl border border-border bg-background shadow-sm">
                    <div className="flex items-center gap-3 mb-1">
                      <Icon className={`w-5 h-5 ${isPast || completed ? "text-primary" : "text-muted-foreground"}`} />
                      <div className="flex flex-col">
                        <span className={`text-xs font-mono mb-1 ${(isPast || completed) ? "text-muted-foreground" : "text-transparent"}`}>
                          {step.time}
                        </span>
                        <h3 className={`font-semibold text-lg ${isCurrent ? "text-foreground" : "text-muted-foreground"}`}>{step.title}</h3>
                      </div>
                    </div>
                    {isCurrent && (
                      <p className="text-sm text-muted-foreground mt-2 animate-pulse">
                        Analyzing logic patterns and tracing user inputs...
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Completion Actions */}
          {completed && (
            <div className="mt-12 flex justify-center gap-4">
              <Button variant="outline" onClick={handleReplay}>
                Replay Investigation
              </Button>
              <Button onClick={handleViewResults} className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_15px_rgba(var(--primary),0.5)]">
                View Final Report <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
