// The dusk sky: indigo overhead, violet through the middle, a warm band at the
// horizon. Drawn on the inside of a sphere around the world, without fog.

export const skyVertex = /* glsl */ `
  varying vec3 vDirection;

  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const skyFragment = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMiddle;
  uniform vec3 uHorizon;
  uniform vec3 uBelow;
  varying vec3 vDirection;

  void main() {
    float h = vDirection.y;
    // The warm band hugs the horizon; violet takes over within a few degrees.
    vec3 color = mix(uHorizon, uMiddle, smoothstep(0.0, 0.1, h));
    color = mix(color, uZenith, smoothstep(0.1, 0.75, h));
    color = mix(uBelow, color, smoothstep(-0.06, 0.0, h));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
