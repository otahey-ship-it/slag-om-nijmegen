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

  // stemming wisselen met een korte overgang. 'battle' is de mars.
  setMood(m) {
    if (m === 'battle') m = 'mars';
    if (this.mood === m || this.pending === m) return;
    if (!this.ctx || !this.musicBus) { this.mood = m; this.step = 0; this.songIdx = 0; return; }
    this.pending = m; const n = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(n); this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, n); this.musicBus.gain.linearRampToValueAtTime(0.0001, n + 0.6);
    this.switchAt = n + 0.6;
  }

  // Muziek: een snelle mars in D-mineur met drums (spel) en een donkere variant (intro).
  startMusic() {
    const hz = m => 440 * Math.pow(2, (m - 69) / 12), c = this.ctx;
    // eigen muziekkanaal met galm en een compressor, los van de geluidseffecten
    this.musicBus = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
    this.musicBus.connect(comp); comp.connect(this.master);
    const rev = c.createConvolver(), n = c.sampleRate * 2.6, b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.4); }
    rev.buffer = b; this.revIn = c.createGain(); this.revIn.gain.value = 0.55; this.revIn.connect(rev); rev.connect(this.musicBus);
    this.nb2 = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const nd = this.nb2.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.I = this.instruments();
    this.mood = this.mood === 'battle' ? 'mars' : this.mood || 'intro'; this.step = 0; this.songIdx = 0;
    this.musicBus.gain.value = this.moodGain();
    let next = c.currentTime + 0.15;
    const tick = () => {
      if (!this.ctx) return;
      if (this.pending && c.currentTime >= this.switchAt) {
        this.mood = this.pending; this.pending = null; this.step = 0; this.songIdx = 0; next = c.currentTime + 0.05;
        const t = c.currentTime; this.musicBus.gain.cancelScheduledValues(t); this.musicBus.gain.setValueAtTime(0.0001, t); this.musicBus.gain.linearRampToValueAtTime(this.moodGain(), t + 0.8);
      }
      if (this.pending) return;
      const L = LIST[this.mood];
      if (!L) {
        // de oude stemming (intro en campagnekaart)
        const M = MOODS[this.mood];
        while (next < c.currentTime + 0.5) {
          const when = Math.max(0, next - c.currentTime);
          if (this.on && this.musicOn) this.playStep(M, this.step, when, hz);
          next += M.step; this.step++;
        }
        return;
      }
      I = this.I;
      while (next < c.currentTime + 0.3) {
        const song = SONGS[L.songs[this.songIdx % L.songs.length]], sd = 60 / song.bpm / 4;
        const s = this.step % 16, bar = Math.floor(this.step / 16), loop = Math.floor(bar / 8);
        if (L.songs.length > 1 && loop >= L.loops) { this.songIdx++; this.step = 0; continue; }
        const sw = song.swing && s % 4 === 2 ? song.swing * sd : 0;
        if (this.on && this.musicOn) song.play(bar, s, next + sw, sd, loop);
        next += sd; this.step++;
      }
    };
    setInterval(tick, 50);
  }
  moodGain() { const L = LIST[this.mood]; return L ? L.gain : 1; }

  // de instrumenten van de nieuwe muziek, aangesloten op het muziekkanaal
  instruments() {
    const ctx = this.ctx, bus = this.musicBus, revIn = this.revIn, nb = this.nb2;
    const out = (node, wet = 0) => { node.connect(bus); if (wet) { const s = ctx.createGain(); s.gain.value = wet; node.connect(s); s.connect(revIn); } };
    const env = (g, t, a, peak, dur, rel = 0.1) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + Math.max(a, dur - rel)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
    const osc = (type, f, t, end, dest, det = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(dest); o.start(t); o.stop(end + 0.05); return o; };
    const noise = (t, dur, vol, type, f, q = 1, wet = 0, attack = 0.002) => {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = nb; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl); fl.connect(g); out(g, wet); s.start(t, Math.random() * 1.5, dur + 0.05);
    };
    return makeI(ctx, out, noise, env, osc, hzM);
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


// ======================================================================
// Muziek uit de luisterpagina: lounge in de burcht, een mars in de missies,
// trommels bij een eindbaas en een sluipstuk voor stille missies.
// ======================================================================
const hzM = m => 440 * Math.pow(2, (m - 69) / 12);
const makeI = (ctx, out, noise, env, osc, hz) => ({
  epiano(m, t, dur, vol, trem = 0) {
    const g = ctx.createGain(), f = hz(m); env(g, t, 0.006, vol, dur, Math.min(0.5, dur * 0.6));
    const car = osc('sine', f, t, t + dur, g), mod = ctx.createOscillator(), mg = ctx.createGain();
    mod.frequency.value = f; mg.gain.setValueAtTime(f * 1.4, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.5);
    mod.connect(mg); mg.connect(car.frequency); mod.start(t); mod.stop(t + dur + 0.05);
    osc('sine', f * 2, t, t + dur, (() => { const h = ctx.createGain(); h.gain.value = 0.12; h.connect(g); return h; })());
    if (trem) { const l = ctx.createOscillator(), lg = ctx.createGain(), tg = ctx.createGain(); l.frequency.value = 4.6; lg.gain.value = trem; l.connect(lg); lg.connect(tg.gain); tg.gain.value = 1 - trem; g.connect(tg); out(tg, 0.3); l.start(t); l.stop(t + dur + 0.05); }
    else out(g, 0.3);
  },
  bass(m, t, dur, vol) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(vol * 0.45, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc('triangle', hz(m), t, t + dur, lp); osc('sine', hz(m), t, t + dur, lp); lp.connect(g); out(g, 0.05);
  },
  pad(ms, t, dur, vol, cutoff = 900, wet = 0.45) {
    const lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = cutoff; env(g, t, Math.min(0.6, dur / 3), vol, dur, Math.min(0.8, dur / 3));
    for (const m of ms) for (const d of [-9, 9]) osc('sawtooth', hz(m), t, t + dur, lp, d);
    lp.connect(g); out(g, wet);
  },
  choir(ms, t, dur, vol) {
    const g = ctx.createGain(); env(g, t, 0.45, vol, dur, 0.6);
    const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(); f1.type = f2.type = 'bandpass'; f1.frequency.value = 750; f2.frequency.value = 1150; f1.Q.value = f2.Q.value = 3;
    const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.2; lg.gain.value = 6; l.connect(lg); l.start(t); l.stop(t + dur + 0.05);
    for (const m of ms) for (const d of [-12, 0, 12]) { const o = osc('sawtooth', hz(m), t, t + dur, f1, d); o.connect(f2); lg.connect(o.detune); }
    f1.connect(g); f2.connect(g); out(g, 0.6);
  },
  brass(m, t, dur, vol, bright = 2200) {
    const lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.Q.value = 1.5;
    lp.frequency.setValueAtTime(350, t); lp.frequency.linearRampToValueAtTime(bright, t + 0.08); lp.frequency.exponentialRampToValueAtTime(bright * 0.55, t + Math.max(0.2, dur));
    env(g, t, 0.035, vol, dur, 0.12);
    for (const d of [-7, 7]) osc('sawtooth', hz(m), t, t + dur, lp, d);
    lp.connect(g); out(g, 0.35);
  },
  strings(m, t, dur, vol) {
    const lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 1500; env(g, t, 0.01, vol, dur, 0.05);
    osc('sawtooth', hz(m), t, t + dur, lp, -5); osc('sawtooth', hz(m), t, t + dur, lp, 6); lp.connect(g); out(g, 0.2);
  },
  pizz(m, t, vol) {
    const lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.25);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    osc('triangle', hz(m), t, t + 0.4, lp); osc('sawtooth', hz(m), t, t + 0.4, (() => { const h = ctx.createGain(); h.gain.value = 0.3; h.connect(lp); return h; })());
    lp.connect(g); out(g, 0.45);
  },
  flute(m, t, dur, vol) {
    const g = ctx.createGain(); env(g, t, 0.07, vol, dur, 0.15);
    const o = osc('sine', hz(m), t, t + dur, g), l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.value = 5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(hz(m) * 0.008, t + Math.min(0.4, dur)); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05);
    osc('triangle', hz(m) * 2, t, t + dur, (() => { const h = ctx.createGain(); h.gain.value = 0.08; h.connect(g); return h; })());
    out(g, 0.4); noise(t, 0.12, vol * 0.25, 'bandpass', hz(m) * 2, 2, 0.2, 0.02);
  },
  vibe(m, t, dur, vol) {
    const g = ctx.createGain(), tg = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    osc('sine', hz(m), t, t + dur + 0.6, g); osc('sine', hz(m) * 4, t, t + 0.3, (() => { const h = ctx.createGain(); h.gain.setValueAtTime(0.15, t); h.gain.exponentialRampToValueAtTime(0.001, t + 0.25); h.connect(g); return h; })());
    const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = 0.35; tg.gain.value = 0.65; l.connect(lg); lg.connect(tg.gain); g.connect(tg); out(tg, 0.45); l.start(t); l.stop(t + dur + 0.7);
  },
  kick(t, vol, lo = 45) { const g = ctx.createGain(), o = ctx.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(lo, t + 0.12); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g); out(g); o.start(t); o.stop(t + 0.4); },
  snare(t, vol, bright = 1800, len = 0.16) { noise(t, len, vol, 'highpass', bright, 0.7, 0.18); const g = ctx.createGain(); g.gain.setValueAtTime(vol * 0.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08); osc('triangle', 190, t, t + 0.1, g); out(g); },
  rim(t, vol) { noise(t, 0.03, vol, 'bandpass', 2600, 6, 0.15); const g = ctx.createGain(); g.gain.setValueAtTime(vol * 0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04); osc('triangle', 820, t, t + 0.05, g); out(g, 0.15); },
  hat(t, vol, len = 0.04) { noise(t, len, vol, 'highpass', 7200, 0.7); },
  shaker(t, vol) { noise(t, 0.07, vol, 'bandpass', 6200, 1.2, 0, 0.015); },
  brush(t, vol) { noise(t, 0.22, vol, 'bandpass', 3200, 0.8, 0.1, 0.04); },
  taiko(t, vol) { const g = ctx.createGain(), o = ctx.createOscillator(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.5); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); o.connect(g); out(g, 0.35); noise(t, 0.12, vol * 0.35, 'lowpass', 420, 0.7, 0.3); },
  tom(t, vol, f = 150) { const g = ctx.createGain(), o = ctx.createOscillator(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.3); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g); out(g, 0.3); noise(t, 0.05, vol * 0.25, 'lowpass', 900); },
  crash(t, vol) { noise(t, 1.8, vol, 'highpass', 4500, 0.5, 0.35); },
  crackle(t, vol) { noise(t, 0.006 + Math.random() * 0.01, vol * (0.3 + Math.random()), 'highpass', 2500, 0.5); },
});
// ---------- hulpjes voor noten ----------
const MEL = s => s.trim().split('|').map(b => b.trim() ? b.trim().split(/\s+/).map(n => n.split(/[@:]/).map(Number)) : []);  // "noot@start:duur ..." per maat
const triad = (r, minor) => [r, r + (minor ? 3 : 4), r + 7];

// ---------- de stukken ----------
let I = null;
export const SONGS = {
  bossa: {
    bpm: 108, swing: 0,
    chords: [[61, 64, 66, 69], [61, 62, 66, 69], [62, 66, 67, 71], [61, 66, 67, 71], [59, 62, 66, 69], [61, 64, 66, 69], [62, 64, 67, 71], [61, 64, 67, 71]],
    roots: [38, 35, 40, 45, 43, 42, 40, 45],
    mel: MEL(`74@0:6 73@6:2 71@8:4 69@12:4 | 66@0:10 | 67@2:2 69@4:2 71@6:4 74@10:6 | 73@0:12 | 71@0:6 69@6:2 66@8:4 69@12:4 | 64@0:10 | 62@2:2 64@4:2 66@6:2 69@8:4 67@12:4 | 69@0:12`),
    play(bar, s, t, sd, loop) {
      const b = bar % 8, ch = this.chords[b], r = this.roots[b];
      if ([0, 3, 6, 10, 13].includes(s)) for (const m of ch) I.epiano(m, t, sd * (s === 0 ? 3 : 2), 0.045);
      if (s === 0 || s === 8) I.bass(r, t, sd * 5, 0.5); if (s === 6 || s === 14) I.bass(r + 7, t, sd * 2, 0.42);
      if ((bar % 2 ? [4, 10] : [0, 6, 12]).includes(s)) I.rim(t, 0.12);
      I.shaker(t, s % 4 === 0 ? 0.05 : 0.028);
      if ([0, 6, 8, 14].includes(s)) I.kick(t, s % 8 === 0 ? 0.35 : 0.2);
      if (s === 4 || s === 12) I.brush(t, 0.06);
      if (loop > 0 || bar >= 4) for (const [m, st, d] of this.mel[b]) if (st === s) I.flute(m, t, sd * d, 0.085);
    },
  },
  lofi: {
    bpm: 76, swing: 0.22,
    chords: [[57, 60, 64, 67], [60, 64, 67, 71], [60, 64, 65, 69], [59, 64, 65, 69], [62, 65, 69, 72], [60, 64, 67, 72], [58, 62, 65, 69], [58, 62, 67, 70]],
    roots: [41, 45, 38, 43, 46, 45, 43, 36],
    mel: MEL(`| 72@0:4 69@4:4 67@8:8 | | 65@2:2 67@4:2 69@6:10 | | 72@0:3 74@3:3 72@6:2 69@8:8 | | 67@0:4 65@4:4 64@8:8`),
    play(bar, s, t, sd, loop) {
      const b = bar % 8, ch = this.chords[b], r = this.roots[b];
      if (s === 0) for (const m of ch) I.epiano(m, t, sd * 14, 0.04, 0.3);
      if (s === 10 && b % 2) for (const m of ch) I.epiano(m + 12, t, sd * 5, 0.018, 0.3);
      if (s === 0) I.bass(r, t, sd * 7, 0.5); if (s === 10) I.bass(r + (b % 2 ? 7 : 0), t, sd * 4, 0.4);
      if ([0, 10].includes(s) || (s === 7 && b % 2)) I.kick(t, s === 0 ? 0.55 : 0.4, 50);
      if (s === 4 || s === 12) I.snare(t, 0.09, 1200, 0.18);
      if (s % 2 === 0) I.hat(t, s % 4 === 0 ? 0.035 : 0.022);
      if (Math.random() < 0.4) I.crackle(t + Math.random() * sd, 0.012);
      for (const [m, st, d] of this.mel[b]) if (st === s) I.vibe(m, t, sd * d, 0.07);
    },
  },
  mars: {
    bpm: 116, swing: 0,
    chords: [[50, 1], [50, 1], [46, 0], [48, 0], [50, 1], [53, 0], [43, 1], [45, 0]],
    mel: MEL(`62@0:4 65@4:4 69@8:8 | 70@0:6 69@6:2 67@8:4 65@12:4 | 65@0:4 70@4:4 74@8:8 | 72@0:8 70@8:4 72@12:4 | 74@0:12 72@12:4 | 72@0:4 69@4:4 65@8:8 | 67@0:4 70@4:4 74@8:4 72@12:4 | 73@0:16`),
    play(bar, s, t, sd, loop) {
      const b = bar % 8, [r, mi] = this.chords[b], tri = triad(r, mi);
      // militaire trommels: ritme met roffels aan het eind van elke vier maten
      const roll = (b === 3 || b === 7) && s >= 8;
      if (roll) { const k = (s - 8) / 8; I.snare(t, 0.05 + k * 0.07, 2200, 0.09); I.snare(t + sd / 2, 0.05 + k * 0.07, 2200, 0.09); }
      else if ([2, 6, 8, 10, 11, 14].includes(s)) I.snare(t, s === 8 ? 0.13 : 0.085, 2000, 0.12);
      if (s === 0 || s === 8) I.kick(t, 0.7, 40);
      if (s === 0) I.taiko(t, b % 4 === 0 ? 0.55 : 0.35);
      if (s === 0 && b % 4 === 0) I.crash(t, 0.08);
      // strijkers galopperen op de grondtoon
      if ([0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15].includes(s)) I.strings(r - 12 + (s >= 8 && s < 12 ? 7 : 0), t, sd * 0.8, 0.05);
      // koperstoten en de hoornmelodie
      if (s === 0) for (const m of tri) I.brass(m, t, sd * 6, 0.03, 1600);
      if (s === 12) for (const m of tri) I.brass(m, t, sd * 3, 0.026, 1600);
      for (const [m, st, d] of this.mel[b]) if (st === s) { I.brass(m, t, sd * d * 0.95, 0.06, 2600); I.brass(m - 12, t, sd * d * 0.95, 0.035, 1400); }
    },
  },
  taiko: {
    bpm: 88, swing: 0,
    chords: [[50, 1], [51, 0], [50, 1], [51, 0], [46, 0], [48, 0], [50, 1], [50, 1]],
    mel: MEL(`| 70@0:8 69@8:8 | | 67@0:4 70@4:4 69@8:8 | | 67@0:8 64@8:8 | 62@0:16 |`),
    play(bar, s, t, sd, loop) {
      const b = bar % 8, [r, mi] = this.chords[b], tri = triad(r, mi), fill = b % 4 === 3;
      if ([0, 6, 8, 12].includes(s) && !(fill && s > 8)) I.taiko(t, s === 0 ? 0.9 : 0.6);
      if ([3, 11].includes(s) && !fill) I.taiko(t, 0.38);
      if ([14, 15].includes(s) && !fill) I.tom(t, 0.25, 170);
      if (fill && s >= 8) { I.tom(t, 0.2 + (s - 8) * 0.04, 120 + (s % 3) * 40); if (s >= 12) I.tom(t + sd / 2, 0.25 + (s - 12) * 0.05, 200); }
      if (s % 2 === 0) I.shaker(t, 0.025);
      if (s === 0 && b === 0) I.crash(t, 0.07);
      if (s === 0) I.choir(tri.map(m => m + 12), t, sd * 16, 0.035);
      if (s === 0) I.pad([r - 12, r - 5], t, sd * 16, 0.02, 500, 0.3);
      if ([0, 6, 12].includes(s)) { I.brass(r - 12, t, sd * 2, 0.07, 900); I.brass(r - 5, t, sd * 2, 0.05, 900); }
      for (const [m, st, d] of this.mel[b]) if (st === s) { I.brass(m, t, sd * d * 0.95, 0.05, 1800); I.choir([m], t, sd * d, 0.02); }
    },
  },
  sluip: {
    bpm: 80, swing: 0,
    chords: [[50, 1], [50, 1], [46, 0], [45, 0], [50, 1], [50, 1], [43, 1], [45, 0]],
    play(bar, s, t, sd, loop) {
      const b = bar % 8, [r, mi] = this.chords[b], tri = triad(r + 12, mi);
      // hartslag: boem-boem
      if (s === 0 || s === 8) I.kick(t, 0.55, 38); if (s === 2 || s === 10) I.kick(t, 0.32, 38);
      // getokkelde strijkers
      const seq = [0, 1, 2, 1, 0, 1, 2, 3], tones = [...tri, b === 7 ? r + 25 : r + 24];
      if (s % 2 === 0) I.pizz(tones[seq[s / 2]], t, 0.13);
      if (s === 12 && b % 2) I.rim(t, 0.05);
      if (s === 0) { I.pad([r - 12], t, sd * 16, 0.025, 400, 0.4); I.pad([b === 2 || b === 6 ? 82 : 81], t, sd * 16, 0.008, 2600, 0.6); }
      if (s === 14 && b === 3) I.tom(t, 0.18, 110);
    },
  },
};


const p = str => str.trim().split(/\s+/).map(t => (t === '-' ? '-' : t === '.' ? null : Number(t)));
const LIST = {
  lounge: { songs: ['bossa', 'lofi'], loops: 2, gain: 0.3 },
  mars: { songs: ['mars'], loops: 99, gain: 0.6 },
  boss: { songs: ['taiko'], loops: 99, gain: 1.2 },
  sneak: { songs: ['sluip'], loops: 99, gain: 0.45 },
};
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
