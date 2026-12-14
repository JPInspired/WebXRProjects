import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './layout.js';

// The solid shapes of the trees: a trunk with a flared foot, a limb, and one clump of foliage for each kind of tree.

/** A trunk of height 1 and radius 1 at the foot (the instance scales it): flared where it meets the ground, tapering up, capped at the top. */
export function trunkGeometry() {
  const prof = [[0, 0], [1.75, 0], [1.3, 0.05], [1.0, 0.25], [0.84, 0.7], [0.62, 1.0], [0, 1.0]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(prof, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { // furrowed bark, and roots spreading over the ground (all worked out from where each point is, so the seam stays closed)
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x), r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const furrow = 1 + 0.07 * Math.sin(a * 5 + y * 4) + 0.04 * Math.sin(a * 9 - y * 7);
    const root = 1 + Math.max(0, Math.cos(a * 4 + 0.6)) ** 2 * 0.55 * Math.max(0, 1 - y / 0.14);
    const k = y > 0.01 && y < 0.99 ? furrow * root : root;
    p.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** A limb: 1 long from its base, 1 thick at the base and a third of that at the tip, along +y. */
export function limbGeometry() {
  return new THREE.CylinderGeometry(0.34, 1, 1, 5, 1, true).translate(0, 0.5, 0);
}

/**
 * One clump of foliage, about 1 m across, of leaf cards pointing every way (each card's normal is set to point away from the middle, so a clump
 * is lit like one round soft shape). Each kind has its own arrangement: pines in flat pads, willows in hanging strands.
 */
export function clusterGeometry(kind) {
  const rand = rng({ leafy: 77, pine: 78, ginkgo: 79, cypress: 80, willow: 81 }[kind]);
  const cards = [];
  const normal = { leafy: (v) => v.normalize(), ginkgo: (v) => v.normalize(), cypress: (v) => v.normalize(), pine: (v) => new THREE.Vector3(v.x, 1.2, v.z).normalize(), willow: (v) => new THREE.Vector3(v.x, 0.5, v.z).normalize() }[kind];
  if (kind === 'willow') {
    // many thin strands, each bending outward as it hangs (a plane of two segments, its lower half swung out)
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + rand() * 0.5, rad = 0.15 + rand() * 0.65, len = 1.9 + rand() * 1.2, w = 0.8 + rand() * 0.3;
      const card = new THREE.PlaneGeometry(w, len, 1, 2).translate(0, -len / 2, 0);
      const p = card.attributes.position, out = 0.25 + rand() * 0.35, side = (rand() - 0.5) * 0.3;
      for (let k = 0; k < p.count; k++) {
        const t = -p.getY(k) / len; // 0 at the top of the strand, 1 at the tip
        p.setZ(k, out * t * t);
        p.setX(k, p.getX(k) + side * t * t);
      }
      card.rotateY(a + Math.PI / 2 + (rand() - 0.5) * 0.5);
      card.translate(Math.cos(a) * rad, 1.0 + rand() * 0.35, Math.sin(a) * rad);
      cards.push(card);
    }
  } else if (kind === 'pine') {
    // whorls of drooping sprays, each pivoting at its inner edge and falling away from the middle, like a pine's own branches
    for (let i = 0; i < 14; i++) {
      const card = new THREE.PlaneGeometry(1.5 + rand() * 0.4, 1.3 + rand() * 0.3).translate(0, 0, 0.7);
      card.rotateZ((rand() - 0.5) * 0.5);
      card.rotateX(-Math.PI / 2 + 0.35 + rand() * 0.45);
      card.rotateY((i / 14) * Math.PI * 2 + rand() * 0.4);
      card.translate((rand() - 0.5) * 0.25, (rand() - 0.5) * 0.45, (rand() - 0.5) * 0.25);
      cards.push(card);
    }
  } else {
    // a round clump of many small cards, thicker at the middle and loose at the edge
    const n = kind === 'leafy' ? 80 : kind === 'ginkgo' ? 24 : 20, size = kind === 'leafy' ? 0.5 : kind === 'ginkgo' ? 1.0 : 1.0;
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3(rand() * 2 - 1, rand() * 1.5 - 0.5, rand() * 2 - 1).normalize().multiplyScalar(kind === 'leafy' ? 0.2 + Math.cbrt(rand()) * 0.34 : 0.25 + Math.sqrt(rand()) * 0.4);
      const card = new THREE.PlaneGeometry(size * (0.8 + rand() * 0.5), size * (0.8 + rand() * 0.5));
      card.rotateZ(rand() * Math.PI * 2);
      card.rotateX(rand() * Math.PI);
      card.rotateY(rand() * Math.PI * 2);
      card.translate(dir.x, dir.y, dir.z);
      cards.push(card);
    }
  }
  // each card knows its own middle (heart) and its turn (rank, spread evenly from 0 to 1), so that far off some can be left out (City.js)
  cards.forEach((card, i) => {
    card.computeBoundingBox();
    const middle = card.boundingBox.getCenter(new THREE.Vector3()), n = card.attributes.position.count;
    const heart = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) middle.toArray(heart, k * 3);
    card.setAttribute('heart', new THREE.BufferAttribute(heart, 3));
    card.setAttribute('rank', new THREE.BufferAttribute(new Float32Array(n).fill((i * 0.618) % 1), 1));
  });
  const geo = mergeGeometries(cards, false);
  const p = geo.attributes.position, n = geo.attributes.normal, v = new THREE.Vector3();
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const o = normal(v.clone());
    n.setXYZ(i, o.x, o.y, o.z);
    // the inside of a clump is shaded by the leaves round it, the outside and the top catch the light
    const shade = kind === 'willow' ? 0.8 + 0.2 * Math.min(1, -v.y * 0.3 + 0.7) : 0.6 + 0.55 * Math.min(1, Math.hypot(v.x, v.y * 0.8, v.z) / 0.7) + 0.12 * v.y;
    col[i * 3] = shade;
    col[i * 3 + 1] = shade;
    col[i * 3 + 2] = shade * 0.96;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
