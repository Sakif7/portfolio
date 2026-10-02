/**
 * The title screen's painting, alive (see the hero art). WebGL 1, no
 * three.js: it runs on the loader panel before the 3D code arrives.
 *
 * Two layers. The plate (the painting without the figure) comes with a
 * depth map (disparity, brighter is nearer): for a camera offset, each pixel
 * shows whatever surface lands there, marching from the nearest level to the
 * farthest, the first level whose surface reaches it wins, so near things
 * cover far ones as they move instead of smearing over them. A level at
 * `uZeroPlane` stays put. The figure is a layer of his own over it, at the
 * nearness of the ledge under his feet, so he stays planted on it and his
 * edges stay clean.
 *
 * Life, all procedural: mist drifting through the island layers, fireflies
 * over the water and the ledge, lantern and shrine lights flickering, the
 * sun's path shimmering on the sea, the waterfalls running; his coat stirring
 * in the wind and his hair fluttering, the lantern's flicker on his near
 * side; maple leaves falling in front of him. Positions are in the painting's
 * coordinates (0 to 1 across and down), so they belong to that painting;
 * `uMotion` 0 stills it all.
 */
export const heroVertex = /* glsl */ `
attribute vec2 aPosition;
varying vec2 vScreen;

void main() {
  // Screen coordinates with y down, as the painting's are.
  vScreen = vec2(aPosition.x * 0.5 + 0.5, 0.5 - aPosition.y * 0.5);
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const heroFragment = /* glsl */ `
precision highp float;

uniform sampler2D uPlate;
uniform sampler2D uDepth;
uniform sampler2D uFigure;
// Where the figure's image sits in the painting (x, y, width, height), and
// how near he stands.
uniform vec4 uFigureBox;
uniform float uFigureNear;
// The painting's coordinates at the screen's top-left corner, and the share
// of the painting the screen spans (cover fit, with room for the motion).
uniform vec4 uCrop;
uniform vec2 uOffset;
uniform float uZeroPlane;
uniform float uTime;
uniform float uMotion;
uniform vec2 uResolution;
uniform float uPixelRatio;
// The painting's width over its height: its own coordinates run 0 to 1
// both ways, so round things are wider by this much.
uniform float uPictureAspect;

varying vec2 vScreen;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(17.0, 9.0);
    a *= 0.5;
  }
  return v;
}

float nearness(vec2 uv) {
  return texture2D(uDepth, uv).r;
}

// Where in the painting this pixel's surface comes from, and its nearness.
vec3 parallax(vec2 uv) {
  const int STEPS = 20;
  float previous = 1.0;
  for (int i = 0; i < STEPS; i++) {
    float level = 1.0 - float(i) / float(STEPS - 1);
    vec2 p = uv - uOffset * (level - uZeroPlane);
    if (nearness(p) >= level) {
      float lo = level;
      float hi = previous;
      vec2 best = p;
      for (int j = 0; j < 4; j++) {
        float mid = 0.5 * (lo + hi);
        vec2 q = uv - uOffset * (mid - uZeroPlane);
        if (nearness(q) >= mid) {
          lo = mid;
          best = q;
        } else {
          hi = mid;
        }
      }
      return vec3(best, lo);
    }
    previous = level;
  }
  vec2 far = uv + uOffset * uZeroPlane;
  return vec3(far, 0.0);
}

// A point at a given nearness, as the camera's offset moves it.
vec2 atNearness(vec2 uv, float level) {
  return uv + uOffset * (level - uZeroPlane);
}

// A falling leaf as the painting draws them: a soft crimson teardrop,
// turning over as it falls (flip squeezes it edge-on).
float leaf(vec2 d, float angle, float flip) {
  float c = cos(angle);
  float s = sin(angle);
  d = vec2(c * d.x - s * d.y, s * d.x + c * d.y);
  d.x /= max(abs(flip), 0.2);
  vec2 q = vec2(d.x / (0.62 * (1.0 - 0.5 * clamp(d.y, -1.0, 1.0))), d.y);
  return 1.0 - smoothstep(0.55, 1.0, length(q));
}

// The figure's colour and coverage at this pixel: his coat stirs in the wind
// below the belt, most at the hem and not at all at his feet; his hair
// flutters; the lantern on his left flickers on that side of him.
vec4 figure(vec2 uv, float t) {
  vec2 local = (atNearness(uv, uFigureNear) - uFigureBox.xy) / uFigureBox.zw;
  float coat = smoothstep(0.45, 0.76, local.y) * (1.0 - smoothstep(0.8, 0.92, local.y));
  float gust = 0.55 + 0.45 * sin(t * 0.6) * sin(t * 0.37 + 1.1);
  float wave = sin(t * 2.0 - local.y * 9.0) * 0.65 + sin(t * 3.3 - local.y * 14.0 + 1.7) * 0.35;
  float sway = coat * gust * (0.011 + 0.009 * wave) * uMotion;
  float hair = (1.0 - smoothstep(0.0, 0.09, local.y)) * sin(t * 5.0 + local.x * 30.0) * 0.006 * uMotion;
  vec2 at = vec2(local.x - sway - hair, local.y);
  float inside = step(0.0, at.x) * step(at.x, 1.0) * step(0.0, at.y) * step(at.y, 1.0);
  vec4 him = texture2D(uFigure, clamp(at, 0.0, 1.0));
  him.a *= inside;
  float flicker = noise(vec2(t * 6.0, 3.7)) * 0.6 + noise(vec2(t * 13.0, 8.1)) * 0.4;
  float nearSide = 1.0 - smoothstep(0.0, 0.6, at.x);
  him.rgb *= 1.0 + nearSide * (flicker - 0.45) * 0.22 * uMotion * vec3(1.0, 0.85, 0.6);
  return him;
}

void main() {
  vec2 uv = uCrop.xy + vScreen * uCrop.zw;
  vec3 hit = parallax(uv);
  vec2 p = hit.xy;
  float near = hit.z;
  vec3 color = texture2D(uPlate, p).rgb;
  float t = uTime * uMotion;

  if (uMotion > 0.0) {
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    float warm = clamp((color.r - color.b) * 2.0, 0.0, 1.0);

    // Lights: lanterns and windows breathe, each on its own beat.
    float glow = smoothstep(0.45, 0.8, luma) * warm;
    float beat = noise(floor(p * vec2(60.0, 34.0)) + t * 3.0);
    color *= 1.0 + glow * (beat - 0.5) * 0.35;

    // The sun's path on the sea glitters.
    vec2 path = vec2((p.x - 0.62) / 0.05, (p.y - 0.80) / 0.11);
    float onPath = (1.0 - smoothstep(0.6, 1.0, length(path))) * smoothstep(0.35, 0.6, luma) * warm;
    float glint = smoothstep(0.78, 0.95, noise(vec2(p.x * 900.0, p.y * 260.0 - t * 1.5)));
    color += vec3(1.0, 0.82, 0.6) * glint * onPath * 0.9;

    // Waterfalls run: pale, cool pixels in their columns stream downward.
    float cool = clamp((color.b - color.r) * 3.0 + 0.4, 0.0, 1.0) * smoothstep(0.38, 0.7, luma);
    float column =
      (1.0 - smoothstep(0.004, 0.012, abs(p.x - 0.491))) * step(0.86, p.y) +
      (1.0 - smoothstep(0.004, 0.012, abs(p.x - 0.842))) * step(0.79, p.y) * step(p.y, 0.89) +
      (1.0 - smoothstep(0.005, 0.014, abs(p.x - 0.856))) * step(0.9, p.y);
    float stream = noise(vec2(p.x * 400.0, p.y * 70.0 - t * 2.6));
    color += vec3(0.75, 0.82, 0.9) * column * cool * (stream - 0.45) * 0.35;

    // Mist drifts through the islands, thicker low down.
    vec2 m = atNearness(uv, 0.12);
    float mist = fbm(vec2(m.x * 4.0 - t * 0.012, m.y * 12.0 + t * 0.004));
    mist = smoothstep(0.48, 0.8, mist);
    float band = smoothstep(0.02, 0.1, near) * (1.0 - smoothstep(0.32, 0.5, near));
    mist *= band * smoothstep(0.55, 0.9, m.y);
    color = mix(color, vec3(0.62, 0.6, 0.8), mist * 0.22);

    // Fireflies over the water and the ledge, blinking.
    vec2 f = atNearness(uv, 0.45);
    vec2 cell = f * vec2(26.0, 15.0);
    vec2 id = floor(cell);
    vec3 fly = vec3(0.0);
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 c = id + vec2(float(x), float(y));
        float h = hash(c);
        float place = smoothstep(0.5, 0.65, c.y / 15.0);
        if (h > 0.35 * place) continue;
        vec2 at = c + 0.5 + 0.38 * vec2(sin(t * 0.37 + h * 40.0), cos(t * 0.29 + h * 23.0));
        vec2 d = (cell - at) * vec2(uPictureAspect * 15.0 / 26.0, 1.0);
        float phase = fract(t * (0.12 + h * 0.1) + h * 7.0);
        float blink = smoothstep(0.0, 0.1, phase) * (1.0 - smoothstep(0.18, 0.38, phase));
        fly += vec3(1.0, 0.78, 0.4) * exp(-dot(d, d) * 260.0) * blink;
      }
    }
    color += fly * 1.4;
  }

  // Him, over the background and its fireflies.
  vec4 him = figure(uv, t);
  color = mix(color, him.rgb, him.a);

  if (uMotion > 0.0) {
    // Maple leaves drift down from the tree in front of him, turning over.
    for (int i = 0; i < 6; i++) {
      float k = float(i);
      float h = hash(vec2(k, 3.7));
      float life = 14.0 + h * 8.0;
      float age = fract(t / life + h);
      vec2 start = vec2(0.05 + 0.3 * hash(vec2(k, 1.3)), 0.05 + 0.3 * hash(vec2(k, 8.1)));
      vec2 travel = vec2(0.55 + 0.25 * h, 0.75);
      vec2 at = start + travel * age + vec2(0.03 * sin(t * 0.8 + k), 0.0);
      vec2 l = atNearness(uv, 0.75 + 0.2 * h);
      vec2 d = (l - at) * vec2(uPictureAspect, 1.0) / (0.009 + 0.004 * h);
      float shape = leaf(d, sin(t * (0.5 + 0.4 * h) + k) * 1.4, cos(t * (0.9 + h) + k * 2.0));
      float fade = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.85, 1.0, age));
      // The painting's crimson, a few turning orange, darker edge-on, with
      // the faint glow its own falling leaves have.
      vec3 tint = mix(vec3(0.72, 0.14, 0.09), vec3(0.86, 0.34, 0.12), step(0.7, hash(vec2(k, 5.5))));
      tint *= 0.7 + 0.3 * abs(cos(t * (0.9 + h) + k * 2.0));
      color += tint * exp(-dot(d, d) * 0.35) * 0.12 * fade;
      color = mix(color, tint, shape * fade);
    }
  }

  // Paper grain, fixed to the screen, and a soft fall-off at the edges.
  vec2 px = vScreen * uResolution / uPixelRatio;
  float grain = noise(px / 1.3) * 0.6 + noise(px / 5.0) * 0.4;
  color += (grain - 0.5) * 0.035;
  vec2 v = vScreen - 0.5;
  color *= 1.0 - 0.28 * smoothstep(0.35, 0.95, length(v * vec2(1.0, 1.25)));
  gl_FragColor = vec4(color, 1.0);
}
`;
