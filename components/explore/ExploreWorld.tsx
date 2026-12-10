"use client";

import { ArrowDown, ArrowLeft, ArrowUp, ArrowRight, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { profile } from "@/data/profile";
import { cn } from "@/lib/cn";
import { createWorld, ZONES, type Control, type WorldHandle, type ZoneId } from "./scene";
import { ZoneContent } from "./ZonePanel";

const KEY_MAP: Record<string, Control> = {
  ArrowUp: "forward",
  KeyW: "forward",
  ArrowDown: "back",
  KeyS: "back",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

/** True when keys should go to a form field or button rather than the rover. */
function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

interface TouchButtonProps {
  control: Control;
  label: string;
  icon: LucideIcon;
  onControl: (control: Control, active: boolean) => void;
}

/** Hold-to-drive button for touch screens. */
function TouchButton({ control, label, icon: Icon, onControl }: TouchButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className="touch-btn"
      onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        onControl(control, true);
      }}
      onPointerUp={() => onControl(control, false)}
      onPointerCancel={() => onControl(control, false)}
    >
      <Icon className="size-6" aria-hidden="true" />
    </button>
  );
}

export function ExploreWorld() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<WorldHandle | null>(null);
  const [zone, setZone] = useState<ZoneId | null>(null);
  const [dismissed, setDismissed] = useState<ZoneId | null>(null);
  const [failed, setFailed] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let world: WorldHandle;
    try {
      world = createWorld(
        canvas,
        (id) => {
          setZone(id);
          setDismissed(null);
        },
        { reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches },
      );
    } catch {
      // WebGL unavailable: show the fallback message instead of the world.
      queueMicrotask(() => setFailed(true));
      return;
    }
    worldRef.current = world;

    // Deep links such as /explore#projects start at that stop.
    const startZone = ZONES.find((z) => `#${z.id}` === window.location.hash);
    if (startZone) {
      world.driveTo(startZone.id);
      // A link to a specific stop skips the start screen (deferred so it isn't a sync update in the effect).
      queueMicrotask(() => setStarted(true));
    }

    // Horn: a short two-tone beep made with Web Audio (no sound files needed).
    let audio: AudioContext | null = null;
    const honk = () => {
      audio ??= new AudioContext();
      const now = audio.currentTime;
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.15, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      gain.connect(audio.destination);
      for (const freq of [392, 494]) {
        const osc = audio.createOscillator();
        osc.type = "square";
        osc.frequency.value = freq;
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + 0.36);
      }
    };

    const onKey = (down: boolean) => (event: KeyboardEvent) => {
      if (event.code === "KeyH" && down && !event.repeat && !isTypingTarget(event.target)) {
        honk();
        return;
      }
      const control = KEY_MAP[event.code];
      if (!control || isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      world.setControl(control, down);
    };
    const keyDown = onKey(true);
    const keyUp = onKey(false);
    // Releasing keys when the tab loses focus stops the rover driving on by itself.
    const release = () => (["forward", "back", "left", "right"] as const).forEach((c) => world.setControl(c, false));
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", release);

    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", release);
      void audio?.close();
      world.dispose();
      worldRef.current = null;
    };
  }, []);

  const panelZone = zone && zone !== dismissed ? zone : null;
  const panelInfo = panelZone ? ZONES.find((z) => z.id === panelZone) : undefined;

  const setControl = useCallback((control: Control, active: boolean) => {
    worldRef.current?.setControl(control, active);
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-slate-950 select-none">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`3D island with a drivable rover and five stops: ${ZONES.map((z) => z.label).join(", ")}.`}
        className="absolute inset-0 block size-full touch-none"
      />

      {failed ? (
        <div className="absolute inset-0 grid place-items-center p-6 text-center">
          <div>
            <p className="text-lg text-slate-100">Your browser couldn&apos;t start the 3D view.</p>
            <Link href="/classic" className="mt-4 inline-block text-cyan-300 underline underline-offset-4">
              Go to the classic site
            </Link>
          </div>
        </div>
      ) : null}

      {/* Top bar: back link and quick-jump buttons. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-3 p-4 sm:p-6">
        <div className="pointer-events-auto">
          <Link
            href="/classic"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950/70 px-3 py-2 text-sm font-medium text-slate-100 backdrop-blur hover:text-cyan-300"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Classic site
          </Link>
          <h1 className="mt-3 text-lg font-bold text-slate-50 drop-shadow sm:text-xl">{profile.name}</h1>
          <p className="text-xs text-cyan-300 drop-shadow sm:text-sm">{profile.headline[0]}</p>
        </div>
        <nav aria-label="Jump to a stop" className="pointer-events-auto max-w-full">
          <ul className="flex flex-wrap justify-end gap-1.5">
            {ZONES.map((z) => (
              <li key={z.id}>
                <button
                  type="button"
                  onClick={() => worldRef.current?.driveTo(z.id)}
                  aria-pressed={zone === z.id}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur transition-colors",
                    zone === z.id
                      ? "border-cyan-400 bg-cyan-400 text-slate-950"
                      : "border-slate-700 bg-slate-950/70 text-slate-200 hover:border-cyan-400/60",
                  )}
                >
                  {z.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {/* Driving hint (keyboard) and on-screen controls (touch). */}
      <p className="pointer-events-none absolute bottom-6 left-6 hidden rounded-lg bg-slate-950/70 px-3 py-2 text-xs text-slate-300 backdrop-blur pointer-fine:block">
        Drive with <kbd className="font-mono text-cyan-300">W A S D</kbd> or the arrow keys,{" "}
        <kbd className="font-mono text-cyan-300">H</kbd> to honk. Park on a glowing pad to open it.
      </p>
      <div className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 grid-cols-3 gap-2 pointer-coarse:grid">
        <span />
        <TouchButton control="forward" label="Drive forward" icon={ArrowUp} onControl={setControl} />
        <span />
        <TouchButton control="left" label="Steer left" icon={ArrowLeft} onControl={setControl} />
        <TouchButton control="back" label="Reverse" icon={ArrowDown} onControl={setControl} />
        <TouchButton control="right" label="Steer right" icon={ArrowRight} onControl={setControl} />
      </div>

      <p className="sr-only" aria-live="polite">
        {zone ? `Arrived at ${ZONES.find((z) => z.id === zone)?.label}.` : ""}
      </p>

      {/* Info panel for the current stop. */}
      {panelZone && panelInfo ? (
        <section
          aria-labelledby="zone-title"
          className="motion-safe:animate-dialog-in absolute inset-x-3 bottom-3 max-h-[55vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900/90 p-5 shadow-2xl backdrop-blur-md pointer-coarse:bottom-40 sm:inset-x-auto sm:top-28 sm:right-6 sm:bottom-auto sm:max-h-[calc(100vh-9rem)] sm:w-[400px]"
        >
          <div className="flex items-start justify-between gap-4">
            <h2 id="zone-title" className="text-xl font-semibold text-slate-50">
              {panelInfo.label}
            </h2>
            <button
              type="button"
              onClick={() => setDismissed(panelZone)}
              aria-label="Close panel"
              className="-mt-1 -mr-1 inline-flex size-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-4">
            <ZoneContent zone={panelZone} />
          </div>
        </section>
      ) : null}

      {/* Start screen over the live world. */}
      {!started && !failed ? (
        <div className="absolute inset-0 z-20 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-[2px]">
          <section
            aria-labelledby="intro-title"
            className="motion-safe:animate-dialog-in w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900/90 p-6 text-center shadow-2xl backdrop-blur-md sm:p-8"
          >
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-200">
              <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              Open to opportunities and collaborations
            </p>
            <h2 id="intro-title" className="mt-5 text-3xl font-bold tracking-tight text-slate-50">
              {profile.name}
            </h2>
            <p className="mt-2 text-sm text-cyan-300">{profile.headline.join(" · ")}</p>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Hop in and drive around the island. Each glowing pad holds part of my story: about me, projects,
              experience, tech stack and how to reach me.
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => setStarted(true)}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 px-5 py-3 font-semibold text-slate-950 shadow-[0_0_24px_-6px] shadow-cyan-400/60 hover:bg-cyan-300"
            >
              Start driving
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
            <p className="mt-4 text-xs text-slate-400">
              <span className="pointer-coarse:hidden">W A S D or arrow keys to drive · H to honk</span>
              <span className="hidden pointer-coarse:inline">Use the on-screen arrows to drive</span>
            </p>
            <Link href="/classic" className="mt-4 inline-block text-sm text-slate-300 underline underline-offset-4 hover:text-cyan-300">
              Prefer reading? Open the classic site
            </Link>
          </section>
        </div>
      ) : null}
    </div>
  );
}
