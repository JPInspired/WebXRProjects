import * as THREE from 'three';
import { LessonApp, PANEL_Z } from '../../../shared/LessonApp.js';
import { CanvasPanel, THEME } from '../../../shared/ui/CanvasPanel.js';
import { addContactShadows } from '../../../shared/util/contactShadows.js';
import { studioReflections } from '../../../shared/util/reflections.js';
import { newTeacherSession } from '../../../shared/net/teacherKey.js';
import { goSameSite } from '../../../shared/util/nav.js';
import { sound } from '../../../shared/util/sound.js';
import { PARTS, STEPS, HOSTING, HABITS } from './steps.js';
import { BENCH, BALL_R, BASKET_R, BASKET_H, SHAPES, makeBench, makeShape, makePad, makeThrowBall, makeBasket, makeBeacon } from './props.js';

// Pilot Tutorial: a practice lesson for teachers. One step at a time on the card in the middle (steps.js): looking
// around, pointing, picking up and throwing, the lab and its menus, then a practice class and how to host it. It
// teaches on the same menus every lesson has, and each step ticks itself when it is done; any step can be skipped.
// Progress is kept for this visit (sessionStorage), so it survives the reload that starts a class.

const SAVE = 'webxr-classes:pilot-tutorial';
const GREEN = 0x4ade80;
const AMBER = 0xffc247;
const PAD_X = [0.09, 0.2, 0.31];
const BASKET_AT = new THREE.Vector3(0.72, 0, -0.55); // beside and beyond the bench, on the floor (the lab's own x and z)

// scratch objects reused every frame (no garbage for the headset to collect)
const _head = new THREE.Vector3(), _fwd = new THREE.Vector3(), _to = new THREE.Vector3(), _p = new THREE.Vector3();

class App extends LessonApp {
  constructor() {
    super({ labPos: new THREE.Vector3(0, 1.1, 0), camPos: new THREE.Vector3(0, 1.45, 1.35), camTarget: new THREE.Vector3(0, 1.05, 0) });
    let saved = {};
    try { saved = JSON.parse(sessionStorage.getItem(SAVE) || '{}'); } catch { /* start afresh */ }
    this.done = new Set(Array.isArray(saved.done) ? saved.done : []);
    this.current = STEPS.some((s) => s.id === saved.at) ? saved.at : STEPS[0].id;
    this.seen = {}; // what the current step has noticed so far
    this.initLesson();
    this.start();
    this.recenter();
    this.watchControls();
    this.ready = true; // (from now on, bringing the lab back is the teacher doing it)
    this.enter();
  }

  initLesson() {
    studioReflections(this);
    this.explainPanel.mesh.position.set(0, 0.62, -0.1); // (messages from the class sit above the step card)
    this.guide = new CanvasPanel({ width: 0.74, height: 0.7, pxPerMeter: 1200, name: 'guide', fit: 0.16 });
    this.guide.mesh.position.set(0, 0.16, -0.12);
    this.lab.add(this.guide.mesh);
    this.panels.push(this.guide);
    this.guide.setBuilder((ui) => this.drawStep(ui));
    this.controlPanel.setBuilder((ui) => this.drawProgress(ui));
    this.infoPanel.setBuilder((ui) => this.drawReference(ui));

    this.kit = new THREE.Group();
    this.items = new THREE.Group();
    this.kit.add(makeBench(), this.items);
    this.lab.add(this.kit);
    this.shapes = SHAPES.map((spec, i) => {
      const mesh = makeShape(spec);
      const shape = { spec, mesh, home: new THREE.Vector3(-0.31 + i * 0.1, BENCH + spec.half, 0.09), pad: makePad(spec.color), placed: false };
      shape.pad.position.set(PAD_X[i], BENCH, 0.03);
      mesh.userData.handler = { grab: () => this.grabShape(shape), describe: () => null };
      this.items.add(mesh);
      this.kit.add(shape.pad);
      return shape;
    });
    this.ball = { mesh: makeThrowBall(), home: new THREE.Vector3(0, BENCH + BALL_R, 0.12), v: null, rest: 0, trail: [] };
    this.ball.mesh.userData.handler = { grab: () => this.grabBall() };
    this.items.add(this.ball.mesh);
    this.homeThings();
    addContactShadows(this, this.items, BENCH);

    this.basket = makeBasket();
    this.scene.add(this.basket);
    this.beacons = [1, -1, 2].map((turn) => {
      const b = makeBeacon();
      b.userData.turn = turn * Math.PI / 2; // left, right, behind
      this.scene.add(b);
      return b;
    });
  }

  /** Bring Lab to Me (Reset View on a computer): the same as everywhere, and it ticks its step. */
  recenter() {
    super.recenter();
    if (this.ready && this.current === 'recenter') this.complete();
  }

  /** Notice the lab being moved, without changing what that does. */
  watchControls() {
    const it = this.interaction;
    const grab = it.grabLab.bind(it), release = it.releaseLab.bind(it);
    const from = new THREE.Vector3();
    it.grabLab = (c) => {
      this.lab.getWorldPosition(from);
      grab(c);
    };
    it.releaseLab = (c) => {
      const held = it.labGrabber === c;
      release(c);
      if (held && this.current === 'move' && this.lab.position.distanceTo(from) > 0.08) this.complete();
    };
  }

  // ───────────── the steps ─────────────

  /** How this person is using the lesson now. */
  way() {
    if (!this.presenting) return 'screen';
    return this.interaction?.controllers.some((c) => c.userData.inputSource?.hand) ? 'hands' : 'controllers';
  }

  get step() {
    return STEPS.find((s) => s.id === this.current);
  }

  /** The steps for this person: by their part in the class, and what their way of using the lesson can do. */
  steps() {
    const way = this.way();
    return STEPS.filter((s) => (!s.role || (s.role === 'student') === this.followsAdmin) && (!s.modes || s.modes.includes(way)));
  }

  count() {
    const list = this.steps().filter((s) => s.id !== 'finish');
    return [list.filter((s) => this.done.has(s.id)).length, list.length];
  }

  save() {
    try { sessionStorage.setItem(SAVE, JSON.stringify({ done: [...this.done], at: this.current })); } catch { /* not remembered: fine */ }
  }

  goTo(id) {
    this.current = id;
    this.enter();
  }

  move(by) {
    const list = this.steps();
    const at = STEPS.findIndex((s) => s.id === this.current);
    const next = by > 0 ? list.find((s) => STEPS.indexOf(s) > at) : [...list].reverse().find((s) => STEPS.indexOf(s) < at);
    if (next) this.goTo(next.id);
  }

  /** A step has just been opened: set its things out. */
  enter() {
    const id = this.current;
    this.seen = { settings: this.settingsNow(), tabs: new Set(), presses: 0 };
    this.homeThings();
    for (const s of this.shapes) s.pad.visible = id === 'pickup';
    this.basket.visible = id === 'throw';
    this.placeBeacons();
    if (id === 'finish' && !this.done.has(id)) this.complete();
    this.save();
    this.refresh();
  }

  complete() {
    if (this.done.has(this.current)) return;
    this.done.add(this.current);
    this.save();
    sound.done();
    this.interaction?.pulseAll(0.6, 120);
    this.guide.flashDone();
    this.sparks?.burst(this.guide.mesh);
    this.refresh();
  }

  startAgain() {
    this.done.clear();
    this.goTo(STEPS[0].id);
  }

  settingsNow() {
    return [sound.muted, this.state.speak, this.state.seated].join();
  }

  /** The lights go round wherever you are facing when the step opens. */
  placeBeacons() {
    const on = this.current === 'look';
    for (const b of this.beacons) {
      b.visible = on;
      b.userData.held = 0;
      b.userData.found = false;
      b.userData.colour(AMBER);
    }
    if (!on) return;
    const cam = this.viewCamera();
    cam.getWorldDirection(_fwd);
    const yaw = Math.atan2(-_fwd.x, -_fwd.z);
    if (this.presenting) cam.getWorldPosition(_head);
    else _head.copy(this.controls.target);
    const r = this.presenting ? 1.6 : 2.6;
    for (const b of this.beacons) {
      const a = yaw + b.userData.turn;
      b.position.set(_head.x - Math.sin(a) * r, _head.y + 0.05, _head.z - Math.cos(a) * r);
    }
  }

  /** What the current step is waiting for. */
  check(dt) {
    const id = this.current, seen = this.seen;
    if (id === 'look') {
      const cam = this.viewCamera();
      cam.getWorldPosition(_head);
      cam.getWorldDirection(_fwd);
      for (const b of this.beacons) {
        if (b.userData.found) continue;
        const looking = _to.copy(b.position).sub(_head).normalize().dot(_fwd) > 0.92;
        b.userData.held = looking ? b.userData.held + dt : 0;
        if (b.userData.held > 0.35) {
          b.userData.found = true;
          b.userData.colour(GREEN);
          sound.tap();
        }
      }
      if (this.beacons.every((b) => b.userData.found)) this.complete();
    }
    if (id === 'settings' && this.settingsNow() !== seen.settings) this.complete();
    if (id === 'help' && this.popupOpen === 'Help') this.complete();
    if (id === 'hide') {
      if (this.menusHidden) seen.hidden = true;
      else if (seen.hidden) this.complete();
    }
    const pr = this.presence, tools = this.classTools;
    if (!pr) return;
    if (id === 'start') this.complete();
    if (id === 'join' && pr.peers.size) this.complete();
    if (id === 'menu' && this.adminShown && !seen.tabs.has(this.adminTab)) {
      seen.tabs.add(this.adminTab);
      this.guide.redraw();
      if (seen.tabs.size >= 4) this.complete();
    }
    if (id === 'pause') {
      if (tools?.paused) seen.paused = true;
      else if (seen.paused) this.complete();
    }
    if (id === 'timer' && tools?.timerEnd) this.complete();
    if (id === 'bench' && this.behind === 'bench') this.complete();
    if (id === 'students' && (this.showWork || this.admin?.closed)) this.complete();
    if (id === 'student') {
      if (tools?.paused) seen.paused = true;
      if (tools?.timerEnd) seen.timed = true;
      if (seen.paused && seen.timed && !tools.paused) this.complete();
    }
  }

  /** Start a practice class from inside the lesson: the same as the button on the start screen. */
  async startClass() {
    const url = new URL(location.href);
    try {
      url.searchParams.set('session', await newTeacherSession());
    } catch (e) {
      this.explain({ title: 'The Class Did Not Start', text: e.message });
      return;
    }
    url.searchParams.set('host', '1');
    const go = () => { goSameSite(url.toString()); };
    const session = this.renderer.xr.getSession();
    if (session) session.end().then(go, go);
    else go();
  }

  // ───────────── things to pick up and throw ─────────────

  homeThings() {
    for (const s of this.shapes) {
      s.placed = false;
      s.mesh.position.copy(s.home);
    }
    this.ball.v = null;
    this.ball.rest = 0;
    this.ball.mesh.position.copy(this.ball.home);
  }

  grabShape(shape) {
    shape.placed = false;
    const local = new THREE.Vector3();
    return {
      move: (p) => shape.mesh.position.copy(this.items.worldToLocal(local.copy(p))),
      release: (p) => {
        this.items.worldToLocal(local.copy(p));
        const pad = shape.pad.position;
        const onPad = this.current === 'pickup' && Math.hypot(local.x - pad.x, local.z - pad.z) < 0.075 && Math.abs(local.y - BENCH) < 0.2;
        if (onPad) {
          shape.placed = true;
          shape.mesh.position.set(pad.x, BENCH + shape.spec.half, pad.z);
          sound.tap();
          this.guide.redraw();
          if (this.shapes.every((s) => s.placed)) this.complete();
        } else if (Math.abs(local.x) < 0.4 && Math.abs(local.z) < 0.21) shape.mesh.position.set(local.x, BENCH + shape.spec.half, local.z);
        else shape.mesh.position.copy(shape.home); // (let go off the bench: it goes back)
      },
    };
  }

  grabBall() {
    const b = this.ball;
    b.v = null;
    b.rest = 0;
    b.trail.length = 0;
    const local = new THREE.Vector3();
    return {
      move: (p) => {
        b.mesh.position.copy(this.items.worldToLocal(local.copy(p)));
        const now = performance.now();
        b.trail.push({ t: now, p: p.clone() });
        while (b.trail.length > 2 && now - b.trail[0].t > 110) b.trail.shift();
      },
      release: (p) => {
        const first = b.trail[0];
        const secs = first ? (performance.now() - first.t) / 1000 : 0;
        b.v = secs > 0.02 ? new THREE.Vector3().copy(p).sub(first.p).divideScalar(secs).clampLength(0, 7) : new THREE.Vector3();
        if (this.current === 'throw' && b.v.length() > 0.9) this.complete();
      },
    };
  }

  /** The ball in flight: it falls, bounces, stays in the basket if it lands there, and goes home when it is done. */
  fly(dt) {
    const b = this.ball;
    if (!b.v || this.interaction.isHeld(b.mesh)) return;
    this.items.updateWorldMatrix(true, false);
    const p = this.items.localToWorld(_p.copy(b.mesh.position));
    const wasAbove = p.y;
    b.v.y -= 9.81 * dt;
    p.addScaledVector(b.v, dt);
    // the floor, or the bench top under it
    const local = this.items.worldToLocal(_to.copy(p));
    const overBench = Math.abs(local.x) < 0.4 && Math.abs(local.z) < 0.21 && local.y > BENCH - 0.02;
    const floor = overBench ? this.items.localToWorld(_fwd.set(0, BENCH, 0)).y + BALL_R : BALL_R;
    if (this.basket.visible) {
      const off = Math.hypot(p.x - this.basket.position.x, p.z - this.basket.position.z);
      const mouth = this.basket.position.y + BASKET_H;
      if (off < BASKET_R - BALL_R * 0.5 && wasAbove >= mouth && p.y < mouth && !b.scored) {
        b.scored = true;
        sound.done();
        this.sparks.burst(this.guide.mesh); // (the card that says so)
        this.seen.scored = true;
        this.guide.redraw();
      }
      if (b.scored) { // (inside the basket: down to its floor)
        p.x = THREE.MathUtils.lerp(p.x, this.basket.position.x, Math.min(1, dt * 8));
        p.z = THREE.MathUtils.lerp(p.z, this.basket.position.z, Math.min(1, dt * 8));
        b.v.x = b.v.z = 0;
      }
    }
    if (p.y < floor) {
      p.y = floor;
      if (b.v.y < -0.6) sound.put();
      b.v.y = b.v.y < -0.6 ? -b.v.y * 0.5 : 0;
      b.v.x *= 0.75;
      b.v.z *= 0.75;
      b.mesh.rotation.x += b.v.z * dt * 20;
      b.mesh.rotation.z -= b.v.x * dt * 20;
    }
    b.rest = b.v.lengthSq() < 0.02 ? b.rest + dt : 0;
    b.mesh.position.copy(this.items.worldToLocal(p));
    if (b.rest > 2.5 || _to.copy(b.mesh.position).length() > 5) {
      b.v = null;
      b.scored = false;
      b.mesh.position.copy(b.home);
    }
  }

  // ───────────── the panels ─────────────

  drawStep(ui) {
    const step = this.step;
    const list = this.steps();
    const done = this.done.has(step.id);
    const way = this.way();
    const part = PARTS.find(([id]) => id === step.part)[1];
    ui.text(`${part} · step ${Math.max(1, list.indexOf(step) + 1)} of ${list.length}`, { size: 22, weight: 700, color: THEME.accent });
    ui.heading(step.name, { size: 36 });
    const needsClass = step.class && !this.presence;
    ui.text(needsClass ? 'This needs a class. Go to Start a Class first, or skip this step.' : typeof step.text === 'string' ? step.text : step.text[way] ?? step.text.controllers, { size: 25 });
    if (step.colleague && !needsClass) ui.text('With a colleague.', { size: 21, color: THEME.warn });
    ui.gap(6);
    if (step.id === 'press') ui.buttons([{ id: 'press', label: this.seen.presses >= 3 ? 'Pressed Three Times' : `Press Me (${this.seen.presses} of 3)`, active: this.seen.presses >= 3, onClick: () => { this.seen.presses++; if (this.seen.presses >= 3) this.complete(); } }], { height: 68, size: 26 });
    if (step.id === 'pickup') ui.text(`${this.shapes.filter((s) => s.placed).length} of 3 placed.`, { size: 23, color: THEME.dim });
    if (step.id === 'throw' && this.seen.scored) ui.text('In the basket. Well done.', { size: 23, color: THEME.good });
    if (step.id === 'start') {
      if (this.presence) ui.text(`Your class is running. The code is ${this.presence.code}.`, { size: 25, color: THEME.good });
      else ui.buttons([{ id: 'start-class', label: 'Start a Practice Class', onClick: () => this.startClass() }], { height: 64, size: 25 });
    }
    if (step.id === 'join' && this.presence) {
      ui.heading(this.presence.code, { size: 64 });
      ui.text(this.presence.peers.size ? `${this.presence.peers.size} joined.` : 'Nobody has joined yet.', { size: 22, color: THEME.dim });
    }
    if (step.id === 'menu' && this.seen.tabs.size) ui.text(`Tabs seen: ${this.seen.tabs.size} of 4.`, { size: 22, color: THEME.dim });
    if (step.id === 'hosting') {
      for (const [heading, lines] of HOSTING) {
        ui.heading(heading, { size: 24 });
        for (const line of lines) ui.text(`•  ${line}`, { size: 21 });
      }
    }
    if (step.id === 'habits') for (const line of HABITS) ui.text(`•  ${line}`, { size: 22 });
    if (step.id === 'finish') {
      const [n, total] = this.count();
      ui.text(`${n} of ${total} steps done.`, { size: 24, color: THEME.dim });
    }
    if (done && step.id !== 'finish') ui.text('✓ Done', { size: 27, weight: 800, color: THEME.good });
    ui.gap(8);
    const reading = step.id === 'hosting' || step.id === 'habits';
    const buttons = [{ id: 'back', label: 'Back', disabled: list.indexOf(step) <= 0, onClick: () => this.move(-1) }];
    if (step.id === 'finish') buttons.push({ id: 'again', label: 'Start Again', onClick: () => this.startAgain() });
    else if (reading) buttons.push({ id: 'got', label: 'Got It', active: true, onClick: () => { this.complete(); this.move(1); } });
    else buttons.push({ id: 'next', label: done ? 'Next' : 'Skip', active: done, onClick: () => this.move(1) });
    ui.buttons(buttons, { height: 62, size: 25, gap: 12 });
  }

  drawProgress(ui) {
    const [n, total] = this.count();
    ui.heading('Your Progress', { size: 30 });
    ui.text(`${n} of ${total} steps done. Tap any step to go to it.`, { size: 20, color: THEME.dim });
    const list = this.steps();
    for (const [part, label] of PARTS) {
      ui.heading(label, { size: 22 });
      ui.buttons(list.filter((s) => s.part === part).map((s) => ({ id: `go-${s.id}`, label: `${this.done.has(s.id) ? '✓ ' : ''}${s.name}`, active: s.id === this.current, onClick: () => this.goTo(s.id) })), { cols: 2, height: 46, size: 18, gap: 8 });
    }
  }

  /** Behind Help in the menu bar: the controls on one card. */
  drawReference(ui) {
    ui.heading('The Controls', { size: 30 });
    const lines = {
      controllers: ['Trigger: press a button, or pick something up.', 'Grip on empty space: move the whole lab.', 'B on the right controller: hide or show the menus.', 'Thumbstick while pointing at a panel: scroll it.'],
      hands: ['Pinch: press a button, or pick something up.', 'Close your hand around something to hold it.', 'Turn a palm to your face for Menus and Move.'],
      screen: ['Click: press a button.', 'Drag an object to move it.', 'Drag the background to look around.', 'Mouse wheel over a panel: scroll it.'],
    }[this.way()];
    for (const line of lines) ui.text(`•  ${line}`, { size: 22 });
    ui.text('The buttons under the lesson’s panel are the same in every lesson: Help or Activity, Settings, Leave Lesson and, in a class, Class.', { size: 21, color: THEME.dim });
  }

  // ───────────── the class ─────────────

  /** For the teacher: how far each person has got (Teacher menu → Students). */
  progress() {
    const [n, total] = this.count();
    return total ? n / total : null;
  }

  netState() {
    return { at: this.current };
  }

  createReplica() {
    return { group: new THREE.Group(), apply: () => {} };
  }

  // ───────────── every frame ─────────────

  grabTargets() {
    return [...this.shapes.map((s) => s.mesh), this.ball.mesh];
  }

  refresh() {
    this.explainPanel.mesh.visible = !!this.state.explain;
    this.guide?.redraw();
    this.redrawPanels();
  }

  onXRStart() {
    this.waitingFor = 0.6; // (the lights are set out once the headset knows where you are)
  }

  onXREnd() {
    this.waitingFor = 0.1;
  }

  update(dt) {
    if (this.waitingFor > 0 && (this.waitingFor -= dt) <= 0) {
      this.enter();
    }
    // hands or controllers picked up, or a class joined: the card is written again, and a step that is not for this
    // person gives way to the next one that is
    const way = this.way(), follows = this.followsAdmin;
    if (way !== this.shownWay || follows !== this.shownFollows) {
      this.shownWay = way;
      this.shownFollows = follows;
      if (!this.steps().some((s) => s.id === this.current)) this.move(1);
      this.refresh();
    }
    this.check(dt);
    this.fly(dt);
    this.kit.visible = !this.benchHidden;
    // the basket stands on the floor beside the bench, wherever the lab is (not while the ball is in the air)
    if (this.basket.visible && !this.ball.v) {
      this.lab.updateMatrixWorld();
      this.basket.position.copy(BASKET_AT).applyMatrix4(this.lab.matrixWorld);
      this.basket.position.y = 0;
    }
    // while a menu card is open in front, the step card stands to the right of it, still readable
    const aside = !!this.popupOpen || !!this.adminShown;
    if (aside !== this.aside) {
      this.aside = aside;
      this.guide.mesh.position.x = aside ? Math.min(this.panelX, 0.7) : 0;
      this.guide.mesh.position.z = aside ? PANEL_Z : -0.12;
      this.guide.mesh.rotation.y = aside ? -0.42 : 0;
    }
  }
}

window.app = new App();
