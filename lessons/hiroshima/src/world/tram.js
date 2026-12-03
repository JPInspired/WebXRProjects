import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A tram car, built in code. Hiroshima's streetcars ran along Aioi-dori and over the Aioi Bridge: in 1945 short wooden cars with an arched
// roof, rounded ends, a row of small windows and a door near one end; in 1958 a little longer; today the long low-floor car. The shapes are
// approximate (no drawings were used); the colours follow the lesson's earlier look.

const cache = {};
const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

/** One flat quad facing +x or -x (`dir`), at x, across z0..z1 and up y0..y1. */
function endQuad(x, dir, z0, z1, y0, y1) {
  const g = new THREE.BufferGeometry();
  const [a, b] = dir > 0 ? [z1, z0] : [z0, z1]; // (seen from +x the left is +z)
  g.setAttribute('position', new THREE.Float32BufferAttribute([x, y0, a, x, y0, b, x, y1, b, x, y0, a, x, y1, b, x, y1, a], 3));
  g.computeVertexNormals();
  return g;
}

/** One flat quad on a side of the car (facing +z or -z), at z, along x0..x1 and up y0..y1. */
function sideQuad(z, dir, x0, x1, y0, y1) {
  const g = new THREE.BufferGeometry();
  const [a, b] = dir > 0 ? [x0, x1] : [x1, x0];
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, y0, z, b, y0, z, b, y1, z, a, y0, z, b, y1, z, a, y1, z], 3));
  g.computeVertexNormals();
  return g;
}

function extrude(shape, length) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2, curveSegments: 10 });
  g.deleteAttribute('uv');
  g.rotateY(-Math.PI / 2);
  g.translate(length / 2, 0, 0);
  return g;
}

/** The car as a Group, long axis along x, wheels on y = 0. `era`: 'before', 'after' (burnt out), 'rebuilt', 'today'. */
export function tramCar(era) {
  const modern = era === 'today', burnt = era === 'after';
  const L = modern ? 26 : era === 'rebuilt' ? 13 : 11.5;
  const lowerColour = modern ? 0xd9dde3 : era === 'rebuilt' ? 0x3f7a57 : burnt ? 0x231d1a : 0x4c6b4f;
  const upperColour = modern ? 0x2f6fb0 : burnt ? 0x2b2522 : 0xd9cfb0;
  const M = (cache[era] ??= {
    lower: lambert(lowerColour),
    upper: lambert(upperColour),
    dark: lambert(burnt ? 0x0e0c0b : 0x2a2825),
    glass: lambert(burnt ? 0x050505 : modern ? 0x35485a : 0x2a3846),
    frame: lambert(burnt ? 0x1a1614 : modern ? 0xcfd3d8 : 0xe6dcc0),
    lamp: new THREE.MeshBasicMaterial({ color: burnt ? 0x111111 : 0xfff0c4 }),
    steel: lambert(0x3a3a3d),
    band: lambert(modern ? 0x3f9a5a : burnt ? 0x1a1614 : era === 'rebuilt' ? 0xe8e2cc : 0xb9382c),
    wire: lambert(0x1a1a1a),
  });
  const parts = { lower: [], upper: [], dark: [], glass: [], frame: [], lamp: [], steel: [], band: [], wire: [] };

  // the body: a lower box, then the window band and the arched roof, both with rounded ends
  const lower = new THREE.Shape();
  lower.moveTo(-1.12, 0.55); lower.lineTo(1.12, 0.55); lower.lineTo(1.15, 1.5); lower.lineTo(-1.15, 1.5); lower.closePath();
  parts.lower.push(extrude(lower, L - 0.24));
  const upper = new THREE.Shape();
  upper.moveTo(-1.15, 1.5); upper.lineTo(1.15, 1.5); upper.lineTo(1.1, 2.35);
  upper.quadraticCurveTo(1.1, 3.05, 0, 3.12); upper.quadraticCurveTo(-1.1, 3.05, -1.1, 2.35); upper.closePath();
  parts.upper.push(extrude(upper, L - 0.24));

  // the side windows, each a pale frame with dark glass in it, with a door (or two) left bare
  const doors = modern ? [-L * 0.25, L * 0.25] : [L / 2 - 2.0];
  const win = modern ? 1.25 : 0.88, pitch = modern ? 1.45 : 1.08;
  const zs = 1.235;
  for (const dir of [1, -1]) {
    for (let x = -L / 2 + 1.5; x < L / 2 - 1.0; x += pitch) {
      if (doors.some((d) => Math.abs(x - d) < (modern ? 1.5 : 1.2))) continue;
      parts.frame.push(sideQuad(dir * zs, dir, x - win / 2 - 0.05, x + win / 2 + 0.05, 1.56, 2.32));
      parts.glass.push(sideQuad(dir * (zs + 0.008), dir, x - win / 2, x + win / 2, 1.61, 2.27));
    }
    for (const d of doors) { // the doorway: a frame, and glass in the upper half
      const half = modern ? 0.65 : 0.55;
      parts.dark.push(sideQuad(dir * (zs + 0.004), dir, d - half - 0.06, d + half + 0.06, 0.62, 2.34));
      parts.glass.push(sideQuad(dir * (zs + 0.012), dir, d - half, d + half, 1.2, 2.28));
      parts.frame.push(sideQuad(dir * (zs + 0.008), dir, d - half, d + half, 0.7, 1.16));
      parts.steel.push(new THREE.BoxGeometry(1.2, 0.05, 0.3).translate(d, 0.5, dir * 1.3)); // the step
    }
    // the livery stripe, a lettering board and the roof gutter, all along the side
    parts.band.push(new THREE.BoxGeometry(L - 0.35, modern ? 0.16 : 0.12, 0.03).translate(0, modern ? 0.95 : 1.32, dir * 1.165));
    parts.band.push(new THREE.BoxGeometry(L - 0.4, 0.05, 0.05).translate(0, 2.43, dir * 1.13));
    parts.frame.push(new THREE.BoxGeometry(1.1, 0.26, 0.02).translate(-L * 0.18, 1.0, dir * 1.17)); // the company name board
    for (let x = -L / 2 + 1.5; x < L / 2 - 1.0; x += pitch) { // a sash bar across each window, and the pillars between
      if (doors.some((d) => Math.abs(x - d) < (modern ? 1.5 : 1.2))) continue;
      parts.frame.push(new THREE.BoxGeometry(win, 0.035, 0.03).translate(x, 2.02, dir * (zs + 0.02)));
      parts.dark.push(new THREE.BoxGeometry(0.04, 0.72, 0.03).translate(x, 1.94, dir * (zs + 0.02)));
    }
    for (const d of doors) for (const sx of [-1, 1]) parts.steel.push(new THREE.CylinderGeometry(0.022, 0.022, 1.5, 6).translate(d + sx * (modern ? 0.72 : 0.62), 1.4, dir * 1.28)); // the handrails each side of the door
    for (const bx of modern ? [-L * 0.36, 0, L * 0.36] : [-L * 0.3, L * 0.3]) for (const ax of [-0.85, 0.85]) parts.dark.push(new THREE.BoxGeometry(0.3, 0.08, 0.04).translate(bx + ax * 0.55, 0.36, dir * 0.83)); // brake blocks
    // the waist rail along the side
    parts.frame.push(new THREE.BoxGeometry(L - 0.3, 0.07, 0.04).translate(0, 1.5, dir * 1.2));
  }

  // the ends: the windscreen (two panes), the destination board, a headlight, the fender and the coupling
  for (const dir of [1, -1]) {
    const x = dir * (L / 2 + 0.125);
    for (const [z0, z1] of [[-0.95, -0.05], [0.05, 0.95]]) {
      parts.frame.push(endQuad(x + dir * 0.004, dir, z0 - 0.05, z1 + 0.05, 1.5, 2.42));
      parts.glass.push(endQuad(x + dir * 0.008, dir, z0, z1, 1.55, 2.37));
    }
    parts.frame.push(new THREE.BoxGeometry(0.06, 0.3, 1.0).translate(dir * (L / 2 + 0.17), 2.7, 0));
    parts.lamp.push(new THREE.SphereGeometry(0.14, 10, 8).translate(dir * (L / 2 + 0.2), 1.1, 0));
    parts.steel.push(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 12).rotateZ(Math.PI / 2).translate(dir * (L / 2 + 0.17), 1.1, 0)); // the rim round the headlamp
    parts.lamp.push(new THREE.SphereGeometry(0.07, 6, 5).translate(dir * (L / 2 + 0.16), 2.6, 0.62), new THREE.SphereGeometry(0.07, 6, 5).translate(dir * (L / 2 + 0.16), 2.6, -0.62)); // the marker lamps
    parts.band.push(new THREE.BoxGeometry(0.03, 0.14, 0.5).translate(dir * (L / 2 + 0.16), 0.85, 0)); // the number plate
    for (let k = -3; k <= 3; k++) parts.steel.push(new THREE.BoxGeometry(0.03, 0.34, 0.03).rotateZ(dir * 0.35).translate(dir * (L / 2 + 0.62), 0.36, k * 0.27)); // the lifeguard fender: a slanted cage of bars
    parts.steel.push(new THREE.BoxGeometry(0.04, 0.04, 2.0).translate(dir * (L / 2 + 0.74), 0.5, 0), new THREE.BoxGeometry(0.04, 0.04, 2.0).translate(dir * (L / 2 + 0.52), 0.2, 0));
    parts.dark.push(new THREE.BoxGeometry(0.5, 0.22, 2.0).translate(dir * (L / 2 + 0.3), 0.42, 0));
    parts.steel.push(new THREE.BoxGeometry(0.5, 0.1, 0.12).translate(dir * (L / 2 + 0.6), 0.62, 0));
  }

  // the underframe and the two trucks: four wheels on each
  parts.dark.push(new THREE.BoxGeometry(L - 0.5, 0.16, 1.75).translate(0, 0.5, 0));
  for (const bx of modern ? [-L * 0.36, 0, L * 0.36] : [-L * 0.3, L * 0.3]) {
    parts.dark.push(new THREE.BoxGeometry(2.6, 0.14, 1.5).translate(bx, 0.36, 0));
    for (const ax of [-0.85, 0.85]) for (const z of [-0.72, 0.72]) {
      parts.steel.push(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 18).rotateX(Math.PI / 2).translate(bx + ax, 0.36, z));
      parts.dark.push(new THREE.CylinderGeometry(0.4, 0.4, 0.025, 18).rotateX(Math.PI / 2).translate(bx + ax, 0.36, z + Math.sign(z) * -0.04)); // the flange on the inner face
      parts.dark.push(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 8).rotateX(Math.PI / 2).translate(bx + ax, 0.36, z + Math.sign(z) * 0.02)); // the hub
    }
  }
  // the roof: ventilators along the top, and the base of the trolley pole
  for (let x = -L / 2 + 1.5; x < L / 2 - 1; x += 2.4) parts.dark.push(new THREE.BoxGeometry(0.28, 0.09, 0.55).translate(x, 3.14, 0));
  parts.dark.push(new THREE.BoxGeometry(0.5, 0.14, 0.5).translate(-L / 4, 3.16, 0));
  if (!burnt) {
    if (modern) { // a pantograph: a diamond frame and a collector bar up to the wire
      const px = -L / 4;
      for (const sx of [-1, 1]) {
        parts.steel.push(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6).rotateZ(sx * 0.6).translate(px + sx * 0.0, 3.9, 0.35), new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6).rotateZ(-sx * 0.6).translate(px, 3.9, -0.35));
      }
      parts.steel.push(new THREE.BoxGeometry(0.1, 0.06, 1.7).translate(px, 4.8, 0));
    } else { // a trolley pole, with its wheel at the top and a rope down to the rear
      parts.steel.push(new THREE.CylinderGeometry(0.025, 0.025, 3.55, 6).rotateZ(0.45).translate(-L / 4 - 0.78, 4.8, 0)); // up to the wire at 6.4 m
      parts.steel.push(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 10).rotateX(Math.PI / 2).translate(-L / 4 - 1.58, 6.5, 0));
      parts.wire.push(new THREE.CylinderGeometry(0.008, 0.008, 4.2, 4).rotateZ(1.25).translate(-L / 4 - 2.3, 4.7, 0));
    }
  }

  const group = new THREE.Group();
  for (const key of Object.keys(parts)) {
    if (!parts[key].length) continue;
    const geo = mergeGeometries(parts[key].map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const a of ['uv', 'uv1']) n.deleteAttribute(a); return n; }), false);
    group.add(new THREE.Mesh(geo, M[key]));
  }
  return group;
}
