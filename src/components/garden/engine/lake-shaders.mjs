// What the graphics card is told about the lake: its sky, its water, the war
// machine in it, and what splashes and burns there.
import {
  EMBER,
  FAR_AIR,
  LAMP,
  LENS,
  LIVE_LIGHT,
  NOISE,
  SHADE,
} from "./shaders.mjs";

/**
 * The night and all that is far off. The picture was taken at `from`; a second,
 * small one says how far off everything in it is, so that hills, shores and
 * lights move rightly against each other as one goes about. Where there is
 * nothing in it is the sky: there the moon and the stars are drawn.
 * There are two of them, one from the middle of the lake and one from its bank;
 * bank says how much of the second one is seen.
 */
export const nightF = /* glsl */ `
uniform sampler2D map, mask, farMap, map1, mask1, farMap1, air; uniform float M, M1, bank, airM, time, clip; uniform vec2 view; uniform vec3 from, from1, sunW; varying vec3 vD; ${NOISE} ${FAR_AIR}
float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 stars(vec3 d) {
  vec3 q = d * 170., i = floor(q), f = fract(q) - .5; float r = h3(i); if (r < .986) return vec3(0.);
  vec3 o = (vec3(h3(i + 3.1), h3(i + 7.7), h3(i + 11.3)) - .5) * .6; float b = h3(i + 5.9);
  return mix(vec3(.70, .80, 1.), vec3(1., .86, .70), h3(i + 2.2)) * smoothstep(.16, .0, length(f - o)) * (.12 + 1.1 * b * b * b) * (.82 + .18 * sin(time * (1. + 3. * b) + r * 4000.));
}
vec2 at(vec3 x) { return vec2(atan(x.x, -x.z) / 6.2831853 + .5, clamp((degrees(asin(clamp(x.y, -1., 1.))) - view.x) / (view.y - view.x), .003, .997)); }
vec3 sky(vec3 d) {
  vec3 c = pow(textureLod(air, at(d), 0.).rgb, vec3(2.6)) * airM; float m = dot(d, sunW), a = acos(min(m, 1.)) / .0262; // the moon: three degrees wide
  vec3 u = normalize(cross(vec3(0., 1., 0.), sunW)), w = cross(sunW, u); vec2 p = vec2(dot(d, u), dot(d, w)) / .0262;
  float sea = smoothstep(.42, .72, vn(p * 1.7 + 3.1) * .6 + vn(p * 4.1 + 8.) * .3 + vn(p * 11.) * .1), disc = smoothstep(1.03, .97, a);
  c += stars(d) * smoothstep(.03, .30, d.y) * (1. - disc) * smoothstep(.9, .5, dot(c, vec3(.6))) * .9;
  return mix(c, vec3(1.55, 1.72, 1.95) * mix(1., .50, sea) * (1. - .22 * a * a), disc) + vec3(.55, .68, .90) * (.30 * exp(-max(a - .9, 0.) * 1.5) + .055 * exp(-max(a - .9, 0.) * .22)) * (1. - disc);
}
// how far behind what the picture shows there a point is, in parts of that distance: it all hangs on one unbroken cloth
float behind(sampler2D farMap, vec3 p) { return length(p) / (64. * exp2(textureLod(farMap, at(normalize(p)), 0.).r)) - 1.; }
vec3 paint(sampler2D map, float M, vec2 u) { return pow(textureLod(map, u, 0.).rgb, vec3(2.6)) * M; }
// along the ray: where it goes through the cloth it sees what is there. If that's only sky between the trees, or a thing that is much
// further off than the cloth, it goes on, and comes back to it if there's nothing else
// who flies would look over the hills: so what is far off rises with him, as if it were further and larger than it was painted
float rises(float high, float s) { return (min(high, 8.) - high) * smoothstep(45., 170., s); }
// and where it was water in the picture he sees its far shore instead
vec3 along(vec3 o, vec3 d, float s, float high) { vec3 p = o + d * s; p.y += rises(high, s); if (high > 8.) p.y = max(p.y, mix(-1e3, .006, smoothstep(8., 9.5, high) * step(50., s)) * s); return p; }
vec4 land(sampler2D map, sampler2D mask, sampler2D farMap, float M, vec3 from, vec3 d, out float far) {
  vec3 o = cameraPosition - from, c = vec3(0.); vec4 kept = vec4(0.), own = vec4(0.); float A = 0., further = 0.; far = 0.;
  float high = o.y + from.y, wet = d.y < -.0002 ? -high / d.y : 1e6;
  if (high > 8. && wet < 1e5) for (int i = 0; i < 6; i++) wet = mix(wet, -(high + rises(high, wet)) / d.y, .6);
  if (d.y < .75) {
    float s = 5., was = 0., b0 = -1.;
    // seen from under the water, for what it mirrors, it all begins where the ray comes out of it
    if (high < 0.) { s = max(1., -high / max(d.y, .0002)); was = s; s *= 1.04; wet = 1e6; }
    for (int i = 0; i < 34; i++) {
      s = min(s, wet); float b = behind(farMap, along(o, d, s, high));
      if (b > 0. && b0 <= 0.) {
        float a = was, e = s, ba = b0, be = b; for (int j = 0; j < 4; j++) { float m = (a + e) * .5, bm = behind(farMap, along(o, d, m, high)); if (bm > 0.) { e = m; be = bm; } else { a = m; ba = bm; } }
        e = mix(a, e, clamp(ba / min(ba - be, -1e-6), 0., 1.)); vec2 u = at(normalize(along(o, d, e, high))), m = textureLod(mask, u, 0.).rg; float mine = textureLod(mask, u, 0.).b; if (mine > .25 && own.a < .5) own = vec4(paint(map, M, u), 1.);
        if (m.g < .155) { c += (1. - A) * m.r * paint(map, M, u); A += (1. - A) * m.r; if (far == 0. && m.r > .5) far = e; if (A > .97) break; }
        else if (further == 0.) { kept = vec4(paint(map, M, u) * m.r, m.r); further = e * exp2(3. * m.g); }
      }
      if (s >= wet) break; b0 = b; was = s; s *= 1.135;
    }
    c += (1. - A) * kept.rgb; A += (1. - A) * kept.a; if (far == 0. && kept.a > .5) far = further;
  }
  if (A < .97 && d.y < -.0005 && far == 0.) { far = wet; c += (1. - A) * paint(map, M, at(normalize(along(o, d, far, high)))); A = 1.; }
  // where the page has its own ground the picture leaves it out: at its edges the ground is mixed in, not the sky
  if ((A > .02 || high > 9.) && A < .97 && own.a > .5) { if (far == 0.) far = 150.; c += (1. - A) * own.rgb; A = 1.; }
  return vec4(c, A);
}
void main() {
  vec3 d = normalize(vD), c; float far = 0., far1 = 0.; vec4 l = vec4(0.);
  if (bank < .999) l = land(map, mask, farMap, M, from, d, far);
  if (bank > .001) { vec4 q = land(map1, mask1, farMap1, M1, from1, d, far1); l = mix(l, q, bank); if (bank > .5) far = far1; }
  c = l.rgb; if (clip > .5 && far > 0.) { vec4 h = farAir(d, far, sunW); c = mix(c, h.rgb * l.a, h.a); }
  if (l.a < .97) c += (1. - l.a) * sky(d);
  // how far off it is, for the haze: it lies on this as on everything else. The water in the picture stays under the real one
  float deep = far * 1.05 + .6; if (d.y < -.0005 && cameraPosition.y + d.y * far < .08 + far * .002) deep = max(deep, -cameraPosition.y / d.y * 1.03 + 1.);
  float z = min(deep, 190.) * dot(d, -vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z)); gl_FragDepth = far > 0. ? clamp((200. / 199.9) * (1. - .1 / max(z, .2)), 0., .9999999) : 1.;
  gl_FragColor = vec4(c, 1.);
}`;

/**
 * What stands behind the bank: plain shapes, coloured by pictures taken from the bank. kind: 0 the ground, from the pictures of the
 * distance; 1 what stands behind and 3 what stands in front of it, each from its own half of the second picture; 2 blossoms there,
 * of which only the flowers are seen; 4 the hall on the hill, which has a picture of its own for whoever is out on the lake; 5 the
 * firs along the other shores, as they look from the middle of the lake.
 */
export const bankV =
  "attribute float kind; varying vec3 vW; varying float vK; void main() { vW = position; vK = kind; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }";
export const bankF = /* glsl */ `
uniform sampler2D map, map1, side, hall, shore; uniform float M, M1, sideM, bank, clip, low; uniform vec3 from, from1, sunW; uniform vec2 view, az, el; uniform vec4 hallAt; uniform vec2 shoreAt; varying vec3 vW; varying float vK; ${NOISE} ${FAR_AIR}
vec2 seen(vec3 p) { vec3 x = normalize(p); return degrees(vec2(atan(x.x, -x.z), asin(clamp(x.y, -1., 1.)))); }
vec3 paint(sampler2D map, float M, vec2 q) { return pow(textureLod(map, vec2(q.x / 360. + .5, clamp((q.y - view.x) / (view.y - view.x), .003, .997)), 0.).rgb, vec3(2.6)) * M; }
void main() {
  if (clip > .5 && vW.y < low) discard;
  vec3 r = vW - cameraPosition, c = vec3(0.); vec2 q = seen(vW - from1); float l = length(r), o = 1.;
  if (vK < .5) {
    if (bank < .999) c = paint(map, M, seen(vW - from));
    if (bank > .001) c = mix(c, paint(map1, M1, q), bank);
    // close by the ground is finer than the picture of it
    c *= 1. + (.26 * vn(vW.xz * 1.3) + .3 * vn(vW.xz * 5.1) - .28) * smoothstep(70., 12., l);
  } else if (vK > 4.5) {
    q = seen(vW - from); c = pow(textureLod(shore, vec2(q.x / 360. + .5, clamp((q.y - shoreAt.x) / (shoreAt.y - shoreAt.x), .003, .997)), 0.).rgb, vec3(2.6)) * sideM;
  } else {
    vec4 t = textureLod(side, vec2(clamp(mod(q.x - az.x, 360.) / az.y, .001, .999), clamp((q.y - el.x) / (el.y - el.x), .004, .996) * .5 + (vK > 1.5 && vK < 3.5 ? 0. : .5)), 0.); c = pow(t.rgb, vec3(2.6)) * sideM;
    if (vK > 3.5 && bank < .999) { vec2 h = (seen(vW - from) - hallAt.xz) / vec2(hallAt.y, hallAt.w - hallAt.z); c = mix(pow(textureLod(hall, clamp(h, .002, .998), 0.).rgb, vec3(2.6)) * sideM, c, bank); }
    if (vK > 1.5 && vK < 2.5) { o = clamp((t.a - .5) / max(fwidth(t.a), .02) + .5, 0., 1.); if (o < .05) discard; }
  }
  if (clip > .5) { vec4 h = farAir(r, l, sunW); c = mix(c, h.rgb, h.a); }
  gl_FragColor = vec4(c, o);
}`;

/**
 * How the water swings: r is how high it stands, g how high it stood just
 * before, b how much it foams. a: what stirs it, where, how thick and how far
 * it lifts it; b: which way that goes and how much foam it makes.
 */
export const rippleF = /* glsl */ `
uniform sampler2D was; uniform vec2 px, shift; uniform float k, damp, fade; uniform vec4 a[MANY], b[MANY]; uniform int many; varying vec2 vUv;
vec4 t(vec2 u) { return u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. ? vec4(0.) : texture2D(was, u); }
void main() {
  vec2 u = vUv + shift; vec4 c = t(u), l = t(u - vec2(px.x, 0.)), r = t(u + vec2(px.x, 0.)), d = t(u - vec2(0., px.y)), e = t(u + vec2(0., px.y));
  float lap = l.r + r.r + d.r + e.r - 4. * c.r, h = c.r + (c.r - c.g) * damp + lap * k, f = mix(c.b, (l.b + r.b + d.b + e.b) * .25, .10) * fade;
  for (int i = 0; i < MANY; i++) {
    if (i >= many) break; vec2 q = (vUv - a[i].xy) / a[i].z; float g = exp(-dot(q, q));
    h += g * (a[i].w + dot(q, b[i].xy)); f += g * b[i].z * (.5 + smoothstep(-.6, .8, dot(q, b[i].xy) * 40.));
  }
  f += max(0., abs(lap) * 4. - .22) * .10; vec2 w = smoothstep(vec2(0.), vec2(.07), min(vUv, 1. - vUv)); h *= mix(.90, .9992, w.x * w.y); if (!(abs(h) < 3.)) h = 0.; if (!(f < 9.)) f = 0.;
  gl_FragColor = vec4(clamp(h, -.9, .9), c.r, min(f, 1.), 0.);
}`;

export const lakeV = /* glsl */ `
uniform sampler2D sim; uniform vec3 mid; uniform float lift; uniform mat4 shMat; varying vec3 vW; varying float vH; varying vec4 vSh;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.); vec2 u = (w.xz - mid.xy) / mid.z + .5; vH = 0.;
  if (lift > .5) { vec2 e = smoothstep(vec2(0.), vec2(.10), min(u, 1. - u)); vH = textureLod(sim, u, 0.).r * e.x * e.y; w.y += vH; }
  vW = w.xyz; vSh = shMat * w; gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const lakeF = /* glsl */ `
uniform sampler2D refl, sim; uniform vec2 res, px; uniform vec3 mid, deep, crest, foamC, sunTone; uniform vec4 hull, koi; uniform vec2 koiK; uniform float time, lift; varying vec3 vW; varying float vH; varying vec4 vSh;
#include <packing>
uniform sampler2D sunMap, shMap; uniform mat4 sunMat; uniform vec3 sunW; ${NOISE}
float open_(vec3 w) { vec3 p = (sunMat * vec4(w, 1.)).xyz; if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) return 1.; return step(p.z, unpackRGBAToDepth(texture2D(sunMap, p.xy)) + .0015); }
#ifdef FIRES
uniform vec4 fires[FIRES]; ${LAMP}
#endif
vec2 wave(vec2 p, vec2 d, float f, float s, float a) { return d * cos(dot(p, d) * f + time * s) * a; }
void main() {
  // none of it inside the boat: hull has where that is and the way it points
  vec2 to = vW.xz - hull.xy; to = vec2(dot(to, hull.zw), to.x * hull.w - to.y * hull.z);
  if (to.x > -2.67 && to.x < 1.9 && abs(to.y) < .4905 + to.x * (-.0403 + to.x * (-.0565 + to.x * (-.01283 + to.x * (.000216 + to.x * .000872))))) discard;
  vec2 p = vW.xz, u = (p - mid.xy) / mid.z + .5; vec2 e = min(u, 1. - u); bool in_ = min(e.x, e.y) > .003; if (lift < .5 && in_) discard;
  vec3 E = cameraPosition - vW; float far = length(E); E /= far; float fine = exp(-far * .035), some = exp(-far * .012);
  // the wind lies on it in patches; between them it is as smooth as oil
  float calm = .22 + 1.15 * smoothstep(.30, .75, vn(p * .045 + vec2(time * .035, -time * .02)) * .65 + vn(p * .13 - time * .04) * .35);
  vec2 g = wave(p, vec2(.96, .28), .55, .85, .011) + wave(p, vec2(-.42, .91), .88, 1.1, .012) + wave(p, vec2(.31, -.95), 1.7, 1.7, .016) * some + wave(p, vec2(.7, .71), 3.1, 2.4, .016) * some;
  g += (vec2(vn(p * 2.1 + time * .5), vn(p * 2.1 + 7.3 - time * .45)) - .5) * .085 * some + (vec2(vn(p * 6.3 + time * .9), vn(p * 6.3 + 3.1 - time * .8)) - .5) * .075 * fine; g *= calm;
  float f = 0., sh = 1.;
  if (lift > .5) {
    vec2 w = smoothstep(vec2(0.), vec2(.10), e); float o = px.x * 1.5; vec4 s = texture2D(sim, u); f = s.b * w.x * w.y;
    g += vec2(texture2D(sim, u + vec2(o, 0.)).r - texture2D(sim, u - vec2(o, 0.)).r, texture2D(sim, u + vec2(0., o)).r - texture2D(sim, u - vec2(0., o)).r) / (2. * o * mid.z) * w.x * w.y;
  }
  vec3 N = normalize(vec3(-g.x, 1., -g.y)); float c = max(dot(N, E), 0.), F = .022 + .978 * pow(1. - c, 5.);
  // what it mirrors: the picture seen from below, pulled about by the waves and drawn out towards the lens
  vec2 q = (viewMatrix * vec4(N.x, 0., N.z, 0.)).xy * vec2(.62, .95), v = gl_FragCoord.xy / res + q * (1. - .35 * some); float j = hash(gl_FragCoord.xy + fract(time) * 61.) - .5, long_ = .006 + .020 * calm * (1. - .5 * fine); vec3 R = vec3(0.);
  for (int i = 0; i < 7; i++) { float t = (float(i) - 3. + j) / 3.; R += texture2D(refl, clamp(v + vec2(0., t * long_), .002, .998)).rgb; }
  R /= 7.; R *= 1. + .5 * smoothstep(.25, 1.2, max(R.r, max(R.g, R.b)));
  // the moon in a thousand pieces
  vec3 y = vSh.xyz / vSh.w; float lit = open_(vW + vec3(0., .1, 0.)); if (min(y.x, y.y) > 0. && max(y.x, y.y) < 1.) lit *= step(min(y.z, .999), unpackRGBAToDepth(texture2D(shMap, y.xy)) + .002); vec2 k = p * 9.; vec2 b = (vec2(vn(k + time * 1.3), vn(k + 9.1 - time * 1.2)) - .5) * .20 * (.35 + .65 * calm) * mix(1., .55, fine);
  float m = max(dot(reflect(-E, normalize(vec3(N.x + b.x, 1., N.z + b.y))), sunW), 0.), glit = (pow(m, 700.) * 9. + pow(m, 90.) * .34 + pow(m, 12.) * .020) * lit;
  vec3 body = mix(deep, crest, clamp(.16 + vH * 1.1 + length(g) * .55, 0., 1.)); vec3 col = R * F * 1.12 + body * (1. - F) + sunTone * glit;
  if (f > .01) { // foam: white where it is fresh, then torn, then gone
    vec2 k2 = p + g * .8; float t1 = vn(k2 * 1.3), t2 = vn(k2 * 3.7 + time * .10), t3 = vn(k2 * 9.5 - time * .16), t4 = vn(k2 * 22.), web = 1. - abs(t2 * 2. - 1.) * .75 - abs(t3 * 2. - 1.) * .35, t = web * .62 + t1 * .25 + t4 * .18, a = smoothstep(.95 - f * 1.05, 1.32 - f * .95, t + f * .35) * min(1., f * 3.); a *= .80; vec3 w = foamC * (.10 + .22 * t4 + .55 * lit * max(dot(N, sunW), 0.));
#ifdef FIRES
    for (int i = 0; i < FIRES; i++) { vec3 d = fires[i].xyz - vW; w += lamp(fires[i].w) * .12 / (1. + dot(d, d) * .5); }
#endif
    col = mix(col, w, a);
  }
  if (koiK.x > .001) { // something of light swims under it: koi has where, and which way; koiK how bright, and the beat of its tail
    vec2 s = p - E.xz * .75 / sqrt(1. - .5625 * (1. - E.y * E.y)) * .38 + g * .8 - koi.xy, a = vec2(dot(s, koi.zw), dot(s, vec2(-koi.w, koi.z)));
    a.y += .17 * sin(a.x * 2.6 + koiK.y) * smoothstep(.5, -1.1, a.x); float y_ = abs(a.y), x = (a.x - .12) / .82, w = .20 * sqrt(max(0., 1. - x * x)) * (1. - .35 * smoothstep(.3, -.8, a.x)) + .17 * smoothstep(-.60, -1.05, a.x);
    float d = min(length(vec2(y_, max(a.x - .92, 0.) * 1.6)) - w, length(vec2((a.x - .36 + (y_ - .2) * 1.1) * 1.9, y_ - .27)) - .10), body_ = smoothstep(.06, -.04, d) * smoothstep(-1.02, -.94, a.x + y_ * .9), back = smoothstep(-.02, -.14, d) * smoothstep(.36, .62, vn(a * 4.6 + 3.));
    col += koiK.x * (1. - F) * (body_ * (vec3(1., .40, .09) + vec3(.9, .66, .36) * back) + vec3(1., .44, .11) * .15 * exp(-dot(s, s) * .9));
  }
  gl_FragColor = vec4(col, 1.);
}`;

/**
 * Drops and spray. iP: where and when it began; iV: which way, and how long it
 * lives; iS: how large, what (0 a drop, 1 mist, 2 an ember, 3 a sheet of water
 * that tears into drops), and a number of its own.
 */
export const sprayV = /* glsl */ `
attribute vec4 iP, iV; attribute vec3 iS; uniform float now; varying vec2 vP; varying float vA, vK, vS, vY, vT;
void main() {
  vY = 1.; vS = iS.z; float t = now - iP.w, l = iV.w, s = t / l; vT = s; vK = iS.y; vP = position.xy; if (t < 0. || s >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  bool mist = iS.y > .5 && iS.y < 1.5, ember = iS.y > 1.5 && iS.y < 2.5, sheet = iS.y > 2.5; float d = mist ? 1.6 : ember ? 1.1 : sheet ? .7 : .25, g = mist ? .5 : ember ? -1.6 : 9.8, k = (1. - exp(-d * t)) / d;
  vec3 v = iV.xyz * exp(-d * t) - vec3(0., g * t, 0.), p = iP.xyz + iV.xyz * k - vec3(0., .5 * g * t * t, 0.);
  if (ember) p += .35 * vec3(sin(t * 2.1 + iS.z * 40.), 0., cos(t * 1.7 + iS.z * 23.)) * t;
  if (!mist && !ember && p.y < (sheet ? -iS.x : 0.)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float r = iS.x * (mist ? .5 + 2.2 * sqrt(s) : sheet ? .55 + 1.1 * s : 1.); vA = mist ? smoothstep(0., .12, s) * (1. - s) * (1. - s) : ember ? (1. - s) * (.6 + .4 * sin(t * 19. + iS.z * 90.)) : 1. - smoothstep(.7, 1., s);
  vec4 q = viewMatrix * vec4(p, 1.); vec3 w = (viewMatrix * vec4(v, 0.)).xyz; float far = max(0., -q.z); r = max(r, far * .0010);
  vec2 o; if (mist) { float a = iS.z * 6.28 + t * .3; o = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * r; }
  else { float n = length(w.xy); vec2 y = n > .01 ? w.xy / n : vec2(0., 1.); o = vec2(y.y, -y.x) * position.x * r + y * position.y * (r + n * (ember ? .012 : sheet ? .045 : .016)); }
  q.xy += o; vY = (p.y + dot(viewMatrix[1].xy, o)) / r; gl_Position = projectionMatrix * q;
}`;
export const sprayF = /* glsl */ `
uniform vec3 cold; varying vec2 vP; varying float vA, vK, vS, vY, vT; ${NOISE}
void main() {
  float r = dot(vP, vP); if (r > 1.) discard; float e = 1. - r;
  if (vK > 2.5) { // full of holes from the start, and more and more of them
    vec2 u = vP + vS * 31.; float n = vn(u * 3.1) * .42 + vn(u * 7.3 + 5.) * .34 + vn(u * 16.) * .24, h = .30 + .42 * vT + r * .22, a = smoothstep(h, h + .10, n) * vA * (.55 - .2 * vT) * smoothstep(-.1, .3, vY);
    if (a < .01) discard; gl_FragColor = vec4(cold * (.75 + .9 * smoothstep(h + .05, h + .3, n)) * a, a); return;
  }
  if (vK > 1.5) { gl_FragColor = vec4(vec3(3.4, 1.05, .16) * e * vA, e * vA * .5); return; }
  if (vK > .5) { float n = vn(vP * 1.6 + vS * 37.) * .6 + vn(vP * 3.9 - vS * 19.) * .4, a = smoothstep(.0, .75, e * 1.25 - (1. - n) * .85) * vA * .12 * smoothstep(0., .7, vY); gl_FragColor = vec4(cold * a * .8, a); return; }
  float a = smoothstep(0., .5, e) * vA * .6; gl_FragColor = vec4(cold * a * 1.3, a);
}`;

/** The war machine, seven metres tall: lacquer that has seen weather, steel where it is worn, wet up to where the water stood, and lamps that burn as far as `power`. */
export const titanV = /* glsl */ `
attribute vec4 color; uniform mat4 shMat; centroid varying vec3 vC, vN; varying vec3 vW, vP, vM; varying vec4 vSh; flat varying float vK;
void main() { vC = pow(color.rgb, vec3(2.6)); vK = color.a; vP = position; vM = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vSh = shMat * w; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const titanF = /* glsl */ `
uniform float clip, low, gain, power, envK, tide, damp_, time, hurt, blade; uniform sampler2D envm; uniform vec3 glowC; centroid varying vec3 vC, vN; varying vec3 vP, vM; flat varying float vK; ${SHADE} ${LIVE_LIGHT} ${NOISE} ${EMBER}
#ifdef FIRES
uniform vec4 fires[FIRES]; ${LAMP}
#endif
// one noise laid on from three sides, in the piece's own measure, so that it goes with it
float worn(float s) { vec3 a = abs(vM); a /= a.x + a.y + a.z; vec3 q = vP * s; return vn(q.yz) * a.x + vn(q.xz + 7.) * a.y + vn(q.xy + 13.) * a.z; }
void main() {
  if (clip > .5 && vW.y < low) discard;
  if (vK > .9) { gl_FragColor = vec4(mix(vC, glowC * dot(vC, vec3(.6)), .55) * (.04 + 2.4 * power), 1.); return; }
  vec3 n = normalize(vN), E = normalize(cameraPosition - vW); if (dot(n, E) < 0.) n = -n;
  float metal = vK * 2., a = worn(.55), b = worn(2.6), streak = worn(.18) * .5 + vn(vec2(dot(vP.xz, vec2(3.1, 2.3)), vP.y * .12)) * .5;
  vec3 c0 = vC; float lum = dot(c0, vec3(.3, .55, .15)), chip = smoothstep(.74, .80, a * .55 + b * .45) * (1. - step(.35, metal));
  c0 = mix(c0 * (.72 + .56 * streak), vec3(.15, .15, .16), chip * .85); metal = max(metal, chip * .8); c0 *= 1. - .35 * smoothstep(.55, .85, streak) * (1. - metal); // dirt that ran down, paint that came off
  // where the water stood it is dark and shines; what is higher dries slowly
  float wet = max(smoothstep(.25, -.25, vW.y - tide + (streak - .5) * 1.2), damp_ * smoothstep(.25, .75, streak + .15)), rivulet = damp_ * smoothstep(.62, .80, vn(vec2(dot(vP.xz, vec2(5.3, 4.1)), vP.y * .55 + time * 2.6)));
  wet = clamp(max(wet, rivulet), 0., 1.); c0 *= 1. - .45 * wet * (1. - metal);
  float rough = mix(mix(4.2, 2.8, metal), 1.4, wet), f = pow(1. - max(dot(n, E), 0.), 5.);
  vec3 r = reflect(-E, n); vec2 q = vec2(atan(r.z, r.x) * .15915494 + .5, asin(clamp(r.y, -1., 1.)) * .31830989 + .5); vec3 s = textureLod(envm, q, rough).rgb * envK;
  vec3 col = c0 * lit(n) * gain * (1. - .7 * metal) + s * mix(vec3(.05 + (.45 + .5 * wet) * f + .10 * wet), c0 * 1.9 + .5 * f, metal);
  float h = max(dot(normalize(E + SUNW), n), 0.); col += sunC * sunK * (pow(h, mix(26., 64., max(metal, wet))) * mix(.10, .55, max(metal, wet)) + pow(h, 260.) * wet * 2.2) * step(0., dot(n, SUNW));
  col += lit(vec3(0., 1., 0.)) * pow(1. - max(dot(n, E), 0.), 3.) * (.06 + .4 * c0); // its edges stand out from the dark
  col = inShade(col);
#ifdef FIRES
  for (int i = 0; i < FIRES; i++) { if (abs(fires[i].w) < .001) continue; vec3 d = fires[i].xyz - vW; float l = dot(d, d) + .1; col += lamp(fires[i].w) * (fires[i].w < 0. ? .26 : 1.) * (c0 * .9 + .08) * max(dot(n, d) / sqrt(l), 0.) / (.6 + l * .34); }
#endif
#ifdef BLADE
  if (blade > .001) { float t = blade * smoothstep(4., 60., vP.y) * (.88 + .24 * b); col = mix(col, col * .3, smoothstep(.2, .7, t)) + hot(t); }
#endif
  gl_FragColor = vec4(col + glowC * hurt * (.02 + .7 * f), 1.);
}`;

// What is made of light: gold inside, brighter at its edges, and at the end it
// falls apart into sparks. gone: 0 whole, 1 nothing left.
const LIGHT = /* glsl */ `
uniform float gone, glow, time; uniform vec3 sunW;
float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 shine(vec3 c, vec3 n, vec3 w) {
  vec3 E = normalize(cameraPosition - w); float d = abs(dot(n, E)), f = pow(1. - d, 2.4); if (dot(n, E) < 0.) n = -n;
  return (c * (.26 + .30 * max(n.y, 0.) + .42 * max(dot(n, sunW), 0.)) + c * c * .62 * d * d + vec3(1.5, .52, .09) * f * .8) * (.12 + .50 * glow);
}
float tear(vec3 w) { float n = n3(w * 2.3) * .6 + n3(w * 6.1) * .4; if (n < gone * 1.06 - .03) discard; return smoothstep(.16, .0, n - gone * 1.06 + .03) * step(.001, gone); }`;
/** Its head and its legs, and the carp it was. */
export const goldV = /* glsl */ `
attribute vec4 color; uniform float time, swim; varying vec3 vN, vW, vC; flat varying float vK;
void main() {
  vec3 q = position;
#ifdef CARP
  float k = clamp(.62 - q.x, 0., 1.2); q.z += sin(q.x * 6. + time * 13. * swim) * .11 * k * k;
#endif
  vK = color.a; vC = color.rgb; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(q, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const goldF = /* glsl */ `
uniform float clip; varying vec3 vN, vW, vC; flat varying float vK; ${LIGHT}
void main() {
  if (clip > .5 && vW.y < -.02) discard; float t = tear(vW); vec3 n = normalize(vN);
#ifdef CARP
  vec3 c = shine(mix(vec3(1., .55, .12), vec3(1., .16, .03), smoothstep(.25, .75, vC.r - vC.g)), n, vW) * 1.7;
#else
  vec3 c = vK > 1.5 ? vC * 2.2 : vK > .3 ? vC * (.80 + .45 * sin(time * 9. + vW.x * 3. + vW.y * 5.)) + shine(vC, n, vW) * .5 : shine(vC, n, vW);
#endif
  gl_FragColor = vec4(c + vec3(2.6, 1.2, .3) * t, 1.);
}`;
/** Its body. position: which ring, how far round it (or 0 at the root and 1 at the tip), and what: 0 skin, 1 its crest, 2 and 3 its whiskers. */
export const dragonV = /* glsl */ `
uniform vec4 spine[RINGS]; uniform vec3 back[RINGS]; uniform float time; varying vec3 vN, vW; varying vec2 vU; flat varying float vK; varying float vR;
void main() {
  float r = position.x; int i = int(clamp(floor(r), 0., float(RINGS - 2))); float k = r - float(i); vec4 s = mix(spine[i], spine[i + 1], k); vec3 up = normalize(mix(back[i], back[i + 1], k));
  int a = max(i - 1, 0), b = min(i + 2, RINGS - 1); vec3 t = normalize(spine[a].xyz - spine[b].xyz + 1e-5), x = normalize(cross(up, t)), y = cross(t, x), p; vK = position.z; vR = s.w; float m = r * APART;
  if (vK < .5) { float c = cos(position.y), n = sin(position.y); p = s.xyz + (x * n * .92 + y * (c * 1.06 + .10 * pow(max(c, 0.), 6.))) * s.w; vN = normalize(x * n + y * c); vU = vec2(m, position.y / 6.2831853); }
  else if (vK < 1.5) { float tail = smoothstep(19., 26., m), h = s.w * (.62 + 1.1 * tail) + .34 * tail * step(.001, s.w); p = s.xyz + y * (s.w * .98 + position.y * h) - t * position.y * (h * .9 + .5 * tail); vN = x; vU = vec2(m, position.y); }
  else { float o = vK < 2.5 ? 1. : -1., q = r / 15.5, w = sin(r * .9 - time * 5. + o) * .22 * q; p = s.xyz + t * (1.15 * (1. - q)) + x * o * (.16 + .75 * q + .5 * sin(q * 3.1)) + y * (.05 + .5 * sin(q * 4.) * (1. - q) + w) + x * w * .6; p += (y * (position.y - .5)) * .055 * (1. - q * .8) * step(.001, s.w); vN = x; vU = vec2(q, position.y); if (spine[0].w < .001) p = vec3(0., -99., 0.); }
  vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
export const dragonF = /* glsl */ `
uniform float clip; varying vec3 vN, vW; varying vec2 vU; flat varying float vK; varying float vR; ${LIGHT}
void main() {
  if (vR < .004 || (clip > .5 && vW.y < -.02)) discard; float t = tear(vW); vec3 n = normalize(vN);
  float run = .78 + .75 * pow(.5 + .5 * sin(vU.x * .55 + time * 5.5), 3.); // light runs along it from the head
  if (vK > 1.5) { gl_FragColor = vec4(vec3(1.3, .74, .25) * (1.1 - .7 * vU.x) + vec3(2., 1., .3) * t, 1.); return; }
  if (vK > .5) { float f = fract(vU.x / .46); if (vU.y > 1.02 - f * .88) discard; vec3 c = mix(vec3(1.15, .34, .05), vec3(.9, .07, .015), vU.y); gl_FragColor = vec4(c * (.35 + .75 * run) + vec3(2.6, 1.2, .3) * t, 1.); return; }
  float down = abs(vU.y - .5) * 2.; // 0 under it, 1 on its back
  vec3 c; if (down < .24) { float b = fract(vU.x / .20); c = mix(vec3(1., .70, .30), vec3(.72, .30, .06), smoothstep(.72, 1., b)) * (.75 + .35 * (1. - b)); }
  else { // scales, each lying over the next
    vec2 q = vec2(vU.x / .155, vU.y * 26.); q.y += .5 * mod(floor(q.x), 2.); vec2 f = vec2(fract(q.x), fract(q.y) - .5); float d = length(vec2(f.x, f.y * 1.25)); vec2 id = floor(q);
    if (d > 1.) { d -= .55; } float rim = smoothstep(.62, .96, d), tone = .72 + .5 * h3(vec3(id, 3.)); c = mix(vec3(.80, .27, .022) * tone, vec3(1.35, .80, .24), rim); c *= mix(.28, 1., smoothstep(.0, .42, d)); c = mix(c, vec3(.95, .13, .02) * tone * (.5 + rim), smoothstep(.78, .98, down) * .75);
  }
  gl_FragColor = vec4(shine(c, n, vW) * run + vec3(2.6, 1.2, .3) * t, 1.);
}`;

/** Fire: what a thruster throws out, or what burns in a lantern. kind 0 or 1. */
export const flameV = /* glsl */ `
uniform float time, kind, k, seed; varying vec2 vP; varying float vF;
void main() {
  vP = position.xy; vec4 a = modelMatrix * vec4(0., 0., 0., 1.); vec3 up = kind < .5 ? normalize(mat3(modelMatrix) * vec3(0., 1., 0.)) : vec3(0., 1., 0.); vec3 E = normalize(cameraPosition - a.xyz), x = normalize(cross(up, E)); float s = length(modelMatrix[0].xyz); vF = abs(dot(up, E));
  vec3 p = a.xyz + x * position.x * s * (kind < .5 ? .5 : .62) + up * (position.y * .5 + .5) * s * (kind < .5 ? 2.6 * (.35 + .65 * k) : 1.9);
  gl_Position = k < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
export const flameF = /* glsl */ `
uniform float time, kind, k, seed; uniform vec3 tone; varying vec2 vP; varying float vF; ${NOISE}
void main() {
  float y = vP.y * .5 + .5, x = vP.x;
  if (kind < .5) { float n = vn(vec2(x * 3. + seed, y * 4. - time * 26.)), w = mix(.55, .10, y) * (.8 + .4 * n), a = smoothstep(w, w * .15, abs(x)) * smoothstep(1., .25, y + .25 * n) * smoothstep(0., .06, y); vec3 c = mix(tone, vec3(1.6, 1.7, 1.9), smoothstep(.55, .0, y) * smoothstep(w * .7, 0., abs(x))); gl_FragColor = vec4(c * a * k * 3.2, a * k * .4); return; }
  float n = vn(vec2(x * 2.3 + seed, y * 2.2 - time * 2.4)) * .65 + vn(vec2(x * 5.1 - seed, y * 5. - time * 4.1)) * .35, w = .62 * sqrt(max(y, 0.)) * pow(max(1. - y, 0.), .75) * 2.1, d = abs(x + (n - .5) * .55 * y) / max(w, .02), a = smoothstep(1., .35, d) * smoothstep(.95, .55, y + (n - .5) * .6);
  vec3 c = mix(vec3(1.5, .22, .02), mix(vec3(2.2, .85, .12), vec3(2.6, 1.9, .75), smoothstep(.45, .05, d + y * .5)), smoothstep(.9, .3, d + y * .35)); gl_FragColor = vec4(c * a * k * 1.5, a * k * .55);
}`;
/** Its glow in the damp air. */
export const haloV = /* glsl */ `
uniform float size; varying vec2 vP; void main() { vP = position.xy; vec4 v = viewMatrix * modelMatrix * vec4(0., 0., 0., 1.); v.xy += position.xy * size; v.z += min(.8, size * .2); gl_Position = projectionMatrix * v; }`;
export const haloF = /* glsl */ `
uniform vec3 tone; uniform float k; varying vec2 vP; void main() { float r = length(vP), a = max(0., 1. - r); a = a * a * (.25 + .75 * exp(-r * r * 14.)); gl_FragColor = vec4(tone * a * k, 0.); }`;
void LENS;

/** The boat, its oar and its lantern: their colours are in a picture, how far folds and corners are open in it too. */
export const boatV = /* glsl */ `
attribute vec4 nrm; uniform mat4 shMat; centroid varying vec2 vUv; centroid varying vec3 vN; varying vec3 vW, vP; varying vec4 vSh; flat varying float vK;
void main() { vUv = uv; vP = position; vK = floor(nrm.w * 127. + .5); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vSh = shMat * w; vN = mat3(modelMatrix) * nrm.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const boatF = /* glsl */ `
uniform sampler2D map, envm; uniform float clip, low, gain, envK, glow; centroid varying vec2 vUv; centroid varying vec3 vN; varying vec3 vP; flat varying float vK; ${SHADE} ${LIVE_LIGHT} ${NOISE} ${LENS}
#ifdef FIRES
uniform vec4 fires[FIRES]; ${LAMP}
#endif
void main() {
  if (clip > .5) { if (vW.y < low) discard; } else lens(.4, 1.);
  vec3 a = pow(texture2D(map, vUv).rgb, vec3(2.6)), n = normalize(vN), E = normalize(cameraPosition - vW); if (dot(n, E) < 0.) n = -n;
  if (vK > 5.5 && vK < 6.5) { // paper with a flame behind it
    float h = (vP.z - 1.18) / .15, b = .42 + .75 * exp(-h * h * 1.4 - h * .5); gl_FragColor = vec4(mix(vec3(1., .40, .10), vec3(1., .66, .30), b) * b * glow * 1.5, 1.); return;
  }
  float out_ = step(.30, abs(vP.y) + .12 * step(1.8, vP.x)), wet = smoothstep(.16, .0, vW.y + .05 * (vn(vP.xy * 5.) - .5)) * out_;
  a *= 1. - .55 * wet; float metal = step(6.5, vK) * step(vK, 7.5), f = pow(1. - max(dot(n, E), 0.), 5.);
  vec3 r = reflect(-E, n); vec2 q = vec2(atan(r.z, r.x) * .15915494 + .5, asin(clamp(r.y, -1., 1.)) * .31830989 + .5);
  vec3 col = a * lit(n) * gain + textureLod(envm, q, mix(4.5, 2.2, max(wet, metal))).rgb * envK * (.03 + .35 * f + .10 * wet + .2 * metal) * smoothstep(.0, .05, a.r + .02);
  col += sunC * sunK * pow(max(dot(normalize(E + SUNW), n), 0.), mix(18., 60., wet)) * mix(.045, .20, wet) * step(0., dot(n, SUNW));
  col = inShade(col);
#ifdef FIRES
  for (int i = 0; i < FIRES; i++) { if (abs(fires[i].w) < .001) continue; vec3 d = fires[i].xyz - vW; float l = dot(d, d) + .04; col += lamp(fires[i].w) * (a * 2.4 + .008) * max(dot(n, d) / sqrt(l), 0.) / (.35 + l * .55); }
#endif
  gl_FragColor = vec4(col, 1.);
}`;

/** A paper lantern on the water, or in his hands (HELD). part: 0 its wood, 1 a paper with words, 2 one with a sign. */
const RIDE = /* glsl */ `
uniform sampler2D sim; uniform vec3 mid; uniform float time;
// how high the water stands there
float tide(vec2 p) { vec2 u = (p - mid.xy) / mid.z + .5, e = min(u, 1. - u); return min(e.x, e.y) < .06 ? 0. : textureLod(sim, u, 0.).r; }`;
export const paperV = /* glsl */ `
attribute vec4 color; attribute float part; uniform mat4 shMat; varying vec3 vW, vC, vP; varying vec4 vSh; centroid varying vec3 vN; varying vec2 vUv; flat varying float vPart; flat varying vec4 vI; ${RIDE}
#ifndef HELD
attribute vec4 iA, iB;
#else
uniform vec4 alone;
#endif
void main() {
  vec3 q = position, n = normal; vUv = uv; vC = color.rgb; vP = position; vPart = part;
#ifdef HELD
  vec4 w = modelMatrix * vec4(q, 1.); n = mat3(modelMatrix) * n; vI = vec4(0., alone.y, alone.x, 0.);
#else
  float s = iA.w, a = .05 * sin(time * 1.13 + s), b = .05 * sin(time * 1.41 + s * 1.7), c = cos(iA.z), d = sin(iA.z);
  mat3 m = mat3(c, 0., -d, 0., 1., 0., d, 0., c) * mat3(1., b, 0., -b, 1., a, 0., -a, 1.); q = m * q; n = m * n;
  vec4 w = vec4(q + vec3(iA.x, tide(iA.xy) - .014 + .006 * sin(time * 1.7 + s * 2.), iA.y), 1.); vI = iB;
#endif
  vW = w.xyz; vSh = shMat * w; vN = n; gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const paperF = /* glsl */ `
uniform sampler2D papers, page; uniform float clip, low; varying vec3 vC, vP; centroid varying vec3 vN; varying vec2 vUv; flat varying float vPart; flat varying vec4 vI; ${SHADE} ${LIVE_LIGHT}
float ink(float cell, vec2 u) { vec2 c = vec2(mod(cell, 8.), floor(cell / 8. + .001)); return texture2D(papers, vec2((c.x + clamp(u.x, .01, .99)) / 8., 1. - (c.y + 1. - clamp(u.y, .01, .99)) / 4.)).r; }
void main() {
  if (clip > .5 && vW.y < low) discard; vec3 n = normalize(vN); if (dot(n, cameraPosition - vW) < 0.) n = -n;
  float k = vI.z; vec3 flame = vec3(0., .098, 0.);
  if (vPart < .5) { // the wood: moonlight, and what comes through the paper
    vec3 d = flame - vP; float up = smoothstep(.02, .05, vP.y); gl_FragColor = vec4(vC * lit(n) * 1.6 + vC * k * vec3(1., .58, .27) * mix(.55, .22 + .5 * step(dot(d, vN), 0.), up) * (1. + 5. * step(.5, vC.r)), 1.); return;
  }
  // paper: brightest next to the flame, darker where it's glued to the frame, and its fibres can be seen
  vec2 u = vUv, e = min(u, 1. - u); float x = (u.x - .5) * .17, y = u.y * .20 + .036 - flame.y, b = exp(-(x * x + y * y * .55) * 150.);
  float edge = smoothstep(.0, .075, e.x) * smoothstep(.0, .06, e.y), fibre = .94 + .06 * sin(u.x * 41. + sin(u.y * 23.) * 2.) * sin(u.y * 37. + 1.3);
#ifdef HELD
  float w = vPart < 1.5 ? texture2D(page, u).r : ink(vI.y, u);
#else
  float w = vPart < 1.5 ? ink(vI.x, u) : ink(vI.y, u);
#endif
  float t = (.30 + .95 * b) * mix(.60, 1., edge) * fibre; vec3 c = mix(vec3(1., .38, .10), vec3(1., .66, .30), smoothstep(.25, 1.1, t)) * t * 1.35 * k;
  gl_FragColor = vec4(c * mix(vec3(.050, .028, .020), vec3(1.), w) + lit(n) * .35 * w, 1.);
}`;
/** The light round each of them, in the mist. */
export const gleamV = /* glsl */ `
attribute vec4 iA, iB; varying vec2 vU; varying float vK; ${RIDE}
void main() {
  vU = position.xy; vec4 v = viewMatrix * vec4(iA.x, .12 + tide(iA.xy), iA.y, 1.), n = projectionMatrix * vec4(v.xy, v.z + min(.9, -v.z * .5), 1.);
  vK = iB.z * (.35 + .65 * smoothstep(2., 9., -v.z)); v.xy += position.xy * .95; gl_Position = projectionMatrix * v; gl_Position.z = n.z / n.w * gl_Position.w; // all of it hangs a little before the flame
}`;
export const gleamF = /* glsl */ `
varying vec2 vU; varying float vK;
void main() { float d = dot(vU, vU); if (d > 1.) discard; float a = (1. - d) * smoothstep(-.30, .12, vU.y + .1); gl_FragColor = vec4(vec3(1., .50, .19) * vK * (.10 * a * a * a + .30 * exp(-d * 26.)), 1.); }`;
