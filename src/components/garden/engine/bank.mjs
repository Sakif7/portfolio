// What stands behind the bank of the lake: his garden with the house and its
// lamps, the hill with the dojo's gates, the woods round them. They are plain
// shapes with their colours from a picture that was taken from the bank. What
// is still farther off is painted twice, as one sees it from the middle of the
// lake and from the bank.
import * as THREE from "three";
import * as L from "./lake-shaders.mjs";
import { BLOOM, build, GROUND, slices, THING } from "./outside.mjs";

const [FRONT, HALL, SHORE] = [3, 4, 5];
const ORDER = [THING, FRONT, GROUND, BLOOM, HALL];
/** Between these two the pictures of the distance change places, in metres from the great gate to the east. */
const [OUT, ASHORE] = [24, 38];

/** @param lake  the place: its files, its sky */
export function bank(lake) {
  const { meta, numbers, pictures } = lake;
  const { M, sideM, at, az, el, hall, shore, ...info } = meta.bank;
  const from = new THREE.Vector3(...at);
  const { uniforms: sky } = lake.dome.material;
  pictures.bank.wrapS = pictures.bankmask.wrapS = THREE.RepeatWrapping;
  Object.assign(sky, {
    map1: { value: pictures.bank },
    mask1: { value: pictures.bankmask },
    farMap1: { value: lake.farMap("bankfar") },
    M1: { value: M },
    from1: { value: from },
    bank: { value: 0 },
  });
  const material = lake.material(
    L.bankV,
    L.bankF,
    {
      map: sky.map,
      M: sky.M,
      from: sky.from,
      map1: sky.map1,
      M1: sky.M1,
      from1: sky.from1,
      view: sky.view,
      bank: sky.bank,
      side: { value: pictures.bankside },
      sideM: { value: sideM },
      az: { value: new THREE.Vector2(...az) },
      el: { value: new THREE.Vector2(...el) },
      hall: { value: pictures.bankhall },
      hallAt: { value: new THREE.Vector4(...hall) },
      shore: { value: pictures.bankshore },
      shoreAt: { value: new THREE.Vector2(...shore) },
    },
    { alphaToCoverage: true },
  );
  pictures.bankshore.wrapS = THREE.RepeatWrapping;
  const shapes = build(info, numbers.bank, {
    order: ORDER,
    middle: from,
    stands: [THING, SHORE],
  });
  const cake = slices(shapes, material, from, [6, 9, 14, 22, 35, 60, 110, 160]);
  lake.live.add(cake.group);
  return {
    see(camera) {
      const { x } = camera.position;
      sky.bank.value = THREE.MathUtils.smoothstep(x, OUT, ASHORE);
      cake.see(camera);
    },
  };
}
