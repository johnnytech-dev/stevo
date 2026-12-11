import type { VoiceCommand } from "./commands";

/** Lower-case, strip accents and punctuation, drop polite filler words. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "") // combining accents
    .replace(/[^a-z0-9'\s]/g, " ")
    .replace(/\b(please|can you|could you|hey|okay|ok|now)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function similarity(a: string, b: string): number {
  const longest = Math.max(a.length, b.length);
  return longest === 0 ? 1 : 1 - levenshtein(a, b) / longest;
}

/** How well a phrase matches the transcript, from 0 to 1. */
export function scorePhrase(transcript: string, phrase: string): number {
  if (transcript === phrase) return 1;
  const words = transcript.split(" ");
  const phraseWords = phrase.split(" ");
  // Phrase appears as whole words inside a longer sentence ("please go to projects now").
  if (` ${transcript} `.includes(` ${phrase} `)) return 0.92 + 0.06 * (phraseWords.length / words.length);
  // Otherwise compare against word windows of about the same length, to tolerate mis-hearings
  // ("tech stock" for "tech stack").
  let best = similarity(transcript, phrase) * 0.9;
  for (let size = Math.max(1, phraseWords.length - 1); size <= phraseWords.length + 1; size++) {
    for (let i = 0; i + size <= words.length; i++) {
      best = Math.max(best, similarity(words.slice(i, i + size).join(" "), phrase) * 0.88);
    }
  }
  return best;
}

export interface Match {
  command: VoiceCommand;
  score: number;
}

const QUESTION_START = /^(what|who|whom|whose|which|why|how|when|where|is|are|was|were|does|do|did|can|could|has|have|tell me)\b/;

/** Minimum score to accept a command. */
export const MATCH_THRESHOLD = 0.74;

/** Best-matching command, or null when nothing is close enough. */
export function matchCommand(transcript: string, commands: VoiceCommand[]): Match | null {
  const text = normalize(transcript);
  if (!text) return null;
  let best: Match | null = null;
  for (const command of commands) {
    for (const list of Object.values(command.phrases)) {
      for (const phrase of list ?? []) {
        const score = scorePhrase(text, normalize(phrase));
        if (!best || score > best.score + 1e-6) best = { command, score };
      }
    }
  }
  if (!best || best.score < MATCH_THRESHOLD) return null;
  // Questions ("what projects has he built?") go to the AI guide unless they match a phrase exactly.
  if (best.score < 1 && QUESTION_START.test(text)) return null;
  return best;
}
