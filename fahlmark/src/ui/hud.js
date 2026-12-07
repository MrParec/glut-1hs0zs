// HUD: Porträt + Level, Leben/Ausdauer/Mana, Bewegungspunkte, Wetter/Tageszeit/Status, linke Icon-Leiste,
// Orts-Einblendung, Hinweise (Toasts).
import { h, $ } from './dom.js';
import { G } from '../state/store.js';
import { sheet, mpInfo } from '../state/character.js';
import { uiUrl } from '../render/icons.js';
import { figureCanvas, HERO_LOOK } from '../render/figure.js';
import { Statuses, Places } from '../data/registry.js';
import { WEATHER, weatherKind } from '../world/weather.js';
import { clockText, phaseOf, dayOf } from '../world/time.js';
import { sfx } from '../audio/audio.js';

export const BAR_ITEMS = [
  ['bag', 'Rucksack', 'I'], ['map', 'Weltkarte', 'M'], ['quest', 'Aufträge', 'Q'], ['codex', 'Rezept- & Kodexbuch', 'K'], ['journal', 'Tagebuch', 'J'], ['sheet', 'Charakter & Lifeboard', 'C'], ['menu', 'Menü & Einstellungen', 'Esc'],
];

export function buildHud(onIcon) {
  const root = $('#hud');
  root.innerHTML = '';
  const portrait = h('div', { class: 'portrait', title: 'Charakter & Lifeboard (C)', onclick: () => onIcon('sheet') }, h('canvas', { id: 'pCan', width: 24, height: 24 }), h('span', { class: 'lvl', id: 'hLvl' }, '1'));
  const bars = h('div', { class: 'bars' },
    barRow('hp', 'Leben'), barRow('sta', 'Ausdauer'), barRow('mana', 'Mana'),
    h('div', { class: 'mpRow', title: 'Bewegungspunkte: 1.000 echte Schritte = 1 MP. Neue Kacheln kosten MP, bekannte Wege sind frei.' }, h('span', { class: 'mpIcon' }, '⬢'), h('span', { id: 'hMp' }, '0'), h('span', { class: 'mpLbl' }, 'MP')),
  );
  root.append(h('div', { class: 'hudTop' }, portrait, bars), h('div', { class: 'statusRow', id: 'hStatus' }));
  const bar = $('#iconbar');
  bar.innerHTML = '';
  for (const [id, label, key] of BAR_ITEMS) {
    bar.append(h('button', { class: 'ib', id: 'ib-' + id, 'aria-label': label, 'data-tip': `${label} (${key})`, onclick: () => { sfx('click'); onIcon(id); } }, h('img', { src: uiUrl(id === 'menu' ? 'menu' : id), alt: '' }), h('i', { class: 'dot', hidden: true })));
  }
  drawPortrait();
}
function barRow(cls, label) {
  return h('div', { class: 'barRow', title: label }, h('span', { class: 'bl' }, label), h('div', { class: 'meter ' + cls }, h('i', { id: 'm-' + cls })), h('span', { class: 'bv', id: 'v-' + cls }));
}
function drawPortrait() {
  const c = $('#pCan'); if (!c) return;
  const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
  const f = figureCanvas('hero', HERO_LOOK, { dir: 'down', frame: 0, moving: false, breath: 0, wind: 0 });
  ctx.clearRect(0, 0, 24, 24);
  ctx.drawImage(f, 8, 4, 24, 24, 0, 2, 24, 24);
}

let lastKey = '';
export function updateHud() {
  const s = G.state; if (!s) return;
  const d = sheet(s);
  const set = (k, v, m) => { const p = Math.max(0, Math.min(100, v / Math.max(1, m) * 100)); const el = $('#m-' + k); if (el) el.style.width = p + '%'; const t = $('#v-' + k); if (t) t.textContent = Math.round(v) + '/' + m; };
  set('hp', s.char.hp ?? d.maxHp, d.maxHp); set('sta', s.char.sta ?? d.maxSta, d.maxSta); set('mana', s.char.mana ?? d.maxMana, d.maxMana);
  $('#hLvl').textContent = d.level;
  const mp = mpInfo(s);
  $('#hMp').textContent = mp.balance === Infinity ? '∞' : mp.balance;
  // Status & Wetter
  const place = s.world.place ? Places.get(s.world.place) : null;
  const key = JSON.stringify([s.char.statuses.map((x) => x.id), place?.id, weatherKind(s.weather, place?.climate || 'mild'), Math.floor(s.time.minutes / 10)]);
  if (key !== lastKey) {
    lastKey = key;
    const row = $('#hStatus'); row.innerHTML = '';
    for (const st of s.char.statuses) { const S = Statuses.get(st.id); row.append(h('span', { class: 'chip ' + (S.bad ? 'bad' : 'good'), title: S.name + ': ' + S.desc }, h('b', {}, S.sym), ' ' + S.name)); }
    const env = place?.env || 'outdoor';
    const wk = weatherKind(s.weather, place?.climate || 'mild');
    const W = WEATHER[wk];
    const envTxt = env === 'indoor' ? 'Drinnen · windstill' : env === 'cave' ? 'Höhle · kein Regen' : W.name;
    const envSym = env === 'indoor' ? '⌂' : env === 'cave' ? '◒' : W.sym;
    const ph = phaseOf(s.time.minutes);
    $('#weather').innerHTML = '';
    $('#weather').append(
      h('div', { class: 'wxMain', title: env === 'outdoor' ? 'Wetter draußen' : envTxt }, h('b', { class: 'wxSym' }, envSym), h('span', {}, envTxt)),
      h('div', { class: 'wxTime', title: 'Spielzeit (1 echte Sekunde = 1 Spielminute)' }, `Tag ${dayOf(s.time.minutes)} · ${clockText(s.time.minutes)} · ${ph.name}`),
    );
    if (env !== 'outdoor' && place) { const out = WEATHER[weatherKind(s.weather, place.climate)]; $('#weather').append(h('div', { class: 'wxSub' }, 'Draußen: ' + out.name)); }
  }
  // Benachrichtigungspunkt am Kodex
  const dot = $('#ib-codex .dot'); if (dot) dot.hidden = !s.flags.codexNew;
}

// ---------- Orts-Einblendung (WoW-artig) ----------
let bannerT = null;
export function showBanner(name, sub) {
  const b = $('#banner');
  b.innerHTML = '';
  b.append(h('div', { class: 'bnName' }, name), h('div', { class: 'bnLine' }), h('div', { class: 'bnSub' }, sub || ''));
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  sfx('banner');
  clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), 4200);
}

// ---------- Hinweise ----------
export function toast(text, kind = '') {
  const box = $('#toasts');
  const el = h('div', { class: 'toast ' + kind }, text);
  box.append(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.classList.add('out'), 3600);
  setTimeout(() => el.remove(), 4200);
}

// Wegvorschau am Rand-Pfeil
export function showTip(text, x, y) { const t = $('#tip'); t.textContent = text; t.hidden = !text; if (text) { t.style.left = x + 'px'; t.style.top = y + 'px'; } }
