// The garden as a place to play: starts everything, runs once a frame, and
// tells the page around it what is going on. All words, keys and panels are
// drawn by that page; nothing here knows what the projects are.
import * as THREE from "three";
import rig from "../hero/rig.json";
import { FACES } from "../hero/face.mjs";
import { POSES } from "../hero/walker.mjs";
import { Armours, OWN } from "./armour.mjs";
import { Prayer } from "./bell.mjs";
import { Controls } from "./controls.mjs";
import { Cutting } from "./cutting.mjs";
import { CUES, PIER, SHOTS } from "./ending.mjs";
import { Errand } from "./errand.mjs";
import { Lanterns, loadEvening } from "./evening.mjs";
import { FENCE, Follow, within } from "./follow.mjs";
import { Dock } from "./dock.mjs";
import { DEEP, Gleam, HOT, RED, Slash } from "./games/flair.mjs";
import { Great } from "./great.mjs";
import { Ground } from "./ground.mjs";
import { Hatch } from "./hatch.mjs";
import { Light, SUN, SUN_COLOR, WEAR, loadHim } from "./him.mjs";
import { Lift } from "./lift.mjs";
import { loadGarden, read, texture } from "./load.mjs";
import { Fang } from "./fang.mjs";
import { Mask } from "./masks.mjs";
import { Mover, wrap } from "./mover.mjs";
import { Picture } from "./picture.mjs";
import { PLACE, PLACES, START, Ways, heading } from "./places.mjs";
import { Props } from "./props.mjs";
import { MOVES as SKILL, SKILLS, Skills } from "./skills/index.mjs";
import { Sound } from "./sound.mjs";
import { DAB, DOWN, Stamping } from "./stamping.mjs";
import { loadSite } from "./site.mjs";
import { Targets } from "./targets.mjs";
import { Rack, Shelf, things } from "./things.mjs";
import { ARMS, Weapon } from "./weapon.mjs";
import { Wings } from "./wings.mjs";
import { Wishes } from "./wishes.mjs";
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
  kit: () => import("./games/kit.mjs"),
  forge: () => import("./games/forge.mjs"),
  pot: () => import("./games/pot.mjs"),
  koto: () => import("./games/koto.mjs"),
  code: () => import("./games/code.mjs"),
  "run-game": () => import("./games/arcade.mjs"),
  "pond-game": () => import("./games/arcade.mjs"),
  duel: () => import("./games/duel.mjs"),
  titan: () => import("./games/wade.mjs"),
  boat: () => import("./games/boat.mjs"),
  masks: () => import("./games/masks.mjs"),
  drum: () => import("./games/drum.mjs"),
  goldfish: () => import("./games/goldfish.mjs"),
  shoot: () => import("./games/shoot.mjs"),
  ramen: () => import("./games/ramen.mjs"),
  works: () => import("./games/works.mjs"),
};
/** Places beyond the fence. Each is fetched when he comes near the way there. */
const BEYOND = {
  dojo: () => import("./dojo.mjs"),
  lake: () => import("./lake.mjs"),
  street: () => import("./street.mjs"),
};
/** What his metal arm does that is worth telling: see `arm` in game.d.mts. */
const ARM = ["shot", "ray", "blade"];
/** Where the ways there begin in the garden: x, y, and which way he goes. */
const WAYS = {
  dojo: [-8.72, 12.2, 0],
  lake: [-12.02, 2.6, 270],
  street: [8.35, -11.65, 180],
};
/** Steps from there at which a place is fetched: he starts not far from the great gate. */
const SOON = { street: 4.5 };
/** Where he stands before the big machine: in the hall's own axes. */
const FOOT = [0, 12.1];
/** The lid of the dock's shaft, in the lawn before the workshop. */
const HATCH = [10.5, -3.5, 0];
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
 * @param o.kits      the numbers of the model kits he has built, oldest first
 * @param o.duels     the numbers of the machines he has beaten in the dojo
 * @param o.blades    the numbers of the blades he has forged, oldest first
 * @param o.pots      the pots he has made, oldest first: { r, h, g }
 * @param o.goldfish  the goldfish in his pond, by what they look like
 * @param o.prizes    what he has won at the shooting stall, by name
 * @param o.wishes    the program for the garden: [[when, then], ...]
 * @param o.best      (game) => the best score so far in one of the arcade games
 * @param o.words     (lines) => { say, code }: a program in words, for the
 *                    screens in the hall
 * @param o.wear      "off", "cloak" or "hood": what he wears over his coat
 * @param o.suit      whether he has a suit on, o.wings: which one, see gear.mjs
 * @param o.sword     which big sword goes with it: see great.mjs
 * @param o.mask      { kind, how }: the mask he has, and where he wears it
 * @param o.calm      for visitors who asked for less motion: the camera cuts
 *                    instead of flying, and nothing sways or shakes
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
        mip: n !== "pano" && n !== "near",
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
  Object.assign(ground, { fence: FENCE, low: -0.1, name: "garden" });
  /** The garden's map, to come back to. */
  const yard = { ...ground };
  const sound = new Sound({ base: o.base });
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
    /** Where he is: in the garden, in the hall under the workshop, or beyond the fence. */
    where: "garden",
  };

  let mover;
  let wishes;
  let weapon = null;
  let skills = null;
  const him = await loadHim(data.hero, rig, {
    world,
    light,
    aniso,
    tell: (what, d) => {
      const p = mover?.p;
      if (what === "step" && p)
        sound.step(ground.kind(p.x, p.z), d.speed, d.foot);
      else if (what === "land" && p) sound.land(ground.kind(p.x, p.z));
      else if (what === "swing") sound.swing(d === "cut_5" || d === "iai_dash");
      else if (what === "leave") mover?.leaves();
      else if (what === "draw") sound.draw();
      else if (what === "sheathe") sound.sheathe();
      else if (what === "click") sound.guard();
      else if (what === "fire" || what === "stab") weapon?.fire(d);
      else if (what === "cast") skills?.mark(d);
      else if (["rises", "dives", "strikes", "gathers", "goes"].includes(what))
        skills?.mark(d, what);
      if (state.where === "garden") {
        if (what === "leave") wishes?.hear("jump");
        else if (what === "swing") wishes?.hear("cut");
        else if (what === "draw") wishes?.hear("draw");
      }
      tell(what, d);
    },
  });
  o.signal?.throwIfAborted();
  const { walker, hero, face } = him;
  him.wear(o.wear);
  // a mask from the festival, if he has one
  const mask = new Mask(him, o.base ?? "/garden/", o.signal);
  if (o.mask?.kind) mask.wear(o.mask.kind, o.mask.how).catch(() => {});
  // and the one in his collar
  const fang = new Fang(him, o.base ?? "/garden/", o.signal);
  if (o.fang) fang.turn(true, true);
  mover = new Mover(ground, walker);
  const follow = new Follow(camera, ground);
  const calm = (follow.calm = !!o.calm);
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
      } else if (what === "burst") targets.splinters(d);
      else if (what === "fresh") sound.rustle();
      else if (what === "knock") sound.knock(d.hard);
      else if (what === "gleam") {
        const way = d.way.multiplyScalar(0.34);
        gleam.flash(d.at.clone().sub(way), d.at.clone().add(way));
        return;
      }
      tell(what, d);
    },
  );
  const film = new Picture(R, world, meta, numbers, { samples: weak ? 2 : 4 });

  // his metal arm as a weapon, and what it can hit here. How he moves with it
  // comes a little later; until then the arm is an arm
  const shake = (k) => (follow.shake = Math.max(follow.shake, k));
  weapon = new Weapon({
    him,
    mover,
    scene: world.scene,
    light,
    ground,
    camera,
    sound,
    u: world.u,
    // a game may have its own: a machine to fight with
    things: () =>
      state.game?.targets ??
      (state.where === "garden" ? [targets] : (here()?.targets ?? [])),
    sea: (x, z) => {
      const place = here();
      const top = place ? (place.look?.water ?? -99) : -0.1;
      return ground.height(x, z) < top ? top : null;
    },
    wet: (at, k) => {
      if (state.where === "garden") targets.splash(at, k);
      else here()?.splash?.(at, k);
    },
    shake,
    tell: (what) => ARM.includes(what) && tell("arm", what),
    lens: (view) => (follow.over = skills?.view ?? view),
    sees: () => state.mode !== "photo" && (!state.game || !!state.game.roam),
    // among people he only shoots into the sky
    sky: () => {
      const place = here();
      return place?.salute ? (...how) => place.salute(...how) : null;
    },
  });
  // his arms and legs, and what his metal arm can be: his own, or a suit's
  let again = null;
  const armours = new Armours({
    him,
    light,
    get: (name) =>
      (o.get ?? read)(
        `${o.base ?? "/garden/"}armour/set-${name}.glb`,
        undefined,
        o.signal,
      ),
    shade: o.manual
      ? null
      : (mesh = world.scene) => R.compileAsync(mesh, camera, world.scene),
    // only a hand can change
    free: () => {
      // for a photo he may hold the cannon: then he does again afterwards
      if (weapon.still) {
        weapon.hold();
        again = "cannon";
      }
      if (weapon.busy) return false;
      weapon.gives = true;
      if (weapon.arm.goal !== "hand") weapon.arm.become("hand", 0.16);
      return weapon.arm.shape === "hand";
    },
    hold: (suit) => {
      weapon.take(suit);
      if (again) weapon.hold(again);
      again = null;
    },
    begin: (sec) => {
      weapon.changes(sec + 0.05);
      return 0;
    },
  });
  weapon.take(armours.now);
  // the suit in his collar, and the sky
  const wings = new Wings({
    R,
    him,
    mover,
    follow,
    world,
    light,
    sound,
    base: o.base ?? "/garden/",
    signal: o.signal,
    pause: o.manual ? null : () => new Promise((on) => setTimeout(on, 8)),
    kind: o.wings,
    film,
    here: () => here(),
    where: () => state.where,
    reach: (name) => reach(name),
    enter: (name) => enter(name),
    sea: (x, z) => {
      const place = here();
      const top = place ? (place.look?.water ?? -99) : -0.1;
      return ground.height(x, z) < top ? top : null;
    },
    shake,
    on: (what, d, now, quiet) => {
      soars(what, d, now, quiet);
      // out of the sky onto his sword
      if (what === "crash" && d.fell) skills.strikes(mover.p.clone(), 1.2);
    },
  });
  // what his sword can do beyond cutting
  skills = new Skills({
    him,
    mover,
    follow,
    scene: world.scene,
    light,
    ground,
    camera,
    sound,
    weapon,
    impact: wings.impact,
    plunge: () => wings.plunge(),
    roof: () =>
      state.where === "garden" &&
      mover.p.y < 2.5 &&
      indoors(mover.p.x, -mover.p.z),
    things: weapon.things,
    sea: weapon.sea,
    wet: weapon.wet,
    shake,
    tell: (name) => tell("skill", name),
  });
  // the sword of the suits
  const great = new Great({
    him,
    base: o.base ?? "/garden/",
    signal: o.signal,
    pause: o.manual ? null : () => new Promise((on) => setTimeout(on, 8)),
    kind: o.sword,
  });
  // the lid over the shaft of the dock, and what he does down there
  const hatch = new Hatch(world, light, ground, at(...HATCH));
  const dock = new Dock({
    him,
    mover,
    walker,
    wings,
    great,
    weapon,
    follow,
    sound,
    shake,
    tell,
    calm,
    fang: (on) => fanged(on),
    sword: (name) => swords(name),
    cut: (sec) => cutTo(sec),
    hall: () => under.hall,
    where: () => state.where,
    enter: (name) => enter(name),
    hatch: () => hatch,
  });
  /** He is somewhere else all at once: nothing in the air, nothing at the dock. */
  function still() {
    wings.stop();
    dock.stop();
  }
  if (o.suit) {
    // the mask came with it, and goes with it
    state.shut = fang.on;
    wings.wear(true, true);
  }
  const pause = () => new Promise((on) => setTimeout(on, 150));
  /** All of a suit is fetched when he comes near the dock, or has it on already. */
  function suited() {
    return Promise.all([
      wings.ready(),
      armours.ahead(o.manual ? async () => {} : pause, [OWN, wings.suit.kind]),
      great.ready(),
      fang.ready(),
    ]);
  }
  const targets = new Targets({
    world,
    light,
    ground,
    cutting,
    props,
    sound,
    chips: weapon.chips,
    bell: at(...meta.places.bell),
    tell: (what, d) => what === "by" && tell("range", d),
  });
  const armed = read(
    `${o.base ?? "/garden/"}moves/arm.bin`,
    undefined,
    o.signal,
  )
    .then((moves) => him.learn(moves, ARMS))
    .then(() =>
      read(`${o.base ?? "/garden/"}moves/skills.bin`, undefined, o.signal),
    )
    .then((moves) => him.learn(moves, SKILL))
    .then(() => sound.bring("skills"))
    .then(() => sound.bring("arm"))
    .then(() => targets.ready())
    .catch(() => {});

  const late = {
    t: 0,
    to: 0,
    sec: 10,
    ready: false,
    loading: null,
    px: new THREE.Vector2(1 / 1280, 1 / 720),
  };
  /** What the visitor wrote at the computer. */
  wishes = new Wishes({
    R,
    world,
    light,
    props,
    sound,
    film,
    mover,
    walker,
    meta,
    bridge: ({ x, z }) =>
      ground.kind(x, z) === "wood" && x > -6 && x < -1.7 && z > -3.7 && z < 1.2,
  });
  if (o.wishes) wishes.write(o.wishes);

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
    // a cloak doesn't go with engines: in the air it stays away, on the ground
    // the suit goes back into his collar for it
    if (next !== "off" && wings.suit.on) {
      if (wings.flies) return;
      state.cloak = next;
      wings.wear(false);
    } else cloak(next);
  }
  function cloak(next) {
    sound.cloth(him.worn !== "off" && next !== "off");
    him.wear(next);
    // there is no room for a mask beside a hood
    if (next === "hood" && mask.how === "side") mask.turn("face");
    tell("wear", next);
  }
  /** His mask on his face, at the side of his head, or put away. */
  function masked(how) {
    if (!mask.kind || (how && how === mask.how)) return false;
    const was = mask.how;
    let next = how;
    if (!next && was === "face" && him.worn === "hood") next = "off";
    mask.turn(next);
    if (mask.how !== was) sound.cloth(mask.how !== "off");
    tell("mask", { kind: mask.kind, how: mask.how });
    return true;
  }

  /** What the suit and the sky want of everybody else. */
  function soars(what, d, now, quiet) {
    if (what === "dress") {
      // arms, legs and hands belong to it
      void armours.wear(d ? wings.suit.kind : OWN, { now });
      if (d) void great.ready().catch(() => {});
      if (d && him.worn !== "off") {
        state.cloak = him.worn;
        cloak("off");
      } else if (!d && state.cloak) {
        cloak(state.cloak);
        state.cloak = null;
      }
      if (d && !fang.on) {
        state.shut = true;
        if (!quiet) fanged(true);
      } else if (!d && state.shut) {
        state.shut = false;
        fanged(false);
      }
    }
    if (what === "off") tell("fly", "off");
    else if (["land", "crash", "down"].includes(what)) tell("fly", "down");
    else if (what === "arrive") tell("fly", "arrive");
    // what he has on now, whichever way it came
    if (what === "off" || what === "suit") tell("suit", wings.suit.on);
    if (what === "wings") {
      if (wings.suit.on) void armours.wear(d);
      tell("wings", d);
    }
    // without a suit there is no flying: that he may hear now and then
    if (what === "bare") tell("fly", "bare");
  }

  /** The mask in his collar comes out, or goes back in. */
  function fanged(on = !fang.on) {
    if (on === fang.on) return false;
    // one mask is enough
    if (on && mask.how === "face") masked(him.worn === "hood" ? "off" : "side");
    fang.turn(on);
    sound.fang(on);
    tell("fang", on);
    return true;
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
  // before he does something with his hands he walks up to it
  const errand = new Errand(mover, walker);
  const stamping = new Stamping({ mover, walker });
  const prayer = new Prayer({
    mover,
    walker,
    props,
    ring(k) {
      props.ring(k ? 0.6 : 1);
      sound.bell(0, k * 3);
      if (k) return;
      wishes.hear("bell");
      tell("bell");
      soon("calm", 4.4, 0.5);
    },
    done: () => walker.pose("bow"),
  });
  const toys = things(world, light, ground, meta.places.shop);
  const rack = new Rack(world, light, meta.places.shop, o.blades);
  const shelf = new Shelf(world, light, meta.places.shop, o.pots);
  spots.push(...toys);
  // what comes home from the festival: its place is made with the first of it
  const home = { fish: null, board: null, coming: null, gone: false };
  const bring = async ({ goldfish = [], prizes = [] }) => {
    if (!goldfish.length && !prizes.length) return;
    home.coming ??= import("./treasures.mjs").then((m) => {
      if (home.gone) return;
      home.fish = new m.HomeFish(world);
      home.board = new m.Board(world, light, meta.places.shop);
    });
    await home.coming;
    if (home.gone) return;
    home.fish.add(goldfish);
    for (const name of prizes) home.board.add(name);
  };
  void bring(o);
  const lift = new Lift(world, light, sound, meta.places.shop);
  const cage = lift.shop.place(0, 0, 0);
  for (const [name, [x, y, deg]] of Object.entries(WAYS)) {
    const h = ground.height(x, -y);
    const a = (deg * Math.PI) / 180;
    const on = (far, up) =>
      at(x + Math.sin(a) * far, y + Math.cos(a) * far, h + up);
    spots.push({
      id: `way-${name}`,
      at: on(0.5, 1.1),
      top: on(0.35, 1.95),
      reach: 1.35,
      goal: [x, y, heading(deg)],
    });
  }
  spots.push({
    id: "lift",
    at: cage.clone().add(new V(0, 1.1, 0)),
    top: lift.shop.place(0, 2.02, 0.8),
    reach: 1.35,
  });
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
    const idle =
      !state.seq &&
      !state.trip &&
      !errand.on &&
      !prayer.on &&
      !dock.busy &&
      !walker.airborne;
    // from the air, or from a roof, there is nothing he could use
    const up = wings.flies || !!ground.perch;
    if (state.mode === "play" && idle && !up)
      for (const s of spots) {
        if ((s.where ?? "garden") !== state.where || s.unless?.()) continue;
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
    if (state.mode === "play" && state.where === "garden" && !up)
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
    // no need to be led to where he already stands, and no wind underground
    if (state.where !== "garden") {
      if (id) tell("wind", state.where === "hall" ? "up" : "back");
      return false;
    }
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
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, moved: 0 };
  const photo = { yaw: 0, pitch: -0.05, far: 2.6, x: 0, h: 1.2, fov: 40 };
  function cutTo(sec) {
    // through black instead of through the air
    if (calm) {
      if (sec > 0.5) state.dim = 0;
      from.t = from.sec;
      return;
    }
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
      if (!calm) {
        p.x += 0.1 * Math.sin(t * 0.21) + pointer.sx * 0.34;
        p.y += 0.04 * Math.sin(t * 0.33 + 1) - pointer.sy * 0.14;
      }
      aim(p, TITLE.to, camera.aspect < 1 ? 56 : TITLE.fov);
    } else if (state.film?.on) shot(state.film.t);
    else if (state.seq) {
      const d = props.desk[state.seq.id];
      const spot = (x, y, z) => {
        const v = new V(x, y, z).applyMatrix4(d.frame);
        return at(v.x, v.y, v.z);
      };
      aim(spot(-0.02, -0.4, 0.6), spot(-0.02, 0.0, 0.01), 37);
    } else if (dock.busy && mode === "play") {
      const { p, to, fov } = dock.look();
      aim(p, to, camera.aspect < 1 ? fov * 1.35 : fov);
    } else if (state.beside) {
      const { p, to, fov } = prayer.view;
      aim(p, to, camera.aspect < 1 ? fov * 1.35 : fov);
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
      const far = wings.flies
        ? photo.far + 0.2
        : within(mid, back, photo.far + 0.2, ground.fence);
      const free =
        ground.clear(mid, mid.clone().addScaledVector(back, far)) - 0.2;
      const p = mid
        .clone()
        .addScaledVector(back, Math.max(0.6, Math.min(photo.far, free)));
      p.y = Math.max(p.y, Math.max(ground.low, ground.height(p.x, p.z)) + 0.2);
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
    if (calm) follow.shake = 0;
    if (follow.shake > 0) {
      const s = follow.shake * follow.shake * 0.02;
      camera.position.x += s * Math.sin(t * 91);
      camera.position.y += s * Math.sin(t * 73 + 1);
      follow.shake = Math.max(0, follow.shake - dt * 1.9);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    follow.open(dt);
    // at the desk and in a photo nothing fades: there he turns the view himself;
    // and on the lift the lens has no room to stay away from him
    const { close } = world.u;
    const narrow =
      !wings.flies && Math.hypot(mover.p.x - cage.x, mover.p.z - cage.z) < 1.25;
    const large = mode === "game" ? state.game?.chest : null;
    const whole =
      !large && (state.seq || mode === "photo" || mode === "game" || narrow);
    close.value = clamp(close.value + (whole ? dt : -dt) * 3, 0, 1);
    world.u.chest.value.set(mover.p.x, mover.p.y + 1.05, mover.p.z);
    if (large) world.u.chest.value.copy(large);
    world.u.big.value = large ? state.game.big : 1 + 0.9 * follow.high;
    // he steps aside when the lens is where his head is
    const head = new V(mover.p.x, mover.p.y + 1.45, mover.p.z);
    hero.visible =
      !state.game?.hides &&
      (state.game?.inside ||
        !!state.seq ||
        camera.position.distanceTo(head) > 0.5);
    // at a desk one looks with his eyes, and in some games
    him.eyes(
      state.game?.inside ||
        (!!state.seq && camera.position.distanceTo(head) < 0.75),
    );
  }

  // ---- the stamp comes down
  function stampSeq(dt) {
    const s = state.seq;
    if (!s) return;
    s.t += dt;
    const u = s.t - 0.62;
    if (u > 0) props.press(s.id, u);
    if (u > DAB && !s.dabbed) {
      s.dabbed = true;
      sound.dab();
    }
    if (u > DOWN && !s.done) {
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
    if (u > 2.12) {
      state.seq = null;
      stamping.stop();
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

  function steers(roams, mode = state.mode) {
    controls.on = mode === "play" || mode === "photo" || roams;
    controls.hold = mode === "play" || roams;
    controls.playing = mode === "game" && !roams;
    controls.posing = mode === "photo";
    controls.keys.clear();
    if (mode !== "play" && !roams) controls.release();
  }
  function setMode(mode) {
    if (state.mode === mode) return;
    const was = state.mode;
    state.mode = mode;
    // there is a game in which one goes about as one does on foot
    const roams = mode === "game" && !!state.game?.roam;
    steers(roams, mode);
    sound.quiet(mode === "book" || mode === "map" || mode === "menu");
    if (was === "photo") {
      // for a picture he may put on whatever he likes; then he has on again
      // what he came in
      const { suit, kind, sword } = state.came;
      wings.swap(kind);
      wings.wear(suit, true);
      void swords(sword);
      weapon.hold(walker.bladed ? "blade" : "hand");
      walker.pose(null);
      face.held = null;
      cutTo(0.7);
    }
    if (mode === "photo") {
      const { on: suit, kind } = wings.suit;
      state.came = { suit, kind, sword: great.kind };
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
    if (errand.on || prayer.on) return false;
    const id = state.near;
    if (!id) return false;
    // for that he needs a hand
    if (walker.bladed) weapon.blade();
    if (/^(suit|blade)-/.test(id)) {
      dock.pick(id);
      return true;
    }
    if (id === "holo") {
      if (under.hall.lab.next()) sound.dock("holo");
      return true;
    }
    if (id === "power") {
      errand.start(...dock.place, () => dock.start());
      return true;
    }
    if (id === "bell") {
      errand.start(...prayer.stand, () => prayer.start());
      return true;
    }
    if (id === "lift" || id === "lift-up") {
      ride();
      return true;
    }
    if (id.startsWith("way-")) {
      const [x, y, yaw] = spots.find((s) => s.id === id).goal;
      props.calm();
      errand.start(x, -y, yaw, () => travel(id.slice(4)));
      return true;
    }
    if (GAMES[id]) {
      void play(id);
      return true;
    }
    if (state.stamps.has(id)) {
      if (walker.out) walker.sword(false);
      open(id);
      return true;
    }
    const desk = props.desk[id];
    const { x, z, yaw, post } = stamping.stand(desk, ground);
    props.calm();
    errand.start(
      x,
      z,
      yaw,
      () => {
        state.seq = { id, t: 0, done: false };
        stamping.start(desk, () => (state.seq?.t ?? 9) - 0.62);
        controls.on = false;
        cutTo(0.62);
        tell("stamping", id);
      },
      post,
    );
    return true;
  }

  /** Brings him to a place, through black. */
  function go(id) {
    if (state.jump) return;
    if (BEYOND[id]) {
      setMode("play");
      return travel(id);
    }
    const p = PLACE[id];
    if (!p) return;
    state.jump = { p, t: 0 };
    state.dimTo = 0;
  }
  function jump(dt) {
    const j = state.jump;
    if (!j) return;
    j.t += dt;
    if (!j.done && state.dim < 0.02) {
      j.done = true;
      still();
      enter("garden");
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
  function unveil() {
    if (!state.veil || state.dim > 0.03) return;
    const fn = state.veil;
    state.veil = null;
    state.dimTo = 1;
    from.t = from.sec;
    fn();
  }

  // ---- the games
  let inkwell = null;
  const games = {};
  const built = [...(o.kits ?? [])];
  const duels = [...(o.duels ?? [])];
  const lit = [...(o.lit ?? [])];
  const tools = {
    world,
    get light() {
      return here()?.light ?? light;
    },
    /** The place beyond the garden he is in, or null. */
    get place() {
      return here();
    },
    /** What is only there underground. */
    get hall() {
      return under.hall;
    },
    get kits() {
      return under.kits;
    },
    shelve(seed) {
      under.cabinet.add(seed);
      built.push(seed);
    },
    /** The machines he has built, and those he has beaten; one more of these. */
    built,
    duels,
    /** The lanterns that burn in the lake, and those of paper that swim there. */
    lit,
    floats: o.floats ?? [],
    /** Where the garden's files are. */
    base: o.base,
    /** What one writes on them with: fetched when somebody does. */
    brush: () =>
      (inkwell ??= pens(`${o.base ?? "/garden/"}pens/`, o.font ?? "serif")),
    beat(seed) {
      if (!duels.includes(seed)) duels.push(seed);
      here()?.hang?.(seed);
    },
    enter: (where) => enter(where),
    reach: (name) => reach(name),
    /** Where he is just now: a game may begin in one place and go on in another. */
    here: () => here(),
    leave: () => leave(),
    /** Back from the lake to the foot of the big machine in the hall. */
    out: () => {
      if (state.where === "hall") return;
      enter("hall");
      const p = under.hall.place(...FOOT);
      mover.place(p.x, p.z, under.hall.heading(180));
    },
    wishes,
    title: TITLE,
    /** A finished blade goes onto its pegs. */
    hang: (seed) => rack.add(seed),
    /** A fired pot goes onto the shelf. */
    put: (pot) => shelf.add(pot),
    /** Goldfish go into the pond at home, prizes onto their board. */
    bring: (what) => void bring(what),
    pointer,
    /** The visitor asked for less motion. */
    calm,
    /** Is this key held just now? */
    down: (code) => controls.held(code),
    /** Where keys or stick push: { x, y }, right and up. */
    push: (what) => controls.push(what),
    /** What he is steered with: "keys", "pad", or "ps" for a PlayStation's. */
    by: () => controls.by,
    /** The best score so far, as the page remembers it. */
    best: (game) => o.best?.(game) ?? 0,
    ground,
    sound,
    props,
    cutting,
    /** Flashes up where a cut went through: flash(from, to). */
    gleam: { flash: (...at) => gleam.flash(...at) },
    meta,
    him,
    /** The mask he has, and what the page is to remember of it. */
    mask,
    masked: () => tell("mask", { kind: mask.kind, how: mask.how }),
    walker,
    mover,
    face,
    follow,
    camera,
    veil,
    /** His metal arm: see weapon.mjs. */
    weapon,
    /** The keys and the mouse steer now, or the letters are only letters. */
    roams: (on) => {
      steers(on);
      if (on) void controls.catch();
    },
    tell: (news) => tell("game", news),
    shake,
  };
  async function fetchGame(id) {
    const { default: Game, moves, once } = await GAMES[id]();
    if (moves)
      await him.learn(
        await read(
          `${o.base ?? "/garden/"}moves/${moves}.bin`,
          undefined,
          o.signal,
        ),
        once,
      );
    return new Game({ ...tools, id, thing: toys.find((x) => x.id === id) });
  }
  async function play(id) {
    if (state.game || state.wait || state.veil) return;
    state.wait = true;
    try {
      games[id] ??= await fetchGame(id);
      await games[id].ready?.();
    } finally {
      state.wait = false;
    }
    if (state.mode !== "play") return;
    veil(() => {
      state.game = games[id];
      still();
      if (!state.game.suits) suits(false);
      setMode("game");
      state.game.start();
    });
  }
  /**
   * Engines and a tail leave no room at a table: for most games the suit waits
   * in his collar. true: he has it on again, if he had it before.
   */
  function suits(on) {
    if (on ? !state.suit : !wings.suit.on) return;
    state.suit = !on;
    wings.wear(on, true);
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
      suits(true);
      setMode("play");
      void controls.catch();
      follow.snap(mover);
      from.t = from.sec;
    });
  }
  /** Out of a game without a cut: the lens glides back behind him. */
  function finish(sec) {
    if (!state.game) return;
    cutTo(sec);
    state.game = null;
    face.held = null;
    mover.lift = null;
    setMode("play");
    void controls.catch();
    follow.snap(mover);
  }

  // ---- the hall under the workshop, and the way down
  const under = { hall: null, loading: null, kits: null, cabinet: null };
  /** Fetches the hall, once, and hands it to the card bit by bit. */
  function dig() {
    sound.bring("dock");
    under.loading ??= (async () => {
      const [{ Hall, loadHall }, { Kits }, { Cabinet }, { Lab }] =
        await Promise.all([
          import("./hall.mjs"),
          import("./games/kits.mjs"),
          import("./games/cabinet.mjs"),
          import("./lab.mjs"),
        ]);
      const data = await loadHall({
        base: o.base ?? "/garden/",
        signal: off.signal,
        half: weak,
        aniso,
        get: o.get,
      });
      for (const t of Object.values(data.pictures)) {
        R.initTexture(t);
        if (!o.manual) await new Promise((done) => setTimeout(done, 50));
        off.signal.throwIfAborted();
      }
      const hall = new Hall(R, world, data, shine(R, data.numbers.env), light, {
        font: o.font ?? "serif",
        words: o.words ?? (() => ({ say: [], code: [] })),
      });
      hall.screens.program(o.wishes ?? []);
      hall.machines.by = controls.by;
      hall.vault.range.sound = sound;
      hall.floor.material.uniforms.refl.value = film.mirror.texture;
      lift.reach(hall);
      const up = lift.hall;
      spots.push({
        id: "lift-up",
        where: "hall",
        at: up.place(0, 1.1, 0),
        top: up.place(0, 2.02, 0.8),
        reach: 1.35,
      });
      spots.push(...hall.spots());
      under.kits = new Kits(o.base);
      under.cabinet = new Cabinet(hall, under.kits, o.kits);
      hall.lab = new Lab(hall, under.kits, {
        font: o.font ?? "serif",
        pause: o.manual ? null : () => new Promise((on) => setTimeout(on, 8)),
        sparks: () => weapon.blast?.sparks,
        tell: (what) => sound.dock(what, hall.lab.near),
      });
      spots.push(...hall.lab.spots());
      // its shaders are made ready while he still walks about upstairs
      hall.show(true);
      if (!o.manual) await R.compileAsync(hall.group, camera, world.scene);
      hall.show(state.where === "hall");
      under.hall = hall;
      spots.push(...dock.spots());
      void suited().catch(() => {});
    })();
    under.loading.catch(() => {
      if (!off.signal.aborted) under.loading = null; // then once more next time
    });
    return under.loading;
  }
  // ---- places beyond the fence
  const beyond = {};
  /** Where he is, unless that's the garden. */
  const here = () =>
    state.where === "garden"
      ? null
      : state.where === "hall"
        ? under.hall
        : beyond[state.where].site;
  /** Fetches a place beyond the fence, once, and hands it to the card bit by bit. */
  function reach(name) {
    const b = (beyond[name] ??= {});
    b.loading ??= (async () => {
      // one of them at a time: each fills a good part of a small card
      for (const other of Object.keys(beyond))
        if (other !== name && other !== state.where) forget(other);
      sound.bring(name);
      const { default: Place, more } = await BEYOND[name]();
      const from = {
        base: o.base ?? "/garden/",
        signal: off.signal,
        get: o.get,
      };
      const [data, extra] = await Promise.all([
        loadSite({ ...from, name, half: weak, aniso }),
        more?.(from),
      ]);
      for (const t of Object.values(data.pictures)) {
        R.initTexture(t);
        if (!o.manual) await new Promise((done) => setTimeout(done, 50));
        off.signal.throwIfAborted();
      }
      const site = new Place(
        R,
        world,
        data,
        shine(R, data.numbers.env),
        light,
        tools,
        extra,
      );
      site.reflect?.(film.mirror.texture);
      b.spots = site.spots();
      spots.push(...b.spots);
      // its shaders are made ready while he still walks about in the garden
      site.show(true);
      if (!o.manual) await R.compileAsync(site.group, camera, world.scene);
      site.show(false);
      b.site = site;
    })();
    b.loading.catch(() => {
      if (!off.signal.aborted) b.loading = null; // then once more next time
    });
    return b.loading;
  }
  function forget(name) {
    const { site, spots: own } = beyond[name];
    if (!site) return;
    for (const s of own) spots.splice(spots.indexOf(s), 1);
    for (const id of Object.keys(games))
      if (games[id].at === name) {
        games[id].dispose();
        delete games[id];
      }
    site.dispose();
    delete beyond[name];
  }
  /** To a place beyond the fence, or back into the garden: through black. */
  function travel(to) {
    if (state.trip || state.game || state.veil) return;
    const trip = { to, from: state.where, ready: to === "garden", t: 0 };
    state.trip = trip;
    state.dimTo = 0;
    tell("travel", { to, wait: false });
    if (!trip.ready)
      reach(to).then(
        () => (trip.ready = true),
        () => (trip.failed = true),
      );
  }
  function pass(dt) {
    const { trip } = state;
    if (!trip) return;
    trip.t += dt;
    if (trip.t > 1.2 && !trip.ready && !trip.told) {
      trip.told = true;
      tell("travel", { to: trip.to, wait: true });
    }
    if (state.dim > 0.02 || (!trip.ready && !trip.failed)) return;
    state.trip = null;
    state.dimTo = 1;
    if (!trip.failed) {
      still();
      const back = here()?.back;
      enter(trip.to);
      const [x, y, deg] = here()?.arrive ?? back;
      mover.place(x, -y, heading(deg));
      follow.snap(mover);
      from.t = from.sec;
    }
    tell("travel", null);
    tell("arrived", trip.failed ? null : trip.to);
  }
  /** From one place into another. Nobody sees it: it is dark then. */
  function enter(where) {
    if (where === state.where) return;
    // from one place beyond to the next the way leads through the garden
    if (where !== "garden" && state.where !== "garden") enter("garden");
    const was = here();
    state.where = where;
    const place = here();
    lift.now = where === "hall" ? "hall" : "shop";
    if (place) {
      state.away = world.scene.children.filter(
        (c) => c.visible && c !== hero && c !== place.group && !c.isLight,
      );
      for (const c of state.away) c.visible = false;
      props.calm();
    } else for (const c of state.away) c.visible = true;
    was?.show(false);
    place?.show(true);
    ground.enter(place ? place.ground : yard);
    film.place = place;
    const m = place ? place.mirror : mirrors[world.u.eve.value > 0.93 ? 1 : 0];
    world.scene.environment = m.env.texture;
    world.u.envm.value = m.soft.texture;
    him.lamp.color(place ? place.beam.color : SUN_COLOR);
    him.lamp.strength = place?.beam.strength;
    him.lamp.dir.copy(place?.sun ?? SUN);
    light.first = true;
    if (place) {
      const { glows } = place.light;
      if (!glows.includes(weapon.glow)) glows.push(weapon.glow);
      place.light.first = true;
      light.gain.value = place.beam.gain;
      wishes.hush();
    } else light.more(light.extra, light.less);
    look2();
    sound.place(where);
    tell("where", where);
    walker.first = true;
    him.life.reset();
  }
  // the film look of each place: how much it glows, how dark its corners are,
  // and how long the film is exposed
  function look2() {
    const k = world.u.eve.value;
    const f = film.m.out.uniforms;
    const own = here()?.film;
    f.glow.value = own?.glow ?? 0.064 + 0.056 * k;
    f.vig.value = own?.vig ?? 0.66 - 0.08 * k;
    state.bright = own?.bright ?? 1;
  }
  /** Puts him into the cage, facing its gate. */
  function aboard(stop) {
    const p = stop.place(0, 0, 0);
    mover.place(p.x, p.z, stop.yaw);
    mover.lift = p.y;
    mover.p.y = p.y;
    follow.snap(mover);
  }
  const journey = {
    soft: 3,
    start: () =>
      lift.go({
        place: aboard,
        level: (up) => (mover.lift = up || state.game ? lift.height(up) : null),
        enter,
        ready: () => !!under.hall,
        // unless he skips the ride: then it's going dark for that
        dark: (on) => {
          if (!state.veil) state.dimTo = on ? 0 : 1;
        },
        isDark: () => state.dim < 0.03,
        wake: (on) => {
          if (!on) under.hall.dark();
          else if (lift.ride) under.hall.wake((i) => sound.lamps(i));
          else under.hall.bright();
        },
        shake,
        done: finish,
      }),
    stop: () => {
      lift.skip();
      mover.lift = null;
      state.dimTo = 1;
    },
    update: (dt) => lift.update(dt),
    look: () =>
      lift.look(mover.lift === null ? 0 : mover.lift - lift.height(0)),
    key(name) {
      if ([" ", "e", "enter", "back"].includes(name)) leave();
      return true;
    },
    dispose() {},
  };
  function ride() {
    if (state.game || state.wait || state.veil) return;
    void dig();
    if (walker.out) walker.sword(false);
    veil(() => {
      state.game = journey;
      setMode("game");
      journey.start();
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
      const { Afar } = await import("./afar.mjs");
      off.signal.throwIfAborted();
      late.afar = new Afar(world, sound, late.px);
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
    world.lamps(k);
    light.turn(k);
    const place = here();
    if (place) light.gain.value = place.beam.gain;
    late.lamps?.show(late.t);
    for (const p of late.posts ?? []) p.on = late.t > 0.5;
    // what the metal mirrors changes over when the morning is almost gone
    const m = mirrors[k > 0.93 ? 1 : 0];
    if (!place) {
      world.scene.environment = m.env.texture;
      world.u.envm.value = m.soft.texture;
    }
    world.u.envK.value = k > 0.93 ? 1 : 1 - 0.93 * k;
    look2();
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
      still();
      suits(false);
      enter("garden");
      walker.pose(null);
      if (walker.out) walker.sword(false);
      if (walker.bladed) weapon.blade();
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
    const u = calm ? 1 : t / s.sec;
    // it sets off slowly and never quite stops
    const k = u < 1 ? u * u * (3 - 2 * u) : 1;
    const mid = (a, b, n) => a + (b - a) * n;
    const p = (pair) => at(...pair[0].map((v, j) => mid(v, pair[1][j], k)));
    const lens = p(s.lens);
    if (!calm) {
      lens.x += 0.05 * Math.sin(state.t * 0.23);
      lens.y += 0.03 * Math.sin(state.t * 0.31 + 1);
    }
    aim(
      lens,
      p(s.look),
      mid(s.fov[0], s.fov[1], k) * (camera.aspect < 1 ? 1.25 : 1),
    );
  }

  // ---- keys
  /** Another one of the big swords. */
  const swords = (kind) =>
    great
      .take(kind)
      .then((on) => on && tell("sword", kind))
      .catch(() => {});
  /** Off with the suit, wherever he is. On again it goes only at the dock. */
  function suits() {
    if (wings.suit.on) wings.wear(false);
    else if (dock.stands) errand.start(...dock.place, () => dock.start());
    else tell("fly", "bare");
    return true;
  }
  function press(name) {
    const { mode } = state;
    if (mode === "title") {
      if (name === "back" || name === "menu") return false;
      tell("begin");
      return true;
    }
    if (state.seq) return true;
    if (mode === "play" && dock.busy) {
      // whoever has seen it often enough
      if (name !== "back" && name !== "menu") dock.skip();
      return true;
    }
    if (mode === "film") {
      if (state.film?.words === CUES.words.length - 1) tell("key", name);
      else skip();
      return true;
    }
    if (mode === "play") {
      // with the rope in his hands he lets go of it first
      const hands = [
        "jump",
        "sword",
        "cut",
        "dodge",
        "cloak",
        "arm",
        "blade",
        "skill1",
        "skill2",
        "skill3",
        "skill4",
      ].includes(name);
      if (prayer.on && hands) return (prayer.leave(), true);
      if (errand.on && hands) return ((errand.on = false), true);
      if (name === "use") return act();
      if (name === "jump")
        return dock.jump() || wings.jump() || walker.jump() || true;
      if (name === "suit") return suits();
      if (name === "sword") return (walker.sword(), true);
      if (name === "cut") return (strike(), true);
      if (name === "dodge") return (dodge(), true);
      if (name === "arm") return (aimed(), true);
      if (name === "blade") return (weapon.blade(), true);
      if (name.startsWith("skill"))
        return (skilled(SKILLS[name.slice(5) - 1]), true);
      if (name === "wind") return wind();
      if (name === "cloak") return (wear(), true);
      if (name === "mask") return masked();
      if (name === "fang") return fanged();
      if (name === "back" || name === "menu")
        return (tell("key", "menu"), true);
      if (name === "map" || name === "book" || name === "photo")
        return (tell("key", name), true);
      return false;
    }
    if (mode === "game") {
      if (name === "back" || name === "menu") {
        // some games have a step back of their own
        if (!state.game?.back?.()) leave();
        return true;
      }
      return state.game?.key(name) ?? false;
    }
    if (name === "cloak") return mode === "photo" && (wear(), true);
    if (name === "mask") return mode === "photo" && masked();
    if (name === "fang") return mode === "photo" && fanged();
    if (name === "suit") return mode === "photo" && wings.wear();
    if (/^(arm|blade|skill.)$/.test(name)) return false;
    tell("key", name);
    return name !== "enter" && name !== "cut";
  }
  // out of the way, where he is steered to
  function dodge() {
    if (wings.flies) {
      const { x } = controls.push({ arrows: false });
      if (wings.dodge(x || 1)) sound.dodge();
      return;
    }
    if (!walker.dodge()) return;
    mover.aim = null;
    sound.dodge();
  }
  // a shot out of his palm, or, while the key stays down, out of the cannon
  function aimed() {
    if (state.trip || state.veil) return;
    weapon.press();
  }
  // one of the skills of his sword, where he looks or is steered to
  function skilled(name) {
    if (state.trip || state.veil || state.jump) return false;
    if (!skills.use(name, controls.push({ arrows: false }))) return false;
    face.show("angry", 1.1);
    return true;
  }
  // a cut goes to what is in reach, bamboo or straw, with a step
  function strike() {
    const q = state.where === "garden" ? targets.aim(mover.p, mover.yaw) : null;
    const after = walker.cutting ? walker.act : null;
    walker.cut();
    face.show("angry", 0.8);
    mover.aim = q ? { x: q.at.x, z: q.at.z, after } : null;
  }

  // in a game the letters are only letters
  const letter = (key) => state.mode === "game" && !!state.game?.key(key);
  const controls = new Controls(
    canvas,
    press,
    letter,
    (by) => {
      if (under.hall) under.hall.machines.by = by;
      tell("by", by);
    },
    (name) => {
      if (state.mode === "game" && state.game?.loose?.(name)) return;
      if (name === "arm") weapon.loose();
      else walker.loose();
    },
  );
  const off = new AbortController();
  // a finger has no way there: where it comes down is where it is
  for (const what of ["pointermove", "pointerdown"])
    addEventListener(
      what,
      (e) => {
        pointer.x = (e.clientX / innerWidth) * 2 - 1;
        pointer.y = (e.clientY / innerHeight) * 2 - 1;
        pointer.moved++;
      },
      { signal: off.signal },
    );
  // a gamepad's button doesn't count: then sound waits for a key or a click
  for (const what of ["keydown", "pointerdown"])
    addEventListener(
      what,
      () => {
        if (sound.ready && sound.c.state === "suspended") sound.start();
      },
      { signal: off.signal },
    );
  document.addEventListener(
    "visibilitychange",
    () => sound.away(document.hidden),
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
    late.px.set(1 / (W * pr), 1 / (H * pr));
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  const watch = new ResizeObserver(() => (state.resize = true));
  watch.observe(canvas);
  size();

  // ---- one step
  // the edge of his sword, and that of his arm
  const blade = [new V(), new V()];
  const ridge = [new V(), new V()];
  const slash = new Slash(world.scene);
  const streak = new Slash(world.scene, {
    tone: HOT,
    cool: [8, 0.45],
    keep: 0.3,
  });
  const gleam = new Gleam(world.scene);
  const ahead = new V();
  let anchor = null;
  let slots = null;
  function step(real, ask) {
    const { mode, game } = state;
    // a game may slow him and all that moves; the visitor's time runs on
    const dt = real * (game?.time?.() ?? skills.time());
    state.t += dt;
    const { t } = state;
    const go = ask ?? controls.read(real);
    const led = !!state.seq || errand.on || prayer.on || dock.busy;
    if (mode === "game" && !state.veil) game?.drive?.(go, real);
    const free =
      mode === "play" && !led && !state.veil && !state.jump && !state.trip;
    const wants = Math.hypot(go.x, go.y) > 0.4;
    const gone = mode === "photo" || !!state.jump;
    if (errand.on) {
      errand.leave(wants);
      if (mode !== "play" || gone) errand.on = false;
      errand.update(dt);
    }
    if (prayer.seen) {
      if (wants && prayer.on) prayer.leave();
      if (gone) prayer.end();
      prayer.update(dt);
    }
    // the lens goes to his side for that, and back behind him
    const beside = prayer.seen && mode === "play";
    if (beside !== !!state.beside) {
      state.beside = beside;
      if (!beside) follow.snap(mover);
      if (mode === "play") cutTo(beside ? 0.7 : 0.9);
    }
    // what carries him goes first
    game?.ferry?.(dt);
    const seen = lookFor();
    // a game may say what he looks at, or even how he holds his head
    const head = game?.head ?? (game?.gaze ? toward(game.gaze) : seen);
    mover.update(
      t,
      dt,
      free
        ? go
        : errand.on
          ? errand.go(follow.yaw)
          : (game?.go?.() ?? { x: 0, y: 0, pace: "run" }),
      follow.yaw,
      head,
    );
    mover.pose(hero);
    skills.pose(hero);
    moods(dt);
    him.show(
      dt,
      head,
      mode === "photo" || game?.meets ? camera.position : null,
    );
    mask.update(dt);
    if (fang.update(dt) === "shut") sound.fang("shut");
    fang.still(face);
    if (fang.on && mask.how === "face" && mask.kind) fanged(false);
    dock.update(dt);
    hatch.update(dt);
    wings.update(dt);
    great.update(dt, wings.suit.on && wings.suit.k > 0.3);
    controls.flying = wings.flies;
    turn(dt);
    const place = here();
    (place?.light ?? light).update(dt, mover.p);
    place?.toLamp?.(mover.p, him.lamp.dir);
    him.lamp.cast = game?.cast ?? null;
    him.follow();
    const { sword, arm: forearm } = walker.edges;
    if (sword) walker.blade(...blade);
    if (forearm) weapon.edge(...ridge);
    const skill = skills.now;
    if (great.k > 0.5 !== !!state.great) {
      state.great = great.k > 0.5;
      if (state.great) slash.paint(DEEP, [7, 0.55]);
      else slash.paint(RED, [3.6, 0.1]);
    }
    slash.update(dt, sword && !skill, ...blade);
    streak.update(dt, forearm, ...ridge);
    if (state.where === "garden") {
      // in the storm he cuts from everywhere: see there
      const edges = [
        sword && skill !== "storm" ? blade : null,
        forearm ? ridge : null,
      ];
      cutting.update(dt, edges, walker.quiet, mover.p);
      targets.update(t, dt, edges, mover.p);
    }
    armours.update(dt, mover.p);
    skills.update(dt, real);
    weapon.update(dt);
    gleam.update(dt);
    game?.update(dt, real);
    if (place) {
      world.u.time.value = t;
      place.update(t, dt, mover.p, mode === "play" && !state.veil);
    } else {
      world.update(t);
      props.update(t, dt);
      home.fish?.update(dt);
      late.afar?.update(dt, late.t > 0.85 && mode !== "film");
      for (const x of toys) x.update?.(dt);
      wishes.update(t, dt);
      // near the workshop the hall is fetched, so that the lift need not wait
      if (
        !under.loading &&
        mode === "play" &&
        Math.hypot(mover.p.x - cage.x, mover.p.z - cage.z) < 7
      )
        void dig();
      // and the places beyond, when he comes near the way there
      if (mode === "play")
        for (const [name, [x, y]] of Object.entries(WAYS))
          if (
            !beyond[name]?.loading &&
            Math.hypot(mover.p.x - x, mover.p.z + y) < (SOON[name] ?? 9)
          )
            void reach(name);
    }
    stampSeq(dt);
    jump(dt);
    pass(dt);
    reel(dt);
    unveil();
    look(real, go);

    // now and then the wind comes by itself
    if (mode === "play" && !state.seq && !wings.flies) {
      state.still = mover.speed < 0.1 && !state.near ? state.still + dt : 0;
      if (state.windIn !== undefined && (state.windIn -= dt) < 0) {
        state.windIn = undefined;
        wind();
      } else if (state.still > 16) wind();
    }

    const quiet = mode === "book" || mode === "map" || mode === "menu";
    const k = 1 - Math.exp(-real * 7);
    const swift = state.veil
      ? 17
      : state.jump || state.trip || state.dim < 0.3
        ? 9
        : 7;
    state.dim +=
      (state.dimTo * (quiet ? 0.27 : 1) - state.dim) *
      (1 - Math.exp(-real * swift));
    if ((state.jump || state.veil || state.trip) && state.dim < 0.03)
      state.dim = 0;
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
    film.m.out.uniforms.dim.value = state.dim * (state.bright ?? 1);
    film.m.out.uniforms.warm.value = state.warm;
    film.m.out.uniforms.hush.value = skills.hush;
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
        const x = clamp((ahead.x * 0.5 + 0.5) * W, 90, Math.max(90, W - 280));
        const y = clamp((-ahead.y * 0.5 + 0.5) * H, 70, H - 90);
        anchor.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }
    }
    const px = 0.2 - mover.p.x;
    const pz = 0.6 - mover.p.z;
    const yaw = follow.yaw;
    const { x, y, z } = mover.p;
    // what hums and spits down there is only to be heard down there
    const lab = state.where === "hall" ? under.hall : null;
    sound.lab(lab ? lab.vault.burns : 0, lab?.lab ? lab.lab.welds : 0);
    sound.update({
      water: Math.max(0, Math.hypot(px / 1.5, y, pz) - 3.2),
      bamboo: Math.hypot(x + 11, y, -z + 10.5),
      inside: y < 2.5 && indoors(x, -z),
      side:
        (-px * Math.cos(yaw) + pz * Math.sin(yaw)) /
        Math.max(1, Math.hypot(px, pz)),
      speed: mover.speed,
    });
  }
  // under the workshop's roof: its own axes, half as wide and half as deep
  const { at: smithy, turn: aside, W: wide, D: deep } = meta.places.shop;
  const indoors = (x, y) => {
    const [a, b] = [x - smithy[0], y - smithy[1]];
    const [c, s] = [Math.cos(aside), Math.sin(aside)];
    return Math.abs(a * c + b * s) < wide && Math.abs(b * c - a * s) < deep;
  };
  const wet = () =>
    here()?.mirrors ??
    (state.where === "garden" &&
      Math.hypot((mover.p.x - 0.2) / 5.6, (mover.p.z - 0.6) / 3.7) < 1.55);
  function draw() {
    if (state.resize) {
      state.resize = false;
      size();
    }
    R.info.reset();
    if (state.where !== "garden" || world.u.eve.value < 0.99) him.cast(R);
    film.draw(camera, wet() && hero.visible ? hero : null);
  }

  /**
   * Makes the shaders of all that is there but not to be seen yet: his arm in
   * its other shapes, and what comes out of it. Otherwise the picture would
   * stand still for a moment at the first shot.
   */
  async function warm() {
    await R.compileAsync(world.scene, camera);
    o.signal?.throwIfAborted();
    // one picture with his arm in every shape, for what their shadows need
    const { arm_cannon, arm_blade, arm_palm } = him.part;
    const shapes = [arm_cannon, arm_blade, arm_palm].filter((m) => !m.visible);
    for (const m of shapes) m.visible = true;
    draw();
    for (const m of shapes) m.visible = false;
  }

  if (o.evening) await evening(true, 0);
  o.signal?.throwIfAborted();
  if (o.resume) mover.place(o.resume.x, -o.resume.y, heading(o.resume.deg));
  else mover.place(START.at[0], -START.at[1], heading(START.face));
  follow.snap(mover);
  // some seconds of standing, so that the coat hangs
  for (let i = 0; i < 40; i++)
    step(1 / 60, { x: 0, y: 0, pace: "run", turn: [0, 0], zoom: 1 });
  if (!o.manual) await warm();
  draw();
  // what his arm can do is made ready while the title is on the screen, and the
  // suit as well if he comes in one. Otherwise that waits for the hall
  if (!o.manual)
    void armed
      .then(() => (o.suit ? suited() : armours.ahead(pause)))
      .catch(() => {});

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
    /** The ways to what lies beyond the fence. */
    ways: Object.entries(WAYS).map(([id, [x, y]]) => ({ id, stand: [x, y] })),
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
    where: () => {
      // from underground he comes back to the lift
      const deg =
        (((((Math.PI - mover.yaw) * 180) / Math.PI) % 360) + 360) % 360;
      // and from beyond the fence to the gate he went through
      const back = here()?.back;
      if (back) return { x: back[0], y: back[1], deg: back[2] };
      const p = state.where === "hall" ? lift.shop.place(0, 0, 1.3) : mover.p;
      return { x: p.x, y: -p.z, deg };
    },
    pose(name) {
      // in the air he has poses of his own
      if (wings.flies) return;
      if (weapon.still) weapon.hold();
      walker.pose(name);
    },
    /** What his metal arm is in a photo; without a word: what it is now. */
    arm(shape) {
      if (shape) weapon.hold(shape);
      return weapon.still ? "cannon" : walker.bladed ? "blade" : "hand";
    },
    faces: FACES,
    /** A new program for the garden, [[when, then], ...]; and to see it happen. */
    wishes: (lines) => games.code?.write(lines),
    run: () => games.code?.run(),
    /** What stands on the paper lantern in his hands; done: it may swim. */
    write(text, done) {
      state.game?.write?.(text);
      if (done) state.game?.set?.();
    },
    /** An emotion for a photo; null: as he feels. */
    face: (name) => (face.held = name),
    wear,
    mask: masked,
    fang: fanged,
    suit: (on) => wings.wear(on),
    wings: (kind) => wings.swap(kind),
    /** The big sword that goes with the suits. */
    sword: (kind) => void swords(kind),
    skill: skilled,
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
      mask,
      fang,
      wings,
      great,
      dock,
      hatch,
      suited,
      world,
      film,
      light,
      ground,
      cutting,
      targets,
      weapon,
      skills,
      armours,
      warm,
      armed,
      props,
      camera,
      ways,
      controls,
      R,
      photo,
      lift,
      under,
      dig,
      enter,
      beyond,
      reach,
      spots,
      travel,
      play,
      wishes,
      bring,
      home,
    },
    stop() {
      R.setAnimationLoop(null);
      off.abort();
      watch.disconnect();
      controls.dispose();
      sound.dispose();
      for (const g of Object.values(games)) g.dispose();
      lift.dispose();
      under.cabinet?.dispose();
      under.kits?.dispose();
      under.hall?.dispose();
      for (const b of Object.values(beyond)) b.site?.dispose();
      cutting.dispose();
      targets.dispose();
      armours.dispose();
      weapon.dispose();
      skills.dispose();
      mask.dispose();
      fang.dispose();
      wings.dispose();
      great.dispose();
      hatch.dispose();
      rack.dispose();
      shelf.dispose();
      home.gone = true;
      home.fish?.dispose();
      home.board?.dispose();
      wishes.dispose();
      props.dispose();
      late.lamps?.dispose();
      late.afar?.dispose();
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

// two brushes: one for Latin letters, one for Bangla
async function pens(from, rest) {
  const list = [
    ["Lantern", "brush"],
    ["Lantern Bangla", "bangla"],
  ].map(async ([family, file]) => {
    const f = new FontFace(family, `url(${from}${file}.woff2)`);
    document.fonts.add(await f.load());
    return `"${family}"`;
  });
  const got = await Promise.allSettled(list);
  return [
    ...got.filter((g) => g.status === "fulfilled").map((g) => g.value),
    rest,
  ].join(", ");
}
