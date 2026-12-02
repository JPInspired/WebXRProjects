import * as THREE from 'three';
import { makeLabel } from '../../../../shared/ui/labels.js';
import { sound } from '../../../../shared/util/sound.js';
import { STATIONS, PLANETS, LIGHT as LIGHT_TIMES } from '../data/bodies.js';
import { Station, LIGHT, glowSprite } from './Bodies.js';

// Where everything is. The whole system stands round the student (the sky is centred on their head), like a planetarium:
//  • Overview: all thirteen stations in a wide arc, in order from the Sun, at a comfortable distance. Three rows to choose from:
//      Order (equal spacing, sizes squeezed so every world can be seen), Real Sizes (the planets side by side at their true relative
//      sizes, with the Sun looming behind), Real Distances (spaced as far apart as they really are, with a beam of light to time).
//  • Close up: the chosen station comes forward and grows, its moons start to orbit, the others stay in the arc beside it.
//  • Swipe: grab the sky (or any world) and drag sideways, or use the thumbstick, to turn the row; a quick press on a world looks at it.
// Everything is in "sky" coordinates: x to the right, y up (0 at eye level), z forward is −z, the student at the origin.

const ARC_R = 3.2; // m, the overview arc
const ARC_STEP = 13; // degrees between stations
const CLOSE_R = 1.55; // m, where the chosen station comes to
const CLOSE_STEP = 15; // degrees between stations beside it
const SWIPE_AT = 3.9; // the invisible curtain that catches a swipe, behind the worlds

/** How big each station is in the row (radius in m; belts and clouds about this wide). */
const ROW_R = { sun: 0.4, mercury: 0.07, venus: 0.1, earth: 0.105, mars: 0.08, belt: 0.3, jupiter: 0.26, saturn: 0.19, uranus: 0.15, neptune: 0.145, kuiper: 0.34, comets: 0.28, oort: 0.36 };
/** ... and close up. */
const CLOSE = { sun: 0.38, belt: 0.42, kuiper: 0.42, comets: 0.38, oort: 0.45, saturn: 0.22 };
const closeRadius = (id, kind) => CLOSE[id] ?? (kind === 'planet' ? 0.3 : 0.4);
/** The width of a station including rings and tails, in its own radius (so the row can leave room for it). */
const EXTENT = { saturn: 2.3, comets: 2.0, uranus: 1.1 };

const SIZE_EARTH = 0.036; // Real Sizes: Earth's radius in m
const DIST_PER_AU = 0.18; // Real Distances: metres of the row for each AU
const DIST_ZERO = -2.6; // ... and where the Sun is

const ORDER_Z = -2.0; // the order activity's row
const ORDER_STEP = 0.42;
const ORDER_Y = 0;

/** Real Distances: the inner worlds are so close together that their names (and the beam's times) go at different heights. */
const STAGGER = { sun: 0, mercury: 1, venus: 2, earth: 3, mars: 4, belt: 5 };
const ease = (k) => k * k * (3 - 2 * k);

// scratch objects reused every frame (no garbage for the headset to collect)
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _l = new THREE.Vector3(-0.85, 0.2, 0.5).normalize();
const _q = new THREE.Quaternion();

export class World {
  constructor(app) {
    this.app = app;
    this.root = new THREE.Group(); // the app puts this on the student's head
    this.stations = STATIONS.map((d) => new Station(d));
    this.byId = Object.fromEntries(this.stations.map((s) => [s.id, s]));
    this.targetState = this.stations.map(() => ({ pos: new THREE.Vector3(), r: 0.1, vis: false }));
    this.closeGoal = { pos: new THREE.Vector3(), r: 0.1, vis: false };
    this.scroll = 6; // the station at the middle of the view (a fraction while swiping)
    this.scrollX = 0; // the Real Sizes and Real Distances rows slide in metres
    this.w = 0; // 0 = overview, 1 = close up (eased)
    this.t = 0;
    this.beam = null; // { t, speed } while the light beam is travelling
    this.order = { slots: [], dragging: null, selected: null, checked: null };
    this.swiping = null;

    for (const s of this.stations) {
      s.group.visible = false;
      this.root.add(s.group);
      const label = makeLabel(s.data.name, { height: 0.1, size: 52 });
      label.userData.aspect = label.scale.x / label.scale.y;
      label.visible = false;
      label.renderOrder = 12;
      label.material.depthTest = false;
      s.label = label;
      this.root.add(label);
      s.pick.userData.handler = this.stationHandler(s);
      s.group.position.set(0, 0, -ARC_R);
      s.group.scale.setScalar(0.001);
    }
    this.buildExtras();
  }

  /** Load every picture. */
  async init() {
    await Promise.all(this.stations.map((s) => s.init()));
    const earth = this.byId.earth.maps[0];
    this.scaleEarth.material.map = earth.low;
    this.scaleEarth.material.needsUpdate = true;
  }

  // ───────────── things that are not stations ─────────────

  buildExtras() {
    // the curtain that catches a swipe: a wide, invisible, curved wall behind the worlds
    this.curtain = new THREE.Mesh(new THREE.CylinderGeometry(SWIPE_AT, SWIPE_AT, 4, 48, 1, true), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
    this.curtain.userData.handler = { grab: this.swipeGrab(null) };
    this.curtain.userData.tapOnly = true; // reached with a ray only: a hand reaching out does not pick up the whole sky
    this.root.add(this.curtain);

    // Earth, shown beside a world to compare their sizes
    this.scaleEarth = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 30), new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }));
    this.scaleEarth.visible = false;
    this.scaleEarthLabel = makeLabel('Earth', { height: 0.09, size: 50 });
    this.scaleEarthLabel.userData.aspect = this.scaleEarthLabel.scale.x / this.scaleEarthLabel.scale.y;
    this.scaleEarthLabel.visible = false;
    this.scaleEarthLabel.material.depthTest = false;
    this.root.add(this.scaleEarth, this.scaleEarthLabel);

    // the light beam on the Real Distances row
    this.beamSprite = glowSprite(0xfff1b0, 0.3);
    this.beamSprite.visible = false;
    this.root.add(this.beamSprite);
    this.timeLabels = {};
    for (const [id, time] of LIGHT_TIMES) {
      const l = makeLabel(`${this.byId[id].data.name}\n${time}`, { height: 0.13, size: 46, bg: 'rgba(60, 46, 6, 0.85)', color: '#ffe9a6' });
      l.userData.aspect = l.scale.x / l.scale.y;
      l.visible = false;
      l.material.depthTest = false;
      l.renderOrder = 13;
      this.timeLabels[id] = l;
      this.root.add(l);
    }

    // the order activity: numbered discs where each planet goes, and the Sun at the start of the row
    this.slotMarks = Array.from({ length: 8 }, (_, i) => {
      const m = makeLabel(String(i + 1), { height: 0.1, size: 54, bg: 'rgba(40, 52, 110, 0.85)' });
      m.userData.aspect = m.scale.x / m.scale.y;
      m.position.set((i - 3.5) * ORDER_STEP, ORDER_Y - 0.36, ORDER_Z);
      m.visible = false;
      m.material.depthTest = false;
      m.renderOrder = 12;
      this.root.add(m);
      return m;
    });
    // a tick or a cross over each planet when the order is checked (one picture of each, shared)
    const tick = makeLabel('✓', { height: 0.1, size: 56, bg: 'rgba(30, 110, 60, 0.92)' });
    const cross = makeLabel('✗', { height: 0.1, size: 56, bg: 'rgba(140, 40, 40, 0.92)' });
    this.marks = { right: tick.material.map, wrong: cross.material.map, aspect: tick.scale.x / tick.scale.y };
    this.verdicts = PLANETS.map(() => {
      const v = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.marks.right, transparent: true, depthTest: false }));
      v.visible = false;
      v.renderOrder = 14;
      this.root.add(v);
      return v;
    });
    this.satLabel = makeLabel('Moon', { height: 0.06, size: 48 });
    this.satLabel.visible = false;
    this.satLabel.material.depthTest = false;
    this.satLabel.renderOrder = 14;
    this.root.add(this.satLabel);
  }

  // ───────────── input ─────────────

  /** What a press on a world does: a quick press looks at it; pulling sideways turns the whole sky. */
  stationHandler(station) {
    const swipe = this.swipeGrab(station);
    return {
      grab: (o, mode, p) => (this.app.state.mode === 'order' ? this.orderGrab(station, p) : swipe(o, mode, p)),
      describe: () => (this.app.state.mode === 'order' ? `${station.data.name}: drag it to a number` : `${station.data.name}: press to look closer, pull sideways to turn the sky`),
    };
  }

  /** A grab on the sky itself (or on a world): the swipe. If it hardly moved, it was a press: look at that world. */
  swipeGrab(station) {
    return (o, mode, worldPos) => {
      const startAngle = this.angleOf(worldPos);
      const start = { angle: startAngle, scroll: this.scroll, x: this.scrollX, t: performance.now(), moved: 0, station };
      this.swiping = start;
      return {
        move: (p) => {
          const d = this.angleOf(p) - start.angle;
          start.moved = Math.max(start.moved, Math.abs(d));
          if (start.moved < 0.025) return; // not yet a swipe (a pinch that wobbles a little)
          this.pull(start, d);
        },
        release: () => {
          this.swiping = null;
          if (start.moved < 0.025 && performance.now() - start.t < 700 && start.station) this.app.look(start.station.id);
          else if (start.moved >= 0.025) this.settleSwipe();
        },
      };
    };
  }

  /** Angle round the student of a world position (radians; to the right is more). */
  angleOf(worldPos) {
    _a.copy(worldPos);
    this.root.worldToLocal(_a);
    return Math.atan2(_a.x, -_a.z);
  }

  /** The row follows the hand: dragging right moves the worlds right. */
  pull(start, dAngle) {
    const s = this.app.state;
    if (s.focus || s.view === 'order') {
      this.scroll = THREE.MathUtils.clamp(start.scroll - THREE.MathUtils.radToDeg(dAngle) / (s.focus ? CLOSE_STEP : ARC_STEP), 0, this.stations.length - 1);
    } else {
      this.scrollX = THREE.MathUtils.clamp(start.x - dAngle * 3.2, ...this.xRange(s.view));
    }
  }

  /** Let go: close up, settle on the nearest world (and look at it); in the overview, just stay where it is. */
  settleSwipe() {
    const s = this.app.state;
    if (s.focus) {
      const i = Math.round(this.scroll);
      if (this.stations[i].id !== s.focus) this.app.look(this.stations[i].id, true);
    }
  }

  /** Thumbstick sideways: turn the row. */
  nudge(amount, dt) {
    const s = this.app.state;
    if (s.mode !== 'explore' || s.focus) return; // close up, Previous and Next step from world to world
    if (s.view === 'order') {
      this.scroll = THREE.MathUtils.clamp(this.scroll + amount * dt * 2.4, 0, this.stations.length - 1);
    } else {
      this.scrollX = THREE.MathUtils.clamp(this.scrollX + amount * dt * 1.6, ...this.xRange(s.view));
    }
  }

  /** What is in reach of a hand, a ray or the mouse right now. */
  get targets() {
    const s = this.app.state;
    const list = [];
    for (const st of this.stations) {
      if (!st.group.visible) continue;
      list.push(st.pick);
      if (s.focus === st.id && s.mode === 'explore') for (const sat of [...st.satellites, ...st.dwarfSats]) list.push(sat.mesh);
    }
    if (s.mode === 'explore') list.push(this.curtain);
    return list;
  }

  /** Tapping a moon or dwarf planet: choose it. */
  satelliteHandler(st, sat) {
    return { tap: () => this.app.pickMoon(sat.id), describe: () => sat.name };
  }

  // ───────────── the order activity ─────────────

  /** Pick a world up to place it: it follows the hand along the row, and lands on the nearest number. */
  orderGrab(station, worldPos) {
    const o = this.order;
    const start = { t: performance.now(), x: this.root.worldToLocal(_b.copy(worldPos)).x, moved: 0 };
    o.dragging = { station, pos: new THREE.Vector3() };
    this.root.worldToLocal(o.dragging.pos.copy(worldPos));
    o.dragging.pos.z = ORDER_Z;
    return {
      move: (p) => {
        this.root.worldToLocal(_b.copy(p));
        o.dragging.pos.set(_b.x, THREE.MathUtils.clamp(_b.y, ORDER_Y - 0.5, ORDER_Y + 0.7), ORDER_Z);
        start.moved = Math.max(start.moved, Math.abs(_b.x - start.x));
      },
      release: (p) => {
        o.dragging = null;
        this.root.worldToLocal(_b.copy(p));
        // a quick press without moving is a tap (choose this planet, then another to swap); otherwise drop on the nearest number
        if (performance.now() - start.t < 450 && start.moved < 0.12) this.app.orderTap(station.id);
        else this.app.orderDrop(station.id, THREE.MathUtils.clamp(Math.round(_b.x / ORDER_STEP + 3.5), 0, 7));
      },
    };
  }

  slotX(i) {
    return (i - 3.5) * ORDER_STEP;
  }

  // ───────────── the layout ─────────────

  /** The sky's x range for a row that slides, in metres. */
  xRange(view) {
    if (view === 'size') return [-this.sizeSpan / 2 + 1.4, this.sizeSpan / 2 - 1.4];
    return [-0.8, 5.3];
  }

  /** Real Sizes: where each planet sits on the shelf. */
  sizePositions() {
    if (this.sizeX) return this.sizeX;
    const planets = PLANETS.map((p) => ({ id: p.id, r: p.r * SIZE_EARTH, ext: p.r * SIZE_EARTH * (EXTENT[p.id] ?? 1) }));
    let x = 0;
    this.sizeX = {};
    planets.forEach((p, i) => {
      if (i) x += planets[i - 1].ext + p.ext + 0.12;
      this.sizeX[p.id] = x;
    });
    const end = x + planets[planets.length - 1].ext;
    for (const k of Object.keys(this.sizeX)) this.sizeX[k] -= end / 2;
    this.sizeSpan = end;
    return this.sizeX;
  }

  /** Where this station wants to be in the overview, for the chosen row. */
  overviewTarget(i, st, out) {
    const s = this.app.state;
    const d = st.data;
    if (s.view === 'size') {
      const sx = this.sizePositions();
      if (d.kind === 'planet') return out.pos.set(sx[d.id] - this.scrollX, 0, -3.0), (out.r = d.r * SIZE_EARTH), (out.vis = true), out;
      if (d.id === 'sun') return out.pos.set(-7.5 - this.scrollX * 0.3, 0.6, -15), (out.r = 109 * SIZE_EARTH), (out.vis = true), out;
      out.vis = false;
      return out;
    }
    if (s.view === 'distance') {
      if (d.au > 45 && d.kind !== 'kuiper') { out.vis = false; return out; }
      const x = DIST_ZERO + d.au * DIST_PER_AU - this.scrollX;
      const r = d.id === 'sun' ? 0.05 : d.kind === 'planet' ? 0.014 + 0.012 * Math.sqrt(d.r) : d.kind === 'belt' ? 0.1 : 0.45;
      out.pos.set(x, 0, -3.2);
      out.r = r;
      out.vis = Math.abs(x) < 6;
      return out;
    }
    // Order: an arc, turned by the scroll
    const th = THREE.MathUtils.degToRad((i - this.scroll) * ARC_STEP);
    out.pos.set(Math.sin(th) * ARC_R, 0, -Math.cos(th) * ARC_R);
    out.r = ROW_R[d.id];
    out.vis = Math.abs(th) < 1.75;
    return out;
  }

  /** Close up: the chosen station in front of you, the others in the arc beside it. */
  closeTarget(i, st, out) {
    const d = st.data;
    const p = i - this.scroll;
    const th = THREE.MathUtils.degToRad(p * CLOSE_STEP);
    const k = ease(Math.max(0, 1 - Math.abs(p)));
    const rowR = ROW_R[d.id];
    const closeR = this.closeR(st);
    out.pos.set(Math.sin(th) * ARC_R * (1 - k), 0, -Math.cos(th) * ARC_R * (1 - k) - CLOSE_R * k);
    out.r = rowR * (1 - k) + closeR * k;
    out.vis = Math.abs(p) < 4.6;
    return out;
  }

  /** The size a station is shown at up close: its normal close-up size, or (with Earth beside it) its true size next to Earth's. */
  closeR(st) {
    const d = st.data;
    const base = closeRadius(d.id, d.kind);
    if (this.app.state.compare && (d.kind === 'planet' || d.kind === 'star')) return d.r < 1 ? 0.3 * d.r : 0.3;
    return base;
  }

  /** Where each world goes in the order activity. */
  orderTarget(i, st, out) {
    const d = st.data;
    const o = this.order;
    if (d.id === 'sun') {
      out.pos.set(-2.5, 0.05, ORDER_Z - 0.2);
      out.r = 0.26;
      out.vis = true;
      return out;
    }
    if (d.kind !== 'planet') { out.vis = false; return out; }
    const slot = o.slots.indexOf(d.id);
    const drag = o.dragging?.station === st;
    if (drag) out.pos.copy(o.dragging.pos);
    else out.pos.set(this.slotX(Math.max(0, slot)), ORDER_Y, ORDER_Z);
    out.r = ROW_R[d.id] * 0.78 * (o.selected === d.id ? 1.2 : 1);
    out.vis = true;
    return out;
  }

  /** Who Am I: only the mystery planet, close up. */
  guessTarget(i, st, out) {
    out.vis = st.id === this.app.state.guess.id;
    out.pos.set(0, 0, -CLOSE_R);
    out.r = 0.3;
    return out;
  }

  // ───────────── every frame ─────────────

  update(dt, t) {
    this.t = t;
    const s = this.app.state;
    const focused = s.mode === 'explore' && !!s.focus;
    this.w += ((focused ? 1 : 0) - this.w) * Math.min(1, dt * 4);
    if (focused) {
      const i = this.stations.findIndex((x) => x.id === s.focus);
      if (!this.swiping || !this.swiping.moved) this.scroll += (i - this.scroll) * Math.min(1, dt * 7);
    } else if (!this.swiping && s.mode === 'explore' && s.view === 'order') {
      this.scroll += (Math.round(this.scroll * 2) / 2 - this.scroll) * Math.min(1, dt * 3); // settles on a world or between two
    }

    // the Sun's light, in world space (the Sun is on the left of the sky)
    LIGHT.value.copy(_l).applyQuaternion(this.root.getWorldQuaternion(_q)).normalize();

    const k = Math.min(1, dt * 6);
    this.stations.forEach((st, i) => {
      const goal = this.targetState[i];
      goal.vis = true;
      if (s.mode === 'order') this.orderTarget(i, st, goal);
      else if (s.mode === 'guess') this.guessTarget(i, st, goal);
      else {
        this.overviewTarget(i, st, goal);
        if (this.w > 0.001) {
          const c = this.closeGoal;
          this.closeTarget(i, st, c);
          const e = ease(this.w);
          goal.pos.lerp(c.pos, e);
          goal.r = goal.r * (1 - e) + c.r * e;
          goal.vis = goal.vis || c.vis;
          if (e > 0.5) goal.vis = c.vis;
        }
      }
      const g = st.group;
      if (!g.visible && goal.vis) g.position.copy(goal.pos); // a world that was hidden grows from where it will stand
      const held = this.order.dragging?.station === st; // a planet in the hand keeps up with it
      g.position.lerp(goal.pos, held ? 1 : k);
      const r = goal.vis ? goal.r : 0.001;
      g.scale.setScalar(Math.max(0.001, g.scale.x + (r - g.scale.x) * k));
      g.visible = goal.vis || g.scale.x > 0.004;
      st.setFocus(s.mode === 'explore' && s.focus === st.id ? this.w : s.mode === 'guess' && st.id === s.guess.id ? 1 : 0);
      st.tick(t, dt);
    });

    this.updateLabels();
    this.updateExtras(dt);
  }

  /** Names above the worlds (they can be switched off: Who Am I needs them gone). */
  updateLabels() {
    const s = this.app.state;
    const show = s.labels && (s.mode !== 'guess' || s.guess.answer != null); // (Who Am I shows the name once the planet has been guessed)
    const spread = s.mode === 'explore' && !s.focus && s.view === 'distance';
    for (const st of this.stations) {
      const l = st.label;
      l.visible = show && st.group.visible && st.group.scale.x > 0.01;
      if (!l.visible) continue;
      const dist = Math.max(1, st.group.position.length());
      l.position.copy(st.group.position);
      l.position.y += Math.min(st.group.scale.x * 1.3, 0.55) + 0.07 * (dist / ARC_R) + (spread ? (STAGGER[st.id] ?? 0) * 0.095 : 0);
      const h = THREE.MathUtils.clamp(0.034 * dist, 0.05, 0.16);
      l.scale.set(h * l.userData.aspect, h, 1);
    }
  }

  /** Earth beside a world, the light beam, the order activity's numbers and marks, the chosen moon's name. */
  updateExtras(dt) {
    const s = this.app.state;
    const focusSt = s.focus ? this.byId[s.focus] : null;

    // Earth for scale
    const showEarth = s.mode === 'explore' && s.compare && !!focusSt && (focusSt.data.kind === 'planet' || focusSt.data.kind === 'star') && focusSt.id !== 'earth' && this.w > 0.6;
    this.scaleEarth.visible = showEarth;
    this.scaleEarthLabel.visible = showEarth && s.labels;
    if (showEarth) {
      const f = focusSt.group.scale.x;
      const r = focusSt.data.r;
      const e = r >= 1 ? f / r : 0.3;
      this.scaleEarth.scale.setScalar(Math.max(0.002, e));
      this.scaleEarth.position.set(f + e + 0.35, -0.02, -CLOSE_R);
      this.scaleEarth.rotation.y += dt * 0.2;
      const h = 0.05;
      this.scaleEarthLabel.position.set(this.scaleEarth.position.x, Math.max(e, 0.03) + 0.1, -CLOSE_R);
      this.scaleEarthLabel.scale.set(h * this.scaleEarthLabel.userData.aspect, h, 1);
    }

    // the light beam
    const onDistance = s.mode === 'explore' && !s.focus && s.view === 'distance';
    if (this.beam && onDistance) {
      this.beam.t = Math.min(1.15, this.beam.t + dt / 13);
      const x0 = DIST_ZERO + 0 - this.scrollX;
      const span = 30.1 * DIST_PER_AU;
      const pos = Math.min(1, this.beam.t);
      this.beamSprite.visible = this.beam.t < 1.1;
      this.beamSprite.position.set(x0 + pos * span, 0, -3.2);
      this.beamSprite.scale.setScalar(0.16 + 0.04 * Math.sin(this.t * 20));
    } else {
      this.beamSprite.visible = false;
      if (!onDistance) this.beam = null;
    }
    for (const [id] of LIGHT_TIMES) {
      const st = this.byId[id];
      const l = this.timeLabels[id];
      const reached = this.beam && onDistance && (st.group.position.x - (DIST_ZERO - this.scrollX)) / (30.1 * DIST_PER_AU) <= Math.min(1, this.beam.t);
      l.visible = !!reached && st.group.visible;
      if (l.visible) {
        l.position.set(st.group.position.x, st.group.position.y - 0.16 - (STAGGER[id] ? (STAGGER[id] - 1) * 0.15 : 0), st.group.position.z);
        const h = 0.13;
        l.scale.set(h * l.userData.aspect, h, 1);
      }
    }

    // the order activity
    const order = s.mode === 'order';
    for (const m of this.slotMarks) {
      m.visible = order;
      m.scale.set(0.1 * m.userData.aspect, 0.1, 1);
    }
    PLANETS.forEach((p, i) => {
      const v = this.verdicts[i];
      const c = this.order.checked;
      v.visible = order && !!c && c.has(p.id);
      if (!v.visible) return;
      const st = this.byId[p.id];
      v.position.set(st.group.position.x, st.group.position.y + 0.3, ORDER_Z);
      v.material.map = this.order.slots.indexOf(p.id) === i ? this.marks.right : this.marks.wrong;
      v.scale.set(0.1 * this.marks.aspect, 0.1, 1);
    });

    // the chosen moon's name
    const sat = focusSt && s.moon ? [...focusSt.satellites, ...focusSt.dwarfSats].find((x) => x.id === s.moon) : null;
    this.satLabel.visible = !!sat && s.mode === 'explore' && this.w > 0.6;
    if (this.satLabel.visible) {
      sat.mesh.getWorldPosition(_a);
      this.root.worldToLocal(_a);
      this.satLabel.position.copy(_a);
      this.satLabel.position.y += Math.max(0.05, sat.mesh.scale.x * focusSt.group.scale.x * 1.5 + 0.05);
      if (this.satLabel.userData.for !== sat.id) {
        this.satLabel.userData.for = sat.id;
        const fresh = makeLabel(sat.name, { height: 0.06, size: 48 });
        this.satLabel.material.map?.dispose();
        this.satLabel.material.map = fresh.material.map;
        this.satLabel.userData.aspect = fresh.scale.x / fresh.scale.y;
        fresh.material.dispose();
      }
      this.satLabel.scale.set(0.06 * this.satLabel.userData.aspect, 0.06, 1);
    }
  }

  // ───────────── controls for the app ─────────────

  startBeam() {
    this.beam = { t: 0 };
    sound.tap();
  }

  /** Put the planets in the slots in a new order (never the right one, and never nearly right). */
  shuffleOrder() {
    const ids = PLANETS.map((p) => p.id);
    let slots;
    do slots = [...ids].sort(() => Math.random() - 0.5);
    while (slots.filter((id, i) => id === ids[i]).length > 1);
    this.order.slots = slots;
    this.order.selected = null;
    this.order.checked = null;
  }

  /** The slot a world is in has been swapped with another. */
  swap(a, b) {
    const s = this.order.slots;
    const i = s.indexOf(a);
    const j = s.indexOf(b);
    [s[i], s[j]] = [s[j], s[i]];
    this.order.checked = null;
  }

  /** Move a planet to a slot: whoever was there takes its old place. */
  move(id, slot) {
    const s = this.order.slots;
    const i = s.indexOf(id);
    [s[i], s[slot]] = [s[slot], s[i]];
    this.order.checked = null;
  }
}
