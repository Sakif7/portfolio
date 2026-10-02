// One AudioContext for the whole site, behind a master gain that mutes it.
// Browsers only let a context start inside a user gesture, so the click that
// opens the world unlocks it; samples are decoded before that, offline.

let context: AudioContext | null = null;
let master: GainNode | null = null;

const MUTE_KEY = "kesagiri:muted";
let muted = readMuted();
const muteListeners = new Set<() => void>();

/** Call synchronously from a click or key handler. */
export function unlockAudio(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(context.destination);
    // Nothing plays to a hidden tab.
    document.addEventListener("visibilitychange", () => {
      if (!context) return;
      void (document.hidden ? context.suspend() : context.resume());
    });
  }
  if (context.state === "suspended") void context.resume();
  return context;
}

/** The unlocked context, or null before the first gesture. */
export function getAudioContext(): AudioContext | null {
  return context;
}

/** Where every sound goes: the master gain, before the speakers. */
export function getOutput(): AudioNode | null {
  return master;
}

export function isMuted() {
  return muted;
}

/** Mutes or unmutes everything, remembered for the next visit. */
export function setMuted(next: boolean) {
  muted = next;
  try {
    localStorage.setItem(MUTE_KEY, next ? "1" : "0");
  } catch {
    // Storage can be off; the choice still holds for this visit.
  }
  if (context && master) {
    master.gain.setTargetAtTime(next ? 0 : 1, context.currentTime, 0.02);
  }
  for (const listener of muteListeners) listener();
}

/** For useSyncExternalStore: called whenever the mute changes. */
export function onMuteChange(listener: () => void) {
  muteListeners.add(listener);
  return () => {
    muteListeners.delete(listener);
  };
}

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}
