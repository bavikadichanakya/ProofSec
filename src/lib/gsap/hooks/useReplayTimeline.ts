"use client";

import { useRef, useLayoutEffect } from "react";
import { gsap, matchMedia } from "../setup";

/**
 * Hook specifically for the investigation replay timeline
 * Handles synchronizing different components based on stage transitions
 */
export function useReplayTimeline(
  dependencies: any[] = [],
  revertOnUnmount = true
) {
  const tlRef = useRef<gsap.core.Timeline>(gsap.timeline({ paused: true }));

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
        // We create a fresh timeline that components can attach tweens to
        const tl = gsap.timeline();
        tlRef.current = tl;

        return () => {
          if (revertOnUnmount) tl.kill();
        };
      });
    });

    return () => {
      if (revertOnUnmount) ctx.revert();
    };
  }, dependencies);

  return tlRef.current;
}
