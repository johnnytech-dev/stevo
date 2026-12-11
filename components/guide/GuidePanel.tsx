"use client";

import { ArrowRight, Info, Loader2, Mic, MicOff, Send, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import {
  GUIDE_FALLBACK,
  MAX_HISTORY_MESSAGES,
  MAX_QUESTION_CHARS,
  type GuideMessage,
  type GuideReply,
  type GuideSection,
} from "@/lib/guide";
import { ZONES } from "../explore/zones";
import { speechRecognitionSupported, speechSynthesisSupported } from "../voice/support";

interface ChatEntry {
  id: number;
  role: "user" | "assistant";
  content: string;
  sections?: GuideSection[];
  /** True for fallback/error notices (not sent back as history). */
  notice?: boolean;
}

interface GuidePanelProps {
  onClose: () => void;
  /** Drive (teleport) the rover to a pad, which opens it. */
  onGoTo: (section: GuideSection) => void;
  /** A question to send as soon as the panel opens (e.g. from a voice command). */
  initialQuestion?: string | null;
  onInitialQuestionUsed?: () => void;
  className?: string;
}

const STARTERS = ["What do you build?", "Show me your projects", "Are you open to work?", "What's your tech stack?"];
const SPEAK_KEY = "ojs-guide-speak-v1";

function labelFor(section: GuideSection): string {
  return ZONES.find((z) => z.id === section)?.label ?? section;
}

let nextId = 1;

/**
 * AI guide chat. Loaded lazily the first time it is opened.
 * Any failure shows a friendly message in the chat; it never throws into the 3D scene.
 */
export function GuidePanel({ onClose, onGoTo, initialQuestion, onInitialQuestionUsed, className }: GuidePanelProps) {
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [speak, setSpeak] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [canDictate, setCanDictate] = useState(false);
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const stopListening = useRef<(() => void) | null>(null);
  const entriesRef = useRef<ChatEntry[]>([]);
  const unmounted = useRef(false);

  useEffect(() => {
    entriesRef.current = entries;
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [entries]);

  // Feature checks and the saved "read answers aloud" choice (off by default).
  useEffect(() => {
    const synth = speechSynthesisSupported();
    const dictate = speechRecognitionSupported();
    let saved = false;
    try {
      saved = localStorage.getItem(SPEAK_KEY) === "1";
    } catch {
      /* storage blocked */
    }
    queueMicrotask(() => {
      setCanSpeak(synth);
      setCanDictate(dictate);
      setSpeak(synth && saved);
    });
    inputRef.current?.focus();
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      abortRef.current?.abort();
      stopListening.current?.();
      if (synth) window.speechSynthesis.cancel();
    };
  }, []);

  const say = useCallback(
    (text: string) => {
      if (!speak || !speechSynthesisSupported()) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      window.speechSynthesis.speak(utterance);
    },
    [speak],
  );

  const ask = useCallback(
    async (raw: string) => {
      const question = raw.trim().slice(0, MAX_QUESTION_CHARS);
      if (!question || pending) return;
      const history: GuideMessage[] = entriesRef.current
        .filter((e) => !e.notice)
        .map((e) => ({ role: e.role, content: e.content.slice(0, 2000) }))
        .slice(-MAX_HISTORY_MESSAGES);
      setEntries((list) => [...list, { id: nextId++, role: "user", content: question }]);
      setInput("");
      setPending(true);
      track("guide-question"); // a count only: the question text is never sent to analytics

      const controller = new AbortController();
      abortRef.current = controller;
      const timeout = window.setTimeout(() => controller.abort(), 30_000);
      let entry: ChatEntry;
      try {
        const res = await fetch("/api/guide", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: [...history, { role: "user", content: question }] }),
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => null)) as (GuideReply & { message?: string }) | null;
        if (res.ok && data && typeof data.answer === "string") {
          entry = { id: nextId++, role: "assistant", content: data.answer, sections: data.sections ?? [] };
          say(data.answer);
        } else {
          entry = { id: nextId++, role: "assistant", content: data?.message ?? GUIDE_FALLBACK, notice: true, sections: ["contact"] };
        }
      } catch {
        if (unmounted.current) return; // panel closed mid-request
        entry = { id: nextId++, role: "assistant", content: GUIDE_FALLBACK, notice: true, sections: ["contact"] };
      } finally {
        window.clearTimeout(timeout);
      }
      if (unmounted.current) return;
      if (abortRef.current === controller) abortRef.current = null;
      setEntries((list) => [...list, entry]);
      setPending(false);
    },
    [pending, say],
  );

  // A question handed over by voice control.
  useEffect(() => {
    if (!initialQuestion) return;
    onInitialQuestionUsed?.();
    queueMicrotask(() => void ask(initialQuestion));
    // Run once per handed-over question.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(input);
  };

  const toggleSpeak = () => {
    const next = !speak;
    setSpeak(next);
    if (!next) window.speechSynthesis.cancel();
    try {
      localStorage.setItem(SPEAK_KEY, next ? "1" : "0");
    } catch {
      /* storage blocked */
    }
  };

  const dictate = async () => {
    if (listening) {
      stopListening.current?.();
      return;
    }
    setMicError(null);
    setListening(true);
    track("voice-used", { command: "dictation" });
    try {
      const { listenOnce } = await import("../voice/recognizer");
      stopListening.current = listenOnce("en-US", {
        onInterim: (text) => setInput(text.slice(0, MAX_QUESTION_CHARS)),
        onFinal: (text) => {
          setInput(text.slice(0, MAX_QUESTION_CHARS));
          inputRef.current?.focus();
        },
        onError: (message) => setMicError(message),
        onEnd: () => {
          setListening(false);
          stopListening.current = null;
        },
      });
    } catch {
      setListening(false);
      setMicError("Voice input couldn't start. You can still type your question.");
    }
  };

  const iconButton =
    "inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-slate-50 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:opacity-40";

  return (
    <section
      aria-labelledby="guide-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
        }
      }}
      className={cn(
        "motion-safe:animate-dialog-in flex flex-col rounded-2xl border border-slate-700 bg-slate-900/95 shadow-2xl backdrop-blur-md",
        className,
      )}
    >
      <header className="flex items-center justify-between gap-2 border-b border-slate-800 py-1 pr-1 pl-4">
        <h2 id="guide-title" className="text-base font-semibold text-slate-50">
          Ask the guide
        </h2>
        <div className="flex items-center">
          {canSpeak ? (
            <button
              type="button"
              onClick={toggleSpeak}
              aria-pressed={speak}
              aria-label={speak ? "Stop reading answers aloud" : "Read answers aloud"}
              title={speak ? "Reading answers aloud" : "Read answers aloud (off)"}
              className={iconButton}
            >
              {speak ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
            </button>
          ) : null}
          <button type="button" onClick={onClose} aria-label="Close the guide" className={iconButton}>
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div ref={logRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite" aria-busy={pending}>
        {entries.length === 0 ? (
          <div>
            <p className="text-sm text-slate-300">
              Hi! Ask me about Steven&apos;s work, projects, experience, skills or availability.
            </p>
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Suggested questions">
              {STARTERS.map((q) => (
                <li key={q}>
                  <button
                    type="button"
                    onClick={() => void ask(q)}
                    className="min-h-11 rounded-full border border-slate-700 px-3.5 text-sm text-slate-200 hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-cyan-400"
                  >
                    {q}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {entries.map((e) =>
          e.role === "user" ? (
            <p key={e.id} className="ml-8 rounded-xl rounded-br-sm bg-cyan-400/15 px-3 py-2 text-sm text-cyan-50">
              <span className="sr-only">You: </span>
              {e.content}
            </p>
          ) : (
            <div key={e.id} className="mr-4">
              <p
                className={cn(
                  "rounded-xl rounded-bl-sm px-3 py-2 text-sm whitespace-pre-line",
                  e.notice ? "border border-amber-300/30 bg-amber-300/10 text-amber-50" : "bg-slate-800/80 text-slate-100",
                )}
              >
                <span className="sr-only">Guide: </span>
                {e.content}
              </p>
              {e.sections && e.sections.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {e.sections.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onGoTo(s)}
                      className="inline-flex min-h-11 items-center gap-1 rounded-full border border-slate-700 px-3 text-xs font-medium text-slate-200 hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-cyan-400"
                    >
                      Go to {labelFor(s)}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ),
        )}
        {pending ? (
          <p className="inline-flex items-center gap-2 text-sm text-slate-400">
            <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
            Thinking…
          </p>
        ) : null}
      </div>

      <form onSubmit={submit} className="border-t border-slate-800 p-3">
        {micError ? (
          <p role="alert" className="mb-2 text-xs text-amber-200">
            {micError}
          </p>
        ) : null}
        <div className="flex items-end gap-1.5">
          <label htmlFor="guide-input" className="sr-only">
            Your question
          </label>
          <textarea
            id="guide-input"
            ref={inputRef}
            rows={1}
            value={input}
            maxLength={MAX_QUESTION_CHARS}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void ask(input);
              }
            }}
            placeholder={listening ? "Listening…" : "Ask a question"}
            className="max-h-28 min-h-11 flex-1 resize-none rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2.5 text-base text-slate-100 sm:text-sm placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus-visible:outline-2 focus-visible:outline-cyan-400"
          />
          {canDictate ? (
            <button
              type="button"
              onClick={() => void dictate()}
              aria-pressed={listening}
              aria-label={listening ? "Stop listening" : "Speak your question"}
              className={cn(iconButton, listening && "bg-rose-500/20 text-rose-200 motion-safe:animate-pulse")}
            >
              {listening ? <MicOff className="size-5" aria-hidden="true" /> : <Mic className="size-5" aria-hidden="true" />}
            </button>
          ) : null}
          <button
            type="submit"
            disabled={pending || !input.trim()}
            aria-label="Send question"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:opacity-40"
          >
            <Send className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-slate-400">
          <Info className="mt-px size-3 shrink-0" aria-hidden="true" />
          <span>
            Answers come only from this portfolio&apos;s content, written by AI, and can be wrong. Questions are not stored.{" "}
            {input.length > MAX_QUESTION_CHARS - 80 ? `${input.length}/${MAX_QUESTION_CHARS}` : null}
          </span>
        </p>
      </form>
    </section>
  );
}
