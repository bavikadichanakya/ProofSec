"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useReducedMotion,
} from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Pauses off-screen animations using IntersectionObserver so scrolled-away
 * pulsing indicators, trace connectors, and canvas backgrounds cost zero frames.
 */
export function useInViewPause(
  ref: React.RefObject<Element | null>,
  rootMargin = "100px"
): boolean {
  const [isInView, setIsInView] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      { rootMargin }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin]);

  return isInView;
}

/**
 * Detects whether the device supports fine hover (desktop pointer) so touch
 * devices incur zero pointer-move overhead for spotlight/magnetic effects.
 */
function useCanHover(): boolean {
  const [canHover, setCanHover] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    setCanHover(mq.matches);
    const handler = (e: MediaQueryListEvent) => setCanHover(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return canHover;
}

/**
 * Single-wrapper staggered blur-to-sharp reveal (Magic UI BlurFade pattern).
 * Animates only GPU-composited transform, opacity, and a single filter pass once.
 */
export function BlurFade({
  children,
  className,
  delay = 0,
  yOffset = 10,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{
        duration: 0.55,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={cn("transform-gpu", className)}
    >
      {children}
    </motion.div>
  );
}

/**
 * Pure CSS specular metallic sheen text (Magic UI AnimatedShinyText pattern).
 * Zero JS runtime overhead.
 */
export function ShinyText({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-block bg-clip-text text-transparent bg-[linear-gradient(110deg,#0f172a,42%,#0284c7,50%,#0f172a,58%,#475569)] dark:bg-[linear-gradient(110deg,#e2e8f0,42%,#38bdf8,50%,#e2e8f0,58%,#94a3b8)] animate-shiny-text",
        className
      )}
    >
      {children}
    </span>
  );
}

/**
 * Cursor-following spotlight & border glow card (Magic UI MagicCard pattern).
 * Zero React re-renders on pointermove; completely disabled on touch devices.
 */
export function SpotlightCard({
  children,
  className,
  spotlightColor = "rgba(56, 189, 248, 0.14)",
  borderColor = "rgba(56, 189, 248, 0.35)",
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
  borderColor?: string;
  onClick?: () => void;
}) {
  const canHover = useCanHover();
  const mouseX = useMotionValue(-999);
  const mouseY = useMotionValue(-999);

  const background = useMotionTemplate`radial-gradient(280px circle at ${mouseX}px ${mouseY}px, ${spotlightColor}, transparent 75%)`;
  const borderGlow = useMotionTemplate`radial-gradient(220px circle at ${mouseX}px ${mouseY}px, ${borderColor}, transparent 75%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canHover) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const handlePointerLeave = () => {
    if (!canHover) return;
    mouseX.set(-999);
    mouseY.set(-999);
  };

  return (
    <div
      onPointerMove={canHover ? handlePointerMove : undefined}
      onPointerLeave={canHover ? handlePointerLeave : undefined}
      onClick={onClick}
      className={cn(
        "group relative rounded-2xl border border-border bg-surface/92 overflow-hidden transition-transform duration-300 ease-out transform-gpu",
        canHover && "hover:-translate-y-0.5",
        className
      )}
    >
      {canHover && (
        <>
          <motion.div
            aria-hidden
            className="pointer-events-none absolute -inset-px rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            style={{ background: borderGlow }}
          />
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            style={{ background }}
          />
        </>
      )}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/**
 * Magnetic button with spring press feedback and CSS specular sweep.
 * Uses MotionValues (zero React re-renders) and disables magnet on touch.
 */
export function MagneticButton({
  children,
  className,
  onClick,
  disabled,
  type = "button",
  strength = 0.22,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  strength?: number;
}) {
  const canHover = useCanHover();
  const prefersReduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 220, damping: 18 });
  const springY = useSpring(y, { stiffness: 220, damping: 18 });

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canHover || prefersReduced || disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = Math.max(-10, Math.min(10, (e.clientX - (rect.left + rect.width / 2)) * strength));
    const dy = Math.max(-8, Math.min(8, (e.clientY - (rect.top + rect.height / 2)) * strength));
    x.set(dx);
    y.set(dy);
  };

  const handlePointerLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      onPointerMove={canHover ? handlePointerMove : undefined}
      onPointerLeave={canHover ? handlePointerLeave : undefined}
      style={canHover && !prefersReduced ? { x: springX, y: springY } : undefined}
      whileTap={prefersReduced ? undefined : { scale: 0.97 }}
      className={cn(
        "group relative overflow-hidden transform-gpu transition-colors",
        className
      )}
    >
      {/* Pure CSS GPU specular sheen sweep on hover */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-[200%] transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/20 to-transparent skew-x-[-20deg] transform-gpu"
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </motion.button>
  );
}
