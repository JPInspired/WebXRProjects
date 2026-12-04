import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './layout.js';

// The street furniture in more detail: poles with insulators and braces, pillar post boxes, street lamps with curved arms, traffic lights with
// lenses and visors, vending machines with lit fronts, tram-stop signs and shelters, litter bins. Shapes are approximate (no drawings used).

const flat = (g) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const a of ['uv', 'uv1']) n.deleteAttribute(a);
  return n;
};
export const merge = (list) => mergeGeometries(list.map(flat), false);

/** A utility pole 7 m tall (foot at y = 0, cross-arm along x, wires at 6.45 m, x = ±0.65): a tapered pole, two arms with braces, insulators, step bolts. */
export function utilityPoleGeometry() {
  const parts = [
    new THREE.CylinderGeometry(0.1, 0.16, 7, 8).translate(0, 3.5, 0),
    new THREE.CylinderGeometry(0.2, 0.2, 0.25, 8).translate(0, 0.12, 0), // the concrete foot
    new THREE.BoxGeometry(1.7, 0.11, 0.11).translate(0, 6.5, 0),
    new THREE.BoxGeometry(1.1, 0.1, 0.1).translate(0, 5.85, 0),
  ];
  for (const s of [-1, 1]) {
    const b = new THREE.BoxGeometry(0.06, 0.06, 0.8).rotateY(s * 0.75).translate(s * 0.3, 6.22, 0);
    parts.push(b);
    for (const x of [0.65, 0.3]) parts.push(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 6).translate(s * x, 6.63, 0)); // insulators on the top arm
    parts.push(new THREE.CylinderGeometry(0.035, 0.05, 0.14, 6).translate(s * 0.45, 5.97, 0));
  }
  parts.push(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 10).translate(0.34, 5.35, 0), new THREE.CylinderGeometry(0.24, 0.24, 0.05, 10).translate(0.34, 5.73, 0), new THREE.CylinderGeometry(0.24, 0.24, 0.05, 10).translate(0.34, 4.99, 0)); // the pole transformer, a can with lid and base
  parts.push(new THREE.BoxGeometry(0.03, 0.4, 0.2).translate(0.1, 5.35, 0), new THREE.BoxGeometry(0.2, 0.28, 0.02).translate(0, 3.0, 0.15)); // its bracket, and the pole's number plate
  parts.push(new THREE.CylinderGeometry(0.012, 0.012, 5.6, 4).rotateZ(0.42).translate(1.05, 3.1, 0)); // a stay wire down to the ground
  for (const s of [-1, 1]) parts.push(new THREE.TorusGeometry(0.06, 0.012, 4, 8).translate(s * 0.45, 5.9, 0)); // telephone line rings
  for (let y = 2.2; y < 5.5; y += 0.4) parts.push(new THREE.BoxGeometry(0.12, 0.03, 0.03).translate(0, y, 0.14 * (Math.floor(y * 2.5) % 2 ? 1 : -1))); // the step bolts
  return merge(parts);
}

/** The same pole from far away (about 30 triangles): a thin square-section pole and the two arms, every part slightly inside the near pole's, so the near one covers it when both are drawn. */
export function utilityPoleFarGeometry() {
  return merge([
    new THREE.CylinderGeometry(0.07, 0.11, 7, 4, 1, true).rotateY(Math.PI / 4).translate(0, 3.5, 0),
    new THREE.BoxGeometry(1.66, 0.08, 0.08).translate(0, 6.5, 0),
    new THREE.BoxGeometry(1.06, 0.08, 0.08).translate(0, 5.85, 0),
  ]);
}

/** The red pillar post box: a round column on a base ring, a rolled neck and a domed cap, with a hood over the posting slot. About 1.4 m tall. */
export function postBoxGeometry() {
  const prof = [[0, 0], [0.31, 0], [0.31, 0.08], [0.27, 0.1], [0.27, 0.98], [0.3, 1.03], [0.3, 1.13], [0.27, 1.19], [0.2, 1.29], [0.1, 1.35], [0, 1.37]].map(([r, y]) => new THREE.Vector2(r, y));
  return merge([
    new THREE.LatheGeometry(prof, 14),
    new THREE.BoxGeometry(0.4, 0.07, 0.14).translate(0, 0.93, 0.3), // the hood over the slot
    new THREE.BoxGeometry(0.38, 0.4, 0.04).translate(0, 0.45, 0.27), // the collection door
  ]);
}

/** A street lamp standard: [pole geometry, head geometry]. The arm reaches out over the road along z by `reach` toward -side. */
export function lampStandard(x, z, h, side, modern) {
  const dir = -side;
  const pole = [
    new THREE.CylinderGeometry(0.07, 0.12, h, 8).translate(x, h / 2, z),
    new THREE.CylinderGeometry(0.17, 0.17, 0.4, 8).translate(x, 0.2, z), // the base
  ];
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(x, h - 0.3, z), new THREE.Vector3(x, h + 0.2, z + dir * 0.35), new THREE.Vector3(x, h + 0.38, z + dir * 1.0), new THREE.Vector3(x, h + 0.3, z + dir * 1.7),
  ]);
  pole.push(new THREE.TubeGeometry(curve, 10, 0.045, 6));
  const head = [new THREE.SphereGeometry(0.4, 10, 6).scale(0.55, 0.2, 1.25).translate(x, h + 0.22, z + dir * 1.9)];
  if (modern) head.push(new THREE.BoxGeometry(0.3, 0.05, 0.7).translate(x, h + 0.08, z + dir * 1.9)); // (the flat lens of a modern lamp)
  return [pole, head];
}

/** A traffic signal on a mast at (x, z): [mast geometries, case geometries, red lens, amber lens, green lens, pedestrian box]. */
export function trafficSignal(x, z, facing) {
  const mast = [new THREE.CylinderGeometry(0.06, 0.09, 4.4, 8).translate(x, 2.2, z), new THREE.CylinderGeometry(0.13, 0.13, 0.3, 8).translate(x, 0.15, z)];
  const caseG = [new THREE.BoxGeometry(0.3, 0.95, 0.26).translate(x, 4.35, z + facing * 0.2)];
  const lens = (y, r) => new THREE.CylinderGeometry(r, r, 0.04, 10).rotateX(Math.PI / 2).translate(x, y, z + facing * 0.34);
  const red = [lens(4.65, 0.1)], amber = [lens(4.35, 0.1)], green = [lens(4.05, 0.1)];
  for (const y of [4.65, 4.35, 4.05]) caseG.push(new THREE.BoxGeometry(0.26, 0.04, 0.14).translate(x, y + 0.13, z + facing * 0.36)); // the visors
  const ped = [new THREE.BoxGeometry(0.28, 0.4, 0.14).translate(x, 2.7, z + facing * 0.12)];
  return { mast, caseG, red, amber, green, ped };
}

/** A tram-stop shelter (today and 1958): a flat roof on four posts, a glass back, a bench. 5 m long (x), 1.5 m deep (z, open to +z). */
export function shelterGeometries() {
  const frame = [new THREE.BoxGeometry(5.2, 0.12, 1.9).translate(0, 2.6, 0)];
  for (const x of [-2.5, 2.5]) for (const z of [-0.8, 0.8]) frame.push(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6).translate(x, 1.3, z));
  frame.push(new THREE.BoxGeometry(5, 0.06, 0.06).translate(0, 0.9, -0.8), new THREE.BoxGeometry(5, 0.06, 0.06).translate(0, 2.4, -0.8), new THREE.BoxGeometry(5, 0.08, 0.5).translate(0, 0.5, -0.5));
  for (let i = 1; i < 4; i++) frame.push(new THREE.BoxGeometry(0.05, 1.5, 0.05).translate(-2.5 + i * 1.25, 1.65, -0.8));
  const glass = [new THREE.BoxGeometry(5, 1.5, 0.03).translate(0, 1.65, -0.8)];
  return { frame, glass };
}

/** A litter bin with a domed lid. */
export function binGeometry() {
  return merge([new THREE.CylinderGeometry(0.28, 0.24, 0.8, 10).translate(0, 0.4, 0), new THREE.SphereGeometry(0.29, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.8, 0)]);
}

/** The lit front of a drinks vending machine: a glowing panel with rows of cans and bottles, a price strip, buttons and a coin slot (128 × 256). */
export function vendingTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  const r = rng(55);
  g.fillStyle = '#f4f2ea';
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = '#e9edf0';
  g.fillRect(8, 10, 84, 162);
  const cols = ['#c8322a', '#2d68b0', '#2e8b57', '#e8a317', '#7b4a9e', '#d8d8d8', '#3a3a3a', '#e0707a'];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 6; i++) {
      const x = 12 + i * 13.5, y = 18 + row * 40, col = cols[Math.floor(r() * cols.length)];
      g.fillStyle = col;
      g.fillRect(x, y + (row % 2 ? 0 : 6), 9, row % 2 ? 26 : 20);
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.fillRect(x + 1, y + (row % 2 ? 2 : 8), 2, row % 2 ? 22 : 16);
    }
    g.fillStyle = '#9aa3a8';
    g.fillRect(8, 48 + row * 40 - 4, 84, 2);
  }
  g.fillStyle = '#d4d0c4';
  g.fillRect(98, 10, 22, 162);
  for (let row = 0; row < 8; row++) { g.fillStyle = '#e04030'; g.fillRect(102, 18 + row * 18, 14, 8); g.fillStyle = '#222'; g.fillRect(104, 28 + row * 18, 10, 3); }
  g.fillStyle = '#1b1b1d';
  g.fillRect(8, 184, 84, 40);
  g.fillStyle = '#8a8d90';
  g.fillRect(98, 184, 22, 14);
  g.fillStyle = '#222';
  g.fillRect(104, 190, 10, 2);
  g.fillStyle = '#c8322a';
  g.fillRect(0, 238, 128, 18);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
