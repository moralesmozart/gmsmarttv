// Every sound is made here, in code. There are no audio files, so nothing to license and nothing to download.
import type { Ambience, Sound, SoundPack, Tune } from '../data/types';

export type Cue = 'move' | 'edge' | 'open' | 'back' | 'lock' | 'sent' | 'message' | 'wake' | 'sleep' | 'toggle' | 'step';
type Bed = Exclude<Ambience, 'none' | 'scene'>;

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16]; // pentatonic: any two notes sound good together
const hz = (semi: number) => 293.66 * Math.pow(2, semi / 12); // D4

const TUNES: Record<Exclude<Tune, 'none'>, [number, number, number][]> = { // [start, semitone, length]
  horizon: [[0, -5, 2.4], [.02, 2, 2.4], [.42, 7, 2.2], [.84, 9, 2], [1.26, 14, 3.2], [1.28, 7, 3.2]],
  bells: [[0, 12, 2], [.22, 16, 2], [.44, 19, 2.4], [.95, 14, 2.6], [.97, 7, 2.6]],
  lullaby: [[0, 7, 1.6], [.5, 4, 1.6], [1, 7, 1.6], [1.5, 0, 2.8], [1.52, -5, 2.8]],
};

class Engine {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private wet!: GainNode; private bedGain!: GainNode;
  private noise!: AudioBuffer;
  private bed: { kind: Bed; stop: () => void } | null = null;
  private bedTimer = 0;
  /** Browsers only allow sound after the person presses something. */
  unlock() {
    if (!this.ctx) {
      const C = window.AudioContext || (window as any).webkitAudioContext;
      if (!C) return;
      const x: AudioContext = this.ctx = new C();
      this.master = x.createGain(); this.master.gain.value = .6;
      const soft = x.createDynamicsCompressor(); soft.threshold.value = -16; soft.ratio.value = 5;
      this.master.connect(soft); soft.connect(x.destination);
      // A small room: one decaying noise burst used as an echo.
      const n = Math.floor(x.sampleRate * 1.8), ir = x.createBuffer(2, n, x.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
      const rev = x.createConvolver(); rev.buffer = ir;
      this.wet = x.createGain(); this.wet.gain.value = .32; this.wet.connect(rev); rev.connect(this.master);
      this.bedGain = x.createGain(); this.bedGain.gain.value = 0; this.bedGain.connect(this.master);
      // Brown noise, the raw material for sea and wind.
      const m = x.sampleRate * 8; this.noise = x.createBuffer(1, m, x.sampleRate);
      const b = this.noise.getChannelData(0); let v = 0;
      for (let i = 0; i < m; i++) { v = (v + (Math.random() * 2 - 1) * .02) / 1.02; b[i] = v * 3.5; }
      for (let i = 0; i < 4000; i++) { const k = i / 4000; b[m - 4000 + i] = b[m - 4000 + i] * (1 - k) + b[i] * k; } // no click where it loops
      document.addEventListener('visibilitychange', () => { document.hidden ? x.suspend() : x.resume(); });
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
  }
  get ready() { return !!this.ctx && this.ctx.state === 'running'; }
  volume(v: number) { if (this.ctx) this.master.gain.setTargetAtTime(Math.pow(v / 100, 1.6) * 1.1, this.ctx.currentTime, .05); }

  private out(pan: number, wet: number, node: AudioNode) {
    const x = this.ctx!; let o = node;
    if (x.createStereoPanner) { const p = x.createStereoPanner(); p.pan.value = Math.max(-.7, Math.min(.7, pan)); node.connect(p); o = p; }
    o.connect(this.master);
    if (wet) { const w = x.createGain(); w.gain.value = wet; o.connect(w); w.connect(this.wet); }
  }
  /** One note, in the character of the chosen sound pack. */
  private note(pack: SoundPack, f: number, at: number, len: number, level: number, pan = 0) {
    const x = this.ctx!, t = x.currentTime + at;
    const parts: [number, number, OscillatorType, number][] = // ratio, level, wave, length
      pack === 'glass' ? [[1, 1, 'sine', 1], [2.76, .22, 'sine', .45], [5.4, .07, 'sine', .2]]
      : pack === 'wood' ? [[.5, 1, 'sine', .32], [1.98, .3, 'triangle', .12], [4.1, .1, 'sine', .06]]
      : [[1, .7, 'triangle', 1], [1.004, .6, 'sine', 1.1], [.5, .4, 'sine', 1]];
    const attack = pack === 'breath' ? Math.min(.09, len * .3) : .004;
    const g = x.createGain(); this.out(pan, pack === 'wood' ? .25 : .7, g);
    for (const [r, l, type, k] of parts) {
      const o = x.createOscillator(), e = x.createGain(); o.type = type; o.frequency.value = f * r;
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(level * l, t + attack);
      e.gain.exponentialRampToValueAtTime(.0001, t + attack + len * k);
      o.connect(e); e.connect(g); o.start(t); o.stop(t + attack + len * k + .05);
    }
  }
  private hush(at: number, len: number, from: number, to: number, level: number) { // a breath of air
    const x = this.ctx!, t = x.currentTime + at, s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + len * .4); g.gain.linearRampToValueAtTime(0, t + len);
    s.connect(f); f.connect(g); this.out(0, .4, g); s.start(t, Math.random() * 5); s.stop(t + len);
  }
  /** `step` is where the light is, so moving through a menu plays a small scale. `pan` follows it left and right. */
  cue(c: Cue, s: Sound, step = 0, pan = 0) {
    if (!this.ready) return;
    const p = s.pack, n = hz(SCALE[Math.max(0, step) % SCALE.length] + 12);
    if (!s.keys && (c === 'move' || c === 'edge' || c === 'open' || c === 'back' || c === 'toggle' || c === 'step')) return;
    if (c === 'move') this.note(p, n, 0, .3, .13, pan);
    if (c === 'edge') this.note('wood', hz(-12), 0, .22, .16, pan);
    if (c === 'open') { this.note(p, n, 0, .5, .13, pan); this.note(p, n * 1.5, .07, .9, .11, pan * .4); this.hush(0, .8, 300, 1500, .1); }
    if (c === 'back') { this.note(p, hz(14), 0, .4, .1); this.note(p, hz(7), .07, .6, .1); }
    if (c === 'toggle') this.note(p, hz(12 + (step ? 7 : 0)), 0, .4, .13);
    if (c === 'step') { this.note('wood', hz(s.pack === 'wood' ? -7 : -2) * (step % 2 ? 1.06 : 1), 0, .12, .07, pan); this.hush(0, .09, 900, 1500, .05); }
    if (c === 'lock') { this.note('wood', hz(0), 0, .3, .22); this.note('wood', hz(-5), .12, .4, .22); }
    if (c === 'sent') [0, 7, 12, 16].forEach((k, i) => this.note(p, hz(k + 12), i * .09, .9, .1, (i - 1.5) * .3));
    if (c === 'message') { [[0, 9], [.18, 14], [.55, 9], [.73, 16]].forEach(([t, k]) => this.note(p === 'wood' ? 'glass' : p, hz(k), t, 1.5, .15)); }
    if (c === 'wake') this.hush(0, 2.2, 120, 900, .3);
    if (c === 'sleep') { this.note(p, hz(7), 0, .8, .1); this.note(p, hz(0), .14, 1.2, .1); this.hush(0, .9, 900, 120, .2); }
  }
  tune(t: Tune, pack: SoundPack, at = 0) {
    if (!this.ready || t === 'none') return;
    const p = pack === 'wood' ? 'glass' : pack;
    for (const [s, k, l] of TUNES[t]) this.note(p, hz(k), at + s, l, .13, (k - 5) / 26);
  }

  /** Sea, night or wind behind the welcome screen. It fades away by itself so a room never hums all night. */
  ambience(kind: Bed | null, level: number, minutes = 2) {
    if (!this.ctx) return;
    const x = this.ctx, now = x.currentTime;
    clearTimeout(this.bedTimer);
    if (!kind || !level) {
      this.bedGain.gain.setTargetAtTime(0, now, .5);
      const b = this.bed; this.bed = null; if (b) setTimeout(b.stop, 2500);
      return;
    }
    if (this.bed?.kind !== kind) { this.bed?.stop(); this.bed = { kind, stop: this.build(kind) }; }
    this.bedGain.gain.setTargetAtTime(Math.pow(level / 100, 1.4) * 1.4, now, 1.2);
    if (minutes) this.bedTimer = window.setTimeout(() => this.ambience(null, 0), minutes * 60000);
  }
  private build(kind: Bed) {
    const x = this.ctx!, nodes: AudioScheduledSourceNode[] = [], group = x.createGain(); group.connect(this.bedGain);
    const layer = (type: BiquadFilterType, freq: number, q: number, level: number, rate: number, depth: number, sweep = 0) => {
      const s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(), l = x.createOscillator(), d = x.createGain();
      s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = level;
      l.frequency.value = rate; d.gain.value = level * depth; l.connect(d); d.connect(g.gain);
      if (sweep) { const w = x.createGain(); w.gain.value = sweep; l.connect(w); w.connect(f.frequency); }
      s.connect(f); f.connect(g); g.connect(group); s.start(0, Math.random() * 7); l.start(); nodes.push(s, l);
    };
    let timer = 0;
    if (kind === 'waves' || kind === 'night') {
      const k = kind === 'night' ? .55 : 1;
      layer('lowpass', 420, .3, .5 * k, .083, .7, 180); layer('bandpass', 1500, .5, .5 * k, .061, .85, 600); layer('lowpass', 140, .3, .5 * k, .05, .3);
    } else { layer('bandpass', 320, 1.1, .8, .07, .7, 140); layer('bandpass', 760, 2.4, .35, .11, .9, 260); layer('lowpass', 160, .3, .4, .04, .4); }
    if (kind === 'night') { // crickets, far away
      const chirp = () => {
        if (this.ready) {
          const t = x.currentTime, o = x.createOscillator(), g = x.createGain(), n = 3 + Math.floor(Math.random() * 3);
          o.frequency.value = 3900 + Math.random() * 500; g.gain.setValueAtTime(0, t);
          for (let i = 0; i < n; i++) { g.gain.linearRampToValueAtTime(.012, t + i * .06 + .015); g.gain.linearRampToValueAtTime(0, t + i * .06 + .045); }
          o.connect(g); g.connect(group); o.start(t); o.stop(t + n * .06 + .1);
        }
        timer = window.setTimeout(chirp, 900 + Math.random() * 2600);
      };
      timer = window.setTimeout(chirp, 1500);
    }
    return () => { clearTimeout(timer); nodes.forEach(n => { try { n.stop(); } catch {} }); group.disconnect(); };
  }
}
export const audio = new Engine();
