"use client";

import React, { useEffect, useRef, useState, Suspense } from "react";
import Hls from "hls.js";
import { ArrowRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import LoginModal from "./LoginModal";

export default function ProofSecHero() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const router = useRouter();

  // HLS Video Initialization
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const videoSrc = "https://stream.mux.com/tLkHO1qZoaaQOUeVWo8hEBeGQfySP02EPS02BmnNFyXys.m3u8";

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: false, // For sandboxed environments
      });
      hls.loadSource(videoSrc);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(e => console.log("Auto-play prevented", e));
      });

      return () => {
        hls.destroy();
      };
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      // For Safari native HLS support
      video.src = videoSrc;
      video.addEventListener("loadedmetadata", () => {
        video.play().catch(e => console.log("Auto-play prevented", e));
      });
    }
  }, []);

  // Prevent scroll when mobile menu is open
  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  const handleStartInvestigation = async () => {
    const supabase = createClient();
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        router.push("/dashboard");
      } else {
        setIsLoginModalOpen(true);
      }
    } catch (error) {
      setIsLoginModalOpen(true);
    }
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{__html: `
        .liquid-card {
          background: rgba(255, 255, 255, 0.01);
          background-blend-mode: luminosity;
          backdrop-filter: blur(4px);
          box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.1);
          border-radius: 16px;
        }
        .liquid-card::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          padding: 1.4px;
          background: linear-gradient(180deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 100%);
          -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          pointer-events: none;
        }
      `}} />

      {/* --- FIXED BACKGROUND LAYER --- */}
      {/* This ensures the video stays fixed while the rest of the page scrolls over it */}
      <div className="fixed inset-0 w-full h-full z-[-1] overflow-hidden bg-[#070b0a]">
        {/* Video Background */}
        <video 
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover opacity-60"
          autoPlay 
          muted 
          loop 
          playsInline
        />

        {/* Left-to-Right Dark Gradient */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#070b0a] via-[#070b0a]/70 to-transparent" />
        
        {/* Bottom-Up Gradient for readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#070b0a] via-[#070b0a]/40 to-transparent" />

        {/* Grid Lines (Desktop) */}
        <div className="hidden md:block absolute inset-0 pointer-events-none">
          <div className="absolute left-[25%] top-0 bottom-0 w-[1px] bg-white/10" />
          <div className="absolute left-[50%] top-0 bottom-0 w-[1px] bg-white/10" />
          <div className="absolute left-[75%] top-0 bottom-0 w-[1px] bg-white/10" />
        </div>

        {/* Central Ellipse Glow */}
        <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[80%] max-w-[800px] h-[300px] bg-[#008b8b]/40 rounded-[100%] blur-[25px] pointer-events-none" />
        <div className="absolute top-[5%] left-1/2 -translate-x-1/2 w-[50%] max-w-[500px] h-[150px] bg-[#5ed29c]/20 rounded-[100%] blur-[25px] pointer-events-none" />
      </div>

      {/* --- HERO SECTION CONTAINER --- */}
      {/* min-h-screen ensures it takes full height, making the content below scroll naturally */}
      <div className="relative min-h-screen flex flex-col pt-[100px] font-sans selection:bg-[#5ed29c] selection:text-[#070b0a]">
        
        {/* GLOBAL NAVIGATION HEADER */}
        <header className="absolute top-0 left-0 right-0 h-[100px] flex items-center justify-between px-6 md:px-12 z-50">
          <Link href="/" className="flex items-center gap-2">
            {/* Minimalist White Logo */}
            <svg width="32" height="32" viewBox="0 0 46 46" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M23 0V19.5" stroke="#fff" strokeWidth="3"/>
              <path d="M14 10.2L23 19.2L32 10.2" stroke="#fff" strokeWidth="3"/>
              <path d="M46 23H26.5" stroke="#fff" strokeWidth="3"/>
              <path d="M35.8 14L26.8 23L35.8 32" stroke="#fff" strokeWidth="3"/>
              <path d="M23 46V26.5" stroke="#fff" strokeWidth="3"/>
              <path d="M32 35.8L23 26.8L14 35.8" stroke="#fff" strokeWidth="3"/>
              <path d="M0 23H19.5" stroke="#fff" strokeWidth="3"/>
              <path d="M10.2 32L19.2 23L10.2 14" stroke="#fff" strokeWidth="3"/>
            </svg>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-8" style={{ fontFamily: 'var(--font-inter)' }}>
            <Link href="#engine" className="text-[16px] text-white/70 hover:text-[#5ed29c] transition-colors font-medium tracking-wide">ENGINE</Link>
            <Link href="#architecture" className="text-[16px] text-white/70 hover:text-[#5ed29c] transition-colors font-medium tracking-wide">ARCHITECTURE</Link>
            <Link href="#security" className="text-[16px] text-white/70 hover:text-[#5ed29c] transition-colors font-medium tracking-wide">SECURITY</Link>
            <button 
              onClick={handleStartInvestigation}
              className="text-[16px] text-white/70 hover:text-[#5ed29c] transition-colors font-medium tracking-wide uppercase"
            >
              Dashboard
            </button>
          </nav>

          {/* Mobile Hamburger */}
          <button className="md:hidden text-white z-50" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={28} /> : <Menu size={28} />}
          </button>
        </header>

        {/* Mobile Full Screen Menu Overlay */}
        <div className={`fixed inset-0 bg-[#070b0a]/95 backdrop-blur-md z-40 flex flex-col items-center justify-center gap-8 transition-opacity duration-300 md:hidden ${menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
          <Link href="#engine" onClick={() => setMenuOpen(false)} className="text-2xl text-white hover:text-[#5ed29c] transition-colors" style={{ fontFamily: 'var(--font-inter)' }}>ENGINE</Link>
          <Link href="#architecture" onClick={() => setMenuOpen(false)} className="text-2xl text-white hover:text-[#5ed29c] transition-colors" style={{ fontFamily: 'var(--font-inter)' }}>ARCHITECTURE</Link>
          <Link href="#security" onClick={() => setMenuOpen(false)} className="text-2xl text-white hover:text-[#5ed29c] transition-colors" style={{ fontFamily: 'var(--font-inter)' }}>SECURITY</Link>
          <button onClick={() => { setMenuOpen(false); handleStartInvestigation(); }} className="text-2xl text-white hover:text-[#5ed29c] transition-colors uppercase" style={{ fontFamily: 'var(--font-inter)' }}>Dashboard</button>
        </div>

        {/* MAIN HERO CONTENT */}
        <main className="flex-1 flex flex-col items-center justify-center px-6 relative z-10 text-center pb-20">
          
          {/* Eyebrow */}
          <div className="mb-8" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
            <span className="text-[#5ed29c] font-bold text-[11px] tracking-[0.2em] uppercase">
              ProofSec
            </span>
          </div>



          {/* Main Headline */}
          <h1 className="text-white text-6xl md:text-[84px] lg:text-[100px] font-bold uppercase tracking-normal leading-[1.05] max-w-[1000px] mb-8 relative z-10" style={{ fontFamily: 'var(--font-clash)' }}>
            EVIDENCE BEFORE<br/>INTELLIGENCE<span className="text-[#5ed29c]">.</span>
          </h1>

          {/* Primary CTA (Liquid Glass Styled) */}
          <button 
            onClick={handleStartInvestigation}
            className="group relative flex items-center gap-3 rounded-full px-10 py-5 overflow-hidden transition-transform duration-300 active:scale-95 border border-white/20 bg-white/5 backdrop-blur-md hover:bg-white/10 hover:border-[#5ed29c]/50 shadow-[0_0_20px_rgba(94,210,156,0)] hover:shadow-[0_0_30px_rgba(94,210,156,0.15)]"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]" />
            <span className="relative z-10 font-bold uppercase tracking-widest text-[13px] text-white" style={{ fontFamily: 'var(--font-inter)' }}>
              Start Investigation
            </span>
            <ArrowRight size={18} className="relative z-10 text-[#5ed29c] group-hover:translate-x-1 transition-transform" />
          </button>
        </main>

        <Suspense fallback={null}>
          <LoginModal 
            isOpen={isLoginModalOpen} 
            onClose={() => setIsLoginModalOpen(false)} 
          />
        </Suspense>
      </div>
    </>
  );
}
