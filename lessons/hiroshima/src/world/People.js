import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, AIOI_ST, EAST_STREETS, ISLAND_STREETS, BRIDGE } from './layout.js';

// The townspeople: a few dozen different Japanese men, women, children and old people for each moment (the morning of 6 August 1945, 1958, today),
// each one built in code from simple solids: head, hair, a hat or head cloth, a torso in the clothes of the time, legs and arms that swing as they
// walk, and what they carry. Wartime dress in 1945 (national uniform and cap, monpe trousers, head cloths, kimono for the older women, gaiters), the
// first years of recovery in 1958 (white shirts, suits and hats, dresses, school uniforms), today's suits, sailor uniforms and yellow school caps.
// Each person is a separate shape stamped out a few times with another build and tint; the walking is done in the vertex shader (the legs and
// arms turn about their joints), so a hundred and fifty people cost one small draw each and no animation system. Nobody is shown after the blast.
// The shapes are approximate (no drawings were used).

const pick = (r, list) => list[Math.floor(r() * list.length)];
const SKIN = [0xf1d0ae, 0xe9c19b, 0xdfb48c, 0xf4d9bd, 0xe5bb92, 0xd9a97f];
const HAIR_BLACK = [0x15120f, 0x1c1713, 0x241a14, 0x2d2118];
const HAIR_GREY = [0x8c8a86, 0xa6a39d, 0x6b6965];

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

/** A solid as a flat-shaded part: coloured, with the joint it turns about (px, py, pz) and its swing weight w (0 = it does not swing). */
function part(geo, color, joint = [0, 0, 0, 0]) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3), jt = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); jt.set(joint, i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('joint', new THREE.BufferAttribute(jt, 4));
  g.computeVertexNormals();
  return g;
}
const sph = (rx, ry, rz, x, y, z, w = 7, h = 5) => new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z);
const cyl = (rt, rb, len, x, yTop, z, sides = 7) => new THREE.CylinderGeometry(rt, rb, len, sides, 1).translate(x, yTop - len / 2, z);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const darken = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

/**
 * One person. `kind`: 'man', 'woman', 'boy', 'girl', 'elderM', 'elderW'. Faces +z, feet at y = 0. Returns {geometry, height, amp, pace}.
 * `amp` scales the swing (a kimono hardly lets the legs show), `pace` is the usual walking speed in m/s.
 */
function person(era, kind, seed) {
  const r = rng(seed), D = DRESS[era], today = era === 'today', war = era === 'before';
  const child = kind === 'boy' || kind === 'girl', elder = kind === 'elderM' || kind === 'elderW', female = kind === 'woman' || kind === 'girl' || kind === 'elderW';
  // height by sex, age and the generation (Japanese were shorter in 1945)
  const grown = { before: 0, rebuilt: 0.03, today: 0.1 }[era];
  let h = child ? (kind === 'boy' ? 1.15 + r() * 0.3 : 1.12 + r() * 0.3) : female ? 1.46 + grown * 0.9 + r() * 0.07 : 1.57 + grown + r() * 0.08;
  if (elder) h -= 0.05 + r() * 0.03;
  const kidSize = child ? Math.min(1, (h - 1.1) / 0.45) : 1; // 0 for a small child, 1 for a teenager
  const stout = 0.88 + r() * 0.3 + (elder ? 0.05 : 0);
  const skin = pick(r, SKIN);
  const hairCol = elder ? pick(r, r() < 0.7 ? HAIR_GREY : HAIR_BLACK) : today && !child && r() < 0.18 ? pick(r, [0x5a3a24, 0x7a5030, 0x3a2418]) : pick(r, HAIR_BLACK);
  const parts = [];
  const add = (g, col, joint) => parts.push(part(g, col, joint));
  const hipY = 0.52 * h, shY = 0.81 * h, headR = h * (child ? 0.085 - 0.012 * kidSize : 0.066), headY = h - headR * 1.12;
  const wTor = (female ? 0.098 : 0.115) * h * stout, wHip = (female ? 0.104 : 0.1) * h * stout;
  const robed = (kind === 'woman' || kind === 'elderW') && ((!today && r() < (war ? 0.28 : 0.2)) || (today && r() < 0.05));
  let top, leg;
  if (female) { top = pick(r, child ? D.girlTop : D.womanTop); leg = pick(r, child ? D.girlLeg : D.womanLeg); } else { top = pick(r, child ? D.boyTop : D.manTop); leg = pick(r, child ? D.boyLeg : D.manLeg); }
  let uniformSchool = false;
  if (child && era !== 'before' && r() < 0.7) uniformSchool = true;
  if (today && child && kind === 'girl') { top = 0xf4f4f0; leg = 0x20283c; }
  if (era === 'rebuilt' && child) { top = kind === 'girl' ? 0xf2efe6 : 0xf2efe6; leg = 0x1f2a3a; }
  const shortSleeve = today || (war && r() < 0.6) || r() < 0.5;
  const sleeveCol = top;
  let amp = 1;

  // ---- legs: a thigh-to-ankle post each, and a shoe
  const legX = wHip * 0.55, legR = h * 0.041 * stout;
  if (robed) {
    amp = 0.3;
  } else {
    for (const s of [-1, 1]) {
      const jt = [s * legX, hipY, 0, s];
      const skirt = female && !war && (today || era === 'rebuilt') && (child ? kind === 'girl' : r() < 0.6);
      const bare = skirt || (child && !war && r() < 0.5 && !uniformSchool) || (today && kind === 'boy' && r() < 0.5);
      add(cyl(legR, legR * 0.65, hipY - 0.03, s * legX, hipY, 0, 6), bare ? skin : leg, jt);
      if (war && !female && !child && r() < 0.65) add(cyl(legR * 0.8, legR * 0.62, h * 0.2, s * legX, h * 0.24, 0, 6), 0xa49a74, jt); // wound gaiters
      const shoe = war ? pick(r, [0x2a231d, 0x6b5a3e, 0xd0c5a0]) : today ? pick(r, [0x1b1b1d, 0xf0f0ec, 0x4a4a52, 0x8a2a2a]) : pick(r, [0x1b1b1d, 0x3a2a1e]);
      add(box(h * 0.036, h * 0.025, h * 0.095, s * legX, h * 0.0125, h * 0.022), shoe, jt);
    }
  }

  // ---- the lower garment: skirt, robe, or short coat tails
  const skirtOn = !robed && female && (today || era === 'rebuilt') && (child ? kind === 'girl' : r() < 0.6);
  if (robed) {
    const kc = pick(r, D.kimono);
    add(cyl(wTor * 0.82, wHip * 1.12, hipY + h * 0.2, 0, shY - 0.02, 0, 9).scale(1, 1, 0.78), kc); // the long robe, from the chest to the ankles
    add(cyl(wTor * 0.85, wTor * 0.85, h * 0.09, 0, shY - h * 0.1, 0, 9).scale(1, 1, 0.9), pick(r, D.obi)); // the obi round the waist
    add(box(h * 0.04, h * 0.05, wTor * 0.4, 0, shY - h * 0.1, -wTor * 0.7), darken(pick(r, D.obi), 0.9)); // its bow at the back
    for (const s of [-1, 1]) add(box(h * 0.05, h * 0.03, h * 0.07, s * wHip * 0.35, h * 0.015, h * 0.025), 0xe8e2d0); // white tabi socks and sandals
    top = kc;
  } else if (skirtOn) {
    const sc = uniformSchool ? 0x20283c : pick(r, D.womanLeg);
    add(cyl(wHip * 0.95, wHip * (1.15 + r() * 0.25), h * (0.2 + r() * 0.08), 0, hipY + h * 0.03, 0, 8).scale(1, 1, 0.85), sc);
  }

  // ---- the torso
  if (!robed) {
    const torso = cyl(wTor, wHip * 0.95, shY - hipY + h * 0.03, 0, shY + h * 0.015, 0, 8).scale(1, 1, 0.6 + 0.06 * stout);
    add(torso, top);
    if (war && !female && !child && (top === 0x8a8466 || top === 0x7b7658 || top === 0x908a6c)) { // the national uniform: a stand collar and a belt
      add(box(wTor * 1.1, h * 0.012, wTor * 0.7, 0, hipY + h * 0.035, 0), 0x3a2f22);
    }
    if (female && war && !child) add(cyl(wHip * 1.0, wHip * 1.0, h * 0.2, 0, hipY + h * 0.04, 0, 8).scale(1, 1, 0.8), leg); // the monpe's gathered top over the hips
    if (uniformSchool && kind === 'girl') { // the sailor collar and ribbon
      add(box(wTor * 1.5, h * 0.012, wTor * 0.95, 0, shY, 0.002), 0x20283c);
      add(box(h * 0.04, h * 0.03, h * 0.012, 0, shY - h * 0.05, wTor * 0.56), 0xc73a3a);
    }
    if (!female && !child && today && r() < 0.5) add(box(h * 0.018, h * 0.15, h * 0.012, 0, shY - h * 0.1, wTor * 0.6), pick(r, [0xb23a3a, 0x2e5d8a, 0x3a3d46, 0x6a8a3a])); // a tie
  }

  // ---- the neck and head
  add(cyl(headR * 0.42, headR * 0.5, h * 0.05, 0, shY + h * 0.05, 0, 6), skin);
  add(sph(headR * 0.92, headR * 1.15, headR * 1.0, 0, headY, 0, 8, 6), skin);
  add(sph(headR * 0.12, headR * 0.12, headR * 0.1, 0, headY - headR * 0.1, headR * 0.95, 4, 3), darken(skin, 0.92)); // the nose
  for (const s of [-1, 1]) add(sph(headR * 0.1, headR * 0.075, headR * 0.05, s * headR * 0.36, headY + headR * 0.08, headR * 0.9, 4, 3), 0x1a1512); // the eyes

  // ---- hair and headwear
  const capHair = (scale, drop, tilt, thetaLen = 0.55) => {
    const g = new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI * thetaLen).scale(headR * 0.98 * scale, headR * 1.18 * scale, headR * 1.04 * scale).rotateX(tilt).translate(0, headY + drop, 0);
    return g;
  };
  let hat = null;
  if (kind === 'man' || kind === 'elderM') {
    if (war && r() < 0.5) hat = 'sentobo';
    else if (era === 'rebuilt' && r() < 0.32) hat = 'fedora';
    else if (r() < 0.07 && !today) hat = 'straw';
  } else if (kind === 'woman' || kind === 'elderW') {
    if (war && !robed && r() < 0.7) hat = 'zukin';
    else if (war && r() < 0.3) hat = 'zukin';
    else if (!war && r() < 0.1) hat = 'straw';
  } else if (kind === 'boy' || kind === 'girl') {
    if (war && kind === 'boy' && r() < 0.6) hat = 'sentobo';
    else if (war && kind === 'girl' && r() < 0.5) hat = 'zukin';
    else if (era === 'rebuilt' && kind === 'boy' && r() < 0.5) hat = 'schoolcap';
    else if (today && kidSize < 0.4) hat = 'yellow';
  }
  // the hair itself
  const longHair = female && (today ? r() < 0.6 : child ? r() < 0.5 : false);
  if (kind === 'boy' || (kind === 'man' && war) || (kind === 'elderM' && war)) add(capHair(1.03, 0.0, -0.22, 0.4), kind === 'boy' && war ? darken(hairCol, 1.6) : hairCol); // cropped close
  else if (kind === 'elderM') add(capHair(1.02, -0.01, -0.12, 0.36), hairCol); // thinning
  else if (kind === 'man') { add(capHair(1.06, 0.006, -0.3, 0.42), hairCol); add(box(headR * 0.5, headR * 0.12, headR * 0.1, 0, headY + headR * 0.78, headR * 0.82), hairCol); } // short, with a fringe
  else if (female) {
    add(capHair(1.08, 0.0, -0.32, 0.45), hairCol);
    if (longHair) add(sph(headR * 0.95, h * (child ? 0.11 : 0.15), headR * 0.55, 0, headY - headR * 0.6 - h * 0.07, -headR * 0.45, 7, 5), hairCol);
    else if (!(war && !child) && !elder) add(cyl(headR * 1.05, headR * 0.95, headR * 1.0, 0, headY + headR * 0.1, -headR * 0.1, 8), hairCol); // a bob
    else add(sph(headR * 0.42, headR * 0.38, headR * 0.4, 0, headY + headR * 0.7, -headR * 0.85, 5, 4), hairCol); // a bun at the back
    if (child && !longHair) for (const s of [-1, 1]) add(sph(headR * 0.22, headR * 0.45, headR * 0.22, s * headR * 0.95, headY - headR * 0.4, -headR * 0.2, 4, 3), hairCol); // bunches
  }
  if (hat === 'sentobo' || hat === 'schoolcap') {
    const c = hat === 'schoolcap' ? 0x15171c : pick(r, D.capMan ?? [0x7b7658]);
    add(cyl(headR * 1.06, headR * 1.04, headR * 0.6, 0, headY + headR * 0.78, 0, 8), c);
    add(box(headR * 1.35, headR * 0.1, headR * 0.5, 0, headY + headR * 0.34, headR * 1.05), darken(c, 0.8)); // the peak
  } else if (hat === 'fedora') {
    const c = pick(r, [0x3b3a3f, 0x6b6558, 0x2b2b30]);
    add(cyl(headR * 0.85, headR * 1.0, headR * 0.7, 0, headY + headR * 1.18, 0, 8), c);
    add(cyl(headR * 1.55, headR * 1.55, headR * 0.06, 0, headY + headR * 0.58, 0, 10), c);
  } else if (hat === 'straw') {
    add(new THREE.ConeGeometry(headR * 2.1, headR * 0.9, 10).translate(0, headY + headR * 1.05, 0), 0xd6bc7a);
  } else if (hat === 'yellow') {
    add(sph(headR * 1.08, headR * 1.12, headR * 1.08, 0, headY + headR * 0.12, 0, 8, 5), 0xf2c230);
    add(box(headR * 1.5, headR * 0.1, headR * 0.5, 0, headY + headR * 0.28, headR * 1.0), 0xf2c230);
  } else if (hat === 'zukin') {
    const c = pick(r, D.cloth);
    add(capHair(1.14, -0.005, -0.2, 0.5), c); // the head cloth
    add(box(headR * 2.0, h * 0.12, headR * 0.5, 0, headY - headR * 0.9 - h * 0.02, -headR * 0.75), c); // and the hood's cape down the back
  }

  // ---- arms: a sleeve and a bare lower arm each, swinging against the leg on the same side
  const armR = h * 0.024 * stout, armX = wTor + armR * 0.7, armLen = h * 0.38;
  for (const s of [-1, 1]) {
    const jt = [s * armX, shY, 0, -s * 0.85];
    const longSleeve = !shortSleeve || robed;
    add(cyl(armR * 1.1, armR * 1.02, longSleeve ? armLen * 0.95 : armLen * 0.45, s * armX, shY, 0, 6), robed ? top : sleeveCol, jt);
    if (!longSleeve) add(cyl(armR * 0.9, armR * 0.72, armLen * 0.55, s * armX, shY - armLen * 0.45, 0, 6), skin, jt);
    add(sph(armR * 0.95, armR * 1.2, armR * 0.8, s * armX, shY - armLen * 1.0, 0, 5, 4), skin, jt);
  }

  // ---- what they carry (on the arm, so it swings with it)
  const carryX = armX, handY = shY - armLen * 1.02;
  const rig = (g, col, side) => add(g, col, [side * carryX, shY, 0, -side * 0.85]);
  if (child && (uniformSchool || today) && r() < 0.8) add(box(h * 0.17, h * 0.2, h * 0.07, 0, shY - h * 0.1, -wTor * 0.6 - h * 0.035), kind === 'girl' ? 0xb3262a : 0x20283c); // a school satchel on the back
  else if (!female && !child && today && r() < 0.45) rig(box(h * 0.04, h * 0.17, h * 0.22, carryX, handY - h * 0.08, 0.02), 0x1b1b1d, 1); // a briefcase
  else if (female && !child && war && r() < 0.5) rig(sph(h * 0.075, h * 0.075, h * 0.07, carryX * 1.05, handY - h * 0.05, h * 0.02, 6, 4), pick(r, [0x6a7a4a, 0x7a3a3a, 0x3a4f6a]), -1); // a bundle in a cloth
  else if (female && !child && !war && r() < 0.5) rig(box(h * 0.12, h * 0.1, h * 0.04, -carryX * 1.05, handY - h * 0.05, 0.03), pick(r, [0x6a3a2a, 0x1b1b1d, 0xa8845a]), -1); // a handbag
  else if (!child && war && r() < 0.25) add(box(h * 0.2, h * 0.17, h * 0.08, 0, shY - h * 0.1, -wTor * 0.6 - h * 0.04), 0x8a8466); // a knapsack on the back
  if (female && !child && r() < (today ? 0.2 : 0.12)) { // a parasol held over the head, a fixed one (it does not swing)
    const pc = pick(r, today ? [0xf0eadc, 0xe8a9b8, 0x2b3340, 0xc8d8e0] : [0xe9e4d6, 0xc9b38a, 0x6a7a5a]);
    parts.push(part(new THREE.ConeGeometry(h * 0.22, h * 0.09, 10).translate(carryX * 1.2, h * 1.07, 0), pc));
    parts.push(part(cyl(0.008, 0.008, h * 0.45, carryX * 1.2, h * 1.07, 0, 4), 0x4a3a2a));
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
    material.onBeforeCompile = (sh) => {
      sh.uniforms.time = this.time;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 joint; attribute vec3 gait; uniform float time;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (joint.w != 0.0) {
          float sw = joint.w * gait.y * sin(time * gait.z + gait.x) * 0.6;
          vec3 q = transformed - joint.xyz;
          float cs = cos(sw), sn = sin(sw);
          transformed = joint.xyz + vec3(q.x, q.y * cs - q.z * sn, q.y * sn + q.z * cs);
        }`);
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
    this.types.forEach((ty) => {
      const mesh = new THREE.InstancedMesh(ty.geometry, material, per);
      mesh.frustumCulled = false;
      const gait = new THREE.InstancedBufferAttribute(new Float32Array(per * 3), 3);
      ty.geometry.setAttribute('gait', gait);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(per * 3), 3);
      for (let i = 0; i < per; i++) {
        const route = pickRoute(), len = Math.hypot(route.x1 - route.x0, route.z1 - route.z0);
        const standing = r() < 0.12;
        const w = { mesh, i, route, len, u: r() * len, dir: r() < 0.5 ? 1 : -1, lateral: (r() - 0.5) * 2 * route.spread, speed: standing ? 0 : ty.pace * (0.85 + r() * 0.3), scale: 0.96 + r() * 0.08, yaw: r() * 6.28, ph: r() * 6.28, amp: ty.amp };
        gait.setXYZ(i, w.ph, standing ? 0 : ty.amp, 6.2 + w.speed * 3.4);
        const tint = 0.88 + r() * 0.24;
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

  /** Puts everybody where they are now. */
  place(dt) {
    for (const w of this.walkers) {
      const q = w.route, t = w.u / w.len;
      w.u += w.dir * w.speed * dt;
      if (w.u > w.len) { w.u = w.len; w.dir = -1; } else if (w.u < 0) { w.u = 0; w.dir = 1; }
      const dx = (q.x1 - q.x0) / w.len, dz = (q.z1 - q.z0) / w.len;
      const side = q.ns ? [1, 0] : [0, 1]; // across the pavement
      const x = q.x0 + dx * w.u + side[0] * w.lateral, z = q.z0 + dz * w.u + side[1] * w.lateral;
      let y = q.step;
      if (q.gaps && q.gaps.some(([a, b]) => x > a - 0.2 && x < b + 0.2)) y = 0.02; // (crossing a street)
      if (w.speed > 0) w.yaw = Math.atan2(dx * w.dir, dz * w.dir);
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
