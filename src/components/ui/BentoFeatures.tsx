"use client";

import React, { useRef } from "react";
import { motion, useMotionTemplate, useMotionValue } from "framer-motion";
import { ShieldCheck, Code2, Cpu, Eye, Workflow, Search } from "lucide-react";

interface BentoCardProps {
  title: string;
  desc: string;
  icon: React.ReactNode;
  className?: string;
}

function BentoCard({ title, desc, icon, className = "" }: BentoCardProps) {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  function handleMouseMove({ currentTarget, clientX, clientY }: React.MouseEvent) {
    const { left, top } = currentTarget.getBoundingClientRect();
    mouseX.set(clientX - left);
    mouseY.set(clientY - top);
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      className={`group relative overflow-hidden rounded-2xl bg-white/[0.03] backdrop-blur-xl border border-emerald-500/20 flex flex-col p-6 transition-colors hover:bg-white/[0.05] hover:border-emerald-500/40 ${className}`}
    >
      {/* Liquid Glass Hover Effect via Framer Motion */}
      <motion.div
        className="pointer-events-none absolute -inset-px rounded-[24px] opacity-0 transition duration-300 group-hover:opacity-100"
        style={{
          background: useMotionTemplate`
            radial-gradient(
              350px circle at ${mouseX}px ${mouseY}px,
              rgba(94, 210, 156, 0.1),
              transparent 80%
            )
          `,
        }}
      />
      
      <div className="relative z-10 w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-6 text-white group-hover:scale-110 transition-transform duration-500 ease-out">
        {icon}
      </div>
      
      <div className="relative z-10">
        <h3 className="text-white text-[22px] font-bold tracking-wide mb-2" style={{ fontFamily: 'var(--font-clash)' }}>
          {title}
        </h3>
        <p className="text-white/50 text-[14px] leading-relaxed" style={{ fontFamily: 'var(--font-inter)' }}>
          {desc}
        </p>
      </div>
    </div>
  );
}

export default function BentoFeatures() {
  return (
    <section id="architecture" className="relative z-10 py-32 px-6 max-w-7xl mx-auto w-full">
      <div className="text-left mb-16">
        <h2 className="text-white text-[32px] md:text-[56px] font-semibold tracking-tighter uppercase flex flex-wrap items-center gap-1 md:gap-2" style={{ fontFamily: 'var(--font-clash)' }}>
          <span>Uncompromising</span>
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-white to-white/30">Precision.</span>
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 auto-rows-[minmax(280px,auto)]">
        
        {/* Large Feature 1 */}
        <BentoCard 
          className="md:col-span-2"
          icon={<Code2 className="w-6 h-6 text-[#5ed29c]" />}
          title="Language Agnostic AST"
          desc="Parse Python, TypeScript, Go, and Rust into a unified semantic graph for cross-language analysis, without complex environment setups."
        />

        {/* Square Feature 2 */}
        <BentoCard 
          icon={<Workflow className="w-6 h-6 text-[#5ed29c]" />}
          title="Data Flow Tracking"
          desc="Follow variables through complex reassignments and module boundaries seamlessly."
        />

        {/* Square Feature 3 */}
        <BentoCard 
          icon={<ShieldCheck className="w-6 h-6 text-[#5ed29c]" />}
          title="Sanitizer Awareness"
          desc="Automatically recognize validation wrappers to halt tracing when data is proven safe."
        />

        {/* Large Feature 4 */}
        <BentoCard 
          className="md:col-span-2"
          icon={<Cpu className="w-6 h-6 text-[#5ed29c]" />}
          title="Local Evaluation Model"
          desc="Keep your intellectual property absolutely secure. Run the verification model entirely within your infrastructure with zero external data leaks."
        />

      </div>
    </section>
  );
}
