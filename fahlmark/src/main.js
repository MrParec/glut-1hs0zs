// Fahlmark – Einstieg und Spielsteuerung (Welt, Bewegung, Reisen, Interaktion, Modi).
import './data/items.js';
import './data/combat.js';
import './data/world.js';
import './data/lifeboard.js';
import { validateRegistries } from './data/validate.js';
import { Places, Items, Props } from './data/registry.js';
import { on, emit } from './core/events.js';
import { startLoop, STEP } from './core/loop.js';
import { initInput, held, releaseAll } from './core/input.js';
import { clamp } from './core/util.js';
import { rnd } from './core/rng.js';
import { G, tx, touch, addJournal, TxError } from './state/store.js';
import { initSave, startAutosave, flush, resetSlot, markDirty } from './state/save.js';
import * as Inv from './state/inventory.js';
import { sheet, mpInfo, normalizeVitals, setWorldStatus, hasStatus } from './state/character.js';
import { getMap, TS, terAt, blockedAt, findPath, exitAt, exitAnchor } from './world/map.js';
import { sunAt, MIN_PER_SEC, hourOf } from './world/time.js';
import { stepWeather, easeLive, snapLive, live } from './world/weather.js';
import { renderWorld, cameraFor, lastFrame } from './render/world-render.js';
import { stepParticles, clearParticles, addPrint, P as PART } from './render/particles.js';
import { hasPainter } from './render/icons.js';
import { wordmark } from './render/font.js';
import { unlockAudio, sfx, playMusic, updateAmbience } from './audio/audio.js';
import { startBattle, updateBattle, renderBattle, inBattle, battleClick, battleKey } from './combat/battle-scene.js';
import { h, $ } from './ui/dom.js';
import { buildHud, updateHud, showBanner, toast, showTip } from './ui/hud.js';
import { openPanel, closePanel, panelOpen, refreshPanel } from './ui/panels.js';
import { toggleDebug, debugOpen, renderDebug } from './ui/debug.js';
import { startDialog, dialogOpen, dialogKey, close as closeDialog } from './ui/dialog.js';
import { loadSettings, settings } from './ui/settings.js';
import { LB_RULES } from './data/lifeboard.js';
import * as LBS from './state/lifeboard.js';
import { exportSave, validateImport } from './state/save.js';
import { windAt } from './world/weather.js';
import { battleState } from './combat/battle-scene.js';

export const VERSION = 'v0.1.0 · Phase 1';
const VW = 480, VH = 270;
const hero = { x: 0, y: 0, dir: 'down', frame: 0, moving: false, animT: 0, path: null, stepT: 0, pending: null };
let m = null, cam = { x: 0, y: 0 }, T = 0, trans = null, prompt = null, hoverExit = null, target = null, darkWarned = {};
let mainCtx, scale = 1, loop;
window.__fm = { G, hero, get map() { return m; }, lastFrame, live, PART, emit, Places }; // für Tests

// ---------- Start ----------
async function boot() {
  loadSettings();
  initInput();
  const errs = validateRegistries({ hasPainter });
  if (errs.length) { fatal('Datenfehler beim Start:\n' + errs.join('\n')); return; }
  for (const p of Places.all()) getMap(p.id); // Karten bauen + Props prüfen
  try { await initSave(); } catch (e) { fatal('Speicher (IndexedDB) nicht verfügbar: ' + e.message + '\nIm privaten Fenster oder bei blockiertem Speicher kann nicht gespeichert werden.'); return; }
  startAutosave();
  normalizeVitals(G.story); normalizeVitals(G.sandbox);
  G.state = G.story;
  const c = $('#view'); mainCtx = c.getContext('2d', { willReadFrequently: true }); mainCtx.imageSmoothingEnabled = false;
  fit(); window.addEventListener('resize', fit);
  buildHud(onIcon);
  bindPointer();
  bindEvents();
  showTitle();
  loop = startLoop({ update, render, isPaused: () => G.paused });
  window.__fm.loop = loop;
  // Prüf-Schnittstelle für automatische Tests (keine Spielfunktion)
  window.__fm.api = { tx, TxError, Inv, LBS, mpInfo, flush, exportSave, validateImport, windAt, battleState, battleKey, exitInfo, doTravel, enterPlace, getMap, Items, sheet, fight, showTitle, enterSandbox };
  document.body.classList.add('ready');
}
function fatal(msg) { const el = $('#fatal'); el.hidden = false; el.textContent = msg; console.error(msg); }

function fit() {
  const W = window.innerWidth, H = window.innerHeight;
  let s = Math.min(W / VW, H / VH);
  s = s >= 1 ? Math.floor(s) || 1 : s;
  scale = s;
  const st = $('#stage');
  st.style.width = VW * s + 'px'; st.style.height = VH * s + 'px';
  document.documentElement.style.setProperty('--px', String(s));
}

// ---------- Titel ----------
function showTitle() {
  G.mode = 'title';
  G.state = G.story;
  closePanel(); toggleDebug(false); closeDialog();
  $('#hudWrap').hidden = true;
  const t = $('#title'); t.hidden = false; t.innerHTML = '';
  const wm = wordmark('FAHLMARK', Math.max(3, Math.round(scale * 2)));
  wm.className = 'wordmark';
  let taps = 0, tapT = 0;
  wm.addEventListener('click', () => { const now = performance.now(); taps = now - tapT < 900 ? taps + 1 : 1; tapT = now; if (taps >= 5) { taps = 0; enterSandbox(); } });
  t.append(h('div', { class: 'tInner' }, wm, h('div', { class: 'tSub' }, 'Ein Dark-Fantasy-Abenteuer am Rand des Bleichen Tals'),
    h('div', { class: 'tMenu' },
      h('button', { class: 'btn primary', onclick: () => { unlockAudio(); openPanel('sheet', { force: true }); } }, 'Lifeboard & Charakter'),
      h('button', { class: 'btn', onclick: () => { unlockAudio(); openPanel('menu', { force: true }); } }, 'Einstellungen & Speicherstand')),
    h('p', { class: 'tNote' }, 'Die Reise nach Ascheried beginnt mit dem nächsten Bauabschnitt. Bis dahin sammelt dein Lifeboard schon Erfahrung und Bewegungspunkte.'),
    h('div', { class: 'tVer' }, 'Fahlmark ' + VERSION)));
  playMusic('none');
}

async function enterSandbox() {
  unlockAudio();
  closePanel();
  $('#title').hidden = true;
  $('#hudWrap').hidden = false;
  G.state = G.sandbox;
  const s = G.state;
  normalizeVitals(s);
  G.mode = 'world';
  const pl = s.world.place && Places.has(s.world.place) ? s.world.place : 'test_wiese';
  const P = Places.get(pl);
  enterPlace(pl, s.world.x ?? (P.spawn[0] * TS), s.world.y ?? (P.spawn[1] * TS), { first: true });
  toast('Testgelände: F9 öffnet die Werkzeuge. Nichts hier zählt für deine Geschichte.');
}

// ---------- Ortswechsel ----------
function enterPlace(placeId, x, y, { first = false, dir } = {}) {
  const s = G.state;
  const P = Places.get(placeId);
  const prev = s.world.place;
  const wasKnown = !!s.world.visited[placeId];
  s.world.place = placeId; s.world.x = x; s.world.y = y;
  s.world.visited[placeId] = true;
  if (P.env !== 'cave' && !P.sandbox) s.world.lastSafe = { place: placeId, x, y };
  m = getMap(placeId);
  hero.x = x; hero.y = y; hero.path = null; hero.moving = false; hero.pending = null; target = null;
  if (dir) hero.dir = dir;
  clearParticles();
  snapLive(s.weather, P.climate, P.env);
  cam = cameraFor(m, hero, VW, VH);
  playMusic(P.music || 'welt');
  if (prev !== placeId || first) showBanner(P.name, wasKnown ? P.sub : P.sub + ' · neu entdeckt');
  if (!wasKnown && !first) addJournal(s, 'Neu entdeckt: ' + P.name + '.');
  darkWarned[placeId] = false;
  touch('place');
  emit('save:now', 'place');
  updateHud();
}

function exitInfo(ex) {
  const s = G.state;
  const known = !!s.world.visited[ex.to];
  const P = Places.get(ex.to);
  const cost = known || ex.door ? 0 : P.cost ?? LB_RULES.newTileCost;
  return { known, cost, name: known ? P.name : 'Unbekanntes Gebiet', P };
}
const DIRNAME = { n: 'Norden', s: 'Süden', w: 'Westen', e: 'Osten' };

function tryTravel(ex) {
  if (trans) return;
  releaseAll();
  const s = G.state;
  const info = exitInfo(ex);
  if (info.cost === 0) return doTravel(ex, 0);
  const mp = mpInfo(s);
  // Wegvorschau mit Kosten
  const box = $('#dialog');
  box.hidden = false; box.innerHTML = '';
  const enough = mp.balance >= info.cost;
  box.append(h('div', { class: 'dWho' }, 'Weg nach ' + DIRNAME[ex.side]), h('div', { class: 'dText' },
    `${info.name}. Das Gebiet ist neu, der erste Weg dorthin kostet ${info.cost} Bewegungspunkte. Du hast ${mp.balance === Infinity ? '∞' : mp.balance} MP. Danach ist der Weg frei.`,
    !enough ? h('p', { class: 'warn' }, `Dir fehlen ${info.cost - mp.balance} MP. Mehr MP bekommst du durch echte Schritte im Lifeboard (1.000 Schritte = 1 MP). Bekannte Kacheln kannst du jederzeit kostenlos besuchen.`) : null),
    h('div', { class: 'dChoices' },
      h('button', { class: 'btn primary', disabled: !enough, onclick: () => { closeDialog(); doTravel(ex, info.cost); } }, `Reisen (−${info.cost} MP)`),
      h('button', { class: 'btn', onclick: () => closeDialog() }, 'Abbrechen')));
  box.querySelector('button:not([disabled])')?.focus();
  hero.path = null; hero.moving = false;
}

function doTravel(ex, cost) {
  const r = tx('Reise', (s) => {
    if (cost > 0) {
      if (s.sb) { if (!s.sb.infiniteMP) { if (s.sb.mp < cost) throw new TxError('Nicht genug MP.'); s.sb.mp -= cost; } }
      else { if (mpInfo(s).balance < cost) throw new TxError('Nicht genug MP.'); s.world.mpSpent += cost; }
    }
  });
  if (!r.ok) { toast(r.error, 'bad'); sfx('error'); return; }
  const dir = { n: 'up', s: 'down', w: 'left', e: 'right' }[ex.side];
  fadeThen(() => enterPlace(ex.to, ex.entry[0] * TS, ex.entry[1] * TS, { dir }));
  if (cost) toast(`−${cost} MP`);
}

function fadeThen(fn) { trans = { t: 0, dur: settings.reduceMotion ? 0.15 : 0.45, fn, done: false }; sfx('whoosh'); }

// ---------- Interaktion ----------
function interactables() {
  const out = [];
  for (const pr of m.props) {
    if (pr.def.interact) out.push({ pr, x: pr.cx, y: pr.cy, kind: pr.def.interact });
    if (pr.def.door) { const dx = (pr.x + pr.def.door.dx + 0.5) * TS, dy = (pr.y + pr.def.door.dy + 1) * TS + 4; out.push({ pr, x: dx, y: dy, kind: 'tuer' }); }
  }
  return out;
}
const LABEL = { schild: 'Lesen', kampfpfahl: 'Testkampf', truhe: 'Öffnen', npc: 'Sprechen', schleim: 'Anstupsen', feuer: 'Rasten', bett: 'Schlafen', tuer: 'Eintreten' };
function nearestInteract() {
  let best = null, bd = 30;
  for (const it of interactables()) {
    if (it.kind === 'schleim' && slimeHidden(it.pr)) continue;
    const d = Math.hypot(it.x - hero.x, (it.y - hero.y) * 1.2);
    if (d < bd) { bd = d; best = it; }
  }
  return best;
}
const slimeHidden = (pr) => { const v = G.state.flags['schleim_' + pr.idx]; return v != null && G.state.time.minutes - v < 1440; };

function interact(it) {
  const s = G.state;
  hero.path = null; hero.moving = false;
  const k = it.kind;
  if (k === 'schild') return readBox(it.pr.type === 'steinmann' ? 'Steinmann' : 'Schild', it.pr.opts.text);
  if (k === 'tuer') { sfx('door'); const o = it.pr.opts; return fadeThen(() => enterPlace(o.to, o.entry[0] * TS, o.entry[1] * TS, { dir: 'up' })); }
  if (k === 'truhe') {
    const ref = `${s.world.place}_${it.pr.x}_${it.pr.y}`;
    tx('Truhe öffnen', (d) => { Inv.bagOf(d, ref); });
    return openPanel('bag', { chest: ref, force: true });
  }
  if (k === 'npc') return startDialog(it.pr.def.npc);
  if (k === 'kampfpfahl') return fightPicker();
  if (k === 'schleim') return fight('t_hoehle', (res) => { if (res === 'won') tx('Schleim weg', (d) => { d.flags['schleim_' + it.pr.idx] = d.time.minutes; }); });
  if (k === 'feuer') {
    const r = tx('Rasten', (d) => { const sh = normalizeVitals(d); d.char.sta = sh.maxSta; d.char.hp = Math.min(sh.maxHp, d.char.hp + Math.ceil(sh.maxHp * 0.2)); d.time.minutes += 60; addJournal(d, 'Eine Stunde am Feuer gerastet.'); });
    if (r.ok) { toast('Du rastest eine Stunde am Feuer. Ausdauer voll, etwas Leben zurück.'); sfx('heal'); }
    return;
  }
  if (k === 'bett') {
    const r = tx('Schlafen', (d) => { const sh = normalizeVitals(d); const h0 = hourOf(d.time.minutes); const add = ((7 - h0 + 24) % 24 || 24) * 60; d.time.minutes = Math.round(d.time.minutes + add); d.char.hp = sh.maxHp; d.char.sta = sh.maxSta; d.char.mana = sh.maxMana; addJournal(d, 'Ausgeschlafen bis zum Morgen.'); });
    if (r.ok) { fadeThen(() => {}); toast('Du schläfst bis 7 Uhr morgens. Alles erholt.'); sfx('heal'); }
  }
}
function readBox(who, text) {
  const box = $('#dialog'); box.hidden = false; box.innerHTML = '';
  box.append(h('div', { class: 'dWho' }, who), h('div', { class: 'dText' }, text), h('div', { class: 'dChoices' }, h('button', { class: 'btn primary', onclick: () => closeDialog() }, 'Schließen')));
  box.querySelector('button').focus();
}
function fightPicker() {
  const box = $('#dialog'); box.hidden = false; box.innerHTML = '';
  const list = [['t_wolf', 'Ein Aschwolf'], ['t_rudel', 'Zwei Aschwölfe'], ['t_gemischt', 'Schleim und zwei Krähen'], ['t_bandit', 'Wegelagerer']];
  box.append(h('div', { class: 'dWho' }, 'Kampfpfahl'), h('div', { class: 'dText' }, 'Ein Strohmann mit aufgemaltem Grinsen. Gegen wen willst du üben?'),
    h('div', { class: 'dChoices' }, list.map(([id, l], i) => h('button', { class: 'btn', onclick: () => { closeDialog(); fight(id); } }, `${i + 1}. ${l}`)), h('button', { class: 'btn ghost', onclick: () => closeDialog() }, 'Lieber nicht')));
  box.querySelector('button').focus();
}

function fight(enc, after) {
  hero.path = null; hero.moving = false; releaseAll();
  trans = { t: 0, dur: settings.reduceMotion ? 0.2 : 0.7, battle: true, fn: () => startBattle(enc, { onEnd: (res) => afterFight(res, after) }) };
  sfx('whoosh');
}
function afterFight(res, after) {
  const s = G.state, P = Places.get(s.world.place);
  playMusic(P.music || 'welt');
  if (res === 'lost') {
    if (s.sb) { const sp = Places.get('test_wiese').spawn; enterPlace('test_wiese', sp[0] * TS, sp[1] * TS); }
    else if (s.world.lastSafe) enterPlace(s.world.lastSafe.place, s.world.lastSafe.x, s.world.lastSafe.y);
  }
  if (after) after(res);
  trans = { t: 0, dur: 0.4, reveal: true };
  updateHud();
}

// ---------- Ereignisse ----------
function bindEvents() {
  on('input:action', ({ action }) => {
    unlockAudio();
    if (G.mode === 'combat') { if (action === 'pause') battleKey('Escape'); return; }
    if (action === 'pause') {
      if (dialogOpen() || !$('#dialog').hidden) return closeDialog();
      if (panelOpen()) return closePanel();
      if (debugOpen()) return toggleDebug(false);
      if (G.mode === 'world') return openPanel('menu');
      return;
    }
    if (action === 'debug') {
      if (G.state?.sb && G.mode === 'world') return toggleDebug();
      if (G.mode === 'title') return enterSandbox();
      return;
    }
    if (G.mode === 'title') { if (action === 'sheet') openPanel('sheet'); return; }
    if (G.mode !== 'world') return;
    const map = { bag: 'bag', map: 'map', quests: 'quest', codex: 'codex', journal: 'journal', sheet: 'sheet' };
    if (map[action]) return openPanel(map[action]);
    if (!$('#dialog').hidden || panelOpen()) return;
    if (action === 'use') { const it = nearestInteract(); if (it) interact(it); return; }
    if (action === 'light') {
      const s = G.state;
      if (!s.char.equip.licht) { toast('Du hast kein Licht ausgerüstet. Im Rucksack eine Fackel oder Laterne ausrüsten.'); sfx('error'); return; }
      s.char.lightOn = !s.char.lightOn; touch('light'); sfx('click');
    }
  });
  window.addEventListener('keydown', (e) => {
    if (G.mode === 'combat' && battleKey(e.key)) { e.preventDefault(); return; }
    if (dialogKey(e.key)) e.preventDefault();
  });
  on('hud:refresh', () => { updateHud(); renderDebug(); });
  on('state:changed', () => { refreshPanelSoon(); });
  on('lb:changed', () => { updateHud(); refreshPanel(); });
  on('game:toTitle', async () => { await flush('title'); showTitle(); });
  on('game:reloaded', () => { if (G.mode === 'title') showTitle(); });
  on('dialog:fight', ({ enc, npc }) => fight(enc, (res) => { if (res === 'won') tx('NPC besiegt', (d) => { d.npcs[npc].mem.besiegt = true; d.npcs[npc].last = 'besiegt'; addJournal(d, 'Brack verprügelt. Er wird sich daran erinnern.'); }); }));
  on('debug:fight', (enc) => fight(enc));
  on('debug:teleport', (id) => { const P = Places.get(id); fadeThen(() => enterPlace(id, P.spawn[0] * TS, P.spawn[1] * TS)); });
  on('debug:reset', async () => { const s = await resetSlot('sandbox'); G.state = s; normalizeVitals(s); toggleDebug(false); enterPlace('test_wiese', Places.get('test_wiese').spawn[0] * TS, Places.get('test_wiese').spawn[1] * TS, { first: true }); toast('Testgelände zurückgesetzt.'); });
  on('save:error', ({ error }) => toast('⚠ Speichern fehlgeschlagen: ' + error, 'bad'));
  on('panel:closed', () => updateHud());
  document.addEventListener('pointerdown', () => unlockAudio(), { once: false, passive: true });
}
let refreshQueued = false;
function refreshPanelSoon() { if (refreshQueued) return; refreshQueued = true; requestAnimationFrame(() => { refreshQueued = false; updateHud(); }); }

function onIcon(id) {
  if (G.mode !== 'world') return;
  if (id === 'menu') return openPanel('menu');
  openPanel(id);
}

// ---------- Zeiger ----------
function bindPointer() {
  const c = $('#view');
  const toWorld = (e) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW + cam.x, y: (e.clientY - r.top) / r.height * VH + cam.y }; };
  c.addEventListener('pointermove', (e) => {
    if (G.mode !== 'world' || !m) return;
    const p = toWorld(e);
    hoverExit = null;
    for (const ex of m.P.exits) { const a = exitAnchor(m, ex); if (Math.abs(p.x - a.x) < 16 && Math.abs(p.y - a.y) < 16) hoverExit = ex; }
    if (hoverExit) { const i = exitInfo(hoverExit); showTip(`Nach ${DIRNAME[hoverExit.side]}: ${i.name}${i.known ? ' (bekannt, kostenlos)' : ` (neu, ${i.cost} MP)`}`, e.clientX + 14, e.clientY + 10); }
    else showTip('');
  });
  c.addEventListener('pointerleave', () => { showTip(''); hoverExit = null; });
  c.addEventListener('pointerdown', (e) => {
    unlockAudio();
    if (G.mode !== 'world' || !m || panelOpen() || !$('#dialog').hidden) return;
    const p = toWorld(e);
    // Rand-Pfeil
    for (const ex of m.P.exits) { const a = exitAnchor(m, ex); if (Math.abs(p.x - a.x) < 16 && Math.abs(p.y - a.y) < 16) { walkTo(a.x - a.dx * 14, a.y - a.dy * 14, { exit: ex }); return; } }
    // Objekt anklicken
    for (const it of interactables()) {
      if (it.kind === 'schleim' && slimeHidden(it.pr)) continue;
      const sz = it.pr.def.block === 'rect' ? 0 : 18;
      if (it.kind === 'tuer' ? Math.hypot(p.x - it.x, p.y - (it.y - 20)) < 20 : Math.abs(p.x - it.x) < sz && p.y < it.y + 4 && p.y > it.y - 34) { walkTo(it.x, it.y + 10, { interact: it }); return; }
    }
    walkTo(p.x, p.y);
  });
  $('#battleCanvas').addEventListener('pointerdown', (e) => { const r = e.target.getBoundingClientRect(); battleClick((e.clientX - r.left) / r.width * 240, (e.clientY - r.top) / r.height * 135); });
}

function walkTo(x, y, pending = null) {
  let tx0 = Math.floor(x / TS), ty0 = Math.floor(y / TS);
  // Ziel blockiert → nächste freie Nachbarkachel
  const free = (a, b) => a >= 0 && b >= 0 && a < m.W && b < m.H && !m.block[b * m.W + a];
  if (!free(tx0, ty0)) {
    let best = null, bd = 1e9;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (free(tx0 + dx, ty0 + dy)) { const d = Math.hypot((tx0 + dx + 0.5) * TS - hero.x, (ty0 + dy + 0.5) * TS - hero.y) + Math.hypot(dx, dy) * 40; if (d < bd) { bd = d; best = [tx0 + dx, ty0 + dy]; } } }
    if (!best) return;
    [tx0, ty0] = best; x = (tx0 + 0.5) * TS; y = (ty0 + 0.5) * TS;
  }
  const path = findPath(m, Math.floor(hero.x / TS), Math.floor(hero.y / TS), tx0, ty0);
  if (!path) { sfx('error'); return; }
  if (path.length) path[path.length - 1] = [clamp(x, 6, m.pw - 6), clamp(y, 4, m.ph - 4)]; else path.push([x, y]);
  hero.path = path; hero.pending = pending; target = { x, y };
}

// ---------- Simulation (feste Takte) ----------
function update(dt) {
  T += dt;
  if (trans) {
    trans.t += dt;
    if (!trans.done && trans.t >= trans.dur / (trans.reveal ? 1 : 2) && !trans.reveal) { trans.done = true; trans.fn?.(); if (trans.battle) { trans = null; } }
    if (trans && trans.t >= trans.dur) trans = null;
  }
  if (G.mode === 'combat') { updateBattle(dt); return; }
  if (G.mode !== 'world' || !m) return;
  const s = G.state;
  const paused = !!panelOpen() || !$('#dialog').hidden;
  const P = m.P;
  if (!paused) {
    const dMin = dt * MIN_PER_SEC * s.time.speed;
    s.time.minutes += dMin;
    stepWeather(s.weather, dMin);
    vitals(s, dMin);
    moveHero(dt, s);
  }
  easeLive(s.weather, P.climate, P.env, dt);
  const evs = [];
  stepParticles(dt, T, m, cam, VW, VH, hero, evs);
  for (const e of evs) if (e.type === 'drip') { const d = Math.hypot(e.x - hero.x, e.y - hero.y); if (d < 260) sfx('drip', { water: e.water, vol: clamp(1 - d / 260, 0.1, 1) }); }
  s.world.x = hero.x; s.world.y = hero.y; s.world.dir = hero.dir;
}

function vitals(s, dMin) {
  const d = sheet(s);
  const c = s.char;
  const satt = hasStatus(s, 'satt');
  c.sta = Math.min(d.maxSta, c.sta + dMin * (satt ? 1 : 0.5));
  c.hp = Math.min(d.maxHp, c.hp + dMin / 6);
  c.mana = Math.min(d.maxMana, c.mana + dMin / 4);
  for (const st of [...c.statuses]) if (st.until != null && s.time.minutes > st.until) setWorldStatus(s, st.id, false);
  // Fackel brennt ab
  const e = c.equip.licht;
  if (e && c.lightOn && Items.get(e.id).equip.light.burnMinutes) {
    c.lightBurn += dMin;
    if (c.lightBurn >= Items.get(e.id).equip.light.burnMinutes) { c.equip.licht = null; c.lightBurn = 0; toast('Deine Fackel ist heruntergebrannt.'); touch('fackel'); }
  }
  const P = m.P;
  setWorldStatus(s, 'nass', P.env === 'outdoor' && live.rain > 0.5);
  setWorldStatus(s, 'erschoepft', c.sta < 1);
  const dark = lastFrame.dark;
  if (dark !== hasStatus(s, 'dunkel')) setWorldStatus(s, 'dunkel', dark);
  if (dark && !darkWarned[P.id]) {
    darkWarned[P.id] = true;
    const hasLight = !!c.equip.licht || Inv.count(s, 'fackel') || Inv.count(s, 'laterne');
    toast(c.equip.licht ? 'Stockfinster. Mit L schaltest du dein Licht an.' : hasLight ? 'Stockfinster. Rüste im Rucksack eine Fackel oder Laterne aus.' : 'Stockfinster. Ohne Licht kommst du hier kaum voran.', 'bad');
  }
}

function moveHero(dt, s) {
  let vx = 0, vy = 0;
  if (held('left')) vx -= 1; if (held('right')) vx += 1; if (held('up')) vy -= 1; if (held('down')) vy += 1;
  if (vx || vy) { hero.path = null; hero.pending = null; target = null; }
  else if (hero.path && hero.path.length) {
    const [px, py] = hero.path[0];
    const dx = px - hero.x, dy = py - hero.y, d = Math.hypot(dx, dy);
    if (d < 2) { hero.path.shift(); if (!hero.path.length) { hero.path = null; target = null; arrive(); } }
    else { vx = dx / d; vy = dy / d; }
  }
  let speed = 62;
  if (hasStatus(s, 'dunkel')) speed *= 0.55;
  if (hasStatus(s, 'erschoepft')) speed *= 0.8;
  if (m.P.env === 'outdoor') { speed *= 1 - live.storm * 0.25; if (s.weather.snow[m.P.climate] > 0.6) speed *= 0.9; }
  const len = Math.hypot(vx, vy);
  hero.moving = len > 0;
  if (!hero.moving) { hero.frame = 0; return; }
  vx /= len; vy /= len;
  if (Math.abs(vx) > Math.abs(vy)) hero.dir = vx < 0 ? 'left' : 'right'; else hero.dir = vy < 0 ? 'up' : 'down';
  const nx = hero.x + vx * speed * dt, ny = hero.y + vy * speed * dt;
  const bx = blockedAt(m, nx, hero.y), by = blockedAt(m, hero.x, ny);
  if (bx === 'edge' || by === 'edge') {
    const ex = exitAt(m, clamp(nx, 0, m.pw - 0.01), clamp(ny, 0, m.ph - 0.01)) || exitAt(m, nx < 4 ? 0 : nx > m.pw - 4 ? m.pw - 1 : nx, ny < 4 ? 0 : ny > m.ph - 4 ? m.ph - 1 : ny);
    if (ex) { hero.path = null; tryTravel(ex); return; }
  }
  if (!bx) hero.x = nx;
  if (!by) hero.y = ny;
  hero.x = clamp(hero.x, 5, m.pw - 5); hero.y = clamp(hero.y, 3, m.ph - 3);
  hero.animT += dt * speed / 62;
  hero.frame = Math.floor(hero.animT * 7) % 4;
  hero.stepT -= dt;
  if (hero.stepT <= 0) {
    hero.stepT = 0.32 * 62 / speed;
    const t = terAt(m, Math.floor(hero.x / TS), Math.floor(hero.y / TS));
    const snowy = m.P.env === 'outdoor' && t.snow && (s.weather.snow[m.P.climate] > 0.35 || t.baseSnow);
    const wet = m.P.env === 'outdoor' && t.puddle && s.weather.wet[m.P.climate] > 0.5;
    sfx('step', { surface: snowy ? 'schnee' : wet ? 'wasser' : t.sound });
    if (snowy || (t.prints && (wet || t.id === 'matsch'))) addPrint(hero.x + (hero.frame < 2 ? -2 : 1), hero.y, snowy, hero.dir);
  }
}
function arrive() {
  const p = hero.pending; hero.pending = null;
  if (!p) return;
  if (p.exit) {
    const a = exitAnchor(m, p.exit);
    // letzte Schritte bis zur Kante
    hero.path = [[a.x + a.dx * 12, a.y + a.dy * 12]];
    hero.pending = null;
    return;
  }
  if (p.interact && Math.hypot(p.interact.x - hero.x, (p.interact.y - hero.y) * 1.2) < 34) interact(p.interact);
}

// ---------- Darstellung ----------
function render() {
  const ctx = mainCtx;
  if (G.mode === 'title') { renderTitleBg(ctx); return; }
  if (G.mode === 'combat') { renderBattle(); if (trans?.reveal) drawDissolve(ctx, 1 - trans.t / trans.dur); return; }
  if (!m) return;
  const s = G.state;
  const P = m.P;
  const tc = cameraFor(m, hero, VW, VH);
  cam.x += (tc.x - cam.x) * 0.18; cam.y += (tc.y - cam.y) * 0.18;
  if (Math.abs(tc.x - cam.x) < 0.5) cam.x = tc.x; if (Math.abs(tc.y - cam.y) < 0.5) cam.y = tc.y;
  const c = { x: Math.round(cam.x), y: Math.round(cam.y) };
  const sun = sunAt(s.time.minutes);
  const it = nearestInteract();
  prompt = it && !panelOpen() && $('#dialog').hidden ? { x: it.x, y: it.y - (it.kind === 'tuer' ? 46 : it.pr.def.caster ? Math.min(46, it.pr.def.caster.h + 8) : 26), text: LABEL[it.kind] } : null;
  renderWorld(ctx, VW, VH, { m, s, hero, cam: c, T, sun, settings, prompt, target, hoverExit, exitInfo, npcFacing: (pr) => (Math.abs(hero.x - pr.cx) > Math.abs(hero.y - pr.cy) ? (hero.x < pr.cx ? 'left' : 'right') : hero.y < pr.cy ? 'up' : 'down') });
  // Umgebungston (drinnen kein Wind, Höhle kein Regen)
  let fireNear = 0;
  for (const pr of m.props) if (pr.type === 'lagerfeuer' || pr.type === 'kamin') fireNear = Math.max(fireNear, clamp(1 - Math.hypot(pr.cx - hero.x, pr.cy - hero.y) / 140, 0, 1));
  const outKind = s.weather.forced || s.weather[P.climate].kind;
  updateAmbience({ env: P.env, wind: P.env === 'outdoor' ? live.windBase * (1 + live.storm) : 0, rain: live.rain, outsideRain: outKind === 'regen' ? 1 : 0, fireNear }, T);
  if (trans) drawDissolve(ctx, trans.reveal ? 1 - trans.t / trans.dur : trans.t < trans.dur / 2 ? trans.t / (trans.dur / 2) : 1 - (trans.t - trans.dur / 2) / (trans.dur / 2));
  updateHudThrottled();
  if (settings.showFps && loop) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(VW - 70, VH - 12, 70, 12); ctx.fillStyle = '#cfe'; ctx.font = '8px monospace'; ctx.fillText(loop.stats.frameMs.toFixed(1) + ' ms · ' + loop.stats.fps + ' fps', VW - 67, VH - 3); }
}
let hudT = 0;
function updateHudThrottled() { const n = performance.now(); if (n - hudT > 250) { hudT = n; updateHud(); } }
function drawDissolve(ctx, k) {
  k = clamp(k, 0, 1);
  if (k <= 0) return;
  ctx.fillStyle = '#000';
  for (let y = 0; y < VH; y += 6) for (let x = 0; x < VW; x += 6) { const v = ((x * 7 + y * 13) % 37) / 37; if (v < k) ctx.fillRect(x, y, 6, 6); }
}

// Titel-Hintergrund: Berge im Dunst, fallende Asche
const ash = Array.from({ length: 90 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, v: 6 + Math.random() * 10, p: Math.random() * 6 }));
function renderTitleBg(ctx) {
  const bands = ['#0e0c12', '#141019', '#1a1520', '#211a26', '#2a202c', '#342630'];
  for (let i = 0; i < bands.length; i++) { ctx.fillStyle = bands[i]; ctx.fillRect(0, i * 30, VW, 30); }
  ctx.fillStyle = '#3a2a30'; ctx.fillRect(0, 180, VW, 90);
  for (let x = 0; x < VW; x++) { const y = 150 + Math.round(Math.sin(x * 0.021) * 18 + Math.sin(x * 0.07) * 6); ctx.fillStyle = '#231b24'; ctx.fillRect(x, y, 1, VH - y); }
  for (let x = 0; x < VW; x++) { const y = 190 + Math.round(Math.sin(x * 0.03 + 2) * 10 + Math.sin(x * 0.11) * 3); ctx.fillStyle = '#17121a'; ctx.fillRect(x, y, 1, VH - y); }
  for (const a of ash) { a.y += a.v / 60; a.x += Math.sin(T * 0.8 + a.p) * 0.15 + 0.1; if (a.y > VH) { a.y = -2; a.x = Math.random() * VW; } ctx.fillStyle = a.v > 12 ? '#9a8a86' : '#5e5258'; ctx.fillRect(Math.round(a.x), Math.round(a.y), 1, 1); }
  T += 1 / 60;
}

boot();
export { markDirty, rnd, Props };
