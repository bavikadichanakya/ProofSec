"use client";

import { useRef, useLayoutEffect } from "react";
import { gsap, matchMedia } from "../setup";

export function useMagnetic(
  elementRef: React.RefObject<HTMLElement | null>,
  strength: number = 30
) {
  useLayoutEffect(() => {
    if (!elementRef.current) return;
    const el = elementRef.current;

    const ctx = gsap.context(() => {
      matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
        const xTo = gsap.quickTo(el, "x", { duration: 1, ease: "elastic.out(1, 0.3)" });
        const yTo = gsap.quickTo(el, "y", { duration: 1, ease: "elastic.out(1, 0.3)" });

        el.addEventListener("mousemove", (e) => {
          const { clientX, clientY } = e;
          const { height, width, left, top } = el.getBoundingClientRect();
          const x = clientX - (left + width / 2);
          const y = clientY - (top + height / 2);
          xTo(x * (strength / 100));
          yTo(y * (strength / 100));
        });

        el.addEventListener("mouseleave", () => {
          xTo(0);
          yTo(0);
        });
      });
    }, elementRef);

    return () => ctx.revert();
  }, [strength, elementRef]);
}
