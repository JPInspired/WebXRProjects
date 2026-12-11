import { sound } from '../../../shared/util/sound.js';
import { OTA, MOTOYASU, HONKAWA, FORK_Z, PARK, AIOI_ST, onBridge } from './world/layout.js';

// The lesson's own sounds, made in code like every other sound in the library (no audio files), through the
// shared output so that ⚙ Settings › Sound: off silences them too.
//   ambience(era)  the background of each moment: soft cicadas, kites, boats, sandals, trams and bicycle bells in 1945; wind, fire, distant collapses
//                  and creaking timber after (over a recording of wind); birds, trams and bells over a recorded quiet street in 1958; a recorded Tokyo street and the crossing signal today
//   place(x, z)    every frame: where you stand. The river laps louder near the water, leaves rustle in the park, and footsteps
//                  on the screen change with the surface (hard paving, earth, gravel, rubble)
//   drone()        the bomber, high overhead
//   whistle()      the bomb falling: a thin whistle that sinks in pitch and swells until the flash
//   blast()        the explosion as it reaches you: a deep boom, then a long roar
//   bell()         the Peace Bell

let noiseBuf = null;
function noise(ctx) {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    b = 0.97 * b + 0.03 * w; // a little "brown" mixed in: softer than white noise
    d[i] = w * 0.5 + b * 3;
  }
  return noiseBuf;
}

function source(ctx, loop = true) {
  const s = ctx.createBufferSource();
  s.buffer = noise(ctx);
  s.loop = loop;
  s.loopStart = Math.random();
  return s;
}

// the recorded background of a moment (audio/*.mp3: short, seamless loops, see CREDITS.md), decoded once
const RECORDINGS = new Map();
function recording(ctx, name) {
  if (!RECORDINGS.has(name)) {
    RECORDINGS.set(name, fetch(new URL('../audio/' + name + '.mp3', import.meta.url)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)));
  }
  return RECORDINGS.get(name);
}

function filter(ctx, type, f, q = 0.7) {
  const n = ctx.createBiquadFilter();
  n.type = type;
  n.frequency.value = f;
  n.Q.value = q;
  return n;
}

export class LessonAudio {
  constructor() {
    this.amb = null;
    this.era = null;
    this.bed = null; // the river's and the leaves' loops, made once when the sound is first available
    this.last = null; // where the listener was last frame, and the distance walked since the last footstep
    this.near = { water: 0, park: 0, fire: 0 }; // how close the listener is to the river, the park and a fire (0 far, 1 beside it): the timed sounds follow it
  }

  get bus() {
    return sound.bus();
  }

  /** Change the background sound to a moment's (fading across). */
  ambience(era) {
    if (era === this.era) return;
    this.era = era;
    const b = this.bus;
    if (!b) return;
    const { ctx, out } = b;
    const old = this.amb;
    if (old) {
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
      setTimeout(() => { old.stop(); }, 3000);
    }
    this.amb = null;
    if (!era) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(out);
    const nodes = [];
    const timers = [];
    const loopNoise = (type, f, q, level) => {
      const s = source(ctx);
      const g = ctx.createGain();
      g.gain.value = level;
      s.connect(filter(ctx, type, f, q)).connect(g).connect(gain);
      s.start();
      nodes.push(s);
      return g;
    };
    // small sounds used by several moments
    const tone = (f, level, dur, delay = 0, type = 'sine') => { // a ringing note
      const t = ctx.currentTime + delay;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(level, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(gain);
      o.start(t);
      o.stop(t + dur + 0.05);
    };
    const knock = (f, q, level, dur, delay = 0) => { // a short burst of filtered noise: a clack, a thud, a pop
      const t = ctx.currentTime + delay;
      const s = source(ctx, false);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(level, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(filter(ctx, 'bandpass', f, q)).connect(g).connect(gain);
      s.start(t, Math.random() * 2, dur + 0.05);
    };
    const pass = (lo, hi, level, secs) => { // a vehicle passing: low noise swelling and fading, its pitch rising then falling
      const t = ctx.currentTime;
      const s = source(ctx);
      const f = filter(ctx, 'lowpass', lo, 0.8);
      f.frequency.setValueAtTime(lo, t);
      f.frequency.linearRampToValueAtTime(hi, t + secs / 2);
      f.frequency.linearRampToValueAtTime(lo, t + secs);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(level, t + secs / 2);
      g.gain.linearRampToValueAtTime(0.0001, t + secs);
      s.connect(f).connect(g).connect(gain);
      s.start(t);
      s.stop(t + secs + 0.1);
    };
    // a recorded loop under everything else (it joins once decoded, unless the moment has changed by then)
    const recorded = (name, level) => recording(ctx, name).then((buffer) => {
      if (this.amb?.gain !== gain) return;
      const s = ctx.createBufferSource();
      const g = ctx.createGain();
      s.buffer = buffer;
      s.loop = true;
      g.gain.value = level;
      s.connect(g).connect(gain);
      s.start();
      nodes.push(s);
    });
    // cicadas (1945 only): a high, pulsing buzz that swells and fades; `level()` says how loud they are
    const cicadas = (level) => {
      const c = loopNoise('bandpass', 4600, 6, 0.0);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 38;
      const depth = ctx.createGain();
      depth.gain.value = 0.05;
      lfo.connect(depth).connect(c.gain);
      lfo.start();
      nodes.push(lfo);
      const swell = () => {
        const t = ctx.currentTime, k = level();
        c.gain.cancelScheduledValues(t);
        c.gain.setTargetAtTime((0.04 + Math.random() * 0.04) * k, t, 1.5);
        c.gain.setTargetAtTime(0.005 * k, t + 5 + Math.random() * 4, 2);
      };
      swell();
      timers.push(setInterval(swell, 11000));
    };
    // a black kite far overhead: a thin whistle that rises, then trills as it falls ("pii-yoro-ro-ro")
    const kite = () => {
      const t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
      o.frequency.setValueAtTime(2100, t);
      o.frequency.linearRampToValueAtTime(2700, t + 0.4);
      o.frequency.linearRampToValueAtTime(1900, t + 1.6);
      lfo.frequency.value = 17;
      depth.gain.setValueAtTime(0, t);
      depth.gain.setValueAtTime(0, t + 0.45);
      depth.gain.linearRampToValueAtTime(220, t + 0.6);
      lfo.connect(depth).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.01, t + 0.08);
      g.gain.setValueAtTime(0.01, t + 1.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
      o.connect(g).connect(gain);
      o.start(t);
      lfo.start(t);
      o.stop(t + 1.8);
      lfo.stop(t + 1.8);
    };
    // boats on the river, heard only near the water: oars creaking and dipping (1945, 1958), an outboard motor putting by (today)
    const boats = (motor) => timers.push(setInterval(() => {
      if (Math.random() > this.near.water * 1.4) return;
      if (motor) {
        for (let i = 0; i < 28; i++) knock(120 + Math.random() * 30, 1.5, 0.02, 0.06, i * 0.1);
        pass(110, 200, 0.03, 4);
        return;
      }
      for (let i = 0; i < 3; i++) {
        const d = i * 1.7;
        tone(230 - i * 8, 0.006, 0.45, d, 'sawtooth'); // the oarlock creaks
        knock(650, 0.9, 0.035, 0.25, d + 0.35); // the blade dips
        knock(2300, 2, 0.01, 0.12, d + 0.4);
      }
    }, 5500));
    // pigeons cooing in the park ("hoo-hoo-hooo")
    const pigeons = () => timers.push(setInterval(() => {
      if (Math.random() > this.near.park * 1.3) return;
      tone(430, 0.014, 0.25, 0, 'triangle');
      tone(520, 0.014, 0.18, 0.3, 'triangle');
      tone(430, 0.014, 0.4, 0.55, 'triangle');
    }, 6000));
    if (era === 'before' || era === 'blast') {
      // wooden sandals (geta) clacking along the street: a few steps, an uneven pace
      timers.push(setInterval(() => {
        if (Math.random() < 0.4) return;
        const n = 3 + Math.floor(Math.random() * 5);
        let d = 0;
        for (let i = 0; i < n; i++) { d += 0.42 + Math.random() * 0.12; knock(1500 + (i % 2) * 260, 5, 0.035, 0.05, d); }
      }, 4500));
      // a tram rumbling by on its rails, and a bicycle bell now and then
      timers.push(setInterval(() => {
        if (Math.random() < 0.55) return;
        pass(140, 320, 0.05, 6);
        for (let i = 0; i < 12; i++) knock(900, 3, 0.012, 0.04, 1 + i * 0.45 + Math.random() * 0.1); // the clatter over the rail joints
      }, 20000));
      timers.push(setInterval(() => {
        if (Math.random() < 0.7) return;
        tone(2900, 0.012, 0.5);
        tone(2900, 0.01, 0.5, 0.16);
      }, 13000));
      // cicadas, kites overhead and boats on the water, with the city's murmur underneath
      cicadas(() => 0.4); // (soft: a summer morning, not a drone)
      timers.push(setInterval(() => { if (Math.random() < 0.55) kite(); }, 19000));
      boats(false);
      loopNoise('lowpass', 380, 0.5, 0.05);
      // now and then, a tram's bell in the distance
      timers.push(setInterval(() => {
        if (Math.random() < 0.5) return;
        const t = ctx.currentTime;
        for (const [f, d] of [[1320, 0], [1320, 0.18]]) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t + d);
          g.gain.exponentialRampToValueAtTime(0.02, t + d + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.6);
          o.connect(g).connect(gain);
          o.start(t + d);
          o.stop(t + d + 0.7);
        }
      }, 9000));
    } else if (era === 'after') {
      // wind over the ruins (a recording), and fire crackling
      recorded('ruinswind', 0.5);
      // now and then something gives way far off (a dull thud and a slide of rubble), and a charred timber creaks
      timers.push(setInterval(() => {
        if (Math.random() < 0.45) return;
        knock(70, 1.2, 0.12, 0.5);
        for (let i = 0; i < 8; i++) knock(500 + Math.random() * 900, 1.5, 0.02, 0.12, 0.3 + Math.random() * 1.2);
      }, 16000));
      timers.push(setInterval(() => {
        if (Math.random() < 0.5) return;
        const t = ctx.currentTime;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(85, t + 1.4);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.012, t + 0.3);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
        o.connect(filter(ctx, 'bandpass', 420, 4)).connect(g).connect(gain);
        o.start(t);
        o.stop(t + 1.6);
      }, 11000));
      timers.push(setInterval(() => {
        const t = ctx.currentTime, k = 0.3 + 1.7 * this.near.fire; // (louder the nearer a fire)
        for (let i = 0, n = 3 + Math.round(5 * this.near.fire); i < n; i++) {
          const s = source(ctx, false);
          const g = ctx.createGain();
          const d = Math.random() * 0.9;
          g.gain.setValueAtTime(0.0001, t + d);
          g.gain.exponentialRampToValueAtTime((0.05 + Math.random() * 0.05) * k, t + d + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.05);
          s.connect(filter(ctx, 'highpass', 1800 + Math.random() * 2000)).connect(g).connect(gain);
          s.start(t + d, Math.random() * 2, 0.1);
        }
      }, 900));
    } else if (era === 'hill') {
      loopNoise('lowpass', 300, 0.6, 0.12);
      loopNoise('lowpass', 90, 0.8, 0.12);
    } else {
      // birds and a quiet city: pigeons, kites, boats on the water
      recorded(era === 'today' ? 'tokyo' : 'street1958', era === 'today' ? 0.45 : 0.8);
      pigeons();
      boats(era === 'today');
      timers.push(setInterval(() => { if (Math.random() < 0.5) kite(); }, 23000));
      if (era === 'today') {
        // (the traffic is in the recording) and the pedestrian crossing's two-note signal
        timers.push(setInterval(() => {
          if (Math.random() < 0.4) return;
          for (let i = 0; i < 6; i++) tone(i % 2 ? 1180 : 1480, 0.012, 0.3, i * 0.45, 'triangle');
        }, 14000));
      } else {
        // 1958: a tram's bell, a bicycle bell (the street's murmur and vehicles are in the recording)
        timers.push(setInterval(() => {
          if (Math.random() < 0.6) return;
          tone(1320, 0.02, 0.6);
          tone(1320, 0.02, 0.6, 0.18);
        }, 10000));
        timers.push(setInterval(() => {
          if (Math.random() < 0.7) return;
          tone(2900, 0.01, 0.5);
          tone(2900, 0.008, 0.5, 0.16);
        }, 15000));
      }
      timers.push(setInterval(() => {
        if (Math.random() < 0.35) return;
        const t = ctx.currentTime;
        const n = 2 + Math.floor(Math.random() * 4);
        const f0 = 2600 + Math.random() * 1600;
        for (let i = 0; i < n; i++) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          const d = i * 0.13;
          o.frequency.setValueAtTime(f0, t + d);
          o.frequency.exponentialRampToValueAtTime(f0 * (1.2 + Math.random() * 0.4), t + d + 0.08);
          g.gain.setValueAtTime(0.0001, t + d);
          g.gain.exponentialRampToValueAtTime(0.012, t + d + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.1);
          o.connect(g).connect(gain);
          o.start(t + d);
          o.stop(t + d + 0.12);
        }
      }, 1700));
    }
    gain.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
    this.amb = {
      gain,
      stop() {
        for (const t of timers) clearInterval(t);
        for (const n of nodes) { try { n.stop(); } catch { /* already stopped */ } }
        gain.disconnect();
      },
    };
  }


  /** A loop of filtered noise that swells and fades slowly; the returned gain is its level. */
  bedLoop(ctx, out, type, f, q, lfoHz) {
    const s = source(ctx);
    const swell = ctx.createGain(); // (the slow wobble, on its own stage: the level stage after it can then go to silence)
    swell.gain.value = 0.7;
    const g = ctx.createGain();
    g.gain.value = 0;
    s.connect(filter(ctx, type, f, q)).connect(swell).connect(g).connect(out);
    s.start();
    const lfo = ctx.createOscillator();
    const d = ctx.createGain();
    lfo.frequency.value = lfoHz;
    d.gain.value = 0.3;
    lfo.connect(d).connect(swell.gain);
    lfo.start();
    return g;
  }

  /**
   * The listener's place, every frame. `walking`: on the screen the viewer is on foot (the headset's own steps are the person's). In 1945 the
   * Aioi-dori and the bridge are paved, the other streets earth; 1958 and today are paved; the park has gravel; after the bomb the ground is rubble.
   */
  place(x, z, walking = false, fires = null) {
    const b = this.bus;
    if (!b) return;
    const { ctx, out } = b;
    const era = this.era;
    if (!this.bed) {
      const lap = this.bedLoop(ctx, out, 'bandpass', 520, 0.7, 0.18);
      const sparkle = this.bedLoop(ctx, out, 'bandpass', 2300, 2, 0.7);
      const leaves = this.bedLoop(ctx, out, 'bandpass', 3300, 0.8, 0.12);
      const fire = this.bedLoop(ctx, out, 'lowpass', 260, 0.7, 0.3);
      this.bed = { lap, sparkle, leaves, fire };
    }
    const t = ctx.currentTime;
    if (t >= (this.bedAt ?? 0)) { // (the loops' levels follow you four times a second, not every frame)
      this.bedAt = t + 0.25;
      const rectDist = (x0, x1, z0, z1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
      const water = Math.min(rectDist(OTA.x0, OTA.x1, -2500, FORK_Z), rectDist(MOTOYASU.x0, MOTOYASU.x1, FORK_Z, 2500), rectDist(HONKAWA.x0, HONKAWA.x1, FORK_Z, 2500));
      const near = Math.max(0, 1 - water / 70) ** 1.5;
      const park = Math.max(0, 1 - Math.hypot(x - PARK.cenotaph[0], z - PARK.cenotaph[1]) / 220);
      let fd = Infinity;
      if (era === 'after') for (const f of fires ?? []) fd = Math.min(fd, Math.hypot(f.x - x, f.z - z));
      this.near = { water: near, park, fire: Math.max(0, 1 - fd / 70) ** 1.3 };
      this.bed.fire.gain.setTargetAtTime(era === 'after' ? 0.015 + 0.09 * this.near.fire : 0, t, 0.5); // (the fire's low roar)
      const quiet = !era || era === 'hill'; // (up in the hills: only the far rumble)
      this.bed.lap.gain.setTargetAtTime(quiet ? 0 : 0.05 * near + 0.004, t, 0.4);
      this.bed.sparkle.gain.setTargetAtTime(quiet ? 0 : 0.02 * near, t, 0.4);
      this.bed.leaves.gain.setTargetAtTime(quiet || era === 'after' ? 0 : 0.03 * park + (era === 'today' || era === 'rebuilt' ? 0.004 : 0), t, 0.6);
    }
    // footsteps: one every 0.75 m walked
    const last = this.last;
    this.last = { x, z, run: last ? last.run : 0 };
    if (!last || !walking) { if (this.last) this.last.run = 0; return; }
    const step = Math.hypot(x - last.x, z - last.z);
    if (step > 3) { this.last.run = 0; return; } // (a jump to somewhere else, not a walk)
    this.last.run = last.run + step;
    if (this.last.run < 0.75) return;
    this.last.run = 0;
    const gravel = Math.hypot(x - PARK.cenotaph[0], z - PARK.cenotaph[1]) < 130 && x < -72 && era !== 'before' && era !== 'after';
    const hard = onBridge(x, z) || era === 'rebuilt' || era === 'today' || (era === 'before' && Math.abs(z - AIOI_ST.z) < AIOI_ST.w / 2 && x > 0);
    const hit = (f, q, level, dur, delay = 0) => {
      const tt = ctx.currentTime + delay;
      const src = source(ctx, false);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(level, tt + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + dur);
      src.connect(filter(ctx, 'bandpass', f, q)).connect(g).connect(out);
      src.start(tt, Math.random() * 2, dur + 0.05);
    };
    const v = 0.85 + Math.random() * 0.3;
    if (era === 'after') {
      for (let i = 0; i < 5; i++) hit(1200 + Math.random() * 2500, 1.5, 0.03 * v, 0.06, i * 0.03); // loose rubble and tile
      hit(220, 1, 0.05 * v, 0.1);
    } else if (gravel) {
      for (let i = 0; i < 6; i++) hit(2200 + Math.random() * 2800, 1.2, 0.022 * v, 0.05, i * 0.025); // crunch
    } else if (hard) {
      hit(1900 * v, 1.4, 0.045 * v, 0.045); // a heel on stone
      hit(380, 0.9, 0.035 * v, 0.07);
    } else {
      hit(480, 0.8, 0.04 * v, 0.09); // a soft step on earth
      hit(1500, 1, 0.012 * v, 0.05, 0.01);
    }
  }

  /** The bomber's engines high above, for `seconds`. */
  drone(seconds = 7) {
    const b = this.bus;
    if (!b) return;
    const { ctx, out } = b;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    const lp = filter(ctx, 'lowpass', 300);
    lp.connect(g).connect(out);
    for (const f of [55, 57.5, 110.5]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(lp);
      o.start(t);
      o.stop(t + seconds + 0.1);
    }
  }

  /** The falling bomb, for `seconds`: a thin whistle that sinks in pitch as it swells, with a breath of air in it, cut off by the flash. */
  whistle(seconds = 3.8) {
    const b = this.bus;
    if (!b) return;
    const { ctx, out } = b;
    const t = ctx.currentTime, end = t + seconds;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + seconds * 0.35);
    g.gain.exponentialRampToValueAtTime(0.2, end - 0.05);
    g.gain.setValueAtTime(0.0001, end);
    g.connect(out);
    const vib = ctx.createOscillator(), depth = ctx.createGain();
    vib.frequency.value = 7;
    depth.gain.value = 22;
    vib.connect(depth);
    for (const [ratio, level] of [[1, 1], [2.01, 0.25]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(2600 * ratio, t);
      o.frequency.exponentialRampToValueAtTime(820 * ratio, end);
      depth.connect(o.frequency);
      og.gain.value = level;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(end + 0.1);
    }
    vib.start(t);
    vib.stop(end + 0.1);
    // the air rushing past, a band of noise that follows the pitch down
    const n = source(ctx), bp = filter(ctx, 'bandpass', 2600, 6), ng = ctx.createGain();
    bp.frequency.setValueAtTime(2600, t);
    bp.frequency.exponentialRampToValueAtTime(820, end);
    ng.gain.value = 0.5;
    n.connect(bp).connect(ng).connect(g);
    n.start(t);
    n.stop(end + 0.1);
  }

  /** The explosion reaching you: a boom and a long roar. `soft`: quieter (the gentle setting). */
  blast(soft = false) {
    const b = this.bus;
    if (!b) return;
    const { ctx, out } = b;
    const t = ctx.currentTime;
    const level = soft ? 0.45 : 1;
    // the boom: a falling deep tone and a burst of low noise
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(24, t + 2.5);
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.7 * level, t + 0.02);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    o.connect(og).connect(out);
    o.start(t);
    o.stop(t + 3.1);
    // the roar: noise, bright at first, darkening as it goes on
    const s = source(ctx);
    const lp = filter(ctx, 'lowpass', 3000);
    lp.frequency.setValueAtTime(3000, t);
    lp.frequency.exponentialRampToValueAtTime(160, t + 9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55 * level, t + 0.05);
    g.gain.setTargetAtTime(0.18 * level, t + 0.6, 1.2);
    g.gain.setTargetAtTime(0.0001, t + 5, 2.5);
    s.connect(lp).connect(g).connect(out);
    s.start(t);
    s.stop(t + 16);
    // debris falling, a little later
    for (let i = 0; i < 40; i++) {
      const d = 0.6 + Math.random() * 6;
      const n = source(ctx, false);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t + d);
      ng.gain.exponentialRampToValueAtTime((0.04 + Math.random() * 0.08) * level, t + d + 0.01);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25);
      n.connect(filter(ctx, 'bandpass', 300 + Math.random() * 1500, 1.5)).connect(ng).connect(out);
      n.start(t + d, Math.random() * 2, 0.3);
    }
  }

  /** The far rumble of the cloud, heard from the hills. */
  rumble(seconds = 30) {
    const b = this.bus;
    if (!b) return;
    const { ctx, out } = b;
    const t = ctx.currentTime;
    const s = source(ctx);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2, t + 3);
    g.gain.setTargetAtTime(0.0001, t + seconds - 6, 2);
    s.connect(filter(ctx, 'lowpass', 120)).connect(g).connect(out);
    s.start(t);
    s.stop(t + seconds);
  }

  /** The Peace Bell: a deep, long bronze note. */
  bell() {
    const b = this.bus;
    if (!b) return;
    const { ctx, out } = b;
    const t = ctx.currentTime;
    for (const [f, a, d] of [[98, 0.22, 9], [196.5, 0.12, 7], [233, 0.06, 5], [294, 0.05, 6], [392.6, 0.03, 4], [523, 0.015, 3]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(a, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + d + 0.1);
    }
    const s = source(ctx, false);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    s.connect(filter(ctx, 'lowpass', 600)).connect(g).connect(out);
    s.start(t, 0, 0.2);
  }

  stopAll() {
    this.ambience(null);
  }
}
