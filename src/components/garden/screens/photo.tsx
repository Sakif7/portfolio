import type { Pose } from "../engine/game.mjs";
import css from "../garden.module.css";
import { Key } from "./parts";

/** Photo mode: a pose, how soft the background is, and the picture. */
export function Photo({
  poses,
  pose,
  blur,
  onPose,
  onBlur,
  onTake,
  onClose,
}: {
  poses: Pose[];
  pose: string | null;
  blur: number;
  onPose: (name: string | null) => void;
  onBlur: (blur: number) => void;
  onTake: () => void;
  onClose: () => void;
}) {
  return (
    <div className={css.photo} role="group" aria-label="Photo mode">
      <ul className={css.poses}>
        {[{ name: "", label: "Standing" }, ...poses].map((p) => (
          <li key={p.name}>
            <button
              type="button"
              aria-pressed={(pose ?? "") === p.name}
              onClick={() => onPose(p.name || null)}
            >
              {p.label}
            </button>
          </li>
        ))}
      </ul>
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
