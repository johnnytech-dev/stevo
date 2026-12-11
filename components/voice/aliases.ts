/**
 * Extra voice-command phrases and languages.
 *
 * ============================================================================
 * TODO(owner): REVIEW BEFORE ENABLING. The Swahili phrases below are UNVERIFIED
 * placeholders written as a starting point. Please check them with a native
 * speaker. Luganda is left empty for you to fill in.
 * ============================================================================
 *
 * How it works:
 * - Keys are command ids from commands.ts ("goto-projects", "open-contact", "honk", ...).
 * - Phrases are matched loosely (case, punctuation and small mis-hearings are tolerated).
 * - A language is only used when `enabled` is true. Browsers recognise speech in one
 *   language at a time (`recognitionLang`); Swahili (sw-KE / sw-TZ) is supported by
 *   Chrome on many devices, while Luganda (lg-UG) is not widely supported yet.
 */

export type VoiceLang = "en" | "sw" | "lg";

export const VOICE_LANGUAGES: Record<VoiceLang, { label: string; recognitionLang: string; enabled: boolean }> = {
  en: { label: "English", recognitionLang: "en-US", enabled: true },
  // TODO(owner): set enabled to true after reviewing the phrases below.
  sw: { label: "Kiswahili", recognitionLang: "sw-KE", enabled: false },
  // TODO(owner): add Luganda phrases, then test whether your browser recognises lg-UG.
  lg: { label: "Luganda", recognitionLang: "lg-UG", enabled: false },
};

export const VOICE_ALIASES: Record<string, Partial<Record<VoiceLang, string[]>>> = {
  // UNVERIFIED placeholders. TODO(owner): review.
  "goto-projects": { sw: ["nenda kwenye miradi", "miradi"], lg: [] },
  "goto-about": { sw: ["kuhusu"], lg: [] },
  "goto-experience": { sw: ["uzoefu"], lg: [] },
  "goto-stack": { sw: ["ujuzi"], lg: [] },
  "goto-contact": { sw: ["mawasiliano"], lg: [] },
  "open-contact": { sw: ["fungua mawasiliano"], lg: [] },
  honk: { sw: ["piga honi"], lg: [] },
  mute: { sw: ["zima sauti"], lg: [] },
  unmute: { sw: ["washa sauti"], lg: [] },
};
