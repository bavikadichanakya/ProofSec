"use client";

import { useRef, useLayoutEffect, useState } from "react";
import { gsap, matchMedia } from "../setup";

export function useCounter(
  targetValue: number,
  duration: number = 2
) {
  const [value, setValue] = useState(0);
  const triggerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (!triggerRef.current) return;

    const ctx = gsap.context(() => {
      matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
        const proxy = { val: 0 };
        gsap.to(proxy, {
          val: targetValue,
          duration,
          ease: "power2.out",
          scrollTrigger: {
            trigger: triggerRef.current,
            start: "top 85%",
          },
          onUpdate: () => {
            setValue(Math.ceil(proxy.val));
          },
        });
      });
    }, triggerRef);

    return () => ctx.revert();
  }, [targetValue, duration]);

  return { value, triggerRef };
}
