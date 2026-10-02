import {
  BufferGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  Vector3,
  type Plane,
} from "three";

/** An end of a stalk: flat at a height, or lying on a plane (stalk frame). */
export type End = number | Plane;

/** A palette texel, as glTF UVs (v measured from the top of the atlas). */
export type Swatch = [number, number];

const ATLAS = 128;
const UP = new Vector3(0, 1, 0);
export const swatch = (x: number, y: number): Swatch => [
  (x + 0.5) / ATLAS,
  (y + 0.5) / ATLAS,
];

/** A stalk's look and build, in its own frame: +Y up its axis from the foot. */
export interface StalkShape {
  radius: number;
  height: number;
  sides: number;
  side: Swatch;
  /** The cut face, and the hollow at its middle (bamboo) if any. */
  cut: Swatch;
  hollow?: Swatch;
  /** Rings around the stalk: bamboo nodes, a straw roll's ties. */
  bands: { at: number; thick: number; grow: number; swatch: Swatch }[];
  /** Leaf blobs (turned about the axis) and twigs carried by the uncut top. */
  crown: { center: Vector3; size: Vector3; turn: number; seed: number }[];
  twigs: { from: Vector3; to: Vector3 }[];
  leaves: Swatch;
}

export function endHeight(end: End, x: number, z: number) {
  if (typeof end === "number") return end;
  const n = end.normal;
  return -(n.x * x + n.z * z + end.constant) / n.y;
}

/** The ring of an end: the stalk's corners where they meet it. */
export function ringOf(shape: StalkShape, end: End, grow = 1) {
  return Array.from({ length: shape.sides }, (_, i) => {
    const angle = (i / shape.sides) * Math.PI * 2;
    const x = Math.cos(angle) * shape.radius * grow;
    const z = Math.sin(angle) * shape.radius * grow;
    return new Vector3(x, endHeight(end, x, z), z);
  });
}

/** The lowest and highest points of an end around the stalk. */
export function endSpan(shape: StalkShape, end: End) {
  const heights = ringOf(shape, end).map((p) => p.y);
  return { low: Math.min(...heights), high: Math.max(...heights) };
}

/**
 * A faceted stalk between two ends, each flat or on a cut plane, with the
 * bands that lie wholly between them and, when its top is uncut, the crown.
 * Every face sits on one palette texel, so it shares the world's material.
 * Non-indexed, so each face shades flat.
 */
export function stalkGeometry(shape: StalkShape, bottom: End, top: End) {
  const out = new Builder();
  prism(out, shape, shape.radius, bottom, top, shape.side, true);

  const below = endSpan(shape, bottom).high;
  const above = endSpan(shape, top).low;
  for (const band of shape.bands) {
    const low = band.at - band.thick / 2;
    const high = band.at + band.thick / 2;
    // A band the cut runs through goes with neither part.
    if (low <= below + 0.01 || high >= above - 0.01) continue;
    prism(out, shape, shape.radius * band.grow, low, high, band.swatch, false);
  }

  if (typeof top === "number" && top >= shape.height) {
    for (const twig of shape.twigs) {
      twigPrism(
        out,
        twig.from,
        twig.to,
        0.012,
        shape.bands[0]?.swatch ?? shape.side,
      );
    }
    for (const blob of shape.crown) out.blob(blob, shape.leaves);
  }
  return out.build();
}

/** The points of a stalk part for a convex hull collider. */
export function hullPoints(shape: StalkShape, bottom: End, top: End) {
  const points = [...ringOf(shape, bottom), ...ringOf(shape, top)];
  if (typeof top === "number" && top >= shape.height) {
    for (const blob of shape.crown) {
      for (const [x, y, z] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ]) {
        points.push(
          new Vector3(x, y, z)
            .multiply(blob.size)
            .applyAxisAngle(UP, blob.turn)
            .add(blob.center),
        );
      }
    }
  }
  return points;
}

class Builder {
  positions: number[] = [];
  uvs: number[] = [];

  triangle(a: Vector3, b: Vector3, c: Vector3, uv: Swatch) {
    for (const p of [a, b, c]) {
      this.positions.push(p.x, p.y, p.z);
      this.uvs.push(uv[0], uv[1]);
    }
  }

  /** A low-poly leaf blob, squashed and jittered like the kit's foliage. */
  blob(blob: StalkShape["crown"][number], uv: Swatch) {
    const ico = new IcosahedronGeometry(1, 1);
    const random = seeded(blob.seed);
    const position = ico.getAttribute("position");
    // Jitter shared corners alike, so the blob stays closed.
    const offsets = new Map<string, Vector3>();
    const point = new Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      const key = `${point.x.toFixed(3)},${point.y.toFixed(3)},${point.z.toFixed(3)}`;
      let offset = offsets.get(key);
      if (!offset) {
        offset = new Vector3(
          random() - 0.5,
          (random() - 0.5) * 0.5,
          random() - 0.5,
        ).multiplyScalar(0.22);
        offsets.set(key, offset);
      }
      point
        .add(offset)
        .multiply(blob.size)
        .applyAxisAngle(UP, blob.turn)
        .add(blob.center);
      position.setXYZ(i, point.x, point.y, point.z);
    }
    for (let i = 0; i < position.count; i += 3) {
      this.triangle(
        new Vector3().fromBufferAttribute(position, i),
        new Vector3().fromBufferAttribute(position, i + 1),
        new Vector3().fromBufferAttribute(position, i + 2),
        uv,
      );
    }
    ico.dispose();
  }

  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute("uv", new Float32BufferAttribute(this.uvs, 2));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** A prism around the axis between two ends, with its caps. */
function prism(
  out: Builder,
  shape: StalkShape,
  radius: number,
  bottom: End,
  top: End,
  side: Swatch,
  hollowCaps: boolean,
) {
  const grow = radius / shape.radius;
  const low = ringOf(shape, bottom, grow);
  const high = ringOf(shape, top, grow);
  const n = shape.sides;
  // Counter-clockwise seen from outside: the ring's angle runs to the
  // viewer's left on the side, and clockwise when seen from above.
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    out.triangle(low[i], high[i], high[j], side);
    out.triangle(low[i], high[j], low[j], side);
  }
  cap(out, shape, high, top, true, side, hollowCaps);
  cap(out, shape, low, bottom, false, side, hollowCaps);
}

/** A flat end is closed with the side's texel; a cut end shows the cut. */
function cap(
  out: Builder,
  shape: StalkShape,
  ring: Vector3[],
  end: End,
  up: boolean,
  side: Swatch,
  hollowCaps: boolean,
) {
  const n = ring.length;
  const centre = new Vector3(0, endHeight(end, 0, 0), 0);
  const order = (a: Vector3, b: Vector3, c: Vector3, uv: Swatch) =>
    up ? out.triangle(a, c, b, uv) : out.triangle(a, b, c, uv);
  if (typeof end === "number" || !hollowCaps || !shape.hollow) {
    const uv = typeof end === "number" ? side : shape.cut;
    for (let i = 0; i < n; i++) order(centre, ring[i], ring[(i + 1) % n], uv);
    return;
  }
  // A hollow culm: a pale wall around a dark middle.
  const inner = ring.map((p) => {
    const x = p.x * 0.62;
    const z = p.z * 0.62;
    return new Vector3(x, endHeight(end, x, z), z);
  });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    order(inner[i], ring[i], ring[j], shape.cut);
    order(inner[i], ring[j], inner[j], shape.cut);
    order(centre, inner[i], inner[j], shape.hollow);
  }
}

/** A thin three-sided twig between two points. */
function twigPrism(
  out: Builder,
  from: Vector3,
  to: Vector3,
  radius: number,
  uv: Swatch,
) {
  const axis = to.clone().sub(from).normalize();
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis);
  const corners = [0, 1, 2].map((k) => {
    const angle = (k / 3) * Math.PI * 2;
    return new Vector3(
      Math.cos(angle) * radius,
      0,
      Math.sin(angle) * radius,
    ).applyQuaternion(turn);
  });
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    const a = from.clone().add(corners[i]);
    const b = to.clone().add(corners[i].clone().multiplyScalar(0.4));
    const c = to.clone().add(corners[j].clone().multiplyScalar(0.4));
    const d = from.clone().add(corners[j]);
    out.triangle(a, b, c, uv);
    out.triangle(a, c, d, uv);
  }
}

/** Moves a geometry so `point` becomes its origin; for pieces that shrink. */
export function recentre(geometry: BufferGeometry, point: Vector3) {
  geometry.applyMatrix4(
    new Matrix4().makeTranslation(-point.x, -point.y, -point.z),
  );
  return geometry;
}

/** A small deterministic generator, so the world looks the same every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
