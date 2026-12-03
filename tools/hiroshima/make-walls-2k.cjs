// Makes the 2048-wide roof, stone, plank and concrete maps for the Hiroshima lesson from the Poly Haven 2k JPG files (CC0, see
// lessons/hiroshima/CREDITS.md): lessons/hiroshima/textures/{roof_d,roof_n,stone_d,stone_n,planks_d,concrete_n}.webp
// usage: node tools/hiroshima/make-walls-2k.cjs <folder with the downloaded 2k .jpg files> <output folder>
const fs = require('fs');
const path = require('path');
const sharp = require(path.join(__dirname, '..', 'lesson-images', 'node_modules', 'sharp'));
const [, , src, out] = process.argv;
if (!src || !out) throw new Error('usage: node make-walls-2k.cjs <downloaded folder> <output folder>');
// output name → [downloaded file, quality]; relief (normal) maps keep a higher quality, so their slopes stay clean
const MAPS = {
  roof_d: ['grey_roof_tiles_diff_2k.jpg', 82],
  roof_n: ['grey_roof_tiles_nor_gl_2k.jpg', 90],
  stone_d: ['japanese_stone_wall_diff_2k.jpg', 82],
  stone_n: ['japanese_stone_wall_nor_gl_2k.jpg', 90],
  planks_d: ['dark_wooden_planks_diff_2k.jpg', 82],
  concrete_n: ['concrete_wall_003_nor_gl_2k.jpg', 90],
};
(async () => {
  let total = 0;
  for (const [name, [file, quality]] of Object.entries(MAPS)) {
    const dest = path.join(out, `${name}.webp`);
    await sharp(path.join(src, file)).webp({ quality, effort: 5 }).toFile(dest);
    total += fs.statSync(dest).size;
    console.log(name.padEnd(12), (fs.statSync(dest).size / 1024).toFixed(0).padStart(6), 'KB');
  }
  console.log('total', (total / 1048576).toFixed(1), 'MB');
})();
