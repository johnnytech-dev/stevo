"use client";

import { Gamepad2, Keyboard, MessageCircle, Smartphone, type LucideIcon } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

type Row = [keys: string, action: string];

const KEYBOARD: Row[] = [
  ["W A S D / Arrow keys", "Move and steer"],
  ["Shift (hold)", "Boost"],
  ["Ctrl (left) or B (hold)", "Brake"],
  ["Space", "Jump"],
  ["Enter", "Interact: open or close the stop you're on or next to"],
  ["M", "Map (N also works)"],
  ["L", "Sound on/off"],
  ["R", "Respawn at the last safe spot"],
  ["H", "Honk"],
  ["Left-click and drag", "Move the camera"],
  ["Mouse wheel", "Zoom the camera"],
  ["Esc", "Close the open panel, or pause"],
];

const TOUCH: Row[] = [
  ["One finger on the world", "Drive: drag up/down for speed, left/right to steer"],
  ["Two fingers: drag", "Move the camera"],
  ["Two fingers: pinch", "Zoom the camera"],
  ["Tap the car", "Jump"],
  ["On-screen arrows", "Drive and steer (hold), if you prefer buttons"],
  ["Lightning / up-arrow buttons", "Boost (hold) / Jump"],
  ["Circular-arrow button", "Respawn"],
  ["Interact button", "Open or close the stop you're on or next to"],
];

function gamepadRows(swap: boolean): Row[] {
  return [
    ["Left stick", "Steer"],
    [swap ? "RT (right trigger)" : "LT (left trigger)", "Accelerate"],
    [swap ? "LT (left trigger)" : "RT (right trigger)", "Reverse"],
    ["B / Circle (hold)", "Boost"],
    ["Y / Triangle", "Jump"],
    ["X / Square (hold)", "Brake"],
    ["A / Cross", "Interact, or close the open panel"],
    ["Right stick", "Move the camera"],
    ["Left stick press (L3)", "Honk"],
    ["Select / Back / View", "Respawn"],
    ["Start / Menu", "Pause"],
  ];
}

const GUIDE_AND_VOICE: Row[] = [
  ["Chat button / Ask AI", "Ask the AI guide about Steven's work (answers come from this portfolio)"],
  ["Mic button", "Voice command: “go to projects”, “open contact”, “honk”, “reset”, “mute”, “unmute”, “boost”"],
  ["Mic in the chat box", "Speak a question instead of typing it"],
];

function Table({ rows, caption }: { rows: Row[]; caption: string }) {
  return (
    <table className="w-full text-left text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">Input</th>
          <th scope="col">Action</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([keys, action]) => (
          <tr key={keys} className="border-t border-slate-800 align-top first:border-t-0">
            <th scope="row" className="py-2 pr-3 font-mono text-xs font-normal whitespace-nowrap text-cyan-200">
              {keys}
            </th>
            <td className="py-2 text-slate-300">{action}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type TabId = "keyboard" | "touch" | "gamepad";
const TABS: Array<{ id: TabId; label: string; icon: LucideIcon }> = [
  { id: "keyboard", label: "Mouse & Keyboard", icon: Keyboard },
  { id: "touch", label: "Mobile & Tablet", icon: Smartphone },
  { id: "gamepad", label: "Gamepad", icon: Gamepad2 },
];

interface ControlsPanelProps {
  swapTriggers: boolean;
  onSwapTriggers: (swap: boolean) => void;
}

export function ControlsPanel({ swapTriggers, onSwapTriggers }: ControlsPanelProps) {
  // Only rendered in the browser (inside a dialog), so matchMedia is available.
  const [tab, setTab] = useState<TabId>(() =>
    typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches ? "touch" : "keyboard",
  );
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Arrow keys move between tabs (WAI-ARIA tabs pattern).
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = TABS.findIndex((t) => t.id === tab);
    let next = -1;
    if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    if (next < 0) return;
    event.preventDefault();
    setTab(TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <div>
      <div
        role="tablist"
        aria-label="Control schemes"
        onKeyDown={onKeyDown}
        className="grid grid-cols-3 gap-1 rounded-xl bg-slate-950/60 p-1"
      >
        {TABS.map((t, i) => {
          const selected = tab === t.id;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-cyan-400 sm:flex-row sm:gap-2 sm:text-sm",
                selected ? "bg-slate-800 text-cyan-200" : "text-slate-400 hover:text-slate-100",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`${baseId}-panel-${tab}`}
        aria-labelledby={`${baseId}-tab-${tab}`}
        tabIndex={0}
        className="mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-cyan-400"
      >
        {tab === "keyboard" ? <Table rows={KEYBOARD} caption="Mouse and keyboard controls" /> : null}
        {tab === "touch" ? <Table rows={TOUCH} caption="Touch screen controls" /> : null}
        {tab === "gamepad" ? (
          <>
            <Table rows={gamepadRows(swapTriggers)} caption="Gamepad controls" />
            <button
              type="button"
              role="switch"
              aria-checked={swapTriggers}
              onClick={() => onSwapTriggers(!swapTriggers)}
              className="mt-3 flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-slate-700 px-3 py-2 text-left text-sm text-slate-200 hover:border-slate-500 focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <span>
                Swap triggers
                <span className="block text-xs text-slate-400">RT accelerates and LT reverses, like most racing games</span>
              </span>
              <span
                aria-hidden="true"
                className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", swapTriggers ? "bg-cyan-400" : "bg-slate-700")}
              >
                <span
                  className={cn(
                    "absolute top-1 size-4 rounded-full bg-slate-950 transition-[left] motion-reduce:transition-none",
                    swapTriggers ? "left-5" : "left-1",
                  )}
                />
              </span>
            </button>
            <p className="mt-3 text-xs text-slate-500">Gamepads are detected once you press a button.</p>
          </>
        ) : null}
      </div>

      <section className="mt-6">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-100">
          <MessageCircle className="size-4 text-cyan-300" aria-hidden="true" />
          AI guide and voice
        </h3>
        <Table rows={GUIDE_AND_VOICE} caption="AI guide and voice controls" />
        <p className="mt-3 text-xs text-slate-500">
          Voice control uses your browser&apos;s speech recognition and is hidden where it isn&apos;t supported (for example
          Firefox).
        </p>
      </section>
    </div>
  );
}
