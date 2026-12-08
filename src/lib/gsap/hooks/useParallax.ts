"use client";

import { useRef, useLayoutEffect } from "react";
import { gsap, matchMedia, ScrollTrigger } from "../setup";

export function useParallax(
  elementRef: React.RefObject<HTMLElement | null>,
  options: {
    speed?: number; // 1 means normal speed, 0 means fixed, 2 means twice as fast
    direction?: "vertical" | "horizontal";
  } = {}
) {
  useLayoutEffect(() => {
    if (!elementRef.current) return;

    const ctx = gsap.context(() => {
      matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
        const { speed = 0.5, direction = "vertical" } = options;
        const yValue = direction === "vertical" ? (1 - speed) * 100 : 0;
        const xValue = direction === "horizontal" ? (1 - speed) * 100 : 0;

        gsap.to(elementRef.current, {
          yPercent: yValue,
          xPercent: xValue,
          ease: "none",
          scrollTrigger: {
            trigger: elementRef.current,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        });
      });
    }, elementRef);

    return () => ctx.revert();
  }, [options, elementRef]);
}
