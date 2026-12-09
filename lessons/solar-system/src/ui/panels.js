import { STATIONS, PLANETS, BY_ID, MNEMONIC } from '../data/bodies.js';
import { SPACE_LEVELS } from '../model/Space.js';
import { THEME } from '../../../../shared/ui/CanvasPanel.js';
import { drawCaption } from '../../../../shared/ui/Caption.js';

export const MODES = [['explore', 'Explore'], ['order', 'Put in Order'], ['guess', 'Who Am I?']];
export const VIEWS = [['order', 'In Order'], ['size', 'Real Sizes'], ['distance', 'Real Distances']];
const GOOD = '#7ee2a8';
const BAD = '#ff8a8a';
const WARN = '#ffc36b';

const ROW_NOTE = {
  order: 'Not to scale. The worlds are spaced evenly and their sizes squeezed, so that every one can be seen at once.',
  size: 'True relative sizes: Earth is the small blue ball. The Sun is 109 times wider than Earth, so it looms behind.',
  distance: 'True relative distances, but the worlds are drawn much bigger than they are. Even so, the planets are tiny dots in a huge gap.',
};

// ───────────────────────── Left: where to look, and the activities ─────────────────────────

export function drawControls(ui, app) {
  const s = app.state;
  ui.header('Solar System', []);
  if (app.teacherShow) {
    ui.text(`Your teacher is showing everyone ${BY_ID[app.teacherShow].title}.`, { size: 22, weight: 700, color: THEME.accent });
    return;
  }
  ui.tabs(MODES.map(([id, label]) => ({ id: `mode-${id}`, label, active: s.mode === id, onClick: () => app.setMode(id) })), { height: 52, size: 19, gap: 6 });
  if (s.mode === 'order') return drawOrderControls(ui, app);
  if (s.mode === 'guess') return drawGuessControls(ui, app);

  const st = s.focus ? BY_ID[s.focus] : null;
  if (st) {
    ui.buttons([
      { id: 'prev', label: '‹ Previous', onClick: () => app.step(-1) },
      { id: 'next', label: 'Next ›', onClick: () => app.step(1) },
    ], { height: 52, size: 21, gap: 8 });
    ui.buttons([{ id: 'see-all', label: 'See All', onClick: () => app.overview() }], { height: 50, size: 20 });
    const options = [];
    if (st.kind === 'planet' || st.kind === 'star') options.push({ id: 'compare', label: s.compare ? 'Earth Beside It: On' : 'Show Earth Beside It', active: s.compare, onClick: () => app.toggleCompare() });
    if (st.id === 'venus') options.push({ id: 'peel', label: s.peel ? 'Clouds: Peeled Away' : 'Peel Away the Clouds', active: s.peel, onClick: () => app.togglePeel() });
    if (options.length) ui.buttons(options, { cols: 1, height: 48, size: 19, gap: 6 });
  } else {
    ui.text(`${app.presenting ? 'Pull the sky sideways' : 'Drag across the sky'} to turn it, and ${app.presenting ? 'press' : 'click'} a world to look closer.`, { size: 19, color: THEME.dim });
    ui.heading('Show the worlds', { size: 22 });
    ui.buttons(VIEWS.map(([id, label]) => ({ id: `view-${id}`, label, active: s.view === id, onClick: () => app.setView(id) })), { cols: 3, height: 50, size: 17, gap: 6 });
    ui.text(ROW_NOTE[s.view], { size: 17, color: THEME.dim });
    if (s.view === 'distance') ui.buttons([{ id: 'beam', label: 'Send a Beam of Light from the Sun', onClick: () => app.startBeam() }], { height: 52, size: 18 });
  }
  ui.buttons([{ id: 'labels', label: s.labels ? 'Names: Shown' : 'Names: Hidden', active: s.labels, onClick: () => app.toggleLabels() }], { height: 46, size: 19 });
  ui.heading('From the Sun outwards', { size: 21 });
  ui.buttons(STATIONS.map((x) => ({ id: `go-${x.id}`, label: x.name, active: x.id === s.focus, onClick: () => app.look(x.id) })), { cols: 2, height: 40, size: 17, gap: 6 });
}

function drawOrderControls(ui, app) {
  const s = app.state;
  ui.text('Put the eight planets in order from the Sun. Drag each one to a number, or press one planet and then another to swap them.', { size: 20 });
  ui.text('The Sun is at the left: number 1 is the closest to it.', { size: 19, color: THEME.dim });
  ui.buttons([
    { id: 'order-check', label: 'Check My Order', onClick: () => app.orderCheck() },
    { id: 'order-hint', label: 'Give Me a Hint', onClick: () => app.orderHint() },
    { id: 'order-shuffle', label: 'Shuffle Again', onClick: () => app.orderShuffle() },
    { id: 'labels', label: s.labels ? 'Names: Shown' : 'Names: Hidden', active: s.labels, onClick: () => app.toggleLabels() },
  ], { cols: 1, height: 50, size: 20, gap: 8 });
  ui.text('Hide the names for a harder challenge: you will have to know each planet by its look.', { size: 18, color: THEME.dim });
}

function drawGuessControls(ui, app) {
  const g = app.state.guess;
  ui.text(`Score: ${g.score} of ${g.played}`, { size: 28, weight: 700 });
  ui.text('A planet appears with no name. Read the clues on the right, and pick its name as soon as you can: the fewer clues you needed, the more points.', { size: 20, color: THEME.dim });
  ui.buttons([{ id: 'guess-next', label: g.answer == null && g.round ? 'Skip This One' : 'Next Planet', onClick: () => app.newRound() }], { height: 52, size: 21 });
}

// ───────────────────────── Right: what it is ─────────────────────────

export function drawInfo(ui, app) {
  const s = app.state;
  if (s.mode === 'order' && !app.teacherShow) return drawOrderInfo(ui, app);
  if (s.mode === 'guess' && !app.teacherShow) return drawGuess(ui, app);
  const st = app.station;
  if (!st) return drawOverview(ui, app);
  ui.title(st.title, { size: 32 });
  ui.text(st.tag, { size: 20, weight: 700, color: THEME.accent });
  for (const [k, v] of st.stats) ui.kv(k, v, { size: 19 });
  ui.heading('Did you know', { size: 22 });
  for (const f of st.facts) ui.text(`•  ${f}`, { size: 19 });
  const sats = [...st.moons, ...(st.dwarfs ?? [])];
  if (sats.length) {
    ui.heading(st.dwarfs ? 'Dwarf planets' : 'Moons', { size: 22 });
    ui.buttons(sats.map((m) => ({ id: `moon-${m.id}`, label: m.name, active: s.moon === m.id, onClick: () => app.pickMoon(m.id) })), { cols: sats.length > 2 ? 2 : sats.length, height: 42, size: 18, gap: 6 });
    const m = sats.find((x) => x.id === s.moon);
    ui.text(m ? m.text : `${app.presenting ? 'Press' : 'Click'} a name, or the world itself, to find out more. Orbits are drawn closer in than they really are.`, { size: 19, color: m ? THEME.text : THEME.dim });
  }
}

function drawOverview(ui, app) {
  const s = app.state;
  ui.title('The Solar System', { size: 32 });
  ui.text('Eight planets, their moons, two belts of rocks and ice, comets and a vast cloud, all going round one star.', { size: 20 });
  ui.heading('The planets in order', { size: 22 });
  for (const p of PLANETS) ui.kv(`${PLANETS.indexOf(p) + 1}  ${p.name}`, s.view === 'size' ? `${p.r < 10 ? p.r.toFixed(2) : p.r.toFixed(1)} × Earth wide` : `${p.au} AU from the Sun`, { size: 19 });
  ui.text(`To remember the order: ${MNEMONIC}.`, { size: 19, color: WARN });
  ui.text('1 AU is the distance from the Earth to the Sun: about 150 million km.', { size: 18, color: THEME.dim });
}

function drawOrderInfo(ui, app) {
  const o = app.orderState;
  ui.title('Put Them in Order', { size: 30 });
  if (o.solved) {
    ui.text('Every planet is in its place.', { size: 26, weight: 700, color: GOOD });
    ui.text(`A way to remember it: ${MNEMONIC}. Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune.`, { size: 20 });
    ui.text('Now explain how you knew: which clues did size and colour give you?', { size: 20, color: THEME.dim });
    return;
  }
  if (!o.result) {
    ui.text('The order is wrong. How can you tell which planet is closest to the Sun?', { size: 20 });
    ui.text('Clues to look for: the rocky planets are small and close in. The gas giants are huge. The ice giants come last.', { size: 19, color: THEME.dim });
    return;
  }
  ui.text(`${o.result.right} of 8 in the right place`, { size: 28, weight: 700, color: o.result.right === 8 ? GOOD : WARN });
  ui.text('The planets with a tick are in the right place. Move the others and check again.', { size: 20 });
}

function drawGuess(ui, app) {
  const g = app.state.guess;
  ui.title('Who Am I?', { size: 30 });
  if (!g.round) {
    ui.text('Press Next Planet on the left to start.', { size: 21, color: THEME.dim });
    return;
  }
  const p = BY_ID[g.id];
  ui.heading('Clues', { size: 22 });
  for (let i = 0; i < g.clue; i++) ui.text(`${i + 1}.  ${p.clues[i]}`, { size: 20 });
  if (g.answer == null) {
    if (g.clue < 3) ui.buttons([{ id: 'guess-clue', label: 'Another Clue', onClick: () => app.moreClue() }], { height: 46, size: 19 });
    ui.heading('Which planet am I?', { size: 22 });
    ui.buttons(g.options.map((id) => ({ id: `guess-${id}`, label: BY_ID[id].name, onClick: () => app.guess(id) })), { cols: 2, height: 52, size: 20, gap: 8 });
    return;
  }
  const right = g.answer === g.id;
  ui.text(right ? `Correct: ${g.points} points` : 'Not this time', { size: 28, weight: 700, color: right ? GOOD : BAD });
  ui.text(`It is ${p.name}. ${p.tag}.`, { size: 21 });
  ui.text(p.facts[0], { size: 19, color: THEME.dim });
}

// ───────────────────────── The floating card, and the settings ─────────────────────────

export function drawCard(ui, app) {
  const e = app.state.explain;
  if (!e) return;
  return drawCaption(ui, app, e);
  ui.header(e.title);
  ui.text(e.text, { size: 22 });
}

/** The lesson's part of the settings pop-up: how strongly the room becomes space. */
export function drawSpaceSettings(ui, app) {
  ui.heading('Space filter', { size: 22 });
  ui.text('How much of the real room still shows through. Light keeps the room clear, Deep makes it feel like open space.', { size: 18, color: THEME.dim });
  ui.buttons(SPACE_LEVELS.map((l, i) => ({ id: `space-${l.id}`, label: l.label, active: app.space.level === i, onClick: () => app.setSpaceLevel(i) })), { height: 54, size: 21, gap: 10 });
}
