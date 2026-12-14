# WebXR Classes

Mixed reality lessons built with [WebXR](https://immersiveweb.dev/) and [three.js](https://threejs.org/). They run straight in the browser: no app store, no install, and no build step.

| Lesson | Subject | Path |
| --- | --- | --- |
| **Atom Scale Lab** | Chemistry | [`lessons/atomic-models/`](lessons/atomic-models/) |
| **Acid Lab** | Chemistry | [`lessons/acid-lab/`](lessons/acid-lab/) |
| **Lithium Reactions** | Chemistry | [`lessons/lithium-lab/`](lessons/lithium-lab/) |
| **Kinetics Lab** | Chemistry | [`lessons/kinetics-lab/`](lessons/kinetics-lab/) |
| **Voltaic Lab** | Chemistry | [`lessons/voltaic-lab/`](lessons/voltaic-lab/) |
| **Waves Lab** | Physics | [`lessons/waves-lab/`](lessons/waves-lab/) |
| **Pilot Tutorial** (practice lesson for teachers) | Start Here | [`lessons/pilot-tutorial/`](lessons/pilot-tutorial/) |
| **Bounce Lab** | Physics | [`lessons/bounce-lab/`](lessons/bounce-lab/) |
| **Radiation Lab** | Physics | [`lessons/radiation-lab/`](lessons/radiation-lab/) |
| **Circular Motion** | Physics | [`lessons/circular-lab/`](lessons/circular-lab/) |
| **Kinematics Lab** | Physics / Maths | [`lessons/kinematics-lab/`](lessons/kinematics-lab/) |
| **Pendulum Lab** | Physics | [`lessons/pendulum-lab/`](lessons/pendulum-lab/) |
| **PC Builder Lab** | Computer Science | [`lessons/pc-builder/`](lessons/pc-builder/) |
| **Cell Explorer** | Biology | [`lessons/cell-explorer/`](lessons/cell-explorer/) |
| **Heart Lab** | Biology | [`lessons/heart-lab/`](lessons/heart-lab/) |
| **Enzyme Lab** | Biology | [`lessons/enzyme-lab/`](lessons/enzyme-lab/) |
| **Microscope Lab** | Biology | [`lessons/microscope-lab/`](lessons/microscope-lab/) |
| **Osmosis Lab** | Biology | [`lessons/osmosis-lab/`](lessons/osmosis-lab/) |
| **Identifying Organs** | Biology | [`lessons/organs-lab/`](lessons/organs-lab/) |
| **Reef Dive** | Biology (IB) | [`lessons/reef-dive/`](lessons/reef-dive/) |
| **Art Gallery** | Art | [`lessons/art-gallery/`](lessons/art-gallery/) |
| **Solar System** | Physics | [`lessons/solar-system/`](lessons/solar-system/) |
| **Hiroshima, 6 August 1945** | Humanities (VR) | [`lessons/hiroshima/`](lessons/hiroshima/) |

**The lessons page** (`index.html`, titled *Inspired Metaverse School*) groups the lessons into subject sections (Chemistry, Physics, Biology, Computer Science, Art, Humanities), with a row of subject buttons that show one section at a time. To add a lesson, copy a `<button class="card">` block inside the right `<section>`; to add a subject, copy a whole `<section>` and give it a new `data-subject` (its button and counts appear by themselves; its colour is one line in the page’s styles).

**Getting around:** every lesson has a menu bar along the bottom of its panel (**Help** or **Activity** (the info panel: Activity when it has answer buttons, marked while a question is open), **Settings**, **Leave Lesson**, and **Class** in a session; one card opens in front of you at a time, and × closes it). **Leave Lesson** is pressed twice, so nobody leaves by accident; in a headset, **Exit Headset View** is under Settings. `shared/LessonApp.js` (`initMenuBar`) builds the bar; the lesson's explanation card is a caption (`shared/ui/Caption.js`: title and first sentence, **More** for the rest), and an *All lessons* link on its start screen. The Help page (`help/`, linked from the lessons page: "Not sure what to do?") explains the basics. Panels that hold more than fits get a scrollbar: use its ▲ ▼ buttons, the thumbstick while pointing at the panel, or pinch / pull the trigger on the panel and drag (mouse wheel or drag on a computer).

**Moving the project** to another GitHub account, organisation or computer, the outside services it uses, and which licences to check before commercial use: see [HANDOVER.md](HANDOVER.md).

## The lessons page

`index.html` is the front page: a light design (with a dark mode, remembered per device), a 3D object turning slowly at the top, changing to the next every 12 seconds (`home/hero.js`: the Heart Lab’s real heart beating, a real skull (the Visible Human, from NIH 3D, credited in the footer), an atom with orbiting electrons, the Bounce Lab’s basketball, a beaker of colour-changing indicator with rising bubbles, the Art Gallery’s Starry Night in its gilt frame, the PC Builder’s graphics card with its fans turning, and the Solar System’s Saturn with its rings; the heart comes first and the rest are shuffled each visit; the dots under it jump to one; with reduced motion set, the objects stay still and do not change by themselves; a still picture of the heart shows while it loads), how it works in three steps, and a card for every lesson with a picture captured from the lesson itself. Hovering over a card (or, on a phone, scrolling it into view) plays a short loop from the lesson. The pictures are in `assets/lessons/`; `tools/lesson-images/` captures them again after adding or changing a lesson (see its README). Headings use the elegant serif fonts already on every device, so nothing is downloaded.

A **search box** under “The lessons” (press **/** to jump to it) filters the cards as you type, together with the subject buttons. It searches each card’s title, description and tags, plus a few extra words in the card’s `data-keywords` (e.g. “battery” for the Voltaic Lab): give a new card its own. Sections and cards **ease in** as they scroll into view (not with reduced motion). The site icon is `assets/icon.svg` (`icon-180.png` for phones' home screens), and link previews (Teams, email, WhatsApp…) show `assets/share.jpg` for the lessons page and `assets/share/<lesson>.jpg` for each lesson. `tools/lesson-images/share-picture.mjs` makes these pictures and writes the preview tags into every page: run it after adding a lesson, or after moving the site (previews need the full address).

**Lesson start screens** share the same look (`shared/ui/start.css` and `shared/ui/StartScreen.js`; each lesson’s `style.css` just imports the shared one): the lesson’s picture and hover loop from `assets/lessons/`, its subject, a light/dark switch (the same choice as the lessons page), and **Explore on screen**, which folds the box away (the – / + button brings it back). Where the device has no headset, Explore on screen becomes the main button. A new lesson needs its picture in `assets/lessons/` and, in its `index.html`, the `<figure class="shot">` and `<span class="eyebrow">` lines copied from any other lesson.

**Lesson cards** each show a short overview, what students do, how long the lesson takes and the ages it suits (with the UK key stage). Edit them in `index.html`.

**Teacher guides:** `guide/` has a page for every lesson (aims, how the lesson runs step by step, teaching tips, its picture, and links to open it or test it), plus a list of all of them. They are linked from the top of the lessons page, its footer, and from each lesson's "How would you like to open it?" box. The pages are made from one file: edit `tools/guides/lessons.mjs`, then run `node tools/guides/build.mjs` (no installs needed). Add a lesson there when you add one to the site.

**Writing style** for the site and lessons (pages, menus, cards, guides): British spelling; formal, educational wording (for example "around", not "round"); headings in Title Case with no full stop; calm, confident sentences that speak about "students" and "the class"; lists of three joined with "and"; no contractions, exclamation marks or emoji; short button labels such as *Open Lesson* or *Read the Guide*.

## The same feel in every lesson

Shared code gives every lesson the same hands-on feel, so a new lesson gets it for free:

- **Glow:** whatever a hand, ray or mouse is on softly glows (`shared/ui/HoverGlow.js`), and what you are holding glows a little. In a headset the controller gives a tiny tick when it reaches something new.
- **Easing into place:** when you let go and the lesson moves the object (snapping into its spot, or back to the desk), it eases there over a fraction of a second instead of jumping (`Interaction.settle`).
- **Menu buttons** look raised, show as pressed in for a moment when used, and tap.
- **Sounds** (`shared/util/sound.js`): one soft, warm family for every lesson: tap (buttons), pick and put (hands: played automatically unless the lesson makes its own sound), correct, wrong, done, and lab sounds. `sound.loop('bubbles' | 'fizz' | 'hum')` gives sounds that last, used for the Enzyme Lab's bubbling, the Kinetics Lab's fizzing and the PC Builder's fans. No audio files.
- **A finished task:** pass `done: true` with an explanation (`this.explain({ title, text, done: true })`), or call `this.celebrate()`: a chime, a buzz in both controllers, a green glow around the card and a few sparks. Used when every part is labelled or placed, a quiz is finished, or a computer starts.

## Using bare hands

Every lesson works with tracked hands as well as controllers (`shared/ui/Hands.js`, used by `shared/ui/Interaction.js`):

- **Pinch** to point, press and pick up, as before. A small **ring** sits between thumb and index finger: it closes as you pinch, turns white when it is on something it can act on and green while pinching. It swells briefly where a controller would buzz.
- **Touch** any menu button with a fingertip to press it. The button lights up as the finger comes close and presses once; the finger must come back out before it presses again.
- **Close your hand** around something to grab it, and open it to let go. Hands also reach a little further than controllers (6 cm instead of 3.5 cm), and whatever a hand holds is smoothed, so tracking wobble does not shake it.
- **Wrist menu:** turn a palm towards your face and two round buttons appear above it. Touch them with the other hand: **Menus** hides or shows every panel (like B on a controller) and **Move** makes the next pinch-and-hold on empty space move the whole lab (like the grip).
- **Drawn hands** appear in VR (the subject rooms). In mixed reality your real hands are visible, so only the ring is drawn.

The switch: `HANDS.enabled` in `shared/ui/Hands.js` (or `?nohands` in a lesson's address) turns all of this off and leaves plain pinching.

## Starting and leaving a lesson

`shared/fx/Loading.js` makes every lesson start and end smoothly:

- The start box eases in. Under its buttons, a thin bar says **Preparing the Lesson** while the lesson is built and its models and pictures load (it counts them when there are files to load, and glides when the models are built in code). It says **Ready** and fades away when everything is in place, and the 3D view behind it fades in at the same moment.
- Entering the headset view, the lesson fades in from dark. If anything is still loading, a small ring turns until it is ready (at most 20 seconds).
- Leaving for the lessons page, the lesson fades out first; opening a lesson from the lessons page fades that page out for a moment.
- Reef Dive and Hiroshima keep their own starts.

The switch: `LOADING.enabled` in `shared/fx/Loading.js` (or `?nofade` in a lesson's address).

## Using the real room (mixed reality)

`shared/fx/RealRoom.js` uses the headset's room scan (Space Setup):

- **The lab sits on a real table.** When the scan shows a table or desk in front of you at a working height (between 10 and 75 cm below your eyes: a desk when seated, a bench when standing), the lab is placed on its top when the lesson starts. A lab you have moved yourself stays where you put it.
- **The class board goes on a real wall.** When the board stands behind your bench, it moves flat against the real wall in that direction, between 1 and 4.5 m away. In a class session it keeps its height above the copy of the teacher's bench.
- **The toggle:** Settings › This headset › **Real room: on / off**, remembered on each headset. `REAL_ROOM.enabled = false` turns it off everywhere. Reef Dive and Hiroshima are left out.
- **Resting on the surface** (`shared/fx/Grounding.js`): when the lab stands on a real surface (Place on surface, or a desk found by the real room) it casts a soft shadow onto it. When the lab appears, it grows into place over half a second, and when it lands a ring of light spreads across the surface, with a soft sound. It floats without a shadow when it is in front of you or in your hand. Part of Real room; `GROUNDING.enabled = false` turns it off everywhere.
- **Hands in front** (Quest 3): Settings › **Hands in front: on / off**, off unless chosen. When on, the headset's depth sensing is used, so your real hands (and anything real) in front of the lab hide the parts behind them, as real objects would. It takes effect the next time you enter mixed reality. This uses three.js 0.161 (the lessons' version since 19 November 2026; Reef Dive and Hiroshima stay on 0.160).

## The house style (panels and sound)

Every panel is drawn by `shared/ui/CanvasPanel.js`, so they all share the website's look and follow its day and night switch: warm paper and navy by day, deep navy, cream and amber by night, square corners, a hard shadow and serif headings. The lesson panel names its subject, shows modes as underlined words and choices as a numbered list, and carries Class, Help or Activity, Settings and Leave Lesson along its bottom edge. A button on its own has slanted ends, as on the website; the one pointed at turns the accent colour. Panels fit around their content and fade in when they appear.

Sounds come from `shared/util/sound.js`, made in code (no audio files): one soft family for buttons, a faint tick when a button lights up in the headset, opening and closing cards, picking up and putting down, right and wrong answers, a finished task, the lab arriving and landing, and the teacher's Pause, Resume and Look Here. Each headset can switch sound off: Settings › **Sound: on / off**, remembered on the headset. The frame-rate counter now shows only in the headset (for the teacher), or anywhere with `?fps`.

## Subject rooms

Each lesson stands in a light, simple classroom for its subject (`shared/fx/Classroom.js`): a chemistry lab with a fume cupboard and a periodic table, a physics lab with a wooden floor and a solar system poster, a biology lab with plants and a fish tank, and a computer room with desks and monitors. Windows, a whiteboard with the subject's equations, posters, a clock and a door are painted onto the walls. The rooms show on a computer screen and in full virtual reality; in mixed reality the real classroom shows instead, so they hide. Reef Dive and Hiroshima have places of their own and keep them.

They are built to stay light on a headset: the walls, floor and ceiling are pictures drawn once when the lesson opens, all the furniture is one merged shape, and nothing is lit in real time (the shading is painted in), so a room costs about eight draw calls.

- **Switching them off:** set `enabled` to `false` in `ROOMS` at the top of `shared/fx/Classroom.js` and the dark grid comes back in every lesson. To try a lesson without its room, add `?noroom` to its address.
- Which room a lesson gets is the `SUBJECT` list in the same file.
- The Kinematics Lab opens the ceiling to the sky while its life-size tower is showing, and the Atom Scale Lab hides the room in its scale views, which reach far beyond the walls.

## Shared sessions (work alongside colleagues)

**Class mode, with nothing to line up** (since 26 November 2026; `shared/net/LabMirror.js`). Every headset places the lesson in front of its own wearer: no Space Setup, no room scan, no lining up.

- **Behind Each Bench** (Teacher menu → Board): **Nothing** (how every lesson starts), **Class Board** or **My Bench**. The board and the copy take turns in the same space, so they never cover each other, and only the teacher chooses. On your own (no class), the class board also starts hidden: Settings › Class board shows it. The first time a teacher opens each lesson with a class, the welcome card points to this choice.
- **My Bench: the teacher's bench, live.** Behind each student's own bench, about 2.2 m away and 1.7 times its size, sits a copy of the teacher's bench, tipped about 23° towards the student like the angled mirror over a demonstration bench, with **Your Teacher's Bench** above it. It follows the student's bench if they move it. Whatever the teacher picks up, pours, places, switches on or changes shows there, gliding smoothly about 0.2 s behind the teacher.
- **The teacher's hands.** Bright see-through blue with a darker edge: with bare hands, the teacher's real fingers (pinching, pointing); with controllers, a controller shape; on a computer (a laptop and projector), one hand where the mouse is. When the teacher points at something, the pointer ray shows on the copy too; whatever they hold or reach for glows, and a short fading trail shows where it just moved.
- **Only your own bench and the teacher's.** Classmates' benches are not drawn; their progress and answers still reach the teacher and the class board.
- **Show One Student's Work** (Teacher menu → Students → **Show** beside a name): that student's bench takes the teacher's place on every copy (switching to My Bench if it was not on), with their name above it, until the teacher presses **Stop Showing**, which puts back what was there before. The student is told "Your Work Is on the Board". The teacher sees it behind their own bench too.
- **One big Enter button.** A headset with mixed reality enters it; one without enters virtual reality; a computer or tablet explores on screen. All three see the same copy and board.
- Students are free to try things alongside the teacher. Someone who drops out rejoins by themselves and keeps their work.
- **Bounce Lab** copies the teacher's whole drop station (mats, ruler, balls, slow-motion replay and the shelf) at real size, on the real floor, about 2.5 m beyond each student's own mats, so heights read true (it needs a clear space in mixed reality). Watch My Bench puts the student's own mats away and brings the teacher's into their place. (`copyPlacement` in its `main.js`: a lesson can set the copy's own size, distance, height and tip, and keep a part on the floor.) **Reef Dive** has no bench either: the reef is centred on each student, and the teacher's activity and water level reach everyone. **Hiroshima** shares the teacher's moment with **Show Everyone**.

How it works: every device runs the same lesson, so every device already has the same lab. Each student's headset makes its copy from its own lab, and the teacher's headset sends how each part of its lab is placed, shown and coloured, about 12 times a second and only what has changed; the student's headset glides each part to its new place. Pictures the lesson draws or loads (a meter's reading, a painting) are sent when they change. Shapes that bend and effects that run on their own carry a **recipe** instead (`shapeRecipe`, `mirrorLine`, `glider` in `LabMirror.js`): a few numbers the student's headset draws them from, with the lesson's own code, every frame, so they move smoothly: the Waves rope and sea (the wave's settings, kept in step), the ripple tank (its shader settings), strings in Pendulum, Kinematics and Circular Motion, Identifying Organs' card lines, Radiation's probe cable, Voltaic's cables and Enzyme's delivery tube (their ends). Bubbles, sparks and rays (Enzyme, Kinetics, Lithium, Radiation) are made by the copy from the teacher's reaction (where, how fast, which sources), not sent one by one. Parts a lesson moves from one place to another or makes as it goes (organs going into the body, a computer's parts, atoms, metal strips, the soft shadows under things) carry a name and a type (`userData.mirror`, or the lesson's `mirrorParts()`), and the lesson's `mirrorMake(type)` builds one for a copy that does not have it. A device that joins, rejoins or has the copy switched on asks for everything once. Switches: `CLASS_COPY` at the top of `shared/net/LabMirror.js` (`enabled`, size, distance, height, tilt, smoothness); a lesson sets `classCopy = false` to have none. Each lesson was checked on a teacher page and a student page (every visible part of the copy compared with the lab it copies, both ways); parts that swing or spin can differ by a few centimetres at any moment, because the copy runs about 0.2 s behind.

**Same room is switched off** (`sameRoom: false` in `shared/net/config.js`). Lining every headset up with the real room needed Space Setup on each one and was not reliable enough for a class. The code (`RoomAlign.js`, `RoomLineUp.js`, the floor marks, `&room=same`) is kept and works again with `sameRoom: true`; the notes on it further down describe that switched-off mode.

Every lesson can be opened **solo** or in a **shared session**:

1. On the lessons page, enter your name, pick a lesson and choose **Start a Class Session** (or press it on the lesson's own start screen). You get a 6-character code (from the browser's secure random numbers, so it cannot be guessed), shown large on the start screen with who has joined, e.g. `K7QM2D`, and under **Class** in the menu bar in the headset.
2. Students type the code into **Joining a Class?** at the very top of the lessons page (with their name) and press **Join the Class**: the page asks the teacher's open lesson which lesson it is, then opens it for them, with one big **Enter** button. They can also open a lesson and choose **Join a Class**, or open the teacher's link from **Copy the Link for Students**.

   How the code finds the lesson (`shared/net/lobby.js`): the teacher's lesson (the one that started the session) also waits in a small lobby named after the code, on the same network-only connection as the lessons. A student's page joins that lobby, receives the lesson's name, and leaves. So the teacher's lesson must be open for students to join this way; if nobody answers within 20 seconds the page says so.

**Who is in the class:** **Class** in the menu bar opens a card with the code, the status and everyone in the session, with who is the admin (and, for the teacher, each student's progress).

Each person has **their own models**, and sees the teacher's bench (or the student the teacher is showing) behind their own. There are **no avatars** in the mixed-reality lessons (you see the real people). Hiroshima, a place of its own, draws its classmates as coloured figures (`lessons/hiroshima/src/avatars.js`); a lesson sends its position with `worldPose()`.

**Same room (switched off, kept in the code):** with `sameRoom: true`, a lesson address with `&room=same` (Acid Lab, Lithium Reactions, Kinetics Lab, Voltaic Lab, Waves Lab, Bounce Lab, Radiation Lab, Circular Motion, Kinematics Lab, Pendulum Lab, Heart Lab, Enzyme Lab, Microscope Lab, Osmosis Lab, Identifying Organs and Reef Dive tick it for you). Everyone then sees the same things in the same real places, with **nothing to press**:

- **Before class, once per headset:** scan the classroom with Quest **Settings › Physical space › Space Setup** (about 2 minutes; mark the walls, door, windows and tables). If the browser asks to use spatial data, allow it.
- In the lesson, each headset finds the room by itself from its scan (`shared/net/RoomAlign.js`): the room's walls give the directions, and the middle of the room, on the floor, is the shared origin. Which way round is settled by the door, windows, tables and other fittings, which every headset matches against the admin's headset. It checks again every second, so a headset that recentres or loses tracking puts itself right. In a simulation with realistic scan noise, headsets agreed to within about 5 cm and never got the room the wrong way round.
- The Class card shows each headset's room status: **in place ✓**, **needs Space Setup**, or **unsure which way round** (a very symmetric room with nothing in it to tell the ends apart: add the door and some furniture in Space Setup).

**Admin:** whoever starts the session (usually the teacher) is the admin and gets an **Admin** menu to the left of the controls:

- **Activity for everyone** (lesson-specific; in Reef Dive: Identify / Reef lab). Students see which activity is on, and can't switch it.
- **Cell Explorer:** **Cell for everyone** (Animal / Plant / Bacterium) and **Activity for everyone** (Explore / Label it / Follow a process / Compare sizes). Students see the admin's choice instead of those buttons; knock-outs, cut-away, names and process steps stay their own.
- **PC Builder:** **Case for everyone** (**Free choice**, the default, or one case that every student must use), **Turn all off** (switches off every computer) and **Empty all cases** (press twice; every student starts again with an empty case).
- **Acid Lab:** **Activity for everyone**, **Level for everyone**, and each student’s progress (results recorded out of 18). Everyone gets the admin’s set of solutions; **New solutions** (in the admin’s own controls) deals a new set to the whole class.
- **Lithium Reactions:** **Activity for everyone** (Predict / Experiment / Class results), **Level for everyone**, **Reveal the answers** (class results), and how many metals each student has tested and identified. Everyone gets the admin’s set of mystery metals; **New mystery metals** (in the admin’s own controls) shuffles them for the whole class.
- **Voltaic Lab:** **Activity for everyone** (Predict / Experiment / Real batteries), **Level for everyone**, and how many readings each student has recorded. The teacher's own controls choose the prediction and reveal the answer.
- **Kinetics Lab:** **Activity for everyone** (Predict / Experiment / Summary), **Factor for everyone** (temperature, surface area, concentration, catalyst), **Level for everyone**, and how many runs each student has done. The board shows the prediction, then the class chart for the factor the teacher is on.
- **Waves Lab:** **Activity for everyone** (Predict / Rope wave / Ripple tank / Mystery wave), **Level for everyone**,, and who has answered the question on the board (or each student’s investigation steps, out of 6). The board shows the teacher’s wave and question; the teacher’s own controls choose the prediction, deal a new mystery wave and reveal the answer.
- **Bounce Lab:** **Activity for everyone** (Predict / Drop + measure / Compare), **Level for everyone**, **Ball on the class chart**,, and who has answered the prediction (or how many drops each student has recorded). The teacher’s own controls choose the prediction and reveal the answer.
- **Pendulum Lab:** **Activity for everyone** (Predict / Measure / Energy / Real world), **Level for everyone**, and how many results each student has recorded. The teacher's own controls choose the prediction and reveal the answer.
- **Kinematics Lab:** **Activity for everyone** (Predict / Experiment / Share findings), **Level for everyone**, **Station for everyone** (drop tower, pendulum, spring, ramp; the class board shows the class datasheet for it), and how many datasheet rows each student has. The teacher's own controls choose the prediction and reveal the answer.
- **Circular Motion:** **Activity for everyone** (Predict / Experiment / Real world), **Level for everyone**, and how many results each student has recorded. The teacher's own controls choose the prediction and reveal the answer.
- **Radiation Lab:** **Activity for everyone** (The counter / Test sources / Half-life at Advanced / Class results), **Level for everyone**, **Reveal the answers** (class results), and how many sources each student has decided about. The board shows the teacher’s Geiger counter, half-life graph or the class’s verdicts.
- **Enzyme Lab:** **Activity for everyone** (Experiment / Class graph), **Level for everyone** (which also chooses the quiz file), and how many temperatures each student has done. The board shows the class graph.
- **Microscope Lab:** **Activity for everyone** (Microscope parts / Prepare + view), **Level for everyone**, and how many labels each student has placed. The board shows the part the teacher taps or the teacher’s view down the microscope.
- **Osmosis Lab:** **Activity for everyone** (Predict / Experiment / Class graph), **Level for everyone**, and how many pieces each student has finished. The board shows the prediction question, then everyone’s % mass change plotted against concentration; the teacher’s own controls choose the prediction and reveal the answer.
- **Identifying Organs:** **Activity for everyone** (Sticky notes / Build the body / Functions / Body systems), **Level for everyone**, **Show the answers in every skeleton** (a glowing ghost of each missing organ in its place, like the original "Load Answers"), **System for everyone** (in Body systems), and how many organs each student has in place. The teacher's own controls mark the sticky notes.
- **Heart Lab:** **Activity for everyone**, **Level for everyone** (Core / Advanced). The class heart mirrors the teacher’s own heart; a part the teacher taps lights up for everyone. While students label, the menu shows each student’s score.
- **Reef Dive:** the reef is centred on each student; the teacher's activity and water level reach everyone.
- **Students:** **Menus: locked** hides students' settings (moving the panels, placing, seated mode, water level, leaving the lesson; only Voice stays). Each student is listed with **Show** (their bench on every board, see above) and a **Remove** button (press twice) that takes them out of the session.

Only the person who started the session is ever admin. If their headset drops out (for example it goes to sleep), nobody else gets admin powers: everything carries on as they left it, students see “Your teacher isn’t connected right now”, and the admin gets everything back when they return (same page or link, which keeps `host=1`). The shared world (e.g. the reef) keeps running on another device meanwhile.

**Class tools (Teacher menu → Class):** `shared/ui/ClassTools.js`.

- **Pause the Class** dims every student's view, shows "The Class Is Paused · Please look towards your teacher" and pauses their controls until the teacher presses **Resume the Class**. The teacher's own view is not paused.
- **Watch My Bench** (lessons with a copy of the teacher's bench): every student's own bench and menus step aside and the teacher's bench glides into their place, at real size, until the teacher presses it again (everything comes back as it was). Students' controls pause meanwhile, and an arrow brings anyone who looks away back to it. While a student's work is being shown it reads **Watch This Bench**: everyone watches that student's bench, and that student keeps their own. Reef Dive and Hiroshima have no bench to watch, so no attention button. (The older Look Here, an arrow and a ring for 8 seconds, is kept in `ClassTools.js` but no longer offered.)
- **Timer:** 1, 2, 5 or 10 minutes. The countdown floats near the top of everyone's view and chimes when time is up. **Stop the Timer** ends it everywhere.
- They travel with the teacher's other settings, so anyone who joins late or reconnects gets them straight away. `CLASS_TOOLS.enabled = false` removes the tab.

**Hiding the menus:** press **B** on the right controller to hide or show all the panels (anyone, any lesson).

**How it connects:** peer-to-peer (WebRTC) using [Trystero](https://github.com/dmotz/trystero), bundled in `shared/vendor/`. No server of our own is needed, so it works on GitHub Pages. Settings are in `shared/net/config.js`.

1. **Same network only.** Each device asks a STUN server for its network's public address. Devices behind the same school router share it, so it becomes part of the session's name (as a one-way hash; the address isn't sent anywhere). Only devices on the same network can find each other, even with the right code. No Wi-Fi name (SSID) is needed. A school with several public addresses side by side still works: only the first three numbers must match (`networkPrefix`).
2. **Introductions** go through three fixed public Nostr relays (`relayUrls`). Only short, encrypted connection notes pass through them.
3. **Lesson data** then flows directly between the devices, inside the school network.

**Lining up (switched off with same room; kept in the code)** (`shared/net/RoomLineUp.js`; `ROOM_LINEUP.enabled = false` goes back to the silent automatic line-up):

- Entering the headset in a same-room session, a card says **Lining Up With the Room…**, then **Lined Up With the Room**, and the room's outline is drawn on the floor for a few seconds so everyone can see that it matches the real walls.
- A headset that cannot line up says why: **This Headset Has Not Scanned the Room** (with where to do Space Setup), or **Not Sure Which Way Round**.
- **Floor marks** (Teacher menu → Students → Room Line-Up → Floor Marks): put two pieces of tape on the floor about two metres apart, A and B. Every headset is asked to point at A and pinch (or pull the trigger), then at B. The room frame is then A on the floor, facing B: the same for everyone, with no room scan needed. **Re-find room (all)** asks everyone to point at the marks again; **Automatic** goes back to the room scans.

**Reconnecting by itself** (`autoReconnect` in `shared/net/config.js`; `false` turns it off). Every device sends a small "still here" every 2 seconds, from a timer that keeps running when the page is not drawing. Someone not heard from for 7 seconds is marked **not responding** in the In the Class list. A device that has lost touch rejoins the same session on its own, with the same id, so its desk and work come straight back for everyone:

- **It slept or the page was in the background** (no timer ticks for 5 seconds, or the page was hidden for 4): it checks whether anyone still answers and, if nobody does within 4.5 seconds, rejoins.
- **The Wi-Fi came back** (the browser reports it is online again): it rejoins at once.
- **Everyone went quiet at once** for 8 seconds: probably this device, so it rejoins (then waits longer each time, from 20 seconds up to 2 minutes, in case the others really are away).
- **The start failed** (for example the network check timed out): it tries again by itself after 5, 10, 20 and then every 30 seconds, and the Class card says so.
- The teacher's lesson also reopens its lobby, so students can keep joining with the code. Desks of people who do not come back within 20 seconds of a rejoin are removed.

Measured in tests: a student whose connection dies is back in about 8 seconds, a teacher in about 16. Joining takes about 2 seconds once the lesson has loaded; a teacher's change reaches students in under a second; someone leaving is noticed in under a second.

If something is wrong, the Class card says so in plain words: the network can't be checked (STUN blocked), devices found each other but can't connect (Wi-Fi "client isolation"), nobody found yet (wrong code or a different Wi-Fi), or the teacher isn't connected.

**For the school's IT / web filter (e.g. Lightspeed):** allow the site (`*.github.io`, or wherever it is hosted), `cdn.jsdelivr.net`, the relays `nos.lol`, `relay.primal.net` and `nostr.mom` (secure WebSockets, port 443), and outgoing UDP to the STUN servers (`stun.l.google.com` and `stun1.l.google.com` port 19302, `stun.cloudflare.com` port 3478). Devices on the headsets' Wi-Fi must be able to reach each other (client isolation off). If direct connections are impossible, add a TURN server in `config.js`.

- To test on one computer, open the same session in two tabs with `&net=local` added to the URL.

## Atom Scale Lab

> Build and explore atomic models, while also learning about the actual scale of models, relative to each other. All you need to do is look out the window…
> *Requested by King's InterHigh*

The lab appears in front of the student in their real room (passthrough mixed reality). Two floating panels hold the controls and the information, and the model sits between them.

### Lesson objectives → features

| Objective | What students do |
| --- | --- |
| Build and explore 3D atomic models, identifying protons, neutrons and electrons | **Atom** tab: add or remove protons (red), neutrons (grey) and electrons (blue), or pick any of the first 36 elements from a mini periodic table. The info panel shows the element, mass number, isotope name, charge/ion symbol, shell configuration and whether the isotope is stable. You can switch between Bohr shells and an electron-cloud view. |
| Understand the relative scale of atomic structures and their components | Every atom shows its real size and how much the model is magnified. It also says how far away the electrons *really* would be if the nucleus were the size shown. |
| Compare the sizes of different atoms and molecules | **Scale → Compare atom sizes**: sets of atoms (across period 2, down group 1, everyday atoms, noble gases) drawn to one true scale, with a 100 pm scale bar. **Molecules** tab: 10 molecules plus a salt lattice. In ball-and-stick mode the balls and bonds stay the same size across all models so they compare fairly. Space-filling mode uses real van der Waals sizes. |
| Relate atomic models to real-world objects | **Scale → Nucleus in the room**: the nucleus is shown at the size of a pea, marble, golf ball, tennis ball or football, sitting in your room. The edge of the atom is drawn at its true relative distance, often hundreds of metres away, as a bubble, a ring and a beacon. *Look out the window* to find it. Distances are also compared to football pitches, the Eiffel Tower, London → Paris and so on. |

**Build it with your hands:**
- **Atom tab:** reach into the atom and pinch a proton, neutron or electron to pull it out. A tray below the model holds new particles to drop into the nucleus or shells.
- **Molecules tab:** every molecule (except the salt lattice) can be edited:
  - Pull an atom away and the bond stretches, then breaks.
  - Let go of an atom near another to bond them. A green preview means a bond will form; red means one of the atoms has no free bonding site left.
  - Tap a bond to cycle single → double → triple.
  - Grip (or Shift-drag on screen) to move a whole molecule.
  - Drop atoms in the bin to remove them, and take new ones (H, C, N, O, Cl) from the tray.
- Bond lengths and VSEPR angles are simulated, so molecules settle into their real shapes: bent water, pyramidal ammonia, tetrahedral methane, linear CO₂.
- The builder recognises over 20 molecules, including water, ethanol, hydrogen peroxide and hydrogen cyanide.
- **Chemist explains card:** floats above the model and says what each part does every time you pick something up, pull it apart or join it. For example: what a proton is and that removing one turned carbon into boron, or that breaking an O–H bond takes 463 kJ/mol. Dashed yellow rings mark atoms that still need bonds.

**Reactions tab:** students perform real reactions with their hands by breaking the reactants apart and rebuilding them into products. The reactions are 2H₂ + O₂ → 2H₂O, CH₄ + 2O₂ → CO₂ + 2H₂O, H₂ + Cl₂ → 2HCl, N₂ + 3H₂ → 2NH₃ and C₂H₄ + H₂ → C₂H₆.
- A live energy meter shows energy in (breaking bonds) and energy out (making bonds), using average bond enthalpies. The results land close to measured values: methane gives 802 kJ/mol.
- Atoms can't be thrown in the bin or taken from the tray, so conservation of mass is something students feel. The panel tracks atoms at the start and now.
- Finishing the products sets off a flash of light, a glow and a shockwave ring. Sound and haptics scale with the energy released, and the products shake with heat.

**Feel the forces:**
- Stronger bonds must be pulled further before they snap, and the controller buzzes harder as you stretch them: N≡N fights back far more than H–H.
- Blue dots show each shared electron pair, sitting closer to the more electronegative atom, with δ+/δ− explained.
- In the atom, a proton is pushed back as it nears the (positive) nucleus until the strong force grabs it. An electron is pulled in. A neutron feels nothing.

**Your real room** (WebXR plane detection; needs Space Setup on Quest):
- *Scale → What's my room made of?* tags your real table, walls, floor, window and door. Tap a tag to see its material, its atoms and roughly how many atoms it holds.
- *Nucleus in the room* points its "edge of the atom" beacon out through your real window.
- *Put lab on my table* moves the lab onto your table.
- On a normal screen an example room is shown instead.

**Ask the Chemist:** every tab has context-aware questions ("Why is it charged?", "Will it react?", "Why this shape?", "How do we know?" and more). Answers are built from what the student is looking at, they work offline, and they can be read aloud. An optional AI endpoint can be added (see below).

### Controls

| Device | Press a button | Pick up an atom / particle | Move a whole molecule | Move the lab |
| --- | --- | --- | --- | --- |
| Quest controllers | Point + trigger | Reach in (or point) + trigger | Grip on a molecule | Grip on empty space |
| Hand tracking | Point + pinch | Reach in (or point) + pinch | — | "Bring lab to me" button |
| Phone AR | Tap | Touch and drag | — | "Place on a surface", then tap |
| Desktop / tablet | Click | Drag | Shift-drag | Drag empty space to orbit |

## Acid Lab

A lab bench for every student, built entirely in code (no model files). The bench has a pH scale, six beakers of mystery solutions (A to F), dispensers of **red litmus**, **blue litmus** and **universal indicator** paper, a **digital pH meter**, distilled water for rinsing and, at the advanced level, a pH 7.00 buffer. Placed on a real table (*Place on surface*), the bench top sits on the table. Behind it, a **class board** about 2.6 m wide shows the pH scale and the teacher's current test in large print. In a same-room session (pre-selected for this lesson) the board is fixed in the classroom for every headset.

Everyone in a session gets the **same six solutions** as the teacher (chosen from 17 everyday and laboratory substances, always two clear acids, one weak acid, one about neutral and two alkalis), so the class can compare results. They all look like water: the only way to tell them apart is to test them.

### Lesson objectives → activities

| Objective | Activity |
| --- | --- |
| (starter) pH as a measure of acidity; everyday substances | **pH scale:** drag twelve bottles (lemon juice, cola, milk, blood, sea water, soap, bleach…) to where they belong on the scale. Close enough and each clicks into its true place and shows its pH; otherwise it comes back with a hint. |
| Measure the pH of unknown substances using litmus paper and digital tools | **Test papers:** take a strip, dip it, and it lands on the white tile in front of that beaker. Litmus behaves like the real thing: blue turns red only in acids, red turns blue only in alkalis, and neither changes for weak or neutral solutions. Universal indicator paper is matched by eye against the colour chart. **pH meter:** dip the probe, wait for the reading to settle (STABLE), record it. |
| Compare the accuracy and ease of traditional and modern techniques | **Compare:** *Check my results* shows the real pH and substance for each letter, ticks and crosses for every result, the average error of indicator paper and of the meter, which solutions litmus wrongly showed as neutral, and the pros and cons of the three methods. |
| Practical lab skills: accurate observation and data recording | Students record every result themselves in a table (6 solutions × 3 methods). Sloppy technique gives wrong numbers, as in a real lab: recording before the reading settles, **not rinsing the probe** (the reading is pulled towards the last sample), or at the advanced level **not calibrating** the meter first. **Safety:** nothing can be picked up until the goggles are on, and corrosive solutions are flagged when the answers are revealed. |

**Inside a solution** (`src/model/Ions.js`, under every activity: **See the Ions**): a magnified bubble of solution with its ions as dots, red for hydrogen (H⁺) and blue for hydroxide (OH⁻), on its own pH dial with everyday solutions to pick (the mystery beakers are never shown, which would give their answers away). At pH 7 there is one of each; every step down is ten times more hydrogen ions (pH 5: 100, pH 3: 10,000), every step up ten times more hydroxide; beyond that the bubble is packed and the card says how many. **Add a Drop of Alkali** pours hydroxide in to pair with hydrogen ions as water (neutralisation), and **Add a Drop of Acid** the other way. The teacher can show everyone their own dial (Teacher menu › Inside a solution).

**Levels:** Core, and Advanced, which adds hydrogen-ion concentrations, the logarithmic scale (each step is ×10), a stricter sorting tolerance and meter calibration.

**Teacher (admin):** chooses the activity, the level and (with *New solutions*) the set of unknowns for everyone, places the class board, and sees how many of the 18 results each student has recorded. The class board mirrors the teacher's own bench: the substances the teacher has placed on the scale and the test the teacher is doing.

**Ask the chemist:** 8 pre-written answers (what pH measures, why each step is ×10, why litmus gives no number, rinsing, calibrating, neutralisation, who measures pH in real life, alkali safety). An AI chemist can be connected later with `chemistEndpoint` in `lessons/acid-lab/config.js`.

## Lithium Reactions

Rebuilt from the original EngageVR lesson, with the same bench and steps: metal cubes, a Bunsen burner and a tank of water ("pick up a metal cube, place it in the water / over the fire, observe the reaction"), with the flame-colour and reaction-with-water reference charts. Everything is built in code.

**The metals:** lithium (labelled A) and four mystery metals B–E, which are sodium, potassium, rubidium and caesium shuffled (the same shuffle for the whole class, from the teacher's set). In the water each one floats or sinks by its real density (Li, Na and K float; Rb and Cs sink), fizzes, darts about, melts into a ball (all but lithium), may set its hydrogen alight (orange for sodium, lilac for potassium), and disappears faster and more violently down the group, from about 13 s for lithium to under half a second for caesium. Potassium, rubidium and caesium end with an explosion. In the Bunsen flame each gives its own colour (crimson, orange-yellow, lilac, red-violet, blue).

**Safety screen:** a clear screen slides across in front of the tank. Test a violent metal without it and the explosion is twice as big, with a safety warning, and it is counted on the student's results panel.

| Lesson plan | In the Lithium Reactions Lab |
| --- | --- |
| (starter) What happens when lithium is placed in water? How might it compare with other metals? | **Predict:** 4 questions on the class board (lithium in water, the trend down the group, which metal sinks, why flames are coloured). |
| Test four mystery metals in water and in a Bunsen flame; match observations to a reference chart | **Experiment:** the original steps by hand (or with buttons), an observation table that fills in itself (floats or sinks, time to react, flame colour), the reference chart, and a choice of identity for each mystery metal. |
| (plenary) Most and least reactive? What evidence? How do the results support the trend? | **Class results:** the class's identifications for each metal; once the teacher reveals the answers, the true identities and a bar chart of the class's reaction times in group order (Li → Cs); discussion prompts. |

**Advanced:** each metal's electron arrangement on the reference chart and the equation for each reaction with water (2M + 2H₂O → 2MOH + H₂).

**Ask the chemist:** 8 pre-written answers (why reactivity increases, floating and sinking, flame colours, the gas, storage under oil, safety screens, why "Group 1", uses). An AI chemist can be connected later with `chemistEndpoint` in `lessons/lithium-lab/config.js`.

## Voltaic Lab

From the original EngageVR lesson plan: test different combinations of chemicals in a voltaic cell and measure the power they generate. Everything is built in code.

**Core: simple cells.** Four beakers. Drag two metal strips from the tray into a beaker (magnesium, zinc, iron, lead, copper or silver) and drag a bottle over it to pour an electrolyte: salt water, vinegar, lemon juice, dilute sulfuric acid, sugar water or pure water. Tap a cell to put the multimeter's leads on it (black to the left strip, red to the right). The voltage grows with the gap between the metals in the reactivity series (about 0.9 V for zinc and copper in lemon juice, 1.6 V for magnesium and copper in salt water); two strips of the same metal give nothing; sugar water and pure water barely work (no ions); leads the wrong way round give a minus sign. **Link the cells in series** to add their voltages (a cell the wrong way round subtracts).

**Advanced: two-beaker cells.** Drop a metal strip into each beaker and it fills with a solution of that metal's own ions (copper sulfate is blue); nothing flows until a **salt bridge** is laid across. Readings are close to E°cell = E°(right) − E°(left) from the table of standard electrode potentials, and the meter switches to **milliamps** (a few mA, limited by the salt bridge). Two cells can be linked in series.

**Zoom into the particles:** a magnified, animated view of the cell being measured: atoms of the more reactive metal losing electrons and leaving as ions (oxidation), electrons flowing through the wire, hydrogen ions (simple cells) or the other metal's ions (two-beaker cells) gaining them (reduction), and ions moving through the salt bridge, with the half-equations. Nothing moves without ions or without a bridge.

**Run it down:** a 24-hour time-lapse as if the cell were powering a small clock: the negative strip wears away, the positive one gains a coating, copper sulfate fades, and a graph of voltage against time falls. A lemon cell barely changes: its current is too small to use much up.

| Lesson plan | In the Voltaic Lab |
| --- | --- |
| (starter) What do you know about batteries, electrochemical reactions and electricity? How do batteries generate power? | **Predict:** 4 questions on the class board (how a battery works, the best metal pair, two strips of the same metal, sugar water against salt water). |
| Test combinations of chemicals in a voltaic cell; monitor the power; observe, measure and record | **Experiment:** the metals and electrolytes (or half-cells and salt bridges), cells in series, the multimeter, the particle view, running down, and a results table. |
| (plenary) Share results; explain the reactions and what affected the power; how voltaic cells work and their uses | **Class board:** every reading the class has recorded, biggest first. **Real batteries:** an alkaline AA, a lithium-ion cell and a car battery, cut open, with what is negative, positive and the electrolyte in each, compared on the board; discussion prompts. |

**Ask the chemist:** 8 pre-written answers (how a voltaic cell works, which strip is negative, the electrolyte, the salt bridge, oxidation and reduction, why batteries go flat, cells in series, Volta). An AI chemist can be connected later with `chemistEndpoint` in `lessons/voltaic-lab/config.js`.

## Kinetics Lab

Rebuilt from the original EngageVR lesson (flasks of acid at 20–40 °C, magnesium strips dropped in and timed until they disappear), extended to the four factors of the lesson plan, with two ways of measuring the rate. Everything is built in code.

- **Timing method** (temperature, surface area): drop a solid into a flask of acid; each flask has its own timer, which stops when the solid has gone. Magnesium in acid at 20, 25, 30, 35 and 40 °C (about 40 s down to 10 s: the rate roughly doubles every 10 °C); the same mass of marble as one lump, small chips or powder (about 30, 13 and 4 s).
- **Gas syringe method** (concentration, catalyst): tap an acid bottle (0.5–2.5 M) and drag marble chips into the flask, or drag a catalyst (copper(II) oxide or manganese(IV) oxide) into hydrogen peroxide, or start with no catalyst. The gas pushes the plunger out for 30 s, and a graph of volume against time is drawn as it goes.

| Lesson plan | In the Kinetics Lab |
| --- | --- |
| (starter) What might speed up or slow down a reaction? | **Predict:** 4 questions on the class board, one per factor. |
| Concentration, temperature, surface area, catalysts | **Experiment:** the four factors, each with its own set-up; results tables (and gas curves) on the info panel; the class chart for the teacher's factor on the board. |
| (plenary) Summary table of each factor; real-world uses | **Summary:** for each factor, whether the rate goes up or down and the collision-theory reason, checked; discussion prompts on industry, food and medicine. |

**Inside the reaction** (`src/model/Collisions.js`, under every activity: **See the Collisions**): collision theory, magnified. Particles of acid (or hydrogen peroxide, for the catalyst) hit the solid; only hits with enough energy react (they flash yellow and a gas bubble rises), and the card counts hits and successful hits each second. It follows the factor being investigated: hotter makes the particles faster and more hits succeed (roughly double every 10 °C); powder exposes more surface than chips or a lump; more concentrated acid means more particles; a catalyst lets far more of the same hits react (manganese oxide more than copper oxide). The teacher can show everyone their bubble (Teacher menu › Collisions).

**Advanced:** the equation for each reaction, rates (1 ÷ time, or cm³ per second), and reading the steepness of the gas curves.

**Ask the chemist:** 8 pre-written answers (rate, collision theory, activation energy, catalysts, ways of measuring, fair tests, industry, medicine and food).

## Waves Lab

Every student has a **rope** and a **ripple tank**, built entirely in code. Behind them a **class board** (2.6 m wide) shows the teacher’s wave with its settings, and the class’s answers. Two levels: **Core** (no numbers: “more / less”, what you see) and **Advanced** (hertz, centimetres, cm/s, the period, and *speed = frequency × wavelength* worked out live).

**Speed is set by the material, as in real physics:** students change how tight the rope is, or how deep the water is, and the speed follows. Changing the frequency changes the wavelength and never the speed. The rope is in slow motion (20–45 cm/s) so the wave can be followed by eye; the relationships are the real ones, and the wave really travels: a change made at the shaken end can be watched moving along the rope.

### Lesson objectives → activities

| Lesson plan | In the Waves Lab |
| --- | --- |
| (starter) A static wave; “what will happen if…?”; predictions | **Predict:** the wave on the board is frozen and a question asks what changing frequency, amplitude or speed (tension) will do. Every student picks an answer on their own panel; the teacher presses **Test it** and the wave unfreezes as BEFORE and AFTER, with the class’s answers counted on the board and each student told whether they were right. |
| Manipulate frequency, amplitude and speed (0–100 %) and observe | **Rope wave:** three controls in 10 % steps. A red bead shows that the rope only moves up and down. **See it as:** *Sound* (the headset plays the wave: pitch follows frequency, loudness follows amplitude), *Light* (frequency is the colour from red to violet, amplitude the brightness), *Ocean* (the same wave as the sea with a boat bobbing on it). |
| Guided investigations of each variable | A short explanation after every change says what changed and what stayed the same. A checklist on the info panel (6 steps) tracks the investigation. |
| Record observations with diagrams | **Freeze + measure:** drag two yellow markers onto neighbouring crests (they click onto them) to measure the wavelength, and a green line to the top of a crest for the amplitude. **Keep snapshot:** up to three still copies of earlier waves stand behind the rope, with arrows showing which settings differ. |
| Real-world waves (water) | **Ripple tank**, seen from above: frequency, amplitude and water depth, plus **Barrier** (reflection), **Gap** (diffraction, narrow or wide), **Two sources** (interference) and **Shallow patch** (refraction). It can be frozen and measured too. |
| (plenary) Diagrams: which variable was changed? | **Mystery wave:** BEFORE and AFTER on the board; students answer on their panel (Core: which variable; Advanced: which variable and which way, e.g. *Tension went down*), the teacher reveals the answer and the class’s results. |

**Ask the physicist:** 8 pre-written answers (what a wave is, the three properties, the wave equation, why speed is set by the material, transverse and longitudinal waves, sound, light, how realistic the rope is). An AI physicist can be connected later with `physicistEndpoint` in `lessons/waves-lab/config.js`.

## Bounce Lab

A row of seven surface mats lies on the **real classroom floor** in front of each student: concrete, a wooden floor, carpet, grass, sand, a trampoline and a patch of **the Moon** (a sixth of the gravity and no air). Six real-size balls sit on a shelf in the middle of the lab: rubber, tennis, basketball, golf, ping-pong and plasticine. A 2 m ruler stands at the back of whichever mat was last used. Behind it all, a **class board** shows the predictions and then the **class results chart**. Everything is built in code (no model files).

**Dropping:** pick a ball up, hold it over a mat at any height and let go (on a computer, drag it with the mouse), or choose a ball, a surface and a height (10–200 cm) and press **Drop**. Each drop is worked out with real physics: gravity, air resistance (it matters for the ping-pong ball, and there is none on the Moon), and a coefficient of restitution for every ball and surface that falls slightly for harder hits on soft balls. Values match published figures where they exist (a tennis ball bounces back to about 53% of a 2.54 m drop onto concrete, a basketball to about 1.2 m from 1.8 m). Sand keeps a dent, plasticine stays squashed, the trampoline sags, each surface has its own bounce sound, and the Moon is silent.

**Measuring:** after each drop a **slow-motion replay** (a ghost ball) stops at the top of the first bounce, with a yellow line from the bottom of the ball to the ruler. Students read the height and type it on a keypad. A reading more than 3 cm out (2 cm at Advanced) gets one *look again*; a second miss records the true value and says so.

**Realistic scatter and anomalies:** no two drops are identical (about ±2.5% in the bounce), about one drop in twelve goes wrong (the ball spins off sideways), and a ball let go over the edge of a mat lands on the edge and bounces much lower. Students tap a drop’s number to leave it out of their means; the lab then tells them whether something really went wrong in that drop.

| Lesson plan | In the Bounce Lab |
| --- | --- |
| (starter) Momentum; why does a ball bounce differently on concrete and grass? | **Predict:** four questions on the class board (surfaces, drop height, plasticine on a trampoline, the Moon). Students answer on their own panel; the teacher reveals the answer and the class’s choices. |
| Drop balls from different heights onto different surfaces; measure and record the rebound | **Drop + measure:** six balls, seven surfaces, drops up to 2 m by hand, read from the slow-motion replay and recorded in the student’s table with the bounce as a percentage. |
| Calculate momentum loss; energy transfer | **Core:** bounce % only. **Advanced:** for each drop, speed before and after, the starting energy (mgh), the % of energy lost, momentum before and after, momentum lost, and the change in momentum the floor gave the ball. |
| (plenary) Compare results, explain anomalies, real-world applications | **Compare:** the student’s means for every ball and surface, surfaces ranked from bounciest with the reason for each, and **Find odd results** (drops more than 10 points from the student’s other drops of the same ball and surface). The **class chart** on the board shows, for the ball the teacher picks, every student’s mean on each surface as a dot and the class mean as a bar; results that don’t fit the class are circled with the student’s name. |

**Ask the physicist:** 8 pre-written answers (why a ball bounces, where the energy goes, momentum, why never higher, why the ping-pong ball is odd, why repeat and average, anomalies, real-world uses). An AI physicist can be connected later with `physicistEndpoint` in `lessons/bounce-lab/config.js`.

## Pendulum Lab

Rebuilt from the original EngageVR lesson: a big protractor (0–90° each side) with the pendulum in front of it; grab the weight, move it to an angle, let go and watch, and change the length with the up / down buttons (0.2–0.9 m). Plus a **giant pendulum** hanging from the classroom ceiling (1.5–2.5 m). Everything is built in code; the swing is solved exactly (big swings take a little longer) with air resistance.

**Measuring:** a stopwatch on the bench (start / stop, count a swing, reset): start it as you let go, count 10 swings, stop. Then a **light gate** at the bottom of the swing shows the exact period, so students see how much their reaction time mattered. Results go into a table and a graph of period against length (at Advanced, period² against length, with g worked out from the slope).

**Energy and momentum:** live bars of potential energy, kinetic energy and energy lost (to the air and the pivot), and a graph of the swing dying away, marking when it has halved. Four bobs (steel, wood, polystyrene, steel with a paper sail) and four air settings (vacuum to ×20): light or draggy bobs lose energy fast, but the period hardly changes.

**Real world:** a grandfather clock (1:4 model) running slow beside a real clock: adjust its pendulum a centimetre or a millimetre at a time until it keeps time (a 2-second pendulum is 99.4 cm); a playground swing (2.4 m) and a pirate ship (6 m) to push, where pushes in time make it go higher; a metronome whose weight slides to change the beat (with ticks); and the bench pendulum taken to the Moon, Mars and Jupiter.

| Lesson plan | In the Pendulum Lab |
| --- | --- |
| (starter) What might affect the swing? Predict how the length changes the period | **Predict:** the factors to discuss, and 4 questions on the class board (longer string, four times as long, a heavier bob, why it stops). |
| Known mass, different lengths, a set release height; time multiple swings; plot the results | **Measure:** the protractor rig and the giant pendulum, the stopwatch and light gate, the table and graph; everyone's period against length on the class board. |
| Analyse momentum loss and energy transfer | **Energy:** the energy bars, the decay graph, the bobs and the air; the class board compares how many swings each took to halve. |
| (plenary) Patterns, predictions against data, real-world uses (clocks, rides) | **Real world:** the clock challenge (the class board shows who got closest), the swing and pirate ship, the metronome, other planets; discussion prompts. |

**Ask the physicist:** 8 pre-written answers (the period, why length matters, why mass doesn't, the angle, energy, momentum, pendulum clocks, Foucault's pendulum). An AI physicist can be connected later with `physicistEndpoint` in `lessons/pendulum-lab/config.js`.

## Kinematics Lab

From the original EngageVR lesson (a tall measuring pole, a glass balcony at 5, 10 and 15 m, a ball to drop, a chart of 20 samples and a datasheet), extended to the pendulums and springs in its lesson plan, plus a ramp. Everything is built in code. One station is on the bench at a time:

- **Drop tower:** a 1:20 model of the pole and balcony. Drops run in real time (15 m takes about 1.75 s). **Watch it life-size** raises the full 16 m pole beside the bench, through the classroom ceiling, and the ball falls beside you. A tennis ball and a bowling ball land together; at Advanced, a feather and a paper parachute show air resistance and terminal velocity.
- **Pendulum:** lengths 0.2–0.6 m, bobs of 50, 100 and 200 g, release angles 5–60° (or drag the bob out and let go). It times 10 swings by itself. The exact (not small-angle) equation is used, so very big swings take a little longer.
- **Spring:** a soft, a medium, a stiff and a **mystery** spring, masses 50–300 g, and a ruler for the stretch. Pull the mass down and let go: it times 10 bounces.
- **Ramp:** a 0.7 m plank at 5–30°; the ball rolls down with a = (5/7) g sin θ.

**The chart** is in the original's style: one graph of 20 samples spread over the run, drawn live, showing displacement, velocity or acceleration against time. **The datasheet** fills in a row for every run (height and fall time, length and time for 10 swings, stretch and time for 10 bounces, angle and roll time); press a row to see the worked calculation of g, the period or the spring constant, and answer the station's question.

| Lesson plan | In the Kinematics Lab |
| --- | --- |
| (starter) Examples of motion; key terms: displacement, velocity, acceleration | **Predict:** 4 questions on the class board (heavy and light balls, a longer pendulum, a heavier bob, a ball at the top of its throw), with the key terms defined on each student's panel. |
| Pendulum and spring simulations; change length, mass, spring constant; predict, then compare; find the period and the spring constant; interpret graphs | **Experiment:** the four stations, the chart and the datasheet; the class board shows the class datasheet for the teacher's station (fall time against height, period against length or mass, acceleration against angle). |
| (plenary) Groups discuss how variables changed the motion and share a key insight | **Share findings:** each group picks its key insight from a list; the class board tallies them; discussion prompts. |

**Advanced:** the feather and parachute, g from the pendulum (4π²L/T²), k from the bounce period as well as the stretch, the ramp compared with g sin θ, and theory curves on the class datasheet.

**Ask the physicist:** 8 pre-written answers (displacement and distance, speed and velocity, acceleration, g, why mass doesn't matter, simple harmonic motion, reading the graphs, pendulum clocks). An AI physicist can be connected later with `physicistEndpoint` in `lessons/kinematics-lab/config.js`.

## Circular Motion

Rebuilt from the original EngageVR lesson (pick up a ball on a string, spin it, measure the rotations per second with a stopwatch, try the other weights: 50 to 250 g), using the standard school **centripetal-force kit** so that the pull stays fixed and mass really changes the speed: a string through an upright tube, the ball on top and a hanging weight below, in a tall clamp stand so the ball goes around **above your head**. Everything is built in code.

**Spinning it:** in a headset, pick up the tube and swirl your hand in small circles, as with the real kit; on a screen, drag the ball around in circles. The ball goes around at the rate you swirl. Buttons too: Faster, Slower, Stop and **Hold steady** (which keeps the clip in place for you, for clean measurements). A red **clip** on the string marks the radius chosen; a light on the tube shows whether you are too fast (clip pulled against the tube), steady, or too slow (clip dropped away), just as students judge it with the real kit.

**The physics:** the hanging weight pulls with a fixed force F = Mg, the centripetal force. The ball settles where F = mω²r, so turns per second = (1/2π)√(F / mr): heavier balls and longer strings go around more slowly. The simulation follows the real kit's dynamics (the string is pulled out if you spin too fast, and drawn back in if too slow), and the ball droops below the tube like a conical pendulum.

**Measuring:** a stopwatch with start/stop, reset and **Count a turn**, as in the original; then a **light gate** whose beam the ball crosses once a turn, reading the turns per second exactly, so students can see how accurate their own timing was. Timings where the clip wasn't kept in place are flagged as less reliable.

| Lesson plan | In Circular Motion |
| --- | --- |
| (starter) Everyday circular motion; predict how mass and string length change the speed | **Predict:** 4 questions on the class board (a car on a roundabout, a heavier ball, a longer string, which way the ball flies if the string snaps). |
| Spin a weight above your head, vary the mass (and the string length), measure rotations per second, record the data | **Experiment:** the five original balls (50–250 g, tap one in the rack to tie it on), four string lengths (0.2–0.5 m), the stopwatch and light gate, and a results table; force and velocity arrows can be switched on. |
| (plenary) Present findings, spot patterns, relate to satellites and cars | **Class board:** everyone's results, turns per second against mass (coloured by length) and against length (coloured by mass). **Real world:** cut the string and the ball flies off along the tangent (a dashed line shows it) and falls, leaving a trail; a small Earth with an orbiting satellite (switch off gravity) and a car on a bend (put ice on the road) do the same; the board names the centripetal force in each; discussion prompts. |

**Advanced:** choose the hanging weight too (100–300 g), the table works out mω²r to compare with the hanging weight's pull Mg (they match when F = mω²r holds), the theory curves appear on the class board, and each result is compared with theory.

**Ask the physicist:** 8 pre-written answers (centripetal force, "centrifugal" force, why going around is accelerating, where F = mv²/r comes from, why satellites don't fall, sources of error, banked bends, everyday examples). An AI physicist can be connected later with `physicistEndpoint` in `lessons/circular-lab/config.js`.

## Radiation Lab

Every student has a radiation bench, built in code: a **lead box** with four sealed school sources (americium-241, strontium-90, cobalt-60, radium-226), a tray of **everyday things** (a smoke detector, an old luminous watch, uranium glass, granite, a banana, salt substitute and, as a control, table salt), a test stand (source holder, absorber slot and a clip that holds the Geiger probe 3 cm away), **paper, aluminium and lead** absorbers, **tongs**, and a **Geiger counter** with its probe on a cable. Behind it, a **class board**.

**The counter really counts:** every click is drawn at random from the count rate at the probe’s window (background plus every source out of the box: alpha only reaches about 5 cm, beta and gamma fall off with distance, the absorber in the slot stops its share). So counts vary from one 10 s count to the next, as real ones do. The probe can be picked up to explore (e.g. how far alpha reaches), but **only counts taken with the probe in its clip are recorded**, so that the tests are fair.

**Safety built in:** sources can only be picked up after taking the **tongs**, and they are drawn held in them; a **dose badge** adds up each student’s dose from the sources out of the box (real dose rates, falling with the square of the distance from the headset), with typical doses to compare (a banana, an X-ray, a flight); holding a source near your face gets a warning; **background** is measured first.

| Lesson plan | In the Radiation Lab |
| --- | --- |
| (starter) Alpha, beta, gamma and their properties; how a Geiger counter works (clicks and counts) | **The counter:** it is already clicking: students measure the **background** three times (and see that it varies). The info panel lists what each kind of radiation is, what stops it, its range and how strongly it ionises; the class board shows the teacher’s counter in big numbers beside the same table. |
| Test materials with the Geiger counter; decide alpha, beta, gamma or a mix | **Test sources:** put a source in the holder (tongs), count for 10 s with no absorber, paper, aluminium and lead. Each count fills the **count table** by itself; students tick **α β γ** (or ∅, not radioactive) for each source. **X-ray vision** shows the radiation as streaks being stopped (or not) by the absorber. |
| Advanced extras | The **nuclear equation** of each source, with mass and atomic numbers, and its half-life. **Half-life:** shake a protactinium generator and the counter counts every 10 s by itself, plotting a decay graph (real time or ×4); students estimate the half-life (70 s) and check it. |
| (plenary) Share results; penetration, ionisation, safety; real-world uses | **Class results:** the board collects everyone’s verdicts for every source; the teacher reveals the answers. The info panel has discussion questions (smoke detectors, gamma for tumours, nuclear power, results close to background). |

**Ask the physicist:** 8 pre-written answers (what radioactivity is, how the counter works, background, random decay, ionising, which radiation is most dangerous inside and outside the body, staying safe, uses). An AI physicist can be connected later with `physicistEndpoint` in `lessons/radiation-lab/config.js`.

## PC Builder Lab

**4 cases and 42 parts** (6 motherboards, 7 CPUs, 6 coolers, 6 memory sticks, 5 drives, 5 graphics cards, 7 power supplies), with plenty of look-alikes so students can make realistic mistakes. Trays with more than five parts get a second row.

Students build a working computer from real, life-size parts on their table, Lego-style. They take a part from the tray, bring it to the case, and let go when the preview turns green.

### Lesson objectives → features

| Objective | What students do |
| --- | --- |
| Identify the different components in a computer | Every part is a realistic 3D model (motherboard, CPU, cooler, RAM, NVMe/SATA SSD, hard drive, graphics card, power supply, case). Pointing at a part names it, and **Labels** tags everything installed. |
| Describe the purpose of each component | Picking up a part shows what it does, with a running kitchen analogy (CPU = chef, RAM = worktop, storage = pantry…), and where it goes. Installing it shows what it connects to. **Ask the technician** answers common questions. |
| Explain how the components work together | **Power on** runs a realistic start-up on a floating monitor: PSU → BIOS/POST → memory test → graphics → loading the OS from storage into RAM → load test. **How it works** then animates power, data, image and heat flowing between the parts in six steps. |

### Compatibility (the "make sure everything fits" part)

- **Refused when you try to install them, with the reason:**
  - wrong CPU socket (AM4 / AM5 / LGA1700)
  - DDR4 vs DDR5 memory
  - motherboard size (ATX / Micro-ATX / Mini-ITX) vs case
  - graphics card too long
  - cooler too tall, or a liquid cooler with no radiator mount
  - 3.5-inch drive in a 2.5-inch bay
  - NVMe drive in a SATA bay (and the other way round)
  - full-size PSU in an SFX-only case, or an SFX PSU in a case with an ATX mount (needs a bracket)
  - old DDR3 memory, or laptop memory (SO-DIMM) in a desktop board
  - a 360 mm liquid-cooler radiator in a case with room for 240 mm only
  - an M.2 drive in a drive bay
- **Found when you press Power, like in real life:**
  - no PSU / motherboard / CPU
  - no cooler: overheats and shuts down
  - no RAM: beep code
  - CPU without built-in graphics and no graphics card: black screen
  - no storage: "no bootable device"
  - PSU too weak: shuts down under load
  - cooler too small: thermal throttling
  - big CPU on a budget motherboard (H610M, 65 W power delivery): held back
  - M.2 SATA SSD in an NVMe-only M.2 slot: fits, but “no drive detected”
  - Intel “F” CPU (e.g. i3-12100F) with no graphics card: black screen
- **Live checklist:** shown on the right panel, with a power budget bar.
- **Changing the case:** keeps every part that still fits and returns the rest to the tray.
- **Taking out the motherboard:** brings everything attached to it.
- **Safety:** reaching inside a running PC switches it off first, with a safety note.

## Cell Explorer

Accurate 3D models of an **animal cell**, a **plant cell** and a **bacterium**, magnified thousands of times and cut open like a textbook cross-section. Organelles are in realistic proportions; the only exception is ribosomes, which are drawn enlarged so they can be seen, and the app says so.

### Lesson objectives → features

| Objective | What students do |
| --- | --- |
| Recognise and name key components of cell structures | **Explore:** point at any part to see its name, or switch on **Names**. **Label it:** each part has a dashed spot beside the cell with a line to it; drag the name tags from the tray below onto the spots (or straight onto the parts). Right answers stick; wrong ones come back with a hint ("look for the stack of curved yellow sacs"). |
| Describe the purpose of key components | Tap a part for its purpose, real size and a city analogy (nucleus = city hall, mitochondria = power stations, Golgi = post office…). **Pull an organelle out** of the cell and it moves to a specimen stand, enlarged and turning. |
| Explain how components work together to support cellular processes | **"What if it was missing?"** knocks an organelle out and the cell's processes fail live, with visible effects: no mitochondria stops transport and greys the cell; no Golgi stops vesicle delivery; no vacuole makes the plant cell shrink from its wall (plasmolysis); no flagellum stops the bacterium moving. **Follow a process** animates protein synthesis and secretion, respiration, photosynthesis, turgor and gene sharing between organelles step by step. |

Also included:
- **Compare sizes:** every cell at the same 10,000× magnification, with a scale bar and the GCSE magnification formula.
- **Ask the biologist:** offline Q&A, plus an optional AI endpoint (`biologistEndpoint` in `lessons/cell-explorer/config.js`, same contract as the chemistry lesson).
- **Seated mode and lab lock:** in every lesson's shared toolbar, used here.

## Heart Lab

A beating human heart for every student and a big one for the whole class. The heart is a **real human heart** from the BodyParts3D anatomy database (CC BY-SA 2.1 Japan, credited in `lessons/heart-lab/CREDITS.md`), about 850 KB, split into its parts so every one can be tapped, highlighted, cut open and animated: the chambers squeeze in order (worked out on the graphics card, so the wall never cracks), the real tricuspid, mitral and pulmonary valves open and shut, and **Open it up** cuts it along the four-chamber plane and turns it to face you, like a textbook section. Until the model has loaded (or if a network blocks it) a simpler heart built in code is shown, and everything still works. How the model was made, and how to rebuild it: `tools/heart-model/README.md`. Each student has **their own heart** on the desk (about 32 cm tall) to turn by hand, open up and label. Behind it, a **class heart** about 1.3 m tall beats for everyone. In a shared session the teacher (the admin) controls the class heart, and in a same-room session (pre-selected for this lesson) it stands in the middle of the classroom, or wherever the teacher puts it. Every headset's class heart beats in step, because the beat is timed from the clock.

**Two looks:** **Realistic** (muscle with fibres, fat in the grooves, pale arteries, purple veins, red coronary arteries) and **Textbook** (blue = deoxygenated side, red = oxygenated side). **Open it up** removes the front of the heart, showing the four chambers, the septum and the valves, while the great vessels turn see-through so the blood inside shows. **Names** labels every part. Two levels: **Core** (ages 14–16) and **Advanced** (16–18, IB / A-level). Advanced adds the conduction system (SA node, AV node, bundle of His, Purkinje fibres), the chordae tendineae and papillary muscles, ECG wave names, pressure graphs and more detail in every explanation.

### Lesson objectives → activities

| Objective | Activity |
| --- | --- |
| Identify and explain the functions of the parts of the heart | **Explore:** tap any part (chambers, septum, the four valves, aorta, pulmonary artery and veins, venae cavae, coronary arteries) for its function. **Label it** (plenary): each part has a dashed spot beside your heart with a line to it (shown through the walls for the parts inside); drag the names onto the spots, or straight onto the parts. Right answers stick; wrong ones come back with a hint. The teacher sees every student's score in the Admin menu. |
| Explain how the heart works, using scientific terms | **Blood flow:** blue and red blood cells wait behind shut valves and surge through when they open, following *the journey of the blood* in 7 steps. **Cardiac cycle:** atrial systole, ventricular systole and diastole (5 stages at Advanced), with the valves opening and shutting, a live ECG, valve and chamber status, **slow motion**, **pause** and the real "lub-dub" sounds. **Exercise:** resting to sprinting, with heart rate, stroke volume and cardiac output. |
| (from the plan) healthy vs clogged arteries | **Conditions:** coronary heart disease (plaque in the artery, with healthy and narrowed arteries side by side and the blood slowing), **heart attack** (a clot blocks it, the muscle beyond darkens and stops pulling its weight, and the ECG shows ST elevation), a **leaky mitral valve** (blood squirts back, with a murmur) and a **hole in the septum** (blood crosses from left to right). |

**Demo (teacher):** the class heart shows exactly what the teacher's own heart shows: look, opened up, activity, journey step, cardiac-cycle stage, exercise level and condition. **◀ Turn / Turn ▶** rotate it. When the teacher taps a part, it lights up on everyone's class heart and every student gets its explanation ("Your teacher is showing…"). Students keep full control of their own heart.

**Ask the cardiologist:** 8 pre-written answers (why the left side is thicker, why the heart needs its own arteries, what makes lub-dub, double circulation, valves, heart attacks, the ECG, exercise). An AI cardiologist can be connected later with `cardiologistEndpoint` in `lessons/heart-lab/config.js` (same contract as the chemistry lesson).

All timings (chambers, valves, blood, sounds, ECG, pressures) come from one table in `src/data/heart.js`, so they always agree.

## Enzyme Lab

Rebuilt from the original EngageVR lesson, with the same set-up and steps: a piece of liver and a scalpel on a tile, a conical flask of hydrogen peroxide on a hot plate (− / + on the plate, 0–80 °C in steps of 10), and a stopper whose delivery tube runs to an upside-down measuring cylinder standing in a trough of water. Everything is built in code.

**The steps (as in the original):** cut the liver in half with the scalpel, put one half in the flask (it fizzes straight away), put the stopper on. The oxygen bubbles across and pushes the water down the cylinder. The stopper has to go on after the liver, and the temperature can’t be changed during a run (fair test). **Next run** gives a fresh flask and refilled cylinder, using the other half of the liver or a new piece.

**Readings:** the stopwatch starts when the stopper goes on and the run lasts 2 minutes. Every 30 s a red ring marks the water level on the cylinder (labelled 30 s, 60 s, 90 s, 120 s), and students read each ring on a keypad (within 1.5 cm³; a second miss records the true value). The 2-minute volume is their result for that temperature.

**Inside the flask** (`src/model/Molecules.js`): the molecules in the flask, magnified about ten million times, following the experiment. Before the liver goes in there is only hydrogen peroxide. Once it is in, catalase appears: a peroxide molecule is drawn into its active site, held and broken apart, water drifts off and oxygen rises away (2 H₂O₂ → 2 H₂O + O₂), as often as the experiment's own model says for that temperature. Above about 45 °C the enzyme visibly unfolds (denatures) and the reaction stops. Shown in a glass bubble above the flask: Experiment › Inside the Flask › **See the Molecules**.

**The reaction:** catalase activity roughly doubles every 10 °C and falls away above about 45 °C as the enzyme denatures. Oxygen after 2 minutes: about 6 cm³ at 0 °C, 21 at 20 °C, 35 at 30 °C, 46 at 40 °C, 30 at 50 °C, 5 at 60 °C and almost none at 70–80 °C, with a few per cent of variation between runs.

| Lesson plan | In the Enzyme Lab |
| --- | --- |
| (starter) Quiz on enzymes and reaction rates; predict what happens | **Starter quiz** (shared/quiz): a random draw from the lesson's pool (`src/data/quiz.js`, more at Advanced), options shuffled: the teacher runs it from a laptop (Class tab › Run a Quiz › Get a Random Quiz of 5, 8 or 12, or Insert a Quiz File), or a student alone presses **Quiz** in the menu bar (8 questions, own pace). The right answer is shown after each question. |
| Prepare the experiment: liver, hydrogen peroxide, apparatus; observe and analyse | **Experiment:** the original steps by hand, the hot plate, the readings every 30 s, and the 2-minute result for each temperature. |
| (plenary) Explain how the oxygen shows an enzyme is present; summarise; real-life uses | **Class graph:** every student’s 2-minute volumes against temperature on the board, with the class mean joined up and the best temperature named; each student also sees their own graph, with discussion questions. |

**Advanced:** the equation 2 H₂O₂ → 2 H₂O + O₂ on the panel, two extra quiz questions, and the **rate of reaction** worked out from the first 30 s (cm³ per minute), checked on the keypad.

**Ask the biologist:** 8 pre-written answers (what an enzyme is, lock and key, why liver, why heat speeds it up, denaturing, why collect over water, fair testing, uses of enzymes). An AI biologist can be connected later with `biologistEndpoint` in `lessons/enzyme-lab/config.js`.

## Microscope Lab

Rebuilt from the original EngageVR lesson, with the same bench and steps: a row of sample slides, a pipette, coverslips and a microscope with − / + focus buttons; the view down the microscope is on a screen above it. Everything is built in code, including every sample seen through the eyepiece.

**Steps (as in the original):** hold the pipette over a slide to add a drop (the right stain for that sample, or water), put a coverslip on it, move it onto the stage, focus. A slide without its drop and coverslip can’t go on the stage.

**The microscope:** three objective lenses (×4, ×10, ×40; ×10 eyepiece, so ×40, ×100 and ×400), coarse and fine focus (the − / + buttons on the microscope use coarse at low power and fine at ×40). Each lens is sharp at a slightly different place, so switching needs a little refocusing; the coarse focus is refused at ×40 (it could crack the slide). Fields of view are realistic (4, 1.6 and 0.4 mm).

**Samples:** onion skin (iodine), cheek cells (methylene blue), pondweed (water: chloroplasts), human blood (stained smear), pond water (paramecia swimming with beating cilia, and algae) and small intestine (pink and purple stain, like the original’s slide).

**Labelling:** pick a label, then tap that structure in the view (at ×100 or ×400, in focus). Core: cell wall / membrane, nucleus, cytoplasm, chloroplast, red and white blood cells, single-celled organism, algae, villus. Advanced adds vacuole, bacteria, platelets, cilia, goblet cells and epithelium.

| Lesson plan | In the Microscope Lab |
| --- | --- |
| (starter) How a microscope works; why microscopes matter | **Microscope parts:** tap each of the 10 parts (eyepiece, objectives, nosepiece, stage, clips, coarse and fine focus, light, arm, base) to learn its job; the class board shows a labelled diagram with the part highlighted. |
| Prepare cell samples; focus; identify what is seen | **Prepare + view:** the original steps, the lenses and focus, and labelling. The teacher’s view is big on the class board. |
| (plenary) Discussion; quick quiz on parts, functions and slide preparation | **Quiz:** 7 questions (9 at Advanced) on each student’s panel, with scores on the board; discussion prompts at the end. |

**Ask the biologist:** 8 pre-written answers (why microscopes matter, how they work, magnification, starting at low power, stains, coverslips, plant vs animal cells, real uses).

## Osmosis Lab

Rebuilt from the original EngageVR lesson, with the same bench and steps: a potato and a digital scalpel on a cutting board, a paper towel, a balance, five beakers of salt solution and a timer with play / reset buttons. Everything is built in code.

**Steps (as in the original):** drag the scalpel across the potato to cut 5 equal pieces, dry each on the towel and weigh it (its starting mass), drop it into one of the five beakers (0, 0.25, 0.5, 0.75 and 1.00 mol/dm³ salt), press **play** to run a simulated 24-hour soak, then dry and weigh each piece again. Weighing a piece before it is dry gives an inflated reading, a genuine source of error students can spot and discuss; an unevenly cut piece behaves a little differently too, so repeat trials ("New potato") show the kind of scatter a real class would see.

**The model:** a potato's cells behave as if they held about 0.32 mol/dm³ of salt (its "isotonic point"). Anything weaker and water moves in, so the piece gains mass; anything stronger and it loses mass, the change growing quickly at first and then levelling off as the simulated hours pass — which is why watching the clock run matters, not just skipping to the end.

| Lesson plan | In the Osmosis Lab |
| --- | --- |
| (starter) Why do fingers wrinkle in water? What happens to plant cells in salty or pure water? | **Predict:** 4 questions on the class board (wrinkly fingers, a plant cell in pure water, the same cell in salt water, saline drips), answered on each student’s own panel; the teacher reveals the answer. |
| Slice potato pieces, dry and weigh them, soak in different concentrations, observe over a simulated time lapse, weigh again, plot mass change vs concentration | **Experiment:** the original steps by hand, the 24-hour time-lapse with play / reset, and a results table of starting mass, final mass and the change in grams. |
| Which solution caused a gain or loss? How does this relate to osmosis? What about animal cells? | **Class graph:** every student’s % mass change plotted against concentration, with the class mean joined up and the crossing point (close to the potato’s own concentration) named on the board; discussion prompts cover % vs grams, the saline-drip debate, odd results and animal cells. |
| Exit ticket: summarise osmosis in one sentence and give a real-life example | Two quick multiple-choice questions on the results panel. |

**Advanced:** % mass change alongside the grams (and why percentage lets pieces of different starting sizes be compared fairly), and a hypotonic / isotonic / hypertonic verdict for each concentration, checked against the true classification.

**Ask the biologist:** 8 pre-written answers (what osmosis is, why water moves, partially permeable membranes, turgor and wilting, plasmolysis, water potential, saline drips, real-life uses). An AI biologist can be connected later with `biologistEndpoint` in `lessons/osmosis-lab/config.js`.


**Inside the potato** (`src/model/Membrane.js`, under every activity: **See the Membrane**): a patch of the potato's surface, magnified, with a cell membrane down the middle. Water molecules cross through its pores both ways; salt and the cell's sugars are too big. More water crosses from the side that has more of it, so in pure water the net flow is into the potato and in strong salt it is out, balancing near 0.32 mol/dm³, where the class graph crosses zero. The card counts water in and out each second. The teacher can show everyone their bubble (Teacher menu › Osmosis).
## Identifying Organs

Rebuilt from the original EngageVR lesson, where students filled skeletons with organs: here **every student has their own life-size skeleton** standing on the floor beside their desk, with its organs laid out on the desk (at 60% size so they fit; each grows to life size when picked up). The skeleton and the 17 organs are **real anatomy** from the BodyParts3D database (CC BY-SA 2.1 Japan, credited in `lessons/organs-lab/CREDITS.md`), about 970 KB in all, so every organ is in its true place. How the model was made, and how to rebuild it: `tools/organs-model/README.md`. The skull cap lifts off for the brain, and the ribcage can be solid, see-through or hidden.

| Lesson plan | In Identifying Organs |
| --- | --- |
| (starter) Sticky notes: the name of an organ, and what it does, stuck side by side on the wall | **Sticky notes:** choose an organ and what it does on your own panel and stick the pair on the class board, with everyone else's; the teacher can mark them. |
| Place the organs in the correct locations in the skeleton | **Build the body:** Core, 9 organs (11 pieces: both lungs and both kidneys): each snaps in when it is close to its place; a clearly wrong place is a mistake and it goes back to the desk, with a message (including left and right being the body's own); hints show a glowing ghost in the right place and say where it is. Advanced adds the pancreas, spleen, gallbladder, oesophagus, trachea and diaphragm, takes the names off the desk, and leaves organs wherever they are put until **Check my body** marks them. |
| What does each organ do? | **Functions:** a function card for each organ (or pair) on the desk; each organ has a dashed spot beside the skeleton with a line to the organ; drag the card onto the right spot (or straight onto the organ) and it becomes a label there, so the finished skeleton is a labelled diagram. |
| (plenary) Revisit the whole organ-skeleton system, focusing on interdependence | **Body systems:** the completed body; digestive, respiratory, circulatory, urinary and nervous systems light up one at a time (the rest fade), and the board shows each system's job and what it depends on; discussion prompts. |
| 10-question quiz | **Quiz:** the plan's 10 questions on each student's panel with instant feedback; scores on the class board, and how the class did on each question when the teacher shows the results. |

**Class board:** the sticky notes, then everyone's progress (organs in place, mistakes, cards matched), and the system being discussed.

**Ask the doctor:** 8 pre-written answers (what an organ is, the biggest organ, organs you can live without, why one lung is smaller, how long the intestines are, what the bones protect, how organs are controlled, transplants). An AI doctor can be connected later with `doctorEndpoint` in `lessons/organs-lab/config.js`.


**What if it was missing?** (Body systems): take out the heart, lungs, brain, liver, kidneys, stomach or small intestine, and the organs that depend on it turn grey one after another, while the card tells the story with how quickly each step would really happen (seconds, minutes, days, weeks) and ends with whether anyone can live without it: nobody without the heart, brain or liver, but people do live with one lung or one kidney, or with no stomach. Put It Back restores the body. In a class the teacher's choice shows on every skeleton. Data in `src/data/organs.js` (MISSING).
## Reef Dive

The classroom becomes the sea floor. Through passthrough, the water fades the real room into teal-to-navy depths (the **Water** button in the Dive panel sets it to light, medium or deep; in a shared session only the admin has it, and it applies to everyone). A sandy sea bed covers the real floor. Sunlight shimmers on the surface overhead, light rays and sun shafts slant down, light ripples across the sand, soft marine snow and glowing plankton drift past, bubbles rise from your hands, and far-off animals fade into blue haze, all with muffled ocean sound. You stand in a sandy clearing with seagrass meadows, ringed by a coral reef: ten coral-covered outcrops about 2.4–2.8 m away, with narrow gaps between them. Nineteen species live there at **real size**, including a 1.6 m reef shark, a 3 m great hammerhead, a young giant manta ray (3 m across), a turtle, barracuda, a parrotfish school, clownfish in their anemone, cleaner wrasse, jellyfish, an octopus, crabs, urchins and sea cucumbers. Crabs and sea cucumbers live on the sand of the clearing, jellyfish drift overhead, parrotfish graze their way around the reef, and the shark, barracudas and turtle cruise outside the ring in the blue. Animals steer around people and never swim through the reef.

**One shared ocean.** In a class session the person who started the session (usually the teacher) is the admin: they run the reef and stream it to everyone and pick the activity and the water level for the whole class. The reef is centred on each student, with the same animals in the same places, and the same coral health, water colour, light shafts and drifting particles. To keep it identical: the reef layout and the water effects are built from fixed seeds, every animal's motion and animation phase comes from the host (or from its id), the host's animation clock is shared, and the reef's state is re-sent every 3 seconds so nobody drifts out of step after a lost message. Late joiners get everything straight away. Only personal things differ: your own photos, logbook, selection glow, name labels and predictions.

### Lesson objectives → activities

| Objective | Activity |
| --- | --- |
| Identify marine organisms and their characteristics | **Identify:** pinch any creature (including plankton and the reef itself) to photograph it into your own logbook. Its ID card shows the scientific name, group, trophic level, role, real size and a key adaptation. **Sort it:** classify each species with a dichotomous key (vertebrate? lungs? cartilage? nematocysts?). The selected species glows so you can find every one of them. |
| Understand the roles of species in their ecosystems | Each ID card gives the species’ trophic level and role (producer, grazer, predator, cleaner…), and **Ask the marine biologist** explains food chains, keystone species and mutualism. |
| Analyse how environmental factors affect marine life | **Reef lab:** the teacher sets temperature, pH, nutrients and turbidity. Every student records a prediction, then they run a year together. Coral bleaches white and dies, algae take over (phase shift), the water turns green in a bloom and murky with sediment, and oxygen crashes in eutrophication. A live chart tracks coral, algae, fish and oxygen, and each prediction is checked. |

The reef runs on a transparent monthly model in `src/model/Ecosystem.js`, using real mechanisms: a bleaching threshold around 29.5 °C, carbonate loss at low pH, nutrient-driven blooms and hypoxia, light limitation, competition for space between coral and algae, grazing, and predator–prey links.

**3D models:** the animals and coral colonies are realistic 3D models in `lessons/reef-dive/models/`, listed in `manifest.json`. They are optimised for Quest 3 (about 5 MB in total, compressed with meshopt and WebP). Each animal moves with a vertex-shader motion suited to it: a travelling tail wave for the fish and shark, wing-like flipper strokes for the turtle, curling arms for the octopus, sideways-stepping legs for the crab, a pulsing bell for the jellyfish and waves of contraction for the sea cucumber. Coral models still bleach white and die grey-brown in the reef lab. Any model that fails to load falls back to a shape the lesson draws itself. Sources and licences are in [`models/CREDITS.md`](lessons/reef-dive/models/CREDITS.md); how to add or replace a model is in the README there.

## Solar System

Loosely based on the Inspired lesson plan "Planets Mixed Reality". The classroom becomes a planetarium: through passthrough, a **space filter** (the Settings pop-up sets it to light, medium or deep, remembered on each headset) tints the real room like the night sky, with the Milky Way, a faint nebula and twinkling stars; on a screen or in full VR the sky is opaque. The Sun, the eight planets, two belts, comets and the Oort Cloud stand around the student in a wide arc, **in order from the Sun**. Thirteen stations in all: the Sun, Mercury, Venus, Earth and the Moon, Mars (with Phobos and Deimos), the Asteroid Belt (with Ceres), Jupiter (with Io, Europa, Ganymede and Callisto), Saturn (with its rings, Titan and Enceladus), Uranus (on its side, with faint rings, Miranda and Titania), Neptune (with Triton), the Kuiper Belt (with Pluto and Charon, Eris, Haumea and Makemake), Comets (with their two tails) and the Oort Cloud (with a tiny ring that shows how small the planets' orbits are inside it).

**Turning the sky.** Grab the sky, or any world, and pull sideways (a pinch or trigger in the headset, a drag with the mouse or a finger); the thumbstick sideways, and the left and right arrow keys, also move along the row. A quick press on a world brings it close: it grows in front of the student, its moons start to orbit, its facts appear on the right, and the others stay in the arc beside it. **Previous** and **Next** step from world to world, and **See All** goes back to the whole row.

**Three rows to compare.** *In Order*: equal spacing and squeezed sizes (said plainly as not to scale). *Real Sizes*: the planets side by side at their true relative sizes, with the Sun looming behind (109 times as wide as Earth). *Real Distances*: spaced as far apart as they really are (0.18 m of row for each AU), with a **beam of light** that travels from the Sun to Neptune and shows when it reaches each planet (3 minutes to Mercury, 8 to Earth, over 4 hours to Neptune). Up close, **Show Earth Beside It** places Earth next to a world at the true size ratio, and Venus has **Peel Away the Clouds**.

### Lesson objectives → activities

| Objective | Activity |
| --- | --- |
| Identify the planets in our solar system | **Explore** the worlds with their names (which can be hidden), and **Who Am I?**: a planet appears with no name, up to three clues are read, and its name is picked (10, 6 or 3 points). |
| Understand differences between planets, including size and position | The **Real Sizes** and **Real Distances** rows, **Earth beside it**, the facts and numbers for each world, and the moons that orbit it. |
| Explain how the planets are ordered | **Put in Order:** the planets are shuffled; students drag each to a number (or press two to swap), check their order, and are told how many are in the right place. A hint places one for them. |

**In a class.** The teacher's Show Everyone button brings every student to the world the teacher is looking at. Each student has their own sky (no bench is copied: `classCopy = false`).

**Pictures and honesty.** The planet maps are from Solar System Scope (CC BY 4.0), at 2048 wide for the close-up (loaded only while a world is looked at, then let go) and 1024 wide for the row. The big moons, Pluto and the small moons are drawn in code from fixed seeds; Ceres, Eris, Haumea and Makemake are artists' impressions, and the lesson says so. Moon counts change every year, so they are worded "more than". Sources and licences: [`CREDITS.md`](lessons/solar-system/CREDITS.md); rebuilding the textures: `tools/solar-system/make-textures.cjs`.

## Hiroshima, 6 August 1945

A virtual-reality visit to the streets around the Industrial Promotion Hall (today the Atomic Bomb Dome) in
Hiroshima, made for a Greek school's literature classes reading *The Flowers of Hiroshima* by Edita Morris (1959).
It is **VR, not mixed reality** (the city replaces your room), and it takes part in class sessions. Everything is made in code
(no models, pictures or sound files): see its [`CREDITS.md`](lessons/hiroshima/CREDITS.md).

**Walking, on a headset or a computer.** In the headset the left thumbstick walks, the right one turns (snap or smooth), and pointing at the ground and pulling the trigger (or pinching) jumps there; on a computer W A S D or the arrow keys walk, dragging looks around, and clicking the ground goes there. Walking only asks the moment's walk map (`src/world/layout.js`) whether a spot is free, so you can walk the streets, the park, the riverside paths and the bridge, and not through buildings or the rivers.

**Ground-level points.** Besides the ⓘ markers high above the city, small ⓘ posts (a thin beam of light and a ring on the ground) stand at head height in the streets, five or so in each moment: an air-raid warning, a water tank, the meaning of "Aioi", survivor trees, Peace Boulevard, the Carp, the Peace Declaration, the register of names and more. Walk up to one (within about 2.5 m) and its facts open on the panels; pointing at it and pulling the trigger (or clicking) does the same. Found points turn green and stay found in every moment; the left menu counts them and **Take Me to the Next Point** goes to the nearest one not yet found, and More › Places lists them with ticks. The points are data in `src/data/text.js` (the `g(…)` lines), in English and Greek.

**The look.** The sky of the morning, 1958 and today is a real clear-sky photograph (turned so its sun is where each moment's sun is); the afternoon and 8:15 keep the drawn smoky sky. The ground, roofs, embankments, concrete and rubble have relief, and every small wooden house has a stone footing, ridge tiles, boards along its eaves and a relief map made from its painted front (lattices, boards and posts stand in and out of the wall; about 2,000 houses, each trim part a handful of triangles, falling with the house at 8:15) and (for the ground) a faint sheen where the sun glints, from CC0 maps (see [`CREDITS.md`](lessons/hiroshima/CREDITS.md)), and the trees and oleander bushes are clumps of leaf cards rather than solid blobs.

**The menus.** On the left only the five moments, the next point to find and **More**; More is a pop-up with Places, The Text and the Quiz, Settings holds the lesson's settings (turning, markers, the flash, how to move), and the right-hand panel appears only when a point is open (× closes it). The guide card for a moment goes when you walk away from it.

**Five moments, one place** (the moments buttons): the morning of 6 August 1945 (the wooden city, trams over the
T-shaped Aioi Bridge, the hall with its green dome); **8:15**; the same afternoon (rubble, gutted buildings, burnt
trees, fires and smoke, the hall's bare dome frame); **Rebuilt, 1958** (the world of the novel: new low houses, the
Peace Memorial Park with its museum, the Cenotaph and the Children's Peace Monument); and **Today** (a modern city,
the park grown, the Flame of Peace and the Peace Bell, which students can ring). The rivers, the bridge, the hall,
Shima Hospital (the hypocentre) and the park's axis are where they are, at about their real distances
(`src/world/layout.js`); the houses are generated, about 2,700 near you and larger blocks further out, all
instanced, so a moment costs about 50–100 draw calls and 100,000–200,000 triangles.

**8:15** (`src/world/Blast.js`), from wherever the student stands, about a minute: the bomber's trail; the
explosion 600 m above Shima Hospital, a white flash and the fireball; the blast wave spreading out (slowed a little
so it can be seen), houses falling as it passes, trees stripped, the hall's dome torn away, with a boom, a buzz in
the controllers and a wall of dust; darkness and fires; then a fade to the hills north-east of the city to watch the
cloud rise and spread; then back, in the afternoon. Captions explain each step. **No people are shown.**
*Settings › Moving › Bright flash: soft* makes the flash and the boom gentler.

**Language:** every word is in English and in Greek (`src/data/text.js`); the **ΕΛ / EN** button switches, and
`?lang=el` opens a lesson in Greek. The Greek was written for this project: a Greek speaker should check it.

**Also:** ⓘ markers in each moment (*Places* lists them and takes you there); *The Text*, four discussion questions
that link the visit to the novel without quoting it or giving away its plot; an eight-question *Quiz*; and paper
cranes: *Leave a Paper Crane* hangs one at the Children's Peace Monument, and in a class session everyone sees
everyone's cranes. **Teacher:** *Show Everyone* brings the class to the teacher's moment; starting 8:15 while
showing starts it for everyone, and a student who joins part-way through catches up.

## Security and safeguarding

The site is static (no server of our own, no accounts, no passwords, no data stored anywhere but on each device), so most web risks do not apply. What is in place, as reviewed on 19 November 2026:

- **Only the real teacher runs the class** (`shared/net/teacherKey.js`). The teacher's headset makes a secret key when it starts a session and signs its own connection with it; every other headset checks the signature. A student who opens the session with `host=1` in the address gets the Teacher menu on their own headset only: their Pause, Lock, Remove and other commands are ignored by everyone else. Students learn which teacher to trust from the code (the join boxes on the lessons page and on each lesson's start screen ask the teacher's lesson) or from the teacher's shared link (`&teacher=…`). Otherwise a headset trusts the teacher that the other students' headsets trust; a headset claiming to be a teacher gets no vote, so a pretend teacher cannot outvote the class.
- **Only the same school network.** A session's name includes a fingerprint of the network's public address, so the code is useless from anywhere else. The public relays that introduce headsets see only encrypted introduction notes; lesson data goes directly between the headsets (encrypted by WebRTC).
- **Messages from other headsets are checked** before use: names are cut to 24 characters, positions and the teacher's bench copy must be numbers in a sensible range (pictures must be pictures from this site), only the teacher (proven by the teacher's key) or the student the teacher chose is listened to for the copy, lesson names from the join box must be plain lesson folder names, and one headset sending something broken cannot stop the lesson for everyone.
- **No page writes another device's words into the page as HTML**: names and messages are drawn onto panels or set as plain text.
- **Nothing personal leaves the school network.** A name typed on the lessons page stays on the device and is shared only with the other headsets in the class.
- **No secrets in the code.** The optional AI expert (Atomic Models) is off; if it is ever set up, its key belongs on that server, never here.

- **Remove means removed** (In the Class › Remove, pressed twice; `shared/net/removed.js`). The student's headset leaves the session, and for 12 hours it will not join that code again: the lesson opens on its own with a note, and the join box on the lessons page says the teacher removed it. Every other headset also stops listening to it (the teacher's list of removed headsets goes out with the class settings), so even a headset that refuses to leave disappears for the class.

Limits worth knowing: with peer-to-peer sessions there is no central server, so no headset can switch another off. A student who clears the browser's stored data gets a new identity and could rejoin with the code; they would then show up again in the teacher's In the Class list. If that happens, ask for the headset back, or close the session and start a new one (a new code). On headsets without depth sensing (such as Quest 2), **Hands in front** hides itself after the first time it is tried.

## Smooth on a headset (frame rate)

**Checking the frame rate:** add `?fps` to a lesson's address (for example `…/lessons/heart-lab/?fps`), or run a shared session as the teacher: a small counter in the bottom-left of your view shows frames per second. Green means the headset is keeping up (at least 85% of its own rate, usually 72 or 90 on a Quest); orange means it isn't.

**Safety net:** in a headset, if a lesson can't keep up for about three seconds, it quietly switches off its heaviest effects, on that headset only: first the reflections (and more fixed foveation), then the glossy clear coat and sheen. The counter then says "lighter effects 1" or "2". Computers always keep the full look, and every new session starts with it again. See `shared/util/PerfGuard.js`; a lesson can switch off more of its own effects in `onLite(level)`.

**Light for a whole class:** in a shared session, **Teacher menu → Students → Effects → Light** gives every device the lighter look from the start (no reflections or gloss), for older or slower headsets; **Full (automatic)** goes back. Anyone can also open a lesson with `?light` in its address.

**Testing checklist and Network Check:** removed from the website on 23 November 2026 (they were for whoever runs the project, not for teachers). Both pages are in the history up to restore point `v2.3`: `git checkout v2.3 -- checklist network` brings them back.

## Running it

WebXR only works on **HTTPS** (or `localhost`).

**GitHub Pages (recommended).** Under *Settings → Pages*, set *Source* to **GitHub Actions**. Every push to `main` then deploys via `.github/workflows/pages.yml`. Open `https://<user>.github.io/<repository>/` (currently https://jpinspired.github.io/WebXRProjects/) in the **Meta Quest Browser** and press **Enter Mixed Reality**.

**Locally:**

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080/ on your computer and choose a lesson. To test on a Quest over USB, forward the port so the headset sees it as `localhost`:

```bash
adb reverse tcp:8080 tcp:8080
```

**Without a headset:** the [Immersive Web Emulator](https://chromewebstore.google.com/detail/immersive-web-emulator/cgffilbpcibhmcfbgggfhfolhkfbhmik) (IWER) for Chrome emulates a Quest 3, including controllers and hands.

## Optional: AI Chemistry expert

`lessons/atomic-models/config.js` has a `chemistEndpoint` setting. Set it to a server URL that accepts

```json
POST { "question": "...", "context": "Student is building an atom: 6 protons ...", "audience": "..." }
```

and returns `{ "answer": "..." }`. An **Ask AI about this** button then appears. Keep API keys on the server and never put them in this repository, because everything here is served publicly.

## Project layout

```
index.html                         the lessons page
assets/lessons/                    each lesson’s picture and hover loop for the lessons page (credits in CREDITS.md)
shared/                            used by every lesson
  LessonApp.js                     three.js + WebXR setup, lab + panels, placement, render loop
  net/                             shared sessions: transport (P2P / same-device), presence (people, desks), LabMirror (the teacher's
                                   bench copied behind every student's), lobby (join with only the code), config, and RoomAlign/RoomLineUp
                                   (same room: switched off)
  vendor/                          Trystero (MIT) bundled as one file
  ui/                              canvas panels, labels, mouse/touch/controller/hand input, and the lesson start screen (start.css, StartScreen.js)
  util/sound.js                    synthesised sound effects (one family for every lesson, plus lasting loops)
  fx/Flows.js                      animated flows between points (used for processes)
  fx/Sparks.js                     the sparks when a task is finished
  fx/Classroom.js                  the subject rooms (one switch at the top turns them off)
  ui/HoverGlow.js                  the glow on whatever you are about to grab
guide/                             a teacher guide for every lesson (made by tools/guides/build.mjs from tools/guides/lessons.mjs)
lessons/acid-lab/
  src/data/acid.js                 substances and pH values, paper colours, the unknown sets, method comparison, answers
  src/model/                       Bench (beakers, papers, pH meter), Sorter (pH scale), Board (class board)
lessons/lithium-lab/
  src/data/lithium.js              the five alkali metals (density, reactivity, flame colour), the mystery shuffle, predictions, answers
  src/model/                       Bench (metal cubes, Bunsen burner, water tank, safety screen, reactions), Board, sounds
lessons/voltaic-lab/
  src/data/voltaic.js              metals and electrode potentials, electrolytes, cell voltage and resistance, predictions, batteries, answers
  src/model/                       Bench (beakers, strips, bottles, salt bridges, multimeter, wires), Particles (zoomed-in view), Batteries (cut-away models), Board
lessons/kinetics-lab/
  src/data/kinetics.js             the four factors and their numbers, predictions, summary table, answers
  src/model/                       Bench (timing rig with flasks and timers, gas syringe rig), Board (class chart)
lessons/waves-lab/
  src/data/waves.js                how the controls become a wave, ripple tank set-ups, predictions, mystery waves, answers
  src/model/                       Rope (the travelling wave), Tank (ripple tank shader), Rulers, Board (class board), tone
lessons/bounce-lab/
  src/data/bounce.js               the balls and surfaces (restitution, mass, air resistance), predictions, answers
  src/model/                       Floor (mats, ruler, the physics of a drop, slow-motion replay), Balls, Board (class chart), sounds
lessons/pendulum-lab/
  src/data/pendulum.js             lengths, bobs, air, planets, the swing and drag, predictions, answers
  src/model/                       Rig (protractor rig, giant pendulum, stopwatch, light gate; the physics), Energy (bars and decay graph), World (clock, swing and pirate ship, metronome), Board
lessons/kinematics-lab/
  src/data/kinematics.js           the stations' settings, the physics, key terms, predictions, worksheet questions, insights, answers
  src/model/                       Bench (drop tower model, pendulum, spring, ramp), Tower (life-size pole), Chart (20-sample chart), Board
lessons/circular-lab/
  src/data/circular.js             the kit's settings, turns per second from F = mω²r, predictions, real-world examples, answers
  src/model/                       Kit (stand, tube, string, clip, hanging weight, balls, stopwatch, light gate), Plenary (Earth and satellite, car on a bend), Board (class board), sounds
lessons/radiation-lab/
  src/data/radiation.js            alpha/beta/gamma, sources and their count rates, absorbers, doses, equations, answers
  src/model/                       Bench (sources, absorbers, tongs, Geiger counter), Rays (X-ray vision), Board (class board)
lessons/enzyme-lab/
  src/data/enzymes.js              catalase activity against temperature, the steps, answers
  src/model/                       Bench (liver, scalpel, flask, hot plate, stopper and tube, trough and cylinder), Board (class board)
lessons/microscope-lab/
  src/data/micro.js                samples and stains, labels, microscope parts, answers (the quiz pool is in quiz.js)
  src/model/                       Specimens (every sample drawn in code, and what can be labelled where), Bench (slides, pipette, coverslips, microscope), Board
lessons/osmosis-lab/
  src/data/osmosis.js              the osmosis model (% change by concentration and time), predictions, exit ticket, answers
  src/model/                       Bench (potato, scalpel, towel, balance, beakers, timer), Board (class board)
lessons/heart-lab/
  models/heart.glb, heart.json     the anatomical heart (BodyParts3D, CC BY-SA) and its landmarks
  src/data/heart.js                parts, journey of the blood, cardiac-cycle timings, exercise, conditions, answers
  src/model/                       RealHeart (the anatomical model), Heart (backup built in code), blood flow, ECG, arteries, labelling quiz, heart sounds
tools/heart-model/                 rebuilds the Heart Lab model from the BodyParts3D files (not needed to run anything)
lessons/organs-lab/
  models/body.glb                  the skeleton (with a removable skull cap) and 17 organs (BodyParts3D, CC BY-SA; the skull is the Visible Human, CC BY)
  src/data/organs.js               organs and where they go, function cards, body systems, sticky notes, answers (the quiz pool is in quiz.js)
  src/model/                       Body (skeleton, desk, organs, function cards), Board (class board)
tools/organs-model/                rebuilds body.glb from the BodyParts3D files and the Visible Human skull (not needed to run anything)
tools/lesson-images/               captures the lessons page pictures from the lessons (not needed to run anything)
lessons/solar-system/
  textures/                        planet and sky pictures (Solar System Scope, CC BY 4.0), 1024 and 2048 wide
  src/data/bodies.js               the thirteen stations: facts, moons, clues for Who Am I
  src/model/                       Space (the filter), Bodies (every world), World (layout, swipe, rows, order), Textures (maps and the moons drawn in code), SpaceSound
  src/ui/panels.js                 the menus and the information panel
tools/solar-system/                makes the texture files from the downloaded maps (not needed to run anything)
lessons/pc-builder/
  src/data/parts.js, rules.js      the parts catalogue and compatibility rules
  src/model/                       life-size part models, the case + slots, tray, power-on + tour
  src/ui/                          panels and "technician explains" texts
lessons/atomic-models/
  index.html, style.css, config.js
  src/main.js                      app, WebXR session, placement, render loop
  src/data/                        elements (Z 1–36), molecules, atom maths
  src/models/                      AtomModel, MoleculeModel, ScaleExplorer,
                                   MoleculeBuilder + AtomBuilder (hands-on editing), Tray (parts + bin)
  src/ui/                          canvas-texture panels, labels, XR/mouse input
  src/chemist/Chemist.js           "Ask the Chemist" answers (+ optional AI endpoint)
  src/chemist/explain.js           "Chemist explains" texts for picking up / separating / joining parts
  src/data/bonding.js              valences, electronegativity, bond lengths & energies, molecules the builder recognises
  src/data/reactions.js            the reactions in the Reactions tab
  src/data/materials.js            what room surfaces are made of
  src/room/RoomScan.js             reads the headset's room data (planes) and tags surfaces
  src/models/Effects.js            reaction flash / glow / shockwave;  src/util/sound.js: synthesised sounds
```

three.js (r160) is loaded from jsDelivr through an import map, so there is nothing to install.
