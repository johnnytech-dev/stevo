/** Everything voice control needs at runtime, loaded on the first tap of a mic button. */
export { getCommands, type VoiceAction, type VoiceCommand } from "./commands";
export { matchCommand } from "./match";
export { listenOnce } from "./recognizer";
export { VOICE_LANGUAGES } from "./aliases";
