"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";

/**
 * GPU-composited Apple-style ambient mesh live background.
 * Uses pure CSS transform3d keyframes + static radial dot pattern (zero WebGL/canvas loops)
 * and pauses automatically when off-screen or tab-hidden for 60 FPS responsiveness.
 */
export function LiveBackground({ subtle = false }: { subtle?: boolean }) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isTabActive, setIsTabActive] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);

    const onVisibility = () => {
      setIsTabActive(!document.hidden);
    };
    document.addEventListener("visibilitychange", onVisibility);

    const el = containerRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        ([entry]) => setIsVisible(entry.isIntersecting),
        { threshold: 0.01 }
      );
      observer.observe(el);
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      observer?.disconnect();
    };
  }, []);

  const isLight = !mounted || resolvedTheme !== "dark";
  const paused = !isVisible || !isTabActive;
  const playState = paused ? "paused" : "running";

  return (
    <div
      ref={containerRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Subtle static dot-matrix texture (zero JS/canvas overhead) */}
      <div
        className="absolute inset-0"
        style={{
          opacity: subtle ? (isLight ? 0.45 : 0.25) : isLight ? 0.6 : 0.35,
          backgroundImage: isLight
            ? "radial-gradient(rgba(15, 23, 42, 0.1) 1px, transparent 1px)"
            : "radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Primary drifting ambient orb (pure GPU transform3d) */}
      <div
        className="animate-orb-a absolute -top-[18%] -left-[10%] h-[62vw] w-[62vw] max-h-[720px] max-w-[720px] rounded-full transform-gpu will-change-transform"
        style={{
          animationPlayState: playState,
          opacity: subtle ? (isLight ? 0.65 : 0.35) : isLight ? 0.85 : 0.5,
          background: isLight
            ? "radial-gradient(circle, rgba(56, 189, 248, 0.22) 0%, rgba(129, 140, 248, 0.12) 45%, transparent 72%)"
            : "radial-gradient(circle, rgba(56, 189, 248, 0.18) 0%, rgba(16, 185, 129, 0.07) 45%, transparent 72%)",
        }}
      />

      {/* Secondary drifting ambient orb */}
      <div
        className="animate-orb-b absolute -bottom-[20%] -right-[10%] h-[58vw] w-[58vw] max-h-[660px] max-w-[660px] rounded-full transform-gpu will-change-transform"
        style={{
          animationPlayState: playState,
          opacity: subtle ? (isLight ? 0.6 : 0.3) : isLight ? 0.75 : 0.45,
          background: isLight
            ? "radial-gradient(circle, rgba(52, 211, 153, 0.18) 0%, rgba(56, 189, 248, 0.1) 48%, transparent 74%)"
            : "radial-gradient(circle, rgba(59, 130, 246, 0.16) 0%, rgba(16, 185, 129, 0.08) 48%, transparent 74%)",
        }}
      />

      {/* Soft radial readability vignette */}
      <div
        className="absolute inset-0"
        style={{
          background: isLight
            ? "radial-gradient(ellipse 85% 65% at 50% 18%, rgba(251, 251, 253, 0.25), rgba(251, 251, 253, 0.78))"
            : "radial-gradient(ellipse 80% 60% at 50% 20%, rgba(10, 10, 10, 0.2), rgba(10, 10, 10, 0.65))",
        }}
      />
    </div>
  );
}
