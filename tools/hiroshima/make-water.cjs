// Makes the river maps for the Hiroshima lesson: lessons/hiroshima/textures/{riverbed_d,riverbed_n,water_n}.webp
//   riverbed_d, riverbed_n  Poly Haven `river_small_rocks` (CC0), the riverbed seen through the shallow water, 1024 wide
//   water_n                 `waternormals.jpg` from the three.js examples (MIT), a tileable relief map for the water's ripples
// usage: node tools/hiroshima/make-water.cjs <folder with the downloaded files> <output folder>
const fs = require('fs');
const path = require('path');
const sharp = require(path.join(__dirname, '..', 'lesson-images', 'node_modules', 'sharp'));
const [, , src, out] = process.argv;
if (!src || !out) throw new Error('usage: node make-water.cjs <downloaded folder> <output folder>');
const JOBS = [
  ['river_small_rocks_diff_2k.jpg', 'riverbed_d.webp', 1024, 80],
  ['river_small_rocks_nor_gl_2k.jpg', 'riverbed_n.webp', 1024, 90],
  ['waternormals.jpg', 'water_n.webp', 1024, 92],
];
(async () => {
  for (const [file, name, size, quality] of JOBS) {
    const dest = path.join(out, name);
    await sharp(path.join(src, file)).resize(size, size).webp({ quality, effort: 5 }).toFile(dest);
    console.log(name.padEnd(14), (fs.statSync(dest).size / 1024).toFixed(0).padStart(6), 'KB');
  }
})();
