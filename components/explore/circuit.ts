import * as THREE from "three";
import type { WorldHandle } from "./scene";
import { readStore, writeStore } from "./settings";
import { ISLAND } from "./zones";

/** Road angles of the gates. Gate 0 is start and finish; they sit clear of the crate stacks and ramps. */
const GATE_ANGLES = [0, 0.98, 2.3, 3.62, 5.02];
const GATE_RADIUS = 4.6; // how close counts as passing through
const BEST_KEY = "ojs-explore-circuit-v1";

/** Local calendar date, e.g. "2026-12-11" (daily bests reset at local midnight). */
export function localDay(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Milliseconds until the next local midnight. */
export function msUntilMidnight(now = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

interface StoredTimes {
  /** All-time personal best on this device. */
  best: number | null;
  /** Best lap of the day, with the local date it belongs to. */
  daily: { day: string; best: number } | null;
}

export type CircuitStatus = "idle" | "countdown" | "running" | "finished";

export interface CircuitSnapshot {
  status: CircuitStatus;
  /** Lap time so far (or final time), in seconds. */
  time: number;
  /** Countdown seconds left before the start. */
  countdown: number;
  /** Checkpoints passed this lap. */
  passed: number;
  total: number;
  /** All-time personal best on this device. */
  best: number | null;
  /** Today's best on this device (resets at local midnight). */
  todayBest: number | null;
  /** True when the finished lap set a new personal best. */
  newBest: boolean;
  /** True when the finished lap set a new best for today. */
  newTodayBest: boolean;
}

export interface Circuit {
  start(): void;
  stop(): void;
  getSnapshot(): CircuitSnapshot;
  dispose(): void;
}

interface CircuitCallbacks {
  /** Called about ten times a second while a lap is on, and on every change. */
  onChange: (snapshot: CircuitSnapshot) => void;
  onCheckpoint: () => void;
  onLap: (time: number, best: boolean) => void;
}

function gatePoint(angle: number) {
  const r = ISLAND.roadMid;
  return { x: Math.sin(angle) * r, z: Math.cos(angle) * r, heading: Math.atan2(Math.cos(angle), -Math.sin(angle)) };
}

/**
 * A timed lap around the ring road: pass the glowing gates in order and come back to the start.
 * The best time is kept in this browser only (localStorage); there is no server or leaderboard.
 */
export function createCircuit(world: WorldHandle, callbacks: CircuitCallbacks, reducedMotion: boolean): Circuit {
  const stored = readStore<StoredTimes>(BEST_KEY, { best: null, daily: null });
  let best = typeof stored.best === "number" && stored.best > 0 ? stored.best : null;
  let daily =
    stored.daily && typeof stored.daily.day === "string" && typeof stored.daily.best === "number" && stored.daily.best > 0
      ? stored.daily
      : null;
  const todayBest = () => (daily && daily.day === localDay() ? daily.best : null);
  let newTodayBest = false;
  let status: CircuitStatus = "idle";
  let time = 0;
  let countdown = 0;
  let next = 1; // index of the next gate; reaching 0 again finishes the lap
  let passed = 0;
  let newBest = false;
  let sinceEmit = 0;

  /* Gates: two posts and a glowing bar across the road, facing along it. */
  const group = new THREE.Group();
  group.visible = false;
  const postGeo = new THREE.CylinderGeometry(0.18, 0.18, 3.2, 10);
  const barGeo = new THREE.BoxGeometry(6.4, 0.35, 0.35);
  const gates = GATE_ANGLES.map((angle, i) => {
    const p = gatePoint(angle);
    const material = new THREE.MeshBasicMaterial({ color: i === 0 ? 0xffffff : 0x22d3ee, transparent: true, opacity: 0.35 });
    const gate = new THREE.Group();
    const left = new THREE.Mesh(postGeo, material);
    left.position.set(-3.2, 1.6, 0);
    const right = left.clone();
    right.position.x = 3.2;
    const bar = new THREE.Mesh(barGeo, material);
    bar.position.y = 3.2;
    gate.add(left, right, bar);
    gate.position.set(p.x, 0, p.z);
    gate.rotation.y = p.heading;
    group.add(gate);
    return { gate, material, ...p };
  });
  world.addObject(group);

  const snapshot = (): CircuitSnapshot => ({
    status,
    time,
    countdown,
    passed,
    total: GATE_ANGLES.length,
    best,
    todayBest: todayBest(),
    newBest,
    newTodayBest,
  });
  const emit = () => callbacks.onChange(snapshot());

  const highlight = () => {
    gates.forEach((g, i) => {
      const isNext = status === "running" && i === next;
      g.material.opacity = isNext ? 0.95 : 0.25;
      g.material.color.setHex(isNext ? 0xfbbf24 : i === 0 ? 0xffffff : 0x22d3ee);
    });
  };

  const unhook = world.addFrameHook((state, dt, elapsed) => {
    if (status === "countdown") {
      countdown -= dt;
      if (countdown <= 0) {
        status = "running";
        time = 0;
        highlight();
        emit();
      } else {
        // Hold the rover on the start line until "go".
        const start = gates[0];
        if (Math.hypot(state.x - start.x, state.z - start.z) > 1.5) world.placeAt(start.x, start.z, start.heading);
        sinceEmit += dt;
        if (sinceEmit > 0.1) {
          sinceEmit = 0;
          emit();
        }
      }
      return;
    }
    if (status !== "running") return;
    time += dt;
    if (!reducedMotion) {
      const g = gates[next];
      g.gate.position.y = Math.sin(elapsed * 4) * 0.12;
    }
    const target = gates[next];
    if (Math.hypot(state.x - target.x, state.z - target.z) < GATE_RADIUS) {
      target.gate.position.y = 0;
      passed += 1;
      if (next === 0) {
        status = "finished";
        newBest = best === null || time < best;
        const today = todayBest();
        newTodayBest = today === null || time < today;
        if (newBest) best = time;
        if (newTodayBest) daily = { day: localDay(), best: time };
        if (newBest || newTodayBest) writeStore(BEST_KEY, { best, daily } satisfies StoredTimes);
        highlight();
        callbacks.onLap(time, newBest);
        emit();
        return;
      }
      next = (next + 1) % gates.length;
      callbacks.onCheckpoint();
      highlight();
      emit();
      return;
    }
    sinceEmit += dt;
    if (sinceEmit > 0.1) {
      sinceEmit = 0;
      emit();
    }
  });

  return {
    start() {
      const start = gates[0];
      world.placeAt(start.x, start.z, start.heading);
      status = "countdown";
      countdown = 3;
      time = 0;
      next = 1;
      passed = 0;
      newBest = false;
      newTodayBest = false;
      group.visible = true;
      highlight();
      emit();
    },
    stop() {
      status = "idle";
      group.visible = false;
      gates.forEach((g) => (g.gate.position.y = 0));
      emit();
    },
    getSnapshot: snapshot,
    dispose() {
      unhook();
      world.removeObject(group);
      postGeo.dispose();
      barGeo.dispose();
      gates.forEach((g) => g.material.dispose());
    },
  };
}
