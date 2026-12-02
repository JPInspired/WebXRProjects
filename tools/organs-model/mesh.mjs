// Small mesh helpers shared by build.mjs and skull.mjs. A mesh is { pos: Float32Array (x y z ...), idx: Uint32Array (triangles) }.

export function compact(m) {
  const remap = new Int32Array(m.pos.length / 3).fill(-1);
  const pos = [];
  const idx = new Uint32Array(m.idx.length);
  m.idx.forEach((v, i) => {
    if (remap[v] < 0) {
      remap[v] = pos.length / 3;
      pos.push(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]);
    }
    idx[i] = remap[v];
  });
  return { pos: new Float32Array(pos), idx };
}


export function merge(list) {
  const pos = [];
  const idx = [];
  for (const m of list) {
    const base = pos.length / 3;
    for (const v of m.pos) pos.push(v);
    for (const i of m.idx) idx.push(i + base);
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}


/** Cut a mesh with the horizontal plane y = Y: triangles crossing it are split, so both edges are clean. */
export function splitAt(m, Y) {
  const pos = Array.from(m.pos);
  const up = [];
  const down = [];
  const edge = new Map();
  const cross = (a, b) => {
    const k = a < b ? `${a},${b}` : `${b},${a}`;
    if (edge.has(k)) return edge.get(k);
    const ya = pos[a * 3 + 1];
    const yb = pos[b * 3 + 1];
    const t = (Y - ya) / (yb - ya);
    const i = pos.length / 3;
    for (let c = 0; c < 3; c++) pos.push(pos[a * 3 + c] + t * (pos[b * 3 + c] - pos[a * 3 + c]));
    edge.set(k, i);
    return i;
  };
  for (let t = 0; t < m.idx.length; t += 3) {
    const tri = [m.idx[t], m.idx[t + 1], m.idx[t + 2]];
    const side = tri.map((v) => pos[v * 3 + 1] > Y);
    if (side.every((x) => x)) { up.push(...tri); continue; }
    if (side.every((x) => !x)) { down.push(...tri); continue; }
    // walk round the triangle, building the polygon on each side (keeps the winding)
    const polys = { true: [], false: [] };
    for (let e = 0; e < 3; e++) {
      const a = tri[e];
      const b = tri[(e + 1) % 3];
      polys[side[e]].push(a);
      if (side[e] !== side[(e + 1) % 3]) {
        const x = cross(a, b);
        polys.true.push(x);
        polys.false.push(x);
      }
    }
    for (const [k, out] of [[true, up], [false, down]]) {
      const p = polys[k];
      for (let i = 1; i + 1 < p.length; i++) out.push(p[0], p[i], p[i + 1]);
    }
  }
  const P = new Float32Array(pos);
  return { above: compact({ pos: P, idx: new Uint32Array(up) }), below: compact({ pos: P, idx: new Uint32Array(down) }) };
}


export function normals(m) {
  const n = new Float32Array(m.pos.length);
  const p = m.pos;
  for (let t = 0; t < m.idx.length; t += 3) {
    const [a, b, c] = [m.idx[t], m.idx[t + 1], m.idx[t + 2]];
    const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2];
    const vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) { n[v * 3] += nx; n[v * 3 + 1] += ny; n[v * 3 + 2] += nz; }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return n;
}


/** Join vertices that sit at the same place (a mesh saved with split vertices at its seams), so normals and cuts see one surface. */
export function weld(m, tolerance = 1e-6) {
  const seen = new Map();
  const map = new Int32Array(m.pos.length / 3);
  const pos = [];
  for (let i = 0; i < map.length; i++) {
    const key = `${Math.round(m.pos[i * 3] / tolerance)},${Math.round(m.pos[i * 3 + 1] / tolerance)},${Math.round(m.pos[i * 3 + 2] / tolerance)}`;
    let j = seen.get(key);
    if (j === undefined) { j = pos.length / 3; pos.push(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]); seen.set(key, j); }
    map[i] = j;
  }
  return { pos: new Float32Array(pos), idx: Uint32Array.from(m.idx, (v) => map[v]) };
}
