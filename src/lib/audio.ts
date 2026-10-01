// One AudioContext for the whole site. Browsers only let it start inside a
// user gesture, so the click that opens the world unlocks it.
let context: AudioContext | null = null;

/** Call synchronously from a click or key handler. */
export function unlockAudio(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

/** The unlocked context, or null before the first gesture. */
export function getAudioContext(): AudioContext | null {
  return context;
}
