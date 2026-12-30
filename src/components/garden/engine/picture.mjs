// From the drawn scene to what is on screen: water, sunlit haze, glow, soft
// focus and the film look of the first picture.
import * as THREE from "three";
import * as S from "./shaders.mjs";

const NEAR = 0.1;
const FAR = 200;
const v = (value) => ({ value });

export class Picture {
  constructor(renderer, world, meta, numbers, { samples = 4 } = {}) {
    this.R = renderer;
    this.world = world;
    const target = (o = {}) =>
      new THREE.WebGLRenderTarget(4, 4, {
        type: THREE.HalfFloatType,
        depthBuffer: false,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        ...o,
      });
    this.main = target({ depthBuffer: true, samples });
    this.main.depthTexture = new THREE.DepthTexture(
      4,
      4,
      THREE.UnsignedIntType,
    );
    this.mirror = target({ depthBuffer: true });
    this.fog = target();
    this.hdr = target();
    this.soft = target();
    this.down = [0, 1, 2, 3, 4].map(() => target());
    this.up = [0, 1, 2, 3].map(() => target());
    world.pond.material.uniforms.refl.value = this.mirror.texture;

    const lut = new THREE.Data3DTexture(
      new Uint8Array(numbers.lut),
      40,
      40,
      40,
    );
    lut.minFilter = lut.magFilter = THREE.LinearFilter;
    lut.needsUpdate = true;
    this.lut = lut;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.flat = new THREE.Scene();
    this.flat.add(this.quad);
    this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const pass = (fragmentShader, uniforms) =>
      new THREE.ShaderMaterial({
        vertexShader: S.fsV,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
    const { depthTexture } = this.main;
    this.m = {
      fog: pass(S.fogF, {
        tD: v(depthTexture),
        inv: v(new THREE.Matrix4()),
        cam: v(new THREE.Vector3()),
        vis: v(world.vis),
        visA: world.u.visA,
        visB: world.u.visB,
        frame: v(0),
        sun: v(new THREE.Vector3(7.3, 5.6, 4.1)),
        amb: v(new THREE.Vector3(0.065, 0.11, 0.19)),
        more: v(1),
        eve: world.u.eve,
      }),
      join: pass(S.combineF, {
        tS: v(this.main.texture),
        tF: v(this.fog.texture),
        tD: v(depthTexture),
        fpx: v(new THREE.Vector2()),
        near: v(NEAR),
        far: v(FAR),
      }),
      blur: pass(S.blurF, {
        t: v(this.hdr.texture),
        tD: v(depthTexture),
        px: v(new THREE.Vector2()),
        near: v(NEAR),
        far: v(FAR),
        focus: v(3),
        wide: v(0),
        all: v(0),
      }),
      down: pass(S.downF, {
        t: v(null),
        px: v(new THREE.Vector2()),
        first: v(0),
      }),
      up: pass(S.upF, { a: v(null), b: v(null), px: v(new THREE.Vector2()) }),
      out: pass(S.outF, {
        t: v(this.hdr.texture),
        bl: v(this.up[0].texture),
        lut: v(lut),
        frame: v(0),
        vig: v(0.66),
        asp: v(1),
        dim: v(1),
        warm: v(0),
        mist: v(0),
        now: v(0),
        cloud: v(new THREE.Vector3(1, 1, 1)),
        glow: v(0.064),
        cool: v(0),
        hush: v(0),
      }),
    };
    this.mirrored = new THREE.PerspectiveCamera();
    this.mirrored.matrixAutoUpdate =
      this.mirrored.matrixWorldAutoUpdate = false;
    // the water lies ten centimetres below zero
    this.flip = new THREE.Matrix4().makeScale(1, -1, 1).setPosition(0, -0.2, 0);
    this.pond = new THREE.Sphere(new THREE.Vector3(0.2, -0.1, 0.6), 6.6);
    this.frustum = new THREE.Frustum();
    this.pv = new THREE.Matrix4();
    /** Another place than the garden: its air is its own, and maybe its floor mirrors. */
    this.place = null;
    /** Soft focus: { focus, wide, all }, in metres and in pixels at 1080 lines. */
    this.lens = { focus: 3, wide: 0, all: 0 };
    this.frame = 0;
  }

  size(w, h) {
    w = Math.max(2, Math.floor(w));
    h = Math.max(2, Math.floor(h));
    this.w = w;
    this.h = h;
    this.main.setSize(w, h);
    this.hdr.setSize(w, h);
    this.soft.setSize(w, h);
    this.mirror.setSize(w >> 1, h >> 1);
    this.fog.setSize(w >> 1, h >> 1);
    let a = w;
    let b = h;
    this.down.forEach((t, i) => {
      a = Math.max(2, a >> 1);
      b = Math.max(2, b >> 1);
      t.setSize(a, b);
      if (i < 4) this.up[i].setSize(a, b);
    });
    this.m.out.uniforms.asp.value = w / h;
  }

  pass(material, to) {
    this.quad.material = material;
    this.R.setRenderTarget(to);
    this.R.render(this.flat, this.eye);
  }

  /** What the water shows. him: his mirror image too, when he is near it. */
  reflect(camera, him) {
    const { R, world, mirror, mirrored } = this;
    this.frustum.setFromProjectionMatrix(
      this.pv.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    const { place } = this;
    if (place ? !place.mirrors : !this.frustum.intersectsSphere(this.pond))
      return;
    // what mirrors: the water, ten centimetres below zero, or a floor at zero
    this.flip.setPosition(0, place ? 0 : -0.2, 0);
    const { u } = world;
    u.clip.value = 1;
    u.shOn.value = 0;
    u.footOn.value = 0;
    mirrored.projectionMatrix.copy(camera.projectionMatrix);
    mirrored.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirrored.matrixWorld.multiplyMatrices(this.flip, camera.matrixWorld);
    mirrored.matrixWorldInverse.copy(mirrored.matrixWorld).invert();
    R.setRenderTarget(mirror);
    R.clear();
    if (him) him.visible = false;
    R.render(world.scene, mirrored);
    if (him) {
      // in a mirror front and back of every face change places
      him.visible = true;
      const gl = R.getContext();
      const front = gl.frontFace;
      const others = world.scene.children.filter(
        (o) => o !== him && !o.isLight && o.visible,
      );
      for (const o of others) o.visible = false;
      gl.frontFace = (mode) => front.call(gl, mode === gl.CW ? gl.CCW : gl.CW);
      R.state.reset();
      gl.frontFace(gl.CCW);
      mirrored.layers.enable(1);
      R.setRenderTarget(mirror);
      const shadows = R.shadowMap.autoUpdate;
      R.shadowMap.autoUpdate = false;
      R.render(world.scene, mirrored);
      R.shadowMap.autoUpdate = shadows;
      mirrored.layers.disable(1);
      gl.frontFace = front;
      R.state.reset();
      for (const o of others) o.visible = true;
    }
    u.clip.value = 0;
    u.shOn.value = 1;
    u.footOn.value = 1;
  }

  /** @param to  a render target, or null for the screen */
  draw(camera, him, to = null) {
    const { R, world, main, fog, hdr, m } = this;
    this.frame = (this.frame + 1) % 4096;
    world.u.grain.value = this.frame % 64;
    this.reflect(camera, him);
    world.u.res.value.set(main.width, main.height);
    const { place } = this;
    (place ?? world).see?.(camera);
    R.setRenderTarget(main);
    R.clear();
    R.render(world.scene, camera);
    this.info = { tris: R.info.render.triangles, calls: R.info.render.calls };

    const air = place?.fog ?? m.fog;
    air.uniforms.tD.value = main.depthTexture;
    air.uniforms.inv.value.multiplyMatrices(
      camera.matrixWorld,
      camera.projectionMatrixInverse,
    );
    air.uniforms.cam.value.copy(camera.position);
    air.uniforms.frame.value = this.frame % 8;
    this.pass(air, fog);
    m.join.uniforms.fpx.value.set(1 / fog.width, 1 / fog.height);
    this.pass(m.join, hdr);

    let from = hdr;
    const { focus, wide, all } = this.lens;
    if (wide > 0.2 || all > 0.2) {
      const k = this.h / 1080;
      const b = m.blur.uniforms;
      b.px.value.set(1 / this.w, 1 / this.h);
      b.focus.value = focus;
      b.wide.value = wide * k;
      b.all.value = all * k;
      this.pass(m.blur, this.soft);
      from = this.soft;
    }
    this.down.forEach((d, i) => {
      const s = i ? this.down[i - 1] : from;
      m.down.uniforms.t.value = s.texture;
      m.down.uniforms.px.value.set(1 / s.width, 1 / s.height);
      m.down.uniforms.first.value = i ? 0 : 1;
      this.pass(m.down, d);
    });
    for (let i = 3; i >= 0; i--) {
      const s = i === 3 ? this.down[4] : this.up[i + 1];
      m.up.uniforms.a.value = this.down[i].texture;
      m.up.uniforms.b.value = s.texture;
      m.up.uniforms.px.value.set(1 / s.width, 1 / s.height);
      this.pass(m.up, this.up[i]);
    }
    m.out.uniforms.t.value = from.texture;
    m.out.uniforms.frame.value = this.frame;
    this.pass(m.out, to);
  }

  dispose() {
    for (const t of [
      this.main,
      this.mirror,
      this.fog,
      this.hdr,
      this.soft,
      ...this.down,
      ...this.up,
    ])
      t.dispose();
    this.main.depthTexture.dispose();
    this.lut.dispose();
    this.quad.geometry.dispose();
    for (const m of Object.values(this.m)) m.dispose();
  }
}
