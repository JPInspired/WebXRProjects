// Turns the Poly Haven clear-sky map (CC0, .hdr, 2048 × 1024) into the lesson's sky picture: lessons/hiroshima/textures/sky.webp (the
// sky tone-mapped to an ordinary picture, so the headset needs no HDR decoding), and prints where the sun is in it (used in
// src/world/Atmosphere.js: SKY_SUN).
// usage: node tools/hiroshima/make-sky.cjs <kloofendal_43d_clear_puresky_2k.hdr> <output sky.webp>
const fs = require('fs');
const path = require('path');
const sharp = require(path.join(__dirname, '..', 'lesson-images', 'node_modules', 'sharp'));
const [, , input, output] = process.argv;
if (!input || !output) throw new Error('usage: node make-sky.cjs <sky.hdr> <sky.webp>');

// Radiance .hdr: a text header, a resolution line (-Y height +X width), then run-length coded scanlines of red, green, blue and an exponent
const buf = fs.readFileSync(input);
let p = 0;
const line = () => { let s = ''; while (buf[p] !== 10) s += String.fromCharCode(buf[p++]); p++; return s; };
while (line() !== '') { /* header lines */ }
const res = line().split(" ");
const H = +res[1];
const W = +res[3];
const rgbe = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) {
  if (buf[p] !== 2 || buf[p + 1] !== 2 || ((buf[p + 2] << 8) | buf[p + 3]) !== W) throw new Error('not run-length coded');
  p += 4;
  for (let c = 0; c < 4; c++) {
    let x = 0;
    while (x < W) {
      let n = buf[p++];
      if (n > 128) { n -= 128; const v = buf[p++]; while (n--) rgbe[(y * W + x++) * 4 + c] = v; } else while (n--) rgbe[(y * W + x++) * 4 + c] = buf[p++];
    }
  }
}
// to linear floats, find the sun (the brightest point), and the average brightness (to set the exposure)
const lin = new Float32Array(W * H * 3);
let best = 0, bx = 0, by = 0, sum = 0;
for (let i = 0; i < W * H; i++) {
  const e = rgbe[i * 4 + 3];
  const f = e ? Math.pow(2, e - 136) : 0;
  for (let c = 0; c < 3; c++) lin[i * 3 + c] = rgbe[i * 4 + c] * f;
  const l = 0.2126 * lin[i * 3] + 0.7152 * lin[i * 3 + 1] + 0.0722 * lin[i * 3 + 2];
  sum += l;
  if (l > best) { best = l; bx = i % W; by = Math.floor(i / W); }
}
const exposure = 0.4 / (sum / (W * H));
// the sun's direction in the picture, in the lesson's convention: u = atan2(z, x) / 2π + 0.5, v = asin(y) / π + 0.5 (v up)
const az = ((bx + 0.5) / W - 0.5) * 2 * Math.PI;
const el = (0.5 - (by + 0.5) / H) * Math.PI;
console.log(`sun at pixel ${bx},${by}: azimuth angle (atan2 z,x) ${(az * 180 / Math.PI).toFixed(1)} deg, elevation ${(el * 180 / Math.PI).toFixed(1)} deg; exposure ${exposure.toFixed(2)}`);
// a soft filmic curve, then the usual picture gamma
const out = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H * 3; i++) {
  const c = lin[i] * exposure;
  const t = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); // ACES approximation
  out[i] = Math.round(255 * Math.pow(Math.min(1, Math.max(0, t)), 1 / 2.2));
}
sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 90, effort: 5 }).toFile(output).then(() => console.log('wrote', output, (fs.statSync(output).size / 1024).toFixed(0), 'KB'));
