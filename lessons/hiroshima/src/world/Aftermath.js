import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BRIDGE, HYPO, rng } from './layout.js';

// What the bomb left of the people, for the afternoon of 6 August 1945 (hidden by the lesson's "graphic detail" setting):
//  • human shadows: the flash bleached stone and concrete; where a person stood in front of it the surface was shielded and stayed
//    darker. A few on the Aioi Bridge pavements, stretched away from the burst, as on the real Sumitomo Bank steps and bridge rails
//  • charred figures: dark, curled, faceless shapes on the bridge roadway
// Both are kept stylised and still: no faces, no detail.

const BRIDGE_PAVE = 10.6; // (the pavements run 2.4 m wide inside each balustrade: their middle lies this far from the bridge's axis)

// The shadows are our own people (the MakeHuman men and women), posed in their walk and thrown onto the ground as a sun about 40 degrees up would
// (tools/hiroshima/people/shadowcast.py): textures/shadows/s*.png, white where the shadow falls, 180 pixels to the metre.
const SHADOW_FILES = ['s6', 's1', 's7', 's13', 's9', 's3', 's18', 's4', 's10', 's19', 's100', 's106', 's101', 's109', 's103', 's105']; // (the last six are sitting)
const PX_PER_M = 180;

/** The decal for one shadow: the surface bleached pale all round the person (a soft halo that follows the outline), the person left a little darker. */
function shadowTexture(name) {
  const W = 256, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const img = new Image();
  img.onload = () => {
    const g = c.getContext('2d');
    g.filter = 'blur(16px)'; g.globalAlpha = 0.39;
    for (let i = 0; i < 3; i++) g.drawImage(img, 0, 0); // the bleached ground round the figure
    g.filter = 'blur(1.2px)'; g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out';
    g.drawImage(img, 0, 0); // the person cut out of it
    const ink = document.createElement('canvas'); ink.width = W; ink.height = H;
    const k = ink.getContext('2d');
    k.fillStyle = '#2e2620'; k.fillRect(0, 0, W, H); k.globalCompositeOperation = 'destination-in'; k.filter = 'blur(1.2px)'; k.drawImage(img, 0, 0);
    g.filter = 'none'; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.3; g.drawImage(ink, 0, 0); // and left a little darker than the surface
    tex.needsUpdate = true;
  };
  img.src = new URL(`../../textures/shadows/${name}.png`, import.meta.url).toString();
  return tex;
}

function humanShadows(r) {
  const group = new THREE.Group();
  const mats = SHADOW_FILES.map((n) => new THREE.MeshLambertMaterial({ map: shadowTexture(n), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  const where = [ // [x, side (-1 north pavement, +1 south)]
    [-172, 1], [-158, -1], [-139, 1], [-127, -1], [-112, 1], [-98, -1], [-84, 1], [-196, -1], [-60, -1], [-72, 1],
    [-210, 1], [-186, 1], [-150, -1], [-120, -1], [-92, 1], [-70, -1], // (sitting: on the kerb, as the figure on the Sumitomo Bank steps)
  ];
  where.forEach(([x, side], i) => {
    const z = BRIDGE.z + side * (BRIDGE_PAVE + (r() - 0.5) * 0.3);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(256 / PX_PER_M, 512 / PX_PER_M).rotateX(-Math.PI / 2), mats[i]);
    // the head end points away from the burst
    const dx = x - HYPO.x, dz = z - HYPO.z, d = Math.hypot(dx, dz);
    m.rotation.y = Math.atan2(-dx / d, -dz / d);
    m.position.set(x, 0.146, z);
    group.add(m);
  });
  return group;
}

/** A charred figure lying on its side, knees drawn up and arms drawn in. Faceless, matte black-brown. */
function charredGeometry(variant) {
  const parts = [];
  const cap = (r, len, rx, ry, rz, x, y, z) => parts.push(new THREE.CapsuleGeometry(r, len, 4, 8).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z));
  cap(0.17, 0.5, 0, 0, Math.PI / 2, 0, 0.17, 0); // the trunk, along x
  parts.push(new THREE.SphereGeometry(0.12, 8, 6).translate(0.62, 0.2, 0.03 * (variant ? -1 : 1))); // the head
  const s = variant ? -1 : 1;
  cap(0.075, 0.36, 0, 0.5 * s, Math.PI / 2, -0.52, 0.2, 0.2 * s); // the thighs, drawn up
  cap(0.065, 0.34, 0, -0.7 * s, Math.PI / 2, -0.42, 0.14, -0.05 * s);
  cap(0.06, 0.3, 0, 0, 1.0 * s, -0.28, 0.2, 0.33 * s); // the shins, folded back
  cap(0.055, 0.28, 0, 0, -1.1 * s, -0.5, 0.16, 0.14 * s);
  cap(0.055, 0.3, 0, -0.5 * s, Math.PI / 2, 0.3, 0.3, 0.2 * s); // the arms, bent up in front of the chest
  cap(0.05, 0.26, 0, 0.4 * s, Math.PI / 2 - 0.4, 0.42, 0.27, -0.1 * s);
  return mergeGeometries(parts.map((p) => p.toNonIndexed()), false);
}

function charredFigures(r) {
  const base = [charredGeometry(0), charredGeometry(1)];
  const out = [];
  const ROAD = 0.03, PAVEMENT = 0.14;
  const spots = [ // [x, z, height of the surface, size of the ash]: on the roadway, away from the burnt tram
    [-218, -82], [-190, -73], [-176, -85], [-147, -71], [-133, -84], [-118, -72], [-103, -80], [-52, -84], [-38, -73], [-24, -80],
    [-150, -62], [-154, -57], [-146, -55.5], // down the stem
  ].map(([x, z]) => [x, z, ROAD, 1]).concat([
    [-157.4, -60], [-142.6, -57.5], // the stem's pavements
    [-230, -67.4], [-48, -67.4], [-180, -88.6], [-110, -88.6], [-30, -88.6], // and the main span's, between the shadows
  ].map(([x, z]) => [x, z, PAVEMENT, 0.55])).concat([
    // the riverbanks, where many fled for water: along the top of the embankments, a little back from the edge
    [-14.5, -52], [-14.5, -34], [-14.5, -14], [-14.5, 8], [-14.5, 28], [-14.5, 50], // the Motoyasu's east bank, by the hall
    [-14.5, -100], [-14.5, -116], [-14.5, -132], // the Ota's east bank
    [-75.5, -46], [-75.5, -24], [-75.5, 0], [-75.5, 24], [-75.5, 48], // the island's east shore
    [-226.5, -40], [-226.5, -10], [-226.5, 22], // the island's west shore
  ].map(([x, z]) => [x, z, 0, 1]));
  const ash = []; // (a pale scorch of ash round each one, so they show against the dark road)
  for (const [x, z, y, k] of spots) {
    out.push(base[r() < 0.5 ? 0 : 1].clone().scale(1.15, 1.15, 1.15).rotateY(r() * Math.PI * 2).translate(x, y, z));
    ash.push(new THREE.CircleGeometry((1.1 + r() * 0.3) * k, 14).rotateX(-Math.PI / 2).scale(1.3, 1, 0.8).rotateY(r() * Math.PI).translate(x, y + 0.006, z));
  }
  const group = new THREE.Group();
  group.add(new THREE.Mesh(mergeGeometries(ash, false), new THREE.MeshLambertMaterial({ color: 0x9a9184, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  group.add(new THREE.Mesh(mergeGeometries(out, false), new THREE.MeshLambertMaterial({ color: 0x241b15 })));
  return group;
}

/** The people's part of the afternoon: a group that the lesson can hide. */
export function aftermath() {
  const r = rng(77);
  const group = new THREE.Group();
  group.add(humanShadows(r), charredFigures(r));
  return group;
}
