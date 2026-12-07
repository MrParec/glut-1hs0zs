// Lifeboard: echte Tagesdaten (Umbau des bisherigen Trackers, frischer Start).
// Tages-Datensatz kompatibel zum alten Tracker: steps, water, mobility, side, workouts[], meals, cook, house[], apps
import { dayKey, addDays, weekStart, clamp } from '../core/util.js';
import { emit } from '../core/events.js';
import { LB_RULES, LB_XP, xpForNext, ATTR_BASE, attrCost, TRAININGS, LEVEL_CAP_PHASE1 } from '../data/lifeboard.js';
import { SideQuests } from '../data/registry.js';
import { G } from './store.js';

export function newLifeboard() {
  return { version: 1, rev: 0, start: dayKey(), days: {}, sideReroll: {}, settings: { stepGoal: LB_RULES.stepGoal, waterGoal: LB_RULES.waterGoal } };
}

export function emptyDay() {
  return { steps: 0, water: 0, mobility: false, side: false, meals: 0, cook: false, house: [], workouts: [], apps: 0 };
}
export const D = (lb, k) => ({ ...emptyDay(), ...(lb.days[k] || {}) });

// Änderung an einem Tag (atomar: erst validieren, dann schreiben)
export function setDay(k, patch) {
  const lb = G.lb;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return false;
  if (k > dayKey()) return false; // keine Zukunft
  const next = { ...D(lb, k), ...patch };
  next.steps = clamp(Math.round(Number(next.steps) || 0), 0, 100000);
  next.water = clamp(Math.round(Number(next.water) || 0), 0, 10000);
  next.meals = clamp(Math.round(Number(next.meals) || 0), 0, 10);
  next.apps = clamp(Math.round(Number(next.apps) || 0), 0, 50);
  next.workouts = (next.workouts || []).slice(0, 5);
  lb.days[k] = next;
  lb.rev++;
  emit('lb:changed', { day: k });
  return true;
}

// ---------- Ableitungen ----------
export function mpOfDay(d) {
  const base = Math.min(Math.floor((d.steps || 0) / LB_RULES.stepsPerMP), LB_RULES.mpDailyCap);
  return base + ((d.steps || 0) >= LB_RULES.mpOverBonusAt ? LB_RULES.mpOverBonus : 0);
}

export function xpOfDay(d, lb) {
  const X = LB_XP, goal = lb.settings.stepGoal;
  const parts = [];
  const add = (n, label) => { if (n > 0) parts.push([label, n]); };
  if (d.steps >= goal) {
    add(X.stepGoal, 'Schrittziel');
    add(Math.min(Math.floor((d.steps - goal) / 1000) * X.stepExtraPer1000, X.stepExtraMax), 'Extra-Schritte');
  }
  if (d.water >= lb.settings.waterGoal) add(X.water, 'Wasser');
  if (d.mobility) add(X.mobility, 'Rücken-Routine');
  if (d.side) add(X.side, 'Nebenquest');
  add(Math.min(d.meals, X.mealMax) * X.meal, 'Essen eingetragen');
  if (d.cook) add(X.cook, 'Frisch gekocht');
  add(Math.min(d.house.length, X.houseMax) * X.house, 'Haushalt');
  add(Math.min(d.workouts.length, X.trainingMax) * X.training, 'Training');
  add(Math.min(d.apps, X.appMax) * X.app, 'Bewerbungen');
  return { total: parts.reduce((a, p) => a + p[1], 0), parts };
}

// Punkte für Grundwerte aus einem Tag
export function attrPtsOfDay(d, lb) {
  return {
    kra: Math.min(d.workouts.length, 2) * 10,
    aus: Math.min(Math.floor(d.steps / 1000), 15),
    gei: (d.side ? 6 : 0) + Math.min(d.apps, 4),
    vit: (d.cook ? 4 : 0) + (d.water >= lb.settings.waterGoal ? 3 : 0) + (d.mobility ? 4 : 0) + Math.min(d.house.length, 3) * 2 + Math.min(d.meals, 2),
  };
}

export function totals(lb = G.lb) {
  let mp = 0, xp = 0;
  const pts = { kra: 0, aus: 0, gei: 0, vit: 0 };
  for (const k of Object.keys(lb.days)) {
    if (k < lb.start) continue;
    const d = D(lb, k);
    mp += mpOfDay(d);
    xp += xpOfDay(d, lb).total;
    const p = attrPtsOfDay(d, lb);
    for (const a in pts) pts[a] += p[a];
  }
  return { mpEarned: mp, xpLife: xp, pts };
}

export function attrFromPts(p) {
  let lvl = ATTR_BASE, rest = p;
  while (rest >= attrCost(lvl)) { rest -= attrCost(lvl); lvl++; }
  return { lvl, into: rest, need: attrCost(lvl) };
}

export function levelFromXp(xp) {
  let L = 1, rest = xp;
  while (L < LEVEL_CAP_PHASE1 && rest >= xpForNext(L)) { rest -= xpForNext(L); L++; }
  return { level: L, into: rest, need: xpForNext(L), capped: L >= LEVEL_CAP_PHASE1 };
}

// Wöchentliche Trainings
export function weekWorkouts(lb, k = dayKey()) {
  const ws = weekStart(k);
  let n = 0;
  for (let i = 0; i < 7; i++) n += D(lb, addDays(ws, i)).workouts.length;
  return n;
}
export function workoutsTotal(lb) { return Object.keys(lb.days).filter((k) => k >= lb.start).reduce((a, k) => a + D(lb, k).workouts.length, 0); }
export function nextTraining(lb) {
  const n = workoutsTotal(lb), t = Math.floor(n / 4);
  const r = (b) => b + 2 * t + '×', s = (b) => (b + 5 * t) + ' s';
  const runs = Object.values(lb.days).reduce((a, d) => a + (d.workouts || []).filter((w) => w.type === 'Laufen').length, 0);
  const P = TRAININGS.map((p) => ({ ...p, list: p.ex(r, s, runs) }));
  return { next: P[n % 3], all: P, sets: n < 6 ? 2 : 3, n };
}

// Tagesnebenquest: deterministisch pro Tag, einmal neu würfelbar
export function sideQuestOf(lb, k) {
  const ids = SideQuests.ids();
  let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const off = lb.sideReroll[k] || 0;
  return SideQuests.get(ids[(h + off * 7) % ids.length]);
}
export function rerollSide(k) {
  const lb = G.lb;
  if ((lb.sideReroll[k] || 0) >= 1) return false;
  lb.sideReroll[k] = 1; lb.rev++;
  emit('lb:changed', { day: k });
  return true;
}

// Rollende Tracker-Werte (0–100) wie im bisherigen Tracker
export function trackerValues(lb = G.lb) {
  const today = dayKey();
  const lastN = (n) => Array.from({ length: n }, (_, i) => addDays(today, -i)).filter((k) => k >= lb.start);
  const l7 = lastN(7), l14 = lastN(14), l28 = lastN(28);
  const n7 = l7.length || 1;
  const avgSteps = l7.reduce((a, k) => a + D(lb, k).steps, 0) / n7;
  const w28 = l28.reduce((a, k) => a + D(lb, k).workouts.length, 0);
  const avgWater = l7.reduce((a, k) => a + D(lb, k).water, 0) / n7;
  const q = (d) => (d.steps >= lb.settings.stepGoal) + (d.water >= lb.settings.waterGoal) + d.mobility + d.side;
  const qr = l14.length ? l14.reduce((a, k) => a + q(D(lb, k)), 0) / (l14.length * 4) : 0;
  const cook14 = l14.reduce((a, k) => a + (D(lb, k).cook ? 1 : 0), 0);
  const apps14 = l14.reduce((a, k) => a + D(lb, k).apps, 0);
  const c = (v) => Math.max(0, Math.min(100, Math.round(v)));
  return [
    { n: 'Ausdauer', v: c(avgSteps / 100), t: 'Ø ' + Math.round(avgSteps).toLocaleString('de-DE') + ' Schritte, 7 Tage' },
    { n: 'Kraft', v: c(w28 / 12 * 100), t: w28 + ' von 12 Trainings in 28 Tagen' },
    { n: 'Hydration', v: c(avgWater / lb.settings.waterGoal * 100), t: 'Ø ' + (avgWater / 1000).toFixed(1).replace('.', ',') + ' l pro Tag' },
    { n: 'Disziplin', v: c(qr * 100), t: Math.round(qr * 100) + ' % der Tagesquests, 14 Tage' },
    { n: 'Körper', v: c(cook14 / 10 * 100), t: cook14 + '× frisch gekocht in 14 Tagen' },
    { n: 'Karriere', v: c(apps14 / 10 * 100), t: apps14 + ' Bewerbungen in 14 Tagen' },
  ];
}
