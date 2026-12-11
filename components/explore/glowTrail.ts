import * as THREE from "three";
import type { Quality, WorldHandle } from "./scene";

/**
 * Cosmetic reward: soft glowing dots left behind the car while it moves, in the car's paint colour.
 * One draw call (THREE.Points, additive blending). Fewer, shorter-lived dots on Low quality.
 */
export interface GlowTrail {
  setEnabled(enabled: boolean): void;
  setColor(hex: number): void;
  setQuality(quality: Quality): void;
  dispose(): void;
}

const MAX = 120;

export function createGlowTrail(world: WorldHandle, opts: { pixelRatio: number; reducedMotion: boolean }): GlowTrail {
  const positions = new Float32Array(MAX * 3);
  const births = new Float32Array(MAX).fill(-100);
  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  const birthAttr = new THREE.BufferAttribute(births, 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", posAttr);
  geometry.setAttribute("aBirth", birthAttr);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uLife: { value: opts.reducedMotion ? 0.45 : 0.8 },
      uColor: { value: new THREE.Color(0x22d3ee) },
      uSize: { value: 26 * Math.min(opts.pixelRatio, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aBirth;
      uniform float uTime;
      uniform float uLife;
      uniform float uSize;
      varying float vAlpha;
      void main() {
        float age = (uTime - aBirth) / uLife;
        vAlpha = age < 0.0 || age > 1.0 ? 0.0 : (1.0 - age);
        vec4 mv = modelViewMatrix * vec4(position + vec3(0.0, age * 0.4, 0.0), 1.0);
        gl_PointSize = vAlpha <= 0.0 ? 0.0 : uSize * (0.5 + 0.5 * vAlpha) / max(1.0, -mv.z) * 6.0;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float glow = smoothstep(0.5, 0.0, d);
        if (glow * vAlpha < 0.01) discard;
        gl_FragColor = vec4(uColor * 1.4, glow * vAlpha * 0.7);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  world.addObject(points);

  let enabled = false;
  let cursor = 0;
  let max = MAX;
  let interval = 0.025;
  let sinceSpawn = 0;

  const unhook = world.addFrameHook((state, dt, elapsed) => {
    material.uniforms.uTime.value = elapsed;
    if (!enabled) return;
    sinceSpawn += dt;
    if (Math.abs(state.speed) < 2 || sinceSpawn < interval) return;
    sinceSpawn = 0;
    // Behind the car: heading 0 faces +z.
    const dir = Math.sign(state.speed) || 1;
    const back = 1.25 * dir;
    const i = cursor;
    cursor = (cursor + 1) % max;
    positions[i * 3] = state.x - Math.sin(state.heading) * back;
    positions[i * 3 + 1] = state.y + 0.1;
    positions[i * 3 + 2] = state.z - Math.cos(state.heading) * back;
    births[i] = elapsed;
    posAttr.needsUpdate = true;
    birthAttr.needsUpdate = true;
  });

  return {
    setEnabled(next) {
      enabled = next;
      points.visible = next;
      if (!next) {
        births.fill(-100);
        birthAttr.needsUpdate = true;
      }
    },
    setColor(hex) {
      material.uniforms.uColor.value.setHex(hex);
    },
    setQuality(quality) {
      max = quality === "low" ? 40 : MAX;
      interval = quality === "low" ? 0.05 : 0.025;
      cursor %= max;
      geometry.setDrawRange(0, max);
    },
    dispose() {
      unhook();
      world.removeObject(points);
      geometry.dispose();
      material.dispose();
    },
  };
}
