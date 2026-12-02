import type { Ambient, Sfx } from '../types';

/**
 * Game sound, synthesised with Web Audio (no audio files): ambient beds per
 * place, footsteps, UI and machine sounds, and speech (station announcements,
 * staff) through the browser's speech synthesis in the local language.
 * The audio context starts on the first user gesture (browser rule).
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private ambGain!: GainNode;
  private amb: { stop(): void } | null = null;
  private ambKind: Ambient | null = null;
  private noise!: AudioBuffer;
  private muted = false;
  private voices: SpeechSynthesisVoice[] = [];
  private announceTimers: number[] = [];

  constructor() {
    if (typeof speechSynthesis !== 'undefined') {
      const load = () => { this.voices = speechSynthesis.getVoices(); };
      load();
      speechSynthesis.addEventListener?.('voiceschanged', load);
    }
  }

  /** Call from a click/tap handler. */
  unlock() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.ambGain = this.ctx.createGain();
    this.ambGain.gain.value = 0.5;
    this.ambGain.connect(this.master);
    // Two seconds of pink-ish noise, shared by every noise-based sound.
    const n = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048;
      d[i] = (b0 + b1 + b2 + w * 0.02) * 0.9;
    }
    if (this.ambKind) { const k = this.ambKind; this.ambKind = null; this.ambient(k); }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
    if (m && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  // ---------------------------------------------------------------- ambience

  ambient(kind: Ambient | undefined) {
    if (!kind || kind === this.ambKind) return;
    this.ambKind = kind;
    const c = this.ctx;
    if (!c) return;
    const old = this.amb;
    if (old) setTimeout(() => old.stop(), 900);
    const out = c.createGain();
    out.gain.value = 0;
    out.gain.setTargetAtTime(1, c.currentTime, 0.4);
    out.connect(this.ambGain);
    const stops: (() => void)[] = [() => out.gain.setTargetAtTime(0, c.currentTime, 0.25)];
    const noiseBed = (type: BiquadFilterType, freq: number, q: number, gain: number, lfo?: { rate: number; depth: number }) => {
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
      src.playbackRate.value = 0.8 + Math.random() * 0.4;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = gain;
      src.connect(f).connect(g).connect(out);
      if (lfo) {
        const o = c.createOscillator(); o.frequency.value = lfo.rate;
        const og = c.createGain(); og.gain.value = gain * lfo.depth;
        o.connect(og).connect(g.gain); o.start(); stops.push(() => o.stop(c.currentTime + 1));
      }
      src.start(); stops.push(() => src.stop(c.currentTime + 1));
    };
    const hum = (freq: number, gain: number) => {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
      const g = c.createGain(); g.gain.value = gain; o.connect(g).connect(out); o.start();
      stops.push(() => o.stop(c.currentTime + 1));
    };
    const every = (ms: number, fn: () => void) => { const h = window.setInterval(() => { if (this.ambKind === kind) fn(); }, ms); stops.push(() => clearInterval(h)); };
    switch (kind) {
      case 'hall': noiseBed('lowpass', 700, 0.5, 0.35); noiseBed('bandpass', 1400, 1.2, 0.08, { rate: 0.13, depth: 0.6 }); hum(110, 0.01); break;
      case 'station': case 'subway': noiseBed('lowpass', 500, 0.6, 0.4); noiseBed('bandpass', 1100, 1, 0.12, { rate: 0.2, depth: 0.7 }); hum(kind === 'subway' ? 60 : 90, 0.02);
        every(9000 + Math.random() * 4000, () => this.rumble(out)); break;
      case 'platform': noiseBed('lowpass', 420, 0.7, 0.4); hum(75, 0.02); every(12000, () => this.rumble(out)); break;
      case 'street': noiseBed('lowpass', 900, 0.4, 0.45, { rate: 0.07, depth: 0.5 }); noiseBed('bandpass', 2400, 1.5, 0.05); every(5000 + Math.random() * 5000, () => this.carPass(out)); break;
      case 'shop': noiseBed('lowpass', 600, 0.4, 0.12); hum(120, 0.006); this.shopTune(out, stops, kind); break;
      case 'shrine': noiseBed('bandpass', 500, 0.6, 0.25, { rate: 0.09, depth: 0.8 }); every(2500 + Math.random() * 3000, () => this.bird(out)); break;
      case 'restaurant': noiseBed('bandpass', 900, 0.9, 0.3, { rate: 0.3, depth: 0.4 }); every(3000 + Math.random() * 3000, () => this.clink(out)); break;
    }
    this.amb = { stop: () => stops.forEach((f) => f()) };
  }

  private rumble(out: AudioNode) {
    const c = this.ctx!; const t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 2.5); g.gain.linearRampToValueAtTime(0, t + 6);
    src.connect(f).connect(g).connect(out); src.start(t); src.stop(t + 6.2);
  }
  private carPass(out: AudioNode) {
    const c = this.ctx!; const t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(700, t + 1.4); f.frequency.linearRampToValueAtTime(250, t + 3);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 1.4); g.gain.linearRampToValueAtTime(0, t + 3);
    src.connect(f).connect(g).connect(out); src.start(t); src.stop(t + 3.1);
  }
  private bird(out: AudioNode) {
    const c = this.ctx!; let t = c.currentTime;
    const base = 2500 + Math.random() * 1500;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * 1.4, t + 0.08);
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.04, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g).connect(out); o.start(t); o.stop(t + 0.15); t += 0.14;
    }
  }
  private clink(out: AudioNode) { this.tone(out, 3200 + Math.random() * 800, 0.03, 0.25, 'sine'); this.tone(out, 5400, 0.015, 0.2, 'sine'); }
  /** An original, quiet four-bar loop for shops. */
  private shopTune(out: AudioNode, stops: (() => void)[], kind: Ambient) {
    const notes = [659, 784, 880, 784, 659, 587, 523, 587];
    let i = 0;
    const h = window.setInterval(() => { if (this.ambKind === kind && this.ctx) this.tone(out, notes[i++ % notes.length], 0.025, 0.5, 'triangle'); }, 520);
    stops.push(() => clearInterval(h));
  }

  // ---------------------------------------------------------------- effects

  private tone(out: AudioNode, freq: number, gain: number, dur: number, type: OscillatorType = 'sine', at = 0) {
    const c = this.ctx!; const t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  private burst(out: AudioNode, freq: number, gain: number, dur: number, at = 0) {
    const c = this.ctx!; const t = c.currentTime + at;
    const src = c.createBufferSource(); src.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out); src.start(t, Math.random()); src.stop(t + dur + 0.02);
  }

  sfx(s: Sfx) {
    if (!this.ctx) return;
    const o = this.master;
    switch (s) {
      case 'beep': this.tone(o, 1046, 0.08, 0.09, 'square'); break;
      case 'ok': this.tone(o, 1318, 0.12, 0.09, 'sine'); this.tone(o, 1760, 0.12, 0.14, 'sine', 0.09); break; // "piko"
      case 'fail': this.tone(o, 330, 0.12, 0.18, 'square'); this.tone(o, 330, 0.12, 0.25, 'square', 0.22); break;
      case 'coin': for (let i = 0; i < 4; i++) this.tone(o, 2600 + Math.random() * 1600, 0.05, 0.22, 'sine', i * 0.07); break;
      case 'card': this.burst(o, 2200, 0.25, 0.05); this.burst(o, 1600, 0.2, 0.06, 0.08); break;
      case 'chime': [784, 988, 1175, 1568].forEach((f, i) => this.tone(o, f, 0.07, 0.6, 'sine', i * 0.16)); break;
      case 'door': this.burst(o, 600, 0.12, 0.5); break;
      case 'bell': [220, 277, 415, 523].forEach((f) => this.tone(o, f, 0.08, 2.8, 'sine')); break;
      case 'gong': [98, 147, 233].forEach((f) => this.tone(o, f, 0.1, 3.2, 'sine')); break;
      case 'clap': this.burst(o, 1800, 0.5, 0.08); break;
    }
  }

  step(outdoor: boolean) {
    if (!this.ctx) return;
    this.burst(this.master, outdoor ? 900 : 1500, 0.12, 0.07);
  }

  // ---------------------------------------------------------------- speech

  speak(text: string, lang: string) {
    if (this.muted || typeof speechSynthesis === 'undefined' || !text) return;
    const u = new SpeechSynthesisUtterance(text);
    const l = lang || 'en-US';
    u.lang = l;
    u.voice = this.voices.find((v) => v.lang === l) ?? this.voices.find((v) => v.lang.startsWith(l.slice(0, 2))) ?? null;
    u.rate = l.startsWith('en') ? 1 : 0.95;
    u.volume = 0.9;
    // Duck the ambience while someone speaks.
    if (this.ctx) {
      this.ambGain.gain.setTargetAtTime(0.18, this.ctx.currentTime, 0.2);
      u.onend = () => { if (this.ctx && !speechSynthesis.speaking) this.ambGain.gain.setTargetAtTime(0.5, this.ctx.currentTime, 0.4); };
    }
    speechSynthesis.speak(u);
  }

  /** Repeat a location's announcements while the player is there. */
  announce(list: { text: string; lang: string; every?: number }[] | undefined) {
    this.announceTimers.forEach(clearTimeout);
    this.announceTimers = [];
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    if (!list?.length) return;
    const cycle = Math.max(...list.map((a) => a.every ?? 50)) * 1000;
    const playAll = () => {
      this.sfx('chime');
      list.forEach((a, i) => this.announceTimers.push(window.setTimeout(() => this.speak(a.text, a.lang), 1400 + i * 100)));
      this.announceTimers.push(window.setTimeout(playAll, cycle));
    };
    this.announceTimers.push(window.setTimeout(playAll, 3500));
  }

  dispose() {
    this.announce(undefined);
    this.amb?.stop();
    void this.ctx?.close();
  }
}
