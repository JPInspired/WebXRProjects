import * as THREE from 'three';
import { rng, addBlend, softPoints, pointAttributes, POINT_SCALE } from '../../../../shared/fx/Blend.js';
import { load, loadRing, moonMap } from './Textures.js';

// Every station of the Solar System as a 3D object. Each is built at "unit" size (the world's radius is 1; belts and clouds are about
// 1 across) and the World places it, scales it and moves it. The moons and dwarf planets of a station are its "satellites": they only
// show while the station is the one being looked at closely.
//
// Not to scale on purpose, and said so in the lesson: moons orbit much closer than they really do, and belts have far more empty space.

/** Where the Sun's light comes from, in the lab's own space (shared by every atmosphere): set by the World each frame. */
export const LIGHT = { value: new THREE.Vector3(-0.8, 0.25, 0.55).normalize() };

// how each planet looks and turns: [axis tilt in degrees, turn in hours (negative = backwards), 2K map?, atmosphere colour, strength, rim power]
const LOOK = {
  mercury: { tilt: 0.03, hours: 1407.6, map: 'mercury' },
  venus: { tilt: 177.4, hours: 5832.5, map: 'venus-clouds', atmosphere: [0xffd99a, 0.55, 2.6] },
  earth: { tilt: 23.4, hours: 23.93, map: 'earth', atmosphere: [0x5aa2ff, 0.95, 3.2] },
  mars: { tilt: 25.2, hours: 24.62, map: 'mars', atmosphere: [0xe8a67a, 0.28, 3.6] },
  jupiter: { tilt: 3.1, hours: 9.93, map: 'jupiter', atmosphere: [0xe8d2b0, 0.22, 3.2] },
  saturn: { tilt: 26.7, hours: 10.66, map: 'saturn', atmosphere: [0xf2e2b4, 0.22, 3.2] },
  uranus: { tilt: 97.8, hours: 17.24, map: 'uranus', atmosphere: [0x9fe6ee, 0.5, 2.8], retro: true },
  neptune: { tilt: 28.3, hours: 16.1, map: 'neptune', atmosphere: [0x4d79ff, 0.6, 2.8] },
};
const HIGH = new Set(['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'sun']); // these have a 2K map for the close-up

/** Radians a second: one Earth day takes 60 seconds, but nothing turns slower than a gentle drift (so it is seen to turn). */
const spinRate = (hours, retro) => {
  const r = Math.max(0.03, ((24 / hours) * Math.PI * 2) / 60);
  return retro ? -r : r;
};

// ───────────── small helpers ─────────────

let glowTexture = null;
function glow() {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.14)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  glowTexture = new THREE.CanvasTexture(c);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

/** A soft glowing sprite that adds light without touching alpha (so it shines over the real room too). */
export function glowSprite(color, scale, opacity = 1) {
  const s = new THREE.Sprite(addBlend(new THREE.SpriteMaterial({ map: glow(), color, transparent: true, depthWrite: false, opacity, fog: false })));
  s.scale.setScalar(scale);
  return s;
}

/** A lumpy rock: a sphere pushed in and out by a few waves (the same lumps for the same seed). */
function potato(seed, detail = 3, stretch = [1, 0.8, 0.88]) {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const r = 1 + 0.18 * Math.sin(3.1 * v.x + seed) * Math.cos(2.3 * v.y + seed * 2) + 0.12 * Math.sin(5.7 * v.z + seed * 3) * Math.cos(4.1 * v.x) + 0.07 * Math.sin(9.3 * v.y + seed) * Math.sin(7.7 * v.z);
    p.setXYZ(i, v.x * r * stretch[0], v.y * r * stretch[1], v.z * r * stretch[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

/** The thin glow round a planet's edge (atmosphere): brighter on the side facing the Sun. */
function atmosphere([color, strength, power], scale = 1.07) {
  const mat = addBlend(new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uLight: LIGHT, uPower: { value: power }, uStrength: { value: strength } },
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uColor; uniform vec3 uLight; uniform float uPower; uniform float uStrength; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 n = normalize(vN);
        float rim = pow(1.0 - clamp(dot(n, normalize(cameraPosition - vW)), 0.0, 1.0), uPower);
        float lit = 0.2 + 0.8 * smoothstep(-0.35, 0.55, dot(n, normalize(uLight)));
        gl_FragColor = vec4(uColor, clamp(rim * lit * uStrength, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  }));
  const m = new THREE.Mesh(new THREE.SphereGeometry(scale, 48, 24), mat);
  m.renderOrder = 2;
  return m;
}

const matte = (extra = {}) => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...extra });

/** Saturn's ring: a flat ring whose texture runs along the radius (a plain RingGeometry maps the picture across it, not round it). */
function ringGeometry(inner, outer, segments = 128) {
  const geo = new THREE.RingGeometry(inner, outer, segments, 1);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - inner) / (outer - inner), 0.5);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

// ───────────── the station ─────────────

export class Station {
  constructor(data) {
    this.data = data;
    this.id = data.id;
    this.group = new THREE.Group(); // the World places and scales this
    this.group.userData.station = this;
    this.tilt = new THREE.Group();
    this.spin = new THREE.Group();
    this.tilt.add(this.spin);
    this.group.add(this.tilt);
    this.sats = new THREE.Group(); // moons and dwarf planets: shown only up close
    this.group.add(this.sats);
    this.satellites = []; // moons, shown only up close
    this.dwarfSats = []; // dwarf planets: part of a belt, shown in the row too
    this.rate = 0;
    this.maps = []; // { material, key, slot } the maps this station wears; the close-up swaps them for the 2048 ones
    this.detail = false;
    this.moonLines = new THREE.LineBasicMaterial({ color: 0x9fb2ff, transparent: true, opacity: 0.3, depthWrite: false });
    this.tickers = [];
    this.instanced = []; // the rings of rocks (fewer of them when the headset struggles)
    this.pointScales = []; // each cloud of particles has its own size scale (see scaled)

    // an invisible ball to point at (a tap, or the start of a swipe)
    this.pick = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
    this.pick.userData.station = this;
    this.group.add(this.pick);

    const kind = data.kind;
    if (kind === 'star') this.buildSun();
    else if (kind === 'planet') this.buildPlanet();
    else if (kind === 'belt') this.buildBelt();
    else if (kind === 'kuiper') this.buildKuiper();
    else if (kind === 'comet') this.buildComet();
    else this.buildOort();
    for (const m of data.moons ?? []) this.addMoon(m);
    this.sats.visible = false;
  }

  /** Load the 1024 maps (every world), as the build asked for them. */
  async init() {
    await Promise.all(this.maps.map(async (m) => {
      m.low = await load(m.key, 1, { data: m.slot === 'alphaMap' });
      m.material[m.slot] = m.low;
      if (m.slot === 'emissiveMap') m.material.emissive.set(0xffd9a0); // (the city lights: switched on once their picture is here)
      m.material.needsUpdate = true;
    }));
    await Promise.all([...this.satellites, ...this.dwarfSats].filter((s) => s.realMap).map(async (s) => {
      s.mesh.material.map = await load(s.realMap, 1);
      s.mesh.material.needsUpdate = true;
    }));
  }

  track(material, key, slot = 'map') {
    this.maps.push({ material, key, slot });
  }

  /** The close-up asks for the 2048 maps, and lets them go again (back to the 1024 ones it still holds) when it is not on show. */
  async setDetail(hi) {
    if (hi === this.detail || !HIGH.has(this.id)) return;
    this.detail = hi;
    const list = this.maps.filter((m) => m.hi !== false && m.low);
    if (!hi) {
      for (const m of list) {
        m.material[m.slot] = m.low;
        m.material.needsUpdate = true;
        m.high?.dispose();
        m.high = null;
      }
      return;
    }
    await Promise.all(list.map(async (m) => {
      const t = await load(m.key, 2, { data: m.slot === 'alphaMap' });
      if (!this.detail) { t.dispose(); return; } // (it was let go of while this was loading)
      m.high = t;
      m.material[m.slot] = t;
      m.material.needsUpdate = true;
    }));
  }

  /** Particle sizes are in metres, so a cloud of them follows its station as it grows and shrinks: it gets its own scale, set every frame. */
  scaled(points) {
    const u = { value: POINT_SCALE.value };
    points.material.uniforms.uScale = u;
    this.pointScales.push(u);
    return points;
  }

  /** The headset is struggling: show half the rocks. */
  setLite(on) {
    for (const m of this.instanced) m.count = on ? Math.floor(m.instanceMatrix.count / 2) : m.instanceMatrix.count;
  }

  /** 0 = in the row, 1 = the one being looked at: its moons and orbits grow in. */
  setFocus(f) {
    const k = f * f * (3 - 2 * f);
    this.sats.visible = k > 0.01;
    this.sats.scale.setScalar(Math.max(0.001, k));
    this.moonLines.opacity = 0.3 * k;
  }

  // ───────────── the Sun ─────────────

  buildSun() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.track(mat, 'sun');
    this.spin.add(new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), mat));
    // a second, slower, see-through copy turning the other way, so the surface seems to boil
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1.008, 48, 30), addBlend(new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.32, depthWrite: false })));
    this.track(shell.material, 'sun');
    this.spin.add(shell);
    const halos = [glowSprite(0xffa23a, 5.2, 0.85), glowSprite(0xffe2a0, 2.9, 0.9)];
    this.group.add(...halos);
    this.rate = 0.05;
    this.tickers.push((t) => {
      shell.rotation.y = -t * 0.035;
      // the haze round the Sun fades when it is drawn huge (Real Sizes), so it does not flood the whole view
      const k = Math.min(1, 0.6 / this.group.scale.x);
      halos[0].material.opacity = 0.85 * k;
      halos[1].material.opacity = 0.9 * k;
    });
  }

  // ───────────── a planet ─────────────

  buildPlanet() {
    const look = LOOK[this.id];
    const mat = matte();
    this.track(mat, look.map);
    this.spin.add(new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), mat));
    this.tilt.rotation.set(0.38, 0, THREE.MathUtils.degToRad(look.tilt)); // (seen a little from above, so Saturn's rings open out)
    this.rate = spinRate(look.hours, look.retro);
    if (look.atmosphere) this.group.add(this.atmo = atmosphere(look.atmosphere));
    if (this.id === 'earth') this.buildEarth(mat);
    if (this.id === 'venus') this.buildVenus(mat);
    if (this.id === 'saturn') this.buildRings();
    if (this.id === 'uranus') this.buildFaintRings();
  }

  /** Earth: city lights on the night side, and a layer of clouds that drifts a little faster than the ground. */
  buildEarth(mat) {
    this.track(mat, 'earth-night', 'emissiveMap');
    this.maps[this.maps.length - 1].hi = false; // (the lights stay at 1024)
    mat.onBeforeCompile = (sh) => {
      // lights only where it is night: fade them out where the Sun shines
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n totalEmissiveRadiance *= 1.0 - smoothstep(-0.12, 0.22, dot(normal, directionalLights[0].direction));');
    };
    const clouds = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, transparent: true, depthWrite: false });
    this.track(clouds, 'earth-clouds', 'alphaMap');
    const layer = new THREE.Mesh(new THREE.SphereGeometry(1.012, 64, 40), clouds);
    layer.renderOrder = 1;
    this.spin.add(layer);
    this.tickers.push((t) => { layer.rotation.y = t * 0.004; });
  }

  /** Venus: a layer of thick cloud over the radar-mapped ground. `peel(true)` fades the cloud away. */
  buildVenus(cloudMat) {
    cloudMat.transparent = true;
    cloudMat.depthWrite = true;
    const ground = matte();
    this.track(ground, 'venus');
    this.spin.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 64, 40), ground));
    this.peeled = 0;
    this.tickers.push((t, dt) => {
      const goal = this.wantPeel ? 1 : 0;
      this.peeled += (goal - this.peeled) * Math.min(1, dt * 3);
      cloudMat.opacity = 1 - this.peeled;
      cloudMat.depthWrite = this.peeled < 0.05;
      if (this.atmo) this.atmo.visible = this.peeled < 0.5;
    });
  }

  peel(on) {
    this.wantPeel = on;
  }

  buildRings() {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide, transparent: true, depthWrite: false });
    const ring = new THREE.Mesh(ringGeometry(1.24, 2.27), mat);
    ring.renderOrder = 1;
    this.tilt.add(ring); // the rings sit in the planet's equator: they tilt with it, and do not turn with the clouds
    loadRing().then((t) => { mat.map = t; mat.needsUpdate = true; });
  }

  /** Uranus has thin dark rings that go round it the long way (its poles face the Sun, so they stand almost upright). */
  buildFaintRings() {
    const ring = new THREE.Mesh(ringGeometry(1.64, 2.0), new THREE.MeshBasicMaterial({ color: 0x9fb8c0, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    this.tilt.add(ring);
  }

  // ───────────── moons and dwarf planets ─────────────

  /** A satellite orbiting the station: its own little pivot, a faint orbit line, and a name. */
  addMoon(m, { around = this.sats, list = this.satellites, speed = 1, tilt = 0.08, orbit = true } = {}) {
    const pivot = new THREE.Group();
    pivot.rotation.x = tilt;
    const seed = m.id.length * 17 + m.id.charCodeAt(0);
    const geo = m.potato ? potato(seed, 3) : new THREE.SphereGeometry(1, 32, 20);
    const real = m.tex === 'moon' || ['ceres', 'eris', 'haumea', 'makemake'].includes(m.tex);
    const mat = matte(real ? {} : { map: moonMap(m.tex) });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.setScalar(m.s);
    mesh.position.x = m.a;
    mesh.userData.satellite = m.id;
    pivot.add(mesh);
    if (orbit) {
      const pts = Array.from({ length: 97 }, (_, i) => new THREE.Vector3(Math.cos((i / 96) * Math.PI * 2) * m.a, 0, Math.sin((i / 96) * Math.PI * 2) * m.a));
      pivot.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.moonLines));
    }
    around.add(pivot);
    // the further out, the slower (the same on every headset)
    const sat = { ...m, mesh, pivot, rate: (0.55 / Math.pow(m.a, 1.5)) * speed, realMap: real ? m.tex : null, phase: (seed % 7) * 0.9 };
    pivot.rotation.y = sat.phase;
    list.push(sat);
    return sat;
  }

  /** The chosen moon is circled by a pulsing ring (null: none). */
  select(id) {
    this.selected = id;
    if (!this.marker) {
      this.marker = new THREE.Sprite(addBlend(new THREE.SpriteMaterial({ map: ringTexture(), color: 0x9fb2ff, transparent: true, depthWrite: false })));
      this.sats.add(this.marker);
    }
    this.marker.visible = !!id;
  }

  // ───────────── belts ─────────────

  /** Three rings of rocks (the inner one turns fastest), a haze of dust, and ring of rocks seen at a slant. */
  rocks(count, inner, outer, { color = 0x9a8f80, tint = 0.18, size = [0.008, 0.03], thickness = 0.07, seed = 5, ice = false } = {}) {
    const root = new THREE.Group();
    const geo = potato(seed, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: ice ? 0.55 : 0.95, metalness: 0, flatShading: true });
    const random = rng(seed * 101);
    const bands = [inner, inner + (outer - inner) / 3, inner + (2 * (outer - inner)) / 3, outer];
    const meshes = [];
    for (let b = 0; b < 3; b++) {
      const n = Math.round(count / 3);
      const im = new THREE.InstancedMesh(geo, mat, n);
      im.frustumCulled = false;
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const a = random() * Math.PI * 2;
        const r = bands[b] + random() * (bands[b + 1] - bands[b]);
        const s = size[0] + (size[1] - size[0]) * random() * random() * random();
        m.compose(new THREE.Vector3(Math.cos(a) * r, (random() - 0.5) * thickness * (0.4 + r), Math.sin(a) * r), q.setFromEuler(e.set(random() * 6, random() * 6, random() * 6)), new THREE.Vector3(s, s * (0.7 + random() * 0.4), s * (0.8 + random() * 0.3)));
        im.setMatrixAt(i, m);
        const base = new THREE.Color(color);
        im.setColorAt(i, c.copy(base).offsetHSL(0, (random() - 0.5) * tint, (random() - 0.5) * tint));
      }
      root.add(im);
      meshes.push(im);
    }
    this.instanced.push(...meshes);
    this.tickers.push((t) => { meshes.forEach((m, i) => { m.rotation.y = t * (0.05 - i * 0.012); }); });
    // the dust between the rocks
    const nDust = 1400;
    const pos = new Float32Array(nDust * 3);
    for (let i = 0; i < nDust; i++) {
      const a = random() * Math.PI * 2;
      const r = inner + random() * (outer - inner);
      pos.set([Math.cos(a) * r, (random() - 0.5) * thickness * 1.2, Math.sin(a) * r], i * 3);
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pointAttributes(dg, nDust, 0.004, 0.016);
    const dust = this.scaled(new THREE.Points(dg, softPoints({ color: ice ? 0xcfe3ff : 0xcdbfa8, opacity: 0.55, twinkle: 0.25 })));
    dust.frustumCulled = false;
    root.add(dust);
    this.tickers.push((t) => { dust.material.uniforms.uTime.value = t; dust.rotation.y = t * 0.03; });
    return { root, meshes };
  }

  buildBelt() {
    const { root, meshes } = this.rocks(750, 0.55, 1.0, { color: 0x9b8f80, size: [0.008, 0.03], seed: 5 });
    root.rotation.x = 0.42;
    this.tilt.add(root);
    // Ceres, the belt's biggest member, rides in the middle ring (and is in the row too, not only up close)
    const ceres = this.addMoon({ ...this.data.dwarfs[0], a: 0.78, s: 0.085 }, { around: meshes[1], list: this.dwarfSats, tilt: 0, orbit: false, speed: 0 });
    ceres.pivot.rotation.set(0, 0, 0);
  }

  buildKuiper() {
    const { root, meshes } = this.rocks(750, 0.5, 1.05, { color: 0xb7c7d8, tint: 0.12, size: [0.007, 0.028], thickness: 0.1, seed: 9, ice: true });
    root.rotation.x = 0.42;
    this.tilt.add(root);
    const sizes = { pluto: 0.075, eris: 0.072, haumea: 0.052, makemake: 0.048 };
    const orbits = { pluto: 0.62, eris: 0.97, haumea: 0.74, makemake: 0.85 };
    this.data.dwarfs.forEach((d, i) => {
      const sat = this.addMoon({ ...d, a: orbits[d.id], s: sizes[d.id] }, { around: meshes[i % 3], list: this.dwarfSats, tilt: 0, orbit: false, speed: 0 });
      sat.pivot.rotation.set(0, (i * Math.PI) / 2 + 0.5, 0);
      if (d.id === 'haumea') sat.mesh.scale.set(sizes.haumea * 1.45, sizes.haumea * 0.78, sizes.haumea * 0.95); // egg-shaped: it spins in four hours
      if (d.moon) {
        // Pluto's big moon Charon circles it
        const orbit = new THREE.Group();
        sat.mesh.add(orbit);
        const charon = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), matte({ map: moonMap('charon') }));
        charon.scale.setScalar(d.moon.s);
        charon.position.x = d.moon.a;
        charon.userData.satellite = 'charon';
        orbit.add(charon);
        this.tickers.push((t) => { orbit.rotation.y = t * 0.7; });
      }
    });
  }

  // ───────────── the comet ─────────────

  buildComet() {
    const nucleus = new THREE.Mesh(potato(3, 3, [1.4, 0.75, 0.8]), matte({ color: 0x4a413a, roughness: 1 }));
    nucleus.scale.setScalar(0.06);
    this.spin.add(nucleus);
    this.rate = 0.12;
    this.group.add(glowSprite(0xaadfff, 0.7, 0.7), glowSprite(0xffffff, 0.22, 0.9));
    // two tails of particles, always streaming away from the Sun (to the right: the Sun is on the left): dust (curved, yellow-white) and gas (straight, blue)
    const make = (n, color, size) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      pointAttributes(geo, n, size[0], size[1]);
      const pts = this.scaled(new THREE.Points(geo, softPoints({ color, opacity: 0.8, glow: true, twinkle: 0.35 })));
      pts.frustumCulled = false;
      this.group.add(pts);
      return { pts, n, seed: Float32Array.from({ length: n }, (_, i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1) };
    };
    const dust = make(520, 0xfff0cf, [0.008, 0.03]);
    const gas = make(420, 0x7fc4ff, [0.006, 0.022]);
    this.tickers.push((t) => {
      const fill = (tail, curve, spread, length) => {
        const a = tail.pts.geometry.attributes.position.array;
        for (let i = 0; i < tail.n; i++) {
          const k = (tail.seed[i] + t * 0.11) % 1; // how far along the tail this particle has drifted (0 near the nucleus, 1 at the end)
          const d = k * length;
          const w = (0.02 + k * spread) * (Math.sin(i * 1.7) + Math.cos(i * 2.3)) * 0.5;
          a[i * 3] = 0.05 + d;
          a[i * 3 + 1] = -curve * k * k * length + w * Math.sin(i * 3.1);
          a[i * 3 + 2] = w * Math.cos(i * 4.3);
        }
        tail.pts.geometry.attributes.position.needsUpdate = true;
      };
      fill(dust, 0.45, 0.2, 1.9);
      fill(gas, 0.0, 0.06, 2.4);
    });
    // where the Sun is: a small glow far on the left
    const sun = glowSprite(0xffd27a, 0.5, 0.9);
    sun.position.set(-2.7, 0.1, 0);
    this.group.add(sun);
  }

  // ───────────── the Oort Cloud ─────────────

  buildOort() {
    const n = 3600;
    const random = rng(77);
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = random() * 2 - 1;
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      const d = 0.88 + random() * 0.16;
      pos.set([Math.cos(a) * r * d, y * d, Math.sin(a) * r * d], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pointAttributes(geo, n, 0.012, 0.05);
    this.cloud = this.scaled(new THREE.Points(geo, softPoints({ color: 0xcfe0ff, opacity: 0.85, glow: true, twinkle: 0.5 })));
    this.cloud.frustumCulled = false;
    this.spin.add(this.cloud);
    // the Sun in the middle, and a tiny ring: every planet's orbit fits inside it
    this.group.add(glowSprite(0xffcf6a, 0.26, 0.95));
    const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 65 }, (_, i) => new THREE.Vector3(Math.cos((i / 64) * Math.PI * 2) * 0.03, 0, Math.sin((i / 64) * Math.PI * 2) * 0.03))), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
    this.group.add(ring);
    this.rate = 0.02;
    this.tickers.push((t) => { this.cloud.material.uniforms.uTime.value = t; });
  }

  // ───────────── every frame ─────────────

  tick(t, dt) {
    this.spin.rotation.y += this.rate * dt;
    for (const s of this.satellites) {
      s.pivot.rotation.y += s.rate * dt;
      s.mesh.rotation.y += dt * 0.4;
    }
    for (const s of this.dwarfSats) s.mesh.rotation.y += dt * 0.3;
    if (this.marker && this.selected) {
      const s = [...this.satellites, ...this.dwarfSats].find((x) => x.id === this.selected);
      if (s) {
        s.mesh.getWorldPosition(this.marker.position);
        this.sats.worldToLocal(this.marker.position);
        this.marker.scale.setScalar(Math.max(0.12, s.mesh.scale.x * 3.2) * (1 + 0.12 * Math.sin(t * 5)));
      }
    }
    for (const u of this.pointScales) u.value = POINT_SCALE.value * this.group.scale.x;
    for (const f of this.tickers) f(t, dt);
  }
}

let ringTex = null;
function ringTexture() {
  if (ringTex) return ringTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = '#ffffff';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(64, 64, 52, 0, Math.PI * 2);
  g.stroke();
  ringTex = new THREE.CanvasTexture(c);
  ringTex.colorSpace = THREE.SRGBColorSpace;
  return ringTex;
}
