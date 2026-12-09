// Builds the teacher guides from lessons.mjs: guide/index.html (every guide, by subject) and
// guide/<lesson>/index.html (one page per lesson). Run from the repository folder:  node tools/guides/build.mjs
// The pages are plain HTML (no scripts needed to read them), in the same look as the lessons page and checklist.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDES, SUBJECTS } from './lessons.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ICON = {
  time: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  age: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 20c.8-3.8 3.6-5.6 7-5.6s6.2 1.8 7 5.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  mode: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="7" width="19" height="10" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="12" r="1.8" fill="currentColor"/><circle cx="16" cy="12" r="1.8" fill="currentColor"/></svg>',
};

const STYLE = `
    :root {
      color-scheme: light;
      --bg: #f6f5f1; --bg-2: #ecebe5; --surface: #ffffff;
      --ink: #15171c; --ink-2: #4a4f5c; --ink-3: #7a8090;
      --line: rgba(21, 23, 28, 0.1); --line-2: rgba(21, 23, 28, 0.18);
      --brand: #2f4bd8; --good: #047857;
      --shadow: 0 1px 2px rgba(20, 24, 40, 0.05), 0 8px 24px rgba(20, 24, 40, 0.06);
      --serif: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", "Noto Serif", Georgia, serif;
      --sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    }
    :root[data-theme="dark"] {
      color-scheme: dark;
      --bg: #0e1015; --bg-2: #151821; --surface: #171a23;
      --ink: #eef0f5; --ink-2: #b7bdcc; --ink-3: #8a91a3;
      --line: rgba(255, 255, 255, 0.08); --line-2: rgba(255, 255, 255, 0.16);
      --brand: #8ea2ff; --good: #34d399;
      --shadow: 0 1px 2px rgba(0, 0, 0, 0.3), 0 8px 24px rgba(0, 0, 0, 0.25);
    }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.6 var(--sans); -webkit-font-smoothing: antialiased; }
    a { color: inherit; }
    img { max-width: 100%; height: auto; display: block; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 0 24px; }
    .top { position: sticky; top: 0; z-index: 10; background: color-mix(in srgb, var(--bg) 82%, transparent); backdrop-filter: saturate(1.4) blur(14px); -webkit-backdrop-filter: saturate(1.4) blur(14px); border-bottom: 1px solid var(--line); }
    .top .wrap { display: flex; align-items: center; gap: 18px; height: 64px; }
    .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; font: 600 21px/1 var(--serif); letter-spacing: -0.01em; }
    .brand svg { width: 30px; height: 30px; }
    .top nav { display: flex; gap: 22px; margin-left: auto; }
    .top nav a { text-decoration: none; color: var(--ink-2); font-size: 15px; }
    .top nav a:hover, .top nav a[aria-current] { color: var(--ink); }
    .theme { width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--line-2); background: var(--surface); color: var(--ink); display: grid; place-items: center; cursor: pointer; }
    .theme svg { width: 18px; height: 18px; }
    .theme .moon { display: none; }
    :root[data-theme="dark"] .theme .sun { display: none; }
    :root[data-theme="dark"] .theme .moon { display: block; }
    .eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-3); text-decoration: none; }
    .eyebrow::before { content: ""; width: 22px; height: 1px; background: currentColor; }
    h1 { font: 500 clamp(38px, 5.4vw, 62px)/1.04 var(--serif); letter-spacing: -0.025em; margin: 14px 0 16px; }
    h1 em { font-style: italic; color: var(--brand); }
    h2 { font: 500 28px/1.15 var(--serif); letter-spacing: -0.015em; margin: 0 0 14px; }
    .lede { font-size: 18px; color: var(--ink-2); margin: 0; max-width: 38em; }
    .meta { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 18px 0 0; font-size: 14px; font-weight: 600; color: var(--ink-3); }
    .meta span { display: inline-flex; align-items: center; gap: 6px; }
    .meta svg { width: 16px; height: 16px; flex: none; }
    .btns { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 24px; }
    .btn { display: inline-flex; align-items: center; padding: 11px 20px; border-radius: 999px; font: 600 14px var(--sans); text-decoration: none; border: 1px solid var(--line-2); color: var(--ink); background: var(--surface); }
    .btn.primary { background: var(--ink); color: var(--bg); border-color: var(--ink); }
    .btn:hover { transform: translateY(-1px); }
    .hero { display: grid; grid-template-columns: 1.05fr 1fr; gap: 40px; align-items: center; padding: 52px 0 40px; }
    .hero img { width: 100%; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 20px; box-shadow: var(--shadow); background: var(--bg-2); }
    section.part { padding: 34px 0; border-top: 1px solid var(--line); }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
    ul.aims { list-style: none; padding: 0; margin: 0; }
    ul.aims li { position: relative; padding-left: 30px; margin: 10px 0; color: var(--ink-2); }
    ul.aims li::before { content: ""; position: absolute; left: 2px; top: 0.5em; width: 14px; height: 8px; border-left: 2.5px solid var(--good); border-bottom: 2.5px solid var(--good); transform: rotate(-45deg); }
    ol.steps { list-style: none; counter-reset: s; padding: 0; margin: 0; display: grid; gap: 12px; }
    ol.steps li { counter-increment: s; position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 16px 18px 16px 62px; color: var(--ink-2); box-shadow: var(--shadow); }
    ol.steps li::before { content: counter(s); position: absolute; left: 18px; top: 16px; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: var(--brand); color: var(--surface); font: 700 14px var(--sans); }
    ol.steps b { display: block; color: var(--ink); font: 600 16px var(--sans); margin-bottom: 2px; }
    ul.tips { padding-left: 1.2em; margin: 0; }
    ul.tips li { margin: 8px 0; color: var(--ink-2); }
    .pager { display: flex; justify-content: space-between; gap: 16px; padding: 30px 0; border-top: 1px solid var(--line); }
    .pager a { text-decoration: none; display: flex; flex-direction: column; font-size: 13px; color: var(--ink-3); }
    .pager a b { font: 500 20px/1.2 var(--serif); color: var(--ink); }
    .pager a.next { text-align: right; margin-left: auto; }
    .subject { padding: 30px 0 10px; border-top: 1px solid var(--line); }
    .subject h2 { margin-bottom: 18px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 18px; }
    .card { display: flex; flex-direction: column; text-decoration: none; background: var(--surface); border: 1px solid var(--line); border-radius: 18px; overflow: hidden; box-shadow: var(--shadow); transition: transform 0.2s; }
    .card:hover, .card:focus-visible { transform: translateY(-3px); }
    .card img { aspect-ratio: 16 / 10; object-fit: cover; background: var(--bg-2); }
    .card span.body { padding: 16px 18px 18px; display: flex; flex-direction: column; flex: 1; }
    .card h3 { font: 500 22px/1.2 var(--serif); margin: 0 0 6px; }
    .card p { margin: 0; font-size: 14px; color: var(--ink-2); }
    .card .meta { margin-top: 12px; font-size: 13px; }
    .card .more { margin-top: auto; padding-top: 14px; font-size: 14px; font-weight: 600; color: var(--brand); }
    .card .more::after { content: " →"; }
    footer { margin-top: 30px; border-top: 1px solid var(--line); padding: 28px 0 44px; color: var(--ink-3); font-size: 13px; }
    @media (max-width: 820px) {
      .hero, .cols { grid-template-columns: 1fr; gap: 26px; }
      .hero { padding-top: 34px; }
    }
    @media (max-width: 700px) {
      .top nav { display: none; }
      .theme { margin-left: auto; }
    }
    @media (prefers-reduced-motion: reduce) { .card, .btn { transition: none; } .btn:hover { transform: none; } }`;

function page({ title, description, up, current, body }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="icon" href="${up}assets/icon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="${up}assets/icon-180.png">
  <meta name="theme-color" content="#f6f5f1">
  <script>
    // the chosen theme (shared with the lessons page), before anything is drawn
    document.documentElement.dataset.theme = 'dark'; try { const t = localStorage.getItem('webxr-classes:theme'); if (t) document.documentElement.dataset.theme = t; } catch {}
  </script>
  <style>${STYLE}
  </style>
</head>
<body>
  <!-- Made by tools/guides/build.mjs from tools/guides/lessons.mjs: edit those, not this page. -->
  <header class="top">
    <div class="wrap">
      <a class="brand" href="${up}" aria-label="WebXR Library: back to the lessons">
        <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="10" width="28" height="15" rx="6" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="10.5" cy="17.5" r="3.2" fill="currentColor"/><circle cx="21.5" cy="17.5" r="3.2" fill="currentColor"/><path d="M13.5 25c1-2.3 4-2.3 5 0" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M16 2 28 6.5 16 11 4 6.5z" fill="var(--brand)"/></svg>
        WebXR Library
      </a>
      <nav aria-label="Site"><a href="${up}#lessons">Lessons</a><a href="${up}guide/"${current === 'guide' ? ' aria-current="page"' : ''}>Teacher Guides</a><a href="${up}help/"${current === 'help' ? ' aria-current="page"' : ''}>Help</a></nav>
      <button class="theme" id="theme" type="button" aria-label="Switch between light and dark">
        <svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>
        <svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>
      </button>
    </div>
  </header>
  <main class="wrap">
${body}
  </main>
  <footer>
    <div class="wrap"><b>WebXR Library</b> · Immersive lessons that run in the browser. Models and scans are credited in each lesson’s CREDITS.md.</div>
  </footer>
  <script>
    document.getElementById('theme').onclick = () => {
      const r = document.documentElement;
      r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('webxr-classes:theme', r.dataset.theme); } catch {}
    };
  </script>
</body>
</html>
`;
}

// the same for every lesson that can be shared: how to run it with a class
const CLASS = `
    <section class="part cols" aria-label="Running it with a class">
      <div>
        <h2>Running It With a Class</h2>
        <ol class="steps">
          <li><b>Start the Class Session</b>Open the lesson and choose Start a Class Session. The lesson shows a six-character class code and who has joined.</li>
          <li><b>Students Join With the Code</b>Students type the code and their name into Joining a Class? at the top of the lessons page. They are taken straight into this lesson and press Enter. When you choose My Bench, each student sees your bench, live, behind their own.</li>
          <li><b>Lead From the Teacher Menu</b>The Lesson tab sets the activity for everyone, and the Board tab chooses what stands behind every bench: nothing at the start, the class board or your own bench, live. The Students tab shows progress, can show one student’s work to everyone and can close the class once everyone is in; the Class tab holds the class tools.</li>
        </ol>
      </div>
      <div>
        <h2>Class Tools</h2>
        <ul class="tips">
          <li><b>Pause the Class</b> dims every student’s view and pauses their controls while you explain something. Resume the Class brings everything back.</li>
          <li><b>Watch My Bench</b> brings your bench in front of every student, in place of their own, until you press it again. While a student’s work is shown, it reads Watch This Bench.</li>
          <li><b>Timer</b> counts down one, two, five or ten minutes near the top of everyone’s view, with a chime at the end.</li>
          <li><b>Close the Class</b> (Students tab) turns away anyone new once everyone is in; students already in the class can still rejoin, and you are told if someone is turned away. <b>Remove</b> takes a headset out of the class.</li>
          <li>Class codes have six characters and cannot be guessed, and students never need to sign in to anything.</li>
          <li>A headset that sleeps or loses the Wi-Fi rejoins by itself and keeps its work. Students who join late receive the current settings, pause and timer at once.</li>
          <li>Students can use their hands instead of controllers: pinch or close a hand to pick things up and touch a button to press it. Turning a palm towards the face shows two buttons for hiding the menus and moving the lab.</li>
        </ul>
      </div>
    </section>
`;

const meta = (g) => `<div class="meta"><span>${ICON.mode}${esc(g.mode)}</span></div>`; // (no times or ages: not ours to claim before the lessons are approved)

// one page per lesson, in the same order as the lessons page
GUIDES.forEach((g, i) => {
  const prev = GUIDES[i - 1];
  const next = GUIDES[i + 1];
  const body = `    <div class="hero">
      <div>
        <a class="eyebrow" href="../../#${g.subject}">Teacher Guide · ${esc(SUBJECTS[g.subject])}</a>
        <h1>${esc(g.title)}</h1>
        <p class="lede">${esc(g.intro)}</p>
        ${meta(g)}
        <div class="btns">
          <a class="btn primary" href="../../lessons/${g.id}/">Open Lesson</a>
        </div>
      </div>
      <img src="../../assets/lessons/${g.id}.webp" alt="The ${esc(g.title)} lesson" width="960" height="600">
    </div>

    <section class="part cols" aria-label="Aims and tips">
      <div>
        <h2>Learning Aims</h2>
        <p class="note" style="margin:-6px 0 6px;color:var(--ink-3);font-size:15px">By the end of the lesson, students will be able to:</p>
        <ul class="aims">
${g.aims.map((a) => `          <li>${esc(a)}</li>`).join('\n')}
        </ul>
      </div>
      <div>
        <h2>Teaching Tips</h2>
        <ul class="tips">
${g.tips.map((t) => `          <li>${esc(t)}</li>`).join('\n')}
        </ul>
      </div>
    </section>

    <section class="part" aria-labelledby="flow">
      <h2 id="flow">How the Lesson Runs</h2>
      <ol class="steps">
${g.steps.map(([n, t]) => `        <li><b>${esc(n)}</b>${esc(t)}</li>`).join('\n')}
      </ol>
      <p style="color:var(--ink-3);font-size:14px;margin:16px 0 0">In a class session, the teacher chooses the activity and level for the whole class from the Teacher Menu.</p>
    </section>
${/virtual reality/i.test(g.mode) ? '' : g.id === 'reef-dive' ? CLASS.replace('When you choose My Bench, each student sees your bench, live, behind their own.', 'Each student’s reef appears around them, and your settings reach everyone.').replace(', and the Board tab chooses what stands behind every bench: nothing at the start, the class board or your own bench, live.', '.').replace(' and can show one student’s work to everyone', '') : g.id === 'bounce-lab' ? CLASS.replace('When you choose My Bench, each student sees your bench, live, behind their own.', 'When you choose My Bench, each student sees your drop station, live and at real size, on the floor beyond their own.').replace('your own bench, live', 'your own drop station, live') : CLASS}
    <nav class="pager" aria-label="Other guides">
      ${prev ? `<a href="../${prev.id}/">Previous guide<b>${esc(prev.title)}</b></a>` : ''}
      ${next ? `<a class="next" href="../${next.id}/">Next guide<b>${esc(next.title)}</b></a>` : `<a class="next" href="../">All guides<b>Teacher Guides</b></a>`}
    </nav>`;
  const dir = join(ROOT, 'guide', g.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), page({ title: `${g.title}: Teacher Guide · WebXR Library`, description: g.intro, up: '../../', current: '', body }));
});

// the list of every guide
const groups = Object.entries(SUBJECTS).map(([id, name]) => {
  const list = GUIDES.filter((g) => g.subject === id);
  if (!list.length) return '';
  return `    <section class="subject" id="${id}">
      <h2>${esc(name)}</h2>
      <div class="grid">
${list.map((g) => `        <a class="card" href="${g.id}/">
          <img src="../assets/lessons/${g.id}.webp" alt="" loading="lazy" width="960" height="600">
          <span class="body"><h3>${esc(g.title)}</h3><p>${esc(g.intro)}</p>${meta(g)}<span class="more">Read the Guide</span></span>
        </a>`).join('\n')}
      </div>
    </section>`;
}).join('\n');
const index = `    <div style="padding:52px 0 30px">
      <span class="eyebrow">For Teachers</span>
      <h1>Teacher <em>Guides</em></h1>
      <p class="lede">A guide for every lesson in the library, setting out its learning aims, how each activity runs and practical tips for teaching it with a class.</p>
    </div>
    <section class="part cols" aria-label="Before a shared lesson" style="padding-top:0">
      <div>
        <h2>Before a Shared Lesson</h2>
        <ul class="tips">
          <li>Open the lesson once on a headset before class, so you know where everything is.</li>
          <li>Charge the headsets and switch them on before the lesson.</li>
        </ul>
      </div>
      <div>
        <h2>During the Lesson</h2>
        <ul class="tips">
          <li>Students join with the six-character code at the top of the lessons page.</li>
          <li>The Teacher Menu’s Class tab can pause the class, bring your bench in front of every student (Watch My Bench) and run a timer.</li>
          <li>Once everyone has joined, Close the Class (Students tab) keeps anyone else out.</li>
          <li>A headset that drops out rejoins by itself, so there is no need to restart the session.</li>
        </ul>
      </div>
    </section>
${groups}`;
mkdirSync(join(ROOT, 'guide'), { recursive: true });
writeFileSync(join(ROOT, 'guide', 'index.html'), page({ title: 'Teacher Guides · WebXR Library', description: 'Learning aims, lesson structure and teaching tips for every WebXR Library lesson.', up: '../', current: 'guide', body: index }));
console.log(`${GUIDES.length} guides written`);

// the help page: the basics for anyone who is not sure what to do (linked from the lessons page)
const help = `    <div style="padding:52px 0 30px">
      <span class="eyebrow">Help</span>
      <h1>Not Sure <em>What to Do?</em></h1>
      <p class="lede">Everything you need to get started, find your way around a lesson and leave when you have finished. If something here is missing, tell the person who gave you the link.</p>
      <div class="btns">
        <a class="btn primary" href="../#lessons">Back to the Lessons</a>
        <a class="btn" href="../guide/">Teacher Guides</a>
      </div>
    </div>

    <section class="part" aria-labelledby="start">
      <h2 id="start">Getting Started</h2>
      <ol class="steps">
        <li><b>Open the Library</b>Visit the lessons page in the Meta Quest Browser, or on any computer. There is nothing to install.</li>
        <li><b>Choose a Lesson</b>Choose a lesson, then Open Independently to work on your own, or Start a Class Session to lead a class. Students who are joining a class type the code and their name at the top of the lessons page instead.</li>
        <li><b>Enter the Lesson</b>On the lesson’s start screen, press Enter Mixed Reality (Enter VR in Hiroshima), then put on the headset. The lab appears in front of you. On a computer, press Explore on Screen.</li>
      </ol>
    </section>

    <section class="part cols" aria-label="Finding your way around">
      <div>
        <h2>With Controllers</h2>
        <ul class="tips">
          <li>Point at a button or a part and pull the trigger to press it or pick it up.</li>
          <li>Squeeze the grip on empty space to move the whole lab. Bring Lab to Me, in Settings, puts it back in front of you.</li>
          <li>Press B on the right controller to hide or show every menu.</li>
          <li>To scroll a long panel, point at it and use the thumbstick.</li>
        </ul>
        <h2 style="margin-top:28px">On a Computer</h2>
        <ul class="tips">
          <li>Drag with the mouse to turn the view, use the wheel to zoom, and click to press or pick things up. Reset View, in Settings, brings the lab back.</li>
          <li>In Hiroshima, walk with W A S D and drag to look around.</li>
        </ul>
      </div>
      <div>
        <h2>With Bare Hands</h2>
        <ul class="tips">
          <li>Pinch to point, press and pick things up. Close your hand round something to grab it, and open your hand to let go.</li>
          <li>Turn a palm towards your face to show two round buttons. Touch them with your other hand: Menus hides or shows every panel, and Move lets you move the whole lab.</li>
        </ul>
        <h2 style="margin-top:28px">Settings</h2>
        <ul class="tips">
          <li>Under the lesson’s panel are small buttons: Help, Settings and Leave Lesson (and Class, when you are in a class). Each opens one card in front of you; close it to go back to the lab. Settings holds Bring Lab to Me, Seated, Voice and Sound. Help (or Activity, in lessons with questions and quizzes) opens what used to be the panel on the right.</li>
        </ul>
      </div>
    </section>

    <section class="part" aria-labelledby="leave">
      <h2 id="leave">Leaving a Lesson</h2>
      <ol class="steps">
        <li><b>Find Leave Lesson</b>It is the last small button under the lesson’s panel.</li>
        <li><b>Choose How to Leave</b>Leave Lesson returns to the lessons page: press it twice, so nobody leaves by accident. In a headset, Exit Headset View (in Settings) takes the headset view off and keeps you on the lesson’s page, so you can enter again.</li>
      </ol>
      <p style="color:var(--ink-3);font-size:14px;margin:16px 0 0">The Meta button on the right controller also opens the Quest menu at any time. If your teacher has locked the menus for the class, ask them to unlock them or to close the lesson.</p>
    </section>

    <section class="part" aria-labelledby="class">
      <h2 id="class">Teaching a Class</h2>
      <p class="lede" style="font-size:16px">Choose Start a Class Session in the lesson and share the six-character code with the class. Students enter it at the top of the lessons page, with their name. You lead from the Teacher menu: choose the activity for everyone, pause the class, start a timer and see who has joined. Every teacher guide explains how its lesson runs.</p>
      <div class="btns"><a class="btn primary" href="../guide/">Read the Teacher Guides</a></div>
    </section>`;
mkdirSync(join(ROOT, 'help'), { recursive: true });
writeFileSync(join(ROOT, 'help', 'index.html'), page({ title: 'Help · WebXR Library', description: 'How to get started, find your way around a lesson and leave it, in a headset or on a computer.', up: '../', current: 'help', body: help }));

// every page gets the site's security rule again (tools/security/csp.mjs)
await import('../security/csp.mjs');
