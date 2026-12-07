// Kleine UI-Einstellungen (localStorage, pro Gerät). Spielstände liegen in IndexedDB.
import { setVolumes } from '../audio/audio.js';
import { setKeymap } from '../core/input.js';

const KEY = 'fahlmark-ui-v1';
export const settings = {
  vol: { master: 0.8, music: 0.55, sfx: 0.8, amb: 0.7 },
  uiScale: 1, bigText: false, reduceMotion: false, noFlash: false, lang: 'de', keys: {}, noLight: false, showFps: false,
};
export function loadSettings() {
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.assign(settings, o, { vol: { ...settings.vol, ...(o.vol || {}) } }); } catch {}
  applySettings();
}
export function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {} applySettings(); }
export function applySettings() {
  setVolumes(settings.vol);
  setKeymap(settings.keys || {});
  const r = document.documentElement;
  r.style.setProperty('--ui', String(settings.uiScale));
  r.classList.toggle('bigText', !!settings.bigText);
  r.classList.toggle('reduceMotion', !!settings.reduceMotion);
}
