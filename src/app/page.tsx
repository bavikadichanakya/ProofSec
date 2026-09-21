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
import ProofSecHero from "@/components/ui/ProofSecHero";
import BentoFeatures from "@/components/ui/BentoFeatures";
import FloatingParticles from "@/components/ui/FloatingParticles";

export default function LandingPage() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(false);
  const router = useRouter();

  // Refs
  const mainRef = useRef<HTMLDivElement>(null);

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

      {/* AMBIENT PARTICLES */}
      <FloatingParticles />

      {/* NEW HERO */}
      <ProofSecHero />


      {/* BENTO BOX FEATURES */}
      <BentoFeatures />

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
          <Link href="/" className="flex items-center gap-2 font-sg font-bold tracking-tight text-white hover:opacity-80 transition-opacity">
            <ShieldCheck className="w-5 h-5 text-white" strokeWidth={2.5} />
            <span>ProofSec XAI</span>
          </Link>
          <div className="text-[13px] text-[#949494] font-jb text-center">
            &copy; {new Date().getFullYear()} ProofSec. All rights reserved. <br className="hidden md:block" />
            <a href="mailto:support@proofsec.ai" className="hover:text-white transition-colors">support@proofsec.ai</a>
          </div>
          <div className="flex gap-6 text-[13px] text-[#949494] font-jb font-medium">
            <Link href="/docs" className="hover:text-white transition-colors">Documentation</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-white transition-colors">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}


