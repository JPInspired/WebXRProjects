# Credits

## The skeleton and organs

`models/body.glb` is made from **BodyParts3D**:

> BodyParts3D, © The Database Center for Life Science, licensed under
> [CC Attribution-Share Alike 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en).
> Original: https://lifesciencedb.jp/bp3d/ — files taken from
> [Kevin-Mattheus-Moerman/BodyParts3D](https://github.com/Kevin-Mattheus-Moerman/BodyParts3D).

Changes made for this project (`tools/organs-model/`): the bones of the skeletal system (without ligaments and
membranes) and 17 organs were converted to metres, simplified and compressed for Meta Quest; the parts of each
organ were combined (for example the lobes of each lung, the three parts of the small intestine); the great
vessels were trimmed a few centimetres from the heart; the top of the skull was cut off as a separate skull cap; soft shadows in the folds (ambient occlusion) were
baked in per vertex.
As the licence requires (share-alike), `body.glb` is shared under the same CC BY-SA 2.1 Japan licence. This
applies only to that file, not to the rest of the project.

Commercial use is allowed, with this credit kept.

## The skull

The skull in `body.glb` (the cranium, the face and the jaw, with its teeth, and the skull cap cut from its top) is not from
BodyParts3D. It is **"Skull and Eyes - Visible Human Male" by kbrowne**, on NIH 3D
(entry 3DPX-020591, https://3d.nih.gov/entries/3DPX-020591), made from the Visible Human CT by the NLM 3D: Anatomy project,
licensed under [CC Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).

Changes made for this project (`tools/skull/convert-skull.mjs`, then `tools/organs-model/skull.mjs`): the eyes and the
textures were left out, the parts were merged, and the skull was turned to face forward, sized so the brain fits inside,
placed on the skeleton in place of the BodyParts3D skull, and cut near the top to make the skull cap.
This credit must stay with `body.glb`.

## Everything else

The desk, the function cards, the class board and the sounds (Web Audio API) are made in code for
this project. The lesson, its sticky notes and its quiz follow the original Inspired Education EngageVR lesson
plan "Identifying Organs".
