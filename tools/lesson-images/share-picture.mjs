// The previews shown when a link is shared (Teams, email, WhatsApp…):
//   assets/share.jpg            the lessons page: the page's heart beside the headline
//   assets/share/<lesson>.jpg   each lesson: its picture beside its subject and title
// and the preview tags in index.html and every lesson's index.html (between the "link preview" comments).
// Previews need the site's full address. Run this again after moving the site, with the new address.
//
// usage: node share-picture.mjs <served project> [site address]
//   e.g. node share-picture.mjs http://localhost:8080/ https://<owner>.github.io/webxr-classes/
//   (serve the project as for capture.mjs; the site address defaults to the one already in index.html)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = process.argv[2];
const PROJECT = new URL('../../', import.meta.url);
const file = (rel) => fileURLToPath(new URL(rel, PROJECT));
const home = fs.readFileSync(file('index.html'), 'utf8');
let SITE = process.argv[3] ?? home.match(/<meta property="og:url" content="([^"]+)">/)?.[1];
if (!root || !SITE) throw new Error('usage: node share-picture.mjs <served project> <site address>');
if (!SITE.endsWith('/')) SITE += '/';

const SUBJECT = { chemistry: ['Chemistry', '#b4541a'], physics: ['Physics', '#8e3a74'], biology: ['Biology', '#2f7a4a'], computing: ['Computing', '#2459a6'], art: ['Art', '#1f7a78'], humanities: ['Humanities', '#4a5a7a'] };
// the site's own look: paper, navy ink, one red accent; the typefaces come from assets/fonts (as data, so the picture needs nothing from outside)
const brand = '<svg viewBox="0 0 18 24"><path d="M0 0 18 12 0 24z" fill="#d9402a"/></svg>';
const esc = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const font = (name, weight, rel) => `@font-face { font-family: "${name}"; font-weight: ${weight}; src: url(data:font/woff2;base64,${fs.readFileSync(file(rel)).toString('base64')}) format("woff2"); }`;
const BASE = `${font('Source Serif 4', '200 900', 'assets/fonts/source-serif-4.woff2')}
  ${font('Roboto', 400, 'assets/fonts/roboto-400.woff2')}${font('Roboto', 700, 'assets/fonts/roboto-700.woff2')}
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #f4f0e8; font-family: Roboto, sans-serif; color: #122147; position: relative; }
  .brand { display: flex; align-items: center; gap: 16px; font: 700 34px "Source Serif 4", serif; }
  .brand svg { width: 26px; height: 34px; }
  h1 { font-family: "Source Serif 4", serif; font-weight: 700; margin: 0; }
  h1 em { font-style: normal; background: linear-gradient(transparent 62%, rgba(217,64,42,.36) 62%, rgba(217,64,42,.36) 92%, transparent 92%); }
  p { font-size: 27px; line-height: 1.4; color: #3d4766; margin: 0; }`;

const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();

// ── the lessons page: its heart on a transparent background, beside the headline ──
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
await p.goto(root, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 6000));
await p.evaluate(() => {
  document.documentElement.classList.remove('reveal-on');
  document.body.style.background = 'transparent';
  document.documentElement.style.background = 'transparent';
  for (const el of document.querySelectorAll('.hero, .hero *')) if (!el.closest('#stage')) el.style.visibility = 'hidden';
  document.querySelector('#stage').style.visibility = 'visible';
  document.querySelector('#stage figcaption').style.visibility = 'hidden';
  const still = document.querySelector('#stage-fallback');
  if (still) still.style.visibility = 'hidden';
  document.querySelector('.top').style.visibility = 'hidden';
  const st = document.querySelector('#stage');
  st.querySelector('.stage-dots').style.visibility = 'hidden';
  st.style.background = 'transparent'; st.style.border = '0'; st.style.boxShadow = 'none';
});
const heart = 'data:image/png;base64,' + (await (await p.$('#stage')).screenshot({ omitBackground: true, encoding: 'base64' }));
await p.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
await p.setContent(`<!doctype html><html><head><style>${BASE}
  .l { position: absolute; left: 72px; top: 64px; width: 600px; }
  h1 { font-size: 88px; line-height: 1.02; letter-spacing: -2.5px; margin: 70px 0 26px; }
  .chips { position: absolute; left: 72px; bottom: 58px; display: flex; gap: 10px; }
  .chips span { font-size: 17px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; padding: 6px 12px; border: 2px solid; }
  .frame { position: absolute; right: 64px; top: 48px; width: 440px; height: 440px; background: #e9e3d3; border: 2px solid #122147; box-shadow: 16px 16px 0 #d9402a; }
  .frame img { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); height: 440px; }
</style></head><body>
  <div class="frame"><img src="${heart}"></div>
  <div class="l"><div class="brand">${brand}Inspired Metaverse School</div>
  <h1>Lessons You Can <em>Step Into</em></h1>
  <p>${document_count()} mixed reality lessons that run in the headset’s browser, for one student or a whole class.</p></div>
  <div class="chips">${Object.entries(SUBJECT).map(([, [n, c]]) => `<span style="color:${c}">${n}</span>`).join('')}</div>
</body></html>`, { waitUntil: 'load' });
await p.screenshot({ path: file('assets/share.jpg'), type: 'jpeg', quality: 88 });
function document_count() { return (home.match(/<article class="card"/g) ?? []).length; }

// ── each lesson: its picture beside its subject and title ──
fs.mkdirSync(file('assets/share'), { recursive: true });
const lessons = fs.readdirSync(file('lessons')).filter((l) => fs.existsSync(file(`lessons/${l}/index.html`)));
for (const l of lessons) {
  const html = fs.readFileSync(file(`lessons/${l}/index.html`), 'utf8');
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  const subject = html.match(/class="eyebrow" data-subject="(\w+)"/)?.[1];
  const [label, colour] = SUBJECT[subject] ?? ['Lesson', '#4a4f5c'];
  const pic = file(`assets/lessons/${l}.webp`);
  const img = fs.existsSync(pic) ? `data:image/webp;base64,${fs.readFileSync(pic).toString('base64')}` : '';
  await p.setContent(`<!doctype html><html><head><style>${BASE}
    .l { position: absolute; left: 64px; top: 60px; bottom: 60px; width: 470px; display: flex; flex-direction: column; }
    .brand { font-size: 27px; }
    .eyebrow { margin-top: auto; display: flex; align-items: center; gap: 12px; font-size: 21px; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: ${colour}; }
    .eyebrow::before { content: ""; width: 14px; height: 14px; background: currentColor; }
    h1 { font-size: ${title.length > 16 ? 60 : 72}px; line-height: 1.04; letter-spacing: -1.5px; margin: 14px 0 22px; }
    p { font-size: 23px; margin-bottom: auto; }
    .pic { position: absolute; right: 56px; top: 48px; bottom: 64px; width: 590px; overflow: hidden; background: #c9d3e2; border: 2px solid #122147; box-shadow: 14px 14px 0 #122147; }
    .pic img { width: 100%; height: 100%; object-fit: cover; }
  </style></head><body>
    <div class="l"><div class="brand">${brand}Inspired Metaverse School</div>
      <div class="eyebrow">${label}</div><h1>${esc(title)}</h1>
      <p>Runs straight in the headset’s browser, with nothing to install.</p></div>
    <div class="pic">${img ? `<img src="${img}">` : ''}</div>
  </body></html>`, { waitUntil: 'load' });
  await p.screenshot({ path: file(`assets/share/${l}.jpg`), type: 'jpeg', quality: 86 });
}
await b.close();

// ── the preview tags ──
const tags = ({ url, image, title, description, alt }, nl) => [
  '<!-- link preview: written by tools/lesson-images/share-picture.mjs (run it again if the site moves) -->',
  '<meta property="og:type" content="website">',
  '<meta property="og:site_name" content="Inspired Metaverse School">',
  `<meta property="og:title" content="${esc(title)}">`,
  `<meta property="og:description" content="${esc(description)}">`,
  `<meta property="og:url" content="${url}">`,
  `<meta property="og:image" content="${image}">`,
  '<meta property="og:image:type" content="image/jpeg">',
  '<meta property="og:image:width" content="1200">',
  '<meta property="og:image:height" content="630">',
  `<meta property="og:image:alt" content="${esc(alt)}">`,
  '<meta name="twitter:card" content="summary_large_image">',
  '<!-- /link preview -->',
].map((t) => '  ' + t).join(nl) + nl;
const write = (rel, info, after) => {
  let h = fs.readFileSync(file(rel), 'utf8');
  const nl = h.includes('\r\n') ? '\r\n' : '\n';
  // drop the previous preview tags: the "link preview" comments (and an older two-line note) and every og:/twitter: line
  h = h
    .replace(/  <!-- the preview shown when the link is shared[^\n]*\n[^\n]*-->\r?\n/g, '')
    .replace(/  <!-- \/?link preview[^\n]*-->\r?\n/g, '')
    .replace(/  <meta (property="og:[^"]+"|name="twitter:card") content="[^"]*">\r?\n/g, '');
  const anchor = h.match(after);
  if (!anchor) throw new Error(`${rel}: nowhere to put the preview tags`);
  h = h.replace(anchor[0], anchor[0] + tags(info, nl));
  fs.writeFileSync(file(rel), h);
};
const homeDesc = home.match(/<meta name="description" content="([^"]+)">/)[1];
write('index.html', { url: SITE, image: `${SITE}assets/share.jpg`, title: 'Inspired Metaverse School: lessons you can step into', description: homeDesc, alt: 'Inspired Metaverse School: lessons you can step into, with the Heart Lab’s anatomical heart' }, /  <meta name="theme-color"[^\n]*\n/);
for (const l of lessons) {
  const rel = `lessons/${l}/index.html`;
  const html = fs.readFileSync(file(rel), 'utf8');
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  const description = html.match(/<meta name="description" content="([^"]+)">/)?.[1] ?? `${title}, a mixed reality lesson.`;
  write(rel, { url: `${SITE}lessons/${l}/`, image: `${SITE}assets/share/${l}.jpg`, title: `${title} · Inspired Metaverse School`, description, alt: `${title}: a picture from the lesson` }, /  <meta name="description"[^\n]*\n/);
}
console.log(`previews for the lessons page and ${lessons.length} lessons, for ${SITE}`);
