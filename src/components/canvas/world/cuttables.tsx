"use client";

import { useFrame } from "@react-three/fiber";
import {
  ConvexHullCollider,
  CuboidCollider,
  CylinderCollider,
  RigidBody,
} from "@react-three/rapier";
import {
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BoxGeometry,
  BufferAttribute,
  Euler,
  Matrix4,
  Mesh,
  Plane,
  Quaternion,
  Raycaster,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { useReducedMotion } from "@/hooks/use-reduced-motion";

import { loadGLTF } from "../gltf";
import { scatterBits } from "./cut-bits";
import { registerCutTarget, type CutMaterial } from "./cut-targets";
import { GATE_URL } from "./gate-plaza";
import {
  endHeight,
  endSpan,
  hullPoints,
  recentre,
  seeded,
  stalkGeometry,
  swatch,
  type End,
  type StalkShape,
} from "./stalk-geometry";
import { worldMaterials } from "./world-material";

// Palette texels (see the world's build script for the colours).
const BAMBOO = {
  side: swatch(45, 42), // 929f50, yellow-green
  node: swatch(37, 43), // 6a8040
  leaves: swatch(13, 43), // 4a8040
  // Fresh bamboo is pale green-cream inside; a pinker cream reads salmon in
  // the low sun.
  cut: swatch(7, 48), // dfdfa7
  hollow: swatch(23, 46), // 1b2018, the dark inside of the culm
};
const STRAW = {
  side: swatch(21, 49), // bf9f60, golden straw
  tie: swatch(18, 75), // 796254, rope
  cut: swatch(15, 48), // dfd6a7, the roll's pale inside
};
const TIMBER = swatch(29, 86); // 37210d
const WOOD = swatch(18, 75);

/** Stalks per square metre in a grove, and the gap they keep. */
const DENSITY = 2.6;
const SPACING = 0.42;
/** A straw roll stands on a wooden block this tall. */
const STAND = 0.34;
/** How thin a slice can be, and how low a stump, for each material. */
const LIMITS: Record<CutMaterial, { slice: number; stump: number }> = {
  bamboo: { slice: 0.25, stump: 0.18 },
  straw: { slice: 0.07, stump: 0.1 },
};
/** A cut plane is never steeper than this from level. */
const MIN_NORMAL_Y = Math.cos((58 * Math.PI) / 180);

/**
 * How far a whole bamboo stalk's top moves in the wind, per metre of its
 * height, for each unit of the wind's bend (see the world's sway weights).
 */
const BAMBOO_SWAY = 0.12;

const REGROW_AFTER = 9000; // ms after a stalk's last cut
const GROW_TIME = 900; // ms
const PIECE_LIFE = 7000; // ms
const SHRINK = 500; // ms, at the end of a piece's life
const MAX_PIECES = 24;

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);

interface Stalk {
  id: string;
  material: CutMaterial;
  shape: StalkShape;
  foot: Vector3;
  /** The ground under it (world y), where what it sheds comes to rest. */
  ground: number;
  lean: Quaternion;
  /** The lean undone, to bring a world normal into the stalk's frame. */
  unlean: Quaternion;
  matrix: Matrix4;
}

interface StalkState {
  /** The full height, or the plane of its last cut. */
  top: End;
  cutAt: number;
  /** Growing back: when it started and the stump's share of the height. */
  grow: { start: number; from: number } | null;
}

interface NewPiece {
  material: CutMaterial;
  geometry: BufferGeometry;
  hull: Float32Array;
  position: [number, number, number];
  rotation: [number, number, number];
  velocity: [number, number, number];
  spin: [number, number, number];
}

interface Piece extends NewPiece {
  id: number;
  /** When it's gone (ms); it shrinks away just before. */
  expires: number;
}

/**
 * Bamboo in the groves and straw rolls on the posts. A swing cuts them along
 * its plane: the stalk keeps the part below as a stump with the cut face on
 * top, the part above falls away as a rigid body, and a few seconds later the
 * stalk grows back.
 */
export function Cuttables() {
  const gltf = use(loadGLTF(GATE_URL));
  // The world's palette material; bamboo is tall, so it fades near the camera.
  const materials = useMemo(() => worldMaterials(gltf.scene), [gltf]);
  const material = materials?.fading;
  // Whole bamboo bends in the wind, its shadow with it.
  const swaying = useMemo(
    () =>
      materials
        ? { material: materials.swaying, depth: materials.swayingDepth }
        : undefined,
    [materials],
  );
  const { groves, posts } = useMemo(() => layOut(gltf.scene), [gltf]);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const nextId = useRef(0);

  const spawn = useCallback((piece: NewPiece) => {
    const id = nextId.current++;
    const now = performance.now();
    setPieces((list) => {
      const next = [...list, { ...piece, id, expires: now + PIECE_LIFE }];
      // Over budget, the oldest pieces start shrinking now.
      const extra = next.length - MAX_PIECES;
      return next.map((p, k) =>
        k < extra && p.expires > now + SHRINK
          ? { ...p, expires: now + SHRINK }
          : p,
      );
    });
  }, []);
  const remove = useCallback((id: number) => {
    setPieces((list) => list.filter((piece) => piece.id !== id));
  }, []);

  if (!material) return null;

  return (
    <>
      {groves.map((stalks) => (
        <CutGroup
          key={stalks[0]?.id}
          stalks={stalks}
          material={material}
          swaying={swaying}
          onPiece={spawn}
        />
      ))}
      <CutGroup stalks={posts} material={material} onPiece={spawn} />
      <Stands posts={posts} material={material} />
      {pieces.map((piece) => (
        <FlyingPiece
          key={piece.id}
          piece={piece}
          material={material}
          onGone={remove}
        />
      ))}
    </>
  );
}

/** Stalks scattered in each grove marker's circle, and a roll per post. */
function layOut(scene: Object3D) {
  scene.updateMatrixWorld(true);
  const ground = groundProbe(scene.getObjectByName("terrain"));
  const groves: Stalk[][] = [];
  const posts: Stalk[] = [];
  scene.traverse((marker) => {
    if (marker.name.startsWith("grove_")) {
      groves.push(grove(marker, ground));
    } else if (marker.name.startsWith("post_")) {
      posts.push(post(marker, ground, posts.length));
    }
  });
  return { groves, posts };
}

type Ground = (x: number, z: number, fallback: number) => number;

/** The terrain's height under a point, so feet sit on slopes. */
function groundProbe(terrain: Object3D | undefined): Ground {
  const raycaster = new Raycaster();
  const down = new Vector3(0, -1, 0);
  const from = new Vector3();
  return (x, z, fallback) => {
    if (!terrain) return fallback;
    raycaster.set(from.set(x, 50, z), down);
    return raycaster.intersectObject(terrain, false)[0]?.point.y ?? fallback;
  };
}

function grove(marker: Object3D, ground: Ground) {
  const centre = marker.getWorldPosition(new Vector3());
  const radius = Number(marker.userData.radius ?? 2);
  const random = seeded(hash(marker.name));
  const want = Math.round(Math.PI * radius * radius * DENSITY * 0.5);
  const feet: Vector3[] = [];
  for (let tries = 0; feet.length < want && tries < want * 40; tries++) {
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * radius;
    const x = centre.x + Math.cos(angle) * r;
    const z = centre.z + Math.sin(angle) * r;
    if (feet.some((p) => Math.hypot(p.x - x, p.z - z) < SPACING)) continue;
    feet.push(new Vector3(x, ground(x, z, centre.y), z));
  }
  return feet.map((spot, k) => {
    // Sunk a little, so no gap shows on a slope.
    const foot = spot.clone().setY(spot.y - 0.04);
    const tilt = new Vector3(random() - 0.5, 0, random() - 0.5).normalize();
    const lean = new Quaternion()
      .setFromAxisAngle(tilt, 0.015 + random() * 0.06)
      .multiply(new Quaternion().setFromAxisAngle(UP, random() * Math.PI * 2));
    return stalk(
      `${marker.name}-${k}`,
      "bamboo",
      bambooShape(random),
      foot,
      spot.y,
      lean,
    );
  });
}

function post(marker: Object3D, ground: Ground, index: number) {
  const at = marker.getWorldPosition(new Vector3());
  const floor = ground(at.x, at.z, at.y);
  const foot = new Vector3(at.x, floor + STAND, at.z);
  const turn = seeded(hash(marker.name))() * Math.PI;
  const shape: StalkShape = {
    radius: 0.085,
    height: 1.0,
    sides: 9,
    side: STRAW.side,
    cut: STRAW.cut,
    bands: [0.14, 0.62].map((at) => ({
      at,
      thick: 0.03,
      grow: 1.08,
      swatch: STRAW.tie,
    })),
    crown: [],
    twigs: [],
    leaves: STRAW.side,
  };
  const lean = new Quaternion().setFromAxisAngle(UP, turn + index);
  return stalk(marker.name, "straw", shape, foot, floor, lean);
}

function stalk(
  id: string,
  material: CutMaterial,
  shape: StalkShape,
  foot: Vector3,
  ground: number,
  lean: Quaternion,
): Stalk {
  return {
    id,
    material,
    shape,
    foot,
    ground,
    lean,
    unlean: lean.clone().invert(),
    matrix: new Matrix4().compose(foot, lean, ONE),
  };
}

/**
 * A culm with nodes every 35 to 60 cm, and branches from the nodes in its
 * top third, each ending in a spray of leaves turned along it.
 */
function bambooShape(random: () => number): StalkShape {
  const radius = 0.05 + random() * 0.02;
  const height = 3.3 + random() * 1.7;
  const bands: StalkShape["bands"] = [];
  for (
    let at = 0.28 + random() * 0.14;
    at < height - 0.35;
    at += 0.34 + at * 0.05 + random() * 0.06
  ) {
    bands.push({ at, thick: 0.026, grow: 1.18, swatch: BAMBOO.node });
  }
  const upper = bands.filter((band) => band.at > height * 0.58);
  const count = Math.min(upper.length, 4 + Math.floor(random() * 3));
  const crown: StalkShape["crown"] = [];
  const twigs: StalkShape["twigs"] = [];
  const leaf = (center: Vector3, size: number, turn: number) =>
    crown.push({
      center,
      size: new Vector3(0.26, 0.12, 0.17).multiplyScalar(size),
      turn,
      seed: Math.floor(random() * 1e9),
    });
  // Alternate sides up the culm, each branch carrying two sprays.
  for (let k = 0; k < count; k++) {
    const node = upper[Math.floor((k / count) * upper.length)];
    const angle = k * 2.4 + random() * 0.7;
    const out = new Vector3(Math.cos(angle), 0, Math.sin(angle));
    const reach = 0.3 + random() * 0.2;
    const to = out
      .clone()
      .multiplyScalar(reach)
      .setY(node.at + 0.2 + random() * 0.15);
    twigs.push({ from: new Vector3(0, node.at, 0), to });
    const s = 0.85 + random() * 0.35;
    leaf(to.clone().addScaledVector(out, 0.06), s, -angle);
    leaf(
      to
        .clone()
        .addScaledVector(out, 0.24)
        .add(new Vector3(0, -0.07, 0)),
      s * 0.75,
      -angle + 0.5,
    );
  }
  leaf(new Vector3(0, height + 0.1, 0), 0.8, random() * Math.PI);
  return {
    radius,
    height,
    sides: 6,
    side: BAMBOO.side,
    cut: BAMBOO.cut,
    hollow: BAMBOO.hollow,
    bands,
    crown,
    twigs,
    leaves: BAMBOO.leaves,
  };
}

/**
 * Where a swing cuts a stalk, in its frame: the swing's plane through the
 * stalk at the swing's height, but no higher than 60% of what's left, so a
 * swing over a short straw roll still takes its top off (and the next takes
 * the top of the stump). Kept off vertical, under the last cut by at least a
 * slice and over the ground by a stump. Null if there's no room.
 */
function planCut(stalk: Stalk, top: End, normal: Vector3, height: number) {
  const n = normal.clone().applyQuaternion(stalk.unlean).normalize();
  if (n.y < 0) n.negate();
  if (n.y < MIN_NORMAL_Y) {
    const flat = Math.hypot(n.x, n.z) || 1;
    const k = Math.sqrt(1 - MIN_NORMAL_Y ** 2) / flat;
    n.set(n.x * k, MIN_NORMAL_Y, n.z * k);
  }
  const limits = LIMITS[stalk.material];
  const at = Math.min(height - stalk.foot.y, endHeight(top, 0, 0) * 0.6);
  const plane = new Plane().setFromNormalAndCoplanarPoint(
    n,
    new Vector3(0, at, 0),
  );
  const room =
    endSpan(stalk.shape, top).low -
    limits.slice -
    endSpan(stalk.shape, plane).high;
  // Lowering the plane by d raises its constant by d·n.y.
  if (room < 0) plane.constant -= room * n.y;
  if (endSpan(stalk.shape, plane).low < limits.stump) return null;
  return plane;
}

/**
 * The part above a cut, as a rigid body centred on itself. It slides off
 * along the blade's sweep and tips over the way the blade went: a short
 * slice flies and spins, a tall top mostly topples.
 */
function pieceOf(stalk: Stalk, plane: Plane, top: End, sweep: Vector3) {
  const geometry = stalkGeometry(stalk.shape, plane, top);
  const points = hullPoints(stalk.shape, plane, top);
  const centre = points
    .reduce((sum, p) => sum.add(p), new Vector3())
    .divideScalar(points.length);
  recentre(geometry, centre);
  const hull = new Float32Array(
    points.flatMap((p) => [p.x - centre.x, p.y - centre.y, p.z - centre.z]),
  );
  const length = endHeight(top, 0, 0) - endHeight(plane, 0, 0);
  const t = Math.min(1, Math.max(0, (length - 0.15) / 2.6));
  const speed = 3.2 + (1.2 - 3.2) * t;
  const lift = 1.4 + (0.2 - 1.4) * t;
  const axis = UP.clone().applyQuaternion(stalk.lean);
  const spin = axis
    .cross(sweep)
    .normalize()
    .multiplyScalar(8 + (1.2 - 8) * t);
  const euler = new Euler().setFromQuaternion(stalk.lean);
  const piece: NewPiece = {
    material: stalk.material,
    geometry,
    hull,
    position: centre.applyMatrix4(stalk.matrix).toArray(),
    rotation: [euler.x, euler.y, euler.z],
    velocity: [
      sweep.x * speed,
      Math.max(0, sweep.y) * speed + lift,
      sweep.z * speed,
    ],
    spin: [spin.x, spin.y, spin.z],
  };
  return piece;
}

/**
 * What a cut throws off: chips of culm or wisps of straw from the cut, along
 * the blade, and leaves from a crown that's coming down.
 */
function shakeLoose(stalk: Stalk, plane: Plane, top: End, sweep: Vector3) {
  const cut = new Vector3(0, endHeight(plane, 0, 0), 0).applyMatrix4(
    stalk.matrix,
  );
  if (stalk.material === "straw") {
    const push = sweep
      .clone()
      .multiplyScalar(1.8)
      .add(new Vector3(0, 0.8, 0));
    scatterBits("straw", cut, 0.05, push, 12, stalk.ground);
    return;
  }
  scatterBits(
    "chip",
    cut,
    0.03,
    sweep.clone().multiplyScalar(2.4),
    5,
    stalk.ground,
  );
  if (typeof top === "number") {
    const crown = new Vector3(0, stalk.shape.height * 0.82, 0).applyMatrix4(
      stalk.matrix,
    );
    scatterBits(
      "leaf",
      crown,
      0.45,
      sweep.clone().multiplyScalar(0.6),
      10,
      stalk.ground,
    );
  }
}

const isWhole = (state: StalkState) =>
  typeof state.top === "number" && state.grow === null;

/**
 * A set of stalks drawn as one mesh while whole. Cut stalks leave it for a
 * stump mesh of their own and rejoin once grown back. With `swaying`, the
 * whole stalks bend in the wind; stumps, regrowing stalks and cut pieces
 * stay rigid.
 */
function CutGroup({
  stalks,
  material,
  swaying,
  onPiece,
}: {
  stalks: Stalk[];
  material: Material;
  swaying?: { material: Material; depth: Material };
  onPiece: (piece: NewPiece) => void;
}) {
  const reducedMotion = useReducedMotion();
  const [states, setStates] = useState<StalkState[]>(() =>
    stalks.map((s) => ({ top: s.shape.height, cutAt: 0, grow: null })),
  );
  // The swing reads and writes the latest states between renders.
  const latest = useRef(states);
  useEffect(() => {
    latest.current = states;
  }, [states]);

  const local = useMemo(
    () => stalks.map((s) => stalkGeometry(s.shape, 0, s.shape.height)),
    [stalks],
  );
  useEffect(() => () => local.forEach((g) => g.dispose()), [local]);
  const world = useMemo(
    () =>
      local.map((g, i) => {
        const placed = g.clone().applyMatrix4(stalks[i].matrix);
        if (swaying) {
          placed.setAttribute("_sway", swayWeights(g, stalks[i].shape.height));
        }
        return placed;
      }),
    [local, stalks, swaying],
  );
  useEffect(() => () => world.forEach((g) => g.dispose()), [world]);

  const wholeMask = states.map((s) => (isWhole(s) ? "1" : "0")).join("");
  const merged = useMemo(() => {
    const parts = world.filter((_, i) => wholeMask[i] === "1");
    return parts.length > 0 ? mergeGeometries(parts) : null;
  }, [world, wholeMask]);
  useEffect(() => () => merged?.dispose(), [merged]);

  useEffect(() => {
    const unregister = stalks.map((stalk, index) =>
      registerCutTarget({
        position: stalk.foot,
        material: stalk.material,
        cut: (normal, height, sweep) => {
          const state = latest.current[index];
          if (state.grow) return false;
          const plane = planCut(stalk, state.top, normal, height);
          if (!plane) return false;
          onPiece(pieceOf(stalk, plane, state.top, sweep));
          shakeLoose(stalk, plane, state.top, sweep);
          const next = latest.current.slice();
          next[index] = { top: plane, cutAt: performance.now(), grow: null };
          latest.current = next;
          setStates(next);
          return true;
        },
      }),
    );
    return () => unregister.forEach((off) => off());
  }, [stalks, onPiece]);

  // Stumps grow back a while after their last cut.
  useFrame(() => {
    const now = performance.now();
    const current = latest.current;
    let next: StalkState[] | null = null;
    for (let i = 0; i < current.length; i++) {
      const state = current[i];
      if (state.grow && now - state.grow.start >= GROW_TIME) {
        next ??= current.slice();
        next[i] = { ...state, grow: null };
      } else if (
        !state.grow &&
        typeof state.top !== "number" &&
        now - state.cutAt >= REGROW_AFTER
      ) {
        next ??= current.slice();
        const height = stalks[i].shape.height;
        const from = Math.max(0.05, endHeight(state.top, 0, 0) / height);
        next[i] = {
          top: height,
          cutAt: state.cutAt,
          grow: reducedMotion ? null : { start: now, from },
        };
      }
    }
    if (next) {
      latest.current = next;
      setStates(next);
    }
  });

  return (
    <>
      {merged ? (
        <mesh
          geometry={merged}
          material={swaying?.material ?? material}
          customDepthMaterial={swaying?.depth}
          castShadow
          receiveShadow
        />
      ) : null}
      {stalks.map((stalk, index) => {
        const state = states[index];
        if (state.grow) {
          return (
            <Growing
              key={stalk.id}
              stalk={stalk}
              geometry={local[index]}
              grow={state.grow}
              material={material}
            />
          );
        }
        if (typeof state.top !== "number") {
          return (
            <Stump
              key={stalk.id}
              stalk={stalk}
              top={state.top}
              material={material}
            />
          );
        }
        return null;
      })}
      <RigidBody type="fixed" colliders={false}>
        {stalks.map((stalk, index) => (
          <StalkCollider key={stalk.id} stalk={stalk} top={states[index].top} />
        ))}
      </RigidBody>
    </>
  );
}

/**
 * Each vertex's sway weight up a stalk (in its own frame, +Y from the foot):
 * none at the foot, rising with the square of the height.
 */
function swayWeights(geometry: BufferGeometry, height: number) {
  const position = geometry.getAttribute("position");
  const weights = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const t = Math.max(0, position.getY(i)) / height;
    weights[i] = Math.min(1, BAMBOO_SWAY * height * t * t);
  }
  return new BufferAttribute(weights, 1);
}

/** A stalk's body up to its top, or to the low side of its cut. */
function StalkCollider({ stalk, top }: { stalk: Stalk; top: End }) {
  const high = typeof top === "number" ? top : endSpan(stalk.shape, top).low;
  const half = high / 2;
  const centre = new Vector3(0, half, 0).applyMatrix4(stalk.matrix);
  return (
    <CylinderCollider
      args={[half, stalk.shape.radius]}
      position={[centre.x, centre.y, centre.z]}
      quaternion={[stalk.lean.x, stalk.lean.y, stalk.lean.z, stalk.lean.w]}
    />
  );
}

function Stump({
  stalk,
  top,
  material,
}: {
  stalk: Stalk;
  top: Plane;
  material: Material;
}) {
  const geometry = useMemo(
    () => stalkGeometry(stalk.shape, 0, top),
    [stalk, top],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={stalk.foot}
      quaternion={stalk.lean}
      castShadow
      receiveShadow
    />
  );
}

/** A stalk shooting back up from its stump's height. */
function Growing({
  stalk,
  geometry,
  grow,
  material,
}: {
  stalk: Stalk;
  geometry: BufferGeometry;
  grow: { start: number; from: number };
  material: Material;
}) {
  const mesh = useRef<Mesh>(null);
  const scale = (now: number) => {
    const t = Math.min(1, (now - grow.start) / GROW_TIME);
    return grow.from + (1 - grow.from) * (1 - (1 - t) ** 3);
  };
  useLayoutEffect(() => {
    mesh.current?.scale.set(1, scale(performance.now()), 1);
  });
  useFrame(() => {
    mesh.current?.scale.set(1, scale(performance.now()), 1);
  });
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      position={stalk.foot}
      quaternion={stalk.lean}
      castShadow
      receiveShadow
    />
  );
}

/** The wooden blocks the straw rolls stand on. */
function Stands({ posts, material }: { posts: Stalk[]; material: Material }) {
  const geometry = useMemo(() => {
    const parts = posts.flatMap((post) => {
      const ground = post.foot.y - STAND;
      const place = (box: BoxGeometry, y: number, uv: [number, number]) => {
        const flat = box.toNonIndexed();
        box.dispose();
        const uvs = flat.getAttribute("uv");
        for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uv[0], uv[1]);
        return flat
          .applyQuaternion(post.lean)
          .translate(post.foot.x, ground + y, post.foot.z);
      };
      return [
        place(new BoxGeometry(0.36, 0.07, 0.36), 0.035, TIMBER),
        place(
          new BoxGeometry(0.13, STAND - 0.07, 0.13),
          (STAND + 0.07) / 2,
          WOOD,
        ),
      ];
    });
    if (parts.length === 0) return null;
    const merged = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    return merged;
  }, [posts]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) return null;

  return (
    <>
      <mesh geometry={geometry} material={material} castShadow receiveShadow />
      <RigidBody type="fixed" colliders={false}>
        {posts.map((post) => {
          const ground = post.foot.y - STAND;
          const quaternion: [number, number, number, number] = [
            post.lean.x,
            post.lean.y,
            post.lean.z,
            post.lean.w,
          ];
          return (
            <group key={post.id}>
              <CuboidCollider
                args={[0.18, 0.035, 0.18]}
                position={[post.foot.x, ground + 0.035, post.foot.z]}
                quaternion={quaternion}
              />
              <CuboidCollider
                args={[0.065, (STAND - 0.07) / 2, 0.065]}
                position={[
                  post.foot.x,
                  ground + (STAND + 0.07) / 2,
                  post.foot.z,
                ]}
                quaternion={quaternion}
              />
            </group>
          );
        })}
      </RigidBody>
    </>
  );
}

function FlyingPiece({
  piece,
  material,
  onGone,
}: {
  piece: Piece;
  material: Material;
  onGone: (id: number) => void;
}) {
  const mesh = useRef<Mesh>(null);
  const gone = useRef(false);
  useEffect(() => () => piece.geometry.dispose(), [piece.geometry]);

  useFrame(() => {
    const left = piece.expires - performance.now();
    if (left <= 0) {
      if (!gone.current) {
        gone.current = true;
        onGone(piece.id);
      }
      return;
    }
    if (left < SHRINK)
      mesh.current?.scale.setScalar(Math.max(0.001, left / SHRINK));
  });

  return (
    <RigidBody
      colliders={false}
      position={piece.position}
      rotation={piece.rotation}
      linearVelocity={piece.velocity}
      angularVelocity={piece.spin}
    >
      <ConvexHullCollider
        args={[piece.hull]}
        density={piece.material === "bamboo" ? 0.6 : 0.4}
        friction={0.8}
        restitution={0.15}
      />
      <mesh
        ref={mesh}
        geometry={piece.geometry}
        material={material}
        castShadow
        receiveShadow
      />
    </RigidBody>
  );
}

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}
