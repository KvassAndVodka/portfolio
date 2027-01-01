"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(useGSAP, ScrollTrigger, ScrollToPlugin, Flip, SplitText);

// Matches the --ease-out-expo token used across the site.
gsap.registerEase("outExpo", (progress) => (progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress)));
gsap.defaults({ ease: "outExpo", duration: 0.76 });
// Several tweens target elements that only render in some states (errors, empty filters).
gsap.config({ nullTargetWarn: false });

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
export const TALL_VIEWPORT = "(min-height: 1600px) and (max-aspect-ratio: 1/3)";

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia(REDUCED_MOTION).matches;
}

export function isTallNonScrollingViewport() {
  return typeof window !== "undefined" && window.matchMedia(TALL_VIEWPORT).matches;
}

/**
 * Defers scroll-reveal setup for elements starting below the fold until the first scroll, so
 * non-scrolling renderers see all server-rendered content visibly without hiding it on mount.
 */
export function armReveal(
  element: HTMLElement,
  setup: () => void | (() => void),
  scope?: Element | object,
) {
  if (prefersReducedMotion() || isTallNonScrollingViewport()) return () => {};

  const inViewAtLoad = element.getBoundingClientRect().top < window.innerHeight * 0.95;
  if (inViewAtLoad || window.scrollY > 0) {
    const cleanup = setup();
    return () => {
      cleanup?.();
    };
  }

  let armed = false;
  let ctx: gsap.Context | null = null;
  let innerCleanup: void | (() => void);

  const onScroll = () => {
    if (armed || window.scrollY <= 0) return;
    armed = true;
    window.removeEventListener("scroll", onScroll);
    ctx = gsap.context(() => {
      innerCleanup = setup();
    }, scope ?? element);
    ScrollTrigger.refresh();
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  return () => {
    window.removeEventListener("scroll", onScroll);
    innerCleanup?.();
    ctx?.revert();
  };
}

export { Flip, gsap, ScrollTrigger, SplitText, useGSAP };
