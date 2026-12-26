// The small things that answer him: the stamps on their desks, the bell and
// its rope, the years on the milestones, the petals that show the way, and
// his name behind the house.
import * as THREE from "three";
import * as S from "./shaders.mjs";
import { SUN_COLOR } from "./him.mjs";
import { stamp } from "./shapes.mjs";
import { DOWN, REST, path, upright } from "./stamping.mjs";

const { Vector3: V, Matrix4: M4 } = THREE;
const soft = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
const MULTIPLY = {
  blending: THREE.CustomBlending,
  blendSrc: THREE.DstColorFactor,
  blendDst: THREE.ZeroFactor,
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
};

// ink on paper or stone: only ever makes what lies under it darker
const INK_V = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const INK_F = `uniform sampler2D map; uniform vec3 ink; uniform float k; varying vec2 vUv; void main() { float a = texture2D(map, vUv).a * k; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(1.), ink, a), 1.); }`;

function drawn(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

export class Props {
  /**
   * @param marks  the seven stamps as images, by place
   * @param years  what is cut into the milestones, oldest first
   * @param font   the name of the garden's typeface, loaded
   */
  constructor(world, light, { marks, years, font }) {
    Object.assign(this, { world, light });
    this.trash = [];
    this.desks(marks);
    this.bell();
    this.stones(years, font);
    this.petals();
    this.name(font);
  }

  ink(map, color) {
    const m = new THREE.ShaderMaterial({
      vertexShader: INK_V,
      fragmentShader: INK_F,
      uniforms: {
        map: { value: map },
        ink: { value: new V(...color) },
        k: { value: 0 },
      },
      toneMapped: false,
      ...MULTIPLY,
    });
    this.trash.push(m, map);
    return m;
  }

  // ---- the desks
  desks(marks) {
    const { world, light } = this;
    const { stands7 } = world.meta.places;
    const shape = stamp();
    this.desk = {};
    for (const id in stands7) {
      const frame = new M4().set(...stands7[id].matrix);
      const rest = new V(...REST).applyMatrix4(frame);
      const mesh = world.add(
        shape,
        world.material(S.liveV, S.liveF, {
          ...light.still(rest.x, rest.z + 0.1, -rest.y),
          sunC: { value: new V(...SUN_COLOR).multiplyScalar(7.5 / Math.PI) },
          gain: { value: 1.5 },
          glow: { value: 0 },
          shine: { value: 0.75 },
        }),
      );
      mesh.position.copy(rest);
      mesh.quaternion.copy(upright(frame, 0));
      mesh.updateMatrix();
      let print = null;
      if (marks[id]) {
        const map = new THREE.Texture(marks[id]);
        map.anisotropy = 8;
        map.needsUpdate = true;
        print = world.add(
          new THREE.PlaneGeometry(0.122, 0.122),
          this.ink(map, [0.62, 0.045, 0.03]),
          { layer: 1, order: 3 },
        );
        print.matrix
          .copy(frame)
          .multiply(new M4().makeTranslation(-0.085, -0.012, 0.0155))
          .multiply(new M4().makeRotationZ(0.07));
      }
      this.desk[id] = { frame, rest, mesh, print };
    }
  }

  /** Shows the print on a desk's paper, at once. */
  printed(id, on = true) {
    const p = this.desk[id]?.print;
    if (p) p.material.uniforms.k.value = on ? 0.93 : 0;
  }

  /** The stamp under way, u seconds after his hand has it (stamping.mjs). */
  press(id, u) {
    const d = this.desk[id];
    const [x, y, z] = path(u);
    d.mesh.position.set(x, y, z).applyMatrix4(d.frame);
    d.mesh.quaternion.copy(upright(d.frame, (x - REST[0]) * 0.8));
    d.mesh.updateMatrix();
    if (u > DOWN && d.print) d.print.material.uniforms.k.value = 0.93;
  }

  // ---- the bell
  bell() {
    const { world, light } = this;
    const [x, y, z] = world.meta.places.bell;
    const lit = light.still(x, z - 0.3, -y);
    this.swing = { a: 0, v: 0, b: 0, w: 0, c: 0, u: 0 };
    /** How far he pulls the rope to him, in radians. Null: it swings freely. */
    this.held = null;
    this.still = 1;
    this.hang = new THREE.Group();
    this.hang.position.set(x, y, z + 0.118);
    world.group.add(this.hang);
    this.rope = ["bell", "cord"].map((n) => {
      const g = world.shape(n);
      const c = g.attributes.color;
      const f = new Float32Array(c.count * 4);
      for (let i = 0; i < c.count; i++)
        for (let k = 0; k < 3; k++)
          f[i * 4 + k] = 5 * Math.pow(c.array[i * 4 + k] / 255, 2.6);
      g.setAttribute("color", new THREE.BufferAttribute(f, 4));
      const nr = g.attributes.nrm;
      const nf = new Float32Array(c.count * 3);
      for (let i = 0; i < c.count; i++)
        for (let k = 0; k < 3; k++) nf[i * 3 + k] = nr.array[i * 4 + k] / 127;
      g.setAttribute("normal", new THREE.BufferAttribute(nf, 3));
      const m = new THREE.Mesh(
        g,
        world.material(S.liveV, S.liveF, {
          ...lit,
          sunC: { value: new V(...SUN_COLOR).multiplyScalar(7.5 / Math.PI) },
          gain: { value: n === "bell" ? 1.5 : 1 },
          glow: { value: n === "bell" ? 0.12 : 0 },
        }),
      );
      m.position.z = -0.118;
      m.frustumCulled = false;
      const joint = new THREE.Group();
      joint.add(m);
      this.hang.add(joint);
      return joint;
    });
  }

  ring(k = 1) {
    this.swing.v += 2.6 * k;
    this.swing.w += 5.2 * k;
  }

  // ---- the years
  stones(years, font) {
    const { world } = this;
    const { stones } = world.meta.places;
    const offset = Math.max(0, years.length - stones.length);
    stones.forEach((s, k) => {
      const year = years[k + offset];
      if (!year) return;
      const map = drawn(192, 640, (g, w, h) => {
        g.font = `150px ${font}`;
        g.textAlign = "center";
        g.textBaseline = "alphabetic";
        [...String(year)].forEach((c, i) =>
          g.fillText(c, w / 2, 132 + (i * (h - 20)) / 4),
        );
      });
      const m = world.add(
        new THREE.PlaneGeometry(0.156, 0.52),
        this.ink(map, [0.2, 0.17, 0.16]),
        { layer: 1, order: 3 },
      );
      m.material.uniforms.k.value = 0.92;
      m.matrix
        .makeTranslation(...s.at)
        .multiply(new M4().makeRotationZ(s.turn))
        .multiply(new M4().makeTranslation(s.out + 0.004, 0, 0.475))
        .multiply(
          new M4().makeBasis(new V(0, 1, 0), new V(0, 0, 1), new V(1, 0, 0)),
        );
    });
  }

  // ---- the wind that shows the way
  petals() {
    const { world } = this;
    const n = 130;
    const shape = world.shape("petal0");
    const g = new THREE.InstancedBufferGeometry();
    g.index = shape.index;
    for (const key in shape.attributes)
      g.setAttribute(key, shape.attributes[key]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.a.setUsage(THREE.DynamicDrawUsage);
    this.b.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("iA", this.a);
    g.setAttribute("iB", this.b);
    g.instanceCount = 0;
    this.flock = world.add(
      g,
      world.material(S.guideV, S.plantF, {
        lo: { value: new V(0.9, 0.52, 0.6) },
        hi: { value: new V(0.98, 0.85, 0.88) },
        gain: { value: 1.05 },
        kind: { value: 1 },
      }),
      { layer: 1 },
    );
    this.each = Array.from({ length: n }, (_, i) => ({
      on: false,
      seed: (i * 0.61803) % 1,
    }));
    this.gust = null;
  }

  /**
   * Petals rise around him and drift to a place. way(x, y) gives the
   * direction in Blender axes.
   */
  blow(from, way, ground) {
    this.gust = { t: 0, from, way, ground };
    let k = 0;
    for (const p of this.each) {
      p.on = false;
      p.wait = 0.05 + (k++ / this.each.length) * 1.9;
    }
  }

  /** The petals are gone at once. */
  calm() {
    this.gust = null;
    this.flock.geometry.instanceCount = 0;
  }

  drift(t, dt) {
    const g = this.gust;
    if (!g) return;
    g.t += dt;
    let alive = 0;
    this.each.forEach((p, i) => {
      const s = p.seed;
      if (!p.on) {
        if (p.wait < 0 || g.t < p.wait) {
          this.a.setW(i, 0);
          if (p.wait >= 0) alive++;
          return;
        }
        p.wait = -1;
        p.on = true;
        p.age = 0;
        p.life = 3.4 + 2.2 * ((s * 7.3) % 1);
        const { x, y } = g.from();
        const d = g.way(x, y) ?? [0, 0];
        const side = (((s * 13.7) % 1) - 0.5) * 2.4;
        const back = 0.4 + ((s * 5.1) % 1) * 1.8;
        p.x = x - d[0] * back - d[1] * side;
        p.y = y - d[1] * back + d[0] * side;
        p.h = 0.25 + ((s * 3.7) % 1) * 1.5;
        p.dx = d[0];
        p.dy = d[1];
        p.z = g.ground.height(p.x, -p.y) + p.h;
      }
      p.age += dt;
      if (p.age > p.life) {
        p.on = false;
        this.a.setW(i, 0);
        return;
      }
      alive++;
      const d = g.way(p.x, p.y);
      if (d) {
        const k = 1 - Math.exp(-dt * 3.2);
        p.dx += (d[0] - p.dx) * k;
        p.dy += (d[1] - p.dy) * k;
      }
      const v = 2.5 + 1.1 * Math.sin(t * 1.3 + s * 9) * 0.6 + 0.8 * s;
      const sway = 0.55 * Math.sin(t * 2.4 + s * 40);
      p.x += (p.dx * v - p.dy * sway) * dt;
      p.y += (p.dy * v + p.dx * sway) * dt;
      const floor = g.ground.height(p.x, -p.y);
      p.z +=
        (Math.max(floor, -0.1) +
          p.h +
          0.22 * Math.sin(t * 1.9 + s * 21) -
          p.z) *
        (1 - Math.exp(-dt * 2.4));
      const size =
        1.55 * soft(p.age / 0.5) * (1 - soft((p.age - p.life + 1) / 1));
      this.a.setXYZW(i, p.x, p.y, p.z, size);
      this.b.setXYZW(
        i,
        t * (1.6 + s) + s * 6,
        t * (2.1 - s) + s * 11,
        t * 1.3 + s * 5,
        s,
      );
    });
    this.flock.geometry.instanceCount = this.each.length;
    this.a.needsUpdate = this.b.needsUpdate = true;
    if (!alive) {
      this.gust = null;
      this.flock.geometry.instanceCount = 0;
    }
  }

  // ---- his name, standing behind the house
  name(font) {
    const map = drawn(4096, 1024, (g, w) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, 1024);
      g.fillStyle = "#fff";
      g.font = `900px ${font}`;
      const s = [..."SAKIF"];
      const gap = 120;
      const each = s.map((c) => g.measureText(c).width);
      let x = (w - each.reduce((a, b) => a + b, 0) - gap * (s.length - 1)) / 2;
      s.forEach((c, i) => {
        g.fillText(c, x, 860);
        x += each[i] + gap;
      });
    });
    this.letters = new THREE.Mesh(
      new THREE.PlaneGeometry(27, 6.75),
      new THREE.ShaderMaterial({
        vertexShader: S.nameV,
        fragmentShader: S.nameF,
        uniforms: {
          map: { value: map },
          show: { value: 0 },
          eve: this.world.u.eve,
        },
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.letters.layers.set(1);
    this.letters.frustumCulled = false;
    this.letters.renderOrder = -5;
    this.letters.visible = false;
    this.world.scene.add(this.letters);
    this.trash.push(map, this.letters.material);
  }

  /** Puts his name into the sky of a picture taken from one place to another. */
  lay(from, to, far, right, up, wide) {
    const l = this.letters;
    l.position.copy(from);
    l.up.set(0, 1, 0);
    l.lookAt(from.clone().multiplyScalar(2).sub(to));
    l.translateX(right).translateY(up).translateZ(-far);
    l.scale.setScalar(wide / 27);
  }

  /** How strongly his name shows, 0 to 1. */
  title(k) {
    this.letters.visible = k > 0.005;
    this.letters.material.uniforms.show.value = k;
  }

  update(t, dt) {
    const s = this.swing;
    s.v += (-38 * s.a - 1.5 * s.v) * dt;
    s.a += s.v * dt;
    s.w += (-26 * (s.b - s.a * 0.6) - 0.9 * s.w) * dt;
    s.b += s.w * dt;
    if (this.held === null) s.u += (-26 * s.c - 1.1 * s.u) * dt;
    else s.u = dt > 0 ? (this.held - s.c) / dt : 0;
    s.c += s.u * dt;
    const air = 0.012 * Math.sin(t * 0.9) + 0.008 * Math.sin(t * 1.7 + 1);
    // in his hands it moves with them alone
    const free = this.held === null ? 1 : 0;
    this.still += (free - this.still) * (1 - Math.exp(-dt * 14));
    this.rope[0].rotation.set(s.a * 0.5, s.a * 0.35 - s.c * 0.3, 0);
    this.rope[1].rotation.set(
      (s.b * 0.5 + air) * this.still,
      (s.b * 0.3 + air * 0.6) * this.still - s.c,
      0,
    );
    this.drift(t, dt);
  }

  dispose() {
    for (const x of this.trash) x.dispose();
  }
}
