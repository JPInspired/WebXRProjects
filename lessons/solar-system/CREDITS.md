# Credits

## Planet and sky pictures (`textures/`)

The surface pictures of the Sun, the planets, the Moon, four dwarf planets and the sky are from the **Solar System Scope** texture
library, based on NASA elevation and imagery data, licensed under
[Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) (use, adapt and share for any
purpose, even commercially, with this credit kept). Original: https://www.solarsystemscope.com/textures/

| File | Shows | Original file |
| --- | --- | --- |
| `sun-*.webp` | the Sun | `2k_sun.jpg` |
| `mercury-*.webp` | Mercury | `2k_mercury.jpg` |
| `venus-*.webp`, `venus-clouds-*.webp` | Venus: the ground, and its cloud layer | `2k_venus_surface.jpg`, `2k_venus_atmosphere.jpg` |
| `earth-*.webp`, `earth-clouds-*.webp`, `earth-night-1k.webp` | Earth: by day, its clouds, the lights at night | `2k_earth_daymap.jpg`, `2k_earth_clouds.jpg`, `2k_earth_nightmap.jpg` |
| `moon-*.webp` | the Moon | `2k_moon.jpg` |
| `mars-*.webp`, `jupiter-*.webp`, `saturn-*.webp`, `uranus-1k.webp`, `neptune-1k.webp` | the other planets | `2k_mars.jpg`, `2k_jupiter.jpg`, `2k_saturn.jpg`, `2k_uranus.jpg`, `2k_neptune.jpg` |
| `saturn-ring.webp` | Saturn's rings | `2k_saturn_ring_alpha.png` |
| `ceres-1k.webp`, `eris-1k.webp`, `haumea-1k.webp`, `makemake-1k.webp` | four dwarf planets: these are **artists' impressions** (the originals are named "fictional"), because no spacecraft has mapped Eris, Haumea or Makemake, and the Ceres picture is not the real map either | `2k_ceres_fictional.jpg` and the same for the others |
| `sky-2k.webp` | the Milky Way behind the stars | `2k_stars_milky_way.jpg` |

Changes made for this project (`tools/solar-system/make-textures.cjs`): resized to 2048 wide (for the close-up) and 1024 wide (for the
row of worlds), and converted to WebP. The 2048 versions are loaded only while a world is looked at closely.

## Drawn in code

Our own work, made in the lesson from a fixed seed (`src/model/Textures.js`), because no usable map exists or is free to use: the surfaces
of Io, Europa, Ganymede, Callisto, Titan, Triton, Charon, Pluto and the small moons. They are impressions, not real maps. Everything else
in the lesson (the stars and space filter, the glows, the belts, the comet, the Oort Cloud, the rings' shape, the clouds' shading) is
also made in code for this project.

## The lesson itself

Loosely based on the Inspired Education EngageVR lesson plan "Planets Mixed Reality". The facts are written for this project from
NASA's public information about the Solar System; moon counts change every year, so they are given as "more than" or "known so far".
