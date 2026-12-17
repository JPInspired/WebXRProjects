# Project State and Next Steps (17 December 2026)

For whoever carries the project on, and for any new Claude Code session. Read `CLAUDE.md` first (the rules), then this
file (where things stand), then `HANDOVER.md` (moving, licences, security) and `README.md` (every feature). Restore point
for this state: tag `v3.4`.

## What this is

Inspired Metaverse School: 23 hands-on WebXR lessons (Meta Quest browser, mixed reality) for Inspired Education Group,
run from one static website. No build step, no server of our own, no accounts, no secrets in the repository. The owner is
not a programmer and the teachers who present the lessons are not technical: anything they must do should take one tap.

Lessons (`lessons/`): acid-lab, art-gallery, atomic-models, bounce-lab, cell-explorer, circular-lab, enzyme-lab, heart-lab,
hiroshima, kinematics-lab, kinetics-lab, lithium-lab, microscope-lab, organs-lab, osmosis-lab, pc-builder, pendulum-lab,
pilot-tutorial, radiation-lab, reef-dive, solar-system, voltaic-lab, waves-lab. All extend `shared/LessonApp.js`.

## Starting a session on a new computer

1. Clone the repository (with tags). Install nothing: `node` is only needed for the tools in `tools/`.
2. `CLAUDE.md` holds the working rules (publishing, security, writing style, testing habits). Follow them exactly.
3. Where the code is published: the live site is deployed by GitHub Actions from the **public** repository
   `JPInspired/WebXRProjects` (GitHub Pages, https://jpinspired.github.io/WebXRProjects/). The company repository
   `Inspired-Education-Group/Inspired-VR` is the private master copy (full history and tags). Push to both after every
   finished change: `git push origin main` (deploys) and `git push corporate main` (keeps the master copy current). The
   Pages workflow only runs in a public repository.
4. Commit with the company no-reply identity, never a personal email (see `CLAUDE.md`, Publishing).
5. After a push, wait for the deploy (`gh run watch <id> --exit-status`) and check the live site.

## What was built in November and December 2026 (where to look)

- **Menus (9 and 14 December).** One panel with a bar along the bottom (Class for sessions, Help or Activity, Settings, Leave
  Lesson); each opens one card in front of the user. Styled like the website, day and night themes. `shared/LessonApp.js`,
  `shared/ui/`. Do not bring back floating side panels.
- **Class quiz (9 and 10 December).** `shared/quiz/` (engine, console, student view); the teacher runs it from a laptop.
  Fast or Calm mode, multiple choice and true or false, pools of owner-approved questions in each lesson's
  `src/data/quiz.js`, teacher-made quiz files, solo mode for students. About 100 questions reviewed across six lessons.
  Hiroshima has no quiz on purpose. A quiz builder page for teachers is not built yet.
- **Lesson star rating (15 December).** Only a verified class teacher (`isAdmin`) is asked, on the first press of Leave
  Lesson. The rating is encrypted in the browser to the owner's public key and sent through the Nostr relays
  (`shared/feedback/rating.js`); nothing is stored on the device and nothing identifies the sender. The owner reads the
  ratings on the unlisted page `ratings/` (choose the private key file; it decrypts in the browser) or with
  `node tools/feedback/read.mjs`. **The private key (`private-key.jwk`) is NOT in the repository**: it is kept by the
  owner. Without it, ratings cannot be read; a new key pair means replacing `shared/feedback/publicKey.js`. The star
  averages on the lesson cards come from `assets/ratings.json`, produced by `node tools/feedback/publish.mjs` (only
  lessons with three or more ratings), then committed. Anyone can send a fake rating (the public key is public): add proof
  of teacher status before the averages are shown to parents or schools.
- **Recorded expert answers (15 December, pilot).** `playVoiceOver()` in `shared/LessonApp.js` plays a sound file when Voice
  is on, in place of the computer voice. Done for cell-explorer, waves-lab, pendulum-lab and voltaic-lab
  (`lessons/<name>/audio/<questionId>.mp3`, generated with ElevenLabs text to speech, British English voices Alice and
  Daniel, recorded in each lesson's `CREDITS.md`). The other 14 lessons with an "Ask the expert" button keep the browser's
  computer voice; about 108 answers remain (about 27,000 characters). **Paused until colleagues give feedback on the
  voices**, and until the owner confirms the ElevenLabs plan covers use in schools. Wire a lesson by replacing its
  `this.say(ANSWERS[qid])` in `ask(qid)` with `this.playVoiceOver(new URL(`../audio/${qid}.mp3`, import.meta.url))`; write
  the spoken script with numbers and symbols spelled out.
- **Website (11 to 17 December).** New look (Print Studio by day, Dusk Observatory by night), the school name and logo,
  Book Lesson links on every card, sharp animated hover pictures (`assets/lessons/`, made by `tools/lesson-images/`), a 3D
  showcase at the top (`home/hero.js`): 12 objects that rock on the X and Z axes only, never turn, with two arrows to step
  through them. Lesson counts are never written on public pages (more lessons are added over time).
- **Pilot Tutorial and Help page (9 and 14 December).** A practice lesson for teachers (`lessons/pilot-tutorial`) and the
  Help page (`help/`, generated by `tools/guides/build.mjs`). A one-page feedback sheet exists for colleagues.
- **Hiroshima (26 November to 14 December).** Detailed streets, crowd of instanced skinned people (Microsoft Rocketbox,
  MIT, and the owner's own MakeHuman exports), recorded sound, five moments. Handle with care. The Greek text needs a Greek
  speaker's check. Frame rate on a Quest is unconfirmed; the owner also judges it on a laptop with Intel Arc graphics, so ask
  which device a report is from. No synthetic background sound: a real recording or silence.
- **Security.** Protected `main`, strict content security policy (`node tools/security/csp.mjs` after changing an inline
  script), teacher key, safe names, hourly watchdog. See `HANDOVER.md`, Security.

## Not yet tested on a headset

New menus (readability, glare, pressing the bottom words), the Pilot Tutorial, the rating card at Leave Lesson, the recorded
voices, Hiroshima's frame rate, and whether the longer question labels from the wording pass fit their buttons (for example
"Why does a ping-pong ball behave differently?"). The owner tests on real Quest headsets; screenshots here come from a
software renderer and look rougher.

## Backlog (owner's decisions pending or parked)

- Quiz builder for teachers (a simple form that saves a quiz file the class quiz can open).
- A connection check screen for school networks (the earlier Network Check page exists; this would explain results in plain words).
- Hiroshima: Greek check, quiz decision, review sheet for its sensitive scenes, frame-rate work after a headset reading.
- Voice recordings for the other 14 lessons (see above); a routine for publishing rating averages (manual today).
- Website: dark-mode logo, a final hero line, real classroom photos; the repository rename to match the school name is undecided (it would break the old address unless a redirect repository is made).
- Licences to settle before commercial use: the project's own licence is not chosen; Reef Dive hammerhead and manta ray are
  non-commercial and must be replaced; the parrotfish needs the new owner's permission (see `HANDOVER.md`).
- Same-network only: classes across different office networks need a relay server (tested and rolled back on 11 December).

## Working with the owner

Challenge unclear or risky requests and ask one clear question; explain in plain words; do every technical step yourself.
Write formally and educationally (British spelling, Title Case headings, no contractions or exclamation marks). Replace old
code completely (no fallbacks). Everything must be free: no paid services or accounts unless the owner agrees. Never contact
teachers or schools directly. Do not link to other websites from the pages.

## Kept outside the repository (ask the owner)

Offline backups (git bundles), the rating private key, design and test documents, 3D working files (Blender, MakeHuman
exports, Rocketbox stills), the Hiroshima review sheet, quiz question drafts, the colleague feedback sheet, and the Edge Preview
project (separate repositories). None of these is needed to run or deploy the site.
