"use client";

import { Check, Flag, Lock, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  ACHIEVEMENTS,
  CAR_COLORS,
  formatDuration,
  formatLap,
  isColorUnlocked,
  type CarColor,
  type Progress,
} from "./achievements";

interface ProgressPanelProps {
  progress: Progress;
  carColor: string;
  onCarColor: (color: CarColor) => void;
  bestLap: number | null;
  /** False until the 3D world has loaded. */
  circuitReady: boolean;
  onStartCircuit: () => void;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

export function ProgressPanel({ progress, carColor, onCarColor, bestLap, circuitReady, onStartCircuit }: ProgressPanelProps) {
  const done = ACHIEVEMENTS.filter((a) => progress.unlocked[a.id]).length;

  return (
    <div>
      <section>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Flag className="size-4 text-amber-300" aria-hidden="true" />
          Circuit
        </h3>
        <p className="mt-1 text-sm text-slate-300">
          Drive one lap of the ring road through the glowing gates, in order, and back to the start.
        </p>
        <p className="mt-2 text-sm text-slate-300">
          Best lap: <span className="font-mono text-slate-50">{bestLap ? formatLap(bestLap) : "none yet"}</span>
          <span className="block text-xs text-slate-500">Saved on this device only. There is no online leaderboard.</span>
        </p>
        <button
          type="button"
          onClick={onStartCircuit}
          disabled={!circuitReady}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-300 px-4 font-semibold text-slate-950 hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-50"
        >
          <Play className="size-4" aria-hidden="true" />
          Start a lap
        </button>
      </section>

      <section className="mt-6">
        <h3 className="text-sm font-semibold text-slate-100">Car colour</h3>
        <div role="radiogroup" aria-label="Car colour" className="mt-2 flex flex-wrap gap-2">
          {CAR_COLORS.map((c) => {
            const unlocked = isColorUnlocked(c, progress);
            const how = ACHIEVEMENTS.find((a) => a.id === c.unlockedBy);
            const checked = carColor === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={checked}
                aria-disabled={!unlocked}
                aria-label={unlocked ? c.label : `${c.label}, locked: ${how?.title ?? ""}`}
                title={unlocked ? c.label : `Locked. Unlock with "${how?.title}"`}
                onClick={() => unlocked && onCarColor(c)}
                className={cn(
                  "relative grid size-11 place-items-center rounded-full border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400",
                  checked ? "border-slate-50" : "border-transparent",
                  !unlocked && "cursor-not-allowed opacity-40",
                )}
                style={{ backgroundColor: hex(c.hex) }}
              >
                {!unlocked ? <Lock className="size-4 text-slate-950" aria-hidden="true" /> : null}
                {checked ? <Check className="size-4 text-slate-950" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-6">
        <h3 className="text-sm font-semibold text-slate-100">
          Achievements{" "}
          <span className="font-normal text-slate-400">
            {done} / {ACHIEVEMENTS.length}
          </span>
        </h3>
        <p className="mt-1 text-xs text-slate-400">Time on the island: {formatDuration(progress.seconds)}</p>
        <ul className="mt-3 space-y-1.5">
          {ACHIEVEMENTS.map((a) => {
            const got = !!progress.unlocked[a.id];
            return (
              <li
                key={a.id}
                className={cn(
                  "flex items-start gap-3 rounded-lg border px-3 py-2",
                  got ? "border-emerald-400/30 bg-emerald-400/5" : "border-slate-800",
                )}
              >
                {got ? (
                  <Check className="mt-0.5 size-4 shrink-0 text-emerald-300" aria-hidden="true" />
                ) : (
                  <Lock className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
                )}
                <span className="text-sm">
                  <span className={got ? "text-slate-50" : "text-slate-300"}>{a.title}</span>
                  <span className="sr-only">{got ? " (unlocked)" : " (locked)"}</span>
                  <span className="block text-xs text-slate-400">{a.description}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs text-slate-500">Progress is saved in this browser only.</p>
      </section>
    </div>
  );
}
