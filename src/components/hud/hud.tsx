"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useSyncExternalStore } from "react";

import { ContactDetails } from "@/components/contact/contact-details";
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
import {
  CATEGORIES,
  type HudContent,
  type Quest,
  type SideQuest,
} from "./content";
import { DialogueBox } from "./dialogue-box";
import { InputLayer } from "./input-layer";
import { Menu } from "./menu";
import { QuestList } from "./quest-list";
import { SideQuestList } from "./side-quest-list";

const COARSE = "(pointer: coarse)";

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

  // The boards' paper notices say what their panels list. The world gets
  // the words from here, so the 3D bundle carries no copy of its own.
  useEffect(() => {
    useGame.getState().setNotices({
      quest: content.quests.map(toNotice),
      side: kindNotices(content.sideQuests),
    });
  }, [content.quests, content.sideQuests]);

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

  // C opens the character sheet over the world, as RPG players will try.
  useEffect(() => {
    if (!playing || menuOpen || busy) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "KeyC" || event.repeat) return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea")
      )
        return;
      router.push("/about", { scroll: false });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, menuOpen, busy, router]);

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
          className="cut-corner pointer-events-auto absolute top-[max(1rem,env(safe-area-inset-top))] right-page px-4 py-2.5 text-meta text-paper transition-transform duration-(--duration-fast) ease-out-expo hover:[--cut-line:var(--color-muted)] active:scale-[0.97]"
        >
          Menu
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
        onClose={() => {
          sfx.uiClose();
          setMenuOpen(false);
        }}
      />
      {panel === "quest" ? (
        <BoardPanel title="Quest board">
          <QuestList quests={content.quests} />
        </BoardPanel>
      ) : null}
      {panel === "side" ? (
        <BoardPanel title="Side quests">
          <SideQuestList quests={content.sideQuests} />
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

/** The side-quest board's notices: each kind of work, and how much of it. */
function kindNotices(quests: SideQuest[]): Notice[] {
  const notices: Notice[] = [];
  for (const category of CATEGORIES) {
    const count = quests.filter((q) => q.category === category.id).length;
    if (count === 0) continue;
    notices.push({
      title: category.name,
      lines: [count === 1 ? "1 project" : `${count} projects`],
    });
  }
  return notices;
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
 * How to move, until the player first does this visit. Out of sight while a
 * panel or the dialogue box is up (a link into the world can open on one).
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
        "absolute bottom-[max(2rem,env(safe-area-inset-bottom))] text-meta text-paper transition-opacity duration-(--duration-base) ease-out-expo",
        // On touch it keeps to the stick's half, clear of the Cut button.
        touch
          ? "right-[calc(var(--spacing-page)+5rem)] left-page text-left"
          : "inset-x-page text-center",
        (moved || hidden) && "opacity-0",
      )}
    >
      {touch
        ? "Drag on the left half to move, or tap the ground to walk there."
        : "Move with WASD or the arrow keys, or click the ground to walk there."}
    </p>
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
          className="cut-corner pointer-events-auto flex items-center gap-3 px-4 py-2.5 text-body text-paper"
        >
          {touch ? null : (
            <kbd className="grid size-7 place-items-center border border-edge font-sans text-meta">
              {action.key}
            </kbd>
          )}
          {action.label}
        </button>
      ) : null}
    </div>
  );
}

/** Cuts after which the prompt has made its point. */
const CUT_LESSONS = 3;

/**
 * The touch screen's cut, under the right thumb. It cuts on touch down, not
 * on release, so a swing answers at once; a keyboard's click still works.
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
      className="cut-corner pointer-events-auto absolute right-page bottom-[max(2rem,env(safe-area-inset-bottom))] grid size-16 touch-none place-items-center text-body font-medium text-paper select-none [--cut:10px] active:[--cut-fill:var(--color-dusk)]"
    >
      Cut
    </button>
  );
}
