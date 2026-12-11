"use client";

import { useEffect, useRef, useState } from "react";
import type { FlockHandle } from "./flock";

const STORAGE_KEY = "ojs-classic-birds-v1";

const readPref = (): boolean => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
};
const writePref = (on: boolean) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    // Storage blocked (private mode, policy): the choice just isn't remembered.
  }
};

/** Low-end devices skip the effect entirely. */
const capable = (): boolean => {
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return cores >= 4 && !(memory !== undefined && memory < 2);
};

/**
 * Decorative birds over the classic page. Purely visual: the canvas is aria-hidden, never takes
 * pointer events or focus, and three.js only loads once the page is idle.
 */
export function BirdsLayer() {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSupported(!motion.matches && capable());
    queueMicrotask(() => {
      setOn(readPref());
      update();
    });
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  const active = supported && on;

  useEffect(() => {
    if (!active) return;
    let disposed = false;
    let handle: FlockHandle | null = null;
    let idleId: number | null = null;
    let timerId: number | null = null;

    const start = () => {
      import("./flock")
        .then(({ startFlock }) => {
          if (disposed || !canvasRef.current) return;
          handle = startFlock(canvasRef.current, {
            heroSelector: "#top header h1",
            sectionSelector: "#main section[id]",
          });
        })
        .catch(() => {
          // No WebGL or the chunk failed to load: the page simply has no birds.
        });
    };
    const schedule = () => {
      if ("requestIdleCallback" in window) idleId = window.requestIdleCallback(start, { timeout: 3000 });
      else timerId = globalThis.setTimeout(start, 1200) as unknown as number;
    };
    // Wait for the page to finish loading, then for an idle moment.
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });

    return () => {
      disposed = true;
      window.removeEventListener("load", schedule);
      if (idleId !== null) window.cancelIdleCallback(idleId);
      if (timerId !== null) window.clearTimeout(timerId);
      handle?.dispose();
    };
  }, [active]);

  if (!supported) return null;

  const toggle = () => {
    const next = !on;
    setOn(next);
    writePref(next);
  };

  return (
    <>
      {on ? (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 h-full w-full select-none"
        />
      ) : null}
      <button
        type="button"
        onClick={toggle}
        className="fixed right-3 bottom-3 z-30 rounded-full border border-slate-700/70 bg-slate-950/70 px-3 py-1.5 text-xs text-slate-400 backdrop-blur transition-colors hover:text-slate-200"
      >
        Birds {on ? "on" : "off"}
      </button>
    </>
  );
}
