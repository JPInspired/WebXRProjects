# Lessons page opening: credits

The 3D objects that turn at the top of the lessons page (`home/hero.js`):

| Object | Source | Licence |
|---|---|---|
| Heart | Heart Lab's model (`lessons/heart-lab/models/`), from BodyParts3D, © The Database Center for Life Science | CC BY-SA 2.1 Japan |
| **Skull** (`home/skull.glb`) | "Skull and Eyes - Visible Human Male" by **kbrowne**, on NIH 3D (entry 3DPX-020591, https://3d.nih.gov/entries/3DPX-020591), made from the Visible Human CT by the NLM 3D: Anatomy project (2018) | **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/) |
| **Painting** (`lessons/art-gallery/paintings/starry.webp`) | "The Starry Night" by Vincent van Gogh (1889), Museum of Modern Art, New York; photograph from the Google Art Project on Wikimedia Commons | public domain (the painter died in 1890) |
| **Saturn** (`lessons/solar-system/textures/saturn-1k.webp` and its ring) | the Solar System Scope texture library, based on NASA data | **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/), resized and converted to WebP; credit kept on the lessons page (its footer) and in `lessons/solar-system/CREDITS.md` |
| **Sea turtle** (`lessons/reef-dive/models/turtle.glb`) | "Sea turtle low poly" by **C.J..Goldman**, on Sketchfab (https://sketchfab.com/3d-models/sea-turtle-low-poly-c92be549c8194136914883309a13a6b5): fewer triangles and simpler materials, as in the Reef Dive's credits | **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/); the credit is kept in the lessons page's footer and in `lessons/reef-dive/models/CREDITS.md` |
| Animal cell | the Cell Explorer's model, made in code for this project | the project's own |
| Graphics card | the PC Builder's model, made in code for this project | the project's own |
| Atom, basketball, beaker, pendulum, ball on a string | made in code for this project | the project's own |

**Changes to the skull:** the eyes and all textures were left out, the parts were merged into two meshes (bone and teeth), and
it was centred and scaled. `tools/skull/convert-skull.mjs` makes `home/skull.glb` from the original file (7.7 MB, not kept in
this repository). The credit above must stay on the lessons page (its footer) and here, as the licence requires.

**Photographs (main page hero, changing automatically):** `assets/photos/teacher-headset.webp` (and `-800` copy), `students-boat.webp`, `class-solar-system.webp` and `student-controllers.webp`. Supplied by the owner from Inspired Education Group; resized and compressed only. Usage rights and the consent of the people shown are to be confirmed with Inspired marketing before this goes live.

**Classroom pictures behind the 3D models (`assets/stage/`):** `biology`, `chemistry`, `physics`, `art` and `computing` are empty rooms drawn by the project's own classroom code (`shared/fx/Classroom.js`), so they are the project's own work. `space.webp` is a crop of the Solar System lesson's sky (`lessons/solar-system/textures/sky-2k.webp`; see that lesson's CREDITS.md) and `reef.webp` is a crop of the Reef Dive picture (`assets/lessons/reef-dive.webp`, see `assets/lessons/CREDITS.md`).
