import type { ZoneId } from "../explore/zones";
import { VOICE_ALIASES, VOICE_LANGUAGES, type VoiceLang } from "./aliases";

/**
 * Voice commands, as data. To add phrases (including Luganda or Swahili), edit aliases.ts;
 * the matching logic in match.ts does not need to change.
 */

export type VoiceAction =
  | { kind: "goto"; zone: ZoneId }
  | { kind: "open"; zone: ZoneId }
  | { kind: "reset" }
  | { kind: "honk" }
  | { kind: "mute" }
  | { kind: "unmute" }
  | { kind: "boost" };

export interface VoiceCommand {
  /** Stable id, e.g. "goto-projects". Also used (alone) in analytics. */
  id: string;
  action: VoiceAction;
  /** Human-readable label for feedback, e.g. "Going to Projects". */
  feedback: string;
  phrases: Partial<Record<VoiceLang, string[]>>;
}

const ZONE_WORDS: Record<ZoneId, { label: string; words: string[] }> = {
  about: { label: "About", words: ["about", "about me", "about him", "about steven", "bio"] },
  projects: { label: "Projects", words: ["projects", "project", "portfolio", "my work"] },
  experience: { label: "Experience", words: ["experience", "experiences", "work history", "leadership"] },
  stack: { label: "Tech Stack", words: ["tech stack", "stack", "skills", "technologies", "tech"] },
  contact: { label: "Contact", words: ["contact", "contacts", "contact me", "contact details"] },
};

const GO_VERBS = ["go to", "drive to", "take me to", "show me", "show", "navigate to", "go"];
const OPEN_VERBS = ["open", "open the", "read"];

function zoneCommands(): VoiceCommand[] {
  return (Object.keys(ZONE_WORDS) as ZoneId[]).flatMap((zone) => {
    const { label, words } = ZONE_WORDS[zone];
    const go: VoiceCommand = {
      id: `goto-${zone}`,
      action: { kind: "goto", zone },
      feedback: `Going to ${label}`,
      // A bare section name ("projects") also counts as "go to".
      phrases: { en: [...words, ...GO_VERBS.flatMap((v) => words.map((w) => `${v} ${w}`))] },
    };
    const open: VoiceCommand = {
      id: `open-${zone}`,
      action: { kind: "open", zone },
      feedback: `Opening ${label}`,
      phrases: { en: OPEN_VERBS.flatMap((v) => words.map((w) => `${v} ${w}`)) },
    };
    return [go, open];
  });
}

const BASE_COMMANDS: VoiceCommand[] = [
  ...zoneCommands(),
  {
    id: "reset",
    action: { kind: "reset" },
    feedback: "Resetting the car",
    phrases: { en: ["reset", "reset car", "reset the car", "respawn", "start over", "i'm stuck", "i am stuck", "stuck"] },
  },
  {
    id: "honk",
    action: { kind: "honk" },
    feedback: "Honk!",
    phrases: { en: ["honk", "horn", "beep", "honk the horn", "sound the horn"] },
  },
  {
    id: "mute",
    action: { kind: "mute" },
    feedback: "Sound off",
    phrases: { en: ["mute", "mute sound", "sound off", "turn sound off", "be quiet", "silence"] },
  },
  {
    id: "unmute",
    action: { kind: "unmute" },
    feedback: "Sound on",
    phrases: { en: ["unmute", "un mute", "sound on", "turn sound on", "turn on sound"] },
  },
  {
    id: "boost",
    action: { kind: "boost" },
    feedback: "Boost!",
    phrases: { en: ["boost", "turbo", "go fast", "speed up", "faster"] },
  },
];

/** Commands with the extra aliases from aliases.ts merged in, for the enabled languages only. */
export function getCommands(): VoiceCommand[] {
  return BASE_COMMANDS.map((command) => {
    const extra = VOICE_ALIASES[command.id] ?? {};
    const phrases: Partial<Record<VoiceLang, string[]>> = {};
    for (const lang of Object.keys(VOICE_LANGUAGES) as VoiceLang[]) {
      if (!VOICE_LANGUAGES[lang].enabled) continue;
      const list = [...(command.phrases[lang] ?? []), ...(extra[lang] ?? [])];
      if (list.length) phrases[lang] = list;
    }
    return { ...command, phrases };
  });
}

/** A few examples to show in the UI. */
export const VOICE_EXAMPLES = ["Go to projects", "Open contact", "Honk", "Reset", "Mute"];
