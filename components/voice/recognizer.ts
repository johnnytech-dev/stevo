/**
 * Thin wrapper around the browser's Web Speech API (SpeechRecognition).
 * Support varies: Chrome, Edge and Safari have it; Firefox does not (the mic button is hidden there).
 * The microphone permission prompt appears only when listening starts, i.e. after a tap on a mic button.
 */

interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionResult {
  isFinal: boolean;
  0: RecognitionAlternative;
}
interface RecognitionEvent {
  resultIndex: number;
  results: { length: number; [index: number]: RecognitionResult };
}
interface RecognitionErrorEvent {
  error: string;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

export interface ListenHandlers {
  /** Live (not yet final) transcript. */
  onInterim?: (text: string) => void;
  /** The final transcript of one utterance. */
  onFinal: (text: string) => void;
  /** A friendly error message. */
  onError?: (message: string, code: string) => void;
  /** Always called last. */
  onEnd?: () => void;
}

const ERROR_MESSAGES: Record<string, string> = {
  "not-allowed":
    "Microphone access is blocked. You can allow it in your browser's site settings, or keep using the keyboard and buttons.",
  "service-not-allowed": "Speech recognition isn't allowed in this browser. The keyboard and buttons still work.",
  "no-speech": "I didn't hear anything. Tap the mic and try again.",
  "audio-capture": "No microphone was found.",
  network: "Speech recognition needs an internet connection in this browser.",
  "language-not-supported": "This browser can't recognise that language yet.",
};

/** Starts listening for one utterance. Returns a function that stops early. */
export function listenOnce(lang: string, handlers: ListenHandlers): () => void {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) {
    handlers.onError?.("Voice control isn't supported in this browser.", "unsupported");
    handlers.onEnd?.();
    return () => {};
  }

  const recognition = new Ctor();
  recognition.lang = lang;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let finalText = "";
  let ended = false;
  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) finalText += result[0].transcript;
      else interim += result[0].transcript;
    }
    if (interim) handlers.onInterim?.(finalText + interim);
  };
  recognition.onerror = (event) => {
    if (event.error === "aborted") return;
    handlers.onError?.(ERROR_MESSAGES[event.error] ?? "Voice input stopped unexpectedly. Please try again.", event.error);
  };
  recognition.onend = () => {
    if (ended) return;
    ended = true;
    const text = finalText.trim();
    if (text) handlers.onFinal(text);
    handlers.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    handlers.onError?.("Couldn't start the microphone. Please try again.", "start-failed");
    ended = true;
    handlers.onEnd?.();
  }
  return () => {
    try {
      recognition.stop();
    } catch {
      /* already stopped */
    }
  };
}
