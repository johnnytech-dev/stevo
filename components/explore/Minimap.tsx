"use client";

import { useEffect, useRef } from "react";
import type { WorldState } from "./scene";
import { ISLAND, ZONES, zoneHex, type ZoneId } from "./zones";

interface MinimapProps {
  /** Reads the rover's live position (null until the world has loaded). */
  getState: () => WorldState | null;
  target: ZoneId | null;
  onPick: (id: ZoneId) => void;
  reducedMotion: boolean;
}

const SIZE = 300; // CSS pixels
const EXTENT = 62; // world units from the centre to the map edge
const scale = SIZE / 2 / EXTENT;
// Screen-up on the map matches the default camera view (looking towards -z).
const toMap = (x: number, z: number) => ({ left: SIZE / 2 + x * scale, top: SIZE / 2 + z * scale });

/**
 * Top-down map of the island with the rover's live position.
 * Each stop is a 44px button; picking one shows the way with an arrow above the rover.
 */
export function Minimap({ getState, target, onPick, reducedMotion }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const getStateRef = useRef(getState);
  const targetRef = useRef(target);

  useEffect(() => {
    getStateRef.current = getState;
    targetRef.current = target;
  }, [getState, target]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    ctx.scale(dpr, dpr);

    let frame = 0;
    let last = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (now - last < 66) return; // ~15 fps is plenty for a map
      last = now;
      const c = SIZE / 2;
      ctx.clearRect(0, 0, SIZE, SIZE);

      // Sea, island, road.
      ctx.fillStyle = "#0b2a4a";
      ctx.beginPath();
      ctx.arc(c, c, c, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3f6b3a";
      ctx.beginPath();
      ctx.arc(c, c, (ISLAND.worldRadius + 1) * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#d9c4a0";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = (ISLAND.roadOuter - ISLAND.roadInner) * scale;
      ctx.beginPath();
      ctx.arc(c, c, ISLAND.roadMid * scale, 0, Math.PI * 2);
      ctx.stroke();
      // Centre plinth.
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.arc(c, c, 4 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Pads.
      for (const z of ZONES) {
        const p = toMap(z.x, z.z);
        ctx.fillStyle = zoneHex(z.color);
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(p.left, p.top, ISLAND.padRadius * scale + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      const state = getStateRef.current();
      if (!state) return;
      const car = toMap(state.x, state.z);

      // Route line to the chosen stop.
      const goal = ZONES.find((z) => z.id === targetRef.current);
      if (goal) {
        const g = toMap(goal.x, goal.z);
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = reducedMotion ? 0 : -now / 60;
        ctx.beginPath();
        ctx.moveTo(car.left, car.top);
        ctx.lineTo(g.left, g.top);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Rover: a triangle pointing where it faces.
      ctx.save();
      ctx.translate(car.left, car.top);
      ctx.rotate(-state.heading); // heading 0 faces +z, which is down on the map
      ctx.fillStyle = "#f8fafc";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(5.5, -5);
      ctx.lineTo(-5.5, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion]);

  return (
    <div>
      <div className="relative mx-auto" style={{ width: SIZE, height: SIZE, maxWidth: "100%" }}>
        <canvas
          ref={canvasRef}
          style={{ width: SIZE, height: SIZE }}
          className="block rounded-full"
          role="img"
          aria-label="Map of the island. The white triangle is your rover; coloured circles are the five stops."
        />
        {ZONES.map((z) => {
          const p = toMap(z.x, z.z);
          const chosen = target === z.id;
          return (
            <button
              key={z.id}
              type="button"
              onClick={() => onPick(z.id)}
              aria-pressed={chosen}
              aria-label={`Show the way to ${z.label}`}
              className="absolute flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              style={{ left: p.left, top: p.top }}
            >
              <span
                className="rounded-md bg-slate-950/80 px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
                style={{ color: zoneHex(z.color), outline: chosen ? `2px solid ${zoneHex(z.color)}` : undefined }}
              >
                {z.label}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-slate-300">
        Pick a stop to get an arrow above your rover pointing the way. You can also jump straight there with the buttons at the
        top of the screen.
      </p>
    </div>
  );
}
