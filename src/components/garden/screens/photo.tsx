import type { Pose, Wear } from "../engine/game.mjs";
import css from "../garden.module.css";
import { Key } from "./parts";

const CLOAK: { name: Wear; label: string }[] = [
  { name: "off", label: "Off" },
  { name: "cloak", label: "On" },
  { name: "hood", label: "Hood up" },
];

/** One row to pick from, with its name in front. */
function Pick<Name extends string>({
  title,
  from,
  now,
  onPick,
}: {
  title: string;
  from: { name: Name; label: string }[];
  now: Name;
  onPick: (name: Name) => void;
}) {
  const id = `photo-${title.toLowerCase()}`;
  return (
    <>
      <span id={id} className={css.pick}>
        {title}
      </span>
      <ul className={css.poses} aria-labelledby={id}>
        {from.map((p) => (
          <li key={p.name}>
            <button
              type="button"
              aria-pressed={now === p.name}
              onClick={() => onPick(p.name)}
            >
              {p.label}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Photo mode: a pose, his face, the cloak, how soft the background is, and the
 * picture.
 */
export function Photo({
  poses,
  pose,
  faces,
  face,
  wear,
  blur,
  onPose,
  onFace,
  onWear,
  onBlur,
  onTake,
  onClose,
}: {
  poses: Pose[];
  pose: string | null;
  faces: Pose[];
  face: string;
  wear: Wear;
  blur: number;
  onPose: (name: string | null) => void;
  onFace: (name: string) => void;
  onWear: (what: Wear) => void;
  onBlur: (blur: number) => void;
  onTake: () => void;
  onClose: () => void;
}) {
  return (
    <div className={css.photo} role="group" aria-label="Photo mode">
      <div className={css.picks}>
        <Pick
          title="Pose"
          from={[{ name: "", label: "Standing" }, ...poses]}
          now={pose ?? ""}
          onPick={(name) => onPose(name || null)}
        />
        <Pick title="Face" from={faces} now={face} onPick={onFace} />
        <Pick title="Cloak" from={CLOAK} now={wear} onPick={onWear} />
      </div>
      <div className={css.tools}>
        <button type="button" data-enter onClick={onTake}>
          <Key>Enter</Key>
          Save the picture
        </button>
        <label className={css.blur}>
          Soft background
          <input
            type="range"
            min={0}
            max={24}
            value={blur}
            onChange={(event) => onBlur(Number(event.target.value))}
          />
        </label>
        <span>Drag to turn, scroll to come closer</span>
        <button type="button" onClick={onClose}>
          <Key>Esc</Key>
          Back
        </button>
      </div>
    </div>
  );
}
