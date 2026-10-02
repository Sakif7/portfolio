"use client";

import { useFrame } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef } from "react";
import { Vector3, type Object3D } from "three";

import { registerInteraction } from "@/lib/game/interactions";
import { isBusy, useGame, type Board } from "@/stores/game";

import { loadGLTF } from "../gltf";
import { BoardNotices, type NoticeLayout } from "./board-notices";
import { boxOf, GATE_URL } from "./gate-plaza";
import { setPlace } from "./places";
import { focusCamera, rig, type Focus } from "./rig";

// The torii stands across the path at z = -2.8; the player walks north
// (toward -Z) under it, between its pillars. The introduction starts a few
// steps on: the low sun lays the west pillar's shadow over the path just
// past the gate, and Sakif turns to the camera to talk, so he'd say hello in
// the dark. By the first lanterns he stops in the light.
const GATE = { z: -4.4, halfWidth: 1.9 };
const INTRO_KEY = "kesagiri:intro";

/**
 * The plaza's two boards: the markers that make them readable, their
 * colliders (for the camera's framing) and their notices' layout, as built.
 */
const BOARDS: Record<
  Board,
  { marker: string; collider: string; label: string; layout: NoticeLayout }
> = {
  quest: {
    marker: "interact_quest_board",
    collider: "col_board",
    label: "Read the quest board",
    layout: { width: 2.3, count: 3 },
  },
  side: {
    marker: "interact_side_board",
    collider: "col_side_board",
    label: "Read the side-quest board",
    layout: { width: 1.6, count: 4 },
  },
};

/**
 * The gate's markers made usable: each board opens its panel with the
 * camera on it (and its notices say what's in it), and the signpost speaks. The first time this session that the player walks through the
 * torii, Sakif introduces himself.
 */
export function Landmarks() {
  const gltf = use(loadGLTF(GATE_URL));
  const marks = useMemo(() => readMarks(gltf.scene), [gltf]);
  const lastZ = useRef<number | null>(null);
  // While he introduces himself, the camera comes in to talk: his figure
  // from the knees up, his wave included, over the dialogue box.
  const talk = useRef<Focus>({
    centre: new Vector3(),
    facing: new Vector3(0, 0, 1),
    width: 1.1,
    height: 1.6,
    margin: { across: 0.35, up: 0.25 },
    panel: "dialogue",
  });

  useEffect(() => {
    const off: (() => void)[] = [];
    const { boards, sign } = marks;
    for (const [id, board] of Object.entries(boards) as [Board, Read][]) {
      off.push(
        registerInteraction({
          id: `${id}-board`,
          label: BOARDS[id].label,
          ...board.point,
          onInteract: () => useGame.getState().setBoard(id),
        }),
      );
      // Standing at the board's marker, facing the board.
      setPlace(`${id}-board`, {
        x: board.point.x,
        z: board.point.z,
        facing: Math.atan2(-board.focus.facing.x, -board.focus.facing.z),
      });
    }
    if (sign) {
      off.push(
        registerInteraction({
          id: "signpost",
          label: "Read the signpost",
          ...sign,
          onInteract: () => useGame.getState().say("signpost"),
        }),
      );
    }
    // Reading the board puts the camera on it; the introduction's end
    // lets it go back to following.
    const speaking = talk.current;
    off.push(
      useGame.subscribe((state, previous) => {
        if (state.board !== previous.board) {
          focusCamera(
            state.board ? (boards[state.board]?.focus ?? null) : null,
          );
        }
        if (previous.dialogue === "intro" && state.dialogue !== "intro") {
          if (rig.focus === speaking) focusCamera(null);
        }
      }),
    );
    return () => {
      for (const unregister of off) unregister();
      focusCamera(null);
    };
  }, [marks]);

  useFrame(() => {
    const game = useGame.getState();
    // The talking shot follows him as he slows to a stop.
    if (game.dialogue === "intro") {
      talk.current.centre.set(rig.player.x, rig.player.y + 1.2, rig.player.z);
    }
    if (game.phase !== "playing") {
      lastZ.current = null;
      return;
    }
    const before = lastZ.current;
    lastZ.current = rig.player.z;
    if (before === null || isBusy(game)) return;
    const through =
      before > GATE.z &&
      rig.player.z <= GATE.z &&
      Math.abs(rig.player.x) < GATE.halfWidth;
    if (through && !introSeen()) {
      markIntroSeen();
      // Square on from where the camera is; he turns to face it.
      talk.current.facing.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw));
      talk.current.centre.set(rig.player.x, rig.player.y + 1.2, rig.player.z);
      focusCamera(talk.current);
      game.say("intro");
    }
  });

  return (
    <>
      {(Object.entries(marks.boards) as [Board, Read][]).map(([id, board]) => (
        <BoardNotices
          key={id}
          board={id}
          focus={board.focus}
          layout={BOARDS[id].layout}
        />
      ))}
    </>
  );
}

/** A board as read from the gate asset: where to stand, and its face. */
interface Read {
  point: { x: number; z: number; radius: number };
  focus: Focus;
}

/** The interaction markers, and each board's face for the camera. */
function readMarks(scene: Object3D) {
  scene.updateMatrixWorld(true);
  const point = (name: string) => {
    const marker = scene.getObjectByName(name);
    if (!marker) return null;
    const at = marker.getWorldPosition(new Vector3());
    return { x: at.x, z: at.z, radius: Number(marker.userData.radius ?? 2) };
  };
  const boards: Partial<Record<Board, Read>> = {};
  for (const [id, spec] of Object.entries(BOARDS) as [
    Board,
    (typeof BOARDS)[Board],
  ][]) {
    const at = point(spec.marker);
    const collider = scene.getObjectByName(spec.collider);
    if (!at || !collider) continue;
    const box = boxOf(collider);
    const centre = new Vector3(...box.position);
    // A board faces its marker. Its collider stands on the ground; the
    // panel and roof span the upper three quarters of it.
    const facing = new Vector3(at.x - centre.x, 0, at.z - centre.z).normalize();
    boards[id] = {
      point: at,
      focus: {
        centre: centre.setY(centre.y + box.halfSize[1] * 0.4),
        facing,
        width: box.halfSize[0] * 2,
        height: box.halfSize[1] * 1.5,
        margin: { across: 0.6, up: 0.9 },
        panel: "board",
      },
    };
  }
  return { boards, sign: point("interact_signpost") };
}

// The intro plays once a browser session; storage can be off or full.
let introShown = false;

function introSeen() {
  if (introShown) return true;
  try {
    return sessionStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}

function markIntroSeen() {
  introShown = true;
  try {
    sessionStorage.setItem(INTRO_KEY, "1");
  } catch {
    // The module flag still covers this visit.
  }
}
