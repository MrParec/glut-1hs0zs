// Kampfszene: Überblendung, Darstellung (240×135), Menü Angriff/Fähigkeiten/Items/Flucht, Abschluss.
import { createBattle, nextTurn, heroAct, enemyAct, checkEnd, rollRewards, heroUnit, aliveEnemies, unit, heroSkills, canUseSkill, fleeChance } from './combat.js';
import { enemyCanvas, heroBattleCanvas, flashOf } from '../render/enemies-art.js';
import { drawText, textWidth } from '../render/font.js';
import { Items, Statuses, Skills } from '../data/registry.js';
import { G, tx, addJournal } from '../state/store.js';
import { sheet, normalizeVitals } from '../state/character.js';
import * as Inv from '../state/inventory.js';
import { sfx, playMusic } from '../audio/audio.js';
import { h, $ } from '../ui/dom.js';
import { itemUrl } from '../render/icons.js';
import { emit } from '../core/events.js';
import { hash2 } from '../core/util.js';
import { settings } from '../ui/settings.js';

const BW = 240, BH = 135;
let B = null; // laufender Kampf
const V = { t: 0, anims: [], floats: [], shake: 0, busy: false, menu: 'main', onEnd: null, introT: 0, flash: {}, lunge: {}, fade: {}, ended: null };

export const inBattle = () => !!B;
export const battleState = () => B;

export function startBattle(encId, { onEnd, music } = {}) {
  const s = G.state;
  const d = normalizeVitals(s);
  const hero = { name: s.char.name, hp: s.char.hp, maxHp: d.maxHp, sta: s.char.sta, maxSta: d.maxSta, mana: s.char.mana, maxMana: d.maxMana, atk: d.atk, def: d.def, spd: d.spd, mag: d.mag };
  const dark = s.char.statuses.some((x) => x.id === 'dunkel');
  B = createBattle(encId, hero, { dark, sandbox: !!s.sb });
  Object.assign(V, { t: 0, anims: [], floats: [], shake: 0, busy: true, menu: 'main', onEnd, introT: 1.4, flash: {}, lunge: {}, fade: {}, ended: null, log: [] });
  G.mode = 'combat';
  playMusic('kampf');
  sfx('whoosh');
  const root = $('#battle'); root.hidden = false;
  log(B.title + ' stellt sich dir in den Weg!');
  renderUI();
  emit('combat:start', { enc: encId });
}

function log(t) { V.log.push(t); if (V.log.length > 4) V.log.shift(); const el = $('#bLog'); if (el) el.innerHTML = V.log.map((x, i) => `<div class="${i === V.log.length - 1 ? 'new' : ''}">${x}</div>`).join(''); }

// ---------- Ablauf ----------
export function updateBattle(dt) {
  if (!B) return;
  V.t += dt;
  V.shake = Math.max(0, V.shake - dt * 3);
  for (const k in V.flash) V.flash[k] = Math.max(0, V.flash[k] - dt);
  for (const k in V.lunge) V.lunge[k] = Math.max(0, V.lunge[k] - dt);
  for (const f of V.floats) { f.t += dt; }
  V.floats = V.floats.filter((f) => f.t < 1.2);
  for (const k in V.fade) if (V.fade[k] < 1) V.fade[k] = Math.min(1, V.fade[k] + dt * 1.5);
  if (V.introT > 0) { V.introT -= dt; if (V.introT <= 0) advance(); return; }
  if (V.anims.length) {
    const a = V.anims[0];
    if (!a.started) { a.started = true; playEvent(a.ev); }
    a.left = (a.left ?? a.dur) - dt;
    if (a.left <= 0) { V.anims.shift(); if (!V.anims.length && V.after) { const f = V.after; V.after = null; f(); } }
  }
}

function queue(events, after) {
  for (const ev of events) V.anims.push({ ev, dur: ev.kind === 'hit' ? 0.55 : ev.kind === 'down' ? 0.5 : 0.45 });
  V.after = after;
  if (!events.length && after) { V.after = null; after(); }
}

function advance() {
  const end = checkEnd(B);
  if (end) return finish(end);
  const r = nextTurn(B);
  if (r.end) { queue(r.ev?.list || [], () => finish(r.end)); return; }
  const go = () => {
    if (r.skipped) { log(r.u.name + ' ist benommen und setzt aus.'); return setTimeout(advance, 500); }
    if (r.u.side === 'hero') { V.busy = false; V.menu = 'main'; renderUI(); }
    else { V.busy = true; renderUI(); setTimeout(() => { if (!B) return; const res = enemyAct(B, r.u); queue(res.events, advance); }, 450); }
  };
  queue(r.ev.list, go);
}

function heroDo(action) {
  if (V.busy || !B) return;
  if (action.type === 'item') {
    // Item atomar aus dem Inventar nehmen, erst dann wirken lassen
    const st = G.state.inv.slots[action.slot];
    if (!st) return;
    const it = Items.get(st.id);
    const res = tx('Kampf-Item ' + it.id, (s) => Inv.remove(s, it.id, 1));
    if (!res.ok) { sfx('error'); log(res.error); return; }
    sfx('potion');
    log('Du benutzt ' + it.name + '.');
    const r = heroAct(B, { type: 'itemEffect', use: it.use });
    V.busy = true; V.menu = 'main'; renderUI();
    queue(r.events, advance);
    return;
  }
  const r = heroAct(B, action);
  if (r.error) { sfx('error'); log(r.error); return; }
  V.busy = true; V.menu = 'main'; renderUI();
  if (action.type === 'flee') {
    queue(r.events, () => (r.fled ? finish('fled') : advance()));
    return;
  }
  queue(r.events, advance);
}

function playEvent(ev) {
  const nameOf = (uid) => unit(B, uid)?.name || '';
  switch (ev.kind) {
    case 'hit': {
      V.lunge[ev.src] = 0.3;
      const sk = ev.skill === 'angriff' ? null : Skills.get(ev.skill);
      if (ev.miss) { addFloat(ev.tgt, 'DANEBEN', '#d0d4dc'); sfx('miss'); log(nameOf(ev.src) + (sk ? ' (' + sk.name + ')' : '') + ' verfehlt.'); break; }
      V.flash[ev.tgt] = 0.25; V.shake = settings.reduceMotion ? 0 : ev.crit ? 0.6 : 0.3;
      addFloat(ev.tgt, '-' + ev.dmg + (ev.crit ? '!' : ''), ev.crit ? '#ffd060' : '#ffffff');
      sfx(ev.crit ? 'crit' : ev.magic ? 'magic' : 'hit');
      log(`${nameOf(ev.src)}${sk ? ' setzt ' + sk.name + ' ein und' : ''} trifft ${ev.tgt === 'hero' ? 'dich' : nameOf(ev.tgt)}: ${ev.dmg} Schaden${ev.crit ? ', kritisch!' : '.'}`);
      break;
    }
    case 'dot': { const S = Statuses.get(ev.status); V.flash[ev.uid] = 0.2; addFloat(ev.uid, '-' + ev.dmg + ' ' + S.sym, '#ffb080'); sfx('hit'); log(`${nameOf(ev.uid)} leidet unter ${S.name}: ${ev.dmg} Schaden.`); break; }
    case 'status': { const S = Statuses.get(ev.status); addFloat(ev.uid, S.sym + ' ' + S.name.toUpperCase(), S.bad ? '#ffc0a0' : '#a0d0ff'); log(`${ev.uid === 'hero' ? 'Du bist' : nameOf(ev.uid) + ' ist'} jetzt: ${S.name}.`); break; }
    case 'expire': { const S = Statuses.get(ev.status); log(`${S.name} lässt bei ${ev.uid === 'hero' ? 'dir' : nameOf(ev.uid)} nach.`); break; }
    case 'skip': break;
    case 'heal': { const parts = []; if (ev.hp) parts.push('+' + ev.hp + ' Leben'); if (ev.mana) parts.push('+' + ev.mana + ' Mana'); if (ev.sta) parts.push('+' + ev.sta + ' Ausdauer'); addFloat('hero', parts[0] ? parts[0].split(' ')[0] : '+0', '#90d8ff'); sfx('heal'); log(parts.length ? 'Du erholst dich: ' + parts.join(', ') + '.' : 'Es tut sich nichts, du bist schon voll.'); break; }
    case 'self': { const sk = Skills.get(ev.skill); log('Du setzt ' + sk.name + ' ein.'); sfx('magic'); break; }
    case 'down': V.fade[ev.uid] = 0; log(ev.uid === 'hero' ? 'Dir wird schwarz vor Augen …' : nameOf(ev.uid) + ' geht zu Boden.'); sfx(ev.uid === 'hero' ? 'defeat' : 'hit'); break;
    case 'flee': log(ev.ok ? 'Du rennst los und bist entkommen!' : `Flucht misslungen (Chance ${Math.round(ev.chance * 100)} %). Die Gegner sind am Zug.`); sfx(ev.ok ? 'flee' : 'error'); break;
  }
  renderUI();
}
function addFloat(uid, text, col) { V.floats.push({ uid, text, col, t: 0 }); }

// ---------- Abschluss ----------
function finish(result) {
  if (V.ended) return;
  V.ended = result; V.busy = true;
  const hu = heroUnit(B);
  let rew = null;
  if (result === 'won') { rew = rollRewards(B); sfx('victory'); }
  // Ergebnis atomar übernehmen
  const res = tx('Kampfende ' + result, (s) => {
    const d = sheet(s);
    s.char.hp = hu.hp; s.char.sta = hu.sta; s.char.mana = hu.mana;
    if (result === 'won') {
      s.char.xpGame += rew.xp; s.char.gold += rew.gold;
      rew.lost = [];
      for (const it of rew.items) { const left = Inv.add(s, it.id, it.n, { strict: false }); if (left) rew.lost.push({ id: it.id, n: left }); }
      addJournal(s, `Kampf gewonnen: ${B.title}. +${rew.xp} XP, +${rew.gold} Gold.`);
    }
    if (result === 'lost') {
      if (s.sb) { s.char.hp = d.maxHp; s.char.sta = d.maxSta; s.char.mana = d.maxMana; }
      else { const loss = Math.floor(s.char.gold * 0.1); s.char.gold -= loss; s.char.hp = Math.ceil(d.maxHp * 0.5); s.char.sta = Math.ceil(d.maxSta * 0.5); rew = { goldLost: loss }; }
      addJournal(s, `Im Kampf unterlegen: ${B.title}.`);
    }
    if (result === 'fled') addJournal(s, `Vor ${B.title} geflohen.`);
  });
  if (!res.ok) console.error('Kampfende konnte nicht gespeichert werden', res.error);
  emit('save:now', 'combat');
  showEnd(result, rew);
}

function showEnd(result, rew) {
  const box = $('#bMenu');
  box.innerHTML = '';
  const title = { won: 'Sieg!', lost: 'Niederlage', fled: 'Entkommen' }[result];
  const body = h('div', { class: 'bEnd' }, h('h3', {}, title));
  if (result === 'won') {
    body.append(h('p', {}, `+${rew.xp} Erfahrung · +${rew.gold} Gold`));
    if (rew.items.length) body.append(h('div', { class: 'loot' }, rew.items.map((it) => h('span', { class: 'lootIt' }, h('img', { src: itemUrl(it.id), class: 'ico' }), `${it.n}× ${Items.get(it.id).name}`))));
    else body.append(h('p', { class: 'mute' }, 'Keine Beute diesmal.'));
    if (rew.lost?.length) body.append(h('p', { class: 'warn' }, '⚠ Kein Platz im Rucksack: ' + rew.lost.map((x) => x.n + '× ' + Items.get(x.id).name).join(', ') + ' blieb liegen.'));
  } else if (result === 'lost') {
    body.append(h('p', {}, G.state.sb ? 'Auf der Prüfwiese passiert dir nichts. Du stehst wieder am Rand, voll geheilt.' : `Du wachst am letzten sicheren Ort auf, angeschlagen, aber am Leben.${rew?.goldLost ? ' Dir fehlen ' + rew.goldLost + ' Gold.' : ''}`));
  } else body.append(h('p', {}, 'Du bist davongekommen. Die Gegner bleiben, wo sie sind.'));
  body.append(h('button', { class: 'btn primary', id: 'bDone', onclick: () => closeBattle(result) }, 'Weiter'));
  box.append(body);
  $('#bDone').focus();
}

function closeBattle(result) {
  const cb = V.onEnd;
  B = null;
  $('#battle').hidden = true;
  G.mode = 'world';
  sfx('whoosh');
  if (cb) cb(result);
}

// ---------- Darstellung ----------
let bc = null;
export function renderBattle() {
  if (!B) return;
  if (!bc) { bc = $('#battleCanvas').getContext('2d'); bc.imageSmoothingEnabled = false; }
  const ctx = bc, T = V.t;
  const sx = V.shake > 0 ? Math.round((hash2(Math.floor(T * 40), 1) - 0.5) * 4 * V.shake) : 0;
  ctx.save(); ctx.translate(sx, 0);
  drawBackground(ctx, B.bg, T);
  // Gegner links, Held rechts
  const en = B.units.filter((u) => u.side === 'enemy');
  en.forEach((u, i) => {
    const pos = enemyPos(i, en.length);
    if (!u.alive && (V.fade[u.uid] ?? 1) >= 1) return;
    const c = enemyCanvas(u.art, Math.floor(T * 2 + i) % 2);
    const lx = (V.lunge[u.uid] || 0) > 0 ? Math.round(Math.sin((0.3 - V.lunge[u.uid]) / 0.3 * Math.PI) * 10) : 0;
    const x = Math.round(pos.x - c.width / 2 + lx), y = Math.round(pos.y - c.height + 2);
    ellipse(ctx, pos.x, pos.y, c.width * 0.36, 3, 'rgba(10,8,12,0.45)');
    ctx.globalAlpha = !u.alive ? 1 - (V.fade[u.uid] ?? 1) : 1;
    ctx.drawImage((V.flash[u.uid] || 0) > 0 && Math.floor(T * 30) % 2 === 0 ? flashOf(c) : c, x, y);
    ctx.globalAlpha = 1;
    if (u.alive) { bar(ctx, Math.round(pos.x - 14), y - 6, 28, u.hp / u.maxHp); statusSyms(ctx, u, Math.round(pos.x - 14), y - 14); }
    if (V.menu === 'target' && u.alive) { const k = Math.floor(T * 4) % 2; drawText(ctx, 'V', Math.round(pos.x - 2), y - 24 - k, '#ffe080', 1); }
  });
  const hu = heroUnit(B);
  const hp = heroPos();
  const lunge = (V.lunge.hero || 0) > 0 ? Math.round(Math.sin((0.3 - V.lunge.hero) / 0.3 * Math.PI) * 12) : 0;
  const hc = heroBattleCanvas(Math.floor(T * 2) % 2, lunge ? 'attack' : '', !!G.state.char.equip.licht && G.state.char.lightOn);
  ellipse(ctx, hp.x, hp.y, 10, 3, 'rgba(10,8,12,0.45)');
  const hx = Math.round(hp.x - 20 - lunge), hy = Math.round(hp.y - 42);
  ctx.globalAlpha = !hu.alive ? 0.4 : 1;
  ctx.drawImage((V.flash.hero || 0) > 0 && Math.floor(T * 30) % 2 === 0 ? flashOf(hc) : hc, hx, hy);
  ctx.globalAlpha = 1;
  statusSyms(ctx, hu, hx + 10, hy - 2);
  // Schwebende Zahlen
  for (const f of V.floats) {
    const p = f.uid === 'hero' ? { x: hp.x, y: hp.y - 40 } : (() => { const i = en.findIndex((u) => u.uid === f.uid); const q = enemyPos(i, en.length); return { x: q.x, y: q.y - 34 }; })();
    const w = textWidth(f.text);
    drawText(ctx, f.text, Math.round(p.x - w / 2), Math.round(p.y - f.t * 14), f.col, 1);
  }
  if (V.introT > 0) {
    const k = Math.min(1, V.introT / 0.5);
    // Pixel-Überblendung (aufdeckend)
    ctx.fillStyle = '#000';
    for (let y = 0; y < BH; y += 4) for (let x = 0; x < BW; x += 4) if (hash2(x, y, 3) < k) ctx.fillRect(x, y, 4, 4);
  }
  ctx.restore();
}
const enemyPos = (i, n) => ({ x: 52 + (n > 1 ? (i - (n - 1) / 2) * 34 : 0) + (i % 2) * 6, y: 86 + (i % 2) * 8 });
const heroPos = () => ({ x: 186, y: 100 });

function drawBackground(ctx, bg, T) {
  if (bg === 'hoehle') {
    for (let y = 0; y < BH; y++) { const k = y / BH; ctx.fillStyle = `rgb(${Math.round(18 + k * 20)},${Math.round(14 + k * 16)},${Math.round(22 + k * 18)})`; ctx.fillRect(0, y, BW, 1); }
    for (let i = 0; i < 14; i++) { const x = Math.floor(hash2(i, 1) * BW), h = 10 + Math.floor(hash2(i, 2) * 26); ctx.fillStyle = '#2a2230'; for (let k = 0; k < h; k++) ctx.fillRect(x - Math.round((1 - k / h) * 3), k, Math.max(1, Math.round((1 - k / h) * 6)), 1); }
    ctx.fillStyle = '#3a3040'; ctx.fillRect(0, 92, BW, BH - 92);
    for (let x = 0; x < BW; x += 3) if (hash2(x, 9) < 0.5) { ctx.fillStyle = '#463a4c'; ctx.fillRect(x, 92 + Math.floor(hash2(x, 3) * 30), 2, 1); }
    ctx.fillStyle = 'rgba(120,170,255,0.25)'; ctx.fillRect(20, 40 + Math.round(Math.sin(T) * 2), 2, 2);
  } else {
    // Himmel in Bändern
    const sky = ['#3a4a66', '#45566f', '#526278', '#62707f', '#757d84', '#878a86'];
    for (let i = 0; i < sky.length; i++) { ctx.fillStyle = sky[i]; ctx.fillRect(0, i * 9, BW, 9); }
    // ferne Hügel
    for (let x = 0; x < BW; x++) { const y = 50 + Math.round(Math.sin(x * 0.03) * 6 + Math.sin(x * 0.11) * 2); ctx.fillStyle = '#4a5a52'; ctx.fillRect(x, y, 1, 70 - y); }
    for (let x = 0; x < BW; x++) { const y = 60 + Math.round(Math.sin(x * 0.05 + 2) * 5); ctx.fillStyle = '#3e5040'; ctx.fillRect(x, y, 1, 80 - y); }
    // Bäume am Horizont
    for (let i = 0; i < 18; i++) { const x = Math.floor(hash2(i, 5) * BW), y = 62 + Math.floor(hash2(i, 6) * 8); ctx.fillStyle = '#2e4030'; for (let k = 0; k < 12; k++) ctx.fillRect(x - Math.floor(k / 2.4), y - 12 + k, 1 + Math.floor(k / 1.2), 1); }
    ctx.fillStyle = '#56703e'; ctx.fillRect(0, 74, BW, BH - 74);
    for (let x = 0; x < BW; x += 2) { const k = hash2(x, 4); if (k < 0.4) { ctx.fillStyle = k < 0.2 ? '#648048' : '#4a6236'; ctx.fillRect(x, 74 + Math.floor(hash2(x, 8) * 60), 1, 2); } }
  }
  // Kampfplätze
  ellipse(ctx, 56, 92, 58, 12, bg === 'hoehle' ? '#2e2634' : '#4e6638');
  ellipse(ctx, 186, 102, 30, 8, bg === 'hoehle' ? '#2e2634' : '#4e6638');
}
function ellipse(ctx, cx, cy, rx, ry, col) { ctx.fillStyle = col; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry))); ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1); } }
function bar(ctx, x, y, w, f) { ctx.fillStyle = '#120c10'; ctx.fillRect(x - 1, y - 1, w + 2, 4); ctx.fillStyle = '#3a2a2a'; ctx.fillRect(x, y, w, 2); ctx.fillStyle = f > 0.5 ? '#d8b050' : f > 0.25 ? '#e08840' : '#e05040'; ctx.fillRect(x, y, Math.max(0, Math.round(w * f)), 2); }
function statusSyms(ctx, u, x, y) {
  let k = 0;
  for (const st of u.statuses) { const S = Statuses.get(st.id); const ch = { brennen: 'B', gift: 'G', benommen: '?', blutung: '!', schutz: '+', mut: 'M' }[st.id] || '*'; drawText(ctx, ch, x + k * 7, y, S.bad ? '#ffb090' : '#9cd0ff', 1); k++; }
}

// ---------- Menü (HTML) ----------
export function renderUI() {
  if (!B) return;
  const hu = heroUnit(B);
  // Zugreihenfolge
  const ord = $('#bOrder');
  if (ord) {
    const upcoming = [];
    for (let i = Math.max(0, B.turn); i < B.order.length; i++) { const u = unit(B, B.order[i]); if (u?.alive) upcoming.push(u); }
    ord.innerHTML = '';
    ord.append(h('span', { class: 'lbl' }, 'Runde ' + Math.max(1, B.round) + ' · Zugfolge:'));
    upcoming.forEach((u, i) => ord.append(h('span', { class: 'ordU ' + (u.side === 'hero' ? 'me' : 'foe') + (i === 0 ? ' now' : '') }, (i === 0 ? '▶ ' : '') + (u.side === 'hero' ? 'Du' : u.name))));
  }
  const stats = $('#bHero');
  if (stats) {
    const row = (lbl, v, m, cls) => h('div', { class: 'bRow' }, h('span', { class: 'bl' }, lbl), h('div', { class: 'meter ' + cls }, h('i', { style: { width: Math.round(v / Math.max(1, m) * 100) + '%' } })), h('span', { class: 'bv' }, `${Math.round(v)}/${m}`));
    stats.innerHTML = '';
    stats.append(row('Leben', hu.hp, hu.maxHp, 'hp'), row('Ausdauer', hu.sta, hu.maxSta, 'sta'), row('Mana', hu.mana, hu.maxMana, 'mana'));
    if (hu.statuses.length) stats.append(h('div', { class: 'bSt' }, hu.statuses.map((s) => { const S = Statuses.get(s.id); return h('span', { class: 'chip ' + (S.bad ? 'bad' : 'good'), title: S.desc }, S.sym + ' ' + S.name + ' (' + s.turns + ')'); })));
  }
  const box = $('#bMenu');
  if (!box || V.ended) return;
  box.innerHTML = '';
  if (V.busy || V.introT > 0) { box.append(h('div', { class: 'wait' }, V.introT > 0 ? 'Der Kampf beginnt …' : 'Warte …')); return; }
  const back = h('button', { class: 'btn ghost', onclick: () => { V.menu = 'main'; renderUI(); sfx('click'); } }, '← Zurück');
  if (V.menu === 'main') {
    box.append(
      h('button', { class: 'btn act', 'data-k': '1', onclick: () => chooseTarget({ type: 'attack' }) }, h('b', {}, '1'), ' Angriff'),
      h('button', { class: 'btn act', 'data-k': '2', onclick: () => { V.menu = 'skills'; renderUI(); sfx('click'); } }, h('b', {}, '2'), ' Fähigkeiten'),
      h('button', { class: 'btn act', 'data-k': '3', onclick: () => { V.menu = 'items'; renderUI(); sfx('click'); } }, h('b', {}, '3'), ' Items'),
      h('button', { class: 'btn act', 'data-k': '4', disabled: !B.canFlee, title: B.canFlee ? `Chance etwa ${Math.round(fleeChance(B) * 100)} %. Misslingt sie, sind die Gegner am Zug.` : 'Hier gibt es kein Entkommen.', onclick: () => heroDo({ type: 'flee' }) }, h('b', {}, '4'), ` Flucht (${Math.round(fleeChance(B) * 100)} %)`),
    );
  } else if (V.menu === 'skills') {
    for (const sk of heroSkills()) {
      const ok = canUseSkill(hu, sk.id);
      const cost = sk.cost.sta ? sk.cost.sta + ' Ausd.' : sk.cost.mana ? sk.cost.mana + ' Mana' : 'frei';
      box.append(h('button', { class: 'btn act', disabled: !ok, title: sk.desc, onclick: () => (sk.target === 'self' ? heroDo({ type: 'skill', id: sk.id }) : chooseTarget({ type: 'skill', id: sk.id })) }, sk.name, h('small', {}, ' · ' + cost)));
    }
    box.append(back);
  } else if (V.menu === 'items') {
    const usable = G.state.inv.slots.map((st, i) => ({ st, i })).filter(({ st }) => st && Items.get(st.id).use && !Items.get(st.id).use.gold);
    if (!usable.length) box.append(h('div', { class: 'wait' }, 'Keine benutzbaren Items im Rucksack.'));
    for (const { st, i } of usable) { const it = Items.get(st.id); box.append(h('button', { class: 'btn act item', title: it.desc, onclick: () => heroDo({ type: 'item', slot: i }) }, h('img', { src: itemUrl(it.id), class: 'ico' }), `${it.name} ×${st.n}`)); }
    box.append(back);
  } else if (V.menu === 'target') {
    box.append(h('div', { class: 'wait' }, 'Ziel wählen:'));
    for (const u of aliveEnemies(B)) box.append(h('button', { class: 'btn act', onclick: () => heroDo({ ...V.pending, target: u.uid }) }, `${u.name} (${u.hp}/${u.maxHp})`));
    box.append(back);
  }
}
function chooseTarget(action) {
  sfx('click');
  const en = aliveEnemies(B);
  if (en.length === 1) return heroDo({ ...action, target: en[0].uid });
  V.pending = action; V.menu = 'target'; renderUI();
}
// Klick auf Gegner in der Szene wählt ihn als Ziel
export function battleClick(px, py) {
  if (!B || V.menu !== 'target') return;
  const en = B.units.filter((u) => u.side === 'enemy');
  en.forEach((u, i) => { const p = enemyPos(i, en.length); if (u.alive && Math.abs(px - p.x) < 18 && py > p.y - 34 && py < p.y + 4) heroDo({ ...V.pending, target: u.uid }); });
}
export function battleKey(k) {
  if (!B || V.busy || V.ended) return false;
  if (V.menu === 'main' && ['1', '2', '3', '4'].includes(k)) { const btn = document.querySelector(`#bMenu [data-k="${k}"]`); if (btn && !btn.disabled) btn.click(); return true; }
  if (k === 'Escape' && V.menu !== 'main') { V.menu = 'main'; renderUI(); return true; }
  return false;
}
