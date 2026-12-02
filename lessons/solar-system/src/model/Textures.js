import * as THREE from 'three';
import { rng } from '../../../../shared/fx/Blend.js';

// Surface pictures. The real maps (see ../../CREDITS.md) are WebP files in textures/: every world has a 1024 wide one for the row of
// planets, and the big ones also a 2048 wide one for the close-up (loaded only while it is on show, then let go, to spare the
// headset's memory). The big moons have no usable map, so they are drawn here, in code, from a fixed seed (the same on every headset).

const loader = new THREE.TextureLoader();
const base = new URL('../../textures/', import.meta.url);
let anisotropy = 4;

export const setAnisotropy = (n) => { anisotropy = n; };

/** A map by name and size: load('earth', 1) or load('earth', 2). Colour maps are sRGB; `data` ones (clouds) are used as an alpha mask. */
export async function load(name, size = 1, { data = false } = {}) {
  const t = await loader.loadAsync(new URL(`${name}-${size}k.webp`, base).href);
  t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

export async function loadRing() {
  const t = await loader.loadAsync(new URL('saturn-ring.webp', base).href);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ───────────── the moons drawn in code ─────────────

const W = 512;
const H = 256;

/** Smooth value noise that repeats round the world (x is the longitude). */
function makeNoise(seed) {
  const random = rng(seed);
  const N = 64;
  const grid = Float32Array.from({ length: N * N }, () => random());
  const at = (i, j) => grid[(((j % N) + N) % N) * N + (((i % N) + N) % N)];
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = smooth(x - i);
    const fy = smooth(y - j);
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
  };
}

const fbm = (noise, x, y, octaves = 5) => {
  let v = 0;
  let a = 0.5;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    v += a * noise(x * f, y * f);
    a *= 0.5;
    f *= 2;
  }
  return v;
};

const hex = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Fill the picture pixel by pixel: colour(u, v, n1, n2) → [r, g, b]. */
function paint(seed, colour, scale = 6) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const n1 = makeNoise(seed);
  const n2 = makeNoise(seed + 77);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / H;
      // the noise repeats along x so the left and right edges meet
      const a = fbm(n1, u * scale * 4, v * scale * 2);
      const b = fbm(n2, u * scale * 2 + 9, v * scale);
      const c = colour(u, v, a, b);
      const k = (y * W + x) * 4;
      img.data[k] = c[0];
      img.data[k + 1] = c[1];
      img.data[k + 2] = c[2];
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, ctx };
}

/** Round craters: a dark floor and a bright rim (the picture wraps, so a crater near an edge is drawn on both sides). */
function craters(ctx, seed, count, [rMin, rMax], { floor = 'rgba(0,0,0,0.22)', rim = 'rgba(255,255,255,0.16)' } = {}) {
  const random = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = random() * W;
    const y = H * 0.08 + random() * H * 0.84;
    const r = rMin + (rMax - rMin) * random() * random();
    for (const dx of [0, -W, W]) {
      const g = ctx.createRadialGradient(x + dx, y, r * 0.15, x + dx, y, r);
      g.addColorStop(0, floor);
      g.addColorStop(0.72, floor);
      g.addColorStop(0.88, rim);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x + dx, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Long cracks and ridges: random walks drawn as thin lines. */
function cracks(ctx, seed, count, colour, width = 1.2, length = 90) {
  const random = rng(seed);
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  for (let i = 0; i < count; i++) {
    let x = random() * W;
    let y = H * 0.1 + random() * H * 0.8;
    let a = random() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < length / 6; s++) {
      a += (random() - 0.5) * 0.7;
      x += Math.cos(a) * 6;
      y += Math.sin(a) * 6;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

const MAKERS = {
  // sulphur yellows and oranges, with dark volcanic craters
  io(seed) {
    const [yellow, orange, pale, dark] = [hex(0xd8c25a), hex(0xc9772c), hex(0xeee6a6), hex(0x3a2a1c)];
    const { canvas, ctx } = paint(seed, (u, v, a, b) => mix(mix(yellow, orange, Math.min(1, Math.max(0, (a - 0.3) * 2.4))), pale, Math.max(0, (b - 0.55) * 2.2)));
    const random = rng(seed + 5);
    for (let i = 0; i < 70; i++) {
      const x = random() * W;
      const y = H * 0.1 + random() * H * 0.8;
      const r = 2 + random() * 5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
      g.addColorStop(0, `rgba(${dark[0]},${dark[1]},${dark[2]},0.95)`);
      g.addColorStop(0.45, 'rgba(120,40,20,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    return canvas;
  },
  // a pale shell of ice cut by long brown cracks
  europa(seed) {
    const [cream, white, brown] = [hex(0xe4ddc9), hex(0xf6f2e8), hex(0xb08a62)];
    const { canvas, ctx } = paint(seed, (u, v, a, b) => mix(mix(cream, white, a), brown, Math.max(0, (b - 0.6) * 1.6)));
    cracks(ctx, seed + 1, 46, 'rgba(120, 78, 48, 0.55)', 1.3, 150);
    cracks(ctx, seed + 2, 30, 'rgba(150, 105, 70, 0.35)', 2.4, 120);
    return canvas;
  },
  // dark and light terrain with bright young craters
  ganymede(seed) {
    const [dark, light] = [hex(0x6c6459), hex(0xb9b2a4)];
    const { canvas, ctx } = paint(seed, (u, v, a, b) => mix(dark, light, Math.min(1, Math.max(0, (a - 0.35) * 2.6))), 7);
    craters(ctx, seed + 3, 90, [3, 14], { floor: 'rgba(60,55,48,0.35)', rim: 'rgba(235,235,230,0.28)' });
    cracks(ctx, seed + 4, 22, 'rgba(210,205,195,0.28)', 1.6, 160);
    return canvas;
  },
  // dark and covered in bright craters
  callisto(seed) {
    const [dark, mid] = [hex(0x4c443c), hex(0x786e62)];
    const { canvas, ctx } = paint(seed, (u, v, a) => mix(dark, mid, a), 8);
    craters(ctx, seed + 3, 260, [2, 9], { floor: 'rgba(110,100,90,0.35)', rim: 'rgba(228,224,214,0.55)' });
    craters(ctx, seed + 6, 20, [10, 24], { floor: 'rgba(80,72,64,0.3)', rim: 'rgba(240,236,226,0.4)' });
    return canvas;
  },
  // an orange haze with faint bands
  titan(seed) {
    const [a1, a2] = [hex(0xd9993e), hex(0xe9b866)];
    return paint(seed, (u, v, a, b) => mix(mix(a1, a2, a), hex(0xc47a2c), Math.abs(Math.sin(v * Math.PI * 5 + b * 3)) * 0.18), 3).canvas;
  },
  // a pink-white ice ball with a pitted, melon-skin surface
  triton(seed) {
    const [pink, white, brown] = [hex(0xe3cdc1), hex(0xf2ece6), hex(0xa68779)];
    const { canvas, ctx } = paint(seed, (u, v, a, b) => mix(mix(pink, white, a), brown, Math.max(0, (b - 0.58) * 1.9) * (0.4 + v * 0.9)), 10);
    cracks(ctx, seed + 1, 50, 'rgba(70, 58, 58, 0.45)', 1, 40);
    return canvas;
  },
  // grey, with a dark red cap at the north
  charon(seed) {
    const [grey, light, red] = [hex(0x8d8a88), hex(0xb2afad), hex(0x6e403b)];
    const { canvas, ctx } = paint(seed, (u, v, a) => mix(mix(grey, light, a), red, Math.max(0, 1 - v * 4.5)), 6);
    craters(ctx, seed + 3, 60, [3, 12], { floor: 'rgba(40,40,40,0.25)', rim: 'rgba(235,235,235,0.18)' });
    return canvas;
  },
  // small, dark and rocky
  rock(seed) {
    const [dark, light] = [hex(0x5e5750), hex(0x93897d)];
    const { canvas, ctx } = paint(seed, (u, v, a) => mix(dark, light, a), 9);
    craters(ctx, seed + 3, 140, [2, 12], { floor: 'rgba(30,26,22,0.35)', rim: 'rgba(230,220,205,0.2)' });
    return canvas;
  },
  // tan and cream, with a dark rusty band round the equator and the big bright heart-shaped plain (Tombaugh Regio) that the New Horizons
  // spacecraft found in 2015
  pluto(seed) {
    const [tan, cream, rust] = [hex(0xc8aa8e), hex(0xe9dccb), hex(0x8a5b45)];
    const { canvas, ctx } = paint(seed, (u, v, a, b) => {
      const band = Math.exp(-(((v - 0.52) / 0.17) ** 2));
      return mix(mix(tan, cream, Math.min(1, Math.max(0, (a - 0.4) * 2))), rust, Math.min(1, band * Math.max(0, (b - 0.32) * 2.4)));
    }, 6);
    const r = 36;
    ctx.save();
    ctx.translate(W * 0.6, H * 0.42);
    ctx.shadowColor = 'rgba(250, 244, 234, 0.9)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(248, 240, 228, 0.92)';
    ctx.beginPath();
    ctx.moveTo(0, r * 0.9);
    ctx.bezierCurveTo(-r * 1.55, -r * 0.2, -r * 0.62, -r * 1.35, 0, -r * 0.45);
    ctx.bezierCurveTo(r * 0.62, -r * 1.35, r * 1.55, -r * 0.2, 0, r * 0.9);
    ctx.fill();
    ctx.restore();
    craters(ctx, seed + 3, 40, [2, 8], { floor: 'rgba(60,40,30,0.18)', rim: 'rgba(255,255,255,0.12)' });
    return canvas;
  },
  // clean white ice
  ice(seed) {
    const [white, blue] = [hex(0xf5f8fb), hex(0xcfdbe6)];
    const { canvas, ctx } = paint(seed, (u, v, a) => mix(white, blue, a), 6);
    cracks(ctx, seed + 1, 40, 'rgba(90, 120, 150, 0.35)', 1.1, 110);
    return canvas;
  },
};

const made = new Map();

/** A drawn moon surface (cached; made the first time it is asked for). */
export function moonMap(kind) {
  if (!MAKERS[kind]) throw new Error(`no drawn surface called ${kind}`);
  if (!made.has(kind)) {
    const t = new THREE.CanvasTexture(MAKERS[kind](Object.keys(MAKERS).indexOf(kind) * 131 + 17));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    made.set(kind, t);
  }
  return made.get(kind);
}

