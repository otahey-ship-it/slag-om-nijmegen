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
      case 'meow': this.tone(720, 0.12, 'triangle', 0.05, 980); this.tone(980, 0.28, 'triangle', 0.05, 560, 0.1); break;
      case 'spell': this.tone(440, 0.4, 'sine', 0.1, 1320); this.tone(660, 0.35, 'triangle', 0.06, 1760, 0.05); this.noise(0.3, 0.05, 4000, 'highpass'); break;
      case 'zap': this.tone(900, 0.12, 'sine', 0.07, 1500); break;
      case 'friend': [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.05, null, i * 0.14)); this.tone(196, 0.8, 'triangle', 0.08); break;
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

  // warme, gefilterde klank (twee licht ontstemde oscillatoren) voor hoorns, strijkers en pads
  synth(freq, dur, o = {}, when = 0) {
    const c = this.ctx, t = c.currentTime + when;
    const { type = 'sawtooth', vol = 0.04, attack = 0.03, release = 0.25, cutoff = 1400, detune = 7, vib = 0 } = o;
    const f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, dur - release));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    let lfo = null;
    if (vib) { lfo = c.createOscillator(); lfo.frequency.value = 5; }
    for (const d of [-detune, detune]) {
      const osc = c.createOscillator();
      osc.type = type; osc.frequency.value = freq; osc.detune.value = d;
      if (lfo) { const lg = c.createGain(); lg.gain.value = freq * vib; lfo.connect(lg); lg.connect(osc.frequency); }
      osc.connect(f); osc.start(t); osc.stop(t + dur + 0.05);
    }
    if (lfo) { lfo.start(t); lfo.stop(t + dur + 0.05); }
    f.connect(g); g.connect(this.master);
  }

  drum(kind, when, vol = 1) {
    if (kind === 'taiko') { this.tone(90, 0.55, 'sine', 0.42 * vol, 38, when); this.noise(0.18, 0.12 * vol, 220, 'lowpass', when); }
    else if (kind === 'tom') { this.tone(140, 0.28, 'sine', 0.22 * vol, 70, when); this.noise(0.08, 0.06 * vol, 500, 'lowpass', when); }
    else if (kind === 'frame') { this.noise(0.09, 0.07 * vol, 900, 'bandpass', when); }
  }

  playStep(M, i, when, hz) {
    const bar = Math.floor(i / 8), s = i % 8, ch = M.chords[bar % M.chords.length];
    const r = ch[0], third = ch[1] ? 3 : 4, st = M.step, len = M.chords.length;
    const lastBar = bar % len === len - 1;
    // pad / koor: akkoord aan het begin van elke maat
    if (s === 0) for (const iv of [0, third, 7, 12]) this.synth(hz(r + iv), st * 8, { vol: M.padVol, attack: 0.5, release: 0.6, cutoff: 900, detune: 9 }, when);
    // strijkers: galopperend ostinato op de grondtoon
    if (M.gallop && M.gallop[s]) this.synth(hz(r - 12), st * 0.9, { vol: 0.05, attack: 0.01, release: 0.1, cutoff: 700, detune: 5 }, when);
    // hoornmelodie
    const mel = M.mel, k = i % mel.length, tok = mel[k];
    if (typeof tok === 'number') {
      let d = 1; while (mel[(k + d) % mel.length] === '-' && d < 16) d++;
      this.synth(hz(tok), st * d * 0.95, { vol: M.leadVol, attack: 0.06, release: 0.25, cutoff: 1500, detune: 6, vib: 0.006 }, when);
      this.synth(hz(tok - 12), st * d * 0.95, { type: 'triangle', vol: M.leadVol * 0.7, attack: 0.06, release: 0.25, cutoff: 1200, detune: 3 }, when);
    }
    // oorlogstrommels
    const pat = M.drums;
    if (pat.taiko.includes(s)) this.drum('taiko', when, s === 0 ? 1 : 0.75);
    if (pat.tom.includes(s)) this.drum('tom', when);
    if (pat.frame.includes(s)) this.drum('frame', when);
    if (lastBar && pat.roll && s >= 4) this.drum('tom', when, 0.9);
  }
}

const p = str => str.trim().split(/\s+/).map(t => (t === '-' ? '-' : t === '.' ? null : Number(t)));
const MOODS = {
  battle: {
    step: 0.25, leadVol: 0.05, padVol: 0.014,
    gallop: [1, 0, 1, 1, 1, 0, 1, 1],
    drums: { taiko: [0, 3, 4], tom: [6, 7], frame: [2, 5], roll: true },
    // Dm Dm Bb Bb C C A A | Dm F C Gm Dm Bb A A
    chords: [[50, 1], [50, 1], [46, 0], [46, 0], [48, 0], [48, 0], [45, 0], [45, 0], [50, 1], [53, 0], [48, 0], [43, 1], [50, 1], [46, 0], [45, 0], [45, 0]],
    mel: p(`62 - - - 65 - - -   69 - - - - - - -   70 - - - 69 - 67 -   65 - - - - - - -
            67 - - - 69 - 70 -   72 - - - 70 - 69 -   69 - - - - - - -   61 - 64 - 67 - 69 -
            74 - - - 72 - 69 -   72 - - - 77 - - -   76 - - - 74 - 72 -   70 - - - 67 - - -
            69 - - - 74 - - -   70 - - - 72 - 70 -   69 - - - - - - -   . . . . . . . .`),
  },
  intro: {
    step: 0.32, leadVol: 0.045, padVol: 0.016,
    gallop: null,
    drums: { taiko: [0], tom: [6], frame: [], roll: true },
    chords: [[50, 1], [50, 1], [46, 0], [45, 0]],
    mel: p(`62 - - - 65 - 64 -   62 - - - - - - -   58 - - - 62 - 60 -   61 - - - - - - -`),
  },
};
