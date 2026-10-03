/**
 * Grass tufts, drawn instanced (see the world's grass). Each instance is a
 * tuft: where it roots (`aRoot`: x, y, z and its turn), its size, the ground
 * colour it takes and its rank (`aShape`: height, width, swatch, rank), and
 * the ground's slope there (`aTilt`: the normal's x and z). `aT` is a
 * vertex's height up the tuft, 0 at the root to 1 at the tallest tip.
 *
 * Tufts thin out with distance from the camera, the higher ranks first, each
 * shrinking away rather than popping. The wind bends them from the root up,
 * and they part round the player. They're lit as the ground they grow from:
 * its normal, not their own, so they melt into it at the root.
 */
export const grassVertexHead = /* glsl */ `
attribute vec4 aRoot;
attribute vec4 aShape;
attribute vec2 aTilt;
attribute float aT;
uniform vec3 uView;
uniform vec3 uPlayer;
uniform vec2 uThin;
uniform float uKeep;
uniform vec3 uBase[4];
uniform vec3 uTip[4];
varying vec3 vGrass;
`;

export const grassNormal = /* glsl */ `
vec3 objectNormal = vec3(aTilt.x, sqrt(max(1.0 - dot(aTilt, aTilt), 0.0)), aTilt.y);
`;

export const grassBegin = /* glsl */ `
vec3 transformed = position;
float turnC = cos(aRoot.w);
float turnS = sin(aRoot.w);
transformed.xz = mat2(turnC, turnS, -turnS, turnC) * transformed.xz * aShape.y;
transformed.y *= aShape.x;

// The share of tufts kept here; this one shrinks away as the share falls past its rank.
float share = uKeep * (1.0 - smoothstep(uThin.x, uThin.y, distance(aRoot.xz, uView.xz)));
transformed *= smoothstep(aShape.w, aShape.w + 0.12, share * 1.12);

vec2 bend = windBend(aRoot.xz, fract(aShape.w * 17.0)) * aShape.x;
// Parting round the player, within a metre of his feet at about his height.
vec2 away = aRoot.xz - uPlayer.xz;
float near = length(away);
float push = (1.0 - smoothstep(0.25, 0.9, near)) * (1.0 - smoothstep(0.5, 1.2, abs(aRoot.y - uPlayer.y)));
bend += away / max(near, 0.001) * push * 0.8 * aShape.x;
float t2 = aT * aT;
transformed.xz += bend * t2;
// Bent over, a blade's tip comes down, roughly keeping its length.
transformed.y -= min(length(bend), aShape.x) * t2 * 0.5;
transformed += aRoot.xyz;

int swatch = int(aShape.z + 0.5);
// The field's colour drifts slowly across the ground (a few metres to a
// swing), never patch by patch, which would show each one on its own.
float drift = sin(aRoot.x * 0.31 + sin(aRoot.z * 0.23) * 1.9) * sin(aRoot.z * 0.27 + sin(aRoot.x * 0.19) * 1.6);
vGrass = mix(uBase[swatch], uTip[swatch], aT) * (1.0 + 0.06 * drift);
`;

export const grassFragmentHead = /* glsl */ `
varying vec3 vGrass;
uniform float uDissolveMarks;
`;

/** Lit by the ground's normal on both faces: a blade seen from behind isn't dark. */
export const grassNormalFragment = /* glsl */ `
float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
vec3 normal = normalize(vNormal);
vec3 nonPerturbedNormal = normal;
`;
