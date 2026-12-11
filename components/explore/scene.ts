import * as CANNON from "cannon-es";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { profile } from "@/data/profile";
import { ZONES, type ZoneId } from "./zones";
import {
  createGrass,
  createPadEffects,
  createPollen,
  createProps,
  createSilhouettes,
  createSpeedLines,
  createTrackEdges,
  createTyreTrails,
  GradeShader,
  patchNoise,
  prng,
} from "./effects";

export { ISLAND, ZONES, type Zone, type ZoneId } from "./zones";
export type Control = "forward" | "back" | "left" | "right" | "boost" | "brake";

/** Rendering quality. Low: no shadows, bloom or extra particles, pixel ratio 1. */
export type Quality = "low" | "medium" | "high";

/** Gameplay events for sounds and achievements. */
export type WorldEvent =
  | { type: "jump" }
  | { type: "land"; strength: number }
  | { type: "boost" }
  | { type: "impact"; strength: number }
  | { type: "crate" };

/** Live rover state, read by the map, circuit and achievements. */
export interface WorldState {
  x: number;
  z: number;
  /** Heading in radians; 0 faces +z. */
  heading: number;
  /** Signed forward speed in world units per second. */
  speed: number;
  zone: ZoneId | null;
  grounded: boolean;
  /** Height of the rover body. */
  y: number;
}

export type FrameHook = (state: WorldState, dt: number, elapsed: number) => void;

/** Sound hooks the page can plug in once the visitor has interacted (browsers block audio before that). */
export interface AudioHooks {
  /** Called every frame: speed from 0 to 1, and whether the throttle is pressed. */
  engine(speed: number, throttle: boolean): void;
  /** Called on a hard bump, with strength from 0 to 1. */
  impact(strength: number): void;
}

export interface WorldHandle {
  setControl(control: Control, active: boolean): void;
  /** Moves the rover onto a stop (used by the quick-jump buttons and deep links). */
  driveTo(id: ZoneId): void;
  /** Hops the rover if its wheels are on the ground. */
  jump(): void;
  /** Puts the rover back on its wheels at the last safe spot. */
  respawn(): void;
  setAudio(audio: AudioHooks | null): void;
  /** Analog input from a gamepad or touch joystick, each -1..1 (0 = use the keys). */
  setAnalog(throttle: number, steer: number): void;
  setQuality(quality: Quality): void;
  /** Stops rendering and physics (e.g. while the tab is hidden). */
  setPaused(paused: boolean): void;
  /** Teleports the rover to the nearest respawn point. */
  unstick(): void;
  /** Puts the rover back at the start and restacks every crate. */
  resetAll(): void;
  /** Places the rover at a point with a heading (used by the circuit). */
  placeAt(x: number, z: number, heading: number): void;
  /** Rotates the camera around the rover (radians). */
  orbit(deltaYaw: number, deltaPitch: number): void;
  /** Multiplies the camera distance (below 1 zooms in). */
  zoom(factor: number): void;
  resetCamera(): void;
  /** True if the screen point is on the rover. */
  hitTestRover(clientX: number, clientY: number): boolean;
  getState(): WorldState;
  setCarColor(color: number): void;
  /** Name of the graphics API in use, for the Options panel (e.g. "WebGL 2"). */
  getRendererName(): string;
  /**
   * Pixels of the screen covered by side panels. The view slides towards the free part of the
   * screen so the rover and the stop's sign aren't hidden behind a panel.
   */
  setViewInset(left: number, right: number): void;
  /** Runs a callback every frame; returns a function that removes it. */
  addFrameHook(hook: FrameHook): () => void;
  /** Adds an object to the 3D scene (for add-on modules). */
  addObject(object: THREE.Object3D): void;
  removeObject(object: THREE.Object3D): void;
  dispose(): void;
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

const WORLD_RADIUS = 56;
const PAD_RADIUS = 4.2;
// Pads sit almost flush with the ground so the physics terrain needs no extra step.
const PAD_HEIGHT = 0.03;
const ROAD_IN = 19.5;
const ROAD_OUT = 25;
const ROAD_MID = (ROAD_IN + ROAD_OUT) / 2;
const SPAWN = { x: 0, z: 11 };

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
  /** Body model; its origin is at ground level under the centre of the car. */
  group: THREE.Group;
  /** Wheel meshes, placed directly in the world by the physics each frame (FL, FR, RL, RR). */
  wheels: THREE.Mesh[];
  /** Body paint, recoloured by unlocked car colours. */
  paint: THREE.MeshStandardMaterial;
  /** Tail-light material, brightened on boost and braking. */
  tail: THREE.MeshStandardMaterial;
}

function buildRover(): Rover {
  const group = new THREE.Group();
  const body = group;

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
  for (let i = 0; i < 4; i++) {
    const wheel = new THREE.Mesh(tyreGeo, tyre);
    wheel.add(new THREE.Mesh(hubGeo, hub));
    wheel.castShadow = true;
    wheels.push(wheel);
  }
  return { group, wheels, paint, tail };
}

/* ------------------------------------------------------------------ */
/* World                                                               */
/* ------------------------------------------------------------------ */

export function createWorld(
  canvas: HTMLCanvasElement,
  onZoneChange: (id: ZoneId | null) => void,
  options: { reducedMotion: boolean; quality?: Quality; onEvent?: (event: WorldEvent) => void },
): WorldHandle {
  let quality: Quality = options.quality ?? "high";
  const emit = (event: WorldEvent) => options.onEvent?.(event);
  const pixelRatioFor = (q: Quality) => Math.min(window.devicePixelRatio, q === "low" ? 1 : q === "medium" ? 1.5 : 2);
  const shadowSizeFor = (q: Quality) => (q === "high" ? 2048 : 1024);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== "low", powerPreference: "high-performance" });
  renderer.setPixelRatio(pixelRatioFor(quality));
  renderer.shadowMap.enabled = quality !== "low";
  // PCFSoftShadowMap was removed from three.js; PCF with a blur radius gives the soft look.
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  // Fog starts further out than before so the island keeps its contrast; it still fades the horizon.
  scene.fog = new THREE.Fog(0x4a3270, 95, 235);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 700);
  // Chase camera on a sphere around the rover. The base matches the original offset (0, 13, 14.5);
  // narrow screens use (0, 19, 19). Players can orbit and zoom on top of it.
  const camBase = { pitch: Math.atan2(13, 14.5), dist: Math.hypot(13, 14.5) };
  const camUser = { yaw: 0, pitch: 0, zoom: 1 };
  const cameraOffset = new THREE.Vector3();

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
  // A slightly bluer sky fill, so shaded areas read as cool blue-violet rather than near-black.
  scene.add(new THREE.HemisphereLight(0xb6c0ff, 0x4a3b2a, 1.5));
  const sun = new THREE.DirectionalLight(0xffcf9e, 3.0);
  const sunOffset = lightDir.clone().multiplyScalar(60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSizeFor(quality), shadowSizeFor(quality));
  sun.shadow.camera.left = -32;
  sun.shadow.camera.right = 32;
  sun.shadow.camera.top = 32;
  sun.shadow.camera.bottom = -32;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 140;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  // Softer, lighter shadows: blurred edges and 70% strength.
  const shadowRadiusFor = (q: Quality) => (q === "high" ? 4 : 2.5);
  sun.shadow.radius = shadowRadiusFor(quality);
  sun.shadow.intensity = 0.7;
  scene.add(sun, sun.target);

  /* Terrain: faceted low-poly ground with grass, beach and wet sand colours. */
  const groundSize = (WORLD_RADIUS + 16) * 2;
  const groundGeo = new THREE.PlaneGeometry(groundSize, groundSize, 150, 150);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grassLow = new THREE.Color(0x3f7840);
  const grassHigh = new THREE.Color(0x80b65a);
  const patchDark = new THREE.Color(0x356a3a);
  const patchLight = new THREE.Color(0x93c463);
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
    // Stylised patches of lighter and darker grass, plus a soft lift towards the centre.
    const patch = patchNoise(x, z);
    if (patch > 0) tmp.lerp(patchLight, smoothstep(0.1, 0.7, patch) * 0.45);
    else tmp.lerp(patchDark, smoothstep(-0.1, -0.7, patch) * 0.5);
    tmp.offsetHSL(0, 0.03, (1 - smoothstep(0, WORLD_RADIUS - 5, r)) * 0.03);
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
  const padRings: Array<{ x: number; z: number; color: number; ring: THREE.Mesh; ringMaterial: THREE.MeshStandardMaterial }> = [];
  for (const zone of ZONES) {
    const color = new THREE.Color(zone.color);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(PAD_RADIUS, PAD_RADIUS + 0.25, PAD_HEIGHT * 2, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: color, emissiveIntensity: 0.18, roughness: 0.6 }),
    );
    pad.position.set(zone.x, 0, zone.z);
    pad.receiveShadow = true;
    const ringMaterial = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.4 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(PAD_RADIUS - 0.15, 0.12, 10, 72), ringMaterial);
    padRings.push({ x: zone.x, z: zone.z, color: zone.color, ring, ringMaterial });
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

  // Same placement as before (same random sequence), but drawn with instancing: one draw call per part
  // instead of one per mesh. Extra variety (shade, height) uses a separate generator so positions don't move.
  type Part = { matrix: THREE.Matrix4; color: THREE.Color | null };
  const parts = { trunk: [] as Part[], cone: [] as Part[], blob: [] as Part[], rock: [] as Part[] };
  const variety = prng(99);
  const itemMatrix = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const lq = new THREE.Quaternion();
  const le = new THREE.Euler();
  const lp = new THREE.Vector3();
  const ls = new THREE.Vector3();
  const addPart = (
    list: Part[],
    pos: [number, number, number],
    scale: [number, number, number],
    color: THREE.Color | null,
    rot: [number, number, number] = [0, 0, 0],
  ) => {
    local.compose(lp.set(...pos), lq.setFromEuler(le.set(...rot)), ls.set(...scale));
    list.push({ matrix: itemMatrix.clone().multiply(local), color });
  };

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
    const leafColor = leafMats[Math.floor(rand() * leafMats.length)].color
      .clone()
      .offsetHSL((variety() - 0.5) * 0.03, (variety() - 0.5) * 0.08, (variety() - 0.5) * 0.08);
    const rockRot: [number, number, number] = kind >= 0.9 ? [rand() * 3, rand() * 3, rand() * 3] : [0, 0, 0];
    const rotY = rand() * Math.PI * 2;
    const stretch = kind < 0.75 ? 0.9 + variety() * 0.3 : 1; // taller or squatter trees
    itemMatrix.compose(
      lp.set(x, y - 0.05, z),
      lq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
      ls.set(scale, scale * stretch, scale),
    );
    if (kind < 0.45) {
      // Pine: stacked cones.
      addPart(parts.trunk, [0, 0.6, 0], [1, 1, 1], null);
      for (let k = 0; k < 3; k++) {
        const sc = 1 - k * 0.25;
        addPart(parts.cone, [0, 1.6 + k * 0.85, 0], [sc, sc, sc], leafColor.clone().offsetHSL(0, 0, k * 0.025));
      }
      colliders.push({ x, z, r: 0.8 * scale });
    } else if (kind < 0.75) {
      // Round tree: chunky foliage blobs.
      addPart(parts.trunk, [0, 0.6, 0], [1, 1.4, 1], null);
      addPart(parts.blob, [0, 2.4, 0], [1.2, 1.05, 1.2], leafColor);
      addPart(parts.blob, [0.6, 2.0, 0.3], [0.7, 0.7, 0.7], leafColor.clone().offsetHSL(0, 0, -0.04));
      colliders.push({ x, z, r: 0.8 * scale });
    } else if (kind < 0.9) {
      // Bush.
      addPart(parts.blob, [0, 0.45, 0], [0.9, 0.6, 0.9], leafColor);
      colliders.push({ x, z, r: 0.9 * scale });
    } else {
      addPart(parts.rock, [0, 0.3, 0], [1, 1, 1], rockMat.color.clone().offsetHSL(0, 0, (variety() - 0.5) * 0.1), rockRot);
      colliders.push({ x, z, r: 0.8 * scale });
    }
    placed++;
  }

  const instanced = (geo: THREE.BufferGeometry, mat: THREE.MeshStandardMaterial, list: Part[]) => {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    list.forEach((part, i) => {
      mesh.setMatrixAt(i, part.matrix);
      if (part.color) mesh.setColorAt(i, part.color);
    });
    mesh.count = list.length;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    return mesh;
  };
  const foliage = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true });
  const stone = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
  instanced(trunkGeo, trunkMat, parts.trunk);
  instanced(coneGeo, foliage, parts.cone);
  instanced(blobGeo, foliage, parts.blob);
  instanced(rockGeo, stone, parts.rock);

  /* Polish: grass, extra props, track edges, horizon. Placed around everything above. */
  const placement = {
    worldRadius: WORLD_RADIUS,
    roadIn: ROAD_IN,
    roadOut: ROAD_OUT,
    pads: ZONES.map((z) => ({ x: z.x, z: z.z })),
    padRadius: PAD_RADIUS,
    blocked: [
      ...colliders.map((c) => ({ x: c.x, z: c.z, r: c.r + 0.4 })),
      ...crateSpots.map(([x, z]) => ({ x, z, r: 2.5 })),
      { x: SPAWN.x, z: SPAWN.z, r: 2.5 },
    ],
  };
  const grass = createGrass(scene, terrainHeight, placement, options.reducedMotion);
  const props = createProps(scene, terrainHeight, placement);
  createTrackEdges(scene, terrainHeight, ROAD_IN, ROAD_OUT);
  createSilhouettes(scene);

  /* ---------------------------------------------------------------- */
  /* Physics                                                           */
  /* ---------------------------------------------------------------- */

  const physics = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) });
  physics.broadphase = new CANNON.SAPBroadphase(physics);
  physics.allowSleep = true;
  const groundMat = new CANNON.Material("ground");
  const crateMatPhys = new CANNON.Material("crate");
  physics.addContactMaterial(new CANNON.ContactMaterial(groundMat, crateMatPhys, { friction: 0.4, restitution: 0.15 }));
  physics.addContactMaterial(new CANNON.ContactMaterial(crateMatPhys, crateMatPhys, { friction: 0.35, restitution: 0.1 }));

  // Terrain as a heightfield that matches the visible ground (rotated so its local z is world up).
  const HF_SIZE = 1;
  const HF_COUNT = Math.ceil((groundSize - 4) / HF_SIZE) + 1;
  const hfHalf = ((HF_COUNT - 1) * HF_SIZE) / 2;
  const heights: number[][] = [];
  for (let i = 0; i < HF_COUNT; i++) {
    const row: number[] = [];
    for (let j = 0; j < HF_COUNT; j++) row.push(terrainHeight(i * HF_SIZE - hfHalf, hfHalf - j * HF_SIZE));
    heights.push(row);
  }
  const terrainBody = new CANNON.Body({ mass: 0, material: groundMat });
  terrainBody.addShape(new CANNON.Heightfield(heights, { elementSize: HF_SIZE }));
  terrainBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  terrainBody.position.set(-hfHalf, 0, hfHalf);
  physics.addBody(terrainBody);

  // Trees, rocks, sign posts and the plinth as solid upright cylinders.
  for (const c of colliders) {
    const body = new CANNON.Body({ mass: 0, material: groundMat });
    body.addShape(new CANNON.Cylinder(c.r, c.r, 6, 10));
    body.position.set(c.x, terrainHeight(c.x, c.z) + 2.5, c.z);
    physics.addBody(body);
  }

  // Invisible wall just past the beach so the rover can't drive into the sea.
  const WALL_SEGMENTS = 48;
  for (let i = 0; i < WALL_SEGMENTS; i++) {
    const a = (i / WALL_SEGMENTS) * Math.PI * 2;
    const r = WORLD_RADIUS + 1.5;
    const len = ((Math.PI * 2 * r) / WALL_SEGMENTS) * 1.05;
    const body = new CANNON.Body({ mass: 0 });
    body.addShape(new CANNON.Box(new CANNON.Vec3(len / 2, 3, 0.5)));
    body.position.set(Math.sin(a) * r, 1, Math.cos(a) * r);
    body.quaternion.setFromEuler(0, a, 0);
    physics.addBody(body);
  }

  /* Ramps on the ring road: striped wedges you can launch off. */
  const rampTexture = canvasTexture(256, 512, (ctx) => {
    const stripe = 64;
    for (let y = 0; y < 512 + stripe; y += stripe) {
      ctx.fillStyle = (y / stripe) % 2 === 0 ? "#fbbf24" : "#1f2937";
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y - 96);
      ctx.lineTo(256, y - 96 + stripe);
      ctx.lineTo(0, y + stripe);
      ctx.fill();
    }
  });
  const rampTop = new THREE.MeshStandardMaterial({ map: rampTexture, roughness: 0.6 });
  const rampSide = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.8 });
  const RAMP = { width: 4.2, length: 5.5, thick: 0.4, pitch: 0.24 };
  for (const a of [1.3, 3.9]) {
    const x = Math.sin(a) * ROAD_MID;
    const z = Math.cos(a) * ROAD_MID;
    // Rises in the anticlockwise driving direction along the ring.
    const yaw = a + Math.PI / 2;
    const y = (RAMP.length / 2) * Math.sin(RAMP.pitch) - (RAMP.thick / 2) * Math.cos(RAMP.pitch);
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-RAMP.pitch, yaw, 0, "YXZ"));

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(RAMP.width, RAMP.thick, RAMP.length), [
      rampSide,
      rampSide,
      rampTop,
      rampSide,
      rampSide,
      rampSide,
    ]);
    mesh.position.set(x, y, z);
    mesh.quaternion.copy(quat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    const body = new CANNON.Body({ mass: 0, material: groundMat });
    body.addShape(new CANNON.Box(new CANNON.Vec3(RAMP.width / 2, RAMP.thick / 2, RAMP.length / 2)));
    body.position.set(x, y, z);
    body.quaternion.set(quat.x, quat.y, quat.z, quat.w);
    physics.addBody(body);
  }

  /* Crates: stacked physics boxes that topple and tumble. */
  const CRATE_HALF = 0.55;
  const crateGeo = new RoundedBoxGeometry(CRATE_HALF * 2, CRATE_HALF * 2, CRATE_HALF * 2, 3, 0.12);
  const crateMats = ZONES.map((z) => new THREE.MeshStandardMaterial({ color: z.color, roughness: 0.45 }));
  const crates: Array<{ mesh: THREE.Mesh; body: CANNON.Body; home: CANNON.Vec3 }> = [];
  crateSpots.forEach(([cx, cz], ci) => {
    // A small pyramid: three on the bottom, two in the middle, one on top.
    const rows = [3, 2, 1];
    let n = 0;
    rows.forEach((count, level) => {
      for (let i = 0; i < count; i++) {
        const x = cx + (i - (count - 1) / 2) * (CRATE_HALF * 2 + 0.04);
        const y = terrainHeight(cx, cz) + CRATE_HALF + level * (CRATE_HALF * 2 + 0.02) + 0.02;
        const body = new CANNON.Body({
          mass: 6,
          material: crateMatPhys,
          shape: new CANNON.Box(new CANNON.Vec3(CRATE_HALF, CRATE_HALF, CRATE_HALF)),
          position: new CANNON.Vec3(x, y, cz),
          linearDamping: 0.1,
          angularDamping: 0.2,
          sleepSpeedLimit: 0.3,
          sleepTimeLimit: 0.5,
        });
        physics.addBody(body);
        const mesh = new THREE.Mesh(crateGeo, crateMats[(ci + n++) % crateMats.length]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
        crates.push({ mesh, body, home: new CANNON.Vec3(x, y, cz) });
      }
    });
  });

  /* Rover: a raycast vehicle with four suspended wheels. */
  const rover = buildRover();
  scene.add(rover.group);
  rover.wheels.forEach((w) => scene.add(w));

  // The body origin is the centre of mass; the model's origin sits this far below it.
  const MODEL_DROP = 0.86;
  const chassis = new CANNON.Body({ mass: 150, angularDamping: 0.45, linearDamping: 0.05, allowSleep: false });
  chassis.addShape(new CANNON.Box(new CANNON.Vec3(0.9, 0.35, 1.5)), new CANNON.Vec3(0, 0.2, 0));
  physics.addBody(chassis);

  const vehicle = new CANNON.RaycastVehicle({ chassisBody: chassis, indexRightAxis: 0, indexUpAxis: 1, indexForwardAxis: 2 });
  for (const [x, z] of [
    [-0.95, 1.0],
    [0.95, 1.0],
    [-0.95, -1.0],
    [0.95, -1.0],
  ]) {
    vehicle.addWheel({
      radius: 0.46,
      directionLocal: new CANNON.Vec3(0, -1, 0),
      suspensionStiffness: 30,
      suspensionRestLength: 0.4,
      frictionSlip: 3.6,
      dampingRelaxation: 2.3,
      dampingCompression: 4.4,
      maxSuspensionForce: 100000,
      rollInfluence: 0.04,
      axleLocal: new CANNON.Vec3(-1, 0, 0),
      chassisConnectionPointLocal: new CANNON.Vec3(x, 0, z),
      maxSuspensionTravel: 0.35,
      customSlidingRotationalSpeed: -30,
      useCustomSlidingRotationalSpeed: true,
    });
  }
  vehicle.addToWorld(physics);

  const controls: Record<Control, boolean> = {
    forward: false,
    back: false,
    left: false,
    right: false,
    boost: false,
    brake: false,
  };
  const analog = { throttle: 0, steer: 0 };
  const frameHooks = new Set<FrameHook>();
  const crateBodies = new Set(crates.map((c) => c.body));
  let paused = false;
  let airTime = 0;
  let boosting = false;
  let audio: AudioHooks | null = null;
  let currentZone: ZoneId | null = null;
  let steering = 0;
  let upsideDownFor = 0;
  let safeTimer = 0;
  let jumpCooldown = 0;
  const lastSafe = { x: SPAWN.x, z: SPAWN.z, heading: Math.PI };

  function place(x: number, z: number, heading: number) {
    chassis.position.set(x, terrainHeight(x, z) + 1.6, z);
    chassis.quaternion.setFromEuler(0, heading, 0);
    chassis.velocity.setZero();
    chassis.angularVelocity.setZero();
    steering = 0;
  }
  place(SPAWN.x, SPAWN.z, Math.PI);

  chassis.addEventListener("collide", (event: { contact: CANNON.ContactEquation; body: CANNON.Body }) => {
    const v = Math.abs(event.contact.getImpactVelocityAlongNormal());
    if (v > 3.5) {
      audio?.impact(Math.min(1, v / 14));
      emit({ type: "impact", strength: Math.min(1, v / 14) });
    }
    if (v > 2 && crateBodies.has(event.body)) emit({ type: "crate" });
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

  function emitDust(dt: number, speed: number, fx: number, fz: number) {
    dustTimer += dt;
    const interval = controls.boost ? 0.015 : 0.03;
    while (Math.abs(speed) > 4 && dustTimer > interval) {
      dustTimer -= interval;
      for (const w of [2, 3]) {
        const info = vehicle.wheelInfos[w];
        if (!info.isInContact) continue;
        const hit = info.raycastResult.hitPointWorld;
        const i = dustCursor;
        dustCursor = (dustCursor + 1) % DUST;
        dustPos.set([hit.x, hit.y + 0.15, hit.z], i * 3);
        dustVel.set([(Math.random() - 0.5) * 1.2 - fx * 1.5, 0.8 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2 - fz * 1.5], i * 3);
        dustAge[i] = 0;
      }
    }
    if (Math.abs(speed) <= 4) dustTimer = 0;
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

  const FLIES = quality === "high" ? 80 : 40;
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

  /* Polish that follows the rover: pad effects, tyre trails, boost speed lines, pollen. */
  const padFx = createPadEffects(scene, padRings, PAD_RADIUS, options.reducedMotion, renderer.getPixelRatio());
  const trails = createTyreTrails(scene);
  scene.add(camera); // speed lines ride on the camera
  const speedLines = createSpeedLines(camera);
  const pollen = createPollen(scene, terrainHeight, WORLD_RADIUS, options.reducedMotion, renderer.getPixelRatio());
  const padState = ZONES.map(() => ({ nearness: 0, onPad: false }));
  const rearWheels = [0, 0].map(() => ({ x: 0, y: 0, z: 0, contact: false }));
  // Landing squash: a damped spring on the body's scale (the wheels stay put).
  const squash = { offset: 0, velocity: 0 };
  let frameShift = 0;
  let narrow = false;
  let viewW = 1;
  let viewH = 1;
  /** Target and current horizontal view shift in CSS pixels (positive moves the scene left). */
  let viewShiftTarget = 0;
  let viewShift = 0;

  /** A ring of dust when the rover lands. */
  function burstDust(strength: number) {
    if (!dust.visible || options.reducedMotion) return;
    const n = Math.round(10 + strength * 16);
    for (let k = 0; k < n; k++) {
      const i = dustCursor;
      dustCursor = (dustCursor + 1) % DUST;
      const a = (k / n) * Math.PI * 2;
      dustPos.set([chassis.position.x + Math.cos(a) * 1.1, chassis.position.y - 0.5, chassis.position.z + Math.sin(a) * 1.4], i * 3);
      dustVel.set([Math.cos(a) * (2 + strength * 2), 0.6 + Math.random() * 0.6, Math.sin(a) * (2 + strength * 2)], i * 3);
      dustAge[i] = 0;
    }
  }

  /* ---------------------------------------------------------------- */
  /* Frame update                                                      */
  /* ---------------------------------------------------------------- */

  // Start high above the island and swoop down to the rover.
  camera.position.set(0, 55, 70);
  const lookTarget = new THREE.Vector3(SPAWN.x, 0, SPAWN.z);
  const desired = new THREE.Vector3();
  const focus = new THREE.Vector3();
  const forward = new CANNON.Vec3();
  const upVec = new CANNON.Vec3();
  const LOCAL_FORWARD = new CANNON.Vec3(0, 0, 1);
  const LOCAL_UP = new CANNON.Vec3(0, 1, 0);
  const DROP = new CANNON.Vec3(0, -MODEL_DROP, 0);
  const dropWorld = new CANNON.Vec3();

  const ENGINE = 420;
  const MAX_SPEED = 17;
  const BOOST_SPEED = 26;
  const MAX_REVERSE = 7;

  function step(dt: number, elapsed: number) {
    chassis.quaternion.vmult(LOCAL_FORWARD, forward);
    chassis.quaternion.vmult(LOCAL_UP, upVec);
    const forwardSpeed = chassis.velocity.dot(forward);
    const grounded = vehicle.wheelInfos.some((w) => w.isInContact);

    // Throttle, reverse and brakes. Keys give full input; a gamepad or touch stick gives partial input.
    const keyThrottle = (controls.forward ? 1 : 0) - (controls.back ? 1 : 0);
    const throttle = keyThrottle !== 0 ? keyThrottle : analog.throttle;
    const cap = controls.boost ? BOOST_SPEED : MAX_SPEED;
    let force = 0;
    let brake = 0;
    if (controls.brake) {
      brake = 14;
    } else if (throttle > 0.05) {
      if (forwardSpeed < -1) brake = 10;
      else if (forwardSpeed < cap * Math.max(0.35, throttle)) force = -ENGINE * (controls.boost ? 1.7 : 1) * throttle;
    } else if (throttle < -0.05) {
      if (forwardSpeed > 1) brake = 10;
      else if (forwardSpeed > -MAX_REVERSE) force = ENGINE * 0.7 * -throttle;
    } else {
      brake = 0.8; // rolling resistance
    }
    const isBoosting = controls.boost && throttle > 0.05 && grounded;
    if (isBoosting && !boosting) emit({ type: "boost" });
    boosting = isBoosting;
    for (let i = 0; i < 4; i++) {
      vehicle.applyEngineForce(force, i);
      vehicle.setBrake(brake, i);
    }

    // Steering: smoothed, and gentler at speed.
    const keySteer = (controls.left ? 1 : 0) - (controls.right ? 1 : 0);
    const steerInput = keySteer !== 0 ? keySteer : analog.steer;
    const steerTarget = steerInput * 0.55 * (1 - Math.min(0.55, Math.abs(forwardSpeed) / 40));
    steering = THREE.MathUtils.lerp(steering, steerTarget, Math.min(1, 10 * dt));
    vehicle.setSteeringValue(steering, 0);
    vehicle.setSteeringValue(steering, 1);

    // Keep the car upright-ish in the air so jumps land on the wheels.
    if (!grounded) {
      chassis.angularVelocity.x *= 0.98;
      chassis.angularVelocity.z *= 0.98;
    }

    physics.step(1 / 60, dt, 4);
    jumpCooldown = Math.max(0, jumpCooldown - dt);

    // Landing after a real airtime (jumps, ramps), for the thud sound and achievements.
    const groundedAfter = vehicle.wheelInfos.some((w) => w.isInContact);
    if (!groundedAfter) airTime += dt;
    else {
      if (airTime > 0.35) {
        const strength = Math.min(1, airTime / 1.2);
        emit({ type: "land", strength });
        burstDust(strength);
        if (!options.reducedMotion) squash.velocity -= 1.6 + strength * 2.2;
      }
      airTime = 0;
    }

    // Auto-reset when flipped for a while, or if the rover somehow leaves the island.
    upsideDownFor = upVec.y < 0.3 ? upsideDownFor + dt : 0;
    const r = Math.hypot(chassis.position.x, chassis.position.z);
    if (upsideDownFor > 1.8 || chassis.position.y < -4 || r > WORLD_RADIUS + 6) respawn();

    // Remember the last good spot: upright, on all four wheels, on land.
    safeTimer += dt;
    if (safeTimer > 1 && upVec.y > 0.9 && vehicle.wheelInfos.every((w) => w.isInContact) && r < WORLD_RADIUS - 3) {
      safeTimer = 0;
      lastSafe.x = chassis.position.x;
      lastSafe.z = chassis.position.z;
      lastSafe.heading = Math.atan2(forward.x, forward.z);
    }

    // Sync visuals with physics.
    chassis.quaternion.vmult(DROP, dropWorld);
    rover.group.position.set(chassis.position.x + dropWorld.x, chassis.position.y + dropWorld.y, chassis.position.z + dropWorld.z);
    rover.group.quaternion.set(chassis.quaternion.x, chassis.quaternion.y, chassis.quaternion.z, chassis.quaternion.w);
    for (let i = 0; i < 4; i++) {
      vehicle.updateWheelTransform(i);
      const t = vehicle.wheelInfos[i].worldTransform;
      rover.wheels[i].position.set(t.position.x, t.position.y, t.position.z);
      rover.wheels[i].quaternion.set(t.quaternion.x, t.quaternion.y, t.quaternion.z, t.quaternion.w);
    }
    // Squash and stretch after landing, settling back with a spring.
    squash.velocity += (-90 * squash.offset - 11 * squash.velocity) * dt;
    squash.offset = THREE.MathUtils.clamp(squash.offset + squash.velocity * dt, -0.22, 0.12);
    rover.group.scale.set(1 - squash.offset * 0.5, 1 + squash.offset, 1 - squash.offset * 0.5);
    // Brighter tail lights on boost and when braking.
    const tailTarget = boosting ? 7 : controls.brake || (throttle < -0.05 && forwardSpeed > 1) ? 6 : 3;
    rover.tail.emissiveIntensity = THREE.MathUtils.lerp(rover.tail.emissiveIntensity, tailTarget, Math.min(1, dt * 8));
    for (const c of crates) {
      c.mesh.position.set(c.body.position.x, c.body.position.y, c.body.position.z);
      c.mesh.quaternion.set(c.body.quaternion.x, c.body.quaternion.y, c.body.quaternion.z, c.body.quaternion.w);
    }

    // Heading on the ground plane, for the camera and dust.
    const flatLen = Math.hypot(forward.x, forward.z) || 1;
    const fx = forward.x / flatLen;
    const fz = forward.z / flatLen;
    if (!options.reducedMotion) emitDust(dt, grounded ? forwardSpeed : 0, fx, fz);
    for (let k = 0; k < 2; k++) {
      const info = vehicle.wheelInfos[k + 2];
      const hit = info.raycastResult.hitPointWorld;
      rearWheels[k].x = hit.x;
      rearWheels[k].y = hit.y;
      rearWheels[k].z = hit.z;
      rearWheels[k].contact = info.isInContact;
    }
    trails.update(elapsed, rearWheels, Math.atan2(fx, fz), forwardSpeed);
    speedLines.update(dt, boosting, Math.abs(forwardSpeed));

    // Camera: chase from a fixed angle, pulling back with speed and widening during boost.
    const px = chassis.position.x;
    const pz = chassis.position.z;
    const py = rover.group.position.y;
    const pitch = THREE.MathUtils.clamp(camBase.pitch + camUser.pitch, 0.2, 1.4);
    const dist = camBase.dist * camUser.zoom;
    cameraOffset.set(
      Math.sin(camUser.yaw) * Math.cos(pitch) * dist,
      Math.sin(pitch) * dist,
      Math.cos(camUser.yaw) * Math.cos(pitch) * dist,
    );
    const zoom = 1 + (Math.abs(forwardSpeed) / BOOST_SPEED) * 0.25;
    desired.set(px + cameraOffset.x * zoom, py + cameraOffset.y * zoom, pz + cameraOffset.z * zoom);
    camera.position.lerp(desired, Math.min(1, 2.6 * dt));
    // Frame the view slightly ahead (up the screen) so signs sit below the top-right buttons;
    // more on narrow screens while a stop's panel covers the bottom of the view.
    const shiftTarget = narrow ? (currentZone ? 6 : 2.5) : 1.5;
    frameShift = THREE.MathUtils.lerp(frameShift, shiftTarget, Math.min(1, 2 * dt));
    const flat = Math.hypot(cameraOffset.x, cameraOffset.z) || 1;
    focus.set(
      px + chassis.velocity.x * 0.3 - (cameraOffset.x / flat) * frameShift,
      py,
      pz + chassis.velocity.z * 0.3 - (cameraOffset.z / flat) * frameShift,
    );
    lookTarget.lerp(focus, Math.min(1, 5 * dt));
    camera.lookAt(lookTarget);
    // Slide the view away from side panels (eased, or instant with reduced motion).
    if (viewShift !== viewShiftTarget) {
      viewShift = options.reducedMotion
        ? viewShiftTarget
        : THREE.MathUtils.lerp(viewShift, viewShiftTarget, Math.min(1, 4 * dt));
      if (Math.abs(viewShift - viewShiftTarget) < 0.5) viewShift = viewShiftTarget;
      if (Math.abs(viewShift) < 0.5) camera.clearViewOffset();
      else camera.setViewOffset(viewW, viewH, viewShift, 0, viewW, viewH);
    }
    const fovTarget = controls.boost && controls.forward && !options.reducedMotion ? 46 : 38;
    if (Math.abs(camera.fov - fovTarget) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, fovTarget, Math.min(1, 4 * dt));
      camera.updateProjectionMatrix();
    }
    sky.position.copy(camera.position);

    // Keep the shadow map centred on the rover for crisp shadows.
    sun.target.position.set(px, 0, pz);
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
    grass.update(elapsed);
    pollen.update(elapsed);

    audio?.engine(Math.min(1, Math.abs(forwardSpeed) / BOOST_SPEED), controls.forward || controls.back);

    const zone = ZONES.find((z) => Math.hypot(px - z.x, pz - z.z) < PAD_RADIUS) ?? null;
    const zoneId = zone ? zone.id : null;
    if (zoneId !== currentZone) {
      currentZone = zoneId;
      onZoneChange(zoneId);
    }
    ZONES.forEach((z, k) => {
      const d = Math.hypot(px - z.x, pz - z.z);
      padState[k].onPad = z.id === zoneId;
      padState[k].nearness = THREE.MathUtils.clamp(1 - (d - PAD_RADIUS) / 8, 0, 1);
    });
    padFx.update(elapsed, dt, padState);

    if (frameHooks.size > 0) {
      const state = readState(forwardSpeed, grounded);
      for (const hook of frameHooks) hook(state, dt, elapsed);
    }
  }

  function readState(speed?: number, grounded?: boolean): WorldState {
    chassis.quaternion.vmult(LOCAL_FORWARD, forward);
    return {
      x: chassis.position.x,
      z: chassis.position.z,
      heading: Math.atan2(forward.x, forward.z),
      speed: speed ?? chassis.velocity.dot(forward),
      zone: currentZone,
      y: chassis.position.y,
      grounded: grounded ?? vehicle.wheelInfos.some((w) => w.isInContact),
    };
  }

  function respawn() {
    upsideDownFor = 0;
    place(lastSafe.x, lastSafe.z, lastSafe.heading);
  }

  /** Safe spots to teleport to: the start, each pad and points around the road. */
  const respawnPoints: Array<{ x: number; z: number; heading: number }> = [
    { x: SPAWN.x, z: SPAWN.z, heading: Math.PI },
    ...ZONES.map((z) => ({ x: z.x, z: z.z, heading: Math.atan2(-z.x, -z.z) })),
    // Road angles between the crate stacks (0.65, 1.95, 3.35, 4.45, 5.6) and ramps (1.3, 3.9).
    ...[0, 0.98, 1.62, 2.65, 3.62, 4.17, 5.02].map((a) => ({
      x: Math.sin(a) * ROAD_MID,
      z: Math.cos(a) * ROAD_MID,
      heading: a + Math.PI / 2,
    })),
  ];

  /* Rendering: High = light bloom + grade + vignette; Medium = grade + vignette; Low = plain render. */
  let composer = null as EffectComposer | null;
  let bloom = null as UnrealBloomPass | null;
  function ensureComposer() {
    if (composer) return;
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.45, 0.45, 0.84);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.addPass(new ShaderPass(GradeShader));
  }
  if (quality !== "low") ensureComposer();
  if (bloom) bloom.enabled = quality === "high";

  function applyEffectsQuality(q: Quality) {
    const pr = renderer.getPixelRatio();
    sun.shadow.radius = shadowRadiusFor(q);
    grass.setQuality(q);
    props.setQuality(q);
    trails.setQuality(q);
    speedLines.setQuality(q, options.reducedMotion);
    pollen.setQuality(q, pr);
    padFx.setQuality(q, pr);
    if (bloom) bloom.enabled = q === "high";
    composer?.setPixelRatio(pr);
  }

  function applyQuality(next: Quality) {
    const prev = quality;
    quality = next;
    renderer.setPixelRatio(pixelRatioFor(next));
    const shadows = next !== "low";
    const size = shadowSizeFor(next);
    if (renderer.shadowMap.enabled !== shadows || sun.shadow.mapSize.x !== size) {
      renderer.shadowMap.enabled = shadows;
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      // Materials compile with or without shadow code, so recompile them.
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.needsUpdate = true;
        }
      });
    }
    if (next !== "low") ensureComposer();
    applyEffectsQuality(next);
    flies.visible = next !== "low";
    dust.visible = next !== "low";
    const scale = renderer.getPixelRatio() * 300;
    dustMat.uniforms.uScale.value = scale;
    flyMat.uniforms.uScale.value = scale;
    if (prev !== next) resize();
  }
  flies.visible = quality !== "low";
  dust.visible = quality !== "low";
  applyEffectsQuality(quality);

  const timer = new THREE.Timer();
  renderer.setAnimationLoop((time) => {
    timer.update(time);
    if (paused) return;
    step(Math.min(timer.getDelta(), 0.05), timer.getElapsed());
    if (composer && quality !== "low") composer.render();
    else renderer.render(scene, camera);
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const { clientWidth: w, clientHeight: h } = parent;
    viewW = w;
    viewH = h;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    bloom?.resolution.set(w, h);
    camera.aspect = w / h;
    // Pull the camera back on narrow screens so more of the island fits.
    narrow = w < 640;
    camBase.pitch = w < 640 ? Math.PI / 4 : Math.atan2(13, 14.5);
    camBase.dist = w < 640 ? Math.hypot(19, 19) : Math.hypot(13, 14.5);
    camera.updateProjectionMatrix();
  }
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
      place(zone.x, zone.z, Math.atan2(-zone.x, -zone.z));
    },
    jump() {
      if (jumpCooldown > 0 || !vehicle.wheelInfos.some((w) => w.isInContact)) return;
      jumpCooldown = 0.8;
      chassis.applyImpulse(new CANNON.Vec3(0, chassis.mass * 9, 0));
      emit({ type: "jump" });
    },
    respawn,
    setAudio(next) {
      audio = next;
    },
    setAnalog(throttle, steer) {
      analog.throttle = THREE.MathUtils.clamp(throttle, -1, 1);
      analog.steer = THREE.MathUtils.clamp(steer, -1, 1);
    },
    setQuality: applyQuality,
    setPaused(next) {
      paused = next;
    },
    unstick() {
      const { x, z } = chassis.position;
      let best = respawnPoints[0];
      let bestD = Infinity;
      for (const p of respawnPoints) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      upsideDownFor = 0;
      place(best.x, best.z, best.heading);
    },
    resetAll() {
      for (const c of crates) {
        c.body.position.copy(c.home);
        c.body.quaternion.set(0, 0, 0, 1);
        c.body.velocity.setZero();
        c.body.angularVelocity.setZero();
        c.body.wakeUp();
      }
      upsideDownFor = 0;
      lastSafe.x = SPAWN.x;
      lastSafe.z = SPAWN.z;
      lastSafe.heading = Math.PI;
      place(SPAWN.x, SPAWN.z, Math.PI);
      camUser.yaw = 0;
      camUser.pitch = 0;
      camUser.zoom = 1;
    },
    placeAt(x, z, heading) {
      upsideDownFor = 0;
      place(x, z, heading);
    },
    orbit(deltaYaw, deltaPitch) {
      camUser.yaw += deltaYaw;
      camUser.pitch = THREE.MathUtils.clamp(camUser.pitch + deltaPitch, 0.2 - camBase.pitch, 1.4 - camBase.pitch);
    },
    zoom(factor) {
      camUser.zoom = THREE.MathUtils.clamp(camUser.zoom * factor, 0.5, 1.8);
    },
    resetCamera() {
      camUser.yaw = 0;
      camUser.pitch = 0;
      camUser.zoom = 1;
    },
    hitTestRover(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObjects([rover.group, ...rover.wheels], true).length > 0;
    },
    getState: () => readState(),
    setCarColor(color) {
      rover.paint.color.setHex(color);
    },
    getRendererName() {
      return renderer.capabilities.isWebGL2 ? "WebGL 2" : "WebGL";
    },
    setViewInset(left, right) {
      viewShiftTarget = (right - left) / 2;
    },
    addFrameHook(hook) {
      frameHooks.add(hook);
      return () => {
        frameHooks.delete(hook);
      };
    },
    addObject(object) {
      scene.add(object);
    },
    removeObject(object) {
      scene.remove(object);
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
