// Ereignisbus ohne Endlosschleifen: Ereignisse, die während einer Auslieferung
// entstehen, werden in eine Warteschlange gestellt und danach abgearbeitet.
// Eine Tiefengrenze verhindert Ping-Pong zwischen Systemen.
const handlers = new Map();
const queue = [];
let dispatching = false;
const MAX_PER_FLUSH = 500;

export function on(type, fn) {
  if (!handlers.has(type)) handlers.set(type, new Set());
  handlers.get(type).add(fn);
  return () => handlers.get(type).delete(fn);
}

export function emit(type, payload) {
  queue.push([type, payload]);
  if (dispatching) return;
  dispatching = true;
  let n = 0;
  try {
    while (queue.length) {
      if (++n > MAX_PER_FLUSH) {
        console.error('[events] Abbruch: zu viele Folge-Ereignisse, letzte:', queue[0][0]);
        queue.length = 0;
        break;
      }
      const [t, p] = queue.shift();
      const set = handlers.get(t);
      if (!set) continue;
      for (const fn of [...set]) {
        try { fn(p); } catch (e) { console.error('[events] Fehler in Handler für', t, e); }
      }
    }
  } finally {
    dispatching = false;
  }
}
