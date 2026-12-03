import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './layout.js';

// The solid shapes of the trees: a trunk with a flared foot, a limb, and one clump of foliage for each kind of tree.

/** A trunk of height 1 and radius 1 at the foot (the instance scales it): flared where it meets the ground, tapering up, capped at the top. */
export function trunkGeometry() {
  const prof = [[0, 0], [1.75, 0], [1.2, 0.05], [0.96, 0.3], [0.62, 1.0], [0, 1.0]].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(prof, 8);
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
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rand() * 0.4, rad = 0.3 + rand() * 0.45;
      const card = new THREE.PlaneGeometry(1.0 + rand() * 0.3, 2.6).translate(0, -1.3, 0);
      card.rotateY(a + Math.PI / 2 + (rand() - 0.5) * 0.6);
      card.translate(Math.cos(a) * rad, 1.0 + rand() * 0.3, Math.sin(a) * rad);
      cards.push(card);
    }
  } else if (kind === 'pine') {
    for (let i = 0; i < 12; i++) {
      const card = new THREE.PlaneGeometry(1.8, 1.8);
      card.rotateZ(rand() * Math.PI * 2);
      card.rotateX(-Math.PI / 2 + (rand() - 0.5) * 0.7);
      card.rotateY(rand() * Math.PI * 2);
      const a = rand() * Math.PI * 2, d = rand() * 0.7;
      card.translate(Math.cos(a) * d, (rand() - 0.5) * 0.35, Math.sin(a) * d);
      cards.push(card);
    }
  } else {
    const n = kind === 'leafy' ? 18 : 16, size = kind === 'leafy' ? 1.5 : kind === 'ginkgo' ? 1.4 : 1.25;
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3(rand() * 2 - 1, rand() * 1.6 - 0.6, rand() * 2 - 1).normalize();
      const card = new THREE.PlaneGeometry(size, size);
      card.rotateZ(rand() * Math.PI * 2);
      card.rotateX(rand() * Math.PI);
      card.rotateY(rand() * Math.PI * 2);
      card.translate(dir.x * 0.5, dir.y * 0.5, dir.z * 0.5);
      cards.push(card);
    }
  }
  const geo = mergeGeometries(cards, false);
  const p = geo.attributes.position, n = geo.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const o = normal(v.clone());
    n.setXYZ(i, o.x, o.y, o.z);
  }
  return geo;
}
