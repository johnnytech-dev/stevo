"use client";

import { ChevronRight, Flag, Gamepad2, Info, LifeBuoy, MapIcon, Monitor, RotateCcw, Trophy, Volume2, VolumeX } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Quality } from "./scene";
import type { Settings } from "./settings";

export type PanelId = "home" | "options" | "controls" | "map" | "achievements" | "circuit" | "credits" | "pause";

interface OptionsMenuProps {
  settings: Settings;
  /** The level actually in use (resolves "auto"). */
  activeQuality: Quality;
  /** Graphics API in use, e.g. "WebGL 2" (null until the world has loaded). */
  rendererName: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onQuality: (quality: Settings["quality"]) => void;
  onUnstick: () => void;
  onResetWorld: () => void;
  onOpen: (panel: PanelId) => void;
}

const QUALITY_OPTIONS: Array<{ value: Settings["quality"]; label: string; hint: string }> = [
  { value: "auto", label: "Auto", hint: "Picks a level for this device" },
  { value: "low", label: "Low", hint: "No shadows or glow, fewer particles" },
  { value: "medium", label: "Medium", hint: "Shadows, no glow" },
  { value: "high", label: "High", hint: "Shadows, glow and all particles" },
];

const row =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="mb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">{title}</h3>
      {children}
    </section>
  );
}

export function OptionsMenu({
  settings,
  activeQuality,
  rendererName,
  muted,
  onToggleMute,
  onQuality,
  onUnstick,
  onResetWorld,
  onOpen,
}: OptionsMenuProps) {
  return (
    <div>
      <Group title="Sound">
        <button type="button" role="switch" aria-checked={!muted} onClick={onToggleMute} className={row}>
          {muted ? (
            <VolumeX className="size-5 text-slate-400" aria-hidden="true" />
          ) : (
            <Volume2 className="size-5 text-cyan-300" aria-hidden="true" />
          )}
          <span className="flex-1">Sound {muted ? "off" : "on"}</span>
          <kbd className="rounded border border-slate-700 px-1.5 font-mono text-xs text-slate-400">L</kbd>
        </button>
      </Group>

      <Group title="Graphics quality">
        <div role="radiogroup" aria-label="Graphics quality" className="grid grid-cols-2 gap-2">
          {QUALITY_OPTIONS.map((q) => {
            const checked = settings.quality === q.value;
            return (
              <button
                key={q.value}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => onQuality(q.value)}
                className={cn(
                  "min-h-11 rounded-lg border px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-cyan-400",
                  checked
                    ? "border-cyan-400 bg-cyan-400/10 text-slate-50"
                    : "border-slate-700 text-slate-300 hover:border-slate-500",
                )}
              >
                <span className="block text-sm font-medium">{q.label}</span>
                <span className="block text-xs text-slate-400">{q.hint}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-slate-400" aria-live="polite">
          In use: <span className="text-slate-200 capitalize">{activeQuality}</span>
          {settings.quality === "auto" ? " (lowers itself if the frame rate drops)" : ""}
        </p>
      </Group>

      <Group title="Renderer">
        <p className="flex min-h-11 items-center gap-3 px-3 text-sm text-slate-200">
          <Monitor className="size-5 text-slate-300" aria-hidden="true" />
          <span className="flex-1">
            {rendererName ?? "Loading…"}
            <span className="block text-xs text-slate-400">
              three.js WebGL renderer. WebGPU isn&apos;t used by this site&apos;s 3D stack.
            </span>
          </span>
        </p>
      </Group>

      <Group title="Rover">
        <button type="button" onClick={onUnstick} className={row}>
          <LifeBuoy className="size-5 text-amber-300" aria-hidden="true" />
          <span className="flex-1">
            I&apos;m stuck!
            <span className="block text-xs text-slate-400">Move to the nearest safe spot</span>
          </span>
        </button>
        <button type="button" onClick={onResetWorld} className={row}>
          <RotateCcw className="size-5 text-rose-300" aria-hidden="true" />
          <span className="flex-1">
            Reset world
            <span className="block text-xs text-slate-400">Rover back to the start, crates restacked</span>
          </span>
        </button>
      </Group>

      <Group title="More">
        {(
          [
            { id: "controls", label: "Controls", icon: Gamepad2 },
            { id: "map", label: "Map", icon: MapIcon },
            { id: "achievements", label: "Achievements", icon: Trophy },
            { id: "circuit", label: "Circuit", icon: Flag },
            { id: "credits", label: "Behind the scene", icon: Info },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => onOpen(id)} className={row}>
            <Icon className="size-5 text-slate-300" aria-hidden="true" />
            <span className="flex-1">{label}</span>
            <ChevronRight className="size-4 text-slate-500" aria-hidden="true" />
          </button>
        ))}
      </Group>

      <p className="mt-5 text-xs text-slate-500">Settings are saved in this browser only.</p>
    </div>
  );
}
