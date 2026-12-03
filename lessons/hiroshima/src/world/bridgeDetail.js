import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The Aioi Bridge's structure and the river's edges, as solid shapes: a slab with girders and edge beams under it, piers with a pointed
// upstream end and a rounded downstream end, expansion joints across the road, mooring bollards. The shapes are approximate (no drawings were used).

const flat = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { g.deleteAttribute('uv'); return g; }), false);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** A bridge pier from y0 up to y1, standing at (x, z): `width` across the flow (x), `length` along it (z), pointed at the upstream (−z) end, round at the other. */
export function pier(x, z, width, length, y0, y1) {
  const r = width / 2, s = new THREE.Shape();
  const up = -length / 2, down = length / 2 - r;
  s.moveTo(0, up);
  s.quadraticCurveTo(r * 0.9, up + length * 0.3, r, up + length * 0.42); // the cutwater: a point easing out to the full width
  s.lineTo(r, down);
  s.absarc(0, down, r, 0, Math.PI, false);
  s.lineTo(-r, up + length * 0.42);
  s.quadraticCurveTo(-r * 0.9, up + length * 0.3, 0, up);
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(-Math.PI / 2); // the extrusion now stands up, and the shape lies flat (its y becomes −z)
  g.scale(1, 1, -1); // (so the point faces −z, upstream)
  return g.translate(x, y0, z);
}

/**
 * What lies under and across the crossbar and the stem: edge beams, girders, cross beams between them, the piers with their caps, and the
 * expansion joints across the road. Returns { concrete, joints } (merged geometry lists).
 */
export function bridgeFrame(B, waterY) {
  const concrete = [], joints = [];
  const { z, w, x0, x1, stem: s } = B;
  const top = -0.52, bottom = -1.42; // (under the slab, down to the beams' underside)
  const L = x1 - x0;
  // edge beams, and girders under the crossbar between the tram bands and the edges
  for (const dz of [-w / 2 + 0.3, w / 2 - 0.3]) concrete.push(box(L, bottom - top + 0.1, 0.6, (x0 + x1) / 2, (top + bottom) / 2 - 0.05, z + dz));
  for (const dz of [-8, -4, 0, 4, 8]) concrete.push(box(L, bottom - top, 0.5, (x0 + x1) / 2, (top + bottom) / 2, z + dz));
  for (let x = x0 + 4; x < x1 - 2; x += 11) concrete.push(box(0.35, bottom - top - 0.15, w - 1, x, (top + bottom) / 2 + 0.07, z)); // cross beams
  // the stem
  const sl = s.z1 - (z + w / 2), sc = z + w / 2 + sl / 2;
  for (const dx of [-s.w / 2 + 0.3, s.w / 2 - 0.3]) concrete.push(box(0.6, bottom - top + 0.1, sl, s.x + dx, (top + bottom) / 2 - 0.05, sc));
  for (const dx of [-5, 0, 5]) concrete.push(box(0.5, bottom - top, sl, s.x + dx, (top + bottom) / 2, sc));
  for (let zz = z + w / 2 + 4; zz < s.z1 - 2; zz += 11) concrete.push(box(s.w - 1, bottom - top - 0.15, 0.35, s.x, (top + bottom) / 2 + 0.07, zz));
  // piers: pointed upstream, with a cap that overhangs a little, under the crossbar (two to each line) and the stem
  const base = waterY - 1.2;
  const stand = (x, zz) => {
    concrete.push(pier(x, zz, 2.2, 5.4, base, bottom - 0.25), pier(x, zz, 2.7, 5.9, bottom - 0.25, bottom));
  };
  for (let x = x0 + 18; x < x1 - 6; x += 22) {
    for (const dz of [-7, 7]) stand(x, z + dz);
    joints.push(box(0.05, 0.03, w - 1.6, x, 0.016, z));
  }
  for (let zz = s.z0 + 6; zz < s.z1; zz += 10) if (zz > z + w / 2 + 2) for (const dx of [-5, 5]) stand(s.x + dx, zz);
  return { concrete: flat(concrete), joints: flat(joints) };
}

/** A mooring bollard: a short iron post with a fat head. */
export function bollardGeometry() {
  return flat([new THREE.CylinderGeometry(0.1, 0.13, 0.5, 8).translate(0, 0.25, 0), new THREE.CylinderGeometry(0.16, 0.12, 0.12, 8).translate(0, 0.56, 0), new THREE.CylinderGeometry(0.2, 0.2, 0.05, 8).translate(0, 0.64, 0)]);
}
