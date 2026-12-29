// What only the festival street needs: people in robes by the dozen, paper
// lanterns on their strings, banners, wind chimes and paper windmills, the
// letters on the stalls, and fireworks.
import { LENS, NOISE } from "./shaders.mjs";

/** How a place's light falls on something that stands in it: from six sides. */
const CUBE = /* glsl */ `
vec3 cube(vec3 a[6], vec3 n) { vec3 q = n * n; return a[n.x > 0. ? 0 : 1] * q.x + a[n.y > 0. ? 2 : 3] * q.y + a[n.z > 0. ? 4 : 5] * q.z; }`;
/** The fireworks stand in the south, high over the river. */
const FLASH = /* glsl */ `
uniform vec3 flash; vec3 burstlight(vec3 n) { return flash * (.18 + .82 * max(dot(n, vec3(0., .616, .788)), 0.)); }`;

// ---- the masks on their rack: the light is on their corners, the one he looks at comes forward
export const rackV = /* glsl */ `
uniform float moved[MANY]; attribute vec3 aL, aC; attribute float aK; varying vec3 vN, vW, vL; varying vec2 vUv; ${FLASH}
void main() {
  float k = moved[int(aK + .5)]; vec3 p = k > 1.5 ? aC : aC + (position - aC) * (1. + .15 * k) + vec3(.19, .015, 0.) * k;
  vW = p; vN = normal; vUv = uv; vL = aL * (1. + .45 * min(k, 1.)) + burstlight(normal) * .12; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
export const rackF = /* glsl */ `
uniform sampler2D paint; uniform float clip, low; varying vec3 vN, vW, vL; varying vec2 vUv;
void main() {
  if (clip > .5 && vW.y < low) discard; vec4 t = texture2D(paint, vUv); vec3 n = normalize(vN), E = normalize(cameraPosition - vW); float back = 1.; if (!gl_FrontFacing) { n = -n; back = .3; }
  vec3 c = t.a < .5 ? vec3(.004) : pow(t.rgb, vec3(2.2)) * .92, r = reflect(-E, n); float rim = pow(1. - max(dot(n, E), 0.), 4.);
  // lacquer: the bulbs over the counter stand in it
  vec3 g = vL * (.05 * rim + .30 * pow(max(dot(r, normalize(vec3(.62, .72, .22))), 0.), 30.) + .30 * pow(max(dot(r, normalize(vec3(.62, .72, -.30))), 0.), 30.)) * step(.5, t.a);
  gl_FragColor = vec4((c * vL + g) * back, 1.);
}`;
// ---- goldfish: they bend from their middle to their tail as they swim
export const fishV = /* glsl */ `
attribute vec2 aS; attribute vec4 iP, iK; uniform vec3 six[6]; uniform float top; varying vec3 vN, vW, vC, vL; varying vec3 vK; ${CUBE} ${FLASH}
void main() {
  float s = aS.x, amp = fract(iK.w) * 1.1, a = amp * (.03 + .34 * s * s), ph = iK.y - s * 3.9; vec3 p = position, n = normal;
  float bend = a * sin(ph), slope = amp * (.68 * s * sin(ph) - (.03 + .34 * s * s) * 3.9 * cos(ph)); p.z += bend; n = normalize(vec3(n.x + n.z * slope, n.y, n.z));
  if (aS.y > .5 && aS.y < 1.5) p.z += .05 * sin(ph - 1.2) * smoothstep(1.05, 1.5, s);
  float cr = cos(iK.z), sr = sin(iK.z); p.yz = vec2(p.y * cr - p.z * sr, p.y * sr + p.z * cr); n.yz = vec2(n.y * cr - n.z * sr, n.y * sr + n.z * cr); p *= iK.x;
  float c = cos(iP.w), k = sin(iP.w); // its nose along (sin, cos)
  vW = vec3(p.x * k - p.z * c, p.y, p.x * c + p.z * k) + iP.xyz; vN = vec3(n.x * k - n.z * c, n.y, n.x * c + n.z * k);
  float kind = floor(iK.w), fin = step(.5, aS.y) * step(aS.y, 1.5), belly = smoothstep(.02, -.11, position.y); vK = vec3(s, position.y, fin);
  vec3 red = vec3(.62, .075, .010), pale = vec3(.78, .60, .42), gold = vec3(.70, .27, .025), ink = vec3(.020, .018, .022);
  float spot = step(.1, sin(s * 9. + iK.x * 900.) + .8 * sin(position.y * 17. + s * 5.));
  vC = kind < .5 ? mix(red, vec3(.72, .22, .05), belly * .8) : kind < 1.5 ? mix(pale, red, spot) : kind < 2.5 ? mix(ink, vec3(.09, .06, .04), belly) : mix(gold, vec3(.8, .52, .22), belly);
  vC = mix(vC, mix(vC, pale, .35) * 1.15, fin); if (aS.y > 1.5) vC = vec3(.004);
  vec3 l[6]; for (int i = 0; i < 6; i++) l[i] = six[i]; vL = cube(l, vN); vL = mix(vL, vL + cube(l, -vN) * .8, fin);
  // what the water keeps back of the light, and the net of light it throws
  float deep = max(top - vW.y, 0.); if (deep > 0.) vL *= exp(-deep * vec3(3.2, 1.3, 1.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
export const fishF = /* glsl */ `
uniform float clip, low, top, time; uniform vec3 six[6]; varying vec3 vN, vW, vC, vL, vK;
void main() {
  if (clip > .5) discard; vec3 n = normalize(vN), E = normalize(cameraPosition - vW); if (dot(n, E) < 0.) n = -n;
  float under = step(vW.y, top), net = 0.; if (under > .5) { vec2 q = vW.xz * 21.; q += .6 * sin(q.yx * 1.3 + time * 1.1); net = pow(.5 + .5 * sin(q.x + sin(q.y * 1.4 + time)), 5.) * max(n.y, 0.) * .9; }
  // scales, and the wet shine on them
  float sc = (1. - vK.z) * (.5 + .5 * sin(vK.x * 62.) * sin(vK.y * 70.)), g = pow(max(dot(reflect(-E, n), normalize(vec3(.35, .9, .1))), 0.), 28.);
  vec3 c = vC * vL * (.86 + .22 * sc + net) + six[2] * g * (.10 + .20 * sc) * mix(1., .35, under);
  gl_FragColor = vec4(c, 1.);
}`;
/** The water of their tub: thin, so that one sees them; the bulbs stand in it. */
export const tubV = /* glsl */ `varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
export const tubF = /* glsl */ `
uniform vec4 rings[6]; uniform vec3 bulbs[4], six[6], mid; uniform vec2 wide; uniform float time, clip, envK; uniform sampler2D envm; varying vec3 vW; ${NOISE}
void main() {
  if (clip > .5) discard; vec3 E = normalize(cameraPosition - vW); vec2 q = vW.xz; vec2 d = .010 * vec2(cos(q.x * 23. + time * 1.7 + sin(q.y * 9.)), cos(q.y * 19. - time * 1.4 + sin(q.x * 11.))) + .006 * vec2(cos(q.x * 51. - time * 2.3), cos(q.y * 47. + time * 2.1));
  for (int i = 0; i < 6; i++) { vec4 r = rings[i]; if (r.z > 3.) continue; vec2 o = q - r.xy; float l = length(o) + 1e-4, u = l - r.z * .30; d += r.w * o / l * .42 * sin(u * 95.) * exp(-u * u * 260. - r.z * 1.5); }
  vec3 n = normalize(vec3(-d.x, 1., -d.y)), r = reflect(-E, n); float f = .02 + .98 * pow(1. - max(dot(E, n), 0.), 5.);
  vec2 e = vec2(atan(r.z, r.x) * .15915494 + .5, asin(clamp(r.y, -1., 1.)) * .31830989 + .5); vec3 c = textureLod(envm, e, 2.).rgb * envK * .8;
  // the cloth roof over it, lit from below, and four bulbs under that
  c = mix(c, six[3] * vec3(.35, .4, .6), smoothstep(.25, .7, r.y)); float g = 0.; for (int i = 0; i < 4; i++) { vec3 L = normalize(bulbs[i] - vW); g += pow(max(dot(r, L), 0.), 900.) * 26. + pow(max(dot(r, L), 0.), 60.) * .30; }
  vec2 rim = abs(q - mid.xz) / wide; float edge = smoothstep(.965, 1., max(rim.x, rim.y));
  // the net of light on the floor of the tub, where one looks through the water
  vec2 w = q - E.xz / max(E.y, .25) * .13 + d * 1.2; w = w * 15. + .7 * sin(w.yx * 19. + time * .9); float net = pow(.5 + .5 * sin(w.x + 1.7 * sin(w.y * .8 + time * .7)), 7.) + pow(.5 + .5 * sin(w.y * 1.1 - 1.5 * sin(w.x * .9 - time * .6)), 7.);
  vec3 light = c * f + vec3(1., .62, .27) * g * mix(f, 1., .05) * 1.6 + six[2] * (edge * .10 + net * .055 * (1. - f)); float a = clamp(.16 + f * .75 + edge * .1, 0., 1.);
  gl_FragColor = vec4(vec3(.010, .035, .045) * six[2] * a * (1. - f) + light, a); gl_FragColor.rgb /= max(a, 1e-3);
}`;
// ---- wind chimes: glass, a thread, and a strip of paper that turns in the wind. aK: 0 glass, 1 thread, 2 paper
export const chimeV = /* glsl */ `
attribute float aK; attribute vec4 iP; attribute vec2 iK; attribute vec3 iL; uniform float time, gust; varying vec3 vN, vW, vI; varying vec2 vUv; varying vec3 vK;
void main() {
  vI = iL; vec3 p = position, n = normal; float t = time + iK.x * 40., w = gust * (.55 + .45 * sin(t * .7 + iP.z * .8)), a = w * (.16 * sin(t * 2.6) + .10 * sin(t * 4.1 + 1.)), b = w * (.12 * sin(t * 2.1 + 2.));
  if (aK > 1.5) { float r = w * 2.4 * sin(t * 1.7) + t * .25, c = cos(r), s = sin(r); p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c); n.xz = vec2(n.x * c - n.z * s, n.x * s + n.z * c); a += w * .55 * sin(t * 3.1 + .6); b += w * .40 * sin(t * 2.3); }
  // it swings from where it hangs; the paper from the glass
  p.x += p.y * -a; p.z += p.y * -b; p.y *= 1. - .5 * (a * a + b * b); vW = p + iP.xyz; vN = n; vUv = uv; vK = vec3(aK, iK.y, iP.w); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
export const chimeF = /* glsl */ `
uniform vec3 six[6]; uniform float clip, low, envK; uniform sampler2D envm; varying vec3 vN, vW, vI; varying vec2 vUv; varying vec3 vK; ${NOISE} ${CUBE}
void main() {
  if (clip > .5 && vW.y < low) discard; vec3 n = normalize(vN), E = normalize(cameraPosition - vW); if (dot(n, E) < 0.) n = -n; vec3 l[6]; for (int i = 0; i < 6; i++) l[i] = six[i] * vI; vec3 L = cube(l, n), back = cube(l, -E);
  vec3 a = vK.y < .5 ? vec3(.55, .02, .015) : vK.y < 1.5 ? vec3(.02, .10, .36) : vK.y < 2.5 ? vec3(.02, .26, .20) : vec3(.60, .22, .03);
  if (vK.x > 1.5) { vec2 q = vUv; vec3 c = mix(vec3(.62, .56, .44), a, step(.86, q.y) + step(q.y, .07)); float d = length((q - vec2(.5, .58)) * vec2(1., 3.6)); c = mix(c, a, (smoothstep(.36, .33, d) * smoothstep(.20, .23, d) + step(abs(q.x - .5), .09) * step(abs(q.y - .27), .11)) * .9); gl_FragColor = vec4(c * (L + back * .5) * .9, 1.); return; }
  if (vK.x > .5) { gl_FragColor = vec4(a * .6 * L, 1.); return; }
  // blown glass: one sees through it, its rim is thick, and what's painted on it lets the lamps through
  vec3 r = reflect(-E, n); vec2 e = vec2(atan(r.z, r.x) * .15915494 + .5, asin(clamp(r.y, -1., 1.)) * .31830989 + .5); float f = .04 + .96 * pow(1. - max(dot(E, n), 0.), 3.); vec3 s = textureLod(envm, e, 1.5).rgb * envK + L * .25 * pow(max(dot(r, normalize(vec3(.5, .8, .2))), 0.), 40.) * 9.;
  float u = vUv.x * 6.2832, ink = 0.; for (int i = 0; i < 3; i++) { float x = (fract(vUv.x + float(i) * .333 + vK.y * .17 + .5) - .5) * 3.4, y = (vUv.y - .42) * 1.25; vec2 q = vec2(x, y); float th = atan(q.y, q.x), R = vK.y < 1.5 ? .20 + .06 * cos(th * 5.) : .17 + .10 * abs(cos(th * 2.)); ink = max(ink, smoothstep(R, R - .03, length(q))); }
  ink = max(ink, step(.90, vUv.y) * .8); float A = clamp(.10 + f * .8 + ink * .78, 0., 1.); vec3 c = a * (L * .5 + back * .9) * ink * 1.6 + s * f; gl_FragColor = vec4(c / max(A, 1e-3), A);
}`;
// ---- paper windmills: iP where, iK how large, its colours, how fast it is
export const millV = /* glsl */ `
attribute float aK; attribute vec4 iP; attribute vec2 iK; attribute vec3 iL; uniform float time, gust; varying vec3 vN, vW, vI; varying vec2 vUv; varying vec3 vK;
void main() {
  vI = iL; float r = iK.y * 6.28 + time * (1.2 + 7. * fract(iK.y * 7.)) * (.35 + .65 * gust) + gust * 3. * sin(time * .6 + iK.y * 20.), c = cos(r), s = sin(r); vec3 p = position, n = normal; if (aK < 2.5) { p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c); n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c); }
  p *= iK.x; vW = vec3(-p.z, p.y, p.x) + iP.xyz; vN = vec3(-n.z, n.y, n.x); vUv = uv; vK = vec3(aK, iP.w, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
export const millF = /* glsl */ `
uniform vec3 six[6]; uniform float clip, low; varying vec3 vN, vW, vI; varying vec2 vUv; varying vec3 vK; ${CUBE}
void main() {
  if (clip > .5 && vW.y < low) discard; vec3 n = normalize(vN), E = normalize(cameraPosition - vW); if (dot(n, E) < 0.) n = -n; vec3 l[6]; for (int i = 0; i < 6; i++) l[i] = six[i] * vI; vec3 L = cube(l, n) + cube(l, -n) * .35;
  float k = vK.y; vec3 a = k < .5 ? vec3(.55, .018, .012) : k < 1.5 ? vec3(.02, .13, .42) : k < 2.5 ? vec3(.62, .30, .03) : vec3(.40, .035, .20), b = k < 1.5 ? vec3(.68, .63, .54) : k < 2.5 ? vec3(.55, .02, .015) : vec3(.70, .58, .22);
  vec3 c = vK.x < .5 ? a : vK.x < 1.5 ? b : vK.x < 2.5 ? vec3(.7, .5, .15) : vec3(.45, .32, .16); if (vK.x < 1.5) { vec2 q = fract(vUv * vec2(5., 5.)) - .5; if (vK.x < .5 && dot(q, q) < .035) c = b; }
  gl_FragColor = vec4(c * L, 1.);
}`;
// ---- a fish to carry home: a bag of water with a knot. aK: 0 bag, 1 cord
export const bagV = /* glsl */ `
attribute float aK; attribute vec4 iP; uniform float time, gust; varying vec3 vN, vW, vP; varying float vK;
void main() {
  vec3 p = position, n = normal; float t = time + iP.w * 60., a = gust * .05 * sin(t * 1.9) + .012 * sin(t * 1.1), b = gust * .04 * sin(t * 1.5 + 1.); float wob = sin(p.y * 40. + t * 2.) * .0016 * gust; p.xz *= 1. + wob * 10.; p.x += p.y * -a; p.z += p.y * -b; vP = position; vW = p + iP.xyz; vN = n; vK = aK; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
export const bagF = /* glsl */ `
uniform vec3 six[6]; uniform float clip, low, envK, full; uniform sampler2D envm; varying vec3 vN, vW, vP; varying float vK; ${NOISE} ${CUBE}
void main() {
  if (clip > .5 && vW.y < low) discard; vec3 n = normalize(vN), E = normalize(cameraPosition - vW); vec3 l[6]; for (int i = 0; i < 6; i++) l[i] = six[i]; if (vK > .5) { gl_FragColor = vec4(vec3(.5, .02, .015) * cube(l, n), 1.); return; }
  if (dot(n, E) < 0.) n = -n; float wr = vn(vec2(atan(vP.z, vP.x) * 6., vP.y * 26.)); n = normalize(n + (wr - .5) * vec3(.35, .1, .35) * smoothstep(full - .02, full + .05, vP.y));
  vec3 r = reflect(-E, n); vec2 e = vec2(atan(r.z, r.x) * .15915494 + .5, asin(clamp(r.y, -1., 1.)) * .31830989 + .5); float f = .05 + .95 * pow(1. - max(dot(E, n), 0.), 2.6), in_ = step(vP.y, full); vec3 s = textureLod(envm, e, 1.).rgb * envK;
  // water bends the lamps behind it: bright where one looks through its rim
  vec3 t = refract(-E, n, .75); vec2 h = vec2(atan(t.z, t.x) * .15915494 + .5, asin(clamp(t.y, -1., 1.)) * .31830989 + .5); vec3 w = textureLod(envm, h, 2.).rgb * envK * vec3(.75, .95, 1.); float line = smoothstep(.006, .0, abs(vP.y - full)), g = pow(max(dot(r, normalize(vec3(.6, .75, .1))), 0.), 60.);
  float A = clamp(f * .85 + in_ * .20 + line * .4 + (1. - in_) * .06, 0., 1.); vec3 c = s * f + w * in_ * .20 + cube(l, n) * (line * .35 + g * 3. + (1. - in_) * .05); gl_FragColor = vec4(c / max(A, 1e-3), A);
}`;
// ---- steam over the pots, smoke over the grill: iP where it begins, iK [how far along, how large, how thick, turned]
export const steamV = /* glsl */ `
attribute vec4 iP, iK; uniform float time; uniform vec3 six[6]; varying vec2 vP; varying vec4 vK; varying vec3 vL;
void main() {
  float a = fract(time * iK.w + iK.x), k = a * iP.w; vec3 c = iP.xyz + vec3(.10 * sin(iK.x * 40. + a * 5.) * a, k, .12 * sin(iK.x * 71. + a * 4. + time * .2) * a + .10 * a * a); float r = iK.y * (.35 + 1.5 * a); vP = position.xy; vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vK = vec4(iK.x, a, iK.z * smoothstep(0., .12, a) * (1. - a) * (1. - a), 0.); vL = mix(six[2] * .7 + six[3] * .5, six[2], a) * .5 + (six[0] + six[1]) * .25; gl_Position = projectionMatrix * viewMatrix * vec4(c + (X * position.x + Y * position.y) * r, 1.);
}`;
export const steamF = /* glsl */ `
uniform float time, clip; varying vec2 vP; varying vec4 vK; varying vec3 vL; ${NOISE}
void main() { if (clip > .5) discard; float d = 1. - dot(vP, vP); if (d < 0.) discard; vec2 q = vP * 1.7 + vK.x * 37.; q.y -= vK.y * 2.2; float n = vn(q * 1.3 + vn(q * 2.) * .8) * .65 + vn(q * 3.7) * .35; gl_FragColor = vec4(vL * .55, clamp(d * d * smoothstep(.28, .85, n + d * .15) * vK.z, 0., 1.)); }`;
// ---- a hoop with thin paper in it, for goldfish. aK: 0 plastic, 1 paper
export const poiV = /* glsl */ `
attribute float aK; uniform float sag, hoop; varying vec3 vN, vW, vP; varying float vK;
void main() { vec3 p = position; if (aK > .5) { float r = length(p.xz) / hoop; p.y -= sag * (1. - r * r); } vP = position; vK = aK; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const poiF = /* glsl */ `
uniform vec3 six[6]; uniform float clip, wet, hole, seed, top, hoop; varying vec3 vN, vW, vP; varying float vK; ${NOISE} ${CUBE}
void main() {
  if (clip > .5) discard; vec3 n = normalize(vN), E = normalize(cameraPosition - vW); if (dot(n, E) < 0.) n = -n; vec3 l[6]; for (int i = 0; i < 6; i++) l[i] = six[i]; vec3 L = cube(l, n); float under = step(vW.y, top), g = pow(max(dot(reflect(-E, n), normalize(vec3(.5, .85, .1))), 0.), 40.);
  if (vK < .5) { vec3 c = vec3(.62, .045, .05) * L + L * g * .6; gl_FragColor = vec4(c * mix(vec3(1.), vec3(.62, .85, .9), under), 1.); return; }
  vec2 q = vP.xz / hoop; float f = vn(q * 9. + seed) * .6 + vn(q * 23. + seed) * .4, r = length(q - .22 * vec2(sin(seed), cos(seed))), tear = hole * (1.05 + .5 * f) - r; if (hole > .001 && tear > 0.) discard;
  // wet paper lets one see through it, and creases
  float fold = abs(vn(q * 5. + seed * 2.) - .5) * 2.; vec3 c = mix(vec3(.80, .77, .71), vec3(.55, .56, .54), wet) * (L + cube(l, -n) * .45) * (.86 + .14 * fold * wet + .10 * f) + L * g * wet * .5; float a = mix(.93, .42 + .16 * fold, wet); if (hole > .001) a = min(1., a + smoothstep(-.10, 0., tear) * .3);
  gl_FragColor = vec4(c * mix(vec3(1.), vec3(.62, .85, .9), under), a * mix(1., .8, under));
}`;
// ---- the fire out of the tube: each spark flies up, falls and goes out. iR: four numbers of its own
export const sparkV = /* glsl */ `
attribute vec4 iR; uniform vec3 from, way; uniform float power, since, bang; uniform vec2 px; varying vec4 vC; varying float vX;
vec3 where(vec3 v, float t) { float k = .85, e = (1. - exp(-k * t)) / k; vec3 p = from + v * e; p.y -= 4.4 * t * t * (1. - .16 * t); return p; }
void main() {
  float live = .55 + 1.75 * iR.x, on = iR.y, t = mod(since + iR.z * live, live), born = since - t; bool burst = bang > 0. && since - bang < 1.6;
  vec3 side = normalize(cross(way, vec3(.3, .1, .9))), up = cross(side, way); float a = iR.w * 6.2832, r = pow(iR.x, .6); vec3 v = way * (5.2 + 6.8 * iR.y) + (side * cos(a) + up * sin(a)) * (.25 + 1.25 * r); v.x += .5;
  float s = step(on, power) * step(born, bang > 0. ? bang : 1e6) * step(.2, born);
  if (burst) { t = since - bang; live = .5 + .9 * iR.x; s = step(t, live); v = vec3(cos(a), .2 + 1.4 * iR.y, sin(a)) * (2. + 5. * iR.z); }
  vec3 p = where(v, t), q = where(v, max(t - .024 - .02 * iR.x, 0.)); if (p.y < .02) s = 0.; float u = t / live;
  vec4 A = projectionMatrix * viewMatrix * vec4(p, 1.), B = projectionMatrix * viewMatrix * vec4(q, 1.); vec2 d = (A.xy / A.w - B.xy / B.w) / px; float l = max(length(d), .001); d /= l; float w = max(.0055 * (1. - .5 * u) * projectionMatrix[1][1] / A.w / px.y * .5, .62);
  vec4 P = mix(B, A, position.x); P.xy += vec2(-d.y, d.x) * position.y * w * px * 2. * P.w; gl_Position = s > .5 && A.w > .05 && B.w > .05 ? P : vec4(2., 2., 2., 1.);
  float hot = (1. - u) * (1. - u * u), twinkle = .55 + .9 * fract(sin(floor(since * 24.) * 7.1 + iR.w * 91.) * 437.5) * step(.35, u); vC = vec4(mix(vec3(1., .20, .025), vec3(1., .66, .28), clamp(hot * 1.5, 0., 1.)) * (hot * 3.4 + .25) * twinkle * mix(.55, 1., position.x), 1.); vX = position.y;
}`;
export const sparkF = /* glsl */ `varying vec4 vC; varying float vX; uniform float clip, low; void main() { gl_FragColor = vec4(vC.rgb * max(1. - vX * vX, 0.), 1.); }`;
// ---- people: `who` has a row for each of them, `bones` a row for each moment of what they do
export const peopleV = /* glsl */ `
precision highp float; precision highp sampler2D;
uniform sampler2D bones, who; uniform float time; attribute vec4 aP, aN, aB, aW; attribute vec2 aUv; attribute float iWho;
varying vec3 vN, vW, vC, vL; varying vec2 vUv; varying vec4 vK; ${CUBE} ${FLASH}
vec4 me(int k) { return texelFetch(who, ivec2(k, int(iWho + .5)), 0); }
mat3x4 bone(int b, int r) { return mat3x4(texelFetch(bones, ivec2(b * 3, r), 0), texelFetch(bones, ivec2(b * 3 + 1, r), 0), texelFetch(bones, ivec2(b * 3 + 2, r), 0)); }
mat3x4 pose(vec4 c, int b) { float f = floor(c.z); int a = int(c.x + mod(f, c.y) + .5), e = int(c.x + mod(f + 1., c.y) + .5); float k = c.z - f; return bone(b, a) * (1. - k) + bone(b, e) * k; }
void main() {
  vec4 at = me(0), one = me(1), two = me(2), way = me(3), dye = me(4), ink = me(5); vec3 p = aP.xyz * 1.6, n = aN.xyz; float drop = aP.w, what = floor(aN.w * 127. + .5), head = 0.;
  mat3x4 m = mat3x4(0.); for (int i = 0; i < 4; i++) { if (aW[i] < .003) continue; int b = int(aB[i] + .5); mat3x4 q = pose(one, b); if (two.w > .002) q = q * (1. - two.w) + pose(two, b) * two.w; m += q * aW[i]; head += b == 11 ? aW[i] : b == 10 ? aW[i] * .5 : 0.; }
  vec4 h = vec4(p, 1.); p = vec3(dot(m[0], h), dot(m[1], h), dot(m[2], h)); n = normalize(vec3(dot(m[0].xyz, n), dot(m[1].xyz, n), dot(m[2].xyz, n)));
  if (head > .01) { // it turns to what it looks at
    mat3x4 q = pose(one, 11); vec4 j = vec4(0., .698, .032, 1.); vec3 o = vec3(dot(q[0], j), dot(q[1], j), dot(q[2], j)); float a = way.x * head, b = way.y * head; vec2 s = vec2(sin(a), cos(a)), t = vec2(sin(b), cos(b));
    p -= o; p.yz = vec2(p.y * t.y - p.z * t.x, p.y * t.x + p.z * t.y); p.xz = vec2(p.x * s.y + p.z * s.x, p.z * s.y - p.x * s.x); p += o; n.yz = vec2(n.y * t.y - n.z * t.x, n.y * t.x + n.z * t.y); n.xz = vec2(n.x * s.y + n.z * s.x, n.z * s.y - n.x * s.x);
  }
  p.y -= drop; p.xz += drop * .16 * vec2(sin(time * 1.3 + way.z * 9.), cos(time * 1.1 + way.z * 7.)); p *= one.w;
  float c = cos(at.w), s = sin(at.w); vW = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s) + at.xyz; vN = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
  vec3 a[6]; for (int i = 0; i < 6; i++) a[i] = me(6 + i).rgb; vL = cube(a, vN) + burstlight(vN) * .8; vUv = aUv; vK = vec4(what, way.w, iWho, dye.w);
  vC = what < .5 ? dye.rgb : what < 1.5 ? me(12).rgb : what < 2.5 ? vec3(.46, .27, .17) * ink.w : what < 3.5 ? vec3(.011, .010, .012) : what < 4.5 ? vec3(.50, .47, .42) : what < 5.5 ? vec3(.085, .045, .022) : what < 6.5 ? vec3(.34, .235, .10) : what < 7.5 ? vec3(1.) : what < 8.5 ? vec3(.50, .38, .20) : what < 9.5 ? vec3(.34, .32, .29) : what < 10.5 ? vec3(.40, .018, .012) : what < 11.5 ? vec3(.52, .46, .36) : dye.rgb * .22;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
export const peopleF = /* glsl */ `
precision highp float; precision highp sampler2D;
uniform sampler2D paint, who; uniform float clip, low, time; varying vec3 vN, vW, vC, vL; varying vec2 vUv; varying vec4 vK; ${NOISE} ${CUBE}
// the weave: q in metres round the robe and up
float print(vec2 q, float k) {
  if (k < .5) return 0.;
  if (k < 1.5) { float x = abs(fract(q.x * 13.) - .5); return smoothstep(.20, .14, x) * .8 + smoothstep(.40, .44, x) * .3; }
  if (k < 2.5) { vec2 c = floor(q * 11.); return mod(c.x + c.y, 2.); }
  if (k < 3.5) { vec2 c = q * vec2(9., 14.); float r = floor(c.y), v = 1.; for (int i = 1; i >= 0; i--) { float j = r + float(i); vec2 d = vec2(fract(c.x + mod(j, 2.) * .5) - .5, (c.y - j) * .62); float l = length(d); if (l < .5) v = step(.5, fract(l * 6. + .1)); } return v * .8; }
  if (k < 4.5) { vec2 c = fract(q * vec2(12., 12.) + vec2(0., floor(q.x * 12.) * .5)) - .5; return step(abs(c.x), .05) * step(abs(c.y), .20) + step(abs(c.y), .05) * step(abs(c.x), .20); }
  if (k < 5.5) { vec2 c = abs(fract(vec2(q.x + q.y, q.x - q.y) * 8.) - .5); return smoothstep(.45, .48, max(c.x, c.y)); }
  if (k < 6.5) { vec2 g = q * 4.6, i = floor(g); float h = hash(i + 3.); vec2 c = fract(g) - .5 - (vec2(h, fract(h * 7.3)) - .5) * .4; float l = length(c); return h > .42 ? smoothstep(.022, .010, abs(l - .22)) + smoothstep(.10, .085, l) : 0.; }
  vec2 g = q * 6.5, i = floor(g); float h = hash(i + 9.); vec2 c = fract(g) - .5 - (vec2(h, fract(h * 5.7)) - .5) * .5; float a = atan(c.y, c.x), l = length(c) / (.24 + .10 * cos(a * 5. + h * 6.)); return step(q.y + h * .34, .52) * smoothstep(1., .9, l) * smoothstep(.18, .26, l);
}
void main() {
  if (clip > .5) { if (vW.y < low) discard; }
  // whoever stands right before the lens is not in its way
  else if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > smoothstep(.45, 1.05, distance(cameraPosition, vW))) discard;
  vec3 n = normalize(vN), E = normalize(cameraPosition - vW); if (!gl_FrontFacing) n = -n; float k = vK.x, rim = pow(1. - max(dot(n, E), 0.), 4.); vec3 c = vC, gloss = vec3(0.), own = vec3(0.); int row = int(vK.z + .5);
  if (k < .5) { vec4 ink = texelFetch(who, ivec2(5, row), 0); vec2 q = vec2(vUv.x * 1.15, vUv.y * 2.); c = mix(c, ink.rgb, print(q, vK.y) * .82); c *= .82 + .30 * vn(q * vec2(60., 9.)); c *= mix(.62, 1., smoothstep(.12, .42, q.y)); }
  else if (k > 6.5 && k < 7.5) { vec4 t = texture2D(paint, vUv); if (t.a < .5) { c = vec3(.004); own = vK.w * vec3(1., .20, .035) * smoothstep(.5, .0, t.a); } else c = pow(t.rgb, vec3(2.2)) * .92; vec3 a[6]; for (int i = 0; i < 6; i++) a[i] = texelFetch(who, ivec2(6 + i, row), 0).rgb; vec3 r = reflect(-E, n); gloss = cube(a, r) * (.035 + .5 * rim) * step(.5, t.a) + pow(max(dot(r, normalize(vec3(0., .75, .3))), 0.), 24.) * a[2] * .20; }
  else if (k > 10.5 && k < 11.5) { vec2 d = vUv - .5; float l = length(d); c = mix(c, vec3(.36, .016, .012), smoothstep(.19, .18, l)); c *= .9 + .1 * step(.5, fract(atan(d.y, d.x) * 6.)); }
  gl_FragColor = vec4(c * vL + gloss + vL * rim * .06 + own, 1.);
}`;
/** The dark under their feet. */
export const feetV = /* glsl */ `
precision highp float; precision highp sampler2D;
uniform sampler2D who; attribute float iWho; varying vec2 vP; varying float vA; void main() { vec4 at = texelFetch(who, ivec2(0, int(iWho + .5)), 0), o = texelFetch(who, ivec2(13, int(iWho + .5)), 0); vP = position.xy; vA = o.x; float c = cos(at.w), s = sin(at.w); vec2 q = position.xy * vec2(.42, .38) * o.y; gl_Position = projectionMatrix * viewMatrix * vec4(at.x + q.x * c + q.y * s, at.y + .012, at.z + q.y * c - q.x * s, 1.); }`;
export const feetF = `varying vec2 vP; varying float vA; void main() { float r = dot(vP, vP); if (r > 1.) discard; gl_FragColor = vec4(0., 0., 0., vA * (1. - r) * (1. - r * .4)); }`;

// ---- lanterns: iP where one hangs and how thick, iK how high, which kind, a number of its own, how much its string swings
export const lanternV = /* glsl */ `
attribute vec4 iP, iK; uniform float time; varying vec3 vN, vW; varying vec2 vUv; varying vec3 vK;
void main() {
  float w = time * 1.05 + iP.x * .35 + iP.z * .22 + iK.z * 2.; vec2 lean = vec2(sin(w), cos(w * .83 + 1.)) * (.035 + .035 * sin(time * .31 + iP.z * .12)); vec3 p = position * vec3(iP.w, iK.x, iP.w); float top = iK.x * .5 + .09, c = cos(iK.z * 6.28), s = sin(iK.z * 6.28); p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s); vec3 n = vec3(normal.x * c + normal.z * s, normal.y, normal.z * c - normal.x * s);
  p.xz += lean * (p.y - top); p += vec3(sin(time * .72 + iP.z * .4), .35 * sin(time * 1.44 + iP.z * .8), sin(time * .55 + iP.x * .2)) * .045 * iK.w; vW = p + iP.xyz; vN = n; vUv = uv; vK = iK.yzw; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
export const lanternF = /* glsl */ `
uniform sampler2D ring, word; uniform float beat, clip, low, time; varying vec3 vN, vW; varying vec2 vUv; varying vec3 vK; ${NOISE}
void main() {
  if (clip > .5 && vW.y < low) discard; if (vUv.y > 1.5) { gl_FragColor = vec4(vec3(.006, .0055, .006) + .02 * max(vN.y, 0.), 1.); return; }
  vec3 E = normalize(cameraPosition - vW), n = normalize(vN); float f = abs(dot(n, E)), y = vUv.y, rib = .86 + .14 * smoothstep(.0, .5, abs(fract(y * 13.) - .5) * 2.), core = exp(-pow((y - .42) * 2.3, 2.)), kind = vK.x;
  vec3 deep_ = kind < .5 ? vec3(1., .50, .20) : kind < 1.5 ? vec3(.92, .040, .010) : vec3(1., .40, .11), hot = kind < .5 ? vec3(1.25, .86, .52) : kind < 1.5 ? vec3(1.5, .26, .07) : vec3(1.3, .68, .26); float t = core * (.35 + .65 * f) * (.86 + .14 * vn(vec2(vUv.x * 40., y * 9.) + vK.y * 30.)); vec3 c = mix(deep_, hot, t) * (.55 + 1.75 * t) * rib;
  // a sign on two of its sides: a ring, or the word for a festival
  if (kind < 1.5) { vec2 q = vec2(fract(vUv.x * 2.) - .5, y - .5) * vec2(2.05, 1.32); if (max(abs(q.x), abs(q.y)) < .5) { float a = kind < .5 ? texture2D(ring, q + .5).r : texture2D(word, q + .5).r; c = mix(c, c * (kind < .5 ? vec3(.30, .05, .03) : vec3(.10, .04, .04)), a * .92); } }
  gl_FragColor = vec4(c * beat * (.97 + .03 * sin(time * 7. + vK.y * 60.)), 1.);
}`;
/** The cord they hang on: a band that turns to the lens, never thinner than it can draw. */
export const cordV = /* glsl */ `
attribute vec3 iA, iB; attribute vec2 iS; uniform float time; uniform vec2 px;
vec3 at(float t) { vec3 p = mix(iA, iB, t); p.y -= iS.x * 4. * t * (1. - t); return p + vec3(sin(time * .72 + p.z * .4), .35 * sin(time * 1.44 + p.z * .8), sin(time * .55 + p.x * .2)) * .045 * iS.y * 4. * t * (1. - t); }
void main() { float t = position.x; vec3 p = at(t), d = at(t + .01) - at(t - .01); vec4 a = projectionMatrix * viewMatrix * vec4(p, 1.); vec3 e = normalize(cross(d, cameraPosition - p)); float w = max(.007, a.w * px.y * .75 / projectionMatrix[1][1]); gl_Position = projectionMatrix * viewMatrix * vec4(p + e * position.y * w, 1.); }`;
export const cordF = `void main() { gl_FragColor = vec4(.0045, .0042, .005, 1.); }`;

// ---- cloth with something written on it: the stalls' short curtains, and tall banners that the wind plays with
export const signV = /* glsl */ `
attribute vec4 color; varying vec3 vL, vW, vN; varying vec2 vUv; void main() { vUv = uv; vL = pow(color.rgb, vec3(2.6)) * 5.; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const signF = /* glsl */ `
uniform sampler2D map; uniform float clip, low; varying vec3 vL, vW, vN; varying vec2 vUv; ${FLASH} ${LENS}
void main() {
  if (clip > .5) { if (vW.y < low) discard; }
  else if (cameraPosition.x * vW.x > 0.) { // with his back to a stall the lens is behind its cloth
    float k = smoothstep(-.3, -.05, abs(cameraPosition.x) - abs(vW.x)) * smoothstep(1.9, 1.1, distance(cameraPosition, vW));
    if (dots() < k - close) discard;
  }
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 c = pow(texture2D(map, vUv).rgb, vec3(2.2)); gl_FragColor = vec4(c * (vL + burstlight(n)), 1.);
}`;
export const bannerV = /* glsl */ `
attribute vec4 iP; attribute vec2 iK; attribute vec3 iL, iM; uniform float time; varying vec3 vW, vN, vL; varying vec2 vUv;
void main() {
  float x = position.x, y = position.y, s = iK.y, w = x * (.35 + .65 * y); vec2 q = vec2(time * 2.1 + iP.x * 3., time * 1.3 + iP.z); float a = sin(q.x - x * 4.2 + y * 2.6) * .055 * w + sin(q.y * 1.7 - x * 7. - y * 4.) * .022 * w, d = (cos(q.x - x * 4.2 + y * 2.6) * -.23 + cos(q.y * 1.7 - x * 7. - y * 4.) * -.15) * w;
  vW = vec3(iP.x + x * .52 * s, iP.y - y * iP.w, iP.z + a); vN = normalize(vec3(-d * s, 0., 1.)); vUv = vec2((iK.x + (s > 0. ? x : 1. - x)) / 4., 1. - y); vL = mix(iL, iM, y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
export const bannerF = /* glsl */ `
uniform sampler2D map; uniform float clip, low; varying vec3 vW, vN, vL; varying vec2 vUv; ${FLASH} ${LENS}
void main() { // it is printed on both sides
  if (clip > .5) { if (vW.y < low) discard; } else { lens(.2, .7); between(); }
  vec3 n = normalize(vN); vec2 u = vUv; if (!gl_FrontFacing) { n = -n; u.x = (2. * floor(u.x * 4.) + 1.) / 4. - u.x; } vec3 c = pow(texture2D(map, u).rgb, vec3(2.2)); gl_FragColor = vec4(c * (vL * (.80 + .55 * n.x) + burstlight(n)), 1.);
}`;

// ---- the night over the town: the sky with its stars, the land before it, the river that shows the fireworks once more
export const townF = /* glsl */ `
uniform sampler2D map, mask, air, overMap; uniform float M, airM, time, high; uniform vec2 view; uniform vec4 from; uniform vec3 flash; varying vec3 vD; ${NOISE}
void main() {
  vec3 d = normalize(vD); vec2 o = cameraPosition.xz - from.xz; float a = max(dot(d.xz, d.xz), 1e-5), b = dot(o, d.xz), c = dot(o, o) - from.w * from.w;
  float t = min((-b + sqrt(max(b * b - a * c, 0.))) / a, 900.); vec3 x = normalize(vec3(o.x + d.x * t, d.y * t + (cameraPosition.y - from.y), o.y + d.z * t));
  vec2 u = vec2(atan(x.x, -x.z) / 6.2831853 + .5, clamp((degrees(asin(clamp(x.y, -1., 1.))) - view.x) / (view.y - view.x), .003, .997)), s = vec2(atan(d.x, -d.z) / 6.2831853 + .5, clamp((degrees(asin(clamp(d.y, -1., 1.))) - view.x) / (view.y - view.x), .003, .997));
  vec3 sky = pow(textureLod(air, s, 0.).rgb, vec3(2.6)) * airM, land = pow(textureLod(map, u, 0.).rgb, vec3(2.6)) * M; float edge = smoothstep(.30, .70, textureLod(mask, u, 0.).r);
  if (d.y > .02 && edge < .99) { // stars: more of them high up, where no lantern shines
    vec3 g = d * 70., i = floor(g), f = fract(g) - .5; float h = fract(sin(dot(i, vec3(12.99, 78.23, 37.72))) * 43758.55); vec3 q = f - (vec3(h, fract(h * 17.3), fract(h * 91.7)) - .5) * .7; float l = length(cross(q, d)), e = fwidth(l) + 1e-4, r = .022 + .030 * fract(h * 53.);
    if (h > .86) sky += vec3(.75, .86, 1.15) * pow(fract(h * 311.), 3.) * 1.5 * smoothstep(r + e, r * .3, l) * min(1., r / e * 1.3) * smoothstep(.03, .42, d.y) * (.8 + .2 * sin(time * (2. + 5. * fract(h * 7.)) + h * 90.)) * max(0., 1. - dot(sky, vec3(9.)));
  }
  if (high > .001) { // for someone who flies: taken 14 m up over the middle of the street, without what the page has as shapes
    vec3 q = cameraPosition - vec3(0., 14., -18.); q *= min(1., 60. / max(length(q), 1e-3)); q = normalize(q + d * 175.);
    vec4 e = textureLod(overMap, vec2(atan(q.x, -q.z) / 6.2831853 + .5, clamp((degrees(asin(clamp(q.y, -1., 1.))) + 10.) / 32., .004, .996)), 0.);
    land = mix(land, pow(e.rgb, vec3(2.6)) * 2., high); edge = mix(edge, smoothstep(.2, .8, e.a), high);
  }
  sky += flash * .009 * (.4 + .6 * smoothstep(.75, -.2, d.y)) * smoothstep(-.3, .8, d.z); land += flash * .014 * smoothstep(.0, .12, x.y + .06) * smoothstep(.2, .9, d.z);
  gl_FragColor = vec4(mix(sky, land, edge), 1.);
}`;
// ---- the town from above: see town.mjs. kind: 0 land, 1 a roof (uv: metres along the eave, courses of tiles), 2 a wall (uv: in the picture of
// all walls), 3 plain (uv.x: which colour), 4 a fence (uv: metres), 5 a fir, 6 the river
export const overV = /* glsl */ `
attribute float kind; varying vec3 vP; varying vec2 vUv; varying float vK;
void main() { vP = position; vUv = uv; vK = kind; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
export const overF = /* glsl */ `
uniform sampler2D near, top, walls, overMap, air; uniform float high, clip, time, airM; uniform vec2 view; varying vec3 vP; varying vec2 vUv; varying float vK; ${NOISE} ${FLASH}
#define vW vP
${LENS}
const vec3 MOON = vec3(.4284, .6428, .6351);
// the light of this night on something that looks along n: the sky's, and the moon's
vec3 heaven(vec3 n) { return n.y > 0. ? mix(vec3(.030, .021, .029), vec3(.0063, .0077, .0189), n.y * n.y) : mix(vec3(.030, .021, .029), vec3(.013, .008, .006), n.y * n.y); }
vec3 lit(vec3 n) { return heaven(n) + vec3(.078, .099, .134) * max(dot(n, MOON), 0.); }
float grey(vec3 c) { return dot(c, vec3(.3, .5, .2)); }
// what one sees straight down there: ground and roofs, with the shadows and the lanterns' light on them. soft: so many times coarser
vec3 down(vec2 p, float soft) {
  vec2 a = vec2(p.x + 52., 34. - p.y) / 104., b = vec2(p.x + 160., 142. - p.y) / 320.; float k = smoothstep(.5, .46, max(abs(a.x - .5), abs(a.y - .5)));
  vec3 c = vec3(0.); if (k < 1.) c = pow(texture2D(top, b, max(soft - 1.6, 0.)).rgb, vec3(2.6)); if (k > 0.) c = mix(c, pow(texture2D(near, a, soft).rgb, vec3(2.6)), k); return c * .5;
}
// round tiles in courses, against the plain slope they lie on
float tiles(vec3 n, vec3 p, vec2 q) {
  vec3 px = dFdx(p), py = dFdy(p); vec2 ux = dFdx(q), uy = dFdy(q); vec3 t = normalize((px * uy.y - py * ux.y) * sign(ux.x * uy.y - ux.y * uy.x) + 1e-9);
  float u = q.x / .29, v = q.y, a = smoothstep(.85, .3, fwidth(u)), b = smoothstep(.45, .1, fwidth(v)), one = hash(floor(vec2(u + .5, v)) + 3.7);
  float w = cos(u * 6.2832), f = fract(v), g = grey(lit(normalize(n - t * .55 * sin(u * 6.2832) * a))) / grey(lit(n));
  return g * mix(1., .50 + .62 * smoothstep(-1., .5, w), a) * mix(1., .80 + .34 * one, a) * mix(1., (1. - .60 * smoothstep(.86, .985, f)) * (1. + .30 * smoothstep(.12, .0, f)) * 1.06, b);
}
vec3 plain(float k) {
  return k < .5 ? vec3(.022, .016, .012) : k < 1.5 ? vec3(.060, .040, .026) : k < 2.5 ? vec3(.33, .022, .014) : k < 3.5 ? vec3(.105, .10, .092) : k < 4.5 ? vec3(.42, .39, .35) : k < 5.5 ? vec3(.05, .04, .03) : k < 6.5 ? vec3(.050, .054, .064) : k < 7.5 ? vec3(.030, .046, .115) : vec3(.045, .030, .024);
}
// the air between: warm towards the last light in the north
vec3 airy(vec3 c, vec3 p) {
  vec3 d = p - cameraPosition; float l = length(d), s = pow(clamp((-d.z / max(length(d.xz), 1e-3) + .25) / 1.25, 0., 1.), 1.8); return mix(c, mix(vec3(.030, .034, .060), vec3(.078, .056, .066), s), .50 * (1. - exp(-.0052 * max(l - 60., 0.))));
}
// what the river mirrors along r: the sky, the other bank, and two rows of lanterns
vec3 mirrored(vec3 p, vec3 r) {
  vec2 s = vec2(atan(r.x, -r.z) / 6.2831853 + .5, clamp((degrees(asin(clamp(r.y, -1., 1.))) - view.x) / (view.y - view.x), .003, .997)); vec3 c = pow(textureLod(air, s, 0.).rgb, vec3(2.6)) * airM;
  vec3 q = vec3(p.x, 0., p.z + 18.); q *= min(1., 60. / max(length(q), 1e-3)); q = normalize(q + r * 175.); vec4 e = textureLod(overMap, vec2(atan(q.x, -q.z) / 6.2831853 + .5, clamp((degrees(asin(clamp(q.y, -1., 1.))) + 6.) / 32., .22, .996)), 1.); c = mix(c, pow(e.rgb, vec3(2.6)) * 2., e.a);
  float t = (-55.7 - p.x) / r.x; vec3 h = p + r * t; // the bridge
  if (t > 0. && h.z > 15. && h.z < 84.) { float k = (h.z - 14.5) / 69.5, y = .25 + 1.21 * pow(abs(sin(k * 9.4248)), .8) + 1.6 * sin(k * 3.1416), z = (fract(k * 30. + .5) - .5) * 2.32, w = .24 + .010 * t; c = mix(c, vec3(.05, .006, .005), smoothstep(.9, .5, abs(h.y - y + .9))); c += mix(vec3(1.6, .80, .28), vec3(1.6, .14, .05), step(.5, fract(floor(k * 30. + .5) * .5 + .25))) * exp(-(z * z + (h.y - y) * (h.y - y)) / (w * w)) * .05 / (w * w); }
  t = (83.5 - p.z) / r.z; h = p + r * t; // the other bank
  if (t > 0. && abs(h.x) < 112.) { float z = (fract(h.x / 4. + .5) - .5) * 4., w = .24 + .010 * t; c += vec3(1.6, .62, .22) * exp(-(z * z + (h.y + .7) * (h.y + .7)) / (w * w)) * .05 / (w * w); }
  return c;
}
vec3 river(vec3 p) {
  vec3 E = p - cameraPosition; float l = length(E), k = smoothstep(170., 10., l); E /= l;
  vec2 q = p.xz * vec2(.62, 1.05), w = vec2(time * .13, time * .19), e = vec2(.09, 0.); float a = vn(q + w) + .5 * vn(q * 3.1 - w * 1.7), bx = vn(q + e + w) + .5 * vn((q + e) * 3.1 - w * 1.7), bz = vn(q + e.yx + w) + .5 * vn((q + e.yx) * 3.1 - w * 1.7);
  vec3 n = normalize(vec3((a - bx) * .5 * k, 1., (a - bz) * .5 * k)), r = reflect(E, n); r.y = abs(r.y) + .012; r = normalize(r); float f = .025 + .975 * pow(1. - max(dot(-E, n), 0.), 5.);
  return mix(vec3(.0022, .0036, .0066), mirrored(p, r), f) + flash * f * .1;
}
// the bank of the river: courses of cut stone, green where the water reaches
vec3 quay(vec3 p, vec3 n) {
  vec2 q = vec2(abs(n.x) > abs(n.z) ? p.z : p.x, p.y); float r = floor(q.y / .46); q.x += .41 * mod(r, 2.) + .17 * hash(vec2(r, 7.));
  vec2 b = vec2(q.x / .84, q.y / .46), f = fract(b); float j = smoothstep(0., .045, min(f.x, 1. - f.x) * .84) * smoothstep(0., .045, min(f.y, 1. - f.y) * .46);
  vec3 a = vec3(.100, .094, .088) * (.55 + .7 * hash(floor(b) + 3.)) * (.7 + .6 * vn(q * 4.)) * mix(1., mix(.30, 1., j), smoothstep(40., 12., length(p - cameraPosition)));
  a = mix(a, vec3(.024, .038, .018), .75 * smoothstep(-2.4, -3.8, p.y + .8 * vn(q * 1.7))); return a * (lit(n) * 1.3 + down(p.xz + n.xz * .8, 4.5) * 4. * smoothstep(-4.4, -.2, p.y) + burstlight(n));
}
void main() {
  if (clip > .5 || (high < .999 && hash(gl_FragCoord.xy) > high)) discard;
  if (vK > .5 && vK < 5.5) { lens(.2, .7); between(); }
  vec3 p = vP, n = normalize(cross(dFdx(p), dFdy(p))), c; float l = length(p - cameraPosition); vec3 warm = vec3(0.);
  if (vK > 5.5) { gl_FragColor = vec4(airy(river(p), p), 1.); return; }
  if (vK < .5 && abs(n.y) < .5 && p.y < -.3) c = quay(p, n);
  else if (vK < .5) {
    c = down(p.xz, 0.) * 1.5; c *= 1. + (.30 * vn(p.xz * 1.3) + .34 * vn(p.xz * 5.1) + .22 * vn(p.xz * 13.) - .42) * smoothstep(80., 8., l); c += .05 * burstlight(n);
  } else if (vK < 1.5) c = down(p.xz, 2.6) * tiles(n, p, vUv) + .05 * burstlight(n);
  else if (vK < 2.5) {
    c = pow(texture2D(walls, vUv).rgb, vec3(2.6)) * 3.; float dark = smoothstep(.16, .05, max(c.r, c.g)); c += c / vec3(.032, .023, .030) * vec3(.078, .099, .134) * .55 * max(dot(n, MOON), 0.) * dark + min(c * 6., vec3(.12)) * burstlight(n) * dark;
    c *= 1. + (vn(p.xz * 7. + p.y * 9.) - .5) * .25 * smoothstep(20., 3., l) * dark;
  } else {
    vec3 a; warm = down(p.xz, 4.5) * 5.; // the lanterns nearby, as far as the ground below shows them
    if (vK < 3.5) { a = plain(floor(vUv.x + .5)); a *= .8 + .4 * vn(vec2(p.x + p.z, p.y) * 9.); }
    else if (vK < 4.5) { float u = vUv.x / .20, i = floor(u), f = fract(u), e = fwidth(u); a = vec3(.075, .060, .048) * (.6 + .7 * hash(vec2(i, 5.))) * (.8 + .4 * vn(vec2(u * 9., vUv.y * 2.))) * mix(1., .35 + .65 * smoothstep(0., .08, min(f, 1. - f)), smoothstep(.6, .2, e)); }
    else { a = mix(vec3(.018, .036, .022), vec3(.044, .064, .032), vn(p.xz * .37) * .5 + .5 * vn(p.xz * 2.3 + p.y)); warm *= .6; }
    c = a * (lit(n) + warm * smoothstep(5., 1., p.y) + burstlight(n));
  }
  gl_FragColor = vec4(airy(c, p), 1.);
}`;
export const riverV = `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const riverF = /* glsl */ `
uniform sampler2D refl; uniform vec2 res; uniform float time, clip; varying vec3 vW; ${NOISE}
void main() {
  if (clip > .5) discard; vec2 p = vW.xz; vec3 E = normalize(cameraPosition - vW); vec2 g = (vec2(vn(p * vec2(.7, 1.5) + time * .5), vn(p * vec2(.7, 1.5) + 7. - time * .4)) - .5) * .11 + (vec2(vn(p * vec2(2.2, 5.) + time * .9), vn(p * vec2(2.2, 5.) + 3. - time * .8)) - .5) * .06; vec3 N = normalize(vec3(-g.x, 1., -g.y));
  float F = .02 + .98 * pow(1. - max(dot(N, E), 0.), 5.), j = hash(gl_FragCoord.xy + fract(time) * 31.) - .5; vec2 v = gl_FragCoord.xy / res + (viewMatrix * vec4(N.x, 0., N.z, 0.)).xy * vec2(.35, .8); vec3 R = vec3(0.); for (int i = 0; i < 7; i++) R += min(texture2D(refl, clamp(v + vec2(0., (float(i) - 3. + j) * .018), .002, .998)).rgb, vec3(8.));
  float edge = smoothstep(-15.2, -17.5, -vW.z) * smoothstep(-83., -70., -vW.z); gl_FragColor = vec4(max(R / 7. - .035, 0.) * F * 1.4 * edge, 1.);
}`;
