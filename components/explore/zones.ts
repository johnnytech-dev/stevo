/**
 * Island layout shared by the 3D scene and the 2D add-ons (map, circuit, start screen).
 * Kept free of three.js so the page can render its UI while the 3D engine is still downloading.
 * Values were moved here unchanged from scene.ts.
 */

export type ZoneId = "about" | "projects" | "experience" | "stack" | "contact";

export interface Zone {
  id: ZoneId;
  label: string;
  color: number;
  x: number;
  z: number;
}

/** Distance of each stop from the island centre. */
export const ZONE_RADIUS = 33;

const ZONE_DEFS: Array<Omit<Zone, "x" | "z">> = [
  { id: "about", label: "About", color: 0x22d3ee },
  { id: "projects", label: "Projects", color: 0x34d399 },
  { id: "experience", label: "Experience", color: 0xa78bfa },
  { id: "stack", label: "Tech Stack", color: 0xfbbf24 },
  { id: "contact", label: "Contact", color: 0xf472b6 },
];

/** Stops evenly spaced around the island, starting straight ahead of the spawn point. */
export const ZONES: Zone[] = ZONE_DEFS.map((zone, i) => {
  const angle = Math.PI + (i / ZONE_DEFS.length) * Math.PI * 2;
  return { ...zone, x: Math.sin(angle) * ZONE_RADIUS, z: Math.cos(angle) * ZONE_RADIUS };
});

/** Island measurements for add-on modules (map, circuit, guide arrow). */
export const ISLAND = {
  worldRadius: 56,
  roadInner: 19.5,
  roadOuter: 25,
  roadMid: (19.5 + 25) / 2,
  padRadius: 4.2,
  spawn: { x: 0, z: 11 },
  /** Road angles that hold crate stacks and ramps, so add-ons can avoid them. */
  crateAngles: [0.65, 1.95, 3.35, 4.45, 5.6],
  rampAngles: [1.3, 3.9],
} as const;

/** CSS hex string for a zone colour. */
export function zoneHex(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}
