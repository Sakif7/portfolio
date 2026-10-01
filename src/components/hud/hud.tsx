"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import {
  attachKeyboard,
  hasMoved,
  onFirstMove,
  pressInteract,
  setInputEnabled,
} from "@/lib/game/input";
import { cn } from "@/lib/utils";
import { useGame } from "@/stores/game";

import { InputLayer } from "./input-layer";

const COARSE = "(pointer: coarse)";

/**
 * Everything on screen while playing: the game's input surface, a menu
 * button, the controls hint until the first move, and the prompt for the
 * interaction point in reach. Nothing else covers the world.
 */
export function Hud() {
  const playing = useGame((s) => s.phase === "playing");
  const [menuOpen, setMenuOpen] = useState(false);
  const hintId = useId();
  const touch = useSyncExternalStore(
    subscribeCoarse,
    () => window.matchMedia(COARSE).matches,
    () => false,
  );

  useEffect(() => attachKeyboard(), []);

  useEffect(() => {
    setInputEnabled(playing && !menuOpen);
  }, [playing, menuOpen]);

  // Esc or M opens the menu; inside it, Esc closes it (the dialog's own).
  useEffect(() => {
    if (!playing || menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.code !== "KeyM") return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea")
      )
        return;
      event.preventDefault();
      setMenuOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, menuOpen]);

  if (!playing) return null;

  return (
    <>
      <InputLayer key={String(menuOpen)} describedBy={hintId} />
      <div className="pointer-events-none fixed inset-0 z-40">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="cut-corner pointer-events-auto absolute top-[max(1rem,env(safe-area-inset-top))] right-page px-4 py-2.5 text-meta text-paper transition-transform duration-(--duration-fast) ease-out-expo hover:[--cut-line:var(--color-muted)] active:scale-[0.97]"
        >
          Menu
        </button>
        <ControlsHint id={hintId} touch={touch} />
        <InteractionPrompt touch={touch} />
      </div>
      <Menu open={menuOpen} touch={touch} onClose={() => setMenuOpen(false)} />
    </>
  );
}

function subscribeCoarse(onChange: () => void) {
  const media = window.matchMedia(COARSE);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** How to move, until the player first does this visit. */
function ControlsHint({ id, touch }: { id: string; touch: boolean }) {
  const [moved, setMoved] = useState(hasMoved);

  useEffect(() => {
    if (moved) return;
    return onFirstMove(() => setMoved(true));
  }, [moved]);

  return (
    <p
      id={id}
      aria-hidden={moved}
      className={cn(
        "absolute inset-x-page bottom-[max(2rem,env(safe-area-inset-bottom))] text-center text-meta text-paper transition-opacity duration-(--duration-base) ease-out-expo",
        moved && "opacity-0",
      )}
    >
      {touch
        ? "Drag on the left half to move, or tap the ground to walk there."
        : "Move with WASD or the arrow keys, or click the ground to walk there."}
    </p>
  );
}

/** "E Read the quest board" while an interaction point is in reach. */
function InteractionPrompt({ touch }: { touch: boolean }) {
  const prompt = useGame((s) => s.prompt);

  return (
    <div
      aria-live="polite"
      className="absolute inset-x-0 bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4rem))] flex justify-center"
    >
      {prompt ? (
        <button
          type="button"
          onClick={pressInteract}
          className="cut-corner pointer-events-auto flex items-center gap-3 px-4 py-2.5 text-body text-paper"
        >
          {touch ? null : (
            <kbd className="grid size-7 place-items-center border border-edge font-sans text-meta">
              E
            </kbd>
          )}
          {prompt.label}
        </button>
      ) : null}
    </div>
  );
}

const KEYBOARD_CONTROLS = [
  ["Move", "WASD or the arrow keys"],
  ["Walk somewhere", "Click the ground"],
  ["Sprint", "Shift"],
  ["Jump", "Space"],
  ["Interact", "E"],
  ["Turn the camera", "Drag with the right mouse button"],
  ["Zoom", "Scroll"],
  ["Menu", "Esc or M"],
] as const;

const TOUCH_CONTROLS = [
  ["Move", "Drag on the left half"],
  ["Sprint", "Push the stick to its edge"],
  ["Walk somewhere", "Tap the ground"],
  ["Turn the camera", "Drag on the right half"],
  ["Zoom", "Pinch"],
] as const;

/** The pause menu: the quick view, the controls, and back to the world. */
function Menu({
  open,
  touch,
  onClose,
}: {
  open: boolean;
  touch: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  const toQuickView = () => {
    onClose();
    useGame.getState().setPhase("ready");
    // The page is back once React has rendered it.
    requestAnimationFrame(() =>
      document.getElementById("work")?.scrollIntoView({ block: "start" }),
    );
  };

  return (
    // The cut shape sits on an inner wrapper: cut-corner sets position:
    // relative, which would pull a modal dialog out of its centred place.
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-[min(28rem,calc(100%-2*var(--spacing-page)))] max-w-none border-0 bg-transparent p-0 text-paper backdrop:bg-deep/60"
    >
      <div className="cut-corner p-8 [--cut-fill:var(--color-dusk)] [--cut:12px]">
        <h2
          id={titleId}
          className="font-display text-heading font-stretch-110%"
        >
          Menu
        </h2>
        <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
          <button
            type="button"
            onClick={onClose}
            className="cut-corner px-5 py-3 text-body font-medium text-paper hover:[--cut-line:var(--color-muted)]"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={toQuickView}
            className="link-underline text-body text-paper"
          >
            Quick view
          </button>
        </div>
        <h3 className="mt-10 text-meta text-muted">Controls</h3>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-meta">
          {(touch ? TOUCH_CONTROLS : KEYBOARD_CONTROLS).map(
            ([action, keys]) => (
              <div key={action} className="contents">
                <dt className="text-muted">{action}</dt>
                <dd>{keys}</dd>
              </div>
            ),
          )}
        </dl>
      </div>
    </dialog>
  );
}
