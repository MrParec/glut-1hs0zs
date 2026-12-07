// Lifeboard & Charakterbogen: Umbau des bisherigen Trackers (Tagesquests, Training, Werte) mit Spielkopplung.
import { h } from './dom.js';
import { G } from '../state/store.js';
import { D, setDay, mpOfDay, xpOfDay, attrPtsOfDay, totals, attrFromPts, weekWorkouts, nextTraining, sideQuestOf, rerollSide, trackerValues } from '../state/lifeboard.js';
import { sheet, mpInfo } from '../state/character.js';
import { LB_RULES, HOUSE_TASKS, MOBILITY, ATTRS } from '../data/lifeboard.js';
import { dayKey, addDays, fmtDay, weekStart, fmt } from '../core/util.js';
import { sfx } from '../audio/audio.js';

let tab = 'heute', day = null;

export function renderLifeboard(el, rerender) {
  if (!day || day > dayKey()) day = dayKey();
  el.innerHTML = '';
  const tabs = [['heute', 'Heute'], ['training', 'Training'], ['werte', 'Werte & Charakter'], ['verlauf', 'Verlauf']];
  el.append(h('div', { class: 'tabs' }, tabs.map(([id, l]) => h('button', { class: 'tab' + (tab === id ? ' on' : ''), onclick: () => { tab = id; sfx('click'); rerender(); } }, l))));
  const body = h('div', { class: 'tabBody' });
  el.append(body);
  if (tab === 'heute') heute(body, rerender);
  if (tab === 'training') training(body, rerender);
  if (tab === 'werte') werte(body);
  if (tab === 'verlauf') verlauf(body, rerender);
}

function daySelect(rerender) {
  const lb = G.lb, opts = [];
  for (let i = 0; i < 14; i++) { const k = addDays(dayKey(), -i); if (k < lb.start) break; opts.push(k); }
  return h('label', { class: 'daySel' }, 'Tag: ', h('select', { onchange: (e) => { day = e.target.value; rerender(); } }, opts.map((k) => h('option', { value: k, selected: k === day }, (k === dayKey() ? 'Heute, ' : '') + fmtDay(k)))));
}

function heute(el, rerender) {
  const lb = G.lb, d = D(lb, day);
  const upd = (patch) => { if (setDay(day, patch)) { sfx('click'); rerender(); } };
  const xp = xpOfDay(d, lb), mp = mpOfDay(d);
  const goal = lb.settings.stepGoal;
  el.append(h('div', { class: 'lbHead' }, daySelect(rerender), h('span', { class: 'pill' }, `+${xp.total} XP`), h('span', { class: 'pill mp' }, `+${mp} MP`)));
  // Schritte
  const stepPct = Math.min(100, d.steps / goal * 100);
  const inp = h('input', { type: 'number', min: 0, max: 100000, step: 100, inputmode: 'numeric', value: d.steps || '', placeholder: '0', class: 'num' });
  el.append(h('section', { class: 'card' },
    h('h4', {}, 'Schritte ', h('small', {}, `Ziel ${fmt(goal)} · 1.000 Schritte = 1 MP`)),
    h('div', { class: 'meter steps big' }, h('i', { style: { width: stepPct + '%' } })),
    h('div', { class: 'row' }, inp, h('button', { class: 'btn', onclick: () => upd({ steps: inp.value }) }, 'Setzen'), h('button', { class: 'btn ghost', onclick: () => upd({ steps: d.steps + 1000 }) }, '+1.000')),
    h('p', { class: 'mute small' }, `${fmt(d.steps)} Schritte → ${mp} MP (${mp >= LB_RULES.mpDailyCap + LB_RULES.mpOverBonus ? 'Tageshöchstwert erreicht' : d.steps >= LB_RULES.mpOverBonusAt ? 'inklusive Übererfüllungs-Bonus' : 'ab 10.000 Schritten gibt es +2 MP Bonus, höchstens 12 MP pro Tag'}).`),
  ));
  // Tagesquests
  const sq = sideQuestOf(lb, day);
  const check = (on, label, sub, fn, sym = '✓') => h('button', { class: 'quest' + (on ? ' done' : ''), onclick: fn, 'aria-pressed': on ? 'true' : 'false' }, h('span', { class: 'qbox' }, on ? sym : ''), h('span', { class: 'ql' }, label, sub ? h('small', {}, sub) : null));
  el.append(h('section', { class: 'card' },
    h('h4', {}, 'Tagesquests'),
    h('div', { class: 'qWater' },
      h('span', {}, `Wasser: ${(d.water / 1000).toFixed(2).replace('.', ',')} / ${(lb.settings.waterGoal / 1000).toFixed(1).replace('.', ',')} l ${d.water >= lb.settings.waterGoal ? '✓' : ''}`),
      h('div', { class: 'meter water' }, h('i', { style: { width: Math.min(100, d.water / lb.settings.waterGoal * 100) + '%' } })),
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => upd({ water: Math.max(0, d.water - 250) }) }, '−250 ml'), h('button', { class: 'btn', onclick: () => upd({ water: d.water + 250 }) }, '+250 ml'), h('button', { class: 'btn', onclick: () => upd({ water: d.water + 500 }) }, '+500 ml'))),
    check(d.mobility, 'Rücken-Routine', MOBILITY.map((m) => m[0] + ' ' + m[1]).join(' · '), () => upd({ mobility: !d.mobility })),
    h('div', { class: 'sideQ' }, check(d.side, 'Nebenquest: ' + sq.text, 'Komfortzone oder Lernen', () => upd({ side: !d.side })),
      !d.side && !(lb.sideReroll[day] >= 1) ? h('button', { class: 'btn ghost small', title: 'Einmal pro Tag eine andere Nebenquest würfeln', onclick: () => { if (rerollSide(day)) rerender(); } }, '⟳ andere') : null),
    h('div', { class: 'quest counter' }, h('span', { class: 'qbox' }, d.meals ? String(d.meals) : ''), h('span', { class: 'ql' }, 'Essen eingetragen', h('small', {}, 'jede echte Mahlzeit zählt')), h('button', { class: 'btn ghost', onclick: () => upd({ meals: Math.max(0, d.meals - 1) }) }, '−'), h('button', { class: 'btn', onclick: () => upd({ meals: d.meals + 1 }) }, '+')),
    check(d.cook, 'Frisch gekocht', 'statt Fast Food oder Lieferdienst', () => upd({ cook: !d.cook })),
  ));
  // Haushalt + Karriere
  el.append(h('section', { class: 'card' },
    h('h4', {}, 'Haushalt ', h('small', {}, 'bis zu 3 zählen für XP')),
    h('div', { class: 'chips' }, HOUSE_TASKS.map(([id, l]) => { const on = d.house.includes(id); return h('button', { class: 'chip toggle' + (on ? ' on' : ''), onclick: () => upd({ house: on ? d.house.filter((x) => x !== id) : [...d.house, id] }) }, (on ? '✓ ' : '') + l); })),
    h('h4', {}, 'Karriere'),
    h('div', { class: 'quest counter' }, h('span', { class: 'qbox' }, d.apps ? String(d.apps) : ''), h('span', { class: 'ql' }, 'Bewerbungen verschickt'), h('button', { class: 'btn ghost', onclick: () => upd({ apps: Math.max(0, d.apps - 1) }) }, '−'), h('button', { class: 'btn', onclick: () => upd({ apps: d.apps + 1 }) }, '+')),
  ));
  // Was es bringt
  el.append(h('section', { class: 'card' }, h('h4', {}, 'Das bringt dieser Tag im Spiel'),
    xp.parts.length ? h('ul', { class: 'xpList' }, xp.parts.map(([l, n]) => h('li', {}, h('span', {}, l), h('b', {}, '+' + n + ' XP')))) : h('p', { class: 'mute' }, 'Noch nichts eingetragen. Jede Kleinigkeit zählt.'),
    h('p', { class: 'small' }, attrLine(attrPtsOfDay(d, lb)))));
}
function attrLine(p) {
  const names = { kra: 'Kraft', aus: 'Ausdauer', gei: 'Geist', vit: 'Vitalität' };
  const parts = Object.entries(p).filter(([, v]) => v > 0).map(([k, v]) => `${names[k]} +${v}`);
  return parts.length ? 'Fortschritt bei Grundwerten: ' + parts.join(', ') + ' Punkte.' : 'Grundwerte wachsen durch Training, Schritte, Nebenquests, Kochen, Wasser, Rücken-Routine und Haushalt.';
}

function training(el, rerender) {
  const lb = G.lb, pl = nextTraining(lb), wk = weekWorkouts(lb, day);
  const d = D(lb, day);
  el.append(h('div', { class: 'lbHead' }, daySelect(rerender), h('span', { class: 'pill' }, `Diese Woche: ${wk}/${LB_RULES.trainingsPerWeek}`)));
  // Wochenansicht (blau + Symbol, nie nur Farbe)
  const ws = weekStart(day);
  el.append(h('div', { class: 'week' }, Array.from({ length: 7 }, (_, i) => { const k = addDays(ws, i), dd = D(lb, k), n = dd.workouts.length; return h('div', { class: 'wd' + (n ? ' done' : '') + (k === dayKey() ? ' today' : ''), title: n ? dd.workouts.map((w) => w.type).join(', ') : 'kein Training' }, h('small', {}, fmtDay(k).slice(0, 2)), h('b', {}, n ? '★' : '·')); })));
  el.append(h('section', { class: 'card' },
    h('h4', {}, 'Nächstes Training: ' + pl.next.type), h('p', { class: 'mute small' }, pl.next.why + ` ${pl.sets} Durchgänge.`),
    h('ol', { class: 'exList' }, pl.next.list.map(([n, a]) => h('li', {}, h('span', {}, n), h('b', {}, a)))),
    h('button', { class: 'btn primary', onclick: () => { if (setDay(day, { workouts: [...d.workouts, { type: pl.next.type, at: Date.now() }] })) { sfx('level'); rerender(); } } }, `✓ „${pl.next.type}“ erledigt`)));
  el.append(h('section', { class: 'card' }, h('h4', {}, 'Anderes Training eintragen'),
    h('div', { class: 'chips' }, pl.all.map((p) => h('button', { class: 'chip', onclick: () => { if (setDay(day, { workouts: [...d.workouts, { type: p.type, at: Date.now() }] })) rerender(); } }, '+ ' + p.type))),
    d.workouts.length ? h('ul', { class: 'log' }, d.workouts.map((w, i) => h('li', {}, w.type, h('button', { class: 'btn ghost small', onclick: () => { setDay(day, { workouts: d.workouts.filter((_, j) => j !== i) }); rerender(); } }, 'Entfernen')))) : h('p', { class: 'mute small' }, 'An diesem Tag noch kein Training.')));
  el.append(h('p', { class: 'mute small' }, 'Ruhetage gehören dazu. 3 Trainings pro Woche sind das Ziel, mehr als 2 am Tag zählen nicht extra.'));
}

function werte(el) {
  const s = G.state || G.story;
  const t = totals(G.lb), sh = sheet(s), mp = mpInfo(s);
  const lv = sh.lv;
  el.append(h('section', { class: 'card' },
    h('h4', {}, `Level ${sh.level}`, s.sb && !s.sb.useReal ? h('small', {}, ' (Testwerte im Testgelände)') : null),
    h('div', { class: 'meter xp big' }, h('i', { style: { width: (lv.capped ? 100 : lv.into / lv.need * 100) + '%' } })),
    h('p', { class: 'small' }, lv.capped ? 'Level-Obergrenze dieser Phase erreicht.' : `${fmt(lv.into)} / ${fmt(lv.need)} XP bis Level ${sh.level + 1} · gesamt ${fmt(sh.xpTotal)} XP (Lifeboard ${fmt(t.xpLife)}, Abenteuer ${fmt(s.char.xpGame)})`),
    h('p', { class: 'small' }, `Bewegungspunkte: ${mp.balance === Infinity ? '∞' : mp.balance} MP verfügbar${mp.sandbox ? ' (Testgelände-Vorrat)' : ` · heute verdient: ${mp.today} · insgesamt verdient: ${mp.earned}`}`)));
  el.append(h('section', { class: 'card' }, h('h4', {}, 'Grundwerte ', h('small', {}, 'wachsen sanft durch echte Taten')),
    h('div', { class: 'attrs' }, ATTRS.map(([k, n, src]) => { const a = attrFromPts(t.pts[k]); const shown = sh.attrs[k]; return h('div', { class: 'attr' }, h('div', { class: 'an' }, h('b', {}, n), h('span', { class: 'av' }, shown)), h('div', { class: 'meter attr' }, h('i', { style: { width: (a.into / a.need * 100) + '%' } })), h('small', {}, `${a.into}/${a.need} Punkte bis ${a.lvl + 1} · ${src}`)); }))));
  el.append(h('section', { class: 'card' }, h('h4', {}, 'Kampfwerte ', h('small', {}, 'aus Level, Grundwerten und Ausrüstung')),
    h('div', { class: 'stats' }, [['Leben', sh.maxHp], ['Ausdauer', sh.maxSta], ['Mana', sh.maxMana], ['Angriff', sh.atk], ['Magie', sh.mag], ['Verteidigung', sh.def], ['Tempo', sh.spd]].map(([n, v]) => h('div', { class: 'stat' }, h('small', {}, n), h('b', {}, v))))));
  el.append(h('section', { class: 'card' }, h('h4', {}, 'Tracker-Werte ', h('small', {}, 'rollend wie im bisherigen Tracker, 0–100')),
    h('div', { class: 'tvals' }, trackerValues(G.lb).map((v) => h('div', { class: 'tv', title: v.t }, h('div', { class: 'tvn' }, h('span', {}, v.n), h('b', {}, v.v)), h('div', { class: 'meter tv' }, h('i', { style: { width: v.v + '%' } })), h('small', {}, v.t))))));
}

function verlauf(el, rerender) {
  const lb = G.lb;
  const rows = [];
  for (let i = 0; i < 14; i++) { const k = addDays(dayKey(), -i); if (k < lb.start) break; rows.push(k); }
  el.append(h('table', { class: 'hist' }, h('thead', {}, h('tr', {}, ['Tag', 'Schritte', 'MP', 'Wasser', 'Rücken', 'Neben', 'Essen', 'Gekocht', 'Haush.', 'Training', 'XP'].map((t) => h('th', {}, t)))),
    h('tbody', {}, rows.map((k) => { const d = D(lb, k); return h('tr', { onclick: () => { day = k; tab = 'heute'; rerender(); }, title: 'Klicken zum Bearbeiten' }, h('td', {}, fmtDay(k)), h('td', {}, fmt(d.steps)), h('td', {}, mpOfDay(d)), h('td', {}, (d.water / 1000).toFixed(1).replace('.', ',')), h('td', {}, d.mobility ? '✓' : '·'), h('td', {}, d.side ? '✓' : '·'), h('td', {}, d.meals || '·'), h('td', {}, d.cook ? '✓' : '·'), h('td', {}, d.house.length || '·'), h('td', {}, d.workouts.length ? '★' + d.workouts.length : '·'), h('td', {}, xpOfDay(d, lb).total)); }))));
  el.append(h('p', { class: 'mute small' }, `Lifeboard gestartet am ${fmtDay(lb.start)}. Frühere Tage zählen nicht. Tage lassen sich bis zu 14 Tage rückwirkend nachtragen.`));
}
