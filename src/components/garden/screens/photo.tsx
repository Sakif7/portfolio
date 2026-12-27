import type { ArmShape, Pose, Wear, Worn } from "../engine/game.mjs";
import css from "../garden.module.css";
import { By, Key } from "./parts";

const CLOAK: { name: Wear; label: string }[] = [
  { name: "off", label: "Off" },
  { name: "cloak", label: "On" },
  { name: "hood", label: "Hood up" },
];
const ARM: { name: ArmShape; label: string }[] = [
  { name: "hand", label: "A hand" },
  { name: "cannon", label: "The cannon" },
  { name: "blade", label: "The blade" },
];
const MASK: { name: Worn["how"]; label: string }[] = [
  { name: "off", label: "Off" },
  { name: "face", label: "On his face" },
  { name: "side", label: "At the side" },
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
 * Photo mode: a pose, his face, his metal arm, the cloak, how soft the
 * background is, and the picture.
 */
export function Photo({
  poses,
  pose,
  faces,
  face,
  arm,
  wear,
  mask,
  blur,
  onPose,
  onFace,
  onArm,
  onWear,
  onMask,
  onBlur,
  onTake,
  onClose,
}: {
  poses: Pose[];
  pose: string | null;
  faces: Pose[];
  face: string;
  arm: ArmShape;
  wear: Wear;
  /** Null: he has none yet. */
  mask: Worn | null;
  blur: number;
  onPose: (name: string | null) => void;
  onFace: (name: string) => void;
  onArm: (shape: ArmShape) => void;
  onWear: (what: Wear) => void;
  onMask: (how: Worn["how"]) => void;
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
        <Pick title="Arm" from={ARM} now={arm} onPick={onArm} />
        <Pick title="Cloak" from={CLOAK} now={wear} onPick={onWear} />
        {mask ? (
          <Pick title="Mask" from={MASK} now={mask.how} onPick={onMask} />
        ) : null}
      </div>
      <div className={css.tools}>
        <button type="button" data-enter onClick={onTake}>
          <Key pad={["A", "\u2715"]}>Enter</Key>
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
        <span>
          <By
            keys="Drag to turn, scroll to come closer"
            pad="The sticks turn and move, the triggers come closer"
          />
        </span>
        <button type="button" onClick={onClose}>
          <Key>Esc</Key>
          Back
        </button>
      </div>
    </div>
  );
}
