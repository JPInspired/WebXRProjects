import * as THREE from 'three';
import { rng } from './layout.js';
import { eyeAt, MOUTH_LAT } from './head.js';

// The faces of the townspeople: one picture sheet holds a painted face for every different person (eyes with a lid, an iris and a highlight, brows,
// nose shading, lips, cheeks, and the lines of age) and one plain white square that every other part of every person points at (their colour then
// comes from the part itself). A head is mapped onto its square by angle (straight ahead is the middle of the face, 120 degrees across and 120 degrees
// from the forehead to the chin), so the painted features sit where the nose, ears and skull are, and everything beyond the face is plain skin.

const CELL = 256, COLS = 8, ROWS = 8, W = CELL * COLS, H = CELL * ROWS;
export const SHEET = { cell: CELL, cols: COLS, rows: ROWS, white: COLS * ROWS - 1, capacity: COLS * ROWS - 1 };
const SPAN = (120 * Math.PI) / 180, TOP = (50 * Math.PI) / 180, EDGE = 8 / CELL; // the face covers 8..248 px of its 256 px square
const PX = 2; // pixels per degree
const X = (phi) => 128 + phi * PX; // across (degrees to the right of straight ahead)
const Y = (lat) => 8 + (50 - lat) * PX; // down (degrees above the horizon of the face)

const css = (hex, a = 1) => { const c = new THREE.Color(hex).convertLinearToSRGB(); return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`; };
const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

/** Where in the sheet each vertex of a head goes (the head is centred at height `cy`, its face towards +z). */
export function headUV(cell, g, cy) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const ox = (cell % COLS) * CELL, oy = Math.floor(cell / COLS) * CELL;
  const clamp = (v) => Math.min(1 - EDGE, Math.max(EDGE, v));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) - cy, z = p.getZ(i);
    const fx = clamp(0.5 + Math.atan2(x, z) / SPAN), fy = clamp((TOP - Math.atan2(y, Math.hypot(x, z))) / SPAN);
    uv[i * 2] = (ox + fx * CELL) / W;
    uv[i * 2 + 1] = 1 - (oy + fy * CELL) / H;
  }
  return uv;
}

/** Where each vertex of an eyeball (centre `c`, radius `rho`) looks in its square: the front half is mapped straight on, the rest is the white edge. */
export function eyeUV(cell, g, c, rho) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), ox = (cell % COLS) * CELL, oy = Math.floor(cell / COLS) * CELL;
  for (let i = 0; i < p.count; i++) {
    const dz = p.getZ(i) - c[2], k = dz > 0 ? 1 : 0.97 / Math.max(0.97, Math.hypot(p.getX(i) - c[0], p.getY(i) - c[1]) / rho * 1);
    const fx = 0.5 + 0.5 * Math.max(-0.98, Math.min(0.98, ((p.getX(i) - c[0]) / rho) * (dz > 0 ? 1 : k))), fy = 0.5 - 0.5 * Math.max(-0.98, Math.min(0.98, ((p.getY(i) - c[1]) / rho) * (dz > 0 ? 1 : k)));
    uv[i * 2] = (ox + fx * CELL) / W;
    uv[i * 2 + 1] = 1 - (oy + fy * CELL) / H;
  }
  return uv;
}

/** The white square's centre, which every part but a head points at. */
export function whiteUV() {
  const c = SHEET.white;
  return [(((c % COLS) + 0.5) * CELL) / W, 1 - ((Math.floor(c / COLS) + 0.5) * CELL) / H];
}

export class FaceSheet {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.g = this.canvas.getContext('2d');
    this.g.fillStyle = '#fff';
    this.g.fillRect(0, 0, W, H);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
  }

  /**
   * Paints one face into its square. `o`: skin (hex), hair (hex), female, kid (0 for a grown-up to 1 for a small child), elder, lip (hex), iris (hex),
   * stubble, makeup, crease (a fold above the eye), seed.
   */
  paint(cell, o) {
    const g = this.g, r = rng(o.seed), kid = o.kid ?? 0, female = !!o.female, elder = !!o.elder;
    g.save();
    g.translate((cell % COLS) * CELL, Math.floor(cell / COLS) * CELL);
    g.beginPath();
    g.rect(0, 0, CELL, CELL);
    g.clip();
    g.fillStyle = css(o.skin);
    g.fillRect(0, 0, CELL, CELL);
    const dark = mixHex(o.skin, 0x3a1a10, 0.45), warm = mixHex(o.skin, 0xc05a50, 0.5), light = mixHex(o.skin, 0xffffff, 0.35);
    const soft = (px, fn) => { g.filter = px ? `blur(${px}px)` : 'none'; fn(); g.filter = 'none'; };
    const blob = (x, y, rx, ry, col, a, blur = 3, rot = 0) => soft(blur, () => { g.fillStyle = css(col, a); g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); });
    const eye = eyeAt(kid), ex = eye.phi, ey = Y(eye.lat), mouthLat = o.near ? MOUTH_LAT : -29 + 2 * kid, my = Y(mouthLat);
    const hw = 23 + 3 * kid + (female ? 1 : 0), hh = (8.2 + 3.6 * kid + (female ? 1 : 0)) * (elder ? 0.86 : 1);

    // light and shade over the face: a lighter forehead and nose bridge, the hollows of the eyes, the cheekbones, the sides of the nose, under the lip and chin
    blob(X(0), Y(32), 40, 26, light, 0.35, 8);
    for (const s of [-1, 1]) {
      blob(X(s * ex), ey - 2, hw * 1.5, hh * 3.0, dark, 0.2, 8); // the hollow of the eye
      blob(X(s * 25), Y(-12), 22 + 4 * kid, 17 + 4 * kid, warm, (female ? 0.3 : 0.18) + 0.25 * kid, 9); // the cheek, rosy
      blob(X(s * 38), Y(-6), 14, 30, dark, 0.2, 10); // the side of the face turning away
      blob(X(s * 9), Y(-26), 8, 18, dark, elder ? 0.22 : 0.1, 4, s * 0.25); // the fold from nose to mouth
    }
    blob(X(0), Y(-52), 26, 12, dark, 0.12 + 0.05 * (1 - kid), 6); // the chin's shadow under the lip
    blob(X(0), Y(-68), 60, 14, dark, 0.3, 9); // under the jaw

    // the nose: the bridge's two edges, the tip's light, the nostrils and the shade underneath (a sculpted head has its own)
    if (!o.near) for (const s of [-1, 1]) {
      soft(3, () => { g.strokeStyle = css(dark, 0.32); g.lineWidth = 7; g.beginPath(); g.moveTo(X(s * 6.5), Y(7)); g.quadraticCurveTo(X(s * 7.5), Y(-2), X(s * 8), Y(-8)); g.stroke(); });
      blob(X(s * 4.2), Y(-10.5), 3.2, 2.2, 0x1a0c08, 0.55, 1, s * 0.4); // the nostril
      blob(X(s * 7), Y(-9), 5, 6, dark, 0.2, 3); // the wing of the nose
    }
    if (!o.near) { blob(X(0), Y(-6), 6, 8, light, 0.4, 4); blob(X(0), Y(-14), 11, 4.5, dark, 0.3, 3); }

    // the eyes
    const lash = 0x17100c;
    for (const s of [-1, 1]) {
      if (o.near) { // the eyeball is its own shape: paint only the lash line along the lid's edge, and the fold above it
        const pt = (t, side) => [X(s * (eye.phi + t * eye.a)), Y(eye.lat + (t * eye.a) * 0.2 + side * eye.b * Math.sqrt(Math.max(0, 1 - t * t)))];
        g.lineCap = 'round';
        g.strokeStyle = css(lash);
        g.lineWidth = female ? 3.6 : 2.8;
        g.beginPath(); for (let k = -10; k <= 10; k++) { const p = pt(k / 10, 1); k === -10 ? g.moveTo(...p) : g.lineTo(...p); } g.stroke();
        g.lineWidth = 1.3;
        g.strokeStyle = css(dark, 0.7);
        g.beginPath(); for (let k = -10; k <= 10; k++) { const p = pt(k / 10, -1); k === -10 ? g.moveTo(...p) : g.lineTo(...p); } g.stroke();
        if (female) { g.lineWidth = 1.3; g.strokeStyle = css(lash); for (let k = 0; k < 6; k++) { const p = pt(-0.3 + k * 0.2, 1); g.beginPath(); g.moveTo(...p); g.lineTo(p[0] + s * 2.5, p[1] - 3); g.stroke(); } }
        continue;
      }
      const x = X(s * ex), ix = x - s * hw, iy = ey + hh * 0.3, ox = x + s * hw, oy = ey - hh * 0.25;
      const upper = () => { g.moveTo(ix, iy); g.bezierCurveTo(x - s * hw * 0.45, ey - hh * 1.55, x + s * hw * 0.35, ey - hh * 1.45, ox, oy); };
      const shape = () => { upper(); g.bezierCurveTo(x + s * hw * 0.35, ey + hh * 0.95, x - s * hw * 0.4, ey + hh * 1.05, ix, iy); };
      g.save();
      g.beginPath();
      shape();
      g.clip();
      const sc = g.createLinearGradient(0, ey - hh * 1.5, 0, ey + hh);
      sc.addColorStop(0, css(0xb8b0a8)); sc.addColorStop(0.35, css(0xf1ede7)); sc.addColorStop(1, css(0xe0d6cc));
      g.fillStyle = sc;
      g.fillRect(ix - 40, ey - 30, 120, 60);
      const irx = x + s * hw * 0.04, iry = ey - hh * 0.1, ri = hh * 1.22;
      const ig = g.createRadialGradient(irx, iry + ri * 0.25, ri * 0.1, irx, iry, ri);
      ig.addColorStop(0, css(mixHex(o.iris ?? 0x3a2416, 0xb88a5a, 0.35))); ig.addColorStop(0.65, css(o.iris ?? 0x3a2416)); ig.addColorStop(1, css(0x120a06));
      g.fillStyle = ig;
      g.beginPath(); g.arc(irx, iry, ri, 0, Math.PI * 2); g.fill();
      g.fillStyle = css(0x050302);
      g.beginPath(); g.arc(irx, iry, ri * 0.46, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.92)';
      g.beginPath(); g.arc(irx - ri * 0.38, iry - ri * 0.38, ri * 0.24, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath(); g.arc(irx + ri * 0.35, iry + ri * 0.42, ri * 0.14, 0, Math.PI * 2); g.fill();
      const lid = g.createLinearGradient(0, ey - hh * 1.5, 0, ey - hh * 0.2);
      lid.addColorStop(0, 'rgba(20,8,4,0.55)'); lid.addColorStop(1, 'rgba(20,8,4,0)');
      g.fillStyle = lid;
      g.fillRect(ix - 40, ey - hh * 1.6, 120, hh * 1.5); // the lid's shadow on the eyeball
      g.restore();
      g.strokeStyle = css(mixHex(o.skin, 0xc05a50, 0.5), 0.8); // the pink corner
      g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(ix, iy - 1); g.lineTo(ix + s * 3, iy + 0.6); g.stroke();
      g.strokeStyle = css(lash); // the lash line, thick, with a flick at the outer corner
      g.lineWidth = female ? 4.4 : 3.6 + kid * 0.4;
      g.lineCap = 'round';
      g.beginPath(); upper(); g.stroke();
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + s * 5, oy - (female ? 3 : 1.6)); g.stroke();
      if (female || kid > 0.2) { // a few lashes
        g.lineWidth = 1.3;
        for (let k = 0; k < 6; k++) {
          const t = 0.3 + k * 0.12, lx = x + s * hw * (t * 1.7 - 0.7), ly = ey - hh * (1.2 - Math.abs(t - 0.5) * 1.1);
          g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + s * 3, ly - 3.2); g.stroke();
        }
      }
      g.strokeStyle = css(dark, 0.55); // the lower lid
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(ix + s * 2, iy + 0.8); g.bezierCurveTo(x - s * hw * 0.4, ey + hh * 1.05, x + s * hw * 0.35, ey + hh * 0.95, ox, oy + 1); g.stroke();
      if (o.crease !== false) { // the fold of the lid, a little above
        soft(1, () => { g.strokeStyle = css(dark, elder ? 0.6 : 0.42); g.lineWidth = 1.7; g.beginPath(); g.moveTo(ix + s * 5, iy - hh * 0.6); g.bezierCurveTo(x - s * hw * 0.35, ey - hh * 2.2, x + s * hw * 0.4, ey - hh * 2.1, ox + s * 1, oy - hh * 0.7); g.stroke(); });
      }
      if (elder) { // bags under the eye, and the lines at its outer corner
        soft(1.5, () => { g.strokeStyle = css(dark, 0.3); g.lineWidth = 2.2; g.beginPath(); g.moveTo(x - s * hw * 0.6, ey + hh * 2.1); g.quadraticCurveTo(x, ey + hh * 2.9, x + s * hw * 0.8, ey + hh * 2.0); g.stroke(); });
        soft(0.8, () => { g.strokeStyle = css(dark, 0.4); g.lineWidth = 1; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(ox + s * 4, oy + k * 3); g.lineTo(ox + s * 15, oy + k * 7 - 1); g.stroke(); } });
      }
    }

    // the brows: a tapered shape in hair colour, then fine strokes over it
    const browY = ey - hh * 2.6 - (kid ? 0 : 1), thick = (female ? 5.4 : 8.6) * (1 - kid * 0.3) * (elder ? 0.85 : 1);
    const arch = female ? 3.4 : 1.6;
    for (const s of [-1, 1]) {
      const bx = (k) => X(s * ex) + s * hw * k;
      const pts = [[bx(-1.05), browY + 3], [bx(-0.4), browY - arch * 0.6], [bx(0.2), browY - arch], [bx(0.8), browY + 1.5], [bx(1.35), browY + (female ? 6 : 4)]];
      g.fillStyle = css(o.hair, 0.97);
      g.beginPath();
      pts.forEach(([px, py], k) => { const t = thick * (k === 0 ? 0.9 : k === 4 ? 0.3 : 1 - k * 0.12); k ? g.lineTo(px, py - t / 2) : g.moveTo(px, py - t / 2); });
      for (let k = pts.length - 1; k >= 0; k--) { const t = thick * (k === 0 ? 0.9 : k === 4 ? 0.3 : 1 - k * 0.12); g.lineTo(pts[k][0], pts[k][1] + t / 2); }
      g.closePath();
      soft(0.8, () => g.fill());
      g.lineWidth = 0.9;
      for (let k = 0; k < 28; k++) {
        const u = r() * 3.4, i = Math.min(3, Math.floor(u)), f = u - i, px = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, py = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
        g.strokeStyle = css(mixHex(o.hair, r() < 0.5 ? 0x000000 : 0x7a6a5a, 0.3), 0.7);
        g.beginPath(); g.moveTo(px - s * 1.5, py + (r() - 0.3) * thick * 0.7); g.lineTo(px + s * 2.5, py - 1 + (r() - 0.5) * thick * 0.7); g.stroke();
      }
    }

    // the mouth: an upper lip with its bow, a fuller lower lip, the line between, a shine, and the shade under
    const mw = (female ? 18 : 19.5) - 4 * kid, ut = (female ? 6 : 5) - 0.7 * kid, lt = (female ? 9 : 7.4) - 1 * kid;
    const lip = o.lip ?? mixHex(o.skin, 0xa8403f, female ? 0.68 : 0.55);
    blob(X(0), my + lt + 4, 15, 5, dark, 0.22, 3);
    g.fillStyle = css(mixHex(lip, 0x000000, 0.12));
    g.beginPath();
    g.moveTo(X(0) - mw, my);
    g.bezierCurveTo(X(0) - mw * 0.6, my - ut * 1.1, X(0) - mw * 0.25, my - ut * 1.45, X(0), my - ut * 0.9);
    g.bezierCurveTo(X(0) + mw * 0.25, my - ut * 1.45, X(0) + mw * 0.6, my - ut * 1.1, X(0) + mw, my);
    g.quadraticCurveTo(X(0), my + 1.2, X(0) - mw, my);
    g.fill();
    g.fillStyle = css(lip);
    g.beginPath();
    g.moveTo(X(0) - mw, my);
    g.quadraticCurveTo(X(0), my + 1.6, X(0) + mw, my);
    g.bezierCurveTo(X(0) + mw * 0.55, my + lt * 1.25, X(0) - mw * 0.55, my + lt * 1.25, X(0) - mw, my);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.28)';
    soft(1.2, () => { g.beginPath(); g.ellipse(X(0), my + lt * 0.62, mw * 0.32, lt * 0.2, 0, 0, Math.PI * 2); g.fill(); });
    g.strokeStyle = css(mixHex(lip, 0x000000, 0.6), 0.9);
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(X(0) - mw - 1, my - 1.2); g.quadraticCurveTo(X(0), my + 1.6, X(0) + mw + 1, my - 1.2); g.stroke();

    // age: lines across the forehead, a furrow between the brows, spots
    if (elder) {
      soft(1.3, () => {
        g.strokeStyle = css(dark, 0.26); g.lineWidth = 1.6;
        for (let k = 0; k < 4; k++) { const yy = Y(27 + k * 6); g.beginPath(); g.moveTo(X(-24 + k), yy); g.quadraticCurveTo(X(0), yy - 3, X(24 - k), yy); g.stroke(); }
        g.beginPath(); g.moveTo(X(-2), browY - 4); g.lineTo(X(-2), browY - 14); g.moveTo(X(2), browY - 4); g.lineTo(X(2), browY - 14); g.stroke();
      });
      for (let k = 0; k < 14; k++) blob(X((r() - 0.5) * 70), Y(-15 + r() * 45), 1.5 + r() * 2, 1.2 + r() * 1.6, 0x6a4a2a, 0.35, 1);
    }
    // five o'clock shadow on a man's jaw and lip
    if (o.stubble) {
      g.fillStyle = css(o.hair, 0.5);
      for (let k = 0; k < 1500; k++) {
        const phi = (r() - 0.5) * 80, lat = -62 + r() * 46;
        if (lat > -19 || (lat > -36 && Math.abs(phi) < 14 && lat < -23)) continue; // not on the mouth
        const edge = Math.abs(phi) > 26 + (lat + 40) * 0.2;
        if (edge) continue;
        g.globalAlpha = 0.08 + r() * 0.14;
        g.fillRect(X(phi), Y(lat), 1.3, 1.3);
      }
      g.globalAlpha = 1;
    }
    if (o.makeup) { // eye shadow and a stronger lip
      for (const s of [-1, 1]) blob(X(s * ex), ey - hh * 1.4, hw * 1.05, hh * 1.0, mixHex(o.skin, 0x8a5a70, 0.5), 0.22, 4);
    }
    g.restore();
    this.texture.needsUpdate = true;
  }

  /** Paints an eyeball: white, an iris of the given colour with its pupil, a dark ring and a highlight, seen straight on (the sphere's front fills the square). */
  paintEye(cell, iris) {
    const g = this.g;
    g.save();
    g.translate((cell % COLS) * CELL, Math.floor(cell / COLS) * CELL);
    g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip();
    const sc = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    sc.addColorStop(0, css(0xf4f0ea)); sc.addColorStop(0.7, css(0xeee6dc)); sc.addColorStop(1, css(0xc8a89c));
    g.fillStyle = sc; g.fillRect(0, 0, CELL, CELL);
    const R = 46, ig = g.createRadialGradient(128, 136, R * 0.1, 128, 128, R);
    ig.addColorStop(0, css(mixHex(iris, 0xb88a5a, 0.4))); ig.addColorStop(0.7, css(iris)); ig.addColorStop(1, css(0x0e0804));
    g.fillStyle = ig; g.beginPath(); g.arc(128, 128, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(10,6,4,0.7)'; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, R - 1, 0, Math.PI * 2); g.stroke();
    g.fillStyle = css(0x040201); g.beginPath(); g.arc(128, 128, R * 0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(128 - 20, 128 - 22, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.arc(128 + 20, 128 + 24, 6, 0, Math.PI * 2); g.fill();
    g.restore();
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}
