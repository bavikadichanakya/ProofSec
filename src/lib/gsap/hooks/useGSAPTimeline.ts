"use client";

import { useRef, useLayoutEffect } from "react";
import { gsap, matchMedia } from "../setup";

export function useGSAPTimeline(
  animationFn: (tl: gsap.core.Timeline, mm: gsap.MatchMedia) => void,
  dependencies: any[] = [],
  revertOnUnmount = true
) {
  const tlRef = useRef<gsap.core.Timeline>(gsap.timeline({ paused: true }));

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      // Create a fresh matchMedia context to respect reduced motion
      matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline();
        tlRef.current = tl;
        animationFn(tl, matchMedia);
        return () => {
          if (revertOnUnmount) {
            tl.kill();
          }
        };
      });
    });

    return () => {
      if (revertOnUnmount) {
        ctx.revert();
      }
    };
  }, dependencies);

  return tlRef.current;
}
