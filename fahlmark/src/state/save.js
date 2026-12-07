// Speichern in IndexedDB, getrennt nach Bereichen. Autosave immer aktiv.
// Schreibvorgänge laufen nacheinander; ein älterer Stand überschreibt nie einen neueren (rev-Prüfung).
import { G, SAVE_VERSION, newState, checkInvariants, BAG_SIZE } from './store.js';
import { newLifeboard } from './lifeboard.js';
import { on, emit } from '../core/events.js';
import { Items, Places } from '../data/registry.js';

const DB_NAME = 'fahlmark';
const STORES = ['meta', 'player', 'tiles', 'homestead', 'npcs', 'regrowth', 'progress', 'lifeboard'];
let db = null;
let chain = Promise.resolve();
const dirty = { story: false, sandbox: false, lb: false };
export const saveStatus = { last: 0, error: null, writes: 0 };

function openDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => { const d = r.result; for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Datenbank blockiert (anderer Tab offen?)'));
  });
}
const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const txDone = (t) => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abgebrochen')); });

function splitState(s) {
  return {
    meta: { slot: s.slot, rev: s.rev, version: s.version, savedAt: Date.now(), created: s.created, place: s.world.place },
    player: { char: s.char, inv: s.inv, codex: s.codex, sb: s.sb, time: s.time },
    tiles: { world: s.world, weather: s.weather, storage: s.storage },
    homestead: { homestead: s.homestead },
    npcs: { npcs: s.npcs },
    regrowth: { regrowth: s.regrowth },
    progress: { quests: s.quests, journal: s.journal, flags: s.flags },
  };
}
function joinState(parts) {
  const m = parts.meta;
  return {
    version: m.version, slot: m.slot, rev: m.rev, created: m.created,
    ...parts.player, ...parts.tiles, ...parts.homestead, ...parts.npcs, ...parts.regrowth, ...parts.progress,
  };
}

export async function initSave() {
  db = await openDb();
  const t = db.transaction(STORES, 'readonly');
  const get = (store, key) => reqP(t.objectStore(store).get(key));
  async function loadSlot(slot) {
    const meta = await get('meta', slot);
    if (!meta) return null;
    const parts = { meta };
    for (const s of STORES.slice(1, 7)) parts[s] = (await get(s, slot)) || {};
    return joinState(parts);
  }
  const [story, sandbox, lb] = await Promise.all([loadSlot('story'), loadSlot('sandbox'), get('lifeboard', 'main')]);
  G.story = repair(story, 'story');
  G.sandbox = repair(sandbox, 'sandbox');
  G.lb = lb && lb.days ? lb : newLifeboard();
  if (!lb) dirty.lb = true;
  if (!story) dirty.story = true;
}

// Fehlende Felder aus neueren Versionen ergänzen, kaputte Inhalte nicht still übernehmen
function repair(s, slot) {
  if (!s) return newState(slot);
  const base = newState(slot);
  for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
  for (const k of Object.keys(base.char)) if (s.char[k] === undefined) s.char[k] = base.char[k];
  for (const k of Object.keys(base.world)) if (s.world[k] === undefined) s.world[k] = base.world[k];
  if (!Array.isArray(s.inv?.slots) || s.inv.slots.length !== BAG_SIZE) s.inv = base.inv;
  const err = checkInvariants(s);
  if (err) { console.warn('[save] Spielstand ' + slot + ' ungültig (' + err + '), Inventar wird zurückgesetzt'); s.inv = base.inv; s.storage = {}; }
  return s;
}

function writeSlot(s) {
  const snap = JSON.parse(JSON.stringify(s));
  chain = chain.then(async () => {
    const t = db.transaction(STORES, 'readwrite');
    const done = txDone(t);
    const metaStore = t.objectStore('meta');
    const cur = await reqP(metaStore.get(snap.slot));
    if (cur && cur.rev > snap.rev) { t.abort(); await done.catch(() => {}); return 'stale'; }
    const parts = splitState(snap);
    for (const [store, val] of Object.entries(parts)) t.objectStore(store).put(val, snap.slot);
    await done;
    saveStatus.writes++;
    return 'ok';
  });
  return chain;
}
function writeLb(lb) {
  const snap = JSON.parse(JSON.stringify(lb));
  chain = chain.then(async () => {
    const t = db.transaction(['lifeboard'], 'readwrite');
    const done = txDone(t);
    const st = t.objectStore('lifeboard');
    const cur = await reqP(st.get('main'));
    if (cur && cur.rev > snap.rev) { t.abort(); await done.catch(() => {}); return 'stale'; }
    st.put(snap, 'main');
    await done;
    saveStatus.writes++;
    return 'ok';
  });
  return chain;
}

export async function flush(reason = '') {
  const jobs = [];
  if (dirty.story && G.story) { dirty.story = false; jobs.push(writeSlot(G.story)); }
  if (dirty.sandbox && G.sandbox) { dirty.sandbox = false; jobs.push(writeSlot(G.sandbox)); }
  if (dirty.lb && G.lb) { dirty.lb = false; jobs.push(writeLb(G.lb)); }
  if (!jobs.length) return;
  try {
    await Promise.all(jobs);
    saveStatus.last = Date.now(); saveStatus.error = null;
    emit('save:done', { reason });
  } catch (e) {
    console.error('[save]', e);
    saveStatus.error = String(e.message || e);
    dirty.story = dirty.sandbox = dirty.lb = true; // nochmal versuchen
    emit('save:error', { error: saveStatus.error });
  }
}

let debounce = null;
export function startAutosave() {
  on('state:changed', (p) => {
    dirty[p.slot] = true;
    if (p.minor) return; // Kleinkram kommt mit dem Intervall
    clearTimeout(debounce); debounce = setTimeout(() => flush('change'), 600);
  });
  on('lb:changed', () => { dirty.lb = true; clearTimeout(debounce); debounce = setTimeout(() => flush('lifeboard'), 400); });
  on('save:now', (r) => flush(r || 'now'));
  // Intervall: Zeit, Position, Wetter
  setInterval(() => { if (G.state && G.mode !== 'title') dirty[G.state.slot] = true; flush('interval'); }, 15000);
  // Beim Verlassen/Verstecken sofort speichern
  const leave = () => { if (G.state && G.mode !== 'title') dirty[G.state.slot] = true; flush('leave'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
  window.addEventListener('pagehide', leave);
  window.addEventListener('beforeunload', leave);
}
export function markDirty(slot) { dirty[slot] = true; }

// ---------- Export / Import ----------
export function exportSave() {
  return JSON.stringify({ format: 'fahlmark-save', version: SAVE_VERSION, exportedAt: new Date().toISOString(), story: G.story, lifeboard: G.lb }, null, 1);
}

export function validateImport(text) {
  let o;
  try { o = JSON.parse(text); } catch { return { ok: false, error: 'Die Datei ist kein gültiges JSON.' }; }
  if (!o || o.format !== 'fahlmark-save') return { ok: false, error: 'Das ist keine Fahlmark-Sicherung.' };
  if (o.version > SAVE_VERSION) return { ok: false, error: 'Die Sicherung stammt aus einer neueren Spielversion.' };
  const s = o.story, lb = o.lifeboard;
  if (!s || s.slot !== 'story' || !s.char || !s.inv || !s.world) return { ok: false, error: 'Der Spielstand fehlt oder ist unvollständig.' };
  if (!Array.isArray(s.inv.slots) || s.inv.slots.length !== BAG_SIZE) return { ok: false, error: 'Rucksack hat das falsche Format.' };
  for (const st of [...s.inv.slots, ...Object.values(s.storage || {}).flatMap((c) => c.slots || [])]) {
    if (st && (!Items.has(st.id) || !Number.isInteger(st.n) || st.n < 1)) return { ok: false, error: 'Unbekannter oder ungültiger Gegenstand: ' + (st && st.id) };
  }
  if (s.world.place && (!Places.has(s.world.place) || Places.get(s.world.place).sandbox)) return { ok: false, error: 'Unbekannter Ort im Spielstand.' };
  if (typeof s.char.gold !== 'number' || s.char.gold < 0) return { ok: false, error: 'Gold-Wert ungültig.' };
  if (!lb || typeof lb.days !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(lb.start || '')) return { ok: false, error: 'Lifeboard-Daten fehlen oder sind ungültig.' };
  for (const [k, d] of Object.entries(lb.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || typeof d !== 'object') return { ok: false, error: 'Ungültiger Lifeboard-Tag: ' + k };
    if (d.steps != null && (!Number.isFinite(d.steps) || d.steps < 0 || d.steps > 100000)) return { ok: false, error: 'Unplausible Schritte am ' + k };
  }
  const err = checkInvariants(repair(JSON.parse(JSON.stringify(s)), 'story'));
  if (err) return { ok: false, error: err };
  return { ok: true, data: o };
}

export async function applyImport(o) {
  const s = repair(o.story, 'story');
  s.rev = Math.max(s.rev || 0, (G.story?.rev || 0) + 1);
  const lb = o.lifeboard;
  lb.rev = Math.max(lb.rev || 0, (G.lb?.rev || 0) + 1);
  G.story = s; G.lb = lb;
  if (G.state && G.state.slot === 'story') G.state = s;
  dirty.story = true; dirty.lb = true;
  await flush('import');
}

export async function resetSlot(slot) {
  const s = newState(slot);
  s.rev = ((slot === 'story' ? G.story : G.sandbox)?.rev || 0) + 1;
  if (slot === 'story') G.story = s; else G.sandbox = s;
  dirty[slot] = true;
  await flush('reset');
  return s;
}
export async function resetLifeboard() {
  const lb = newLifeboard();
  lb.rev = (G.lb?.rev || 0) + 1;
  G.lb = lb; dirty.lb = true;
  await flush('reset-lb');
}
