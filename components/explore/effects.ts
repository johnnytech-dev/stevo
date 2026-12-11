/**
 * Visual polish for the island, kept apart from the core scene: grass, extra props, track edges,
 * tyre trails, speed lines, horizon silhouettes, pollen, pad effects and colour grading.
 * Everything is generated in code (no asset files) and scales with the Quality setting.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Quality } from "./scene";

type Height = (x: number, z: number) => number;

/** Small deterministic PRNG so the extras look the same on every visit. */
export function prng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cheap smooth 2D noise (sum of sines), about -1..1, for ground patches. */
export function patchNoise(x: number, z: number): number {
  return (
    0.55 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2.1) * Math.cos(z * 0.12 - x * 0.05) +
    0.3 * Math.sin(x * 0.27 + z * 0.21 + 1.7) +
    0.15 * Math.cos(x * 0.53 - z * 0.47 + 0.4)
  );
}

export interface Effect {
  setQuality(quality: Quality): void;
}

/** Where small things may be placed: off the road, pads, plinth, spawn and beach. */
export interface PlacementRules {
  worldRadius: number;
  roadIn: number;
  roadOut: number;
  pads: Array<{ x: number; z: number }>;
  padRadius: number;
  /** Extra no-go circles (trees, signs, crates). */
  blocked: Array<{ x: number; z: number; r: number }>;
}

function canPlace(x: number, z: number, rules: PlacementRules, margin: number): boolean {
  const r = Math.hypot(x, z);
  if (r < 5 || r > rules.worldRadius - 4) return false;
  if (r > rules.roadIn - 0.8 - margin && r < rules.roadOut + 0.8 + margin) return false;
  if (rules.pads.some((p) => Math.hypot(x - p.x, z - p.z) < rules.padRadius + 0.8 + margin)) return false;
  return !rules.blocked.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + margin);
}

/* ------------------------------------------------------------------ */
/* Grass tufts and extra props (instanced)                             */
/* ------------------------------------------------------------------ */

export function createGrass(scene: THREE.Scene, height: Height, rules: PlacementRules, reducedMotion: boolean) {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.ConeGeometry(0.07, 0.55, 3, 1, true);
    blade.translate(0, 0.27, 0);
    blade.rotateZ((i - 1) * 0.32);
    blade.rotateY((i / 3) * Math.PI * 2);
    blades.push(blade);
  }
  const tuft = mergeGeometries(blades);
  blades.forEach((b) => b.dispose());
  // Point every normal up so blades are lit like the ground instead of turning into dark spikes.
  const normals = tuft.attributes.normal;
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 1, 0);

  const uniforms = { uTime: { value: 0 }, uSway: { value: reducedMotion ? 0 : 1 } };
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uSway = uniforms.uSway;
    shader.vertexShader = `uniform float uTime;\nuniform float uSway;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         float phase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29;
         transformed.x += sin(uTime * 1.6 + phase) * 0.06 * position.y * uSway;
       #endif`,
    );
  };

  const MAX = 2400;
  const mesh = new THREE.InstancedMesh(tuft, material, MAX);
  const rand = prng(404);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  const greens = [0x4f8f45, 0x6aa84f, 0x3f7a3d, 0x88bb5a];
  let n = 0;
  for (let attempt = 0; attempt < MAX * 4 && n < MAX; attempt++) {
    // Clumps: grass grows in loose patches, so pick a patch centre then scatter around it.
    const x = (rand() * 2 - 1) * rules.worldRadius;
    const z = (rand() * 2 - 1) * rules.worldRadius;
    if (!canPlace(x, z, rules, 0.2)) continue;
    p.set(x, height(x, z) - 0.02, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * Math.PI * 2);
    const k = 0.7 + rand() * 0.8;
    s.set(k, k * (0.8 + rand() * 0.6), k);
    m.compose(p, q, s);
    mesh.setMatrixAt(n, m);
    c.setHex(greens[Math.floor(rand() * greens.length)]).offsetHSL(0, 0, (rand() - 0.5) * 0.06);
    mesh.setColorAt(n, c);
    n++;
  }
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  return {
    setQuality(quality: Quality) {
      mesh.visible = quality !== "low";
      mesh.count = quality === "high" ? n : Math.floor(n * 0.45);
    },
    update(elapsed: number) {
      uniforms.uTime.value = elapsed;
    },
  };
}

/** Extra bushes, rocks and flowers to fill the island, all instanced (3 draw calls). */
export function createProps(scene: THREE.Scene, height: Height, rules: PlacementRules): Effect {
  const rand = prng(77);
  const bushGeo = new THREE.IcosahedronGeometry(1.2, 0);
  const rockGeo = new THREE.DodecahedronGeometry(0.8, 0);
  const flowerGeo = new THREE.IcosahedronGeometry(0.13, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, flatShading: true, emissive: 0x222222 });

  const bushes = new THREE.InstancedMesh(bushGeo, mat, 70);
  const rocks = new THREE.InstancedMesh(rockGeo, mat, 50);
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, 320);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const c = new THREE.Color();

  const scatter = (mesh: THREE.InstancedMesh, place: (x: number, z: number, i: number) => void, margin: number) => {
    let i = 0;
    for (let attempt = 0; attempt < mesh.count * 30 && i < mesh.count; attempt++) {
      const x = (rand() * 2 - 1) * rules.worldRadius;
      const z = (rand() * 2 - 1) * rules.worldRadius;
      if (!canPlace(x, z, rules, margin)) continue;
      place(x, z, i++);
    }
    mesh.count = i;
  };

  scatter(
    bushes,
    (x, z, i) => {
      const k = 0.32 + rand() * 0.22;
      p.set(x, height(x, z) + 0.15 * k, z);
      q.setFromEuler(e.set(0, rand() * Math.PI * 2, 0));
      s.set(k * 1.1, k * 0.75, k);
      bushes.setMatrixAt(i, m.compose(p, q, s));
      bushes.setColorAt(i, c.setHex([0x3f8a4a, 0x55a04f, 0x2f6e3e][i % 3]).offsetHSL(0, 0, (rand() - 0.5) * 0.08));
    },
    1.2,
  );
  scatter(
    rocks,
    (x, z, i) => {
      const k = 0.25 + rand() * 0.35;
      p.set(x, height(x, z) + 0.05, z);
      q.setFromEuler(e.set(rand() * 3, rand() * 3, rand() * 3));
      s.set(k * 1.2, k * 0.7, k);
      rocks.setMatrixAt(i, m.compose(p, q, s));
      rocks.setColorAt(i, c.setHex(0x8b8fa3).offsetHSL(0, 0, (rand() - 0.5) * 0.12));
    },
    0.8,
  );
  // Flowers grow in small clusters.
  const blooms = [0xf9a8d4, 0xfde68a, 0xf8fafc, 0xc4b5fd];
  let f = 0;
  for (let attempt = 0; attempt < 800 && f < flowers.count; attempt++) {
    const cx = (rand() * 2 - 1) * rules.worldRadius;
    const cz = (rand() * 2 - 1) * rules.worldRadius;
    if (!canPlace(cx, cz, rules, 1)) continue;
    const color = blooms[Math.floor(rand() * blooms.length)];
    const count = 4 + Math.floor(rand() * 6);
    for (let k = 0; k < count && f < flowers.count; k++) {
      const x = cx + (rand() - 0.5) * 1.6;
      const z = cz + (rand() - 0.5) * 1.6;
      p.set(x, height(x, z) + 0.18 + rand() * 0.1, z);
      q.identity();
      s.setScalar(0.8 + rand() * 0.5);
      flowers.setMatrixAt(f, m.compose(p, q, s));
      flowers.setColorAt(f, c.setHex(color));
      f++;
    }
  }
  flowers.count = f;

  bushes.castShadow = true;
  rocks.castShadow = true;
  for (const mesh of [bushes, rocks, flowers]) {
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const counts = { bushes: bushes.count, rocks: rocks.count, flowers: flowers.count };

  return {
    setQuality(quality) {
      const full = quality === "high";
      for (const mesh of [bushes, rocks, flowers]) mesh.visible = quality !== "low";
      bushes.count = full ? counts.bushes : Math.floor(counts.bushes * 0.5);
      rocks.count = full ? counts.rocks : Math.floor(counts.rocks * 0.5);
      flowers.count = full ? counts.flowers : Math.floor(counts.flowers * 0.5);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Track edges: a soft dark band where the road meets the grass        */
/* ------------------------------------------------------------------ */

export function createTrackEdges(scene: THREE.Scene, height: Height, roadIn: number, roadOut: number) {
  const make = (inner: number, outer: number, edge: number) => {
    const geo = new THREE.RingGeometry(inner, outer, 160, 4);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const alpha = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      // Follow the ground so the band never hides under the grass.
      pos.setY(i, Math.max(height(x, z), 0) + 0.035);
      alpha[i] = Math.pow(1 - Math.min(1, Math.abs(r - edge) / (outer - inner)), 2);
    }
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
    geo.computeVertexNormals();
    return geo;
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: { uColor: { value: new THREE.Color(0x0e1626) }, uStrength: { value: 0.7 } },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uStrength;
      varying float vAlpha;
      void main() { gl_FragColor = vec4(uColor, vAlpha * uStrength); }
    `,
  });
  const inner = new THREE.Mesh(make(roadIn - 1.8, roadIn + 0.1, roadIn), material);
  const outer = new THREE.Mesh(make(roadOut - 0.1, roadOut + 1.8, roadOut), material);
  inner.renderOrder = outer.renderOrder = 1;
  scene.add(inner, outer);
}

/* ------------------------------------------------------------------ */
/* Tyre trails                                                         */
/* ------------------------------------------------------------------ */

export function createTyreTrails(scene: THREE.Scene) {
  const MAX = 260;
  const LIFE = 6;
  const geo = new THREE.PlaneGeometry(0.34, 0.55);
  geo.rotateX(-Math.PI / 2);
  const birth = new Float32Array(MAX).fill(-100);
  const birthAttr = new THREE.InstancedBufferAttribute(birth, 1);
  birthAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aBirth", birthAttr);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    uniforms: { uTime: { value: 0 }, uLife: { value: LIFE } },
    vertexShader: /* glsl */ `
      attribute float aBirth;
      uniform float uTime;
      uniform float uLife;
      varying float vAlpha;
      void main() {
        float age = (uTime - aBirth) / uLife;
        vAlpha = age < 0.0 || age > 1.0 ? 0.0 : (1.0 - age) * 0.28;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        gl_FragColor = vec4(0.08, 0.07, 0.06, vAlpha);
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(geo, material, MAX);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX; i++) mesh.setMatrixAt(i, zero);
  scene.add(mesh);

  let cursor = 0;
  let max = MAX;
  const last: Array<{ x: number; z: number } | null> = [null, null];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1);

  return {
    /** Stamps marks under the rear wheels as they roll. */
    update(time: number, wheels: Array<{ x: number; y: number; z: number; contact: boolean }>, heading: number, speed: number) {
      material.uniforms.uTime.value = time;
      if (!mesh.visible) return;
      wheels.forEach((w, k) => {
        if (!w.contact || Math.abs(speed) < 3) {
          last[k] = null;
          return;
        }
        const prev = last[k];
        if (prev && Math.hypot(w.x - prev.x, w.z - prev.z) < 0.5) return;
        last[k] = { x: w.x, z: w.z };
        p.set(w.x, w.y + 0.03, w.z);
        q.setFromAxisAngle(up, heading);
        mesh.setMatrixAt(cursor, m.compose(p, q, s));
        birth[cursor] = time;
        cursor = (cursor + 1) % max;
        mesh.instanceMatrix.needsUpdate = true;
        birthAttr.needsUpdate = true;
      });
    },
    setQuality(quality: Quality) {
      mesh.visible = quality !== "low";
      max = quality === "high" ? MAX : MAX / 2;
      cursor %= max;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Speed lines while boosting (camera-attached)                        */
/* ------------------------------------------------------------------ */

export function createSpeedLines(camera: THREE.Camera) {
  const COUNT = 70;
  const pos = new Float32Array(COUNT * 6);
  const seeds: Array<{ a: number; r: number; z: number; len: number }> = [];
  const rand = prng(9);
  for (let i = 0; i < COUNT; i++) seeds.push({ a: rand() * Math.PI * 2, r: 1.6 + rand() * 2.6, z: -2 - rand() * 26, len: 1.5 + rand() * 3 });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const material = new THREE.LineBasicMaterial({
    color: 0xe0f7ff,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(geo, material);
  lines.frustumCulled = false;
  lines.renderOrder = 20;
  lines.visible = false;
  camera.add(lines);
  let enabled = true;
  let amount = 0;

  return {
    update(dt: number, boosting: boolean, speed: number) {
      amount = THREE.MathUtils.lerp(amount, boosting && enabled ? 1 : 0, Math.min(1, dt * 5));
      lines.visible = amount > 0.02;
      if (!lines.visible) return;
      material.opacity = amount * 0.38;
      const v = 20 + speed * 2.2;
      seeds.forEach((sd, i) => {
        sd.z += v * dt;
        if (sd.z > -1.5) sd.z = -26 - Math.random() * 4;
        const x = Math.cos(sd.a) * sd.r;
        const y = Math.sin(sd.a) * sd.r * 0.62;
        pos.set([x, y, sd.z, x, y, sd.z - sd.len], i * 6);
      });
      geo.attributes.position.needsUpdate = true;
    },
    setQuality(quality: Quality, reducedMotion: boolean) {
      enabled = quality !== "low" && !reducedMotion;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Atmosphere: horizon silhouettes and drifting pollen                 */
/* ------------------------------------------------------------------ */

/** Distant low-poly mountains and islets on the horizon, merged into one mesh (1 draw call). */
export function createSilhouettes(scene: THREE.Scene) {
  const rand = prng(31);
  const parts: THREE.BufferGeometry[] = [];
  const far = new THREE.Color(0x3a2a68);
  const near = new THREE.Color(0x24183f);
  const tmp = new THREE.Color();
  const addPart = (geo: THREE.BufferGeometry, color: THREE.Color) => {
    const g = geo.toNonIndexed();
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < g.attributes.position.count; i++) colors.set([color.r, color.g, color.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.deleteAttribute("uv");
    g.deleteAttribute("normal");
    parts.push(g);
    geo.dispose();
  };
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const dist = 230 + rand() * 110;
    const h = 18 + rand() * 38;
    const w = 26 + rand() * 40;
    const mountain = new THREE.ConeGeometry(w, h, 5 + Math.floor(rand() * 3), 1);
    mountain.rotateY(rand() * Math.PI);
    mountain.translate(Math.sin(a) * dist, h / 2 - 6, Math.cos(a) * dist);
    addPart(mountain, tmp.copy(near).lerp(far, (dist - 230) / 110));
    // A smaller peak beside some of them.
    if (rand() < 0.6) {
      const h2 = h * (0.45 + rand() * 0.3);
      const side = new THREE.ConeGeometry(w * 0.6, h2, 5, 1);
      side.translate(Math.sin(a + 0.07) * (dist + 10), h2 / 2 - 6, Math.cos(a + 0.07) * (dist + 10));
      addPart(side, tmp.copy(near).lerp(far, 0.8));
    }
  }
  const geo = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  scene.add(mesh);
  return mesh;
}

const POLLEN_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

/** Slow pollen motes drifting up and around the island, in addition to the fireflies. */
export function createPollen(scene: THREE.Scene, height: Height, worldRadius: number, reducedMotion: boolean, pixelRatio: number) {
  const COUNT = 160;
  const rand = prng(55);
  const pos = new Float32Array(COUNT * 3);
  const phase = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const r = Math.sqrt(rand()) * (worldRadius - 4);
    const a = rand() * Math.PI * 2;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    pos.set([x, Math.max(0, height(x, z)) + 0.3, z], i * 3);
    phase[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(0xfff3c4) },
      uTime: { value: 0 },
      uMotion: { value: reducedMotion ? 0 : 1 },
      uScale: { value: pixelRatio * 300 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uMotion;
      uniform float uScale;
      varying float vAlpha;
      void main() {
        float t = fract(aPhase + uTime * 0.025 * uMotion);
        vec3 p = position;
        p.y += t * 7.0 + (1.0 - uMotion) * aPhase * 4.0;
        p.x += sin(uTime * 0.3 + aPhase * 20.0) * 1.2 * uMotion;
        p.z += cos(uTime * 0.25 + aPhase * 14.0) * 1.2 * uMotion;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 0.22 * uScale / -mv.z;
        vAlpha = sin(t * 3.14159) * 0.45;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: POLLEN_FRAGMENT,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  scene.add(points);
  return {
    update(elapsed: number) {
      material.uniforms.uTime.value = elapsed;
    },
    setQuality(quality: Quality, pr: number) {
      points.visible = quality !== "low";
      geo.setDrawRange(0, quality === "high" ? COUNT : COUNT / 2);
      material.uniforms.uScale.value = pr * 300;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Pads: pulse, rising particle ring and a "park here" marker          */
/* ------------------------------------------------------------------ */

interface PadInput {
  x: number;
  z: number;
  color: number;
  ringMaterial: THREE.MeshStandardMaterial;
  ring: THREE.Mesh;
}

export function createPadEffects(scene: THREE.Scene, pads: PadInput[], padRadius: number, reducedMotion: boolean, pixelRatio: number) {
  const PER = 40;
  const count = pads.length * PER;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 2);
  const padIndex = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const rand = prng(12);
  const c = new THREE.Color();
  pads.forEach((pad, k) => {
    c.setHex(pad.color);
    for (let i = 0; i < PER; i++) {
      const n = k * PER + i;
      pos.set([pad.x, 0, pad.z], n * 3);
      seed.set([(i / PER) * Math.PI * 2 + rand() * 0.2, rand()], n * 2);
      padIndex[n] = k;
      colors.set([c.r, c.g, c.b], n * 3);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 2));
  geo.setAttribute("aPad", new THREE.BufferAttribute(padIndex, 1));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  const near = new Float32Array(pads.length);
  const particles = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uNear: { value: near },
      uRadius: { value: padRadius - 0.15 },
      uScale: { value: pixelRatio * 300 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aSeed;
      attribute float aPad;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uNear[${pads.length}];
      uniform float uRadius;
      uniform float uScale;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        float nearness = 0.0;
        for (int i = 0; i < ${pads.length}; i++) if (float(i) == aPad) nearness = uNear[i];
        float t = fract(aSeed.y + uTime * 0.35);
        float a = aSeed.x + uTime * 0.25;
        vec3 p = position + vec3(cos(a) * uRadius, 0.15 + t * 2.6, sin(a) * uRadius);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 0.32 * uScale / -mv.z;
        vAlpha = nearness * (1.0 - t) * 0.9;
        vColor = aColor;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
  });
  const points = new THREE.Points(geo, particles);
  points.frustumCulled = false;
  scene.add(points);

  // "Park here": a bouncing down-arrow above the pad and a slowly turning dashed circle inside the ring.
  const arrowGeo = new THREE.ConeGeometry(0.55, 1.0, 4);
  arrowGeo.rotateX(Math.PI); // point down
  const dashGeo = new THREE.RingGeometry(padRadius - 1.1, padRadius - 0.8, 64, 1);
  dashGeo.rotateX(-Math.PI / 2);
  const markers = pads.map((pad) => {
    const arrowMat = new THREE.MeshBasicMaterial({ color: pad.color, transparent: true, opacity: 0 });
    const arrow = new THREE.Mesh(arrowGeo, arrowMat);
    arrow.position.set(pad.x, 3, pad.z);
    arrow.visible = false;
    const dashMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      uniforms: { uColor: { value: new THREE.Color(pad.color) }, uOpacity: { value: 0 }, uSpin: { value: 0 }, uSolid: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vPos;
        void main() { vPos = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uSpin;
        uniform float uSolid;
        varying vec2 vPos;
        void main() {
          float a = atan(vPos.y, vPos.x) + uSpin;
          float dash = step(0.5, fract(a * 24.0 / 6.28318));
          float alpha = mix(dash, 1.0, uSolid) * uOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.position.set(pad.x, 0.09, pad.z);
    dash.visible = false;
    scene.add(arrow, dash);
    return { arrow, arrowMat, dash, dashMat };
  });

  let particlesOn = true;

  return {
    /** nearness: 0 far … 1 at the pad edge; onPad: the rover is parked on it. */
    update(elapsed: number, dt: number, state: Array<{ nearness: number; onPad: boolean }>) {
      particles.uniforms.uTime.value = reducedMotion ? 0.6 : elapsed;
      state.forEach(({ nearness, onPad }, k) => {
        near[k] = particlesOn ? Math.max(nearness, onPad ? 1 : 0) : 0;
        const pad = pads[k];
        const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(elapsed * 5 + k);
        // Approaching: a strong pulse. Parked: a calmer glow so the pad doesn't wash out under bloom.
        pad.ringMaterial.emissiveIntensity = 2.4 + (onPad ? 0.3 + pulse * 0.5 : nearness * (1 + pulse * 2));
        const grow = reducedMotion ? 0 : Math.max(nearness, onPad ? 1 : 0) * pulse * 0.035;
        pad.ring.scale.set(1 + grow, 1 + grow, 1);

        const mk = markers[k];
        const showArrow = nearness > 0.01 && !onPad;
        mk.arrow.visible = showArrow;
        if (showArrow) {
          mk.arrowMat.opacity = Math.min(1, nearness * 1.5);
          mk.arrow.position.y = 3 + (reducedMotion ? 0 : Math.abs(Math.sin(elapsed * 3.2)) * 0.6);
          if (!reducedMotion) mk.arrow.rotation.y += dt * 1.5;
        }
        const ringOpacity = onPad ? 0.45 : nearness * 0.7;
        mk.dash.visible = ringOpacity > 0.01;
        mk.dashMat.uniforms.uOpacity.value = ringOpacity;
        mk.dashMat.uniforms.uSolid.value = THREE.MathUtils.lerp(mk.dashMat.uniforms.uSolid.value, onPad ? 1 : 0, Math.min(1, dt * 6));
        if (!reducedMotion) mk.dashMat.uniforms.uSpin.value += dt * 0.8;
      });
    },
    setQuality(quality: Quality, pr: number) {
      particlesOn = quality !== "low";
      points.visible = particlesOn;
      particles.uniforms.uScale.value = pr * 300;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Colour grading and vignette (post-processing pass)                  */
/* ------------------------------------------------------------------ */

export const GradeShader = {
  name: "GradeShader",
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignette: { value: 0.32 },
    uSaturation: { value: 1.1 },
    uContrast: { value: 1.06 },
    uShadowTint: { value: new THREE.Vector3(0.0, 0.012, 0.035) },
    uHighlightTint: { value: new THREE.Vector3(0.02, 0.01, -0.01) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uSaturation;
    uniform float uContrast;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;
      // Cool shadows, warm highlights.
      col += uShadowTint * (1.0 - smoothstep(0.0, 0.5, luma)) + uHighlightTint * smoothstep(0.5, 1.0, luma);
      vec2 d = vUv - 0.5;
      col *= 1.0 - uVignette * smoothstep(0.35, 0.85, length(d * vec2(1.1, 1.0)));
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};
