"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// --- Google Fonts Injection ---
// Loading Space Grotesk (SG) and JetBrains Mono (JB) as requested.
const FontStyles = () => (
  <style jsx global>{`
    @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;480&family=Space+Grotesk:wght@400;480;700&display=block');
    
    .font-sg { font-family: 'Space Grotesk', sans-serif; }
    .font-jb { font-family: 'JetBrains Mono', monospace; }
  `}</style>
);

export default function CyberHero() {
  const router = useRouter();
  
  // Refs for Video Syncing
  const masterVid = useRef<HTMLVideoElement>(null);
  const slaveVid1 = useRef<HTMLVideoElement>(null);
  const slaveVid2 = useRef<HTMLVideoElement>(null);

  // Refs for WAAPI animation
  const containerRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const navLinksRef = useRef<HTMLDivElement>(null);
  const burgerRef = useRef<HTMLDivElement>(null);
  const topBtnRef = useRef<HTMLButtonElement>(null);
  const line1Ref = useRef<HTMLSpanElement>(null);
  const line2Ref = useRef<HTMLSpanElement>(null);
  const subRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(false);

  // Handlers
  const handleStartInvestigation = async () => {
    setIsCheckingAuth(true);
    const supabase = createClient();
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        router.prefetch("/dashboard");
        router.push("/dashboard");
      } else {
        router.prefetch("/login");
        router.push("/login");
      }
    } catch (error) {
      router.push("/login");
    } finally {
      setIsCheckingAuth(false);
    }
  };

  // Video Sync Script
  useEffect(() => {
    const master = masterVid.current;
    const v1 = slaveVid1.current;
    const v2 = slaveVid2.current;

    const handleTimeUpdate = () => {
      if (!master) return;
      const t = master.currentTime;
      if (v1 && Math.abs(v1.currentTime - t) > 0.12) v1.currentTime = t;
      if (v2 && Math.abs(v2.currentTime - t) > 0.12) v2.currentTime = t;
    };

    if (master) {
      master.addEventListener("timeupdate", handleTimeUpdate);
    }

    // Prefers-reduced-motion check
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      if (master) { master.pause(); master.removeAttribute("autoplay"); }
      if (v1) { v1.pause(); v1.removeAttribute("autoplay"); }
      if (v2) { v2.pause(); v2.removeAttribute("autoplay"); }
    }

    return () => {
      if (master) master.removeEventListener("timeupdate", handleTimeUpdate);
    };
  }, []);

  // WAAPI Entrance Choreography
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return; // Skip entrance

    // Ensure initial styles are applied before animating
    if (containerRef.current) containerRef.current.classList.add("intro");

    const EXPO = "cubic-bezier(.16,1,.3,1)";
    const QUINT = "cubic-bezier(.22,1,.36,1)";
    const QUART = "cubic-bezier(.25,1,.5,1)";
    const TYPE = "cubic-bezier(.22,.85,.24,1)";

    // Phone multiplier
    const isPhone = window.innerWidth <= 599;
    const m = isPhone ? 0.86 : 1;

    let anims: Animation[] = [];

    // Helper
    const animate = (el: Element | null, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
      if (!el) return;
      const anim = el.animate(keyframes, { ...options, fill: 'forwards' });
      anims.push(anim);
    };

    // Master Timeline
    setTimeout(() => {
      // 0.00 | Logo
      animate(logoRef.current, 
        [ { opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'scale(1)' } ],
        { duration: 700 * m, delay: 0, easing: EXPO }
      );

      // 0.12 | Nav links
      if (navLinksRef.current) {
        Array.from(navLinksRef.current.children).forEach((child, i) => {
          animate(child, 
            [ { opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'translateY(0)' } ],
            { duration: 620 * m, delay: (120 + i * 55) * m, easing: QUINT }
          );
        });
      }

      // 0.18 | Burger fade
      animate(burgerRef.current,
        [ { opacity: 0 }, { opacity: 1 } ],
        { duration: 550 * m, delay: 180 * m, easing: QUART }
      );

      // 0.28 | Top button
      animate(topBtnRef.current,
        [ { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' } ],
        { duration: 660 * m, delay: 280 * m, easing: EXPO }
      );

      // 0.34 | Headline lines
      animate(line1Ref.current,
        [ { transform: 'translateY(120%)' }, { transform: 'translateY(0)' } ],
        { duration: 980 * m, delay: 340 * m, easing: TYPE }
      );
      animate(line2Ref.current,
        [ { transform: 'translateY(120%)' }, { transform: 'translateY(0)' } ],
        { duration: 980 * m, delay: 430 * m, easing: TYPE }
      );

      // 0.74 | Subcopy
      animate(subRef.current,
        [ { opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' } ],
        { duration: 720 * m, delay: 740 * m, easing: QUINT }
      );

      // 0.90 | Hero CTA
      animate(ctaRef.current,
        [ { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' } ],
        { duration: 700 * m, delay: 900 * m, easing: EXPO }
      );

      // Complete & Cleanup
      setTimeout(() => {
        anims.forEach(a => a.cancel());
        if (containerRef.current) {
          containerRef.current.classList.remove("intro");
          // Hardcode the final states into CSS so canceling doesn't revert them
        }
      }, 4000);

    }, 100); // Small initial rAF delay backup

    return () => {
      anims.forEach(a => a.cancel());
    };
  }, []);

  return (
    <>
      <FontStyles />
      <style jsx>{`
        /* 3. Design tokens / scaling system */
        .cyber-root {
          position: relative;
          width: 100%;
          height: 100vh;
          -webkit-font-smoothing: antialiased;
          text-rendering: geometricPrecision;
          --red: #c81b1c;
          --ink: #fff;
          --sub: #e6e6e6;
          --lab: #949494;
          
          /* Desktop default */
          --s: min(100vw / 1505, 100vh / 700);
          --bx: 60; --by: 36; --bs: 44;
          --h1y: -12.5; --suby: 167.5; --numy: 19; --laby: 74;
        }

        @media (max-width: 1023px) and (max-aspect-ratio: 1/1) {
          .cyber-root {
            --s: clamp(0.82px, min(100vw / 900, 100vh / 1200), 1.25px);
            --bx: 56; --by: 33; --bs: 40;
            --h1y: -10.25; --suby: 137.4; --numy: 15.6; --laby: 60.7;
          }
        }

        @media (max-width: 599px) {
          .cyber-root {
            --s: min(100vw / 430, 100vh / 620, 1.02px);
            --bx: 26; --by: 21; --bs: 34;
            --h1y: -7.1; --suby: 108; --numy: 13; --laby: 50;
          }
        }

        .screen { position: fixed; inset: 0; overflow: hidden; background: #000; z-index: 0; pointer-events: none; }
        .bg, .bg2 { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
        .bg { filter: url(#grade); }
        .bg video, .bg2 video, .menu-tex video {
          position: absolute; inset: 0; width: 100%; height: 100%;
          object-fit: cover; object-position: center top; display: block;
        }
        .bg2 {
          filter: url(#grade2);
          mix-blend-mode: plus-lighter;
          opacity: 0.35;
          -webkit-mask-image: linear-gradient(180deg, transparent 21.5%, #000 100%);
          mask-image: linear-gradient(180deg, transparent 21.5%, #000 100%);
        }

        .scrim {
          position: absolute; inset: 0; pointer-events: none;
          background: transparent;
        }

        @media (max-width: 1023px) and (max-aspect-ratio: 1/1) {
          .bg2 { display: none; }
          .bg video { object-position: right top; transform: scale(1.18); transform-origin: right top; }
          .bg {
            -webkit-mask-image: linear-gradient(180deg, #000 0 40%, transparent 64%);
            mask-image: linear-gradient(180deg, #000 0 40%, transparent 64%);
          }
          .scrim { background: linear-gradient(100deg, #000 26%, rgba(0,0,0,.74) 50%, rgba(0,0,0,.18) 76%, transparent 92%); }
        }

        @media (max-width: 599px) {
          .bg video, .bg2 video { object-position: 78% top; transform: none; }
          .bg2 { 
            display: block; 
            -webkit-mask-image: linear-gradient(180deg, transparent 10%, #000 60%);
            mask-image: linear-gradient(180deg, transparent 10%, #000 60%);
          }
          .scrim { background: linear-gradient(180deg, rgba(0,0,0,.10) 0%, rgba(0,0,0,.50) 24%, rgba(0,0,0,.86) 42%, #000 66%); }
        }

        .frame { 
          position: relative; z-index: 10; display: flex; flex-direction: column; 
          width: 100%; max-width: 80rem; margin: 0 auto; height: 100%; 
          padding-top: calc(100 * var(--s));
        }
        
        .header { 
          position: fixed; left: 0; right: 0; top: 0; bottom: auto; height: calc(100 * var(--s)); pointer-events: none; z-index: 50; 
        }
        
        .header-inner {
          position: relative; width: 100%; max-width: 80rem; margin: 0 auto; height: 100%;
        }

        .logo { position: absolute; left: 1.5rem; top: calc(35 * var(--s)); width: calc(45 * var(--s)); height: calc(45 * var(--s)); pointer-events: auto; }
        .logo svg { width: 100%; height: 100%; }

        .nav-links {
          position: absolute; left: calc(1.5rem + calc(65 * var(--s))); top: calc(32 * var(--s)); height: calc(58 * var(--s));
          display: flex; align-items: center; gap: calc(40 * var(--s)); pointer-events: auto;
          font-size: calc(19.9 * var(--s)); color: var(--ink);
        }
        .nav-link { display: flex; align-items: center; cursor: pointer; transition: color 0.2s; white-space: nowrap; }
        .nav-link:hover { color: var(--red); }

        .burger {
          display: none; position: absolute; right: 1.5rem; left: auto; top: calc(var(--by) * var(--s));
          width: calc(var(--bs) * var(--s)); height: calc(var(--bs) * var(--s));
          pointer-events: auto; cursor: pointer; z-index: 100;
        }
        .burger span {
          position: absolute; left: 10%; width: 80%; height: 2px; background: #fff; transition: 0.3s;
        }
        .burger span:nth-child(1) { top: 30%; }
        .burger span:nth-child(2) { top: 50%; }
        .burger span:nth-child(3) { top: 70%; width: 47%; }
        
        .nav-open .burger span:nth-child(1) { top: 50%; transform: rotate(45deg); }
        .nav-open .burger span:nth-child(2) { opacity: 0; }
        .nav-open .burger span:nth-child(3) { top: 50%; width: 80%; transform: rotate(-45deg); }

        @media (max-width: 1023px) {
          .nav-links { display: none; }
          .btn-top { display: none !important; }
          .burger { display: block; }
          .logo { right: auto; left: 1.5rem; top: calc(var(--by) * var(--s)); }
        }

        .btn {
          position: absolute; pointer-events: auto; cursor: pointer;
          background: var(--red); color: var(--ink);
          display: flex; align-items: center; justify-content: center;
          transition: background 0.2s;
        }
        .btn:hover { background: #b01617; }
        .btn:hover svg { transform: translateX(3px); transition: 0.2s; }
        .btn-top {
          right: 1.5rem; top: calc(30 * var(--s)); left: auto;
          width: auto; height: calc(58 * var(--s));
          padding-left: calc(24 * var(--s)); padding-right: calc(24 * var(--s)); gap: calc(11 * var(--s));
          font-size: calc(20.85 * var(--s)); letter-spacing: -0.62px; white-space: nowrap;
        }
        .btn-top span { transform: translateY(1.5px); }
        .btn svg { width: calc(21.5 * var(--s)); height: calc(18 * var(--s)); flex-shrink: 0; }

        .hero { position: relative; width: 100%; height: 0; }
        .h1 {
          position: absolute; margin: 0;
          left: 1.5rem; top: calc(var(--h1y) * var(--s));
          font-size: calc(68.7 * var(--s)); line-height: calc(76 * var(--s)); letter-spacing: -0.025em;
          color: var(--ink);
        }
        .h1 .ln { display: block; overflow: hidden; padding-bottom: calc(6 * var(--s)); margin-bottom: calc(-6 * var(--s)); }
        .h1 .ln span { display: block; }
        
        .sub {
          position: absolute; margin: 0;
          left: 1.5rem; top: calc(var(--suby) * var(--s));
          font-size: calc(18.7 * var(--s)); line-height: calc(26 * var(--s)); letter-spacing: calc(-0.87 * var(--s));
          color: var(--sub);
        }

        .btn-cta {
          left: 1.5rem; top: calc(248 * var(--s));
          width: auto; height: calc(58 * var(--s));
          padding-left: calc(24 * var(--s)); padding-right: calc(24 * var(--s)); gap: calc(11 * var(--s));
          font-size: calc(20.85 * var(--s)); letter-spacing: -0.62px; white-space: nowrap;
        }

        @media (max-width: 1023px) and (max-aspect-ratio: 1/1) {
          .btn-cta { width: calc(174 * var(--s)); height: calc(47.6 * var(--s)); padding-left: calc(14.8 * var(--s)); padding-right: calc(18 * var(--s)); gap: calc(9 * var(--s)); font-size: calc(17.1 * var(--s)); }
        }
        @media (max-width: 599px) {
          .btn-cta { width: calc(185 * var(--s)); height: calc(50 * var(--s)); padding-left: calc(15.7 * var(--s)); padding-right: calc(19.1 * var(--s)); gap: calc(9.6 * var(--s)); font-size: calc(17.5 * var(--s)); top: calc(190 * var(--s)); }
        }

        /* Fluid spacers */
        .sp { flex-shrink: 0; }
        .sp-a { flex: 239; } .sp-b { flex: 194; } .sp-c { flex: 115; }
        @media (max-width: 1023px) { .sp-a { flex: 340; } .sp-b { flex: 276; } .sp-c { flex: 163; } }
        @media (max-width: 599px) { .sp-a { flex: 106; } .sp-b { flex: 92; } .sp-c { flex: 56; } }

        /* Initial Intro States */
        .intro .logo, .intro .nav-link, .intro .burger, .intro .sub { opacity: 0; }
        .intro .btn-top, .intro .btn-cta { clip-path: inset(0 100% 0 0); }
        .intro .h1 .ln span { transform: translateY(120%); }
        .intro .logo { transform: scale(0.9); }
        
        /* Menu Overlay */
        .menu {
          position: fixed; inset: 0; z-index: 90; background: #000;
          opacity: 0; pointer-events: none; transition: opacity 0.4s;
          display: flex; flex-direction: column;
        }
        .nav-open .menu { opacity: 1; pointer-events: auto; }
        .menu-tex { position: absolute; inset: 0; opacity: 0.4; mask-image: linear-gradient(180deg, transparent 0%, #000 20%); -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 20%); pointer-events: none; }
        
        .menu-rule {
          position: absolute; top: calc(var(--bs) * var(--s) + var(--by) * var(--s) * 2); left: 0; width: 100%; height: 2px; background: var(--red);
          transform: scaleX(0); transform-origin: left; transition: transform 0.55s cubic-bezier(.2,.7,.2,1) 0.04s;
        }
        .nav-open .menu-rule { transform: scaleX(1); }

        .svgdefs { position: absolute; width: 0; height: 0; overflow: hidden; }
      `}</style>
      
      <div className={`cyber-root font-sg ${menuOpen ? 'nav-open' : ''}`} ref={containerRef}>
        <div className="svgdefs">
          <svg>
            <filter id="grade" colorInterpolationFilters="sRGB">
              <feComponentTransfer>
                <feFuncR type="table" tableValues="0.0018 0.0105 0.0154 0.0228 0.0307 0.0404 0.0485 0.0585 0.0719 0.0923 0.1205 0.1466 0.1657 0.1866 0.2197 0.2405 0.2485 0.2921 0.3362 0.3465 0.3472 0.3781 0.3781 0.4078 0.4199 0.4391 0.4604 0.4763 0.4798 0.5197 0.5473 0.5720 0.5995 0.6048 0.6232 0.6322 0.6483 0.6734 0.7201 0.7201 0.7410 0.7707 0.7707 0.7790 0.8084 0.8084 0.8390 0.8595 0.8707 0.8870 0.8993 0.9085 0.9132 0.9132 0.9162 0.9162 0.9162 0.9162 0.9162 0.9162 0.9162 0.9162 0.9162 0.9238 0.9300"/>
                <feFuncG type="table" tableValues="0.0023 0.0106 0.0159 0.0250 0.0333 0.0445 0.0535 0.0620 0.0707 0.0827 0.0936 0.1063 0.1214 0.1402 0.1678 0.1727 0.2029 0.2176 0.2461 0.2757 0.2814 0.3050 0.3415 0.3692 0.3826 0.3884 0.4617 0.4617 0.4617 0.4643 0.4643 0.4808 0.5706 0.6005 0.6005 0.6390 0.6390 0.6390 0.6390 0.6390 0.6390 0.6390 0.6390 0.6390 0.6524 0.6664 0.6805 0.6945 0.7086 0.7227 0.7367 0.7508 0.7648 0.7789 0.7929 0.8070 0.8211 0.8351 0.8492 0.8632 0.8773 0.8913 0.9054 0.9195 0.9300"/>
                <feFuncB type="table" tableValues="0.0021 0.0110 0.0187 0.0311 0.0377 0.0466 0.0584 0.0706 0.0791 0.0924 0.1039 0.1145 0.1316 0.1464 0.1614 0.1719 0.1887 0.2014 0.2247 0.2458 0.2954 0.2954 0.3089 0.3938 0.3938 0.3988 0.3988 0.4581 0.4581 0.4762 0.4762 0.4763 0.5374 0.5560 0.5813 0.5813 0.5813 0.5813 0.5835 0.5969 0.6104 0.6238 0.6373 0.6507 0.6642 0.6777 0.6911 0.7046 0.7181 0.7315 0.7449 0.7584 0.7719 0.7853 0.7988 0.8123 0.8257 0.8391 0.8526 0.8661 0.8795 0.8930 0.9065 0.9199 0.9300"/>
              </feComponentTransfer>
            </filter>
            <filter id="grade2" colorInterpolationFilters="sRGB">
              <feComponentTransfer>
                <feFuncR type="table" tableValues="0.0016 0.0092 0.0136 0.0201 0.0270 0.0356 0.0427 0.0515 0.0633 0.0812 0.1060 0.1290 0.1458 0.1642 0.1933 0.2116 0.2187 0.2570 0.2959 0.3049 0.3055 0.3327 0.3327 0.3589 0.3695 0.3864 0.4052 0.4191 0.4222 0.4573 0.4816 0.5034 0.5276 0.5322 0.5484 0.5563 0.5705 0.5926 0.6337 0.6337 0.6521 0.6782 0.6782 0.6855 0.7114 0.7114 0.7383 0.7564 0.7662 0.7806 0.7914 0.7995 0.8036 0.8036 0.8063 0.8063 0.8063 0.8063 0.8063 0.8063 0.8063 0.8063 0.8063 0.8129 0.8184"/>
                <feFuncG type="table" tableValues="0.0015 0.0069 0.0103 0.0163 0.0216 0.0289 0.0348 0.0403 0.0460 0.0538 0.0608 0.0691 0.0789 0.0911 0.1091 0.1123 0.1319 0.1414 0.1600 0.1792 0.1829 0.1983 0.2220 0.2400 0.2487 0.2525 0.3001 0.3001 0.3001 0.3018 0.3018 0.3125 0.3709 0.3903 0.3903 0.4153 0.4153 0.4153 0.4153 0.4153 0.4153 0.4153 0.4153 0.4153 0.4241 0.4332 0.4423 0.4514 0.4606 0.4698 0.4789 0.4880 0.4971 0.5063 0.5154 0.5246 0.5337 0.5428 0.5520 0.5611 0.5702 0.5793 0.5885 0.5977 0.6045"/>
                <feFuncB type="table" tableValues="0.0013 0.0066 0.0112 0.0187 0.0226 0.0280 0.0350 0.0424 0.0475 0.0554 0.0623 0.0687 0.0790 0.0878 0.0968 0.1031 0.1132 0.1208 0.1348 0.1475 0.1772 0.1772 0.1853 0.2363 0.2363 0.2393 0.2393 0.2749 0.2749 0.2857 0.2857 0.2858 0.3224 0.3336 0.3488 0.3488 0.3488 0.3488 0.3501 0.3581 0.3662 0.3743 0.3824 0.3904 0.3985 0.4066 0.4147 0.4228 0.4309 0.4389 0.4469 0.4550 0.4631 0.4712 0.4793 0.4874 0.4954 0.5035 0.5116 0.5197 0.5277 0.5358 0.5439 0.5519 0.5580"/>
              </feComponentTransfer>
            </filter>
          </svg>
        </div>

        <div className="screen">
          <div className="bg">
            <video ref={masterVid} src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260809_132544_b6ef0174-ed95-45ad-9a2f-ccb8acfbdce8.mp4" autoPlay muted loop playsInline preload="auto" />
          </div>
          <div className="bg2">
            <video ref={slaveVid1} src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260809_132544_b6ef0174-ed95-45ad-9a2f-ccb8acfbdce8.mp4" autoPlay muted loop playsInline preload="auto" />
          </div>
          <div className="scrim" />
        </div>

        <div className="header bg-black/60 backdrop-blur-2xl border-b border-white/10 shadow-[0_4px_30px_rgba(0,0,0,0.8)]">
          <div className="header-inner">
            <div className="logo" ref={logoRef}>
                <svg viewBox="0 0 46 46" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M23 0V19.5" stroke="#fff" strokeWidth="3" strokeLinecap="butt"/>
                  <path d="M14 10.2L23 19.2L32 10.2" stroke="#fff" strokeWidth="3" strokeLinecap="butt"/>
                  
                  <path d="M46 23H26.5" stroke="#fff" strokeWidth="3" strokeLinecap="butt"/>
                  <path d="M35.8 14L26.8 23L35.8 32" stroke="#fff" strokeWidth="3" strokeLinecap="butt"/>
                  
                  <path d="M23 46V26.5" stroke="#fff" strokeWidth="3" strokeLinecap="butt"/>
                  <path d="M32 35.8L23 26.8L14 35.8" stroke="#fff" strokeWidth="3" strokeLinecap="butt"/>
                  
                  <path d="M0 23H19.5" stroke="#fff" strokeWidth="3" strokeLinecap="butt"/>
                  <path d="M10.2 32L19.2 23L10.2 14" stroke="#fff" strokeWidth="3" strokeLinecap="butt"/>
                </svg>
              </div>

              <div className="nav-links font-jb" ref={navLinksRef}>
                <div className="nav-link" onClick={() => router.push("/")}>Investigation</div>
                <div className="nav-link" onClick={() => router.push("#engine")}>The Engine</div>
                <div className="nav-link" onClick={() => router.push("#architecture")}>Architecture</div>
                <div className="nav-link" onClick={handleStartInvestigation}>Dashboard</div>
              </div>

              <div className="burger" ref={burgerRef} onClick={() => setMenuOpen(!menuOpen)} role="button" aria-label={menuOpen ? "Close menu" : "Open menu"}>
                <span />
                <span />
                <span />
              </div>

              <button className="btn btn-top font-sg" ref={topBtnRef} onClick={handleStartInvestigation} disabled={isCheckingAuth}>
                <span>{isCheckingAuth ? "Authenticating..." : "Launch Console"}</span>
                <svg viewBox="0 0 21.5 18" fill="none">
                  <path d="M0 9H20.1" stroke="#fff" strokeWidth="2"/>
                  <path d="M12.1 1L20.1 9L12.1 17" stroke="#fff" strokeWidth="2"/>
                </svg>
              </button>
          </div>
        </div>

        <div className="frame">

            <div className="sp sp-a" />

            <section className="hero">
              <h1 className="h1 font-sg font-bold">
                <span className="ln"><span ref={line1Ref}>Security built into</span></span>
                <span className="ln"><span ref={line2Ref}>every system layer</span></span>
              </h1>
              <p className="sub font-jb" ref={subRef}>
                Engineered to stay resilient, controlled,<br/>
                and uncompromised under pressure.
              </p>
              
              <button className="btn btn-cta font-sg" ref={ctaRef} onClick={handleStartInvestigation} disabled={isCheckingAuth}>
                <span>{isCheckingAuth ? "Starting..." : "Start Investigation"}</span>
                <svg viewBox="0 0 21.5 18" fill="none">
                  <path d="M0 9H20.1" stroke="#fff" strokeWidth="2"/>
                  <path d="M12.1 1L20.1 9L12.1 17" stroke="#fff" strokeWidth="2"/>
                </svg>
              </button>
            </section>

            <div className="sp sp-b" />
          </div>

          <div className="menu">
            <div className="menu-tex">
              <video ref={slaveVid2} src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260809_132544_b6ef0174-ed95-45ad-9a2f-ccb8acfbdce8.mp4" autoPlay muted loop playsInline preload="auto" />
            </div>
            <div className="menu-rule" />
            <div style={{ position: 'relative', zIndex: 100, padding: 'calc(var(--bs) * var(--s) + var(--by) * var(--s) * 2.5)', color: '#fff' }}>
              <div className="font-jb" style={{ fontSize: 'calc(11.5 * var(--s))', letterSpacing: '0.22em', color: 'var(--lab)', marginBottom: '20px' }}>MENU</div>
              <div className="font-sg font-bold" style={{ fontSize: 'calc(32 * var(--s))', lineHeight: '2' }}>
                <div onClick={() => router.push("/")}>Home</div>
                <div onClick={() => router.push("#investigation")}>Features</div>
                <div onClick={() => router.push("#architecture")}>Architecture</div>
                <div onClick={handleStartInvestigation}>Dashboard</div>
              </div>
            </div>
          </div>
        </div>
    </>
  );
}
