import * as THREE from 'three';

// A sculpted head: the skull's shape (a rounded egg that narrows to the jaw) pushed in and out, point by point, by the features of a face: the brow
// ridge, the hollow of each eye socket with its lids and the opening the eyeball shows through, the bridge, tip, wings and nostrils of the nose, the
// cheekbones and the hollows under them, the folds from nose to mouth, both lips with the groove between, the chin. Every feature is a soft bump
// (a Gaussian) given by where it sits on the face as two angles (degrees round and up from straight ahead) and how far it stands out (in head
// radii). The grid of points is fine across the face and coarse over the back of the head, where hair hides it. Only people close to the viewer get
// this head (see Crowd); the others keep a simple one with the face painted on.

const D2R = Math.PI / 180;
const bump = (p, l, p0, l0, sp, sl, amp) => amp * Math.exp(-(((p - p0) / sp) ** 2 + ((l - l0) / sl) ** 2));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The skull before any feature: a unit egg, the face towards +z, narrowing to the jaw and chin. */
export function skullPoint(phi, lat) {
  const cl = Math.cos(lat), x = Math.sin(phi) * cl, y = Math.sin(lat), z = Math.cos(phi) * cl, lower = Math.max(0, -y);
  const jaw = 1 - 0.3 * lower ** 1.3;
  return [x * jaw * 0.9, y * 1.12 - lower * 0.04, z * (z < 0 ? 1.1 : 1) * (z > 0 ? 1 - 0.08 * lower : 1)];
}

/** Where the eye sits, in degrees (a child's eyes are lower on the face). */
export const eyeAt = (kid) => ({ phi: 22 - kid, lat: 6 - 6 * kid, a: 9, b: 3.5 });
/** The mouth's line, in degrees. */
export const MOUTH_LAT = -26.3;

/**
 * How far out (in head radii) the face stands at one point, and how far inside the eye opening the point is (0 outside, 1 within it).
 * `o`: kid (0 grown up to 1 small child), female, elder.
 */
export function relief(phi, lat, o) {
  const ap = Math.abs(phi), eye = eyeAt(o.kid), soft = 1 - 0.3 * o.kid, f = o.female ? 0.8 : 1;
  const tilt = (ap - eye.phi) * 0.2; // the outer corner of the eye is a little higher
  const el = eye.lat + tilt;
  let h = 0;
  h += bump(phi, lat, 0, 17, 32, 4.5, 0.05 * f) + bump(phi, lat, 0, 35, 26, 14, 0.02); // the brow ridge and the forehead
  h += bump(ap, lat, 52, 18, 9, 12, -0.03); // the temples
  // the eye socket, the lids above and below, the fold, the bag under the eye
  h += bump(ap, lat, eye.phi, el + 1, 13, 9.5, -0.065);
  h += bump(ap, lat, eye.phi, el + 3.8, 9.5, 3.2, 0.055); // the upper lid
  h += bump(ap, lat, eye.phi, el + 8.6, 10, 1.9, -0.02 - (o.elder ? 0.012 : 0)); // the fold above it
  h += bump(ap, lat, eye.phi, el - 3.6, 8.5, 2.2, 0.025); // the lower lid
  h += bump(ap, lat, eye.phi, el - 7, 9, 2.4, -0.012 - (o.elder ? 0.03 : 0)); // the bag
  // the nose
  h += (bump(phi, lat, 0, 5, 3.6, 9, 0.11) + bump(phi, lat, 0, -5.5, 4.4, 3.7, 0.19) + bump(ap, lat, 6, -7.8, 3.3, 2.8, 0.1)) * (1 - 0.35 * o.kid) * (o.female ? 0.92 : 1);
  h += bump(ap, lat, 3.1, -9.8, 1.8, 1.6, -0.07); // the nostrils
  h += bump(phi, lat, 0, -12.8, 7, 2.4, -0.045); // under the tip
  h += bump(phi, lat, 0, -17.5, 1.9, 4, -0.025); // the groove above the lip
  // the cheeks and the folds from nose to mouth
  h += bump(ap, lat, 27, -3, 10, 8, 0.025 * soft) + bump(ap, lat, 24, -20, 9, 7, -0.03);
  h += bump(ap, lat, 10.5, -14, 2.5, 6, -0.02 - (o.elder ? 0.02 : 0)) + bump(ap, lat, 13.5, -24, 2.5, 6, -0.02 - (o.elder ? 0.02 : 0));
  // the lips, the line between them, the corners, the chin
  h += bump(phi, lat, 0, -23.6, 13, 2.9, 0.07 * f) - bump(phi, lat, 0, -22.2, 1.6, 1.4, 0.02); // the upper lip with its bow
  h += bump(phi, lat, 0, -29.6, 12, 3.1, 0.08 * (o.female ? 1.1 : 1)); // the lower lip
  h += bump(phi, lat, 0, MOUTH_LAT, 14, 1.5, -0.04) + bump(ap, lat, 15, MOUTH_LAT, 2, 2, -0.03);
  h += bump(phi, lat, 0, -47, 10, 8, 0.06) + bump(phi, lat, 0, -37.5, 9, 2.2, -0.035);
  h *= soft;
  // the eye opening: the surface dips inside the eyeball, which then shows through
  const e = Math.hypot((ap - eye.phi) / eye.a, (lat - el) / eye.b), open = 1 - smooth(0.78, 1.08, e);
  return { h: h + (-0.2 - h) * open, open };
}

/** The sculpted head as an indexed grid (unit radius, centred on the origin, face towards +z) and the eyeballs' centres. */
export function headGeometry(o) {
  const phis = [-180, -150, -120, -95, -75], lats = [-90, -76, -64];
  for (let p = -64; p <= 64.01; p += 2.8) phis.push(p);
  phis.push(75, 95, 120, 150);
  for (let l = -58; l <= 52.01; l += 2.8) lats.push(l);
  lats.push(62, 74, 90);
  const cols = phis.length, rows = lats.length, pos = new Float32Array(cols * rows * 3), idx = [];
  // rows run from the crown down to the chin so the winding faces outwards
  for (let j = 0; j < rows; j++) {
    const lat = lats[rows - 1 - j];
    for (let i = 0; i < cols; i++) {
      const phi = phis[i], P = skullPoint(phi * D2R, lat * D2R), len = Math.hypot(...P);
      const { h } = lat > 80 || lat < -80 ? { h: 0 } : relief(phi, lat, o);
      pos.set([P[0] + (P[0] / len) * h, P[1] + (P[1] / len) * h, P[2] + (P[2] / len) * h], (j * cols + i) * 3);
    }
  }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols; i++) {
    const a = j * cols + i, b = j * cols + ((i + 1) % cols), c = (j + 1) * cols + i, d = (j + 1) * cols + ((i + 1) % cols);
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const eye = eyeAt(o.kid), E = skullPoint(eye.phi * D2R, eye.lat * D2R), len = Math.hypot(...E);
  const centre = (s) => [(E[0] / len) * 0.74 * s.x, (E[1] / len) * 0.74, (E[2] / len) * 0.74];
  return { geometry: g, eyes: [centre({ x: -1 }), centre({ x: 1 })] };
}
