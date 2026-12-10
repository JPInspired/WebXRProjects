import { THEME } from '../../../../shared/ui/CanvasPanel.js';
import { drawCaption } from '../../../../shared/ui/Caption.js';
import { ERAS, ERA, MARKERS, PLACES, QUIZ, TEXT_QUESTIONS, UI } from '../data/text.js';

// The panels, kept few and calm:
//  • on the left: the five moments, the next point to find, and More. Nothing else.
//  • More (a pop-up with Places, The Text and Quiz) holds everything you reach for now and then.
//  • the ⚙ button holds the settings: turning, markers, the flash, and how to move.
//  • on the right, only when you open a point: what it is. Close it with ×.
//  • a guide card above, for each moment: it goes when you walk away from it (or press ×).
// Every word comes from src/data/text.js in the chosen language.

export function drawControls(ui, app) {
  const s = app.state;
  const L = UI[s.lang];
  ui.header(L.lesson, [{ id: 'lang', label: s.lang === 'en' ? 'ΕΛ' : 'EN', onClick: () => app.toggleLanguage() }]);
  const locked = app.followsTeacherMoment;
  ui.buttons(ERAS.map((id) => ({ id: `era-${id}`, label: ERA[id][s.lang].label, active: s.era === id, disabled: locked, onClick: () => app.chooseEra(id) })), { cols: 2, height: 54, size: 21, gap: 8 });
  if (s.era === 'blast') {
    ui.buttons([
      { id: 'play', label: app.blast.running ? L.again : L.play815, disabled: locked, onClick: () => app.playBlast() },
      { id: 'skip', label: L.skip, disabled: locked, onClick: () => app.chooseEra('after') },
    ], { height: 52, size: 20, gap: 8 });
  }
  if (s.era === 'rebuilt' || s.era === 'today') {
    ui.buttons([{ id: 'crane', label: L.crane, onClick: () => app.leaveCrane() }], { height: 52, size: 20 });
    ui.text(L.cranesLeft(app.craneCount()), { size: 19, color: THEME.dim });
  }
  const points = app.groundHere();
  if (points.length && s.era !== 'blast') {
    const n = points.filter((m) => app.found.has(m.id)).length;
    ui.buttons([{ id: 'next-point', label: n < points.length ? `${L.nextPoint}  (${L.found(n, points.length)})` : L.allFound, disabled: n >= points.length, onClick: () => app.nextPoint() }], { height: 52, size: 19 });
  }
  ui.buttons([{ id: 'more', label: L.more, active: app.popupOpen === L.more, onClick: () => app.openMore() }], { height: 50, size: 20 });
  if (locked) ui.text(L.lookTogetherText, { size: 19, color: THEME.dim });
}

// ───────────────────────── More: places, the text, the quiz (a pop-up) ─────────────────────────

const tabSize = (lang) => (lang === 'el' ? 17 : 20);

export function drawMore(ui, app) {
  const s = app.state;
  const L = UI[s.lang];
  const tab = app.menuTab;
  ui.tabs([['places', L.places], ['text', L.text], ['quiz', L.quiz]].map(([id, label]) => ({ id: `tab-${id}`, label, active: tab === id, onClick: () => app.setTab(id) })), { height: 52, size: tabSize(s.lang), gap: 8 });
  if (tab === 'places') drawPlaces(ui, app);
  else if (tab === 'text') drawText(ui, app);
  else drawQuiz(ui, app);
}

function drawPlaces(ui, app) {
  const s = app.state;
  const L = UI[s.lang];
  ui.buttons(PLACES.map((p) => ({ id: `place-${p.id}`, label: L.places_[p.id], onClick: () => app.goToPlace(p) })), { cols: 2, height: 50, size: 19, gap: 8 });
  const era = s.era === 'blast' ? 'before' : s.era;
  const here = MARKERS.filter((m) => !m.ground && m.eras.includes(era));
  if (here.length) {
    ui.heading(L.landmarks, { size: 21 });
    ui.buttons(here.map((m) => ({ id: `go-${m.id}`, label: `ⓘ ${m[s.lang].title}`, active: s.selected === m.id, onClick: () => app.goToMarker(m.id) })), { cols: 1, height: 44, size: 18, gap: 5 });
  }
  const points = app.groundHere();
  if (points.length) {
    ui.heading(`${L.pointsHeading}: ${L.found(points.filter((m) => app.found.has(m.id)).length, points.length)}`, { size: 21 });
    ui.text(L.nearHint, { size: 18, color: THEME.dim });
    ui.buttons(points.map((m) => ({ id: `go-${m.id}`, label: `${app.found.has(m.id) ? '✓' : 'ⓘ'} ${m[s.lang].title}`, active: s.selected === m.id, onClick: () => app.goToMarker(m.id) })), { cols: 1, height: 44, size: 18, gap: 5 });
  }
}

function drawText(ui, app) {
  const L = UI[app.state.lang];
  ui.text(L.textIntro, { size: 20, color: THEME.dim });
  TEXT_QUESTIONS[app.state.lang].forEach((q, i) => {
    ui.text(`${i + 1}. ${q}`, { size: 20 });
    ui.gap(6);
  });
}

function drawQuiz(ui, app) {
  const s = app.state;
  const L = UI[s.lang];
  const q = s.quiz;
  if (q.i >= QUIZ.length) {
    ui.title(L.quizDone(q.score, QUIZ.length), { size: 30 });
    ui.text(L.quizClose, { size: 21 });
    ui.buttons([{ id: 'quiz-again', label: L.restart, onClick: () => app.restartQuiz() }], { height: 52, size: 20 });
    return;
  }
  ui.text(L.question(q.i + 1, QUIZ.length), { size: 19, color: THEME.dim });
  const item = QUIZ[q.i];
  const Q = item[s.lang];
  ui.text(Q.q, { size: 23, weight: 700 });
  ui.gap(4);
  ui.buttons(Q.a.map((a, i) => ({
    id: `ans-${i}`, label: a,
    active: q.picked === i,
    color: q.picked == null ? null : i === item.answer ? '#2f7a4a' : q.picked === i ? '#8a3a3a' : null,
    onClick: () => app.answer(i),
  })), { cols: 1, height: 52, size: 19, gap: 8 });
  if (q.picked != null) {
    ui.text(q.picked === item.answer ? L.right : L.wrong(Q.a[item.answer]), { size: 20, color: q.picked === item.answer ? '#7fd69a' : '#ffb4a8' });
    ui.buttons([{ id: 'quiz-next', label: q.i + 1 < QUIZ.length ? L.next : L.finish, onClick: () => app.nextQuestion() }], { height: 50, size: 20 });
  }
}

// ───────────────────────── Settings (the ⚙ pop-up): the lesson's own part ─────────────────────────

export function drawSettings(ui, app) {
  const s = app.state;
  const L = UI[s.lang];
  ui.heading(L.settingsHeading, { size: 22 });
  ui.text(app.presenting ? L.moveXR : L.moveDesk, { size: 18, color: THEME.dim });
  ui.buttons([
    { id: 'turn', label: L.turn(app.turnLabel()), onClick: () => app.cycleTurn() },
    { id: 'markers', label: L.markers(s.markers), active: s.markers, onClick: () => app.toggleMarkers() },
    { id: 'flash', label: L.flash(s.flash), active: s.flash, onClick: () => app.toggleFlash() },
    { id: 'graphic', label: L.graphic(s.graphic), active: s.graphic, onClick: () => app.toggleGraphic() },
  ], { cols: 2, height: 50, size: 19, gap: 8 });
  // the frame-rate test: what each part of the city costs (temporary, English only): the number shows in the corner of the view
  const t = app.city.test;
  const item = (key, name, value) => ({ id: `ft-${key}`, label: `${name}: ${value ? 'On' : 'Off'}`, active: value, onClick: () => app.setTest(key) });
  ui.gap(10);
  ui.heading('Frame test', { size: 22 });
  ui.text('Switch a part off and watch the frame time in the corner of your view.', { size: 18, color: THEME.dim });
  ui.buttons([
    item('fps', 'Frame time', app.perf.forced),
    item('shadows', 'Shadows', app.shadowsOn !== false),
    item('smoke', 'Smoke', t.smoke),
    item('trees', 'Trees', t.trees),
    item('plants', 'Park plants', t.plants),
    item('houses', 'Houses', t.houses),
    item('details', 'House details', t.details),
    item('people', 'People', t.people),
  ], { cols: 2, height: 50, size: 19, gap: 8 });
}

// ───────────────────────── Right: the point you opened ─────────────────────────

export function drawInfo(ui, app) {
  const s = app.state;
  const m = MARKERS.find((x) => x.id === s.selected);
  if (!m) return;
  const t = m[s.lang];
  ui.title(t.title, { size: 32, width: ui.contentWidth - 70 });
  ui.text(t.kind, { size: 20, color: THEME.dim });
  ui.gap(4);
  for (const f of t.facts) ui.text(`• ${f}`, { size: 21 });
  ui.button({ id: 'info-close', label: '×', onClick: () => app.deselect() }, ui.right - 56, 24, 64, 56, 40);
}

export function drawCard(ui, app) {
  const e = app.state.explain;
  if (!e) return;
  return drawCaption(ui, app, e);
  ui.y = 26;
  ui.text(UI[app.state.lang].guide, { size: 22, weight: 700, color: THEME.accent });
  ui.text(e.title, { size: 31, weight: 700, width: ui.contentWidth - 70 });
  ui.gap(2);
  ui.text(e.text, { size: 25, lineHeight: 1.3 });
  ui.button({ id: 'explain-close', label: '×', onClick: () => app.set({ explain: null }) }, ui.right - 56, 24, 64, 56, 40);
}
