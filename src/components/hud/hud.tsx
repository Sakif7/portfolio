"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useSyncExternalStore } from "react";

import { ContactDetails } from "@/components/contact/contact-details";
import { InkStroke } from "@/components/ui/ink-stroke";
import { Keycap } from "@/components/ui/keycap";
import { startAmbience, stopAmbience } from "@/lib/ambience";
import {
  attachKeyboard,
  hasMoved,
  onFirstMove,
  pressCut,
  pressInteract,
  setInputEnabled,
} from "@/lib/game/input";
import * as sfx from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { isBusy, useGame, type Notice, type SpeechId } from "@/stores/game";

import { BoardPanel } from "./board-panel";
import type { HudContent, Quest } from "./content";
import { DialogueBox } from "./dialogue-box";
import { InputLayer } from "./input-layer";
import { Menu } from "./menu";
import { WorkList } from "./work-list";

const COARSE = "(pointer: coarse)";

/** Keys that open a page over the world, by their code. */
const PAGE_KEYS: Record<string, string | undefined> = {
  KeyC: "/about",
  KeyI: "/3d",
};

/**
 * Everything on screen while playing: the game's input surface, a menu
 * button, the controls hint until the first move, the prompt for the
 * interaction point in reach, and what they open: the menu, the quest board
 * and the dialogue box. The content comes from the server, as props.
 */
export function Hud({ content }: { content: HudContent }) {
  const playing = useGame((s) => s.phase === "playing");
  const busy = useGame(isBusy);
  const panel = useGame((s) => s.panel);
  const dialogue = useGame((s) => s.dialogue);
  const speech = dialogue ? speechOf(content, dialogue) : null;
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [announcer, setAnnouncer] = useState<HTMLElement | null>(null);
  const hintId = useId();
  const touch = useSyncExternalStore(
    subscribeCoarse,
    () => window.matchMedia(COARSE).matches,
    () => false,
  );

  useEffect(() => attachKeyboard(), []);

  // The board's paper notices name the main quests. The world gets the
  // words from here, so the 3D bundle carries no copy of its own.
  useEffect(() => {
    useGame.getState().setNotices({ quest: content.quests.map(toNotice) });
  }, [content.quests]);

  // The same for the milestones' years and prompts.
  useEffect(() => {
    useGame
      .getState()
      .setMilestones(
        content.milestones.map(({ year, label }) => ({ year, label })),
      );
  }, [content.milestones]);

  // The world stops listening while anything else has the player's attention.
  useEffect(() => {
    setInputEnabled(playing && !menuOpen && !busy);
  }, [playing, menuOpen, busy]);

  // L switches the sound off and on, anywhere in the world but a text field.
  useEffect(() => {
    if (!playing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "KeyL" || event.repeat) return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea")
      )
        return;
      sfx.toggleSound();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing]);

  // C opens the character sheet over the world and I the 3D work (the
  // inventory), as RPG players will try.
  useEffect(() => {
    if (!playing || menuOpen || busy) return;
    const onKey = (event: KeyboardEvent) => {
      const page = PAGE_KEYS[event.code];
      if (!page || event.repeat) return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea")
      )
        return;
      router.push(page, { scroll: false });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, menuOpen, busy, router]);

  // A page the world asks for (going into the armory opens the 3D work)
  // opens over it, as those keys do.
  const visit = useGame((s) => s.visit);
  useEffect(() => {
    if (!visit) return;
    useGame.getState().setVisit(null);
    router.push(visit, { scroll: false });
  }, [visit, router]);

  // Esc or M opens the menu; inside it, Esc closes it (the dialog's own).
  // A board, the dialogue or a case study handles its own Esc.
  useEffect(() => {
    if (!playing || menuOpen || busy) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.code !== "KeyM") return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea")
      )
        return;
      event.preventDefault();
      sfx.uiOpen();
      setMenuOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, menuOpen, busy]);

  if (!playing) return null;

  return (
    <>
      <Ambience />
      <InputLayer key={String(menuOpen)} describedBy={hintId} />
      <div className="pointer-events-none fixed inset-0 z-40">
        <button
          type="button"
          onClick={() => {
            sfx.uiOpen();
            setMenuOpen(true);
          }}
          className="washi pointer-events-auto absolute top-[max(1rem,env(safe-area-inset-top))] right-page grid size-12 place-items-center transition-transform duration-(--duration-fast) ease-out-expo [--cut:6px] [--deckle:6px] hover:scale-[1.04] active:scale-[0.96]"
        >
          <span className="sr-only">Menu</span>
          {/* Three strokes of the brush. */}
          <span aria-hidden className="grid w-5 gap-[5px] text-ink">
            <InkStroke stroke="sweep" className="h-[3px]" />
            <InkStroke stroke="sweep" className="h-[3px]" />
            <InkStroke stroke="sweep" className="h-[3px]" />
          </span>
        </button>
        <ControlsHint id={hintId} touch={touch} hidden={busy} />
        <InteractionPrompt touch={touch} hidden={busy} />
        {touch && !busy ? <CutButton /> : null}
      </div>
      {/* Stays mounted, so screen readers hear each page that lands in it
          (a live region added with its text already in is often skipped). */}
      <p ref={setAnnouncer} aria-live="polite" className="sr-only" />
      <Menu
        open={menuOpen}
        touch={touch}
        profile={content.profile}
        quests={content.quests}
        sideQuests={content.sideQuests}
        models={content.models}
        onClose={() => {
          sfx.uiClose();
          setMenuOpen(false);
        }}
      />
      {panel === "quest" ? (
        <BoardPanel
          title="Quest board"
          description="The products I've led, then everything else I've built."
        >
          <WorkList quests={content.quests} sideQuests={content.sideQuests} />
        </BoardPanel>
      ) : null}
      {panel === "shrine" ? (
        <BoardPanel title="Contact">
          <div className="grid gap-6">
            <p className="text-muted">{content.profile.availability}</p>
            <ContactDetails profile={content.profile} />
          </div>
        </BoardPanel>
      ) : null}
      {speech ? (
        <DialogueBox
          // A new speaker starts from the first page.
          key={dialogue}
          dialogue={speech}
          touch={touch}
          announcer={announcer}
        />
      ) : null}
    </>
  );
}

/** The words for whoever is speaking: a dialogue, or a milestone's. */
function speechOf(content: HudContent, id: SpeechId) {
  if (isMilestone(id)) {
    const index = Number(id.slice("milestone-".length));
    return content.milestones[index]?.dialogue ?? null;
  }
  return content.dialogues[id];
}

function isMilestone(id: SpeechId): id is `milestone-${number}` {
  return id.startsWith("milestone-");
}

/**
 * A quest as its notice on the board: the title, the role and the year. A
 * notice is small, so a role keeps its first clause ("Founder and CEO").
 */
function toNotice(quest: Quest): Notice {
  return {
    title: quest.title,
    lines: quest.meta.map((line) => line.split(";")[0].trim()),
  };
}

/** The island's evening sounds, while the world is being played. */
function Ambience() {
  useEffect(() => {
    startAmbience();
    return () => stopAmbience();
  }, []);
  return null;
}

function subscribeCoarse(onChange: () => void) {
  const media = window.matchMedia(COARSE);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/**
 * How to move, until the player first does this visit: the keys as keycaps
 * between two fletched lines, as in the frames, over a soft shade of dusk so
 * it reads against any part of the world. Out of sight while a panel or the
 * dialogue box is up (a link into the world can open on one). The sentence
 * is what screen readers get; it also describes the game's input surface.
 */
function ControlsHint({
  id,
  touch,
  hidden,
}: {
  id: string;
  touch: boolean;
  hidden: boolean;
}) {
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
        "absolute bottom-[max(1.75rem,env(safe-area-inset-bottom))] flex items-center gap-3 text-meta text-paper transition-opacity duration-(--duration-base) ease-out-expo [text-shadow:0_1px_6px_var(--color-deep)]",
        // On touch it keeps to the stick's half, clear of the Cut button.
        touch
          ? "right-[calc(var(--spacing-page)+6rem)] left-page"
          : "inset-x-page justify-center",
        (moved || hidden) && "opacity-0",
      )}
    >
      <span className="sr-only">
        {touch
          ? "Drag on the left half to move, or tap the ground to walk there."
          : "Move with WASD or the arrow keys, or click the ground to walk there."}
      </span>
      {/* A soft shade of dusk behind the line, for any ground. */}
      <span
        aria-hidden
        className="absolute -inset-x-16 -inset-y-6 -z-10 bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--color-deep),transparent_45%),transparent)]"
      />
      {touch ? null : <Fletching side="left" />}
      <span aria-hidden className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {touch ? (
          "Drag on the left half to move"
        ) : (
          <>
            <span className="flex items-center gap-1">
              {["W", "A", "S", "D"].map((key) => (
                <Keycap key={key} tone="outline">
                  {key}
                </Keycap>
              ))}
            </span>
            Move
          </>
        )}
        <span className="h-4 w-px bg-current opacity-50" />
        {touch
          ? "Tap the ground to walk there"
          : "Click the ground to walk there"}
      </span>
      {touch ? null : <Fletching side="right" />}
    </p>
  );
}

/** A thin line with an arrow's fletching at its outer end. Decorative. */
function Fletching({ side }: { side: "left" | "right" }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 96 12"
      className={cn(
        "hidden h-3 w-24 shrink-0 text-current opacity-70 md:block",
        side === "right" && "-scale-x-100",
      )}
    >
      <path
        d="M96 6H10M14 1 8 6l6 5M8 1 2 6l6 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
      />
    </svg>
  );
}

/**
 * "E Read the quest board" while an interaction point is in reach. Near
 * something cuttable it says "F Cut" instead, for the first few cuts. Hidden
 * rather than unmounted while a panel is up, so its live region stays put.
 */
function InteractionPrompt({
  touch,
  hidden,
}: {
  touch: boolean;
  hidden: boolean;
}) {
  const prompt = useGame((s) => s.prompt);
  const offerCut = useGame((s) => s.nearCut && s.cutsLanded < CUT_LESSONS);
  const action = hidden
    ? null
    : prompt
      ? { key: "E", label: prompt.label, press: pressInteract }
      : offerCut && !touch
        ? { key: "F", label: "Cut", press: pressCut }
        : null;

  return (
    <div
      aria-live="polite"
      className="absolute inset-x-0 bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4rem))] flex justify-center"
    >
      {action ? (
        <button
          type="button"
          onClick={action.press}
          className="washi pointer-events-auto flex items-center gap-3 py-3 pr-6 pl-4 font-display text-body font-medium transition-[opacity,translate] duration-(--duration-fast) ease-out-expo [--cut:6px] [--deckle:6px] starting:translate-y-1.5 starting:opacity-0"
        >
          {touch ? null : <Keycap>{action.key}</Keycap>}
          {action.label}
        </button>
      ) : null}
    </div>
  );
}

/** Cuts after which the prompt has made its point. */
const CUT_LESSONS = 3;

/**
 * The touch screen's cut, under the right thumb: a round sheet of washi with
 * an ensō brushed round it. It cuts on touch down, not on release, so a
 * swing answers at once; a keyboard's click still works.
 */
function CutButton() {
  return (
    <button
      type="button"
      onPointerDown={(event) => {
        event.preventDefault();
        pressCut();
      }}
      onClick={(event) => {
        if (event.detail === 0) pressCut();
      }}
      className="washi pointer-events-auto absolute right-page bottom-[max(2rem,env(safe-area-inset-bottom))] grid size-[4.5rem] touch-none place-items-center font-display text-body font-semibold select-none [--cut:0px] [--deckle:6px] before:rounded-full active:scale-[0.94]"
    >
      <InkStroke stroke="enso" className="absolute inset-1.5 text-ink" />
      <span className="relative">Cut</span>
    </button>
  );
}
