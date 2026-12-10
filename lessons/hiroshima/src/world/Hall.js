import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALL } from './layout.js';
import { hallWallTextures, stoneTexture } from './textures.js';

// The Hiroshima Prefectural Industrial Promotion Hall (1915, Jan Letzel), built in code at about its real size:
// a three-storey block facing the Motoyasu River, with an oval five-storey tower at the centre of its river front
// crowned by a green copper dome. After the bomb: the shell of the tower and its bare steel dome frame, broken
// walls and rubble inside (the Atomic Bomb Dome, as it is kept today).

const STOREY = 4;
const BLOCK_H = 3 * STOREY;
const TOWER_H = 5 * STOREY;
const TOWER = { x: HALL.tower[0], z: HALL.tower[1], rx: 5, rz: 6.5 };
const FRONT_X = 3; // the block's river front

/** A flat wall quad from (x0, z0) to (x1, z1), y0 to y1, with its texture repeating every `uw` metres and 4 m. */
function wallQuad(x0, z0, x1, z1, y0, y1, uw = 10) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const g = new THREE.PlaneGeometry(len, y1 - y0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (len / uw), uv.getY(i) * ((y1 - y0) / STOREY));
  g.rotateY(-Math.atan2(z1 - z0, x1 - x0));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** The oval tower's wall (open cylinder squashed to an ellipse). */
function towerWall(y0, y1, r = 1) {
  const g = new THREE.CylinderGeometry(1, 1, y1 - y0, 40, 1, true);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3.5, uv.getY(i) * ((y1 - y0) / STOREY));
  g.scale(TOWER.rx * r, 1, TOWER.rz * r);
  g.translate(TOWER.x, (y0 + y1) / 2, TOWER.z);
  return g;
}

function box(w, h, d, x, y, z) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
}

// ───────────── the architecture on the walls ─────────────
// Pilasters between the windows, sills under them, string courses between the storeys, a toothed cornice and a parapet. The wall picture
// repeats every 10 m (one storey, three windows: see hallWallTextures), so these stand at the same places along it.

const GAP_PX = [162, 322, 482]; // between the windows, in the 512 px of one repeat
const WINDOW_PX = [82, 242, 402]; // the windows' centres

/** A box w × h × d (d the depth out from the wall) at `s` metres along a wall run, standing on y, `off` out from the wall face. */
function onWall([x0, z0, x1, z1], s, y, w, h, d, off = 0) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const dx = (x1 - x0) / len, dz = (z1 - z0) / len;
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateY(Math.atan2(-dz, dx));
  const o = off + d / 2; // (outward is (dz, -dx): the wall quads face inward)
  g.translate(x0 + dx * s + dz * o, y + h / 2, z0 + dz * s - dx * o);
  return g;
}

/** The pilasters, sills, string courses (and, when whole, the dentils and the parapet) of the block's walls. `runs`: [x0, z0, x1, z1, height]. */
function wallArchitecture(runs, ruin) {
  const out = [];
  for (const run of runs) {
    const h = run[4] ?? BLOCK_H, len = Math.hypot(run[2] - run[0], run[3] - run[1]);
    for (let k = 0; k * 10 < len; k++) {
      for (const p of GAP_PX) {
        const s = k * 10 + (p / 512) * 10;
        if (s > len - 0.3) continue;
        if (ruin && (k * 5 + p) % 3 === 0) continue; // (the plaster and its pilasters have fallen off in places)
        out.push(onWall(run, s, 0, 0.55, ruin ? h - 0.5 - ((k * 7 + p) % 5) * 0.7 : h - 0.2, 0.22));
      }
      for (const p of WINDOW_PX) {
        const s = k * 10 + (p / 512) * 10;
        if (s > len - 0.8) continue;
        for (let st = 0; st * STOREY + 3 < h; st++) out.push(onWall(run, s, st * STOREY + 0.58, 1.7, 0.13, 0.34));
      }
    }
    for (const y of [STOREY, 2 * STOREY]) if (y < h - 0.5) out.push(onWall(run, len / 2, y - 0.15, len, 0.3, 0.2));
    if (!ruin) {
      for (let s = 0.4; s < len; s += 0.5) out.push(onWall(run, s, BLOCK_H - 0.3, 0.22, 0.3, 0.32)); // the teeth under the cornice
      out.push(onWall(run, len / 2, BLOCK_H + 0.6, len, 0.8, 0.3, 0.05)); // the parapet along the roof edge...
      out.push(onWall(run, len / 2, BLOCK_H + 1.4, len, 0.1, 0.42, 0)); // ...with its cap
      for (let s = 0; s <= len + 0.1; s += 4) out.push(onWall(run, Math.min(s, len), BLOCK_H + 0.6, 0.5, 1.1, 0.5, -0.05)); // and its piers
    }
  }
  return out;
}

/** The same for the oval tower, round its wall: `u` is turns of the wall picture (3.5 to the way round). */
function towerArchitecture(ruin) {
  const out = [];
  const around = (u, y, w, h, d, off = 0) => {
    const th = (u / 3.5) * Math.PI * 2;
    const nx = Math.sin(th) / TOWER.rx, nz = Math.cos(th) / TOWER.rz, nl = Math.hypot(nx, nz);
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateY(Math.atan2(nx, nz));
    const o = off + d / 2;
    g.translate(TOWER.x + TOWER.rx * Math.sin(th) + (nx / nl) * o, y + h / 2, TOWER.z + TOWER.rz * Math.cos(th) + (nz / nl) * o);
    return g;
  };
  const top = ruin ? TOWER_H - 1 : TOWER_H;
  for (let k = 0; k < 4; k++) {
    for (const p of GAP_PX) {
      const u = k + p / 512;
      if (u > 3.47 || Math.abs(u / 3.5 - 0.75) < 0.02) continue; // (not at the door, west)
      if (ruin && (k * 5 + p) % 3 === 0) continue;
      out.push(around(u, 0, 0.55, ruin ? top - 0.9 - ((k * 5 + p) % 4) * 0.8 : top - 0.2, 0.22));
    }
    for (const p of WINDOW_PX) {
      const u = k + p / 512;
      if (u > 3.45) continue;
      for (let st = 0; st * STOREY + 3 < top; st++) out.push(around(u, st * STOREY + 0.58, 1.7, 0.13, 0.34));
    }
  }
  for (const y of [STOREY, 2 * STOREY, 3 * STOREY, 4 * STOREY]) {
    if (y < top - 0.5) out.push(new THREE.CylinderGeometry(1.025, 1.025, 0.3, 48).scale(TOWER.rx, 1, TOWER.rz).translate(TOWER.x, y - 0.15, TOWER.z));
  }
  if (!ruin) for (let i = 0; i < 64; i++) out.push(around((i / 64) * 3.5, TOWER_H - 0.3, 0.22, 0.3, 0.34));
  return out;
}

/** The front door at the foot of the tower (on the river side, between two pilasters), with its steps: [stone parts, the dark door]. */
function hallDoor() {
  const stone = [], door = [];
  // a box w across (along z) × h × d out from the tower's west face, standing on y, `shift` to one side of the middle of the tower
  const at = (w, h, d, y, off, shift = 0) => new THREE.BoxGeometry(d, h, w).translate(TOWER.x - TOWER.rx - off - d / 2, y + h / 2, TOWER.z + shift);
  for (let j = 0; j < 3; j++) stone.push(at(4.0 - j * 0.3, (j + 1) * 0.18, 0.5 * (3 - j), 0, 0)); // three steps up, the lowest farthest out
  stone.push(at(0.25, 3.9, 0.38, 0.5, 0, -0.97), at(0.25, 3.9, 0.38, 0.5, 0, 0.97), at(2.7, 0.45, 0.45, 4.4, 0), at(3.1, 0.2, 0.7, 4.85, 0));
  door.push(at(1.8, 3.9, 0.06, 0.5, 0.02));
  return [stone, door];
}

/** The steel frame of the dome: ribs from the ring at its base to the top, and three rings. */
function domeFrame(y0, h) {
  const parts = [];
  const ribs = 16;
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2;
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      const t = (k / 10) * (Math.PI / 2);
      pts.push(new THREE.Vector3(TOWER.x + Math.cos(a) * TOWER.rx * 0.86 * Math.cos(t), y0 + h * Math.sin(t), TOWER.z + Math.sin(a) * TOWER.rz * 0.86 * Math.cos(t)));
    }
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.09, 4, false));
  }
  for (const t of [0, 0.35, 0.7]) {
    const s = Math.cos(t * (Math.PI / 2)) * 0.86;
    const ring = new THREE.TorusGeometry(1, 0.08 / Math.min(TOWER.rx, TOWER.rz) / s, 4, 40);
    ring.rotateX(Math.PI / 2).scale(TOWER.rx * s, 1, TOWER.rz * s).translate(TOWER.x, y0 + h * Math.sin(t * (Math.PI / 2)), TOWER.z);
    parts.push(ring);
  }
  return mergeGeometries(parts.map((g) => g.toNonIndexed()), false);
}

let shared = null;
function materials() {
  if (shared) return shared;
  const stone = stoneTexture();
  const intact = hallWallTextures(false), ruined = hallWallTextures(true);
  shared = {
    wall: new THREE.MeshLambertMaterial({ map: intact.map, bumpMap: intact.bump, bumpScale: 1.2, side: THREE.DoubleSide }),
    ruin: new THREE.MeshLambertMaterial({ map: ruined.map, bumpMap: ruined.bump, bumpScale: 2.2, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }),
    copper: new THREE.MeshStandardMaterial({ color: 0x5f9c86, roughness: 0.55, metalness: 0.35 }),
    roof: new THREE.MeshLambertMaterial({ color: 0x5a5550 }),
    trim: new THREE.MeshLambertMaterial({ color: 0xddd4bf }),
    trimRuin: new THREE.MeshLambertMaterial({ color: 0x4e4841 }),
    door: new THREE.MeshLambertMaterial({ color: 0x3a2a1d }),
    steel: new THREE.MeshStandardMaterial({ color: 0x4f3f33, roughness: 0.85, metalness: 0.25 }), // (rusted)
    moss: new THREE.MeshLambertMaterial({ color: 0x4f6034 }),
    rubble: new THREE.MeshLambertMaterial({ color: 0x6e655c, map: stone }),
    fence: new THREE.MeshLambertMaterial({ color: 0x2f3236 }),
  };
  return shared;
}

/** The hall as it stood on the morning of 6 August 1945. */
export function hallIntact() {
  const M = materials();
  const g = new THREE.Group();
  const { x1, z0, z1 } = HALL;
  const walls = [
    wallQuad(FRONT_X, z1, FRONT_X, z0, 0, BLOCK_H), // river front (faces west)
    wallQuad(x1, z0, x1, z1, 0, BLOCK_H), // back
    wallQuad(FRONT_X, z0, x1, z0, 0, BLOCK_H), // north side
    wallQuad(x1, z1, FRONT_X, z1, 0, BLOCK_H), // south side
    towerWall(0, TOWER_H),
  ];
  g.add(new THREE.Mesh(mergeGeometries(walls.map((w) => w.toNonIndexed()), false), M.wall));
  // pilasters between the windows, sills, string courses, the toothed cornice and the parapet; the front door with its steps
  const runs = [[FRONT_X, z1, FRONT_X, z0], [x1, z0, x1, z1], [FRONT_X, z0, x1, z0], [x1, z1, FRONT_X, z1]];
  const [doorStone, doorLeaf] = hallDoor();
  g.add(new THREE.Mesh(mergeGeometries([...wallArchitecture(runs, false), ...towerArchitecture(false), ...doorStone].map((w) => w.toNonIndexed()), false), M.trim));
  g.add(new THREE.Mesh(mergeGeometries(doorLeaf.map((w) => w.toNonIndexed()), false), M.door));
  // cornices, the roof, the tower's cornice and the dome with its lantern
  const trim = [
    box(x1 - FRONT_X + 0.8, 0.6, z1 - z0 + 0.8, (FRONT_X + x1) / 2, BLOCK_H, (z0 + z1) / 2),
    box(x1 - FRONT_X + 0.4, 0.35, z1 - z0 + 0.4, (FRONT_X + x1) / 2, STOREY - 0.2, (z0 + z1) / 2),
  ];
  const corn = new THREE.CylinderGeometry(1.08, 1.08, 0.8, 40).scale(TOWER.rx, 1, TOWER.rz).translate(TOWER.x, TOWER_H + 0.4, TOWER.z);
  trim.push(corn);
  g.add(new THREE.Mesh(mergeGeometries(trim.map((w) => w.toNonIndexed()), false), M.trim));
  const roof = new THREE.CylinderGeometry(0.02, 1, 3, 4, 1).rotateY(Math.PI / 4).scale((x1 - FRONT_X) * 0.72, 1, (z1 - z0) * 0.72).translate((FRONT_X + x1) / 2 + 1, BLOCK_H + 0.6 + 1.5, (z0 + z1) / 2);
  g.add(new THREE.Mesh(roof, M.roof));
  const dome = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(TOWER.rx * 0.88, 6.5, TOWER.rz * 0.88).translate(TOWER.x, TOWER_H + 0.8, TOWER.z);
  // the seams of the copper sheets, running from the foot of the dome to the top, and a band round its foot
  const dy = TOWER_H + 0.8, drx = TOWER.rx * 0.88 * 1.012, drz = TOWER.rz * 0.88 * 1.012;
  const seams = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2, pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = (k / 12) * (Math.PI / 2) * 0.96;
      pts.push(new THREE.Vector3(TOWER.x + Math.cos(a) * drx * Math.cos(t), dy + 6.5 * 1.012 * Math.sin(t), TOWER.z + Math.sin(a) * drz * Math.cos(t)));
    }
    seams.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.06, 5, false));
  }
  seams.push(new THREE.TorusGeometry(1, 0.16 / TOWER.rx, 6, 48).rotateX(Math.PI / 2).scale(drx, 1, drz).translate(TOWER.x, dy + 0.05, TOWER.z));
  // the lantern on top: a drum, eight slim columns, a cap, a finial
  const ly = dy + 6.5;
  const lantern = [new THREE.CylinderGeometry(0.85, 0.95, 0.35, 16).translate(TOWER.x, ly + 0.1, TOWER.z)];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    lantern.push(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6).translate(TOWER.x + Math.cos(a) * 0.6, ly + 0.85, TOWER.z + Math.sin(a) * 0.6));
  }
  lantern.push(new THREE.CylinderGeometry(0.7, 0.7, 1.0, 16, 1, true).translate(TOWER.x, ly + 0.85, TOWER.z));
  lantern.push(new THREE.ConeGeometry(0.95, 0.8, 16).translate(TOWER.x, ly + 1.8, TOWER.z));
  lantern.push(new THREE.SphereGeometry(0.16, 8, 6).translate(TOWER.x, ly + 2.3, TOWER.z));
  lantern.push(new THREE.CylinderGeometry(0.02, 0.04, 1.2, 6).translate(TOWER.x, ly + 2.9, TOWER.z));
  g.add(new THREE.Mesh(mergeGeometries([dome, ...seams, ...lantern].map((w) => w.toNonIndexed()), false), M.copper));
  return g;
}

/**
 * The ruin, as left on 6 August 1945 and kept ever since. `kept`: the park years (a low fence round it and the
 * rubble tidied into heaps inside).
 */
export function hallRuin(kept = false) {
  const M = materials();
  const g = new THREE.Group();
  const { x1, z0, z1 } = HALL;
  // standing walls: the river front in two pieces either side of the tower, short runs of the sides and back
  const runs = [ // x0, z0, x1, z1, height
    [FRONT_X, -1.5, FRONT_X, z0, BLOCK_H - 1],
    [FRONT_X, z1, FRONT_X, 9.5, 8.5],
    [FRONT_X, z0, 12, z0, 9],
    [16, z0, x1, z0, 4.5],
    [x1, z1, 14, z1, 7],
    [9, z1, FRONT_X, z1, 10],
    [x1, z0, x1, -2, 5],
    [x1, 8, x1, z1, 3],
  ];
  const walls = [...runs.map(([ax, az, bx, bz, h]) => wallQuad(ax, az, bx, bz, 0, h)), towerWall(0, TOWER_H - 1)];
  // the same walls a little inside, so they have a thickness
  const inner = [
    wallQuad(FRONT_X + 0.5, -1.5, FRONT_X + 0.5, z0 + 0.5, 0, BLOCK_H - 1),
    wallQuad(FRONT_X + 0.5, z1 - 0.5, FRONT_X + 0.5, 9.5, 0, 8.5),
    towerWall(0, TOWER_H - 1, 0.9),
  ];
  g.add(new THREE.Mesh(mergeGeometries([...walls, ...inner].map((w) => w.toNonIndexed()), false), M.ruin));
  // broken cornice stubs and the tower's ring at the base of the dome
  const stubs = [
    box(4, 0.5, 0.9, FRONT_X - 0.1, BLOCK_H - 1.5, z0 + 3),
    new THREE.CylinderGeometry(1.03, 1.03, 0.6, 40, 1, true).scale(TOWER.rx, 1, TOWER.rz).translate(TOWER.x, TOWER_H - 0.7, TOWER.z),
  ];
  g.add(new THREE.Mesh(mergeGeometries(stubs.map((w) => w.toNonIndexed()), false), M.trimRuin));
  // what is left of the pilasters, sills and string courses, and the steps and doorway at the foot of the tower
  const [doorStone] = hallDoor();
  g.add(new THREE.Mesh(mergeGeometries([...wallArchitecture(runs, true), ...towerArchitecture(true), ...doorStone].map((w) => w.toNonIndexed()), false), M.trimRuin));
  g.add(new THREE.Mesh(domeFrame(TOWER_H - 0.5, 6.2), M.steel));
  // rubble heaps inside the walls
  const heaps = [];
  const rnd = mulberry(kept ? 4 : 3);
  for (let i = 0; i < (kept ? 10 : 26); i++) {
    const s = 1 + rnd() * 2.6;
    const geo = new THREE.DodecahedronGeometry(s, 0).scale(1, 0.45, 1).translate(FRONT_X + 2 + rnd() * (x1 - FRONT_X - 4), s * 0.2, z0 + 2 + rnd() * (z1 - z0 - 4));
    heaps.push(geo);
  }
  g.add(new THREE.Mesh(mergeGeometries(heaps.map((w) => w.toNonIndexed()), false), M.rubble));
  // fallen brick and stone round the foot of the standing walls (a great deal in the afternoon of 1945, a little in the kept ruin)
  const wr = mulberry(kept ? 14 : 13);
  const alongWalls = (n, make) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const [ax, az, bx, bz] = runs[Math.floor(wr() * runs.length)], t = wr(), side = wr() < 0.5 ? -1 : 1;
      const len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len, off = side * (0.2 + wr() * 1.8);
      out.push(make(ax + (bx - ax) * t + nx * off, az + (bz - az) * t + nz * off));
    }
    return out;
  };
  const fallen = alongWalls(kept ? 36 : 110, (x, z) => {
    const s = 0.12 + wr() * wr() * 0.6;
    return new THREE.DodecahedronGeometry(s, 0).scale(1 + wr() * 0.6, 0.55, 1 + wr() * 0.6).rotateY(wr() * 6).translate(x, s * 0.25, z);
  });
  g.add(new THREE.Mesh(mergeGeometries(fallen.map((w) => w.toNonIndexed()), false), M.rubble));
  if (kept) {
    // moss and weeds in the cracks at the foot of the walls, and the steel braces that have held the ruin up since 1967
    const moss = alongWalls(48, (x, z) => {
      const s = 0.25 + wr() * 0.7;
      return new THREE.IcosahedronGeometry(1, 0).scale(s, 0.1 + wr() * 0.1, s * (0.6 + wr() * 0.6)).rotateY(wr() * 6).translate(x, 0.08, z);
    });
    g.add(new THREE.Mesh(mergeGeometries(moss.map((w) => w.toNonIndexed()), false), M.moss));
    const up = new THREE.Vector3(0, 1, 0);
    const strut = (a, b, r) => {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
      return new THREE.CylinderGeometry(r, r, len, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    };
    const braces = [];
    const prop = (top, foot) => { // a steel prop from the wall down to a footing, with a base plate and a collar where it meets the wall
      braces.push(strut(top, foot, 0.1), box(0.9, 0.18, 0.9, foot[0], 0, foot[2]), box(0.5, 0.5, 0.35, top[0], top[1] - 0.25, top[2]));
    };
    for (const z of [-4, -8]) prop([FRONT_X + 0.55, 8, z], [FRONT_X + 4.6, 0.18, z]);
    for (const z of [12.5, 16.5]) prop([FRONT_X + 0.55, 6.5, z], [FRONT_X + 4.3, 0.18, z]);
    for (let k = 0; k < 5; k++) { // round the tower, on its landward side
      const a = -1.6 + k * 0.8, c = Math.cos(a), s = Math.sin(a);
      prop([TOWER.x + c * TOWER.rx * 0.9, 11, TOWER.z + s * TOWER.rz * 0.9], [TOWER.x + c * (TOWER.rx + 4.3), 0.18, TOWER.z + s * (TOWER.rz + 4.3)]);
    }
    g.add(new THREE.Mesh(mergeGeometries(braces.map((w) => w.toNonIndexed()), false), M.steel));
  }
  if (kept) {
    // a low iron fence round the ruin
    const fence = [];
    const fx0 = FRONT_X - 6, fx1 = x1 + 4, fz0 = z0 - 4, fz1 = z1 + 4;
    const run = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.ceil(len / 2.5);
      for (let i = 0; i <= n; i++) fence.push(box(0.08, 1.1, 0.08, ax + ((bx - ax) * i) / n, 0, az + ((bz - az) * i) / n));
      for (const y of [0.35, 1.0]) {
        const rail = new THREE.BoxGeometry(len, 0.05, 0.05).rotateY(-Math.atan2(bz - az, bx - ax)).translate((ax + bx) / 2, y, (az + bz) / 2);
        fence.push(rail);
      }
    };
    run(fx0, fz0, fx1, fz0);
    run(fx1, fz0, fx1, fz1);
    run(fx1, fz1, fx0, fz1);
    run(fx0, fz1, fx0, fz0);
    g.add(new THREE.Mesh(mergeGeometries(fence.map((w) => w.toNonIndexed()), false), M.fence));
  }
  return g;
}

/** The hall's footprint for walking (you cannot walk through it). */
export function hallFootprint(walk, ruin = false) {
  walk.block(FRONT_X, HALL.z0, HALL.x1, HALL.z1);
  walk.block(TOWER.x - TOWER.rx, TOWER.z - TOWER.rz, TOWER.x + TOWER.rx, TOWER.z + TOWER.rz);
  if (ruin) walk.block(FRONT_X - 6, HALL.z0 - 4, HALL.x1 + 4, HALL.z1 + 4, 0.2); // the fence (or the rubble)
}

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
