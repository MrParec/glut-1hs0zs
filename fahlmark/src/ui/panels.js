// Fenster: Rucksack (inkl. Truhe), Weltkarte, Aufträge, Kodex, Tagebuch, Charakter/Lifeboard, Menü.
import { h, $, icon } from './dom.js';
import { G, tx, BAG_SIZE, TxError } from '../state/store.js';
import * as Inv from '../state/inventory.js';
import { Items, Places, Statuses } from '../data/registry.js';
import { EQUIP_SLOTS, CAT_LABEL } from '../data/items.js';
import { itemUrl, goldUrl } from '../render/icons.js';
import { sheet, normalizeVitals, setWorldStatus } from '../state/character.js';
import { sfx, setVolumes } from '../audio/audio.js';
import { renderLifeboard } from './lifeboard-ui.js';
import { D, sideQuestOf } from '../state/lifeboard.js';
import { dayKey, fmtDay, esc } from '../core/util.js';
import { toast } from './hud.js';
import { settings, saveSettings } from './settings.js';
import { KEY_LABELS, getKeymap, keyConflicts, DEFAULT_KEYS, setInputBlocked } from '../core/input.js';
import { exportSave, validateImport, applyImport, saveStatus } from '../state/save.js';
import { emit } from '../core/events.js';
import { clockText, dayOf } from '../world/time.js';
import { LB_RULES } from '../data/lifeboard.js';

let current = null, chestRef = null, sel = null;
export const panelOpen = () => current;
const TITLES = { bag: 'Rucksack', map: 'Weltkarte', quest: 'Aufträge', codex: 'Rezept- & Kodexbuch', journal: 'Tagebuch', sheet: 'Charakter & Lifeboard', menu: 'Menü', chest: 'Truhe' };

export function openPanel(id, opts = {}) {
  if (current === id && !opts.force) return closePanel();
  current = id; chestRef = opts.chest || (id === 'chest' ? chestRef : null); sel = null;
  if (id === 'codex' && G.state) G.state.flags.codexNew = false;
  sfx('open');
  $('#panel').hidden = false;
  render();
}
export function closePanel() {
  if (!current) return;
  current = null; chestRef = null; sel = null;
  $('#panel').hidden = true;
  sfx('close');
  emit('panel:closed');
}
export function refreshPanel() { if (current) render(); }

function render() {
  const p = $('#panel');
  const scroll = p.querySelector('.pBody')?.scrollTop || 0;
  p.innerHTML = '';
  const body = h('div', { class: 'pBody' });
  p.append(h('div', { class: 'pWin ' + current },
    h('div', { class: 'pHead' }, h('h2', {}, TITLES[current] || ''), h('button', { class: 'btn ghost close', 'aria-label': 'Schließen', onclick: closePanel }, '✕')), body));
  ({ bag, chest: bag, map, quest, codex, journal, sheet: sheetP, menu })[current](body);
  body.scrollTop = scroll;
}

// ---------- Rucksack / Truhe ----------
function bag(el) {
  const s = G.state;
  const wrap = h('div', { class: 'invWrap' });
  const left = h('div', { class: 'invLeft' });
  left.append(h('div', { class: 'invTop' }, h('span', { class: 'gold' }, icon(goldUrl()), s.char.gold + ' Gold'), h('button', { class: 'btn ghost small', onclick: () => doTx('Sortieren', (d) => Inv.sort(d, 'inv')) }, 'Sortieren')));
  left.append(grid('inv', s.inv.slots, 6));
  if (chestRef) { left.append(h('h4', {}, 'Truhe'), grid(chestRef, s.storage[chestRef].slots, 6)); }
  const right = h('div', { class: 'invRight' });
  right.append(h('h4', {}, 'Ausrüstung'), h('div', { class: 'equip' }, EQUIP_SLOTS.map(([slot, label]) => {
    const e = s.char.equip[slot];
    const cell = h('div', { class: 'slot eq' + (sel?.equip === slot ? ' sel' : ''), 'data-equip': slot, title: label, onclick: () => { sel = e ? { equip: slot } : null; render(); } },
      e ? icon(itemUrl(e.id)) : h('span', { class: 'eqL' }, label));
    if (e && e.dur != null && Items.get(e.id).durability) cell.append(h('i', { class: 'dur', style: { width: Math.round(e.dur / Items.get(e.id).durability * 100) + '%' } }));
    return cell;
  })));
  right.append(detail());
  const d = sheet(s);
  right.append(h('div', { class: 'miniStats' }, `Angriff ${d.atk} · Magie ${d.mag} · Verteidigung ${d.def} · Tempo ${d.spd}`));
  wrap.append(left, right);
  el.append(wrap, h('p', { class: 'mute small' }, 'Ziehen zum Verschieben, Stapeln oder Tauschen. Klicken für Details.' + (chestRef ? ' Zwischen Rucksack und Truhe ziehen zum Einlagern.' : '')));
}

function grid(ref, slots, cols, realSlots) {
  const g = h('div', { class: 'grid', style: { gridTemplateColumns: `repeat(${cols}, var(--slot))` } });
  const arr = realSlots || slots;
  for (let i = 0; i < arr.length; i++) {
    const st = arr[i];
    const cell = h('div', { class: 'slot' + (sel && sel.bag === ref && sel.i === i ? ' sel' : ''), 'data-bag': ref, 'data-i': i });
    if (st) {
      const it = Items.get(st.id);
      cell.append(icon(itemUrl(st.id)));
      if (st.n > 1) cell.append(h('span', { class: 'n' }, st.n));
      if (st.dur != null && it.durability) cell.append(h('i', { class: 'dur', style: { width: Math.round(st.dur / it.durability * 100) + '%' } }));
      cell.title = it.name;
    }
    cell.addEventListener('pointerdown', (e) => startDrag(e, ref, i));
    g.append(cell);
  }
  return g;
}

// Ziehen mit Maus und Finger
let drag = null;
function startDrag(e, ref, i) {
  const s = G.state;
  const st = Inv.bagOf(s, ref)[i];
  e.preventDefault();
  drag = { ref, i, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, st };
  const move = (ev) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) > 5 && drag.st) {
      drag.moved = true;
      drag.ghost = h('div', { class: 'dragGhost' }, icon(itemUrl(drag.st.id)), drag.st.n > 1 ? h('span', { class: 'n' }, drag.st.n) : null);
      document.body.append(drag.ghost);
    }
    if (drag.ghost) { drag.ghost.style.left = ev.clientX - 20 + 'px'; drag.ghost.style.top = ev.clientY - 20 + 'px'; }
  };
  const up = (ev) => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    const dd = drag; drag = null;
    if (dd.ghost) dd.ghost.remove();
    if (!dd.moved) { sel = dd.st ? { bag: dd.ref, i: dd.i } : null; sfx('click'); render(); return; }
    const tgt = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.slot');
    if (!tgt) return;
    if (tgt.dataset.equip) {
      if (dd.ref !== 'inv') { toast('Erst in den Rucksack legen, dann ausrüsten.'); return; }
      doTx('Ausrüsten', (d) => Inv.equipFromBag(d, dd.i));
      return;
    }
    const to = { bag: tgt.dataset.bag, i: Number(tgt.dataset.i) };
    if (to.bag === dd.ref && to.i === dd.i) return;
    doTx('Verschieben', (d) => Inv.move(d, { bag: dd.ref, i: dd.i }, to));
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}

function doTx(label, fn) {
  const r = tx(label, fn);
  if (!r.ok) { sfx('error'); toast(r.error, 'bad'); } else sfx('click');
  render();
  emit('hud:refresh');
  return r;
}

function detail() {
  const s = G.state;
  const box = h('div', { class: 'detail' });
  if (!sel) { box.append(h('p', { class: 'mute' }, 'Wähle einen Gegenstand.')); return box; }
  let st, it;
  if (sel.equip) { st = s.char.equip[sel.equip]; if (!st) return box; it = Items.get(st.id); }
  else { st = Inv.bagOf(s, sel.bag)[sel.i]; if (!st) { sel = null; return box; } it = Items.get(st.id); }
  box.append(h('div', { class: 'dHead' }, icon(itemUrl(it.id), 'ico big'), h('div', {}, h('b', {}, it.name), h('small', {}, CAT_LABEL[it.cat] || it.cat))), h('p', {}, it.desc));
  const facts = [];
  if (it.equip?.atk) facts.push('Angriff +' + it.equip.atk);
  if (it.equip?.def) facts.push('Verteidigung +' + it.equip.def);
  if (it.equip?.spd) facts.push('Tempo +' + it.equip.spd);
  if (it.equip?.light) facts.push('Licht, Reichweite ' + it.equip.light.r + (it.equip.light.burnMinutes ? ', brennt ' + Math.round(it.equip.light.burnMinutes / 60) + ' Std.' : ''));
  if (it.use?.hp) facts.push('+' + it.use.hp + ' Leben');
  if (it.use?.mana) facts.push('+' + it.use.mana + ' Mana');
  if (it.use?.stamina) facts.push('+' + it.use.stamina + ' Ausdauer');
  if (it.tool) facts.push('Werkzeug Stufe ' + it.tool.tier + ' (Abbau ab Phase 3)');
  if (st.dur != null && it.durability) facts.push('Haltbarkeit ' + st.dur + '/' + it.durability);
  facts.push('Wert ' + it.value + ' Gold');
  box.append(h('ul', { class: 'facts' }, facts.map((f) => h('li', {}, f))));
  const acts = h('div', { class: 'row wrap' });
  if (sel.equip) acts.append(h('button', { class: 'btn', onclick: () => { doTx('Ablegen', (d) => Inv.unequip(d, sel.equip)); sel = null; render(); } }, 'Ablegen'));
  else {
    if (sel.bag === 'inv' && it.use && !it.combatOnly) acts.append(h('button', { class: 'btn primary', onclick: () => useItem(sel.i) }, 'Benutzen'));
    if (sel.bag === 'inv' && it.combatOnly) acts.append(h('span', { class: 'mute small' }, 'Nur im Kampf nutzbar.'));
    if (sel.bag === 'inv' && it.equip) acts.append(h('button', { class: 'btn', onclick: () => { doTx('Ausrüsten', (d) => Inv.equipFromBag(d, sel.i)); sel = null; render(); } }, 'Ausrüsten'));
    if (st.n > 1) acts.append(h('button', { class: 'btn ghost', onclick: () => doTx('Teilen', (d) => Inv.split(d, sel.bag, sel.i)) }, 'Teilen'));
    const dropBtn = h('button', { class: 'btn ghost', onclick: () => { if (dropBtn.dataset.sure) { doTx('Wegwerfen', (d) => Inv.drop(d, sel.bag, sel.i)); sel = null; render(); } else { dropBtn.dataset.sure = 1; dropBtn.textContent = 'Wirklich wegwerfen?'; } } }, 'Wegwerfen');
    acts.append(dropBtn);
  }
  box.append(acts);
  return box;
}

export function useItem(i) {
  const st = G.state.inv.slots[i]; if (!st) return;
  const it = Items.get(st.id);
  const r = tx('Benutzen ' + it.id, (d) => {
    const sh = normalizeVitals(d);
    const u = it.use;
    if (u.hp && d.char.hp >= sh.maxHp && !u.stamina && !u.mana) throw new TxError('Du bist schon voll bei Kräften.');
    Inv.remove(d, it.id, 1);
    if (u.hp) d.char.hp = Math.min(sh.maxHp, d.char.hp + u.hp);
    if (u.mana) d.char.mana = Math.min(sh.maxMana, d.char.mana + u.mana);
    if (u.stamina) d.char.sta = Math.min(sh.maxSta, d.char.sta + u.stamina);
    if (u.gold) d.char.gold += u.gold;
    if (u.buff?.minutes) { setWorldStatus(d, u.buff.id, false); setWorldStatus(d, u.buff.id, true, u.buff.minutes); }
  });
  if (!r.ok) { sfx('error'); toast(r.error); }
  else { sfx(it.use.gold ? 'coin' : 'potion'); toast(it.name + ' benutzt.'); }
  render(); emit('hud:refresh');
}

// ---------- Weltkarte ----------
function map(el) {
  const s = G.state;
  const places = Places.all().filter((p) => !!p.sandbox === !!s.sb && p.grid);
  const cur = Places.get(s.world.place);
  const curGridPlace = cur.grid ? cur : Places.get(cur.parent);
  const xs = places.map((p) => p.grid[0]), ys = places.map((p) => p.grid[1]);
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
  const g = h('div', { class: 'wmap', style: { gridTemplateColumns: `repeat(${x1 - x0 + 1}, 1fr)` } });
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const p = places.find((q) => q.grid[0] === x && q.grid[1] === y);
    const known = p && s.world.visited[p.id];
    const here = p && p.id === curGridPlace.id;
    const cell = h('div', { class: 'wc' + (known ? ' known' : ' fog') + (here ? ' here' : '') });
    if (known) {
      cell.append(h('b', {}, p.name), h('small', {}, p.sub));
      if (here) {
        const m = s.world;
        const W = p.layout[0].length * 32, H = p.layout.length * 32;
        const inside = cur.id === p.id;
        cell.append(h('span', { class: 'marker', title: 'Du bist hier', style: inside ? { left: (m.x / W * 100) + '%', top: (m.y / H * 100) + '%' } : { left: '50%', top: '30%' } }, '◆'));
      }
    } else cell.append(h('span', { class: 'q' }, p ? '?' : ''));
    g.append(cell);
  }
  el.append(g, h('p', { class: 'mute small' }, s.sb ? 'Karte des Testgeländes. Sie gehört nicht zur echten Welt.' : 'Unbekannte Gebiete bleiben im Nebel, bis du sie betrittst.'),
    h('p', { class: 'small' }, `Bekannte Kacheln erreichst du kostenlos über die Rand-Pfeile. Neue Kacheln kosten Bewegungspunkte (meist ${LB_RULES.newTileCost} MP).`));
}

// ---------- Aufträge ----------
function quest(el) {
  const lb = G.lb, d = D(lb, dayKey());
  const q = [
    [d.steps >= lb.settings.stepGoal, `Schritte: ${d.steps.toLocaleString('de-DE')} / ${lb.settings.stepGoal.toLocaleString('de-DE')}`],
    [d.water >= lb.settings.waterGoal, `Wasser: ${(d.water / 1000).toFixed(1).replace('.', ',')} / ${(lb.settings.waterGoal / 1000).toFixed(1).replace('.', ',')} l`],
    [d.mobility, 'Rücken-Routine'],
    [d.side, 'Nebenquest: ' + sideQuestOf(lb, dayKey()).text],
    [d.meals > 0, 'Essen eintragen'],
  ];
  el.append(h('h4', {}, 'Tagesquests (Lifeboard)'), h('ul', { class: 'qlist' }, q.map(([ok, t]) => h('li', { class: ok ? 'done' : '' }, h('span', { class: 'qbox' }, ok ? '✓' : ''), t))),
    h('button', { class: 'btn', onclick: () => openPanel('sheet', { force: true }) }, 'Im Lifeboard eintragen'));
  const qs = Object.values(G.state.quests || {});
  el.append(h('h4', {}, 'Abenteuer-Aufträge'), qs.length ? h('ul', { class: 'qlist' }, qs.map((x) => h('li', {}, x.title))) : h('p', { class: 'mute' }, 'Noch keine Aufträge angenommen.'));
}

// ---------- Kodex ----------
function codex(el) {
  const s = G.state;
  const known = Object.keys(s.codex.items).filter((id) => Items.has(id));
  el.append(h('h4', {}, `Gegenstände (${known.length} entdeckt)`));
  if (!known.length) el.append(h('p', { class: 'mute' }, 'Noch nichts entdeckt.'));
  el.append(h('div', { class: 'codex' }, known.map((id) => { const it = Items.get(id); return h('div', { class: 'cx' }, icon(itemUrl(id)), h('div', {}, h('b', {}, it.name), h('small', {}, (CAT_LABEL[it.cat] || '') + ' · ' + it.desc))); })));
  el.append(h('h4', {}, 'Rezepte'), h('p', { class: 'mute' }, 'Noch keine Rezepte bekannt. Kochen und Handwerk folgen mit Phase 3.'));
  el.append(h('h4', {}, 'Zustände'), h('div', { class: 'codex' }, Statuses.all().map((S) => h('div', { class: 'cx' }, h('b', { class: 'sym' }, S.sym), h('div', {}, h('b', {}, S.name), h('small', {}, S.desc))))));
}

// ---------- Tagebuch ----------
function journal(el) {
  const j = [...G.state.journal].reverse();
  if (!j.length) { el.append(h('p', { class: 'mute' }, 'Das Tagebuch ist noch leer.')); return; }
  el.append(h('ul', { class: 'journal' }, j.map((e) => h('li', {}, h('small', {}, `${fmtDay(e.day)} · Spieltag ${dayOf(e.gm)}, ${clockText(e.gm)}`), h('span', {}, e.text)))));
}

// ---------- Charakter & Lifeboard ----------
function sheetP(el) { renderLifeboard(el, render); }

// ---------- Menü ----------
function menu(el) {
  const v = settings.vol;
  const slider = (k, label) => h('label', { class: 'sl' }, h('span', {}, label), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: v[k], oninput: (e) => { v[k] = Number(e.target.value); setVolumes(v); }, onchange: () => saveSettings() }));
  el.append(h('section', { class: 'card' }, h('h4', {}, 'Ton'), slider('master', 'Gesamt'), slider('music', 'Musik'), slider('sfx', 'Effekte'), slider('amb', 'Umgebung (Wind, Regen …)')));
  const tog = (k, label) => h('label', { class: 'tg' }, h('input', { type: 'checkbox', checked: !!settings[k], onchange: (e) => { settings[k] = e.target.checked; saveSettings(); emit('settings:changed'); } }), label);
  el.append(h('section', { class: 'card' }, h('h4', {}, 'Anzeige & Zugänglichkeit'),
    h('label', { class: 'sl' }, h('span', {}, 'Oberflächen-Größe'), h('input', { type: 'range', min: 0.8, max: 1.6, step: 0.1, value: settings.uiScale, onchange: (e) => { settings.uiScale = Number(e.target.value); saveSettings(); emit('settings:changed'); } })),
    tog('bigText', 'Größere Texte'), tog('reduceMotion', 'Weniger Bewegung (kein Wackeln, ruhigere Übergänge)'), tog('noFlash', 'Keine Blitze/Lichtblitze'), tog('showFps', 'Leistungsanzeige (ms pro Bild)'),
    h('p', { class: 'mute small' }, 'Zustände werden immer mit Symbol und Text angezeigt, nie nur mit Farbe. Sprache: Deutsch (englische Texte folgen in einer späteren Phase).')));
  // Tasten
  const km = getKeymap(), conf = keyConflicts(km);
  const keys = h('div', { class: 'keys' });
  for (const a of Object.keys(DEFAULT_KEYS)) {
    const c = conf.find((x) => x.a === a || x.b === a);
    const btn = h('button', { class: 'btn ghost small key' + (c ? ' conflict' : ''), onclick: () => rebind(a, btn) }, km[a][0].replace('Key', '').replace('Arrow', '↑↓←→ '));
    keys.append(h('div', { class: 'krow' }, h('span', {}, KEY_LABELS[a]), btn, c ? h('small', { class: 'warn' }, '⚠ doppelt belegt') : null));
  }
  el.append(h('section', { class: 'card' }, h('h4', {}, 'Steuerung'), h('p', { class: 'small mute' }, 'Klicken/Tippen auf den Boden: hinlaufen. WASD/Pfeile: laufen. E: benutzen. Klick auf eine Taste, dann neue Taste drücken.'), keys,
    h('button', { class: 'btn ghost small', onclick: () => { settings.keys = {}; saveSettings(); render(); } }, 'Standard-Tasten')));
  // Speicherstand
  const st = saveStatus;
  el.append(h('section', { class: 'card' }, h('h4', {}, 'Speicherstand'),
    h('p', { class: 'small' }, 'Das Spiel speichert immer automatisch: bei jeder Änderung, alle 15 Sekunden und beim Schließen. ' + (st.last ? 'Zuletzt gespeichert: ' + new Date(st.last).toLocaleTimeString('de-DE') + '.' : '') + (st.error ? ' ⚠ Fehler: ' + st.error : '')),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn', onclick: () => downloadSave() }, 'Sicherung herunterladen'),
      h('label', { class: 'btn ghost file' }, 'Sicherung laden …', h('input', { type: 'file', accept: '.json,application/json', onchange: (e) => importFile(e.target.files[0]) }))),
    h('p', { class: 'mute small' }, 'Die Sicherung enthält Spielstand und Lifeboard. Das Testgelände wird nicht mitgesichert.')));
  el.append(h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: () => { closePanel(); emit('game:toTitle'); } }, 'Zum Titelbildschirm')));
}
function rebind(action, btn) {
  btn.textContent = '… Taste drücken';
  setInputBlocked(true);
  const fn = (e) => { e.preventDefault(); window.removeEventListener('keydown', fn, true); setInputBlocked(false); if (e.code !== 'Escape') { settings.keys = { ...(settings.keys || {}), [action]: [e.code] }; saveSettings(); } render(); };
  window.addEventListener('keydown', fn, true);
}
function downloadSave() {
  const blob = new Blob([exportSave()], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'fahlmark-sicherung-' + dayKey() + '.json' });
  document.body.append(a); a.click(); a.remove();
  toast('Sicherung heruntergeladen.');
}
async function importFile(f) {
  if (!f) return;
  const text = await f.text();
  const v = validateImport(text);
  if (!v.ok) { toast('Laden abgelehnt: ' + v.error, 'bad'); sfx('error'); return; }
  await applyImport(v.data);
  toast('Sicherung geladen.');
  emit('game:reloaded');
  render();
}
export { esc, BAG_SIZE };
