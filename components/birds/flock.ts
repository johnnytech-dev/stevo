// Runs the decorative bird flock on a transparent, fixed canvas over the /classic page.
// Loaded lazily by BirdsLayer; everything here is torn down by the returned dispose().
import * as THREE from "three";
import { createBird, type Bird, type BirdStyle } from "./birdMesh";

export interface FlockOptions {
  /** Element whose box (plus its next two siblings) the birds circle: the name and title. */
  heroSelector: string;
  /** Sections that trigger a bird crossing when the visitor scrolls into them. */
  sectionSelector: string;
}

export interface FlockHandle {
  dispose: () => void;
}

interface Flyer {
  bird: Bird;
  kind: "hero" | "cross";
  seed: number;
  speed: number;
  dir: number;
  size: number;
  rx: number;
  ry: number;
  lift: number;
  phase: number;
  flap: number;
  flapRate: number;
  heading: number;
  x: number;
  y: number;
  // crossing state
  active: boolean;
  start: number;
  duration: number;
  y0: number;
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const TAU = Math.PI * 2;
const CROSS_COOLDOWN = 7;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerpAngle = (a: number, b: number, t: number) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
};

export function startFlock(canvas: HTMLCanvasElement, options: FlockOptions): FlockHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

  const scene = new THREE.Scene();
  // Orthographic camera in CSS pixels: x right, y down (negated), so birds can follow DOM boxes.
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -1000, 1000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(0.4, 0.8, 1);
  scene.add(sun);

  let w = 1;
  let h = 1;
  const small = window.innerWidth < 640;
  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.right = w;
    camera.bottom = -h;
    camera.updateProjectionMatrix();
    dirty = true;
  };

  // Fewer, smaller birds on phones: one circling the name, one for crossings.
  const heroStyles: BirdStyle[] = small ? ["flamingo"] : ["flamingo", "stork", "parrot"];
  const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
  const flyers: Flyer[] = [];
  const makeFlyer = (style: BirdStyle, kind: Flyer["kind"], i: number, n: number): Flyer => {
    const bird = createBird(style);
    scene.add(bird.group);
    return {
      bird,
      kind,
      seed: Math.random() * 100,
      speed: rand(0.2, 0.3),
      dir: Math.random() < 0.5 ? -1 : 1,
      size: kind === "cross" ? (small ? 30 : 34) : small ? 34 : [46, 40, 36][i % 3],
      rx: rand(0.75, 1.05),
      ry: rand(0.8, 1.1),
      lift: [0, 22, -14][i % 3],
      phase: (i / Math.max(1, n)) * TAU,
      flap: Math.random() * TAU,
      flapRate: rand(7, 9.5),
      heading: 0,
      x: -200,
      y: -200,
      active: false,
      start: 0,
      duration: 1,
      y0: 0,
    };
  };
  heroStyles.forEach((style, i) => flyers.push(makeFlyer(style, "hero", i, heroStyles.length)));
  const crosser = makeFlyer(small ? "stork" : "parrot", "cross", 0, 1);
  flyers.push(crosser);

  // Where the name and title are, re-measured after scroll or resize.
  let hero: Box | null = null;
  let columnRight = 0;
  let dirty = true;
  const measure = () => {
    dirty = false;
    const el = document.querySelector(options.heroSelector);
    if (!el) {
      hero = null;
      return;
    }
    const r = el.getBoundingClientRect();
    const box: Box = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    let next = el.nextElementSibling;
    for (let i = 0; i < 2 && next; i++, next = next.nextElementSibling) {
      const q = next.getBoundingClientRect();
      box.left = Math.min(box.left, q.left);
      box.right = Math.max(box.right, q.right);
      box.bottom = Math.max(box.bottom, q.bottom);
    }
    hero = box;
    // On wide layouts the intro is its own column: keep the birds inside it, off the body text.
    const column = el.closest("header")?.getBoundingClientRect();
    columnRight = column && w >= 1024 ? column.right : w;
  };

  let clock = 0;
  let lastCross = -CROSS_COOLDOWN;
  const launchCrossing = () => {
    if (crosser.active || clock - lastCross < CROSS_COOLDOWN) return;
    lastCross = clock;
    crosser.active = true;
    crosser.start = clock;
    crosser.dir = Math.random() < 0.5 ? -1 : 1;
    crosser.duration = (w + 160) / rand(150, 190);
    crosser.y0 = h * rand(0.06, 0.12);
    wake();
  };

  const updateHero = (f: Flyer, dt: number): number => {
    if (!hero) return 0;
    const width = hero.right - hero.left;
    const u = clock * f.speed * f.dir + f.phase;
    const rx = clamp(width * 0.45, 80, 230) * f.rx;
    const ry = 46 * f.ry;
    const cx = hero.left + Math.min(width, 520) * 0.5;
    const cy = hero.top - 58 + f.lift;
    const x = cx + rx * Math.sin(u) + 12 * Math.sin(u * 2.3 + f.seed);
    const y = cy + ry * Math.sin(2 * u) * 0.5 + 9 * Math.sin(u * 1.3 + f.seed * 2);
    steer(f, clamp(x, 14, columnRight - 14), y, dt);
    // Fade out as the intro scrolls away, so birds never hang over the body text.
    return clamp((hero.bottom + 40) / 160, 0, 1) * clamp((h - hero.top) / 120, 0, 1);
  };

  const updateCrossing = (f: Flyer, dt: number): number => {
    if (!f.active) return 0;
    const t = (clock - f.start) / f.duration;
    if (t >= 1) {
      f.active = false;
      return 0;
    }
    const span = w + 160;
    const x = f.dir > 0 ? -80 + t * span : w + 80 - t * span;
    const y = f.y0 - 24 * Math.sin(t * Math.PI) + 6 * Math.sin(clock * 1.7 + f.seed);
    steer(f, x, y, dt);
    return 0.8 * Math.min(1, t * 6, (1 - t) * 6);
  };

  const steer = (f: Flyer, x: number, y: number, dt: number) => {
    const dx = x - f.x;
    const dy = y - f.y;
    if (f.x < -150 || Math.hypot(dx, dy) > 200) {
      // First placement or a jump (resize): snap instead of turning.
      f.heading = Math.atan2(-dy, dx || f.dir);
    } else if (dx * dx + dy * dy > 0.0001) {
      f.heading = lerpAngle(f.heading, Math.atan2(-dy, dx), 1 - Math.exp(-6 * dt));
    }
    f.x = x;
    f.y = y;
  };

  let raf = 0;
  let running = false;
  let onScreen = true;
  let last = 0;
  let fadeIn = 0;

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    clock += dt;
    fadeIn = Math.min(1, fadeIn + dt / 1.5);
    if (dirty) measure();

    let anyVisible = false;
    for (const f of flyers) {
      const alpha = (f.kind === "hero" ? updateHero(f, dt) : updateCrossing(f, dt)) * fadeIn;
      const visible = alpha > 0.01;
      f.bird.group.visible = visible;
      if (!visible) continue;
      anyVisible = true;
      // Flap, with occasional glides.
      const amp = 0.35 + 0.65 * THREE.MathUtils.smoothstep(0.5 + 0.5 * Math.sin(clock * 0.37 + f.seed), 0.15, 0.6);
      f.flap += dt * f.flapRate * (0.6 + 0.4 * amp);
      const s = Math.sin(f.flap);
      f.bird.setFlap(Math.max(0, s) * amp + (1 - amp) * 0.15, Math.max(0, -s) * amp);
      f.bird.material.opacity = 0.92 * alpha;
      f.bird.group.position.set(f.x, -f.y, f.size);
      f.bird.group.rotation.z = f.heading;
      f.bird.group.scale.setScalar(f.size);
    }
    renderer.render(scene, camera);

    // Nothing to show (intro scrolled away, no crossing): stop until the next scroll or crossing.
    if (!anyVisible && fadeIn >= 1) {
      running = false;
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  function wake() {
    if (running || document.hidden || !onScreen) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  const sleep = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  const onScroll = () => {
    dirty = true;
    wake();
  };
  const onResize = () => {
    resize();
    wake();
  };
  const onVisibility = () => (document.hidden ? sleep() : wake());

  const canvasObserver = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    if (onScreen) wake();
    else sleep();
  });
  canvasObserver.observe(canvas);

  // A bird crosses the sky when the visitor scrolls into a new section.
  let seenFirst = false;
  let currentSection = "";
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting || e.target.id === currentSection) continue;
        currentSection = e.target.id;
        if (seenFirst) launchCrossing();
      }
      seenFirst = true;
    },
    { rootMargin: "-45% 0px -50% 0px" },
  );
  document.querySelectorAll(options.sectionSelector).forEach((s) => sectionObserver.observe(s));

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);
  resize();
  wake();

  return {
    dispose() {
      sleep();
      canvasObserver.disconnect();
      sectionObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      for (const f of flyers) {
        scene.remove(f.bird.group);
        f.bird.dispose();
      }
      renderer.dispose();
    },
  };
}
