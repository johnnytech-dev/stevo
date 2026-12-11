// Procedural low-poly birds for the /classic page decoration.
// Original geometry written for this site (no external model files). Each bird is a single mesh
// with two morph targets (wings up, wings down) so flapping costs one draw call per bird.
import * as THREE from "three";

export type BirdStyle = "flamingo" | "stork" | "parrot";

interface Palette {
  body: string;
  wing: string;
  wingTip: string;
  beak: string;
  legs: string;
}

interface Shape {
  neck: number; // x of the head
  beak: number; // x of the beak tip
  tail: number; // x of the tail tip
  span: number; // half wingspan
  legs: boolean;
}

// Soft tones chosen to sit on the dark slate background without matching the text colours.
const PALETTES: Record<BirdStyle, Palette> = {
  flamingo: { body: "#f3a9bd", wing: "#f8c4d1", wingTip: "#3b3550", beak: "#2b2738", legs: "#e98aa5" },
  stork: { body: "#efe4d2", wing: "#e9dcc6", wingTip: "#2d3346", beak: "#f2995f", legs: "#f2995f" },
  parrot: { body: "#5ccfa8", wing: "#58b9e0", wingTip: "#7f8cf0", beak: "#f6c35a", legs: "#5ccfa8" },
};

const SHAPES: Record<BirdStyle, Shape> = {
  flamingo: { neck: 0.8, beak: 0.94, tail: -0.6, span: 0.78, legs: true },
  stork: { neck: 0.66, beak: 0.98, tail: -0.62, span: 0.86, legs: true },
  parrot: { neck: 0.52, beak: 0.62, tail: -0.88, span: 0.66, legs: false },
};

type V3 = [number, number, number];
/** A vertex in its rest, wings-up and wings-down poses. */
interface PV {
  b: V3;
  u: V3;
  d: V3;
}
const p = (b: V3, u: V3 = b, d: V3 = b): PV => ({ b, u, d });
const mirror = (v: PV): PV => ({
  b: [v.b[0], v.b[1], -v.b[2]],
  u: [v.u[0], v.u[1], -v.u[2]],
  d: [v.d[0], v.d[1], -v.d[2]],
});

export interface Bird {
  /** Outer group: position it in screen pixels and set rotation.z to the heading. */
  group: THREE.Group;
  material: THREE.MeshStandardMaterial;
  /** up and down are 0..1 weights of the two wing poses. */
  setFlap: (up: number, down: number) => void;
  dispose: () => void;
}

export function createBird(style: BirdStyle): Bird {
  const pal = PALETTES[style];
  const s = SHAPES[style];
  const base: number[] = [];
  const up: number[] = [];
  const down: number[] = [];
  const colors: number[] = [];
  const tmp = new THREE.Color();

  const tri = (a: PV, b: PV, c: PV, color: string) => {
    tmp.set(color).convertSRGBToLinear();
    for (const v of [a, b, c]) {
      base.push(...v.b);
      up.push(...v.u);
      down.push(...v.d);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  };

  // Body: a stretched diamond.
  const nose = p([0.42, 0.02, 0]);
  const tail = p([-0.42, 0.03, 0]);
  const top = p([0.02, 0.11, 0]);
  const bottom = p([0.02, -0.08, 0]);
  const left = p([0.02, 0.01, 0.09]);
  const right = p([0.02, 0.01, -0.09]);
  tri(nose, top, left, pal.body);
  tri(nose, left, bottom, pal.body);
  tri(nose, bottom, right, pal.body);
  tri(nose, right, top, pal.body);
  tri(tail, left, top, pal.body);
  tri(tail, bottom, left, pal.body);
  tri(tail, right, bottom, pal.body);
  tri(tail, top, right, pal.body);

  // Tail fan.
  tri(tail, p([s.tail, 0.04, 0.1]), p([s.tail, 0.04, -0.1]), pal.wing);

  // Neck and head: a thin ribbon out to a small pyramid head with a beak.
  const head = s.neck;
  const neckL = p([0.34, 0.06, 0.03]);
  const neckR = p([0.34, 0.06, -0.03]);
  const headL = p([head - 0.03, 0.09, 0.035]);
  const headR = p([head - 0.03, 0.09, -0.035]);
  const headLow = p([head - 0.05, 0.03, 0]);
  const beak = p([s.beak, style === "parrot" ? -0.02 : 0.01, 0]);
  tri(neckL, neckR, headL, pal.body);
  tri(neckR, headR, headL, pal.body);
  tri(headL, headR, headLow, pal.body);
  tri(headL, headR, beak, pal.beak);
  tri(headL, headLow, beak, pal.beak);
  tri(headR, headLow, beak, pal.beak);

  // Trailing legs for the wading birds.
  if (s.legs) {
    for (const z of [0.03, -0.03]) {
      tri(p([-0.3, -0.03, z + 0.015]), p([-0.3, -0.03, z - 0.015]), p([-1.0, -0.04, z]), pal.legs);
    }
  }

  // Wings: inner quad plus an outer tip triangle, with up/down poses for flapping.
  const span = s.span;
  const rf = p([0.16, 0.03, 0.05]);
  const rb = p([-0.14, 0.03, 0.05]);
  const mf = p([0.1, 0.03, 0.38], [0.08, 0.28, 0.32], [0.08, -0.2, 0.34]);
  const mb = p([-0.16, 0.03, 0.36], [-0.16, 0.26, 0.3], [-0.16, -0.19, 0.33]);
  const tip = p([-0.12, 0.02, span], [-0.15, 0.62, span * 0.62], [-0.12, -0.45, span * 0.72]);
  for (const m of [false, true]) {
    const f = (v: PV) => (m ? mirror(v) : v);
    tri(f(rf), f(rb), f(mb), pal.wing);
    tri(f(rf), f(mb), f(mf), pal.wing);
    tri(f(mf), f(mb), f(tip), pal.wingTip);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(base, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.morphAttributes.position = [
    new THREE.Float32BufferAttribute(up, 3),
    new THREE.Float32BufferAttribute(down, 3),
  ];
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0,
    transparent: true,
    opacity: 0,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.morphTargetInfluences = [0, 0];
  // Roll the bird so its back nearly faces the viewer: the full wingspan shows and flaps read as
  // the wings lengthening and shortening, like birds seen against the sky.
  mesh.rotation.x = 1.35;
  const group = new THREE.Group();
  group.add(mesh);

  return {
    group,
    material,
    setFlap(u, d) {
      mesh.morphTargetInfluences![0] = u;
      mesh.morphTargetInfluences![1] = d;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
