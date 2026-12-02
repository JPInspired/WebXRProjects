import * as THREE from 'three';

// Drawing rules and soft particles for effects over the real room (mixed reality), shared by Reef Dive (water, plankton) and the
// Solar System (stars, glows, comet tails).
//
// Mixed reality note: the headset blends our image over the camera view using its alpha. Additive effects (light, glow) must
// therefore leave alpha alone, or they turn into opaque black where they are dark.

/** Repeatable random numbers (the same on every headset, so everyone sees the same water, stars and rocks). */
export function rng(seed) {
  let x = seed % 2147483647 || 1;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
}

/** Normal "over" blending that also keeps alpha correct for passthrough compositing. */
export function overBlend(mat) {
  return Object.assign(mat, {
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
}

/** Additive light that does not touch alpha (so it brightens the real room instead of covering it). */
export function addBlend(mat) {
  return Object.assign(mat, {
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
}

/** Shared screen-size uniform for soft point particles (pixels per metre at 1 m). */
export const POINT_SCALE = { value: 600 };

/** Call once a frame: particle size in pixels per metre, from the real framebuffer height (much taller in the headset). */
export function updatePointScale(renderer) {
  const xr = renderer.xr;
  const h = (xr.isPresenting && xr.getBaseLayer?.()?.framebufferHeight) || renderer.domElement.height;
  POINT_SCALE.value = h * 0.5;
}

/**
 * Soft, round point particles (flakes, plankton) with a per-point size in metres ("size" attribute, optional)
 * and gentle twinkle. glow = additive light; otherwise soft flakes blended normally.
 */
export function softPoints({ color, size = 0.006, opacity = 0.7, glow = false, twinkle = 0.3 }) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uOpacity: { value: opacity }, uScale: POINT_SCALE, uTime: { value: 0 }, uTwinkle: { value: twinkle } },
    vertexShader: `
      attribute float size; attribute float seed;
      uniform float uSize; uniform float uScale; uniform float uTime; uniform float uTwinkle;
      varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float s = size > 0.0 ? size : uSize;
        gl_PointSize = clamp(s * uScale * projectionMatrix[1][1] / max(0.05, -mv.z), 1.0, 64.0);
        vA = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (0.7 + fract(seed * 7.3)) + seed * 40.0));
        vA *= smoothstep(0.05, 0.35, -mv.z); // fade right in front of your eyes
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = (1.0 - smoothstep(0.25, 1.0, d)) * uOpacity * vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
  return glow ? addBlend(mat) : overBlend(mat);
}

/** Random per-point size and seed attributes for softPoints. */
export function pointAttributes(geo, n, minSize, maxSize) {
  const size = new Float32Array(n);
  const seed = new Float32Array(n);
  const random = rng(n * 31 + Math.round(maxSize * 1e5));
  for (let i = 0; i < n; i++) {
    const r = random();
    size[i] = minSize + (maxSize - minSize) * r * r * r; // mostly small, a few big
    seed[i] = random();
  }
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
}
