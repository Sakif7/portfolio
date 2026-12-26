// In the evening the festival's fireworks go up over the town in the south.
// From the garden they are small, and one hears them a little later.
import { Fireworks } from "./fireworks.mjs";

/** Over the river behind the town, in the page's axes. */
const OVER = { x: 12, y: 36, z: 150 };
/** Sound needs that many seconds from there. */
const LATE = 0.45;
const some = (a, b) => a + Math.random() * (b - a);

export class Afar {
  /**
   * @param world  the garden
   * @param sound  what is heard of it
   * @param px     one over how many pixels the picture has: { x, y }
   */
  constructor(world, sound, px) {
    sound.bring("wishes");
    this.works = new Fireworks(world.scene, {
      px,
      sound: (what, { size }) => {
        if (what === "burst") sound.thunder(LATE, size);
      },
    });
    this.next = 5;
  }

  /** open: whether it is dark enough. */
  update(dt, open) {
    const { works } = this;
    if (open && (this.next -= dt) < 0) {
      this.next = some(15, 34);
      const n = Math.random() < 0.3 ? 5 : 1 + Math.floor(Math.random() * 3);
      works.show(
        Array.from({ length: n }, (_, i) => [
          i * some(0.35, 1.1),
          {
            x: OVER.x + some(-34, 34),
            y: OVER.y + some(-9, 12),
            z: OVER.z + some(-8, 8),
            size: some(1, 1.5),
            // it comes up from behind the roofs, not out of the meadow
            climb: 24,
          },
        ]),
      );
    }
    works.update(dt, false);
  }

  dispose() {
    this.works.dispose();
    this.works.mesh.removeFromParent();
  }
}
