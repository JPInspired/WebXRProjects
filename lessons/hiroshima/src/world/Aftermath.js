import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BRIDGE, HYPO, rng } from './layout.js';

// What the bomb left of the people, for the afternoon of 6 August 1945 (hidden by the lesson's "graphic detail" setting):
//  • human shadows: the flash bleached stone and concrete; where a person stood in front of it the surface was shielded and stayed
//    darker. A few on the Aioi Bridge pavements, stretched away from the burst, as on the real Sumitomo Bank steps and bridge rails
//  • charred figures: dark, curled, faceless shapes on the bridge roadway
// Both are kept stylised and still: no faces, no detail.

const BRIDGE_PAVE = 10.6; // (the pavements run 2.4 m wide inside each balustrade: their middle lies this far from the bridge's axis)

/** A person seen from above as the flash threw them on the ground: feet at the bottom of the picture, head at the top. */
function shadowPicture(pose) {
  const W = 256, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  // the bleached surface all around (soft-edged), then the person cut out of it: that is the shadow
  g.save(); g.translate(W / 2, H / 2); g.scale(1, 2); // (an oval, twice as tall as wide)
  const halo = g.createRadialGradient(0, 0, 40, 0, 0, 126);
  halo.addColorStop(0, 'rgba(240,236,228,0.6)'); halo.addColorStop(0.6, 'rgba(240,236,228,0.55)'); halo.addColorStop(1, 'rgba(240,236,228,0)');
  g.fillStyle = halo; g.fillRect(-W / 2, -H / 4, W, H / 2); g.restore();
  let ink = 'rgba(0,0,0,0.95)';
  g.globalCompositeOperation = 'destination-out'; g.filter = 'blur(3px)';
  const limb = (x0, y0, x1, y1, w) => { g.lineWidth = w; g.lineCap = 'round'; g.strokeStyle = ink; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const cx = W / 2;
  const draw = () => {
    limb(cx, 70, cx, 140, 30); // the neck
  if (pose === 0) { // standing: head, shoulders, two arms hanging, legs together
    g.beginPath(); g.ellipse(cx, 70, 24, 30, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx, 150, 62, 34, 0, 0, Math.PI * 2); g.fill();
    limb(cx - 56, 160, cx - 62, 270, 20); limb(cx + 56, 160, cx + 62, 270, 20);
    g.beginPath(); g.ellipse(cx, 250, 44, 80, 0, 0, Math.PI * 2); g.fill();
    limb(cx - 18, 320, cx - 18, 440, 24); limb(cx + 18, 320, cx + 18, 440, 24);
  } else if (pose === 1) { // walking: one arm forward, one back, legs apart
    g.beginPath(); g.ellipse(cx + 6, 70, 24, 30, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx, 150, 60, 32, 0.12, 0, Math.PI * 2); g.fill();
    limb(cx - 56, 160, cx - 74, 250, 20); limb(cx + 56, 160, cx + 46, 80, 20);
    g.beginPath(); g.ellipse(cx, 245, 42, 78, 0, 0, Math.PI * 2); g.fill();
    limb(cx - 18, 320, cx - 46, 450, 24); limb(cx + 18, 320, cx + 36, 410, 24);
  } else { // sitting (on a step or the kerb): knees drawn up, so the legs are short and the arms rest on them
    g.beginPath(); g.ellipse(cx, 90, 24, 30, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx, 165, 62, 34, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx, 260, 44, 70, 0, 0, Math.PI * 2); g.fill();
    limb(cx - 56, 175, cx - 48, 300, 20); limb(cx + 56, 175, cx + 48, 300, 20);
    limb(cx - 24, 320, cx - 28, 400, 26); limb(cx + 24, 320, cx + 28, 400, 26);
  }
  };
  g.fillStyle = ink; draw(); // cut the person out of the bleached surface
  g.globalCompositeOperation = 'source-over'; ink = 'rgba(50,40,32,0.3)'; g.fillStyle = ink; draw(); // and leave them a little darker than it
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function humanShadows(r) {
  const group = new THREE.Group();
  const mats = [0, 1, 2].map((i) => new THREE.MeshLambertMaterial({ map: shadowPicture(i), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  const where = [ // [x, side (-1 north pavement, +1 south), pose]
    [-172, 1, 1], [-158, -1, 0], [-139, 1, 2], [-127, -1, 1], [-112, 1, 0], [-98, -1, 2], [-84, 1, 1], [-196, -1, 0], [-60, -1, 1],
  ];
  for (const [x, side, pose] of where) {
    const z = BRIDGE.z + side * (BRIDGE_PAVE + (r() - 0.5) * 0.5);
    const len = 2.4 + r() * 0.4, wid = len * 0.5; // (the flash came in at a low slant, so the shadow is long)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, len).rotateX(-Math.PI / 2), mats[pose]);
    // the head end points away from the burst
    const dx = x - HYPO.x, dz = z - HYPO.z, d = Math.hypot(dx, dz);
    m.rotation.y = Math.atan2(-dx / d, -dz / d);
    m.position.set(x, 0.146, z);
    m.receiveShadow = false;
    group.add(m);
  }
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
  const spots = [ // [x, z]: on the roadway, away from the burnt tram
    [-218, -82], [-190, -73], [-176, -85], [-147, -71], [-133, -84], [-118, -72], [-103, -80], [-52, -84], [-38, -73], [-24, -80],
  ];
  const ash = []; // (a pale scorch of ash round each one, so they show against the dark road)
  for (const [x, z] of spots) {
    out.push(base[r() < 0.5 ? 0 : 1].clone().scale(1.15, 1.15, 1.15).rotateY(r() * Math.PI * 2).translate(x, 0.03, z));
    ash.push(new THREE.CircleGeometry(1.1 + r() * 0.3, 14).rotateX(-Math.PI / 2).scale(1.3, 1, 0.8).rotateY(r() * Math.PI).translate(x, 0.036, z));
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
