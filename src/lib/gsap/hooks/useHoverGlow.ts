"use client";

import { useRef, useLayoutEffect } from "react";
import { gsap, matchMedia } from "../setup";

export function useHoverGlow(
  elementRef: React.RefObject<HTMLElement | null>,
  glowColor: string = "rgba(94, 210, 156, 0.4)"
) {
  useLayoutEffect(() => {
    if (!elementRef.current) return;
    const el = elementRef.current;

    const ctx = gsap.context(() => {
      matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
        const hoverAnim = gsap.to(el, {
          boxShadow: `0px 0px 20px ${glowColor}`,
          scale: 1.02,
          duration: 0.3,
          ease: "power2.out",
          paused: true,
        });

        el.addEventListener("mouseenter", () => hoverAnim.play());
        el.addEventListener("mouseleave", () => hoverAnim.reverse());
      });
    }, elementRef);

    return () => ctx.revert();
  }, [glowColor, elementRef]);
}
