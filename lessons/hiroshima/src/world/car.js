import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A car for the streets of 1958 and today, built once and stamped out many times: 4.2 m long, 1.6 m wide, its length along x, front towards
// +x, wheels on y = 0. The body is a smooth loft (a row of rounded cross-sections along the length) with a separate glass cabin above it, wheels
// with arches, bumpers, lamps, door lines and mirrors. Two styles: 'classic' (a rounded 1950s saloon, as in 1958) and 'modern' (a hatchback).
// Six parts, so each can have its own material: the painted body (coloured one by one), glass, dark trim and tyres, chrome, the headlamps and the tail lights.
// The shapes are approximate (no drawings were used).

/** A smooth shell through `stations` ({x, hw: half width, yb: bottom, yt: top}), each a rounded-rectangle ring. */
function loft(stations, n = 3.2, N = 22) {
  const pos = [], idx = [];
  const e = 2 / n;
  for (const { x, hw, yb, yt } of stations) {
    const ym = (yb + yt) / 2, hh = (yt - yb) / 2;
    for (let j = 0; j < N; j++) {
      const a = (j / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(x, ym + hh * Math.sign(s) * Math.abs(s) ** e, hw * Math.sign(c) * Math.abs(c) ** e);
    }
  }
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < N; j++) {
      const a = i * N + j, b = i * N + ((j + 1) % N), c = (i + 1) * N + j, d = (i + 1) * N + ((j + 1) % N);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const clean = (g) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const a of ['uv', 'uv1']) n.deleteAttribute(a);
  return n;
};
const merge = (list) => mergeGeometries(list.map(clean), false);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

const STYLES = {
  classic: {
    body: [[-2.1, 0.05, 0.5, 0.74], [-2.03, 0.5, 0.34, 0.88], [-1.7, 0.76, 0.3, 0.98], [-1.0, 0.8, 0.28, 0.96], [0, 0.81, 0.28, 0.94], [1.0, 0.8, 0.28, 0.9], [1.6, 0.77, 0.3, 0.84], [1.97, 0.56, 0.36, 0.78], [2.1, 0.05, 0.5, 0.66]],
    cabin: [[-1.2, 0.1, 0.92, 0.95], [-1.05, 0.5, 0.92, 1.2], [-0.7, 0.62, 0.92, 1.38], [0.1, 0.63, 0.92, 1.4], [0.5, 0.59, 0.92, 1.34], [0.85, 0.5, 0.92, 1.14], [1.0, 0.12, 0.92, 0.96]],
    wheel: 0.3, wheelX: 1.3, roof: [-0.7, 0.45],
  },
  modern: {
    body: [[-2.1, 0.05, 0.5, 0.78], [-2.02, 0.5, 0.36, 0.95], [-1.7, 0.78, 0.3, 1.0], [-1.0, 0.82, 0.28, 0.98], [0, 0.83, 0.28, 0.96], [1.0, 0.81, 0.28, 0.94], [1.5, 0.78, 0.3, 0.88], [1.97, 0.58, 0.36, 0.8], [2.1, 0.05, 0.5, 0.68]],
    cabin: [[-1.45, 0.1, 0.95, 0.98], [-1.3, 0.55, 0.95, 1.3], [-0.9, 0.66, 0.95, 1.5], [0.2, 0.66, 0.95, 1.52], [0.6, 0.6, 0.95, 1.44], [1.0, 0.5, 0.95, 1.1], [1.15, 0.12, 0.95, 0.99]],
    wheel: 0.32, wheelX: 1.3, roof: [-0.9, 0.35],
  },
};

/** A far car, a few hundred triangles instead of a few thousand: the same body and cabin with fewer corners, and plain wheels. */
export function lightCarParts(style) {
  const S = STYLES[style];
  const stations = (list) => list.map(([x, hw, yb, yt]) => ({ x, hw, yb, yt }));
  const wheels = [];
  for (const x of [-S.wheelX, S.wheelX]) for (const s of [-1, 1]) wheels.push(new THREE.CylinderGeometry(S.wheel, S.wheel, 0.22, 8).rotateX(Math.PI / 2).translate(x, S.wheel, s * 0.74));
  return { body: merge([loft(stations(S.body), 3.4, 10)]), glass: merge([loft(stations(S.cabin), 3.8, 10)]), dark: merge(wheels) };
}

export function carParts(style = 'modern') {
  const S = STYLES[style], classic = style === 'classic';
  const stations = (list) => list.map(([x, hw, yb, yt]) => ({ x, hw, yb, yt }));
  const body = [loft(stations(S.body), 3.4)];
  // the roof panel, a thin painted cap on the glass cabin
  const roof = S.cabin.filter(([x]) => x >= S.roof[0] && x <= S.roof[1]);
  const cabin = loft(stations(S.cabin), 3.8);
  body.push(loft(stations(roof.map(([x, hw, , yt]) => [x, hw * 0.78, yt - 0.05, yt + 0.012])), 3.8));
  // B-pillars and door lines, mirrors
  const glass = [cabin];
  const dark = [];
  const chrome = [];
  for (const s of [-1, 1]) {
    body.push(box(0.07, 0.42, 0.04, -0.3, 1.16, s * 0.59)); // the B-pillar, in the paint
    for (const x of [0.62, -0.32, -1.0]) dark.push(box(0.012, 0.5, 0.012, x, 0.6, s * (0.805 + 0.004)));
    dark.push(box(0.14, 0.07, 0.1, 0.7, 1.0, s * 0.83)); // the mirror
    chrome.push(box(0.1, 0.025, 0.03, 0.2, 0.74, s * 0.815)); // the door handle
  }
  // wheels: a tyre each (a rounded profile, standing a little proud of the body's side), a dark arch behind it, a pressed rim and a hub cap
  for (const x of [-S.wheelX, S.wheelX]) {
    for (const s of [-1, 1]) {
      const r = S.wheel;
      const profile = [[r * 0.58, -0.11], [r * 0.92, -0.11], [r, -0.07], [r, 0.07], [r * 0.92, 0.11], [r * 0.58, 0.11]].map(([q, h]) => new THREE.Vector2(q, h));
      dark.push(new THREE.LatheGeometry(profile, 12).rotateX(Math.PI / 2).translate(x, r, s * 0.74));
      dark.push(new THREE.CylinderGeometry(r + 0.09, r + 0.09, 0.03, 14).rotateX(Math.PI / 2).translate(x, r + 0.03, s * 0.795)); // the arch
      chrome.push(new THREE.CylinderGeometry(r * 0.56, r * 0.56, 0.02, 12).rotateX(Math.PI / 2).translate(x, r, s * 0.845)); // the rim
      chrome.push(new THREE.SphereGeometry(r * 0.2, 8, 5).scale(1, 1, 0.45).translate(x, r, s * 0.855)); // the hub cap
      (classic ? chrome : dark).push(new THREE.TorusGeometry(r + 0.1, 0.02, 5, 16, Math.PI).translate(x, r, s * 0.812)); // the moulding round the top of the arch
    }
  }
  // the window sills and mirror stalks
  for (const s of [-1, 1]) {
    (classic ? chrome : dark).push(box(classic ? 1.9 : 2.2, 0.025, 0.02, classic ? -0.05 : -0.1, 0.99, s * 0.93));
    dark.push(box(0.03, 0.03, 0.12, 0.7, 0.98, s * 0.76)); // the mirror's stalk
  }
  // bumpers, grille, trim
  const front = [], rear = [];
  if (classic) {
    chrome.push(box(0.12, 0.13, 1.56, 2.08, 0.46, 0), box(0.12, 0.13, 1.56, -2.08, 0.46, 0)); // big chrome bumpers
    for (const s of [-1, 1]) chrome.push(box(0.14, 0.2, 0.1, 2.1, 0.46, s * 0.62), box(0.14, 0.2, 0.1, -2.1, 0.46, s * 0.62)); // bumper guards
    chrome.push(box(0.04, 0.16, 0.9, 2.04, 0.66, 0)); // the grille
    for (const s of [-1, 1]) chrome.push(box(3.2, 0.025, 0.012, 0, 0.62, s * 0.812)); // a trim line along each side
    for (const s of [-1, 1]) front.push(new THREE.SphereGeometry(0.13, 10, 8).scale(0.6, 1, 1).translate(1.97, 0.8, s * 0.56)); // round headlamps
    for (const s of [-1, 1]) rear.push(box(0.05, 0.1, 0.22, -2.03, 0.84, s * 0.62));
    chrome.push(new THREE.ConeGeometry(0.03, 0.14, 6).rotateZ(-Math.PI / 2).translate(1.98, 0.9, 0)); // the bonnet ornament
    for (const s of [-1, 1]) chrome.push(new THREE.TorusGeometry(0.15, 0.015, 5, 12).rotateY(Math.PI / 2).translate(1.97, 0.8, s * 0.56)); // the chrome rim of each headlamp
    dark.push(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 6).rotateZ(Math.PI / 2).translate(-1.9, 0.2, 0.45)); // the exhaust
  } else {
    dark.push(box(0.1, 0.18, 1.5, 2.06, 0.42, 0), box(0.1, 0.18, 1.5, -2.06, 0.44, 0)); // integral bumpers' dark lower parts
    dark.push(box(0.04, 0.12, 0.8, 2.04, 0.62, 0)); // the grille
    for (const s of [-1, 1]) front.push(box(0.06, 0.09, 0.36, 2.0, 0.8, s * 0.6));
    for (const s of [-1, 1]) rear.push(box(0.05, 0.1, 0.34, -2.04, 0.88, s * 0.6));
    for (const s of [-1, 1]) front.push(box(0.04, 0.05, 0.12, 2.04, 0.5, s * 0.62)); // fog lamps low in the bumper
    body.push(box(0.3, 0.035, 1.3, -1.9, 1.02, 0)); // the little spoiler on the tail
    dark.push(box(0.05, 0.1, 0.05, -1.88, 0.96, 0.55), box(0.05, 0.1, 0.05, -1.88, 0.96, -0.55), box(2.7, 0.07, 0.04, 0, 0.28, 0.79), box(2.7, 0.07, 0.04, 0, 0.28, -0.79)); // its stands, and the skirts along the sills
    for (const s of [-1, 1]) chrome.push(box(1.7, 0.02, 0.025, -0.2, 1.545, s * 0.6)); // roof rails
    dark.push(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4).translate(-0.75, 1.77, 0.45)); // the aerial
  }
  chrome.push(box(0.03, 0.11, 0.36, 2.09, 0.46, 0), box(0.03, 0.11, 0.36, -2.09, 0.5, 0)); // number plates (pale)
  return { body: merge(body), glass: merge(glass), dark: merge(dark), chrome: merge(chrome), front: merge(front), rear: merge(rear) };
}
