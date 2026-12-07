// Rundenkampf-Logik (Pokémon-/PS1-JRPG-Stil). Reine Regeln, keine Darstellung.
import { Enemies, Skills, Statuses, Encounters, LootTables, Items } from '../data/registry.js';
import { HERO_SKILLS } from '../data/combat.js';
import { rnd, rint, weighted } from '../core/rng.js';
import { clamp } from '../core/util.js';

export function createBattle(encId, hero, opts = {}) {
  const E = Encounters.get(encId);
  const units = [{ uid: 'hero', side: 'hero', name: hero.name, ...hero, statuses: [], alive: true }];
  E.enemies.forEach((eid, i) => {
    const d = Enemies.get(eid);
    const sameBefore = E.enemies.slice(0, i).filter((x) => x === eid).length;
    const total = E.enemies.filter((x) => x === eid).length;
    units.push({ uid: 'e' + i, side: 'enemy', eid, art: d.art, name: d.name + (total > 1 ? ' ' + 'ABCD'[sameBefore] : ''), hp: d.hp, maxHp: d.hp, sta: 0, maxSta: 0, mana: 0, maxMana: 0, atk: d.atk, def: d.def, spd: d.spd, mag: d.atk, statuses: [], alive: true, slot: i });
  });
  const b = { enc: encId, bg: E.bg, title: E.name, units, round: 0, order: [], turn: -1, phase: 'intro', log: [], darkHero: !!opts.dark, sandbox: !!opts.sandbox, canFlee: E.enemies.every((e) => Enemies.get(e).fleeOk) };
  return b;
}

export const unit = (b, uid) => b.units.find((u) => u.uid === uid);
export const heroUnit = (b) => b.units[0];
export const aliveEnemies = (b) => b.units.filter((u) => u.side === 'enemy' && u.alive);

export function newRound(b) {
  b.round++;
  const init = b.units.filter((u) => u.alive).map((u) => ({ u, v: u.spd + rint(0, 3) + (u.side === 'hero' ? 0.5 : 0) }));
  init.sort((a, c) => c.v - a.v);
  b.order = init.map((x) => x.u.uid);
  b.turn = -1;
}

// Nächster Zug: gibt die Einheit zurück, die jetzt dran ist (Statuswirkungen inklusive)
export function nextTurn(b) {
  for (let guard = 0; guard < 50; guard++) {
    b.turn++;
    if (b.turn >= b.order.length) newRound(b), (b.turn = 0);
    const u = unit(b, b.order[b.turn]);
    if (!u || !u.alive) continue;
    const ev = startOfTurn(b, u);
    const res = checkEnd(b);
    if (res) return { u, ev, end: res };
    if (ev.skip || !u.alive) { if (ev.list.length) return { u, ev, skipped: true }; continue; }
    return { u, ev };
  }
  return { end: 'lost' };
}

function startOfTurn(b, u) {
  const list = [];
  let skip = false;
  for (const st of [...u.statuses]) {
    const S = Statuses.get(st.id);
    if (S.dot) { const dmg = S.dot; u.hp = Math.max(0, u.hp - dmg); list.push({ kind: 'dot', uid: u.uid, dmg, status: st.id }); }
    if (S.skip) { skip = true; list.push({ kind: 'skip', uid: u.uid, status: st.id }); }
    st.turns--;
    if (st.turns <= 0) { u.statuses.splice(u.statuses.indexOf(st), 1); list.push({ kind: 'expire', uid: u.uid, status: st.id }); }
  }
  if (u.hp <= 0) { u.alive = false; list.push({ kind: 'down', uid: u.uid }); }
  if (u.side === 'hero' && u.alive) u.sta = Math.min(u.maxSta, u.sta + 3);
  return { list, skip };
}

const has = (u, id) => u.statuses.some((s) => s.id === id);
function addStatus(u, id) {
  const S = Statuses.get(id);
  const cur = u.statuses.find((s) => s.id === id);
  if (cur) cur.turns = Math.max(cur.turns, S.turns); else u.statuses.push({ id, turns: S.turns });
}
function defOf(u) { return u.def + u.statuses.reduce((a, s) => a + (Statuses.get(s.id).def || 0), 0); }
function atkMul(u) { return u.statuses.reduce((a, s) => a * (Statuses.get(s.id).atkMul || 1), 1); }

function strike(b, src, tgt, sk) {
  const ev = { kind: 'hit', src: src.uid, tgt: tgt.uid, skill: sk?.id || 'angriff' };
  let miss = 0.05 + (src.side === 'hero' && b.darkHero ? 0.15 : 0);
  if (rnd() < miss) { ev.miss = true; return [ev]; }
  const mult = sk?.mult ?? 1;
  const magic = sk?.kind === 'magic';
  const base = (magic ? src.mag : src.atk) * mult * atkMul(src);
  const def = defOf(tgt) * 0.6 * (1 - (sk?.ignoreDef || 0));
  let dmg = Math.max(1, Math.round(base * (0.85 + rnd() * 0.3) - def));
  if (rnd() < 0.06) { dmg = Math.round(dmg * 1.5); ev.crit = true; }
  tgt.hp = Math.max(0, tgt.hp - dmg);
  ev.dmg = dmg; ev.magic = magic;
  const out = [ev];
  if (sk?.apply && tgt.hp > 0 && rnd() < sk.apply.chance) { addStatus(tgt, sk.apply.id); out.push({ kind: 'status', uid: tgt.uid, status: sk.apply.id }); }
  if (tgt.hp <= 0) { tgt.alive = false; out.push({ kind: 'down', uid: tgt.uid }); }
  return out;
}

export function canUseSkill(hero, id) {
  const sk = Skills.get(id);
  return (sk.cost.sta || 0) <= hero.sta && (sk.cost.mana || 0) <= hero.mana;
}
export const heroSkills = () => HERO_SKILLS.map((id) => Skills.get(id));

// Aktion des Helden. Items laufen über useItem (atomar im Inventar), hier nur die Wirkung.
export function heroAct(b, a) {
  const h = heroUnit(b);
  if (a.type === 'attack') { const t = unit(b, a.target); if (!t || !t.alive) return { error: 'Ziel ungültig' }; return { events: strike(b, h, t, null) }; }
  if (a.type === 'skill') {
    const sk = Skills.get(a.id);
    if (!canUseSkill(h, a.id)) return { error: 'Nicht genug ' + (sk.cost.sta ? 'Ausdauer' : 'Mana') + '.' };
    h.sta -= sk.cost.sta || 0; h.mana -= sk.cost.mana || 0;
    if (sk.target === 'self') {
      const ev = [{ kind: 'self', uid: 'hero', skill: sk.id }];
      if (sk.apply) { addStatus(h, sk.apply.id); ev.push({ kind: 'status', uid: 'hero', status: sk.apply.id }); }
      if (sk.restore) {
        const hp = Math.min(h.maxHp - h.hp, sk.restore.hp || 0), sta = Math.min(h.maxSta - h.sta, sk.restore.sta || 0);
        h.hp += hp; h.sta += sta; ev.push({ kind: 'heal', uid: 'hero', hp, sta });
      }
      return { events: ev };
    }
    const t = unit(b, a.target); if (!t || !t.alive) return { error: 'Ziel ungültig' };
    return { events: strike(b, h, t, sk) };
  }
  if (a.type === 'itemEffect') {
    const use = a.use, ev = [];
    if (use.hp || use.mana || use.stamina) {
      const hp = Math.min(h.maxHp - h.hp, use.hp || 0), mana = Math.min(h.maxMana - h.mana, use.mana || 0), sta = Math.min(h.maxSta - h.sta, use.stamina || 0);
      h.hp += hp; h.mana += mana; h.sta += sta; ev.push({ kind: 'heal', uid: 'hero', hp, mana, sta });
    }
    if (use.buff && use.buff.turns) { addStatus(h, use.buff.id); ev.push({ kind: 'status', uid: 'hero', status: use.buff.id }); }
    return { events: ev };
  }
  if (a.type === 'flee') {
    const en = aliveEnemies(b);
    const avg = en.reduce((s, u) => s + u.spd, 0) / Math.max(1, en.length);
    const chance = b.canFlee ? clamp(0.45 + (h.spd - avg) * 0.05, 0.15, 0.9) : 0;
    const ok = rnd() < chance;
    return { events: [{ kind: 'flee', ok, chance }], fled: ok };
  }
  return { error: 'Unbekannte Aktion' };
}
export function fleeChance(b) {
  const h = heroUnit(b), en = aliveEnemies(b);
  const avg = en.reduce((s, u) => s + u.spd, 0) / Math.max(1, en.length);
  return b.canFlee ? clamp(0.45 + (h.spd - avg) * 0.05, 0.15, 0.9) : 0;
}

export function enemyAct(b, u) {
  const d = Enemies.get(u.eid);
  const pick = weighted(d.skills.map(([id, w]) => ({ id, w }))).id;
  return { events: strike(b, u, heroUnit(b), Skills.get(pick)), skill: pick };
}

export function checkEnd(b) {
  if (!heroUnit(b).alive || heroUnit(b).hp <= 0) return 'lost';
  if (!aliveEnemies(b).length) return 'won';
  return null;
}

export function rollRewards(b) {
  let xp = 0, gold = 0;
  const items = [];
  for (const u of b.units) {
    if (u.side !== 'enemy') continue;
    const d = Enemies.get(u.eid);
    xp += d.xp; gold += rint(d.gold[0], d.gold[1]);
    const lt = LootTables.get(d.loot);
    for (const r of lt.rolls) if (rnd() < r.chance) items.push({ id: r.item, n: rint(r.n[0], r.n[1]) });
  }
  // gleiche zusammenfassen
  const merged = [];
  for (const it of items) { const m = merged.find((x) => x.id === it.id); if (m) m.n += it.n; else merged.push({ ...it }); }
  return { xp, gold, items: merged.filter((x) => Items.has(x.id)) };
}
export { has as hasStatusB };
