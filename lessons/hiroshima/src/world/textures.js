import * as THREE from 'three';
import { rng } from './layout.js';
import { OPEN } from './openings.js';

// Pictures drawn once in code (no image files): house fronts, roof tiles, concrete facades, the hall's walls,
// stone, and soft puffs for smoke and cloud.

const loader = new THREE.TextureLoader();

/**
 * A detail picture from textures/ (WebP, CC0 from Poly Haven: see CREDITS.md), repeating: relief maps (names ending _n) and roughness maps
 * (_r) hold plain numbers, colour maps (_d) are sRGB.
 */
export function detail(name, rx = 1, ry = rx) {
  const t = loader.load(new URL(`../../textures/${name}.webp`, import.meta.url).toString());
  if (name.endsWith('_d')) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 16;
  return t;
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, { repeat = false, srgb = true, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (!mip) t.generateMipmaps = false;
  return t;
}

/** Speckle: a little grain over a filled area, so nothing looks like flat plastic. */
function grain(g, w, h, amount = 0.08, rand = Math.random, size = 2) {
  const n = Math.floor((w * h) / 18);
  for (let i = 0; i < n; i++) {
    const v = rand();
    g.fillStyle = v > 0.5 ? `rgba(255,255,255,${amount * rand()})` : `rgba(0,0,0,${amount * rand()})`;
    g.fillRect(rand() * w, rand() * h, size, size);
  }
}

/**
 * A wooden town-house front (machiya), read left to right in four panels the house geometry picks from:
 * u 0–0.25 a shop front (wooden lattice, a cloth curtain), 0.25–0.5 a home (lattice windows, a sliding door),
 * 0.5–0.75 a plain side wall (dark boards below, pale plaster above), 0.75–1 an upper floor (plaster, a small
 * lattice window). Burnt = the same, charred.
 */
export function houseTextures(burnt = false) {
  const W = 1024, H = 256, S = 4;
  // drawn at four times the size (sharper up close), in the same 1024 × 256 layout
  const [c, g] = canvas(W * S, H * S);
  g.scale(S, S);
  const r = rng(burnt ? 7 : 3);
  const O = OPEN.old;
  // where a 3D part (houseDetail.js) stands over an opening, the picture shows only the dark recess behind it
  const recess = ([x, y, w, h], panel) => {
    g.fillStyle = burnt ? '#0e0b09' : '#241a13';
    g.fillRect(panel + x, y, w, h);
    const sh = g.createLinearGradient(0, y, 0, y + 26);
    sh.addColorStop(0, 'rgba(0,0,0,0.55)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh;
    g.fillRect(panel + x, y, w, 26);
  };
  const board = (x, w, y, h, base) => {
    g.fillStyle = base;
    g.fillRect(x, y, w, h);
    for (let i = x; i < x + w; i += 6 + r() * 3) {
      g.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.2})`;
      g.fillRect(i, y, 1.5, h);
    }
  };
  const wood = burnt ? '#1c1714' : '#5a4232';
  const plaster = burnt ? '#3a3431' : '#d9d0bd';
  // 1. shop front
  board(0, 256, 0, H, wood);
  g.fillStyle = plaster;
  g.fillRect(0, 0, 256, 70);
  recess(O.shop.koshi, 0);
  g.fillStyle = burnt ? '#2b2522' : '#2f3f5a'; // noren curtain over the doorway
  g.fillRect(140, 100, 96, 50);
  g.fillStyle = burnt ? '#120f0d' : '#1b1510';
  g.fillRect(140, 150, 96, 106);
  g.fillStyle = burnt ? 'rgba(0,0,0,0)' : '#e8e1cf';
  if (!burnt) for (let i = 0; i < 3; i++) g.fillRect(152 + i * 30, 112, 18, 26);
  g.fillStyle = burnt ? '#2a2420' : '#3d2c22';
  g.fillRect(10, 74, 236, 20); // sign board
  if (!burnt) {
    g.fillStyle = '#e9e1cc';
    g.font = 'bold 15px serif';
    for (let i = 0; i < 6; i++) g.fillText(['米', '茶', '酒', '店', '屋', '堂'][Math.floor(r() * 6)], 40 + i * 32, 90);
  }
  // 2. home
  board(256, 256, 0, H, wood);
  g.fillStyle = plaster;
  g.fillRect(256, 0, 256, 80);
  recess(O.home.koshiA, 256);
  recess(O.home.koshiB, 256);
  // 3. side wall
  board(512, 256, 120, 136, wood);
  g.fillStyle = plaster;
  g.fillRect(512, 0, 256, 120);
  // 4. upper floor
  g.fillStyle = plaster;
  g.fillRect(768, 0, 256, H);
  board(768, 256, 200, 56, wood);
  recess(O.upper.koshi, 768);
  // the timber frame showing through the plaster: posts at the corners and a beam under each plaster band
  const post = burnt ? '#141110' : '#3b2b20';
  g.fillStyle = post;
  for (const [x, y, w, h] of [[0, 0, 7, H], [249, 0, 7, H], [256, 0, 7, H], [505, 0, 7, H], [512, 0, 7, H], [761, 0, 7, H], [768, 0, 7, H], [1017, 0, 7, H], [0, 66, 256, 6], [256, 76, 256, 6], [512, 116, 256, 6], [768, 196, 256, 6], [884, 0, 6, 200]]) g.fillRect(x, y, w, h);
  // a small paper-screen window (shoji) high in the side wall
  g.fillStyle = burnt ? '#1a1513' : '#4a3628';
  g.fillRect(588, 28, 104, 62);
  g.fillStyle = burnt ? '#2b2420' : '#ebe4d2';
  g.fillRect(594, 34, 92, 50);
  if (!burnt) {
    // a paper lantern (chochin) by the shop's doorway, and a potted plant by the home's door
    const lg = g.createRadialGradient(128, 112, 2, 128, 112, 16);
    lg.addColorStop(0, '#f4e3b8');
    lg.addColorStop(1, '#c9452f');
    g.fillStyle = lg;
    g.beginPath();
    g.ellipse(128, 114, 11, 16, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2a1d16';
    g.fillRect(122, 96, 12, 4);
    g.fillRect(122, 128, 12, 4);
    g.fillStyle = '#6f4a32';
    g.fillRect(374, 228, 20, 22);
    g.fillStyle = '#3f5a2f';
    g.beginPath();
    g.ellipse(384, 220, 16, 12, 0, 0, Math.PI * 2);
    g.fill();
  }
  // shade under the eaves at the top, and the splash of dust and mud along the foot of every wall
  for (const x of [0, 256, 512, 768]) {
    const top = g.createLinearGradient(0, 0, 0, 34);
    top.addColorStop(0, 'rgba(20,14,10,0.45)');
    top.addColorStop(1, 'rgba(20,14,10,0)');
    g.fillStyle = top;
    g.fillRect(x, 0, 256, 34);
    const foot = g.createLinearGradient(0, H - 26, 0, H);
    foot.addColorStop(0, 'rgba(70,55,40,0)');
    foot.addColorStop(1, burnt ? 'rgba(10,8,7,0.6)' : 'rgba(70,55,40,0.55)');
    g.fillStyle = foot;
    g.fillRect(x, H - 26, 256, 26);
  }
  // faint rain streaks down the plaster
  for (let i = 0; i < 40; i++) {
    const x = r() * W;
    g.fillStyle = `rgba(60,50,40,${0.04 + r() * 0.06})`;
    g.fillRect(x, r() * 40, 1 + r() * 2, 30 + r() * 80);
  }
  grain(g, W, H, burnt ? 0.2 : 0.12, r);
  grain(g, W, H, burnt ? 0.14 : 0.1, r, 0.5); // (and a finer one, which only shows up close)
  const t0 = tex(c);
  // a relief map from the same picture: the lattices, boards and posts stand in and out of the wall (light = proud, dark = sunk)
  const [bc, bg] = canvas(c.width / 2, c.height / 2); // (the relief needs less detail than the colour)
  const bump = tex(bc, { srgb: false });
  const drawBump = () => {
    bg.filter = 'grayscale(1) contrast(1.4) blur(0.7px)';
    bg.drawImage(c, 0, 0, bc.width, bc.height);
    bg.filter = 'none';
    bump.needsUpdate = true;
  };
  drawBump();
  // real weathered wood (CC0, Poly Haven) laid over the boarded parts, once it has loaded
  const img = new Image();
  img.onload = () => {
    g.save();
    g.globalCompositeOperation = 'overlay';
    g.globalAlpha = burnt ? 0.35 : 0.7;
    for (const [x, y, w, h] of [[0, 94, 256, 162], [256, 80, 256, 176], [512, 120, 256, 136], [768, 200, 256, 56]]) g.drawImage(img, 0, 0, img.width * (w / 256), img.height * (h / 256) * 0.5, x, y, w, h);
    g.restore();
    t0.needsUpdate = true;
    drawBump();
  };
  img.src = new URL('../../textures/planks_d.webp', import.meta.url).toString();
  if (burnt) {
    // soot streaks rising from the openings
    for (let i = 0; i < 60; i++) {
      const x = r() * W;
      const grad = g.createLinearGradient(x, H, x, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.5)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(x, 0, 10 + r() * 30, H);
    }
  }
  return { map: t0, bump };
}

/**
 * The small houses and shops of the rebuilt city, in the same four panels as houseTextures (shop front, home, side wall, upper floor).
 * 'new' = 1958: plastered and board-clad houses with glazed sash windows and shops with a glass front, a painted sign and a striped awning.
 * 'modern' = today: rendered walls, aluminium windows, a shop with a glass front and a sign band, a balcony rail upstairs.
 */
export function townHouseTextures(style) {
  const modern = style === 'modern';
  const W = 1024, H = 256, S = 3;
  const [c, g] = canvas(W * S, H * S);
  g.scale(S, S);
  const O = OPEN[modern ? 'modern' : 'new'];
  const r = rng(modern ? 21 : 17);
  const wall = modern ? '#e6e3dc' : '#d8cfba';
  const lower = modern ? '#b9b6ae' : '#7a6a58';
  const frame = modern ? '#8c9096' : '#4b3b2e';
  const glass = modern ? '#7d97a8' : '#8aa0a8';
  const glassLight = modern ? '#a9c0cf' : '#b7c9cc';
  const panel = (x) => { g.fillStyle = wall; g.fillRect(x, 0, 256, H); g.fillStyle = lower; g.fillRect(x, H - 62, 256, 62); };
  const board = (x, y, w, h) => { // horizontal cladding boards
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let yy = y; yy < y + h; yy += 7) g.fillRect(x, yy, w, 1.2);
  };
  const window2 = (x, y, w, h, panes = 2) => { // a sash window: frame, glass with a pale reflection, a mullion between panes
    g.fillStyle = frame; g.fillRect(x - 4, y - 4, w + 8, h + 8);
    const grad = g.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, glassLight); grad.addColorStop(1, glass);
    g.fillStyle = grad; g.fillRect(x, y, w, h);
    g.fillStyle = frame;
    for (let i = 1; i < panes; i++) g.fillRect(x + (w / panes) * i - 1.5, y, 3, h);
    g.fillRect(x, y + h * 0.5 - 1.5, w, 3);
  };
  // 1. shop front
  panel(0);
  if (!modern) board(0, H - 62, 256, 62);
  g.fillStyle = modern ? '#35383d' : '#3d4a3c'; g.fillRect(8, 46, 240, 28); // the sign band
  g.fillStyle = modern ? '#f0eee8' : '#e8dfc4'; g.font = 'bold 17px serif';
  for (let i = 0; i < 5; i++) g.fillText(['薬', '店', '書', '茶', '屋', '食', '堂'][Math.floor(r() * 7)], 30 + i * 40, 68);
  window2(...O.shop.front); // the glass shop front
  g.fillStyle = frame; g.fillRect(...O.shop.door.slice(0, 4)); // the door
  g.fillStyle = glassLight; g.fillRect(O.shop.door[0] + 8, O.shop.door[1] + 8, 46, 74);
  // the awning (1958) and the roll-shutter box (today) are solid parts now (houseDetail.js): the picture keeps only the shade under them
  const shade = g.createLinearGradient(0, 78, 0, 112);
  shade.addColorStop(0, modern ? 'rgba(40,36,30,0.25)' : 'rgba(40,36,30,0.5)'); shade.addColorStop(1, 'rgba(40,36,30,0)');
  g.fillStyle = shade; g.fillRect(8, 78, 240, 34);
  // 2. home
  panel(256);
  if (!modern) board(256, H - 62, 256, 62);
  window2(256 + O.home.winA[0], ...O.home.winA.slice(1));
  window2(256 + O.home.winB[0], ...O.home.winB.slice(1));
  g.fillStyle = frame; g.fillRect(256 + O.home.door[0], O.home.door[1], O.home.door[2], O.home.door[3]); // the front door
  g.fillStyle = modern ? '#d0cdc5' : '#b8a98e'; g.fillRect(256 + O.home.door[0] + 6, O.home.door[1] + 8, 44, 36);
  g.fillStyle = '#d8d6cf'; g.fillRect(296, 228, 22, 20); // a number plate / light by the door
  // 3. side wall: plain, a small window and (today) a vent
  panel(512);
  if (!modern) board(512, H - 62, 256, 62);
  window2(512 + O.side.win[0], ...O.side.win.slice(1));
  if (modern) { g.fillStyle = '#9b9890'; g.fillRect(540, 176, 24, 16); }
  // 4. upper floor: plaster with sash windows (today a balcony: a solid part, its rail not painted)
  panel(768);
  window2(768 + O.upper.winA[0], ...O.upper.winA.slice(1));
  window2(768 + O.upper.winB[0], ...O.upper.winB.slice(1));
  if (modern) { g.fillStyle = 'rgba(20,20,24,0.28)'; g.fillRect(768 + O.upper.balcony[0], O.upper.balcony[1], O.upper.balcony[2], O.upper.balcony[3]); } // (the dark of the room behind the rail)
  // shade under the eaves, dust at the foot, faint rain streaks
  for (const x of [0, 256, 512, 768]) {
    const top = g.createLinearGradient(0, 0, 0, 30);
    top.addColorStop(0, 'rgba(20,14,10,0.35)'); top.addColorStop(1, 'rgba(20,14,10,0)');
    g.fillStyle = top; g.fillRect(x, 0, 256, 30);
    const foot = g.createLinearGradient(0, H - 22, 0, H);
    foot.addColorStop(0, 'rgba(70,55,40,0)'); foot.addColorStop(1, modern ? 'rgba(70,65,58,0.35)' : 'rgba(70,55,40,0.5)');
    g.fillStyle = foot; g.fillRect(x, H - 22, 256, 22);
  }
  for (let i = 0; i < (modern ? 14 : 30); i++) {
    g.fillStyle = `rgba(60,50,40,${0.04 + r() * 0.05})`;
    g.fillRect(r() * W, r() * 40, 1 + r() * 2, 30 + r() * 80);
  }
  grain(g, W, H, modern ? 0.07 : 0.11, r);
  grain(g, W, H, modern ? 0.05 : 0.08, r, 0.5); // (and a finer one, which only shows up close)
  const t0 = tex(c);
  const [bc, bg] = canvas(c.width / 2, c.height / 2);
  const bump = tex(bc, { srgb: false });
  bg.filter = 'grayscale(1) contrast(1.3) blur(0.7px)';
  bg.drawImage(c, 0, 0, bc.width, bc.height);
  bump.needsUpdate = true;
  return { map: t0, bump };
}

/** A concrete building's facade: rows of windows. `style`: 'old' (1930s), 'burnt' (gutted), 'new' (1950s), 'modern'. */
export function facadeTexture(style = 'old') {
  // One repeat is four bays across and four storeys up, each bay 3.5 m by 3.4 m; the walls stretch it so a whole number of bays and storeys
  // fits (see facadeFit in City.js). Drawn at four times the size of the old picture, so windows stay sharp close up.
  const S = 4, [c, gx] = canvas(256 * S, 256 * S);
  const g = new Proxy(gx, { get: (t, k) => (k === 'fillRect' ? (x, y, w, h) => t.fillRect(x * S, y * S, w * S, h * S) : typeof t[k] === 'function' ? t[k].bind(t) : t[k]), set: (t, k, v) => ((t[k] = v), true) });
  const r = rng(style.length * 13);
  const base = { old: '#bdb5a6', burnt: '#57514d', new: '#cfcac0', modern: '#d8dade' }[style];
  gx.fillStyle = base;
  gx.fillRect(0, 0, 256 * S, 256 * S);
  grain(gx, 256 * S, 256 * S, 0.1, r, S);
  const rows = 4, cols = 4;
  // the structure: a slightly lighter pier between the bays, and a darker band across the wall at each floor
  if (style !== 'modern') {
    for (let i = 0; i < cols; i++) {
      g.fillStyle = style === 'burnt' ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.16)';
      g.fillRect(i * 64 - 3, 0, 6, 256);
    }
    for (let j = 0; j < rows; j++) {
      g.fillStyle = 'rgba(0,0,0,0.1)';
      g.fillRect(0, j * 64 + 58, 256, 6);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(0, j * 64 + 57, 256, 1);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = 14 + i * 64, y = 12 + j * 64;
      if (style === 'modern') {
        // a curtain wall: a band of glass in panes between thin grey mullions, an opaque panel beneath
        const tint = ['#5f7f9a', '#6f8ba3', '#7d9db3', '#55748c'][Math.floor(r() * 4)];
        const gr = gx.createLinearGradient(0, (y - 2) * S, 0, (y + 40) * S);
        gr.addColorStop(0, '#b9cddb');
        gr.addColorStop(0.35, tint);
        gr.addColorStop(1, '#3f566a');
        gx.fillStyle = gr;
        gx.fillRect((x - 11) * S, (y - 2) * S, 60 * S, 42 * S);
        g.fillStyle = '#8d949b';
        for (let k = 0; k <= 3; k++) g.fillRect(x - 11 + k * 20 - 0.5, y - 2, 1, 42);
        g.fillRect(x - 11, y + 12, 60, 0.8);
        g.fillRect(x - 11, y - 3, 60, 1.4);
        g.fillStyle = 'rgba(255,255,255,0.2)';
        g.fillRect(x - 11, y - 2, 60, 3);
        g.fillStyle = '#a9b0b6'; // the spandrel panel
        g.fillRect(x - 11, y + 40, 60, 16);
        g.fillStyle = 'rgba(0,0,0,0.15)';
        g.fillRect(x - 11, y + 40, 60, 1.5);
        continue;
      }
      if (style === 'burnt') {
        g.fillStyle = '#0c0a09';
        g.fillRect(x, y, 34, 40);
        const grad = gx.createLinearGradient(0, y * S, 0, (y - 30) * S);
        grad.addColorStop(0, 'rgba(0,0,0,0.6)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        gx.fillStyle = grad;
        gx.fillRect((x - 4) * S, (y - 30) * S, 42 * S, 30 * S);
        continue;
      }
      // a window: a deep reveal (its top and left in shadow), glass that reflects the sky, a transom, two upright bars, the sill
      const fresh = style === 'new';
      g.fillStyle = 'rgba(0,0,0,0.32)';
      g.fillRect(x - 3, y - 3, 40, 46);
      const gr = gx.createLinearGradient(0, y * S, 0, (y + 40) * S);
      gr.addColorStop(0, fresh ? '#7f95a8' : '#6d7d8c');
      gr.addColorStop(0.5, fresh ? '#4d6075' : '#3f4b58');
      gr.addColorStop(1, fresh ? '#33414f' : '#2c333c');
      gx.fillStyle = gr;
      gx.fillRect(x * S, y * S, 34 * S, 40 * S);
      g.fillStyle = 'rgba(255,255,255,0.14)'; // a bright diagonal of sky
      g.fillRect(x + 3, y + 3, 6, 16);
      g.fillStyle = fresh ? '#e4e1d8' : '#cfc9bb';
      g.fillRect(x + 16, y, 2, 40); // the middle upright
      g.fillRect(x, y + 12, 34, 2); // the transom
      g.fillRect(x - 1, y - 1, 36, 1.5); // the frame
      g.fillRect(x - 1, y - 1, 1.5, 42);
      g.fillRect(x + 33.5, y - 1, 1.5, 42);
      g.fillStyle = fresh ? '#ddd9cd' : '#cbc5b6'; // the sill, with its shadow
      g.fillRect(x - 3, y + 40, 40, 3);
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(x - 3, y + 43, 40, 3);
    }
  }
  return tex(c, { repeat: true });
}

/**
 * The hall's outer walls, one repeat to a storey (10 m by 4 m, three windows). Intact: pale scored stucco, windows with arched heads,
 * architraves, keystones and sills, and a toothed (dentil) cornice band at the top. Ruined: the stucco has fallen in patches off the
 * red brick, the windows are holes (alpha) scorched dark round the edges, and the top edge is broken. Both come with a relief map (the
 * joints, the brick courses, the architraves stand in and out).
 */
export function hallWallTextures(ruin = false) {
  const W = 512, H = 256, S = 4;
  const [c, g] = canvas(W * S, H * S);
  g.scale(S, S);
  const r = rng(ruin ? 21 : 19);
  const wins = [0, 1, 2].map((i) => ({ x: 50 + i * 160, y: 52, w: 64, h: 160 }));
  if (!ruin) {
    g.fillStyle = '#d9cfbc';
    g.fillRect(0, 0, W, H);
    // soft blotches of weather
    for (let i = 0; i < 80; i++) {
      const x = r() * W, y = r() * H, rad = 20 + r() * 60;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() < 0.55 ? 'rgba(110,90,70,0.10)' : 'rgba(255,248,230,0.10)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // scored joints, like dressed blocks of 1 m by 0.44 m
    g.fillStyle = 'rgba(110,95,75,0.24)';
    for (let y = 28, row = 0; y < H; y += 28, row++) {
      g.fillRect(0, y, W, 0.8);
      for (let x = (row % 2) * 32; x < W; x += 64) g.fillRect(x, y - 28, 0.8, 28);
    }
    // the cornice band with its teeth, and the string course at the foot
    g.fillStyle = 'rgba(120,100,80,0.4)';
    g.fillRect(0, 0, W, 14);
    g.fillRect(0, H - 10, W, 10);
    g.fillStyle = 'rgba(235,226,205,0.9)';
    for (let x = 2; x < W; x += 10) g.fillRect(x, 4, 5, 6);
    g.fillStyle = 'rgba(60,45,30,0.35)';
    g.fillRect(0, 12, W, 2);
    for (const { x, y, w, h } of wins) {
      // the architrave, its shadow, the sill and the keystone
      g.fillStyle = 'rgba(60,45,30,0.3)';
      g.fillRect(x - 6, y - 4, w + 16, h + 14);
      g.fillStyle = '#e9e2d2';
      g.fillRect(x - 8, y - 8, w + 16, h + 14);
      g.fillStyle = '#efe7d6';
      g.fillRect(x - 14, y + h + 2, w + 28, 8);
      g.fillStyle = 'rgba(60,45,30,0.35)';
      g.fillRect(x - 14, y + h + 10, w + 28, 2);
      // the glass: dark, with a pale reflection of the sky running across it, and the painted bars
      g.fillStyle = '#2d3844';
      g.beginPath();
      g.moveTo(x, y + h);
      g.lineTo(x, y + 32);
      g.arc(x + w / 2, y + 32, w / 2, Math.PI, 0);
      g.lineTo(x + w, y + h);
      g.closePath();
      g.fill();
      g.save();
      g.clip();
      const sky = g.createLinearGradient(x, y, x + w, y + h * 0.6);
      sky.addColorStop(0, 'rgba(170,195,215,0.55)');
      sky.addColorStop(0.5, 'rgba(120,145,170,0.2)');
      sky.addColorStop(1, 'rgba(20,28,36,0.4)');
      g.fillStyle = sky;
      g.fillRect(x, y, w, h);
      g.restore();
      g.fillStyle = '#d6ceba';
      g.fillRect(x + w / 2 - 1.5, y, 3, h);
      for (let k = 1; k < 4; k++) g.fillRect(x, y + 32 + k * 32, w, 2.5);
      g.beginPath();
      g.arc(x + w / 2, y + 32, w / 2 + 1, Math.PI, 0);
      g.lineWidth = 2.5;
      g.strokeStyle = '#d6ceba';
      g.stroke();
      g.fillStyle = '#e4dbc6';
      g.beginPath();
      g.moveTo(x + w / 2 - 7, y - 14);
      g.lineTo(x + w / 2 + 7, y - 14);
      g.lineTo(x + w / 2 + 5, y + 4);
      g.lineTo(x + w / 2 - 5, y + 4);
      g.closePath();
      g.fill();
      // rain stains running down from the sill
      for (let k = 0; k < 5; k++) {
        const sx = x - 12 + r() * (w + 24);
        const st = g.createLinearGradient(0, y + h + 12, 0, y + h + 12 + 30 + r() * 40);
        st.addColorStop(0, 'rgba(70,55,40,0.16)');
        st.addColorStop(1, 'rgba(70,55,40,0)');
        g.fillStyle = st;
        g.fillRect(sx, y + h + 12, 1.5 + r() * 2.5, 70);
      }
    }
    grain(g, W, H, 0.1, r, 3);
    grain(g, W, H, 0.08, r, 0.5);
  } else {
    // the brick: courses of 16 by 6, each brick its own shade, in grey mortar
    g.fillStyle = '#6d6258';
    g.fillRect(0, 0, W, H);
    for (let y = 0, row = 0; y < H; y += 6, row++) {
      for (let x = -(row % 2) * 8; x < W; x += 16) {
        const base = r() < 0.7 ? [98, 60, 47] : [72, 48, 40];
        const j = (r() - 0.5) * 30;
        g.fillStyle = `rgb(${base[0] + j},${base[1] + j * 0.6},${base[2] + j * 0.5})`;
        g.fillRect(x + 0.6, y + 0.6, 14.8, 4.8);
      }
    }
    // what is left of the stucco: ragged patches of pale grey, thickest down the lower walls
    for (let i = 0; i < 26; i++) {
      const cx = r() * W, cy = H * (0.25 + r() * 0.85), rad = 18 + r() * 46;
      g.fillStyle = r() < 0.5 ? '#7d7568' : '#6c6559';
      g.beginPath();
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2, d = rad * (0.55 + r() * 0.6);
        k ? g.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7) : g.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7);
      }
      g.closePath();
      g.fill();
    }
    grain(g, W, H, 0.22, r, 3);
    grain(g, W, H, 0.16, r, 0.5);
    // soot and the long stains of 77 years
    for (let i = 0; i < 70; i++) {
      const x = r() * W;
      const st = g.createLinearGradient(0, 0, 0, H);
      st.addColorStop(0, 'rgba(20,15,12,0.32)');
      st.addColorStop(1, 'rgba(20,15,12,0)');
      g.fillStyle = st;
      g.fillRect(x, 0, 1 + r() * 4, 30 + r() * 200);
    }
    g.fillStyle = 'rgba(40,30,25,0.35)';
    g.fillRect(0, 0, W, 14);
    g.fillRect(0, H - 10, W, 10);
    for (const { x, y, w, h } of wins) {
      // the window holes: knocked right through, the opening scorched dark round its edge
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.fillRect(x, y + 32, w, h - 32);
      g.beginPath();
      g.arc(x + w / 2, y + 32, w / 2, Math.PI, 0);
      g.closePath();
      g.fill();
      g.restore();
      g.strokeStyle = 'rgba(20,15,12,0.55)';
      g.lineWidth = 10;
      g.strokeRect(x - 4, y + 30, w + 8, h - 26);
    }
    // a broken top edge, and holes knocked through
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(0, 0);
    for (let x = 0; x <= W; x += 16) g.lineTo(x, 4 + r() * 26);
    g.lineTo(W, 0);
    g.closePath();
    g.fill();
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(r() * W, 60 + r() * 150, 6 + r() * 16, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }
  const map = tex(c, { repeat: true });
  const [bc, bg] = canvas(c.width / 2, c.height / 2);
  const bump = tex(bc, { repeat: true, srgb: false });
  bg.filter = 'grayscale(1) contrast(1.5) blur(0.6px)';
  bg.drawImage(c, 0, 0, bc.width, bc.height);
  bump.needsUpdate = true;
  return { map, bump };
}

/** Dressed stone for the river embankments and the bridge. */
export function stoneTexture() {
  const [c, g] = canvas(256, 256);
  const r = rng(5);
  g.fillStyle = '#8b8a84';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const off = (y / 32) % 2 ? 24 : 0;
    for (let x = -off; x < 256; x += 48) {
      const v = 120 + r() * 40;
      g.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
      g.fillRect(x + 2, y + 2, 44, 28);
    }
  }
  grain(g, 256, 256, 0.15, r);
  return tex(c, { repeat: true });
}

/**
 * Moss on the river walls: patches of green on a see-through picture, thick at the bottom (where the wall is damp) and thinning upwards, with a few
 * hair-fine runs where water seeps from the joints. Repeats along the wall.
 */
export function mossTexture() {
  const [c, g] = canvas(1024, 256);
  const r = rng(41);
  // a damp wash at the bottom, fading upwards
  const wash = g.createLinearGradient(0, 256, 0, 90);
  wash.addColorStop(0, 'rgba(58,70,40,0.32)');
  wash.addColorStop(1, 'rgba(48,66,30,0)');
  g.fillStyle = wash;
  g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 340; i++) {
    const x = r() * 1024, low = Math.pow(r(), 1.7), y = 256 - low * 256, size = 8 + r() * 30 * (1 - low * 0.5);
    g.fillStyle = `hsla(${72 + r() * 34}, ${26 + r() * 18}%, ${16 + r() * 14}%, ${0.14 + r() * 0.3})`;
    for (const dx of [0, x < size ? 1024 : 0, x > 1024 - size ? -1024 : 0]) { // (so the picture repeats without a seam)
      g.beginPath();
      g.ellipse(x + dx, y, size, size * (0.45 + r() * 0.4), r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.strokeStyle = 'rgba(40,54,26,0.4)';
  g.lineWidth = 2;
  for (let i = 0; i < 30; i++) {
    const x = r() * 1024, y0 = 256 - r() * 110;
    g.beginPath();
    g.moveTo(x, y0);
    g.lineTo(x + (r() - 0.5) * 6, y0 - 25 - r() * 80);
    g.stroke();
  }
  return tex(c, { repeat: true });
}

/** A soft round puff for smoke, dust and flames (white; tinted by the material). */
export function puffTexture() {
  const [c, g] = canvas(128, 128);
  const r = rng(9);
  for (let i = 0; i < 22; i++) {
    const x = 64 + (r() - 0.5) * 56, y = 64 + (r() - 0.5) * 56, rad = 16 + r() * 34;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, 'rgba(255,255,255,0.26)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  // fade to nothing at the edge so no square shows
  g.globalCompositeOperation = 'destination-in';
  const edge = g.createRadialGradient(64, 64, 30, 64, 64, 64);
  edge.addColorStop(0, 'rgba(0,0,0,1)');
  edge.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = edge;
  g.fillRect(0, 0, 128, 128);
  return tex(c);
}

/** A billowing puff for the mushroom cloud: many overlapping lobes, each lighter in the middle and darker at its rim, so the edge reads as cauliflower and the inside has body (the alpha is the shape, the grey the shading; tinted by the material). */
export function cloudPuffTexture() {
  const [c, g] = canvas(256, 256);
  const r = rng(9);
  for (let i = 0; i < 72; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 84, rad = 20 + r() * 34;
    const x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, 'rgba(255,255,255,0.5)');
    grad.addColorStop(0.55, 'rgba(215,215,215,0.4)');
    grad.addColorStop(0.86, 'rgba(140,140,140,0.22)');
    grad.addColorStop(1, 'rgba(90,90,90,0)');
    g.fillStyle = grad;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // fade to nothing at the edge so no square shows
  g.globalCompositeOperation = 'destination-in';
  const edge = g.createRadialGradient(128, 128, 70, 128, 128, 128);
  edge.addColorStop(0, 'rgba(0,0,0,1)');
  edge.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = edge;
  g.fillRect(0, 0, 256, 256);
  return tex(c);
}

/**
 * Foliage for one kind of tree, on a see-through background, in light neutral-green tones (every tree tints it its own green):
 * 'leafy' broad pointed leaves with veins, 'ginkgo' fans, 'pine' needle tufts, 'cypress' flat scaly sprays, 'willow' long hanging strands (a taller picture).
 */
export function leafTextures(kind) {
  const W = kind === 'willow' ? 256 : 512, H = 512;
  const [c, g] = canvas(W, H);
  const r = rng({ leafy: 11, pine: 12, ginkgo: 13, cypress: 14, willow: 15 }[kind]);
  const green = (v) => `rgb(${Math.round(v * 0.9)}, ${Math.round(v)}, ${Math.round(v * 0.78)})`;
  const inDisc = (rad) => { const a = r() * Math.PI * 2, d = Math.pow(r(), 0.75) * rad; return [W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d]; };
  if (kind === 'leafy') {
    // one leafy twig, drawn large: a curving stem with leaves in alternate pairs, two side shoots, and a leaf at the tip, each leaf with a rim, a midrib and veins
    const leaf = (x, y, ang, len, wid, v) => {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(len * 0.18, -wid * 0.95, len * 0.7, -wid * 0.8, len, 0);
      g.bezierCurveTo(len * 0.7, wid * 0.8, len * 0.18, wid * 0.95, 0, 0);
      const grad = g.createLinearGradient(0, -wid, 0, wid);
      grad.addColorStop(0, green(Math.min(255, v * 1.12)));
      grad.addColorStop(1, green(v * 0.82));
      g.fillStyle = grad;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(10,30,5,0.55)';
      g.stroke();
      g.strokeStyle = 'rgba(255,255,220,0.35)'; // the pale midrib
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(2, 0);
      g.lineTo(len * 0.95, 0);
      g.stroke();
      g.strokeStyle = 'rgba(0,30,0,0.2)';
      g.lineWidth = 1.2;
      g.beginPath();
      for (let k = 1; k <= 4; k++) for (const sd of [-1, 1]) { g.moveTo(len * k * 0.18, 0); g.lineTo(len * k * 0.18 + len * 0.16, sd * wid * 0.62 * (1 - k * 0.12)); }
      g.stroke();
      g.restore();
    };
    const twig = (x, y, dir, length, leafLen, depth) => {
      const steps = Math.floor(length / 40);
      let px = x, py = y, a = dir;
      g.strokeStyle = 'rgb(68, 52, 30)';
      g.lineWidth = depth ? 3 : 5;
      for (let i = 1; i <= steps; i++) {
        const nx = px + Math.cos(a) * 40, ny = py + Math.sin(a) * 40;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(nx, ny);
        g.stroke();
        if (i > 1) for (const sd of [-1, 1]) leaf(nx, ny, a + sd * (0.75 + r() * 0.35), leafLen * (0.8 + r() * 0.35) * (1 - i / steps * 0.25), leafLen * 0.34, 130 + r() * 120);
        if (depth < 1 && (i === 3 || i === 6)) twig(nx, ny, a + (i === 3 ? 0.7 : -0.7), length * 0.5, leafLen * 0.85, depth + 1);
        px = nx;
        py = ny;
        a += (r() - 0.5) * 0.16;
      }
      leaf(px, py, a, leafLen * 1.05, leafLen * 0.36, 150 + r() * 100);
    };
    twig(W / 2, H - 14, -Math.PI / 2 + (r() - 0.5) * 0.2, 420, 98, 0);
  } else if (kind === 'ginkgo') {
    for (let i = 0; i < 150; i++) {
      const [x, y] = inDisc(232);
      const R = 34 + r() * 18, v = 150 + r() * 100;
      g.save();
      g.translate(x, y);
      g.rotate(r() * Math.PI * 2);
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, R, -Math.PI * 0.4, Math.PI * 0.4); // (a fan opening outwards)
      g.closePath();
      g.fillStyle = green(v);
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.16)'; // the veins fan out from the stalk
      g.lineWidth = 1;
      g.beginPath();
      for (let k = -4; k <= 4; k++) { g.moveTo(0, 0); g.lineTo(Math.cos(k * 0.08) * R, Math.sin(k * 0.08) * R); }
      g.stroke();
      g.strokeStyle = green(v * 0.7);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-9, 0);
      g.stroke();
      g.restore();
    }
  } else if (kind === 'pine') {
    for (let i = 0; i < 74; i++) {
      const [x, y] = inDisc(224);
      const n = 15 + Math.floor(r() * 7), v0 = 120 + r() * 110;
      g.save();
      g.translate(x, y);
      g.rotate(r() * Math.PI * 2);
      for (let k = 0; k < n; k++) { // the needles of a tuft, flaring out from one point
        const a = (k / n) * Math.PI * 2 + r() * 0.3, len = 24 + r() * 26, v = v0 * (0.8 + r() * 0.35);
        g.save();
        g.rotate(a);
        g.beginPath();
        g.moveTo(0, -2.6);
        g.lineTo(len, 0);
        g.lineTo(0, 2.6);
        g.closePath();
        g.fillStyle = green(Math.min(255, v));
        g.fill();
        g.restore();
      }
      g.beginPath();
      g.arc(0, 0, 7, 0, Math.PI * 2);
      g.fillStyle = green(v0 * 0.7);
      g.fill();
      g.restore();
    }
  } else if (kind === 'cypress') {
    for (let i = 0; i < 46; i++) { // flat sprays of scale-like leaflets
      const [x, y] = inDisc(205);
      const len = 70 + r() * 50, v = 125 + r() * 105;
      g.save();
      g.translate(x, y);
      g.rotate(r() * Math.PI * 2);
      g.strokeStyle = green(v * 0.6);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(len, 0);
      g.stroke();
      for (let t = 4; t < len; t += 5) {
        const s = 12 * (1 - (t / len) * 0.6);
        for (const side of [-1, 1]) {
          g.beginPath();
          g.ellipse(t, side * s * 0.55, s * 0.55, 3.6, side * 0.9, 0, Math.PI * 2);
          g.fillStyle = green(v * (0.85 + r() * 0.3));
          g.fill();
        }
      }
      g.restore();
    }
  } else {
    // willow: two thin whips hanging from the top, each with narrow pointed leaves set alternately and drooping, no two alike
    for (const x0 of [64, 192]) {
      const sway = (r() - 0.5) * 36, len = 430 + r() * 70;
      const at = (t) => { const u = t / len; return [x0 + sway * Math.sin(u * 3.0) * 0.8, t]; };
      g.strokeStyle = 'rgb(92, 84, 40)';
      g.lineWidth = 2.4;
      g.beginPath();
      for (let t = 0; t <= len; t += 8) { const [x, y] = at(t); if (t) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
      let side = 1;
      for (let t = 14; t < len; t += 10 + r() * 5) {
        const [x, y] = at(t), L = (50 + r() * 22) * (1 - 0.3 * (t / len)), wd = 7 + r() * 3, v = 150 + r() * 95;
        g.save();
        g.translate(x, y);
        g.rotate(Math.PI / 2 - side * (0.55 + r() * 0.45)); // out from the whip and drooping down
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(L * 0.5, -wd * (r() < 0.5 ? 1 : 1.3), L, side * 2);
        g.quadraticCurveTo(L * 0.5, wd * 0.8, 0, 0);
        g.fillStyle = green(v);
        g.fill();
        g.strokeStyle = 'rgba(30,50,10,0.45)';
        g.lineWidth = 1;
        g.stroke();
        g.restore();
        side = -side;
      }
    }
  }
  return tex(c);
}

/** Bark for tree trunks (and charred bark): deep vertical furrows, and a relief map of them. */
export function barkTextures(burnt = false) {
  const [c, g] = canvas(128, 256);
  const [cb, gb] = canvas(128, 256);
  const r = rng(burnt ? 33 : 31);
  g.fillStyle = burnt ? '#1d1916' : '#5d4b3d';
  g.fillRect(0, 0, 128, 256);
  gb.fillStyle = '#909090';
  gb.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 46; i++) { // the furrows: wavering dark lines running down
    let x = r() * 128;
    const w = 1.5 + r() * 3.5, a = 0.3 + r() * 0.4;
    g.strokeStyle = `rgba(0,0,0,${a})`;
    g.lineWidth = w;
    gb.strokeStyle = `rgba(0,0,0,${a + 0.2})`;
    gb.lineWidth = w;
    g.beginPath();
    gb.beginPath();
    g.moveTo(x, 0);
    gb.moveTo(x, 0);
    for (let y = 0; y < 256; y += 16) { x += (r() - 0.5) * 7; g.lineTo(x, y + 16); gb.lineTo(x, y + 16); }
    g.stroke();
    gb.stroke();
  }
  for (let i = 0; i < 70; i++) { // lighter ridges and patches (lichen, on the living bark)
    const x = r() * 128, y = r() * 256, w = 2 + r() * 6, h = 10 + r() * 36;
    g.fillStyle = burnt ? `rgba(80,70,64,${0.05 + r() * 0.1})` : r() < 0.2 ? `rgba(150,160,130,${0.12 + r() * 0.15})` : `rgba(255,235,210,${0.04 + r() * 0.08})`;
    g.fillRect(x, y, w, h);
  }
  if (burnt) for (let i = 0; i < 60; i++) { // charring checks into small blocks
    g.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.4})`;
    g.fillRect(r() * 128, r() * 256, 3 + r() * 8, 1 + r() * 2);
  }
  grain(g, 128, 256, 0.18, r);
  grain(gb, 128, 256, 0.22, r);
  return { map: tex(c, { repeat: true }), bump: tex(cb, { repeat: true, srgb: false }) };
}

/**
 * The Peace Memorial Museum's walls, one repeat to a bay (4.1 m wide, 3.5 m high): board-marked concrete with a deep window band (dark glass with a
 * sky reflection and thin mullions) and a relief map for the board lines, the recess and the weathering.
 */
export function museumTextures() {
  const W = 512, Hh = 448;
  const [c, g] = canvas(W, Hh);
  const [cb, gb] = canvas(W, Hh);
  const r = rng(77);
  g.fillStyle = '#c3beb2';
  g.fillRect(0, 0, W, Hh);
  gb.fillStyle = '#808080';
  gb.fillRect(0, 0, W, Hh);
  for (let y = 0; y < Hh; y += 7) { // the marks of the shuttering boards
    const a = 0.05 + r() * 0.07;
    g.fillStyle = `rgba(60,55,48,${a})`;
    g.fillRect(0, y, W, 1);
    gb.fillStyle = `rgba(0,0,0,${a * 2})`;
    gb.fillRect(0, y, W, 1);
  }
  for (let i = 0; i < 26; i++) { // rain stains running down
    const x = r() * W, w = 6 + r() * 22, grad = g.createLinearGradient(0, 0, 0, Hh);
    grad.addColorStop(0, 'rgba(70,64,56,0.0)');
    grad.addColorStop(0.5, `rgba(70,64,56,${0.04 + r() * 0.09})`);
    grad.addColorStop(1, 'rgba(70,64,56,0)');
    g.fillStyle = grad;
    g.fillRect(x, 0, w, Hh);
  }
  grain(g, W, Hh, 0.14, r);
  grain(gb, W, Hh, 0.2, r);
  // the window band, set back in the wall
  const x0 = 34, x1 = W - 34, y0 = 70, y1 = 342;
  g.fillStyle = '#2b3a45';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  const sky = g.createLinearGradient(0, y0, 0, y1);
  sky.addColorStop(0, 'rgba(160,190,215,0.55)');
  sky.addColorStop(0.55, 'rgba(90,120,145,0.2)');
  sky.addColorStop(1, 'rgba(20,28,34,0.35)');
  g.fillStyle = sky;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.fillStyle = '#9a968c'; // the frames
  for (const x of [x0, x0 + (x1 - x0) / 3 - 3, x0 + ((x1 - x0) * 2) / 3 - 3, x1 - 6]) g.fillRect(x, y0, 6, y1 - y0);
  g.fillRect(x0, y0 + 110, x1 - x0, 6);
  g.fillStyle = 'rgba(0,0,0,0.35)'; // the shadow under the lintel
  g.fillRect(x0, y0, x1 - x0, 18);
  gb.fillStyle = '#202020'; // (in the relief map the glass is far back, its frames part-way)
  gb.fillRect(x0, y0, x1 - x0, y1 - y0);
  gb.fillStyle = '#606060';
  for (const x of [x0, x0 + (x1 - x0) / 3 - 3, x0 + ((x1 - x0) * 2) / 3 - 3, x1 - 6]) gb.fillRect(x, y0, 6, y1 - y0);
  gb.fillRect(x0, y0 + 110, x1 - x0, 6);
  g.fillStyle = '#d6d1c6'; // the sill
  g.fillRect(x0 - 6, y1, x1 - x0 + 12, 10);
  gb.fillStyle = '#c0c0c0';
  gb.fillRect(x0 - 6, y1, x1 - x0 + 12, 10);
  return { map: tex(c, { repeat: true }), bump: tex(cb, { repeat: true, srgb: false }) };
}

/** The words on the Cenotaph's stone chest, in two lines carved into grey granite. */
export function inscriptionTexture() {
  const [c, g] = canvas(512, 256);
  const r = rng(88);
  g.fillStyle = '#8f8a82';
  g.fillRect(0, 0, 512, 256);
  grain(g, 512, 256, 0.22, r);
  g.fillStyle = '#2a2723';
  g.font = '600 43px "Yu Mincho", "MS Mincho", "Noto Serif JP", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('安らかに眠って下さい', 256, 82);
  g.fillText('過ちは繰返しませぬから', 256, 172);
  return tex(c);
}
