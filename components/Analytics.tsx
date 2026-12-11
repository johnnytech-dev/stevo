"use client";

import { useEffect } from "react";
import { profile } from "@/data/profile";
import { ANALYTICS_SRC, ANALYTICS_WEBSITE_ID, analyticsEnabled, flushAnalyticsQueue, timeBucket, track } from "@/lib/analytics";

/** Which contact link an anchor points at, if any. Only the link type is recorded, never the address. */
function contactType(href: string): string | null {
  if (href.startsWith("mailto:")) return "email";
  if (href.startsWith(profile.links.linkedin)) return "linkedin";
  if (href.startsWith(profile.links.github) || href.startsWith(profile.links.githubSecondary)) return "github";
  return null;
}

/**
 * Loads Umami after the page is idle (so it never delays the first paint of the 3D scene)
 * and records a few clicks through one delegated listener.
 * Renders nothing; does nothing at all when NEXT_PUBLIC_UMAMI_WEBSITE_ID is unset.
 */
export function Analytics() {
  useEffect(() => {
    if (!analyticsEnabled) return;

    // Load the script when the browser is idle.
    const load = () => {
      if (document.querySelector("script[data-website-id]")) return;
      const script = document.createElement("script");
      script.src = ANALYTICS_SRC;
      script.defer = true;
      script.dataset.websiteId = ANALYTICS_WEBSITE_ID;
      script.dataset.doNotTrack = "true"; // respect the browser's Do Not Track setting
      script.addEventListener("load", flushAnalyticsQueue);
      document.head.appendChild(script);
    };
    const hasIdle = "requestIdleCallback" in window;
    const idle = hasIdle ? window.requestIdleCallback(load, { timeout: 4000 }) : window.setTimeout(load, 2500);

    // Time to first interaction, in coarse buckets.
    let interacted = false;
    const first = () => {
      if (interacted) return;
      interacted = true;
      track("first-interaction", { bucket: timeBucket(performance.now()) });
    };

    // Delegated clicks: CV downloads, contact links and the classic-site link.
    const click = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("a, button") : null;
      if (!target) return;
      const tracked = target.getAttribute("data-track");
      if (tracked === "cv-download") {
        track("cv-download", { from: location.pathname === "/" ? "3d" : "classic" });
        return;
      }
      if (!(target instanceof HTMLAnchorElement)) return;
      const href = target.getAttribute("href") ?? "";
      const type = contactType(href);
      if (type) {
        track("contact-click", { type });
      } else if (href === "/classic") {
        track("classic-click", { from: location.pathname === "/" ? "3d" : "other" });
      }
    };

    window.addEventListener("pointerdown", first, { once: true, passive: true });
    window.addEventListener("keydown", first, { once: true });
    document.addEventListener("click", click, true);
    return () => {
      if (hasIdle) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      window.removeEventListener("pointerdown", first);
      window.removeEventListener("keydown", first);
      document.removeEventListener("click", click, true);
    };
  }, []);

  return null;
}
