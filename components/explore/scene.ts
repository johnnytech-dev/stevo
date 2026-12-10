import * as THREE from "three";

export type ZoneId = "about" | "projects" | "experience" | "stack" | "contact";
export type Control = "forward" | "back" | "left" | "right";

export interface Zone {
  id: ZoneId;
  label: string;
  color: number;
  x: number;
  z: number;
}

const ZONE_RADIUS = 31;
const PAD_RADIUS = 4.2;
const WORLD_RADIUS = 56;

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

export interface WorldHandle {
  setControl(control: Control, active: boolean): void;
  /** Moves the rover onto a stop (used by the quick-jump buttons). */
  driveTo(id: ZoneId): void;
  dispose(): void;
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

function makeLabel(text: string, color: string, width = 8): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Shrink the font until the text fits inside the canvas with some padding.
    let size = 120;
    ctx.font = `700 ${size}px Inter, system-ui, sans-serif`;
    while (ctx.measureText(text).width > canvas.width - 80 && size > 40) {
      size -= 6;
      ctx.font = `700 ${size}px Inter, system-ui, sans-serif`;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(text, 512, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(width, width / 4, 1);
  return sprite;
}

function buildRover(): { group: THREE.Group; wheels: THREE.Mesh[]; body: THREE.Group } {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const paint = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.35, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.1, metalness: 0.6 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 2 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1.5 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 2.8), paint);
  chassis.position.y = 0.75;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.6, 1.4), glass);
  cabin.position.set(0, 1.3, -0.2);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.5), paint);
  roof.position.set(0, 1.66, -0.2);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, 0.2), dark);
  bumper.position.set(0, 0.55, 1.45);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9), dark);
  antenna.position.set(0.55, 2.1, -0.7);
  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.09), lamp);
  antennaTip.position.set(0.55, 2.55, -0.7);

  for (const side of [-0.55, 0.55]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.06), lamp);
    head.position.set(side, 0.85, 1.41);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.15, 0.06), tail);
    back.position.set(side, 0.85, -1.41);
    body.add(head, back);
  }
  body.add(chassis, cabin, roof, bumper, antenna, antennaTip);
  body.traverse((obj) => {
    if (obj instanceof THREE.Mesh) obj.castShadow = true;
  });

  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.35, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const tyre = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  for (const [x, z] of [
    [-0.95, 0.95],
    [0.95, 0.95],
    [-0.95, -0.95],
    [0.95, -0.95],
  ]) {
    const wheel = new THREE.Mesh(wheelGeo, tyre);
    wheel.position.set(x, 0.42, z);
    wheel.castShadow = true;
    wheels.push(wheel);
    group.add(wheel);
  }
  return { group, wheels, body };
}

export function createWorld(
  canvas: HTMLCanvasElement,
  onZoneChange: (id: ZoneId | null) => void,
  options: { reducedMotion: boolean },
): WorldHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020617);
  scene.fog = new THREE.Fog(0x020617, 45, 110);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 250);
  const cameraOffset = new THREE.Vector3(0, 23, 21);

  // Lighting: cool moonlight for a night palette.
  scene.add(new THREE.HemisphereLight(0x67e8f9, 0x0f172a, 1.5));
  const moon = new THREE.DirectionalLight(0xe0f2fe, 1.6);
  moon.position.set(-25, 40, 20);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  const shadowCam = moon.shadow.camera;
  shadowCam.left = -60;
  shadowCam.right = 60;
  shadowCam.top = 60;
  shadowCam.bottom = -60;
  shadowCam.far = 120;
  scene.add(moon);

  // Island and surrounding water.
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(160, 64),
    new THREE.MeshStandardMaterial({ color: 0x041528, roughness: 0.3, metalness: 0.4 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.6;
  scene.add(water);

  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(WORLD_RADIUS + 3, WORLD_RADIUS + 6, 1.2, 72),
    new THREE.MeshStandardMaterial({ color: 0x13263a, roughness: 1 }),
  );
  island.position.y = -0.6;
  island.receiveShadow = true;
  scene.add(island);

  const grid = new THREE.PolarGridHelper(WORLD_RADIUS, 16, 10, 96, 0x155e75, 0x0e3a4a);
  grid.position.y = 0.01;
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.35;
  scene.add(grid);

  // Ring road with glowing lane markers.
  const road = new THREE.Mesh(
    new THREE.RingGeometry(20, 24.5, 96),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }),
  );
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.02;
  road.receiveShadow = true;
  scene.add(road);

  const markerMat = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 1.2 });
  const markerGeo = new THREE.BoxGeometry(0.25, 0.04, 1.2);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const marker = new THREE.Mesh(markerGeo, markerMat);
    marker.position.set(Math.sin(a) * 22.25, 0.05, Math.cos(a) * 22.25);
    marker.rotation.y = a + Math.PI / 2;
    scene.add(marker);
  }

  // Centrepiece: plinth with a floating wireframe crystal and the name label.
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.8, 1.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }),
  );
  plinth.position.y = 0.6;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  scene.add(plinth);
  const crystal = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.8, 0),
    new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.8, wireframe: true }),
  );
  crystal.position.y = 4;
  scene.add(crystal);
  const nameLabel = makeLabel("Onyango John Steven", "#22d3ee", 12);
  nameLabel.position.set(0, 5.6, 2);
  scene.add(nameLabel);

  const colliders: Array<{ x: number; z: number; r: number }> = [{ x: 0, z: 0, r: 3.8 }];

  // Stops: glowing pad, light beacon and floating label.
  const beacons: THREE.Mesh[] = [];
  for (const zone of ZONES) {
    const color = new THREE.Color(zone.color);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(PAD_RADIUS, PAD_RADIUS, 0.2, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: color, emissiveIntensity: 0.25 }),
    );
    pad.position.set(zone.x, 0.1, zone.z);
    pad.receiveShadow = true;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(PAD_RADIUS, 0.12, 8, 64),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(zone.x, 0.22, zone.z);
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 14, 16, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }),
    );
    beacon.position.set(zone.x, 7, zone.z);
    beacons.push(beacon);
    const label = makeLabel(zone.label, `#${color.getHexString()}`);
    label.position.set(zone.x, 4.2, zone.z);
    scene.add(pad, ring, beacon, label);
  }

  // Scenery: trees and rocks kept clear of the road, stops, centre and spawn point.
  const rand = mulberry32(2026);
  const leaf = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.9, flatShading: true });
  const trunk = new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 1 });
  const rock = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 1, flatShading: true });
  const coneGeo = new THREE.ConeGeometry(1.2, 3, 7);
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.25, 1);
  const rockGeo = new THREE.DodecahedronGeometry(0.8, 0);
  let placed = 0;
  for (let attempt = 0; attempt < 600 && placed < 70; attempt++) {
    const r = 6 + rand() * (WORLD_RADIUS - 8);
    const a = rand() * Math.PI * 2;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (r > 18.5 && r < 26) continue;
    if (Math.hypot(x, z - 10) < 5) continue;
    if (ZONES.some((zone) => Math.hypot(x - zone.x, z - zone.z) < PAD_RADIUS + 3.5)) continue;
    if (colliders.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 2)) continue;

    const scale = 0.7 + rand() * 0.7;
    if (rand() < 0.75) {
      const tree = new THREE.Group();
      const t = new THREE.Mesh(trunkGeo, trunk);
      t.position.y = 0.5;
      const c = new THREE.Mesh(coneGeo, leaf);
      c.position.y = 2.4;
      tree.add(t, c);
      tree.scale.setScalar(scale);
      tree.position.set(x, 0, z);
      tree.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.castShadow = true;
      });
      scene.add(tree);
      colliders.push({ x, z, r: 0.9 * scale });
    } else {
      const stone = new THREE.Mesh(rockGeo, rock);
      stone.scale.setScalar(scale);
      stone.position.set(x, 0.3 * scale, z);
      stone.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      stone.castShadow = true;
      scene.add(stone);
      colliders.push({ x, z, r: 0.8 * scale });
    }
    placed++;
  }

  // Rover and driving state.
  const rover = buildRover();
  scene.add(rover.group);
  const state = { x: 0, z: 10, heading: Math.PI, speed: 0 };
  const controls: Record<Control, boolean> = { forward: false, back: false, left: false, right: false };
  let currentZone: ZoneId | null = null;

  camera.position.set(state.x + cameraOffset.x, cameraOffset.y, state.z + cameraOffset.z);
  const lookTarget = new THREE.Vector3(state.x, 0, state.z);
  const desired = new THREE.Vector3();
  const roverPos = new THREE.Vector3();

  function step(dt: number, elapsed: number) {
    const ACCEL = 20;
    const BRAKE = 34;
    const MAX_SPEED = 17;
    const MAX_REVERSE = -7;

    if (controls.forward) state.speed += (state.speed < 0 ? BRAKE : ACCEL) * dt;
    if (controls.back) state.speed -= (state.speed > 0 ? BRAKE : ACCEL) * dt;
    if (!controls.forward && !controls.back) state.speed -= state.speed * Math.min(1, 2.2 * dt);
    state.speed = THREE.MathUtils.clamp(state.speed, MAX_REVERSE, MAX_SPEED);

    const steer = (controls.left ? 1 : 0) - (controls.right ? 1 : 0);
    const grip = THREE.MathUtils.clamp(state.speed / 6, -1, 1);
    state.heading += steer * 2.3 * grip * dt;

    state.x += Math.sin(state.heading) * state.speed * dt;
    state.z += Math.cos(state.heading) * state.speed * dt;

    const dist = Math.hypot(state.x, state.z);
    if (dist > WORLD_RADIUS) {
      state.x *= WORLD_RADIUS / dist;
      state.z *= WORLD_RADIUS / dist;
      state.speed *= 0.4;
    }
    for (const c of colliders) {
      const dx = state.x - c.x;
      const dz = state.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + 1.2;
      if (d < min && d > 0.0001) {
        state.x = c.x + (dx / d) * min;
        state.z = c.z + (dz / d) * min;
        state.speed *= 0.6;
      }
    }

    rover.group.position.set(state.x, 0, state.z);
    rover.group.rotation.y = state.heading;
    // Body leans into turns and bobs slightly while moving.
    const lean = options.reducedMotion ? 0 : -steer * grip * 0.08;
    rover.body.rotation.z = THREE.MathUtils.lerp(rover.body.rotation.z, lean, 0.15);
    rover.body.position.y = options.reducedMotion ? 0 : Math.abs(state.speed) > 1 ? Math.sin(elapsed * 25) * 0.02 : 0;
    for (const wheel of rover.wheels) wheel.rotation.x += (state.speed * dt) / 0.42;

    desired.set(state.x + cameraOffset.x, cameraOffset.y, state.z + cameraOffset.z);
    camera.position.lerp(desired, Math.min(1, 4 * dt));
    roverPos.set(state.x, 0, state.z);
    lookTarget.lerp(roverPos, Math.min(1, 6 * dt));
    camera.lookAt(lookTarget);

    if (!options.reducedMotion) {
      crystal.rotation.y = elapsed * 0.5;
      crystal.position.y = 4 + Math.sin(elapsed * 1.5) * 0.3;
      beacons.forEach((b, i) => {
        (b.material as THREE.MeshBasicMaterial).opacity = 0.1 + Math.sin(elapsed * 2 + i) * 0.04;
      });
    }

    const zone = ZONES.find((z) => Math.hypot(state.x - z.x, state.z - z.z) < PAD_RADIUS) ?? null;
    const zoneId = zone ? zone.id : null;
    if (zoneId !== currentZone) {
      currentZone = zoneId;
      onZoneChange(zoneId);
    }
  }

  const timer = new THREE.Timer();
  renderer.setAnimationLoop((time) => {
    timer.update(time);
    step(Math.min(timer.getDelta(), 0.05), timer.getElapsed());
    renderer.render(scene, camera);
  });

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    const { clientWidth: w, clientHeight: h } = parent;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Pull the camera back on narrow screens so more of the island fits.
    cameraOffset.set(0, w < 640 ? 30 : 23, w < 640 ? 26 : 21);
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
      state.heading = Math.atan2(-zone.x, -zone.z);
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of materials) {
            if ("map" in m && m.map instanceof THREE.Texture) m.map.dispose();
            m.dispose();
          }
        }
      });
      renderer.dispose();
    },
  };
}
