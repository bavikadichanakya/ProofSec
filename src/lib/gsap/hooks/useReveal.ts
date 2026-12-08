"use client";

import { useRef, useLayoutEffect } from "react";
import { gsap, matchMedia, ScrollTrigger } from "../setup";

export function useReveal(
  elementRef: React.RefObject<HTMLElement | null>,
  options: {
    y?: number;
    opacity?: number;
    duration?: number;
    delay?: number;
    stagger?: number;
    triggerOffset?: string;
  } = {}
) {
  useLayoutEffect(() => {
    if (!elementRef.current) return;

    const ctx = gsap.context(() => {
      matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          elementRef.current,
          {
            y: options.y ?? 50,
            opacity: options.opacity ?? 0,
          },
          {
            y: 0,
            opacity: 1,
            duration: options.duration ?? 0.8,
            delay: options.delay ?? 0,
            stagger: options.stagger ?? 0,
            ease: "power3.out",
            scrollTrigger: {
              trigger: elementRef.current,
              start: options.triggerOffset ?? "top 85%",
              toggleActions: "play none none reverse",
            },
          }
        );
      });
    }, elementRef);

    return () => ctx.revert();
  }, [elementRef]);
}
