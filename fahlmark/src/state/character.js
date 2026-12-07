// Charakterbogen: Level, Grundwerte und abgeleitete Kampfwerte.
// Story: Grundwerte kommen aus dem Lifeboard, XP = Lifeboard-XP + Spiel-XP.
// Testgelände: wahlweise echte Werte oder frei einstellbare Testwerte.
import { G } from './store.js';
import { totals, attrFromPts, levelFromXp, mpOfDay, D } from './lifeboard.js';
import { Items, Statuses } from '../data/registry.js';
import { dayKey } from '../core/util.js';
import { xpForNext } from '../data/lifeboard.js';

export function sheet(s = G.state) {
  const t = totals(G.lb);
  let attrs, lv, xpTotal;
  if (s.sb && !s.sb.useReal) {
    const o = s.sb.over;
    attrs = { kra: o.kra, aus: o.aus, gei: o.gei, vit: o.vit };
    lv = { level: o.level, into: 0, need: xpForNext(o.level), capped: false };
    xpTotal = 0;
  } else {
    attrs = {};
    for (const a of ['kra', 'aus', 'gei', 'vit']) attrs[a] = attrFromPts(t.pts[a]).lvl;
    xpTotal = t.xpLife + s.char.xpGame;
    lv = levelFromXp(xpTotal);
  }
  const eq = s.char.equip;
  const bonus = (k) => Object.values(eq).reduce((a, e) => a + (e ? Items.get(e.id).equip?.[k] || 0 : 0), 0);
  const L = lv.level;
  const d = {
    level: L, lv, xpTotal, attrs, pts: t.pts,
    maxHp: 40 + 6 * attrs.vit + 4 * (L - 1),
    maxSta: 30 + 4 * attrs.aus + 2 * (L - 1),
    maxMana: 12 + 4 * attrs.gei + 2 * (L - 1),
    atk: 4 + 2 * attrs.kra + bonus('atk') + Math.floor(L / 3),
    def: bonus('def') + Math.floor(attrs.vit / 2),
    spd: 5 + Math.floor(attrs.aus / 2) + bonus('spd'),
    mag: 3 + 2 * attrs.gei + Math.floor(L / 3),
  };
  return d;
}

// Bewegungspunkte (MP) für Kachel-Reisen
export function mpInfo(s = G.state) {
  if (s.sb) return { balance: s.sb.infiniteMP ? Infinity : s.sb.mp, sandbox: true, infinite: s.sb.infiniteMP };
  const t = totals(G.lb);
  const today = mpOfDay(D(G.lb, dayKey()));
  return { balance: Math.max(0, t.mpEarned - s.world.mpSpent), earned: t.mpEarned, today, sandbox: false };
}

// HP/Ausdauer/Mana auf gültige Grenzen bringen (z. B. nach Level-Up oder Laden)
export function normalizeVitals(s) {
  const d = sheet(s);
  const c = s.char;
  if (c.hp == null) c.hp = d.maxHp;
  if (c.sta == null) c.sta = d.maxSta;
  if (c.mana == null) c.mana = d.maxMana;
  c.hp = Math.max(0, Math.min(d.maxHp, c.hp));
  c.sta = Math.max(0, Math.min(d.maxSta, c.sta));
  c.mana = Math.max(0, Math.min(d.maxMana, c.mana));
  c.statuses = (c.statuses || []).filter((x) => Statuses.has(x.id));
  return d;
}

export function hasStatus(s, id) { return s.char.statuses.some((x) => x.id === id); }
export function setWorldStatus(s, id, on, minutes = null) {
  const i = s.char.statuses.findIndex((x) => x.id === id);
  if (on && i < 0) s.char.statuses.push({ id, until: minutes != null ? s.time.minutes + minutes : null });
  if (!on && i >= 0) s.char.statuses.splice(i, 1);
}
