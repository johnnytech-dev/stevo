"use client";

import { Flag, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { formatLap } from "./achievements";
import { msUntilMidnight } from "./circuit";

interface CircuitPanelProps {
  todayBest: number | null;
  personalBest: number | null;
  /** False until the 3D world has loaded. */
  ready: boolean;
  onStart: () => void;
}

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

/** Ticking "resets in" countdown to local midnight. */
function ResetsIn() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(msUntilMidnight());
    queueMicrotask(tick);
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  return <span className="font-mono">{left === null ? "…" : formatCountdown(left)}</span>;
}

export function CircuitPanel({ todayBest, personalBest, ready, onStart }: CircuitPanelProps) {
  return (
    <div>
      <p className="text-sm text-slate-300">
        Drive one lap of the ring road through the glowing gates, in order, and back to the start line. The timer starts
        after a 3-second countdown.
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-slate-800 p-3">
          <dt className="text-xs text-slate-400">Today&apos;s best</dt>
          <dd className="mt-1 font-mono text-xl text-slate-50">{todayBest ? formatLap(todayBest) : "—"}</dd>
          <dd className="mt-1 text-xs text-slate-500">
            Resets in <ResetsIn />
          </dd>
        </div>
        <div className="rounded-lg border border-slate-800 p-3">
          <dt className="text-xs text-slate-400">Personal best</dt>
          <dd className="mt-1 font-mono text-xl text-slate-50">{personalBest ? formatLap(personalBest) : "—"}</dd>
        </div>
      </dl>

      <p className="mt-3 text-sm text-slate-300">Scores are saved on this device only.</p>
      <p className="text-xs text-slate-500">There is no online leaderboard and no names are collected.</p>

      <button
        type="button"
        onClick={onStart}
        disabled={!ready}
        className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-300 px-4 font-semibold text-slate-950 hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-50"
      >
        <Play className="size-4" aria-hidden="true" />
        Start
      </button>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
        <Flag className="size-3.5" aria-hidden="true" />
        During a lap, use Restart or End in the timer at the top left.
      </p>
    </div>
  );
}
