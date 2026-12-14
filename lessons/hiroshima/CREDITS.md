# Hiroshima, 6 August 1945: credits

The city, the Industrial Promotion Hall (the Atomic Bomb Dome), the Aioi Bridge, the Peace Memorial Park, the trams, trees,
smoke and the cloud are made in code for this project, and so are the drawn textures (on canvases, in `src/world/textures.js`)
and every sound (`src/audio.js`). The pictures from elsewhere are the CC0 photographs and the three.js water ripples below; the models from elsewhere are the classmate
figure and the Rocketbox people below (the other people were made by the owner in MakeHuman); the only sound files from elsewhere are
the three recorded loops at the end. Every other sound is made in code.

The layout is simplified from the real city: the rivers, the T-shaped bridge, the hall, Shima Hospital (the
hypocentre) and the park's axis are where they are, at about their real distances; the houses and streets are
representative, not a survey.

Facts follow the accounts of the Hiroshima Peace Memorial Museum and the City of Hiroshima. The Greek text was
written for this project and should be checked by a Greek speaker before use.

The lesson was asked for to accompany *The Flowers of Hiroshima* by Edita Morris (1959). It quotes nothing from the
novel; the discussion questions only refer to its setting and themes.

## Photo textures (26 Nov 2026)

Maps from [Poly Haven](https://polyhaven.com), **CC0** (public domain, no attribution needed), 2048 wide (WebP, made by
`tools/hiroshima/make-walls-2k.cjs`, 3 Dec 2026), in `textures/`: `roof_d` and `roof_n` (`grey_roof_tiles`: the roofs), `planks_d`
(`dark_wooden_planks`: laid over the drawn house fronts), `stone_d` and `stone_n` (`japanese_stone_wall`: the river embankments) and
`concrete_n` (`concrete_wall_003`, relief only: concrete walls and the stone footings of houses). The ground is below. The drawn versions
are still used for everything else.

## Sky and ground detail (2 Dec 2026)

More maps from [Poly Haven](https://polyhaven.com), all **CC0** (public domain, no attribution needed), made small by
`tools/hiroshima/make-sky.cjs` (the sky, 1024 wide, WebP) and, for the ground (the five sets above, 2048 wide,
WebP, 3 Dec 2026), `tools/hiroshima/make-ground-2k.cjs` into `textures/`:

| File | From (Poly Haven) | Used for |
| --- | --- | --- |
| `sky.webp` | `kloofendal_43d_clear_puresky` (2k HDR, tone-mapped to a normal picture) | the clear sky of the morning, 1958 and today |
| `dirt_d`, `dirt_n`, `dirt_r` | `dirt` | the earth streets and ground of 1945, 1958 and today |
| `burned_d`, `burned_n`, `burned_r` | `burned_ground_01` | the ground after the bomb |
| `asphalt_d`, `asphalt_n`, `asphalt_r` | `asphalt_05` | the streets of 1958 and today |
| `grass_d`, `grass_n`, `grass_r` | `grass_path_2` | grass in the park and the fields |
| `debris_d`, `debris_n`, `debris_r` | `concrete_debris` | rubble, on the ground and in the heaps after the bomb |

Leaves are drawn in code (`leafTexture()`), as are the clumps of leaf cards that make the trees and the oleander bushes.

## River maps (3 Dec 2026)

Made small by `tools/hiroshima/make-water.cjs` into `textures/`:

| File | From | Used for |
| --- | --- | --- |
| `riverbed_d`, `riverbed_n` | [Poly Haven](https://polyhaven.com) `river_small_rocks` (**CC0**, public domain, 2k, shrunk to 1024) | the pebbly riverbed seen through the shallow water |
| `water_n` | `waternormals.jpg` from the [three.js](https://github.com/mrdoob/three.js) examples (**MIT** licence, 1024) | the small moving ripples on the rivers |

The mountains around the city have no picture files: their shapes, colours and rock are made in code (`hills()` in `src/world/City.js`).

## Classmate figures (3 Dec 2026)

The coloured figures that show the others in a class session are [Kenney](https://kenney.nl)'s **Blocky Characters** 2.0 (`character-a`), **CC0** (public domain, no attribution needed): 72 triangles, jointed, with idle and walk movements. `tools/hiroshima/make-figure.cjs` takes the picture file out, leaving `models/figure.glb` (109 KB), and the lesson colours it (one colour per person; the teacher is white with a gold ring). The dark band across the face is added in code.

## The townspeople (10 Dec 2026)

Every grown-up in the crowd is a person with a skeleton (`models/*.glb`); the walk of everyone is recorded motion from the Rocketbox library (inside their glb; `src/world/SkinnedFigures.js` plays it). They are built by `tools/hiroshima/people` (Blender): reduced to 3,400 to 6,200 triangles (plus a 1,100-triangle copy for people far away), all pictures packed into one WebP picture each.

- `bm02*.glb`, `m09.glb`, `m10.glb`, `f03*.glb`: **Microsoft Rocketbox Avatar Library** (Business_Male_02, Male_Adult_09, Male_Adult_10, Female_Adult_03), **MIT licence**, copyright Microsoft Corporation (github.com/microsoft/Microsoft-Rocketbox). They walk with the library's own motion-capture walks (`m_walk_neutral`, `f_walk_neutral` and `f_walk_slow_01`, same MIT licence), put on our skeletons in Blender; the MakeHuman people use them too. The `_45` versions are recoloured for 1945 (khaki suit; cream blouse and indigo trousers, wider legs). The MIT licence text must stay with these files.
- `mh_kidf.glb`, `mh_kidm.glb`, `mh_kidf45.glb`, `mh_kidm45.glb` (the two children; the `45` versions have their clothes recoloured for wartime): made by the owner in MakeHuman from its own CC0 library (bangs and short hair, kimono, polo shirt, shorts, shoes, sandals), **CC0**.
- `mh_*.glb`: made by the owner in MakeHuman: the model and its skin, eyes, kimono, ankle boots and suits are **CC0**. The hair of the two men (`hair_04`, by culturalibre) is **CC-BY**: credit culturalibre. The young woman wears the old woman's hair (`hair1`, **CC0**), fitted to her head.

- `textures/shadows/s*.png`: the human shadows on the bridge in the afternoon scene. Made by us: the MakeHuman people above, posed in their walk and thrown on the ground as a low sun would (`tools/hiroshima/people/shadowcast.py`). No outside pictures.
- The seated shadows come from the same people with their legs posed by hand (`tools/hiroshima/people/sitcast.py`).

## Recorded ambience (11 Dec 2026)

The background of four moments is a short recorded loop (`audio/*.mp3`), under the sounds the lesson makes in code (`src/audio.js`). All three come from Pixabay (pixabay.com/sound-effects), free under the **Pixabay Content License** (use in a project, no credit required; the files may not be sold or given out on their own). Each was trimmed, made seamless, turned to mono and compressed; the lesson also takes their deep rumble off as it plays them.

- `morning1945.mp3` (the morning of 1945, added 14 Dec 2026): "morning breeze and birds" by soneproject (Freesound), posted on Pixabay by freesound_community (pixabay.com/sound-effects/nature-morning-breeze-and-birds-35105/); the 36 s recording, looped at 34 s.
- `street1958.mp3` (1958): "Calm Street" by oldhiccup (Freesound), posted on Pixabay by freesound_community; one minute of the 2:39 recording.
- `tokyo.mp3` (today): "003093 busy tokyo street evening rush" posted on Pixabay by freesound_community; one minute of the 6:18 recording.
- `ruinswind.mp3` (after the blast): "Chapel Wind" posted on Pixabay by freesound_community; the 23 s recording.
