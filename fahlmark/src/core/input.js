// Eingabe: Tastatur (konfigurierbar) + Zeiger. Bei Fokusverlust werden alle Tasten gelöst.
import { emit } from './events.js';

export const DEFAULT_KEYS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  use: ['KeyE'], light: ['KeyL'], bag: ['KeyI'], map: ['KeyM'], quests: ['KeyQ'], codex: ['KeyK'],
  journal: ['KeyJ'], sheet: ['KeyC'], pause: ['Escape'], debug: ['F9'],
};
export const KEY_LABELS = {
  up: 'Hoch', down: 'Runter', left: 'Links', right: 'Rechts', use: 'Benutzen / Sprechen', light: 'Licht an/aus',
  bag: 'Rucksack', map: 'Weltkarte', quests: 'Aufträge', codex: 'Kodex', journal: 'Tagebuch', sheet: 'Charakter & Lifeboard',
  pause: 'Menü / Schließen', debug: 'Testgelände (versteckt)',
};

const down = new Set();
let keymap = structuredClone(DEFAULT_KEYS);
let actionOf = new Map();
let blocked = false; // z. B. während Texteingabe

function rebuild() {
  actionOf = new Map();
  for (const [a, codes] of Object.entries(keymap)) for (const c of codes) actionOf.set(c, a);
}
rebuild();

export function setKeymap(km) { keymap = { ...structuredClone(DEFAULT_KEYS), ...km }; rebuild(); }
export function getKeymap() { return keymap; }
export function keyConflicts(km = keymap) {
  const seen = new Map(), out = [];
  for (const [a, codes] of Object.entries(km)) for (const c of codes) {
    if (seen.has(c)) out.push({ code: c, a: seen.get(c), b: a }); else seen.set(c, a);
  }
  return out;
}
export const held = (action) => (keymap[action] || []).some((c) => down.has(c));
export function releaseAll() { down.clear(); emit('input:released'); }

function typing(e) {
  const t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

export function initInput() {
  window.addEventListener('keydown', (e) => {
    if (typing(e) || blocked) return;
    const a = actionOf.get(e.code);
    // Browser-Konflikte vermeiden (Scrollen mit Pfeilen, F9 etc.)
    if (a) e.preventDefault();
    if (!down.has(e.code)) {
      down.add(e.code);
      if (a) emit('input:action', { action: a, shift: e.shiftKey });
    }
  });
  window.addEventListener('keyup', (e) => { down.delete(e.code); });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
}
export function setInputBlocked(b) { blocked = b; if (b) down.clear(); }
