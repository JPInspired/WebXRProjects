// Makes lessons/solar-system/textures/*.webp from the downloaded map files (see lessons/solar-system/CREDITS.md for the sources).
// usage: node tools/solar-system/make-textures.cjs <folder with the Solar System Scope 2k files> <output folder>
// Each big world gets a 2048 wide map (for the close-up) and a 1024 wide one (for the row of planets); the small ones only 1024.
const path = require('path');
const sharp = require(path.join(__dirname, '..', 'lesson-images', 'node_modules', 'sharp'));
const [, , sss, out] = process.argv;
if (!sss || !out) throw new Error('usage: node make-textures.cjs <sss folder> <output folder>');

// output name → [source file, widths]
const MAPS = {
  sun: ['2k_sun.jpg', [2048, 1024]],
  mercury: ['2k_mercury.jpg', [2048, 1024]],
  venus: ['2k_venus_surface.jpg', [2048, 1024]],
  'venus-clouds': ['2k_venus_atmosphere.jpg', [2048, 1024]],
  earth: ['2k_earth_daymap.jpg', [2048, 1024]],
  'earth-clouds': ['2k_earth_clouds.jpg', [2048, 1024]],
  'earth-night': ['2k_earth_nightmap.jpg', [1024]],
  moon: ['2k_moon.jpg', [2048, 1024]],
  mars: ['2k_mars.jpg', [2048, 1024]],
  jupiter: ['2k_jupiter.jpg', [2048, 1024]],
  saturn: ['2k_saturn.jpg', [2048, 1024]],
  uranus: ['2k_uranus.jpg', [1024]],
  neptune: ['2k_neptune.jpg', [1024]],
  ceres: ['2k_ceres_fictional.jpg', [1024]],
  eris: ['2k_eris_fictional.jpg', [1024]],
  haumea: ['2k_haumea_fictional.jpg', [1024]],
  makemake: ['2k_makemake_fictional.jpg', [1024]],
  sky: ['2k_stars_milky_way.jpg', [2048], { quality: 96, blur: 0.9 }], // (softened and kept sharper in the file, so the compression blocks do not show once the sky is brightened)
};
(async () => {
  let total = 0;
  const write = async (img, file, quality = 82) => { await img.webp({ quality, effort: 5 }).toFile(file); total += require('fs').statSync(file).size; console.log(path.basename(file).padEnd(24), (require('fs').statSync(file).size / 1024).toFixed(0).padStart(5), 'KB'); };
  for (const [name, [src, widths, extra = {}]] of Object.entries(MAPS)) {
    for (const w of widths) {
      let img = sharp(path.join(sss, src)).resize(w, w / 2, { kernel: 'lanczos3' });
      if (extra.blur) img = img.blur(extra.blur);
      await write(img, path.join(out, `${name}-${w / 1024}k.webp`), extra.quality);
    }
  }
  await write(sharp(path.join(sss, '2k_saturn_ring_alpha.png')), path.join(out, 'saturn-ring.webp'));
  console.log('total', (total / 1048576).toFixed(2), 'MB');
})();
