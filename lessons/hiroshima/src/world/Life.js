import * as THREE from 'three';

// Things in the air: birds circling over the park and the rivers (on the fair days), and in the afternoon of 6 August ash falling and
// embers drifting on the wind. Everything is drawn round the viewer (the ash and embers wrap round them) and costs a few hundred points
// and about forty small triangles.

const BIRD_CENTRES = [[0, -40], [-100, 230], [-150, -60], [100, 100], [200, -70], [-60, 120]];
const WIND = new THREE.Vector3(0.9, 0, 0.4).normalize();

/**
 * A bird, 1 m across the wings and about 0.6 m long, nose towards +z: a body, a head with a beak, a forked tail, and on each side a two-part
 * wing (arm and hand) with four finger feathers at the tip. `wing` is 0 on the body, 0.5 at the wrist and 1 at the tips, so the flap bends the
 * wing from the shoulder outwards. Brown on top with paler trailing edges; about 90 triangles.
 */
function birdGeometry() {
  const pos = [], wing = [], col = [];
  const tri = (a, b, c) => { for (const [p, w, k] of [a, b, c]) { pos.push(...p); wing.push(w); col.push(...k); } };
  const dark = [0.17, 0.12, 0.09], pale = [0.4, 0.3, 0.2], black = [0.07, 0.06, 0.05], belly = [0.3, 0.22, 0.15];
  // the body and head: two small squashed spheres
  const sphere = new THREE.SphereGeometry(0.5, 7, 5).toNonIndexed();
  const ball = (sx, sy, sz, ox, oy, oz, k) => {
    const g = sphere.clone().scale(sx, sy, sz).translate(ox, oy, oz).attributes.position;
    for (let i = 0; i < g.count; i += 3) tri(...[0, 1, 2].map((j) => [[g.getX(i + j), g.getY(i + j), g.getZ(i + j)], 0, k]));
  };
  ball(0.15, 0.12, 0.5, 0, 0, 0.02, belly);
  ball(0.1, 0.1, 0.11, 0, 0.02, 0.3, pale);
  const beak = [0.55, 0.42, 0.15];
  tri([[0, 0.025, 0.4], 0, beak], [[-0.018, 0.02, 0.345], 0, beak], [[0.018, 0.02, 0.345], 0, beak]);
  tri([[0, 0.025, 0.4], 0, beak], [[-0.018, 0.02, 0.345], 0, beak], [[0, 0.0, 0.345], 0, beak]);
  // the tail: a fan with a notch
  tri([[-0.05, 0, -0.2], 0, dark], [[0.05, 0, -0.2], 0, dark], [[-0.11, 0, -0.52], 0, pale]);
  tri([[0.05, 0, -0.2], 0, dark], [[0.11, 0, -0.52], 0, pale], [[0, 0, -0.4], 0, pale]);
  tri([[-0.05, 0, -0.2], 0, dark], [[-0.11, 0, -0.52], 0, pale], [[0, 0, -0.4], 0, pale]);
  tri([[-0.05, 0, -0.2], 0, dark], [[0, 0, -0.4], 0, pale], [[0.05, 0, -0.2], 0, dark]);
  for (const s of [-1, 1]) {
    const P = (x, y, z, w, k) => [[x * s, y, z], w * s, k];
    const A = P(0.05, 0.01, 0.14, 0, dark), B = P(0.05, 0.01, -0.15, 0, pale);
    const C = P(0.27, 0.025, 0.17, 0.5, dark), D = P(0.27, 0, -0.16, 0.5, pale);
    const E = P(0.5, 0, 0.07, 1, black), F = P(0.5, 0, -0.1, 1, pale);
    const T1 = P(0.62, 0, 0.11, 1.1, black), T2 = P(0.64, 0, 0.02, 1.1, black), T3 = P(0.61, 0, -0.07, 1.1, black), T4 = P(0.56, 0, -0.17, 1.1, black);
    for (const t of [[A, C, D], [A, D, B], [C, E, F], [C, F, D], [E, T1, T2], [E, T2, T3], [E, T3, F], [F, T3, T4]]) tri(...t);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('wing', new THREE.Float32BufferAttribute(wing, 1));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

function dot() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class Life {
  constructor(scene) {
    this.t = 0;
    this.birds = [];
    this.mesh = new THREE.InstancedMesh(birdGeometry(), this.birdMaterial(), 40);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.phase = new THREE.InstancedBufferAttribute(new Float32Array(40 * 2), 2); // (flap phase, flap speed)
    this.mesh.geometry.setAttribute('flap', this.phase);
    scene.add(this.mesh);
    this.era = null;

    const sprite = dot();
    const N = 700, M = 120, R = 28;
    this.box = R;
    this.ash = this.points(N, { size: 0.09, color: 0x201b17, opacity: 0.8, map: sprite, additive: false });
    this.embers = this.points(M, { size: 0.12, color: 0xff7a24, opacity: 0.9, map: sprite, additive: true });
    scene.add(this.ash.points, this.embers.points);
    this.level = 0;
  }

  birdMaterial() {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x6a6a6a, side: THREE.DoubleSide, fog: false });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.time = this.timeUniform = { value: 0 };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n attribute float wing; attribute vec2 flap; uniform float time;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += abs(wing) * sin(time * flap.y + flap.x) * 0.2;');
    };
    return m;
  }

  points(n, { size, color, opacity, map, additive }) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const seed = [];
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 2 * this.box, Math.random() * 20, (Math.random() - 0.5) * 2 * this.box], i * 3);
      seed.push({ fall: 0.3 + Math.random() * 0.9, swirl: Math.random() * 6, rate: 0.5 + Math.random() });
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ size, color, map, transparent: true, opacity, depthWrite: false, sizeAttenuation: true, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const points = new THREE.Points(g, m);
    points.frustumCulled = false;
    points.visible = false;
    return { points, pos, seed, n, opacity };
  }

  /** The moment changed: which birds fly (none in the afternoon, when the sky is smoke). */
  setEra(era) {
    this.era = era;
    const set = { before: [7, 14], rebuilt: [5, 20], today: [5, 12] }[era] ?? [0, 0];
    this.birds = [];
    const r = (a, b) => a + Math.random() * (b - a);
    for (let k = 0; k < set[0] + set[1]; k++) {
      const kite = k < set[0]; // black kites: big, high, slow circles; the rest small and quick, lower
      const c = BIRD_CENTRES[Math.floor(Math.random() * BIRD_CENTRES.length)];
      this.birds.push({ kite, cx: c[0] + r(-30, 30), cz: c[1] + r(-30, 30), R: kite ? r(50, 110) : r(20, 50), h: kite ? r(35, 75) : r(10, 28), speed: kite ? r(6, 9) : r(9, 13), a: r(0, 6.28), dir: Math.random() < 0.5 ? 1 : -1, bob: r(0, 6), scale: kite ? 2.4 : 0.7, flap: kite ? r(2, 3) : r(14, 18), ph: r(0, 6) });
    }
    this.mesh.count = this.birds.length;
    this.birds.forEach((b, i) => this.phase.setXY(i, b.ph, b.flap));
    this.phase.needsUpdate = true;
  }

  update(dt, viewer, era, show) {
    if (era !== this.era) this.setEra(era);
    this.t += dt;
    if (this.timeUniform) this.timeUniform.value = this.t;
    this.mesh.visible = show && this.birds.length > 0;
    if (this.mesh.visible) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
      this.birds.forEach((b, i) => {
        b.a += (b.speed / b.R) * b.dir * dt;
        const x = b.cx + Math.cos(b.a) * b.R, z = b.cz + Math.sin(b.a) * b.R;
        const heading = Math.atan2(-Math.sin(b.a) * b.dir, Math.cos(b.a) * b.dir); // the direction of travel on the circle
        e.set(0, Math.atan2(Math.cos(heading), Math.sin(heading)), -0.35 * b.dir, 'YXZ'); // (banked into the turn)
        q.setFromEuler(e);
        p.set(x, b.h + Math.sin(this.t * 0.4 + b.bob) * 3, z);
        m.compose(p, q, s.setScalar(b.scale));
        this.mesh.setMatrixAt(i, m);
      });
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    // ash and embers: only in the afternoon, wrapped in a box round the viewer
    const target = era === 'after' && show ? 1 : 0;
    this.level += (target - this.level) * Math.min(1, dt * 1.5);
    for (const set of [this.ash, this.embers]) {
      set.points.visible = this.level > 0.02;
      if (!set.points.visible) continue;
      set.points.material.opacity = set.opacity * this.level;
      const P = set.pos, B = this.box;
      for (let i = 0; i < set.n; i++) {
        const s = set.seed[i], k = i * 3;
        const embers = set === this.embers;
        P[k] += (WIND.x * (embers ? 1.6 : 0.5) + Math.sin(this.t * 0.7 + s.swirl) * 0.35) * dt;
        P[k + 2] += (WIND.z * (embers ? 1.6 : 0.5) + Math.cos(this.t * 0.6 + s.swirl) * 0.35) * dt;
        P[k + 1] += (embers ? 0.25 * s.rate - 0.1 : -s.fall) * dt;
        // wrap round the viewer
        const wrap = (d) => ((((d + B) % (2 * B)) + 2 * B) % (2 * B)) - B;
        P[k] = viewer.x + wrap(P[k] - viewer.x);
        P[k + 2] = viewer.z + wrap(P[k + 2] - viewer.z);
        const top = 22;
        P[k + 1] = ((P[k + 1] % top) + top) % top;
      }
      set.points.geometry.attributes.position.needsUpdate = true;
    }
  }
}
