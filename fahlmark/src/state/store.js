// Zentraler Spielzustand + atomare Transaktionen.
import { deepClone } from '../core/util.js';
import { emit } from '../core/events.js';
import { dayKey } from '../core/util.js';

export const SAVE_VERSION = 1;
export const BAG_SIZE = 24;
export const CHEST_SIZE = 20;

// G hält die aktiven Zustände. Module lesen immer G.state (nie eine alte Referenz merken).
export const G = {
  story: null,      // Story-Spielstand
  sandbox: null,    // Testgelände-Spielstand (komplett getrennt)
  state: null,      // aktiver Spielstand (story oder sandbox)
  lb: null,         // Lifeboard (echte Tagesdaten, gehört keinem Spielstand)
  mode: 'title',    // title | world | combat
  paused: false,
};

export function newState(slot) {
  const sand = slot === 'sandbox';
  return {
    version: SAVE_VERSION, slot, rev: 0, created: Date.now(),
    char: { name: 'Wanderer', xpGame: 0, gold: sand ? 50 : 0, hp: null, sta: null, mana: null,
      statuses: [], equip: { waffe: { id: 'schwert_rost', dur: 80 }, ruestung: null, licht: null, schmuck: null }, lightOn: true, lightBurn: 0 },
    inv: { slots: startBag(sand) },
    storage: {},
    world: { place: sand ? 'test_wiese' : null, x: null, y: null, dir: 'down', visited: {}, mpSpent: 0, lastSafe: null, seenBanner: {} },
    time: { minutes: 8 * 60 + 30, speed: 1, locked: false },
    weather: { mild: { kind: 'klar', left: 120 }, alpin: { kind: 'schnee', left: 90 }, forced: null, snow: { mild: 0, alpin: 0.6 }, wet: { mild: 0, alpin: 0 } },
    npcs: {},
    quests: {},
    journal: [],
    codex: { items: {} },
    flags: {},
    homestead: {}, // Phase 4
    regrowth: {},  // Phase 3
    sb: sand ? { infiniteMP: false, mp: 10, god: false, useReal: true, over: { level: 5, kra: 5, aus: 5, gei: 5, vit: 5 } } : null,
  };
}

function startBag(sand) {
  const s = new Array(BAG_SIZE).fill(null);
  const put = (i, id, n) => { s[i] = { id, n }; };
  put(0, 'heiltrank', 2); put(1, 'brot', 3); put(2, 'fackel', 2);
  if (sand) { put(3, 'manatrank', 2); put(4, 'laterne', 1); put(5, 'mutwasser', 1); put(6, 'eintopf', 2); }
  return s;
}

export class TxError extends Error {}

// Atomare Transaktion auf dem aktiven Spielstand: Kopie ändern, prüfen, dann übernehmen.
// Wirft fn oder schlägt die Prüfung fehl, bleibt der Zustand unverändert.
export function tx(label, fn, { state = G.state, silent = false } = {}) {
  const draft = deepClone(state);
  let result;
  try {
    result = fn(draft);
    const err = checkInvariants(draft);
    if (err) throw new TxError(err);
  } catch (e) {
    if (!(e instanceof TxError)) console.error('[tx]', label, e);
    return { ok: false, error: e.message || String(e) };
  }
  draft.rev = (state.rev || 0) + 1;
  replaceState(state, draft);
  if (!silent) emit('state:changed', { label, slot: draft.slot });
  return { ok: true, result };
}

function replaceState(old, draft) {
  if (G.story === old) G.story = draft;
  if (G.sandbox === old) G.sandbox = draft;
  if (G.state === old) G.state = draft;
}

// Kleine Änderungen ohne Inventarbezug (Position, Zeit) dürfen direkt geschrieben werden
export function touch(label) { G.state.rev = (G.state.rev || 0) + 1; emit('state:changed', { label, slot: G.state.slot, minor: true }); }

import { Items } from '../data/registry.js';
export function checkInvariants(s) {
  if (!Number.isFinite(s.char.gold) || s.char.gold < 0) return 'Nicht genug Gold.';
  const bags = [s.inv.slots, ...Object.values(s.storage).map((c) => c.slots)];
  for (const slots of bags) {
    for (const st of slots) {
      if (st === null) continue;
      if (!Items.has(st.id)) return 'Unbekannter Gegenstand: ' + st.id;
      const it = Items.get(st.id);
      if (!Number.isInteger(st.n) || st.n < 1 || st.n > it.stack) return 'Ungültige Menge bei ' + it.name;
    }
  }
  for (const [slot, e] of Object.entries(s.char.equip)) {
    if (!e) continue;
    if (!Items.has(e.id) || Items.get(e.id).equip?.slot !== slot) return 'Ungültige Ausrüstung in ' + slot;
  }
  if (s.world.mpSpent < 0) return 'MP-Fehler';
  if (s.sb && s.sb.mp < 0) return 'Nicht genug MP.';
  return null;
}

export function addJournal(s, text) {
  s.journal.push({ at: Date.now(), day: dayKey(), gm: s.time.minutes, text });
  if (s.journal.length > 300) s.journal.splice(0, s.journal.length - 300);
}
