"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, ShieldCheck, Code2, Cpu, Eye, Workflow, Search, Terminal, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { gsap, ScrollTrigger, ScrollSmoother, matchMedia } from "@/lib/gsap/setup";
import { useReveal, useSplitText, useHoverGlow } from "@/lib/gsap/hooks";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";

import { Routes } from "@/lib/routes";
import CyberHero from "@/components/ui/cyber-hero";
import ScrollReveal from "@/components/ui/ScrollReveal";

export default function LandingPage() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(false);
  const router = useRouter();
  
  // Refs
  const mainRef = useRef<HTMLDivElement>(null);
  
  // Signature Sequence Refs
  const seqContainerRef = useRef<HTMLDivElement>(null);
  const codePanelRef = useRef<HTMLDivElement>(null);
  const astPanelRef = useRef<HTMLDivElement>(null);
  const aiPanelRef = useRef<HTMLDivElement>(null);
  const connectionLineRef = useRef<HTMLDivElement>(null);

  // Signature Sequence (Scroll-driven storytelling)
  useEffect(() => {
    const ctx = gsap.context(() => {
      matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: seqContainerRef.current,
            start: "top 20%",
            end: "+=200%",
            scrub: 1,
            pin: true,
          }
        });

        // 1. Code Panel slides in and focuses
        tl.fromTo(codePanelRef.current, 
          { opacity: 0, y: 50, scale: 0.95 },
          { opacity: 1, y: 0, scale: 1, duration: 1 }
        )
        // 2. Line draws from Code to AST
        .fromTo(connectionLineRef.current,
          { scaleX: 0, opacity: 0, transformOrigin: "left center" },
          { scaleX: 1, opacity: 1, duration: 0.5 }
        )
        // 3. AST Extracted
        .fromTo(astPanelRef.current,
          { opacity: 0, x: -30 },
          { opacity: 1, x: 0, duration: 1 }
        )
        // 4. Code shifts, AI panel overlays
        .to([codePanelRef.current, astPanelRef.current, connectionLineRef.current], 
          { opacity: 0.3, scale: 0.95, duration: 1 }
        )
        .fromTo(aiPanelRef.current,
          { opacity: 0, y: 30, backdropFilter: "blur(0px)" },
          { opacity: 1, y: -40, backdropFilter: "blur(12px)", duration: 1.2 }
        );
      });
    }, mainRef);
    return () => ctx.revert();
  }, []);

  const handleStartInvestigation = async () => {
    setIsCheckingAuth(true);
    
    const supabase = createClient();
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session) {
        router.prefetch("/dashboard");
        router.push(Routes.dashboard());
      } else {
        router.prefetch("/login");
        router.push("/login");
      }
    } catch (error) {
      router.push("/login");
    }
  };

  return (
    <div ref={mainRef} className="relative min-h-screen text-white selection:bg-white selection:text-black font-sg overflow-x-hidden dark">
      
      {/* CYBER HERO */}
      <CyberHero />

      {/* STORYTELLING SEQUENCE: The Engine */}
      <section id="engine" className="relative z-10 py-32">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-left mb-32 max-w-3xl">
            <h2 className="font-sg font-bold text-[40px] md:text-[56px] leading-[1.1] tracking-tight mb-6 text-white">
              Evidence Before <span className="text-transparent bg-clip-text bg-gradient-to-r from-white to-white/50">Intelligence.</span>
            </h2>
            <ScrollReveal
              baseOpacity={0}
              enableBlur={true}
              baseRotation={0}
              blurStrength={10}
              textClassName="text-[#a1a1aa] font-jb text-[18px] leading-relaxed max-w-2xl"
            >
              LLMs guess. Compilers prove. ProofSec extracts deterministic AST graphs to find vulnerabilities mathematically, employing AI exclusively to summarize and explain the evidence.
            </ScrollReveal>
          </div>

              {/* Signature Interaction Sequence */}
              <div ref={seqContainerRef} className="relative h-[80vh] flex flex-col md:flex-row items-center justify-center gap-8 md:gap-0 max-w-5xl mx-auto">
                
                {/* 1. Source Code */}
                <div ref={codePanelRef} className="w-full md:w-[40%] bg-black/60 backdrop-blur-md border border-white/10 rounded-xl p-5 shadow-lg z-10 relative">
                  <div className="flex items-center gap-2 mb-4 pb-4 border-b border-white/10 text-[12px] font-jb text-[#949494] uppercase tracking-widest">
                    <Terminal className="w-4 h-4" /> 01. Raw Source
                  </div>
                  <div className="font-jb text-[13px] text-[#e6e6e6]">
                    const <span className="text-white">input</span> = req.query.id;<br/>
                    db.exec(<span className="text-[#c81b1c]">input</span>);
                  </div>
                </div>


                {/* 2. Connection */}
                <div ref={connectionLineRef} className="hidden md:block w-[20%] h-px bg-gradient-to-r from-[var(--accent-critical)] to-[var(--accent-info)] relative z-0 origin-left">
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[var(--accent-info)] shadow-[0_0_10px_var(--accent-info)]" />
                </div>

                {/* 3. AST Extracted */}
                <div ref={astPanelRef} className="w-full md:w-[40%] bg-black/60 backdrop-blur-md border border-white/10 rounded-xl p-5 shadow-lg z-10 relative">
                  <div className="flex items-center gap-2 mb-4 pb-4 border-b border-white/10 text-[12px] font-jb text-[#949494] uppercase tracking-widest">
                    <Workflow className="w-4 h-4" /> 02. AST Taint Graph
                  </div>
                  <div className="flex flex-col gap-2 font-jb text-[11px]">
                    <div className="p-2 rounded bg-white/5 border border-white/10 flex items-center justify-between">
                      <span className="text-[#c81b1c]">Source</span>
                      <span className="text-[#949494]">req.query</span>
                    </div>
                    <div className="w-px h-4 bg-white/10 mx-auto" />
                    <div className="p-2 rounded bg-white/5 border border-white/10 flex items-center justify-between">
                      <span className="text-[#c81b1c] opacity-80">Assignment</span>
                      <span className="text-[#949494]">const input</span>
                    </div>
                    <div className="w-px h-4 bg-white/10 mx-auto" />
                    <div className="p-2 rounded bg-white/5 border border-[#c81b1c]/30 flex items-center justify-between shadow-[0_0_15px_rgba(200,27,28,0.1)]">
                      <span className="text-[#c81b1c] font-bold">Sink</span>
                      <span className="text-white">db.exec()</span>
                    </div>
                  </div>
                </div>

                {/* 4. AI Semantic Overlay */}
                <div ref={aiPanelRef} className="absolute inset-0 m-auto w-full md:w-[60%] h-fit bg-[#000]/80 backdrop-blur-xl border border-white/20 rounded-2xl p-6 shadow-2xl z-30 opacity-0 transform translate-y-10">
                  <div className="flex items-center gap-2 mb-4 pb-4 border-b border-white/10 text-[12px] font-jb text-[#e6e6e6] uppercase tracking-widest">
                    <Cpu className="w-4 h-4" /> 03. AI Evidence Summary
                  </div>
                  <h4 className="text-lg font-sg font-bold text-white mb-2">SQL Injection Confirmed</h4>
                  <p className="text-[14px] text-[#949494] font-jb leading-relaxed">
                    The AST graph confirms that un-sanitized user input from <code className="bg-white/10 px-1 rounded text-white">req.query.id</code> flows directly into the execution sink <code className="bg-white/10 px-1 rounded text-white">db.exec()</code>. There are no sanitizer nodes present in the execution path.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* FEATURES GRID */}
          <section id="architecture" className="relative z-10 py-32 max-w-7xl mx-auto px-6">
             <div className="text-center mb-20">
                <h2 className="font-sg font-bold text-[32px] md:text-[48px] tracking-tight mb-4 text-white">Uncompromising Precision.</h2>
              </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <PremiumFeatureCard 
                icon={<Code2 className="w-5 h-5 text-foreground" />}
                title="Language Agnostic AST"
                desc="Parse Python, TypeScript, Go, and Rust into a unified semantic graph for cross-language analysis."
              />
              <PremiumFeatureCard 
                icon={<Workflow className="w-5 h-5 text-foreground" />}
                title="Data Flow Tracking"
                desc="Follow variables through complex reassignments, function calls, and module boundaries."
              />
              <PremiumFeatureCard 
                icon={<ShieldCheck className="w-5 h-5 text-foreground" />}
                title="Sanitizer Awareness"
                desc="Automatically recognize validation wrappers and halt tracing when data is proven safe."
              />
              <PremiumFeatureCard 
                icon={<Eye className="w-5 h-5 text-foreground" />}
                title="Progressive Disclosure"
                desc="Start with a high-level severity score. Drill down to the exact bytecode instruction."
              />
              <PremiumFeatureCard 
                icon={<Cpu className="w-5 h-5 text-foreground" />}
                title="Local Evaluation Model"
                desc="Keep your intellectual property secure. Run the verification model entirely within your infrastructure."
              />
              <PremiumFeatureCard 
                icon={<Search className="w-5 h-5 text-foreground" />}
                title="Zero-Noise Output"
                desc="If it cannot be proven through a deterministic execution path, it is not reported as a vulnerability."
              />
            </div>
          </section>

          {/* FINAL CTA */}
          <section className="relative z-10 py-32 border-t border-white/10">
            <div className="max-w-4xl mx-auto px-6 text-center">
              <h2 className="font-sg font-bold text-[40px] md:text-[64px] tracking-tight mb-6 text-white">Start Investigating.</h2>
              <p className="text-[#e6e6e6] font-jb text-[18px] mb-10 max-w-xl mx-auto">
                Experience the clarity of an enterprise-grade security operating system.
              </p>
              <button 
                onClick={handleStartInvestigation}
                disabled={isCheckingAuth}
                className="inline-flex items-center justify-center gap-2 bg-white text-black font-sg font-bold text-[15px] h-14 px-10 rounded-full hover:scale-105 active:scale-[0.98] transition-transform duration-300 shadow-xl disabled:opacity-80 disabled:scale-100"
              >
                {isCheckingAuth ? (
                  <>
                    <span className="start-btn-text">Initializing...</span>
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </>
                ) : (
                  "Enter Console"
                )}
              </button>
            </div>
          </section>

          {/* FOOTER */}
          <footer className="relative z-10 py-12 px-6 border-t border-white/10">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-2 font-sg font-bold tracking-tight text-white">
                <ShieldCheck className="w-5 h-5 text-white" strokeWidth={2.5} />
                <span>ProofSec XAI</span>
              </div>
              <div className="text-[13px] text-[#949494] font-jb">
                System Status: <span className="text-white">Operational</span>
              </div>
              <div className="flex gap-6 text-[13px] text-[#949494] font-jb font-medium">
                <Link href="#" className="hover:text-white transition-colors">Documentation</Link>
                <Link href="#" className="hover:text-white transition-colors">Privacy</Link>
                <Link href="#" className="hover:text-white transition-colors">Terms</Link>
              </div>
            </div>
          </footer>
    </div>
  );
}

// Subcomponents
function NavLink({ href, children }: { href: string, children: React.ReactNode }) {
  return (
    <Link href={href} className="group relative px-1 py-2 hover:text-foreground transition-colors">
      {children}
      <span className="absolute left-0 bottom-0 w-full h-[2px] bg-foreground scale-x-0 origin-right transition-transform duration-300 ease-[var(--animate-ease-spring)] group-hover:scale-x-100 group-hover:origin-left" />
    </Link>
  );
}

function PremiumFeatureCard({ icon, title, desc }: { icon: React.ReactNode, title: string, desc: string }) {
  const cardRef = useRef<HTMLDivElement>(null);
  useReveal(cardRef, { y: 30, opacity: 0, duration: 0.8 });

  return (
    <div ref={cardRef} className="group relative p-8 rounded-3xl bg-black/40 backdrop-blur-sm border border-white/10 hover:bg-black/60 hover:border-white/20 transition-all duration-500 overflow-hidden">
      {/* Hover glow effect */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-white/[0.05] blur-3xl rounded-full translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
      
      <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mb-6 text-white group-hover:scale-110 transition-transform duration-500 ease-[var(--animate-ease-spring)]">
        {icon}
      </div>
      <h3 className="font-sg font-bold text-lg mb-3 text-white tracking-tight">{title}</h3>
      <p className="text-[#949494] font-jb text-[14px] leading-relaxed">{desc}</p>
    </div>
  );
}
