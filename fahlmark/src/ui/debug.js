// Werkzeuge des versteckten Testgeländes. Wirken nur auf den Testgelände-Spielstand.
import { h, $ } from './dom.js';
import { G, tx, touch } from '../state/store.js';
import * as Inv from '../state/inventory.js';
import { Items, Encounters, Places } from '../data/registry.js';
import { WEATHER } from '../world/weather.js';
import { hourOf } from '../world/time.js';
import { sheet } from '../state/character.js';
import { mpOfDay, xpOfDay, attrPtsOfDay, emptyDay } from '../state/lifeboard.js';
import { emit } from '../core/events.js';
import { toast } from './hud.js';
import { settings, saveSettings } from './settings.js';
import { sfx } from '../audio/audio.js';
import { itemUrl } from '../render/icons.js';

let open = false;
const sim = { ...emptyDay(), steps: 5000 };
export const debugOpen = () => open;
export function toggleDebug(force) {
  open = force ?? !open;
  $('#debug').hidden = !open;
  if (open) renderDebug();
}
export function renderDebug() {
  if (!open) return;
  const s = G.state;
  if (!s || !s.sb) { toggleDebug(false); return; }
  const el = $('#debug');
  const scroll = el.scrollTop;
  el.innerHTML = '';
  const sec = (title, ...kids) => h('details', { class: 'dsec', open: true }, h('summary', {}, title), ...kids);
  const act = (label, fn, cls = 'btn small') => h('button', { class: cls, onclick: () => { fn(); if (G.state?.sb) touch('debug'); sfx('click'); renderDebug(); emit('hud:refresh'); } }, label);
  const sb = s.sb;
  el.append(h('div', { class: 'dHead' }, h('b', {}, 'Testgelände'), h('small', {}, 'F9 schließt · nichts hier zählt für die Geschichte'), h('button', { class: 'btn ghost small', onclick: () => toggleDebug(false) }, '✕')));
  // Zeit
  const hr = hourOf(s.time.minutes);
  el.append(sec('Zeit',
    h('label', { class: 'sl' }, h('span', {}, `Uhrzeit ${String(Math.floor(hr)).padStart(2, '0')}:${String(Math.floor((hr % 1) * 60)).padStart(2, '0')}`), h('input', { type: 'range', min: 0, max: 23.75, step: 0.25, value: hr, oninput: (e) => { const day = Math.floor(s.time.minutes / 1440); s.time.minutes = day * 1440 + Number(e.target.value) * 60; e.target.previousSibling.textContent = 'Uhrzeit ' + e.target.value + ' h'; } })),
    h('div', { class: 'row wrap' }, ...[[0, 'Pause'], [1, '1×'], [10, '10×'], [60, '60×']].map(([v, l]) => act(l, () => { s.time.speed = v; }, 'btn small' + (s.time.speed === v ? ' on' : ''))), act('+1 Tag', () => { s.time.minutes += 1440; })),
  ));
  // Wetter
  el.append(sec('Wetter',
    h('div', { class: 'row wrap' }, act('Automatisch', () => { s.weather.forced = null; }, 'btn small' + (!s.weather.forced ? ' on' : '')), ...Object.entries(WEATHER).map(([k, W]) => act(W.sym + ' ' + W.name, () => { s.weather.forced = k; }, 'btn small' + (s.weather.forced === k ? ' on' : '')))),
    ...['mild', 'alpin'].map((cl) => h('label', { class: 'sl' }, h('span', {}, `Schneedecke ${cl === 'mild' ? 'Wiese' : 'Gipfel'}: ${Math.round(s.weather.snow[cl] * 100)} %`), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.weather.snow[cl], onchange: (e) => { s.weather.snow[cl] = Number(e.target.value); renderDebug(); } }))),
    h('label', { class: 'sl' }, h('span', {}, `Nässe Wiese: ${Math.round(s.weather.wet.mild * 100)} %`), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.weather.wet.mild, onchange: (e) => { s.weather.wet.mild = Number(e.target.value); renderDebug(); } })),
    h('p', { class: 'small mute' }, 'Drinnen gibt es keinen Wind, in der Höhle keinen Regen, egal was hier eingestellt ist.'),
  ));
  // Licht
  el.append(sec('Licht',
    h('div', { class: 'row wrap' },
      act('Laterne ausrüsten', () => { tx('Debug Laterne', (d) => { if (!Inv.count(d, 'laterne')) Inv.add(d, 'laterne', 1); Inv.equipFromBag(d, d.inv.slots.findIndex((x) => x && x.id === 'laterne')); }); }),
      act('Fackel ausrüsten', () => { tx('Debug Fackel', (d) => { if (!Inv.count(d, 'fackel')) Inv.add(d, 'fackel', 1); Inv.equipFromBag(d, d.inv.slots.findIndex((x) => x && x.id === 'fackel')); }); }),
      act(s.char.lightOn ? 'Licht aus (L)' : 'Licht an (L)', () => { s.char.lightOn = !s.char.lightOn; }),
      act('Licht ablegen', () => { if (s.char.equip.licht) tx('Debug Licht ab', (d) => Inv.unequip(d, 'licht')); })),
    h('label', { class: 'tg' }, h('input', { type: 'checkbox', checked: settings.noLight, onchange: (e) => { settings.noLight = e.target.checked; saveSettings(); } }), 'Lichtberechnung abschalten (nur zum Vergleichen)'),
  ));
  // Werte
  const d = sheet(s);
  const over = sb.over;
  el.append(sec('Werte',
    h('label', { class: 'tg' }, h('input', { type: 'checkbox', checked: sb.useReal, onchange: (e) => { sb.useReal = e.target.checked; renderDebug(); emit('hud:refresh'); } }), 'Echte Werte aus dem Lifeboard verwenden'),
    !sb.useReal ? h('div', { class: 'grid2' }, ...[['level', 'Level', 1, 30], ['kra', 'Kraft', 1, 30], ['aus', 'Ausdauer', 1, 30], ['gei', 'Geist', 1, 30], ['vit', 'Vitalität', 1, 30]].map(([k, l, a, b]) => h('label', { class: 'num' }, l, h('input', { type: 'number', min: a, max: b, value: over[k], onchange: (e) => { over[k] = Math.max(a, Math.min(b, Number(e.target.value) || a)); renderDebug(); emit('hud:refresh'); } })))) : null,
    h('p', { class: 'small' }, `Level ${d.level} · Leben ${d.maxHp} · Ausdauer ${d.maxSta} · Mana ${d.maxMana} · Angriff ${d.atk} · Vert. ${d.def} · Tempo ${d.spd}`),
    h('div', { class: 'row wrap' },
      act('Voll heilen', () => { s.char.hp = d.maxHp; s.char.sta = d.maxSta; s.char.mana = d.maxMana; }),
      act('Leben auf 1', () => { s.char.hp = 1; }), act('Ausdauer auf 0', () => { s.char.sta = 0; }),
      act('+100 Gold', () => { s.char.gold += 100; })),
    h('div', { class: 'row wrap' }, h('span', { class: 'small' }, `MP: ${sb.infiniteMP ? '∞' : sb.mp}`), act('+5 MP', () => { sb.mp += 5; }), act('MP auf 0', () => { sb.mp = 0; }), act(sb.infiniteMP ? 'MP begrenzt' : 'MP unbegrenzt', () => { sb.infiniteMP = !sb.infiniteMP; }),
      act('Besuchte Kacheln vergessen', () => { s.world.visited = { [s.world.place]: true }; toast('Nur die aktuelle Kachel gilt jetzt als besucht.'); })),
  ));
  // Items
  const selItem = h('select', {}, Items.all().map((it) => h('option', { value: it.id }, it.name)));
  const n = h('input', { type: 'number', min: 1, max: 50, value: 1, class: 'num' });
  el.append(sec('Items',
    h('div', { class: 'row wrap' }, selItem, n, act('Geben', () => { const r = tx('Debug geben', (dd) => Inv.add(dd, selItem.value, Math.min(Number(n.value) || 1, 50))); toast(r.ok ? 'Gegeben.' : r.error); })),
    h('div', { class: 'row wrap' }, act('Starter-Paket', () => { const r = tx('Debug Paket', (dd) => { for (const [id, k] of [['heiltrank', 3], ['manatrank', 3], ['ausdauertrank', 2], ['mutwasser', 2], ['eintopf', 2], ['schwert_eisen', 1], ['wams_leder', 1], ['amulett_kraehe', 1]]) Inv.add(dd, id, k); }); toast(r.ok ? 'Paket im Rucksack.' : r.error); }),
      act('Rucksack leeren', () => { tx('Debug leeren', (dd) => { dd.inv.slots = dd.inv.slots.map(() => null); }); })),
    h('div', { class: 'iconStrip' }, Items.all().map((it) => h('img', { src: itemUrl(it.id), class: 'ico', title: it.name }))),
  ));
  // Kämpfe
  el.append(sec('Kämpfe',
    h('div', { class: 'row wrap' }, Encounters.all().map((e) => act(e.name, () => { toggleDebug(false); emit('debug:fight', e.id); }))),
    h('p', { class: 'small mute' }, 'Auf der Prüfwiese startet auch der Kampfpfahl Testkämpfe, und Raufbold Brack lässt ein Gespräch eskalieren.'),
  ));
  // Lifeboard-Simulator
  const simOut = () => { const lb = G.lb; const xp = xpOfDay(sim, lb), mp = mpOfDay(sim), p = attrPtsOfDay(sim, lb); return `→ ${mp} MP, ${xp.total} XP (${xp.parts.map((x) => x[0] + ' ' + x[1]).join(', ') || 'nichts'}), Grundwert-Punkte: Kraft ${p.kra}, Ausdauer ${p.aus}, Geist ${p.gei}, Vitalität ${p.vit}`; };
  const out = h('p', { class: 'small' }, simOut());
  const upd = () => { out.textContent = simOut(); };
  el.append(sec('Lifeboard-Simulator (speichert nichts)',
    h('div', { class: 'grid2' },
      h('label', { class: 'num' }, 'Schritte', h('input', { type: 'number', min: 0, max: 40000, step: 500, value: sim.steps, oninput: (e) => { sim.steps = Number(e.target.value) || 0; upd(); } })),
      h('label', { class: 'num' }, 'Wasser ml', h('input', { type: 'number', min: 0, max: 6000, step: 250, value: sim.water, oninput: (e) => { sim.water = Number(e.target.value) || 0; upd(); } })),
      h('label', { class: 'num' }, 'Trainings', h('input', { type: 'number', min: 0, max: 3, value: sim.workouts.length, oninput: (e) => { sim.workouts = Array.from({ length: Number(e.target.value) || 0 }, () => ({ type: 'x' })); upd(); } })),
      h('label', { class: 'num' }, 'Haushalt', h('input', { type: 'number', min: 0, max: 7, value: sim.house.length, oninput: (e) => { sim.house = Array.from({ length: Number(e.target.value) || 0 }, (_, i) => 'h' + i); upd(); } })),
    ),
    h('div', { class: 'row wrap' }, ...[['mobility', 'Rücken'], ['side', 'Nebenquest'], ['cook', 'Gekocht']].map(([k, l]) => h('label', { class: 'tg' }, h('input', { type: 'checkbox', checked: sim[k], onchange: (e) => { sim[k] = e.target.checked; upd(); } }), l))),
    out,
  ));
  // Orte
  el.append(sec('Orte',
    h('div', { class: 'row wrap' }, Places.all().filter((p) => p.sandbox).map((p) => act(p.name, () => { toggleDebug(false); emit('debug:teleport', p.id); }))),
    h('div', { class: 'row wrap' }, act('Testgelände zurücksetzen', () => emit('debug:reset'), 'btn small ghost'), act('Testgelände verlassen', () => { toggleDebug(false); emit('game:toTitle'); }, 'btn small')),
  ));
  el.scrollTop = scroll;
}
