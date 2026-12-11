/** Types and limits shared by the AI guide's server route and its chat panel. */

export const GUIDE_SECTIONS = ["about", "projects", "experience", "stack", "contact"] as const;
export type GuideSection = (typeof GUIDE_SECTIONS)[number];

/** Longest question a visitor can send. */
export const MAX_QUESTION_CHARS = 500;
/** Earlier turns sent along with a question (user + assistant messages). */
export const MAX_HISTORY_MESSAGES = 8;

export interface GuideMessage {
  role: "user" | "assistant";
  content: string;
}

export interface GuideReply {
  answer: string;
  /** Pads the answer refers to, for "Go to" buttons. */
  sections: GuideSection[];
}

export interface GuideError {
  error: "unavailable" | "rate-limited" | "invalid" | "failed";
  /** Friendly text to show in the chat. */
  message: string;
}

export const GUIDE_FALLBACK =
  "The guide is resting right now, so I can't answer. You can still drive to the pads, or open the Contact pad to reach Steven directly.";
