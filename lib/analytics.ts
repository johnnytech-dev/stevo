/**
 * Privacy-friendly analytics helper (Umami, cookie-free).
 *
 * - Nothing is sent unless NEXT_PUBLIC_UMAMI_WEBSITE_ID is set.
 * - Events carry only coarse, non-personal properties (which pad, which kind of link).
 *   Never pass chat text, voice transcripts, emails or anything typed by a visitor.
 * - Every call goes through `track()`, so swapping provider is a one-file change.
 */

export type AnalyticsEvent =
  | "pad-open" // { pad }
  | "cv-download" // { from }
  | "contact-click" // { type: "email" | "github" | "linkedin" }
  | "guide-open" // { from }
  | "guide-question" // no properties: a count only, never the text
  | "voice-used" // { command } (a command id such as "goto-projects", or "unmatched"/"dictation")
  | "classic-click" // { from }
  | "first-interaction"; // { bucket }

type Props = Record<string, string | number | boolean>;

interface UmamiLike {
  track: (event: string, data?: Props) => void;
}

declare global {
  interface Window {
    umami?: UmamiLike;
  }
}

export const ANALYTICS_WEBSITE_ID = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID ?? "";
export const ANALYTICS_SRC = process.env.NEXT_PUBLIC_UMAMI_SRC || "https://cloud.umami.is/script.js";
export const analyticsEnabled = ANALYTICS_WEBSITE_ID.length > 0;

/** Events fired before the (lazily loaded) script is ready; flushed once it arrives. */
const queue: Array<[AnalyticsEvent, Props | undefined]> = [];
const MAX_QUEUE = 30;

export function track(event: AnalyticsEvent, props?: Props): void {
  if (!analyticsEnabled || typeof window === "undefined") return;
  try {
    if (window.umami) window.umami.track(event, props);
    else if (queue.length < MAX_QUEUE) queue.push([event, props]);
  } catch {
    // Analytics must never break the page.
  }
}

/** Called by the loader once the script has loaded. */
export function flushAnalyticsQueue(): void {
  if (!window.umami) return;
  for (const [event, props] of queue.splice(0)) {
    try {
      window.umami.track(event, props);
    } catch {
      /* ignore */
    }
  }
}

/** Seconds to a coarse bucket, so no precise timing fingerprint is sent. */
export function timeBucket(ms: number): string {
  const s = ms / 1000;
  if (s < 2) return "<2s";
  if (s < 5) return "2-5s";
  if (s < 15) return "5-15s";
  if (s < 60) return "15-60s";
  return "60s+";
}
