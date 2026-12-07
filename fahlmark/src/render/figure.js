// Figuren (Held + NPCs) als Papierpuppe, pro Richtung/Schritt/Wind im Code gemalt.
import { Painter, hex, shade } from './pixel.js';

export const HERO_LOOK = {
  skin: '#d6a882', skin2: '#b8875f', hair: '#6a4426', hair2: '#8a5c34', beard: '#5a3a22', eye: '#2a1a14',
  tunic: '#2f6e6c', tunic2: '#245654', belt: '#4a3220', buckle: '#d0a850', pants: '#4a4438', boots: '#3a2a1e',
  cape: '#8a3c24', cape2: '#6e2e1a', bun: true, bald: false, big: 0,
};
export const LOOKS = {
  raufbold: { skin: '#c89a78', skin2: '#a87a5a', hair: '#3a2a20', hair2: '#4a3626', beard: '#2e2018', eye: '#1a1210',
    tunic: '#7a3030', tunic2: '#5e2424', belt: '#2e2018', buckle: '#8a8a8a', pants: '#3e3a34', boots: '#2a1e16', cape: null, bun: false, bald: true, big: 1 },
  wegelagerer: { skin: '#c49a76', skin2: '#a47a58', hair: '#2a2420', hair2: '#3a322a', beard: '#2a2420', eye: '#1a1210',
    tunic: '#4a4a3a', tunic2: '#3a3a2c', belt: '#2a1e16', buckle: '#8a8a8a', pants: '#2e2c28', boots: '#221a14', cape: '#3a2e2a', cape2: '#2a201c', hood: true, bun: false, bald: false, big: 0 },
};

const cache = new Map();
const OUT = [22, 16, 20];
export const FIG_W = 40, FIG_H = 46, FIG_AX = 20, FIG_AY = 42; // Anker = Füße

// state: {dir: down|up|left|right, frame 0..3, moving, breath, wind (−2..2), lantern, swing}
export function figureCanvas(lookKey, look, st) {
  const wq = Math.max(-3, Math.min(3, Math.round(st.wind * 1.5)));
  const key = lookKey + '|' + st.dir + st.frame + (st.moving ? 1 : 0) + st.breath + '|' + wq + (st.lantern ? 'L' : '') + (st.pose || '');
  if (cache.has(key)) return cache.get(key);
  const p = new Painter(FIG_W, FIG_H);
  paintFigure(p, look, { ...st, wq });
  p.outline(OUT);
  const c = p.toCanvas();
  if (cache.size > 600) cache.clear();
  cache.set(key, c);
  return c;
}

function paintFigure(p, L, st) {
  const C = {}; for (const k in L) if (typeof L[k] === 'string') C[k] = hex(L[k]);
  const { dir, frame: f, moving: mv, wq } = st;
  const side = dir === 'left' || dir === 'right', back = dir === 'up';
  const mir = dir === 'left';
  const big = L.big || 0;
  const bob = mv && f % 2 === 1 ? 1 : 0;
  const br = !mv && st.breath ? 1 : 0;
  const ax = FIG_AX, ay = FIG_AY;
  const X = (x) => (mir ? ax - 1 - x : ax + x);
  const px = (x, y, c) => p.px(X(x), ay + y, c);
  const wl = mir ? -wq : wq;
  const lunge = st.pose === 'attack' ? 3 : 0;

  // Umhang (hinter dem Körper, außer Rückansicht)
  const capeRows = 13 + big;
  const capeShift = (t) => Math.round(wl * t * t * 1.2 + (side && mv ? -1.5 * t : 0));
  if (C.cape && !back) {
    for (let r = 0; r < capeRows; r++) {
      const t = r / capeRows, o = capeShift(t), y = -24 - big * 2 + r + bob;
      if (side) for (let x = -5 - (t > 0.5 ? 1 : 0); x <= -3; x++) px(x + o, y, x === -5 ? C.cape2 : C.cape);
      else for (let x = -6 - big; x <= 5 + big; x++) px(x + o, y, (x === -6 - big || x === 5 + big) ? C.cape2 : shade(C.cape, 0.82));
    }
  }
  // Beine
  const legH = 7;
  const leg = (x0, lift, dark) => {
    const pc = dark ? shade(C.pants, 0.82) : C.pants, bc = dark ? shade(C.boots, 0.8) : C.boots;
    for (let r = -legH - 3; r <= -4 - lift; r++) for (let x = x0; x <= x0 + 2; x++) px(x, r, x === x0 ? shade(pc, 0.85) : pc);
    for (let r = -3 - lift; r <= -lift; r++) for (let x = x0; x <= x0 + 2 + (side ? 1 : 0); x++) px(x, r, r === -3 - lift ? shade(bc, 1.25) : bc);
  };
  if (side) { const o = mv ? [0, 2, 0, -2][f] : 0; leg(-2 - o, o ? 1 : 0, true); leg(-1 + o, 0, false); }
  else { leg(-4 - big, mv && f === 1 ? 1 : 0, false); leg(1 + big, mv && f === 3 ? 1 : 0, false); }
  // Rumpf
  const ty0 = -24 - big * 2 + bob + br, ty1 = -10 + bob;
  const tx0 = side ? -3 : -5 - big, tx1 = side ? 3 : 4 + big;
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    let c = C.tunic;
    const ry = y - ty0;
    if (y === ty1 - 4 || y === ty1 - 3) c = (!side && !back && (x === -1 || x === 0)) ? C.buckle : C.belt;
    else if (x === tx0 || (side && x === tx0 + 1 && ry > 2)) c = C.tunic2;
    else if (ry === 0 && !back && !side && x >= -1 && x <= 0) c = C.skin;
    else if (y > ty1 - 3) c = C.tunic2;
    px(x + (side ? lunge : 0), y, c);
  }
  // Umhang vorn (Rückansicht)
  if (C.cape && back) {
    for (let r = 0; r < capeRows + 2; r++) {
      const t = r / capeRows, o = capeShift(t), y = -25 - big * 2 + r + bob;
      const x0 = -6 - big - (t > 0.5 ? 1 : 0), x1 = 5 + big + (t > 0.5 ? 1 : 0);
      for (let x = x0; x <= x1; x++) px(x + o, y, r === 0 ? C.cape2 : (x === x0 || x === x1) ? C.cape2 : ((x + r) % 7 === 0 ? shade(C.cape, 0.9) : C.cape));
    }
  }
  // Arme
  const arm = (x0, sw) => {
    for (let r = 0; r < 11; r++) {
      const y = ty0 + 1 + r, xo = Math.round(sw * r / 10);
      for (let x = x0; x <= x0 + 1; x++) px(x + xo, y, r < 7 ? shade(C.tunic, 0.9) : C.skin);
    }
  };
  if (side) { const s = mv ? [0, -2, 0, 2][f] : 0; arm(-1 + lunge, s + lunge); }
  else { const s = mv ? [0, -1, 0, 1][f] : 0; arm(-7 - big, s); arm(5 + big, -s); }
  // Kopf
  const hy = ty0 - 9;
  if (side) {
    for (let r = 0; r < 9; r++) for (let x = -3; x <= 3; x++) {
      let c = null;
      if (r < 3) c = L.bald ? (x > -3 ? C.skin : null) : C.hair;
      else if (x <= -2) c = L.bald ? C.skin2 : C.hair;
      else if (r === 4 && x === 2) c = C.eye;
      else if (r >= 7) c = C.beard ? C.beard : (x > -2 ? C.skin : null);
      else c = x === -1 ? C.skin2 : C.skin;
      if (r >= 7 && x === 3 && !C.beard) c = null;
      if (r === 5 && x === 3 && !C.beard) c = C.skin;
      if (c) px(x + lunge, hy + r, c);
    }
    if (L.hood) for (let r = -1; r < 6; r++) for (let x = -4; x <= 2; x++) if (r < 1 || x < -1) px(x + lunge, hy + r, C.cape);
  } else {
    for (let r = 0; r < 9; r++) for (let x = -4; x <= 3; x++) {
      let c;
      if (back) { c = L.bald ? C.skin : C.hair; if (r > 6 && (x === -4 || x === 3)) c = null; if (!L.bald && r === 2 && x === -2) c = C.hair2; }
      else {
        if (r < 2) c = L.bald ? C.skin : C.hair;
        else if (r === 2) c = L.bald ? C.skin : (x === -4 || x === 3 ? C.hair : C.hair2);
        else if (r === 4 && (x === -2 || x === 1)) c = C.eye;
        else if (r >= 6 && C.beard) c = (r === 8 && (x === -4 || x === 3)) ? null : C.beard;
        else if (x === -4 || x === 3) c = L.bald ? C.skin2 : C.hair;
        else c = (x === -3 || x === 2) ? C.skin2 : C.skin;
        if (r === 8 && !C.beard && (x === -4 || x === 3)) c = null;
      }
      if (r === 0 && (x === -4 || x === 3)) c = null;
      if (c) px(x, hy + r, c);
    }
    if (L.hood) for (let r = -1; r < 9; r++) for (let x = -5; x <= 4; x++) if (r < 1 || x === -5 || x === 4 || (back && r < 8)) px(x, hy + r, r === -1 ? shade(C.cape, 0.85) : C.cape);
  }
  // Dutt + Strähnen im Wind
  if (L.bun && !L.bald) {
    const bx = side ? -2 : -1;
    for (const [dx, dy] of [[0, -2], [1, -2], [0, -1], [1, -1], [-1, -1], [2, -1]]) px(bx + dx + (side ? lunge : 0), hy + dy, dy === -2 ? C.hair2 : C.hair);
    const sl = Math.abs(wl) + (side && mv ? 1 : 0);
    if (sl > 0) { const sg = side ? (wl >= 0 ? 1 : -1) * (mir ? 1 : 1) : (wl >= 0 ? 1 : -1); const sx = side ? (sg > 0 ? 4 : -4) : (sg > 0 ? 4 : -5); for (let k = 0; k < sl; k++) px(sx + sg * k, hy + 2 + (k > 1 ? 1 : 0), C.hair); }
  }
  // Laterne in der Hand
  if (st.lantern) {
    const lx = side ? (2 + lunge) : 6 + big, ly = ty1 - 1;
    const iron = [60, 60, 70];
    px(lx, ly, iron); px(lx, ly + 1, iron);
    for (let x = lx - 1; x <= lx + 1; x++) { px(x, ly + 2, iron); px(x, ly + 6, iron); }
    for (let y = ly + 3; y <= ly + 5; y++) { px(lx - 1, y, iron); px(lx + 1, y, iron); px(lx, y, [255, 214, 120]); }
  }
}

// Position der Laterne relativ zum Anker (für Licht + Leuchtpixel)
export function lanternOffset(dir) {
  const side = dir === 'left' || dir === 'right';
  const lx = side ? 2 : 6;
  const x = dir === 'left' ? -lx - 1 : lx;
  return { x, y: -10 + 4 };
}
