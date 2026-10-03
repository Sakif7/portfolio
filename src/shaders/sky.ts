// The golden-hour sky: clear blue overhead, lavender through the middle, a warm
// band at the horizon, and the setting sun low in the west-south-west with its
// glow.
// Drawn on the inside of a sphere around the world, without fog.

export const skyVertex = /* glsl */ `
  varying vec3 vDirection;
  varying vec3 vWorld;

  void main() {
    vDirection = normalize(position);
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const skyFragment = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMiddle;
  uniform vec3 uHorizon;
  uniform vec3 uBelow;
  uniform vec3 uSunDir;
  uniform vec3 uSunCore;
  uniform vec3 uSunRim;
  uniform float uSunSize;
  varying vec3 vDirection;
  varying vec3 vWorld;

  void main() {
    float h = vDirection.y;
    // The warm band rises a little from the horizon into lavender, then blue.
    vec3 color = mix(uHorizon, uMiddle, smoothstep(0.0, 0.16, h));
    color = mix(color, uZenith, smoothstep(0.14, 0.8, h));

    // The sun, seen from the camera: a disc, hotter at its heart, in a wide
    // warm glow along the horizon. Its lower edge sinks into the haze.
    vec3 view = normalize(vWorld - cameraPosition);
    float toward = dot(view, uSunDir);
    float angle = acos(clamp(toward, -1.0, 1.0));
    float disc = 1.0 - smoothstep(uSunSize * 0.92, uSunSize, angle);
    vec3 sun = mix(uSunRim, uSunCore, 1.0 - smoothstep(0.0, uSunSize, angle));
    float haze = smoothstep(-0.01, 0.05, view.y);
    float glow = exp(-angle * 9.0) * 0.55 + exp(-angle * 2.5) * 0.18;
    glow *= 0.55 + 0.45 * (1.0 - smoothstep(0.0, 0.3, view.y));
    color += uSunRim * glow;
    color = mix(color, sun, disc * haze);

    color = mix(uBelow, color, smoothstep(-0.06, 0.0, h));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
