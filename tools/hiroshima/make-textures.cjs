// Makes the detail maps for the Hiroshima lesson from the Poly Haven files (CC0, see lessons/hiroshima/CREDITS.md):
// lessons/hiroshima/textures/*.webp (relief maps, roughness maps and three ground colour maps, all 1024 wide) and the sky.
// usage: node tools/hiroshima/make-textures.cjs <folder with the downloaded 1k .jpg files and the .hdr> <output folder>
const fs = require('fs');
const path = require('path');
const sharp = require(path.join(__dirname, '..', 'lesson-images', 'node_modules', 'sharp'));
const [, , src, out] = process.argv;
if (!src || !out) throw new Error('usage: node make-textures.cjs <downloaded folder> <output folder>');

// output name → [downloaded file, quality]. Relief (normal) maps keep a higher quality, so their slopes stay clean.
const MAPS = {
  'roof_n': ['grey_roof_tiles_nor_gl_1k.jpg', 92],
  'stone_n': ['japanese_stone_wall_nor_gl_1k.jpg', 92],
  'concrete_n': ['concrete_wall_003_nor_gl_1k.jpg', 92],
};
(async () => {
  let total = 0;
  for (const [name, [file, quality]] of Object.entries(MAPS)) {
    const dest = path.join(out, `${name}.webp`);
    await sharp(path.join(src, file)).webp({ quality, effort: 5 }).toFile(dest);
    total += fs.statSync(dest).size;
    console.log(name.padEnd(12), (fs.statSync(dest).size / 1024).toFixed(0).padStart(5), 'KB');
  }
  fs.copyFileSync(path.join(src, 'kloofendal_43d_clear_puresky_2k.hdr'), path.join(out, 'sky.hdr'));
  total += fs.statSync(path.join(out, 'sky.hdr')).size;
  console.log('sky.hdr', (fs.statSync(path.join(out, 'sky.hdr')).size / 1048576).toFixed(1), 'MB ; total', (total / 1048576).toFixed(1), 'MB');
})();
