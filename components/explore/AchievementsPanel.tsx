"use client";

import { Check, Lock, RotateCcw, Sparkles } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import {
  ACHIEVEMENTS,
  CAR_COLORS,
  TRAIL_REWARD,
  formatDuration,
  isColorUnlocked,
  isTrailUnlocked,
  type CarColor,
  type Progress,
} from "./achievements";

interface AchievementsPanelProps {
  progress: Progress;
  carColor: string;
  onCarColor: (color: CarColor) => void;
  trail: boolean;
  onTrail: (on: boolean) => void;
  onReset: () => void;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const titleOf = (id: string | null) => ACHIEVEMENTS.find((a) => a.id === id)?.title ?? "";

export function AchievementsPanel({ progress, carColor, onCarColor, trail, onTrail, onReset }: AchievementsPanelProps) {
  const [confirming, setConfirming] = useState(false);
  const done = ACHIEVEMENTS.filter((a) => progress.unlocked[a.id]).length;
  const trailUnlocked = isTrailUnlocked(progress);
  const pct = Math.round((done / ACHIEVEMENTS.length) * 100);

  return (
    <div>
      <section aria-label="Your progress">
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-slate-200">
            {done} of {ACHIEVEMENTS.length} unlocked
          </span>
          <span className="text-slate-400">Time on the island: {formatDuration(progress.seconds)}</span>
        </div>
        <div
          role="progressbar"
          aria-label="Achievements unlocked"
          aria-valuemin={0}
          aria-valuemax={ACHIEVEMENTS.length}
          aria-valuenow={done}
          className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800"
        >
          <div className="h-full rounded-full bg-emerald-400" style={{ width: `${pct}%` }} />
        </div>
      </section>

      <section className="mt-6">
        <h3 className="text-sm font-semibold text-slate-100">Rewards</h3>
        <p className="mt-1 text-xs text-slate-400">Car colours and a glow trail. Your choice is saved on this device.</p>
        <div role="radiogroup" aria-label="Car colour" className="mt-3 flex flex-wrap gap-2">
          {CAR_COLORS.map((c) => {
            const unlocked = isColorUnlocked(c, progress);
            const checked = carColor === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={checked}
                aria-disabled={!unlocked}
                aria-label={unlocked ? `${c.label} paint` : `${c.label} paint, locked: unlock with ${titleOf(c.unlockedBy)}`}
                title={unlocked ? c.label : `Locked. Unlock with "${titleOf(c.unlockedBy)}"`}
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
        <ul className="mt-3 grid gap-1 text-xs text-slate-400 sm:grid-cols-2">
          {CAR_COLORS.filter((c) => c.unlockedBy).map((c) => (
            <li key={c.id}>
              <span className="text-slate-200">{c.label}</span>: {titleOf(c.unlockedBy)}
              {isColorUnlocked(c, progress) ? " ✓" : ""}
            </li>
          ))}
        </ul>

        <button
          type="button"
          role="switch"
          aria-checked={trailUnlocked && trail}
          aria-disabled={!trailUnlocked}
          onClick={() => trailUnlocked && onTrail(!trail)}
          className={cn(
            "mt-4 flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-cyan-400",
            trailUnlocked ? "border-slate-700 text-slate-200 hover:border-slate-500" : "cursor-not-allowed border-slate-800 text-slate-500",
          )}
        >
          {trailUnlocked ? (
            <Sparkles className="size-5 shrink-0 text-cyan-300" aria-hidden="true" />
          ) : (
            <Lock className="size-5 shrink-0" aria-hidden="true" />
          )}
          <span className="flex-1">
            {TRAIL_REWARD.label}
            <span className="block text-xs text-slate-400">
              {trailUnlocked ? TRAIL_REWARD.description : `Locked. Unlock with "${titleOf(TRAIL_REWARD.unlockedBy)}".`}
            </span>
          </span>
          {trailUnlocked ? <span className="text-xs text-slate-400">{trail ? "On" : "Off"}</span> : null}
        </button>
      </section>

      <section className="mt-6">
        <h3 className="text-sm font-semibold text-slate-100">Achievements</h3>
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
      </section>

      <section className="mt-6 border-t border-slate-800 pt-4">
        {confirming ? (
          <div role="group" aria-label="Confirm reset" className="rounded-lg border border-rose-400/40 bg-rose-400/5 p-3">
            <p className="text-sm text-slate-100">
              Reset all achievements, time and rewards on this device? Your car goes back to cyan. This can&apos;t be undone.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setConfirming(false);
                }}
                className="min-h-11 rounded-lg bg-rose-400 px-4 text-sm font-semibold text-slate-950 hover:bg-rose-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300"
              >
                Yes, reset
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => setConfirming(false)}
                className="min-h-11 rounded-lg border border-slate-600 px-4 text-sm text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-700 px-3 text-sm text-slate-300 hover:border-rose-400/60 hover:text-rose-200 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Reset achievements
          </button>
        )}
        <p className="mt-3 text-xs text-slate-500">Progress is saved on this device only.</p>
      </section>
    </div>
  );
}
