import * as THREE from 'three';
import { HYPO } from './layout.js';
import { LOOKS } from './Atmosphere.js';
import { Puffs } from './Puffs.js';
import { MushroomCloud } from './Fires.js';
import { BLAST_CAPTIONS } from '../data/text.js';

// 8:15, from wherever you are standing (timings in seconds from pressing Play 8:15):
//   0     the bomber's engines high above, its trail across the sky; 3 s later the bomb's whistle as it falls
//   7     the explosion 600 m above Shima Hospital: a flash, the fireball, every surface lit and scorched
//   7+    the blast wave spreads out from below it at a few hundred metres a second, a visible curtain of dusty air: each house tips
//         over away from the explosion like a domino, lands and breaks into pieces and a heap; trees are stripped, the hall's dome is torn away; it reaches you with a boom and a wall of dust
//   9–19  darkness: dust and smoke; fires start in the wreckage
//   19    (hidden by the dust) the city becomes the ruins of the afternoon
//   24    you see it again from high in the sky several kilometres away: the cloud rising and spreading over the city
//   60    back where you were, in the afternoon (the After the Bomb moment)
// Nothing in it shows people. Bright flash: soft (⚙) keeps the flash and the boom gentler.

export const T = { DET: 7, SWITCH: 19, FADE1: 23.5, HILL: 24.5, FADE2: 59, END: 60 };
const SHARDS = 3500; // pieces of broken houses in the air and on the ground, at most (lower it for a lighter blast)
const WALL_BITS = 6, ROOF_BITS = 4; // pieces the walls and the roof of a house within 80 m of you break into when it lands (further away, fewer; beyond 300 m none)
const HEAPS = 2400; // heaps of rubble, one for each house the blast has flattened
const FOOT = 3.2; // how far from a house's middle its far foot is, the edge it tips about (m)
const FALL = 0.8; // seconds a house takes to tip over, then it lands and breaks
const WHISTLE = 3.8; // seconds before the flash that the bomb's whistle begins
const WAVE = 260; // the blast wave's speed here (m/s): slower than the real one at first, so you can see it come
const HILL = new THREE.Vector3(2610, 1500, -3250); // the viewpoint: high in the sky to the north-east, looking down on the city and across to the cloud
const DUST = { fog: new THREE.Color(0.4, 0.33, 0.27), sky: new THREE.Color(0.28, 0.22, 0.18) };
const FLASH = { skyMix: 0, exposure: 1.2, top: 0xfff7e6, horizon: 0xffffff, fog: 0xfff2d8, fogDensity: 0.0006, sun: LOOKS.before.sun, sunColor: 0xffe6b0, sunPower: 6, hemiSky: 0xffffff, hemiGround: 0xfff0d0, hemiPower: 6, ground: 2.6, waterDeep: 0xfff0d0, sunDisc: 0, cloud: 0 };
const HILL_LOOK = { ...LOOKS.before, horizon: 0xb7a58e, fog: 0xb9aa98, fogDensity: 0.00005, hemiPower: 1.4 };

export class Blast {
  constructor(app) {
    this.app = app;
    this.running = false;
    this.t = 0;
    const scene = app.scene;
    // a sphere round your head for the flash and the fades
    this.veil = new THREE.Mesh(new THREE.SphereGeometry(2, 16, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
    this.veil.renderOrder = 1000;
    this.veil.visible = false;
    scene.add(this.veil);
    // the fireball
    // (a glowing ball whose surface boils: noise stirs its brightness, and the rim is redder and thinner than the core)
    this.fireball = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20), new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { color: { value: new THREE.Color(1, 1, 1) }, opacity: { value: 1 }, time: { value: 0 } },
      vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 color; uniform float opacity; uniform float time; varying vec3 vN; varying vec3 vP;
        float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){
          float n = n3(vP * 3.0 + vec3(0.0, time * 0.9, 0.0)) * 0.6 + n3(vP * 7.0 - vec3(time * 0.6)) * 0.4;
          float rim = 1.0 - abs(normalize(vN).z);
          vec3 col = color * (0.35 + 0.9 * n);
          col = mix(col, col * vec3(1.0, 0.5, 0.25), rim * 0.8);
          col = mix(col, vec3(1.0, 0.97, 0.9), (1.0 - rim) * (1.0 - rim) * 0.35);
          gl_FragColor = vec4(col, opacity * (1.0 - rim * rim * 0.45));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.fireball.visible = false;
    scene.add(this.fireball);
    // the pressure front: a faint bright shell over the ground, spreading with the blast wave
    this.shock = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { fade: { value: 1 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform float fade; varying vec3 vN; varying vec3 vV;
        void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(vec3(1.0, 0.88, 0.7) * f * 0.5 * fade, f * 0.5 * fade); }`,
    }));
    this.shock.visible = false;
    this.shock.renderOrder = 4;
    scene.add(this.shock);
    // the wave itself, seen sweeping across the city: a low curtain of streaked, glowing air that grows with it
    this.wave = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 160, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { fade: { value: 1 }, time: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float fade; uniform float time; varying vec2 vUv;
        void main(){
          float h = vUv.y;
          float body = smoothstep(0.0, 0.05, h) * pow(1.0 - h, 3.0);
          float streak = 0.55 + 0.25 * sin(vUv.x * 900.0 + h * 6.0) + 0.2 * sin(vUv.x * 230.0 - time * 2.0);
          float a = body * streak * fade;
          gl_FragColor = vec4(vec3(0.86, 0.79, 0.68), a);
        }`,
    }));
    this.wave.visible = false;
    this.wave.frustumCulled = false;
    this.wave.renderOrder = 4;
    scene.add(this.wave);
    // roof tiles, boards and bits of timber flung ahead of the wave
    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x4a3b30 }), 170);
    this.debris.frustumCulled = false;
    this.debris.visible = false;
    scene.add(this.debris);
    this.debrisBits = Array.from({ length: 170 }, () => ({ a: Math.random() * Math.PI * 2, lag: Math.random() * 120, y: 1 + Math.random() * 10, w: 0.3 + Math.random() * 1.1, h: 0.05 + Math.random() * 0.25, ph: Math.random() * 6, spin: 2 + Math.random() * 5 }));
    // the blast wave's dust (lobed puffs), and the bomber's trail
    // the houses, blown to pieces: panels, beams, chunks and roof tiles thrown outwards and falling on the street
    this.shards = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), SHARDS);
    this.shards.frustumCulled = false;
    this.shards.visible = false;
    this.shards.count = 0;
    scene.add(this.shards);
    this.pool = Array.from({ length: SHARDS }, () => ({ sec0: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, tl: 0, rest: 0, w: 0, axis: new THREE.Vector3(), q0: new THREE.Quaternion(), sx: 1, sy: 1, sz: 1 }));
    // the heap each house leaves: a ragged mound of broken plaster, timber and tile, one lumpy shape turned and stretched to each footprint
    this.heaps = new THREE.InstancedMesh(heapGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), HEAPS);
    this.heaps.frustumCulled = false;
    this.heaps.visible = false;
    this.heaps.count = 0;
    scene.add(this.heaps);
    this.flying = [];
    this.bursts = []; // the puff of dust where each house went
    this.dust = new Puffs(560, { billow: true });
    this.trail = new Puffs(70, { fog: false });
    scene.add(this.dust.mesh, this.trail.mesh);
    this.cloud = new MushroomCloud(scene);
    this.cloud.visible = false;
    this.dustLocal = Array.from({ length: 70 }, () => ({ a: Math.random() * Math.PI * 2, r: 4 + Math.random() * 45, y: Math.random() * 16, s: 6 + Math.random() * 14, spin: (Math.random() - 0.5) * 0.3 }));
    this.dustRing = Array.from({ length: 180 }, () => ({ a: Math.random() * Math.PI * 2, y: 2 + Math.random() * 40, s: 18 + Math.random() * 34, lag: Math.random() * 40 }));
  }

  /** Start 8:15 (offset: seconds already gone, for someone joining part-way through). */
  start(offset = 0) {
    const app = this.app;
    this.stop(false);
    app.showEra('before', { blast: true });
    this.e = app.city.eras.before;
    this.prepare(this.e);
    this.home = app.viewerFeet();
    this.t = 0;
    this.caption = -1;
    this.flags = {};
    this.running = true;
    this.soft = !app.state.flash;
    this.veil.visible = true;
    this.dust.clear();
    this.dust.commit();
    this.clearShards();
    if (offset > 0) {
      // catch up quietly
      this.silent = true;
      while (this.t < offset && this.running) this.update(0.1);
      this.silent = false;
    }
  }

  /** Stop part-way (another moment was chosen). `restore`: put the morning's city back as it was. */
  stop(restore = true) {
    if (!this.running && !this.flags) return;
    const onHill = this.flags?.hill && !this.flags?.back; // (stopped while watching from the hills: come back down)
    this.running = false;
    this.veil.visible = false;
    this.fireball.visible = false;
    this.shock.visible = false;
    this.wave.visible = false;
    this.debris.visible = false;
    this.clearShards();
    this.cloud.visible = false;
    this.dust.clear();
    this.dust.commit();
    this.trail.clear();
    this.trail.commit();
    this.app.atmos.flashLight.intensity = 0;
    if (restore && this.e) this.reset(this.e);
    this.flags = null;
    if (onHill && this.home) this.app.moveViewer(this.home, null);
  }

  // ───────────── the morning's city: remember it, and put it back ─────────────

  prepare(e) {
    this.sets = [...e.houses, ...(e.treeMeshes ?? [])].filter((s) => s.list.length);
    for (const s of this.sets) {
      if (!s.order) {
        s.order = s.list.map((_, i) => i).sort((a, b) => (s.list[a].dist ?? 0) - (s.list[b].dist ?? 0));
        s.base = s.list.map((it) => new THREE.Color(it.c ?? 0xffffff));
      }
    }
    this.reset(e);
  }

  reset(e) {
    for (const s of this.sets ?? []) {
      s.head = 0;
      s.active = [];
      s.list.forEach((it, i) => {
        it.burst = false;
        it.flat = false;
        this.place(s, i, 0);
        if (s.mesh.instanceColor) s.mesh.setColorAt(i, s.base[i]);
      });
      s.mesh.instanceMatrix.needsUpdate = true;
      if (s.mesh.instanceColor) s.mesh.instanceColor.needsUpdate = true;
    }
    for (const w of e.wireSets ?? []) { w.geo.setDrawRange(0, Infinity); w.cut = w.dists.length; }
    if (e.hall) e.hall.visible = true;
    if (e.hallRuin) e.hallRuin.visible = false;
  }

  clearShards() {
    this.shards.count = 0;
    this.shards.visible = false;
    this.heaps.count = 0;
    this.heaps.visible = false;
    this.nextHeap = 0;
    this.flying.length = 0;
    this.bursts.length = 0;
    this.nextShard = 0;
  }

  /** A house the wave has just reached: it bursts into pieces (as many as the budget and its distance from you allow). */
  burst(s, i, sec) {
    const it = s.list[i];
    it.burst = true;
    if (s.house === 'wall' && s.mesh.instanceColor) {
      _c.copy(s.base[i]).lerp(_char, 0.8);
      s.mesh.setColorAt(i, _c);
      s.mesh.instanceColor.needsUpdate = true;
    }
    if (s.house === 'bits') return;
    const wall = s.house === 'wall', v = this.home;
    const vd = Math.hypot(it.x - v[0], it.z - v[2]);
    const hx = it.x - HYPO.x, hz = it.z - HYPO.z, d = Math.hypot(hx, hz) || 1, ux = hx / d, uz = hz / d; // (ux, uz: away from the explosion, the way it fell)
    if (wall) {
      if (vd < 450 && this.nextHeap < HEAPS) {
        _q.setFromAxisAngle(_up, (it.ry ?? 0) + (Math.random() < 0.5 ? 0 : Math.PI));
        this.heaps.setMatrixAt(this.nextHeap++, _m.compose(_p.set(it.x + ux * it.sy * 0.3, 0, it.z + uz * it.sy * 0.3), _q, _s.set(it.sx * 0.92, 1.8 + Math.random() * 2.2, it.sz * 0.92)));
        this.heaps.count = this.nextHeap;
        this.heaps.visible = true;
        this.heaps.instanceMatrix.needsUpdate = true;
      } else it.flat = true; // (too far to see: it is left as a low flat heap)
    }
    const n = Math.round((wall ? WALL_BITS : ROOF_BITS) * (vd < 80 ? 1 : vd < 170 ? 0.3 : vd < 300 ? 0.1 : 0));
    if (!n) return;
    if (wall && this.bursts.length < 260) this.bursts.push({ x: it.x + ux * it.sy * 0.3, z: it.z + uz * it.sy * 0.3, sec, size: 5 + Math.random() * 4, a: Math.random() * 6 });
    const reach = it.sy + 2 * FOOT, wide = it.sx > it.sz ? it.sz : it.sx;
    for (let k = 0; k < n && this.nextShard < SHARDS; k++) {
      const idx = this.nextShard++, o = this.pool[idx], r = Math.random;
      const along = r() * reach - FOOT, across = (r() - 0.5) * (wide + 1.5); // (spread over the house where it has just landed)
      o.x = it.x + ux * along - uz * across;
      o.z = it.z + uz * along + ux * across;
      o.y = 0.3 + r() * 1.4;
      const stay = k < n * 0.35; // some pieces only drop into the heap, poking out of it
      const speed = stay ? 0.8 * r() : 3 + 14 * r() ** 1.4, side = stay ? 0 : (r() - 0.5) * 6;
      o.vx = ux * speed - uz * side;
      o.vz = uz * speed + ux * side;
      o.vy = stay ? 1 + r() * 2 : 2 + r() * 8;
      const kind = r();
      if (wall) {
        if (kind < 0.45) { o.sx = 0.6 + r() * 0.9; o.sy = 0.5 + r() * 0.8; o.sz = 0.08; _c.copy(s.base[i]).lerp(_char, 0.3 + r() * 0.4); } // a panel of wall
        else if (kind < 0.8) { o.sx = 0.14; o.sy = 0.14; o.sz = 1.5 + r() * 2.2; _c.setRGB(0.29, 0.23, 0.19).multiplyScalar(0.6 + r() * 0.6); } // a beam
        else { o.sx = o.sy = o.sz = 0.4 + r() * 0.4; _c.copy(s.base[i]).lerp(_char, 0.5); } // a chunk
      } else if (kind < 0.7) { o.sx = 0.55; o.sy = 0.06; o.sz = 0.45 + r() * 0.2; _c.copy(s.base[i]).multiplyScalar(0.6 + r() * 0.5); } // roof tiles
      else if (kind < 0.9) { o.sx = 1.4 + r() * 0.8; o.sy = 0.09; o.sz = 1 + r() * 0.6; _c.copy(s.base[i]).multiplyScalar(0.5 + r() * 0.4); } // a slab of roof
      else { o.sx = 0.14; o.sy = 0.14; o.sz = 1.4 + r() * 2.4; _c.setRGB(0.25, 0.2, 0.16); } // a rafter
      o.rest = stay ? 0.3 + r() * (wall ? 1.1 : 0.8) : 0.05 + Math.min(o.sx, o.sy, o.sz) * 0.5;
      o.tl = (o.vy + Math.sqrt(o.vy * o.vy + 19.6 * Math.max(0, o.y - o.rest))) / 9.8;
      o.sec0 = sec;
      o.axis.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      o.w = (r() - 0.5) * 12;
      o.q0.set(r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      this.shards.setColorAt(idx, _c);
      this.shards.setMatrixAt(idx, _m.compose(_p.set(o.x, o.y, o.z), o.q0, _s.set(o.sx, o.sy, o.sz)));
      this.flying.push(idx);
    }
    this.shards.count = this.nextShard;
    this.shards.visible = true;
    this.shards.instanceMatrix.needsUpdate = true;
    this.shards.instanceColor.needsUpdate = true;
  }

  /** One house (or tree) part-way through falling: p 0 = standing, 1 = down. */
  place(s, i, p) {
    const it = s.list[i];
    if (s.house) { // a house tips over, away from the explosion and about its far foot, like a domino; once down it is only a heap (see burst)
      _q2.setFromAxisAngle(_up, it.ry ?? 0);
      if (p >= 1) {
        const keep = s.house === 'wall' && it.flat ? 1 : 0;
        s.mesh.setMatrixAt(i, _m.compose(_p.set(it.x, it.y ?? 0, it.z), _q2, _s.set(it.sx * keep, it.sy * keep * 0.14, it.sz * keep)));
        return;
      }
      const hx = it.x - HYPO.x, hz = it.z - HYPO.z, hd = Math.hypot(hx, hz) || 1, ux = hx / hd, uz = hz / hd;
      _q.setFromAxisAngle(_a.set(uz, 0, -ux), 1.35 * p * p);
      _v.set(-ux * FOOT, it.y ?? 0, -uz * FOOT).applyQuaternion(_q);
      _p.set(it.x + ux * FOOT + _v.x, _v.y, it.z + uz * FOOT + _v.z);
      s.mesh.setMatrixAt(i, _m.compose(_p, _q.multiply(_q2), _s.set(it.sx, it.sy, it.sz)));
      return;
    }
    const dx = it.x - HYPO.x, dz = it.z - HYPO.z;
    const d = Math.hypot(dx, dz) || 1;
    const k = p * p * (3 - 2 * p);
    const lean = s.concrete ? 0.04 * Math.sin(p * Math.PI) : s.crown ? 0 : s.tree ? 0.45 : 1.25;
    const axis = _a.set(dz / d, 0, -dx / d);
    _q.setFromAxisAngle(axis, lean * k);
    _q2.setFromAxisAngle(_up, it.ry ?? 0);
    if (it.tilt) _q2.multiply(_q3.setFromEuler(_e.set(it.tilt[0], 0, it.tilt[1])));
    _q.multiply(_q2);
    const y = it.y ?? 0;
    _p.set(0, y, 0).applyAxisAngle(axis, lean * k);
    const sink = s.concrete || s.tree || s.crown ? 0 : k * 1.2;
    _p.add(_v.set(it.x, -sink, it.z));
    const squash = s.concrete ? 1 : s.crown ? 1 - k : s.tree ? 1 : 1 - 0.55 * k;
    _s.set(it.sx * (s.crown ? 1 - k : 1), it.sy * squash, it.sz * (s.crown ? 1 - k : 1));
    s.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
  }

  // ───────────── every frame ─────────────

  update(dt) {
    if (!this.running) return;
    const app = this.app;
    const t = (this.t += dt);
    const f = this.flags;
    const atmos = app.atmos;
    this.veil.position.copy(app.viewerHead());

    // captions
    let c = -1;
    BLAST_CAPTIONS.forEach((cap, i) => { if (t >= cap.t) c = i; });
    if (c !== this.caption) {
      this.caption = c;
      if (!this.silent && c >= 0) app.blastCaption(BLAST_CAPTIONS[c]);
    }

    // 0–7: the bomber high above, its trail
    if (t < T.DET + 1) {
      if (!f.drone && !this.silent) { f.drone = true; app.audio.drone(T.DET + 1); }
      this.trail.clear();
      const head = -2600 + t * 700;
      for (let i = 0; i < 60; i++) {
        const x = head - i * 45;
        if (x < -2600) break;
        this.trail.add(HYPO.x + x, 7500, HYPO.z - 1800 + x * 0.25, 60 + i * 2.5, [1, 1, 1], Math.max(0, 0.45 - i * 0.006) * (t < T.DET ? 1 : 1 - (t - T.DET)), i);
      }
      this.trail.commit();
    } else if (!f.trailGone) {
      f.trailGone = true;
      this.trail.clear();
      this.trail.commit();
    }

    if (!f.whistle && t >= T.DET - WHISTLE) {
      f.whistle = true;
      if (!this.silent && t < T.DET - 0.5) app.audio.whistle(T.DET - t);
    }
    if (t < T.DET) return;
    const s = t - T.DET; // seconds since the explosion
    const viewer = this.home;
    const vd = Math.hypot(viewer[0] - HYPO.x, viewer[2] - HYPO.z);
    const R = s * WAVE; // the blast wave's reach along the ground
    const arrived = R >= vd;

    // the flash: white everywhere, fading; the fireball above Shima Hospital
    if (!f.flash) {
      f.flash = true;
      this.fireball.visible = true;
      if (!this.silent) app.interaction?.pulseAll(0.4, 120);
    }
    const flashK = Math.max(0, 1 - s / (this.soft ? 1.4 : 2.6));
    this.veil.material.color.set(0xffffff);
    this.veil.material.opacity = (this.soft ? 0.45 : 0.96) * flashK * flashK;
    atmos.flashLight.position.set(HYPO.x, HYPO.height + s * 30, HYPO.z);
    atmos.flashLight.intensity = 40 * Math.exp(-s / 0.9) * (this.soft ? 0.5 : 1);
    const fbR = 150 * (1 - Math.exp(-s / 0.3)) + s * 4;
    this.fireball.position.set(HYPO.x, HYPO.height + s * 35, HYPO.z);
    this.fireball.scale.setScalar(fbR);
    const fc = this.fireball.material.uniforms.color.value;
    this.fireball.material.uniforms.time.value = s;
    if (s < 0.4) fc.setRGB(1, 1, 1);
    else if (s < 2) fc.setRGB(1, 0.95 - (s - 0.4) * 0.25, 0.8 - (s - 0.4) * 0.45);
    else fc.setRGB(Math.max(0.45, 1 - (s - 2) * 0.08), Math.max(0.12, 0.55 - (s - 2) * 0.06), Math.max(0.05, 0.08));
    this.fireball.material.uniforms.opacity.value = s < 6 ? 1 : Math.max(0, 1 - (s - 6) / 3);
    if (s > 9.5) this.fireball.visible = false;

    // the heat: everything near scorched dark in the first moments
    const scorch = Math.min(1, s / 1.6);
    if (!f.scorched && this.e) {
      for (const set of this.sets) {
        if (!set.mesh.instanceColor) continue;
        set.list.forEach((it, i) => {
          const k = scorch * Math.max(0, 1 - (it.dist ?? 0) / 2200) * (set.crown ? 0.9 : set.concrete ? 0.55 : 0.75);
          _c.copy(set.base[i]).lerp(_char, k);
          set.mesh.setColorAt(i, _c);
        });
        set.mesh.instanceColor.needsUpdate = true;
      }
      if (scorch >= 1) f.scorched = true;
    }

    // the blast wave: houses fall, trees are stripped, as it passes each one
    const span = FALL * WAVE; // each takes this long to tip over
    for (const set of this.sets) {
      while (set.head < set.order.length && (set.list[set.order[set.head]].dist ?? 0) <= R) set.active.push(set.order[set.head++]);
      if (!set.active.length) continue;
      const keep = [];
      for (const i of set.active) {
        const p = Math.min(1, (R - (set.list[i].dist ?? 0)) / span);
        if (set.house && p >= 1 && !set.list[i].burst) this.burst(set, i, s); // (it has landed: it breaks)
        this.place(set, i, p);
        if (p < 1) keep.push(i);
      }
      set.active = keep;
      set.mesh.instanceMatrix.needsUpdate = true;
    }
    // the wires snap as the wave reaches them (their segments are stored farthest-first, so the near ones are the last drawn)
    for (const w of this.e?.wireSets ?? []) {
      while (w.cut > 0 && w.dists[w.cut - 1] <= R) w.cut--;
      w.geo.setDrawRange(0, w.cut * 2);
    }
    // the hall: its dome torn away
    const hd = Math.hypot(5 - HYPO.x, 4 - HYPO.z);
    if (!f.hall && R >= hd && this.e) {
      f.hall = true;
      this.e.hall.visible = false;
      this.e.hallRuin.visible = true;
    }

    // the pressure front and the flung debris
    const front = s < 16 && R < 1900;
    this.shock.visible = this.debris.visible = this.wave.visible = front;
    if (front) {
      this.wave.position.set(HYPO.x, 0, HYPO.z);
      this.wave.scale.set(Math.max(R, 1), 90, Math.max(R, 1));
      this.wave.material.uniforms.time.value = s;
      this.wave.material.uniforms.fade.value = 0.85 * Math.min(1, s / 0.5) * Math.max(0, 1 - R / 1900) * (0.2 + 0.8 * Math.min(1, Math.abs(R - vd) / 40)); // (thin when it passes through you)
      this.shock.position.set(HYPO.x, 0, HYPO.z);
      this.shock.scale.set(Math.max(R, 1), Math.max(R, 1) * 0.35, Math.max(R, 1));
      this.shock.material.uniforms.fade.value = Math.min(1, s / 0.5) * Math.max(0, 1 - R / 1900);
      this.debrisBits.forEach((p, i) => {
        const r = R - p.lag;
        if (r < 5) { _s.setScalar(0); this.debris.setMatrixAt(i, _m.compose(_p.set(0, -50, 0), _q.identity(), _s)); return; }
        _q.setFromEuler(_e.set(s * p.spin, p.ph + s * p.spin * 0.5, 0));
        _p.set(HYPO.x + Math.cos(p.a) * r, p.y * (1 + r / 500) + Math.abs(Math.sin(r * 0.015 + p.ph)) * 7, HYPO.z + Math.sin(p.a) * r);
        _s.set(p.w, p.h, p.w * 0.6);
        this.debris.setMatrixAt(i, _m.compose(_p, _q, _s));
      });
      this.debris.instanceMatrix.needsUpdate = true;
    }

    // the pieces of the houses in flight (each lands where its arc ends and then lies still)
    if (this.flying.length) {
      for (let n = this.flying.length - 1; n >= 0; n--) {
        const idx = this.flying[n], o = this.pool[idx], tt = Math.min(s - o.sec0, o.tl);
        _p.set(o.x + o.vx * tt, tt >= o.tl ? o.rest : o.y + o.vy * tt - 4.9 * tt * tt, o.z + o.vz * tt);
        _q.setFromAxisAngle(o.axis, o.w * tt).multiply(o.q0);
        this.shards.setMatrixAt(idx, _m.compose(_p, _q, _s.set(o.sx, o.sy, o.sz)));
        if (tt >= o.tl) { this.flying[n] = this.flying[this.flying.length - 1]; this.flying.pop(); }
      }
      this.shards.instanceMatrix.needsUpdate = true;
    }

    // the dust: a wall rolling outwards, then all round you once it has passed
    this.dust.clear();
    if (s < 16) {
      for (const p of this.dustRing) {
        const r = Math.max(0, R - p.lag);
        if (r < 5 || r > 1700) continue;
        const fade = Math.min(1, (1700 - r) / 600);
        this.dust.add(HYPO.x + Math.cos(p.a) * r, p.y * (1 + r / 400), HYPO.z + Math.sin(p.a) * r, p.s * (1 + r / 500), [0.52, 0.45, 0.37], 0.55 * fade, p.a);
      }
    }
    for (const b of this.bursts) { // a billow of dust where each house stood
      const age = s - b.sec;
      if (age < 5) this.dust.add(b.x, 1.5 + age * 3.2, b.z, b.size * (1 + age * 0.9), [0.55, 0.47, 0.38], 0.55 * (1 - age / 5), b.a);
    }
    if (arrived) {
      if (!f.boom) {
        f.boom = true;
        this.arrivedAt = s;
        if (!this.silent) {
          app.audio.blast(this.soft);
          app.interaction?.pulseAll(1, 700);
        }
      }
      const since = s - this.arrivedAt;
      const k = Math.min(1, since / 1.2);
      for (const p of this.dustLocal) {
        const a = p.a + since * p.spin;
        this.dust.add(viewer[0] + Math.cos(a) * p.r, 1 + p.y + since * 0.3, viewer[2] + Math.sin(a) * p.r, p.s, [0.5, 0.43, 0.35], 0.32 * k * Math.max(0, 1 - Math.max(0, t - T.SWITCH) / 5), a);
      }
    }
    this.dust.commit();
    this.dust.fog(atmos.now.fog, atmos.now.fogDensity);

    // the light and the air: the flash, then dust and darkness once the wave has passed you, then smoky ruins
    if (t < T.HILL) {
      const before = { ...LOOKS.before };
      atmos.mix(before, FLASH, flashK);
      if (arrived) {
        const k = Math.min(1, (s - this.arrivedAt) / 1.5);
        const thin = Math.max(0, Math.min(1, (t - 15) / 8)); // the dust settles a little, the smoke stays
        const dense = 0.02 - 0.012 * thin;
        atmos.now.fog.lerp(DUST.fog, k);
        atmos.now.fogDensity = THREE.MathUtils.lerp(atmos.now.fogDensity, dense, k);
        atmos.now.top.lerp(DUST.sky, k);
        atmos.now.horizon.lerp(DUST.fog, k);
        atmos.now.hemiSky.lerp(new THREE.Color(0xb08a6a), k);
        atmos.now.hemiPower = THREE.MathUtils.lerp(atmos.now.hemiPower, 0.8, k);
        atmos.now.sunPower = THREE.MathUtils.lerp(atmos.now.sunPower, 0.5, k);
        atmos.now.sunDisc *= 1 - k;
        atmos.now.skyMix *= 1 - k;
        atmos.now.ground = THREE.MathUtils.lerp(atmos.now.ground, 0.55, k);
      }
      atmos.apply();
    }

    // fires start in the wreckage
    const fires = app.fires;
    if (!f.fires && s > 4) {
      f.fires = true;
      const spots = [];
      for (const set of this.e.houses) {
        if (set.roof || set.concrete) continue;
        for (const it of set.list) if (Math.hypot(it.x - viewer[0], it.z - viewer[2]) < 260 && Math.random() < 0.09) spots.push({ x: it.x, z: it.z, size: 1.4 + Math.random() * 1.4 });
      }
      fires.setSpots(spots);
      fires.visible = true;
    }
    if (f.fires && t < T.HILL) fires.level = Math.min(1, (s - 4) / 8);

    // under the dust, the city becomes the afternoon's ruins
    if (!f.switched && t >= T.SWITCH) {
      f.switched = true;
      app.showEra('after', { blast: true, keepLook: true });
    }

    // to the sky viewpoint: fade to dark, move, fade back in
    if (t >= T.FADE1 && t < T.HILL) {
      this.veil.material.color.set(0x000000);
      this.veil.material.opacity = (t - T.FADE1) / (T.HILL - T.FADE1);
    }
    if (!f.hill && t >= T.HILL) {
      f.hill = true;
      this.cloud.visible = true;
      fires.visible = false;
      app.moveViewer([HILL.x, HILL.y, HILL.z], [HYPO.x, 2300, HYPO.z]);
      atmos.mix(HILL_LOOK, HILL_LOOK, 0);
      atmos.apply();
      if (!this.silent) {
        app.audio.ambience('hill');
        app.audio.rumble(T.FADE2 - T.HILL);
      }
    }
    if (t >= T.HILL && t < T.FADE2) {
      this.veil.material.color.set(0x000000);
      this.veil.material.opacity = Math.max(0, 1 - (t - T.HILL) / 1.2);
      this.cloud.update(8 + (t - T.HILL) * 1.4);
    }
    if (t >= T.FADE2 && t < T.END) {
      this.veil.material.color.set(0x000000);
      this.veil.material.opacity = (t - T.FADE2) / (T.END - T.FADE2);
    }
    if (t >= T.END) {
      // back where you were, that afternoon
      f.back = true;
      this.stop(false);
      app.moveViewer(this.home, null);
      app.blastFinished();
    }
  }
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _q3 = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _a = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color();
const _char = new THREE.Color(0.09, 0.075, 0.065);

/** One lumpy low mound of rubble, about 1 m wide and 0.5 m high with a rough, faceted surface in the colours of ash, plaster and charred timber. */
function heapGeometry() {
  const g = new THREE.IcosahedronGeometry(0.5, 1).toNonIndexed();
  const pos = g.attributes.position, hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), n = hash(Math.round(x * 40), Math.round(y * 40), Math.round(z * 40));
    const k = 0.62 + 0.55 * n; // lumps and spikes
    pos.setXYZ(i, x * k, Math.max(0, y * k * (0.7 + 0.6 * hash(Math.round(x * 9), 3, Math.round(z * 9)))), z * k);
  }
  const col = new Float32Array(pos.count * 3), tones = [[0.1, 0.085, 0.075], [0.18, 0.15, 0.12], [0.42, 0.37, 0.3], [0.3, 0.2, 0.14], [0.55, 0.5, 0.43], [0.22, 0.2, 0.19]];
  for (let f = 0; f < pos.count; f += 3) {
    const t = tones[Math.floor(hash(pos.getX(f), pos.getZ(f), pos.getY(f)) * tones.length) % tones.length], v = 0.8 + 0.4 * hash(f, 1, 2);
    for (let k = 0; k < 3; k++) col.set([t[0] * v, t[1] * v, t[2] * v], (f + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
