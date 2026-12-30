"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import type {
  ArmShape,
  FlightSuit,
  Game,
  GameNews,
  GameState,
  Mode,
  News,
  Place,
  Pose,
  Way,
  Where,
} from "./engine/game.mjs";
import css from "./garden.module.css";
import { leaveSpot, recall, remember, takeSpot, useMemory } from "./memory";
import { Book } from "./screens/book";
import { Film } from "./screens/film";
import { Arcade } from "./screens/games/arcade";
import { Boat } from "./screens/games/boat";
import { Code } from "./screens/games/code";
import { Drum } from "./screens/games/drum";
import { Duel } from "./screens/games/duel";
import { Titan } from "./screens/games/titan";
import { Works } from "./screens/games/works";
import { Fish } from "./screens/games/fish";
import { Forge } from "./screens/games/forge";
import { Kit } from "./screens/games/kit";
import { Goldfish } from "./screens/games/goldfish";
import { Koto } from "./screens/games/koto";
import { Masks } from "./screens/games/masks";
import { Pot } from "./screens/games/pot";
import { Ramen } from "./screens/games/ramen";
import { Row } from "./screens/games/row";
import { Shoot } from "./screens/games/shoot";
import {
  ArmLines,
  DockLines,
  FlyLines,
  Hints,
  Line,
  StoneLines,
} from "./screens/hud";
import { PlanOfGarden } from "./screens/map";
import { Menu } from "./screens/menu";
import { choose, isWay, roam } from "./roam";
import { Close, Ring } from "./screens/parts";
import { Photo } from "./screens/photo";
import type { Ending, GardenPage, PlaceId, RoadStone } from "./types";
import { FIRST, known, type Wish, words as inWords } from "./wishes";

const SMALL = "(pointer: coarse) and (max-width: 900px)";
/** What he can use that isn't a place. */
const THINGS: Record<string, string> = {
  bell: "Ring the bell",
  ring: "Cut the bamboo",
  pond: "Fish in the pond",
  forge: "Forge a blade",
  pot: "Shape a pot",
  koto: "Play the koto",
  lift: "Take the lift down",
  "lift-up": "Take the lift up",
  kit: "Build a model kit",
  code: "Write a program for the garden",
  "run-game": "Play Night Run",
  "pond-game": "Play Pond",
  duel: "Fight a machine",
  titan: "Climb in",
  boat: "Take the boat",
  masks: "Try on a mask",
  drum: "Up to the big drum",
  goldfish: "Catch a goldfish",
  shoot: "Shoot for a prize",
  ramen: "Sit down for noodles",
  power: "Power up",
  holo: "Show the next one",
  "suit-oni": "Take the Kuro-Oni suit",
  "suit-knife": "Take the knife wings",
  "suit-jet": "Take the jet",
  "suit-halo": "Take the halo of blades",
  "blade-sabre": "Take the long sabre",
  "blade-frame": "Take the frame blade",
  "blade-spine": "Take the spine blade",
  "blade-cleaver": "Take the cleaver",
  works: "Light the fireworks",
  "way-dojo": "Up to the dojo",
  "way-lake": "Down to the lake",
  "way-street": "Out to the festival",
  "way-garden": "Back to the garden",
};
/** The places beyond the fence. */
const BEYOND: Record<string, string> = {
  dojo: "The dojo on the hill",
  lake: "The lake",
  street: "The festival street",
};
/** How many model kits the cabinet has room for. */
const CABINET = 12;
/** How many blades hang on the workshop's wall. */
const PEGS = 3;
/** How many pots the shelf by the wheel has room for. */
const SHELF = 6;
/** How many goldfish the pond takes in. */
const POND = 14;

function onSmallChange(notify: () => void) {
  const query = matchMedia(SMALL);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

/**
 * Sakif's garden, to walk through. The engine draws it and says what happens;
 * everything in letters is here: the opening, what's near, the stamp book,
 * the map, the menu and photo mode. Phones get a picture and the way to the
 * site.
 */
export function Garden({
  pages,
  stones,
  ending,
}: {
  pages: GardenPage[];
  stones: RoadStone[];
  ending: Ending;
}) {
  const host = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const game = useRef<Game | null>(null);
  const root = useRef<HTMLElement>(null);
  const small = useSyncExternalStore(
    onSmallChange,
    () => matchMedia(SMALL).matches,
    () => false,
  );
  const [anyway, setAnyway] = useState(false);
  const live = !small || anyway;

  const [phase, setPhase] = useState<"loading" | "ready" | "failed">("loading");
  const [share, setShare] = useState(0);
  const [mode, setMode] = useState<Mode>("title");
  const [lists, setLists] = useState<{
    poses: Pose[];
    faces: Pose[];
    places: Place[];
    ways: Way[];
  }>({ poses: [], faces: [], places: [], ways: [] });
  const [near, setNear] = useState<string | null>(null);
  const [stone, setStone] = useState<number | null>(null);
  const [page, setPage] = useState<PlaceId>("garden");
  const [fresh, setFresh] = useState(false);
  const [playing, setPlaying] = useState<GameState | null>(null);
  const [before, setBefore] = useState<number | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [hints, setHints] = useState(false);
  const [range, setRange] = useState(false);
  const [him, setHim] = useState({ x: 0, y: 0, deg: 0 });
  const [pose, setPose] = useState<string | null>(null);
  const [face, setFace] = useState("serious");
  const [shape, setShape] = useState<ArmShape>("hand");
  const [blur, setBlur] = useState(13);
  const [flash, setFlash] = useState(0);
  const [by, setBy] = useState<"keys" | "pad" | "ps">("keys");
  const [film, setFilm] = useState(-1);
  const [where, setWhere] = useState<Where>("garden");
  const [travel, setTravel] = useState<string | null>(null);
  const [built, setBuilt] = useState(false);
  const [flies, setFlies] = useState(false);
  const [dock, setDock] = useState<"power" | "ready" | "launch" | null>(null);
  /** How often he has heard that he needs a suit to fly. */
  const bare = useRef(0);
  const {
    stamps,
    fish,
    sound,
    ended,
    evening,
    wear,
    mask,
    fang,
    suit,
    wings,
    sword,
    arm,
    wishes,
    blades,
    pots,
  } = useMemory();

  const show = (next: Mode) => {
    if (next === "map" && game.current) setHim(game.current.where());
    if (next === "photo") {
      setPose(null);
      setFace("serious");
      setShape(game.current?.arm() ?? "hand");
    }
    if (next === "play") setFresh(false);
    const g = game.current;
    g?.sound.page();
    // A full book, closed for the first time: evening falls.
    if (
      g &&
      next === "play" &&
      mode === "book" &&
      !recall().ended &&
      recall().stamps.length === pages.length
    ) {
      if (g.finale()) return;
      g.prepare().then(
        () => g.finale(),
        () => undefined,
      );
    }
    g?.mode(next);
  };
  // one of his flight suits, or none
  const dress = (next: FlightSuit | "off") => {
    const g = game.current;
    if (next === "off") return void g?.suit(false);
    g?.wings(next);
    g?.suit(true);
  };
  const begin = () => {
    const g = game.current;
    if (!g || phase !== "ready") return;
    g.begin();
    if (!recall().sound) g.sound.mute(true, 0);
    if (recall().stamps.length === 0) setHints(true);
    ahead();
  };
  // The evening is only fetched when the book is nearly full.
  const ahead = () => {
    if (recall().stamps.length >= pages.length - 2)
      game.current?.prepare().catch(() => undefined);
  };
  const leave = (href: string) => {
    if (game.current) leaveSpot(game.current.where());
    window.location.href = href;
  };
  const take = async () => {
    const picture = await game.current?.photo();
    if (!picture) return;
    setFlash((n) => n + 1);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(picture);
    link.download = "sakif-garden.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  };

  // the machines have their own colours
  const below = where === "hall" || playing?.id === "titan";
  const name = (id: string) =>
    pages.find((p) => p.id === id)?.place ?? THINGS[id] ?? BEYOND[id] ?? "";

  // A key that means something to the panel that's open.
  const onKey = (key: string) => {
    if (mode === "play") {
      if (key === "menu" || key === "map" || key === "photo") show(key);
      if (key === "book" && recall().stamps.length > 0) show("book");
      return;
    }
    const box = root.current;
    if (box && isWay(key)) return roam(box, key);
    if (box && key === "enter" && by !== "keys" && choose(box)) return;
    if (mode === "film") {
      if (key !== "enter") game.current?.skip();
      else root.current?.querySelector<HTMLElement>("[data-enter]")?.click();
      return;
    }
    if (key === "enter") {
      root.current?.querySelector<HTMLElement>("[data-enter]")?.click();
      return;
    }
    if (key === "back" || key === "menu" || key === mode || key === "use")
      show("play");
  };

  /** Something to remember came out of a game: only the best of it stays. */
  const score = (news: GameNews) => {
    if (news.id === "row" && news.time !== undefined) {
      const { row } = recall();
      setBefore(row);
      if (row === null || news.time < row) remember({ row: news.time });
    }
    if (news.id === "fish" && news.kind && news.cm) {
      const all = recall().fish;
      const cm = all[news.kind] ?? null;
      setBefore(cm);
      if (cm === null || news.cm > cm)
        remember({ fish: { ...all, [news.kind]: news.cm } });
    }
    if (news.id === "arcade" && news.game && news.score !== undefined) {
      const { arcade } = recall();
      if (news.score > (arcade[news.game] ?? 0))
        remember({ arcade: { ...arcade, [news.game]: news.score } });
    }
    if (news.id === "drum" && news.share !== undefined) {
      const { arcade } = recall();
      if (news.share > (arcade.drum ?? 0))
        remember({ arcade: { ...arcade, drum: news.share } });
    }
    if (news.id === "goldfish" && news.phase === "done" && news.kinds)
      remember({
        goldfish: [...recall().goldfish, ...news.kinds].slice(-POND),
      });
    if (news.id === "shoot" && news.phase === "done" && news.won)
      remember({
        prizes: [...new Set([...recall().prizes, ...news.won])],
      });
    if (news.id === "forge" && news.seed !== undefined)
      remember({ blades: [...recall().blades, news.seed].slice(-PEGS) });
    if (news.id === "pot" && news.pot)
      remember({ pots: [...recall().pots, news.pot].slice(-SHELF) });
    if (news.id === "duel" && news.seed !== undefined) {
      const { duels } = recall();
      if (!duels.includes(news.seed))
        remember({ duels: [...duels, news.seed] });
    }
    if (news.id === "titan" && news.lantern !== undefined) {
      const { lit } = recall();
      if (!lit.includes(news.lantern))
        remember({ lit: [...lit, news.lantern] });
    }
    if (news.id === "boat" && news.floats) remember({ floats: news.floats });
    if (news.id === "kit" && news.seed !== undefined) {
      setBuilt(true);
      remember({ kits: [...recall().kits, news.seed].slice(-CABINET) });
    }
  };
  const program = known(wishes ?? FIRST);
  const write = (lines: Wish[]) => {
    remember({ wishes: lines });
    game.current?.wishes(lines);
  };
  const onSlots = useCallback(
    (element: HTMLElement | null) => game.current?.slots(element),
    [],
  );

  const onNews = useEffectEvent((...[what, detail]: News) => {
    switch (what) {
      case "begin":
        return begin();
      case "mode":
        if (detail === "film") setFilm(-1);
        if (detail !== "game") setPlaying(null);
        return setMode(detail);
      case "film":
        if (detail === 2) remember({ ended: true });
        return setFilm(detail);
      case "evening":
        return remember({ evening: detail });
      case "wear":
        return remember({ wear: detail });
      case "mask":
        return remember({ mask: detail });
      case "fang": {
        const { arm: tried } = recall();
        return remember({
          fang: detail,
          arm: tried.includes("fang") ? tried : [...tried, "fang"],
        });
      }
      case "suit":
        return remember({ suit: detail });
      case "wings":
        return remember({ wings: detail });
      case "sword":
        return remember({ sword: detail });
      case "dock": {
        const { arm: tried } = recall();
        if (detail === "launch" && !tried.includes("launch"))
          remember({ arm: [...tried, "launch"] });
        return setDock(detail);
      }
      case "fly": {
        if (detail === "arrive") return;
        if (detail === "bare") {
          if (bare.current++ < 2)
            setLine("To fly, power up at the dock under the workshop");
          return;
        }
        setFlies(detail === "off");
        // after the first landing he knows how
        const { arm: tried } = recall();
        if (detail === "down" && !tried.includes("fly"))
          remember({ arm: [...tried, "fly"] });
        return;
      }
      case "near":
        return setNear(detail);
      case "stone":
        return setStone(detail);
      case "range":
        return setRange(detail);
      case "arm":
      case "skill": {
        const did = what === "skill" ? what : detail;
        const { arm: tried } = recall();
        if (!tried.includes(did)) remember({ arm: [...tried, did] });
        return;
      }
      case "stamping":
        return setLine(null);
      case "stamped": {
        const id = detail.id as PlaceId;
        const had = recall().stamps;
        if (!had.includes(id)) remember({ stamps: [...had, id] });
        setHints(false);
        ahead();
        return setFresh(true);
      }
      case "open":
        return setPage(detail as PlaceId);
      case "where":
        return setWhere(detail);
      case "travel":
        return setTravel(detail?.wait ? detail.to : null);
      case "wind":
        return setLine(
          detail === "up"
            ? "No wind comes down here. Take the lift up first."
            : detail === "back"
              ? "That is back in the garden"
              : `To ${name(detail).replace(/^The/, "the")}`,
        );
      case "arrived":
        return setLine(
          detail === null
            ? "The way is blocked just now. Try again in a moment."
            : name(detail) || null,
        );
      case "game":
        if (
          ["done", "caught", "over", "won", "light", "set"].includes(
            detail.phase,
          )
        )
          score(detail);
        return setPlaying(
          (was) =>
            ({
              ...(was?.id === detail.id ? was : null),
              ...detail,
            }) as GameState,
        );
      case "by":
        return setBy(detail);
      case "key":
        return onKey(detail);
      default:
    }
  });

  useEffect(() => {
    const box = host.current;
    if (!live || !box) return;
    // A canvas gives up its WebGL context for good, so each start gets its own.
    const canvas = document.createElement("canvas");
    canvas.className = css.canvas;
    canvas.setAttribute("role", "img");
    canvas.setAttribute(
      "aria-label",
      "Sakif's garden in 3D: his house, a pond with a red bridge, a workshop and blossom",
    );
    box.append(canvas);
    const abort = new AbortController();
    let running: Game | null = null;
    const start = async () => {
      // The first family is the one that draws the years and his name; those
      // after it only stand in while it loads.
      const font = getComputedStyle(box)
        .getPropertyValue("--font-marcellus")
        .split(",")[0];
      const [{ startGame }] = await Promise.all([
        import("./engine/game.mjs"),
        document.fonts.load(`40px ${font}`, "SAKIF 0123456789"),
      ]);
      return startGame(canvas, {
        font,
        signal: abort.signal,
        progress: setShare,
        marks: (id) => `/garden/stamps/${id}.webp`,
        years: stones.map((s) => s.year),
        stamps: recall().stamps,
        resume: takeSpot(),
        evening: recall().evening,
        wear: recall().wear,
        mask: recall().mask,
        fang: recall().fang,
        suit: recall().suit,
        wings: recall().wings,
        sword: recall().sword,
        calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
        kits: recall().kits,
        duels: recall().duels,
        lit: recall().lit,
        floats: recall().floats,
        blades: recall().blades,
        pots: recall().pots,
        goldfish: recall().goldfish,
        prizes: recall().prizes,
        wishes: known(recall().wishes ?? []),
        words: inWords,
        best: (id) => recall().arcade[id] ?? 0,
        tell: (...news) => onNews(...news),
      });
    };
    start().then(
      (g) => {
        if (abort.signal.aborted) return g.stop();
        running = game.current = g;
        g.anchor(anchor.current);
        setLists({
          poses: g.poses,
          faces: g.faces,
          places: g.places,
          ways: g.ways,
        });
        setPhase("ready");
      },
      (error: unknown) => {
        if (abort.signal.aborted) return;
        console.error(error);
        setPhase("failed");
      },
    );
    return () => {
      abort.abort();
      running?.stop();
      game.current = null;
      canvas.remove();
    };
  }, [live, stones]);

  // Any key opens the garden, but those that belong to the browser.
  const onAnyKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (/^(Tab|Escape|Shift|Control|Alt|Meta|F\d+)$/.test(event.key)) return;
    if (event.target instanceof Element && event.target.closest("a")) return;
    event.preventDefault();
    begin();
  });
  const opening = phase === "ready" && mode === "title";
  useEffect(() => {
    if (!opening) return;
    const listen = (event: KeyboardEvent) => onAnyKey(event);
    addEventListener("keydown", listen);
    return () => removeEventListener("keydown", listen);
  }, [opening]);

  useEffect(() => {
    if (!hints || mode === "title") return;
    const wait = setTimeout(() => setHints(false), 11000);
    return () => clearTimeout(wait);
  }, [hints, mode]);
  useEffect(() => {
    if (!line) return;
    const wait = setTimeout(() => setLine(null), 3200);
    return () => clearTimeout(wait);
  }, [line]);
  if (!live) {
    return (
      <main className={css.garden} style={{ position: "relative" }}>
        <div className={css.still}>
          <h1 className={css.hidden}>Sakif&apos;s garden</h1>
          <Image
            src="/garden/picture.jpg"
            alt="Sakif in his garden at home: a red bridge over a pond, his house and workshop, cherry blossom in the morning haze"
            width={1600}
            height={900}
            priority
          />
          <p>
            You can walk through this garden, with a keyboard and a graphics
            card. On a phone, everything it holds is on the site.
          </p>
          <p>
            <Link href="/">Go to the site</Link>
          </p>
          <p>
            <button type="button" onClick={() => setAnyway(true)}>
              Try the garden here anyway
            </button>
          </p>
        </div>
      </main>
    );
  }

  const walking = mode === "play";
  const words =
    walking && stone !== null && stones[stone + Math.max(0, stones.length - 7)];
  return (
    <main
      ref={root}
      className={css.garden}
      data-ready={phase === "ready" ? "" : undefined}
      data-below={below ? "" : undefined}
      data-by={by === "keys" ? undefined : by}
    >
      <h1 className={css.hidden}>Sakif&apos;s garden</h1>
      <div ref={host} className={css.host} />

      <div ref={anchor} className={css.anchor}>
        {walking && near ? (
          <button
            key={near}
            type="button"
            tabIndex={-1}
            className={`${css.near} ${stamps.includes(near as PlaceId) ? css.done : ""}`}
            onClick={() => game.current?.press("use")}
          >
            <Ring />
            {name(near)}
          </button>
        ) : null}
      </div>

      {mode === "game" && playing ? (
        <>
          <div className={css.foot} aria-hidden />
          <Close
            to={
              playing.id === "titan"
                ? "hall"
                : playing.id !== "boat"
                  ? where
                  : playing.phase === "row"
                    ? "jetty"
                    : "boat"
            }
            onClose={() => game.current?.press("back")}
          />
          {playing.id === "row" ? (
            <Row
              state={playing}
              before={before}
              onSlots={onSlots}
              onKey={(key) => game.current?.press(key)}
            />
          ) : playing.id === "forge" ? (
            <Forge
              state={playing}
              first={blades.length === 0}
              onSlots={onSlots}
              onKey={(key) => game.current?.press(key)}
            />
          ) : playing.id === "pot" ? (
            <Pot
              state={playing}
              first={pots.length === 0}
              onKey={(key) => game.current?.press(key)}
            />
          ) : playing.id === "koto" ? (
            <Koto
              state={playing}
              onSlots={onSlots}
              onKey={(key) => game.current?.press(key)}
            />
          ) : playing.id === "duel" ? (
            <Duel state={playing} onKey={(key) => game.current?.press(key)} />
          ) : playing.id === "titan" ? (
            <Titan
              state={playing}
              onSlots={onSlots}
              onKey={(key) => game.current?.press(key)}
            />
          ) : playing.id === "boat" ? (
            <Boat
              state={playing}
              onSlots={onSlots}
              onKey={(key) => game.current?.press(key)}
              onWrite={(text, done) => game.current?.write(text, done)}
            />
          ) : playing.id === "drum" ? (
            <Drum
              state={playing}
              onSlots={onSlots}
              onKey={(key) => game.current?.press(key)}
            />
          ) : playing.id === "goldfish" ? (
            <Goldfish
              state={playing}
              onKey={(key) => game.current?.press(key)}
            />
          ) : playing.id === "shoot" ? (
            <Shoot
              state={playing}
              onSlots={onSlots}
              onKey={(key) => game.current?.press(key)}
            />
          ) : playing.id === "ramen" ? (
            <Ramen state={playing} onKey={(key) => game.current?.press(key)} />
          ) : playing.id === "works" ? (
            <Works state={playing} />
          ) : playing.id === "masks" ? (
            <Masks state={playing} onKey={(key) => game.current?.press(key)} />
          ) : playing.id === "arcade" ? (
            <Arcade state={playing} />
          ) : playing.id === "code" ? (
            <Code
              state={playing}
              lines={program}
              onLines={write}
              onRun={() => {
                // what stands there counts, even if nothing was changed
                write(program);
                game.current?.run();
              }}
              onSlots={onSlots}
              onKey={(key) => game.current?.press(key)}
            />
          ) : playing.id === "kit" ? (
            <Kit
              state={playing}
              first={!built}
              onSlots={onSlots}
              onKey={(key) => game.current?.press(key)}
            />
          ) : (
            <Fish
              state={playing}
              before={before}
              found={Object.keys(fish).length}
              onSlots={onSlots}
              onKey={(key) => game.current?.press(key)}
            />
          )}
        </>
      ) : null}
      {travel ? (
        <Line
          key={travel}
        >{`On the way to ${name(travel).toLowerCase()}`}</Line>
      ) : walking ? (
        words ? (
          <StoneLines key={words.year} stone={words} />
        ) : line ? (
          <Line key={line}>{line}</Line>
        ) : dock === "ready" && !arm.includes("launch") ? (
          <DockLines />
        ) : flies && !arm.includes("fly") ? (
          <FlyLines />
        ) : hints ? (
          <Hints />
        ) : range && where === "garden" ? (
          <ArmLines tried={arm} suit={suit} />
        ) : null
      ) : null}

      {mode === "title" ? (
        <div className={css.opening}>
          {phase === "loading" ? (
            <p className={css.loading} role="status">
              Opening the garden
              <span className={css.bar} aria-hidden>
                <span style={{ transform: `scaleX(${share})` }} />
              </span>
            </p>
          ) : phase === "ready" ? (
            <button type="button" className={css.begin} onClick={begin}>
              Press any key
            </button>
          ) : (
            <p className={css.loading} role="alert">
              The garden needs WebGL, and this browser has it switched off. Turn
              on hardware acceleration in its settings, or open the page in
              Chrome or Edge.
            </p>
          )}
          <Link href="/" className={css.leave}>
            Back to the site
          </Link>
        </div>
      ) : null}
      {mode === "book" ? (
        <Book
          pages={pages}
          stones={stones}
          at={page}
          stamps={stamps}
          fresh={fresh}
          onTurn={(id) => {
            game.current?.sound.page();
            setFresh(false);
            setPage(id);
          }}
          onFind={(id) => {
            show("play");
            game.current?.wind(id);
          }}
          onLeave={leave}
          onClose={() => show("play")}
        />
      ) : null}
      {mode === "map" ? (
        <PlanOfGarden
          places={lists.places}
          ways={lists.ways.map((w) => ({ ...w, name: name(w.id) }))}
          stamps={stamps}
          him={him}
          onGo={(id) => game.current?.go(id)}
          onClose={() => show("play")}
        />
      ) : null}
      {mode === "menu" ? (
        <Menu
          sound={sound}
          found={stamps.length}
          fang={fang}
          suit={suit}
          evening={ended ? evening : null}
          onResume={() => show("play")}
          onBook={() => {
            if (!stamps.includes(page)) setPage(stamps[0]);
            show("book");
          }}
          onMap={() => show("map")}
          onPhoto={() => show("photo")}
          onFang={(next) => {
            show("play");
            game.current?.fang(next);
          }}
          onSuit={() => {
            // back in the garden he takes it off: it's worth seeing
            show("play");
            game.current?.suit(false);
          }}
          onSound={() => {
            remember({ sound: !sound });
            game.current?.sound.mute(sound);
          }}
          onEvening={() => {
            void game.current?.evening(!evening);
            show("play");
          }}
          onLeave={() => leave("/")}
        />
      ) : null}
      {mode === "photo" ? (
        <Photo
          poses={lists.poses}
          pose={pose}
          faces={lists.faces}
          face={face}
          arm={shape}
          wear={wear}
          mask={mask}
          fang={fang}
          suit={suit ? wings : "off"}
          sword={sword}
          blur={blur}
          onPose={(next) => {
            setPose(next);
            game.current?.pose(next);
            setShape(game.current?.arm() ?? "hand");
          }}
          onFace={(next) => {
            setFace(next);
            game.current?.face(next);
          }}
          onArm={(next) => {
            setShape(next);
            if (next === "cannon") setPose(null);
            game.current?.arm(next);
          }}
          onWear={(next) => game.current?.wear(next)}
          onMask={(next) => game.current?.mask(next)}
          onFang={(next) => game.current?.fang(next)}
          onSuit={dress}
          onSword={(next) => game.current?.sword(next)}
          onBlur={(next) => {
            setBlur(next);
            game.current?.lens(next);
          }}
          onTake={take}
          onClose={() => show("play")}
        />
      ) : null}
      {mode === "film" ? (
        <Film
          step={film}
          ending={ending}
          onSkip={() => game.current?.skip()}
          onStay={() => game.current?.skip()}
          onLeave={() => leave("/")}
        />
      ) : null}
      {flash ? <div key={flash} className={css.flash} aria-hidden /> : null}
    </main>
  );
}
