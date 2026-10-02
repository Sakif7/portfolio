"use client";

import { useFrame } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef } from "react";
import { Vector3, type Object3D } from "three";

import { registerInteraction } from "@/lib/game/interactions";
import { isBusy, useGame } from "@/stores/game";

import { loadGLTF } from "../gltf";
import { boxOf, GATE_URL } from "./gate-plaza";
import { setPlace } from "./places";
import { QuestNotices } from "./quest-notices";
import { focusCamera, rig, type Focus } from "./rig";

// The torii stands across the path at z = -2.8; the player walks north
// (toward -Z) under it, between its pillars. The introduction starts a few
// steps on: the low sun lays the west pillar's shadow over the path just
// past the gate, and Sakif turns to the camera to talk, so he'd say hello in
// the dark. By the first lanterns he stops in the light.
const GATE = { z: -4.4, halfWidth: 1.9 };
const INTRO_KEY = "kesagiri:intro";

/**
 * The gate's markers made usable: the quest board opens its panel with the
 * camera on the board (and its notices say what's in it), and the signpost
 * speaks. The first time this session that the player walks through the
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
    const { board, sign, focus } = marks;
    if (board) {
      off.push(
        registerInteraction({
          id: "quest-board",
          label: "Read the quest board",
          ...board,
          onInteract: () => useGame.getState().setBoard("quest"),
        }),
      );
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
    if (board && focus) {
      // Standing at the board's marker, facing the board.
      setPlace("quest-board", {
        x: board.x,
        z: board.z,
        facing: Math.atan2(-focus.facing.x, -focus.facing.z),
      });
    }
    // Reading the board puts the camera on it; the introduction's end
    // lets it go back to following.
    const speaking = talk.current;
    off.push(
      useGame.subscribe((state, previous) => {
        if (state.board !== previous.board) {
          focusCamera(state.board === "quest" ? focus : null);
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

  return marks.focus ? <QuestNotices board={marks.focus} /> : null;
}

/** The interaction markers, and the quest board's face for the camera. */
function readMarks(scene: Object3D) {
  scene.updateMatrixWorld(true);
  const point = (name: string) => {
    const marker = scene.getObjectByName(name);
    if (!marker) return null;
    const at = marker.getWorldPosition(new Vector3());
    return { x: at.x, z: at.z, radius: Number(marker.userData.radius ?? 2) };
  };
  const board = point("interact_quest_board");
  const collider = scene.getObjectByName("col_board");
  let focus: Focus | null = null;
  if (board && collider) {
    const box = boxOf(collider);
    const centre = new Vector3(...box.position);
    // The board faces its marker. Its collider stands on the ground; the
    // panel and roof span the upper three quarters of it.
    const facing = new Vector3(
      board.x - centre.x,
      0,
      board.z - centre.z,
    ).normalize();
    focus = {
      centre: centre.setY(centre.y + box.halfSize[1] * 0.4),
      facing,
      width: box.halfSize[0] * 2,
      height: box.halfSize[1] * 1.5,
      margin: { across: 0.6, up: 0.9 },
      panel: "board",
    };
  }
  return { board, sign: point("interact_signpost"), focus };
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
