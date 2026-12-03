// Makes the figure for the Hiroshima lesson: lessons/hiroshima/models/figure.glb
//   Kenney "Blocky Characters" 2.0 (CC0), character-a.glb: 72 triangles, jointed (head, torso, two arms, two legs) with idle and walk animations.
//   The picture file is taken out, so the figure is a plain shape that the lesson colours itself (one colour per student).
// usage: node tools/hiroshima/make-figure.cjs <character-a.glb> <output .glb>
const fs = require('fs');
const [, , src, out] = process.argv;
if (!src || !out) throw new Error('usage: node make-figure.cjs <character-a.glb> <output .glb>');
const b = fs.readFileSync(src);
const jl = b.readUInt32LE(12);
const j = JSON.parse(b.subarray(20, 20 + jl).toString());
const bin = b.subarray(20 + jl + 8); // the binary chunk (its 8-byte header skipped)
delete j.images; delete j.textures; delete j.samplers;
j.materials = [{ name: 'figure', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 } }];
j.extensionsUsed = (j.extensionsUsed ?? []).filter((e) => !['KHR_materials_unlit', 'KHR_texture_transform'].includes(e));
if (!j.extensionsUsed.length) delete j.extensionsUsed;
delete j.extensionsRequired;
let json = Buffer.from(JSON.stringify(j));
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const head = Buffer.alloc(12 + 8);
head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4);
head.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
head.writeUInt32LE(json.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
const binHead = Buffer.alloc(8); binHead.writeUInt32LE(bin.length, 0); binHead.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(out, Buffer.concat([head, json, binHead, bin]));
console.log('figure.glb', (fs.statSync(out).size / 1024).toFixed(0), 'KB');
