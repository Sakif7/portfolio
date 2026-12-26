import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";

import type { Place, Way } from "../engine/game.mjs";
import css from "../garden.module.css";
import type { PlaceId } from "../types";
import { Close, Stamp } from "./parts";

// The plan covers this much of the garden, in metres.
const WEST = -13.6;
const NORTH = 13.5;
const WIDE = 28.2;
const HIGH = 26.5;

const left = (x: number) => `${((x - WEST) / WIDE) * 100}%`;
const top = (y: number) => `${((NORTH - y) / HIGH) * 100}%`;

/** The garden from above. Picking a place brings him there. */
export function PlanOfGarden({
  places,
  ways,
  stamps,
  him,
  onGo,
  onClose,
}: {
  places: Place[];
  ways: (Way & { name: string })[];
  stamps: PlaceId[];
  him: { x: number; y: number; deg: number };
  onGo: (id: string) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState<string | null>(null);
  useEffect(() => panel.current?.focus(), []);

  const share = (id: string, there = false) => ({
    "data-on": on === id ? "" : undefined,
    "data-missing": there || stamps.includes(id as PlaceId) ? undefined : "",
    onClick: () => onGo(id),
    onPointerEnter: () => setOn(id),
    onPointerLeave: () => setOn(null),
    onFocus: () => setOn(id),
    onBlur: () => setOn(null),
  });
  return (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label="Map of the garden"
      tabIndex={-1}
      className={css.panel}
    >
      <Close onClose={onClose} />
      <div className={css.map}>
        <div
          className={css.plan}
          style={{ "--wide": WIDE, "--high": HIGH } as CSSProperties}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a drawing in lines, already small */}
          <img src="/garden/plan.svg" alt="" />
          {places.map((place) => (
            <button
              key={place.id}
              type="button"
              tabIndex={-1}
              aria-hidden
              className={css.spot}
              style={{ left: left(place.stand[0]), top: top(place.stand[1]) }}
              {...share(place.id)}
            >
              <Stamp id={place.id} />
            </button>
          ))}
          {ways.map((way) => (
            <button
              key={way.id}
              type="button"
              tabIndex={-1}
              aria-hidden
              className={`${css.spot} ${css.way}`}
              style={{ left: left(way.stand[0]), top: top(way.stand[1]) }}
              {...share(way.id, true)}
            >
              <Torii />
            </button>
          ))}
          <svg
            aria-hidden
            viewBox="-12 -12 24 24"
            className={css.him}
            style={{
              left: left(him.x),
              top: top(him.y),
              rotate: `${him.deg}deg`,
            }}
          >
            <path d="M0-10 7 8 0 4-7 8Z" fill="currentColor" />
          </svg>
        </div>
        <ul className={css.list}>
          {places.map((place) => (
            <li key={place.id}>
              <button type="button" {...share(place.id)}>
                {place.name}
              </button>
            </li>
          ))}
          <li className={css.beyond}>Beyond the fence</li>
          {ways.map((way) => (
            <li key={way.id}>
              <button type="button" {...share(way.id, true)}>
                {way.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** A gate, for the ways that lead out of the garden. */
function Torii() {
  return (
    <svg aria-hidden viewBox="0 0 40 40">
      <path
        d="M3 8q17 5 34 0l-1.2 5.6q-15.8 3-31.6 0zM6.5 19h27v3.400h-27zM10 14h3.800v22H10zM26.200 14H30v22h-3.800zM18.600 14h2.800v6h-2.800z"
        fill="currentColor"
      />
    </svg>
  );
}
