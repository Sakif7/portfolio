// The garden as a place to play: starts everything, runs once a frame, and
// tells the page around it what is going on. All words, keys and panels are
// drawn by that page; nothing here knows what the projects are.
import * as THREE from "three";
import rig from "../hero/rig.json";
import { FACES } from "../hero/face.mjs";
import { POSES } from "../hero/walker.mjs";
import { Controls } from "./controls.mjs";
import { Cutting } from "./cutting.mjs";
import { CUES, PIER, SHOTS } from "./ending.mjs";
import { Lanterns, loadEvening } from "./evening.mjs";
import { Follow, within } from "./follow.mjs";
import { Ground } from "./ground.mjs";
import { Light, WEAR, loadHim } from "./him.mjs";
import { loadGarden, read, texture } from "./load.mjs";
import { Mover, wrap } from "./mover.mjs";
import { Picture } from "./picture.mjs";
import { PLACE, PLACES, START, Ways, heading } from "./places.mjs";
import { Props } from "./props.mjs";
import { Sound } from "./sound.mjs";
import { things } from "./things.mjs";
import { World } from "./world.mjs";

export { FACES, PLACES, POSES };

const { Vector3: V, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * x * (x * (6 * x - 15) + 10);
};
const at = (x, y, z) => new V(x, z, -y);
/**
 * What can be played, by the thing he does it with. Each comes when it's first
 * wanted, and with it the moves only it needs (`moves` in the module).
 */
const GAMES = {
  ring: () => import("./games/row.mjs"),
  pond: () => import("./games/fish.mjs"),
};
/** The opening picture: from the lawn, over the pond, to the house. */
const TITLE = { from: at(-0.9, -11.8, 1.5), to: at(0.6, 4.6, 3.2), fov: 44 };

function picture(url) {
  return new Promise((done) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => done(i);
    i.onerror = () => done(null);
    i.src = url;
  });
}

/**
 * Starts the garden on a canvas. Resolves when the first picture is drawn.
 *
 * @param canvas
 * @param o.base      where the garden's files are
 * @param o.hero      his model
 * @param o.marks     (id) => address of a stamp's picture
 * @param o.years     the years on the milestones, oldest first
 * @param o.stamps    places already stamped
 * @param o.font      a loaded typeface for the years and his name
 * @param o.progress  loading, 0 to 1
 * @param o.tell      (what, detail) for everything that happens
 * @param o.resume    { x, y, deg }: where he was when the visitor left
 * @param o.evening   opens in the evening
 * @param o.wear      "off", "cloak" or "hood": what he wears over his coat
 * @param o.signal    stops loading
 * @param o.manual    no loop of its own: call step(dt) for each picture
 */
export async function startGame(canvas, o) {
  const tell = o.tell ?? (() => {});
  const data = await loadGarden({
    base: o.base ?? "/garden/",
    hero: o.hero ?? "/models/sakif.glb",
    onProgress: o.progress,
    signal: o.signal,
    get: o.get,
  });
  o.signal?.throwIfAborted();
  const { meta, numbers } = data;
  const R = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: !!o.manual,
  });
  R.autoClear = false;
  R.info.autoReset = false;
  R.toneMapping = THREE.NoToneMapping;
  R.outputColorSpace = THREE.LinearSRGBColorSpace;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  const weak =
    o.half ??
    (R.capabilities.maxTextureSize < 8192 ||
      /Intel|SwiftShader|Mali|Adreno/i.test(card(R)));
  const aniso = Math.min(weak ? 4 : 8, R.capabilities.getMaxAnisotropy());
  const names = Object.keys(data.pictures);
  const big = new Set(["house", "work", "yard", "rocks", "ground", "roof"]);
  const list = [];
  // one after the other: each is some eighty megabytes on its way to the card
  for (const n of names) {
    list.push(
      await texture(data.pictures[n], {
        mip: n !== "pano",
        half: weak && big.has(n),
        repeat: n === "detail",
        aniso,
      }),
    );
    o.signal?.throwIfAborted();
  }
  const pictures = Object.fromEntries(names.map((n, i) => [n, list[i]]));
  const world = new World(meta, numbers, pictures, o.gain);
  if (weak) world.u.thin.value = 2.5;
  const mirrors = [shine(R, numbers.env)];
  world.scene.environment = mirrors[0].env.texture;
  world.u.envm.value = mirrors[0].soft.texture;
  const light = new Light(meta, numbers, o.sun ?? 10);
  const ground = new Ground(numbers.ground, meta.ground);
  const sound = new Sound();
  const camera = new THREE.PerspectiveCamera(TITLE.fov, 1, 0.1, 200);
  camera.layers.enable(1);
  const state = {
    mode: "title",
    t: 0,
    near: null,
    stone: null,
    stamps: new Set(o.stamps ?? []),
    dim: 1,
    dimTo: 1,
    warm: 0,
    all: 0,
    seq: null,
    still: 0,
  };

  let mover;
  const him = await loadHim(data.hero, rig, {
    world,
    light,
    aniso,
    tell: (what, d) => {
      const p = mover?.p;
      if (what === "step" && p)
        sound.step(ground.kind(p.x, p.z), d.speed, d.foot);
      else if (what === "land" && p) sound.land(ground.kind(p.x, p.z));
      else if (what === "swing") sound.swing();
      else if (what === "draw") sound.draw();
      else if (what === "sheathe") sound.sheathe();
      tell(what, d);
    },
  });
  o.signal?.throwIfAborted();
  const { walker, hero, face } = him;
  him.wear(o.wear);
  mover = new Mover(ground, walker);
  const follow = new Follow(camera, ground);
  world.u.cuts.value = follow.cuts;
  const ways = new Ways(ground);
  for (const p of PLACES)
    ground.posts.push({ x: p.stand[0], z: -p.stand[1], r: 0.15, on: true });
  const marks = Object.fromEntries(
    await Promise.all(
      PLACES.map(async (p) => [
        p.id,
        o.marks ? await picture(o.marks(p.id)) : null,
      ]),
    ),
  );
  const props = new Props(world, light, {
    marks,
    years: o.years ?? [],
    font: o.font ?? "serif",
  });
  props.lay(TITLE.from, TITLE.to, 34, -0.6, 7.6, 33);
  for (const id of state.stamps) props.printed(id);
  const cutting = new Cutting(
    world,
    light,
    ground,
    meta.places.stands,
    (what, d) => {
      if (what === "cut") {
        sound.chop();
        follow.shake = 0.35;
        soon("smirk", 1.7, 0.45);
      } else if (what === "knock") sound.knock(d.hard);
      tell(what, d);
    },
  );
  const film = new Picture(R, world, meta, numbers, { samples: weak ? 2 : 4 });

  const late = { t: 0, to: 0, sec: 10, ready: false, loading: null };

  // ---- how he feels: a mood that comes in a moment and stays for a while
  let feel = null;
  function soon(mood, sec, wait = 0) {
    feel = { mood, sec, wait };
  }
  function moods(dt) {
    if (!state.game) face.base = walker.out ? "focused" : "serious";
    if (mover.bumped) soon("surprised", 0.9);
    if (feel && (feel.wait -= dt) <= 0) {
      face.show(feel.mood, feel.sec);
      feel = null;
    }
    // left alone for a while he shuts his eyes, or thinks of something
    if (state.mode !== "play" || state.still < 9) state.idle = 6;
    else if ((state.idle -= dt) < 0) {
      state.idle = 9 + Math.random() * 8;
      const list = late.t > 0.5 ? ["calm", "tired"] : ["calm", "smile"];
      soon(list[Math.random() < 0.6 ? 0 : 1], 2.6);
    }
  }
  /** The cloak on, the hood up, both off; or what is asked for. */
  function wear(what) {
    const next = WEAR.includes(what)
      ? what
      : WEAR[(WEAR.indexOf(him.worn) + 1) % WEAR.length];
    if (next === him.worn) return;
    sound.cloth(him.worn !== "off" && next !== "off");
    him.wear(next);
    tell("wear", next);
  }

  // ---- places to use
  const [bx, by, bz] = meta.places.bell;
  const spots = PLACES.map((p) => {
    const [x, y] = p.stand;
    const h = ground.height(x, -y);
    return {
      id: p.id,
      at: at(x, y, h + 1.12),
      top: at(x, y, h + 1.86),
      reach: 1.7,
    };
  });
  const [yx, yy] = meta.places.yard.at;
  spots.push({
    id: "bell",
    at: at(bx + 0.45, by - 0.05, bz - 0.5),
    top: at(bx, by, bz + 0.28),
    reach: 1.15,
  });
  spots.push({
    id: "ring",
    at: at(yx, yy, ground.height(yx, -yy) + 1),
    top: at(yx, yy, ground.height(yx, -yy) + 1.95),
    reach: 0.95,
  });
  const toys = things(world, light, ground);
  spots.push(...toys);
  const stones = meta.places.stones.map((s) =>
    at(s.at[0], s.at[1], s.at[2] + 0.5),
  );

  /** How far his head turns to a point. */
  function toward(to) {
    const { p } = mover;
    const dx = to.x - p.x;
    const dz = to.z - p.z;
    const yaw = (wrap(Math.atan2(dx, dz) - mover.yaw) * 180) / Math.PI;
    const pitch =
      (Math.atan2(p.y + 1.6 - to.y, Math.hypot(dx, dz)) * 180) / Math.PI;
    return { yaw, pitch, k: Math.abs(yaw) < 110 ? 0.9 : 0 };
  }
  function lookFor() {
    const p = mover.p;
    let best = null;
    let score = Infinity;
    if (state.mode === "play" && !state.seq && !walker.airborne)
      for (const s of spots) {
        const d = Math.hypot(s.at.x - p.x, s.at.z - p.z);
        if (d > s.reach + (state.near === s.id ? 0.35 : 0)) continue;
        const off = Math.abs(
          wrap(Math.atan2(s.at.x - p.x, s.at.z - p.z) - mover.yaw),
        );
        const k = d + off * 0.4;
        if (k < score) [score, best] = [k, s];
      }
    if ((best?.id ?? null) !== state.near) {
      state.near = best?.id ?? null;
      tell("near", state.near);
    }
    let stone = null;
    if (state.mode === "play")
      stones.forEach((s, k) => {
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (
          d < (state.stone === k ? 1.75 : 1.4) &&
          (stone === null || d < stone.d)
        )
          stone = { k, d };
      });
    if ((stone?.k ?? null) !== state.stone) {
      state.stone = stone?.k ?? null;
      tell("stone", state.stone);
    }
    // his head: to what he can use, else a little to where one looks
    const to = best?.at ?? (stone ? stones[stone.k] : null);
    if (to) return toward(to);
    if (mover.speed > 0.3 && mover.speed < 5) {
      const yaw = (wrap(follow.yaw - mover.yaw) * 180) / Math.PI;
      return {
        yaw,
        pitch: -(follow.pitch * 180) / Math.PI - 7,
        k: Math.abs(yaw) < 100 ? 0.45 : 0,
      };
    }
    return null;
  }

  // ---- the wind
  const goal = () => {
    const open = PLACES.filter((p) => !state.stamps.has(p.id));
    if (!open.length) return null;
    // the next in the round, unless another is a good deal closer
    const { x, z } = mover.p;
    const far = (p) => ways.far(ways.to(p.id, p.stand[0], p.stand[1]), x, -z);
    return open.reduce((a, b) => (far(b) < far(a) - 7 ? b : a));
  };
  function wind(id) {
    const p = id ? PLACE[id] : goal();
    // no need to be led to where he already stands
    if (!p || props.gust || p.id === state.near) return false;
    const map = ways.to(p.id, p.stand[0], p.stand[1]);
    props.blow(
      () => ({ x: mover.p.x, y: -mover.p.z }),
      (x, y) => ways.way(map, x, y),
      ground,
    );
    sound.gust();
    state.still = 0;
    tell("wind", p.id);
    return true;
  }

  // ---- the camera, from one way of looking to the next
  const now = { p: new V(), q: new Q(), fov: TITLE.fov };
  const from = { p: new V(), q: new Q(), fov: TITLE.fov, t: 1, sec: 1 };
  const eye = new THREE.Object3D();
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const photo = { yaw: 0, pitch: -0.05, far: 2.6, x: 0, h: 1.2, fov: 40 };
  function cutTo(sec) {
    from.p.copy(camera.position);
    from.q.copy(camera.quaternion);
    from.fov = camera.fov;
    from.t = 0;
    from.sec = sec;
  }
  function aim(p, to, fov) {
    eye.position.copy(p);
    eye.up.set(0, 1, 0);
    // Object3D looks along +z, a camera along -z
    eye.lookAt(p.x * 2 - to.x, p.y * 2 - to.y, p.z * 2 - to.z);
    now.p.copy(p);
    now.q.copy(eye.quaternion);
    now.fov = fov;
  }
  function look(dt, go) {
    const { mode, t } = state;
    if (mode === "title" && !o.resume) {
      pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 1.6));
      pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 1.6));
      const p = TITLE.from.clone();
      p.x += 0.1 * Math.sin(t * 0.21) + pointer.sx * 0.34;
      p.y += 0.04 * Math.sin(t * 0.33 + 1) - pointer.sy * 0.14;
      aim(p, TITLE.to, camera.aspect < 1 ? 56 : TITLE.fov);
    } else if (state.film?.on) shot(state.film.t);
    else if (state.seq) {
      const d = props.desk[state.seq.id];
      const spot = (x, y, z) => {
        const v = new V(x, y, z).applyMatrix4(d.frame);
        return at(v.x, v.y, v.z);
      };
      aim(spot(-0.02, -0.4, 0.56), spot(-0.02, 0.0, 0), 38);
    } else if (mode === "game" && state.game) {
      const e = state.game.look(dt);
      aim(e.p, e.to, e.fov * (camera.aspect < 1 ? 1.35 : 1));
    } else if (mode === "photo") {
      photo.yaw = wrap(photo.yaw - go.turn[0]);
      photo.pitch = clamp(photo.pitch - go.turn[1], -0.9, 0.5);
      photo.far = clamp(photo.far * go.zoom, 0.7, 6);
      const mid = new V(mover.p.x, mover.p.y + photo.h, mover.p.z);
      const back = new V(
        -Math.sin(photo.yaw) * Math.cos(photo.pitch),
        -Math.sin(photo.pitch),
        -Math.cos(photo.yaw) * Math.cos(photo.pitch),
      );
      const far = within(mid, back, photo.far + 0.2);
      const free =
        ground.clear(mid, mid.clone().addScaledVector(back, far)) - 0.2;
      const p = mid
        .clone()
        .addScaledVector(back, Math.max(0.6, Math.min(photo.far, free)));
      p.y = Math.max(p.y, Math.max(-0.1, ground.height(p.x, p.z)) + 0.2);
      aim(p, mid, photo.fov);
    } else {
      if (mode === "play") {
        if (go.turn[0] || go.turn[1]) follow.turn(go.turn[0], go.turn[1]);
        follow.zoom(go.zoom);
      }
      follow.fov = camera.aspect < 1 ? 56 : 44;
      follow.update(dt, mover);
      now.p.copy(camera.position);
      now.q.copy(camera.quaternion);
      now.fov = camera.fov;
    }
    if (from.t < from.sec) {
      from.t += dt;
      const k = soft(from.t / from.sec);
      camera.position.lerpVectors(from.p, now.p, k);
      camera.quaternion.slerpQuaternions(from.q, now.q, k);
      camera.fov = from.fov + (now.fov - from.fov) * k;
    } else {
      camera.position.copy(now.p);
      camera.quaternion.copy(now.q);
      camera.fov = now.fov;
    }
    if (follow.shake > 0) {
      const s = follow.shake * follow.shake * 0.02;
      camera.position.x += s * Math.sin(t * 91);
      camera.position.y += s * Math.sin(t * 73 + 1);
      follow.shake = Math.max(0, follow.shake - dt * 1.9);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    follow.open(dt);
    // at the desk and in a photo nothing fades: there he turns the view himself
    const { close } = world.u;
    const whole = state.seq || mode === "photo" || mode === "game" ? 1 : 0;
    close.value = clamp(close.value + (whole ? dt : -dt) * 3, 0, 1);
    world.u.chest.value.set(mover.p.x, mover.p.y + 1.05, mover.p.z);
    // he steps aside when the lens is where his head is
    const head = new V(mover.p.x, mover.p.y + 1.45, mover.p.z);
    hero.visible = camera.position.distanceTo(head) > (state.seq ? 1.05 : 0.5);
  }

  // ---- the stamp comes down
  function stampSeq(dt) {
    const s = state.seq;
    if (!s) return;
    s.t += dt;
    const u = s.t - 0.62;
    if (u > 0) props.press(s.id, u);
    if (u > 0.62 && !s.done) {
      s.done = true;
      sound.stamp();
      soon("smile", 2.6, 0.25);
      follow.shake = 0.8;
      state.stamps.add(s.id);
      tell("stamped", {
        id: s.id,
        count: state.stamps.size,
        all: state.stamps.size === PLACES.length,
      });
    }
    if (u > 1.75) {
      state.seq = null;
      cutTo(0.8);
      open(s.id);
    }
  }
  function open(id) {
    setMode("book");
    tell("open", id);
  }

  // Where a photo starts: from his front, on the first side where nothing
  // stands between him and the lens.
  function front(far) {
    const { p, yaw } = mover;
    let best = { free: -1, yaw };
    for (const k of [0.86, -0.86, 0.7, -0.7, 1, 0.52, -0.52]) {
      const to = yaw + Math.PI * k;
      const x = -Math.sin(to);
      const z = -Math.cos(to);
      // three lines, for he is as wide as his shoulders
      let free = far;
      for (const w of [-0.3, 0, 0.3]) {
        const chest = new V(p.x + z * w, p.y + 1.2, p.z - x * w);
        const lens = new V(p.x + x * far, p.y + 1.25, p.z + z * far);
        if (ground.clear(chest, lens) < chest.distanceTo(lens) - 0.1) free = 0;
      }
      for (const post of ground.posts) {
        const a = post.x - p.x;
        const b = post.z - p.z;
        const along = a * x + b * z;
        const beside = Math.abs(a * z - b * x) - post.r;
        if (post.on && along > 0 && beside < 0.42) free = Math.min(free, along);
      }
      if (free > far - 0.1) return wrap(to);
      if (free > best.free) best = { free, yaw: to };
    }
    return wrap(best.yaw);
  }

  function setMode(mode) {
    if (state.mode === mode) return;
    const was = state.mode;
    state.mode = mode;
    controls.on = mode === "play" || mode === "photo";
    controls.hold = mode === "play";
    controls.playing = mode === "game";
    controls.keys.clear();
    if (mode !== "play") controls.release();
    sound.quiet(mode === "book" || mode === "map" || mode === "menu");
    if (was === "photo") {
      walker.pose(null);
      face.held = null;
      cutTo(0.7);
    }
    if (mode === "photo") {
      if (walker.out && walker.speed < 0.1) walker.sword(false);
      Object.assign(photo, {
        yaw: front(2.7),
        pitch: -0.06,
        far: 2.7,
        h: 1.12,
        fov: 40,
      });
      cutTo(1.1);
    }
    if (was === "title" && !o.resume) cutTo(3.2);
    tell("mode", mode);
  }

  function act() {
    if (state.mode !== "play" || state.seq || walker.busy) return false;
    const id = state.near;
    if (!id) return false;
    if (id === "bell") {
      if (walker.out) walker.sword(false);
      props.ring();
      sound.bell();
      soon("calm", 3.4, 0.3);
      tell("bell");
      return true;
    }
    if (GAMES[id]) {
      void play(id);
      return true;
    }
    if (walker.out) walker.sword(false);
    if (state.stamps.has(id)) open(id);
    else {
      state.seq = { id, t: 0, done: false };
      props.calm();
      controls.on = false;
      cutTo(0.62);
      tell("stamping", id);
    }
    return true;
  }

  /** Brings him to a place, through black. */
  function go(id) {
    const p = PLACE[id];
    if (!p || state.jump) return;
    state.jump = { p, t: 0 };
    state.dimTo = 0;
  }
  function jump(dt) {
    const j = state.jump;
    if (!j) return;
    j.t += dt;
    if (!j.done && state.dim < 0.02) {
      j.done = true;
      walker.pose(null);
      const [x, y] = free(j.p.arrive[0], j.p.arrive[1]);
      mover.place(x, -y, heading(j.p.arrive[2]));
      walker.first = true;
      light.first = true;
      life();
      follow.snap(mover);
      from.t = from.sec;
      setMode("play");
      state.dimTo = 1;
      state.jump = null;
      tell("arrived", j.p.id);
    }
  }
  const life = () => him.life.reset();

  // ---- through black: the picture goes dark, something changes, it comes back
  function veil(fn) {
    if (state.veil) return;
    state.veil = fn;
    state.dimTo = 0;
  }
  function lift() {
    if (!state.veil || state.dim > 0.03) return;
    const fn = state.veil;
    state.veil = null;
    state.dimTo = 1;
    from.t = from.sec;
    fn();
  }

  // ---- the games
  const games = {};
  const tools = {
    world,
    light,
    ground,
    sound,
    props,
    cutting,
    meta,
    him,
    walker,
    mover,
    face,
    follow,
    camera,
    veil,
    tell: (news) => tell("game", news),
    shake: (k) => (follow.shake = Math.max(follow.shake, k)),
  };
  async function fetchGame(id) {
    const { default: Game, moves, once } = await GAMES[id]();
    if (moves)
      await him.learn(
        await read(
          `${o.base ?? "/garden/"}moves/${moves}.glb`,
          undefined,
          o.signal,
        ),
        once,
      );
    return new Game({ ...tools, thing: toys.find((x) => x.id === id) });
  }
  async function play(id) {
    if (state.game || state.wait || state.veil) return;
    state.wait = true;
    try {
      games[id] ??= await fetchGame(id);
    } finally {
      state.wait = false;
    }
    if (state.mode !== "play") return;
    veil(() => {
      state.game = games[id];
      setMode("game");
      state.game.start();
    });
  }
  /** Out of a game, back into the garden. */
  function leave() {
    const { game } = state;
    if (!game) return;
    // on the way through black already? then this comes instead
    state.veil = null;
    veil(() => {
      game.stop();
      state.game = null;
      face.held = null;
      setMode("play");
      void controls.catch();
      follow.snap(mover);
      from.t = from.sec;
    });
  }
  // the nearest spot with room for him
  function free(x, y) {
    for (let r = 0; r < 2.5; r += 0.1)
      for (let k = 0; k < 24; k++) {
        const a = x + Math.cos((k / 24) * 6.2832) * r;
        const b = y + Math.sin((k / 24) * 6.2832) * r;
        if (ground.room(a, -b) > 0.42) return [a, b];
      }
    return [x, y];
  }

  // ---- evening
  /** Fetches the evening, once, and hands it to the card bit by bit. */
  function prepare() {
    late.loading ??= (async () => {
      const d = await loadEvening({
        base: o.base ?? "/garden/",
        meta,
        signal: off.signal,
        half: weak,
        aniso,
        get: o.get,
      });
      for (const t of Object.values(d.pictures)) {
        R.initTexture(t);
        if (!o.manual) await new Promise((done) => setTimeout(done, 50));
        off.signal.throwIfAborted();
      }
      world.dusk(d);
      light.dusk(d.amb);
      mirrors[1] = shine(R, d.env);
      late.lamps = new Lanterns(world, meta.evening);
      late.posts = meta.evening.path.map(([x, y]) => {
        const post = { x, z: -y, r: 0.12, on: false };
        ground.posts.push(post);
        return post;
      });
      late.ready = true;
    })();
    return late.loading;
  }
  /** Evening or morning, within so many seconds. */
  async function evening(on, sec = 7) {
    if (on && !late.ready) await prepare();
    if (sec <= 0) late.t = on ? 1 : 0;
    late.sec = Math.max(0.01, sec);
    late.to = on ? 1 : 0;
    tell("evening", on);
  }
  function turn(dt) {
    if (late.t !== late.to)
      late.t =
        late.to > late.t
          ? Math.min(late.to, late.t + dt / late.sec)
          : Math.max(late.to, late.t - dt / late.sec);
    // Eyes judge light by ratio: so that it grows dark evenly, the sun loses
    // the same share of what is left every second.
    const k = (1 - Math.exp(-4.4 * late.t)) / (1 - Math.exp(-4.4));
    if (k === world.u.eve.value) return;
    world.u.eve.value = k;
    light.turn(k);
    late.lamps?.show(late.t);
    for (const p of late.posts ?? []) p.on = late.t > 0.5;
    // what the metal mirrors changes over when the morning is almost gone
    const m = mirrors[k > 0.93 ? 1 : 0];
    world.scene.environment = m.env.texture;
    world.u.envm.value = m.soft.texture;
    world.u.envK.value = k > 0.93 ? 1 : 1 - 0.93 * k;
    const f = film.m.out.uniforms;
    f.glow.value = 0.064 + 0.056 * k;
    f.vig.value = 0.66 - 0.08 * k;
    sound.evening(late.t);
  }

  // ---- the film at the end
  function finale() {
    const { mode } = state;
    if (!late.ready || state.film || (mode !== "play" && mode !== "book"))
      return false;
    state.film = { t: 0, on: false, words: -1, named: null };
    setMode("film");
    state.dimTo = 0;
    return true;
  }
  function reel(dt) {
    const f = state.film;
    if (!f) return;
    if (!f.on) {
      if (state.dim > 0.02) return; // first it goes dark
      f.on = true;
      walker.pose(null);
      if (walker.out) walker.sword(false);
      const [x, y] = free(...PIER.at);
      mover.place(x, -y, heading(PIER.face));
      walker.first = light.first = true;
      him.life.reset();
      follow.snap(mover);
      from.t = from.sec;
      state.dimTo = 1;
      sound.evensong();
    }
    const was = f.t;
    f.t += dt;
    const now = (cue) => was < cue && f.t >= cue;
    if (now(CUES.dusk) && late.to < 1) void evening(true, CUES.night);
    if (now(CUES.name)) {
      sign();
      soon("smile", 30);
    }
    CUES.words.forEach((cue, i) => {
      if (now(cue)) say(i);
    });
  }
  function say(i) {
    const f = state.film;
    if (i > f.words) tell("film", (f.words = i));
  }
  // his name in the sky of the last picture
  function sign() {
    const s = SHOTS.at(-1);
    props.lay(at(...s.lens[1]), at(...s.look[1]), 34, 0.4, 8.2, 19.5);
    state.film.named ??= state.film.t;
  }
  /** Straight to the last picture and the last words; then on with the walk. */
  function skip() {
    const f = state.film;
    if (!f?.on) return;
    if (f.words < CUES.words.length - 1) {
      // just before his name appears: there the sky has room for it
      f.t = Math.max(f.t, CUES.name - 0.02);
      if (late.t < 1) void evening(true, 1.6);
      say(CUES.words.length - 1);
      return;
    }
    state.film = null;
    setMode("play");
    cutTo(3);
  }
  // which shot, and how far into it
  function shot(t) {
    let i = 0;
    while (i < SHOTS.length - 1 && t >= SHOTS[i].sec) t -= SHOTS[i++].sec;
    const s = SHOTS[i];
    const u = t / s.sec;
    // it sets off slowly and never quite stops
    const k = u < 1 ? u * u * (3 - 2 * u) : 1;
    const mid = (a, b, n) => a + (b - a) * n;
    const p = (pair) => at(...pair[0].map((v, j) => mid(v, pair[1][j], k)));
    const lens = p(s.lens);
    lens.x += 0.05 * Math.sin(state.t * 0.23);
    lens.y += 0.03 * Math.sin(state.t * 0.31 + 1);
    aim(
      lens,
      p(s.look),
      mid(s.fov[0], s.fov[1], k) * (camera.aspect < 1 ? 1.25 : 1),
    );
  }

  // ---- keys
  function press(name) {
    const { mode } = state;
    if (mode === "title") {
      if (name === "back" || name === "menu") return false;
      tell("begin");
      return true;
    }
    if (state.seq) return true;
    if (mode === "film") {
      if (state.film?.words === CUES.words.length - 1) tell("key", name);
      else skip();
      return true;
    }
    if (mode === "play") {
      if (name === "use") return act();
      if (name === "jump") return walker.jump() || true;
      if (name === "sword") return (walker.sword(), true);
      if (name === "cut") return (strike(), true);
      if (name === "wind") return wind();
      if (name === "cloak") return (wear(), true);
      if (name === "back" || name === "menu")
        return (tell("key", "menu"), true);
      if (name === "map" || name === "book" || name === "photo")
        return (tell("key", name), true);
      return false;
    }
    if (mode === "game") {
      if (name === "back" || name === "menu") return (leave(), true);
      return state.game?.key(name) ?? false;
    }
    if (name === "cloak") return mode === "photo" && (wear(), true);
    tell("key", name);
    return name !== "enter" && name !== "cut";
  }
  // a cut goes to the bamboo in reach, with a step
  function strike() {
    const q =
      Math.hypot(mover.p.x - cutting.middle.x, mover.p.z - cutting.middle.z) < 5
        ? cutting.aim(mover.p, mover.yaw)
        : null;
    const after = walker.cutting ? walker.act : null;
    walker.cut();
    face.show("angry", 0.8);
    mover.aim = q ? { x: q.at.x, z: q.at.z, after } : null;
  }

  // in a game the letters are only letters
  const letter = (key) => state.mode === "game" && !!state.game?.key(key);
  const controls = new Controls(canvas, press, letter);
  const off = new AbortController();
  addEventListener(
    "pointermove",
    (e) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = (e.clientY / innerHeight) * 2 - 1;
    },
    { signal: off.signal },
  );

  // ---- size
  let scale = 1;
  let W = 0;
  let H = 0;
  function size() {
    W = Math.max(2, canvas.clientWidth);
    H = Math.max(2, canvas.clientHeight);
    const pr = o.manual
      ? (o.ratio ?? 1)
      : Math.min(
          devicePixelRatio,
          Math.sqrt((weak ? 1.5e6 : 2.9e6) / (W * H)),
        ) * scale;
    R.setPixelRatio(pr);
    R.setSize(W, H, false);
    film.size(W * pr, H * pr);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  const watch = new ResizeObserver(() => (state.resize = true));
  watch.observe(canvas);
  size();

  // ---- one step
  const blade = [new V(), new V()];
  const ahead = new V();
  let anchor = null;
  let slots = null;
  function step(real, wishes) {
    const { mode, game } = state;
    // a game may slow him and all that moves; the visitor's time runs on
    const dt = real * (game?.time?.() ?? 1);
    state.t += dt;
    const { t } = state;
    const go = wishes ?? controls.read(real);
    const free = mode === "play" && !state.seq && !state.veil && !state.jump;
    const seen = lookFor();
    const head = game?.gaze ? toward(game.gaze) : seen;
    mover.update(
      t,
      dt,
      free ? go : { x: 0, y: 0, pace: "run" },
      follow.yaw,
      head,
    );
    mover.pose(hero);
    moods(dt);
    him.show(
      dt,
      head,
      mode === "photo" || game?.meets ? camera.position : null,
    );
    turn(dt);
    light.update(dt, mover.p);
    him.follow();
    if (walker.biting) walker.blade(blade[0], blade[1]);
    cutting.update(dt, walker.biting ? blade : null);
    game?.update(dt, real);
    world.update(t);
    props.update(t, dt);
    stampSeq(dt);
    jump(dt);
    reel(dt);
    lift();
    look(real, go);

    // now and then the wind comes by itself
    if (mode === "play" && !state.seq) {
      state.still = mover.speed < 0.1 && !state.near ? state.still + dt : 0;
      if (state.windIn !== undefined && (state.windIn -= dt) < 0) {
        state.windIn = undefined;
        wind();
      } else if (state.still > 16) wind();
    }

    const quiet = mode === "book" || mode === "map" || mode === "menu";
    const k = 1 - Math.exp(-real * 7);
    const swift = state.veil ? 17 : state.jump || state.dim < 0.3 ? 9 : 7;
    state.dim +=
      (state.dimTo * (quiet ? 0.27 : 1) - state.dim) *
      (1 - Math.exp(-real * swift));
    if ((state.jump || state.veil) && state.dim < 0.03) state.dim = 0;
    state.warm += ((quiet ? 0.42 : 0) - state.warm) * k;
    state.all += ((quiet ? 26 : 0) - state.all) * k;
    const { lens } = film;
    lens.all = state.all < 0.3 ? 0 : state.all;
    const wide =
      mode === "photo"
        ? (state.lens ?? 13)
        : state.seq
          ? 9
          : mode === "game"
            ? (state.game?.soft ?? 5)
            : 0;
    lens.wide += (wide - lens.wide) * k;
    if (lens.wide < 0.05) lens.wide = 0;
    if (game?.focus) ahead.copy(game.focus);
    else ahead.set(mover.p.x, mover.p.y + 1.25, mover.p.z);
    ahead.sub(camera.position);
    lens.focus = state.seq
      ? 0.62
      : Math.max(
          0.4,
          ahead.dot(new V(0, 0, -1).applyQuaternion(camera.quaternion)),
        );
    film.m.out.uniforms.dim.value = state.dim;
    film.m.out.uniforms.warm.value = state.warm;
    const title =
      mode === "title"
        ? 1
        : from.sec > 3
          ? 1 - soft((from.t / from.sec) * 1.6)
          : 0;
    const { film: reeling } = state;
    const name = reeling?.on
      ? reeling.named === null
        ? 0
        : soft((reeling.t - reeling.named) / 3)
      : o.resume
        ? 0
        : clamp(title, 0, 1);
    props.title(name);

    if (slots && game?.lay) game.lay(slots, camera, W, H);
    // where the words for the nearest thing go
    if (anchor) {
      const s = spots.find((x) => x.id === state.near);
      if (s) {
        ahead.copy(s.top).project(camera);
        const x = clamp((ahead.x * 0.5 + 0.5) * W, 90, W - 90);
        const y = clamp((-ahead.y * 0.5 + 0.5) * H, 70, H - 90);
        anchor.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }
    }
    const px = 0.2 - mover.p.x;
    const pz = 0.6 - mover.p.z;
    const yaw = follow.yaw;
    sound.update({
      water: Math.max(0, Math.hypot(px / 1.5, pz) - 3.2),
      side:
        (-px * Math.cos(yaw) + pz * Math.sin(yaw)) /
        Math.max(1, Math.hypot(px, pz)),
      speed: mover.speed,
    });
  }
  const wet = () =>
    Math.hypot((mover.p.x - 0.2) / 5.6, (mover.p.z - 0.6) / 3.7) < 1.55;
  function draw() {
    if (state.resize) {
      state.resize = false;
      size();
    }
    R.info.reset();
    if (world.u.eve.value < 0.99) him.cast(R);
    film.draw(camera, wet() && hero.visible ? hero : null);
  }

  if (o.evening) await evening(true, 0);
  if (o.resume) mover.place(o.resume.x, -o.resume.y, heading(o.resume.deg));
  else mover.place(START.at[0], -START.at[1], heading(START.face));
  follow.snap(mover);
  // some seconds of standing, so that the coat hangs
  for (let i = 0; i < 40; i++)
    step(1 / 60, { x: 0, y: 0, pace: "run", turn: [0, 0], zoom: 1 });
  draw();

  // ---- the loop
  let last = 0;
  let slow = 0;
  let quick = 0;
  let count = 0;
  let time = 0;
  if (!o.manual)
    R.setAnimationLoop((ms) => {
      const real = last ? (ms - last) / 1000 : 1 / 60;
      last = ms;
      if (document.hidden) return;
      const dt = clamp(real, 1 / 400, 0.05);
      step(dt);
      draw();
      // fewer points on screen when the card cannot keep up, more when it can
      count++;
      time += real;
      if (time > 0.5) {
        const fps = count / time;
        slow = fps < 50 ? slow + 1 : 0;
        quick = fps > 58 && scale < 1 ? quick + 1 : 0;
        if (slow >= 3 && scale > 0.45) {
          scale = Math.max(0.45, scale * 0.84);
          slow = 0;
          state.resize = true;
        } else if (quick >= 16) {
          scale = Math.min(1, scale * 1.08);
          quick = 0;
          state.resize = true;
        }
        tell("fps", { fps: Math.round(fps), scale, ...film.info });
        count = time = 0;
      }
    });

  return {
    poses: POSES,
    places: PLACES,
    /** From the opening picture into the garden. Call it from a click or key. */
    begin() {
      if (state.mode !== "title") return;
      sound.start();
      void controls.catch();
      // first the change of mode: it notes where the camera glides from
      setMode("play");
      follow.snap(mover);
      state.windIn = 4.2;
    },
    /** play, book, map, menu or photo */
    mode(mode) {
      if (mode === "play") void controls.catch();
      const back = state.mode === "book";
      setMode(mode);
      if (mode === "play" && back && state.stamps.size < PLACES.length)
        state.windIn = 1.6;
    },
    /** Fetches the evening ahead of time. */
    prepare,
    evening,
    /** The film for a full book. False while the evening is not here yet. */
    finale,
    skip,
    open,
    go,
    wind,
    /** Where he is on the map, and which way he faces. */
    where: () => ({
      x: mover.p.x,
      y: -mover.p.z,
      deg: (((((Math.PI - mover.yaw) * 180) / Math.PI) % 360) + 360) % 360,
    }),
    pose: (name) => walker.pose(name),
    faces: FACES,
    /** An emotion for a photo; null: as he feels. */
    face: (name) => (face.held = name),
    wear,
    /** The blur behind him in a photo, 0 to 24. */
    lens: (wide) => (state.lens = wide),
    /** The picture on screen as a file, without words and panels. */
    photo() {
      draw();
      return new Promise((done) => canvas.toBlob(done, "image/png"));
    },
    press,
    sound,
    /** The element that carries the words for the nearest thing. */
    anchor: (el) => (anchor = el),
    /** The element whose children a game puts where they belong. */
    slots: (el) => (slots = el),
    leave,
    step,
    draw,
    size,
    inner: {
      TITLE,
      late,
      state,
      mover,
      follow,
      walker,
      him,
      world,
      film,
      light,
      ground,
      cutting,
      props,
      camera,
      ways,
      controls,
      R,
      photo,
    },
    stop() {
      R.setAnimationLoop(null);
      off.abort();
      watch.disconnect();
      controls.dispose();
      sound.dispose();
      for (const g of Object.values(games)) g.dispose();
      cutting.dispose();
      props.dispose();
      late.lamps?.dispose();
      him.dispose();
      for (const m of mirrors) for (const t of Object.values(m)) t.dispose();
      film.dispose();
      world.dispose();
      R.dispose();
      R.forceContextLoss();
    },
  };
}

// the light from all sides, as something surfaces can mirror: sharp for him,
// and softer and softer for wood and stone
function shine(R, numbers) {
  const t = new THREE.DataTexture(
    new Uint32Array(numbers),
    512,
    256,
    THREE.RGBFormat,
    THREE.UnsignedInt5999Type,
  );
  t.internalFormat = "RGB9_E5";
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(R);
  const env = pm.fromEquirectangular(t);
  pm.dispose();
  const soft = new THREE.WebGLRenderTarget(512, 256, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    depthBuffer: false,
  });
  const m = new THREE.ShaderMaterial({
    vertexShader:
      "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader:
      "uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(12.)), 1.); }",
    uniforms: { t: { value: t } },
    depthTest: false,
    toneMapped: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  quad.frustumCulled = false;
  const s = new THREE.Scene();
  s.add(quad);
  R.setRenderTarget(soft);
  R.render(s, new THREE.OrthographicCamera());
  R.setRenderTarget(null);
  m.dispose();
  quad.geometry.dispose();
  t.dispose();
  return { env, soft };
}

function card(R) {
  const gl = R.getContext();
  const e = gl.getExtension("WEBGL_debug_renderer_info");
  return String(
    e
      ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER),
  );
}
