# Inspired Metaverse School: notes for Claude Code

Read this first. It holds the project's rules, not personal details. Then read PROJECT-STATE.md (where things stand, what is
untested, the backlog). Deeper reference: README.md (features), HANDOVER.md (moving the project, licences, security),
CREDITS.md files beside any third-party asset.

## What this is
- A static website of WebXR lessons (Meta Quest browser, mixed reality; Hiroshima is VR; Reef Dive is a reef around the student).
  No build step, no server of our own, no accounts, no secrets. Live site: https://jpinspired.github.io/WebXRProjects/
- three.js 0.161 is kept in `shared/vendor/three/` (never load code from an outside host). Lessons live in `lessons/<name>/`,
  shared code in `shared/` (LessonApp.js is the base class every lesson extends).
- Teacher guides are generated: edit `tools/guides/lessons.mjs` (and `build.mjs`), then `node tools/guides/build.mjs`.

## The person you work for
- Not a programmer: do every technical step yourself, explain results in plain words, never ask them to run commands.
- Challenge requests that look unclear or risky and ask when unsure (one clear question beats a guess); explain how things work.
- For lesson requests from schools, build the lesson. Headset counts, age suitability and content approval are the school's concern.
- Teachers and students are not technical: anything they must do should take one tap. Teachers assume it is broken when it is not obvious.

## Publishing (standing rule)
1. Tag a restore point before risky work (`vX.Y`, annotated) and make an offline `git bundle` in `Documents/WebXR-Backups/`.
2. When something is finished and tested, push it to `main` without asking, then wait for the deploy
   (`gh run list -R JPInspired/WebXRProjects --workflow pages.yml`) and check the live site.
   Then keep the company master copy current: `git push corporate main --tags` (Inspired-Education-Group/Inspired-VR, private).
3. Commit as the company account's no-reply identity, never a personal email:
   `git -c user.name=JPInspired -c user.email=351588370+JPInspired@users.noreply.github.com commit ...`
4. `main` is protected (no force-push, no deletion); only GitHub-made, SHA-pinned actions may run; an hourly watchdog
   compares the live site with the repo. Do not weaken any of this.
5. Large or risky features get a switch (e.g. `CLASS_COPY.enabled`, `?simple`-style) so they can be turned off.

## Security rules (see HANDOVER.md "Security")
- No code, fonts or data from outside hosts. After changing any inline `<script>` in a page, run `node tools/security/csp.mjs`.
- Never trust anything from another headset: check and clean it (names: `shared/net/name.js`, 3 to 12 safe characters, no rude words: `shared/net/rudeWords.js`).
- Teacher powers come only from the teacher's key (`shared/net/teacherKey.js`); the class code is made from that key. Never add a
  way to gain teacher powers from the address or from a claim.
- Class codes are 6 characters from secure random numbers. Students never sign in to anything.
- Every new model, texture or sound records its source and licence in a `CREDITS.md`; CC0 or own work only unless the owner agrees.

- Lesson ratings (since 15 Dec 2026): only a verified class teacher (`isAdmin`) is asked, on the first press of Leave Lesson. The rating (lesson, stars 0 to 5, date) is encrypted to the owner's public key (`shared/feedback/`) and sent through the Nostr relays; nothing is stored on the device and nothing identifies the sender. The owner reads them with `node tools/feedback/read.mjs`; the private key stays in `Documents/InspiredXR/Feedback/` and is never committed. Students are not asked (children's data). The owner's page is `ratings/` (unlinked, noindex): choose the private key file and it decrypts in the browser. The star averages on the lesson cards come from `assets/ratings.json`, made by `node tools/feedback/publish.mjs` (only lessons with 3 or more ratings), then committed.

## Writing style (site copy: pages, cards, guides, in-lesson text)
- British spelling; Title Case headings with no full stop; calm sentences about "students" and "the class".
- Formal, educational wording in everything people read: no casual or colloquial phrasing (for example "around", not "round").
- No contractions, no exclamation marks, no emoji; short buttons such as Open Lesson, Read the Guide.
- Greek text (Hiroshima) is written by us and needs a Greek speaker's check.

## Quality bar
- Models and textures must look realistic, not like plasticine or rough drafts: the owner repeatedly asks for more polish.
- Polish rounds cover every lesson, Reef Dive included. Hintze Hall was removed (still in git history).
- Headset performance matters: reuse scratch objects in per-frame code, `dispose()` what you remove (`shared/util/dispose.js`),
  keep draw calls and triangles low (instancing, merged geometry).

## How class sessions work (since 26 Nov 2026)
- No room alignment: each headset puts the lesson in front of its wearer. The same-room code is switched off, not deleted.
- The teacher's bench is copied live behind each student's own (`shared/net/LabMirror.js`, `CLASS_COPY`); the teacher chooses
  Nothing / Class Board / My Bench. Classmates' benches are hidden. Show One Student's Work, Watch My Bench, Close the Class
  and Remove are in the Teacher menu. Reconnection is automatic. A lesson that has no bench shares the teacher's moment instead.
- Joining: code + name at the top of the lessons page, then one Enter button.

## Testing
- Node is portable: `export PATH="$LOCALAPPDATA/node-portable/node-v26.13.0-win-x64:$PATH"`.
- Serve the folder with any static server and drive it with puppeteer-core and Chrome (SwiftShader args
  `--use-angle=swiftshader --enable-unsafe-swiftshader`). `tools/lesson-images/` has the capture and share-picture tools.
- Two devices in one browser: teacher `?session=CODE&net=local&host=1`, student an iframe with `?session=CODE&net=local`;
  allow ~50 s to connect on the slow test machine. Screenshots are on a software renderer, so they look rougher than a headset.
- The owner tests on real Quest headsets; their test guide numbering is the reference when they report results.

## Habits that avoid mistakes
- Write edit scripts to a `.cjs` file and run it (backticks inside bash double quotes run as commands); throw if a text to replace is missing.
- Files use CRLF on this PC: normalise when matching text, restore when saving.
- Read a file before editing it. Check `git status` before committing so unrelated files are not swept in.
- Do not touch lessons you were not asked to change; say clearly what was and was not changed.
- Keep this file near 200 lines; update it when a rule changes, and keep personal details out (it is public).
- Never link or redirect to another website. Every page change goes through `goSameSite()` (`shared/util/nav.js`), which refuses any
  address outside this site; do not add external links to pages (credits stay in the CREDITS.md files).

## No fallbacks, no backwards compatibility (owner's rule, 3 Dec 2026)
- When adding or changing a feature, replace the old way completely. Do not keep the old code path, an "older name" alias, a legacy
  option, a "just in case" fallback or a compatibility shim. Delete what the change makes unused (functions, parameters, switches, styles,
  imports, comments about the old way), so nothing broken or unused is left behind.
- If something can genuinely fail (a network call, a device feature), say so to the user and handle the failure openly (a clear message),
  rather than silently falling back to a second implementation.
- Before finishing a change, search for what it left unused (`git grep` the old names) and remove it.

## Waiting for things: events, not polling (owner's rule, 3 Dec 2026)
- Never wait with a sleep loop that checks again and again (`for … sleep`, repeated `gh run list`). Start the waiting command in the
  background so its finish is reported as an event: e.g. `gh run watch <run-id> --exit-status` for a deploy, a background test run,
  or the Monitor tool for a condition. Carry on with other work, or stop, until the notification arrives.
- In the site's own code, prefer reacting to events (messages, `visibilitychange`, `online`, XR session events) over timers that ask
  repeatedly; keep a timer only where nothing can announce the change, and say why in a comment.
