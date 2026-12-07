// Klangwelt komplett synthetisch (Web Audio), keine fremden Sounddateien.
// Busse: Musik, Effekte, Umgebung. Freischaltung nach erster Nutzerinteraktion.
import { AudioEvents } from '../data/registry.js';

for (const id of ['step', 'drip', 'hit', 'crit', 'miss', 'heal', 'click', 'open', 'close', 'level', 'coin', 'whoosh', 'flee', 'potion', 'error', 'banner', 'door', 'victory', 'defeat', 'magic', 'loot']) AudioEvents.add(id, {});

const A = { ctx: null, master: null, music: null, sfx: null, amb: null, noise: null, vol: { master: 0.8, music: 0.55, sfx: 0.8, amb: 0.7 }, track: null, want: 'none', unlocked: false };
export const audioState = A;

export function setVolumes(v) {
  Object.assign(A.vol, v);
  if (!A.ctx) return;
  const t = A.ctx.currentTime;
  A.master.gain.setTargetAtTime(A.vol.master, t, 0.05);
  A.music.gain.setTargetAtTime(A.vol.music * 0.5, t, 0.05);
  A.sfx.gain.setTargetAtTime(A.vol.sfx * 0.7, t, 0.05);
  A.amb.gain.setTargetAtTime(A.vol.amb * 0.6, t, 0.05);
}

export function unlockAudio() {
  if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  const ctx = new C();
  A.ctx = ctx;
  A.master = ctx.createGain(); A.master.connect(ctx.destination);
  A.music = ctx.createGain(); A.music.connect(A.master);
  A.sfx = ctx.createGain(); A.sfx.connect(A.master);
  A.amb = ctx.createGain(); A.amb.connect(A.master);
  // Rauschpuffer
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  A.noise = buf;
  // Braunes Rauschen für Raum/Wind
  const bb = ctx.createBuffer(1, len, ctx.sampleRate), bd = bb.getChannelData(0); let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.5; }
  A.brown = bb;
  setVolumes({});
  initAmbience();
  A.unlocked = true;
  if (A.want !== 'none') playMusic(A.want, true);
}

function noiseSrc(buf = A.noise) { const s = A.ctx.createBufferSource(); s.buffer = buf; s.loop = true; return s; }

// ---------- Umgebung ----------
const amb = {};
function initAmbience() {
  const c = A.ctx;
  const mk = (buf, type, f, q) => { const s = noiseSrc(buf), fl = c.createBiquadFilter(), g = c.createGain(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(A.amb); s.start(); return { s, fl, g }; };
  amb.wind = mk(A.brown, 'bandpass', 400, 0.6);
  amb.gust = mk(A.noise, 'bandpass', 900, 1.2);
  amb.rain = mk(A.noise, 'highpass', 1800, 0.3);
  amb.rainLow = mk(A.noise, 'lowpass', 500, 0.5);
  amb.room = mk(A.brown, 'lowpass', 180, 0.5);
  amb.cave = mk(A.brown, 'lowpass', 120, 0.8);
  amb.fire = mk(A.noise, 'bandpass', 2500, 2);
}
// env: outdoor|indoor|cave, wind 0..2 (drinnen immer 0), rain 0..1, outsideRain (für gedämpften Regen drinnen), fireNear 0..1
export function updateAmbience(o, T) {
  if (!A.ctx) return;
  const t = A.ctx.currentTime, k = 0.25;
  const out = o.env === 'outdoor';
  const w = out ? o.wind : 0;
  amb.wind.g.gain.setTargetAtTime(w * 0.35, t, k);
  amb.wind.fl.frequency.setTargetAtTime(260 + w * 260 + Math.sin(T * 0.7) * 60, t, k);
  amb.gust.g.gain.setTargetAtTime(out ? Math.max(0, w - 0.6) * 0.18 : 0, t, k);
  amb.gust.fl.frequency.setTargetAtTime(700 + Math.sin(T * 1.3) * 300, t, k);
  // Regen: draußen voll, drinnen gedämpft (nur tiefe Anteile), in Höhlen gar nicht
  amb.rain.g.gain.setTargetAtTime(out ? o.rain * 0.22 : 0, t, k);
  amb.rainLow.g.gain.setTargetAtTime(out ? o.rain * 0.12 : o.env === 'indoor' ? o.outsideRain * 0.1 : 0, t, k);
  amb.room.g.gain.setTargetAtTime(o.env === 'indoor' ? 0.05 : 0, t, k);
  amb.cave.g.gain.setTargetAtTime(o.env === 'cave' ? 0.14 : 0, t, k);
  amb.fire.g.gain.setTargetAtTime(o.fireNear * (0.03 + 0.05 * Math.max(0, Math.sin(T * 23) * Math.sin(T * 7))), t, 0.03);
}

// ---------- Effekte ----------
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(type, f0, f1, dur, peak = 0.3, when = 0, dest = A.sfx) {
  const c = A.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, 0.005, peak, dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function burst(type, f, q, dur, peak = 0.3, when = 0, dest = A.sfx) {
  const c = A.ctx, t = c.currentTime + when, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  s.buffer = A.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  env(g, t, 0.003, peak, dur); s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const STEP_SOUND = {
  gras: () => burst('bandpass', 1400 + Math.random() * 400, 0.8, 0.06, 0.12),
  erde: () => { burst('lowpass', 700, 0.7, 0.07, 0.18); },
  matsch: () => { burst('lowpass', 500, 2, 0.1, 0.2); tone('sine', 220, 120, 0.06, 0.04); },
  kies: () => { burst('highpass', 2500, 0.6, 0.05, 0.14); burst('bandpass', 4000, 3, 0.03, 0.06, 0.02); },
  stein: () => { burst('bandpass', 2200, 2.5, 0.035, 0.2); tone('triangle', 520, 300, 0.03, 0.04); },
  holz: () => { tone('triangle', 170 + Math.random() * 30, 110, 0.08, 0.2); burst('bandpass', 900, 1.5, 0.04, 0.08); },
  schnee: () => { for (let i = 0; i < 3; i++) burst('bandpass', 3000 + Math.random() * 2000, 4, 0.025, 0.08, i * 0.018); },
  wasser: () => { burst('bandpass', 1200, 1, 0.12, 0.16); tone('sine', 600, 900, 0.06, 0.04, 0.02); },
};
export function sfx(id, opt = {}) {
  if (!A.ctx || !A.unlocked) return;
  if (!AudioEvents.has(id)) { console.warn('[audio] unbekannt', id); return; }
  switch (id) {
    case 'step': (STEP_SOUND[opt.surface] || STEP_SOUND.erde)(); break;
    case 'drip': tone('sine', opt.water ? 1300 : 900, opt.water ? 500 : 400, 0.12, 0.12 * (opt.vol ?? 1)); if (opt.water) tone('sine', 700, 1400, 0.08, 0.05 * (opt.vol ?? 1), 0.05); break;
    case 'hit': burst('lowpass', 900, 1, 0.12, 0.4); tone('square', 120, 60, 0.1, 0.12); break;
    case 'crit': burst('lowpass', 1400, 1, 0.18, 0.5); tone('sawtooth', 200, 50, 0.2, 0.18); break;
    case 'miss': burst('bandpass', 3000, 1, 0.14, 0.12); break;
    case 'heal': [0, 0.08, 0.16].forEach((w, i) => tone('sine', [523, 659, 784][i], null, 0.25, 0.12, w)); break;
    case 'magic': tone('sawtooth', 300, 1200, 0.25, 0.1); burst('highpass', 3000, 1, 0.3, 0.1); break;
    case 'click': tone('square', 900, 700, 0.03, 0.06); break;
    case 'open': tone('triangle', 400, 600, 0.08, 0.1); break;
    case 'close': tone('triangle', 600, 380, 0.08, 0.1); break;
    case 'level': [0, 0.1, 0.2, 0.32].forEach((w, i) => tone('triangle', [392, 523, 659, 784][i], null, 0.35, 0.16, w)); break;
    case 'coin': tone('square', 1300, null, 0.05, 0.08); tone('square', 1750, null, 0.12, 0.08, 0.05); break;
    case 'whoosh': burst('bandpass', 600, 0.7, 0.6, 0.25); break;
    case 'flee': burst('bandpass', 1500, 1, 0.3, 0.2); tone('triangle', 600, 300, 0.25, 0.08); break;
    case 'potion': tone('sine', 300, 700, 0.15, 0.1); tone('sine', 500, 900, 0.12, 0.08, 0.1); break;
    case 'error': tone('square', 220, 180, 0.12, 0.08); break;
    case 'banner': [0, 0.2].forEach((w, i) => tone('triangle', [196, 294][i], null, 1.4, 0.1, w)); break;
    case 'door': tone('triangle', 140, 90, 0.25, 0.15); burst('lowpass', 500, 1, 0.2, 0.15); break;
    case 'victory': [0, 0.15, 0.3, 0.45, 0.7].forEach((w, i) => tone('square', [523, 523, 659, 784, 1046][i], null, i === 4 ? 0.6 : 0.12, 0.08, w)); break;
    case 'defeat': [0, 0.3, 0.6].forEach((w, i) => tone('triangle', [330, 262, 196][i], null, 0.5, 0.12, w)); break;
    case 'loot': tone('triangle', 880, 1320, 0.12, 0.1); break;
  }
}

// ---------- Musik ----------
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const TRACKS = {
  welt: { bpm: 64, chords: [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 60]], scale: [62, 64, 65, 67, 69, 70, 72, 74], bars: 16, rest: [20, 40], lead: 0.35 },
  hoehle: { bpm: 50, chords: [[38, 45, 50], [37, 44, 49], [38, 45, 50], [41, 48, 53]], scale: [74, 77, 79, 81, 84], bars: 12, rest: [25, 45], lead: 0.18 },
  kampf: { bpm: 132, chords: [[45, 52, 57], [45, 52, 57], [41, 48, 53], [43, 50, 55]], scale: [69, 72, 74, 76, 79, 81], bars: 0, rest: [0, 0], lead: 1, battle: true },
};
export function playMusic(id, force = false) {
  A.want = id;
  if (!A.ctx) return;
  if (A.track && A.track.id === id && !force) return;
  if (A.track) { const old = A.track; old.stop = true; old.g.gain.setTargetAtTime(0.0001, A.ctx.currentTime, 0.4); setTimeout(() => old.g.disconnect(), 2500); }
  if (id === 'none') { A.track = null; return; }
  const g = A.ctx.createGain(); g.gain.value = 0.0001; g.connect(A.music);
  g.gain.setTargetAtTime(1, A.ctx.currentTime + 0.2, 0.6);
  const tr = { id, def: TRACKS[id], g, next: A.ctx.currentTime + 0.3, beat: 0, stop: false, restUntil: 0 };
  A.track = tr;
  schedule(tr);
}
function schedule(tr) {
  if (tr.stop || A.track !== tr) return;
  const c = A.ctx, D = tr.def, spb = 60 / D.bpm;
  while (tr.next < c.currentTime + 0.6) {
    const t = tr.next;
    if (tr.restUntil > t) { tr.next = tr.restUntil; continue; }
    const bar = Math.floor(tr.beat / 4), inBar = tr.beat % 4;
    const ch = D.chords[bar % D.chords.length];
    if (D.battle) battleBeat(tr, t, spb, ch, tr.beat);
    else {
      if (inBar === 0) for (const n of ch) pad(tr.g, NOTE(n), t, spb * 4.2, 0.05);
      if (Math.random() < D.lead * (inBar % 2 === 0 ? 0.8 : 0.3)) pluck(tr.g, NOTE(D.scale[Math.floor(Math.random() * D.scale.length)]), t + (Math.random() < 0.3 ? spb / 2 : 0), 0.07);
    }
    tr.beat++; tr.next += spb;
    if (D.bars && tr.beat % (D.bars * 4) === 0) { tr.restUntil = tr.next + D.rest[0] + Math.random() * (D.rest[1] - D.rest[0]); }
  }
  setTimeout(() => schedule(tr), 200);
}
function pad(dest, f, t, dur, vol) {
  const c = A.ctx;
  for (const det of [-4, 4]) {
    const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = f; o.detune.value = det; fl.type = 'lowpass'; fl.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.1);
  }
}
function pluck(dest, f, t, vol) {
  const c = A.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + 1.7);
  // kleines Echo
  const d = c.createDelay(); d.delayTime.value = 0.38; const fb = c.createGain(); fb.gain.value = 0.3; g.connect(d); d.connect(fb); fb.connect(dest);
  setTimeout(() => { try { d.disconnect(); fb.disconnect(); } catch {} }, 4000);
}
function battleBeat(tr, t, spb, ch, beat) {
  const c = A.ctx, dest = tr.g;
  // Bass in Achteln
  for (let k = 0; k < 2; k++) {
    const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = NOTE(ch[0] - 12 + (k && beat % 4 === 3 ? 7 : 0)); fl.type = 'lowpass'; fl.frequency.value = 420;
    const tt = t + k * spb / 2; g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.09, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, tt + spb * 0.45);
    o.connect(fl); fl.connect(g); g.connect(dest); o.start(tt); o.stop(tt + spb);
  }
  // Trommeln
  const kick = (tt) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(140, tt); o.frequency.exponentialRampToValueAtTime(45, tt + 0.12); g.gain.setValueAtTime(0.3, tt); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.16); o.connect(g); g.connect(dest); o.start(tt); o.stop(tt + 0.2); };
  const snare = (tt) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = A.noise; fl.type = 'highpass'; fl.frequency.value = 1500; g.gain.setValueAtTime(0.14, tt); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.12); s.connect(fl); fl.connect(g); g.connect(dest); s.start(tt, Math.random()); s.stop(tt + 0.15); };
  if (beat % 2 === 0) kick(t); else snare(t);
  if (beat % 4 === 3) kick(t + spb / 2);
  // Arpeggio
  for (let k = 0; k < 4; k++) {
    if (Math.random() < 0.2) continue;
    const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = 'square'; o.frequency.value = NOTE(ch[k % ch.length] + 12 + (k === 3 ? 12 : 0)); fl.type = 'lowpass'; fl.frequency.value = 1800;
    const tt = t + k * spb / 4; g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.025, tt + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, tt + spb * 0.22);
    o.connect(fl); fl.connect(g); g.connect(dest); o.start(tt); o.stop(tt + spb * 0.3);
  }
}
