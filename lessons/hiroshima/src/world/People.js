import * as THREE from 'three';
import { rng, AIOI_ST, EAST_STREETS, ISLAND_STREETS, BRIDGE } from './layout.js';
import { SkinnedFigure } from './SkinnedFigures.js';

// The townspeople: for each moment (the morning of 6 August 1945, 1958, today) a mixed crowd of men, women, old people and children, each a person with a skeleton
// made in Blender (models/*.glb, see tools/hiroshima/people), walking the pavements along recorded motion. Each kind is one set of instanced meshes (see
// SkinnedFigures.js), so a crowd costs a handful of draw calls. Nobody is shown after the blast.

// The people close enough to be drawn in full detail (tens of thousands of triangles each) share this many triangles a frame: the nearest get it,
// the rest are drawn with the lighter copy. Keeps a crowd round the viewer from swamping a headset.
const FULL_BUDGET = 110000;
const HEADSET_BUDGET = 40000;

const MODELS = new Map();
const model = (file) => { if (!MODELS.has(file)) MODELS.set(file, SkinnedFigure.load(new URL('../../models/' + file + '.glb', import.meta.url).toString())); return MODELS.get(file); };

// each moment has its own cast, with the heights people had then. [file, how many walk the streets, how tall (m)]
const FIGURES = {
  before: [['bm02_45', 30, 1.6], ['f03_45', 24, 1.48], ['mh_young', 8, 1.48], ['mh_oldw', 8, 1.4], ['mh_yak1', 3, 1.62], ['mh_yak2', 3, 1.62], ['mh_kidf45', 6, 1.3], ['mh_kidm45', 6, 1.32]],
  rebuilt: [['bm02', 22, 1.64], ['m10', 10, 1.64], ['f03_45', 18, 1.51], ['mh_young', 10, 1.51], ['mh_oldw', 6, 1.42], ['mh_yak1', 5, 1.66], ['mh_yak2', 5, 1.66], ['mh_kidf45', 6, 1.34], ['mh_kidm45', 6, 1.36]],
  today: [['bm02', 18, 1.72], ['m09', 12, 1.72], ['m10', 10, 1.7], ['f03', 22, 1.59], ['mh_young', 8, 1.58], ['mh_oldw', 4, 1.5], ['mh_yak1', 4, 1.7], ['mh_yak2', 4, 1.7], ['mh_kidf', 6, 1.4], ['mh_kidm', 6, 1.42]],
};

/** The routes people walk: pavements along Aioi-dori (and the bridge), the side streets, and the island's streets. Each is a straight line with a height. */
function routes(era) {
  const modern = era !== 'before', W = EAST_STREETS.width, A = AIOI_ST, list = [];
  const aioiGaps = EAST_STREETS.ns.map((sx) => [sx - W / 2, sx + W / 2]);
  for (const s of [-1, 1]) list.push({ x0: BRIDGE.x0 + 6, z0: A.z + s * 9.5, x1: 405, z1: A.z + s * 9.5, step: 0.14, gaps: aioiGaps, spread: 0.8, weight: 2.2 });
  const off = modern ? 3.5 : 2.9;
  for (const sx of EAST_STREETS.ns.slice(1)) for (const s of [-1, 1]) list.push({ x0: sx + s * off, z0: -62, x1: sx + s * off, z1: 318, step: modern ? 0.14 : 0, spread: modern ? 0.5 : 0.4, weight: 1, ns: true });
  for (const sz of EAST_STREETS.ew) {
    if (sz === A.z) continue;
    for (const s of [-1, 1]) list.push({ x0: 20, z0: sz + s * off, x1: 330, z1: sz + s * off, step: modern ? 0.14 : 0, spread: modern ? 0.5 : 0.4, weight: 1 });
  }
  for (const sx of ISLAND_STREETS.ns) for (const s of [-1, 1]) list.push({ x0: sx + s * 2.8, z0: 0, x1: sx + s * 2.8, z1: 290, step: 0, spread: 0.4, weight: 0.5, ns: true });
  return list;
}

/** A crowd for one moment: the different people, and the walking. */
export class Crowd {
  constructor(era) {
    this.era = era;
    this.group = new THREE.Group();
    this.group.name = 'townspeople';
    this.time = { value: 0 };
    const r = rng(900 + { before: 1, rebuilt: 2, today: 3 }[era]);
    this.rand = r;
    const R = routes(era);
    const totalWeight = R.reduce((a, q) => a + Math.hypot(q.x1 - q.x0, q.z1 - q.z0) * q.weight, 0);
    this.pickRoute = () => { let t = r() * totalWeight; for (const q of R) { t -= Math.hypot(q.x1 - q.x0, q.z1 - q.z0) * q.weight; if (t <= 0) return q; } return R[0]; };
    this.walkers = [];
    this.disposed = false;
    this.figureCrowds = [];
    for (const [file, n, height] of FIGURES[era]) model(file).then((figure) => { if (!this.disposed) this.addFigure(figure, { count: n, height }); });
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.frustum = new THREE.Frustum();
    this.pm = new THREE.Matrix4();
    this.eye = new THREE.Vector3();
    this.sphere = new THREE.Sphere();
    this.place(0, null);
  }

  /** The people made in Blender, walking along the routes (each kind joins once its model has loaded). */
  addFigure(figure, { count, height }) {
    const r = this.rand, scale = height / figure.height;
    const crowd = figure.crowd(count, this.time);
    this.figureCrowds.push(crowd);
    this.group.add(crowd.group);
    for (let i = 0; i < count; i++) {
      const route = this.pickRoute(), len = Math.hypot(route.x1 - route.x0, route.z1 - route.z0), dir = r() < 0.5 ? 1 : -1;
      const w = { crowd, route, len, u: r() * len, dir, lateral: (r() - 0.5) * 2 * route.spread, scale: scale * (0.97 + r() * 0.06), yaw: 0, ph: r(), tint: 0.95 + r() * 0.1 };
      w.speed = 1.0 + r() * 0.3;
      w.rate = w.speed / (figure.stride * w.scale); // (cycles per second: the stride is the ground one cycle covers, so the feet do not skate)
      w.yaw = Math.atan2((route.x1 - route.x0) * dir, (route.z1 - route.z0) * dir);
      this.walkers.push(w);
    }
  }

  /**
   * Puts everybody where they are now (and turns them smoothly at the end of their route). Only the people the camera can see (and within 180 m) are
   * handed to the graphics card, and the nearest get the full-detail model while the budget lasts.
   */
  place(dt, camera) {
    if (camera) {
      this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      this.eye.setFromMatrixPosition(camera.matrixWorld);
    }
    for (const c of this.figureCrowds) c.reset();
    const full = []; // the people close enough for full detail, settled after the loop (nearest first)
    for (const w of this.walkers) {
      const q = w.route;
      w.u += w.dir * w.speed * dt;
      if (w.u > w.len) { w.u = w.len; w.dir = -1; } else if (w.u < 0) { w.u = 0; w.dir = 1; }
      const dx = (q.x1 - q.x0) / w.len, dz = (q.z1 - q.z0) / w.len;
      const side = q.ns ? [1, 0] : [0, 1]; // across the pavement
      const x = q.x0 + dx * w.u + side[0] * w.lateral, z = q.z0 + dz * w.u + side[1] * w.lateral;
      let y = q.step;
      if (q.gaps && q.gaps.some(([a, b]) => x > a - 0.2 && x < b + 0.2)) y = 0.02; // (crossing a street)
      let turn = Math.atan2(dx * w.dir, dz * w.dir) - w.yaw;
      turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
      w.yaw += turn * (dt > 0 ? 1 - Math.exp(-7 * dt) : 1);
      this.q.setFromAxisAngle(this.up, w.yaw);
      this.p.set(x, y, z);
      this.s.setScalar(w.scale);
      let lod = 0, d2 = 0;
      if (camera) { // (a sphere round the body, a little generous, so nobody pops in at the edge of the view)
        this.sphere.center.set(x, y + 0.9, z);
        this.sphere.radius = 2.5;
        d2 = this.sphere.center.distanceToSquared(this.eye);
        if (d2 > 180 * 180 || !this.frustum.intersectsSphere(this.sphere)) continue;
        lod = w.crowd.level(d2);
      }
      this.m.compose(this.p, this.q, this.s);
      if (lod === 0) full.push({ crowd: w.crowd, m: this.m.clone(), ph: w.ph, rate: w.rate, tint: w.tint, d2 });
      else w.crowd.add(this.m, w.ph, w.rate, w.tint, lod);
    }
    full.sort((a, b) => a.d2 - b.d2);
    let budget = this.headset ? HEADSET_BUDGET : FULL_BUDGET;
    for (const f of full) {
      const ok = f.crowd.cost <= budget;
      if (ok) budget -= f.crowd.cost;
      f.crowd.add(f.m, f.ph, f.rate, f.tint, ok ? 0 : 1);
    }
    for (const c of this.figureCrowds) c.flush();
  }

  update(dt, t, show, camera) {
    this.group.visible = show;
    if (!show) return;
    this.time.value = t;
    this.place(dt, camera);
  }

  dispose() {
    this.disposed = true;
    for (const c of this.figureCrowds) c.dispose();
  }
}
