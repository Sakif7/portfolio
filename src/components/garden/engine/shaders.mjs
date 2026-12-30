// Everything the graphics card is told. Light was worked out once in Blender
// and lies in the pictures and on the corners; what is added live is his
// shadow, the shine, the fine grain up close, water, wind and haze.
//
// `eve` runs from 0, the morning, to 1, the evening after the last stamp.
//
// World axes: x east, y up, z south. "Blender axes" below: x east, y north,
// z up, the way the garden was built.

// The sun reaches this point of the air: 0 to 1, from a coarse grid. In another
// place out of doors (SITE) it stands somewhere else, and what is in its way was
// drawn once, seen from it.
export const SUN = /* glsl */ `
#ifdef SITE
uniform sampler2D sunMap; uniform mat4 sunMat; uniform vec3 sunW;
#define SUNW sunW
float sunAt(vec3 w) {
  vec3 p = (sunMat * vec4(w, 1.)).xyz; if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) return 1.;
  return step(p.z, unpackRGBAToDepth(texture2D(sunMap, p.xy)) + .0015);
}
#else
precision highp sampler3D;
uniform sampler3D vis; uniform vec3 visA, visB;
const vec3 SUNW = vec3(-.68850, .43837, -.57773);
float sunAt(vec3 w) { return texture(vis, (vec3(w.x, -w.z, w.y) - visA) / (visB - visA)).r; }
#endif`;

// His shadow, soft, and only where the sun would shine.
// In the hall (HALL) it is the light from the round window that throws it.
export const SHADE = /* glsl */ `
#include <packing>
${SUN}
#ifdef HALL
uniform sampler2D lampMap; uniform mat4 lampMat; uniform vec4 nave; uniform float bays[5], open_;
float reach(vec3 w) {
  vec4 q = lampMat * vec4(w, 1.); vec3 p = q.xyz / q.w;
  if (q.w < 0. || p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) return 0.;
  return open_ * step(p.z, unpackRGBAToDepth(texture2D(lampMap, p.xy)) + .0012);
}
// how far along the hall, and how far its lamps are on there
float along(vec3 w) { return dot(w.xz - nave.xy, nave.zw); }
float awake(vec3 w) {
  vec4 at = vec4(2.6, 6.2, 9.8, 12.7), e = smoothstep(at - 1.2, at + 1.2, vec4(along(w)));
  return mix(mix(mix(mix(bays[0], bays[1], e.x), bays[2], e.y), bays[3], e.z), bays[4], e.w);
}
#elif defined(FESTIVAL)
// lanterns throw it, not the moon
float reach(vec3 w) { return 1.; }
#elif defined(SITE)
float reach(vec3 w) { return sunAt(w + SUNW * .3 + vec3(0., .10, 0.)); }
#else
float reach(vec3 w) { return smoothstep(.12, .6, sunAt(w + SUNW * .3)); }
#endif
uniform sampler2D shMap; uniform float shOn, eve; varying vec4 vSh; varying vec3 vW;
float shade() {
  if (shOn < .5 || eve > .99) return 1.;
  vec3 p = vSh.xyz / vSh.w;
  if (p.x < .01 || p.x > .99 || p.y < .01 || p.y > .99 || p.z > 1.) return 1.;
  float s = 0., a = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283;
  for (int i = 0; i < 12; i++) {
    float r = sqrt((float(i) + .5) / 12.) * .0082, t = a + float(i) * 2.39996;
    s += step(unpackRGBAToDepth(texture2D(shMap, p.xy + vec2(cos(t), sin(t)) * r)) + .0012, p.z);
  }
  return 1. - s / 12.;
}
vec3 inShade(vec3 c) {
  float s = shade();
  if (s > .999) return c;
  float open = reach(vW);
  vec3 k = mix(vec3(.32, .37, .47), vec3(.10, .115, .155), smoothstep(.10, .80, dot(c, vec3(.3, .55, .15))));
  return c * mix(vec3(1.), k, (1. - s) * open * (1. - eve));
}`;

// Where his soles touch: a tight dark edge, and a wider soft one where his
// body keeps the light of the sky out.
const TOUCH = /* glsl */ `
uniform vec3 feet[4]; uniform vec2 press; uniform float footOn;
float touch() {
  if (footOn < .5) return 1.;
  float k = 1.;
  for (int i = 0; i < 2; i++) {
    vec3 a = feet[i * 2], b = feet[i * 2 + 1]; vec2 d = b.xz - a.xz;
    float t = clamp(dot(vW.xz - a.xz, d) / max(dot(d, d), 1e-4), -.35, 1.25);
    vec2 q = vW.xz - a.xz - d * t;
    float l = length(q), h = abs(vW.y - mix(a.y, b.y, clamp(t, 0., 1.)) + .03);
    if (h > .22) continue;
    float heel = smoothstep(.1, 1.1, t), pr = mix(1., i == 0 ? press.x : press.y, heel);
    k *= 1. - .80 * pr * smoothstep(.105, .040, l) * smoothstep(.20, .10, h);
    k *= 1. - .34 * smoothstep(.34, .04, l);
  }
  return k;
}`;

// What comes right up to the lens dissolves instead of filling the picture, and
// what is thin and stands between the lens and him makes way. The side of the
// fence that the lens has stepped through is not there. The grain changes with
// every frame, so that the eye sees it as clear glass.
export const LENS = /* glsl */ `
uniform float grain, gate, close, big; uniform vec3 chest; uniform vec4 cuts[6];
float dots() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * grain, vec2(.06711056, .00583715)))); }
void lens(float a, float b) { float d = distance(cameraPosition, vW) / big; if (d < b && dots() > smoothstep(a, b, d) + close) discard; }
void between() {
  if (vW.y < chest.y - .75 * big) return;
  // round the line to his chest, and round the one to his head
  vec3 a = chest - cameraPosition, b = a + vec3(0., .52 * big, 0.), q = vW - cameraPosition; float t = dot(q, a) / dot(a, a), u = dot(q, b) / dot(b, b);
  float r = min(t < 0. || t > .92 ? 99. : length(q - a * t), u < 0. || u > .92 ? 99. : length(q - b * u)) / big;
#ifdef SITE
  r *= .62; // beams of gates are wide
#endif
  if (r < .46 && dots() > smoothstep(.16, .46, r) + close) discard;
}
// in the grove a cane goes as a whole: only where it stands counts, not how high
void cane() {
  if (vW.x > -4. || vW.z < 6.) return;
  vec2 a = chest.xz - cameraPosition.xz, q = vW.xz - cameraPosition.xz; float t = dot(q, a) / dot(a, a), k = smoothstep(.5, 1.1, length(q));
  if (t > 0. && t < .92) k = min(k, smoothstep(.16, .46, length(q - a * t)));
  if (dots() > k + close) discard;
}
void fence() {
  for (int i = 0; i < 6; i++) if (cuts[i].w > .001 && dots() < cuts[i].w && abs(dot(vW.xz, cuts[i].xy) - cuts[i].z) < .3) discard;
}
void gateway() { if (dots() < cuts[0].w && abs(vW.x - 8.45) < 2.6 && abs(vW.z - 12.4) < 1.5) discard; }
void hillgate() { if (dots() < cuts[5].w && abs(vW.x + 8.72) < 1.6 && abs(vW.z + 12.6) < .95) discard; }`;

export const NOISE = /* glsl */ `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

// The light of a shot out of his arm: a line, from where it leaves to where it
// ends. o: how the surface looks without it, c: its own colour. Against the sun
// red light alone turns grass orange; so it also swallows what isn't red.
export const SHOT = /* glsl */ `
uniform vec4 shot; uniform vec3 shotTo;
vec3 flare(vec3 o, vec3 c, vec3 w, vec3 n) {
  if (shot.w < .002) return o;
  vec3 u = shotTo - shot.xyz; float t = clamp(dot(w - shot.xyz, u) / max(dot(u, u), 1e-4), 0., 1.);
  vec3 d = shot.xyz + u * t - w; float r = length(d) + .02, l = min(shot.w * (.25 + .75 * max(dot(n, d) / r, 0.)) / (.12 + r * r * (.72 + r * .34)), 3.);
  float g = dot(c, vec3(.3, .55, .15)); return o * mix(vec3(1.), vec3(.98, .05, .10), l / (l + .36)) + l * vec3(1., .008, .05) * mix(vec3(.09), clamp(c / mix(g, .12, .6), 0., 2.6) * .17, .62);
}`;

const EUL = /* glsl */ `
mat3 eul(vec3 e) { vec3 s = sin(e), c = cos(e); return mat3(c.z * c.y, s.z * c.y, -s.y, c.z * s.y * s.x - s.z * c.x, s.z * s.y * s.x + c.z * c.x, c.y * s.x, c.z * s.y * c.x + s.z * s.x, s.z * s.y * c.x - c.z * s.x, c.y * c.x); }`;

// What a surface is made of (the codes come from the export): which grain,
// how strong, how large, and how much it shines.
//           grain  strength  across  along   shine  rough
export const KINDS = [
  /* other   */ [0, 0.0, 1.0, 1.0, 0.1, 0.7],
  /* wood    */ [2, 0.34, 2.6, 0.72, 0.16, 0.62],
  /* stone   */ [1, 0.3, 1.9, 1.9, 0.16, 0.6],
  /* bark    */ [0, 0.42, 1.5, 1.5, 0.05, 0.8],
  /* tiles   */ [1, 0.22, 2.6, 2.6, 0.55, 0.42],
  /* lacquer */ [3, 0.07, 2.0, 1.0, 0.85, 0.26],
  /* plaster */ [1, 0.1, 1.2, 1.2, 0.03, 0.9],
  /* metal   */ [1, 0.12, 3.0, 3.0, 0.5, 0.36],
  /* bamboo  */ [3, 0.24, 3.4, 0.9, 0.3, 0.44],
  /* rope    */ [3, 0.36, 5.0, 5.0, 0.02, 0.9],
];

// What lies open to the sky: the heights, seen from above. And how white snow is there.
const OPEN = /* glsl */ `
uniform sampler2D cover; uniform float wet, snow;
float roof(vec2 p) { vec2 q = p / 40. + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return -9.; return 12. - 14. * unpackRGBAToDepth(texture2D(cover, q)); }
float skyward(vec3 w) { return smoothstep(-.20, -.05, w.y - roof(w.xz)); }
vec3 white(vec3 w, vec3 n) { return mix(vec3(.30, .36, .47) * (.72 + .28 * n.y) + vec3(1.15, .82, .52) * sunAt(w + SUNW * .3) * max(dot(n, SUNW), 0.), vec3(.052, .050, .088), eve); }`;

// Shine and grain, for everything solid.
const SURFACE = /* glsl */ `
uniform sampler2D det, envm; uniform vec4 kA[10], kB[10]; uniform float time, envK;
#ifdef SITE
uniform vec3 sunTone;
#endif
centroid varying vec3 vN, vG; flat varying float vK;
#if !defined(HALL) && !defined(SITE)
#define WEATHER
#endif
#ifdef WEATHER
${OPEN}
#endif
vec2 dirUv(vec3 d) { return vec2(atan(d.z, d.x) * .15915494 + .5, asin(clamp(d.y, -1., 1.)) * .31830989 + .5); }
vec3 surface(vec3 c) {
  int k = int(vK + .5); vec4 a = kA[k], b = kB[k];
  vec3 E = cameraPosition - vW; float far = length(E); E /= far;
  vec3 n = normalize(vN); if (dot(n, E) < 0.) n = -n;
  if (a.y > 0. && far < 16.) {
    vec3 g = normalize(vG + 1e-4), s = cross(n, g); float l = length(s);
    s = l > .15 ? s / l : normalize(cross(n, vec3(.3, .1, .9))); vec3 u = cross(s, n);
    vec4 d = texture2D(det, vec2(dot(vW, s) * a.z, dot(vW, u) * a.w));
    float v = a.x < .5 ? d.r : a.x < 1.5 ? d.g : a.x < 2.5 ? d.b : d.a;
    c *= 1. + (v - .5) * 2. * a.y * smoothstep(16., 7., far);
  }
  float gl = b.x, rough = b.y;
#ifdef WEATHER
  float sky = wet + snow > .002 ? skyward(vW) : 0.;
  if (wet > .002) { // rain darkens it, and whatever lies flat begins to mirror
    float w = wet * sky, up = smoothstep(.15, .95, n.y); c *= 1. - .40 * w; gl = mix(gl, 1.15, w * (.25 + .75 * up)); rough = mix(rough, .17, w * up);
  }
#endif
  if (gl > .01) {
    vec3 r = reflect(-E, n); float f = pow(1. - max(dot(n, E), 0.), 5.), lum = dot(c, vec3(.3, .55, .15));
    float open = smoothstep(.004, .10, lum);
    vec3 s = textureLod(envm, dirUv(r), rough * 7.).rgb * envK * (.030 + .97 * f) * open;
    float p = 2. / (rough * rough * rough * rough) - 2., h = pow(max(dot(normalize(E + SUNW), n), 0.), p);
#ifdef SITE
    vec3 warm = sunTone;
#else
    const vec3 warm = vec3(1., .72, .42);
#endif
    s += warm * h * (p + 8.) * .0042 * sunAt(vW + SUNW * .2) * step(0., dot(n, SUNW)) * (1. - eve);
    c += s * gl;
  }
#ifdef WEATHER
  if (snow > .002) { // it lies first where it's flat, in patches, and at last everywhere
    float p = texture2D(det, vW.xz * .13).g * .6 + texture2D(det, vW.xz * .41).r * .4, k = smoothstep(.30, .62, snow * 1.25 - (1. - smoothstep(.15, .85, n.y)) * .85 - (p - .5) * .8) * sky;
    c = mix(c, white(vW, n), k * .94);
  }
#endif
  return c;
}`;

// "centroid": at the edge of a thin shape the card would otherwise read these
// beside the shape, which shows as black and white dots.
const SOLID_V = /* glsl */ `
attribute vec4 nrm; attribute vec4 grn; uniform mat4 shMat;
varying vec3 vW; centroid varying vec3 vN, vG; varying vec4 vSh; flat varying float vK;`;
const SOLID_MAIN = /* glsl */ `
  vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vSh = shMat * w;
  vN = mat3(modelMatrix) * nrm.xyz; vG = mat3(modelMatrix) * grn.xyz; vK = floor(nrm.w * 127. + .5);
  gl_Position = projectionMatrix * viewMatrix * w;`;

// What glows with heat: dark red, orange, yellow. Kept low enough that the tone
// curve doesn't wash it out.
export const EMBER = /* glsl */ `
vec3 hot(float t) {
  vec3 c = mix(vec3(.10, .004, 0.), vec3(.46, .07, .003), smoothstep(.14, .46, t)); c = mix(c, vec3(.72, .29, .010), smoothstep(.42, .74, t)); c = mix(c, vec3(.92, .46, .008), smoothstep(.74, .98, t)); c = mix(c, vec3(2.4, 2.0, .60), smoothstep(.98, 1.2, t)); return c * smoothstep(.05, .22, t);
}`;

/** Solids with their light in a picture. */
/** What burns in the lake: a flame, or red where it is less than nothing. */
export const LAMP = `vec3 lamp(float w) { return w < 0. ? -w * vec3(1., .03, .05) : w * vec3(1., .42, .12); }`;
export const bakedV = `${SOLID_V} centroid varying vec2 vUv; void main() { vUv = uv; ${SOLID_MAIN} }`;
export const bakedF = /* glsl */ `
uniform sampler2D map, eveMap; uniform float M, eveM, clip, low, ember; centroid varying vec2 vUv;
${SHADE} ${TOUCH} ${SURFACE} ${LENS} ${SHOT}
#ifdef FIRES
uniform vec4 fires[FIRES];
${LAMP}
vec3 blaze(vec3 c) {
  vec3 n = normalize(vN), l = vec3(0.); for (int i = 0; i < FIRES; i++) { if (abs(fires[i].w) < .001) continue; vec3 d = fires[i].xyz - vW; float r = dot(d, d) + .05; l += lamp(fires[i].w) * max(dot(n, d) / sqrt(r), 0.) / (.35 + r * .7); }
  float g = max(dot(c, vec3(.3, .55, .15)), .002); return min(l, vec3(3.)) * mix(vec3(.24), clamp(c / g, 0., 2.5) * .20, .6);
}
#endif
#ifdef FESTIVAL
uniform sampler2D flashMap; uniform vec3 flash; uniform float beat; // what the fireworks light up, and the lanterns that go with the drum
#ifdef WETSTONE
uniform sampler2D wetMap, refl; uniform vec2 res, wetPx; ${NOISE}
// it has rained: water stands in the hollows, and the stones are damp
vec3 wetstone(vec3 c) {
  vec4 w = texture2D(wetMap, vUv); vec3 E = cameraPosition - vW; float far = length(E); E /= far; float wet = w.r, close = exp(-far * .11);
  vec2 g = vec2(texture2D(wetMap, vUv + vec2(wetPx.x, 0.)).g - texture2D(wetMap, vUv - vec2(wetPx.x, 0.)).g, texture2D(wetMap, vUv - vec2(0., wetPx.y)).g - texture2D(wetMap, vUv + vec2(0., wetPx.y)).g) * mix(1.5, .10, wet);
  vec2 p = vW.xz; g += (vec2(vn(p * 3.1 + time * .35), vn(p * 3.1 + 7.3 - time * .31)) - .5) * .020 * wet + (vec2(vn(p * 24.), vn(p * 24. + 5.)) - .5) * mix(.075, .004, wet) * close;
  vec3 N = normalize(vec3(-g.x, 1., -g.y)); float F = .03 + .97 * pow(1. - max(dot(N, E), 0.), 5.), k = mix(.30, 1., wet), j = hash(gl_FragCoord.xy + fract(time) * 47.) - .5, long_ = mix(.052, .0075, wet);
  vec2 v = gl_FragCoord.xy / res + (viewMatrix * vec4(N.x, 0., N.z, 0.)).xy * vec2(.55, .95); vec3 R = vec3(0.); for (int i = 0; i < 9; i++) { float t = (float(i) - 4. + j) / 4.; R += min(texture2D(refl, clamp(v + vec2((fract(float(i) * .618 + j) - .5) * long_ * .22, t * long_), .002, .998)).rgb, vec3(7.)); }
  return c * (1. - F * k) + R / 9. * F * k * 1.25;
}
#endif
#endif
#ifdef HALL
uniform vec4 away; uniform vec3 board; uniform float wakes, facet; // how far the big machine's own lamps burn, and how much less where they look away
#elif defined(WEATHER)
${EMBER}
uniform mat4 gone; // a box out of which something was taken, such as the hammer from the anvil
uniform vec4 hearth; uniform vec2 hearthTo; // the bed of embers: its middle, how hard it is blown at, and which way it lies
vec3 embers(vec3 c) {
  vec3 d = vW - hearth.xyz; vec2 q = vec2(d.x * hearthTo.x + d.z * hearthTo.y, d.z * hearthTo.x - d.x * hearthTo.y); if (abs(d.y) > .085 || abs(q.x) > .372 || abs(q.y) > .30) return c;
  // hottest in the middle and deep down; ash lies on top in flakes, and the draught wanders through
  float ash = texture2D(det, q * 1.7 + d.y * 2.).r * .5 + texture2D(det, q * 5.3 - d.y * 5.).g * .5, air = texture2D(det, q * .30 + vec2(time * .017, -time * .026)).r;
  float t = .50 + .26 * smoothstep(1.05, .2, length(q / vec2(.36, .28))) + (air - .5) * .9 + (ash - .5) * 1.1 - .34 * smoothstep(-.03, .055, d.y) + hearth.w * .26;
  return hot(t) + vec3(.090, .058, .042) * smoothstep(.50, .16, t);
}
#endif
void main() {
  if (clip > .5) { if (vW.y < low) discard; } else { lens(.2, .7); if (gate > -.5) between(); if (gate > 1.5) hillgate(); else if (gate > .5) gateway(); }
#ifdef HALL
  // the wall the lens looks through, and the board on it
  float left = dot(vW.xz, away.xy); if ((vW.y > away.w && left < away.z) || (left < board.x && vW.y > board.y && vW.y < board.z)) discard;
#elif defined(WEATHER)
  vec3 box = abs((gone * vec4(vW, 1.)).xyz); if (max(box.x, max(box.y, box.z)) < 1.) discard;
#endif
  vec3 c = pow(texture2D(map, vUv).rgb, vec3(2.6)) * M;
#ifdef HALL
  // what burns by itself is there before the lamps are
  float own = smoothstep(1.2, 2.6, max(c.r, c.b)); c *= max(awake(vW), ember * own) * mix(1., wakes * mix(1., pow(max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.), 1.5), facet), own);
#elif defined(WEATHER)
  if (eve > .001) c *= mix(vec3(1.), pow(texture2D(eveMap, vUv).rgb, vec3(2.6)) * eveM, eve);
  if (abs(vW.y - hearth.y) < .4) c = embers(c);
#endif
#ifdef FESTIVAL
  c = c * beat + flash * pow(texture2D(flashMap, vUv).rgb, vec3(2.2));
#endif
  vec3 o = inShade(clip > .5 ? c : surface(c)) * touch();
#ifdef WETSTONE
  o = wetstone(o);
#endif
#ifdef FIRES
  o += blaze(c);
#endif
  gl_FragColor = vec4(flare(o, c, vW, normalize(vN)), 1.);
}`;

/** Thin things, with light and colour on their corners. */
export const cornerV = `${SOLID_V} attribute vec4 color, color2; uniform float eve; centroid varying vec3 vC;
void main() { vC = mix(pow(color.rgb, vec3(2.6)), pow(color2.rgb, vec3(2.6)), eve) * 5.; ${SOLID_MAIN} }`;
export const cornerF = /* glsl */ `
uniform float clip, low; centroid varying vec3 vC; ${SHADE} ${SURFACE} ${LENS} ${SHOT}
#ifdef FESTIVAL
uniform vec3 flash; uniform float beat;
#endif
void main() { if (clip > .5) { if (vW.y < low) discard; } else {
  lens(.2, .7); between();
#ifdef WEATHER
  cane(); fence();
#endif
  } vec3 c = vC;
#ifdef FESTIVAL
  c = c * beat + flash * .060 * (.2 + .8 * max(dot(normalize(vN), vec3(0., .616, .788)), 0.));
#endif
  gl_FragColor = vec4(flare(inShade(clip > .5 ? c : surface(c)), c, vW, normalize(vN)), 1.); }`;

/** Things that move: lit from the light measured where they are. */
export const LIVE_LIGHT = /* glsl */ `
uniform vec3 amb[6]; uniform vec3 sunC; uniform float sunK;
vec3 lit(vec3 n) {
  vec3 q = n * n; ivec3 s = ivec3(n.x < 0. ? 1 : 0, n.y < 0. ? 1 : 0, n.z < 0. ? 1 : 0);
  return q.x * amb[s.x] + q.y * amb[s.y + 2] + q.z * amb[s.z + 4] + sunC * sunK * max(dot(n, SUNW), 0.);
}`;
export const liveV = /* glsl */ `
attribute vec4 color; uniform mat4 shMat; centroid varying vec3 vC, vN; varying vec3 vW; varying vec4 vSh; varying float vEnd;
void main() { vC = color.rgb; vEnd = color.a; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vSh = shMat * w; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const liveF = /* glsl */ `
uniform float clip, low, gain, glow, shine, envK; uniform sampler2D envm; centroid varying vec3 vC, vN; varying float vEnd; ${SHADE} ${LIVE_LIGHT} ${LENS} ${SHOT}
void main() {
  if (clip > .5) { if (vW.y < low) discard; } else lens(.7, 1.7);
  vec3 n = normalize(vN), E = normalize(cameraPosition - vW); if (dot(n, E) < 0.) n = -n;
  vec3 c = vC * lit(n) * gain + pow(max(dot(normalize(E + SUNW), n), 0.), 60.) * sunC * sunK * .25;
  if (shine > 0.) { // polished wood, or metal where the corner says so
    vec3 r = reflect(-E, n); vec2 q = vec2(atan(r.z, r.x) * .15915494 + .5, asin(clamp(r.y, -1., 1.)) * .31830989 + .5);
    float f = pow(1. - max(dot(n, E), 0.), 5.); vec3 s = textureLod(envm, q, 3.).rgb * envK * shine;
    c = c * (1. - .8 * vEnd) + s * mix(vec3(.05 + .95 * f), vC * 1.5, vEnd);
  }
  gl_FragColor = vec4(flare(inShade(c) + vC * glow, vC, vW, n), 1.);
}`;

/** Plants, one copy for every record. kind 0 grass and reeds, 1 petals, 2 blossom, 3 bush, 4 iris leaves. */
export const plantV = /* glsl */ `
attribute vec4 iA, iB; attribute vec3 iC, iD; uniform float time, sway, kind, many, thin, eve; uniform vec3 him; uniform mat4 shMat;
varying vec3 vL, vW; varying float vR; centroid varying float vH; varying vec4 vSh; ${EUL}
void main() {
  vH = kind > 3.5 ? clamp(position.z * 1.6, 0., 1.) : kind > 2.5 ? clamp(position.z / .8, 0., 1.) : uv.y;
  vec3 q = position * iA.w;
  if (many > 0.) {
    // further off fewer tufts stand, a little wider; each shrinks away before it goes
    vec4 at = modelMatrix * vec4(iA.xyz, 1.); float d = distance(cameraPosition.xz, at.xz);
    float keep = clamp(1.06 - (d - thin) / 21., .20, 1.), rank = (float(gl_InstanceID) + .5) / many;
    q.xy *= 1. + .75 * (1. - keep); q *= clamp((keep - rank) / .10, 0., 1.);
  }
  vec3 p = eul(iB.xyz) * q + iA.xyz;
  float gust = .55 + .55 * sin(time * .55 + dot(iA.xy, vec2(.33, -.24))) , g = sin(time * 1.5 + dot(iA.xy, vec2(1.1, .8))) + .5 * sin(time * 2.7 + dot(iA.xy, vec2(-2.1, 1.7)));
  p.xy += vec2(.8, -.6) * (g * .75 + gust) * sway * vH * vH;
  if (kind < .5 || kind > 3.5) { // the blades give way to his legs
    vec2 o = p.xy - him.xy; float l = length(o), k = smoothstep(.50, .10, l) * smoothstep(.7, .2, abs(iA.z - him.z)) * vH;
    p.xy += o / max(l, .04) * k * .15; p.z -= k * .06 * vH;
  }
  vL = mix(iC, iD, eve); vR = fract(iB.w); vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vSh = shMat * w; gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const plantF = /* glsl */ `
uniform vec3 lo, hi; uniform float gain, kind, snow; varying vec3 vL; varying float vR; centroid varying float vH; ${SHADE} ${SHOT}
#ifdef FESTIVAL
uniform vec3 flash;
#else
const vec3 flash = vec3(0.);
#endif
void main() {
  vec3 c = mix(lo, hi, fract(vR * 7.31));
  if (kind < .5 || kind > 3.5) c *= mix(.30, 1.30, vH);
  else if (kind > 1.5 && kind < 2.5) c = mix(vec3(.72, .20, .31), c, smoothstep(.0, .40, vH));
  else if (kind > 2.5) c *= mix(.35, 1.2, vH * vH);
  float sp = (kind < .5 || kind > 3.5) ? .030 * vH : kind > 2.5 ? .012 : 0.;
  if (snow > .002) c = mix(c, vec3(.62, .68, .76), smoothstep(.25, .95, snow * 1.2 - fract(vR * 3.7) * .25) * (kind > .5 && kind < 2.5 ? .8 : smoothstep(.25, .85, vH)));
  gl_FragColor = vec4(flare(inShade((c * gain + sp) * (vL + flash * .35)), c * gain, vW, vec3(0., 1., 0.)), 1.);
}`;

/** Petals in the air: they fall, drift and start again around the camera. */
export const airV = /* glsl */ `
attribute vec4 iA, iB; uniform float time, eve; uniform vec3 him; uniform mat4 shMat;
varying vec3 vL, vW; varying float vR; centroid varying float vH; varying vec4 vSh;
#include <packing>
${SUN} ${EUL}
#ifdef SITE
uniform vec3 airA, airB;
#else
const vec3 airA = vec3(.30, .32, .38), airB = vec3(2.1, 1.5, .95);
#endif
void main() {
  float s = fract(iB.w * 13.7); vec3 size = vec3(18., 18., 6.4);
  vec3 b = iA.xyz * vec3(1.31, 1.17, 1.) + vec3(time * (.16 + .2 * s), .35 * sin(time * .7 + iA.x * 2.) - time * .09, -time * (.22 + .22 * s));
  b = him + vec3(0., 0., 2.4) + mod(b - him + size * .5, size) - size * .5;
  vec3 e = abs(b - him - vec3(0., 0., 2.4)) / (size * .5); float k = (1. - smoothstep(.82, 1., max(e.x, e.y))) * smoothstep(-.1, .25, b.z) * (1. - smoothstep(.8, 1., e.z));
  k *= smoothstep(.55, 1.5, distance(cameraPosition, (modelMatrix * vec4(b, 1.)).xyz)); // none right at the lens
  vec3 p = eul(iB.xyz + time * vec3(1.7, 1.3, .9) * (.4 + s)) * (position * iA.w * 1.15 * k) + b;
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vL = mix(airA + airB * sunAt(vW), vec3(.115, .095, .15), eve);
  vR = fract(iB.w); vH = uv.y; vSh = shMat * w; gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** The petals that show the way to the next place. */
export const guideV = /* glsl */ `
attribute vec4 iA, iB; uniform float eve; uniform mat4 shMat; varying vec3 vL, vW; varying float vR; centroid varying float vH; varying vec4 vSh; ${EUL}
void main() {
  float near = smoothstep(.7, 1.9, distance(cameraPosition, (modelMatrix * vec4(iA.xyz, 1.)).xyz)); // none right at the lens
  vec3 p = eul(iB.xyz) * (position * iA.w * near) + iA.xyz; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vL = vec3(1.7, 1.45, 1.25) * mix(1., .42, eve); vR = fract(iB.w); vH = uv.y; vSh = shMat * w; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** Blossom and bamboo sprays: small pictures that face the camera. */
export const cardV = /* glsl */ `
attribute vec4 iA, iB; attribute vec3 iC, iD; uniform float time, sway, half_, row, rows, spin, eve; uniform vec2 shift; varying vec2 vUv; varying vec3 vL; varying float vR;
void main() {
  vec3 c = iA.xyz + vec3(cos(iB.z) * shift.x, sin(iB.z) * shift.x, shift.y) * iA.w; vR = fract(iB.w); float r = (vR - .5) * spin, id = mod(floor(iB.w), 4.);
  c.xy += vec2(.8, -.6) * (sin(time * 1.1 + dot(iA.xyz, vec3(1.1, .7, .5))) + .6 * sin(time * .55 + dot(iA.xy, vec2(.33, -.24)))) * sway * smoothstep(1., 4., iA.z);
  vec4 v = viewMatrix * modelMatrix * vec4(c, 1.);
  float near = smoothstep(.45, 1.5, -v.z); // out of the way of the lens
  vec2 q = position.xy; if (fract(vR * 9.7) > .5) q.x = -q.x;
  v.xy += mat2(cos(r), sin(r), -sin(r), cos(r)) * q * half_ * iA.w * 1.06 * near;
  vUv = vec2((id + uv.x) * .25, (rows - 1. - row + uv.y) / rows); vL = mix(iC, iD, eve); gl_Position = projectionMatrix * v;
}`;
export const cardF = /* glsl */ `
uniform sampler2D map; uniform float gain, clip, snow; uniform vec2 texels; uniform vec3 tintA, tintB; varying vec2 vUv; varying vec3 vL; varying float vR;
#ifdef FESTIVAL
uniform vec3 flash;
#else
const vec3 flash = vec3(0.);
#endif
void main() {
  vec2 q = vUv * texels; float l = min(.5 * log2(max(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))), 1e-6)), 2.6);
  vec4 t = textureLod(map, vUv, max(l - .6, 0.)); float a = smoothstep(.28, .62, t.a);
  if (a < (clip > .5 ? .5 : .03)) discard;
  vec3 c = pow(max(t.rgb, vec3(0.)), vec3(2.2)) * mix(tintA, tintB, fract(vR * 5.7)); c = mix(c, vec3(.74, .77, .82), snow * .55 * step(.35, fract(vR * 9.1)));
  gl_FragColor = vec4(c * (vL + flash * .27) * gain, a);
}`;

export const lilyV = `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const lilyF = `uniform float gain, eve; varying vec3 vP; ${NOISE} void main() { float n = vn(vP.xy * 3.1), m = vn(vP.xy * 40.); gl_FragColor = vec4(mix(vec3(.028, .070, .014), vec3(.110, .170, .036), n * .7 + m * .3) * gain * mix(1., .30, eve), 1.); }`;
export const koiV = `attribute vec4 color; uniform float time, ph; varying vec3 vC; void main() { vC = color.rgb; vec3 p = position; float k = clamp(.35 - p.x * 1.4, 0., 1.); p.y += sin(p.x * 8. + time * 4.2 + ph) * .030 * k; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
export const koiF = `uniform float gain, eve; varying vec3 vC; void main() { gl_FragColor = vec4(pow(max(vC, vec3(0.)), vec3(2.2)) * gain * mix(vec3(.92, 1., .95), vec3(.20, .12, .09), eve), 1.); }`;
/** The goldfish from the festival, among them. */
export const homeF = `uniform float gain, eve; varying vec3 vN, vW, vC, vL, vK; void main() { vec3 n = normalize(vN); gl_FragColor = vec4(vC * vL * gain * (.80 + .20 * abs(n.y)) * mix(vec3(.92, 1., .95), vec3(.20, .12, .09), eve), 1.); }`;

export const waterV = `varying vec3 vW; varying vec2 vB; void main() { vB = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const waterF = /* glsl */ `
uniform sampler2D refl; uniform vec2 res; uniform float time, eve, rain; uniform vec4 drops[4]; varying vec3 vW; varying vec2 vB; ${NOISE}
vec2 drizzle(vec2 p) {
  vec2 g = vec2(0.);
  for (int k = 0; k < 3; k++) {
    vec2 q = p * (3.1 + float(k) * 1.3) + float(k) * 17.3, i = floor(q), f = fract(q) - .5; float a = time * .95 + hash(i) * 9., n = floor(a), s = fract(a);
    if (hash(i + n * 1.7) > rain) continue;
    vec2 d = f - (vec2(hash(i + n), hash(i - n + 4.1)) - .5) * .5; float l = length(d) + 1e-3, w = l - s * .42; g += d / l * sin(w * 62.) * exp(-abs(w) * 22.) * (1. - s) * .13;
  }
  return g;
}
vec2 wave(vec2 p, vec2 d, float f, float s, float a) { return d * cos(dot(p, d) * f + time * s) * a; }
vec2 ring(vec2 p, vec2 c, float t, float k) { vec2 q = p - c; float r = length(q) + 1e-4, e = (1. - smoothstep(t * .42 - .25, t * .42, r)) * exp(-t * .45) * exp(-r * .7); return q / r * sin(r * 26. - t * 11.) * .09 * e * k; }
// inside the boat it is dry (the lines of its hull, as it was built in Blender)
uniform mat4 hull;
bool dry() {
  vec3 q = (hull * vec4(vB, -.10, 1.)).xyz; float u = q.x / 2.95 + .5; if (u < 0. || u > 1.) return false;
  float a = max(0., 1. - u / .60), b = max(0., (u - .6) / .4), h = .455 * (1. - pow(a, 2.3)) * (1. - .17 * b * b) + .030;
  float top = .335 + .235 * pow(max(0., 1. - u / .50), 2.) + .07 * b * b, low = .235 * pow(max(0., 1. - u / .34), 2.2) + .03 * pow(max(0., (u - .7) / .3), 2.);
  float k = clamp((q.z - low) / ((top - low) * .5), 0., 1.);
  return q.z > low && abs(q.y) < mix(h * .70, h * .856 + .012, k) - .010;
}
void main() {
  if (dry()) discard;
  float patchy = .35 + .9 * vn(vB * .55 + time * .05);
  vec2 g = wave(vB, vec2(.96, .28), 9.3, 1.1, .0035) + wave(vB, vec2(-.42, .91), 14.9, 1.4, .0055) + wave(vB, vec2(.31, -.95), 23., 2.1, .0070) + wave(vB, vec2(-.18, -.98), 36., 2.6, .0070) + wave(vB, vec2(.7, .71), 51., 3.3, .0050);
  g += (vec2(vn(vB * 14. + time * .6), vn(vB * 14. + 7.3 - time * .5)) - .5) * vec2(.010, .022); g *= patchy;
  g += ring(vB, vec2(-.6, -2.2), mod(time, 7.), 1.) + ring(vB, vec2(1.3, .3), mod(time + 2.6, 7.), 1.) + ring(vB, vec2(-2.6, .6), mod(time + 4.8, 7.), 1.);
  if (rain > .01) g += drizzle(vB);
  for (int i = 0; i < 4; i++) if (drops[i].w > 0.) g += ring(vB, drops[i].xy, time - drops[i].z, drops[i].w);
  vec3 E = cameraPosition - vW; float dist = length(E); E /= dist; vec3 N = normalize(vec3(g.x, 1., -g.y));
  float F = min(1., (.02 + .98 * pow(1. - max(dot(N, E), 0.), 5.)) * 1.6);
  vec2 o = gl_FragCoord.xy / res + vec2(g.x * .55, g.y * 1.35) * min(1., 6. / dist); vec3 R = vec3(0.); float j = hash(gl_FragCoord.xy) - .5;
  for (int i = 0; i < 6; i++) { float q = (float(i) - 2.5 + j) / 3.; R += texture2D(refl, clamp(o + vec2((mod(float(i), 2.) * 2. - 1.) * (1. - abs(q) * .45) * .0042, q * .017), .001, .999)).rgb; }
  R /= 6.; R *= 1. + .55 * smoothstep(.25, 1.1, max(R.r, R.g)); float k = .66;
  gl_FragColor = vec4(R * F + mix(vec3(.0105, .0135, .011), vec3(.0024, .0030, .0052), eve) * (1. - F) * k, F + (1. - F) * k);
}`;

/** The woods and hills. They stand on a ring thirty metres off, so that they shift as he walks. */
export const domeV = `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; }`;
/** The sky over the garden, by day and in the evening. */
const SKY = /* glsl */ `
uniform sampler2D skyMap; uniform float eve, time;
float over(vec3 x) { return degrees(asin(clamp(x.y, -1., 1.))) + 14.; }
float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float stars(vec3 d) {
  vec3 q = d * 150., i = floor(q), f = fract(q) - .5; float r = h3(i); if (r < .9905) return 0.;
  vec3 o = (vec3(h3(i + 3.1), h3(i + 7.7), h3(i + 11.3)) - .5) * .6; float b = h3(i + 5.9);
  return smoothstep(.17, .0, length(f - o)) * (.25 + .75 * b * b) * (.8 + .2 * sin(time * (1. + 3. * b) + r * 4000.));
}
// the morning sky is a small table of numbers with soft steps between them
vec3 dawn(vec3 d) {
  vec2 n = vec2(textureSize(skyMap, 0)), u = vec2(atan(d.x, -d.z) / 6.2831853 + .5, (over(d) + .5) / 105.) * n - .5, i = floor(u), f = u - i, g = 1. - f;
  vec2 a = g * g * g / 6., b = 2. / 3. - .5 * f * f * (2. - f), c = 2. / 3. - .5 * g * g * (2. - g), e = f * f * f / 6., s0 = a + b, s1 = c + e, p = (i - .5 + b / s0) / n, q = (i + 1.5 + e / s1) / n;
  return s0.y * (s0.x * textureLod(skyMap, p, 0.).rgb + s1.x * textureLod(skyMap, vec2(q.x, p.y), 0.).rgb) + s1.y * (s0.x * textureLod(skyMap, vec2(p.x, q.y), 0.).rgb + s1.x * textureLod(skyMap, q, 0.).rgb);
}
// the evening sky as it was lit in Blender: a warm glow where the sun went down, indigo above
vec3 dusk(vec3 d) {
  float h = max(d.y, 0.), s = max((dot(d.xz, vec2(-.76604, -.64279)) / sqrt(dot(d.xz, d.xz) + 1e-6) + .35) / 1.35, 0.);
  vec3 c = mix(vec3(.085, .135, .30), vec3(.010, .024, .088), sqrt(h));
  c = 1.3 * (c + pow(s, 2.6) * exp(-7.5 * h) * vec3(1., .34, .10) + .55 * pow(s, 1.3) * exp(-3.2 * h) * vec3(.52, .19, .27));
  return c * (1. - vec3(.424, .267, .304) * exp(-vec3(27.34, 16.79, 19.2) * h * h)); // haze towards the horizon
}
`;
/**
 * What someone sees who flies: high is how far that counts, 0 to 1. Two more
 * pictures of the land, one all round from 14 m up of what lies beyond the
 * shapes, one straight down on the bare ground; and firs and water that are
 * lit here, because no picture knows them from all sides.
 */
const HIGH = /* glsl */ `
uniform sampler2D highFar, highFarEve; uniform float high;
// far off, along d, from o: both as seen from where that picture was taken
vec3 beyond(vec3 o, vec3 d) {
  o *= min(1., 14. / max(length(o), 1e-3)); vec3 x = normalize(o + d * 260.);
  vec2 u = vec2(atan(x.x, -x.z) / 6.2831853 + .5, clamp((over(x) - 4.) / 32., .004, .996)); vec3 c = vec3(0.);
  if (eve < .999) { vec4 e = textureLod(highFar, u, 0.); c = mix(dawn(d), pow(e.rgb, vec3(2.6)) * 3., e.a); }
  if (eve > .001) { vec4 e = textureLod(highFarEve, u, 0.); c = mix(c, mix(dusk(d) + vec3(.62, .66, .80) * stars(d) * smoothstep(.06, .42, d.y), pow(e.rgb, vec3(2.6)) * 1.6, e.a), eve); }
  return c;
}
// the colour of the air that way: it stands in the lowest rows of that picture
vec3 air(vec3 d) {
  vec2 u = vec2(atan(d.x, -d.z) / 6.2831853 + .5, .018); vec3 c = vec3(0.);
  if (eve < .999) c = pow(textureLod(highFar, u, 0.).rgb, vec3(2.6)) * 3.;
  if (eve > .001) c = mix(c, pow(textureLod(highFarEve, u, 0.).rgb, vec3(2.6)) * 1.6, eve);
  return c;
}`;
export const domeF = /* glsl */ `
uniform sampler2D map, eveMap, farMap; uniform float M, eveM; varying vec3 vD; const vec3 P0 = vec3(.4, 1.9, 1.4);
float up(vec3 x) { return degrees(asin(clamp(x.y, -1., 1.))) + 14.; }
// where in the picture it is; lower than this lies the garden itself, which isn't in it
vec2 at(vec3 x) { return vec2(atan(x.x, -x.z) / 6.2831853 + .5, clamp(up(x) / 64., .06, .998)); }
float far(vec3 x) { return 64. * exp2(textureLod(farMap, at(x), 0.).r); }
// the picture was taken in the middle of the garden. From elsewhere one sees the woods and mountains a little from another side:
// the line of sight is followed until it's as far off as what the picture shows there
vec3 seen(vec3 o, vec3 d) {
  vec3 x = normalize(o + d * 300.); float b = dot(o, d), oo = dot(o, o);
  for (int i = 0; i < 4; i++) { float r = far(x); x = normalize(o + d * (sqrt(max(b * b - oo + r * r, 0.)) - b)); }
  return x;
}
${SKY} ${HIGH}
void main() {
  // both pictures hold only what stands before the sky
  vec3 d = normalize(vD), col = vec3(0.), o = cameraPosition - P0; o *= min(1., 9. / max(length(o), 1e-3)); // from high up no more than that
  vec2 u = at(seen(o, d));
  if (eve < .999) { vec4 e = textureLod(map, u, 0.); col = mix(dawn(d), pow(e.rgb, vec3(2.6)) * M, e.a); }
  if (eve > .001) {
    vec4 e = textureLod(eveMap, u, 0.);
    col = mix(col, mix(dusk(d) + vec3(.62, .66, .80) * stars(d) * smoothstep(.06, .42, d.y), pow(e.rgb, vec3(2.6)) * eveM, e.a), eve);
  }
  if (high > .001) col = mix(col, beyond(cameraPosition - vec3(.4, 14., 1.4), d), high);
  gl_FragColor = vec4(col, 1.);
}`;

/**
 * What stands outside the fence: plain shapes that take their colours from what was rendered from the middle of the garden.
 * kind: 0 ground, 1 things, 2 blossoms, of which only the flowers are there, 3 what stands in the lake, upside down: it's drawn
 * flat on the water, where one sees its mirror image.
 */
const LAKE = "const float LAKE = -1.55;";
export const outsideV = `attribute float kind, low; uniform float time, high; varying vec3 vP, vS; varying float vK; varying vec2 vL; ${LAKE}
void main() {
  vP = vS = position; vK = kind;
  // for someone who flies there is a finer strip of land right round the fence (rim, in outside.mjs): the coarse land makes room for it
  if (high > 0. && abs(kind) < .5) {
    vec2 q = max(vec2(-13.6, -14.2) - vP.xz, vP.xz - vec2(14.55, 13.1));
    vP.y -= high * 1.5 * (1. - smoothstep(6.4, 8., max(q.x, q.y)));
  }
  // how low one sees the lake: for the water, and for the meadow before it; the shore over there has nothing before it
  float l = low / 64.; vL.x = l > 50. ? l - 100. : l; vL.y = l < 50. && length(position.xz - vec2(.4, 1.4)) < 33. ? l : 90.;
  if (kind > 2.5 && kind < 3.5) {
    vec3 c = cameraPosition, q = vec3(position.x, 2. * LAKE - position.y, position.z); vP = c + (q - c) * (c.y - LAKE) / max(c.y - q.y, .1);
    vP.xz += .07 * sin(vP.zx * vec2(2.3, 1.7) + time * vec2(.8, 1.1)); vP.y += .03;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); if (kind > 2.5 && kind < 3.5 && cameraPosition.y < 0.) gl_Position = vec4(2., 2., 2., 1.);
}`;
export const outsideF = /* glsl */ `
uniform sampler2D map, things, eveMap, eveThings, highTop, highTopEve, rimTop, rimTopEve; uniform vec2 M, eveM; varying vec3 vP, vS; varying float vK; varying vec2 vL; ${LAKE} ${NOISE} ${SKY} ${HIGH}
#define vW vP
${LENS}
vec2 seen(vec3 p) { vec3 x = normalize(p - vec3(.4, 1.9, 1.4)); return vec2(atan(x.x, -x.z) / 6.2831853 + .5, degrees(asin(clamp(x.y, -1., 1.)))); }
// small waves run over the lake
float waves(vec3 p) { return (vn(p.xz * vec2(.6, 2.1) + time * vec2(.14, .32)) + .6 * vn(p.xz * vec2(1.7, 5.3) - time * vec2(.35, .6)) - .8) * smoothstep(130., 35., length(p - cameraPosition)); }
vec3 ground(vec3 p) {
  // from the middle a rise in the meadow hides the shore: on this side of it is only grass, on the other only water
  vec2 q = seen(p); bool lake = p.y < LAKE + .025; q.y = lake ? max(q.y, vL.x + .2) : min(q.y, vL.y - .2); q.y = clamp((q.y + 14.) / 64., .002, .998); vec3 c = vec3(0.);
  if (eve < .999) c = pow(textureLod(map, q, 0.).rgb, vec3(2.6)) * M.x;
  if (eve > .001) c = mix(c, pow(textureLod(eveMap, q, 0.).rgb, vec3(2.6)) * eveM.x, eve);
  if (lake) return c * (1. + .2 * waves(p));
  // close by the meadow is finer than the picture of it
  return c * (1. + (.26 * vn(p.xz * 1.3) + .3 * vn(p.xz * 5.1) - .28) * smoothstep(70., 12., length(p - cameraPosition)));
}
vec4 thing(vec3 p) {
  vec2 q = seen(p); q.y = clamp((q.y + 8.) / 32., .002, .998); vec4 t = textureLod(things, q, 0.); t.rgb = pow(t.rgb, vec3(2.6)) * M.y;
  if (eve > .001) t.rgb = mix(t.rgb, pow(textureLod(eveThings, q, 0.).rgb, vec3(2.6)) * eveM.y, eve);
  return t;
}
const vec3 SUNA = vec3(-.6885, .43837, -.57773);
// the air between him and it: the colour of what lies far behind it
vec3 airy(vec3 c, vec3 p) {
  vec3 d = p - cameraPosition; return mix(c, air(d), 1. - exp(-.0074 * max(length(d) - 22., 0.)));
}
// in the picture from the middle the air lies on it already: that is taken off first
vec3 nearer(vec3 c, vec3 p) {
  vec3 d = p - vec3(.4, 1.9, 1.4); float k = 1. - exp(-.0074 * max(length(d) - 26., 0.)); return airy(max((c - air(d) * k) / (1. - k), c * .3), p);
}
// water from above: dark where one looks down into it, a mirror far out
vec3 water(vec3 p) {
  vec3 E = p - cameraPosition; float l = length(E); E /= l; float k = smoothstep(170., 10., l);
  vec2 q = p.xz * vec2(.9, 1.5), w = vec2(time * .22, time * .31), e = vec2(.09, 0.); float a = vn(q + w) + .5 * vn(q * 3.1 - w * 1.7), bx = vn(q + e + w) + .5 * vn((q + e) * 3.1 - w * 1.7), bz = vn(q + e.yx + w) + .5 * vn((q + e.yx) * 3.1 - w * 1.7);
  vec3 n = normalize(vec3((a - bx) * .55 * k, 1., (a - bz) * .55 * k)), r = reflect(E, n); r.y = abs(r.y) + .012; r = normalize(r);
  float f = .025 + .975 * pow(1. - max(dot(-E, n), 0.), 5.); vec3 c = mix(vec3(.010, .026, .034), vec3(.004, .008, .016), eve);
  c = mix(c, beyond(vec3(0.), r), f); return c + vec3(9., 6.2, 3.4) * (1. - eve) * pow(max(dot(r, SUNA), 0.), 700.) * k;
}
vec3 below(vec3 p) {
  if (p.y < LAKE + .025) return water(p);
  vec2 u = vec2(p.x + 160., 160. - p.z) / 320.; vec3 c = vec3(0.);
  if (eve < .999) c = pow(texture2D(highTop, u).rgb, vec3(2.6)) * .5;
  if (eve > .001) c = mix(c, pow(texture2D(highTopEve, u).rgb, vec3(2.6)) * .25, eve);
  // round the garden there is a picture that knows what throws its shadow over the fence
  float k = smoothstep(31., 26., max(abs(p.x), abs(p.z)));
  if (k > 0.) {
    vec3 r = vec3(0.); u = vec2(p.x + 32., 32. - p.z) / 64.;
    if (eve < .999) r = pow(texture2D(rimTop, u).rgb, vec3(2.6)) * .5;
    if (eve > .001) r = mix(r, pow(texture2D(rimTopEve, u).rgb, vec3(2.6)) * .25, eve);
    c = mix(c, r, k);
  }
  // the way from the gate to the town, between the lanterns, is trodden earth
  if (p.z > 13.) {
    float w = abs(p.x - 8.4 + .5 * sin(p.z * .21)) + .5 * vn(p.xz * 1.6) + .2 * vn(p.xz * 6.) - .35;
    c *= mix(vec3(1.), mix(vec3(2.3, 1.42, 1.95), vec3(1.7, 1.36, 1.7), eve), .85 * smoothstep(1.2, .6, w) * smoothstep(13., 13.9, p.z) * smoothstep(86., 58., p.z));
  }
  c *= 1. + (.30 * vn(p.xz * 1.3) + .34 * vn(p.xz * 5.1) + .22 * vn(p.xz * 13.) - .42) * smoothstep(90., 10., length(p - cameraPosition));
  return airy(c, p);
}
// a fir lit from the side where the sun stands, darker the deeper in it
vec3 fir(vec3 p) {
  vec3 n = normalize(cross(dFdx(p), dFdy(p))), E = cameraPosition - p; if (dot(n, E) < 0.) n = -n;
  float up = .5 + .5 * n.y, sun = max(dot(n, SUNA) * .85 + .15, 0.), g = vn(p.xz * .37) * .5 + .5 * vn(p.xz * 2.3 + p.y);
  vec3 c = mix(vec3(.013, .025, .015), vec3(.027, .039, .018), g);
  vec3 l = mix(vec3(.42, .54, .70) * (.25 + .75 * up) + vec3(3.0, 2.15, 1.30) * sun, vec3(.13, .16, .30) * (.3 + .7 * up) + vec3(.20, .08, .05) * max(n.x * -.6 + n.z * -.4, 0.), eve);
  return airy(c * l, p);
}
// a roof's back, which no picture from the middle of the garden can know: tiles in this light
vec3 roof(vec3 p, vec3 c) {
  vec3 n = normalize(cross(dFdx(p), dFdy(p))); if (dot(n, cameraPosition - p) < 0.) n = -n; if (n.y < .3 || dot(n, vec3(.4, 1.9, 1.4) - p) > 0.) return c;
  vec3 l = mix(vec3(.42, .54, .70) * (.25 + .75 * n.y) + vec3(3.0, 2.15, 1.30) * max(dot(n, SUNA), 0.), vec3(.13, .16, .30) * (.3 + .7 * n.y), eve); return airy(vec3(.036, .039, .046) * (.8 + .4 * vn(p.xz * .9)) * l, p);
}
// what stands in the lake: from the middle of the garden all of it is before the sun. Here it has its own colours: a red gate, and stone
vec3 stands(vec3 p) {
  vec3 n = normalize(cross(dFdx(p), dFdy(p))); if (dot(n, cameraPosition - p) < 0.) n = -n; float up = .5 + .5 * n.y, y = p.y - LAKE;
  vec3 a = length(p.xz - vec2(-74., -35.5)) < 12. ? mix(vec3(.020, .016, .015), vec3(.30, .034, .018), smoothstep(1.2, 1.5, y) * smoothstep(15.2, 14.6, y)) : vec3(.105, .102, .092) * (.75 + .5 * vn(p.xz * 2.1 + p.y * 1.3));
  vec3 l = mix(vec3(.42, .54, .70) * (.25 + .75 * up) + vec3(3.0, 2.15, 1.30) * max(dot(n, SUNA), 0.), vec3(.13, .16, .30) * (.3 + .7 * up) + vec3(.20, .08, .05) * max(n.x * -.6 + n.z * -.4, 0.), eve); return airy(a * l, p);
}
void main() {
  if (vK > .5 && high > .3) { lens(.5, 1.7); between(); } // between the firs, when he flies there
  if (vK < .5) { vec3 c = vec3(0.); if (high < .999) c = ground(vP); if (high > .001) c = mix(c, below(vP), high); gl_FragColor = vec4(c, 1.); return; }
  if (vK > 3.5) { vec3 c = vec3(0.); if (high < .999) c = thing(vS).rgb; if (high > .001) c = mix(c, fir(vP), high); gl_FragColor = vec4(c, 1.); return; }
  vec4 t = thing(vS); float a = 1.; bool lake = vS.x < -42. && vS.z < 8. && vS.z > -90. && vS.y < 16.;
  if (high > .001 && lake && (vK < 1.5 || vK > 2.5)) t.rgb = mix(t.rgb, stands(vS), high);
  else if (high > .001 && vK < 1.5) t.rgb = mix(t.rgb, roof(vP, nearer(t.rgb, vP)), high);
  if (vK > 2.5) {
    if (vS.y < LAKE) discard;
    float g = clamp((cameraPosition.y - LAKE) / length(cameraPosition - vP), 0., 1.); vec3 own = t.rgb; t.rgb = mix(ground(vP - vec3(0., .03, 0.)), t.rgb, (.02 + .9 * pow(1. - g, 5.)) * clamp(.9 + .5 * waves(vP), 0., 1.) * smoothstep(12., 32., length(cameraPosition - vP)));
    // from above it takes the place of the sky that the water shows, so it is darker than all round it
    if (high > .001) t.rgb = mix(t.rgb, airy(mix(mix(vec3(.010, .026, .034), vec3(.004, .008, .016), eve), own, (.025 + .975 * pow(1. - g, 5.)) * (.8 + .4 * waves(vP))), vP), high);
  } else if (vK > 1.5) { a = clamp((t.a - .5) / max(fwidth(t.a), .02) + .5, 0., 1.); if (a < .05) discard; }
  gl_FragColor = vec4(t.rgb, a);
}`;

/** All that is too far off to walk to, in another place: `view` says how far down and up the picture goes, `from` where it was taken and how far off things stand in it. */
export const farF = /* glsl */ `
uniform sampler2D map; uniform float M, time; uniform vec2 view; uniform vec4 from; varying vec3 vD;
void main() {
  vec3 d = normalize(vD); vec2 o = cameraPosition.xz - from.xz; float a = max(dot(d.xz, d.xz), 1e-5), b = dot(o, d.xz), c = dot(o, o) - from.w * from.w;
  float t = min((-b + sqrt(max(b * b - a * c, 0.))) / a, 900.); vec3 x = vec3(o.x + d.x * t, d.y * t + (cameraPosition.y - from.y) * .3, o.y + d.z * t); x = normalize(x);
  vec2 u = vec2(atan(x.x, -x.z) / 6.2831853 + .5, (degrees(asin(clamp(x.y, -1., 1.))) - view.x) / (view.y - view.x));
  vec3 c0 = pow(textureLod(map, vec2(u.x, clamp(u.y, .004, .996)), 0.).rgb, vec3(2.6)) * M;
  gl_FragColor = vec4(c0, 1.);
}`;

export const smokeV = `attribute float seed; uniform vec3 org; uniform float time; varying vec2 vP; varying float vA; void main() { float l = fract(seed + time * .04), s = .16 + l * .85; vec3 c = org + vec3(l * 1.5 + .18 * sin(l * 7. + seed * 20.), .1 * sin(l * 5. + seed * 9.), l * 2.7); vec4 v = viewMatrix * modelMatrix * vec4(c, 1.); v.xy += position.xy * s; vP = position.xy; vA = smoothstep(0., .15, l) * pow(1. - l, 1.4); gl_Position = projectionMatrix * v; }`;
export const smokeF = `uniform float eve; varying vec2 vP; varying float vA; void main() { float r = dot(vP, vP); gl_FragColor = vec4(mix(vec3(.62, .55, .47), vec3(.17, .13, .15), eve), max(0., 1. - r) * max(0., 1. - r) * .085 * vA); }`;

/** His name behind the house: a dark shape that the haze takes in. */
export const nameV = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const nameF = `uniform sampler2D map; uniform float show, eve; varying vec2 vUv; void main() { float a = texture2D(map, vUv).r * show; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(.05, .03, .025), vec3(1.25, .98, .70), eve), a); }`;

// ---- from the drawn scene to the picture on screen
export const fsV = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export const copyF = `uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = texture2D(t, vUv); }`;

/** Sunlit haze: walks along the line of sight and gathers the light on the way. */
export const fogF = /* glsl */ `
precision highp sampler3D; uniform sampler2D tD; uniform mat4 inv; uniform vec3 cam, amb, sun, visA, visB; uniform sampler3D vis; uniform float frame, more, eve; varying vec2 vUv;
const vec3 SUN = vec3(-.68850, .57773, .43837);
float hg(float c, float g) { return (1. - g * g) / (12.566 * pow(1. + g * g - 2. * g * c, 1.5)); }
void main() {
  float z = texture2D(tD, vUv).x; vec4 h = inv * vec4(vec3(vUv, z) * 2. - 1., 1.); vec3 r = h.xyz / h.w - cam; float L = min(length(r), 26.); r = normalize(r);
  vec3 o = vec3(cam.x, -cam.z, cam.y), d = vec3(r.x, -r.z, r.y);
  float ct = dot(d, SUN), p0 = hg(ct, .62), p1 = hg(ct, .72), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * frame, vec2(.06711056, .00583715)))), dt = L / 26., T = 1.; vec3 S = vec3(0.);
  for (int i = 0; i < 26; i++) {
    vec3 p = o + d * (float(i) + j) * dt; float v = texture(vis, (p - visA) / (visB - visA)).r;
    vec3 q = abs(p - vec3(-1.6, .4, 2.6)) - vec3(7.0, 5.4, 2.6); float box = 1. - smoothstep(-1.4, .6, max(q.x, max(q.y, q.z)));
    float s0 = p.z < 15. ? .008 * more : 0., s1 = .016 * box * more, s = s0 + s1 + 1e-6;
    vec3 l = sun * (1. - eve) * v * (s0 * p0 * vec3(1., .97, .93) + s1 * p1 * vec3(1., .95, .88)) + mix(amb, vec3(.075, .052, .095), eve) * s; float e = exp(-s * dt); S += T * l * (1. - e) / s; T *= e;
  }
  gl_FragColor = vec4(S, T);
}`;
/** The air of another place out of doors: haze that the low sun lights, with the shadows of trees and gates in it. */
/**
 * What the air does to things further off than the haze pass goes. air: how
 * thick, how much at most, and from how many metres on; airS on the side of the
 * sun or the moon, airB on the other.
 */
export const FAR_AIR = /* glsl */ `
uniform vec3 far_, farS, farB;
vec4 farAir(vec3 r, float l, vec3 s) { float k = pow(clamp((dot(normalize(r.xz + 1e-5), normalize(s.xz)) + .25) / 1.25, 0., 1.), 1.8); return vec4(mix(farB, farS, k), far_.y * (1. - exp(-far_.x * max(l - far_.z, 0.)))); }`;
export const siteFogF = /* glsl */ `
#include <packing>
#define SITE
${SUN} ${FAR_AIR}
uniform sampler2D tD; uniform mat4 inv; uniform vec3 cam, amb, sun; uniform float frame, more, thick, low, deep; varying vec2 vUv;
float hg(float c, float g) { return (1. - g * g) / (12.566 * pow(1. + g * g - 2. * g * c, 1.5)); }
void main() {
  float z = texture2D(tD, vUv).x; vec4 h = inv * vec4(vec3(vUv, z) * 2. - 1., 1.); vec3 r = h.xyz / h.w - cam; float L0 = length(r), L = min(L0, 42.); r = normalize(r);
  float ct = dot(r, sunW), p = hg(ct, .74) * .8 + hg(ct, .25) * .2, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * frame, vec2(.06711056, .00583715)))), dt = L / 24., T = 1.; vec3 S = vec3(0.);
  for (int i = 0; i < 24; i++) {
    vec3 q = cam + r * (float(i) + j) * dt; float s = thick * more * (1. + deep * smoothstep(low + 8., low, q.y)) + 1e-6;
    vec3 l = (sun * sunAt(q) * p + amb) * s; float e = exp(-s * dt); S += T * l * (1. - e) / s; T *= e;
  }
  if (z < .99999999 && L0 < 220.) { vec4 a = farAir(r, L0, sunW); S += T * a.rgb * a.a; T *= 1. - a.a; }
  gl_FragColor = vec4(S, T);
}`;
export const combineF = /* glsl */ `
uniform sampler2D tS, tF, tD; uniform vec2 fpx; uniform float near, far; varying vec2 vUv;
float lz(vec2 u) { float z = texture2D(tD, u).x * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
void main() {
  float z0 = lz(vUv); vec2 b = (floor(vUv / fpx - .5) + .5) * fpx; vec4 s = vec4(0.); float w = 0.;
  for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++) { vec2 u = b + vec2(float(x), float(y)) * fpx; float k = exp(-abs(lz(u) - z0) * 9. / z0) + 1e-4; s += texture2D(tF, u) * k; w += k; }
  s /= w; gl_FragColor = vec4(min(texture2D(tS, vUv).rgb, vec3(40.)) * s.a + s.rgb, 1.);
}`;
export const downF = `uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vUv; vec3 g(vec2 o) { vec3 c = texture2D(t, vUv + o * px).rgb; if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= max(0., min(l, 12.) - 1.) / max(l, 1e-4); } return c; } void main() { gl_FragColor = vec4((g(vec2(-1, -1)) + g(vec2(1, -1)) + g(vec2(-1, 1)) + g(vec2(1, 1))) * .25, 1.); }`;
export const upF = `uniform sampler2D a, b; uniform vec2 px; varying vec2 vUv; void main() { vec3 s = texture2D(b, vUv).rgb * 4.; s += (texture2D(b, vUv + vec2(px.x, 0.)).rgb + texture2D(b, vUv - vec2(px.x, 0.)).rgb + texture2D(b, vUv + vec2(0., px.y)).rgb + texture2D(b, vUv - vec2(0., px.y)).rgb) * 2.; s += texture2D(b, vUv + px).rgb + texture2D(b, vUv - px).rgb + texture2D(b, vUv + vec2(px.x, -px.y)).rgb + texture2D(b, vUv + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(texture2D(a, vUv).rgb + s / 16., 1.); }`;

/** Out of focus: everything not at his distance softens, for the start, the book and photos. */
export const blurF = /* glsl */ `
uniform sampler2D t, tD; uniform vec2 px; uniform float near, far, focus, wide, all; varying vec2 vUv;
float lz(vec2 u) { float z = texture2D(tD, u).x * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
float coc(vec2 u) { float z = lz(u); return max(all, clamp(abs(z - focus) / z * 1.15 - .06, 0., 1.) * wide); }
void main() {
  float c0 = coc(vUv), z0 = lz(vUv); vec3 s = texture2D(t, vUv).rgb; float w = 1., a = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283;
  for (int i = 0; i < 40; i++) { float r = sqrt((float(i) + .5) / 40.), g = a + float(i) * 2.39996; vec2 u = vUv + vec2(cos(g), sin(g)) * r * max(c0, .0) * px; float c = coc(u), k = lz(u) < z0 - .3 ? smoothstep(r * c0 - 2., r * c0 + 1., c) : 1.; vec3 q = texture2D(t, u).rgb; k *= 1. + min(dot(q, vec3(.33)), 4.) * .35; s += q * k; w += k; }
  gl_FragColor = vec4(s / w, 1.);
}`;

/** The film look: glow, darker corners, and Blender's colours from a table. */
export const outF = /* glsl */ `
precision highp sampler3D; uniform sampler2D t, bl; uniform sampler3D lut; uniform float frame, vig, asp, dim, warm, glow, cool, mist, now, hush; uniform vec3 cloud; varying vec2 vUv; ${NOISE}
// through a cloud: it rushes past on all sides, and closes from the edge to the middle
float rush(float a, float l) { return vn(vec2(a * 2.1, l * 2.2 - now * 3.1)) * .5 + vn(vec2(a * 4.7 + 9., l * 4.1 - now * 5.3)) * .3 + vn(vec2(a * 11., l * 6.3 - now * 8.7)) * .2; }
vec3 clouded(vec3 c) {
  vec2 q = (vUv - .5) * vec2(asp, 1.); float r = length(q), l = log(r + .06), side = q.x / max(r, 1e-4);
  // (round it goes twice, from the left and from the right: else there's a seam where the angle begins)
  float n = mix(rush(atan(-q.y, -q.x) * 1.9 + 7., l), rush(atan(q.y, q.x) * 1.9, l), smoothstep(-.6, .6, side));
  float k = smoothstep(.0, .55, mist * 1.7 - .65 + n * .5 + r * .45 * (1. - mist)); k = max(k * smoothstep(0., .12, mist), smoothstep(.86, 1., mist));
  return mix(c, cloud * (.74 + .52 * n), k);
}
void main() {
  vec3 c = texture2D(t, vUv).rgb + texture2D(bl, vUv).rgb * glow; c = mix(c, (c * .45 + dot(c, vec3(.3, .55, .15)) * vec3(.46, .53, .62)) * .80, cool); if (mist > .001) c = clouded(c);
  // while the world holds its breath only what is red still burns
  if (hush > .001) { float l = dot(c, vec3(.3, .55, .15)); c = mix(c, l / (1. + .6 * l) * vec3(.16, .18, .25) + max(0., c.r - 1.6 * max(c.g, c.b)) * vec3(1.05, .02, .045) + max(0., c.r - 2.6) * vec3(.62, .02, .03) + max(vec3(0.), c - 4.4) * 1.3, hush); }
  vec2 q = (vUv - .5) * 2.; q.x *= min(1., asp / 1.7778);
  c *= mix(vig, 1., 1. - smoothstep(.52, 1.42, length(q / vec2(.98, .92)))); c = mix(c, dot(c, vec3(.3, .55, .15)) * vec3(1.35, .95, .62), warm) * dim;
  vec3 x = clamp((log2(max(c, vec3(1e-6))) + 10.) / 16., 0., 1.), o = texture(lut, (x * 39. + .5) / 40.).rgb;
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + frame * 3.1, vec2(.06711056, .00583715)))); gl_FragColor = vec4(o + (n - .5) / 255., 1.);
}`;

/** Paper lanterns for the evening: afloat on the pond and along the paths. */
export const lampV = /* glsl */ `
attribute vec4 color; attribute vec4 iA; attribute vec3 iB; uniform float time, lit;
varying vec3 vC, vW, vN, vP; varying float vGl, vOn;
void main() {
  // one after the other: iB.x says when, iB.y how it lies on the water, iB.z which way it is turned
  float on = smoothstep(iB.x * .5 + .36, iB.x * .5 + .48, lit), a = iB.z + iB.y * .35 * sin(time * .13 + iB.x * 40.); mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec3 p = position * iA.w * mix(.35, 1., on); vP = position; p.xy = r * p.xy; vN = vec3(r * normal.xy, normal.z);
  vec2 d = vec2(sin(time * .11 + iB.x * 31.), cos(time * .083 + iB.x * 57.)) * .13 * iB.y;
  vec3 w = iA.xyz + p + vec3(d, iB.y * .012 * sin(time * 1.1 + iB.x * 20.));
  vW = vec3(w.x, w.z, -w.y); vC = color.rgb; vOn = on; vGl = color.a * on * (.90 + .10 * sin(time * 7. + iB.x * 90.) * sin(time * 3.1 + iB.x * 50.));
  gl_Position = on < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
export const lampF = /* glsl */ `
uniform float clip, low; varying vec3 vC, vW, vN, vP; varying float vGl, vOn;
void main() {
  if (clip > .5 && vW.y < low) discard;
  // the flame stands low inside: the paper is brightest beside it and turns orange further up
  float h = clamp(vP.z / .30, 0., 1.), k = exp(-pow((h - .34) * 2.1, 2.)); vec3 paper = mix(vec3(1., .27, .045), vec3(1., .50, .15), k) * (1. + 3.9 * k);
  float up = .5 + .5 * normalize(vN).z; gl_FragColor = vec4(mix(vC * mix(vec3(.10, .07, .06), vec3(.10, .11, .19), up), paper, vGl), 1.);
}`;

/** Fireflies: they drift, and each glows only now and then. */
export const flyV = /* glsl */ `
attribute vec4 iA; uniform float time, eve; varying vec2 vP; varying float vA;
void main() {
  float s = iA.w * 6.283, t = time * (.10 + .06 * iA.w);
  vec3 c = iA.xyz + vec3(sin(t * 1.7 + s) + .5 * sin(t * 4.1 + s * 3.), cos(t * 1.3 + s * 2.) + .5 * cos(t * 3.7 + s), .35 * sin(t * 2.3 + s * 5.)) * vec3(.75, .75, .6);
  vec4 v = viewMatrix * modelMatrix * vec4(c, 1.); vP = position.xy; float b = sin(time * (.55 + .4 * iA.w) + s * 7.);
  vA = smoothstep(.35, .95, b) * smoothstep(.72, 1., eve) * smoothstep(.5, 1.4, -v.z); v.xy += position.xy * .034; gl_Position = projectionMatrix * v;
}`;
export const flyF = /* glsl */ `
varying vec2 vP; varying float vA; void main() { float r = dot(vP, vP); if (r > 1. || vA < .003) discard; float k = exp(-r * 7.); gl_FragColor = vec4(vec3(1., .86, .30) * k * 5. * vA, 1.); }`;

// ---- the hall under the workshop

/** Its polished floor: the light in a picture, and over it what stands there, upside down. */
export const slabF = /* glsl */ `
uniform sampler2D map, refl; uniform float M, clip; uniform vec2 res; centroid varying vec2 vUv;
#ifdef ROUND
uniform vec3 mid;
#endif
${SHADE} ${TOUCH} ${NOISE}
void main() {
  if (clip > .5) discard;
  vec3 c = inShade(pow(texture2D(map, vUv).rgb, vec3(2.6)) * M * awake(vW)) * touch();
#ifdef ROUND
  // round the platform they lie in three rings
  vec2 q = vW.xz - mid.xz; float r = length(q), a_ = atan(q.y, q.x) / 6.28318 + .5; vec3 ring = r < 4.10 ? vec3(2.96, 1.14, 24.) : r < 5.40 ? vec3(4.10, 1.30, 32.) : vec3(5.40, 1.45, 40.); vec2 s = vec2(a_ * ring.z + (r > 4.10 && r < 5.40 ? .5 : 0.), (r - ring.x) / ring.y), id = floor(s) + vec2(0., ring.z), f = fract(s);
  float joint = smoothstep(.002, .012, min(min(f.x, 1. - f.x) * .8, min(f.y, 1. - f.y)));
#else
  vec2 q = vec2(dot(vW.xz - nave.xy, vec2(-nave.w, nave.z)), along(vW)), s = (q + vec2(6.05, 3.55)) / vec2(1.10, 1.06), id = floor(s), f = fract(s);
  float joint = smoothstep(.002, .012, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)));
#endif
  vec3 E = cameraPosition - vW; float d = length(E); E /= d;
  float worn = vn(q * 2.3) * .6 + vn(q * 9.1 + 4.) * .4, F = .05 + .85 * pow(1. - max(E.y, 0.), 4.);
  // no slab lies quite level, and none is quite smooth
  vec2 o = gl_FragCoord.xy / res + (vec2(hash(id), hash(id + 7.3)) - .5) * vec2(.006, .012); float w = mix(.0012, .0095, worn * worn), j = hash(gl_FragCoord.xy) - .5; vec3 R = vec3(0.);
  for (int i = 0; i < 9; i++) { float a = (float(i) + j) * 2.39996, r = sqrt((float(i) + .5) / 9.); R += min(texture2D(refl, clamp(o + vec2(cos(a) * .6, sin(a) * 1.7) * r * w, .001, .999)).rgb, vec3(6.)); }
  gl_FragColor = vec4(c + R / 9. * F * joint * mix(1.05, .55, worn), 1.);
}`;

/** Behind the round window: the deep of the pond, with the light falling in from above. */
export const deepV = `varying vec3 vP, vE; void main() { vP = position; vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const deepF = /* glsl */ `
uniform float time, open_, hole; varying vec3 vP, vE; ${NOISE}
vec3 deep(float y) {
  vec3 c = mix(vec3(.012, .050, .066), vec3(.050, .185, .235), smoothstep(-.75, .0, y));
  c = mix(c, vec3(.175, .43, .49), smoothstep(-.05, .55, y)); return mix(c, vec3(.62, .93, .95), smoothstep(.45, 1.05, y));
}
void main() {
  // only what one sees through the window: the rock isn't quite closed
  if (length(vE.xy + (vP.xy - vE.xy) * (vE.z / (vE.z - vP.z))) > hole) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
  vec3 p = normalize(vP); float y = p.y * 2.1, a = atan(p.x, .95 - p.y) * 5.;
  float ray = vn(vec2(a * 2.2 + time * .05, time * .07)) * .65 + vn(vec2(a * 5.7 - time * .08, 3.7 + time * .05)) * .35;
  vec3 c = deep(y) * (.62 + 1.1 * smoothstep(.42, .80, ray) * smoothstep(-.9, .7, y));
  c += vec3(.05, .09, .09) * vn(vec2(p.x * 9. + time * .12, p.y * 9. - time * .09)) * smoothstep(-.2, .9, y);
  gl_FragColor = vec4(c * 1.55 * open_, 1.);
}`;
/** Its koi, larger than one would think: dark against the light, and paler the further off they are. */
export const farKoiV = /* glsl */ `
attribute vec4 color; uniform float time, beat, ph; varying vec3 vC, vN; varying float vD;
void main() {
  vec3 q = position; float k = clamp(.62 - q.x, 0., 1.2); q.z += sin(q.x * 6. + time * beat + ph) * .085 * k * k;
  vC = color.rgb; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(q, 1.); vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v;
}`;
export const farKoiF = /* glsl */ `
uniform float open_, away; varying vec3 vC, vN; varying float vD;
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.); vec3 c = vC * (vec3(.05, .15, .19) + vec3(.36, .66, .68) * max(n.y, 0.));
  gl_FragColor = vec4(mix(c, vec3(.10, .29, .35), away) * open_, 1.);
}`;
/** Small things afloat in it, and bubbles that rise. */
export const moteV = /* glsl */ `
attribute vec4 iA; uniform float time; varying vec2 vP; varying float vA;
void main() {
  float up = fract(iA.w * 7.3 + time * (.012 + .03 * iA.w)); vec3 c = iA.xyz; c.y = mix(-4.2, 4.2, up); c.x += .25 * sin(time * .3 + iA.w * 40.);
  vec4 v = modelViewMatrix * vec4(c, 1.); v.xy += position.xy * (.010 + .022 * fract(iA.w * 31.)); vP = position.xy; vA = smoothstep(0., .12, up) * smoothstep(1., .85, up); gl_Position = projectionMatrix * v;
}`;
export const moteF = `uniform float open_; varying vec2 vP; varying float vA; void main() { float r = dot(vP, vP); if (r > 1.) discard; gl_FragColor = vec4(vec3(.55, .85, .88) * (.25 + .75 * smoothstep(.45, .95, r)) * vA * .5 * open_, 0.); }`;
/** Clear panes: the window and the cabinet. Only what they mirror is drawn. */
export const paneV = `varying vec3 vW, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const paneF = /* glsl */ `
uniform sampler2D envm; uniform float bays[5], haze, dull; varying vec3 vW, vN; // dull: how little of a colour it mirrors
void main() {
  vec3 E = normalize(cameraPosition - vW), n = normalize(vN); if (dot(n, E) < 0.) n = -n; vec3 r = reflect(-E, n);
  vec2 q = vec2(atan(r.z, r.x) * .15915494 + .5, asin(clamp(r.y, -1., 1.)) * .31830989 + .5); float f = .05 + .95 * pow(1. - max(dot(n, E), 0.), 5.);
  vec3 s = textureLod(envm, q, 1.5).rgb; s = mix(s, vec3(min(dot(s, vec3(.3, .5, .2)), .5) * .6), dull);
  gl_FragColor = vec4(s * f * bays[2] + vec3(.05, .055, .06) * haze, f * mix(.7, .25, dull) + haze * .3);
}`;

/** The air of the hall: it shows the light that falls in through the window, with the shadow of all that stands in its way. */
export const hallFogF = /* glsl */ `
uniform sampler2D tD, lampMap; uniform mat4 inv, lampMat; uniform vec3 cam, lampAt, win; uniform vec4 nave; uniform float frame, time, open_, more, bays[5]; varying vec2 vUv;
#include <packing>
${NOISE}
void main() {
  float z = texture2D(tD, vUv).x; vec4 h = inv * vec4(vec3(vUv, z) * 2. - 1., 1.); vec3 r = h.xyz / h.w - cam; float L = min(length(r), 24.); r = normalize(r);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * frame, vec2(.06711056, .00583715)))), dt = L / 30., T = 1.; vec3 S = vec3(0.);
  for (int i = 0; i < 30; i++) {
    vec3 p = cam + r * (float(i) + j) * dt; float y = dot(p.xz - nave.xy, nave.zw), s = .0052 * more * mix(1.25, .7, clamp(p.y / 7., 0., 1.));
    vec4 q = lampMat * vec4(p, 1.); vec3 u = q.xyz / q.w; float b = 0.;
    if (q.w > 0. && u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1. && y < 17.4) b = step(u.z, unpackRGBAToDepth(texture2D(lampMap, u.xy)) + .0008);
    vec3 way = normalize(p - lampAt); float c = dot(-r, way), g = .42, ph = (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5);
    float ray = .45 + 1.5 * smoothstep(.35, .8, vn(vec2(u.x * 17. + time * .06, u.y * 5. - time * .04)));
    float on = y < 4.4 ? bays[0] : y < 8. ? bays[1] : y < 11.3 ? bays[2] : bays[3];
    vec3 l = vec3(.34, .60, .68) * b * ray * ph * open_ * 1.15 + (vec3(.030, .033, .040) + vec3(.050, .004, .003)) * on + vec3(.10, .19, .22) * open_ * exp(-distance(p, win) * .30);
    float e = exp(-s * dt); S += T * l * (1. - e); T *= e;
  }
  gl_FragColor = vec4(S, T);
}`;

/**
 * The model kits: painted plastic, metal where a corner says so, and lamps
 * that burn as far as `power`. ghost: only its light is there, for a part that
 * is still to come.
 */
export const kitV = /* glsl */ `
attribute vec4 color; uniform mat4 shMat; centroid varying vec3 vC, vN; varying vec3 vW; varying vec4 vSh; flat varying float vK;
void main() { vC = pow(color.rgb, vec3(2.6)); vK = color.a; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vSh = shMat * w; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const kitF = /* glsl */ `
uniform float clip, low, gain, power, envK; uniform sampler2D envm; centroid varying vec3 vC, vN; flat varying float vK; ${SHADE} ${LIVE_LIGHT} ${LENS}
void main() {
  if (clip > .5) { if (vW.y < low) discard; } else lens(.3, .8);
  if (vK > .9) { gl_FragColor = vec4(vC * (.05 + 3.4 * power), 1.); return; }
  vec3 n = normalize(vN), E = normalize(cameraPosition - vW); if (dot(n, E) < 0.) n = -n;
  float metal = vK * 2., f = pow(1. - max(dot(n, E), 0.), 5.);
  vec3 r = reflect(-E, n); vec2 q = vec2(atan(r.z, r.x) * .15915494 + .5, asin(clamp(r.y, -1., 1.)) * .31830989 + .5);
  vec3 s = textureLod(envm, q, mix(4., 2.5, metal)).rgb * envK;
  vec3 c = vC * lit(n) * gain * (1. - .7 * metal) + s * mix(vec3(.045 + .5 * f), vC * 1.7 + .5 * f, metal);
  c += lit(vec3(0., 1., 0.)) * pow(1. - max(dot(n, E), 0.), 3.) * (.03 + .35 * vC); // its edges stand out from the dark
  gl_FragColor = vec4(inShade(c), 1.);
}`;
/** The same machines grown tall, on the terrace. `cut` is the plane one sword went through: what is on `side` of it is drawn, moved by `slide`, and glows where it was cut. */
export const foeV = /* glsl */ `
attribute vec4 color; uniform mat4 shMat, slide; centroid varying vec3 vC, vN; varying vec3 vW, vP; varying vec4 vSh; flat varying float vK;
void main() { vC = pow(color.rgb, vec3(2.6)); vK = color.a; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; w = slide * w; vW = w.xyz; vSh = shMat * w; vN = mat3(slide) * mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const foeF = /* glsl */ `
uniform float gain, power, envK, side, heat, hurt, fade; uniform vec3 tone; uniform vec4 cut; uniform sampler2D envm; centroid varying vec3 vC, vN; varying vec3 vP; flat varying float vK; ${SHADE} ${LIVE_LIGHT} ${EMBER}
void main() {
  float gone = 1.; if (fade > .001) { vec3 q = floor(vP * 21.); gone = fract(sin(dot(q, vec3(12.99, 78.23, 37.72))) * 43758.55) - fade * 1.12 + .06; if (gone < 0.) discard; } // it comes and goes in small blocks
  float h = side == 0. ? 1. : (dot(vP, cut.xyz) - cut.w) * side; if (h < 0.) discard;
  if (side != 0. && !gl_FrontFacing) { gl_FragColor = vec4(hot(.18 + .9 * heat) + vec3(.012, .010, .010), 1.); return; } // what is inside, still hot
  vec3 n = normalize(vN), E = normalize(cameraPosition - vW); if (dot(n, E) < 0.) n = -n;
  if (vK > .9) { gl_FragColor = vec4(vC * (.05 + 3.4 * power), 1.); return; }
  float metal = vK * 2., f = pow(1. - max(dot(n, E), 0.), 5.);
  vec3 r = reflect(-E, n); vec2 q = vec2(atan(r.z, r.x) * .15915494 + .5, asin(clamp(r.y, -1., 1.)) * .31830989 + .5);
  vec3 s = textureLod(envm, q, mix(4., 2.5, metal)).rgb * envK;
  vec3 c = vC * lit(n) * gain * (1. - .7 * metal) + s * mix(vec3(.045 + .5 * f), vC * 1.7 + .5 * f, metal);
  c += sunC * sunK * pow(max(dot(normalize(E + SUNW), n), 0.), mix(24., 60., metal)) * mix(.05, .35, metal);
  c += lit(vec3(0., 1., 0.)) * pow(1. - max(dot(n, E), 0.), 3.) * (.05 + .4 * vC); // its edges stand out from the dark
  c = inShade(c);
  if (side != 0.) c += hot(.2 + .8 * heat) * smoothstep(.035, .0, h);
  c += tone * 2.6 * smoothstep(.20, .0, gone);
  gl_FragColor = vec4(c + vec3(1.2, .30, .06) * hurt * (.03 + .8 * f), 1.);
}`;
/** Name plates on the dojo's wall: pale wood, a name painted along it, a hole for the nail. */
export const plateV = /* glsl */ `
attribute vec4 iA; attribute vec2 iB; uniform mat4 shMat; varying vec3 vN, vW, vP; varying vec4 vSh; varying vec2 vB;
void main() {
  float c = cos(iA.w), s = sin(iA.w); mat2 r = mat2(c, s, -s, c); vec3 p = position; p.xy = r * p.xy; vN = normal; vN.xy = r * vN.xy; vP = position; vB = iB;
  vec4 w = vec4(p + iA.xyz, 1.); vW = w.xyz; vSh = shMat * w; gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const plateF = /* glsl */ `
uniform float gain; uniform sampler2D map; varying vec3 vN, vP; varying vec2 vB; ${SHADE} ${LIVE_LIGHT} ${NOISE}
void main() {
  vec3 n = normalize(vN); float g = vn(vec2(vP.x * 210. + vB.y * 90., vP.y * 7.)) * .65 + vn(vec2(vP.x * 620., vP.y * 26. + vB.y * 40.)) * .35;
  vec3 c = mix(vec3(.40, .24, .115), vec3(.66, .46, .25), g * .7 + vB.y * .3);
  vec2 q = vec2((.018 - vP.y) / .268, vP.x / .170 + .5); // the name runs down, its top to the right
  float ink = 0.;
  if (n.z > .5 && q.x > .10 && q.x < .985) { float k = floor(vB.x + .5); vec2 u = vec2((q.x - .10) / .885, q.y); ink = texture2D(map, vec2((mod(k, 2.) + clamp(u.x, .01, .99)) * .5, 1. - (floor(k * .5) + 1. - clamp(u.y, .02, .98)) / 12.)).r; ink *= .80 + .20 * smoothstep(.2, .5, g); }
  c = mix(c, vec3(.010, .008, .008), ink * .96); c *= 1. - .85 * smoothstep(.0062, .0046, length(vP.xy));
  float e = max(abs(vP.x) / .083, abs(vP.y + .114) / .136); c *= 1. - .30 * smoothstep(.94, 1., e);
  gl_FragColor = vec4(inShade(c * lit(n) * gain), 1.);
}`;
export const ghostF = /* glsl */ `
uniform float k, time; uniform vec3 tone; centroid varying vec3 vC, vN; varying vec3 vW; flat varying float vK;
void main() {
  vec3 n = normalize(vN), E = normalize(cameraPosition - vW); float rim = pow(1. - abs(dot(n, E)), 1.6);
  float line = .72 + .28 * step(.5, fract(vW.y * 260. - time * 1.4));
  gl_FragColor = vec4(tone * (.10 + .95 * rim) * line * k, 1.);
}`;

// ---- what the visitor can call up at the computer

/** Rain, snow and a storm of petals: always round the lens, and never under a roof. kind 0, 1, 2. */
export const fallV = /* glsl */ `
attribute vec4 iA, iB; uniform float time, k, kind, eve; uniform vec3 size, go; varying vec2 vP; varying vec3 vL; varying float vA; varying vec3 vW;
#include <packing>
${EUL}
${SUN}
uniform sampler2D cover;
float roof(vec2 p) { vec2 q = p / 40. + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return -9.; return 12. - 14. * unpackRGBAToDepth(texture2D(cover, q)); }
void main() {
  float s = iB.x; vec3 way = go * (.8 + .4 * s), c = iA.xyz * size + way * time;
  if (kind > .5) { float w = kind > 1.5 ? 1. : .28; c += vec3(sin(time * (.9 + s) + iB.y * 6.3), .5 * sin(time * (1.3 + s) + iB.z * 6.3), cos(time * (.8 + s) + iB.y * 6.3)) * w; }
  vec3 mid = cameraPosition + vec3(0., size.y * .22, 0.); c = mid + mod(c - mid + size * .5, size) - size * .5;
  vec3 e = abs(c - mid) / (size * .5), E = cameraPosition - c; float far = length(E); E /= far;
  float on = step(iA.w, k) * (1. - smoothstep(.82, 1., max(e.x, max(e.y, e.z)))) * smoothstep(.5, 1.4, far) * step(roof(c.xz), c.y);
  vec3 p; vP = position.xy;
  if (kind < .5) { vec3 d = normalize(way), x = normalize(cross(d, E)); p = c + d * position.y * (.11 + .07 * s) + x * position.x * (.0016 + .00055 * far); vL = mix(vec3(.62, .70, .80), vec3(.16, .15, .22), eve); vA = .38; }
  else if (kind < 1.5) { vec3 x = normalize(cross(vec3(0., 1., 0.), E)), y = cross(E, x); p = c + (x * position.x + y * position.y) * (.0065 + .010 * s * s + .0006 * far); vL = mix(vec3(.80, .85, .95) + vec3(.5, .34, .2) * sunAt(c), vec3(.24, .23, .34), eve); vA = .92; }
  else { p = c + eul(iB.yzx * 6.283 + time * vec3(3.1, 2.3, 1.9) * (.5 + s)) * vec3(position.xy * vec2(.021, .015), .005 * (position.x * position.x - .5)); vL = (mix(vec3(.30, .32, .38), vec3(.12, .10, .16), eve) + vec3(2.1, 1.5, .95) * sunAt(c) * (1. - eve)) * mix(vec3(.88, .50, .58), vec3(1., .86, .89), s); vA = 1.; }
  vW = p; gl_Position = on < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(mix(c, p, on), 1.);
}`;
export const fallF = /* glsl */ `
uniform float kind; varying vec2 vP; varying vec3 vL; varying float vA;
void main() {
  float a = vA; if (kind < .5) a *= 1. - abs(vP.x) * .6; else { float r = dot(vP, vP); if (r > 1.) discard; if (kind < 1.5) a *= smoothstep(1., .35, r); }
  gl_FragColor = vec4(vL * a, a);
}`;
/** Where the rain hits the ground. */
export const patterV = /* glsl */ `
attribute vec4 iA; uniform float time, k, eve; varying vec2 vP; varying float vA; varying vec3 vL;
#include <packing>
uniform sampler2D cover;
void main() {
  float a = time * 2.6 + iA.w * 31., n = floor(a), s = fract(a); vec2 r = fract(iA.xy + vec2(n * .618, n * .377)), c = cameraPosition.xz + (r - .5) * 13.; vec2 q = c / 40. + .5; float h = 12. - 14. * unpackRGBAToDepth(texture2D(cover, q));
  vec3 w = vec3(c.x, h + .012, c.y); vec4 v = viewMatrix * vec4(w, 1.); v.xy += vec2(position.x * (.010 + .030 * s), (position.y * .5 + .5) * .035 * s * (1. - s) * 4.);
  vP = position.xy; vA = (1. - s) * .5 * step(iA.z, k) * step(-.09, h); vL = mix(vec3(.62, .70, .80), vec3(.16, .15, .22), eve); gl_Position = vA < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v;
}`;
export const patterF = `varying vec2 vP; varying float vA; varying vec3 vL; void main() { float r = abs(vP.x * vP.x + vP.y * .5 - .35); float a = smoothstep(.5, .1, r) * vA; gl_FragColor = vec4(vL * a, a); }`;

/** One rocket: a line that climbs, then sparks that fly apart, fall and go out. */
export const burstV = /* glsl */ `
attribute vec4 iA; uniform float t; uniform vec3 from, to; uniform float wide; varying float vA; varying float vS; varying vec2 vP;
vec3 place(float s) {
  if (s < 0.) { float u = 1. + s / 1.05; return mix(from, to, 1. - (1. - u) * (1. - u)); }
  float drag = 1. - exp(-s * 1.55); return to + iA.xyz * wide * (.82 + .18 * iA.w) * drag - vec3(0., 1.15 * s * s, 0.);
}
void main() {
  float s = t; bool climbs = s < 0.; if (climbs && iA.w > .012) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 a = place(s), b = place(climbs ? max(s - .16, -1.05) : max(s - .10 - .05 * s, 0.)); vec4 p = viewMatrix * vec4(a, 1.), q = viewMatrix * vec4(b, 1.); vec2 d = p.xy - q.xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(0., 1.);
  float w = .020 + .0020 * -p.z; vec4 v = mix(q, p, position.y * .5 + .5); v.xy += vec2(-d.y, d.x) * position.x * w + d * position.y * w;
  float life = 1.7 + 1.1 * iA.w; vA = climbs ? .7 : smoothstep(life, life * .35, s) * (s > life * .55 ? .55 + .45 * sin(s * 60. + iA.w * 90.) : 1.); vS = position.y * .5 + .5; vP = position.xy; gl_Position = vA < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v;
}`;
export const burstF = `uniform vec3 tone; uniform float t; varying float vA, vS; varying vec2 vP; void main() { float e = max(0., 1. - vP.x * vP.x); vec3 c = mix(tone, vec3(1., .9, .75), exp(-max(t, 0.) * 4.) * .8); gl_FragColor = vec4(c * e * vA * (.12 + .88 * vS * vS) * mix(2.6, 8., exp(-max(t, 0.) * 5.)), 1.); }`;

/** Paper lanterns that let go of the water and rise. */
export const riseV = /* glsl */ `
attribute vec4 color, iA; attribute vec3 iB; uniform float t; varying vec3 vC, vW, vN, vP; varying float vGl, vOn;
void main() {
  float s = max(0., t - iB.x * 5.), up = s < 2. ? .14 * s * s : .56 + .56 * (s - 2.) * (1. + .012 * s); float a = iB.z + .25 * sin(s * .3 + iB.z), on = smoothstep(0., .8, s) * smoothstep(17., 12., up); mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec3 p = position * iA.w * mix(.3, 1., on); vP = position; p.xy = r * p.xy; vN = vec3(r * normal.xy, normal.z); float far = max(0., up - .6);
  vec3 w = iA.xyz + p + vec3(far * .16 + .35 * sin(s * .37 + iB.z * 3.) * min(far, 1.), -far * .10 + .35 * cos(s * .29 + iB.z * 5.) * min(far, 1.), up);
  vW = vec3(w.x, w.z, -w.y); vC = color.rgb; vOn = on; vGl = color.a * on * (.90 + .10 * sin(s * 7. + iB.z * 9.) * sin(s * 3.1 + iB.z * 5.)); gl_Position = on < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;

/**
 * Steel in the smithy: black from the fire, glowing as far as `heat`, and once
 * it is `done` polished, with the pale line along its edge that the clay and
 * the water leave behind.
 */
export const steelV = /* glsl */ `
uniform mat4 shMat; centroid varying vec3 vN; varying vec2 vU; varying vec3 vW; varying vec4 vSh;
void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vSh = shMat * w; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const steelF = /* glsl */ `
uniform float clip, low, heat, done, seed, envK; uniform sampler2D envm; centroid varying vec3 vN; varying vec2 vU; ${SHADE} ${LIVE_LIGHT} ${LENS} ${NOISE}
${EMBER}
void main() {
  if (clip > .5) { if (vW.y < low) discard; } else lens(.3, .8);
  vec3 n = normalize(vN), E = normalize(cameraPosition - vW); if (dot(n, E) < 0.) n = -n;
  vec3 r = reflect(-E, n); vec2 q = vec2(atan(r.z, r.x) * .15915494 + .5, asin(clamp(r.y, -1., 1.)) * .31830989 + .5); float f = pow(1. - max(dot(n, E), 0.), 5.);
  // raw: scale and hammer marks
  float g = vn(vU * vec2(46., 3.) + seed) * .6 + vn(vU * vec2(130., 9.) + 7.) * .4;
  vec3 raw = (.030 + .045 * g) * lit(n) + textureLod(envm, q, 5.).rgb * envK * (.05 + .10 * g + .5 * f);
  // polished: a mirror, and beside the edge the grain that shows like mist
  float wave = .74 + .07 * sin(vU.x * (34. + 12. * sin(seed)) + seed * 3.) + .045 * sin(vU.x * 91. + seed * 7.) + .05 * (vn(vec2(vU.x * 60., seed)) - .5);
  float pale = smoothstep(wave - .05, wave + .02, vU.y), line = exp(-pow((vU.y - wave) * 34., 2.));
  vec3 s = textureLod(envm, q, mix(1.6, 4.2, pale)).rgb * envK; s = mix(s, dot(s, vec3(.3, .55, .15)) * vec3(1.02, 1., .98), .72); vec3 fine = s * mix(vec3(.30, .32, .35), vec3(.52, .54, .57), pale) + (vec3(.010) + vec3(.34, .35, .37) * pale) * lit(n) + line * vec3(.55, .57, .60) * lit(n) + f * s;
  float t = heat * (smoothstep(-.02, .22, vU.x) * .85 + .15) * (.90 + .16 * g) * (1. - .10 * vU.y);
  vec3 c = mix(raw, fine, done); c = mix(c, c * .15, smoothstep(.2, .7, t)) + hot(t);
  gl_FragColor = vec4(inShade(c), 1.);
}`;

/** Steam, or smoke: soft clouds that swell and rise. t: seconds since it began. */
export const steamV = /* glsl */ `
attribute vec4 iA; uniform float t; uniform vec3 org; uniform vec2 out_; varying vec2 vP; varying float vA;
void main() {
  float s = t - iA.w * .9; vec3 c = org + vec3((iA.x - .5) * out_.x, 0., (iA.y - .5) * out_.x) * (1. + s * 2.2) + vec3(0., (.75 + .6 * iA.z) * s * exp(-s * .32) * out_.y, 0.); float r = (.07 + .30 * s) * (.6 + .7 * iA.z);
  vec4 v = viewMatrix * vec4(c, 1.); v.xy += position.xy * r; vP = position.xy; vA = s < 0. ? 0. : smoothstep(0., .12, s) * exp(-s * 1.25); gl_Position = vA < .003 ? vec4(2., 2., 2., 1.) : projectionMatrix * v;
}`;
export const steamF = `uniform vec3 tone; varying vec2 vP; varying float vA; void main() { float r = dot(vP, vP); float a = max(0., 1. - r); a *= a * vA * .34; gl_FragColor = vec4(tone * a, a); }`;

/** Clay: wet and dark on the wheel, or fired; its glaze has run down (fired: how far) and stopped above the foot. */
export const clayV = /* glsl */ `
uniform mat4 shMat; varying vec3 vN, vW; varying vec2 vU; varying vec4 vSh;
void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vSh = shMat * w; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const clayF = /* glsl */ `
uniform float clip, low, wet, fired, shine, seed, envK; uniform vec3 gA, gB, key; uniform sampler2D envm; varying vec3 vN; varying vec2 vU; ${SHADE} ${LIVE_LIGHT} ${LENS} ${NOISE}
void main() {
  if (clip > .5) { if (vW.y < low) discard; } else lens(.3, .8);
  vec3 n = normalize(vN), E = normalize(cameraPosition - vW); if (dot(n, E) < 0.) n = -n;
  float a = abs(vU.x - .5) * 2., up = min(vU.y, 1.), in_ = step(1.001, vU.y);
  float g = vn(vec2(a * 40., vU.y * 60.) + seed) * .5 + vn(vec2(a * 150., vU.y * 200.)) * .5;
  vec3 clay = mix(vec3(.42, .29, .20), vec3(.20, .125, .078), wet) * (.86 + .28 * g);
  // the glaze: thick in the hollows, in tongues at its lower edge; it runs down from the rim
  float tongue = vn(vec2(a * 7. + seed, 1.)), edge = mix(1.05 + .1 * tongue, .13 + .07 * tongue + .05 * vn(vec2(a * 19., seed)), fired * mix(1., 1.35 - .5 * tongue, 1. - fired)), on = step(.002, fired) * max(smoothstep(edge, edge + .015, up), in_ * smoothstep(.0, .3, fired)), run = vn(vec2(a * 9. + seed * 2., up * 2.6)) * .65 + vn(vec2(a * 31., up * 5.)) * .35;
  vec3 c = mix(clay, mix(gA, gB, smoothstep(.30, .72, run + (up - .5) * .35)) * (.90 + .2 * g), on); c *= 1. - .45 * on * smoothstep(edge + .035, edge + .01, up) * (1. - in_);
  float gl = max(wet * .55, on * shine), f = pow(1. - max(dot(n, E), 0.), 5.);
  vec3 r = reflect(-E, n); vec2 q = vec2(atan(r.z, r.x) * .15915494 + .5, asin(clamp(r.y, -1., 1.)) * .31830989 + .5);
  vec3 s = textureLod(envm, q, mix(4.5, 2.2, gl)).rgb * envK * (.05 + .95 * f) * gl; float deep = mix(1., .35, in_ * smoothstep(1.05, 1.6, vU.y));
  // a lamp of its own while it's on the wheel
  float kl = length(key); if (kl > 0.) { vec3 kd = key / kl; float w = dot(n, kd) * .62 + .38; s += vec3(1., .82, .58) * kl * .30 * pow(max(dot(r, kd), 0.), mix(9., 60., gl)) * (.25 + gl); s += c * vec3(1., .80, .56) * kl * max(w, 0.) * w; }
  gl_FragColor = vec4(inShade(c * lit(n) * deep + s * deep), 1.);
}`;

/** The strings of the koto: where one sounds it is a blur, and the one that's due glows. */
export const stringV = /* glsl */ `
attribute vec3 iS; uniform float amp[13], time, due; varying float vA, vG, vF; varying vec3 vW;
void main() {
  // never thinner than a pixel, but fainter then
  float a = amp[int(iS.x + .5)], fine = distance(cameraPosition, (modelMatrix * vec4(position, 1.)).xyz) * .00075, w = max(.0010 + .0055 * a * sin(3.14159 * iS.y), fine); vF = clamp(.0011 / w + a, .35, 1.);
  vec3 p = position; p.z += iS.z * w; p.y += .0016 * a * sin(3.14159 * iS.y) * sin(time * 71.); vA = a; vG = abs(iS.x - due) < .5 ? .62 + .38 * sin(time * 4.2) : 0.; vec4 q = modelMatrix * vec4(p, 1.); vW = q.xyz; gl_Position = projectionMatrix * viewMatrix * q;
}`;
export const stringF = /* glsl */ `
uniform float clip; uniform vec3 lit_; varying float vA, vG, vF;
void main() { if (clip > .5) discard; vec3 c = mix(vec3(.10, .055, .03), vec3(.82, .74, .52), vF) * lit_ * (1. - .45 * smoothstep(0., .4, vA)) + vec3(1., .72, .36) * vA * 1.6 + vec3(1.3, .42, .06) * vG; gl_FragColor = vec4(c, 1.); }`;
