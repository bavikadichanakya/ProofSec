"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import Dither from "./Dither";

/**
 * Theme-aware React Bits <Dither /> live background.
 * Uses WebGL2 Bayer dithering with pointer erase/ripple interaction,
 * capped DPR for smooth 60 FPS, and automatic pause when off-screen/hidden.
 */
export function LiveBackground({ subtle = false }: { subtle?: boolean }) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isLight = mounted && resolvedTheme === "light";

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <Dither
        waveColor={isLight ? "#64748b" : "#38bdf8"}
        backgroundColor={isLight ? "#f8fafc" : "#09090b"}
        ditherMode="bayer"
        colorNum={4}
        pixelSize={4}
        waveSpeed={0.04}
        waveFrequency={2.5}
        waveAmplitude={0.3}
        contrast={1.25}
        brightness={isLight ? 0.02 : -0.05}
        mouseEffect="erase"
        mouseRadius={0.25}
        enableMouseInteraction={!subtle}
        trail={subtle ? 0 : 0.25}
        clickRipple={!subtle}
        dpr={1}
        className={
          subtle
            ? isLight
              ? "opacity-35"
              : "opacity-45"
            : isLight
            ? "opacity-55"
            : "opacity-65"
        }
      />
      {/* Soft radial readability vignette so foreground typography stays crisp */}
      <div
        className="absolute inset-0"
        style={{
          background: isLight
            ? "radial-gradient(ellipse 75% 55% at 50% 25%, rgba(248, 250, 252, 0.58), rgba(248, 250, 252, 0.14))"
            : "radial-gradient(ellipse 75% 55% at 50% 25%, rgba(9, 9, 11, 0.45), rgba(9, 9, 11, 0.12))",
        }}
      />
    </div>
  );
}
