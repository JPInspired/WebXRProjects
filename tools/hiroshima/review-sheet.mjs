// The Hiroshima review sheet: one printable page for the people who check the lesson (a historian, a teacher who knows
// Japan, a Greek speaker). It is made from the lesson's own text (lessons/hiroshima/src/data/text.js), so it is never out of date.
//
//   node tools/hiroshima/review-sheet.mjs "<where to save it>.html"
//
// Open the file in a browser and print it to PDF, or open it in Word. Part A (built from estimates) is written by hand below:
// add a row whenever the lesson shows something that was worked out rather than found in a source.

import fs from 'node:fs';
import { ERA, ERAS, MARKERS, BLAST_CAPTIONS, QUIZ, TEXT_QUESTIONS, UI } from '../../lessons/hiroshima/src/data/text.js';

const out = process.argv[2];
if (!out) {
  console.error('Say where to save it: node tools/hiroshima/review-sheet.mjs "Hiroshima Review Sheet.html"');
  process.exit(1);
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

// ── Part A: what was built from estimates, not from a source ──
const ESTIMATES = [
  ['Pavements and streets', 'Pavements about 3 m wide along Aioi-dori and 2 m on side streets, with a stone kerb and worn paving. In 1945 the side streets are earth, with drains and cart ruts. No street-name signs (Japan had no street names in 1945).', 'No 1945 measurements were found. Widths, kerb height and paving are estimates.'],
  ['The Industrial Promotion Hall', 'Pilasters, window sills, string courses, dentils, a parapet, the front door, a ribbed copper dome with a columned lantern. After the blast: bare brick with patches of stucco.', 'Worked out from photographs and the general shape. The details may differ from the real building.'],
  ['Trams', 'The shape and colours of the cars, the granite setts, the steel rails, the tram stops.', 'Invented from the general look of tramcars of the period.'],
  ['Houses and shops, 1945', 'Timber frames, paper windows, wooden lattices on every shop and house, lanterns, shops with open doorways, produce crates, bicycles and bedding on fences, wartime vegetable plots, bathhouse chimneys.', 'Representative, not a survey. The lattice on every front is an assumption.'],
  ['Houses and shops, 1958 and today', 'Shop awnings, projecting signs, door canopies, balconies, block walls and hedges.', 'Estimates of the look of those periods.'],
  ['Cars and traffic', 'A few parked cars and some traffic in 1958 (a saloon shape), many in the present day; how fast they drive.', 'Shapes and numbers are estimates.'],
  ['The bridge, river and boats', 'Asphalt road, girders, pointed piers, bollards. River about 1.2 m deep. Boats moored at stone landing steps, some drifting.', 'Depth and fittings are estimates.'],
  ['The hills', 'Hijiyama and Mount Futaba and the shape of the ridges around the city.', 'Positions are approximate.'],
  ['The Peace Memorial Park', 'The museum (concrete fins and window bands), the Cenotaph (saddle shape, stone chest, inscription), the Children’s Peace Monument (three bronze children and a crane, glass booths with strings of cranes), the Flame of Peace, the Peace Bell, the pond.', 'Proportions and details are estimates. Please check the shapes, and the wording of the inscription.'],
  ['After the blast', 'Rubble colours, footings of houses, scattered roof tiles, rusty iron, charred beams, chimney stumps, pockets of fire, columns of smoke.', 'A plausible picture, not a record of any one street.'],
  ['The explosion sequence', 'The flash, the fireball, the pressure wave passing through the city, thrown debris, dust, the mushroom cloud. The timings and sizes on screen.', 'Dramatised from accounts. The captions in Part B state the facts; the picture is an impression.'],
  ['People in the streets', 'Men, women, older people and children walk the pavements. In 1945 their clothes are recoloured (khaki, indigo, muted tones); heights are about 1.6 m for men and 1.48 m for women in 1945, taller later. Nobody is shown after the blast. Hair is modern in style.', 'Clothing and hair are not period accurate. Please say what is most wrong and most important to fix.'],
  ['Sounds', 'Wooden sandals, trams, bicycle bells and cicadas in 1945; wind, fire and distant collapses after the blast. The street of 1958, today’s Tokyo-style street and the ruins wind are recordings made in modern times.', 'Not period recordings.'],
  ['Street furniture', 'Telegraph poles with insulators, post boxes, street lamps, traffic signals, vending machines, bins, tram-stop shelters.', 'Which of these existed in each period is an estimate.'],
  ['Layout', 'The rivers, the T-shaped bridge, the Hall, Shima Hospital (under the explosion) and the park’s axis are at about their real distances. The houses and streets in between are representative.', 'Simplified from the real city.'],
  ['Weather and sky', 'A clear, hot morning, scattered clouds, birds on fair days, ash and embers drifting in the afternoon.', 'Taken from the accounts, but the details are chosen.'],
];

// ── Part B: the statements the lesson makes ──
const eraOf = (m) => ERAS.indexOf(m.eras[0]);
const markersByEra = ERAS.map((e) => MARKERS.filter((m) => eraOf(m) === ERAS.indexOf(e)));

// ── building the page ──
const h = [];
const p = (s) => h.push(s);
const tbl = (head, rows, cls = '') => {
  p(`<table class="${cls}"><thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>`);
  for (const r of rows) p(`<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`);
  p('</tbody></table>');
};
const note = '<span class="box"></span>';

p(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Hiroshima, 6 August 1945: Review Sheet</title><style>
  body { font: 11pt/1.45 Georgia, 'Times New Roman', serif; color: #1c1c1c; max-width: 190mm; margin: 24px auto; padding: 0 12px; }
  h1 { font-size: 22pt; margin: 0 0 4px; } h2 { font-size: 15pt; margin: 30px 0 6px; border-bottom: 2px solid #1c1c1c; padding-bottom: 3px; }
  h3 { font-size: 12pt; margin: 20px 0 4px; } .sub { color: #555; margin: 0 0 14px; }
  table { border-collapse: collapse; width: 100%; margin: 6px 0 14px; font-size: 10pt; } th, td { border: 1px solid #999; padding: 5px 7px; vertical-align: top; text-align: left; }
  th { background: #eee; } td.n { width: 28px; color: #666; } td.w { width: 30%; } td.note { width: 28%; }
  .box { display: inline-block; width: 12px; height: 12px; border: 1.5px solid #333; margin-right: 6px; vertical-align: -2px; }
  .blank { min-height: 52px; } .right { font-weight: 700; } .el { font-family: 'Segoe UI', Arial, sans-serif; } tr { page-break-inside: avoid; }
  .how { background: #f6f3ea; border: 1px solid #cfc7ad; padding: 10px 14px; margin: 14px 0; } .how ol { margin: 6px 0 0 18px; padding: 0; }
  @media print { body { margin: 0; max-width: none; } h2 { page-break-before: always; } h2.first { page-break-before: auto; } }
</style></head><body>`);

p(`<h1>Hiroshima, 6 August 1945</h1><p class="sub">Review sheet for the lesson in Inspired Metaverse School. Made ${esc(today)} from the lesson’s own text.</p>`);
p(`<div class="how"><b>What this is for.</b> The lesson is a walk through the city in five moments: the morning of 6 August 1945, the explosion at 8:15, that afternoon, the rebuilt city of 1958 and today.
  It was made for students reading <i>The Flowers of Hiroshima</i> by Edita Morris (ages 13 to 14), in English with a Greek switch. Please read the part that matches what you know, and mark anything that is wrong, unclear or unsuitable for children of that age.
  <ol><li><b>Part A</b> (historian or someone who knows Japan): what we drew from estimates and not from a source.</li>
  <li><b>Part B</b> (historian): every fact the lesson states, to be marked correct or corrected.</li>
  <li><b>Part C</b> (Greek speaker): the Greek text next to the English, to be marked correct or corrected.</li></ol>
  Facts in the lesson follow the Hiroshima Peace Memorial Museum and the City of Hiroshima. The Greek was written for this project and has not yet been checked by a Greek speaker.</div>`);

// Part A
p('<h2 class="first">Part A. Built from Estimates</h2><p class="sub">Everything here is drawn, not documented. Please tell us what is wrong or misleading, and what matters most to fix.</p>');
tbl(['', 'Item', 'What the lesson shows', 'How sure we are', 'Your note'], ESTIMATES.map(([a, b, c], i) => [`<span class="n">${i + 1}</span>`, `<b>${esc(a)}</b>`, esc(b), esc(c), '<div class="blank"></div>']), '');

// Part B
p('<h2>Part B. The Facts the Lesson States (English)</h2><p class="sub">Mark each statement as correct, or write the correction. Please add the source if you can.</p>');
let n = 0;
const factRow = (where, text) => [`<span class="n">${++n}</span>`, esc(where), esc(text), `${note}Correct<br>${note}Change to:`];
for (let i = 0; i < ERAS.length; i++) {
  const era = ERAS[i];
  const e = ERA[era].en;
  p(`<h3>${esc(e.label)}: ${esc(e.title)}</h3>`);
  const rows = [factRow('The moment’s text', e.text)];
  for (const m of markersByEra[i]) {
    for (const f of m.en.facts) rows.push(factRow(m.en.kind ? `${m.en.title} (${m.en.kind})` : m.en.title, f));
  }
  tbl(['', 'Where', 'Statement', 'Check'], rows);
}
p('<h3>The Explosion at 8:15 (captions on screen)</h3>');
tbl(['', 'Where', 'Statement', 'Check'], BLAST_CAPTIONS.map((c) => factRow(`${c.t} seconds in`, c.en)));
p('<h3>The Closing Quiz (the right answer is in bold)</h3>');
tbl(['', 'Question and answers', 'Check'], QUIZ.map((q, i) => [`<span class="n">${i + 1}</span>`, `<b>${esc(q.en.q)}</b><br>` + q.en.a.map((a, k) => (k === q.answer ? `<span class="right">${esc(a)} ✓</span>` : esc(a))).join('<br>'), `${note}Correct<br>${note}Change to:`]));
p('<h3>Discussion Questions Linking to the Novel</h3>');
tbl(['', 'Question', 'Check'], TEXT_QUESTIONS.en.map((q, i) => [`<span class="n">${i + 1}</span>`, esc(q), `${note}Suitable<br>${note}Change to:`]));

// Part C
p('<h2>Part C. The Greek Text Next to the English</h2><p class="sub">Please read the Greek as a student of 13 to 14 would meet it. Mark each line as correct, or write the better wording. Names and spellings (for example Χιροσίμα, Αϊόι, χιμπακούσα) are worth checking.</p>');
let c = 0;
const pair = (where, en, el) => [`<span class="n">${++c}</span>`, esc(where), esc(en), `<span class="el">${esc(el)}</span>`, `${note}Correct<br>${note}Change to:`];
const head3 = ['', 'Where', 'English', 'Greek', 'Check'];
for (let i = 0; i < ERAS.length; i++) {
  const era = ERAS[i];
  const e = ERA[era];
  p(`<h3>${esc(e.en.label)}</h3>`);
  const rows = [pair('Title', e.en.title, e.el.title), pair('Text', e.en.text, e.el.text)];
  for (const m of markersByEra[i]) {
    rows.push(pair(`${m.en.title}: heading`, `${m.en.title}${m.en.kind ? ', ' + m.en.kind : ''}`, `${m.el.title}${m.el.kind ? ', ' + m.el.kind : ''}`));
    m.en.facts.forEach((f, k) => rows.push(pair(`${m.en.title}: fact ${k + 1}`, f, m.el.facts[k] ?? '(missing)')));
  }
  tbl(head3, rows);
}
p('<h3>The Explosion at 8:15</h3>');
tbl(head3, BLAST_CAPTIONS.map((b) => pair(`${b.t} seconds in`, b.en, b.el)));
p('<h3>The Closing Quiz</h3>');
tbl(head3, QUIZ.flatMap((q, i) => [pair(`Question ${i + 1}`, q.en.q, q.el.q), ...q.en.a.map((a, k) => pair(`Answer ${k + 1}${k === q.answer ? ' (right)' : ''}`, a, q.el.a[k]))]));
p('<h3>Discussion Questions</h3>');
tbl(head3, TEXT_QUESTIONS.en.map((q, i) => pair(`Question ${i + 1}`, q, TEXT_QUESTIONS.el[i])));
p('<h3>Buttons and Headings</h3>');
const sample = { cranesLeft: [1], graphic: [true], flash: [true], markers: [true], turn: ['left'], question: [2, 5], quizDone: [4, 8], wrong: ['the answer'], showAllText: ['the morning'], showBtn: ['the morning'], found: [2, 5] };
const ui = [];
for (const k of Object.keys(UI.en)) {
  if (k === 'places_') {
    for (const pk of Object.keys(UI.en.places_)) ui.push(pair('Place name', UI.en.places_[pk], UI.el.places_[pk]));
    continue;
  }
  const en = typeof UI.en[k] === 'function' ? UI.en[k](...(sample[k] ?? [])) : UI.en[k];
  const el = typeof UI.el[k] === 'function' ? UI.el[k](...(sample[k] ?? [])) : UI.el[k];
  ui.push(pair('Button or heading', en, el));
}
tbl(head3, ui);

p('</body></html>');
fs.writeFileSync(out, h.join('\n'));
console.log(`Written ${out}: ${ESTIMATES.length} estimates, ${n} statements, ${c} lines of Greek.`);
