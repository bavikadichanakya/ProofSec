"use client";

import { useLayoutEffect } from "react";
import { gsap, matchMedia, ScrollTrigger } from "../setup";

export function useScrollSection(
  sectionRef: React.RefObject<HTMLElement | null>,
  onEnter?: () => void,
  onLeave?: () => void
) {
  useLayoutEffect(() => {
    if (!sectionRef.current) return;

    const ctx = gsap.context(() => {
      matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
        ScrollTrigger.create({
          trigger: sectionRef.current,
          start: "top center",
          end: "bottom center",
          onEnter: onEnter,
          onLeave: onLeave,
          onEnterBack: onEnter,
          onLeaveBack: onLeave,
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [onEnter, onLeave, sectionRef]);
}
