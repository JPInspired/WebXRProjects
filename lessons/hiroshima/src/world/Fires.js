import * as THREE from 'three';
import { Puffs } from './Puffs.js';
import { HYPO } from './layout.js';

// Fires burning in the ruins (flames that flicker, smoke that rises and drifts), and the mushroom cloud seen from
// the hills. Both are made of puffs (see Puffs.js), so they cost one or two draw calls each.

const SMOKE_PER_FIRE = 22;
const MAX_FIRES = 104; // (the big fires, and the small ones smouldering low in the rubble)

/**
 * Flames: tall tongues that stand on the ground and turn to face you only sideways (so they stay upright), each drawn by a shader as a
 * licking flame: a shape wobbled by scrolling noise, white-yellow at the heart, orange then deep red toward a ragged tip. Not glowing
 * balls. One instanced mesh for every fire.
 */
class Flames {
  constructor(max) {
    const geo = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    geo.setAttribute('uv', base.attributes.uv);
    this.offset = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.dims = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    this.seed = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    for (const a of [this.offset, this.dims, this.seed]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('offset', this.offset);
    geo.setAttribute('dims', this.dims);
    geo.setAttribute('seed', this.seed);
    geo.instanceCount = 0;
    this.max = max;
    this.count = 0;
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } },
      vertexShader: `attribute vec3 offset; attribute vec2 dims; attribute float seed;
        varying vec2 vUv; varying float vSeed; varying float vD;
        void main(){
          vec4 b = modelViewMatrix * vec4(offset, 1.0);
          vec4 t = modelViewMatrix * vec4(offset + vec3(0.0, dims.y, 0.0), 1.0);
          vec4 p = mix(b, t, position.y + 0.5);
          p.x += position.x * dims.x;
          vUv = uv; vSeed = seed; vD = -p.z;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `uniform float time; uniform vec3 fogColor; uniform float fogDensity;
        varying vec2 vUv; varying float vSeed; varying float vD;
        float hs(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
        float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }
        void main(){
          float v = vUv.y, u = (vUv.x - 0.5) * 2.0;
          float n = fbm(vec2(u * 1.3 + vSeed * 13.0, v * 2.2 - time * 1.7 + vSeed * 7.0));
          float sway = (n - 0.5) * 0.9 * v * v + 0.22 * sin(time * 2.3 + vSeed * 20.0) * v * v;
          float width = pow(1.0 - v, 0.75) * 0.85 + 0.04;
          float d = abs(u - sway) / width;
          float body = 1.0 - smoothstep(0.55, 1.0, d + (n - 0.4) * 0.5 * v);
          float tip = 1.0 - smoothstep(0.55, 1.0, v + (n - 0.5) * 0.35);
          float a = clamp(body * tip, 0.0, 1.0);
          float heat = clamp((1.0 - v * 0.9) * (1.0 - d * 0.8) + (n - 0.5) * 0.3, 0.0, 1.0);
          vec3 col = mix(vec3(0.55, 0.08, 0.02), vec3(1.0, 0.42, 0.06), smoothstep(0.1, 0.45, heat));
          col = mix(col, vec3(1.0, 0.85, 0.4), smoothstep(0.5, 0.85, heat));
          col = mix(col, vec3(1.0, 0.97, 0.8), smoothstep(0.85, 1.0, heat) * 0.6);
          float f = 1.0 - exp(-fogDensity * fogDensity * vD * vD);
          col = mix(col * 1.5, fogColor, f * 0.8);
          gl_FragColor = vec4(col, a * 0.95);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  clear() { this.count = 0; }

  /** A tongue of flame standing at (x, y, z): width and height in metres. */
  add(x, y, z, w, h, seed) {
    if (this.count >= this.max) return;
    this.offset.setXYZ(this.count, x, y, z);
    this.dims.setXY(this.count, w, h);
    this.seed.setX(this.count, seed);
    this.count++;
  }

  commit(t) {
    this.mesh.geometry.instanceCount = this.count;
    this.material.uniforms.time.value = t;
    for (const a of [this.offset, this.dims, this.seed]) a.needsUpdate = true;
  }

  fog(color, density) {
    this.material.uniforms.fogColor.value.copy(color);
    this.material.uniforms.fogDensity.value = density;
  }
}

export class Fires {
  constructor(scene) {
    this.smoke = new Puffs(MAX_FIRES * SMOKE_PER_FIRE);
    this.flames = new Flames(MAX_FIRES * 9);
    scene.add(this.smoke.mesh, this.flames.mesh);
    this.spots = [];
    this.parts = [];
    this.t = 0;
    this.level = 0; // 0..1: how strongly they burn (the blast lights them gradually)
  }

  /** Where the fires are: [{ x, z, size }]. */
  setSpots(spots) {
    this.spots = spots.slice(0, MAX_FIRES);
    this.parts = [];
    this.tongues = [];
    const fr = mulberry(31);
    for (const s of this.spots) {
      for (let k = 0, n = 5 + Math.round(s.size * 1.2); k < n; k++) { // (a bed of flames: taller ones in the middle, short ones round the edge)
        const a = fr() * Math.PI * 2, rad = Math.sqrt(fr()) * s.size * 0.55;
        this.tongues.push({ x: s.x + Math.cos(a) * rad, z: s.z + Math.sin(a) * rad, h: (1.3 + fr() * 1.9) * s.size * (1.15 - rad / (s.size * 1.1)), w: (0.7 + fr() * 0.6) * s.size, seed: fr(), f: 5 + fr() * 6 });
      }
      for (let k = 0; k < SMOKE_PER_FIRE; k++) this.parts.push({ s, age: Math.random() * 14, life: 11 + Math.random() * 6, dx: (Math.random() - 0.5) * 2, dz: (Math.random() - 0.5) * 2, turn: Math.random() * 6 });
    }
  }

  update(dt, fog) {
    this.t += dt;
    const sm = this.smoke, fl = this.flames;
    sm.clear();
    fl.clear();
    if (this.level > 0.01) {
      const wind = new THREE.Vector2(0.9, 0.4);
      for (const p of this.parts) {
        p.age += dt;
        if (p.age > p.life) p.age = 0;
        const k = p.age / p.life;
        const rise = (4 + p.s.size * 3) * 0.45; // (a slow column: the puffs overlap)
        const x = p.s.x + p.dx + wind.x * p.age * 1.6;
        const z = p.s.z + p.dz + wind.y * p.age * 1.6;
        const y = 1 + p.age * rise;
        const size = (2.4 + p.s.size * 3) * (0.5 + k * 2.4); // (many smaller puffs, so a fire gives one column and not a string of balls)
        const g = 0.04 + k * 0.12;
        sm.add(x, y, z, size, [g, g * 0.92, g * 0.85], (1 - k) * 0.22 * this.level * Math.min(1, p.age * 2), p.turn + p.age * 0.2);
      }
      for (const q of this.tongues) {
        const flick = 0.82 + 0.18 * Math.sin(this.t * q.f + q.seed * 40) * Math.sin(this.t * q.f * 0.43 + q.seed * 9);
        fl.add(q.x, 0.1, q.z, q.w * this.level, q.h * flick * this.level, q.seed);
      }
    }
    sm.commit();
    fl.commit(this.t);
    if (fog) {
      sm.fog(fog.color, fog.density);
      fl.fog(fog.color, fog.density);
    }
  }

  set visible(v) {
    this.smoke.mesh.visible = this.flames.mesh.visible = v;
  }
}

/**
 * The mushroom cloud over the hypocentre, at an age in seconds (it rises and spreads quickly, then slowly): a
 * rolling cap, the stem beneath it and the dust skirt at its foot. Seen from kilometres away.
 */
export class MushroomCloud {
  constructor(scene) {
    this.puffs = new Puffs(520, { fog: false, billow: true });
    this.glow = new Puffs(40, { additive: true, fog: false });
    scene.add(this.puffs.mesh, this.glow.mesh);
    const r = mulberry(17);
    this.cap = Array.from({ length: 230 }, () => ({ th: r() * Math.PI * 2, ph: r() * Math.PI * 2, rr: Math.sqrt(r()), s: 0.6 + r() * 0.45, top: r() < 0.28 }));
    this.stem = Array.from({ length: 110 }, () => ({ h: r(), th: r() * Math.PI * 2, rr: r(), s: 0.8 + r() * 0.6 }));
    this.skirt = Array.from({ length: 70 }, () => ({ th: r() * Math.PI * 2, rr: 0.5 + r() * 0.6, s: 0.7 + r() * 0.6 }));
    // the fire under the cap: uneven tongues and pockets of glow, bunched in places and missing in others (not a
    // neat ring), each flickering at its own pace, some deep red, some orange, a few yellow-white where it is hottest
    this.flames = [];
    let th = r() * Math.PI * 2;
    while (this.flames.length < 36) {
      th += 0.05 + r() * r() * 0.9; // mostly close together, now and then a gap
      const n = 1 + Math.floor(r() * 3);
      for (let k = 0; k < n && this.flames.length < 36; k++) {
        this.flames.push({ th: th + (r() - 0.5) * 0.25, rr: 0.18 + r() * 0.62, dy: (r() - 0.6) * 0.32, s: 0.25 + r() * r() * 0.75, heat: r(), f: 2 + r() * 5, ph: r() * 6, drift: (r() - 0.5) * 0.4 });
      }
    }
    this.visible = false;
  }

  set visible(v) {
    this.puffs.mesh.visible = this.glow.mesh.visible = v;
  }

  update(age) {
    // The classic mushroom: a slim column rising into a wide, rolling cap (a doughnut turning over on itself, a
    // dome on top), a ring of cloud round the stem, a dust skirt at its foot. Fire glows under the cap at first.
    const P = this.puffs, G = this.glow;
    P.clear();
    G.clear();
    const Hc = 1500 + 6200 * (1 - Math.exp(-age / 15)); // the cap's height (m)
    const Rc = 700 + 2300 * (1 - Math.exp(-age / 18)); // its radius
    const hot = Math.max(0, 1 - age / 40);
    const roll = age * 0.45;
    const x0 = HYPO.x, z0 = HYPO.z;
    const fire = (k, c) => [c[0] * (1 - k) + 1.0 * k, c[1] * (1 - k) + 0.5 * k, c[2] * (1 - k) + 0.2 * k];
    // the stem: slim, brown below, paler and wider where it feeds the cap
    for (const p of this.stem) {
      const y = p.h * (Hc - Rc * 0.2);
      const w = (180 + 260 * p.h ** 3 + 120 * (1 - p.h)) * (0.5 + 0.5 * Math.min(1, age / 8));
      const a = p.th + roll * 0.8;
      const c = 0.42 + 0.3 * p.h;
      P.add(x0 + Math.cos(a) * w * p.rr * 0.7, y, z0 + Math.sin(a) * w * p.rr * 0.7, w * 1.6 * p.s, fire(hot * 0.5 * p.h, [c * 1.05, c * 0.93, c * 0.8]), 0.5, a);
    }
    // the collar: a thin white ring of condensed cloud round the stem
    const yc = Hc * 0.72;
    for (let i = 0; i < 18; i++) {
      const t = (i / 18) * Math.PI * 2 + roll * 0.2;
      P.add(x0 + Math.cos(t) * Rc * (0.42 + 0.08 * Math.sin(t * 3)), yc + Rc * 0.06 * Math.cos(t * 5), z0 + Math.sin(t) * Rc * (0.42 + 0.08 * Math.sin(t * 3)), Rc * 0.7, [0.92, 0.92, 0.9], 0.14 * Math.min(1, age / 12), t);
    }
    // the dust skirt
    for (const p of this.skirt) {
      const rad = (400 + Rc * 1.1) * p.rr;
      P.add(x0 + Math.cos(p.th) * rad, 160 * p.s, z0 + Math.sin(p.th) * rad, 620 * p.s + age * 11, [0.45, 0.39, 0.32], 0.3, p.th);
    }
    // the cap: the rolling doughnut, then the dome over it
    for (const p of this.cap) {
      let x, y, z, light;
      if (p.top) {
        const r = Rc * 0.62 * p.rr;
        x = x0 + Math.cos(p.th) * r;
        z = z0 + Math.sin(p.th) * r;
        y = Hc + Rc * 0.45 + Rc * 0.18 * (1 - p.rr);
        light = 1.0;
      } else {
        const ph = p.ph + roll;
        const ring = Rc * 0.62 + Rc * 0.36 * Math.cos(ph);
        x = x0 + Math.cos(p.th) * ring;
        z = z0 + Math.sin(p.th) * ring;
        y = Hc + Rc * 0.36 * Math.sin(ph);
        light = 0.72 + 0.28 * Math.max(0, Math.sin(ph)); // sunlit on top, shadowed underneath
      }
      const under = Math.max(0, Math.min(1, (Hc - y) / (Rc * 0.36)));
      const c = fire(hot * (0.35 + 0.65 * under), [light, light * (0.96 - under * 0.08), light * (0.9 - under * 0.15)]);
      P.add(x, y, z, Rc * 0.58 * p.s, c, 0.5, p.th);
    }
    // the fire glowing in the underside of the cap while it is young: irregular, flickering, turning with the roll
    if (hot > 0) for (const f of this.flames) {
      const t = f.th + roll * (0.35 + f.drift);
      const flick = 0.6 + 0.4 * Math.sin(age * f.f + f.ph) * Math.sin(age * f.f * 0.37 + f.ph * 2);
      const rad = Rc * (f.rr + 0.06 * Math.sin(age * 0.7 + f.ph));
      const heat = Math.min(1, f.heat * (0.6 + 0.6 * hot));
      const col = heat > 0.92 ? [1, 0.74, 0.42] : heat > 0.45 ? [1, 0.45 + heat * 0.15, 0.12] : [0.85, 0.22 + heat * 0.3, 0.07];
      G.add(x0 + Math.cos(t) * rad, Hc - Rc * (0.12 - f.dy), z0 + Math.sin(t) * rad, Rc * f.s * (0.85 + 0.3 * flick), col, 0.42 * hot * flick, t * 3 + f.ph);
    }
    P.commit();
    G.commit();
    return { Hc, Rc };
  }
}

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
