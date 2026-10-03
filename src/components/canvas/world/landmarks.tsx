"use client";

import { useFrame } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef } from "react";
import { Quaternion, Vector3, type Object3D } from "three";

import type { DialogueId } from "@/lib/content";
import { registerInteraction } from "@/lib/game/interactions";
import * as sfx from "@/lib/sfx";
import { isBusy, useGame, type Board, type Panel } from "@/stores/game";

import { loadGLTF } from "../gltf";
import { BasinRipple, rippleBasin } from "./basin-ripple";
import { BoardNotices, type NoticeLayout } from "./board-notices";
import { boxOf, GATE_URL } from "./gate-plaza";
import { MilestoneYears, type StoneFace } from "./milestone-years";
import { setPlace } from "./places";
import { focusCamera, rig, type Focus } from "./rig";
import { ShrineBell, swingBell } from "./shrine-bell";

// The torii stands across the path at z = -2.8; the player walks north
// (toward -Z) under it, between its pillars. The introduction starts a few
// steps on: the low sun lays the west pillar's shadow over the path just
// past the gate, and Sakif turns to the camera to talk, so he'd say hello in
// the dark. By the first lanterns he stops in the light.
const GATE = { z: -4.4, halfWidth: 1.9 };
const INTRO_KEY = "kesagiri:intro";

/**
 * The plaza's quest board: the marker that makes it readable, its collider
 * (for the camera's framing) and its notices' layout, as built.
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
};

/** What the prompt says at each great sword's stand, by its dialogue. */
const SWORDS: Partial<Record<DialogueId, string>> = {
  zangetsu: "Look at Zangetsu",
  "dragon-slayer": "Look at the Dragonslayer",
};

/**
 * The world's markers made usable. The quest board opens its panel with the
 * camera on it (its notices say what's in it), and the signpost speaks. Up the
 * road each milestone reads out its step of Sakif's career with the camera
 * on its stone, and at the top the shrine's bell opens how to get in touch.
 * The first time this session that the player walks through the torii, Sakif
 * introduces himself.
 */
export function Landmarks() {
  const gltf = use(loadGLTF(GATE_URL));
  const marks = useMemo(() => readMarks(gltf.scene), [gltf]);
  const milestones = useGame((s) => s.milestones);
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
  // What the camera holds while someone speaks, let go when they finish.
  const speaking = useRef<Focus | null>(null);

  useEffect(() => {
    const off: (() => void)[] = [];
    const { boards, sign, shrine, teahouse, fountain, swords, armory } = marks;
    for (const [id, board] of Object.entries(boards) as [Board, Read][]) {
      off.push(
        registerInteraction({
          id: `${id}-board`,
          label: BOARDS[id].label,
          ...board.point,
          onInteract: () => useGame.getState().setPanel(id),
        }),
      );
      // Standing at the board's marker, facing the board.
      setPlace(`${id}-board`, standingAt(board));
    }
    if (shrine) {
      off.push(
        registerInteraction({
          id: "shrine",
          label: "Ring the bell",
          ...shrine.point,
          onInteract: () => {
            sfx.ringBell();
            swingBell();
            useGame.getState().setPanel("shrine");
          },
        }),
      );
      setPlace("shrine", standingAt(shrine));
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
    if (teahouse) {
      // He steps up to the door, turns to the camera and talks, as at the
      // gate: the camera out on the square, the teahouse behind him.
      const { point, facing } = teahouse;
      setPlace("teahouse", {
        x: point.x,
        y: point.y,
        z: point.z,
        facing: Math.atan2(facing.x, facing.z),
      });
      off.push(
        registerInteraction({
          id: "teahouse",
          label: "Visit the teahouse",
          ...point,
          onInteract: () => {
            talk.current.facing.copy(facing);
            // At the spot, at the height he stands (the paving, over the
            // ground the marker was set on).
            talk.current.centre.set(point.x, rig.player.y + 1.2, point.z);
            speaking.current = talk.current;
            focusCamera(talk.current);
            useGame.getState().say("teahouse");
          },
        }),
      );
    }
    if (fountain) {
      off.push(
        registerInteraction({
          id: "fountain",
          label: "Wash your hands",
          ...fountain,
          onInteract: () => {
            sfx.splash();
            rippleBasin();
          },
        }),
      );
    }
    if (armory) {
      // Going in at the steps opens the 3D work over the world; a link into
      // the world from that page starts here, facing the hall.
      const { point, facing } = armory;
      setPlace("armory", {
        x: point.x,
        y: point.y,
        z: point.z,
        facing: Math.atan2(-facing.x, -facing.z),
      });
      off.push(
        registerInteraction({
          id: "armory",
          label: "Enter the armory",
          ...point,
          onInteract: () => useGame.getState().setVisit("/3d"),
        }),
      );
    }
    for (const sword of swords) {
      const label = SWORDS[sword.dialogue];
      if (!label) continue;
      off.push(
        registerInteraction({
          id: `sword-${sword.dialogue}`,
          label,
          ...sword.point,
          onInteract: () => {
            speaking.current = sword.focus;
            focusCamera(sword.focus);
            useGame.getState().say(sword.dialogue);
          },
        }),
      );
    }
    // Opening a panel puts the camera on what it belongs to; the end of a
    // speech the camera came in for lets it go back to following.
    const focusFor = (panel: Panel) =>
      (panel === "shrine" ? shrine?.focus : boards[panel]?.focus) ?? null;
    off.push(
      useGame.subscribe((state, previous) => {
        if (state.panel !== previous.panel) {
          focusCamera(state.panel ? focusFor(state.panel) : null);
        }
        if (previous.dialogue && state.dialogue !== previous.dialogue) {
          if (speaking.current && rig.focus === speaking.current) {
            focusCamera(null);
          }
          speaking.current = null;
        }
      }),
    );
    return () => {
      for (const unregister of off) unregister();
      focusCamera(null);
    };
  }, [marks]);

  // The milestones, oldest at the foot of the road. Their prompts come with
  // the content; with more entries than stones, the newest get the stones.
  useEffect(() => {
    const offset = Math.max(0, milestones.length - marks.milestones.length);
    const off = marks.milestones.map((stone, k) => {
      const index = k + offset;
      return registerInteraction({
        id: `milestone-${k}`,
        label: milestones[index]?.label ?? "Read the milestone",
        ...stone.point,
        onInteract: () => {
          if (index >= milestones.length) return;
          speaking.current = stone.focus;
          focusCamera(stone.focus);
          useGame.getState().say(`milestone-${index}`);
        },
      });
    });
    return () => {
      for (const unregister of off) unregister();
    };
  }, [marks, milestones]);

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
      speaking.current = talk.current;
      focusCamera(talk.current);
      game.say("intro");
    }
  });

  const faces = useMemo(
    () => marks.milestones.map((stone) => stone.face),
    [marks],
  );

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
      <MilestoneYears faces={faces} />
      <ShrineBell />
      <BasinRipple />
    </>
  );
}

/** Something read from the world file: where to stand, and what to frame. */
interface Read {
  point: { x: number; y: number; z: number; radius: number };
  focus: Focus;
}

/** A milestone: where to read it from, and its face. */
interface Stone extends Read {
  face: StoneFace;
}

/** Standing at a marker, facing what it belongs to. */
function standingAt({ point, focus }: Read) {
  return {
    x: point.x,
    y: point.y,
    z: point.z,
    facing: Math.atan2(-focus.facing.x, -focus.facing.z),
  };
}

/**
 * The interaction markers, and the faces of what they belong to for the
 * camera: each board's from its collider, each milestone's and the shrine's
 * from their focus markers (whose +Z is the way the face looks).
 */
function readMarks(scene: Object3D) {
  scene.updateMatrixWorld(true);
  const point = (name: string) => {
    const marker = scene.getObjectByName(name);
    if (!marker) return null;
    const at = marker.getWorldPosition(new Vector3());
    return {
      x: at.x,
      y: at.y,
      z: at.z,
      radius: Number(marker.userData.radius ?? 2),
    };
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

  const face = (name: string) => {
    const marker = scene.getObjectByName(name);
    if (!marker) return null;
    const turn = marker.getWorldQuaternion(new Quaternion());
    return {
      centre: marker.getWorldPosition(new Vector3()),
      turn,
      facing: new Vector3(0, 0, 1).applyQuaternion(turn).setY(0).normalize(),
      width: Number(marker.userData.width ?? 1),
      height: Number(marker.userData.height ?? 1),
      tilt: (Number(marker.userData.tilt ?? 0) * Math.PI) / 180,
    };
  };

  const milestones: Stone[] = [];
  for (let k = 0; ; k++) {
    const at = point(`interact_milestone_${k}`);
    const stone = face(`focus_milestone_${k}`);
    if (!at || !stone) break;
    milestones.push({
      point: at,
      // Square on to the face, which leans back, so from above as well.
      focus: {
        centre: stone.centre,
        facing: stone.facing,
        width: stone.width,
        height: stone.height,
        margin: { across: 0.55, up: 0.35 },
        panel: "dialogue",
        rise: Math.tan(stone.tilt),
        hidesPlayer: true,
      },
      face: stone,
    });
  }

  const bell = point("interact_shrine");
  const front = face("focus_shrine");
  const shrine: Read | null =
    bell && front
      ? {
          point: bell,
          focus: {
            centre: front.centre,
            facing: front.facing,
            width: front.width,
            height: front.height,
            margin: { across: 0.5, up: 0.5 },
            panel: "board",
          },
        }
      : null;

  // Each great sword: where to stand, and the sword on its stand for the
  // camera; its marker names the dialogue.
  const swords: (Read & { dialogue: DialogueId })[] = [];
  for (let k = 0; ; k++) {
    const at = point(`interact_sword_${k}`);
    const blade = face(`focus_sword_${k}`);
    const marker = scene.getObjectByName(`interact_sword_${k}`);
    if (!at || !blade || !marker) break;
    swords.push({
      point: at,
      focus: {
        centre: blade.centre,
        facing: blade.facing,
        width: blade.width,
        height: blade.height,
        margin: { across: 0.35, up: 0.45 },
        panel: "dialogue",
        hidesPlayer: true,
      },
      dialogue: String(marker.userData.dialogue) as DialogueId,
    });
  }

  return {
    boards,
    sign: point("interact_signpost"),
    milestones,
    shrine,
    teahouse: ((at, door) =>
      at && door ? { point: at, facing: door.facing } : null)(
      point("interact_teahouse"),
      face("interact_teahouse"),
    ),
    fountain: point("interact_fountain"),
    swords,
    // The armory's steps; its marker's +Z points out of the hall.
    armory: ((at, steps) =>
      at && steps ? { point: at, facing: steps.facing } : null)(
      point("interact_armory"),
      face("interact_armory"),
    ),
  };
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
