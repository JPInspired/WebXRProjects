import * as THREE from 'three';
import { LessonApp } from '../../../shared/LessonApp.js';
import { CanvasPanel } from '../../../shared/ui/CanvasPanel.js';
import { sound } from '../../../shared/util/sound.js';
import { STATIONS, PLANETS, BY_ID, MNEMONIC } from './data/bodies.js';
import { World } from './model/World.js';
import { Space } from './model/Space.js';
import { SpaceSound } from './model/SpaceSound.js';
import { updatePointScale } from '../../../shared/fx/Blend.js';
import { setAnisotropy } from './model/Textures.js';
import { drawControls, drawInfo, drawCard, drawSpaceSettings } from './ui/panels.js';

// Solar System: loosely from the Inspired lesson plan "Planets Mixed Reality". The students stand inside a planetarium: the room
// takes on the look of space, and the Sun, the planets, two belts of rocks and ice, the comets and the Oort Cloud stand round them in
// a wide arc, in order from the Sun. They turn the sky by pulling it sideways, press a world to bring it close (its moons start to
// orbit and its facts appear), and can line the planets up by real size or real distance. The lesson's objectives:
//   identify the planets  ·  understand how they differ in size and position  ·  explain how they are ordered
// Activities: Explore · Put in Order (the plan's main task) · Who Am I? (the plenary: describe a planet without its label).
// The teacher can bring every student to the same world.

const POINTS = [10, 6, 3]; // Who Am I: points for guessing after one, two or three clues

class App extends LessonApp {
  constructor() {
    // the side menus sit further out than usual, so the worlds in front of the student are not hidden behind them
    super({ labPos: new THREE.Vector3(0, 1.2, 0), camPos: new THREE.Vector3(0, 1.5, 0.9), camTarget: new THREE.Vector3(0, 1.4, -0.6), background: 0x00010a, panelX: 1.0 });
    this.state = {
      ...this.state,
      mode: 'explore',
      view: 'order',
      focus: null,
      labels: true,
      compare: false,
      peel: false,
      moon: null,
      guess: { round: 0, id: null, options: [], answer: null, score: 0, played: 0, points: 0, clue: 1, seen: [] },
      explain: {
        title: 'Welcome to the Solar System',
        text: 'You are standing in a planetarium. The Sun and its planets stand around you in a row, in order from the Sun. Pull the sky sideways to turn it, and press a planet to look closer.',
      },
    };
    this.orderState = { solved: false, result: null };
    this.initLesson();
    this.classCopy = false; // (the worlds stand round each student, with no bench to copy: shared/net/LabMirror.js)
    this.start();
  }

  initLesson() {
    this.lab.remove(this.explainPanel.mesh);
    this.explainPanel = new CanvasPanel({ width: 0.66, height: 0.24, name: 'card' });
    this.explainPanel.mesh.position.set(0, -0.14, 0.14); // below the worlds, between the side menus
    this.explainPanel.mesh.rotation.x = -0.3;
    this.lab.add(this.explainPanel.mesh);
    this.panels = [this.controlPanel, this.infoPanel, this.explainPanel];
    this.grid.visible = false;
    setAnisotropy(Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));

    // lighting: the Sun is the one strong light (on the left of the sky); a little fill so the dark sides are not lost
    const lights = [];
    this.scene.traverse((o) => { if (o.isLight) lights.push(o); });
    const hemi = lights.find((l) => l.isHemisphereLight);
    this.sunLight = lights.find((l) => l.isDirectionalLight);
    hemi.intensity = 0.32;
    this.sunLight.intensity = 3.3;
    this.sunLight.color.set(0xfff3dd);
    this.scene.add(this.sunLight.target);

    this.space = new Space(this);
    this.sound = new SpaceSound();
    document.addEventListener('pointerdown', () => this.sound.start(), { once: true });
    this.scene.add(this.space.group);
    this.world = new World(this);
    this.scene.add(this.world.root);
    this.world.shuffleOrder();
    this.world.init().catch((e) => {
      // no quiet fallback: say what went wrong
      this.explain({ title: 'Some Pictures Did Not Load', text: `The surface pictures could not be loaded (${e.message}). Reload the page to try again.` });
    });
    this.placeSpace();

    this.controlPanel.setBuilder((ui) => drawControls(ui, this));
    this.infoPanel.setBuilder((ui) => drawInfo(ui, this));
    this.explainPanel.setBuilder((ui) => drawCard(ui, this));
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea')) return;
      if (e.key === 'ArrowRight') this.step(1);
      else if (e.key === 'ArrowLeft') this.step(-1);
    });
  }

  // ───────────── where the sky is ─────────────

  /** The sky is centred on the student's head, turned the way the lab faces. */
  placeSpace() {
    const head = new THREE.Vector3();
    if (this.presenting) this.renderer.xr.getCamera().getWorldPosition(head);
    else head.copy(this.camPos);
    this.world.root.position.set(head.x, head.y + 0.2, head.z); // the worlds a little above eye level, clear of the side menus
    this.world.root.rotation.set(0, this.lab.rotation.y, 0);
  }

  placeInFrontOfUser() {
    super.placeInFrontOfUser();
    this.placeSpace();
  }

  recenter() {
    super.recenter();
    if (!this.presenting) this.placeSpace();
  }

  onXRStart() {
    this.space.apply();
    this.sound.start();
  }

  onXREnd() {
    this.space.apply();
    this.placeSpace();
  }

  /** The headset is struggling: fewer rocks. */
  onLite(level) {
    for (const s of this.world.stations) s.setLite(level > 0);
  }

  // ───────────── what is shown ─────────────

  /** The station being looked at: the teacher's while they show everyone, otherwise mine. */
  get station() {
    const id = this.teacherShow ?? this.state.focus;
    return id ? BY_ID[id] : null;
  }

  get orderSlots() {
    return this.world.order.slots;
  }

  setMode(mode) {
    if (mode === this.state.mode) return;
    this.leaveFocus();
    this.state.mode = mode;
    this.state.moon = null;
    this.state.focus = null;
    this.world.order.selected = null;
    this.world.order.dragging = null;
    if (mode === 'order') {
      this.state.labels = true;
      this.world.shuffleOrder();
      this.orderState = { solved: false, result: null };
      this.explain({ title: 'Put Them in Order', text: 'The planets are mixed up. Put them in order from the Sun, with the closest at number 1. Drag a planet to a number, or press two planets to swap them.' });
    } else if (mode === 'guess') {
      this.explain({ title: 'Who Am I?', text: 'A planet appears with no name. Read the clues in Activity, and pick its name as soon as you can.' });
      this.newRound();
    } else {
      this.state.labels = true;
      this.explain({ title: 'Explore', text: 'Pull the sky sideways to turn it, or press a planet to look closer. Names can be hidden on the left.' });
    }
    sound.tap();
    this.refresh();
  }

  setView(view) {
    this.state.view = view;
    this.leaveFocus();
    this.state.focus = null;
    this.state.moon = null;
    this.world.beam = null;
    this.world.scrollX = 0;
    this.state.explain = null;
    sound.tap();
    this.refresh();
  }

  /** Look closely at a world. `swiped`: the row has just been turned to it by hand. */
  look(id, swiped = false) {
    if (this.teacherShow && id !== this.teacherShow) return; // the teacher is showing everyone one world
    if (this.state.mode !== 'explore') this.setMode('explore');
    if (this.state.focus === id && !swiped) return;
    if (this.state.focus !== id) this.leaveFocus();
    this.state.focus = id;
    this.state.moon = null;
    this.state.peel = false;
    this.world.byId.venus.peel(false);
    this.state.explain = null;
    const st = this.world.byId[id];
    st.select(null);
    st.setDetail(true);
    sound.tap();
    this.refresh();
  }

  /** Back to the whole row. */
  overview() {
    this.leaveFocus();
    this.state.focus = null;
    this.state.moon = null;
    sound.tap();
    this.refresh();
  }

  /** The world that was being looked at lets go of its big pictures. */
  leaveFocus() {
    const was = this.state.focus && this.world.byId[this.state.focus];
    if (was) {
      was.setDetail(false);
      was.select(null);
    }
  }

  step(d) {
    if (this.state.mode !== 'explore' || this.teacherShow) return;
    const i = STATIONS.findIndex((s) => s.id === this.state.focus);
    this.look(STATIONS[(i < 0 ? (d > 0 ? 0 : STATIONS.length - 1) : i + d + STATIONS.length) % STATIONS.length].id);
  }

  pickMoon(id) {
    const st = this.station && this.world.byId[this.station.id];
    if (!st) return;
    this.state.moon = this.state.moon === id ? null : id;
    st.select(this.state.moon);
    sound.tap();
    this.refresh();
  }

  toggleLabels() {
    this.state.labels = !this.state.labels;
    sound.tap();
    this.refresh();
  }

  toggleCompare() {
    this.state.compare = !this.state.compare;
    sound.tap();
    this.refresh();
  }

  togglePeel() {
    this.state.peel = !this.state.peel;
    this.world.byId.venus.peel(this.state.peel);
    sound.tap();
    this.refresh();
  }

  startBeam() {
    this.world.startBeam();
    this.explain({ title: 'A Beam of Light', text: 'Light is the fastest thing there is, yet it takes about 8 minutes to reach Earth and over 4 hours to reach Neptune. Watch it pass each planet.' });
  }

  setSpaceLevel(i) {
    this.space.setLevel(i);
    sound.tap();
    this.refresh();
  }

  settingsSections(ui) {
    drawSpaceSettings(ui, this);
  }

  // ───────────── put them in order ─────────────

  orderTap(id) {
    const o = this.world.order;
    this.clearCheck();
    if (!o.selected) o.selected = id;
    else if (o.selected === id) o.selected = null;
    else {
      this.world.swap(o.selected, id);
      o.selected = null;
      sound.put();
    }
    this.refresh();
  }

  orderDrop(id, slot) {
    this.clearCheck();
    this.world.order.selected = null;
    this.world.move(id, slot);
    this.refresh();
  }

  clearCheck() {
    this.world.order.checked = null;
    this.orderState = { solved: false, result: null };
  }

  orderCheck() {
    const slots = this.world.order.slots;
    const right = slots.filter((id, i) => id === PLANETS[i].id).length;
    this.world.order.checked = new Set(PLANETS.map((p) => p.id));
    this.orderState = { solved: right === 8, result: { right } };
    if (right === 8) {
      this.explain({ title: 'In Order', text: `Every planet is in its place. ${MNEMONIC}: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune.`, done: true });
    } else {
      sound.wrong();
      this.refresh();
    }
  }

  /** Put the first wrong planet where it belongs. */
  orderHint() {
    const o = this.world.order;
    const i = o.slots.findIndex((id, k) => id !== PLANETS[k].id);
    if (i < 0) return;
    this.clearCheck();
    const p = PLANETS[i];
    this.world.swap(o.slots[i], p.id);
    sound.tap();
    this.explain({ title: 'A Hint', text: `Number ${i + 1} is ${p.name}. It is ${p.au} AU from the Sun${i === 0 ? ', the closest of all' : ''}.` });
  }

  orderShuffle() {
    this.world.shuffleOrder();
    this.orderState = { solved: false, result: null };
    this.state.explain = null;
    sound.tap();
    this.refresh();
  }

  // ───────────── who am i ─────────────

  newRound() {
    const g = this.state.guess;
    if (g.round && g.answer == null) g.played++; // skipped
    const left = PLANETS.filter((p) => !g.seen.includes(p.id));
    const pool = left.length ? left : PLANETS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!left.length) g.seen = [];
    g.seen.push(pick.id);
    const others = PLANETS.filter((p) => p.id !== pick.id).sort(() => Math.random() - 0.5).slice(0, 3).map((p) => p.id);
    Object.assign(g, { round: g.round + 1, id: pick.id, options: [pick.id, ...others].sort(() => Math.random() - 0.5), answer: null, clue: 1, points: 0 });
    this.world.byId[pick.id].setDetail(true);
    this.state.explain = null;
    this.refresh();
  }

  moreClue() {
    const g = this.state.guess;
    if (g.clue < 3) g.clue++;
    sound.tap();
    this.refresh();
  }

  guess(id) {
    const g = this.state.guess;
    if (g.answer != null) return;
    g.answer = id;
    g.played++;
    if (id === g.id) {
      g.points = POINTS[g.clue - 1];
      g.score += g.points;
      sound.correct();
    } else sound.wrong();
    this.refresh();
  }

  // ───────────── the teacher shows everyone a world ─────────────

  adminLessonButtons() {
    const st = this.state.focus ? BY_ID[this.state.focus] : null;
    return [{
      heading: 'Show everyone',
      text: this.showAll ? `Everyone is looking at ${st?.title ?? 'the Solar System'}. Pick another planet to move them all to it.` : 'Bring every student to the world you are looking at, to explore it together.',
      buttons: [{ id: 'admin-showall', label: this.showAll ? 'Showing Everyone (Tap to Stop)' : st ? `Show Everyone ${st.name}` : 'Look at a Planet First', active: !!this.showAll, disabled: !st && !this.showAll, onClick: () => this.toggleShowAll() }],
    }];
  }

  toggleShowAll() {
    this.showAll = !this.showAll;
    if (this.showAll && this.state.mode !== 'explore') this.setMode('explore');
    sound.tap();
    this.broadcastAdmin();
    this.refresh();
  }

  adminLessonState() {
    return { show: this.showAll ? this.state.focus : null };
  }

  onAdminLesson(l) {
    const id = l?.show && BY_ID[l.show] ? l.show : null;
    if (id === (this.teacherShow ?? null)) return;
    const was = this.teacherShow;
    this.teacherShow = id;
    if (id) {
      if (this.state.mode !== 'explore') this.setMode('explore');
      this.look(id);
      if (!was) this.explain({ title: 'Look Together', text: 'Your teacher is showing everyone this planet. Read about it in Activity, and look at its moons.' });
    } else this.overview();
    this.refresh();
  }

  // ───────────── shared sessions ─────────────

  netState() {
    return { p: this.station?.id ?? null };
  }

  createReplica() {
    return { group: new THREE.Group(), apply() {} };
  }

  // ───────────── wiring ─────────────

  grabTargets() {
    return this.world.targets;
  }

  /** Planets in the right place in the order activity (known once it has been checked). */
  progress() {
    const r = this.orderState?.result;
    return r ? r.right / 8 : null;
  }

  refresh() {
    this.explainPanel.mesh.visible = !!this.state.explain;
    this.redrawPanels();
  }

  update(dt) {
    this.time = (this.time ?? 0) + dt;
    updatePointScale(this.renderer);
    const head = new THREE.Vector3();
    this.viewCamera().getWorldPosition(head);
    this.space.update(dt, head);
    this.world.update(dt, this.time, head);
    // the Sun's light shines from the left of the sky
    this.sunLight.position.set(-0.85, 0.2, 0.5).normalize().applyQuaternion(this.world.root.quaternion).multiplyScalar(20).add(this.world.root.position);
    this.sunLight.target.position.copy(this.world.root.position);
    // the thumbstick turns the sky
    if (this.presenting) {
      for (const c of this.interaction.controllers) {
        const x = c.userData.inputSource?.gamepad?.axes?.[2] ?? 0;
        if (Math.abs(x) > 0.25) this.world.nudge(x, dt);
      }
    }
    this.satelliteHandlers();
    if (this.isAdmin) {
      const json = JSON.stringify(this.adminLessonState());
      if (json !== this.lastAdminJson) {
        this.lastAdminJson = json;
        this.broadcastAdmin();
      }
    }
  }

  /** Moons and dwarf planets can be pressed too (set once, as each is first seen). */
  satelliteHandlers() {
    for (const st of this.world.stations) {
      for (const sat of [...st.satellites, ...st.dwarfSats]) if (!sat.mesh.userData.handler) sat.mesh.userData.handler = this.world.satelliteHandler(st, sat);
    }
  }
}

window.app = new App();
