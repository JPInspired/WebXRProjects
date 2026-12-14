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

const style = (up) => `
    /* The look is shared with the lessons page: Print Studio by day, Dusk Observatory by night. */
    @font-face { font-family: "Roboto"; font-weight: 400; font-display: swap; src: url("${up}assets/fonts/roboto-400.woff2") format("woff2"); }
    @font-face { font-family: "Roboto"; font-weight: 500; font-display: swap; src: url("${up}assets/fonts/roboto-500.woff2") format("woff2"); }
    @font-face { font-family: "Roboto"; font-weight: 700; font-display: swap; src: url("${up}assets/fonts/roboto-700.woff2") format("woff2"); }
    @font-face { font-family: "Source Serif 4"; font-weight: 200 900; font-display: swap; src: url("${up}assets/fonts/source-serif-4.woff2") format("woff2"); }
    :root {
      color-scheme: light;
      --bg: #f4f0e8; --bg-2: #ebe5d8; --surface: #ffffff;
      --ink: #122147; --ink-2: #3d4766; --ink-3: #596282;
      --line: rgba(18, 33, 71, 0.16); --line-2: #122147;
      --brand: #d9402a; --brand-text: #bd341e; --good: #2f7a4a; --shade: #122147;
      --mark: linear-gradient(transparent 62%, rgba(217, 64, 42, 0.36) 62%, rgba(217, 64, 42, 0.36) 92%, transparent 92%);
      --mark-ink: var(--ink);
      --serif: "Source Serif 4", Georgia, "Times New Roman", serif;
      --sans: Roboto, system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Arial, sans-serif;
    }
    :root[data-theme="dark"] {
      color-scheme: dark;
      --bg: #0a1128; --bg-2: #0e1733; --surface: #111c3d;
      --ink: #f1e9d6; --ink-2: #c4c2c4; --ink-3: #9aa0b6;
      --line: rgba(241, 233, 214, 0.16); --line-2: rgba(241, 233, 214, 0.34);
      --brand: #f2a93b; --brand-text: #f2a93b; --good: #72d39b; --shade: #f2a93b;
      --mark: none; --mark-ink: #f2a93b;
    }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.6 var(--sans); -webkit-font-smoothing: antialiased; }
    a { color: inherit; }
    img { max-width: 100%; height: auto; display: block; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 0 24px; }
    .top { position: sticky; top: 0; z-index: 10; background: var(--bg); border-bottom: 2px solid var(--line-2); }
    .top .wrap { display: flex; align-items: center; gap: 18px; height: 64px; }
    .brand { display: flex; align-items: center; text-decoration: none; }
    .logo { display: block; height: 44px; aspect-ratio: 640 / 174; background: url("${up}assets/logo/logo-light.webp") left center / contain no-repeat; }
    :root[data-theme="dark"] .logo { background-image: url("${up}assets/logo/logo-dark.webp"); }
    @media (prefers-color-scheme: dark) { :root:not([data-theme]) .logo { background-image: url("${up}assets/logo/logo-dark.webp"); } }
    .top nav { display: flex; gap: 24px; margin-left: auto; }
    .top nav a { text-decoration: none; color: var(--ink-2); font-size: 15px; font-weight: 500; padding: 4px 0; border-bottom: 2px solid transparent; }
    .top nav a:hover, .top nav a[aria-current] { color: var(--ink); border-bottom-color: var(--brand); }
    .theme { width: 38px; height: 38px; border-radius: 0; border: 2px solid var(--line-2); background: transparent; color: var(--ink); display: grid; place-items: center; cursor: pointer; }
    .theme:hover { background: var(--ink); color: var(--bg); }
    .theme svg { width: 18px; height: 18px; }
    .theme .moon { display: none; }
    :root[data-theme="dark"] .theme .sun { display: none; }
    :root[data-theme="dark"] .theme .moon { display: block; }
    .eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--brand-text); text-decoration: none; }
    .eyebrow::before { content: ""; width: 0; height: 0; border-left: 8px solid currentColor; border-top: 5px solid transparent; border-bottom: 5px solid transparent; }
    h1 { font: 700 clamp(40px, 5.6vw, 66px)/1.02 var(--serif); letter-spacing: -0.03em; margin: 14px 0 16px; }
    h1 em { font-style: normal; background: var(--mark); color: var(--mark-ink); padding: 0 0.04em; }
    h2 { font: 700 28px/1.15 var(--serif); letter-spacing: -0.015em; margin: 0 0 14px; }
    .lede { font-size: 18px; color: var(--ink-2); margin: 0; max-width: 38em; }
    .meta { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 18px 0 0; font-size: 14px; font-weight: 700; color: var(--ink-3); }
    .meta span { display: inline-flex; align-items: center; gap: 6px; }
    .meta svg { width: 16px; height: 16px; flex: none; }
    .btns { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 24px; }
    .btn { --fill: var(--bg); --edge: var(--ink); --text: var(--ink); position: relative; isolation: isolate; display: inline-flex; align-items: center; padding: 12px 28px; font: 700 15px var(--sans); letter-spacing: 0.02em; text-decoration: none; color: var(--text); }
    .btn::before, .btn::after { content: ""; position: absolute; z-index: -1; transition: background 0.15s; }
    .btn::before { inset: 0; background: var(--edge); clip-path: polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%); }
    .btn::after { inset: 2px; background: var(--fill); clip-path: polygon(13px 0, 100% 0, calc(100% - 13px) 100%, 0 100%); }
    .btn:hover { --fill: var(--ink); --text: var(--bg); }
    .btn.primary { --fill: var(--ink); --text: var(--bg); }
    .btn.primary:hover { --fill: var(--brand); --edge: var(--brand); --text: #ffffff; }
    :root[data-theme="dark"] .btn { --edge: var(--ink-3); }
    :root[data-theme="dark"] .btn:hover { --fill: var(--ink); --edge: var(--ink); --text: var(--bg); }
    :root[data-theme="dark"] .btn.primary { --fill: var(--brand); --edge: var(--brand); --text: #1a1405; }
    :root[data-theme="dark"] .btn.primary:hover { --fill: #ffc467; --edge: #ffc467; --text: #1a1405; }
    .btn:focus-visible { outline: 2px solid var(--brand); outline-offset: 3px; }
    .hero { display: grid; grid-template-columns: 1.05fr 1fr; gap: 40px; align-items: center; padding: 52px 0 40px; }
    .hero img { width: 100%; aspect-ratio: 16 / 10; object-fit: cover; border: 2px solid var(--line-2); box-shadow: 12px 12px 0 var(--shade); background: var(--bg-2); }
    :root[data-theme="dark"] .hero img { box-shadow: none; }
    section.part { padding: 34px 0; border-top: 2px solid var(--line-2); }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
    ul.aims { list-style: none; padding: 0; margin: 0; }
    ul.aims li { position: relative; padding-left: 30px; margin: 10px 0; color: var(--ink-2); }
    ul.aims li::before { content: ""; position: absolute; left: 2px; top: 0.5em; width: 14px; height: 8px; border-left: 2.5px solid var(--good); border-bottom: 2.5px solid var(--good); transform: rotate(-45deg); }
    ol.steps { list-style: none; counter-reset: s; padding: 0; margin: 0; display: grid; gap: 14px; }
    ol.steps li { counter-increment: s; position: relative; background: var(--surface); border: 2px solid var(--line-2); padding: 16px 18px 16px 64px; color: var(--ink-2); }
    ol.steps li::before { content: counter(s); position: absolute; left: 16px; top: 16px; width: 32px; height: 32px; display: grid; place-items: center; background: var(--ink); color: var(--bg); font: 700 17px var(--serif); }
    :root[data-theme="dark"] ol.steps li::before { background: var(--brand); color: #1a1405; }
    ol.steps b { display: block; color: var(--ink); font: 700 16px var(--sans); margin-bottom: 2px; }
    ul.tips { padding-left: 1.2em; margin: 0; }
    ul.tips li { margin: 8px 0; color: var(--ink-2); }
    ul.tips li::marker { color: var(--brand-text); }
    .pager { display: flex; justify-content: space-between; gap: 16px; padding: 30px 0; border-top: 2px solid var(--line-2); }
    .pager a { text-decoration: none; display: flex; flex-direction: column; font-size: 13px; color: var(--ink-3); }
    .pager a b { font: 700 20px/1.2 var(--serif); color: var(--ink); }
    .pager a:hover b { color: var(--brand-text); }
    .pager a.next { text-align: right; margin-left: auto; }
    .subject { padding: 30px 0 10px; border-top: 2px solid var(--line-2); }
    .subject h2 { margin-bottom: 18px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 28px 24px; }
    .card { display: flex; flex-direction: column; text-decoration: none; background: var(--surface); border: 2px solid var(--line-2); box-shadow: 8px 8px 0 var(--shade); transition: transform 0.15s, box-shadow 0.15s; }
    :root[data-theme="dark"] .card { border: 1px solid var(--line-2); border-top: 3px solid var(--brand); box-shadow: none; transition: background 0.2s; }
    .card:hover, .card:focus-visible { transform: translate(4px, 4px); box-shadow: 4px 4px 0 var(--shade); }
    :root[data-theme="dark"] .card:hover, :root[data-theme="dark"] .card:focus-visible { transform: none; box-shadow: none; background: #17254f; }
    .card img { aspect-ratio: 16 / 10; object-fit: cover; background: var(--bg-2); border-bottom: 2px solid var(--line-2); }
    :root[data-theme="dark"] .card img { border-bottom: 0; }
    .card span.body { padding: 16px 18px 18px; display: flex; flex-direction: column; flex: 1; }
    .card h3 { font: 700 22px/1.2 var(--serif); margin: 0 0 6px; }
    .card p { margin: 0; font-size: 14px; color: var(--ink-2); }
    .card .meta { margin-top: 12px; font-size: 13px; }
    .card .more { margin-top: auto; padding-top: 14px; font-size: 14px; font-weight: 700; color: var(--brand-text); }
    .card .more::after { content: ""; display: inline-block; margin-left: 8px; border-left: 8px solid currentColor; border-top: 5px solid transparent; border-bottom: 5px solid transparent; vertical-align: 0.04em; }
    footer { margin-top: 30px; border-top: 2px solid var(--line-2); padding: 28px 0 44px; color: var(--ink-3); font-size: 13px; }
    footer b { color: var(--ink-2); font: 700 15px var(--serif); }
    @media (max-width: 820px) {
      .hero, .cols { grid-template-columns: 1fr; gap: 26px; }
      .hero { padding-top: 34px; }
      .hero img { box-shadow: 8px 8px 0 var(--shade); margin-right: 8px; }
      :root[data-theme="dark"] .hero img { box-shadow: none; margin-right: 0; }
    }
    @media (max-width: 700px) {
      .top nav { display: none; }
      .theme { margin-left: auto; }
      .logo { height: 36px; }
    }
    @media (prefers-reduced-motion: reduce) { .card, .btn::before, .btn::after { transition: none; } }`;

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
  <meta name="theme-color" content="#f4f0e8">
  <script>
    // the chosen theme (shared with the lessons page), before anything is drawn
    document.documentElement.dataset.theme = 'light'; try { const t = localStorage.getItem('webxr-classes:theme'); if (t) document.documentElement.dataset.theme = t; } catch {}
  </script>
  <style>${style(up)}
  </style>
</head>
<body>
  <!-- Made by tools/guides/build.mjs from tools/guides/lessons.mjs: edit those, not this page. -->
  <header class="top">
    <div class="wrap">
      <a class="brand" href="${up}" aria-label="Inspired Metaverse School: back to the lessons"><span class="logo" role="img" aria-label="Inspired Metaverse School"></span></a>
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
    <div class="wrap"><b>Inspired Metaverse School</b> · Immersive lessons that run in the browser. Models and scans are credited in each lesson’s CREDITS.md.</div>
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
  writeFileSync(join(dir, 'index.html'), page({ title: `${g.title}: Teacher Guide · Inspired Metaverse School`, description: g.intro, up: '../../', current: '', body }));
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
writeFileSync(join(ROOT, 'guide', 'index.html'), page({ title: 'Teacher Guides · Inspired Metaverse School', description: 'Learning aims, lesson structure and teaching tips for every Inspired Metaverse School lesson.', up: '../', current: 'guide', body: index }));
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
          <li>Pinch to point, press and pick things up. Close your hand around something to grab it, and open your hand to let go.</li>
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
      <div class="btns"><a class="btn primary" href="../lessons/pilot-tutorial/">Practise in the Pilot Tutorial</a><a class="btn" href="../guide/">Read the Teacher Guides</a></div>
    </section>

    <section class="part cols" aria-label="Hosting from a laptop or a headset">
      <div>
        <h2>Hosting From a Laptop</h2>
        <ul class="tips">
          <li>Open the lesson in the laptop’s browser, choose Start a Class Session, then Enter on Screen.</li>
          <li>The class list and the menus are easy to see, and typing is easy.</li>
          <li>If you plan a quiz, start the class on a laptop: the quiz is run from the Teacher menu, Class tab, and its screen does not open in a headset view.</li>
          <li>You can put your view on a projector for the room.</li>
          <li>Students see one hand on your bench, where your mouse is.</li>
        </ul>
      </div>
      <div>
        <h2>Hosting From a Headset</h2>
        <ul class="tips">
          <li>Open the lesson in the Quest Browser, choose Start a Class Session, then Enter Mixed Reality.</li>
          <li>You can walk around the room while you teach.</li>
          <li>Students see your hands or controllers moving over your bench, and can watch you pick things up.</li>
          <li>Your view is only yours: the lesson cannot put it on a screen.</li>
        </ul>
      </div>
    </section>

    <section class="part" aria-labelledby="habits">
      <h2 id="habits">Good Hosting Practice</h2>
      <ul class="tips">
        <li>Decide on a laptop or a headset before you start: only the device that started the class can lead it.</li>
        <li>Put the teacher’s device and every headset on the same Wi-Fi.</li>
        <li>Open the lesson first. Students can join only while yours is open.</li>
        <li>Keep your lesson in front, and do not let the laptop or headset go to sleep.</li>
        <li>Once everyone has joined, Close the Class on the Students tab.</li>
        <li>Charge the headsets and try the lesson once yourself beforehand.</li>
        <li>If students cannot find the class, check the code and the Wi-Fi. The Class card in the lesson says what is wrong.</li>
      </ul>
    </section>`;
mkdirSync(join(ROOT, 'help'), { recursive: true });
writeFileSync(join(ROOT, 'help', 'index.html'), page({ title: 'Help · Inspired Metaverse School', description: 'How to get started, find your way around a lesson and leave it, in a headset or on a computer.', up: '../', current: 'help', body: help }));

// every page gets the site's security rule again (tools/security/csp.mjs)
await import('../security/csp.mjs');
