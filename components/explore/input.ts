import type { WorldHandle } from "./scene";

/* ------------------------------------------------------------------ */
/* Pointer: mouse drag/wheel camera, touch joystick, pinch and tap     */
/* ------------------------------------------------------------------ */

interface PointerOptions {
  /** Called when a touch taps the rover (jump). */
  onTapRover: () => void;
  /** Called on any input, so audio can start after the first gesture. */
  onGesture: () => void;
  /** Optional element moved to show the virtual joystick under the finger. */
  joystick?: HTMLElement | null;
  joystickKnob?: HTMLElement | null;
}

const JOYSTICK_RANGE = 60; // px from the touch origin for full input
const ORBIT_SPEED = 0.006; // radians per px

/**
 * Camera and touch controls on the 3D canvas:
 * - mouse: drag to rotate the camera, wheel to zoom;
 * - one finger: virtual joystick (up/down = throttle, left/right = steer); a quick tap on the rover jumps;
 * - two fingers: drag to rotate the camera, pinch to zoom.
 */
export function attachPointerControls(canvas: HTMLCanvasElement, world: WorldHandle, opts: PointerOptions): () => void {
  const touches = new Map<number, { x: number; y: number; startX: number; startY: number; t: number }>();
  let mouse: { id: number; x: number; y: number } | null = null;
  let joystickId: number | null = null;
  let pinch: { dist: number; midX: number; midY: number } | null = null;

  const showJoystick = (x: number, y: number) => {
    if (!opts.joystick) return;
    opts.joystick.style.transform = `translate(${x}px, ${y}px)`;
    opts.joystick.hidden = false;
  };
  const moveKnob = (dx: number, dy: number) => {
    if (opts.joystickKnob) opts.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const hideJoystick = () => {
    if (opts.joystick) opts.joystick.hidden = true;
    moveKnob(0, 0);
  };

  const twoFinger = () => {
    const [a, b] = [...touches.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2 };
  };

  const endJoystick = () => {
    joystickId = null;
    world.setAnalog(0, 0);
    hideJoystick();
  };

  const down = (e: PointerEvent) => {
    opts.onGesture();
    if (e.pointerType === "mouse") {
      if (e.button !== 0) return;
      mouse = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, t: performance.now() });
    if (touches.size === 1) {
      joystickId = e.pointerId;
      showJoystick(e.clientX, e.clientY);
    } else if (touches.size === 2) {
      endJoystick();
      pinch = twoFinger();
    }
  };

  const move = (e: PointerEvent) => {
    if (mouse && e.pointerId === mouse.id) {
      world.orbit(-(e.clientX - mouse.x) * ORBIT_SPEED, (e.clientY - mouse.y) * ORBIT_SPEED);
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      return;
    }
    const t = touches.get(e.pointerId);
    if (!t) return;
    t.x = e.clientX;
    t.y = e.clientY;
    if (e.pointerId === joystickId) {
      let dx = t.x - t.startX;
      let dy = t.y - t.startY;
      const len = Math.hypot(dx, dy);
      if (len > JOYSTICK_RANGE) {
        dx = (dx / len) * JOYSTICK_RANGE;
        dy = (dy / len) * JOYSTICK_RANGE;
      }
      moveKnob(dx, dy);
      // Small dead zone so a tap doesn't nudge the rover.
      const dead = (v: number) => (Math.abs(v) < 0.15 ? 0 : v);
      world.setAnalog(dead(-dy / JOYSTICK_RANGE), dead(-dx / JOYSTICK_RANGE));
    } else if (pinch && touches.size === 2) {
      const next = twoFinger();
      if (next.dist > 0 && pinch.dist > 0) world.zoom(pinch.dist / next.dist);
      world.orbit(-(next.midX - pinch.midX) * ORBIT_SPEED, (next.midY - pinch.midY) * ORBIT_SPEED);
      pinch = next;
    }
  };

  const up = (e: PointerEvent) => {
    if (mouse && e.pointerId === mouse.id) {
      mouse = null;
      return;
    }
    const t = touches.get(e.pointerId);
    if (!t) return;
    touches.delete(e.pointerId);
    const tap = performance.now() - t.t < 300 && Math.hypot(t.x - t.startX, t.y - t.startY) < 12;
    if (e.pointerId === joystickId) {
      endJoystick();
      if (tap && e.type === "pointerup" && world.hitTestRover(e.clientX, e.clientY)) opts.onTapRover();
    }
    if (touches.size < 2) pinch = null;
  };

  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    world.zoom(Math.exp(e.deltaY * 0.001));
  };

  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", wheel, { passive: false });
  return () => {
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointercancel", up);
    canvas.removeEventListener("wheel", wheel);
    world.setAnalog(0, 0);
  };
}

/* ------------------------------------------------------------------ */
/* Gamepad (standard mapping)                                          */
/* ------------------------------------------------------------------ */

interface GamepadActions {
  jump: () => void;
  /** A: open or close the stop the rover is on or next to. */
  interact: () => void;
  /** A while a panel is open: close it. */
  exit: () => void;
  honk: () => void;
  /** Select / Back: put the rover back on its wheels. */
  reset: () => void;
  /** Start: pause or resume. */
  togglePause: () => void;
  /** Called the first time the brake is used (for the achievement). */
  onBrake: () => void;
  onGesture: () => void;
  /** True while a panel is open or the game is paused: driving input is ignored. */
  isBlocked: () => boolean;
  /** True when the player chose RT to accelerate and LT to reverse. */
  swapTriggers: () => boolean;
}

/** Standard-mapping button indices. */
const PAD = { A: 0, B: 1, X: 2, Y: 3, LT: 6, RT: 7, SELECT: 8, START: 9, L3: 10 } as const;

/**
 * Polls connected gamepads with the standard layout:
 * left stick steer · LT accelerate · RT reverse (swappable) · right stick camera ·
 * B boost (hold) · Y jump · X brake (hold) · A interact / close · L3 honk · Select reset · Start pause.
 */
export function attachGamepad(world: WorldHandle, actions: GamepadActions): () => void {
  let frame = 0;
  let previous: boolean[] = [];
  let active = false;
  const pads = (): Gamepad[] => {
    try {
      return [...navigator.getGamepads()].filter((p): p is Gamepad => !!p && p.connected);
    } catch {
      return []; // Blocked by a permissions policy.
    }
  };
  const release = () => {
    if (active) world.setAnalog(0, 0);
    active = false;
    world.setControl("brake", false);
    world.setControl("boost", false);
  };

  const poll = () => {
    frame = requestAnimationFrame(poll);
    const pad = pads()[0];
    if (!pad) return;
    const pressed = pad.buttons.map((b) => b.pressed);
    const justPressed = (i: number) => pressed[i] && !previous[i];
    const changed = (i: number) => !!pressed[i] !== !!previous[i];
    if (pressed.some(Boolean)) actions.onGesture();

    if (justPressed(PAD.START)) actions.togglePause();
    const blocked = actions.isBlocked();
    if (blocked) {
      if (justPressed(PAD.A)) actions.exit();
      release();
      previous = pressed;
      return;
    }

    const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : v);
    const steer = -dz(pad.axes[0] ?? 0);
    const lt = pad.buttons[PAD.LT]?.value ?? 0;
    const rt = pad.buttons[PAD.RT]?.value ?? 0;
    const throttle = actions.swapTriggers() ? rt - lt : lt - rt;
    const using = Math.abs(steer) > 0 || Math.abs(throttle) > 0.05;
    if (using || active) world.setAnalog(throttle, steer);
    active = using;

    if (changed(PAD.X)) {
      world.setControl("brake", !!pressed[PAD.X]);
      if (pressed[PAD.X]) actions.onBrake();
    }
    if (changed(PAD.B)) world.setControl("boost", !!pressed[PAD.B]);
    if (justPressed(PAD.Y)) actions.jump();
    if (justPressed(PAD.A)) actions.interact();
    if (justPressed(PAD.L3)) actions.honk();
    if (justPressed(PAD.SELECT)) actions.reset();

    const camX = dz(pad.axes[2] ?? 0);
    const camY = dz(pad.axes[3] ?? 0);
    if (camX || camY) world.orbit(-camX * 0.04, camY * 0.03);
    previous = pressed;
  };

  const start = () => {
    if (!frame) frame = requestAnimationFrame(poll);
  };
  window.addEventListener("gamepadconnected", start);
  if (pads().length > 0) start();

  return () => {
    window.removeEventListener("gamepadconnected", start);
    cancelAnimationFrame(frame);
  };
}
