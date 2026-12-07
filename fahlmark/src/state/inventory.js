// Inventar-Operationen. Alle Funktionen arbeiten auf einem Entwurf innerhalb von tx().
// Bei Fehlern wird TxError geworfen, dann verwirft tx() alles.
import { Items } from '../data/registry.js';
import { TxError, CHEST_SIZE } from './store.js';

export function bagOf(s, ref) {
  if (ref === 'inv') return s.inv.slots;
  if (!s.storage[ref]) s.storage[ref] = { slots: new Array(CHEST_SIZE).fill(null) };
  return s.storage[ref].slots;
}

export function count(s, id, ref = 'inv') {
  return bagOf(s, ref).reduce((a, st) => a + (st && st.id === id ? st.n : 0), 0);
}

// Legt n Stück ab. strict: wenn nicht alles passt → Fehler. Gibt Rest zurück.
export function add(s, id, n, { ref = 'inv', strict = true, dur } = {}) {
  const it = Items.get(id);
  const slots = bagOf(s, ref);
  let left = n;
  if (it.stack > 1) {
    for (const st of slots) {
      if (left <= 0) break;
      if (st && st.id === id && st.n < it.stack) { const k = Math.min(left, it.stack - st.n); st.n += k; left -= k; }
    }
  }
  for (let i = 0; i < slots.length && left > 0; i++) {
    if (slots[i] === null) {
      const k = Math.min(left, it.stack);
      slots[i] = { id, n: k };
      if (dur != null || it.durability) slots[i].dur = dur ?? it.durability;
      left -= k;
    }
  }
  if (left > 0 && strict) throw new TxError('Kein Platz im ' + (ref === 'inv' ? 'Rucksack' : 'Lager') + '.');
  if (left < n) { if (!s.codex.items[id]) s.flags.codexNew = true; s.codex.items[id] = true; }
  return left;
}

export function remove(s, id, n, ref = 'inv') {
  if (count(s, id, ref) < n) throw new TxError('Nicht genug ' + Items.get(id).name + '.');
  const slots = bagOf(s, ref);
  let left = n;
  for (let i = slots.length - 1; i >= 0 && left > 0; i--) {
    const st = slots[i];
    if (st && st.id === id) { const k = Math.min(left, st.n); st.n -= k; left -= k; if (st.n === 0) slots[i] = null; }
  }
}

// Verschieben/Tauschen/Zusammenlegen zwischen zwei Plätzen (auch zwischen Rucksack und Truhe)
export function move(s, from, to, n = null) {
  const A = bagOf(s, from.bag), B = bagOf(s, to.bag);
  const a = A[from.i], b = B[to.i];
  if (!a) throw new TxError('Da liegt nichts.');
  if (from.bag === to.bag && from.i === to.i) return;
  const amt = n == null ? a.n : n;
  if (amt < 1 || amt > a.n) throw new TxError('Ungültige Menge.');
  const it = Items.get(a.id);
  if (!b) {
    B[to.i] = { ...a, n: amt };
    a.n -= amt; if (a.n === 0) A[from.i] = null;
  } else if (b.id === a.id && it.stack > 1) {
    const k = Math.min(amt, it.stack - b.n);
    if (k <= 0) throw new TxError('Der Stapel ist voll.');
    b.n += k; a.n -= k; if (a.n === 0) A[from.i] = null;
  } else {
    if (amt !== a.n) throw new TxError('Zum Tauschen den ganzen Stapel ziehen.');
    A[from.i] = b; B[to.i] = a;
  }
}

export function split(s, ref, i) {
  const slots = bagOf(s, ref);
  const st = slots[i];
  if (!st || st.n < 2) throw new TxError('Nichts zum Teilen.');
  const j = slots.indexOf(null);
  if (j < 0) throw new TxError('Kein freier Platz zum Teilen.');
  const half = Math.floor(st.n / 2);
  st.n -= half; slots[j] = { id: st.id, n: half };
}

export function sort(s, ref = 'inv') {
  const slots = bagOf(s, ref);
  const items = slots.filter(Boolean);
  // zuerst zusammenlegen
  const merged = [];
  for (const st of items) {
    const it = Items.get(st.id);
    const m = it.stack > 1 && st.dur == null ? merged.find((x) => x.id === st.id && x.n < it.stack && x.dur == null) : null;
    if (m) { const k = Math.min(st.n, it.stack - m.n); m.n += k; if (st.n - k > 0) merged.push({ ...st, n: st.n - k }); }
    else merged.push({ ...st });
  }
  const order = ['weapon', 'armor', 'trinket', 'light', 'tool', 'potion', 'food', 'ingredient', 'material', 'loot', 'quest'];
  merged.sort((x, y) => order.indexOf(Items.get(x.id).cat) - order.indexOf(Items.get(y.id).cat) || Items.get(x.id).name.localeCompare(Items.get(y.id).name));
  for (let i = 0; i < slots.length; i++) slots[i] = merged[i] || null;
}

export function drop(s, ref, i, n) {
  const slots = bagOf(s, ref);
  const st = slots[i];
  if (!st) throw new TxError('Da liegt nichts.');
  const k = n ?? st.n;
  st.n -= k; if (st.n <= 0) slots[i] = null;
}

export function equipFromBag(s, i) {
  const slots = s.inv.slots;
  const st = slots[i];
  if (!st) throw new TxError('Da liegt nichts.');
  const it = Items.get(st.id);
  if (!it.equip) throw new TxError(it.name + ' kann man nicht ausrüsten.');
  const slot = it.equip.slot;
  const cur = s.char.equip[slot];
  const one = { id: st.id, dur: st.dur ?? it.durability ?? null };
  if (st.n > 1) { st.n -= 1; } else slots[i] = null;
  s.char.equip[slot] = one;
  if (slot === 'licht') { s.char.lightOn = true; s.char.lightBurn = 0; }
  if (cur) add(s, cur.id, 1, { dur: cur.dur ?? undefined });
}

export function unequip(s, slot) {
  const cur = s.char.equip[slot];
  if (!cur) throw new TxError('Nichts ausgerüstet.');
  s.char.equip[slot] = null;
  add(s, cur.id, 1, { dur: cur.dur ?? undefined });
}
