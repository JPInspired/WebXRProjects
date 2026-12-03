// Makes the 2048-wide ground maps for the Hiroshima lesson from the Poly Haven 2k JPG files (CC0, see lessons/hiroshima/CREDITS.md):
// lessons/hiroshima/textures/{dirt,burned,asphalt,grass,debris}_{d,n,r}.webp
// usage: node tools/hiroshima/make-ground-2k.cjs <folder with the downloaded 2k .jpg files> <output folder>
const fs = require('fs');
const path = require('path');
const sharp = require(path.join(__dirname, '..', 'lesson-images', 'node_modules', 'sharp'));
const [, , src, out] = process.argv;
if (!src || !out) throw new Error('usage: node make-ground-2k.cjs <downloaded folder> <output folder>');
// asset → output prefix; colour maps keep a lower quality, relief (normal) maps a higher one so their slopes stay clean
const SETS = { asphalt_05: 'asphalt', grass_path_2: 'grass', dirt: 'dirt', burned_ground_01: 'burned', concrete_debris: 'debris' };
const KINDS = [['diff', 'd', 80], ['nor_gl', 'n', 90], ['rough', 'r', 82]];
(async () => {
  let total = 0;
  for (const [asset, prefix] of Object.entries(SETS)) {
    for (const [kind, letter, quality] of KINDS) {
      const dest = path.join(out, `${prefix}_${letter}.webp`);
      await sharp(path.join(src, `${asset}_${kind}_2k.jpg`)).webp({ quality, effort: 5 }).toFile(dest);
      total += fs.statSync(dest).size;
      console.log(`${prefix}_${letter}`.padEnd(12), (fs.statSync(dest).size / 1024).toFixed(0).padStart(6), 'KB');
    }
  }
  console.log('total', (total / 1048576).toFixed(1), 'MB');
})();
