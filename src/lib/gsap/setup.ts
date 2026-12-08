"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "./vendor/ScrollTrigger";
import { ScrollSmoother } from "./vendor/ScrollSmoother";
import { SplitText } from "./vendor/SplitText";
import { Flip } from "./vendor/Flip";
import { DrawSVGPlugin } from "./vendor/DrawSVGPlugin";
import { MorphSVGPlugin } from "./vendor/MorphSVGPlugin";
import { MotionPathPlugin } from "./vendor/MotionPathPlugin";
import { ScrambleTextPlugin } from "./vendor/ScrambleTextPlugin";
import { CustomEase } from "./vendor/CustomEase";

// Ensure gsap is linked to useGSAP for React integrations
if (typeof window !== "undefined") {
  gsap.registerPlugin(
    useGSAP,
    ScrollTrigger,
    ScrollSmoother,
    SplitText,
    Flip,
    DrawSVGPlugin,
    MorphSVGPlugin,
    MotionPathPlugin,
    ScrambleTextPlugin,
    CustomEase
  );

  // Optional: Global GSAP defaults
  gsap.defaults({
    ease: "power2.out",
  });
}

const matchMedia = gsap.matchMedia();

// Export everything so other files can just import from setup
export {
  gsap,
  useGSAP,
  matchMedia,
  ScrollTrigger,
  ScrollSmoother,
  SplitText,
  Flip,
  DrawSVGPlugin,
  MorphSVGPlugin,
  MotionPathPlugin,
  ScrambleTextPlugin,
  CustomEase,
};
