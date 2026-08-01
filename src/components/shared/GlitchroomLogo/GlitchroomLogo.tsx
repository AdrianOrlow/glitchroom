import { PowerGlitch } from "powerglitch";
import { useEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";

type GlitchroomLogoProps = {
  className?: string;
};

const GlitchroomLogo = ({ className }: GlitchroomLogoProps) => {
  const layersRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const layers = layersRef.current;
    const base = layers?.firstElementChild as HTMLElement | undefined;
    const prefersReducedMotion = globalThis.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (
      layers === null ||
      base === undefined ||
      prefersReducedMotion ||
      typeof base.animate !== "function"
    ) {
      return;
    }

    const glitch = PowerGlitch.glitch(layers, {
      createContainers: false,
      hideOverflow: false,
      playMode: "always",
      timing: {
        duration: 4800,
        iterations: Number.POSITIVE_INFINITY,
      },
      glitchTimeSpan: { start: 0.08, end: 0.42 },
      shake: {
        velocity: 24,
        amplitudeX: 0.045,
        amplitudeY: 0.018,
      },
      slice: {
        count: 8,
        velocity: 28,
        minHeight: 0.025,
        maxHeight: 0.18,
        hueRotate: false,
        cssFilters: "blur(0.35px) drop-shadow(0 0 1px currentColor)",
      },
      pulse: { scale: 1.018 },
    });

    return () => {
      glitch.stopGlitch();

      for (const clone of Array.from(
        layers.querySelectorAll(":scope > [data-islayer]"),
      )) {
        clone.remove();
      }

      delete layers.dataset.glitched;
      layers.style.removeProperty("display");
      layers.style.removeProperty("overflow");
      base.style.removeProperty("grid-area");
    };
  }, []);

  return (
    <span
      aria-label="glitchroom"
      className={twMerge(
        "inline-flex items-baseline whitespace-nowrap font-mono text-lg font-semibold tracking-[-0.045em] text-neutral-100",
        className,
      )}
      role="img"
    >
      <span
        ref={layersRef}
        aria-hidden="true"
        className="glitchroom-logo__power inline-grid overflow-visible"
      >
        <span className="glitchroom-logo__word">glitch</span>
      </span>
      <span aria-hidden="true" className="ml-[0.06em]">
        room
      </span>
    </span>
  );
};

export default GlitchroomLogo;
