import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, AIOI_ST, EAST_STREETS, ISLAND_STREETS, BRIDGE } from './layout.js';

// The townspeople: a few dozen different Japanese men, women, children and old people for each moment (the morning of 6 August 1945, 1958, today),
// each one built in code from smooth solids: a head with eyes, brows, ears, nose and mouth, hair, a hat or head cloth, a torso in the clothes of the
// time, jointed legs and arms (knees and elbows bend as they walk), and what they carry. Wartime dress in 1945 (national uniform and cap, monpe
// trousers, head cloths, kimono for the older women, gaiters), the first years of recovery in 1958 (white shirts, suits and hats, dresses, school
// uniforms), today's suits, sailor uniforms and yellow school caps. Each person is a separate shape stamped out a few times with another build and
// tint; the walking is done in the vertex shader (limbs turn about their hip, shoulder, knee and elbow), so a hundred and thirty people cost one
// small draw each and no animation system. Nobody is shown after the blast. The shapes are approximate (no drawings were used).

const pick = (r, list) => list[Math.floor(r() * list.length)];
const SKIN = [0xf1d0ae, 0xe9c19b, 0xdfb48c, 0xf4d9bd, 0xe5bb92, 0xd9a97f];
const HAIR_BLACK = [0x15120f, 0x1c1713, 0x241a14, 0x2d2118];
const HAIR_GREY = [0x8c8a86, 0xa6a39d, 0x6b6965];
const WHITE = 0xf2efe6;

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
 */
function part(geo, color, joint = [0, 0, 0, 0], knee = [0, 0, 0, 0], torso = 0, grain = 0.06) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const p = g.attributes.position, n = p.count, c = new THREE.Color(color), col = new Float32Array(n * 3), jt = new Float32Array(n * 4), kn = new Float32Array(n * 4), tw = new Float32Array(n);
  g.computeBoundingBox();
  const y0 = g.boundingBox.min.y, span = Math.max(1e-4, g.boundingBox.max.y - y0);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = (0.84 + 0.16 * (y - y0) / span) * (1 + grain * Math.sin(x * 61 + y * 43 + z * 37) * Math.sin(y * 29 - z * 53));
    col.set([c.r * k, c.g * k, c.b * k], i * 3);
    jt.set(joint, i * 4);
    kn.set(knee, i * 4);
    tw[i] = torso;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('joint', new THREE.BufferAttribute(jt, 4));
  g.setAttribute('knee', new THREE.BufferAttribute(kn, 4));
  g.setAttribute('torso', new THREE.BufferAttribute(tw, 1));
  return g;
}
const sph = (rx, ry, rz, x, y, z, w = 7, h = 5) => new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z);
const cyl = (rt, rb, len, x, yTop, z, sides = 7, open = false) => new THREE.CylinderGeometry(rt, rb, len, sides, 1, open).translate(x, yTop - len / 2, z);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const darken = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
/** A solid of revolution about the y axis, from a profile of [radius, y] points going up, with its depth squashed to `zs`. Centred on the axis. */
function lathe(profile, sides = 8, zs = 1) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
  return zs === 1 ? g : g.scale(1, 1, zs);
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

/**
 * One person. `kind`: 'man', 'woman', 'boy', 'girl', 'elderM', 'elderW'. Faces +z, feet at y = 0. Returns {geometry, height, amp, pace}.
 * `amp` scales the swing (a kimono hardly lets the legs show), `pace` is the usual walking speed in m/s.
 */
function person(era, kind, seed) {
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
  // `up` parts (torso, arms, head and what is on it) lean and twist with the upper body, their pivots too
  const add = (g, col, joint, knee, up = true, grain) => {
    if (up) {
      g.translate(0, -hipY, 0).rotateX(tilt).translate(0, hipY, 0);
      if (joint && joint[3]) joint = [...lean(joint.slice(0, 3)), joint[3]];
      if (knee && knee[3]) knee = [...lean(knee.slice(0, 3)), knee[3]];
    }
    parts.push(part(g, col, joint, knee, up ? 1 : 0, grain));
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

  // ---- legs: a thigh and a shin each (the shin bends at the knee), a kneecap, a foot, the hem
  const legX = hip * 0.52, S = h * stout;
  if (robed) amp = 0.3;
  else {
    for (const s of [-1, 1]) {
      const jt = [s * legX, hipY, 0, s], kn = [s * legX, kneeY, 0, 1];
      const bare = skirtOn || (child && !war && !uniformSchool && r() < 0.5) || (today && kind === 'boy' && r() < 0.4) || (child && war && kind === 'boy' && r() < 0.5);
      const legCol = bare ? skin : leg;
      const cloth = !bare;
      const thigh = lathe([[0.039 * baggy, kneeY], [0.047 * baggy, kneeY + 0.09 * h], [0.058 * baggy, hipY - 0.08 * h], [0.066 * baggy, hipY + 0.02 * h]].map(([a, y]) => [a * S, y]), 6);
      const shin = lathe([[0.025 * (baggy > 1.1 ? 1.5 : 1), ankleY], [0.034 * (baggy > 1.1 ? 1.35 : 1), ankleY + 0.07 * h], [0.044 * baggy, kneeY - 0.09 * h], [0.04 * baggy, kneeY]].map(([a, y]) => [a * S, y]), 6);
      if (cloth) { wrinkle(thigh, 0.004 * S, 4, s); wrinkle(shin, 0.0035 * S, 4, s + 1); }
      add(thigh.translate(s * legX, 0, 0), legCol, jt, undefined, false);
      add(shin.translate(s * legX, 0, 0), legCol, jt, kn, false);
      add(sph(0.041 * S, 0.041 * S, 0.04 * S, s * legX, kneeY, 0.002, 4, 3), legCol, jt, kn, false); // the knee, covering the joint
      if (war && !female && !child && r() < 0.65) add(lathe([[0.04 * S, kneeY - 0.18 * h], [0.047 * S, kneeY - 0.1 * h], [0.047 * S, kneeY - 0.02 * h]], 6).translate(s * legX, 0, 0), 0xa49a74, jt, kn, false); // wound gaiters
      else if (cloth) add(lathe([[0.03 * S * (baggy > 1.1 ? 1.5 : 1), ankleY + h * 0.026], [0.032 * S * (baggy > 1.1 ? 1.5 : 1), ankleY + h * 0.05]], 6).translate(s * legX, 0, 0), darken(leg, 0.75), jt, kn, false); // the hem
      if (bare && (uniformSchool || (child && today))) add(lathe([[0.03 * S, ankleY + h * 0.02], [0.036 * S, ankleY + h * 0.1]], 6).translate(s * legX, 0, 0), WHITE, jt, kn, false); // socks
      const shoe = war ? pick(r, [0x2a231d, 0x6b5a3e, 0xd0c5a0]) : today ? pick(r, [0x1b1b1d, 0xf0f0ec, 0x4a4a52, 0x8a2a2a]) : pick(r, [0x1b1b1d, 0x3a2a1e]);
      add(sph(0.027 * S, 0.02 * S, 0.062 * S, s * legX, ankleY - h * 0.012, h * 0.03, 6, 4), shoe, jt, kn, false);
    }
  }

  // ---- the torso: shoulders, chest, waist, hip, as one shaped body; the pelvis below it is the trousers or skirt
  const pelvisCol = skirtOn ? (uniformSchool ? 0x20283c : pick(r, D.womanLeg)) : leg;
  const waistY = hipY + 0.1 * h, zs = female ? 0.7 : 0.66;
  const long = suit || (war && female && !child); // a jacket, or the gathered blouse, down over the hips
  if (robed) {
    const kc = pick(r, D.kimono), oc = pick(r, D.obi);
    const robe = lathe([[0.062 * S, 0.02 * h], [0.088 * S, 0.22 * h], [0.108 * S, hipY], [0.092 * S, waistY], [0.102 * S, shY - 0.09 * h], [0.108 * S, shY - 0.02 * h], [0.08 * S, shY + 0.012 * h], [0.05 * S, shY + 0.03 * h]], 8, 0.8);
    wrinkle(robe, 0.006 * S, 6, 3);
    add(robe, kc, undefined, undefined, false);
    add(lathe([[0.1 * S, waistY - 0.035 * h], [0.1 * S, waistY + 0.045 * h]], 10, 0.9), oc); // the obi round the waist
    add(box(0.13 * S, 0.12 * S, 0.05 * S, 0, waistY + 0.005 * h, -0.098 * S), darken(oc, 0.9)); // its bow at the back
    add(box(0.05 * S, 0.06 * S, 0.012 * S, 0, shY - 0.012 * h, 0.072 * S), WHITE); // the white collar showing at the neck
    for (const s of [-1, 1]) add(sph(0.026 * S, 0.018 * S, 0.055 * S, s * hip * 0.35, h * 0.016, h * 0.032, 5, 3), 0xe8e2d0, undefined, undefined, false); // white tabi socks
    top = kc;
  } else {
    if (skirtOn) {
      const len = h * (0.2 + r() * 0.06), y0 = hipY - len;
      const skirt = lathe([[hip * 1.22, y0], [hip * 1.08, y0 + len * 0.5], [hip * 0.96, hipY], [hip * 0.9, hipY + h * 0.08]], 10, 0.88);
      wrinkle(skirt, 0.009 * S, 12, 5);
      add(skirt, pelvisCol, undefined, undefined, false);
    } else {
      const pelvis = lathe([[hip * 1.0 * baggy, hipY - 0.04 * h], [hip * 1.04 * baggy, hipY + 0.02 * h], [waist * 1.02, waistY + 0.01 * h]], 8, 0.8);
      wrinkle(pelvis, 0.004 * S, 5, 2);
      add(pelvis, pelvisCol, undefined, undefined, false);
    }
    const hem = hipY + (long ? -0.05 : 0.04) * h;
    const body = lathe([[hip * (long ? 1.06 : 0.96), hem], [waist * 1.02, waistY - 0.01 * h], [waist, waistY + 0.03 * h], [chest, shY - 0.09 * h], [sho, shY - 0.03 * h], [sho * 0.92, shY + 0.003 * h], [sho * 0.55, shY + 0.026 * h], [headR * 0.5, shY + 0.045 * h]], 8, zs);
    wrinkle(body, 0.005 * S, 5, 1);
    add(body, top);
    if (female && war && !child) add(lathe([[hip * 1.04, waistY - 0.03 * h], [hip * 1.0, waistY + 0.03 * h]], 9, 0.8), leg); // the monpe's gathered waist
    if (uniformTop) { // a stand collar, buttons, two chest pockets and a belt
      add(lathe([[headR * 0.7, shY + 0.03 * h], [headR * 0.62, shY + 0.075 * h]], 8), top);
      for (let k = 0; k < 4; k++) add(box(h * 0.01, h * 0.01, h * 0.006, 0, shY - h * 0.03 - k * h * 0.065, chest * zs + 0.004), 0xc8a85a);
      for (const s of [-1, 1]) add(box(h * 0.045, h * 0.045, h * 0.008, s * chest * 0.5, shY - h * 0.09, chest * zs * 0.98 + 0.003), darken(top, 0.8));
      add(lathe([[waist * 1.04, waistY - 0.01 * h], [waist * 1.04, waistY + 0.012 * h]], 10, zs), 0x3a2f22);
    } else if (suit) { // lapels, a white shirt front and a tie
      add(box(chest * 0.5, h * 0.17, h * 0.008, 0, shY - h * 0.06, chest * zs + 0.006), WHITE);
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(chest * 0.3, h * 0.17, h * 0.01).rotateZ(-s * 0.3).translate(s * chest * 0.34, shY - h * 0.07, chest * zs + 0.01), darken(top, 0.8));
      if (today || r() < 0.5) add(box(h * 0.016, h * 0.15, h * 0.008, 0, shY - h * 0.08, chest * zs + 0.014), pick(r, [0xb23a3a, 0x2e5d8a, 0x6a8a3a, 0x7a3a6a, 0x3a3d46]));
    } else if (!female && !child && top !== 0x23262e) {
      add(lathe([[headR * 0.66, shY + 0.03 * h], [headR * 0.6, shY + 0.056 * h]], 8), WHITE); // a shirt collar
    }
    if (female && !child && !skirtOn && !war && !today) add(lathe([[waist * 1.03, waistY - 0.008 * h], [waist * 1.03, waistY + 0.008 * h]], 9, zs), darken(top, 0.65)); // a dress's belt
    if (uniformSchool && kind === 'girl') { // the sailor collar, its panel, and a ribbon
      add(box(sho * 1.7, h * 0.012, sho * 1.2, 0, shY - h * 0.005, -0.004), 0x20283c);
      add(box(sho * 0.8, h * 0.1, h * 0.009, 0, shY - h * 0.045, chest * zs + 0.006), 0x20283c);
      add(box(h * 0.046, h * 0.032, h * 0.012, 0, shY - h * 0.075, chest * zs + 0.012), 0xc73a3a);
    }
    if (uniformSchool && kind === 'boy' && era === 'rebuilt') add(lathe([[headR * 0.7, shY + 0.03 * h], [headR * 0.62, shY + 0.075 * h]], 8), 0x15171c); // the stand collar of a school jacket
    if (!suit && !uniformTop && !female && (today || era === 'rebuilt') && r() < 0.25) add(lathe([[headR * 1.0, shY + 0.012 * h], [headR * 0.78, shY + 0.07 * h]], 8), darken(top, 0.9)); // a hood or heavy collar
  }

  // ---- the neck and the head: a skull with a brow, cheekbones, a narrowing jaw and a chin
  add(lathe([[headR * 0.45, shY + 0.03 * h], [headR * 0.42, headY - headR * 0.7]], 7), skin);
  const skull = new THREE.SphereGeometry(1, 9, 7);
  {
    const p = skull.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const lower = Math.max(0, -y); // 0 at the equator to 1 at the chin
      const jaw = 1 - 0.3 * lower ** 1.3, chin = z > 0 ? 1 - 0.08 * lower : 1;
      const brow = y > 0.15 && y < 0.5 && z > 0.5 ? 1.03 : 1;
      p.setXYZ(i, x * jaw * 0.92, y * 1.12 - lower * 0.04, z * (z < 0 ? 1.1 : 1) * chin * brow);
    }
    skull.computeVertexNormals();
  }
  add(skull.scale(headR, headR, headR).translate(0, headY, 0), skin, undefined, undefined, true, 0.03);
  for (const s of [-1, 1]) {
    add(sph(headR * 0.1, headR * 0.19, headR * 0.08, s * headR * 0.9, headY - headR * 0.04, -headR * 0.05, 4, 3), darken(skin, 0.96)); // the ears
    add(new THREE.BoxGeometry(headR * 0.3, headR * 0.045, headR * 0.04).rotateZ(s * 0.12).translate(s * headR * 0.36, headY + headR * 0.3, headR * 0.93), hairCol); // the brows, rising to the outside
    add(new THREE.BoxGeometry(headR * 0.24, headR * 0.06, headR * 0.04).rotateZ(s * -0.14).translate(s * headR * 0.35, headY + headR * 0.1, headR * 0.945), 0x16110d); // the eyes, narrow and tilted
  }
  add(sph(headR * 0.11, headR * 0.16, headR * 0.13, 0, headY - headR * 0.1, headR * 0.96, 4, 3), darken(skin, 0.94)); // the nose
  add(box(headR * 0.3, headR * 0.05, headR * 0.04, 0, headY - headR * 0.44, headR * 0.86), 0xa05a52); // the lips

  // ---- hair and headwear
  const capHair = (scale, drop, tilt2, thetaLen) => new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI * thetaLen).scale(headR * 0.98 * scale, headR * 1.18 * scale, headR * 1.04 * scale).rotateX(tilt2).translate(0, headY + drop, 0);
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
  const longHair = female && (today ? r() < 0.6 : child ? r() < 0.5 : false);
  const sideburns = !female && !child && r() < 0.7;
  if (kind === 'boy' || (!female && war)) add(capHair(1.03, 0.0, -0.22, 0.4), kind === 'boy' && war ? darken(hairCol, 1.6) : hairCol, undefined, undefined, true, 0.14); // cropped close
  else if (kind === 'elderM') add(capHair(1.02, -0.01, -0.12, 0.36), hairCol, undefined, undefined, true, 0.14); // thinning
  else if (kind === 'man') { add(capHair(1.06, 0.006, -0.3, 0.42), hairCol, undefined, undefined, true, 0.14); add(box(headR * 1.2, headR * 0.16, headR * 0.12, 0, headY + headR * 0.66, headR * 0.86), hairCol); } // short, with a fringe
  else if (female) {
    add(capHair(1.08, 0.0, -0.32, 0.45), hairCol, undefined, undefined, true, 0.14);
    add(box(headR * 1.5, headR * 0.2, headR * 0.1, 0, headY + headR * 0.6, headR * 0.86), hairCol); // the fringe
    if (longHair) add(sph(headR * 0.95, h * (child ? 0.11 : 0.15), headR * 0.55, 0, headY - headR * 0.6 - h * 0.07, -headR * 0.45, 8, 5), hairCol, undefined, undefined, true, 0.14);
    else if (!(war && !child) && !elder) add(cyl(headR * 1.05, headR * 0.95, headR * 1.0, 0, headY + headR * 0.1, -headR * 0.1, 9), hairCol, undefined, undefined, true, 0.14); // a bob
    else add(sph(headR * 0.45, headR * 0.4, headR * 0.42, 0, headY + headR * 0.7, -headR * 0.85, 6, 4), hairCol); // a bun at the back
    if (child && !longHair) for (const s of [-1, 1]) add(sph(headR * 0.22, headR * 0.45, headR * 0.22, s * headR * 0.95, headY - headR * 0.4, -headR * 0.2, 5, 4), hairCol); // bunches
  }
  if (sideburns) for (const s of [-1, 1]) add(box(headR * 0.1, headR * 0.4, headR * 0.2, s * headR * 0.9, headY + headR * 0.12, headR * 0.1), hairCol);
  if (hat === 'sentobo' || hat === 'schoolcap') {
    const c = hat === 'schoolcap' ? 0x15171c : pick(r, D.capMan ?? [0x7b7658]);
    add(cyl(headR * 1.05, headR * 1.08, headR * 0.62, 0, headY + headR * 0.8, 0, 9), c);
    add(sph(headR * 1.05, headR * 0.2, headR * 1.05, 0, headY + headR * 0.8, 0, 9, 3), c);
    add(box(headR * 1.35, headR * 0.1, headR * 0.5, 0, headY + headR * 0.34, headR * 1.05), darken(c, 0.75)); // the peak
  } else if (hat === 'fedora') {
    const c = pick(r, [0x3b3a3f, 0x6b6558, 0x2b2b30]);
    add(cyl(headR * 0.85, headR * 1.0, headR * 0.7, 0, headY + headR * 1.2, 0, 9), c);
    add(cyl(headR * 1.6, headR * 1.6, headR * 0.06, 0, headY + headR * 0.6, 0, 12), c);
    add(cyl(headR * 1.02, headR * 1.02, headR * 0.12, 0, headY + headR * 0.78, 0, 9), darken(c, 0.6)); // the band
  } else if (hat === 'straw') {
    add(new THREE.ConeGeometry(headR * 2.2, headR * 0.9, 12).translate(0, headY + headR * 1.05, 0), 0xd6bc7a);
  } else if (hat === 'yellow') {
    add(sph(headR * 1.1, headR * 1.14, headR * 1.1, 0, headY + headR * 0.12, 0, 9, 5), 0xf2c230);
    add(box(headR * 1.5, headR * 0.1, headR * 0.5, 0, headY + headR * 0.3, headR * 1.02), 0xf2c230);
  } else if (hat === 'zukin') {
    const c = pick(r, D.cloth);
    add(capHair(1.15, -0.005, -0.2, 0.5), c); // the head cloth
    add(box(headR * 2.0, h * 0.12, headR * 0.5, 0, headY - headR * 0.9 - h * 0.02, -headR * 0.78), c); // and the hood's cape down the back
  }
  if (today && r() < 0.18 && !hat) for (const s of [-1, 1]) add(new THREE.TorusGeometry(headR * 0.26, headR * 0.03, 4, 8).translate(s * headR * 0.36, headY + headR * 0.09, headR * 0.97), 0x2a2a2e); // glasses

  // ---- arms: an upper arm and a forearm each (the forearm bends at the elbow), the sleeve, a cuff, and a hand
  const armX = sho * 0.97, armLen = h * 0.38, elbowY = shY - armLen * 0.5;
  const long2 = (suit || uniformSchool || robed || !shortSleeve);
  for (const s of [-1, 1]) {
    const jt = [s * armX, shY, 0, -s * 0.85], kn = [s * armX, elbowY, 0, -1];
    const upper = lathe([[0.0245 * S, elbowY], [0.031 * S, elbowY + armLen * 0.25], [0.036 * S, shY - 0.025 * h]], 6);
    const lower = lathe([[0.0185 * S, shY - armLen * 0.97], [0.023 * S, shY - armLen * 0.75], [0.0265 * S, elbowY]], 6);
    if (long2) { wrinkle(upper, 0.003 * S, 4, s); wrinkle(lower, 0.003 * S, 4, s + 2); }
    add(sph(0.038 * S, 0.04 * S, 0.037 * S, s * armX, shY - 0.02 * h, 0, 6, 4), top, jt); // the shoulder
    add(upper.translate(s * armX, 0, 0), top, jt, undefined, true, 0.06);
    add(lower.translate(s * armX, 0, 0), long2 ? top : skin, jt, kn);
    add(sph(0.028 * S, 0.028 * S, 0.027 * S, s * armX, elbowY, 0, 5, 3), long2 ? top : skin, jt, kn); // the elbow
    if (long2 && !robed) add(lathe([[0.02 * S, shY - armLen * 0.99], [0.0215 * S, shY - armLen * 0.94]], 6).translate(s * armX, 0, 0), suit ? WHITE : darken(top, 0.8), jt, kn); // the cuff
    add(sph(0.022 * S, 0.034 * S, 0.016 * S, s * armX, shY - armLen * 1.06, 0.004, 5, 3), skin, jt, kn); // the hand
    if (robed) add(box(h * 0.04, h * 0.3, h * 0.12, s * (armX + 0.03 * S), shY - armLen * 0.78, 0.0), darken(top, 0.9), jt, kn); // the kimono's hanging sleeve
  }

  // ---- what they carry (on the arm, so it swings with it)
  const handY = shY - armLen * 1.04;
  const rig = (g, col, side) => add(g, col, [side * armX, shY, 0, -side * 0.85], [side * armX, elbowY, 0, -1]);
  if (child && (uniformSchool || today) && r() < 0.8) {
    add(box(h * 0.18, h * 0.21, h * 0.075, 0, shY - h * 0.1, -chest * zs - h * 0.04), kind === 'girl' ? 0xb3262a : 0x20283c); // a school satchel on the back
    add(box(h * 0.185, h * 0.04, h * 0.08, 0, shY - h * 0.03, -chest * zs - h * 0.04), kind === 'girl' ? 0x8a1e22 : 0x141a2a); // its flap
  } else if (!female && !child && today && r() < 0.45) rig(box(h * 0.04, h * 0.17, h * 0.22, armX, handY - h * 0.08, 0.02), 0x1b1b1d, 1); // a briefcase
  else if (female && !child && war && r() < 0.5) rig(sph(h * 0.08, h * 0.075, h * 0.07, armX * 1.05, handY - h * 0.05, h * 0.02, 7, 5), pick(r, [0x6a7a4a, 0x7a3a3a, 0x3a4f6a]), -1); // a bundle in a cloth
  else if (female && !child && !war && r() < 0.5) rig(box(h * 0.12, h * 0.1, h * 0.04, -armX * 1.05, handY - h * 0.05, 0.03), pick(r, [0x6a3a2a, 0x1b1b1d, 0xa8845a]), -1); // a handbag
  else if (!child && war && r() < 0.25) add(box(h * 0.2, h * 0.17, h * 0.08, 0, shY - h * 0.1, -chest * zs - h * 0.045), 0x8a8466); // a knapsack on the back
  if (female && !child && r() < (today ? 0.2 : 0.12)) { // a parasol held over the head (it does not swing)
    const pc = pick(r, today ? [0xf0eadc, 0xe8a9b8, 0x2b3340, 0xc8d8e0] : [0xe9e4d6, 0xc9b38a, 0x6a7a5a]);
    add(new THREE.ConeGeometry(h * 0.22, h * 0.09, 12).translate(armX * 1.2, h * 1.07, 0), pc, undefined, undefined, false);
    add(cyl(0.008, 0.008, h * 0.45, armX * 1.2, h * 1.07, 0, 4), 0x4a3a2a, undefined, undefined, false);
  }

  const geometry = mergeGeometries(parts, false);
  const pace = elder ? 0.85 + r() * 0.2 : child ? 1.2 + r() * 0.3 : 1.25 + r() * 0.35;
  return { geometry, height: h, amp, pace, kind };
}

/** The mix of people for each moment: [kind, how many different ones]. */
const CAST = {
  before: [['man', 6], ['woman', 6], ['boy', 3], ['girl', 3], ['elderM', 2], ['elderW', 3]],
  rebuilt: [['man', 7], ['woman', 6], ['boy', 3], ['girl', 3], ['elderM', 2], ['elderW', 2]],
  today: [['man', 7], ['woman', 7], ['boy', 3], ['girl', 3], ['elderM', 2], ['elderW', 2]],
};

const STOPS = [40, 200, 360]; // where the trams wait on Aioi-dori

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
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    // the walk: a hip or shoulder swings the whole limb, and a knee or elbow bends the lower part further (the swing's own sign says when)
    const walk = `
      float walkPh() { return time * gait.z + gait.x; }
      float kneeAng() {
        float ph = walkPh();
        return knee.w > 0.0 ? max(0.0, -joint.w * cos(ph)) * 0.95 * knee.w * gait.y : knee.w * (0.2 + gait.y * (0.18 + 0.45 * max(0.0, -joint.w * sin(ph))));
      }
      float hipAng() { return joint.w * gait.y * sin(walkPh()) * 0.6; }
      vec3 rotX(vec3 v, float a) { float cs = cos(a), sn = sin(a); return vec3(v.x, v.y * cs - v.z * sn, v.y * sn + v.z * cs); }
      vec3 rotY(vec3 v, float a) { float cs = cos(a), sn = sin(a); return vec3(v.x * cs + v.z * sn, v.y, -v.x * sn + v.z * cs); }
      float twist() { return torso * gait.y * sin(walkPh()) * 0.13; }
      vec3 walkPoint(vec3 v) {
        if (knee.w != 0.0) v = knee.xyz + rotX(v - knee.xyz, kneeAng());
        if (joint.w != 0.0) v = joint.xyz + rotX(v - joint.xyz, hipAng());
        if (torso > 0.0) v = rotY(v, twist());
        return v;
      }
      vec3 walkNormal(vec3 n) {
        if (knee.w != 0.0) n = rotX(n, kneeAng());
        if (joint.w != 0.0) n = rotX(n, hipAng());
        if (torso > 0.0) n = rotY(n, twist());
        return n;
      }`;
    material.onBeforeCompile = (sh) => {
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
    for (const [kind, n] of CAST[era]) for (let i = 0; i < n; i++) this.types.push({ ...person(era, kind, ++seed * 7919 + i), kind });
    const per = Math.ceil(count / this.types.length);
    this.walkers = [];
    const R = routes(era);
    const totalWeight = R.reduce((a, q) => a + Math.hypot(q.x1 - q.x0, q.z1 - q.z0) * q.weight, 0);
    const pickRoute = () => { let t = r() * totalWeight; for (const q of R) { t -= Math.hypot(q.x1 - q.x0, q.z1 - q.z0) * q.weight; if (t <= 0) return q; } return R[0]; };
    const A = AIOI_ST;
    this.types.forEach((ty) => {
      const mesh = new THREE.InstancedMesh(ty.geometry, material, per);
      mesh.frustumCulled = false;
      const gait = new THREE.InstancedBufferAttribute(new Float32Array(per * 3), 3);
      ty.geometry.setAttribute('gait', gait);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(per * 3), 3);
      for (let i = 0; i < per; i++) {
        let w;
        const roll = r();
        const walkers = this.walkers.filter((q) => q.speed > 0);
        if (roll < 0.1) { // waiting at a tram stop, facing the road
          const sx = pick(r, STOPS), side = r() < 0.5 ? -1 : 1, route = { x0: sx + (r() - 0.5) * 7, z0: A.z + side * (9.2 + r() * 1.2), x1: 0, z1: 0, step: 0.14, spread: 0, ns: false };
          route.x1 = route.x0; route.z1 = route.z0 + 0.01;
          w = { mesh, i, route, len: 0.01, u: 0, dir: 1, lateral: 0, speed: 0, scale: 0.96 + r() * 0.08, yaw: (side > 0 ? Math.PI : 0) + (r() - 0.5) * 1.2, ph: r() * 6.28, freq: 6.2 };
        } else if (roll < 0.3 && walkers.length) { // walking together with someone already out: a pair, a mother and child, schoolmates
          const lead = pick(r, walkers);
          w = { ...lead, mesh, i, u: lead.u + (r() < 0.5 ? -1 : 1) * (0.8 + r() * 0.7), lateral: lead.lateral + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.4), speed: lead.speed * (0.97 + r() * 0.06), scale: 0.96 + r() * 0.08, ph: r() * 6.28 };
          w.u = Math.min(Math.max(w.u, 0), w.len);
        } else {
          const route = pickRoute(), len = Math.hypot(route.x1 - route.x0, route.z1 - route.z0);
          w = { mesh, i, route, len, u: r() * len, dir: r() < 0.5 ? 1 : -1, lateral: (r() - 0.5) * 2 * route.spread, speed: ty.pace * (0.85 + r() * 0.3), scale: 0.96 + r() * 0.08, yaw: 0, ph: r() * 6.28 };
          w.yaw = Math.atan2((route.x1 - route.x0) * w.dir, (route.z1 - route.z0) * w.dir);
        }
        w.freq = 6.2 + w.speed * 3.4;
        w.type = ty;
        gait.setXYZ(i, w.ph, w.speed > 0 ? ty.amp : 0, w.freq);
        const tint = 0.9 + r() * 0.2;
        mesh.setColorAt(i, new THREE.Color(tint, tint * (0.97 + r() * 0.06), tint));
        this.walkers.push(w);
      }
      mesh.instanceColor.needsUpdate = true;
      this.group.add(mesh);
    });
    this.meshes = this.group.children;
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.place(0);
  }

  /** Puts everybody where they are now (and turns them smoothly at the end of their route). */
  place(dt) {
    const t = this.time.value;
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
        y += 0.022 * (1 - Math.abs(Math.sin(t * w.freq + w.ph))); // (the body rises as the legs come together)
      }
      this.q.setFromAxisAngle(this.up, w.yaw);
      this.p.set(x, y, z);
      this.s.setScalar(w.scale);
      this.m.compose(this.p, this.q, this.s);
      w.mesh.setMatrixAt(w.i, this.m);
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }

  update(dt, t, show) {
    this.group.visible = show;
    if (!show) return;
    this.time.value = t;
    this.place(dt);
  }

  dispose() {
    for (const m of this.meshes) m.geometry.dispose();
  }
}
