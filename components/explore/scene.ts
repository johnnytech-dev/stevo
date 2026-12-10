import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { profile } from "@/data/profile";

export type ZoneId = "about" | "projects" | "experience" | "stack" | "contact";
export type Control = "forward" | "back" | "left" | "right";

export interface Zone {
  id: ZoneId;
  label: string;
  color: number;
  x: number;
  z: number;
}

export interface WorldHandle {
  setControl(control: Control, active: boolean): void;
  /** Moves the rover onto a stop (used by the quick-jump buttons and deep links). */
  driveTo(id: ZoneId): void;
  dispose(): void;
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

const WORLD_RADIUS = 56;
const ZONE_RADIUS = 33;
const PAD_RADIUS = 4.2;
const PAD_HEIGHT = 0.15;
const ROAD_IN = 19.5;
const ROAD_OUT = 25;
const ROAD_MID = (ROAD_IN + ROAD_OUT) / 2;
const SPAWN = { x: 0, z: 11 };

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

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Ground height: rolling hills, flattened under the road, stops, centre and spawn; slopes into the sea. */
function terrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let flat = smoothstep(8, 13, r);
  flat *= 1 - smoothstep(ROAD_IN - 4, ROAD_IN, r) * (1 - smoothstep(ROAD_OUT, ROAD_OUT + 4, r));
  for (const zone of ZONES) flat *= smoothstep(PAD_RADIUS + 1.5, PAD_RADIUS + 7, Math.hypot(x - zone.x, z - zone.z));
  flat *= smoothstep(3, 8, Math.hypot(x - SPAWN.x, z - SPAWN.z));

  const hills =
    Math.sin(x * 0.16 + 1.3) * Math.cos(z * 0.14 - 0.7) + 0.6 * Math.sin((x - z) * 0.09) + 0.35 * Math.cos(x * 0.31 + z * 0.27);
  const land = Math.max(0, (hills * 0.5 + 0.6) * 1.9) * flat;
  const shore = smoothstep(WORLD_RADIUS - 3, WORLD_RADIUS + 7, r);
  return land * (1 - shore) - 2.6 * shore;
}

/** Small deterministic PRNG so the scenery is the same on every visit. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The page's real font stack (next/font registers Inter under a generated family name). */
function pageFont(): string {
  return getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
}

/** Canvas texture that redraws once web fonts have loaded. */
function canvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, font: string) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const paint = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    draw(ctx, pageFont());
    texture.needsUpdate = true;
  };
  paint();
  void document.fonts?.ready.then(paint);
  return texture;
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, start: number, maxWidth: number, font: string) {
  let size = start;
  ctx.font = `${weight} ${size}px ${font}`;
  while (ctx.measureText(text).width > maxWidth && size > 16) {
    size -= 4;
    ctx.font = `${weight} ${size}px ${font}`;
  }
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

/** Soft round sprite used by the particle shaders. */
const POINT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

/* ------------------------------------------------------------------ */
/* Rover                                                               */
/* ------------------------------------------------------------------ */

interface Rover {
  group: THREE.Group;
  body: THREE.Group;
  wheels: THREE.Mesh[];
  frontPivots: THREE.Group[];
}

function buildRover(): Rover {
  const group = new THREE.Group();
  group.rotation.order = "YXZ";
  const body = new THREE.Group();
  group.add(body);

  const paint = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.32, metalness: 0.25 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b3a4a, roughness: 0.08, metalness: 0.7 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff7d6, emissive: 0xfff1b8, emissiveIntensity: 4 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xff3b5c, emissive: 0xff2d55, emissiveIntensity: 3 });

  const chassis = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.62, 3.0, 4, 0.2), paint);
  chassis.position.y = 0.88;
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.52, 0.66, 1.55, 4, 0.22), glass);
  cabin.position.set(0, 1.5, -0.25);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.62, 0.14, 1.6, 2, 0.06), paint);
  roof.position.set(0, 1.86, -0.25);
  const rack = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.1, 1.0, 2, 0.04), trim);
  rack.position.set(0, 1.98, -0.25);
  const frontBumper = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.28, 0.28, 2, 0.1), trim);
  frontBumper.position.set(0, 0.62, 1.5);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = -1.5;
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9), trim);
  antenna.position.set(0.6, 2.25, -0.85);
  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), tail);
  antennaTip.position.set(0.6, 2.72, -0.85);
  body.add(chassis, cabin, roof, rack, frontBumper, rearBumper, antenna, antennaTip);

  for (const side of [-0.58, 0.58]) {
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.2, 0.08, 2, 0.03), lamp);
    head.position.set(side, 0.95, 1.5);
    const back = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.16, 0.08, 2, 0.03), tail);
    back.position.set(side, 0.95, -1.5);
    body.add(head, back);
  }

  // Headlight beam that lights the ground ahead.
  const beam = new THREE.SpotLight(0xfff1d0, 90, 32, 0.55, 0.65, 1.6);
  beam.position.set(0, 1.0, 1.4);
  beam.target.position.set(0, 0, 9);
  body.add(beam, beam.target);

  body.traverse((obj) => {
    if (obj instanceof THREE.Mesh) obj.castShadow = true;
  });

  const tyre = new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.95 });
  const hub = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.8 });
  const tyreGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.4, 22);
  tyreGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.42, 6);
  hubGeo.rotateZ(Math.PI / 2);

  const wheels: THREE.Mesh[] = [];
  const frontPivots: THREE.Group[] = [];
  for (const [x, z] of [
    [-1.0, 1.0],
    [1.0, 1.0],
    [-1.0, -1.0],
    [1.0, -1.0],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.46, z);
    const wheel = new THREE.Mesh(tyreGeo, tyre);
    wheel.add(new THREE.Mesh(hubGeo, hub));
    wheel.castShadow = true;
    pivot.add(wheel);
    group.add(pivot);
    wheels.push(wheel);
    if (z > 0) frontPivots.push(pivot);
  }
  return { group, body, wheels, frontPivots };
}

/* ------------------------------------------------------------------ */
/* World                                                               */
/* ------------------------------------------------------------------ */

export function createWorld(
  canvas: HTMLCanvasElement,
  onZoneChange: (id: ZoneId | null) => void,
  options: { reducedMotion: boolean },
): WorldHandle {
  const lowPower = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x4a3270, 75, 190);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 700);
  const baseOffset = new THREE.Vector3(0, 13, 14.5);
  const cameraOffset = baseOffset.clone();

  /* Sky: dusk gradient dome with a warm glow around the sun. */
  // Sunset glow sits on the far horizon; the key light comes from the front-left so visible faces are lit.
  const sunDir = new THREE.Vector3(-0.45, 0.16, -0.88).normalize();
  const lightDir = new THREE.Vector3(-0.55, 0.62, 0.56).normalize();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x0d0b2b) },
        uMid: { value: new THREE.Color(0x4c2a85) },
        uHorizon: { value: new THREE.Color(0xff8a5b) },
        uSunDir: { value: sunDir },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.28, h));
          col = mix(col, uTop, smoothstep(0.28, 0.85, h));
          float sun = max(dot(normalize(vDir), uSunDir), 0.0);
          col += vec3(1.0, 0.62, 0.35) * pow(sun, 24.0) * 0.9 + vec3(1.0, 0.85, 0.6) * pow(sun, 600.0) * 2.0;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  scene.add(sky);

  /* Lighting: warm low sun with long soft shadows, cool sky fill. */
  scene.add(new THREE.HemisphereLight(0xc4b8ff, 0x4a3b2a, 1.45));
  const sun = new THREE.DirectionalLight(0xffcf9e, 3.0);
  const sunOffset = lightDir.clone().multiplyScalar(60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
  sun.shadow.camera.left = -32;
  sun.shadow.camera.right = 32;
  sun.shadow.camera.top = 32;
  sun.shadow.camera.bottom = -32;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 140;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  /* Terrain: faceted low-poly ground with grass, beach and wet sand colours. */
  const groundSize = (WORLD_RADIUS + 16) * 2;
  const groundGeo = new THREE.PlaneGeometry(groundSize, groundSize, 150, 150);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grassLow = new THREE.Color(0x3c6e3f);
  const grassHigh = new THREE.Color(0x76a957);
  const sand = new THREE.Color(0xe2c08a);
  const wetSand = new THREE.Color(0x9c7f55);
  const tmp = new THREE.Color();
  const groundRand = mulberry32(7);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    const r = Math.hypot(x, z);
    tmp.copy(grassLow).lerp(grassHigh, THREE.MathUtils.clamp(h / 2.6, 0, 1) * 0.8 + groundRand() * 0.2);
    tmp.lerp(sand, smoothstep(WORLD_RADIUS - 5, WORLD_RADIUS - 1, r));
    tmp.lerp(wetSand, smoothstep(WORLD_RADIUS + 1, WORLD_RADIUS + 4, r));
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  groundGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }),
  );
  ground.receiveShadow = true;
  scene.add(ground);

  /* Sea: faceted waves animated in the vertex shader. */
  const waterUniforms = { uTime: { value: 0 }, uAmp: { value: options.reducedMotion ? 0 : 1 } };
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1b7f99,
    roughness: 0.12,
    metalness: 0.15,
    flatShading: true,
    transparent: true,
    opacity: 0.93,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.uniforms.uAmp = waterUniforms.uAmp;
    shader.vertexShader = `uniform float uTime;\nuniform float uAmp;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       transformed.z += uAmp * (sin(position.x * 0.16 + uTime * 1.1) * 0.22 + cos(position.y * 0.19 + uTime * 0.8) * 0.18);`,
    );
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(420, 420, 140, 140), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.55;
  water.receiveShadow = true;
  scene.add(water);

  /* Ring road with striped curbs and glowing centre dashes. */
  const road = new THREE.Mesh(
    new THREE.RingGeometry(ROAD_IN, ROAD_OUT, 128),
    new THREE.MeshStandardMaterial({ color: 0x2a2e3a, roughness: 0.92 }),
  );
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.03;
  road.receiveShadow = true;
  scene.add(road);

  const CURB_SEGMENTS = 72;
  const curbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.16, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), CURB_SEGMENTS * 2);
  const dashes = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.22, 0.04, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xfff4c2, emissive: 0xffe28a, emissiveIntensity: 1.6 }),
    48,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const red = new THREE.Color(0xe11d48);
  const white = new THREE.Color(0xf1f5f9);
  for (let i = 0; i < CURB_SEGMENTS; i++) {
    const a = (i / CURB_SEGMENTS) * Math.PI * 2;
    // The boxes run along z; a quarter turn past the angle makes them follow the ring.
    q.setFromAxisAngle(up, a + Math.PI / 2);
    [ROAD_IN, ROAD_OUT].forEach((radius, k) => {
      p.set(Math.sin(a) * radius, 0.08, Math.cos(a) * radius);
      s.set(1, 1, ((Math.PI * 2 * radius) / CURB_SEGMENTS) * 0.98);
      m.compose(p, q, s);
      curbs.setMatrixAt(i * 2 + k, m);
      curbs.setColorAt(i * 2 + k, i % 2 === 0 ? red : white);
    });
  }
  curbs.castShadow = true;
  curbs.receiveShadow = true;
  scene.add(curbs);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    q.setFromAxisAngle(up, a + Math.PI / 2);
    p.set(Math.sin(a) * ROAD_MID, 0.06, Math.cos(a) * ROAD_MID);
    s.set(1, 1, 1);
    m.compose(p, q, s);
    dashes.setMatrixAt(i, m);
  }
  scene.add(dashes);

  /* Static obstacles the rover and crates bump into. */
  const colliders: Array<{ x: number; z: number; r: number }> = [];

  /* Signs: thick boards on posts with printed text on the front face. */
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3f2d22, roughness: 0.9 });
  function buildSign(opts: {
    width: number;
    height: number;
    color: number;
    texture: THREE.CanvasTexture;
    x: number;
    z: number;
    boardY: number;
  }): THREE.Group {
    const sign = new THREE.Group();
    const side = new THREE.MeshStandardMaterial({ color: opts.color, roughness: 0.5 });
    const front = new THREE.MeshStandardMaterial({
      map: opts.texture,
      roughness: 0.6,
      emissive: 0xffffff,
      emissiveMap: opts.texture,
      emissiveIntensity: 0.35,
    });
    const back = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(opts.width, opts.height, 0.3), [side, side, side, side, front, back]);
    board.position.y = opts.boardY;
    board.castShadow = true;
    sign.add(board);
    const postGeo = new THREE.CylinderGeometry(0.14, 0.17, opts.boardY, 8);
    for (const px of [-opts.width / 2 + 0.6, opts.width / 2 - 0.6]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, opts.boardY / 2, -0.05);
      post.castShadow = true;
      sign.add(post);
      colliders.push({ x: opts.x + px, z: opts.z, r: 0.35 });
    }
    sign.position.set(opts.x, terrainHeight(opts.x, opts.z), opts.z);
    return sign;
  }

  /* Centrepiece: plinth, floating crystal and a name board. */
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 4.0, 1.0, 6),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, flatShading: true }),
  );
  plinth.position.y = 0.5;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  scene.add(plinth);
  colliders.push({ x: 0, z: 0, r: 4.0 });

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.3, 0),
    new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 1.4, roughness: 0.2, flatShading: true }),
  );
  crystal.position.y = 6.8;
  crystal.castShadow = true;
  scene.add(crystal);
  const crystalLight = new THREE.PointLight(0x22d3ee, 25, 16, 1.6);
  crystalLight.position.y = 6.8;
  scene.add(crystalLight);

  const nameTexture = canvasTexture(1536, 384, (ctx, font) => {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, 1536, 384);
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 1522, 370);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f8fafc";
    fitFont(ctx, profile.name, 800, 150, 1400, font);
    ctx.fillText(profile.name, 768, 160);
    ctx.fillStyle = "#67e8f9";
    const sub = profile.headline.join("  ·  ");
    fitFont(ctx, sub, 600, 56, 1400, font);
    ctx.fillText(sub, 768, 300);
  });
  const nameSign = buildSign({ width: 11, height: 2.75, color: 0x22d3ee, texture: nameTexture, x: 0, z: 0, boardY: 3.2 });
  nameSign.position.y = 1.0; // stands on the plinth
  scene.add(nameSign);

  /* Stops: raised pad with a glowing ring, a light beam and a sign. */
  const beams: THREE.Mesh[] = [];
  for (const zone of ZONES) {
    const color = new THREE.Color(zone.color);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(PAD_RADIUS, PAD_RADIUS + 0.25, PAD_HEIGHT * 2, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: color, emissiveIntensity: 0.18, roughness: 0.6 }),
    );
    pad.position.set(zone.x, 0, zone.z);
    pad.receiveShadow = true;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(PAD_RADIUS - 0.15, 0.12, 10, 72),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.4 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(zone.x, PAD_HEIGHT + 0.04, zone.z);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 1.2, 18, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    beam.position.set(zone.x, 9, zone.z);
    beams.push(beam);

    const label = zone.label;
    const texture = canvasTexture(1024, 300, (ctx, font) => {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, 1024, 300);
      ctx.fillStyle = hex(zone.color);
      ctx.fillRect(0, 0, 1024, 22);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f8fafc";
      fitFont(ctx, label.toUpperCase(), 800, 120, 900, font);
      ctx.fillText(label.toUpperCase(), 512, 145);
      ctx.fillStyle = "#94a3b8";
      ctx.font = `600 40px ${font}`;
      ctx.fillText("Park on the pad", 512, 250);
    });
    // Signs sit just behind each pad (further from the camera) so they never block the view.
    const sign = buildSign({
      width: 5.6,
      height: 1.65,
      color: zone.color,
      texture,
      x: zone.x,
      z: zone.z - PAD_RADIUS - 1.2,
      boardY: 2.4,
    });
    scene.add(pad, ring, beam, sign);
  }

  /* Scenery: trees, bushes and rocks, kept off the road, stops, signs and spawn. */
  const rand = mulberry32(2026);
  const leafMats = [0x3a8046, 0x4f9e52, 0x6db85f, 0x357049].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true }),
  );
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b3a26, roughness: 1, flatShading: true });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b8fa3, roughness: 1, flatShading: true });
  const coneGeo = new THREE.ConeGeometry(1.25, 2.2, 7);
  const blobGeo = new THREE.IcosahedronGeometry(1.2, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1.2, 6);
  const rockGeo = new THREE.DodecahedronGeometry(0.8, 0);

  const crateSpots: Array<[number, number]> = [
    [-0.7, 5.5],
    ...[0.65, 1.95, 3.35, 4.45, 5.6].map((a): [number, number] => [Math.sin(a) * ROAD_MID, Math.cos(a) * ROAD_MID]),
  ];

  let placed = 0;
  for (let attempt = 0; attempt < 900 && placed < 95; attempt++) {
    const r = 7 + rand() * (WORLD_RADIUS - 10);
    const a = rand() * Math.PI * 2;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (r > ROAD_IN - 2 && r < ROAD_OUT + 2) continue;
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 6) continue;
    if (ZONES.some((zone) => Math.hypot(x - zone.x, z - zone.z + 1) < PAD_RADIUS + 4.5)) continue;
    if (crateSpots.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 4)) continue;
    if (colliders.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 2)) continue;

    const y = terrainHeight(x, z);
    const scale = 0.75 + rand() * 0.7;
    const kind = rand();
    const item = new THREE.Group();
    const leaf = leafMats[Math.floor(rand() * leafMats.length)];
    if (kind < 0.45) {
      // Pine: stacked cones.
      const t = new THREE.Mesh(trunkGeo, trunkMat);
      t.position.y = 0.6;
      item.add(t);
      for (let k = 0; k < 3; k++) {
        const c = new THREE.Mesh(coneGeo, leaf);
        c.position.y = 1.6 + k * 0.85;
        c.scale.setScalar(1 - k * 0.25);
        item.add(c);
      }
      colliders.push({ x, z, r: 0.8 * scale });
    } else if (kind < 0.75) {
      // Round tree: chunky foliage blobs.
      const t = new THREE.Mesh(trunkGeo, trunkMat);
      t.position.y = 0.6;
      t.scale.set(1, 1.4, 1);
      const b1 = new THREE.Mesh(blobGeo, leaf);
      b1.position.y = 2.4;
      b1.scale.set(1.2, 1.05, 1.2);
      const b2 = new THREE.Mesh(blobGeo, leaf);
      b2.position.set(0.6, 2.0, 0.3);
      b2.scale.setScalar(0.7);
      item.add(t, b1, b2);
      colliders.push({ x, z, r: 0.8 * scale });
    } else if (kind < 0.9) {
      // Bush.
      const b = new THREE.Mesh(blobGeo, leaf);
      b.position.y = 0.45;
      b.scale.set(0.9, 0.6, 0.9);
      item.add(b);
      colliders.push({ x, z, r: 0.9 * scale });
    } else {
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.y = 0.3;
      rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      item.add(rock);
      colliders.push({ x, z, r: 0.8 * scale });
    }
    item.scale.setScalar(scale);
    item.rotation.y = rand() * Math.PI * 2;
    item.position.set(x, y - 0.05, z);
    item.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    scene.add(item);
    placed++;
  }

  /* Crates: light pushable boxes that hop, tumble and settle. */
  interface Crate {
    mesh: THREE.Mesh;
    x: number;
    z: number;
    y: number;
    vx: number;
    vz: number;
    vy: number;
    spinX: number;
    spinZ: number;
  }
  const CRATE_SIZE = 1.1;
  const CRATE_R = 0.65;
  const crateGeo = new RoundedBoxGeometry(CRATE_SIZE, CRATE_SIZE, CRATE_SIZE, 3, 0.12);
  const crateMats = ZONES.map((z) => new THREE.MeshStandardMaterial({ color: z.color, roughness: 0.45 }));
  const crates: Crate[] = [];
  crateSpots.forEach(([cx, cz], ci) => {
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(crateGeo, crateMats[(ci + i) % crateMats.length]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      crates.push({
        mesh,
        x: cx + (i % 2) * 1.25 - 0.6,
        z: cz + Math.floor(i / 2) * 1.25 - 0.6,
        y: 0,
        vx: 0,
        vz: 0,
        vy: 0,
        spinX: 0,
        spinZ: 0,
      });
      scene.add(mesh);
    }
  });

  /* Particles: dust behind the wheels and drifting fireflies. */
  const DUST = 90;
  const dustPos = new Float32Array(DUST * 3).fill(-999);
  const dustAge = new Float32Array(DUST).fill(1);
  const dustVel = new Float32Array(DUST * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("aAge", new THREE.BufferAttribute(dustAge, 1));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(0xd9c4a0) }, uScale: { value: renderer.getPixelRatio() * 300 } },
    vertexShader: /* glsl */ `
      attribute float aAge;
      uniform float uScale;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (0.35 + aAge * 0.9) * uScale / -mv.z;
        vAlpha = (1.0 - aAge) * 0.45;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: POINT_FRAGMENT,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);
  let dustCursor = 0;
  let dustTimer = 0;

  const FLIES = lowPower ? 40 : 80;
  const flyPos = new Float32Array(FLIES * 3);
  const flyPhase = new Float32Array(FLIES);
  for (let i = 0; i < FLIES; i++) {
    const r = 6 + rand() * (WORLD_RADIUS - 8);
    const a = rand() * Math.PI * 2;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    flyPos.set([x, terrainHeight(x, z) + 0.8 + rand() * 3, z], i * 3);
    flyPhase[i] = rand() * Math.PI * 2;
  }
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute("position", new THREE.BufferAttribute(flyPos, 3));
  flyGeo.setAttribute("aPhase", new THREE.BufferAttribute(flyPhase, 1));
  const flyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xfde68a) },
      uTime: { value: 0 },
      uMotion: { value: options.reducedMotion ? 0 : 1 },
      uScale: { value: renderer.getPixelRatio() * 300 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uMotion;
      uniform float uScale;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.4 + aPhase) * 0.8 * uMotion;
        p.y += sin(uTime * 0.9 + aPhase * 2.0) * 0.4 * uMotion;
        p.z += cos(uTime * 0.35 + aPhase) * 0.8 * uMotion;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 0.45 * uScale / -mv.z;
        vAlpha = 0.55 + 0.45 * sin(uTime * 2.0 + aPhase * 3.0) * uMotion;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: POINT_FRAGMENT,
  });
  const flies = new THREE.Points(flyGeo, flyMat);
  flies.frustumCulled = false;
  scene.add(flies);

  /* Rover and driving state. */
  const rover = buildRover();
  scene.add(rover.group);
  const state = { x: SPAWN.x, z: SPAWN.z, heading: Math.PI, speed: 0, prevSpeed: 0, pitch: 0, roll: 0 };
  const controls: Record<Control, boolean> = { forward: false, back: false, left: false, right: false };
  let currentZone: ZoneId | null = null;

  // Start high above the island and swoop down to the rover.
  camera.position.set(0, 55, 70);
  const lookTarget = new THREE.Vector3(SPAWN.x, 0, SPAWN.z);
  const desired = new THREE.Vector3();
  const focus = new THREE.Vector3();

  function groundAt(x: number, z: number): number {
    const onPad = ZONES.some((zone) => Math.hypot(x - zone.x, z - zone.z) < PAD_RADIUS);
    return onPad ? PAD_HEIGHT : terrainHeight(x, z);
  }

  const RIGHT_ANGLE = Math.PI / 2;
  function stepCrates(dt: number, roverVX: number, roverVZ: number) {
    for (const c of crates) {
      const dx = c.x - state.x;
      const dz = c.z - state.z;
      const d = Math.hypot(dx, dz);
      const min = 1.35 + CRATE_R;
      if (d < min && d > 0.0001) {
        const nx = dx / d;
        const nz = dz / d;
        c.x = state.x + nx * min;
        c.z = state.z + nz * min;
        const closing = roverVX * nx + roverVZ * nz;
        if (closing > 0) {
          c.vx += nx * closing * 1.2 + roverVX * 0.25;
          c.vz += nz * closing * 1.2 + roverVZ * 0.25;
          if (c.y === 0) c.vy = Math.min(7, closing * 0.45);
          c.spinX += (Math.random() - 0.5) * closing * 1.5;
          c.spinZ += (Math.random() - 0.5) * closing * 1.5;
          state.speed *= 0.9;
        }
      }
    }

    for (let i = 0; i < crates.length; i++) {
      for (let j = i + 1; j < crates.length; j++) {
        const a = crates[i];
        const b = crates[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const min = CRATE_R * 2;
        if (d < min && d > 0.0001) {
          const nx = dx / d;
          const nz = dz / d;
          const overlap = (min - d) / 2;
          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;
          const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
          if (rel > 0) {
            a.vx -= nx * rel * 0.9;
            a.vz -= nz * rel * 0.9;
            b.vx += nx * rel * 0.9;
            b.vz += nz * rel * 0.9;
          }
        }
      }
    }

    for (const c of crates) {
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.vy -= 22 * dt;
      c.y += c.vy * dt;
      if (c.y <= 0) {
        c.y = 0;
        c.vy = Math.abs(c.vy) > 2 ? -c.vy * 0.3 : 0;
        const f = Math.min(1, 3.5 * dt);
        c.vx -= c.vx * f;
        c.vz -= c.vz * f;
        c.spinX -= c.spinX * f * 1.5;
        c.spinZ -= c.spinZ * f * 1.5;
      }
      for (const o of colliders) {
        const dx = c.x - o.x;
        const dz = c.z - o.z;
        const d = Math.hypot(dx, dz);
        const min = o.r + CRATE_R;
        if (d < min && d > 0.0001) {
          const nx = dx / d;
          const nz = dz / d;
          c.x = o.x + nx * min;
          c.z = o.z + nz * min;
          const vn = c.vx * nx + c.vz * nz;
          if (vn < 0) {
            c.vx -= 1.5 * vn * nx;
            c.vz -= 1.5 * vn * nz;
          }
        }
      }
      const r = Math.hypot(c.x, c.z);
      if (r > WORLD_RADIUS) {
        c.x *= WORLD_RADIUS / r;
        c.z *= WORLD_RADIUS / r;
        c.vx *= -0.4;
        c.vz *= -0.4;
      }
      const rot = c.mesh.rotation;
      rot.x += c.spinX * dt;
      rot.z += c.spinZ * dt;
      if (c.y === 0 && Math.abs(c.spinX) + Math.abs(c.spinZ) < 0.5) {
        rot.x = THREE.MathUtils.lerp(rot.x, Math.round(rot.x / RIGHT_ANGLE) * RIGHT_ANGLE, Math.min(1, 8 * dt));
        rot.z = THREE.MathUtils.lerp(rot.z, Math.round(rot.z / RIGHT_ANGLE) * RIGHT_ANGLE, Math.min(1, 8 * dt));
      }
      c.mesh.position.set(c.x, groundAt(c.x, c.z) + c.y + CRATE_SIZE / 2, c.z);
    }
  }

  function emitDust(dt: number, fx: number, fz: number, lx: number, lz: number) {
    dustTimer += dt;
    const moving = Math.abs(state.speed) > 4;
    while (moving && dustTimer > 0.03) {
      dustTimer -= 0.03;
      for (const side of [-1, 1]) {
        const i = dustCursor;
        dustCursor = (dustCursor + 1) % DUST;
        const x = state.x - fx * 1.3 + lx * side * 0.95;
        const z = state.z - fz * 1.3 + lz * side * 0.95;
        dustPos.set([x, groundAt(x, z) + 0.2, z], i * 3);
        dustVel.set([(Math.random() - 0.5) * 1.2 - fx * 1.5, 0.8 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2 - fz * 1.5], i * 3);
        dustAge[i] = 0;
      }
    }
    if (!moving) dustTimer = 0;
    for (let i = 0; i < DUST; i++) {
      if (dustAge[i] >= 1) continue;
      dustAge[i] = Math.min(1, dustAge[i] + dt * 1.4);
      dustPos[i * 3] += dustVel[i * 3] * dt;
      dustPos[i * 3 + 1] += dustVel[i * 3 + 1] * dt;
      dustPos[i * 3 + 2] += dustVel[i * 3 + 2] * dt;
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustGeo.attributes.aAge.needsUpdate = true;
  }

  function step(dt: number, elapsed: number) {
    const ACCEL = 20;
    const BRAKE = 34;
    const MAX_SPEED = 18;
    const MAX_REVERSE = -7;

    if (controls.forward) state.speed += (state.speed < 0 ? BRAKE : ACCEL) * dt;
    if (controls.back) state.speed -= (state.speed > 0 ? BRAKE : ACCEL) * dt;
    if (!controls.forward && !controls.back) state.speed -= state.speed * Math.min(1, 2.2 * dt);
    // Gravity on slopes: slower uphill, faster downhill.
    state.speed -= Math.sin(state.pitch) * 9 * dt;
    state.speed = THREE.MathUtils.clamp(state.speed, MAX_REVERSE, MAX_SPEED);

    const steer = (controls.left ? 1 : 0) - (controls.right ? 1 : 0);
    const grip = THREE.MathUtils.clamp(state.speed / 6, -1, 1);
    state.heading += steer * 2.3 * grip * dt;

    const fx = Math.sin(state.heading);
    const fz = Math.cos(state.heading);
    const lx = Math.cos(state.heading);
    const lz = -Math.sin(state.heading);
    state.x += fx * state.speed * dt;
    state.z += fz * state.speed * dt;

    const dist = Math.hypot(state.x, state.z);
    if (dist > WORLD_RADIUS - 1) {
      state.x *= (WORLD_RADIUS - 1) / dist;
      state.z *= (WORLD_RADIUS - 1) / dist;
      state.speed *= 0.4;
    }
    for (const c of colliders) {
      const dx = state.x - c.x;
      const dz = state.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + 1.25;
      if (d < min && d > 0.0001) {
        state.x = c.x + (dx / d) * min;
        state.z = c.z + (dz / d) * min;
        state.speed *= 0.6;
      }
    }

    stepCrates(dt, fx * state.speed, fz * state.speed);

    // Follow the ground: height plus pitch and roll from samples around the rover.
    const hf = groundAt(state.x + fx * 1.3, state.z + fz * 1.3);
    const hb = groundAt(state.x - fx * 1.3, state.z - fz * 1.3);
    const hl = groundAt(state.x + lx * 0.95, state.z + lz * 0.95);
    const hr = groundAt(state.x - lx * 0.95, state.z - lz * 0.95);
    const k = Math.min(1, 10 * dt);
    state.pitch = THREE.MathUtils.lerp(state.pitch, Math.atan2(hf - hb, 2.6), k);
    state.roll = THREE.MathUtils.lerp(state.roll, Math.atan2(hl - hr, 1.9), k);
    rover.group.position.set(state.x, (hf + hb + hl + hr) / 4, state.z);
    rover.group.rotation.set(-state.pitch, state.heading, state.roll);

    // Suspension: nose lifts when accelerating, dips when braking; body leans out of turns.
    const accel = (state.speed - state.prevSpeed) / Math.max(dt, 0.001);
    state.prevSpeed = state.speed;
    const motion = options.reducedMotion ? 0 : 1;
    rover.body.rotation.x = THREE.MathUtils.lerp(
      rover.body.rotation.x,
      THREE.MathUtils.clamp(-accel * 0.004, -0.07, 0.09) * motion,
      Math.min(1, 6 * dt),
    );
    rover.body.rotation.z = THREE.MathUtils.lerp(rover.body.rotation.z, steer * grip * 0.07 * motion, Math.min(1, 6 * dt));
    rover.body.position.y = Math.abs(state.speed) > 1 ? Math.sin(elapsed * 22) * 0.018 * motion : 0;
    for (const wheel of rover.wheels) wheel.rotation.x += (state.speed * dt) / 0.46;
    for (const pivot of rover.frontPivots) pivot.rotation.y = THREE.MathUtils.lerp(pivot.rotation.y, steer * 0.45, Math.min(1, 10 * dt));

    if (!options.reducedMotion) emitDust(dt, fx, fz, lx, lz);

    // Camera: chase from a fixed angle, pulling back a little with speed and looking ahead.
    const zoom = 1 + (Math.abs(state.speed) / MAX_SPEED) * 0.22;
    desired.set(state.x + cameraOffset.x * zoom, rover.group.position.y + cameraOffset.y * zoom, state.z + cameraOffset.z * zoom);
    camera.position.lerp(desired, Math.min(1, 2.6 * dt));
    focus.set(state.x + fx * state.speed * 0.3, rover.group.position.y, state.z + fz * state.speed * 0.3);
    lookTarget.lerp(focus, Math.min(1, 5 * dt));
    camera.lookAt(lookTarget);
    sky.position.copy(camera.position);

    // Keep the shadow map centred on the rover for crisp shadows.
    sun.target.position.set(state.x, 0, state.z);
    sun.position.copy(sun.target.position).add(sunOffset);

    if (!options.reducedMotion) {
      crystal.rotation.y = elapsed * 0.6;
      crystal.position.y = 6.8 + Math.sin(elapsed * 1.4) * 0.35;
      beams.forEach((b, i) => {
        (b.material as THREE.MeshBasicMaterial).opacity = 0.08 + Math.sin(elapsed * 2 + i) * 0.03;
      });
    }
    waterUniforms.uTime.value = elapsed;
    flyMat.uniforms.uTime.value = elapsed;

    const zone = ZONES.find((z) => Math.hypot(state.x - z.x, state.z - z.z) < PAD_RADIUS) ?? null;
    const zoneId = zone ? zone.id : null;
    if (zoneId !== currentZone) {
      currentZone = zoneId;
      onZoneChange(zoneId);
    }
  }

  /* Rendering: bloom on capable screens, plain render elsewhere. */
  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  if (!lowPower) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.45, 0.82);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  const timer = new THREE.Timer();
  renderer.setAnimationLoop((time) => {
    timer.update(time);
    step(Math.min(timer.getDelta(), 0.05), timer.getElapsed());
    if (composer) composer.render();
    else renderer.render(scene, camera);
  });

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    const { clientWidth: w, clientHeight: h } = parent;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    bloom?.resolution.set(w, h);
    camera.aspect = w / h;
    // Pull the camera back on narrow screens so more of the island fits.
    if (w < 640) cameraOffset.set(0, 19, 19);
    else cameraOffset.copy(baseOffset);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  if (canvas.parentElement) observer.observe(canvas.parentElement);
  resize();

  return {
    setControl(control, active) {
      controls[control] = active;
    },
    driveTo(id) {
      const zone = ZONES.find((z) => z.id === id);
      if (!zone) return;
      state.x = zone.x;
      state.z = zone.z;
      state.speed = 0;
      state.prevSpeed = 0;
      state.heading = Math.atan2(-zone.x, -zone.z);
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of materials) {
            if ("map" in mat && mat.map instanceof THREE.Texture) mat.map.dispose();
            mat.dispose();
          }
        }
      });
      composer?.dispose();
      renderer.dispose();
    },
  };
}
