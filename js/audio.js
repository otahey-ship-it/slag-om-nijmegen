// Geluidseffecten en muziek, gesynthetiseerd met de Web Audio API (geen bestanden nodig).
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.last = {}; this.musicOn = true; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
      this.startMusic();
    } catch (e) { this.ctx = null; }
  }

  toggle() { this.on = !this.on; if (this.master) this.master.gain.value = this.on ? 0.5 : 0; return this.on; }

  tone(freq, dur, type = 'square', vol = 0.15, slide = null, when = 0) {
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.2, freq = 1000, type = 'bandpass', when = 0) {
    const c = this.ctx, t = c.currentTime + when;
    const len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
  }

  play(name) {
    if (!this.ctx || !this.on) return;
    const now = performance.now(), gap = { chop: 180, hit: 70, arrow: 90, throw: 90, die: 120 }[name] || 50;
    if (now - (this.last[name] || 0) < gap) return;
    this.last[name] = now;
    switch (name) {
      case 'click': this.tone(880, 0.04, 'square', 0.06); break;
      case 'select': this.tone(660, 0.05, 'square', 0.06); this.tone(990, 0.05, 'square', 0.05, null, 0.05); break;
      case 'order': this.tone(520, 0.05, 'square', 0.06); break;
      case 'hit': this.noise(0.08, 0.25, 1800); this.tone(120, 0.06, 'square', 0.08); break;
      case 'arrow': this.noise(0.12, 0.12, 3000, 'highpass'); break;
      case 'throw': this.tone(320, 0.12, 'triangle', 0.1, 140); break;
      case 'chop': this.noise(0.05, 0.18, 700); this.tone(200, 0.04, 'square', 0.04); break;
      case 'die': this.tone(260, 0.25, 'sawtooth', 0.1, 70); break;
      case 'alert': this.tone(880, 0.12, 'square', 0.1); this.tone(660, 0.18, 'square', 0.1, null, 0.14); break;
      case 'done': [523, 659, 784].forEach((f, i) => this.tone(f, 0.12, 'square', 0.08, null, i * 0.1)); break;
      case 'ready': this.tone(659, 0.08, 'square', 0.08); this.tone(880, 0.12, 'square', 0.08, null, 0.09); break;
      case 'place': this.noise(0.1, 0.2, 400); break;
      case 'collapse': this.noise(0.8, 0.35, 300, 'lowpass'); break;
      case 'error': this.tone(180, 0.15, 'square', 0.08); break;
      case 'win': [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'square', 0.09, null, i * 0.18)); break;
      case 'lose': [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.12, null, i * 0.3)); break;
    }
  }

  // eenvoudige middeleeuwse loop in D-dorisch
  startMusic() {
    const mel = [62, 0, 65, 67, 69, 0, 67, 65, 64, 62, 64, 65, 67, 0, 64, 0, 62, 0, 60, 62, 64, 65, 64, 62, 60, 0, 57, 0, 62, 0, 0, 0];
    const bass = [38, 38, 41, 41, 36, 36, 33, 38];
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const step = 0.28;
    let i = 0, next = this.ctx.currentTime + 0.2;
    const tick = () => {
      if (!this.ctx) return;
      while (next < this.ctx.currentTime + 0.6) {
        if (this.on && this.musicOn) {
          const n = mel[i % mel.length];
          const when = next - this.ctx.currentTime;
          if (n) this.tone(hz(n), step * 1.6, 'triangle', 0.05, null, when);
          if (i % 4 === 0) this.tone(hz(bass[(i / 4) % bass.length]), step * 3.5, 'triangle', 0.06, null, when);
        }
        next += step; i++;
      }
    };
    setInterval(tick, 150);
  }
}
