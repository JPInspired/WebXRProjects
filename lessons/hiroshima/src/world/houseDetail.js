import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detail } from './textures.js';
import { NOM, OPEN } from './openings.js';

// The solid parts of a small house's front and sides: window and door frames, sills, lintels, the wooden lattice (koshi), awnings, canopies
// and balcony rails. The painted house picture (textures.js) holds the walls and the glass; these stand out from it, so they catch light and
// show depth as you walk past. Where each opening is comes from openings.js, the same table the painter reads.
// The parts are built for a nominal house (NOM) and each house stretches them to its own size.

const { W, D, G } = NOM;
const FZ = D / 2;

// ───────────── building blocks (all in metres, on the plane z = 0, standing out to +z) ─────────────

/** One quad, a b c d anticlockwise seen from outside; the picture repeats w × h times across it. */
function face(pts, w, h) {
  const [a, b, c, d] = pts;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w, 0, w, h, 0, 0, w, h, 0, h], 2));
  g.computeVertexNormals();
  return g;
}

/** A box, less the faces named in `skip` (for example '-z+y': the back and the top). */
function box(x0, x1, y0, y1, z0, z1, skip = '-z') {
  const X = x1 - x0, Y = y1 - y0, Z = z1 - z0, out = [];
  if (!skip.includes('+z')) out.push(face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], X, Y));
  if (!skip.includes('-z')) out.push(face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], X, Y));
  if (!skip.includes('+x')) out.push(face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], Z, Y));
  if (!skip.includes('-x')) out.push(face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], Z, Y));
  if (!skip.includes('+y')) out.push(face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], X, Z));
  if (!skip.includes('-y')) out.push(face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], X, Z));
  return out;
}

/** A frame round an opening: two posts, a lintel above and a sill below. */
function frame(T, X0, X1, Y0, Y1, { d = 0.1, tm = 0.1, sill = 0.16, sillH = 0.07, lintel = true } = {}) {
  T.push(...box(X0 - tm, X0, Y0, Y1, 0, d, '-z+y-y'), ...box(X1, X1 + tm, Y0, Y1, 0, d, '-z+y-y'));
  if (lintel) T.push(...box(X0 - tm, X1 + tm, Y1, Y1 + tm, 0, d + 0.03, '-z'));
  if (sill) T.push(...box(X0 - tm * 0.7, X1 + tm * 0.7, Y0 - sillH, Y0, 0, sill, '-z'));
}

/** Thin bars across a window (flat, front only): `across` panes side to side, and one bar across the middle if `mid`. */
function mullions(T, X0, X1, Y0, Y1, across, mid, z, t = 0.035) {
  for (let i = 1; i < across; i++) {
    const x = X0 + ((X1 - X0) * i) / across;
    T.push(face([[x - t, Y0, z], [x + t, Y0, z], [x + t, Y1, z], [x - t, Y1, z]], 2 * t, Y1 - Y0));
  }
  if (mid) {
    const y = (Y0 + Y1) / 2;
    T.push(face([[X0, y - t, z], [X1, y - t, z], [X1, y + t, z], [X0, y + t, z]], X1 - X0, 2 * t));
  }
}

// ───────────── the parts of each kind of house ─────────────

/**
 * Where a rectangle of a panel is, in metres: across (x) and up (y). `span` is the panel's width in metres, `tall` its height, and `floor`
 * the storey it is on (0 ground, 1 the upper floor).
 */
function at([x, y, w, h], span, tall, floor = 0) {
  return { X0: (x / 256 - 0.5) * span, X1: ((x + w) / 256 - 0.5) * span, Y1: tall * floor + (1 - y / 256) * tall, Y0: tall * floor + (1 - (y + h) / 256) * tall };
}

/** Parts for the front wall go out from z = D/2; the side walls' parts are turned to face along x. */
function place(list, geos, where) {
  for (const g of geos) {
    if (where === 'front') g.translate(0, 0, FZ);
    else if (where === 'right') { g.rotateY(Math.PI / 2); g.translate(W / 2, 0, 0); }
    else { g.rotateY(-Math.PI / 2); g.translate(-W / 2, 0, 0); }
    list.push(g);
  }
}

/** 1945: the wooden machiya. Wooden posts, lintels and sills round the lattice windows, the shop doorway and the upper window. */
function oldHouse(shop, two) {
  const T = [], C = [];
  const O = OPEN.old;
  const koshi = (rect, floor, where = 'front') => {
    const span = where === 'front' ? W : D, tall = where === 'front' ? G : (two ? 2 * G : G);
    const { X0, X1, Y0, Y1 } = at(rect, span, tall, floor);
    const t = [], c = [];
    frame(t, X0, X1, Y0, Y1, { d: 0.15, tm: 0.13, sill: 0.22, sillH: 0.09 });
    // the lattice itself: upright slats, 7 cm to a slat, in front of a dark recess, with the shadow of the frame falling on it
    c.push(face([[X0, Y0, 0.09], [X1, Y0, 0.09], [X1, Y1, 0.09], [X0, Y1, 0.09]], (X1 - X0) / 0.07, (Y1 - Y0) / 0.32));
    place(T, t, where);
    place(C, c, where);
  };
  if (shop) {
    koshi(O.shop.koshi, 0);
    // the shop doorway: posts, the head-beam, a threshold, and the rod the noren curtain hangs from
    const t = [], door = at(O.shop.door, W, G);
    frame(t, door.X0, door.X1, door.Y0, door.Y1, { d: 0.12, tm: 0.12, sill: 0.1, sillH: 0.04 });
    t.push(...box(door.X0, door.X1, door.Y1 - 0.1, door.Y1 - 0.04, 0, 0.2, '-z'));
    // the signboard's edges (the lettering stays painted)
    const s = at(O.shop.sign, W, G);
    t.push(...box(s.X0 - 0.05, s.X1 + 0.05, s.Y1, s.Y1 + 0.06, 0, 0.12, '-z'), ...box(s.X0 - 0.05, s.X1 + 0.05, s.Y0 - 0.06, s.Y0, 0, 0.12, '-z'));
    place(T, t, 'front');
  } else {
    koshi(O.home.koshiA, 0);
    koshi(O.home.koshiB, 0);
  }
  if (two) koshi(O.upper.koshi, 1);
  // the paper-screen window high in each side wall: a frame and the grid of bars (kumiko) over the paper
  for (const where of ['right', 'left']) {
    const { X0, X1, Y0, Y1 } = at(O.side.shoji, D, two ? 2 * G : G);
    const t = [];
    frame(t, X0, X1, Y0, Y1, { d: 0.08, tm: 0.07, sill: 0.12, sillH: 0.05 });
    mullions(t, X0, X1, Y0, Y1, 4, true, 0.03, 0.02);
    place(T, t, where);
  }
  return { T, C };
}

/** 1958 and today: window frames with their bars, the shop's glass front, a door, and an awning (1958) or a balcony (today). */
function townHouse(modern, shop, two) {
  const T = [], C = [];
  const O = OPEN[modern ? 'modern' : 'new'];
  const win = (rect, where, floor = 0) => {
    const span = where === 'front' ? W : D, tall = where === 'front' ? G : (two ? 2 * G : G);
    const { X0, X1, Y0, Y1 } = at(rect, span, tall, floor);
    const t = [];
    frame(t, X0, X1, Y0, Y1, { d: 0.09, tm: 0.07, sill: 0.14, sillH: 0.06 });
    mullions(t, X0, X1, Y0, Y1, rect[4] ?? 2, true, 0.04);
    place(T, t, where);
  };
  if (shop) {
    win(O.shop.front, 'front');
    const t = [], door = at(O.shop.door, W, G);
    frame(t, door.X0, door.X1, door.Y0, door.Y1, { d: 0.1, tm: 0.07, sill: 0.1, sillH: 0.04 });
    // the sign band's edges
    const s = at(O.shop.sign, W, G);
    t.push(...box(s.X0 - 0.04, s.X1 + 0.04, s.Y1, s.Y1 + 0.07, 0, 0.14, '-z'), ...box(s.X0 - 0.04, s.X1 + 0.04, s.Y0 - 0.07, s.Y0, 0, 0.14, '-z'));
    place(T, t, 'front');
    const a = at(O.shop.awning, W, G), c = [], tt = [];
    if (!modern) {
      // a striped awning sloping out over the shop front, with its valance
      const hi = a.Y1 + 0.02, lo = a.Y0 - 0.38, out = 0.95;
      c.push(face([[a.X0, lo, out], [a.X1, lo, out], [a.X1, hi, 0], [a.X0, hi, 0]], (a.X1 - a.X0) / 0.3, 1.5));
      c.push(face([[a.X0, lo - 0.17, out], [a.X1, lo - 0.17, out], [a.X1, lo, out], [a.X0, lo, out]], (a.X1 - a.X0) / 0.3, 0.4));
      place(C, c, 'front');
    } else {
      // the roll-shutter box over the shop window
      tt.push(...box(a.X0, a.X1, a.Y0 - 0.02, a.Y1 + 0.02, 0, 0.2, '-z'));
      place(T, tt, 'front');
    }
  } else {
    win(O.home.winA, 'front');
    win(O.home.winB, 'front');
    const t = [], door = at(O.home.door, W, G);
    frame(t, door.X0, door.X1, door.Y0, door.Y1, { d: 0.1, tm: 0.07, sill: 0.1, sillH: 0.04 });
    // a little flat canopy over the front door
    t.push(...box(door.X0 - 0.25, door.X1 + 0.25, door.Y1 + 0.12, door.Y1 + 0.18, 0, 0.85, '-z'));
    place(T, t, 'front');
  }
  if (two) {
    win(O.upper.winA, 'front', 1);
    win(O.upper.winB, 'front', 1);
    const b = at(O.upper.balcony, W, G, 1);
    if (modern) {
      // a balcony: a slab standing out from the wall, and a rail of upright bars round its front and ends
      const t = [], c = [], out = 0.85, slab = b.Y0 - 0.02;
      t.push(...box(b.X0, b.X1, slab - 0.14, slab, 0, out, '-z'));
      t.push(...box(b.X0, b.X1, b.Y1 - 0.04, b.Y1 + 0.03, out - 0.04, out + 0.02, '-z'));
      c.push(face([[b.X0, slab, out], [b.X1, slab, out], [b.X1, b.Y1, out], [b.X0, b.Y1, out]], (b.X1 - b.X0) / 0.12, 1));
      for (const x of [b.X0, b.X1]) c.push(face([[x, slab, 0], [x, slab, out], [x, b.Y1, out], [x, b.Y1, 0]], out / 0.12, 1));
      place(T, t, 'front');
      place(C, c, 'front');
    } else {
      // the floor band between the storeys
      const t = [], f = at([0, 150, 256, 6], W, G, 1);
      t.push(...box(f.X0, f.X1, f.Y0, f.Y1, 0, 0.06, '-z'));
      place(T, t, 'front');
    }
  }
  for (const side of ['right', 'left']) win(O.side.win, side);
  return { T, C };
}

// ───────────── materials ─────────────

/** Upright slats on a clear ground (see-through between), seven centimetres to a slat; a thin rail across at the top of each repeat. */
function slatTexture(color, pitchPx = 32, bar = 0.5) {
  const c = document.createElement('canvas');
  c.width = pitchPx; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(pitchPx * (0.5 - bar / 2), 0, pitchPx * bar, 64);
  g.fillRect(0, 0, pitchPx, 5);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(pitchPx * (0.5 - bar / 2), 0, 2, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Stripes of an awning, red and cream, a pair to the repeat. */
function awningTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#b5352c'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#efe9da'; g.fillRect(32, 0, 32, 32);
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 26, 64, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

let MATS = null;
/** The two materials of a style: [solid trim, cards (the lattice, the awning or the balcony rail)]. */
export function detailMaterials(style) {
  MATS ??= {};
  if (MATS[style]) return MATS[style];
  const wood = detail('planks_d', 1, 1);
  const trim = style === 'old'
    ? new THREE.MeshLambertMaterial({ map: wood, color: 0x6e5444 })
    : style === 'new'
      ? new THREE.MeshLambertMaterial({ map: wood, color: 0x7a6552 })
      : new THREE.MeshLambertMaterial({ color: 0x8c9096 });
  const card = style === 'old'
    ? new THREE.MeshLambertMaterial({ map: slatTexture('#7a5c44'), alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide })
    : style === 'new'
      ? new THREE.MeshLambertMaterial({ map: awningTexture(), side: THREE.DoubleSide })
      : new THREE.MeshLambertMaterial({ map: slatTexture('#5c6066', 32, 0.18), alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide });
  return (MATS[style] = [trim, card]);
}

/** The geometry of one kind of house's solid parts, in two groups for the two materials. `kind`: 0 shop 1F, 1 shop 2F, 2 home 1F, 3 home 2F. */
export function detailGeometry(style, kind) {
  const shop = kind < 2, two = kind % 2 === 1;
  const { T, C } = style === 'old' ? oldHouse(shop, two) : townHouse(style === 'modern', shop, two);
  const parts = [mergeGeometries(T, false)];
  if (C.length) parts.push(mergeGeometries(C, false));
  return mergeGeometries(parts, true);
}
