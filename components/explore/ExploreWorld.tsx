"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronsUp,
  Flag,
  Hand,
  Home,
  LifeBuoy,
  MapIcon,
  MessageCircle,
  RotateCcw,
  Play,
  Settings as SettingsIcon,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { profile } from "@/data/profile";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import type { GuideSection } from "@/lib/guide";
import type { VoiceAction } from "../voice/commands";
import { VoiceControl } from "../voice/VoiceControl";
import type { LibraryCredit } from "@/lib/credits";
import {
  ACHIEVEMENTS,
  CAR_COLORS,
  EMPTY_PROGRESS,
  colorFor,
  formatLap,
  isColorUnlocked,
  isTrailUnlocked,
  loadProgress,
  saveProgress,
  type AchievementId,
  type CarColor,
  type Progress,
} from "./achievements";
import type { RoverAudio } from "./audio";
import type { Circuit, CircuitSnapshot } from "./circuit";
import type { GlowTrail } from "./glowTrail";
import type { Guide } from "./guide";
import { attachGamepad, attachPointerControls } from "./input";
import { LoadingBar, LoadingScreen } from "./LoadingScreen";
import { INTRO_TEXT } from "./intro";
import type { PanelId } from "./OptionsMenu";
import type { Control, Quality, WorldEvent, WorldHandle } from "./scene";
import { DEFAULT_SETTINGS, detectQuality, loadSettings, lowerQuality, saveSettings, type Settings } from "./settings";
import { Dialog } from "./ui/Dialog";
import { ZoneContent } from "./ZonePanel";
import { ZONES, type ZoneId } from "./zones";

/** The AI guide chat is downloaded only when it is first opened. */
const GuidePanel = dynamic(() => import("../guide/GuidePanel").then((m) => m.GuidePanel), {
  ssr: false,
  loading: () => (
    <p className="fixed bottom-40 left-4 z-10 rounded-lg bg-slate-950/85 px-3 py-2 text-sm text-slate-300 sm:bottom-20 sm:left-6">
      Opening the guide…
    </p>
  ),
});

/* Panels are downloaded the first time they are opened. */
const panelLoading = () => <p className="py-6 text-center text-sm text-slate-400">Loading…</p>;
const OptionsMenu = dynamic(() => import("./OptionsMenu").then((m) => m.OptionsMenu), { ssr: false, loading: panelLoading });
const ControlsPanel = dynamic(() => import("./ControlsPanel").then((m) => m.ControlsPanel), { ssr: false, loading: panelLoading });
const Minimap = dynamic(() => import("./Minimap").then((m) => m.Minimap), { ssr: false, loading: panelLoading });
const AchievementsPanel = dynamic(() => import("./AchievementsPanel").then((m) => m.AchievementsPanel), {
  ssr: false,
  loading: panelLoading,
});
const CircuitPanel = dynamic(() => import("./CircuitPanel").then((m) => m.CircuitPanel), { ssr: false, loading: panelLoading });
const CreditsPanel = dynamic(() => import("./CreditsPanel").then((m) => m.CreditsPanel), { ssr: false, loading: panelLoading });
const HomePanel = dynamic(() => import("./HomePanel").then((m) => m.HomePanel), { ssr: false, loading: panelLoading });

const KEY_MAP: Record<string, Control> = {
  ArrowUp: "forward",
  KeyW: "forward",
  ArrowDown: "back",
  KeyS: "back",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ShiftLeft: "boost",
  ShiftRight: "boost",
  KeyB: "brake",
  ControlLeft: "brake",
  ControlRight: "brake",
};

const ALL_CONTROLS: Control[] = ["forward", "back", "left", "right", "boost", "brake"];

/** How close (world units) the rover must be for Enter to open a stop it isn't parked on. */
const INTERACT_RANGE = 10;

const PANEL_TITLES: Record<PanelId, string> = {
  home: "Home",
  options: "Options",
  controls: "Controls",
  map: "Map",
  achievements: "Achievements",
  circuit: "Circuit",
  credits: "Behind the scene",
  pause: "Paused",
};

/** Panels shown in the wider dialog. */
const WIDE_PANELS: PanelId[] = ["home", "credits", "controls", "achievements"];

/** Closest stop within range of the rover (or the one it is parked on). */
function nearbyZone(state: { x: number; z: number; zone: ZoneId | null }): ZoneId | null {
  if (state.zone) return state.zone;
  let best: ZoneId | null = null;
  let bestD = INTERACT_RANGE;
  for (const z of ZONES) {
    const d = Math.hypot(z.x - state.x, z.z - state.z);
    if (d < bestD) {
      bestD = d;
      best = z.id;
    }
  }
  return best;
}

/** True when keys should go to a form field or button rather than the rover. */
function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/** True when Space/Enter should activate the focused control instead of driving. */
function isActivatable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && /^(BUTTON|A|SUMMARY)$/.test(target.tagName);
}

interface TouchButtonProps {
  control: Control;
  label: string;
  icon: LucideIcon;
  onControl: (control: Control, active: boolean) => void;
}

/** Hold-to-drive button for touch screens. */
function TouchButton({ control, label, icon: Icon, onControl }: TouchButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className="touch-btn"
      onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        onControl(control, true);
      }}
      onPointerUp={() => onControl(control, false)}
      onPointerCancel={() => onControl(control, false)}
    >
      <Icon className="size-6" aria-hidden="true" />
    </button>
  );
}

const hudButton =
  "inline-flex size-11 items-center justify-center rounded-lg bg-slate-950/70 text-slate-100 backdrop-blur hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-400";

interface Toast {
  key: number;
  title: string;
  detail?: string;
}

export function ExploreWorld({ libraries = [], cvAvailable = false }: { libraries?: LibraryCredit[]; cvAvailable?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const joystickRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const zoneHeadingRef = useRef<HTMLHeadingElement>(null);
  const worldRef = useRef<WorldHandle | null>(null);
  const guideRef = useRef<Guide | null>(null);
  const circuitRef = useRef<Circuit | null>(null);
  const audioRef = useRef<RoverAudio | null>(null);
  const audioLoading = useRef<Promise<RoverAudio | null> | null>(null);
  const mutedRef = useRef(false);
  const settingsRef = useRef<Settings>(DEFAULT_SETTINGS);
  const progressRef = useRef<Progress>({ unlocked: {}, seconds: 0 });
  const panelRef = useRef<PanelId | null>(null);
  const startedRef = useRef(false);
  const zonePanelRef = useRef<ZoneId | null>(null);
  const eventRef = useRef<(event: WorldEvent) => void>(() => {});
  const zoneChangeRef = useRef<(id: ZoneId | null) => void>(() => {});
  const focusZonePanel = useRef(false);
  const guideOpenRef = useRef(false);
  const trailRef = useRef<GlowTrail | null>(null);
  const closeZonePanelRef = useRef<() => void>(() => {});

  const [zone, setZone] = useState<ZoneId | null>(null);
  const [dismissed, setDismissed] = useState<ZoneId | null>(null);
  /** A stop opened with Enter while parked next to (not on) its pad. */
  const [forcedZone, setForcedZone] = useState<ZoneId | null>(null);
  const [failed, setFailed] = useState(false);
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [activeQuality, setActiveQuality] = useState<Quality>("high");
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [loading, setLoading] = useState({ progress: 0, label: "Starting" });
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState<Progress>({ unlocked: {}, seconds: 0 });
  const [toast, setToast] = useState<Toast | null>(null);
  const [lap, setLap] = useState<CircuitSnapshot | null>(null);
  const [guideTarget, setGuideTarget] = useState<ZoneId | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  /** Stop the rover is on or next to (for the Interact prompt). */
  const [nearZone, setNearZone] = useState<ZoneId | null>(null);
  const [rendererName, setRendererName] = useState<string | null>(null);
  /** Panels the dialog's back arrow returns to, most recent last. */
  const [panelHistory, setPanelHistory] = useState<PanelId[]>([]);
  /** A question handed to the guide by voice control. */
  const [guideQuestion, setGuideQuestion] = useState<string | null>(null);

  const panelZone = forcedZone ?? (zone && zone !== dismissed ? zone : null);
  const panelInfo = panelZone ? ZONES.find((z) => z.id === panelZone) : undefined;

  useEffect(() => {
    panelRef.current = panel;
    startedRef.current = started;
    zonePanelRef.current = panelZone;
    guideOpenRef.current = guideOpen;
  }, [panel, started, panelZone, guideOpen]);

  /* ---------------------------------------------------------------- */
  /* Sound (loaded lazily after the first interaction)                 */
  /* ---------------------------------------------------------------- */

  const ensureAudio = useCallback((): Promise<RoverAudio | null> => {
    audioRef.current?.resume();
    if (audioLoading.current) return audioLoading.current;
    let ctx: AudioContext;
    try {
      // Created inside the gesture so the browser lets it play; the synth code loads afterwards.
      ctx = new AudioContext();
    } catch {
      audioLoading.current = Promise.resolve(null);
      return audioLoading.current;
    }
    audioLoading.current = import("./audio")
      .then(({ RoverAudio }) => {
        const audio = new RoverAudio(mutedRef.current, ctx);
        audioRef.current = audio;
        worldRef.current?.setAudio(audio);
        if (document.hidden) audio.suspend();
        return audio;
      })
      .catch(() => null);
    return audioLoading.current;
  }, []);

  const playSound = useCallback((play: (audio: RoverAudio) => void) => {
    if (audioRef.current) play(audioRef.current);
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    const next = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    saveSettings(next);
  }, []);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    audioRef.current?.setMuted(next);
    updateSettings({ muted: next });
  }, [updateSettings]);

  /* ---------------------------------------------------------------- */
  /* Achievements                                                      */
  /* ---------------------------------------------------------------- */

  const unlock = useCallback(
    (id: AchievementId) => {
      const current = progressRef.current;
      if (current.unlocked[id]) return;
      const next: Progress = { ...current, unlocked: { ...current.unlocked, [id]: new Date().toISOString() } };
      progressRef.current = next;
      saveProgress(next);
      setProgress(next);
      const achievement = ACHIEVEMENTS.find((a) => a.id === id);
      const color = colorFor(id);
      setToast({
        key: Date.now(),
        title: `Achievement: ${achievement?.title ?? id}`,
        detail: color ? `New car colour unlocked: ${color.label}` : achievement?.description,
      });
      playSound((a) => a.achievement());
    },
    [playSound],
  );

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const honk = useCallback(() => {
    void ensureAudio().then((audio) => audio?.honk());
    unlock("honk");
  }, [ensureAudio, unlock]);

  /** Enter / gamepad A / Interact button: open, or close, the stop the rover is on or next to. */
  const interact = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    const target = nearbyZone(world.getState());
    if (zonePanelRef.current && (zonePanelRef.current === target || !target)) {
      closeZonePanelRef.current();
      return;
    }
    if (!target) return;
    setDismissed(null);
    setForcedZone(target);
    playSound((a) => a.padOpen());
    focusZonePanel.current = true;
  }, [playSound]);

  // On wide screens, slide the 3D view away from side panels (stop panel on the right, guide on the left)
  // so the rover and the stop's sign stay visible. Phones use the camera framing in scene.ts instead.
  useEffect(() => {
    const apply = () => {
      const wide = window.innerWidth >= 640;
      const right = wide && panelZone ? 424 : 0;
      const left = wide && guideOpen ? 404 : 0;
      worldRef.current?.setViewInset(left, right);
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, [panelZone, guideOpen, ready]);

  // Analytics: which pad was opened (no other details).
  useEffect(() => {
    if (panelZone) track("pad-open", { pad: panelZone });
  }, [panelZone]);

  // After Enter opens a stop, move keyboard focus to its panel so it can be read and tabbed through.
  useEffect(() => {
    if (panelZone && focusZonePanel.current) {
      focusZonePanel.current = false;
      zoneHeadingRef.current?.focus();
    }
  }, [panelZone]);

  const closeZonePanel = useCallback(() => {
    if (forcedZone) setForcedZone(null);
    setDismissed(zone);
  }, [forcedZone, zone]);

  useEffect(() => {
    closeZonePanelRef.current = closeZonePanel;
  }, [closeZonePanel]);

  /* ---------------------------------------------------------------- */
  /* World events (kept in refs so the 3D loop always calls the latest) */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    eventRef.current = (event) => {
      switch (event.type) {
        case "jump":
          unlock("jump");
          break;
        case "land":
          playSound((a) => a.land(event.strength));
          if (event.strength > 0.83) unlock("big-air"); // more than a second in the air
          break;
        case "boost":
          unlock("boost");
          break;
        case "crate":
          unlock("crate");
          break;
      }
    };
    zoneChangeRef.current = (id) => {
      setZone(id);
      setDismissed(null);
      setForcedZone(null);
      if (!id) return;
      playSound((a) => a.padOpen());
      unlock(`visit-${id}`);
      const visited = ZONES.every((z) => z.id === id || progressRef.current.unlocked[`visit-${z.id}`]);
      if (visited) unlock("tour");
      setGuideTarget((target) => (target === id ? null : target));
    };
  }, [playSound, unlock]);

  /* ---------------------------------------------------------------- */
  /* World setup: load the engine lazily, build the island, wire inputs */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const cleanups: Array<() => void> = [];

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saved = loadSettings();
    settingsRef.current = saved;
    mutedRef.current = saved.muted;
    progressRef.current = loadProgress();
    const initialQuality: Quality = saved.quality === "auto" ? detectQuality() : saved.quality;
    queueMicrotask(() => {
      setReducedMotion(reduced);
      setSettings(saved);
      setMuted(saved.muted);
      setProgress(progressRef.current);
      setActiveQuality(initialQuality);
      setLoading({ progress: 5, label: "Downloading the 3D engine" });
    });

    // The download size isn't known in advance, so ease towards 70% until it arrives.
    let shown = 5;
    const creep = window.setInterval(() => {
      shown += (70 - shown) * 0.08;
      setLoading({ progress: shown, label: "Downloading the 3D engine" });
    }, 120);
    cleanups.push(() => window.clearInterval(creep));

    import("./engine")
      .then((engine) => {
        window.clearInterval(creep);
        if (cancelled) return;
        setLoading({ progress: 75, label: "Building the island" });
        // Let the label paint before the (synchronous) build.
        requestAnimationFrame(() => {
          if (cancelled) return;
          let world: WorldHandle;
          try {
            world = engine.createWorld(canvas, (id) => zoneChangeRef.current(id), {
              reducedMotion: reduced,
              quality: initialQuality,
              onEvent: (event) => eventRef.current(event),
            });
          } catch {
            // WebGL unavailable: show the fallback message instead of the world.
            setFailed(true);
            return;
          }
          worldRef.current = world;
          cleanups.push(() => {
            world.dispose();
            worldRef.current = null;
          });
          if (audioRef.current) world.setAudio(audioRef.current);

          const color = CAR_COLORS.find((c) => c.id === saved.carColor);
          const paint = color && isColorUnlocked(color, progressRef.current) ? color : CAR_COLORS[0];
          if (paint !== CAR_COLORS[0]) world.setCarColor(paint.hex);
          setRendererName(world.getRendererName());

          // Glow trail reward (only drawn once unlocked and switched on).
          const trail = engine.createGlowTrail(world, { pixelRatio: Math.min(window.devicePixelRatio, 2), reducedMotion: reduced });
          trail.setQuality(initialQuality);
          trail.setColor(paint.hex);
          trail.setEnabled(saved.trail && isTrailUnlocked(progressRef.current));
          trailRef.current = trail;
          cleanups.push(() => {
            trail.dispose();
            trailRef.current = null;
          });

          // Which stop is close enough to interact with (checked a few times a second).
          let lastNear: ZoneId | null = null;
          let sinceNear = 0;
          cleanups.push(
            world.addFrameHook((state, dt) => {
              sinceNear += dt;
              if (sinceNear < 0.2) return;
              sinceNear = 0;
              const near = nearbyZone(state);
              if (near !== lastNear) {
                lastNear = near;
                setNearZone(near);
              }
            }),
          );

          // Map guide arrow and the lap circuit.
          const guide = engine.createGuide(world, () => setGuideTarget(null), 4.2);
          guideRef.current = guide;
          const circuit = engine.createCircuit(
            world,
            {
              onChange: (snap) => setLap(snap),
              onCheckpoint: () => playSound((a) => a.checkpoint()),
              onLap: (_time, best) => {
                playSound((a) => a.lap(best));
                unlock("lap");
              },
            },
            reduced,
          );
          circuitRef.current = circuit;
          setLap(circuit.getSnapshot());
          cleanups.push(() => {
            guide.dispose();
            circuit.dispose();
            guideRef.current = null;
            circuitRef.current = null;
          });

          // Deep links such as /#projects start at that stop and skip the start screen.
          const startZone = ZONES.find((z) => `#${z.id}` === window.location.hash);
          if (startZone) {
            world.driveTo(startZone.id);
            setStarted(true);
          }

          // Auto quality: step down if the frame rate stays low.
          if (saved.quality === "auto") {
            let elapsed = 0;
            let frames = 0;
            let warmup = 4;
            let current = initialQuality;
            const unhook = world.addFrameHook((_state, dt) => {
              if (settingsRef.current.quality !== "auto" || current === "low") return;
              if (warmup > 0) {
                warmup -= dt;
                return;
              }
              elapsed += dt;
              frames += 1;
              if (elapsed < 3) return;
              const fps = frames / elapsed;
              elapsed = 0;
              frames = 0;
              if (fps < 40) {
                current = lowerQuality(current);
                world.setQuality(current);
                trailRef.current?.setQuality(current);
                setActiveQuality(current);
                warmup = 3;
              }
            });
            cleanups.push(unhook);
          }

          // Pointer (mouse drag/wheel camera, touch joystick and pinch) and gamepad input.
          cleanups.push(
            attachPointerControls(canvas, world, {
              onTapRover: () => world.jump(),
              onGesture: () => void ensureAudio(),
              joystick: joystickRef.current,
              joystickKnob: knobRef.current,
            }),
            attachGamepad(world, {
              jump: () => world.jump(),
              interact: () => interact(),
              exit: () => {
                if (panelRef.current) setPanel(null);
                else closeZonePanelRef.current();
              },
              honk: () => honk(),
              reset: () => world.respawn(),
              togglePause: () => setPanel((p) => (p === "pause" ? null : "pause")),
              onBrake: () => unlock("brake"),
              onGesture: () => {
                if (!startedRef.current) setStarted(true);
              },
              isBlocked: () => panelRef.current !== null,
              swapTriggers: () => settingsRef.current.swapTriggers,
            }),
          );

          setLoading({ progress: 90, label: "Loading fonts" });
          const finish = () => {
            if (cancelled) return;
            setLoading({ progress: 100, label: "Ready" });
            setReady(true);
          };
          // Fonts are needed for the signs; don't wait forever for them.
          Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]).then(() =>
            requestAnimationFrame(finish),
          );
        });
      })
      .catch(() => {
        window.clearInterval(creep);
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      for (const fn of cleanups.reverse()) fn();
      audioRef.current?.close();
      audioRef.current = null;
      audioLoading.current = null;
    };
    // The world is created once; callbacks it needs are stable or read through refs.
  }, [ensureAudio, honk, interact, playSound, unlock]);

  /* ---------------------------------------------------------------- */
  /* Keyboard, focus, visibility and play time                         */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const releaseAll = () => ALL_CONTROLS.forEach((c) => worldRef.current?.setControl(c, false));

    const onKey = (down: boolean) => (event: KeyboardEvent) => {
      const world = worldRef.current;
      const firstPress = down && !event.repeat;
      if (isTypingTarget(event.target)) return;

      // Ctrl is a brake key on its own; other Ctrl/Cmd/Alt shortcuts belong to the browser.
      if (event.code === "ControlLeft" || event.code === "ControlRight") {
        if (!panelRef.current) world?.setControl("brake", down);
        if (firstPress && !panelRef.current) unlock("brake");
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      // L: sound on/off. M (or N): map.
      if (event.code === "KeyL") {
        if (firstPress) toggleMute();
        return;
      }
      if (event.code === "KeyM" || event.code === "KeyN") {
        if (firstPress) setPanel((p) => (p === "map" ? null : p ? p : "map"));
        return;
      }
      // While a panel is open, keys belong to it (the dialog handles Escape itself).
      if (panelRef.current) return;

      if (down) void ensureAudio();
      switch (event.code) {
        case "Escape":
          if (!firstPress) return;
          if (zonePanelRef.current) closeZonePanel();
          else if (guideOpenRef.current) setGuideOpen(false);
          // Open after this keypress, or the browser's own Escape handling would close the new dialog at once.
          else if (startedRef.current) window.setTimeout(() => setPanel("pause"), 0);
          return;
        case "KeyH":
          if (firstPress) honk();
          return;
        case "KeyR":
          if (firstPress) world?.respawn();
          return;
        case "Enter":
        case "NumpadEnter":
          if (isActivatable(event.target)) return;
          if (firstPress) interact();
          return;
        case "Space": {
          // Let Space activate a focused button or link instead of jumping.
          if (isActivatable(event.target)) return;
          event.preventDefault();
          if (firstPress) world?.jump();
          return;
        }
      }
      const control = KEY_MAP[event.code];
      if (!control || !world) return;
      event.preventDefault();
      world.setControl(control, down);
      if (control === "brake" && firstPress) unlock("brake");
    };
    const keyDown = onKey(true);
    const keyUp = onKey(false);
    const gesture = () => void ensureAudio();
    // Typing in a text field (e.g. the guide) must not leave the rover driving on a held key.
    const focusIn = (event: FocusEvent) => {
      if (isTypingTarget(event.target)) releaseAll();
    };

    // Pause the world and sound while the tab is hidden.
    const visibility = () => {
      const hidden = document.hidden;
      const paused = hidden || panelRef.current === "pause";
      worldRef.current?.setPaused(paused);
      if (hidden) releaseAll();
      if (paused) audioRef.current?.suspend();
      else audioRef.current?.resume();
    };

    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    // Releasing keys when the tab loses focus stops the rover driving on by itself.
    window.addEventListener("blur", releaseAll);
    window.addEventListener("pointerdown", gesture);
    document.addEventListener("focusin", focusIn);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", releaseAll);
      window.removeEventListener("pointerdown", gesture);
      document.removeEventListener("focusin", focusIn);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [closeZonePanel, ensureAudio, honk, interact, toggleMute, unlock]);

  // Release held keys when a panel opens so the rover doesn't keep driving underneath it.
  useEffect(() => {
    if (panel) ALL_CONTROLS.forEach((c) => worldRef.current?.setControl(c, false));
    if (panel === "map") unlock("map");
  }, [panel, unlock]);

  // Pause: stop rendering, physics and sound while the Pause panel is open (and while the tab is hidden).
  const isPaused = panel === "pause";
  useEffect(() => {
    worldRef.current?.setPaused(isPaused || document.hidden);
    if (isPaused) audioRef.current?.suspend();
    else if (!document.hidden) audioRef.current?.resume();
  }, [isPaused]);

  // Time on the island (only while playing and visible), saved every 10 seconds.
  useEffect(() => {
    if (!started) return;
    let tick = 0;
    const id = window.setInterval(() => {
      if (document.hidden || panelRef.current === "pause") return;
      const p = progressRef.current;
      const next = { ...p, seconds: p.seconds + 1 };
      progressRef.current = next;
      if (++tick % 10 === 0) saveProgress(next);
      if (next.seconds >= 300) unlock("time-5");
      if (next.seconds >= 900) unlock("time-15");
      if (panelRef.current === "achievements") setProgress(progressRef.current);
    }, 1000);
    return () => {
      window.clearInterval(id);
      saveProgress(progressRef.current);
    };
  }, [started, unlock]);

  /* ---------------------------------------------------------------- */
  /* Panel actions                                                     */
  /* ---------------------------------------------------------------- */

  const setControl = useCallback((control: Control, active: boolean) => {
    worldRef.current?.setControl(control, active);
  }, []);

  /** Opens a panel; `from` (the panel it was opened from) is where the back arrow returns. */
  const openPanel = useCallback((id: PanelId, from: PanelId | null = null) => {
    if (id === "achievements") setProgress(progressRef.current);
    setPanelHistory((h) => (from ? [...h, from] : []));
    setPanel(id);
  }, []);

  const backPanel = useCallback(() => {
    const prev = panelHistory[panelHistory.length - 1];
    if (!prev) return;
    setPanelHistory(panelHistory.slice(0, -1));
    setPanel(prev);
  }, [panelHistory]);

  const closePanel = useCallback(() => {
    setPanel(null);
    setPanelHistory([]);
  }, []);

  const onQuality = useCallback(
    (quality: Settings["quality"]) => {
      updateSettings({ quality });
      const resolved = quality === "auto" ? detectQuality() : quality;
      worldRef.current?.setQuality(resolved);
      trailRef.current?.setQuality(resolved);
      setActiveQuality(resolved);
    },
    [updateSettings],
  );

  const onCarColor = useCallback(
    (color: CarColor) => {
      updateSettings({ carColor: color.id });
      worldRef.current?.setCarColor(color.hex);
      trailRef.current?.setColor(color.hex);
    },
    [updateSettings],
  );

  // The glow trail shows when it is unlocked and switched on.
  useEffect(() => {
    trailRef.current?.setEnabled(settings.trail && isTrailUnlocked(progress));
  }, [settings.trail, progress]);

  const resetAchievements = useCallback(() => {
    progressRef.current = { ...EMPTY_PROGRESS, unlocked: {} };
    saveProgress(progressRef.current);
    setProgress(progressRef.current);
    updateSettings({ carColor: "default" });
    worldRef.current?.setCarColor(CAR_COLORS[0].hex);
    trailRef.current?.setColor(CAR_COLORS[0].hex);
  }, [updateSettings]);

  const startCircuit = useCallback(() => {
    setPanel(null);
    setStarted(true);
    setGuideTarget(null);
    guideRef.current?.setTarget(null);
    circuitRef.current?.start();
    void ensureAudio();
  }, [ensureAudio]);

  const stopCircuit = useCallback(() => circuitRef.current?.stop(), []);

  const pickOnMap = useCallback((id: ZoneId) => {
    const target = ZONES.find((z) => z.id === id);
    if (!target) return;
    setGuideTarget(id);
    guideRef.current?.setTarget({ x: target.x, z: target.z, color: target.color });
    setPanel(null);
  }, []);

  const cancelGuide = useCallback(() => {
    setGuideTarget(null);
    guideRef.current?.setTarget(null);
  }, []);

  const getState = useCallback(() => worldRef.current?.getState() ?? null, []);

  /* ---------------------------------------------------------------- */
  /* AI guide and voice control                                        */
  /* ---------------------------------------------------------------- */

  const releaseControls = useCallback(() => {
    ALL_CONTROLS.forEach((c) => worldRef.current?.setControl(c, false));
  }, []);

  const openGuide = useCallback(
    (from: "hud" | "nav" | "voice", question?: string) => {
      releaseControls();
      if (!guideOpenRef.current) track("guide-open", { from });
      if (question) setGuideQuestion(question);
      setGuideOpen(true);
    },
    [releaseControls],
  );

  /** Teleport to a pad and show its panel (even if it was closed before). */
  const goToPad = useCallback((id: ZoneId) => {
    worldRef.current?.driveTo(id);
    setDismissed(null);
    setForcedZone(id);
  }, []);

  const guideGoTo = useCallback(
    (section: GuideSection) => {
      goToPad(section);
      // On phones the guide and the pad panel share the bottom of the screen: show the pad.
      if (window.matchMedia("(max-width: 639px)").matches) setGuideOpen(false);
    },
    [goToPad],
  );

  const boostTimer = useRef<number | undefined>(undefined);
  const runVoiceAction = useCallback(
    (action: VoiceAction) => {
      const world = worldRef.current;
      switch (action.kind) {
        case "goto":
          goToPad(action.zone);
          break;
        case "open":
          focusZonePanel.current = true;
          goToPad(action.zone);
          break;
        case "reset":
          world?.respawn();
          break;
        case "honk":
          honk();
          break;
        case "mute":
          if (!mutedRef.current) toggleMute();
          break;
        case "unmute":
          if (mutedRef.current) toggleMute();
          void ensureAudio();
          break;
        case "boost":
          // A short burst forward with boost.
          window.clearTimeout(boostTimer.current);
          world?.setControl("forward", true);
          world?.setControl("boost", true);
          boostTimer.current = window.setTimeout(() => {
            worldRef.current?.setControl("forward", false);
            worldRef.current?.setControl("boost", false);
          }, 1200);
          break;
      }
    },
    [ensureAudio, goToPad, honk, toggleMute],
  );

  useEffect(() => () => window.clearTimeout(boostTimer.current), []);

  const guideInfo = guideTarget ? ZONES.find((z) => z.id === guideTarget) : undefined;
  const lapActive = lap && lap.status !== "idle";

  return (
    <div className="fixed inset-0 overflow-hidden bg-slate-950 select-none">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`3D island with a drivable rover and five stops: ${ZONES.map((z) => z.label).join(", ")}.`}
        className="absolute inset-0 block size-full touch-none"
      />

      {/* Virtual joystick shown under the finger while driving by touch. */}
      <div ref={joystickRef} hidden className="pointer-events-none fixed top-0 left-0 z-10" aria-hidden="true">
        <div className="-mt-12 -ml-12 grid size-24 place-items-center rounded-full border-2 border-slate-100/30 bg-slate-950/20">
          <div ref={knobRef} className="size-10 rounded-full bg-slate-100/50" />
        </div>
      </div>

      {failed ? (
        <div className="absolute inset-0 z-30 grid place-items-center bg-slate-950 p-6 text-center">
          <div>
            <p className="text-lg text-slate-100">Your browser couldn&apos;t start the 3D view.</p>
            <Link href="/classic" className="mt-4 inline-block text-cyan-300 underline underline-offset-4">
              Go to the classic site
            </Link>
          </div>
        </div>
      ) : null}

      {/* Soft shade behind the top overlay so the name, title and buttons stay readable over bright scenery. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-slate-950/55 via-slate-950/20 to-transparent sm:h-44"
      />

      {/* Top bar: back link and quick-jump buttons. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-3 p-4 sm:p-6">
        <div className="pointer-events-auto">
          <div className="flex items-center gap-2">
            <Link
              href="/classic"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-slate-950/70 px-3 py-2 text-sm font-medium text-slate-100 backdrop-blur hover:text-cyan-300"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Classic site
            </Link>
            <button
              type="button"
              onClick={toggleMute}
              aria-pressed={muted}
              aria-label={muted ? "Turn sound on" : "Mute sound"}
              title={muted ? "Sound off (L)" : "Sound on (L)"}
              className="inline-flex size-11 items-center justify-center rounded-lg bg-slate-950/70 text-slate-100 backdrop-blur hover:text-cyan-300"
            >
              {muted ? <VolumeX className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
            </button>
          </div>
          <h1 className="mt-3 text-lg font-bold text-slate-50 drop-shadow [text-shadow:0_1px_3px_rgb(2_6_23/0.85)] sm:text-xl">{profile.name}</h1>
          <p className="text-xs text-cyan-300 drop-shadow [text-shadow:0_1px_3px_rgb(2_6_23/0.9)] sm:text-sm">{profile.headline[0]}</p>
          {/* Home, options, map, achievements, AI guide and voice. */}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => openPanel("home")}
              aria-label="Home"
              aria-haspopup="dialog"
              title="Home"
              className={hudButton}
            >
              <Home className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => openPanel("options")}
              aria-label="Options"
              aria-haspopup="dialog"
              title="Options"
              className={hudButton}
            >
              <SettingsIcon className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => openPanel("map")}
              aria-label="Map (M)"
              aria-haspopup="dialog"
              title="Map (M)"
              className={hudButton}
            >
              <MapIcon className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => openPanel("achievements")}
              aria-label="Achievements"
              aria-haspopup="dialog"
              title="Achievements"
              className={hudButton}
            >
              <Trophy className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => (guideOpen ? setGuideOpen(false) : openGuide("hud"))}
              aria-label="Ask the AI guide"
              aria-expanded={guideOpen}
              title="Ask the AI guide"
              className={cn(hudButton, guideOpen && "text-cyan-300")}
            >
              <MessageCircle className="size-5" aria-hidden="true" />
            </button>
            <VoiceControl
              onAction={runVoiceAction}
              onAsk={(text) => openGuide("voice", text)}
              onStart={releaseControls}
              buttonClassName={hudButton}
            />
          </div>
        </div>
        <nav aria-label="Jump to a stop" className="pointer-events-auto max-w-full">
          <ul className="flex flex-wrap justify-end gap-1.5">
            {ZONES.map((z) => (
              <li key={z.id}>
                <button
                  type="button"
                  onClick={() => worldRef.current?.driveTo(z.id)}
                  aria-pressed={zone === z.id}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur transition-colors",
                    zone === z.id
                      ? "border-cyan-400 bg-cyan-400 text-slate-950"
                      : "border-slate-700 bg-slate-950/70 text-slate-200 hover:border-cyan-400/60",
                  )}
                >
                  {z.label}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => (guideOpen ? setGuideOpen(false) : openGuide("nav"))}
                aria-expanded={guideOpen}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur transition-colors",
                  guideOpen
                    ? "border-cyan-400 bg-cyan-400 text-slate-950"
                    : "border-cyan-400/50 bg-slate-950/70 text-cyan-200 hover:border-cyan-400",
                )}
              >
                <MessageCircle className="size-3.5" aria-hidden="true" />
                Ask AI
              </button>
            </li>
          </ul>
        </nav>
      </div>

      {/* Lap timer while the circuit is on, and the end screen when a lap is finished. */}
      {lapActive && lap ? (
        <div
          className="pointer-events-auto absolute top-64 left-4 z-10 w-[min(calc(100vw-2rem),300px)] rounded-xl border border-amber-300/40 bg-slate-950/90 p-3 text-center backdrop-blur sm:top-48 sm:left-6"
          role="region"
          aria-label="Circuit"
        >
          {lap.status === "finished" ? (
            <>
              <p className="text-xs font-semibold tracking-wider text-amber-200 uppercase">Lap complete</p>
              <p className="mt-1 font-mono text-3xl font-bold text-slate-50" aria-live="polite">
                {formatLap(lap.time)}
              </p>
              {lap.newBest || lap.newTodayBest ? (
                <p className="mt-1 text-sm font-semibold text-emerald-300">
                  {lap.newBest ? "New personal best!" : "New best today!"}
                </p>
              ) : null}
              <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-slate-900 p-2">
                  <dt className="text-slate-400">Today&apos;s best</dt>
                  <dd className="font-mono text-sm text-slate-100">{lap.todayBest ? formatLap(lap.todayBest) : "—"}</dd>
                </div>
                <div className="rounded-lg bg-slate-900 p-2">
                  <dt className="text-slate-400">Personal best</dt>
                  <dd className="font-mono text-sm text-slate-100">{lap.best ? formatLap(lap.best) : "—"}</dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-slate-400">Scores are saved on this device only.</p>
            </>
          ) : (
            <>
              {lap.status === "countdown" ? (
                <p className="font-mono text-3xl font-bold text-amber-200" aria-live="assertive">
                  {Math.ceil(lap.countdown)}
                </p>
              ) : (
                <p className="font-mono text-2xl font-bold text-slate-50">{formatLap(lap.time)}</p>
              )}
              <p className="mt-1 text-xs text-slate-300" aria-live="polite">
                {lap.status === "running"
                  ? `Gate ${Math.min(lap.passed + 1, lap.total)} of ${lap.total}: follow the glowing gate`
                  : "Get ready…"}
              </p>
              <p className="text-xs text-slate-400">
                Today&apos;s best: <span className="font-mono">{lap.todayBest ? formatLap(lap.todayBest) : "none yet"}</span>
              </p>
            </>
          )}
          <div className="mt-2 flex justify-center gap-2">
            <button
              type="button"
              onClick={startCircuit}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-amber-300 px-3 text-sm font-semibold text-slate-950 hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <Flag className="size-4" aria-hidden="true" />
              Restart
            </button>
            <button
              type="button"
              onClick={stopCircuit}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-600 px-3 text-sm text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              {lap.status === "finished" ? "Close" : "End"}
            </button>
          </div>
        </div>
      ) : null}

      {/* Route hint after picking a stop on the map. */}
      {guideInfo && !lapActive ? (
        <div className="absolute top-64 left-4 z-10 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full sm:top-48 sm:left-6 border border-slate-700 bg-slate-950/85 py-1 pr-1 pl-4 text-sm text-slate-100 backdrop-blur">
          <span aria-live="polite">Follow the arrow to {guideInfo.label}</span>
          <button
            type="button"
            onClick={cancelGuide}
            aria-label="Stop showing the way"
            className="inline-flex size-11 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-slate-50 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Driving hint (keyboard) and on-screen controls (touch). */}
      <p className="pointer-events-none absolute bottom-6 left-6 hidden rounded-lg bg-slate-950/70 px-3 py-2 text-xs text-slate-300 backdrop-blur pointer-fine:block">
        <kbd className="font-mono text-cyan-300">W A S D</kbd> / arrows drive ·{" "}
        <kbd className="font-mono text-cyan-300">Shift</kbd> boost · <kbd className="font-mono text-cyan-300">Space</kbd>{" "}
        jump · <kbd className="font-mono text-cyan-300">R</kbd> reset · <kbd className="font-mono text-cyan-300">H</kbd>{" "}
        honk · <kbd className="font-mono text-cyan-300">M</kbd> map · <kbd className="font-mono text-cyan-300">L</kbd> mute.
        Park on a glowing pad to open it.
      </p>
      <div className="absolute bottom-5 left-4 hidden grid-cols-3 gap-2 pointer-coarse:grid">
        <span />
        <TouchButton control="forward" label="Drive forward" icon={ArrowUp} onControl={setControl} />
        <span />
        <TouchButton control="left" label="Steer left" icon={ArrowLeft} onControl={setControl} />
        <TouchButton control="back" label="Reverse" icon={ArrowDown} onControl={setControl} />
        <TouchButton control="right" label="Steer right" icon={ArrowRight} onControl={setControl} />
      </div>
      <div className="absolute right-4 bottom-5 hidden flex-col items-end gap-2 pointer-coarse:flex">
        <button
          type="button"
          aria-label="Reset rover"
          className="touch-btn size-11!"
          onClick={() => worldRef.current?.respawn()}
        >
          <RotateCcw className="size-5" aria-hidden="true" />
        </button>
        <div className="flex gap-2">
          <TouchButton control="boost" label="Boost (hold)" icon={Zap} onControl={setControl} />
          <button type="button" aria-label="Jump" className="touch-btn" onClick={() => worldRef.current?.jump()}>
            <ChevronsUp className="size-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Interact prompt (on or near a stop) and the Unstuck shortcut. */}
      {started && ready && !panel ? (
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-[11rem] z-10 flex justify-center px-4 pointer-fine:bottom-20",
            (panelZone || guideOpen) && "max-sm:hidden",
          )}
        >
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-slate-700 bg-slate-950/85 p-1 shadow-xl backdrop-blur">
            {nearZone ? (
              <button
                type="button"
                onClick={interact}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-cyan-400 px-4 text-sm font-semibold text-slate-950 hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <Hand className="size-4" aria-hidden="true" />
                {panelZone === nearZone ? "Close" : "Open"} {ZONES.find((z) => z.id === nearZone)?.label}
                <kbd className="rounded border border-slate-950/30 px-1 font-mono text-[11px] pointer-coarse:hidden">Enter</kbd>
                <kbd className="rounded border border-slate-950/30 px-1 font-mono text-[11px] pointer-coarse:hidden">A</kbd>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => worldRef.current?.unstick()}
              title="Move the car to the nearest safe spot"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <LifeBuoy className="size-4 text-amber-300" aria-hidden="true" />
              Unstuck
            </button>
          </div>
        </div>
      ) : null}

      <p className="sr-only" aria-live="polite">
        {zone ? `Arrived at ${ZONES.find((z) => z.id === zone)?.label}.` : ""}
      </p>

      {/* Achievement toast. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-60 z-10 flex justify-center px-4 pointer-fine:bottom-36" aria-live="polite">
        {toast ? (
          <div
            key={toast.key}
            className="motion-safe:animate-dialog-in flex items-center gap-3 rounded-xl border border-emerald-400/40 bg-slate-950/90 px-4 py-3 shadow-xl backdrop-blur"
          >
            <Trophy className="size-5 shrink-0 text-amber-300" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold text-slate-50">{toast.title}</p>
              {toast.detail ? <p className="text-xs text-slate-300">{toast.detail}</p> : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* Info panel for the current stop. */}
      {panelZone && panelInfo ? (
        <section
          aria-labelledby="zone-title"
          className={cn(
            guideOpen && "max-sm:hidden",
            "motion-safe:animate-dialog-in absolute inset-x-3 bottom-3 max-h-[55vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900/90 p-5 shadow-2xl backdrop-blur-md pointer-coarse:bottom-40 sm:inset-x-auto sm:top-28 sm:right-6 sm:bottom-auto sm:max-h-[calc(100vh-9rem)] sm:w-[400px]",
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <h2 id="zone-title" ref={zoneHeadingRef} tabIndex={-1} className="text-xl font-semibold text-slate-50 focus:outline-none">
              {panelInfo.label}
            </h2>
            <button
              type="button"
              onClick={closeZonePanel}
              aria-label={`Close ${panelInfo.label}`}
              className="-mt-2 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-4">
            <ZoneContent zone={panelZone} cvAvailable={cvAvailable} />
          </div>
        </section>
      ) : null}

      {/* AI guide chat (left on wide screens, above the touch controls on phones). */}
      {guideOpen ? (
        <GuidePanel
          onClose={() => setGuideOpen(false)}
          onGoTo={guideGoTo}
          initialQuestion={guideQuestion}
          onInitialQuestionUsed={() => setGuideQuestion(null)}
          className="absolute inset-x-3 bottom-3 z-10 max-h-[50vh] pointer-coarse:bottom-40 sm:inset-x-auto sm:bottom-20 sm:left-6 sm:max-h-[min(560px,calc(100vh-17rem))] sm:w-[380px] pointer-coarse:sm:bottom-40"
        />
      ) : null}

      {/* Home, options, controls, map, achievements, circuit, credits and pause share one dialog,
          so focus returns to whatever opened it. Escape or the close button closes it. */}
      <Dialog
        open={panel !== null}
        title={panel ? PANEL_TITLES[panel] : ""}
        onClose={closePanel}
        onBack={panelHistory.length > 0 ? backPanel : undefined}
        backLabel={panelHistory.length > 0 ? `Back to ${PANEL_TITLES[panelHistory[panelHistory.length - 1]]}` : undefined}
        className={panel && WIDE_PANELS.includes(panel) ? "w-[min(94vw,560px)]" : undefined}
      >
        {panel === "home" ? (
          <HomePanel onOpen={(id) => openPanel(id, "home")} />
        ) : panel === "options" ? (
          <OptionsMenu
            settings={settings}
            activeQuality={activeQuality}
            rendererName={rendererName}
            muted={muted}
            onToggleMute={toggleMute}
            onQuality={onQuality}
            onUnstick={() => {
              worldRef.current?.unstick();
              closePanel();
            }}
            onResetWorld={() => {
              circuitRef.current?.stop();
              worldRef.current?.resetAll();
              closePanel();
            }}
            onOpen={(id) => openPanel(id, "options")}
          />
        ) : panel === "controls" ? (
          <ControlsPanel swapTriggers={settings.swapTriggers} onSwapTriggers={(swapTriggers) => updateSettings({ swapTriggers })} />
        ) : panel === "map" ? (
          <Minimap getState={getState} target={guideTarget} onPick={pickOnMap} reducedMotion={reducedMotion} />
        ) : panel === "achievements" ? (
          <AchievementsPanel
            progress={progress}
            carColor={settings.carColor}
            onCarColor={onCarColor}
            trail={settings.trail}
            onTrail={(trail) => updateSettings({ trail })}
            onReset={resetAchievements}
          />
        ) : panel === "circuit" ? (
          <CircuitPanel
            todayBest={lap?.todayBest ?? null}
            personalBest={lap?.best ?? null}
            ready={ready}
            onStart={startCircuit}
          />
        ) : panel === "credits" ? (
          <CreditsPanel libraries={libraries} />
        ) : panel === "pause" ? (
          <div className="text-center">
            <p className="text-sm text-slate-300">The island is paused. Driving, physics and sound are stopped.</p>
            <button
              type="button"
              autoFocus
              onClick={closePanel}
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 px-5 font-semibold text-slate-950 hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <Play className="size-4" aria-hidden="true" />
              Resume
            </button>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => openPanel("home")}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-700 text-sm text-slate-200 hover:border-slate-500 focus-visible:outline-2 focus-visible:outline-cyan-400"
              >
                <Home className="size-4" aria-hidden="true" />
                Home
              </button>
              <button
                type="button"
                onClick={() => openPanel("options", "pause")}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-700 text-sm text-slate-200 hover:border-slate-500 focus-visible:outline-2 focus-visible:outline-cyan-400"
              >
                <SettingsIcon className="size-4" aria-hidden="true" />
                Options
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-500">Press Esc or Start on a gamepad to resume.</p>
          </div>
        ) : null}
      </Dialog>

      {/* Loading screen when the start screen has been passed (or skipped) before the world is ready. */}
      {started && !ready && !failed ? <LoadingScreen progress={loading.progress} label={loading.label} /> : null}

      {/* Start screen over the live world. */}
      {!started && !failed ? (
        <div className="absolute inset-0 z-20 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-[2px]">
          <section
            aria-labelledby="intro-title"
            className="motion-safe:animate-dialog-in w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900/90 p-6 text-center shadow-2xl backdrop-blur-md sm:p-8"
          >
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-200">
              <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              Open to opportunities and collaborations
            </p>
            <h2 id="intro-title" className="mt-5 text-3xl font-bold tracking-tight text-slate-50">
              {profile.name}
            </h2>
            <p className="mt-2 text-sm text-cyan-300">{profile.headline.join(" · ")}</p>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">{INTRO_TEXT}</p>
            {!ready ? (
              <div className="mt-5 text-left">
                <LoadingBar progress={loading.progress} label={loading.label} />
              </div>
            ) : null}
            <button
              type="button"
              autoFocus
              onClick={() => {
                setStarted(true);
                void ensureAudio();
              }}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 px-5 py-3 font-semibold text-slate-950 shadow-[0_0_24px_-6px] shadow-cyan-400/60 hover:bg-cyan-300"
            >
              Start driving
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
            <p className="mt-4 text-xs text-slate-400">
              <span className="pointer-coarse:hidden">
                W A S D / arrows to drive · Shift boost · Space jump · R reset · H honk · M map · L mute
              </span>
              <span className="hidden pointer-coarse:inline">Use the on-screen arrows to drive</span>
            </p>
            <Link href="/classic" className="mt-4 inline-block text-sm text-slate-300 underline underline-offset-4 hover:text-cyan-300">
              Prefer reading? Open the classic site
            </Link>
          </section>
        </div>
      ) : null}
    </div>
  );
}
