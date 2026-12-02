import { sound } from '../../../../shared/util/sound.js';

// The sound of the planetarium: a slow, low chord that swells and fades, and a faint breath of deep noise. It goes through the shared sound
// output, so Settings › Sound silences it like every other sound. It starts on the first press (browsers do not allow sound before one).
export class SpaceSound {
  start() {
    if (this.started) return;
    const bus = sound.bus();
    if (!bus) return;
    this.started = true;
    const { ctx, out } = bus;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 5);
    master.connect(out);
    // four sine tones a little out of tune with each other, each swelling and fading on its own very slow wave
    for (const [freq, level, wave] of [[55, 0.05, 0.043], [82.6, 0.04, 0.037], [110.4, 0.03, 0.029], [165.1, 0.012, 0.023]]) {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.value = level;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = wave;
      const depth = ctx.createGain();
      depth.gain.value = level * 0.7;
      lfo.connect(depth).connect(gain.gain);
      osc.connect(gain).connect(master);
      osc.start();
      lfo.start();
    }
    // deep, soft noise
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 220;
    const level = ctx.createGain();
    level.gain.value = 0.06;
    noise.connect(low).connect(level).connect(master);
    noise.start();
  }
}
