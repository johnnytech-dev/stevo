import { readStore, writeStore } from "./settings";
import { ZONES, type ZoneId } from "./zones";

export type AchievementId =
  | `visit-${ZoneId}`
  | "tour"
  | "honk"
  | "jump"
  | "big-air"
  | "boost"
  | "brake"
  | "map"
  | "crate"
  | "lap"
  | "time-5"
  | "time-15";

export interface Achievement {
  id: AchievementId;
  title: string;
  description: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  ...ZONES.map((z) => ({
    id: `visit-${z.id}` as const,
    title: `Visited ${z.label}`,
    description: `Park on the ${z.label} pad.`,
  })),
  { id: "tour", title: "Island tour", description: "Visit all five stops." },
  { id: "honk", title: "Beep beep", description: "Sound the horn." },
  { id: "jump", title: "Hop", description: "Make the rover jump." },
  { id: "big-air", title: "Big air", description: "Stay in the air for over a second (try a ramp)." },
  { id: "boost", title: "Full throttle", description: "Use boost." },
  { id: "brake", title: "Easy does it", description: "Use the brake (B or Ctrl, or X on a gamepad)." },
  { id: "map", title: "Cartographer", description: "Open the map (M)." },
  { id: "crate", title: "Crate crasher", description: "Knock into a crate stack." },
  { id: "lap", title: "Lap complete", description: "Finish a lap of the circuit." },
  { id: "time-5", title: "Explorer", description: "Spend 5 minutes on the island." },
  { id: "time-15", title: "Resident", description: "Spend 15 minutes on the island." },
];

/** Car paint colours; all but the first are unlocked by an achievement. */
export interface CarColor {
  id: string;
  label: string;
  hex: number;
  unlockedBy: AchievementId | null;
}

export const CAR_COLORS: CarColor[] = [
  { id: "default", label: "Cyan", hex: 0x22d3ee, unlockedBy: null },
  { id: "emerald", label: "Emerald", hex: 0x34d399, unlockedBy: "tour" },
  { id: "violet", label: "Violet", hex: 0xa78bfa, unlockedBy: "big-air" },
  { id: "amber", label: "Amber", hex: 0xfbbf24, unlockedBy: "lap" },
  { id: "rose", label: "Rose", hex: 0xf472b6, unlockedBy: "crate" },
  { id: "white", label: "Pearl", hex: 0xf1f5f9, unlockedBy: "time-15" },
];

/** Cosmetic effect reward: a glowing trail behind the car, in its paint colour. */
export const TRAIL_REWARD = {
  label: "Glow trail",
  description: "A soft glowing trail behind the car, in its paint colour.",
  unlockedBy: "time-5" as AchievementId,
};

export function isTrailUnlocked(progress: Progress): boolean {
  return !!progress.unlocked[TRAIL_REWARD.unlockedBy];
}

export interface Progress {
  /** Achievement id → ISO date it was unlocked. */
  unlocked: Partial<Record<AchievementId, string>>;
  /** Total seconds spent driving around (only while the tab is visible). */
  seconds: number;
}

const KEY = "ojs-explore-progress-v1";

export function loadProgress(): Progress {
  const p = readStore<Progress>(KEY, { unlocked: {}, seconds: 0 });
  return {
    unlocked: p.unlocked && typeof p.unlocked === "object" ? p.unlocked : {},
    seconds: typeof p.seconds === "number" && p.seconds >= 0 ? p.seconds : 0,
  };
}

export function saveProgress(progress: Progress): void {
  writeStore(KEY, progress);
}

export const EMPTY_PROGRESS: Progress = { unlocked: {}, seconds: 0 };

export function isColorUnlocked(color: CarColor, progress: Progress): boolean {
  return color.unlockedBy === null || !!progress.unlocked[color.unlockedBy];
}

/** Colour unlocked by an achievement, if any (for the toast). */
export function colorFor(id: AchievementId): CarColor | undefined {
  return CAR_COLORS.find((c) => c.unlockedBy === id);
}

export function formatDuration(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${s % 60} s`;
  return `${s} s`;
}

/** Lap time as m:ss.cc */
export function formatLap(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
}
