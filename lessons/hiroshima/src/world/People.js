import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, AIOI_ST, TRAM_STOPS, EAST_STREETS, ISLAND_STREETS, BRIDGE } from './layout.js';
import { FaceSheet, headUV, eyeUV, whiteUV } from './faces.js';
import { headGeometry, skullPoint } from './head.js';
import { SkinnedFigure } from './SkinnedFigures.js';

// The townspeople: a few dozen different Japanese men, women, children and old people for each moment (the morning of 6 August 1945, 1958, today),
// each one built in code: a smooth head with a painted face (eyes, brows, lips, cheeks, the lines of age; see faces.js), a nose and ears, hair with a
// hairline, strands and a parting (or a hat or head cloth), a shaped torso in the clothes of the time, jointed legs and arms (knees and elbows bend as
// they walk), hands, shaped shoes, and what they carry. Wartime dress in 1945 (national uniform and cap, monpe trousers, head cloths, kimono for the
// older women, gaiters), the first years of recovery in 1958 (white shirts, suits and hats, dresses, school uniforms), today's suits, sailor uniforms and
// yellow school caps. Each person is a separate shape stamped out a few times with another build and tint; the walking is done in the vertex shader
// (limbs turn about their hip, shoulder, knee and elbow), so a hundred and thirty people cost one small draw each and no animation system. Nobody is
// shown after the blast. The shapes are approximate (no drawings were used).

const pick = (r, list) => list[Math.floor(r() * list.length)];
const SKIN = [0xf1d0ae, 0xe9c19b, 0xdfb48c, 0xf4d9bd, 0xe5bb92, 0xd9a97f];
const HAIR_BLACK = [0x15120f, 0x1c1713, 0x241a14, 0x2d2118];
const HAIR_GREY = [0x8c8a86, 0xa6a39d, 0x6b6965];
const WHITE = 0xf2efe6;
const WHITE_UV = whiteUV();
const IRIS = [0x3a2416, 0x2a1a10, 0x45301e, 0x4a3a2c]; // the eye colours there are
const NEAR_FACE = 24, EYE_CELL = 48; // where in the picture sheet the close-up faces and the eyeballs begin
// The people close enough to be drawn in full detail (tens of thousands of triangles each) share this many triangles a frame: the nearest get it,
// the rest are drawn with the lighter copy. Keeps a crowd round the viewer from swamping a headset.
const FULL_BUDGET = 110000;
const NEAR = 12; // within this many metres a person is drawn with the sculpted head

// The grown-ups are people with a skeleton made in Blender (models/*.glb, see tools/hiroshima/people): each moment has its own cast, with the heights people
// had then. [file, how many walk the streets, how tall (m)]
const MODELS = new Map();
const model = (file) => { if (!MODELS.has(file)) MODELS.set(file, SkinnedFigure.load(new URL('../../models/' + file + '.glb', import.meta.url).toString())); return MODELS.get(file); };
const FIGURES = {
  before: [['bm02_45', 30, 1.6], ['f03_45', 24, 1.48], ['mh_young', 8, 1.48], ['mh_oldw', 8, 1.4], ['mh_yak1', 3, 1.62], ['mh_yak2', 3, 1.62]],
  rebuilt: [['bm02', 22, 1.64], ['m10', 10, 1.64], ['f03_45', 18, 1.51], ['mh_young', 10, 1.51], ['mh_oldw', 6, 1.42], ['mh_yak1', 5, 1.66], ['mh_yak2', 5, 1.66]],
  today: [['bm02', 18, 1.72], ['m09', 12, 1.72], ['m10', 10, 1.7], ['f03', 22, 1.59], ['mh_young', 8, 1.58], ['mh_oldw', 4, 1.5], ['mh_yak1', 4, 1.7], ['mh_yak2', 4, 1.7]],
};

// the dress of each moment, as lists of colours to choose from
const DRESS = {
  before: {
    manTop: [0x8a8466, 0x7b7658, 0x908a6c, 0xd8d2bd, 0xcfc9b4], manLeg: [0x7b7658, 0x8a8466, 0x3b372f, 0x2f2c27], capMan: [0x8a8466, 0x7b7658, 0x4a4637],
    womanTop: [0xe6e0cd, 0xc9d0c2, 0xd8c7b4, 0xb9bfd0, 0xe2cbc2], womanLeg: [0x2b3350, 0x3a3a46, 0x4a3f36, 0x2f3a33, 0x46364a], cloth: [0xe9e4d6, 0x2b3350, 0x6b5a45, 0xbfc7c4],
    kimono: [0x4a4a68, 0x6a4b4b, 0x5a6a4e, 0x7d6a46, 0x3e5a6a], obi: [0xb89a4a, 0x7a2f2f, 0xd8c7a0, 0x2f3f5a],
    boyTop: [0xe8e2d0, 0x9a9373, 0xcfc9b4], boyLeg: [0x3b372f, 0x7b7658, 0x4a4637], girlTop: [0xe8e2d0, 0xd8c7b4], girlLeg: [0x2b3350, 0x3a3a46],
  },
  rebuilt: {
    manTop: [0xf2efe6, 0xdcd8c8, 0x7a8aa0, 0x4a5568, 0x3a3835, 0xb8a88a], manLeg: [0x2b2b30, 0x3b3a3f, 0x5a554b, 0x1f2a3a, 0x4a4a52], capMan: [0x3b3a3f, 0x5a554b],
    womanTop: [0xf0e4e0, 0xe8c9c4, 0xc8d8c4, 0xe6d27a, 0xa9c0d6, 0xd89a8a], womanLeg: [0x2b3350, 0x6a3a40, 0x3b3a3f, 0x4a5a46, 0x8a6a4a], cloth: [0xe9e4d6, 0xd8a8a0],
    kimono: [0x5a4a78, 0x7a3a4a, 0x3e6a5a, 0x8a7a3a, 0x3e4f7a], obi: [0xd8b04a, 0x8a2a2a, 0xe6dcc0],
    boyTop: [0xf2efe6, 0x1f2a3a, 0x2b2b30], boyLeg: [0x1f2a3a, 0x2b2b30, 0x5a554b], girlTop: [0xf2efe6, 0x1f2a3a], girlLeg: [0x1f2a3a, 0x3b3a3f],
  },
  today: {
    manTop: [0x23262e, 0x2b3340, 0x3a3d46, 0xf4f4f0, 0x2e5d8a, 0xb23a3a, 0x4a6a4a, 0xd8c88a, 0x8a8f99], manLeg: [0x23262e, 0x2b3340, 0x3a3d46, 0x4a5d7a, 0x6b6f77, 0x1b1b1d],
    womanTop: [0xf4f4f0, 0xe8a9b8, 0x9ab8d8, 0xd86a5a, 0x3a3d46, 0xe6d27a, 0x7aa88a, 0xc8a9e0], womanLeg: [0x23262e, 0x4a5d7a, 0x3a3d46, 0xb9a98a, 0x6b4a5a, 0x1b1b1d],
    cloth: [0xf4f4f0], kimono: [0x6a4a8a, 0xb83a5a, 0x3a6a9a], obi: [0xe6c34a, 0xf0e8d0],
    boyTop: [0xf4f4f0, 0x2e5d8a, 0xd86a3a, 0x4a9a5a], boyLeg: [0x2b3340, 0x4a5d7a, 0x23262e], girlTop: [0xf4f4f0, 0xe8a9b8, 0x9ab8d8, 0xe6d27a], girlLeg: [0x2b3340, 0x4a5d7a, 0x7a5a7a],
  },
};

/**
 * A solid as a part, with the look of cloth or skin and not of plastic: each vertex is a little lighter or darker than its neighbours, and darker
 * towards the bottom of the part (where light does not reach). `joint` is the hip/shoulder it turns about (x, y, z, swing weight, 0 for none), `knee` the
 * knee/elbow that bends it further (positive weight for a knee, negative for an elbow), `torso` 1 for the upper body (which twists as they walk).
 * `uv` is where each vertex looks in the picture sheet (a head: its face; everything else: the white square), `tone` an extra lightness per vertex.
 */
function part(g, color, joint = [0, 0, 0, 0], knee = [0, 0, 0, 0], torso = 0, grain = 0.06, uv = null, tone = null) {
  const p = g.attributes.position, n = p.count, c = new THREE.Color(color), col = new Float32Array(n * 3), jt = new Float32Array(n * 4), kn = new Float32Array(n * 4), tw = new Float32Array(n), tx = new Float32Array(n * 2);
  g.computeBoundingBox();
  const y0 = g.boundingBox.min.y, span = Math.max(1e-4, g.boundingBox.max.y - y0);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = (0.84 + 0.16 * (y - y0) / span) * (1 + grain * Math.sin(x * 61 + y * 43 + z * 37) * Math.sin(y * 29 - z * 53)) * (tone ? tone[i] : 1);
    col.set([c.r * k, c.g * k, c.b * k], i * 3);
    jt.set(joint, i * 4);
    kn.set(knee, i * 4);
    tw[i] = torso;
    if (uv) tx.set([uv[i * 2], uv[i * 2 + 1]], i * 2); else tx.set(WHITE_UV, i * 2);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('joint', new THREE.BufferAttribute(jt, 4));
  g.setAttribute('knee', new THREE.BufferAttribute(kn, 4));
  g.setAttribute('torso', new THREE.BufferAttribute(tw, 1));
  g.setAttribute('uv', new THREE.BufferAttribute(tx, 2));
  return g;
}
const sph = (rx, ry, rz, x, y, z, w = 7, h = 5) => new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z);
const cyl = (rt, rb, len, x, yTop, z, sides = 7, open = false) => new THREE.CylinderGeometry(rt, rb, len, sides, 1, open).translate(x, yTop - len / 2, z);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const darken = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
const D2R = Math.PI / 180;
/**
 * A solid of revolution about the y axis, from a profile of [radius, y] points going up, with its depth squashed to `zs`. Centred on the axis.
 * `smooth` (a number of points) rounds the profile through its points, so a body flows from shoulder to waist and not in straight cones.
 */
function lathe(profile, sides = 8, zs = 1, smooth = 0) {
  let pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  if (smooth) pts = new THREE.SplineCurve(pts).getPoints(smooth);
  const g = new THREE.LatheGeometry(pts, sides);
  return zs === 1 ? g : g.scale(1, 1, zs);
}
/**
 * A smooth tube through rings, each [y, half-width (x), half-depth (z), centre x, centre z], going up. Round limbs and an egg-shaped torso come out of this
 * (a flatter wrist, a calf that bulges at the back, a chest deeper than the waist). `n` resamples the rings through a smooth curve to that many.
 */
function sweep(rings, sides = 8, n = 0) {
  let R = rings;
  if (n) {
    const A = new THREE.CatmullRomCurve3(rings.map(([y, rx, rz]) => new THREE.Vector3(y, rx, rz))), B = new THREE.CatmullRomCurve3(rings.map(([, , , cx, cz]) => new THREE.Vector3(cx, cz, 0)));
    R = Array.from({ length: n }, (_, k) => { const a = A.getPoint(k / (n - 1)), b = B.getPoint(k / (n - 1)); return [a.x, a.y, a.z, b.x, b.y]; });
  }
  const pos = [], idx = [];
  for (const [y, rx, rz, cx, cz] of R) for (let i = 0; i < sides; i++) { const t = (i / sides) * Math.PI * 2; pos.push(cx + rx * Math.sin(t), y, cz + rz * Math.cos(t)); }
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < sides; i++) {
    const a = j * sides + i, b = j * sides + ((i + 1) % sides), c = a + sides, d = b + sides;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Pushes a surface in and out along its normal in folds, so cloth hangs in creases and not in a smooth tube. Do it on a shape centred on its axis. */
function wrinkle(g, amp, f = 5, seed = 0) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const d = amp * (0.6 * Math.sin(a * f + y * 17 + seed) + 0.4 * Math.sin(a * (f + 2) - y * 31 + seed * 2));
    p.setXYZ(i, x + n.getX(i) * d, y, z + n.getZ(i) * d);
  }
  return g;
}
/** Swells a surface outwards around points (a bust, a pectoral, a seat): each bump is [x, y, z, radius, amount]. */
function swell(g, bumps) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    let d = 0;
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    for (const [bx, by, bz, rad, amt] of bumps) d += amt * Math.exp(-(((x - bx) ** 2 + (y - by) ** 2 + (z - bz) ** 2) / (rad * rad)));
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  return g;
}

/** The flow of hair strands over the head (a crest is a lock, a trough the gap between): by angle round the head and height, in radians. */
const strand = (phi, lat, seed) => 0.6 * Math.sin(phi * 13 + seed + 0.8 * Math.sin(lat * 3)) + 0.4 * Math.sin(phi * 29 + seed * 2 + lat * 2);
const onSkull = skullPoint;
/**
 * A head of hair as a shell over the skull from the crown down to a lower edge that depends on the angle round the head: `edge(phi)` gives the edge
 * as a height angle in degrees (high at the forehead, low at the nape), `top` the height where it starts (a bald crown), `thick(lat)` how far it
 * stands off the scalp (as a multiple of the skull), `amp` the depth of the strands. Centred on the head (move it afterwards).
 */
function hairShell(R, o) {
  const cols = o.cols ?? 18, rows = o.rows ?? 6, seed = o.seed ?? 0, pos = [], idx = [];
  const top = o.top ?? 90;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < cols; i++) {
      const phi = -Math.PI + (i / cols) * Math.PI * 2, deg = Math.abs(phi / D2R);
      const want = o.edge(phi / D2R), edge = Math.min(want, top - 1), lat = (top >= 89 && j === 0 ? 89 : top + ((edge - top) * j) / rows) * D2R;
      const hidden = top < 89 && want >= top - 1 ? 0.9 : 1; // (a bald forehead: the shell sinks into the skull)
      const q = onSkull(phi, lat), t = hidden * (o.thick(lat / D2R, deg) + o.amp * strand(phi, lat, seed) + 0.012 * (1 - j / rows));
      pos.push(q[0] * R * t, q[1] * R * t, q[2] * R * t);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * cols + i, b = j * cols + ((i + 1) % cols), c = (j + 1) * cols + i, d = (j + 1) * cols + ((i + 1) % cols);
    idx.push(a, c, b, b, c, d);
  }
  if (top >= 89) { // the crown, closed
    const pole = pos.length / 3;
    pos.push(0, R * 1.12 * (o.thick(90, 0) + 0.01), 0);
    for (let i = 0; i < cols; i++) idx.push(pole, i, (i + 1) % cols);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A fringe: a row of locks over the forehead, longer in the middle, each tapering to a tip. `lat` is where the tips end (degrees). */
function fringe(R, o) {
  const n = o.n ?? 12, seed = o.seed ?? 0, r = rng(seed + 77), pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n * 2 - 1, phi = f * o.spread * D2R, deg = Math.abs(f);
    const tip = (o.lat - 8 * deg ** 2 + (r() - 0.5) * 7) * D2R, root = (o.root - 12 * deg ** 2) * D2R;
    const rows = [[root, 1.065], [(root + tip) / 2, 1.1], [tip, 1.07]];
    for (const [lat, t] of rows) { const q = onSkull(phi + (r() - 0.5) * 0.02, lat); pos.push(q[0] * R * t, q[1] * R * t, q[2] * R * t); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = (i + 1) * 3 + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A curtain of long hair hanging down the back from the head, as a half-shell with ragged ends. */
function curtain(R, o) {
  const cols = 12, rows = 4, pos = [], idx = [], r = rng(o.seed ?? 3);
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const f = i / cols * 2 - 1, phi = Math.PI + f * o.spread * D2R;
    const y = -R * 0.2 - (o.len * j) / rows * (1 - 0.1 * Math.abs(f) ** 2) - (j === rows ? r() * o.len * 0.07 : 0);
    const k = 1.14 + 0.1 * (j / rows) * (1 - Math.abs(f)) + 0.03 * strand(phi, y, o.seed ?? 3);
    pos.push(Math.sin(phi) * R * k * 0.92, y, Math.cos(phi) * R * k * 1.0);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * One person. `kind`: 'man', 'woman', 'boy', 'girl', 'elderM', 'elderW'. Faces +z, feet at y = 0. `cell` is the square of the picture sheet that holds
 * their face. Returns {geometry, height, amp, pace, kind, face} (`face` says how to paint that square).
 * `amp` scales the swing (a kimono hardly lets the legs show), `pace` is the usual walking speed in m/s.
 */
function person(era, kind, seed, cell, near = false) {
  const r = rng(seed), D = DRESS[era], today = era === 'today', war = era === 'before';
  const child = kind === 'boy' || kind === 'girl', elder = kind === 'elderM' || kind === 'elderW', female = kind === 'woman' || kind === 'girl' || kind === 'elderW';
  // height by sex, age and the generation (Japanese were shorter in 1945)
  const grown = { before: 0, rebuilt: 0.03, today: 0.1 }[era];
  let h = child ? 1.15 + r() * 0.3 : female ? 1.46 + grown * 0.9 + r() * 0.07 : 1.57 + grown + r() * 0.08;
  if (elder) h -= 0.05 + r() * 0.03;
  const kidSize = child ? Math.min(1, (h - 1.1) / 0.45) : 1; // 0 for a small child, 1 for a teenager
  const stout = 0.9 + r() * 0.26 + (elder ? 0.05 : 0);
  const skin = pick(r, SKIN);
  const hairCol = elder ? pick(r, r() < 0.7 ? HAIR_GREY : HAIR_BLACK) : today && !child && r() < 0.18 ? pick(r, [0x5a3a24, 0x7a5030, 0x3a2418]) : pick(r, HAIR_BLACK);
  const hipY = 0.52 * h, kneeY = 0.285 * h, ankleY = 0.035 * h, shY = 0.82 * h;
  const headR = h * (child ? 0.093 - 0.018 * kidSize : 0.064), headY = h - headR * 1.1;
  // the shoulder, chest, waist and hip radii (m): a man broad at the shoulder, a woman narrow at the waist
  const sho = (female ? 0.098 : 0.118) * h * stout, chest = (female ? 0.094 : 0.108) * h * stout, waist = (female ? 0.078 : 0.096) * h * stout, hip = (female ? 0.106 : 0.1) * h * stout;
  const tilt = elder ? 0.17 : child ? 0.03 : 0.05; // the upper body leans: a stoop in the old, a little in everybody
  const lean = (p) => new THREE.Vector3(...p).sub(new THREE.Vector3(0, hipY, 0)).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt).add(new THREE.Vector3(0, hipY, 0)).toArray();
  const parts = [];
  // `up` parts (torso, arms, head and what is on it) lean and twist with the upper body, their pivots too. `ex`: grain, head (paint it with the face),
  // tone (a function giving a lightness for each vertex position)
  const add = (g, col, joint, knee, up = true, ex = {}) => {
    if (g.index) g = g.toNonIndexed();
    const uv = ex.uvFn ? ex.uvFn(g) : ex.head ? headUV(cell, g, headY) : null;
    let tone = null;
    if (ex.tone) { const p = g.attributes.position; tone = new Float32Array(p.count); for (let i = 0; i < p.count; i++) tone[i] = ex.tone(p.getX(i), p.getY(i), p.getZ(i)); }
    if (up) {
      g.translate(0, -hipY, 0).rotateX(tilt).translate(0, hipY, 0);
      if (joint && joint[3]) joint = [...lean(joint.slice(0, 3)), joint[3]];
      if (knee && knee[3]) knee = [...lean(knee.slice(0, 3)), knee[3]];
    }
    parts.push(part(g, col, joint, knee, ex.foot ? -ankleY : up ? 1 : 0, ex.grain ?? 0.06, uv, tone)); // (a foot is marked by minus its ankle's height: the walk keeps it flat, see Crowd)
  };
  const robed = (kind === 'woman' || kind === 'elderW') && ((!today && r() < (war ? 0.28 : 0.2)) || (today && r() < 0.05));
  let top = female ? pick(r, child ? D.girlTop : D.womanTop) : pick(r, child ? D.boyTop : D.manTop);
  let leg = female ? pick(r, child ? D.girlLeg : D.womanLeg) : pick(r, child ? D.boyLeg : D.manLeg);
  const uniformSchool = child && era !== 'before' && r() < 0.7;
  if (child && era !== 'before' && kind === 'girl') { top = WHITE; leg = today ? 0x20283c : 0x1f2a3a; }
  if (era === 'rebuilt' && child && kind === 'boy') { top = r() < 0.5 ? 0x15171c : WHITE; leg = 0x15171c; }
  const skirtOn = !robed && female && (today || era === 'rebuilt') && (child ? kind === 'girl' : r() < 0.6);
  const shortSleeve = today ? r() < 0.7 : war ? r() < 0.6 : r() < 0.5;
  const uniformTop = war && !female && !child && [0x8a8466, 0x7b7658, 0x908a6c].includes(top); // the national uniform
  const suit = !war && !female && !child && [0x23262e, 0x2b3340, 0x3a3d46, 0x4a5568, 0x3a3835].includes(top);
  const baggy = war && female ? 1.22 : war && !child ? 1.08 : 1; // wartime monpe and men's trousers are cut full
  let amp = 1;

  // ---- legs: a thigh and a shin each (the shin bends at the knee), a kneecap, a shaped shoe, the hem
  const legX = hip * 0.52, S = h * stout, sides = near ? 11 : 7; // (the number of sides round a limb)
  const wide = baggy > 1.1 ? 1.4 : 1;
  if (robed) amp = 0.3;
  else {
    for (const s of [-1, 1]) {
      const jt = [s * legX, hipY, 0, s], kn = [s * legX, kneeY, 0, 1];
      const bare = skirtOn || (child && !war && !uniformSchool && r() < 0.5) || (today && kind === 'boy' && r() < 0.4) || (child && war && kind === 'boy' && r() < 0.5);
      const legCol = bare ? skin : leg;
      const cloth = !bare;
      const thigh = sweep([[kneeY, 0.037 * baggy * S, 0.036 * baggy * S, 0, 0], [kneeY + 0.08 * h, 0.047 * baggy * S, 0.045 * baggy * S, 0, 0], [hipY - 0.1 * h, 0.06 * baggy * S, 0.057 * baggy * S, 0, -0.002], [hipY + 0.02 * h, 0.068 * baggy * S, 0.064 * baggy * S, 0, -0.003]], sides, near ? 9 : 5);
      const shin = sweep([[ankleY, 0.022 * wide * S, 0.022 * wide * S, 0, 0], [ankleY + 0.04 * h, 0.027 * wide * S, 0.026 * wide * S, 0, 0], [ankleY + 0.12 * h, 0.037 * baggy * S, 0.039 * baggy * S, 0, -0.004], [ankleY + 0.165 * h, 0.043 * baggy * S, 0.046 * baggy * S, 0, -0.006], [kneeY - 0.04 * h, 0.038 * baggy * S, 0.04 * baggy * S, 0, -0.002], [kneeY, 0.035 * baggy * S, 0.036 * baggy * S, 0, 0]], sides, near ? 11 : 6);
      if (cloth) { wrinkle(thigh, 0.004 * S, 4, s); wrinkle(shin, 0.0035 * S, 4, s + 1); }
      add(thigh.translate(s * legX, 0, 0), legCol, jt, undefined, false);
      add(shin.translate(s * legX, 0, 0), legCol, jt, kn, false);
      add(sph(0.04 * S, 0.04 * S, 0.039 * S, s * legX, kneeY, 0.002, 7, 4), legCol, jt, kn, false); // the knee, covering the joint
      if (war && !female && !child && r() < 0.65) add(lathe([[0.042 * S, kneeY - 0.18 * h], [0.054 * S, kneeY - 0.125 * h], [0.056 * S, kneeY - 0.085 * h], [0.047 * S, kneeY - 0.02 * h]], 7, 1, 5).translate(s * legX, 0, 0), 0xa49a74, jt, kn, false); // wound gaiters
      else if (cloth) add(lathe([[0.03 * S * wide, ankleY + h * 0.026], [0.032 * S * wide, ankleY + h * 0.05]], 8).translate(s * legX, 0, 0), darken(leg, 0.75), jt, kn, false); // the hem
      if (bare && (uniformSchool || (child && today))) add(lathe([[0.03 * S, ankleY + h * 0.02], [0.036 * S, ankleY + h * 0.1]], 8).translate(s * legX, 0, 0), WHITE, jt, kn, false); // socks
      const shoe = war ? pick(r, [0x2a231d, 0x6b5a3e, 0xd0c5a0]) : today ? pick(r, [0x1b1b1d, 0xf0f0ec, 0x4a4a52, 0x8a2a2a]) : pick(r, [0x1b1b1d, 0x3a2a1e]);
      // a shoe: an egg that is flat underneath, with a high heel, a lower rounded toe, and a sole of its own colour
      const shoeG = new THREE.SphereGeometry(1, 9, 5);
      {
        const p = shoeG.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          const toe = Math.max(0, z), heel = Math.max(0, -z);
          p.setXYZ(i, x * (1 - 0.25 * toe), Math.max(y, -0.42) * (1 - 0.35 * toe) + (y > 0 && z > 0.2 ? -0.1 * toe : 0), z * (1 - 0.1 * heel));
        }
        shoeG.computeVertexNormals();
      }
      const shoeC = 0.003 + 0.42 * 0.024 * S, soleY = 0.01; // (its centre, and the top of its sole)
      add(shoeG.scale(0.028 * S, 0.024 * S, 0.066 * S).translate(s * legX, shoeC, h * 0.03), shoe, jt, kn, false, { foot: true, tone: (x, y) => (y < soleY ? 0.55 : 1) });
    }
  }

  // ---- the torso: shoulders, chest, waist, hip, as one shaped body; the pelvis below it is the trousers or skirt
  const pelvisCol = skirtOn ? (uniformSchool ? 0x20283c : pick(r, D.womanLeg)) : leg;
  const waistY = hipY + 0.1 * h, zs = 0.84;
  const long = suit || (war && female && !child); // a jacket, or the gathered blouse, down over the hips
  if (robed) {
    const kc = pick(r, D.kimono), oc = pick(r, D.obi);
    const robe = lathe([[0.062 * S, 0.02 * h], [0.088 * S, 0.22 * h], [0.108 * S, hipY], [0.092 * S, waistY], [0.102 * S, shY - 0.09 * h], [0.108 * S, shY - 0.02 * h], [0.08 * S, shY + 0.012 * h], [0.05 * S, shY + 0.03 * h]], 12, 0.8, 16);
    wrinkle(robe, 0.006 * S, 6, 3);
    add(robe, kc, undefined, undefined, false);
    add(lathe([[0.1 * S, waistY - 0.035 * h], [0.1 * S, waistY + 0.045 * h]], 12, 0.9), oc); // the obi round the waist
    add(box(0.13 * S, 0.12 * S, 0.05 * S, 0, waistY + 0.005 * h, -0.098 * S), darken(oc, 0.9)); // its bow at the back
    add(box(0.05 * S, 0.06 * S, 0.012 * S, 0, shY - 0.012 * h, 0.072 * S), WHITE); // the white collar showing at the neck
    for (const s of [-1, 1]) add(sph(0.026 * S, 0.018 * S, 0.055 * S, s * hip * 0.35, h * 0.016, h * 0.032, 6, 4), 0xe8e2d0, undefined, undefined, false); // white tabi socks
    top = kc;
  } else {
    if (skirtOn) {
      const len = h * (0.2 + r() * 0.06), y0 = hipY - len;
      const skirt = lathe([[hip * 1.22, y0], [hip * 1.08, y0 + len * 0.5], [hip * 0.96, hipY], [hip * 0.9, hipY + h * 0.08]], 14, 0.88, 8);
      wrinkle(skirt, 0.009 * S, 12, 5);
      add(skirt, pelvisCol, undefined, undefined, false);
    } else {
      const pelvis = sweep([[hipY - 0.04 * h, hip * baggy, hip * 0.8 * baggy, 0, -0.006], [hipY, hip * 1.05 * baggy, hip * 0.84 * baggy, 0, -0.01], [hipY + 0.04 * h, hip * 1.02 * baggy, hip * 0.8 * baggy, 0, -0.006], [waistY + 0.01 * h, waist * 1.02, waist * 0.76, 0, 0]], sides + 2, near ? 8 : 5);
      wrinkle(pelvis, 0.004 * S, 5, 2);
      swell(pelvis, [[-hip * 0.5, hipY, -hip * 0.62, 0.07 * S, 0.012 * S], [hip * 0.5, hipY, -hip * 0.62, 0.07 * S, 0.012 * S]]); // the seat
      add(pelvis, pelvisCol, undefined, undefined, false);
    }
    const hem = hipY + (long ? -0.05 : 0.04) * h;
    const bustY = shY - (elder ? 0.17 : 0.145) * h;
    const body = sweep([[hem, hip * (long ? 1.1 : 1.08) * baggy, hip * (long ? 1.1 : 1.08) * baggy * 0.82, 0, -0.004], [waistY - 0.01 * h, waist * 1.02, waist * 0.78, 0, 0], [waistY + 0.03 * h, waist, waist * 0.76, 0, 0.002], [shY - 0.09 * h, chest, chest * 0.84, 0, 0.006], [shY - 0.03 * h, sho, sho * 0.62, 0, 0], [shY + 0.003 * h, sho * 0.92, sho * 0.52, 0, -0.004], [shY + 0.026 * h, sho * 0.55, sho * 0.4, 0, -0.004], [shY + 0.045 * h, headR * 0.5, headR * 0.5, 0, 0]], sides + 4, near ? 16 : 11);
    wrinkle(body, 0.005 * S, 5, 1);
    swell(body, female
      ? [[-chest * 0.5, bustY, chest * zs * 0.95, 0.06 * S, 0.014 * S], [chest * 0.5, bustY, chest * zs * 0.95, 0.06 * S, 0.014 * S]]
      : [[-chest * 0.5, bustY + 0.02 * h, chest * zs * 0.95, 0.07 * S, 0.007 * S], [chest * 0.5, bustY + 0.02 * h, chest * zs * 0.95, 0.07 * S, 0.007 * S]]);
    add(body, top);
    if (female && war && !child) add(lathe([[hip * 1.04, waistY - 0.03 * h], [hip * 1.0, waistY + 0.03 * h]], 12, 0.8), leg); // the monpe's gathered waist
    if (uniformTop) { // a stand collar, buttons, two chest pockets and a belt
      add(lathe([[headR * 0.7, shY + 0.03 * h], [headR * 0.62, shY + 0.075 * h]], 10), top);
      for (let k = 0; k < 4; k++) add(box(h * 0.01, h * 0.01, h * 0.006, 0, shY - h * 0.03 - k * h * 0.065, chest * zs + 0.004), 0xc8a85a);
      for (const s of [-1, 1]) add(box(h * 0.045, h * 0.045, h * 0.008, s * chest * 0.5, shY - h * 0.09, chest * zs * 0.98 + 0.003), darken(top, 0.8));
      add(lathe([[waist * 1.04, waistY - 0.01 * h], [waist * 1.04, waistY + 0.012 * h]], 12, zs), 0x3a2f22);
    } else if (suit) { // lapels, a white shirt front and a tie
      add(box(chest * 0.5, h * 0.17, h * 0.008, 0, shY - h * 0.06, chest * zs + 0.006), WHITE);
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(chest * 0.3, h * 0.17, h * 0.01).rotateZ(-s * 0.3).translate(s * chest * 0.34, shY - h * 0.07, chest * zs + 0.01), darken(top, 0.8));
      if (today || r() < 0.5) add(box(h * 0.016, h * 0.15, h * 0.008, 0, shY - h * 0.08, chest * zs + 0.014), pick(r, [0xb23a3a, 0x2e5d8a, 0x6a8a3a, 0x7a3a6a, 0x3a3d46]));
    } else if (!female && !child && top !== 0x23262e) {
      add(lathe([[headR * 0.66, shY + 0.03 * h], [headR * 0.6, shY + 0.056 * h]], 10), WHITE); // a shirt collar
    }
    if (female && !child && !skirtOn && !war && !today) add(lathe([[waist * 1.03, waistY - 0.008 * h], [waist * 1.03, waistY + 0.008 * h]], 12, zs), darken(top, 0.65)); // a dress's belt
    if (uniformSchool && kind === 'girl') { // the sailor collar, its panel, and a ribbon
      add(box(sho * 1.7, h * 0.012, sho * 1.2, 0, shY - h * 0.005, -0.004), 0x20283c);
      add(box(sho * 0.8, h * 0.1, h * 0.009, 0, shY - h * 0.045, chest * zs + 0.006), 0x20283c);
      add(box(h * 0.046, h * 0.032, h * 0.012, 0, shY - h * 0.075, chest * zs + 0.012), 0xc73a3a);
    }
    if (uniformSchool && kind === 'boy' && era === 'rebuilt') add(lathe([[headR * 0.7, shY + 0.03 * h], [headR * 0.62, shY + 0.075 * h]], 10), 0x15171c); // the stand collar of a school jacket
    if (!suit && !uniformTop && !female && (today || era === 'rebuilt') && r() < 0.25) add(lathe([[headR * 1.0, shY + 0.012 * h], [headR * 0.78, shY + 0.07 * h]], 10), darken(top, 0.9)); // a hood or heavy collar
  }

  // ---- the neck and the head: a skull with a brow, cheekbones, a narrowing jaw and a chin; the painted face goes on it
  add(lathe([[headR * 0.45, shY + 0.03 * h], [headR * 0.42, headY - headR * 0.7]], 10), skin);
  const kid = child ? 1 - 0.65 * kidSize : 0;
  const skull = near ? headGeometry({ kid, female, elder }) : new THREE.SphereGeometry(1, 16, 12);
  if (!near) {
    const p = skull.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const lower = Math.max(0, -y); // 0 at the equator to 1 at the chin
      const jaw = 1 - 0.3 * lower ** 1.3, chin = z > 0 ? 1 - 0.08 * lower : 1;
      const brow = y > 0.15 && y < 0.5 && z > 0.5 ? 1.03 : 1;
      p.setXYZ(i, x * jaw * 0.9, y * 1.12 - lower * 0.04, z * (z < 0 ? 1.1 : 1) * chin * brow);
    }
    skull.computeVertexNormals();
  }
  add((near ? skull.geometry : skull).scale(headR, headR, headR).translate(0, headY, 0), 0xffffff, undefined, undefined, true, { head: true, grain: 0.02 });
  const longHair = female && (today ? r() < 0.6 : child ? r() < 0.5 : false);
  const lowEdge = longHair ? -32 : child ? -12 : war || elder ? 8 : -24; // where a woman's hair ends at the sides: over the ears (a bob or long hair), or drawn back
  for (const s of [-1, 1]) {
    if (!female || lowEdge > 0) add(sph(headR * 0.1, headR * 0.19, headR * 0.075, s * headR * 0.9, headY - headR * 0.04, -headR * 0.05, 5, 3), 0xf0f0f0, undefined, undefined, true, { head: true, grain: 0.02 }); // the ears
    if (!near) add(sph(headR * 0.052, headR * 0.05, headR * 0.06, s * headR * 0.085, headY - headR * 0.095, headR * 0.915, 5, 3), 0xffffff, undefined, undefined, true, { head: true, grain: 0.02 }); // the wing of the nose
  }
  if (!near) {
    add(sph(headR * 0.075, headR * 0.2, headR * 0.09, 0, headY + headR * 0.0, headR * 0.93, 6, 4), 0xffffff, undefined, undefined, true, { head: true, grain: 0.02 }); // the bridge of the nose
    add(sph(headR * 0.095, headR * 0.1, headR * 0.115, 0, headY - headR * 0.1, headR * 0.97, 7, 4), 0xffffff, undefined, undefined, true, { head: true, grain: 0.02 }); // its tip
  }

  // ---- hair and headwear
  let hat = null;
  if (kind === 'man' || kind === 'elderM') {
    if (war && r() < 0.5) hat = 'sentobo';
    else if (era === 'rebuilt' && r() < 0.32) hat = 'fedora';
    else if (r() < 0.07 && !today) hat = 'straw';
  } else if (kind === 'woman' || kind === 'elderW') {
    if (war && r() < (robed ? 0.3 : 0.7)) hat = 'zukin';
    else if (!war && r() < 0.1) hat = 'straw';
  } else if (kind === 'boy' || kind === 'girl') {
    if (war && kind === 'boy' && r() < 0.6) hat = 'sentobo';
    else if (war && kind === 'girl' && r() < 0.5) hat = 'zukin';
    else if (era === 'rebuilt' && kind === 'boy' && r() < 0.5) hat = 'schoolcap';
    else if (today && kidSize < 0.4) hat = 'yellow';
  }
  const hs = r() * 6; // this person's strand pattern
  const gloss = hairCol === 0x15120f || hairCol === 0x1c1713 || hairCol === 0x241a14 || hairCol === 0x2d2118 ? 0.32 : 0.14;
  /** The lightness of the hair at a point on the head: lighter on the crest of a lock, a shine round the crown, darker at the roots by the face. */
  const hairTone = (x, y, z) => {
    const dy = y - headY, phi = Math.atan2(x, z), lat = Math.atan2(dy, Math.hypot(x, z)), s = strand(phi, lat, hs);
    return 0.84 + 0.2 * s + gloss * Math.exp(-(((lat / D2R - 52) / 14) ** 2)) * (0.6 + 0.4 * s) - 0.14 * Math.min(1, Math.max(0, (0.5 - lat) / 0.8));
  };
  const mkHair = (shell, col = hairCol) => { shell.translate(0, headY, 0); add(shell, col, undefined, undefined, true, { grain: 0.1, tone: hairTone }); };
  const R = headR;
  if (hat !== 'zukin') {
    if (kind === 'boy' || (!female && war && kind === 'man')) { // cropped close
      mkHair(hairShell(R, { edge: (d) => (Math.abs(d) < 60 ? 45 : 16 - 10 * Math.max(0, (Math.abs(d) - 100) / 80)), thick: () => 1.03, amp: 0.004, seed: hs }), kind === 'boy' && war ? darken(hairCol, 1.6) : hairCol);
    } else if (kind === 'elderM') { // thin on top, the rest combed to the sides and back
      mkHair(hairShell(R, { top: 38, edge: (d) => (Math.abs(d) < 50 ? 38 : 38 - 30 * Math.min(1, (Math.abs(d) - 50) / 45) - 18 * Math.max(0, (Math.abs(d) - 100) / 80)), thick: (lat) => 1.03 + 0.012 * (lat / 40), amp: 0.005, seed: hs, rows: 4 }));
    } else if (kind === 'man') { // short, with a fringe swept over the brow
      mkHair(hairShell(R, { edge: (d) => (Math.abs(d) < 55 ? 47 : 47 - 37 * Math.min(1, (Math.abs(d) - 55) / 40) - 12 * Math.max(0, (Math.abs(d) - 100) / 80)), thick: (lat) => 1.045 + 0.05 * Math.max(0, (lat - 30) / 60), amp: 0.008, seed: hs }));
      add(fringe(R, { n: 12, spread: 62, lat: 27, root: 58, seed: hs }).translate(0, headY, 0), hairCol, undefined, undefined, true, { grain: 0.1, tone: hairTone });
    } else if (female) {
      mkHair(hairShell(R, { edge: (d) => (Math.abs(d) < 52 ? 49 : Math.max(lowEdge, 49 - (49 - lowEdge) * Math.min(1, (Math.abs(d) - 52) / 38))), thick: (lat) => 1.055 + 0.06 * Math.max(0, (lat - 25) / 65), amp: 0.01, seed: hs, rows: 7 }));
      add(fringe(R, { n: 14, spread: 66, lat: war || elder ? 24 : 19, root: 60, seed: hs }).translate(0, headY, 0), hairCol, undefined, undefined, true, { grain: 0.1, tone: hairTone });
      if (longHair) { const c = curtain(R, { spread: 95, len: h * (child ? 0.11 : 0.16), seed: hs }); c.translate(0, headY, 0); add(c, hairCol, undefined, undefined, true, { grain: 0.1, tone: hairTone }); }
      else if (!war && !elder && !child) { /* a bob: the shell already comes down over the ears */ }
      else add(sph(headR * 0.45, headR * 0.4, headR * 0.42, 0, headY + headR * 0.55, -headR * 1.02, 8, 5), hairCol, undefined, undefined, true, { grain: 0.1 }); // a bun at the back
      if (child && !longHair) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(headR * 0.24, headR * 0.1, headR * 1.1, 6, 2).rotateZ(s * 0.25).translate(s * headR * 1.0, headY - headR * 0.35, -headR * 0.12), hairCol, undefined, undefined, true, { grain: 0.1 }); // bunches
    }
  }
  if (hat === 'sentobo' || hat === 'schoolcap') {
    const c = hat === 'schoolcap' ? 0x15171c : pick(r, D.capMan ?? [0x7b7658]);
    add(cyl(headR * 1.05, headR * 1.08, headR * 0.62, 0, headY + headR * 0.8, 0, 12), c);
    add(sph(headR * 1.05, headR * 0.2, headR * 1.05, 0, headY + headR * 0.8, 0, 12, 3), c);
    add(box(headR * 1.35, headR * 0.1, headR * 0.5, 0, headY + headR * 0.34, headR * 1.05), darken(c, 0.75)); // the peak
  } else if (hat === 'fedora') {
    const c = pick(r, [0x3b3a3f, 0x6b6558, 0x2b2b30]);
    add(cyl(headR * 0.85, headR * 1.0, headR * 0.7, 0, headY + headR * 1.2, 0, 12), c);
    add(cyl(headR * 1.6, headR * 1.6, headR * 0.06, 0, headY + headR * 0.6, 0, 16), c);
    add(cyl(headR * 1.02, headR * 1.02, headR * 0.12, 0, headY + headR * 0.78, 0, 12), darken(c, 0.6)); // the band
  } else if (hat === 'straw') {
    add(new THREE.ConeGeometry(headR * 2.2, headR * 0.9, 16).translate(0, headY + headR * 1.05, 0), 0xd6bc7a);
  } else if (hat === 'yellow') {
    add(sph(headR * 1.1, headR * 1.14, headR * 1.1, 0, headY + headR * 0.12, 0, 12, 6), 0xf2c230);
    add(box(headR * 1.5, headR * 0.1, headR * 0.5, 0, headY + headR * 0.3, headR * 1.02), 0xf2c230);
  } else if (hat === 'zukin') {
    const c = pick(r, D.cloth);
    const cloth = hairShell(R, { edge: (d) => (Math.abs(d) < 60 ? 50 : 6), thick: () => 1.15, amp: 0.012, seed: hs, rows: 5 });
    cloth.translate(0, headY, 0);
    add(cloth, c, undefined, undefined, true, { grain: 0.08 }); // the head cloth
    add(box(headR * 2.0, h * 0.12, headR * 0.5, 0, headY - headR * 0.9 - h * 0.02, -headR * 0.78), c); // and the hood's cape down the back
  }
  if (today && r() < 0.18 && !hat) for (const s of [-1, 1]) add(new THREE.TorusGeometry(headR * 0.2, headR * 0.012, 4, 12).translate(s * headR * 0.36, headY + headR * 0.1, headR * 0.97), 0x2a2a2e); // glasses

  // ---- arms: an upper arm and a forearm each (the forearm bends at the elbow), the sleeve, a cuff, and a hand
  const armX = sho * 0.97, armLen = h * 0.38, elbowY = shY - armLen * 0.5;
  const long2 = (suit || uniformSchool || robed || !shortSleeve);
  for (const s of [-1, 1]) {
    const jt = [s * armX, shY, 0, -s * 0.85], kn = [s * armX, elbowY, 0, -1];
    const lower = sweep([[shY - armLen * 0.97, 0.0165 * S, 0.0125 * S, 0, 0], [shY - armLen * 0.8, 0.021 * S, 0.0165 * S, 0, 0], [shY - armLen * 0.62, 0.0265 * S, 0.0235 * S, 0, 0.001], [elbowY, 0.0255 * S, 0.0245 * S, 0, 0]], sides, near ? 8 : 5);
    if (long2) wrinkle(lower, 0.003 * S, 4, s + 2);
    add(sph(0.034 * S, 0.034 * S, 0.033 * S, s * armX, shY - 0.03 * h, 0, 7, 4), top, jt); // the shoulder
    if (long2) add(wrinkle(sweep([[elbowY, 0.0235 * S, 0.0235 * S, 0, 0], [elbowY + armLen * 0.2, 0.029 * S, 0.03 * S, 0, 0], [elbowY + armLen * 0.38, 0.034 * S, 0.034 * S, 0, 0.002], [shY - 0.025 * h, 0.035 * S, 0.034 * S, 0, 0]], sides, near ? 8 : 5), 0.003 * S, 4, s).translate(s * armX, 0, 0), top, jt, undefined, true, { grain: 0.06 });
    else { // a short sleeve: the sleeve down to mid-arm with a hem, and bare arm below it
      const yc = elbowY + armLen * 0.26;
      add(lathe([[0.0245 * S, elbowY], [0.0275 * S, elbowY + armLen * 0.13], [0.0305 * S, yc]], 7, 1, 3).translate(s * armX, 0, 0), skin, jt);
      add(lathe([[0.0335 * S, yc - 0.004 * h], [0.0345 * S, yc + armLen * 0.12], [0.036 * S, shY - 0.025 * h]], 7, 1, 3).translate(s * armX, 0, 0), top, jt);
    }
    add(lower.translate(s * armX, 0, 0), long2 ? top : skin, jt, kn);
    add(sph(0.028 * S, 0.028 * S, 0.027 * S, s * armX, elbowY, 0, 7, 4), long2 ? top : skin, jt, kn); // the elbow
    if (long2 && !robed) add(lathe([[0.02 * S, shY - armLen * 0.99], [0.0215 * S, shY - armLen * 0.94]], 8).translate(s * armX, 0, 0), suit ? WHITE : darken(top, 0.8), jt, kn); // the cuff
    // the hand: a palm, four fingers together (a little curled) and a thumb
    const wrist = shY - armLen * 0.99;
    if (near) { // the hand's fingers one by one, each in two joints, curled a little, and a thumb in two
      const x0 = s * armX, top0 = wrist - 0.05 * S;
      add(sph(0.0205 * S, 0.025 * S, 0.0105 * S, x0, wrist - 0.027 * S, 0.003, 8, 5), skin, jt, kn);
      for (let f = 0; f < 4; f++) {
        const fx = x0 + (f - 1.5) * 0.0098 * S, len = [0.026, 0.03, 0.028, 0.022][f] * S;
        add(new THREE.CylinderGeometry(0.0052 * S, 0.0046 * S, len, 5, 1).rotateX(-0.2).translate(fx, top0 - len * 0.48, 0.005 * S + len * 0.1), skin, jt, kn);
        add(new THREE.CylinderGeometry(0.0046 * S, 0.0034 * S, len * 0.85, 5, 1).rotateX(-0.6).translate(fx, top0 - len * 0.98 - len * 0.3, 0.009 * S + len * 0.45), skin, jt, kn);
      }
      add(new THREE.CylinderGeometry(0.0072 * S, 0.0062 * S, 0.026 * S, 5, 1).rotateZ(-s * 0.35).rotateX(-0.3).translate(x0 - s * 0.017 * S, wrist - 0.038 * S, 0.012 * S), skin, jt, kn);
      add(new THREE.CylinderGeometry(0.0062 * S, 0.0048 * S, 0.022 * S, 5, 1).rotateZ(-s * 0.2).rotateX(-0.7).translate(x0 - s * 0.021 * S, wrist - 0.058 * S, 0.02 * S), skin, jt, kn);
    } else {
      add(sph(0.02 * S, 0.026 * S, 0.0105 * S, s * armX, wrist - 0.026 * S, 0.003, 7, 4), skin, jt, kn);
      add(new THREE.CylinderGeometry(0.0185 * S, 0.0125 * S, 0.05 * S, 6, 1).scale(1, 1, 0.5).rotateX(0.25).translate(s * armX, wrist - 0.066 * S, 0.008 * S), skin, jt, kn);
      add(new THREE.CylinderGeometry(0.0085 * S, 0.0065 * S, 0.036 * S, 5, 1).rotateZ(-s * 0.3).rotateX(0.3).translate(s * (armX - 0.016 * S), wrist - 0.04 * S, 0.012 * S), skin, jt, kn);
    }
    if (robed) add(box(h * 0.04, h * 0.3, h * 0.12, s * (armX + 0.03 * S), shY - armLen * 0.78, 0.0), darken(top, 0.9), jt, kn); // the kimono's hanging sleeve
  }

  // ---- what they carry (on the arm, so it swings with it)
  const handY = shY - armLen * 1.04;
  const rig = (g, col, side) => add(g, col, [side * armX, shY, 0, -side * 0.85], [side * armX, elbowY, 0, -1]);
  if (child && (uniformSchool || today) && r() < 0.8) {
    add(box(h * 0.18, h * 0.21, h * 0.075, 0, shY - h * 0.1, -chest * zs - h * 0.04), kind === 'girl' ? 0xb3262a : 0x20283c); // a school satchel on the back
    add(box(h * 0.185, h * 0.04, h * 0.08, 0, shY - h * 0.03, -chest * zs - h * 0.04), kind === 'girl' ? 0x8a1e22 : 0x141a2a); // its flap
  } else if (!female && !child && today && r() < 0.45) rig(box(h * 0.04, h * 0.17, h * 0.22, armX, handY - h * 0.08, 0.02), 0x1b1b1d, 1); // a briefcase
  else if (female && !child && war && r() < 0.5) rig(sph(h * 0.08, h * 0.075, h * 0.07, armX * 1.05, handY - h * 0.05, h * 0.02, 8, 5), pick(r, [0x6a7a4a, 0x7a3a3a, 0x3a4f6a]), -1); // a bundle in a cloth
  else if (female && !child && !war && r() < 0.5) rig(box(h * 0.12, h * 0.1, h * 0.04, -armX * 1.05, handY - h * 0.05, 0.03), pick(r, [0x6a3a2a, 0x1b1b1d, 0xa8845a]), -1); // a handbag
  else if (!child && war && r() < 0.25) add(box(h * 0.2, h * 0.17, h * 0.08, 0, shY - h * 0.1, -chest * zs - h * 0.045), 0x8a8466); // a knapsack on the back
  if (female && !child && r() < (today ? 0.2 : 0.12)) { // a parasol held over the head (it does not swing)
    const pc = pick(r, today ? [0xf0eadc, 0xe8a9b8, 0x2b3340, 0xc8d8e0] : [0xe9e4d6, 0xc9b38a, 0x6a7a5a]);
    add(new THREE.ConeGeometry(h * 0.22, h * 0.09, 14).translate(armX * 1.2, h * 1.07, 0), pc, undefined, undefined, false);
    add(cyl(0.008, 0.008, h * 0.45, armX * 1.2, h * 1.07, 0, 4), 0x4a3a2a, undefined, undefined, false);
  }

  const pace = elder ? 0.85 + r() * 0.2 : child ? 1.2 + r() * 0.3 : 1.25 + r() * 0.35;
  const face = {
    skin, hair: hairCol, female, elder, kid: child ? 1 - 0.65 * kidSize : 0, seed: seed + 5,
    stubble: !female && !child && r() < (elder ? 0.5 : 0.35),
    makeup: female && !child && !war && r() < (today ? 0.6 : 0.35),
    crease: r() < 0.55,
    iris: elder ? 0x4a3a2c : pick(r, [0x3a2416, 0x2a1a10, 0x45301e]),
    lip: female && !child && !war && r() < 0.5 ? pick(r, today ? [0xc04a5a, 0xb8505a, 0xd0707a] : [0x9a2f3a, 0xa84048]) : undefined,
  };
  if (near) { // the eyeballs, sitting in the sockets of the sculpted head
    const rho = headR * 0.15, eyeCell = EYE_CELL + IRIS.indexOf(face.iris);
    for (const c of skull.eyes) {
      const ctr = [c[0] * headR, headY + c[1] * headR, c[2] * headR];
      add(new THREE.SphereGeometry(1, 12, 9).scale(rho, rho, rho).translate(...ctr), 0xffffff, undefined, undefined, true, { grain: 0, uvFn: (g) => eyeUV(eyeCell, g, ctr, rho) });
    }
  }
  const geometry = mergeGeometries(parts, false);
  return { geometry, height: h, amp, pace, kind, face };
}

/** The mix of people for each moment: [kind, how many different ones]. */
const CAST = { // (the children; everyone grown up is a figure from FIGURES)
  before: [['boy', 3], ['girl', 3]],
  rebuilt: [['boy', 3], ['girl', 3]],
  today: [['boy', 3], ['girl', 3]],
};

const STOPS = TRAM_STOPS; // where the trams wait on Aioi-dori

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
  constructor(era, count) {
    this.era = era;
    this.group = new THREE.Group();
    this.group.name = 'townspeople';
    this.time = { value: 0 };
    this.sheet = new FaceSheet(); // the picture sheet with every face (see faces.js)
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: this.sheet.texture });
    // the walk: a hip or shoulder swings the whole limb, and a knee or elbow bends the lower part further (the swing's own sign says when)
    const walk = `
      float walkPh() { return time * gait.z + gait.x; }
      float kneeAng() {
        float ph = walkPh();
        return knee.w > 0.0 ? max(0.0, -joint.w * cos(ph)) * 0.95 * knee.w * gait.y : knee.w * (0.2 + gait.y * (0.18 + 0.45 * max(0.0, -joint.w * sin(ph))));
      }
      float hipAng() { return joint.w * gait.y * sin(walkPh()) * 0.43; }
      vec3 rotX(vec3 v, float a) { float cs = cos(a), sn = sin(a); return vec3(v.x, v.y * cs - v.z * sn, v.y * sn + v.z * cs); }
      vec3 rotY(vec3 v, float a) { float cs = cos(a), sn = sin(a); return vec3(v.x * cs + v.z * sn, v.y, -v.x * sn + v.z * cs); }
      float twist() { return torso * gait.y * sin(walkPh()) * 0.13; }
      float footAng() { return -0.9 * (kneeAng() + hipAng()); } // (the foot stays nearly flat as the leg swings: torso is minus the ankle's height)
      vec3 walkPoint(vec3 v) {
        if (torso < 0.0) { vec3 a = vec3(knee.x, -torso, 0.0); v = a + rotX(v - a, footAng()); }
        if (knee.w != 0.0) v = knee.xyz + rotX(v - knee.xyz, kneeAng());
        if (joint.w != 0.0) v = joint.xyz + rotX(v - joint.xyz, hipAng());
        if (torso > 0.0) v = rotY(v, twist());
        return v;
      }
      vec3 walkNormal(vec3 n) {
        if (torso < 0.0) n = rotX(n, footAng());
        if (knee.w != 0.0) n = rotX(n, kneeAng());
        if (joint.w != 0.0) n = rotX(n, hipAng());
        if (torso > 0.0) n = rotY(n, twist());
        return n;
      }`;
    // close up, skin, hair and cloth take a soft sheen from the light (the forehead, nose, cheeks and lips catch it), which is what makes a face round
    const nearMaterial = new THREE.MeshPhongMaterial({ vertexColors: true, map: this.sheet.texture, specular: 0x2a2622, shininess: 22 });
    this.nearMaterial = nearMaterial;
    for (const m of [material, nearMaterial]) m.onBeforeCompile = (sh) => {
      sh.uniforms.time = this.time;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 joint; attribute vec4 knee; attribute float torso; attribute vec3 gait; uniform float time;${walk}`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = walkNormal(objectNormal);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed = walkPoint(transformed);');
    };
    const r = rng(900 + { before: 1, rebuilt: 2, today: 3 }[era]);
    // the cast: every different person once, then the instances dealt out among them
    this.types = [];
    let seed = 1000 * ({ before: 1, rebuilt: 2, today: 3 }[era]);
    for (const [kind, n] of CAST[era]) for (let i = 0; i < n; i++) {
      const k = this.types.length, sd = ++seed * 7919 + i;
      const ty = person(era, kind, sd, k);
      ty.near = person(era, kind, sd, NEAR_FACE + k, true); // (the same person with a sculpted head, for when they are close)
      this.sheet.paint(k, ty.face);
      this.sheet.paint(NEAR_FACE + k, { ...ty.face, near: true });
      this.types.push(ty);
    }
    IRIS.forEach((c, k) => this.sheet.paintEye(EYE_CELL + k, c));
    const per = Math.ceil(count * 0.14 / this.types.length); // (the rest of the crowd is the grown-ups of FIGURES)
    this.walkers = [];
    const R = routes(era);
    const totalWeight = R.reduce((a, q) => a + Math.hypot(q.x1 - q.x0, q.z1 - q.z0) * q.weight, 0);
    const pickRoute = () => { let t = r() * totalWeight; for (const q of R) { t -= Math.hypot(q.x1 - q.x0, q.z1 - q.z0) * q.weight; if (t <= 0) return q; } return R[0]; };
    const A = AIOI_ST;
    this.types.forEach((ty) => {
      const mesh = new THREE.InstancedMesh(ty.geometry, material, per);
      const nearMesh = new THREE.InstancedMesh(ty.near.geometry, nearMaterial, per);
      for (const m of [mesh, nearMesh]) {
        m.frustumCulled = false;
        m.geometry.setAttribute('gait', new THREE.InstancedBufferAttribute(new Float32Array(per * 3), 3));
        m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(per * 3), 3);
      }
      for (let i = 0; i < per; i++) {
        let w;
        const roll = r();
        const walkers = this.walkers.filter((q) => q.speed > 0);
        if (roll < 0.1) { // waiting at a tram stop, facing the road
          const sx = pick(r, STOPS), side = r() < 0.5 ? -1 : 1, route = { x0: sx + (r() - 0.5) * 7, z0: A.z + side * (9.2 + r() * 1.2), x1: 0, z1: 0, step: 0.14, spread: 0, ns: false };
          route.x1 = route.x0; route.z1 = route.z0 + 0.01;
          w = { mesh, nearMesh, i, route, len: 0.01, u: 0, dir: 1, lateral: 0, speed: 0, scale: 0.96 + r() * 0.08, yaw: (side > 0 ? Math.PI : 0) + (r() - 0.5) * 1.2, ph: r() * 6.28, freq: 6.2 };
        } else if (roll < 0.3 && walkers.length) { // walking together with someone already out: a pair, a mother and child, schoolmates
          const lead = pick(r, walkers);
          w = { ...lead, mesh, nearMesh, i, u: lead.u + (r() < 0.5 ? -1 : 1) * (0.8 + r() * 0.7), lateral: lead.lateral + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.4), speed: lead.speed * (0.97 + r() * 0.06), scale: 0.96 + r() * 0.08, ph: r() * 6.28 };
          w.u = Math.min(Math.max(w.u, 0), w.len);
        } else {
          const route = pickRoute(), len = Math.hypot(route.x1 - route.x0, route.z1 - route.z0);
          w = { mesh, nearMesh, i, route, len, u: r() * len, dir: r() < 0.5 ? 1 : -1, lateral: (r() - 0.5) * 2 * route.spread, speed: ty.pace * (0.85 + r() * 0.3), scale: 0.96 + r() * 0.08, yaw: 0, ph: r() * 6.28 };
          w.yaw = Math.atan2((route.x1 - route.x0) * w.dir, (route.z1 - route.z0) * w.dir);
        }
        // the gait from the speed: a full step cycle (both legs) takes about a second, a little less the faster they go, and each stride is as long as the
        // legs must swing to cover the ground in that time (a leg of 0.52 of the height), so the feet do not skate over the ground
        const cycle = 1.35 - 0.2 * w.speed;
        w.freq = (2 * Math.PI) / cycle;
        w.swing = w.speed > 0 ? Math.asin(Math.min(0.9, (w.speed * cycle) / (4 * 0.52 * ty.height * w.scale))) / 0.43 : 0;
        w.type = ty;
        w.tint = 0.95 + r() * 0.1;
        this.walkers.push(w);
      }
      this.group.add(mesh, nearMesh);
    });
    this.meshes = this.group.children.slice();
    this.rand = r;
    this.pickRoute = pickRoute;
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

  /** The men made in Blender, walking along the same routes as everybody else (each kind joins once its model has loaded). */
  addFigure(figure, { count, height }) {
    const r = this.rand, scale = height / figure.height;
    const crowd = figure.crowd(count, this.time);
    this.figureCrowds.push(crowd);
    this.group.add(crowd.group);
    for (let i = 0; i < count; i++) {
      const route = this.pickRoute(), len = Math.hypot(route.x1 - route.x0, route.z1 - route.z0), dir = r() < 0.5 ? 1 : -1;
      const w = { crowd, route, len, u: r() * len, dir, lateral: (r() - 0.5) * 2 * route.spread, scale: scale * (0.97 + r() * 0.06), yaw: 0, ph: r(), tint: 0.95 + r() * 0.1, swing: 0, type: { amp: 0 } };
      w.speed = 1.0 + r() * 0.3;
      w.rate = w.speed / (figure.stride * w.scale); // (cycles per second: the stride is the ground one cycle covers, so the feet do not skate)
      w.freq = 2 * Math.PI * w.rate;
      w.yaw = Math.atan2((route.x1 - route.x0) * dir, (route.z1 - route.z0) * dir);
      this.walkers.push(w);
    }
  }

  /**
   * Puts everybody where they are now (and turns them smoothly at the end of their route). Only the people the camera can see (and within 180 m) are
   * handed to the graphics card: each type's drawn instances are packed to the front of its list, so the many triangles of a person are paid only
   * for those in view.
   */
  place(dt, camera) {
    const t = this.time.value;
    if (camera) {
      this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      this.eye.setFromMatrixPosition(camera.matrixWorld);
    }
    for (const m of this.meshes) m.count = 0;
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
      if (w.speed > 0) {
        let turn = Math.atan2(dx * w.dir, dz * w.dir) - w.yaw;
        turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
        w.yaw += turn * (dt > 0 ? 1 - Math.exp(-7 * dt) : 1);
        y += 0.045 * w.swing * w.swing * w.type.amp * (1 - Math.abs(Math.sin(t * w.freq + w.ph))); // (the body rises as the legs come together)
      }
      this.q.setFromAxisAngle(this.up, w.yaw);
      this.p.set(x, y, z);
      if (w.speed > 0) { // (the weight shifts from foot to foot: a sway to the side of the way they face)
        const sway = 0.018 * w.swing * w.type.amp * Math.sin(t * w.freq + w.ph);
        this.p.x += Math.cos(w.yaw) * sway;
        this.p.z -= Math.sin(w.yaw) * sway;
      }
      this.s.setScalar(w.scale);
      let lod = 0;
      if (camera) { // (a sphere round the body, a little generous, so nobody pops in at the edge of the view)
        this.sphere.center.set(x, y + 0.9, z);
        this.sphere.radius = 2.5;
        const d2 = this.sphere.center.distanceToSquared(this.eye);
        if (d2 > 180 * 180 || !this.frustum.intersectsSphere(this.sphere)) continue;
        if (w.crowd) lod = w.crowd.level(d2);
      }
      this.m.compose(this.p, this.q, this.s);
      if (w.crowd) {
        if (lod === 0) full.push({ crowd: w.crowd, m: this.m.clone(), ph: w.ph, rate: w.rate, tint: w.tint, d2: this.sphere.center.distanceToSquared(this.eye) });
        else w.crowd.add(this.m, w.ph, w.rate, w.tint, lod);
        continue;
      }
      const mesh = camera && this.sphere.center.distanceToSquared(this.eye) < NEAR * NEAR ? w.nearMesh : w.mesh, n = mesh.count++;
      mesh.setMatrixAt(n, this.m);
      mesh.geometry.attributes.gait.setXYZ(n, w.ph, w.speed > 0 ? w.type.amp * w.swing : 0, w.freq);
      mesh.instanceColor.setXYZ(n, w.tint, w.tint, w.tint);
    }
    for (const m of this.meshes) {
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
      m.geometry.attributes.gait.needsUpdate = true;
    }
    full.sort((a, b) => a.d2 - b.d2);
    let budget = FULL_BUDGET;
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
    for (const m of this.meshes) m.geometry.dispose();
    this.meshes[0]?.material.dispose();
    this.nearMaterial.dispose();
    this.sheet.dispose();
  }
}
