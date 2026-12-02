# Identifying Organs model build

Makes `lessons/organs-lab/models/body.glb`: the skeleton (`bones`, `ribcage`, and the top of the skull as
`skullcap`) and 17 organs, one node each, from the BodyParts3D parts, with the skull from the Visible Human. You only need this to change the model; the
lessons don't use it.

1. Download the STL files from
   [Kevin-Mattheus-Moerman/BodyParts3D](https://github.com/Kevin-Mattheus-Moerman/BodyParts3D)
   (`assets/BodyParts3D_data/stl/<id>.stl`) into one folder:
   - every id in `parts.mjs` (`SKELETON`: the skeletal system without ligaments and membranes, 226 files;
     `BRAIN`: the surface of the brain, 36 files);
   - the organs listed in `ORGANS` at the top of `build.mjs` (lungs, liver, stomach, intestines, kidneys, bladder,
     pancreas, spleen, gallbladder, oesophagus, trachea, diaphragm, and the heart wall and great vessels).
   About 170 MB in all.
2. `npm install`, then `node build.mjs <that folder> ../../lessons/organs-lab/models/body.glb`
3. `node skull.mjs ../../lessons/organs-lab/models/body.glb ../../home/skull.glb`: takes out the BodyParts3D skull
   (cranium, face bones and jaw) and puts in the Visible Human skull: turned to face forward, sized so the brain fits
   inside, cut near the top as the skull cap. (`home/skull.glb` is made by `../skull/convert-skull.mjs`.)
4. `node shade.mjs ../../lessons/organs-lab/models/body.glb`: adds the soft shadows in the folds (ambient
   occlusion, a number per vertex called `_AO`) that the lesson uses for depth. Takes a few seconds.

What it does: converts millimetres to metres in body coordinates (x = the body's left, y = up from the soles of
the feet, z = forward), so every organ keeps its real place; removes scan specks; trims the great vessels a few
centimetres from the heart; cuts the top off the skull with a clean horizontal cut (the skull cap; `skull.mjs` then replaces this skull and cap with
the Visible Human ones, cut at the same height); simplifies for Meta Quest (about 190,000 triangles in all; the brain gets
the most detail, 42,000, for its folds) and compresses the result (meshopt). With the fold shadows from `shade.mjs`, about 1.5 MB.

Licence of the data: CC BY-SA 2.1 Japan for BodyParts3D, CC BY 4.0 for the skull (see `lessons/organs-lab/CREDITS.md`).
