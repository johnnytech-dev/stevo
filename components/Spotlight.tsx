"use client";

import { useEffect, useRef } from "react";

/**
 * A soft radial glow that follows the mouse on large screens with a fine pointer.
 * Purely decorative: hidden from assistive tech and ignores pointer events.
 */
export function Spotlight() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(pointer: fine)").matches) return;

    let frame = 0;
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.background = `radial-gradient(600px at ${event.clientX}px ${event.clientY}px, rgb(34 211 238 / 0.07), transparent 80%)`;
      });
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return <div ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 hidden lg:block" />;
}
