// Music and effects, all synthesised. The tune plays backwards while you are looking back.
const N = n => 440 * 2 ** ((n - 69) / 12);
const CH = [[53, 57, 60, 64], [50, 57, 60, 65], [46, 53, 58, 62], [48, 55, 58, 64]];
const TUNE = [77, 0, 76, 72, 0, 69, 72, 0, 74, 0, 77, 74, 0, 69, 0, 65, 70, 0, 74, 77, 0, 81, 79, 0, 76, 0, 72, 70, 0, 67, 72, 0];

export class Sound {
  constructor() { this.music = true; this.fx = true; this.step = 0; this.back = false; this.carry = false; this.slow = false; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.out = c.createDynamicsCompressor(); this.out.connect(c.destination);
    this.mBus = c.createGain(); this.mBus.gain.value = this.music ? 0.34 : 0; this.mBus.connect(this.out);
    this.sBus = c.createGain(); this.sBus.gain.value = this.fx ? 0.7 : 0; this.sBus.connect(this.out);
    const b = this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.next = c.currentTime + 0.1; this.timer = setInterval(() => this.sched(), 60);
  }
  set(k, v) { this[k] = v; if (this.ctx) (k === 'music' ? this.mBus : this.sBus).gain.setTargetAtTime(v ? (k === 'music' ? 0.34 : 0.7) : 0, this.ctx.currentTime, 0.05); }
  pause(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  osc(type, f0, f1, t, dur, vol, bus = this.sBus, pan = 0) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let end = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); end = p; }
    o.connect(g); end.connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(t, dur, vol, type, f0, f1 = f0, bus = this.sBus, q = 1) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  sched() {
    const c = this.ctx; if (c.state !== 'running') return;
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.18) {
      const beat = 60 / (this.slow ? 76 : 112) / 2, s = this.step, t = this.next + (s & 1 ? beat * 0.14 : 0), bar = (s >> 3) & 3, i = s & 7, b = this.mBus, ch = CH[bar];
      if (i === 0 || i === 3 || i === 6) this.osc('triangle', N(ch[0] - 12), N(ch[0] - 12), t, 0.28, 0.5, b);
      if (i & 1) for (const n of ch.slice(1)) this.osc('sine', N(n), N(n), t, 0.13, 0.1, b);
      const n = TUNE[this.back ? 31 - (s & 31) : s & 31];
      if (n && (s & 64) === 0 | this.carry) { this.osc('sine', N(n), N(n), t, 0.32, 0.2, b); this.osc('sine', N(n) * 4, N(n) * 4, t, 0.06, 0.06, b); }
      if (i === 2 || i === 6) this.noise(t, 0.09, 0.12, 'bandpass', 1900, 1500, b, 2);
      if (this.carry) this.noise(t, 0.035, 0.07, 'highpass', 7000, 7000, b);
      this.next += beat; this.step++;
    }
  }
  play(e, pan = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime, o = (...a) => this.osc(...a);
    switch (e.type) {
      case 'hop': o('sine', 260 + Math.random() * 40, 520, t, 0.09, 0.28); break;
      case 'bump': o('triangle', 150, 90, t, 0.09, 0.3); break;
      case 'lick': o('sawtooth', 300, 1100, t, 0.09, 0.08); o('sine', 900, 380, t + 0.09, 0.1, 0.14); break;
      case 'eat': [0, 1].forEach(i => o('square', N(72 + i * 7), N(72 + i * 7), t + i * 0.05, 0.07, 0.09)); if (e.kind !== 'fly') [76, 79, 84, 88].forEach((n, i) => o('triangle', N(n), N(n), t + 0.1 + i * 0.06, 0.2, 0.22)); break;
      case 'heal': [72, 76, 79, 84].forEach((n, i) => o('sine', N(n), N(n), t + 0.12 + i * 0.07, 0.3, 0.26)); break;
      case 'pickup': this.croak(0, 1.5); [69, 74, 77].forEach((n, i) => o('triangle', N(n), N(n), t + 0.1 + i * 0.07, 0.22, 0.26)); break;
      case 'deliver': [65, 69, 72, 77, 81].forEach((n, i) => o('triangle', N(n), N(n), t + i * 0.07, 0.35, 0.28)); this.noise(t + 0.62, 0.3, 0.3, 'lowpass', 1800, 300); break;
      case 'flip': this.noise(t, 0.95, 0.26, 'bandpass', e.face < 0 ? 2400 : 280, e.face < 0 ? 280 : 2400, this.sBus, 1.4); break;
      case 'flipdone': o('sine', 660, 880, t, 0.1, 0.18); break;
      case 'hurt': this.noise(t, 0.22, 0.6, 'lowpass', 1400, 160); o('sawtooth', 420, 70, t, 0.4, 0.22); o('sine', 130, 45, t, 0.25, 0.7); break;
      case 'bonk': case 'shield': o('square', 180, 700, t, 0.16, 0.16); this.noise(t, 0.2, 0.5, 'bandpass', 900, 2600); break;
      case 'drop': this.croak(0, 1.2); break;
      case 'heronwarn': o('sawtooth', 240, 180, t, 0.5, 0.12); o('sawtooth', 247, 170, t, 0.5, 0.12); break;
      case 'heronstrike': o('sawtooth', 900, 260, t, 0.25, 0.2); this.noise(t, 0.12, 0.6, 'lowpass', 900, 120); break;
      case 'over': [65, 61, 58, 53].forEach((n, i) => o('triangle', N(n), N(n), t + i * 0.16, 0.4, 0.3)); break;
      case 'won': [65, 69, 72, 77, 72, 77, 81, 84].forEach((n, i) => { o('triangle', N(n), N(n), t + i * 0.11, 0.4, 0.3); o('sine', N(n - 12), N(n - 12), t + i * 0.11, 0.4, 0.25); }); break;
    }
  }
  croak(pan = 0, pitch = 1, vol = 0.3) { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i < 5; i++) this.osc('sawtooth', (170 + i * 14) * pitch, (120 + i * 14) * pitch, t + i * 0.035, 0.04, vol * 0.5, this.sBus, pan); }
}
