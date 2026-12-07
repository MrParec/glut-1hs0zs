// 32×32-Pixel-Ikonen, im Code gemalt (keine Emojis, keine fremden Assets).
import { Painter, hex, shade, mixc } from './pixel.js';
import { Items } from '../data/registry.js';
import { hash2 } from '../core/util.js';

const OUT = [24, 18, 24];
const cache = new Map();

const P = {
  log(p) {
    const bark = [104, 70, 42], light = [168, 124, 80], ring = [196, 156, 104];
    for (let x = 5; x <= 24; x++) for (let y = 12; y <= 22; y++) { const t = (y - 12) / 10; p.px(x, y, shade(bark, 1.15 - t * 0.5 + (hash2(x, y) < 0.15 ? -0.2 : 0))); }
    p.ell(25, 17, 4, 5.6, (x, y, dx, dy, d) => (d < 0.25 ? [150, 104, 60] : d < 0.55 ? ring : d < 0.8 ? light : [120, 84, 50]));
    p.hline(7, 20, 14, shade(bark, 1.35)); p.hline(9, 17, 19, shade(bark, 0.7));
    p.outline(OUT);
  },
  plank(p) {
    for (let x = 4; x <= 27; x++) for (let y = 11; y <= 20; y++) p.px(x, y, shade([176, 128, 78], 1.1 - (y - 11) * 0.04 + (hash2(x >> 2, y) < 0.2 ? -0.08 : 0)));
    p.hline(5, 26, 15, [132, 92, 54]); p.px(9, 13, [110, 74, 44]); p.px(21, 18, [110, 74, 44]);
    p.outline(OUT);
  },
  stick(p) { p.line(7, 25, 24, 7, [140, 98, 60]); p.line(8, 25, 25, 7, [104, 70, 42]); p.line(16, 16, 20, 18, [120, 84, 50]); p.outline(OUT); },
  fiber(p) {
    for (let k = 0; k < 7; k++) { const x0 = 10 + k * 2; p.line(x0, 26, x0 + ((k % 3) - 1) * 4, 6 + (k % 2) * 3, k % 2 ? [150, 170, 90] : [118, 140, 70]); }
    p.hline(10, 22, 18, [190, 160, 100]); p.hline(10, 22, 19, [150, 120, 70]);
    p.outline(OUT);
  },
  stone(p) {
    p.ell(16, 18, 10, 8, (x, y, dx, dy, d) => shade([132, 130, 136], 1.25 - (dx + dy) * 0.25 - d * 0.2 + (hash2(x, y) < 0.12 ? -0.15 : 0)));
    p.line(12, 15, 16, 19, [96, 94, 100]);
    p.outline(OUT);
  },
  ore(p, o) {
    const rock = hex(o.rock), fl = hex(o.fleck);
    p.ell(16, 18, 11, 9, (x, y, dx, dy, d) => shade(rock, 1.3 - (dx + dy) * 0.3 - d * 0.25));
    for (let k = 0; k < 9; k++) {
      const x = 9 + Math.floor(hash2(k, 3) * 14), y = 12 + Math.floor(hash2(k, 7) * 11);
      p.px(x, y, fl); p.px(x + 1, y, shade(fl, 0.8)); p.px(x, y + 1, shade(fl, 0.7)); if (k % 3 === 0) p.px(x - 1, y - 1, shade(fl, 1.3));
    }
    p.outline(OUT);
  },
  bar(p, o) {
    const c = hex(o.c);
    for (let y = 13; y <= 22; y++) { const inset = Math.max(0, 15 - y); for (let x = 6 + inset + (22 - y) * 0; x <= 25 - inset; x++) p.px(x, y, shade(c, y < 15 ? 1.35 : y > 19 ? 0.75 : 1)); }
    p.hline(9, 22, 13, shade(c, 1.6)); p.px(10, 16, shade(c, 1.5)); p.px(11, 16, shade(c, 1.5));
    p.outline(OUT);
  },
  herb(p, o) {
    const c = hex(o.c);
    p.line(16, 27, 16, 10, shade(c, 0.6));
    const leaf = (cx, cy, r, f) => p.ell(cx, cy, r, r * 0.6, (x, y, dx) => shade(c, f + dx * 0.2));
    leaf(11, 18, 5, 0.9); leaf(21, 15, 5, 1.05); leaf(12, 11, 4, 1.15); leaf(20, 22, 4, 0.8); leaf(16, 7, 3, 1.25);
    p.px(16, 5, [230, 230, 150]);
    p.outline(OUT);
  },
  mushroom(p, o) {
    const c = hex(o.c);
    p.rect(13, 16, 6, 10, [222, 210, 186]); p.rect(13, 16, 2, 10, [196, 182, 156]);
    p.ell(16, 15, 11, 7, (x, y, dx, dy) => (dy > 0.55 ? [180, 160, 130] : shade(c, 1.2 - dy * 0.3 - dx * 0.15)));
    p.px(12, 11, shade(c, 1.6)); p.px(13, 11, shade(c, 1.5)); p.px(19, 12, shade(c, 1.45));
    p.outline(OUT);
  },
  berry(p, o) {
    const c = hex(o.c);
    p.line(16, 6, 16, 12, [90, 120, 60]); p.ell(20, 8, 4, 2, [90, 140, 70]);
    for (const [x, y] of [[12, 16], [19, 15], [15, 21], [22, 21], [9, 22]]) p.ell(x, y, 4, 4, (xx, yy, dx, dy) => shade(c, 1.3 - (dx + dy) * 0.3));
    for (const [x, y] of [[11, 14], [18, 13], [14, 19], [21, 19], [8, 20]]) p.px(x, y, [230, 220, 255]);
    p.outline(OUT);
  },
  pelt(p, o) {
    const c = hex(o.c);
    p.ell(16, 16, 12, 9, (x, y, dx, dy) => shade(c, 1.15 - dy * 0.2 + (hash2(x, y) < 0.3 ? -0.12 : 0)));
    p.ell(5, 9, 3, 3, c); p.ell(27, 9, 3, 3, c); p.ell(6, 24, 3, 3, c); p.ell(26, 24, 3, 3, c);
    for (let k = 0; k < 10; k++) { const x = 8 + Math.floor(hash2(k, 1) * 16), y = 10 + Math.floor(hash2(k, 2) * 12); p.px(x, y, shade(c, 0.7)); }
    p.outline(OUT);
  },
  gel(p, o) {
    const c = hex(o.c);
    p.ell(16, 19, 11, 8, (x, y, dx, dy) => shade(c, 1.2 - dy * 0.3));
    p.ell(16, 12, 6, 5, (x, y, dx, dy) => shade(c, 1.3 - dy * 0.2));
    p.px(12, 10, [240, 255, 220]); p.px(13, 10, [240, 255, 220]); p.px(12, 11, [210, 240, 190]);
    p.outline(OUT);
  },
  bone(p) {
    const b = [226, 218, 198];
    p.line(9, 22, 23, 10, b); p.line(10, 22, 24, 10, b); p.line(9, 21, 23, 9, shade(b, 1.1));
    for (const [x, y] of [[7, 23], [9, 25], [24, 7], [26, 9]]) p.ell(x, y, 2.4, 2.4, b);
    p.outline(OUT);
  },
  pouch(p) {
    const c = [140, 100, 60];
    p.ell(16, 19, 10, 8, (x, y, dx, dy) => shade(c, 1.15 - dy * 0.3 - dx * 0.1));
    p.rect(12, 9, 8, 4, shade(c, 0.9)); p.hline(11, 20, 12, [80, 56, 34]);
    p.ell(16, 20, 3, 3, [230, 190, 80]); p.px(15, 19, [255, 230, 140]);
    p.outline(OUT);
  },
  bread(p) {
    const c = [196, 140, 72];
    p.ell(16, 18, 12, 7, (x, y, dx, dy) => shade(c, 1.2 - dy * 0.35));
    for (const x of [10, 15, 20]) { p.line(x, 14, x + 3, 17, [236, 200, 140]); }
    p.outline(OUT);
  },
  stew(p, o) {
    const bowl = [120, 86, 56], soup = hex(o.c);
    p.ell(16, 15, 12, 4, (x, y, dx) => shade(soup, 1.15 + dx * 0.1));
    for (let y = 15; y <= 24; y++) { const w = Math.round(12 - (y - 15) * 0.9); p.hline(16 - w, 16 + w - 1, y, shade(bowl, 1.1 - (y - 15) * 0.05)); }
    p.px(12, 14, [200, 160, 110]); p.px(19, 15, [110, 150, 80]); p.px(15, 13, [210, 180, 120]);
    for (const x of [12, 17, 21]) { p.px(x, 9, [220, 220, 230]); p.px(x + 1, 7, [200, 200, 210]); }
    p.outline(OUT);
  },
  potion(p, o) {
    const c = hex(o.c), glass = [190, 210, 220];
    p.rect(14, 5, 4, 3, [150, 110, 70]); p.rect(13, 8, 6, 4, glass);
    p.ell(16, 20, 9, 9, (x, y, dx, dy) => (dy < -0.35 ? mixc(glass, [255, 255, 255], 0.2) : shade(c, 1.25 - dy * 0.25 - dx * 0.2)));
    p.px(12, 16, [255, 255, 255]); p.px(12, 17, [230, 240, 255]); p.px(13, 15, [230, 240, 255]);
    p.outline(OUT);
  },
  flask(p, o) {
    const c = hex(o.c), glass = [190, 210, 220];
    p.rect(14, 4, 4, 3, [110, 80, 50]); p.rect(14, 7, 4, 6, glass);
    for (let y = 13; y <= 26; y++) { const w = Math.round(2 + (y - 13) * 0.6); p.hline(16 - w, 15 + w, y, y < 16 ? glass : shade(c, 1.2 - (y - 16) * 0.04)); }
    p.px(12, 20, [255, 240, 220]); p.px(12, 21, [255, 230, 200]);
    p.outline(OUT);
  },
  torch(p) {
    p.line(13, 27, 18, 13, [120, 84, 50]); p.line(14, 27, 19, 13, [90, 62, 38]);
    p.rect(16, 10, 5, 4, [70, 56, 50]);
    p.ell(19, 7, 4, 5, (x, y, dx, dy, d) => (d < 0.3 ? [255, 250, 200] : d < 0.65 ? [255, 190, 70] : [220, 100, 40]));
    p.outline(OUT);
  },
  lantern(p) {
    const iron = [70, 70, 80];
    p.rect(13, 4, 6, 2, iron); p.px(15, 3, iron); p.px(16, 3, iron);
    p.rect(10, 7, 12, 2, iron); p.rect(10, 24, 12, 2, iron);
    for (let y = 9; y <= 23; y++) { p.px(10, y, iron); p.px(21, y, iron); for (let x = 11; x <= 20; x++) { const d = Math.hypot(x - 15.5, y - 16) / 7; p.px(x, y, d < 0.35 ? [255, 246, 200] : d < 0.7 ? [255, 196, 100] : [200, 120, 50]); } }
    p.line(15, 9, 15, 23, iron);
    p.outline(OUT);
  },
  axe(p, o) {
    p.line(9, 27, 20, 8, [120, 84, 50]); p.line(10, 27, 21, 8, [96, 66, 40]);
    const c = hex(o.c);
    p.ell(21, 10, 6, 5, (x, y, dx) => shade(c, 1.2 + dx * 0.3)); p.rect(17, 8, 4, 5, [90, 64, 40]);
    p.outline(OUT);
  },
  pick(p, o) {
    p.line(10, 27, 18, 10, [120, 84, 50]); p.line(11, 27, 19, 10, [96, 66, 40]);
    const c = hex(o.c);
    for (let k = -8; k <= 8; k++) { const y = 9 + Math.round(Math.abs(k) * 0.35); p.px(18 + k, y, shade(c, 1.1 - Math.abs(k) * 0.03)); p.px(18 + k, y + 1, shade(c, 0.8)); }
    p.outline(OUT);
  },
  sword(p, o) {
    const c = hex(o.c);
    for (let k = 0; k < 15; k++) { p.px(11 + k, 21 - k, shade(c, 1.35)); p.px(12 + k, 21 - k, c); p.px(12 + k, 22 - k, shade(c, 0.75)); }
    p.px(26, 6, shade(c, 1.4));
    p.line(6, 19, 13, 26, [150, 120, 60]); p.line(7, 19, 14, 26, [120, 90, 44]);
    p.line(5, 27, 9, 23, [90, 60, 36]); p.line(6, 27, 10, 23, [70, 46, 28]); p.px(4, 28, [200, 170, 80]);
    p.outline(OUT);
  },
  vest(p, o) {
    const c = hex(o.c);
    for (let y = 7; y <= 26; y++) for (let x = 7; x <= 24; x++) {
      if (y < 11 && x > 11 && x < 20) continue;
      if (y < 13 && (x < 9 || x > 22)) continue;
      p.px(x, y, shade(c, 1.15 - (y - 7) * 0.015 + (x === 15 || x === 16 ? -0.25 : 0)));
    }
    for (const y of [14, 18, 22]) { p.px(14, y, [200, 170, 90]); p.px(17, y, [200, 170, 90]); }
    p.outline(OUT);
  },
  amulet(p, o) {
    const c = hex(o.c);
    for (let k = 0; k <= 12; k++) { const a = Math.PI * (k / 12); p.px(Math.round(16 - Math.cos(a) * 9), Math.round(5 + Math.sin(a) * 9), [190, 160, 90]); }
    p.ell(16, 20, 4, 5, (x, y, dx, dy) => shade(c, 1.3 - dy * 0.3));
    p.line(16, 25, 19, 29, shade(c, 0.9)); p.line(17, 24, 21, 27, shade(c, 1.1));
    p.px(15, 18, [180, 180, 230]);
    p.outline(OUT);
  },
  gold(p) {
    for (const [x, y, r] of [[12, 20, 6], [20, 18, 6], [16, 13, 6]]) p.ell(x, y, r, r * 0.8, (xx, yy, dx, dy, d) => (d > 0.7 ? [170, 120, 40] : shade([236, 190, 70], 1.2 - dy * 0.3)));
    p.px(14, 11, [255, 240, 170]);
    p.outline(OUT);
  },
};

// UI-Ikonen (Icon-Leiste, Status)
const UI = {
  bag(p) { const c = [150, 104, 62]; p.ell(16, 19, 11, 9, (x, y, dx, dy) => shade(c, 1.15 - dy * 0.25)); p.rect(10, 8, 12, 5, shade(c, 0.85)); p.rect(13, 5, 6, 3, shade(c, 0.7)); p.hline(9, 22, 13, [90, 62, 36]); p.rect(14, 15, 4, 4, [210, 170, 80]); p.outline(OUT); },
  map(p) { const c = [214, 196, 150]; for (let y = 7; y <= 25; y++) for (let x = 5; x <= 26; x++) p.px(x, y + (((x - 5) / 7 | 0) % 2 ? 1 : 0), shade(c, ((x - 5) / 7 | 0) % 2 ? 0.88 : 1.02)); p.line(9, 21, 14, 14, [160, 60, 50]); p.line(14, 14, 20, 17, [160, 60, 50]); p.px(21, 11, [160, 60, 50]); p.px(22, 12, [160, 60, 50]); p.px(20, 12, [160, 60, 50]); p.px(21, 13, [160, 60, 50]); p.outline(OUT); },
  quest(p) { const c = [226, 210, 170]; p.rect(8, 6, 16, 21, c); p.rect(6, 5, 20, 3, [180, 150, 100]); p.rect(6, 26, 20, 3, [180, 150, 100]); for (const y of [11, 15, 19]) p.hline(11, 21, y, [120, 100, 80]); p.ell(22, 23, 3, 3, [180, 50, 50]); p.outline(OUT); },
  codex(p) { const c = [110, 60, 50]; p.rect(7, 5, 18, 22, c); p.rect(7, 5, 3, 22, shade(c, 0.7)); p.rect(24, 6, 2, 20, [230, 220, 190]); p.rect(13, 10, 8, 6, [200, 160, 80]); p.px(16, 12, [120, 60, 40]); p.px(17, 13, [120, 60, 40]); p.outline(OUT); },
  journal(p) { const c = [70, 84, 110]; p.rect(7, 5, 18, 22, c); p.rect(7, 5, 3, 22, shade(c, 0.7)); p.rect(24, 6, 2, 20, [230, 220, 190]); p.line(22, 8, 14, 22, [230, 220, 200]); p.line(23, 8, 15, 22, [180, 170, 150]); p.px(14, 23, [40, 30, 30]); p.outline(OUT); },
  sheet(p) { const s = [214, 170, 130]; p.ell(16, 11, 6, 6, s); p.rect(13, 5, 7, 3, [110, 70, 40]); p.ell(16, 25, 10, 7, (x, y, dx, dy) => (dy < -0.4 ? s : [60, 120, 120])); p.px(14, 11, [40, 30, 30]); p.px(18, 11, [40, 30, 30]); p.rect(13, 14, 7, 2, [120, 80, 50]); p.outline(OUT); },
  menu(p) { const c = [180, 180, 190]; p.ell(16, 16, 10, 10, (x, y, dx, dy, d) => (d < 0.2 ? null : d < 0.55 ? c : null)); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; p.ell(16 + Math.cos(a) * 9, 16 + Math.sin(a) * 9, 2.5, 2.5, c); } p.outline(OUT); },
  debug(p) { p.rect(6, 6, 20, 20, [60, 50, 70]); p.rect(9, 9, 14, 14, [90, 200, 220]); p.rect(12, 12, 8, 8, [60, 50, 70]); p.outline(OUT); },
};

function paint(fn, opts) { const p = new Painter(32, 32); fn(p, opts || {}); return p.toCanvas(); }

export function itemIcon(id) {
  if (cache.has(id)) return cache.get(id);
  const it = Items.get(id);
  const fn = P[it.icon.p];
  if (!fn) throw new Error('[icons] kein Maler für ' + it.icon.p);
  const c = paint(fn, it.icon);
  cache.set(id, c);
  return c;
}
export function uiIcon(name) {
  const k = 'ui:' + name;
  if (cache.has(k)) return cache.get(k);
  const c = paint(UI[name]);
  cache.set(k, c);
  return c;
}
export const goldIcon = () => { if (!cache.has('gold')) cache.set('gold', paint(P.gold)); return cache.get('gold'); };
export const hasPainter = (p) => !!P[p];

// Als Bild-URL für die HTML-Oberfläche (pixelig skaliert per CSS)
const urls = new Map();
async function toUrl(c) {
  if (c.convertToBlob) { const b = await c.convertToBlob(); return URL.createObjectURL(b); }
  return c.toDataURL();
}
export function iconUrlSync(key, canvasFn) {
  if (urls.has(key)) return urls.get(key);
  const c = canvasFn();
  // Für die DOM-Oberfläche brauchen wir eine echte Canvas → dataURL
  const d = document.createElement('canvas'); d.width = 32; d.height = 32;
  d.getContext('2d').drawImage(c, 0, 0);
  const u = d.toDataURL();
  urls.set(key, u);
  return u;
}
export const itemUrl = (id) => iconUrlSync('i:' + id, () => itemIcon(id));
export const uiUrl = (n) => iconUrlSync('u:' + n, () => uiIcon(n));
export const goldUrl = () => iconUrlSync('gold', goldIcon);
void toUrl;
