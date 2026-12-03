# Hiroshima, 6 August 1945: credits

The city, the Industrial Promotion Hall (the Atomic Bomb Dome), the Aioi Bridge, the Peace Memorial Park, the trams, trees,
smoke and the cloud are made in code for this project, and so are the drawn textures (on canvases, in `src/world/textures.js`)
and every sound (`src/audio.js`). The only pictures from elsewhere are the CC0 photographs below. There are no models or
sound files from anywhere else.

The layout is simplified from the real city: the rivers, the T-shaped bridge, the hall, Shima Hospital (the
hypocentre) and the park's axis are where they are, at about their real distances; the houses and streets are
representative, not a survey.

Facts follow the accounts of the Hiroshima Peace Memorial Museum and the City of Hiroshima. The Greek text was
written for this project and should be checked by a Greek speaker before use.

The lesson was asked for to accompany *The Flowers of Hiroshima* by Edita Morris (1959). It quotes nothing from the
novel; the discussion questions only refer to its setting and themes.

## Photo textures (26 Nov 2026)

Three colour maps from [Poly Haven](https://polyhaven.com), **CC0** (public domain, no attribution needed), 1k JPG,
in `textures/`: `grey_roof_tiles` (roofs), `dark_wooden_planks` (laid over the drawn house fronts) and
`japanese_stone_wall` (river embankments). The ground is below. The drawn versions are still used for everything else.

## Sky and ground detail (2 Dec 2026)

More maps from [Poly Haven](https://polyhaven.com), all **CC0** (public domain, no attribution needed), made small by
`tools/hiroshima/make-textures.cjs` and `tools/hiroshima/make-sky.cjs` (1024 wide, WebP) and, for the ground (the five sets above, 2048 wide,
WebP, 3 Dec 2026), `tools/hiroshima/make-ground-2k.cjs` into `textures/`:

| File | From (Poly Haven) | Used for |
| --- | --- | --- |
| `sky.webp` | `kloofendal_43d_clear_puresky` (2k HDR, tone-mapped to a normal picture) | the clear sky of the morning, 1958 and today |
| `roof_n`, `stone_n` | `grey_roof_tiles`, `japanese_stone_wall` (relief maps) | the relief of the roofs and the embankments |
| `dirt_d`, `dirt_n`, `dirt_r` | `dirt` | the earth streets and ground of 1945, 1958 and today |
| `burned_d`, `burned_n`, `burned_r` | `burned_ground_01` | the ground after the bomb |
| `asphalt_d`, `asphalt_n`, `asphalt_r` | `asphalt_05` | the streets of 1958 and today |
| `grass_d`, `grass_n`, `grass_r` | `grass_path_2` | grass in the park and the fields |
| `debris_d`, `debris_n`, `debris_r` | `concrete_debris` | rubble, on the ground and in the heaps after the bomb |
| `concrete_n` | `concrete_wall_003` (relief map) | the relief of concrete buildings and the stone footings of houses |

Leaves are drawn in code (`leafTexture()`), as are the clumps of leaf cards that make the trees and the oleander bushes.
