// Zufall: Math.random reicht fürs Spiel; über setSeed lassen sich Tests deterministisch machen.
let seeded = null;
export function setSeed(s) {
  if (s == null) { seeded = null; return; }
  let a = s >>> 0;
  seeded = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rnd = () => (seeded ? seeded() : Math.random());
export const rint = (a, b) => a + Math.floor(rnd() * (b - a + 1));
export const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
export function weighted(entries) {
  // entries: [{w, ...}]
  const sum = entries.reduce((s, e) => s + e.w, 0);
  let r = rnd() * sum;
  for (const e of entries) { if ((r -= e.w) < 0) return e; }
  return entries[entries.length - 1];
}
