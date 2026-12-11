import * as THREE from "three";
import type { WorldHandle } from "./scene";

export interface Guide {
  /** Points the arrow at a spot; null hides it. */
  setTarget(target: { x: number; z: number; color: number } | null): void;
  dispose(): void;
}

/**
 * A floating arrow above the rover that points to the stop picked on the map.
 * Calls onArrive (and hides itself) when the rover gets there.
 */
export function createGuide(world: WorldHandle, onArrive: () => void, arriveRadius: number): Guide {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false });
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 16), material);
  head.rotation.x = Math.PI / 2; // point along +z
  head.position.z = 0.9;
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 10), material);
  tail.rotation.x = Math.PI / 2;
  tail.position.z = 0.1;
  group.add(head, tail);
  group.scale.setScalar(1.6);
  head.renderOrder = 10;
  tail.renderOrder = 10;
  group.visible = false;
  world.addObject(group);

  let target: { x: number; z: number } | null = null;

  const unhook = world.addFrameHook((state, _dt, elapsed) => {
    if (!target) return;
    const dx = target.x - state.x;
    const dz = target.z - state.z;
    if (Math.hypot(dx, dz) < arriveRadius) {
      target = null;
      group.visible = false;
      onArrive();
      return;
    }
    group.position.set(state.x, state.y + 2.4 + Math.sin(elapsed * 3) * 0.12, state.z);
    group.rotation.y = Math.atan2(dx, dz);
  });

  return {
    setTarget(next) {
      target = next ? { x: next.x, z: next.z } : null;
      if (next) material.color.setHex(next.color);
      group.visible = !!next;
    },
    dispose() {
      unhook();
      world.removeObject(group);
      head.geometry.dispose();
      tail.geometry.dispose();
      material.dispose();
    },
  };
}
