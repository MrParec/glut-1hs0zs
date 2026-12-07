// Objekte der Welt, im Code gemalt. Jedes Sprite: { c, ax, ay } (Anker = Fußpunkt),
// optional emit (Leuchtpixel, werden nach dem Licht unbeleuchtet gezeichnet) und crown (für Wind).
import { Painter, shade, mixc, hex } from './pixel.js';
import { hash2, vnoise } from '../core/util.js';

const OUT = [20, 16, 18];
const cache = new Map();

function sprite(key, w, h, ax, ay, fn) {
  if (cache.has(key)) return cache.get(key);
  const p = new Painter(w, h);
  const extra = fn(p) || {};
  p.outline(OUT);
  const s = { c: p.toCanvas(), ax, ay, w, h, ...extra };
  cache.set(key, s);
  return s;
}
function layer(w, h, fn, outline = true) { const p = new Painter(w, h); fn(p); if (outline) p.outline(OUT); return p.toCanvas(); }

const LEAF = [[46, 70, 38], [58, 86, 44], [72, 102, 52], [90, 120, 62], [38, 56, 32]];
const PINE = [[34, 58, 46], [44, 72, 54], [56, 88, 62], [28, 46, 38]];
const BARK = [[78, 56, 40], [96, 70, 48], [62, 44, 32]];

function crownBlob(p, cx, cy, R, seed, pal) {
  const lobes = [];
  for (let k = 0; k < 7; k++) { const a = hash2(seed, k) * Math.PI * 2, d = R * 0.55 * hash2(k, seed); lobes.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, R * (0.45 + hash2(seed, k + 9) * 0.25)]); }
  lobes.push([cx, cy, R * 0.7]);
  for (let y = Math.floor(cy - R * 1.3); y <= cy + R * 1.2; y++) for (let x = Math.floor(cx - R * 1.4); x <= cx + R * 1.4; x++) {
    let inside = false, best = 9;
    for (const [lx, ly, lr] of lobes) { const d = Math.hypot(x - lx, (y - ly) * 1.1) / lr; if (d < 1) inside = true; if (d < best) best = d; }
    if (!inside) continue;
    // Licht von oben links, gestuft + Blattstruktur
    const lit = ((cx - x) * 0.6 + (cy - y)) / R;
    const n = vnoise(x / 3, y / 3, seed);
    let v = lit * 0.9 + (n - 0.5) * 1.2 - best * 0.4;
    const idx = v > 0.55 ? 3 : v > 0.1 ? 2 : v > -0.4 ? 1 : 0;
    p.px(x, y, pal[idx]);
  }
}

export const PROP_ART = {
  baum(seed) {
    const v = Math.floor(hash2(seed, 1) * 3);
    return sprite('baum' + v, 72, 92, 36, 88, (p) => {
      // Stamm + Wurzeln
      for (let y = 46; y <= 88; y++) { const w = y > 82 ? 5 + (y - 82) : 4; for (let x = 36 - w; x <= 35 + w; x++) p.px(x, y, x < 34 ? BARK[2] : x > 37 ? BARK[0] : BARK[1]); }
      p.line(33, 62, 26, 52, BARK[1]); p.line(38, 58, 46, 48, BARK[0]);
      const crown = layer(72, 92, (q) => {
        crownBlob(q, 36, 34, 24 + v * 2, 11 + v, LEAF);
        crownBlob(q, 22 + v, 44, 12, 21 + v, LEAF);
        crownBlob(q, 50 - v, 42, 13, 31 + v, LEAF);
      });
      return { crown, bands: [[0, 20, 1.0], [20, 36, 0.7], [36, 50, 0.45], [50, 64, 0.2]] };
    });
  },
  tanne(seed) {
    const v = Math.floor(hash2(seed, 2) * 2);
    return sprite('tanne' + v, 56, 100, 28, 96, (p) => {
      for (let y = 78; y <= 96; y++) for (let x = 26; x <= 30; x++) p.px(x, y, x < 28 ? BARK[2] : BARK[1]);
      const crown = layer(56, 100, (q) => {
        const tiers = 5 + v;
        for (let t = 0; t < tiers; t++) {
          const top = 6 + t * 13, bot = top + 22, half = 7 + t * 3.6;
          for (let y = top; y <= bot; y++) {
            const k = (y - top) / (bot - top), w = half * k;
            for (let x = Math.round(28 - w); x <= Math.round(27 + w); x++) {
              const lit = (28 - x) / (w + 1);
              const n = hash2(x, y, t);
              q.px(x, y, y > bot - 2 ? PINE[3] : lit > 0.3 ? (n < 0.3 ? PINE[2] : PINE[1]) : lit < -0.4 ? PINE[0] : PINE[1]);
            }
          }
        }
      });
      return { crown, bands: [[0, 30, 1.0], [30, 55, 0.6], [55, 80, 0.3], [80, 100, 0]] };
    });
  },
  busch(seed) {
    const v = Math.floor(hash2(seed, 3) * 2);
    return sprite('busch' + v, 40, 30, 20, 27, (p) => {
      const crown = layer(40, 30, (q) => { crownBlob(q, 20, 17, 11, 41 + v, LEAF); if (v) for (const [x, y] of [[14, 13], [24, 18], [19, 21]]) { q.px(x, y, [150, 40, 50]); q.px(x + 1, y, [120, 30, 40]); } });
      return { crown, bands: [[0, 12, 0.7], [12, 30, 0.3]] };
    });
  },
  fels_klein(seed) {
    return sprite('fels' + Math.floor(hash2(seed, 4) * 2), 34, 26, 17, 24, (p) => {
      p.ell(17, 15, 13, 9, (x, y, dx, dy, d) => shade([118, 114, 112], 1.25 - (dx * 0.4 + dy * 0.7) * 0.5 - d * 0.25 + (hash2(x, y) < 0.1 ? -0.12 : 0)));
      p.line(12, 12, 15, 17, [86, 82, 84]);
    });
  },
  findling() {
    return sprite('findling', 70, 46, 35, 42, (p) => {
      p.ell(35, 26, 30, 17, (x, y, dx, dy, d) => shade([112, 108, 106], 1.3 - (dx * 0.4 + dy * 0.8) * 0.55 - d * 0.2 + (vnoise(x / 4, y / 4, 3) - 0.5) * 0.25));
      p.line(28, 16, 36, 30, [80, 76, 78]); p.line(36, 30, 44, 33, [80, 76, 78]);
      for (let x = 20; x < 48; x++) if (hash2(x, 1) < 0.4) p.px(x, 11 + Math.round(Math.sin(x) * 1), [90, 110, 70]);
    });
  },
  haus() {
    return sprite('haus', 176, 156, 88, 152, (p) => {
      const W = 176;
      // Steinsockel
      for (let y = 136; y <= 152; y++) for (let x = 10; x <= 166; x++) {
        const row = Math.floor((y - 136) / 5), off = row % 2 ? 6 : 0, cx = (x + off) % 12, cy = (y - 136) % 5;
        p.px(x, y, cx === 0 || cy === 0 ? [70, 66, 64] : shade([128, 124, 118], 0.9 + hash2(Math.floor((x + off) / 12), row) * 0.25));
      }
      // Fachwerkwand
      for (let y = 84; y < 136; y++) for (let x = 14; x <= 162; x++) {
        const beam = x % 36 < 4 || y < 88 || (y > 108 && y < 112);
        const diag = Math.abs(((x % 36) - 4) - (y - 88) * 0.6) < 2 && y < 108 && x % 72 < 36;
        p.px(x, y, beam || diag ? shade([70, 48, 32], 0.95 + hash2(x, y) * 0.1) : shade([200, 184, 150], 0.94 + vnoise(x / 6, y / 6) * 0.1));
      }
      // Fenster (Rahmen hier, Glas als Leuchtpixel)
      const win = [[36, 96], [122, 96]];
      for (const [wx, wy] of win) { p.rect(wx - 2, wy - 2, 22, 24, [70, 48, 32]); p.rect(wx, wy, 18, 20, [40, 44, 54]); p.rect(wx + 8, wy, 2, 20, [70, 48, 32]); p.rect(wx, wy + 9, 18, 2, [70, 48, 32]); p.rect(wx - 3, wy + 20, 24, 3, [96, 70, 48]); }
      // Tür (Mitte = Kachel 2 → x 64..96)
      p.rect(70, 104, 36, 32, [60, 40, 26]);
      for (let y = 106; y < 136; y++) for (let x = 72; x < 104; x++) p.px(x, y, (x - 72) % 8 === 0 ? [70, 46, 30] : shade([116, 78, 48], 1 - (y - 106) * 0.006));
      p.rect(96, 120, 3, 3, [200, 170, 90]);
      p.rect(66, 100, 44, 4, [70, 48, 32]);
      // Dach mit Schindeln + Moos
      for (let y = 8; y < 88; y++) {
        const half = 30 + (y - 8) * 0.72;
        for (let x = Math.round(88 - half); x <= Math.round(87 + half); x++) {
          if (x < 2 || x > W - 3) continue;
          const row = Math.floor(y / 6), off = row % 2 ? 5 : 0;
          const edge = (y % 6 === 5);
          let c = shade([92, 62, 56], 0.82 + hash2(Math.floor((x + off) / 10), row) * 0.3 - (y > 80 ? 0.15 : 0));
          if (edge) c = shade(c, 0.7);
          if (x < 88) c = shade(c, 1.08);
          if (vnoise(x / 9, y / 7, 5) > 0.7) c = mixc(c, [80, 104, 58], 0.6);
          p.px(x, y, c);
        }
      }
      for (let x = 30; x < 146; x++) p.px(x, 88, [50, 34, 28]);
      // Schornstein
      p.rect(122, 2, 14, 30, [104, 98, 94]); p.rect(120, 0, 18, 4, [80, 76, 74]);
      for (let y = 4; y < 32; y += 5) p.hline(122, 135, y, [80, 76, 74]);
      const emit = layer(W, 156, (q) => {
        for (const [wx, wy] of win) for (let y = wy; y < wy + 20; y++) for (let x = wx; x < wx + 18; x++) {
          if (x - wx === 8 || x - wx === 9 || y - wy === 9 || y - wy === 10) continue;
          q.px(x, y, (x + y) % 7 === 0 ? [255, 226, 150] : [240, 180, 90]);
        }
      }, false);
      return { emit, emitNight: true, smoke: [129, 0] };
    });
  },
  laterne_pfahl() {
    return sprite('laterne_pfahl', 16, 44, 8, 42, (p) => {
      p.rect(7, 12, 3, 30, [60, 50, 44]); p.rect(5, 40, 7, 2, [50, 42, 36]);
      p.rect(4, 4, 9, 2, [50, 50, 58]); p.rect(4, 13, 9, 2, [50, 50, 58]);
      for (let y = 6; y < 13; y++) { p.px(4, y, [50, 50, 58]); p.px(12, y, [50, 50, 58]); }
      p.rect(5, 6, 7, 7, [70, 60, 50]);
      const emit = layer(16, 44, (q) => { for (let y = 6; y < 13; y++) for (let x = 5; x < 12; x++) q.px(x, y, (x === 8 && y > 7) ? [255, 246, 200] : [255, 190, 100]); }, false);
      return { emit, emitNight: true };
    });
  },
  lagerfeuer() {
    return sprite('lagerfeuer', 34, 22, 17, 18, (p) => {
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; p.ell(17 + Math.cos(a) * 11, 14 + Math.sin(a) * 5, 3, 2.4, shade([120, 116, 112], 1.1 - Math.sin(a) * 0.2)); }
      p.line(9, 16, 25, 11, [90, 60, 38]); p.line(9, 11, 25, 16, [76, 52, 34]);
      return { fire: [17, 10] };
    });
  },
  schild(seed, opts) {
    return sprite('schild', 22, 30, 11, 28, (p) => {
      p.rect(10, 10, 3, 18, [86, 60, 40]);
      p.rect(2, 3, 18, 11, [140, 100, 64]); p.hline(2, 19, 3, [170, 128, 84]); p.hline(2, 19, 13, [96, 68, 44]);
      for (const y of [6, 9]) p.hline(5, 16, y, [80, 56, 36]);
    });
  },
  steinmann() {
    return sprite('steinmann', 22, 28, 11, 26, (p) => {
      const st = [[11, 23, 9, 4], [11, 17, 7, 3.5], [11, 12, 5.5, 3], [11, 7.5, 4, 2.5], [11, 4, 2.5, 2]];
      for (const [x, y, rx, ry] of st) p.ell(x, y, rx, ry, (xx, yy, dx, dy) => shade([132, 128, 124], 1.2 - dy * 0.3 - dx * 0.15));
    });
  },
  kampfpfahl() {
    return sprite('kampfpfahl', 24, 38, 12, 36, (p) => {
      p.rect(11, 14, 3, 22, [90, 64, 42]); p.rect(3, 15, 18, 3, [90, 64, 42]);
      p.ell(12, 20, 6, 8, (x, y, dx, dy) => shade([196, 168, 96], 1.1 - dx * 0.2 + (hash2(x, y) < 0.2 ? -0.15 : 0)));
      p.ell(12, 8, 5, 5, (x, y, dx, dy) => shade([206, 178, 104], 1.1 - dx * 0.2));
      p.hline(7, 17, 24, [120, 50, 40]); p.px(10, 7, [40, 30, 30]); p.px(14, 7, [40, 30, 30]);
    });
  },
  truhe() {
    return sprite('truhe', 28, 24, 14, 22, (p) => {
      p.rect(2, 9, 24, 12, [120, 80, 46]); p.rect(2, 4, 24, 6, [140, 96, 56]);
      p.hline(2, 25, 9, [70, 46, 28]); p.rect(2, 4, 2, 17, [80, 80, 88]); p.rect(24, 4, 2, 17, [80, 80, 88]);
      p.rect(12, 8, 4, 5, [210, 176, 80]); p.px(13, 11, [60, 40, 20]);
      for (let x = 4; x < 24; x++) if (x % 5 === 0) p.line(x, 11, x, 20, [104, 68, 38]);
    });
  },
  schlafender_schleim() {
    return sprite('schleim_s', 30, 20, 15, 18, (p) => {
      p.ell(15, 12, 12, 7, (x, y, dx, dy) => shade([110, 150, 70], 1.2 - dy * 0.35));
      p.px(11, 9, [220, 255, 200]); p.px(12, 9, [220, 255, 200]); p.hline(10, 13, 12, [40, 60, 30]); p.hline(17, 20, 12, [40, 60, 30]);
    });
  },
  bett() {
    return sprite('bett', 34, 66, 17, 62, (p) => {
      p.rect(2, 4, 30, 58, [96, 64, 40]); p.rect(2, 2, 30, 6, [116, 78, 48]);
      p.rect(5, 8, 24, 10, [222, 214, 196]); p.rect(5, 18, 24, 40, [130, 46, 44]);
      for (let y = 20; y < 58; y += 6) p.hline(5, 28, y, [110, 36, 36]);
      p.rect(5, 16, 24, 3, [160, 64, 56]);
    });
  },
  tisch() {
    return sprite('tisch', 66, 36, 33, 32, (p) => {
      p.rect(2, 6, 62, 14, [130, 88, 52]); p.hline(2, 63, 6, [160, 112, 68]); p.hline(2, 63, 19, [90, 60, 36]);
      for (let x = 4; x < 62; x += 9) p.px(x, 12, [110, 74, 44]);
      for (const x of [4, 58]) p.rect(x, 20, 4, 12, [96, 64, 40]);
      p.ell(42, 12, 5, 2.5, [200, 196, 186]); p.ell(18, 11, 3, 2, [150, 110, 80]);
    });
  },
  hocker() {
    return sprite('hocker', 16, 16, 8, 14, (p) => { p.ell(8, 5, 6, 3, [140, 96, 58]); p.rect(3, 6, 2, 8, [96, 64, 40]); p.rect(11, 6, 2, 8, [96, 64, 40]); });
  },
  kamin() {
    return sprite('kamin', 66, 50, 33, 48, (p) => {
      for (let y = 4; y < 48; y++) for (let x = 2; x < 64; x++) {
        const row = Math.floor(y / 6), off = row % 2 ? 5 : 0;
        p.px(x, y, (x + off) % 10 === 0 || y % 6 === 0 ? [70, 64, 62] : shade([128, 120, 114], 0.9 + hash2(Math.floor((x + off) / 10), row) * 0.2));
      }
      p.rect(0, 2, 66, 5, [100, 70, 46]);
      p.rect(16, 20, 34, 28, [30, 22, 20]);
      p.line(20, 44, 46, 40, [90, 60, 38]); p.line(20, 40, 46, 44, [76, 52, 34]);
      return { fire: [33, 38], fireBig: true };
    });
  },
  regal() {
    return sprite('regal', 66, 50, 33, 48, (p) => {
      p.rect(2, 2, 62, 46, [96, 64, 40]);
      for (const y of [4, 18, 32]) {
        p.rect(4, y, 58, 12, [50, 34, 24]); p.hline(4, 61, y + 12, [120, 82, 50]);
        let x = 5; let k = 0;
        while (x < 58) { const w = 3 + Math.floor(hash2(k, y) * 3), h = 7 + Math.floor(hash2(y, k) * 4); const col = [[120, 40, 40], [50, 70, 110], [60, 100, 60], [150, 120, 60], [90, 60, 90]][k % 5]; if (hash2(k, y, 2) < 0.2) { p.ell(x + 3, y + 8, 3, 3.5, [160, 170, 180]); x += 7; } else { p.rect(x, y + 12 - h, w, h, col); x += w + 1; } k++; }
      }
    });
  },
  kerze() {
    return sprite('kerze', 10, 22, 5, 14, (p) => { p.rect(3, 6, 4, 8, [230, 222, 200]); p.rect(2, 13, 6, 2, [160, 140, 110]); return { flame: [5, 4] }; });
  },
  fass() {
    return sprite('fass', 24, 28, 12, 26, (p) => {
      p.ell(12, 14, 10, 12, (x, y, dx) => shade([128, 88, 52], 1.1 - Math.abs(dx) * 0.3));
      for (const y of [6, 21]) p.hline(3, 20, y, [70, 70, 78]);
      p.ell(12, 4, 8, 2.5, [100, 70, 44]);
    });
  },
  stalagmit(seed) {
    const v = Math.floor(hash2(seed, 5) * 2);
    return sprite('stalagmit' + v, 24, 40, 12, 38, (p) => {
      for (let y = 4 + v * 6; y < 38; y++) { const w = (y - 4 - v * 6) * 0.26 + 1; for (let x = Math.round(12 - w); x <= Math.round(11 + w); x++) p.px(x, y, shade([96, 84, 90], 1.15 - (x - 12) / (w + 1) * 0.35 - (y > 32 ? 0.2 : 0))); }
    });
  },
  kristall(seed) {
    return sprite('kristall', 26, 32, 13, 30, (p) => {
      p.ell(13, 27, 9, 3, [60, 54, 62]);
      const emit = layer(26, 32, (q) => {
        const sh = [[13, 4, 3, 26], [8, 12, 2.4, 26], [18, 10, 2.4, 27]];
        for (const [x, top, w, bot] of sh) for (let y = top; y <= bot; y++) { const ww = Math.min(w, (y - top) * 0.7 + 0.5); for (let xx = Math.round(x - ww); xx <= Math.round(x + ww - 1); xx++) q.px(xx, y, xx < x ? [170, 210, 255] : [100, 140, 230]); }
        q.px(12, 8, [240, 250, 255]); q.px(12, 9, [220, 240, 255]);
      });
      return { emit };
    });
  },
};

export const NPC_PROP_LOOK = { npc_raufbold: 'raufbold' };
export function propSprite(type, seed, opts) {
  const fn = PROP_ART[type];
  return fn ? fn(seed, opts) : null;
}

// Flammen (animiert, Leuchtpixel)
export function drawFlame(ctx, x, y, T, big = false, seed = 0) {
  const n = big ? 9 : 5, hgt = big ? 14 : 8;
  for (let i = 0; i < n; i++) {
    const ox = i - (n >> 1);
    const hh = Math.max(1, Math.round(hgt * (1 - Math.abs(ox) / (n * 0.6)) * (0.7 + 0.3 * Math.sin(T * 9 + i * 1.7 + seed))));
    for (let k = 0; k < hh; k++) {
      const t = k / hh;
      ctx.fillStyle = t < 0.25 ? '#fff2b0' : t < 0.6 ? '#ffb040' : '#d8502a';
      if (t > 0.8 && Math.sin(T * 13 + i + k) > 0.3) continue;
      ctx.fillRect(x + ox, y - k, 1, 1);
    }
  }
}
export function drawSmallFlame(ctx, x, y, T, seed = 0) {
  const h = 3 + (Math.sin(T * 11 + seed) > 0.2 ? 1 : 0);
  for (let k = 0; k < h; k++) { ctx.fillStyle = k === 0 ? '#fff4c0' : k < 2 ? '#ffc050' : '#e07030'; ctx.fillRect(x + (k === h - 1 && Math.sin(T * 7 + seed) > 0 ? 1 : 0), y - k, 1, 1); }
}
export { hex };
