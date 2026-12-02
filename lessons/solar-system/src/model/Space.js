import * as THREE from 'three';
import { rng, overBlend, softPoints, pointAttributes } from '../../../../shared/fx/Blend.js';
import { load } from './Textures.js';

// The space filter: in mixed reality it makes the real room look like the night sky (the way Reef Dive makes it look underwater).
//  • a dome round your head with a dark blue tint, the Milky Way and a soft nebula glow, drawn BEFORE everything else, so it tints the
//    real room through passthrough while the planets stay bright on top of it; three strengths (Light shows the room, Deep hides it)
//  • stars of three colours, twinkling
// On a screen, or in full VR, there is no room to show: the dome is opaque, black space.
// Mixed reality note: the headset blends our image over the camera view using its alpha, so the glow must not touch alpha (see
// shared/fx/Blend.js).

export const SPACE_LEVELS = [
  { id: 'light', label: 'Light', alpha: 0.5 },
  { id: 'medium', label: 'Medium', alpha: 0.76 },
  { id: 'deep', label: 'Deep', alpha: 0.93 },
];

const RADIUS = 60;

export class Space {
  constructor(app) {
    this.app = app;
    this.time = 0;
    let saved = 1;
    try { saved = +(localStorage.getItem('solar-system-space') ?? 1); } catch { /* storage blocked */ }
    this.level = SPACE_LEVELS[saved] ? saved : 1;

    this.group = new THREE.Group();
    this.group.frustumCulled = false;

    const dome = new THREE.ShaderMaterial({
      uniforms: { uSky: { value: null }, uAlpha: { value: 1 }, uTime: { value: 0 } },
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uSky; uniform float uAlpha; uniform float uTime; varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        void main(){
          vec3 d = normalize(vDir);
          vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, 1.0 - acos(clamp(d.y, -1.0, 1.0)) / 3.1415927);
          // the Milky Way picture, brightened (it is faint on purpose, to sit behind the stars)
          vec3 sky = pow(texture2D(uSky, uv).rgb, vec3(0.9)) * 1.7;
          // a very dark blue that is a little lighter towards the horizon
          vec3 col = mix(vec3(0.004, 0.007, 0.022), vec3(0.012, 0.02, 0.055), 1.0 - abs(d.y));
          // two slow nebula glows: violet and blue
          float n1 = noise(uv * vec2(7.0, 3.5) + uTime * 0.004);
          float n2 = noise(uv * vec2(4.0, 2.0) + 11.0 - uTime * 0.003);
          col += vec3(0.22, 0.09, 0.30) * pow(n1, 3.6) * 0.16 + vec3(0.03, 0.12, 0.26) * pow(n2, 3.2) * 0.2;
          col += sky;
          float lum = max(col.r, max(col.g, col.b));
          gl_FragColor = vec4(col, clamp(uAlpha + lum * 1.2, 0.0, 1.0));
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 48, 24), overBlend(dome));
    this.dome.renderOrder = -20;
    this.dome.frustumCulled = false;
    this.group.add(this.dome);
    load('sky', 2).then((t) => {
      t.wrapS = THREE.RepeatWrapping;
      this.dome.material.uniforms.uSky.value = t;
    });

    // the stars: three sets (white, blue-white and amber), on a sphere just inside the dome
    const random = rng(4242);
    const sets = [[0xffffff, 1400, 0.5], [0xa9c4ff, 650, 0.8], [0xffd9a0, 380, 0.9]];
    this.stars = sets.map(([color, n, twinkle]) => {
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const y = random() * 2 - 1;
        const a = random() * Math.PI * 2;
        const r = Math.sqrt(1 - y * y);
        pos.set([Math.cos(a) * r * RADIUS * 0.95, y * RADIUS * 0.95, Math.sin(a) * r * RADIUS * 0.95], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      pointAttributes(geo, n, 0.04, 0.34);
      const pts = new THREE.Points(geo, softPoints({ color, opacity: 0.95, glow: true, twinkle }));
      pts.renderOrder = -19;
      pts.frustumCulled = false;
      this.group.add(pts);
      return pts;
    });
    this.apply();
  }

  get alpha() {
    // on a screen or in full VR there is no room behind: opaque space
    const room = this.app.presenting && this.app.isAR;
    return room ? SPACE_LEVELS[this.level].alpha : 1;
  }

  setLevel(i) {
    this.level = i;
    try { localStorage.setItem('solar-system-space', String(i)); } catch { /* storage blocked */ }
    this.apply();
  }

  apply() {
    this.dome.material.uniforms.uAlpha.value = this.alpha;
    // stars are brighter over a darker room
    for (const s of this.stars) s.material.uniforms.uOpacity.value = this.app.presenting && this.app.isAR ? 0.55 + 0.4 * this.level / 2 : 0.95;
  }

  update(dt, head) {
    this.time += dt;
    this.dome.material.uniforms.uTime.value = this.time;
    for (const s of this.stars) s.material.uniforms.uTime.value = this.time;
    this.group.position.copy(head); // the sky stays centred on your head: it is at infinity
  }
}
