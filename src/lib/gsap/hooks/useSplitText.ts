"use client";

import { useRef, useLayoutEffect } from "react";
import { gsap, matchMedia, SplitText } from "../setup";

export function useSplitText(
  elementRef: React.RefObject<HTMLElement | null>,
  options: {
    type?: "chars" | "words" | "lines" | "chars,words,lines";
    stagger?: number;
    duration?: number;
    delay?: number;
    y?: number;
    triggerOffset?: string;
  } = {}
) {
  useLayoutEffect(() => {
    if (!elementRef.current) return;

    const ctx = gsap.context(() => {
      matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
        const split = new SplitText(elementRef.current!, {
          type: options.type ?? "words,chars",
        });

        const target = options.type?.includes("chars") ? split.chars : split.words;

        gsap.fromTo(
          target,
          {
            y: options.y ?? 20,
            opacity: 0,
          },
          {
            y: 0,
            opacity: 1,
            duration: options.duration ?? 0.6,
            delay: options.delay ?? 0,
            stagger: options.stagger ?? 0.02,
            ease: "back.out(1.4)",
            scrollTrigger: {
              trigger: elementRef.current,
              start: options.triggerOffset ?? "top 90%",
            },
          }
        );
      });
    }, elementRef);

    return () => ctx.revert();
  }, [options, elementRef]);
}
