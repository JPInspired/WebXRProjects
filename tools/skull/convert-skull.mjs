// Makes home/skull.glb from the Visible Human skull model on NIH 3D: keeps the bones and the teeth, leaves out the eyes
// and every texture, and merges the parts into two meshes ("bone" and "teeth", each with positions, smooth normals and
// triangles), so the lessons page can load it quickly (see home/hero.js).
//
// usage: node tools/skull/convert-skull.mjs <the downloaded scene.glb> <output .glb>
//   source: "Skull and Eyes - Visible Human Male" by kbrowne, NIH 3D (3d.nih.gov, entry 3DPX-020591), CC BY 4.0, made from
//   the Visible Human CT by the NLM 3D: Anatomy project. This file is a changed version of it (see home/CREDITS.md).
import fs from 'node:fs';
import * as THREE from '../../shared/vendor/three/build/three.module.js';

const [, , input, output] = process.argv;
if (!input || !output) throw new Error('usage: node convert-skull.mjs <scene.glb> <output.glb>');
const buf = fs.readFileSync(input);
const jsonLen = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString());
const binStart = 20 + jsonLen + 8;
const bin = buf.subarray(binStart);

const COMPONENT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function read(index) {
  const a = gltf.accessors[index];
  const v = gltf.bufferViews[a.bufferView];
  const T = COMPONENT[a.componentType];
  const n = WIDTH[a.type];
  const stride = v.byteStride ?? T.BYTES_PER_ELEMENT * n;
  const out = new Float64Array(a.count * n);
  const view = new DataView(bin.buffer, bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0));
  const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) {
    let x = view[get](i * stride + k * T.BYTES_PER_ELEMENT, true);
    if (a.normalized) x = Math.max(x / (T === Int16Array ? 32767 : T === Int8Array ? 127 : T === Uint16Array ? 65535 : 255), -1);
    out[i * n + k] = x;
  }
  return out;
}

// world matrix of every node
const world = new Map();
function walk(i, parent) {
  const n = gltf.nodes[i];
  const m = new THREE.Matrix4();
  if (n.matrix) m.fromArray(n.matrix);
  else m.compose(new THREE.Vector3(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(n.scale ?? [1, 1, 1])));
  const w = parent.clone().multiply(m);
  world.set(i, w);
  for (const c of n.children ?? []) walk(c, w);
}
for (const r of gltf.scenes[gltf.scene ?? 0].nodes) walk(r, new THREE.Matrix4());

const groups = { bone: { pos: [], nor: [], idx: [] }, teeth: { pos: [], nor: [], idx: [] } };
const kept = [];
gltf.nodes.forEach((n, i) => {
  if (n.mesh === undefined) return;
  const name = n.name ?? '';
  if (/eye/i.test(name)) return;
  const g = groups[/teeth/i.test(name) ? 'teeth' : 'bone'];
  const w = world.get(i);
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(w);
  for (const prim of gltf.meshes[n.mesh].primitives) {
    const P = read(prim.attributes.POSITION);
    const N = prim.attributes.NORMAL !== undefined ? read(prim.attributes.NORMAL) : null;
    const I = prim.indices !== undefined ? read(prim.indices) : Array.from({ length: P.length / 3 }, (_, k) => k);
    const base = g.pos.length / 3;
    const v = new THREE.Vector3();
    for (let k = 0; k < P.length; k += 3) {
      v.set(P[k], P[k + 1], P[k + 2]).applyMatrix4(w);
      g.pos.push(v.x, v.y, v.z);
      if (N) v.set(N[k], N[k + 1], N[k + 2]).applyMatrix3(normalMatrix).normalize();
      else v.set(0, 0, 0);
      g.nor.push(v.x, v.y, v.z);
    }
    for (const x of I) g.idx.push(base + x);
  }
  kept.push(name);
});

// centre on the origin and scale to a 1 unit diagonal
const all = new THREE.Box3();
for (const g of Object.values(groups)) for (let k = 0; k < g.pos.length; k += 3) all.expandByPoint(new THREE.Vector3(g.pos[k], g.pos[k + 1], g.pos[k + 2]));
const centre = all.getCenter(new THREE.Vector3());
const scale = 1 / all.getSize(new THREE.Vector3()).length();
for (const g of Object.values(groups)) for (let k = 0; k < g.pos.length; k += 3) {
  g.pos[k] = (g.pos[k] - centre.x) * scale;
  g.pos[k + 1] = (g.pos[k + 1] - centre.y) * scale;
  g.pos[k + 2] = (g.pos[k + 2] - centre.z) * scale;
}

// write a plain GLB: two meshes (bone, teeth), float32 positions and normals, 32-bit triangles
const chunks = [];
const bufferViews = [];
const accessors = [];
const meshes = [];
const nodes = [];
let offset = 0;
const pad = (n) => (4 - (n % 4)) % 4;
function add(typed, target, componentType, type, min, max) {
  const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target });
  accessors.push({ bufferView: bufferViews.length - 1, componentType, count: typed.length / WIDTH[type], type, ...(min ? { min, max } : {}) });
  chunks.push(bytes, Buffer.alloc(pad(bytes.length)));
  offset += bytes.length + pad(bytes.length);
  return accessors.length - 1;
}
for (const [name, g] of Object.entries(groups)) {
  if (!g.idx.length) continue;
  const pos = new Float32Array(g.pos);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < pos.length; k += 3) for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], pos[k + c]); max[c] = Math.max(max[c], pos[k + c]); }
  const P = add(pos, 34962, 5126, 'VEC3', min, max);
  const N = add(new Float32Array(g.nor), 34962, 5126, 'VEC3');
  const I = add(new Uint32Array(g.idx), 34963, 5125, 'SCALAR');
  meshes.push({ name, primitives: [{ attributes: { POSITION: P, NORMAL: N }, indices: I }] });
  nodes.push({ name, mesh: meshes.length - 1 });
}
const json = Buffer.from(JSON.stringify({
  asset: { version: '2.0', generator: 'tools/skull/convert-skull.mjs' },
  scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors, bufferViews, buffers: [{ byteLength: offset }],
}));
const jsonPadded = Buffer.concat([json, Buffer.alloc(pad(json.length), 0x20)]);
const binary = Buffer.concat(chunks);
const header = Buffer.alloc(12);
header.write('glTF', 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + binary.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonPadded.length, 0); jh.write('JSON', 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(binary.length, 0); bh.write('BIN\0', 4);
fs.writeFileSync(output, Buffer.concat([header, jh, jsonPadded, bh, binary]));
const tris = (g) => g.idx.length / 3;
console.log(`kept ${kept.length} parts: bone ${tris(groups.bone)} triangles, teeth ${tris(groups.teeth)}; wrote ${output} (${(fs.statSync(output).size / 1048576).toFixed(2)} MB)`);
