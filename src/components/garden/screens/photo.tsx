import type {
  ArmShape,
  BigSword,
  FlightSuit,
  Pose,
  Wear,
  Worn,
} from "../engine/game.mjs";
import css from "../garden.module.css";
import { By, Key, Pick, SUITS, SWORDS } from "./parts";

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
const FANG: { name: "in" | "out"; label: string }[] = [
  { name: "in", label: "In his collar" },
  { name: "out", label: "On his face" },
];

/**
 * Photo mode: a pose, his face, what his metal arm is, the cloak, his suit and
 * its sword, how soft the background is, and the picture.
 */
export function Photo({
  poses,
  pose,
  faces,
  face,
  arm,
  wear,
  mask,
  fang,
  suit,
  sword,
  blur,
  onPose,
  onFace,
  onArm,
  onWear,
  onMask,
  onFang,
  onSuit,
  onSword,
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
  /** Whether the mask is out of his collar. */
  fang: boolean;
  /** Which flight suit he has on. */
  suit: FlightSuit | "off";
  sword: BigSword;
  blur: number;
  onPose: (name: string | null) => void;
  onFace: (name: string) => void;
  onArm: (shape: ArmShape) => void;
  onWear: (what: Wear) => void;
  onMask: (how: Worn["how"]) => void;
  onFang: (on: boolean) => void;
  onSuit: (what: FlightSuit | "off") => void;
  onSword: (name: BigSword) => void;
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
        <Pick
          title="Mask"
          from={FANG}
          now={fang ? "out" : "in"}
          onPick={(where) => onFang(where === "out")}
        />
        <Pick title="Flight suit" from={SUITS} now={suit} onPick={onSuit} />
        {suit === "off" ? null : (
          <Pick title="Sword" from={SWORDS} now={sword} onPick={onSword} />
        )}
        {mask ? (
          <Pick
            title="Festival mask"
            from={MASK}
            now={mask.how}
            onPick={onMask}
          />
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
