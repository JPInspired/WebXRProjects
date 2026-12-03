import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detail, museumTextures, inscriptionTexture } from './textures.js';

// The solid parts of the Peace Memorial Park's landmarks: the museum's fins and floor slab, the Cenotaph's curved shell, the children's statues and
// paper cranes, the crane booths, the Flame of Peace and the Peace Bell. Sizes follow the layout in City.js; the shapes are approximate (no
// drawings were used).

const flat = (g) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const a of ['uv', 'uv1']) n.deleteAttribute(a);
  return n;
};
const merge = (list) => mergeGeometries(list.map(flat), false);

/** One quad grid over (u, v) in -1..1, pushed through `fn`, with its own normals and a uv scaled by (su, sv). */
function grid(fn, nu, nv, su = 1, sv = 1) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * 2 - 1, v = (j / nv) * 2 - 1;
      pos.push(...fn(u, v));
      uv.push((i / nu) * su, (j / nv) * sv);
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let cache = null;

/** The park's own materials, made once. */
export function parkMaterials() {
  if (cache) return cache;
  const mus = museumTextures();
  const relief = (s) => ({ normalScale: new THREE.Vector2(s, s) });
  cache = {
    museumWall: new THREE.MeshLambertMaterial({ map: mus.map, bumpMap: mus.bump, bumpScale: 1.6 }),
    concrete: new THREE.MeshLambertMaterial({ color: 0xd6d1c6, normalMap: detail('concrete_n', 3, 3), ...relief(0.8), side: THREE.DoubleSide }),
    chestFace: new THREE.MeshLambertMaterial({ map: inscriptionTexture() }),
    chestSide: new THREE.MeshLambertMaterial({ color: 0x8c877f }),
    crane: new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), // paper cranes (coloured one by one)
    craneGold: new THREE.MeshStandardMaterial({ color: 0xc9a54a, roughness: 0.3, metalness: 0.85, side: THREE.DoubleSide }),
    thread: new THREE.MeshBasicMaterial({ color: 0x8a8378 }),
    frame: new THREE.MeshLambertMaterial({ color: 0x55585c }),
    flameOuter: new THREE.MeshBasicMaterial({ color: 0xff8a1f, side: THREE.DoubleSide }),
    flameInner: new THREE.MeshBasicMaterial({ color: 0xffd95a, side: THREE.DoubleSide }),
  };
  return cache;
}

/** Scale one face of a box's uv (the faces come in the order +x, −x, +y, −y, +z, −z, four vertices each). */
function scaleFace(g, face, su, sv) {
  const uv = g.attributes.uv;
  for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
}

/**
 * The museum: the long block raised on pillars. `body` is the box (its walls with the window bands, one picture repeat to a bay), `fins` the
 * concrete fins and ledges standing proud of its long faces, `slab` the thick floor under it, `pillars` the legs.
 */
export function museumParts(L, D, Y0, H, bays) {
  const pitch = L / bays;
  const body = new THREE.BoxGeometry(L, H, D).translate(0, Y0 + H / 2, 0);
  scaleFace(body, 4, bays, H / 3.5);
  scaleFace(body, 5, bays, H / 3.5);
  scaleFace(body, 0, D / pitch, H / 3.5);
  scaleFace(body, 1, D / pitch, H / 3.5);
  const fins = [];
  for (let i = 0; i <= bays; i++) {
    const x = -L / 2 + i * pitch;
    for (const s of [-1, 1]) fins.push(new THREE.BoxGeometry(0.5, H, 0.8).translate(x, Y0 + H / 2, s * (D / 2 + 0.3)));
  }
  for (const s of [-1, 1]) {
    fins.push(new THREE.BoxGeometry(L + 0.5, 0.3, 1.1).translate(0, Y0 + H / 2, s * (D / 2 + 0.45)));
    fins.push(new THREE.BoxGeometry(L + 0.5, 0.3, 1.1).translate(0, Y0 + 0.15, s * (D / 2 + 0.45)));
    fins.push(new THREE.BoxGeometry(0.8, H, 0.5).translate(s * (L / 2 + 0.2), Y0 + H / 2, 0));
  }
  const slab = new THREE.BoxGeometry(L + 0.6, 0.9, D + 0.6).translate(0, Y0 - 0.45, 0);
  const pillars = [];
  for (let i = 0; i < 10; i++) {
    for (const dz of [-6, 6]) {
      const x = -L / 2 + 4 + i * ((L - 8) / 9);
      pillars.push(new THREE.BoxGeometry(1.2, Y0 - 0.9, 1.6).translate(x, (Y0 - 0.9) / 2, dz));
      pillars.push(new THREE.BoxGeometry(1.6, 0.4, 2.0).translate(x, Y0 - 1.1, dz)); // the capital where it meets the slab
    }
  }
  return { body, fins: merge(fins), slab, pillars: merge(pillars) };
}

/** The Cenotaph's saddle-shaped shell, its feet on the ground at x = ±half, its crown `h` above them (long axis along x, looking along z). */
export function cenotaphShell(half = 4.4, h = 4.6, thick = 0.6, deep = 1.9) {
  const centre = (u) => [u * half, h * (1 - u * u)];
  const normal = (u) => { // (of the parabola, pointing up and out)
    const nx = 2 * h * u, ny = half, l = Math.hypot(nx, ny);
    return [nx / l, ny / l];
  };
  const at = (u, v, s) => {
    const [cx, cy] = centre(u), [nx, ny] = normal(u);
    const saddle = 0.5 * v * v * (1 - u * u); // the edges lift towards the crown: the saddle
    return [cx + nx * s * thick / 2, cy + ny * s * thick / 2 + saddle, v * deep * (1 + 0.22 * u * u)]; // (and the feet are wider)
  };
  const parts = [
    grid((u, v) => at(u, v, 1), 28, 6, 3, 1),
    grid((u, v) => at(u, v, -1), 28, 6, 3, 1),
    grid((u, s) => at(u, -1, s), 28, 1, 3, 0.3),
    grid((u, s) => at(u, 1, s), 28, 1, 3, 0.3),
  ];
  return mergeGeometries(parts, false);
}

/** One paper crane, flying along +x, wings out along z, a span of about 1: a body, a neck and head, a tail and two raised wings. */
export function craneGeometry() {
  const p = [];
  const tri = (a, b, c) => p.push(...a, ...b, ...c);
  const F = [0.2, 0, 0], R = [-0.22, 0, 0], T = [0, 0.1, 0], K = [0, -0.08, 0], SL = [0, 0, 0.07], SR = [0, 0, -0.07];
  tri(F, T, SL); tri(T, R, SL); tri(R, K, SL); tri(K, F, SL);
  tri(F, SR, T); tri(T, SR, R); tri(R, SR, K); tri(K, SR, F);
  const N = [0.42, 0.3, 0], H = [0.5, 0.27, 0];
  tri([0.18, 0.04, 0.025], [0.18, 0.04, -0.025], N); tri(N, [0.18, 0.04, -0.025], H); tri(N, H, [0.18, 0.04, 0.025]); // neck and head
  const Tt = [-0.5, 0.16, 0];
  tri([-0.2, 0.02, 0.025], [-0.2, 0.02, -0.025], Tt); // tail
  for (const s of [-1, 1]) tri([0.12, 0.06, 0], [-0.14, 0.06, 0], [-0.02, 0.2, s * 0.56]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

/** A standing child of height `h`, feet at y = 0, arms up and out by `arm` radians from the vertical (about 0.2 holds something overhead). */
export function figureGeometry(h, arm) {
  const parts = [];
  for (const s of [-1, 1]) parts.push(new THREE.CylinderGeometry(0.032 * h, 0.036 * h, 0.32 * h, 6).translate(s * 0.045 * h, 0.16 * h, 0)); // legs
  parts.push(new THREE.CylinderGeometry(0.1 * h, 0.17 * h, 0.3 * h, 10, 1, true).translate(0, 0.43 * h, 0)); // the dress
  parts.push(new THREE.CylinderGeometry(0.07 * h, 0.1 * h, 0.22 * h, 8).translate(0, 0.7 * h, 0)); // the body
  parts.push(new THREE.SphereGeometry(0.085 * h, 10, 7).translate(0, 0.88 * h, 0)); // the head
  for (const s of [-1, 1]) { // the arms, each from a shoulder
    const a = new THREE.CylinderGeometry(0.02 * h, 0.024 * h, 0.34 * h, 6).translate(0, 0.17 * h, 0);
    a.rotateZ(-s * arm);
    a.translate(s * 0.08 * h, 0.78 * h, 0);
    parts.push(a);
  }
  return merge(parts);
}

/** The frame of a glass booth for paper cranes: a plinth and twelve edge bars, 2.4 m wide, 2.4 m high, 1.2 m deep. */
export function boothFrame() {
  const w = 2.4, h = 2.4, d = 1.2, t = 0.06, parts = [new THREE.BoxGeometry(w + 0.2, 0.3, d + 0.2).translate(0, 0.15, 0)];
  for (const y of [0.3, h]) for (const z of [-d / 2, d / 2]) parts.push(new THREE.BoxGeometry(w, t, t).translate(0, y, z));
  for (const y of [0.3, h]) for (const x of [-w / 2, w / 2]) parts.push(new THREE.BoxGeometry(t, t, d).translate(x, y, 0));
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) parts.push(new THREE.BoxGeometry(t, h - 0.3, t).translate(x, (h + 0.3) / 2, z));
  return merge(parts);
}

/** The Flame of Peace's stone: a stepped base, a pedestal, and the basin held in two open hands (the flame is separate). */
export function flameStone() {
  const parts = [
    new THREE.CylinderGeometry(2.6, 2.8, 0.25, 24).translate(0, 0.125, 0),
    new THREE.CylinderGeometry(2.0, 2.2, 0.25, 24).translate(0, 0.375, 0),
    new THREE.CylinderGeometry(0.7, 1.0, 1.0, 16).translate(0, 1.0, 0),
  ];
  // the basin: a bowl with a thick rim
  const bowl = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10, a = t * Math.PI * 0.5;
    bowl.push(new THREE.Vector2(0.05 + Math.sin(a) * 1.7, 1.45 + (1 - Math.cos(a)) * 0.9));
  }
  parts.push(new THREE.LatheGeometry(bowl, 24));
  parts.push(new THREE.TorusGeometry(1.75, 0.09, 6, 24).rotateX(Math.PI / 2).translate(0, 2.35, 0));
  // two open hands: curved arms rising from the pedestal on each side to cradle the bowl
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.4, 1.3, 0), new THREE.Vector3(s * 1.2, 1.55, 0), new THREE.Vector3(s * 1.7, 2.1, 0)]);
    parts.push(new THREE.TubeGeometry(c, 8, 0.22, 6));
  }
  return merge(parts);
}

/** The flame itself: a cluster of tall points (an outer and an inner set), rising from the middle of the basin. */
export function flameGeometry(inner) {
  const k = inner ? 0.6 : 1;
  const parts = [];
  for (const [x, z, h, tilt] of [[0, 0, 1.5, 0], [0.35, 0.1, 1.05, 0.25], [-0.3, -0.15, 1.2, -0.2], [0.05, -0.35, 0.9, -0.3], [-0.15, 0.3, 0.8, 0.35]]) {
    const c = new THREE.ConeGeometry(0.34 * k, h * k, 8, 1, true).translate(0, (h * k) / 2, 0);
    c.rotateZ(tilt);
    c.translate(x * k, 1.95, z * k);
    parts.push(c);
  }
  return merge(parts);
}

/** The Peace Bell, hanging from its crown (y = 0) down 1.7 m: bronze, flared at the lip, with rings round it. */
export function bellGeometry() {
  const prof = [[0.0, 0.0], [0.2, 0.0], [0.3, -0.1], [0.46, -0.4], [0.58, -0.8], [0.68, -1.2], [0.8, -1.55], [0.88, -1.7], [0.8, -1.7], [0.7, -1.4], [0.5, -0.5], [0.0, -0.2]].map(([r, y]) => new THREE.Vector2(r, y));
  const parts = [new THREE.LatheGeometry(prof, 24)];
  for (const [y, r] of [[-0.35, 0.47], [-0.7, 0.58], [-1.62, 0.87]]) parts.push(new THREE.TorusGeometry(r, 0.035, 6, 24).rotateX(Math.PI / 2).translate(0, y, 0));
  parts.push(new THREE.TorusGeometry(0.17, 0.04, 6, 12).translate(0, 0.17, 0)); // the loop at the crown
  return merge(parts);
}
