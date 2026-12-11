import type { Quality } from "./scene";

/** Player preferences, kept in this browser only. */
export interface Settings {
  /** "auto" picks a level from the device and adjusts it if the frame rate is poor. */
  quality: Quality | "auto";
  muted: boolean;
  /** Id of the chosen car colour (see achievements.ts). */
  carColor: string;
  /** Show the glowing trail reward (only once it is unlocked). */
  trail: boolean;
  /** Gamepad: swap the triggers (RT accelerates, LT reverses). */
  swapTriggers: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  quality: "auto",
  muted: false,
  carColor: "default",
  trail: true,
  swapTriggers: false,
};

const KEY = "ojs-explore-settings-v1";

/** Reads JSON from localStorage; falls back when storage is blocked (private mode) or the data is bad. */
export function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? { ...fallback, ...(parsed as Partial<T>) } : fallback;
  } catch {
    return fallback;
  }
}

export function writeStore(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: settings simply won't persist.
  }
}

export function loadSettings(): Settings {
  const s = readStore(KEY, DEFAULT_SETTINGS);
  const qualities = ["auto", "low", "medium", "high"];
  return {
    quality: qualities.includes(s.quality) ? s.quality : "auto",
    muted: s.muted === true,
    carColor: typeof s.carColor === "string" ? s.carColor : "default",
    trail: s.trail !== false,
    swapTriggers: s.swapTriggers === true,
  };
}

export function saveSettings(settings: Settings): void {
  writeStore(KEY, settings);
}

/** Starting quality for "auto": Low on weak or small devices, Medium on touch screens, High elsewhere. */
export function detectQuality(): Quality {
  const cores = navigator.hardwareConcurrency || 4;
  const small = Math.min(window.innerWidth, window.innerHeight) < 480;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  if (cores <= 2 || (small && cores <= 4)) return "low";
  if (coarse || window.innerWidth < 768 || cores <= 4) return "medium";
  return "high";
}

/** Next level down, used when auto quality sees a low frame rate. */
export function lowerQuality(quality: Quality): Quality {
  return quality === "high" ? "medium" : "low";
}
