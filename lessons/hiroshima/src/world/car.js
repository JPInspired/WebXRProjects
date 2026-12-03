import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A small car for the streets of 1958 and today, built once and stamped out many times: 4 m long, 1.7 m wide, 1.45 m high, its length along
// x, front towards +x, wheels on y = 0. Four parts, so each can have its own colour: the painted body (coloured one by one), the dark
// glass, wheels and bumpers, the headlights and the tail lights. About 400 triangles in all.

/** A side view (x, y points, anticlockwise) pushed out across the car's width. */
function profile(points, width) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 });
  g.translate(0, 0, -width / 2);
  g.deleteAttribute('uv');
  return g;
}

const clean = (g) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const a of ['uv', 'uv1']) n.deleteAttribute(a);
  return n;
};

export function carParts() {
  // the painted body: the sills and doors, the bonnet and boot lid, and the roof panel over the glass
  const body = [
    profile([[-1.95, 0.32], [1.95, 0.32], [2.0, 0.55], [1.95, 0.78], [1.15, 0.92], [0.75, 0.96], [-1.3, 0.96], [-1.95, 0.9], [-2.0, 0.6]], 1.58),
    new THREE.BoxGeometry(1.3, 0.05, 1.46).translate(-0.12, 1.46, 0),
  ];
  // the glass: a greenhouse tapering up from the body line to the roof
  const glass = profile([[-1.1, 0.95], [-0.7, 1.45], [0.55, 1.45], [1.0, 0.95]], 1.42);
  const dark = [glass];
  // the wheels (a tyre each), and the bumpers
  for (const x of [-1.25, 1.25]) for (const z of [-0.78, 0.78]) dark.push(new THREE.CylinderGeometry(0.31, 0.31, 0.22, 12).rotateX(Math.PI / 2).translate(x, 0.31, z));
  dark.push(new THREE.BoxGeometry(0.14, 0.16, 1.62).translate(2.03, 0.42, 0), new THREE.BoxGeometry(0.14, 0.16, 1.62).translate(-2.03, 0.42, 0));
  const front = [new THREE.BoxGeometry(0.06, 0.14, 0.3).translate(2.02, 0.7, -0.55), new THREE.BoxGeometry(0.06, 0.14, 0.3).translate(2.02, 0.7, 0.55)];
  const rear = [new THREE.BoxGeometry(0.06, 0.14, 0.3).translate(-2.02, 0.74, -0.55), new THREE.BoxGeometry(0.06, 0.14, 0.3).translate(-2.02, 0.74, 0.55)];
  return {
    body: mergeGeometries(body.map(clean), false),
    dark: mergeGeometries(dark.map(clean), false),
    front: mergeGeometries(front.map(clean), false),
    rear: mergeGeometries(rear.map(clean), false),
  };
}
