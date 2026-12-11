"use client";

import { MessageCircleQuestion, Mic, MicOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import type { VoiceAction } from "./commands";
import { speechRecognitionSupported } from "./support";

type Status =
  | { kind: "idle" }
  | { kind: "listening"; transcript: string }
  | { kind: "done"; ok: boolean; message: string; transcript?: string };

interface VoiceControlProps {
  /** Run a recognised command. */
  onAction: (action: VoiceAction) => void;
  /** Send an unrecognised phrase to the AI guide as a question. */
  onAsk: (text: string) => void;
  /** Called when listening starts (e.g. to release held keys). */
  onStart?: () => void;
  buttonClassName: string;
}

/**
 * Mic button plus a small status pill (listening, live transcript, result).
 * Hidden where the browser has no speech recognition (e.g. Firefox).
 * The speech code is loaded, and the microphone requested, only after a tap.
 */
export function VoiceControl({ onAction, onAsk, onStart, buttonClassName }: VoiceControlProps) {
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const ok = speechRecognitionSupported();
    queueMicrotask(() => setSupported(ok));
    return () => stopRef.current?.();
  }, []);

  // Results fade after a few seconds (longer when offering to ask the guide).
  useEffect(() => {
    if (status.kind !== "done") return;
    const t = window.setTimeout(() => setStatus({ kind: "idle" }), status.transcript ? 7000 : 3500);
    return () => window.clearTimeout(t);
  }, [status]);

  const listen = useCallback(async () => {
    if (status.kind === "listening") {
      stopRef.current?.();
      return;
    }
    onStart?.();
    setStatus({ kind: "listening", transcript: "" });
    try {
      const engine = await import("./engine");
      const commands = engine.getCommands();
      stopRef.current = engine.listenOnce(engine.VOICE_LANGUAGES.en.recognitionLang, {
        onInterim: (text) => setStatus({ kind: "listening", transcript: text }),
        onFinal: (text) => {
          const match = engine.matchCommand(text, commands);
          if (match) {
            track("voice-used", { command: match.command.id });
            setStatus({ kind: "done", ok: true, message: match.command.feedback });
            onAction(match.command.action);
          } else {
            track("voice-used", { command: "unmatched" });
            setStatus({ kind: "done", ok: false, message: "Didn't catch a command.", transcript: text });
          }
        },
        onError: (message) => setStatus({ kind: "done", ok: false, message }),
        onEnd: () => {
          stopRef.current = null;
          setStatus((s) => (s.kind === "listening" ? { kind: "done", ok: false, message: "I didn't hear a command." } : s));
        },
      });
    } catch {
      setStatus({ kind: "done", ok: false, message: "Voice control couldn't start." });
    }
  }, [onAction, onStart, status.kind]);

  if (!supported) return null;
  const listening = status.kind === "listening";

  return (
    <>
      <button
        type="button"
        onClick={() => void listen()}
        aria-pressed={listening}
        aria-label={listening ? "Stop listening" : "Voice command"}
        title={listening ? "Listening… (tap to stop)" : "Voice command (try “go to projects”)"}
        className={cn(buttonClassName, listening && "bg-rose-500/30 text-rose-100 motion-safe:animate-pulse")}
      >
        {listening ? <MicOff className="size-5" aria-hidden="true" /> : <Mic className="size-5" aria-hidden="true" />}
      </button>

      {/* Status pill: fixed to the viewport so it sits above the bottom controls. */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[15.5rem] z-20 flex justify-center px-4 pointer-fine:bottom-36"
        aria-live="polite"
      >
        {status.kind !== "idle" ? (
          <div
            className={cn(
              "pointer-events-auto flex max-w-md items-center gap-3 rounded-full border bg-slate-950/90 py-1.5 pr-1.5 pl-4 text-sm shadow-xl backdrop-blur",
              status.kind === "listening"
                ? "border-rose-400/50"
                : status.ok
                  ? "border-emerald-400/50"
                  : "border-amber-300/50",
            )}
          >
            {status.kind === "listening" ? (
              <>
                <span className="relative flex size-2.5 shrink-0" aria-hidden="true">
                  <span className="absolute inline-flex size-full rounded-full bg-rose-400 opacity-75 motion-safe:animate-ping" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-rose-400" />
                </span>
                <span className="text-slate-100">
                  {status.transcript ? `“${status.transcript}”` : "Listening… try “go to projects”"}
                </span>
                <span className="min-h-11" />
              </>
            ) : (
              <>
                <span className={status.ok ? "text-emerald-200" : "text-amber-100"}>
                  {status.message}
                  {status.transcript ? <span className="text-slate-400"> “{status.transcript}”</span> : null}
                </span>
                {status.transcript ? (
                  <button
                    type="button"
                    onClick={() => {
                      const text = status.transcript ?? "";
                      setStatus({ kind: "idle" });
                      onAsk(text);
                    }}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-cyan-400 px-3 text-xs font-semibold text-slate-950 hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
                  >
                    <MessageCircleQuestion className="size-4" aria-hidden="true" />
                    Ask the guide
                  </button>
                ) : (
                  <span className="min-h-11" />
                )}
              </>
            )}
          </div>
        ) : null}
      </div>
    </>
  );
}
