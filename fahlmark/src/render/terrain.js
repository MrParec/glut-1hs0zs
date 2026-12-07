// Boden einer Kachel: einmal pro Ort pixelgenau gemalt, mit organischen Übergängen.
// Dazu gecachte Überlagerungen für Schnee (gestuft) und Nässe/Pfützen.
import { makeCanvas, shade, mixc } from './pixel.js';
import { hash2, vnoise, bayer } from '../core/util.js';
import { TS, terAt } from '../world/map.js';

const PAL = {
  gras: [[78, 106, 56], [88, 118, 62], [70, 96, 50], [100, 130, 70]],
  hochgras: [[70, 98, 50], [80, 110, 56], [62, 88, 44], [92, 122, 64]],
  weg: [[124, 98, 70], [134, 108, 78], [112, 88, 62], [146, 122, 92]],
  pflaster: [[122, 118, 114], [134, 130, 124], [108, 104, 100], [74, 70, 68]],
  sand: [[172, 154, 116], [182, 166, 126], [160, 142, 106], [196, 180, 140]],
  matsch: [[90, 70, 52], [98, 78, 58], [80, 62, 46], [110, 90, 66]],
  fels: [[110, 106, 104], [120, 116, 112], [98, 94, 92], [134, 130, 126]],
  hoehlenboden: [[64, 58, 62], [72, 66, 70], [56, 50, 56], [84, 78, 82]],
  dielen: [[130, 90, 56], [140, 98, 62], [118, 80, 50], [80, 54, 34]],
  schneeboden: [[226, 232, 242], [236, 240, 248], [206, 214, 230], [190, 200, 220]],
  wasser: [[40, 70, 96], [48, 82, 110], [34, 60, 84], [70, 110, 136]],
};

function groundPixel(id, x, y) {
  const P = PAL[id] || PAL.gras;
  const n = vnoise(x / 9, y / 9, 3), h = hash2(x, y, 11);
  switch (id) {
    case 'dielen': {
      const row = Math.floor(y / 8), off = (row * 13) % 32;
      if (y % 8 === 7) return P[3];
      if ((x + off) % 32 === 0) return P[3];
      const g = vnoise(x / 6, row * 3.3, 5);
      return g > 0.62 ? P[1] : g < 0.3 ? P[2] : P[0];
    }
    case 'pflaster': {
      // unregelmäßige Pflastersteine (Worley-Zellen)
      const cs = 7, cx0 = Math.floor(x / cs), cy0 = Math.floor(y / cs);
      let d1 = 99, d2 = 99, id = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const gx = cx0 + i, gy = cy0 + j;
        const fx = (gx + 0.2 + hash2(gx, gy, 21) * 0.6) * cs, fy = (gy + 0.2 + hash2(gx, gy, 22) * 0.6) * cs;
        const d = Math.hypot(x - fx, (y - fy) * 1.15);
        if (d < d1) { d2 = d1; d1 = d; id = hash2(gx, gy, 23); } else if (d < d2) d2 = d;
      }
      if (d2 - d1 < 1.3) return P[3];
      const base = id < 0.33 ? P[0] : id < 0.66 ? P[1] : P[2];
      return d2 - d1 < 2.4 ? shade(base, 0.86) : d1 < 1.6 ? shade(base, 1.1) : base;
    }
    case 'schneeboden':
      return n > 0.66 ? P[2] : n < 0.3 ? P[1] : (h < 0.04 ? P[3] : P[0]);
    case 'wasser':
      return n > 0.6 ? P[1] : n < 0.35 ? P[2] : P[0];
    default: {
      let c = n > 0.62 ? P[1] : n < 0.34 ? P[2] : P[0];
      if (h < 0.05) c = P[3];
      if ((id === 'gras' || id === 'hochgras') && h > 0.996) c = hash2(x, y, 9) < 0.5 ? [196, 178, 110] : [170, 150, 190]; // Blümchen
      if ((id === 'weg' || id === 'hoehlenboden' || id === 'fels') && h > 0.97) c = shade(P[3], 1.1); // Kiesel
      return c;
    }
  }
}

// Wandflächen (2.5D): Front, wenn darunter begehbar, sonst Oberseite (mit Kante zum Boden hin)
function wallPixel(kind, x, y, face, lx, ly, snowTop, rim) {
  const n = vnoise(x / 5, y / 11, 8), n2 = vnoise(x / 13, y / 13, 18), h = hash2(x, y, 2);
  if (kind === 'innen') {
    if (!face) return rim ? [58, 42, 30] : [28, 22, 22];
    if (ly < 3) return [74, 54, 38];
    if (ly < 18) return shade([166, 148, 118], 1 - (h < 0.08 ? 0.06 : 0) - (ly < 5 ? 0.08 : 0));
    if (ly === 18 || ly === 19) return [96, 66, 42];
    if (ly > 29) return [60, 40, 26];
    return ((lx % 8) === 0) ? [88, 60, 38] : shade([118, 82, 52], 1 - (ly - 20) * 0.012);
  }
  if (kind === 'hoehle') {
    if (!face) {
      const v = 0.75 + n2 * 0.5 + (h < 0.05 ? 0.25 : 0);
      return rim ? shade([70, 60, 66], v) : shade([34, 29, 36], v);
    }
    let c = shade([78, 66, 72], 0.72 + n * 0.5 - ly * 0.006);
    if (Math.sin(x * 0.7 + n * 5) > 0.75) c = shade(c, 0.82);
    if (ly < 2) c = [96, 84, 90];
    if (ly > 24 && hash2(x, 0, 6) > 0.6 && ly < 24 + hash2(x, 1, 6) * 8) c = [52, 44, 50];
    return c;
  }
  // fels (draußen): Oberseite = Felsplateau, Front = Felswand mit Schichten
  if (!face) {
    if (snowTop && n2 > 0.32) return n > 0.5 ? [226, 232, 242] : [208, 216, 232];
    let c = shade([104, 100, 98], 0.78 + n2 * 0.45 + (n > 0.62 ? 0.08 : 0));
    if (h < 0.04) c = shade(c, 0.75);
    if (rim) c = shade(c, 1.22);
    return c;
  }
  const strata = Math.sin(y * 0.9 + n * 4) > 0.6;
  let c = shade(snowTop ? [104, 104, 116] : [98, 92, 92], 0.8 + n * 0.42 - ly * 0.008);
  if (strata) c = shade(c, 0.84);
  if (Math.sin(x * 1.3 + n2 * 9) > 0.92) c = shade(c, 0.75); // senkrechte Risse
  if (ly === 2) c = shade(c, 1.25); // Kante fängt Licht
  if (snowTop) {
    // Schneekappe mit unregelmäßigen Zapfen oben, Verwehung unten
    const cap = 2 + Math.floor(vnoise(x / 3, 0, 21) * 4) + (hash2(x, 0, 22) < 0.12 ? 4 : 0);
    if (ly < cap) return ly === cap - 1 ? [190, 200, 218] : [222, 228, 240];
    const drift = 25 + Math.floor(vnoise(x / 6, 1, 23) * 6);
    if (ly >= drift) return ly === drift ? [196, 204, 222] : [226, 232, 244];
    if (Math.sin(y * 0.9 + n * 4) > 0.93 && n2 > 0.5) return [200, 208, 224]; // Schnee auf Simsen
  } else if (ly < 2) c = [140, 134, 128];
  return c;
}

const groundCache = new Map();

export function buildGround(m) {
  if (groundCache.has(m.id)) return groundCache.get(m.id);
  const { c, ctx } = makeCanvas(m.pw, m.ph);
  const img = ctx.createImageData(m.pw, m.ph), d = img.data;
  const alpine = m.P.climate === 'alpin';
  const snowMask = new Float32Array(m.pw * m.ph).fill(2); // Schwelle je Pixel (2 = nie Schnee)
  const puddleMask = new Uint8Array(m.pw * m.ph);
  for (let y = 0; y < m.ph; y++) for (let x = 0; x < m.pw; x++) {
    const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    const own = terAt(m, tx, ty);
    let col;
    if (own.wall) {
      const below = terAt(m, tx, ty + 1);
      const face = below && !below.wall;
      const lx = x % TS, ly = y % TS;
      const nb = (dx, dy) => { const q = terAt(m, tx + dx, ty + dy); return q && !q.wall; };
      const rim = !face && ((lx < 2 && nb(-1, 0)) || (lx > TS - 3 && nb(1, 0)) || (ly < 2 && nb(0, -1)) || (ly > TS - 3 && nb(0, 1)));
      col = wallPixel(own.wall, x, y, face, lx, ly, alpine, rim);
      if (alpine && !face && !rim) snowMask[y * m.pw + x] = 0.2 + vnoise(x / 10, y / 10, 4) * 0.4;
      // dunkle Kontur an der Plateaukante, damit Höhenstufen lesbar bleiben
      if (!face && ((lx === 0 && nb(-1, 0)) || (lx === TS - 1 && nb(1, 0)) || (ly === 0 && nb(0, -1)))) col = shade(col, 0.55);
    } else {
      // organischer Übergang: Nachbargelände über verzerrte Koordinaten abtasten
      const wx = x + (vnoise(x / 11, y / 11, 1) - 0.5) * 12, wy = y + (vnoise(x / 11, y / 11, 2) - 0.5) * 12;
      let t = terAt(m, Math.floor(wx / TS), Math.floor(wy / TS));
      if (!t || t.wall || (t.water && !own.water && hash2(x, y) < 0.0)) t = own;
      if (own.water !== t.water && Math.abs(wx - x) + Math.abs(wy - y) > 8) t = own;
      col = groundPixel(t.id, x, y);
      // Ufer: Schaum/dunkler Rand
      if (t.water) {
        let near = false;
        for (const [ox, oy] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) { const q = terAt(m, Math.floor((x + ox) / TS), Math.floor((y + oy) / TS)); if (q && !q.water) near = true; }
        if (near) col = hash2(x, y, 5) < 0.5 ? [150, 176, 186] : [96, 130, 150];
      } else {
        // Schatten unter Wandfronten (Tiefe)
        const above = terAt(m, tx, ty - 1);
        if (above && above.wall && y % TS < 5) col = shade(col, 0.72 + (y % TS) * 0.05);
      }
      if (t.snow) snowMask[y * m.pw + x] = 0.78 * vnoise(x / 13, y / 13, 6) + 0.14 * vnoise(x / 3, y / 3, 7) + 0.08 * hash2(x, y, 8);
      if (t.puddle && vnoise(x / 9, y / 6, 9) > 0.8) puddleMask[y * m.pw + x] = 1;
    }
    const i = (y * m.pw + x) * 4;
    d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const g = { canvas: c, snowMask, puddleMask, snowLv: new Map(), wetLv: new Map() };
  groundCache.set(m.id, g);
  return g;
}

// Schnee-Überlagerung für eine Bedeckungsstufe (0..10), gecacht
export function snowLayer(m, cover) {
  const g = buildGround(m);
  const lv = Math.round(Math.min(1, Math.max(0, cover)) * 10);
  if (lv === 0) return null;
  if (g.snowLv.has(lv)) return g.snowLv.get(lv);
  const { c, ctx } = makeCanvas(m.pw, m.ph);
  const img = ctx.createImageData(m.pw, m.ph), d = img.data;
  const th = lv / 10;
  for (let i = 0; i < g.snowMask.length; i++) {
    const t = g.snowMask[i];
    if (t >= th) continue;
    const x = i % m.pw, y = (i / m.pw) | 0;
    const edge = t > th - 0.06;
    const col = edge ? [200, 210, 228] : (vnoise(x / 7, y / 7, 12) > 0.6 ? [238, 242, 250] : [226, 232, 244]);
    d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  g.snowLv.set(lv, c);
  return c;
}

// Nässe: gerasterte Abdunklung + spiegelnde Pfützen (ab mittlerer Nässe)
export function wetLayer(m, wet) {
  const g = buildGround(m);
  const lv = Math.round(Math.min(1, Math.max(0, wet)) * 5);
  if (lv === 0) return null;
  if (g.wetLv.has(lv)) return g.wetLv.get(lv);
  const { c, ctx } = makeCanvas(m.pw, m.ph);
  const img = ctx.createImageData(m.pw, m.ph), d = img.data;
  for (let y = 0; y < m.ph; y++) for (let x = 0; x < m.pw; x++) {
    const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    const t = terAt(m, tx, ty);
    if (!t.wet) continue;
    const i = y * m.pw + x;
    if (lv >= 3 && g.puddleMask[i]) {
      const r = vnoise(x / 4, y / 2, 14) > 0.6;
      const col = r ? [96, 110, 124] : [52, 60, 70];
      d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 220;
    } else {
      d[i * 4 + 3] = 14 * lv;
    }
  }
  ctx.putImageData(img, 0, 0);
  g.wetLv.set(lv, c);
  return c;
}

// Wasser-Glitzern (pro Frame, nur sichtbarer Bereich)
export function drawWaterSparkle(ctx, m, camX, camY, VW, VH, T) {
  const x0 = Math.max(0, Math.floor(camX / TS)), y0 = Math.max(0, Math.floor(camY / TS));
  const x1 = Math.min(m.W - 1, Math.floor((camX + VW) / TS)), y1 = Math.min(m.H - 1, Math.floor((camY + VH) / TS));
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (!terAt(m, tx, ty).water) continue;
    for (let k = 0; k < 5; k++) {
      const seed = hash2(tx, ty, k);
      const ph = (T * (0.35 + seed * 0.4) + seed * 10) % 1;
      const x = tx * TS + 4 + Math.floor(hash2(tx, ty, k + 9) * 24) + Math.round(Math.sin(T * 0.8 + seed * 6) * 2);
      const y = ty * TS + 4 + Math.floor(hash2(tx, ty, k + 19) * 24);
      if (ph > 0.6) continue;
      const len = ph < 0.3 ? 3 : 2;
      ctx.fillStyle = ph < 0.3 ? 'rgb(150,184,204)' : 'rgb(96,134,160)';
      ctx.fillRect(x - camX, y - camY, len, 1);
    }
  }
}

export const groundColorAt = (id) => (PAL[id] || PAL.gras)[0];
export { mixc };
