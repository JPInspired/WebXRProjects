// Gives the Identifying Organs body a better skull: takes the Visible Human skull (home/skull.glb, from NIH 3D, see
// ../skull/convert-skull.mjs and home/CREDITS.md), sizes it to hold the brain, cuts the top off as the skull cap, and
// puts it in place of the BodyParts3D skull (its cranium, face bones and jaw), which are taken out of `bones` and
// `skullcap`. The neck bones, the hyoid and the rest of the skeleton stay.
// usage (after build.mjs, before shade.mjs): node skull.mjs ../../lessons/organs-lab/models/body.glb ../../home/skull.glb [out.glb]
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dequantize, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { components, bbox } from './stl.mjs';
import { merge, splitAt, normals, weld } from './mesh.mjs';

const [, , bodyFile, skullFile, output = bodyFile] = process.argv;
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

// ── where the new skull goes (body coordinates, metres: x = the body's left, y = up, z = forward) ──
const HEAD_Y = 1.47; // every piece of the old skull reaches above this height; the neck bones and the hyoid do not
const SIZE = [0.36, 0.33, 0.34]; // the scan skull is about 0.62 (front to back) x 0.67 (high) x 0.41 (wide): sized so the brain fits inside
const TOP = 1.648; // the top of the head
const BACK = -0.128; // the back of the head

const doc = await io.read(bodyFile);
await doc.transform(dequantize());
const buffer = doc.getRoot().listBuffers()[0];
const node = (name) => doc.getRoot().listNodes().find((n) => n.getName() === name);

/** A node's first mesh as { pos, nrm, idx } in body coordinates. */
function worldMesh(n) {
  const prim = n.getMesh().listPrimitives()[0];
  const W = n.getWorldMatrix();
  const P = prim.getAttribute('POSITION');
  const pos = new Float32Array(P.getCount() * 3);
  const e = [0, 0, 0];
  for (let i = 0; i < P.getCount(); i++) {
    P.getElement(i, e);
    pos.set([W[0] * e[0] + W[4] * e[1] + W[8] * e[2] + W[12], W[1] * e[0] + W[5] * e[1] + W[9] * e[2] + W[13], W[2] * e[0] + W[6] * e[1] + W[10] * e[2] + W[14]], i * 3);
  }
  return { prim, pos, idx: Uint32Array.from(prim.getIndices().getArray()) };
}

/** Put a mesh back into a node: positions and normals in body coordinates, no node transform, no old shading. */
function setMesh(n, m) {
  const prim = n.getMesh().listPrimitives()[0];
  prim.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(m.pos).setBuffer(buffer));
  prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(normals(m)).setBuffer(buffer));
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(m.idx).setBuffer(buffer));
  prim.setAttribute('_AO', null);
  n.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
}

const compact = (m, keep) => {
  const used = new Int32Array(m.pos.length / 3).fill(-1);
  const pos = [];
  const idx = [];
  m.idx.forEach((v, i) => {
    if (!keep(Math.floor(i / 3))) return;
    if (used[v] < 0) { used[v] = pos.length / 3; pos.push(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]); }
    idx.push(used[v]);
  });
  return { pos: new Float32Array(pos), idx: Uint32Array.from(idx) };
};

// ── take the old skull out of the bones ──
const bones = worldMesh(node('bones'));
const cap = worldMesh(node('skullcap'));
const c = components(bones);
const top = new Float32Array(c.count).fill(-Infinity);
for (let t = 0; t < c.comp.length; t++) for (let k = 0; k < 3; k++) top[c.comp[t]] = Math.max(top[c.comp[t]], bones.pos[bones.idx[t * 3 + k] * 3 + 1]);
const oldSkull = new Set([...top.keys()].filter((p) => top[p] > HEAD_Y));
const rest = compact(bones, (t) => !oldSkull.has(c.comp[t]));
console.log(`took out the old skull: ${oldSkull.size} bones (${bones.idx.length / 3 - rest.idx.length / 3} triangles) and the ${cap.idx.length / 3} triangle cap`);
const left = components(rest);
const leftTop = new Map();
for (let t = 0; t < left.comp.length; t++) for (let k = 0; k < 3; k++) leftTop.set(left.comp[t], Math.max(leftTop.get(left.comp[t]) ?? -Infinity, rest.pos[rest.idx[t * 3 + k] * 3 + 1]));
console.log(`the highest bone left in the neck reaches ${Math.max(...leftTop.values()).toFixed(3)} m`);

// ── the new skull: bone and teeth, turned to face forward, sized and placed ──
const skullDoc = await io.read(skullFile);
const parts = [];
for (const n of skullDoc.getRoot().listNodes()) {
  const prim = n.getMesh()?.listPrimitives()[0];
  if (!prim) continue;
  const P = prim.getAttribute('POSITION').getArray();
  const pos = new Float32Array(P.length);
  // the scan faces -x with y up: turn it a quarter so it faces +z (x → z, z → x), then size it
  for (let i = 0; i < P.length; i += 3) pos.set([P[i + 2] * SIZE[0], P[i + 1] * SIZE[1], -P[i] * SIZE[2]], i);
  parts.push({ pos, idx: Uint32Array.from(prim.getIndices().getArray()) });
}
const whole = weld(merge(parts));
const box = bbox(whole.pos);
const shift = [-(box.min[0] + box.max[0]) / 2, TOP - box.max[1], BACK - box.min[2]];
for (let i = 0; i < whole.pos.length; i += 3) for (let k = 0; k < 3; k++) whole.pos[i + k] += shift[k];
const placed = bbox(whole.pos);
console.log('new skull', placed.min.map((v) => v.toFixed(3)).join(' '), '→', placed.max.map((v) => v.toFixed(3)).join(' '));

// the cap is everything above the same height the old one was cut at (6 cm below the top of the brain)
const CUT_Y = 1.578;
const { above, below } = splitAt(whole, CUT_Y);
setMesh(node('bones'), merge([rest, below]));
setMesh(node('skullcap'), above);
console.log(`bones ${rest.idx.length / 3 + below.idx.length / 3} triangles, skull cap ${above.idx.length / 3} triangles`);

await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(output, doc);
console.log('wrote', output);
