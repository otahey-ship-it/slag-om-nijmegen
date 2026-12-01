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
    if (!this.noiseBuf) {
      this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 0.5, dur + 0.05);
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

  setMood(m) { if (this.mood !== m) { this.mood = m; this.step = 0; } }

  // Muziek: een snelle mars in D-mineur met drums (spel) en een donkere variant (intro).
  startMusic() {
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    this.mood = this.mood || 'intro'; this.step = 0;
    let next = this.ctx.currentTime + 0.15;
    const tick = () => {
      if (!this.ctx) return;
      const M = MOODS[this.mood];
      while (next < this.ctx.currentTime + 0.5) {
        const when = Math.max(0, next - this.ctx.currentTime);
        if (this.on && this.musicOn) this.playStep(M, this.step, when, hz);
        next += M.step; this.step++;
      }
    };
    setInterval(tick, 100);
  }

  playStep(M, i, when, hz) {
    const bar = Math.floor(i / 8), s = i % 8, ch = M.chords[bar % M.chords.length];
    const r = ch[0], third = ch[1] ? 3 : 4, st = M.step;
    // bas
    const bp = M.bass[s];
    if (bp !== null) this.tone(hz(r - 12 + bp), st * 0.9, 'triangle', 0.11, null, when);
    // arpeggio
    if (M.arp) { const a = [12, 12 + third, 19, 12 + third][s % 4]; this.tone(hz(r + a), st * 0.6, 'square', 0.018, null, when); }
    // melodie
    const mel = M.mel, k = i % mel.length, tok = mel[k];
    if (typeof tok === 'number') {
      let d = 1; while (mel[(k + d) % mel.length] === '-' && d < 16) d++;
      this.tone(hz(tok), st * d * 0.92, M.lead, M.leadVol, null, when);
      if (M.lead2) this.tone(hz(tok - 12), st * d * 0.92, 'triangle', M.leadVol * 0.8, null, when);
    }
    // drums
    const last = bar % M.chords.length === M.chords.length - 1;
    if (M.drums === 'march') {
      if (s === 0 || s === 4 || s === 5) { this.tone(140, 0.14, 'sine', 0.32, 42, when); }
      if (s === 2 || s === 6 || (last && s >= 4)) { this.noise(0.11, s === 6 && !last ? 0.2 : 0.14, 1900, 'bandpass', when); this.tone(190, 0.05, 'triangle', 0.06, null, when); }
      this.noise(0.03, s % 2 ? 0.035 : 0.06, 7500, 'highpass', when);
    } else {
      if (s === 0) this.tone(110, 0.5, 'sine', 0.3, 50, when);
      if (s === 4 && bar % 2) this.tone(98, 0.4, 'sine', 0.22, 45, when);
      if (last && s >= 5) this.tone(130, 0.2, 'sine', 0.2, 60, when);
    }
  }
}

const p = str => str.trim().split(/\s+/).map(t => (t === '-' || t === '.') ? (t === '-' ? '-' : null) : Number(t));
const MOODS = {
  battle: {
    step: 0.17, lead: 'square', leadVol: 0.045, arp: true, drums: 'march',
    bass: [0, 0, 12, 0, 0, 12, 0, 7],
    // Dm Dm Bb C Dm Bb Gm A | Dm Bb C A Dm Gm Bb A
    chords: [[50, 1], [50, 1], [46, 0], [48, 0], [50, 1], [46, 0], [43, 1], [45, 0], [50, 1], [46, 0], [48, 0], [45, 0], [50, 1], [43, 1], [46, 0], [45, 0]],
    mel: p(`74 - 77 - 81 - 79 77   76 - 77 - 74 - - -   74 - 77 - 82 - 81 79   79 - 77 - 76 - 72 -
            81 - 81 79 81 - 82 -   81 - 79 - 77 - 74 -   79 - 77 - 76 - 74 -    73 - 76 - 79 - 81 -
            86 - 85 - 86 - 81 -    82 - 81 - 79 - 77 -   79 - 81 - 79 - 76 -    77 - 76 - 73 - - -
            74 77 81 86 - 84 82 81 79 82 86 - 84 - 82 -  81 - 79 - 77 - 76 -    73 - - - 76 - 73 -`),
  },
  intro: {
    step: 0.26, lead: 'triangle', leadVol: 0.07, lead2: true, arp: false, drums: 'toms',
    bass: [0, null, null, null, 0, null, 7, null],
    chords: [[50, 1], [50, 1], [46, 0], [45, 0]],
    mel: p(`62 - - - 65 - 64 -   62 - - - - - - -   58 - - - 62 - 60 -   61 - - - - - - -`),
  },
};
