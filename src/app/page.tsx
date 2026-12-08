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

export default function LandingPage() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(false);
  const router = useRouter();
  
  // Refs
  const mainRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const heroCardRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  
  // Signature Sequence Refs
  const seqContainerRef = useRef<HTMLDivElement>(null);
  const codePanelRef = useRef<HTMLDivElement>(null);
  const astPanelRef = useRef<HTMLDivElement>(null);
  const aiPanelRef = useRef<HTMLDivElement>(null);
  const connectionLineRef = useRef<HTMLDivElement>(null);

  // Main GSAP Animations
  useEffect(() => {
    const ctx = gsap.context(() => {
      // Header scroll effect
      ScrollTrigger.create({
        start: "top -50",
        onUpdate: (self: any) => {
          setIsScrolled(self.progress > 0);
        }
      });

      // Hero Animation Timeline
      const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
      
      // Set initial states
      gsap.set(titleRef.current, { opacity: 0, y: 30 });
      gsap.set([subtitleRef.current, ctaRef.current], { opacity: 0, y: 20 });
      gsap.set(heroCardRef.current, { opacity: 0, scale: 0.95, rotationX: 10, y: 40 });
      
      // Animate in
      tl.to(titleRef.current, { opacity: 1, y: 0, duration: 1.2, delay: 0.2 })
        .to(subtitleRef.current, { opacity: 1, y: 0, duration: 1.2 }, "-=0.8")
        .to(ctaRef.current, { opacity: 1, y: 0, duration: 1 }, "-=1")
        .to(heroCardRef.current, { opacity: 1, scale: 1, rotationX: 0, y: 0, duration: 1.5, ease: "power4.out" }, "-=0.8");

      // Interactive 3D hover on hero card
      if (heroCardRef.current) {
        const card = heroCardRef.current;
        const handleMouseMove = (e: MouseEvent) => {
          const rect = card.getBoundingClientRect();
          const x = e.clientX - rect.left - rect.width / 2;
          const y = e.clientY - rect.top - rect.height / 2;
          
          gsap.to(card, {
            rotationY: x * 0.02,
            rotationX: -y * 0.02,
            duration: 0.5,
            ease: "power2.out",
            transformPerspective: 1000
          });
        };
        const handleMouseLeave = () => {
          gsap.to(card, { rotationY: 0, rotationX: 0, duration: 1, ease: "elastic.out(1, 0.3)" });
        };
        card.addEventListener("mousemove", handleMouseMove);
        card.addEventListener("mouseleave", handleMouseLeave);
      }
    }, mainRef);
    return () => ctx.revert();
  }, []);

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
    <div ref={mainRef} className="relative min-h-screen bg-background text-foreground overflow-hidden selection:bg-foreground selection:text-background font-sans">
      
      {/* Premium Ambient Background */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-[var(--accent-verified)] opacity-[0.03] blur-[120px] rounded-full mix-blend-screen" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-[var(--accent-info)] opacity-[0.02] blur-[150px] rounded-full mix-blend-screen" />
        {/* Architectural Grid */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_0%,#000_70%,transparent_100%)]" />
      </div>

      {/* Navigation */}
      <header className={`fixed top-0 w-full z-50 transition-all duration-500 ease-[var(--animate-ease-spring)] ${isScrolled ? "py-4 bg-background/70 backdrop-blur-xl border-b border-border-subtle shadow-sm" : "py-6 bg-transparent border-transparent"}`}>
        <div className="max-w-7xl mx-auto px-6 md:px-12 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg bg-foreground flex items-center justify-center transition-transform group-hover:scale-105 duration-300">
              <ShieldCheck className="w-5 h-5 text-background" strokeWidth={2.5} />
            </div>
            <span className="font-heading font-bold tracking-tight text-lg">ProofSec <span className="text-muted-foreground font-medium">XAI</span></span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-[14px] font-medium text-muted-foreground">
            <NavLink href="#investigation">Investigation</NavLink>
            <NavLink href="#engine">The Engine</NavLink>
            <NavLink href="#architecture">Architecture</NavLink>
          </nav>

          <div className="flex items-center gap-4">
            <Link href="/login" className="text-[14px] font-medium text-muted-foreground hover:text-foreground transition-colors hidden md:block">
              Sign In
            </Link>
            <button 
              onClick={handleStartInvestigation}
              disabled={isCheckingAuth}
              className="h-9 px-4 inline-flex items-center justify-center rounded-full bg-foreground text-background text-[13px] font-medium tracking-wide hover:scale-105 transition-transform duration-300 shadow-[0_0_15px_rgba(255,255,255,0.1)] disabled:opacity-80"
            >
              {isCheckingAuth ? "Starting..." : "Launch Console"}
            </button>
          </div>
        </div>
      </header>
          
          {/* HERO SECTION */}
          <section ref={heroRef} className="relative z-10 pt-40 pb-20 md:pt-52 md:pb-32 px-6 flex flex-col items-center justify-center text-center max-w-7xl mx-auto min-h-[90vh]">
            <Badge variant="outline" className="mb-8 border-border-subtle bg-surface/50 backdrop-blur-md px-3 py-1 text-[12px] font-medium tracking-wide">
              <span className="w-2 h-2 rounded-full bg-[var(--accent-verified)] mr-2 animate-pulse" />
              Engine v2.0 Online
            </Badge>
            
            <h1 ref={titleRef} className="font-heading font-semibold tracking-tighter text-[56px] md:text-[96px] leading-[0.95] text-foreground mb-8 max-w-5xl">
              Don't guess.<br className="hidden md:block"/> Prove it.
            </h1>
            
            <p ref={subtitleRef} className="text-[18px] md:text-[22px] text-muted-foreground max-w-2xl leading-relaxed mb-10 font-medium">
              The first Investigation Operating System built for security engineers. Deterministic evidence extraction powered by transparent AI.
            </p>
            
            <div ref={ctaRef} className="flex flex-col sm:flex-row items-center gap-4 mb-24">
              <button 
                onClick={handleStartInvestigation}
                disabled={isCheckingAuth}
                className="group flex items-center justify-center gap-2 bg-foreground text-background font-medium text-[15px] h-14 px-8 rounded-full hover:bg-foreground/90 transition-all duration-300 shadow-xl shadow-foreground/5 disabled:opacity-90 disabled:cursor-wait"
              >
                {isCheckingAuth ? (
                  <>
                    <span className="start-btn-text">Initializing Secure Environment...</span>
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </>
                ) : (
                  <>
                    Start Investigation
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
              <Link href="#engine" className="flex items-center justify-center gap-2 bg-transparent text-foreground font-medium text-[15px] h-14 px-8 rounded-full border border-border-subtle hover:bg-surface-active transition-colors duration-300">
                Read the Docs
              </Link>
            </div>

            {/* Interactive Hero Card */}
            <div ref={heroCardRef} className="relative w-full max-w-4xl mx-auto rounded-[2rem] border border-border/50 bg-[#0A0A0A]/80 backdrop-blur-2xl shadow-2xl shadow-black/50 overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-br from-white/[0.03] to-transparent pointer-events-none" />
              
              {/* Fake IDE Header */}
              <div className="h-12 border-b border-border/50 flex items-center px-4 gap-2 bg-black/20">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-border" />
                  <div className="w-3 h-3 rounded-full bg-border" />
                  <div className="w-3 h-3 rounded-full bg-border" />
                </div>
                <div className="mx-auto flex items-center gap-2 px-3 py-1 rounded-md bg-surface border border-border-subtle text-[11px] font-mono text-muted-foreground">
                  <ShieldCheck className="w-3 h-3 text-[var(--accent-verified)]" />
                  src/api/auth.ts
                </div>
              </div>

              {/* Fake IDE Content */}
              <div className="p-6 md:p-10 font-mono text-[13px] md:text-[15px] leading-relaxed text-left overflow-hidden relative h-[300px]">
                <div className="text-muted-foreground/50 absolute left-6 top-6 md:left-10 md:top-10 select-none flex flex-col items-end pr-4 border-r border-border/30">
                  <span>12</span><span>13</span><span>14</span><span>15</span><span>16</span><span>17</span>
                </div>
                <div className="pl-12">
                  <div className="text-[var(--accent-info)]">export const <span className="text-foreground">loginHandler</span> = async (req, res) =&gt; {'{'}</div>
                  <div className="pl-4">
                    <div className="text-muted-foreground">// Vulnerable sink detected below</div>
                    <div>const query = <span className="text-[var(--accent-critical)] underline decoration-wavy decoration-[var(--accent-critical)]">`SELECT * FROM users WHERE email = '${'{'}req.body.email{'}'}'`</span>;</div>
                    <div>const user = await db.query(query);</div>
                    <div className="mt-2 text-[var(--accent-verified)]">return <span className="text-foreground">res.json(user)</span>;</div>
                  </div>
                  <div>{'}'}</div>
                </div>

                {/* Overlay Pulse */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[200px] h-[200px] bg-[var(--accent-critical)]/10 blur-[50px] rounded-full pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
              </div>
            </div>
          </section>

          {/* STORYTELLING SEQUENCE: The Engine */}
          <section id="engine" className="relative z-10 py-32 bg-surface/30 border-y border-border-subtle">
            <div className="max-w-7xl mx-auto px-6">
              <div className="text-center mb-32">
                <h2 className="font-heading font-semibold text-[32px] md:text-[48px] tracking-tight mb-4">Evidence Before Intelligence.</h2>
                <p className="text-muted-foreground text-[18px] max-w-2xl mx-auto">
                  LLMs are unpredictable. Compilers are not. ProofSec extracts deterministic AST graphs before AI ever looks at the code.
                </p>
              </div>

              {/* Signature Interaction Sequence */}
              <div ref={seqContainerRef} className="relative h-[80vh] flex flex-col md:flex-row items-center justify-center gap-8 md:gap-0 max-w-5xl mx-auto">
                
                {/* 1. Source Code */}
                <div ref={codePanelRef} className="w-full md:w-[40%] bg-surface border border-border rounded-xl p-5 shadow-lg z-10 relative">
                  <div className="flex items-center gap-2 mb-4 pb-4 border-b border-border-subtle text-[12px] font-mono text-muted-foreground uppercase tracking-widest">
                    <Terminal className="w-4 h-4" /> 01. Raw Source
                  </div>
                  <div className="font-mono text-[13px] text-muted-foreground">
                    const <span className="text-foreground">input</span> = req.query.id;<br/>
                    db.exec(<span className="text-[var(--accent-critical)]">input</span>);
                  </div>
                </div>

                {/* 2. Connection */}
                <div ref={connectionLineRef} className="hidden md:block w-[20%] h-px bg-gradient-to-r from-[var(--accent-critical)] to-[var(--accent-info)] relative z-0 origin-left">
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[var(--accent-info)] shadow-[0_0_10px_var(--accent-info)]" />
                </div>

                {/* 3. AST Extracted */}
                <div ref={astPanelRef} className="w-full md:w-[40%] bg-surface border border-border rounded-xl p-5 shadow-lg z-10 relative">
                  <div className="flex items-center gap-2 mb-4 pb-4 border-b border-border-subtle text-[12px] font-mono text-muted-foreground uppercase tracking-widest">
                    <Workflow className="w-4 h-4" /> 02. AST Taint Graph
                  </div>
                  <div className="flex flex-col gap-2 font-mono text-[11px]">
                    <div className="p-2 rounded bg-background border border-border-subtle flex items-center justify-between">
                      <span className="text-[var(--accent-critical)]">Source</span>
                      <span className="text-muted-foreground">req.query</span>
                    </div>
                    <div className="w-px h-4 bg-border mx-auto" />
                    <div className="p-2 rounded bg-background border border-border-subtle flex items-center justify-between">
                      <span className="text-[var(--accent-warning)]">Assignment</span>
                      <span className="text-muted-foreground">const input</span>
                    </div>
                    <div className="w-px h-4 bg-border mx-auto" />
                    <div className="p-2 rounded bg-background border border-[var(--accent-critical)]/30 flex items-center justify-between shadow-[0_0_15px_rgba(239,68,68,0.1)]">
                      <span className="text-[var(--accent-critical)] font-bold">Sink</span>
                      <span className="text-foreground">db.exec()</span>
                    </div>
                  </div>
                </div>

                {/* 4. AI Semantic Overlay */}
                <div ref={aiPanelRef} className="absolute inset-0 m-auto w-full md:w-[60%] h-fit bg-surface-active/80 backdrop-blur-xl border border-border rounded-2xl p-6 shadow-2xl z-30 opacity-0 transform translate-y-10">
                  <div className="flex items-center gap-2 mb-4 pb-4 border-b border-border-subtle text-[12px] font-mono text-[var(--accent-verified)] uppercase tracking-widest">
                    <Cpu className="w-4 h-4" /> 03. AI Verification
                  </div>
                  <h4 className="text-lg font-heading font-medium text-foreground mb-2">SQL Injection Confirmed</h4>
                  <p className="text-[14px] text-muted-foreground leading-relaxed">
                    The AST graph confirms that un-sanitized user input from <code className="bg-background px-1 rounded text-foreground">req.query.id</code> flows directly into the execution sink <code className="bg-background px-1 rounded text-foreground">db.exec()</code>. There are no sanitizer nodes present in the execution path.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* FEATURES GRID */}
          <section id="architecture" className="relative z-10 py-32 max-w-7xl mx-auto px-6">
             <div className="text-center mb-20">
                <h2 className="font-heading font-semibold text-[32px] md:text-[48px] tracking-tight mb-4">Uncompromising Precision.</h2>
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
          <section className="relative z-10 py-32 border-t border-border-subtle bg-surface-active">
            <div className="max-w-4xl mx-auto px-6 text-center">
              <h2 className="font-heading font-semibold text-[40px] md:text-[64px] tracking-tight mb-6">Start Investigating.</h2>
              <p className="text-muted-foreground text-[18px] mb-10 max-w-xl mx-auto">
                Experience the clarity of an enterprise-grade security operating system.
              </p>
              <button 
                onClick={handleStartInvestigation}
                disabled={isCheckingAuth}
                className="inline-flex items-center justify-center gap-2 bg-foreground text-background font-medium text-[15px] h-14 px-10 rounded-full hover:scale-105 active:scale-[0.98] transition-transform duration-300 shadow-xl disabled:opacity-80 disabled:scale-100"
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
          <footer className="relative z-10 py-12 px-6 border-t border-border-subtle bg-background">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-2 font-heading font-bold tracking-tight">
                <ShieldCheck className="w-5 h-5 text-foreground" strokeWidth={2.5} />
                <span>ProofSec XAI</span>
              </div>
              <div className="text-[13px] text-muted-foreground font-mono">
                System Status: <span className="text-[var(--accent-verified)]">Operational</span>
              </div>
              <div className="flex gap-6 text-[13px] text-muted-foreground font-medium">
                <Link href="#" className="hover:text-foreground transition-colors">Documentation</Link>
                <Link href="#" className="hover:text-foreground transition-colors">Privacy</Link>
                <Link href="#" className="hover:text-foreground transition-colors">Terms</Link>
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
    <div ref={cardRef} className="group relative p-8 rounded-3xl bg-surface/30 border border-border-subtle hover:bg-surface-hover transition-colors duration-500 overflow-hidden">
      {/* Hover glow effect */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-foreground/[0.03] blur-3xl rounded-full translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
      
      <div className="w-10 h-10 rounded-xl bg-background border border-border shadow-sm flex items-center justify-center mb-6 text-foreground group-hover:scale-110 transition-transform duration-500 ease-[var(--animate-ease-spring)]">
        {icon}
      </div>
      <h3 className="font-heading font-semibold text-lg mb-3 text-foreground tracking-tight">{title}</h3>
      <p className="text-muted-foreground text-[14px] leading-relaxed">{desc}</p>
    </div>
  );
}
