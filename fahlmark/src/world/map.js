// Laufzeit-Karte einer Kachel: Gelände-Raster, Blockaden, Props, Ausgänge, Wegfindung.
import { Places, Terrains, Props } from '../data/registry.js';

export const TS = 32; // Kachelgröße in Pixeln
const byChar = new Map();
function terrainByChar(ch) {
  if (!byChar.size) for (const t of Terrains.all()) byChar.set(t.ch, t);
  return byChar.get(ch);
}

const cache = new Map();
export function getMap(placeId) {
  if (cache.has(placeId)) return cache.get(placeId);
  const P = Places.get(placeId);
  const H = P.layout.length, W = P.layout[0].length;
  const ter = new Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = terrainByChar(P.layout[y][x]);
    if (!t) throw new Error(`[map] ${placeId}: unbekanntes Zeichen "${P.layout[y][x]}" bei ${x},${y}`);
    ter[y * W + x] = t;
  }
  const block = new Uint8Array(W * H);
  for (let i = 0; i < ter.length; i++) block[i] = ter[i].block ? 1 : 0;
  const props = P.props.map(([type, x, y, opts], idx) => {
    const def = Props.get(type);
    const p = { idx, type, def, x, y, opts: opts || {}, cx: (x + 0.5) * TS, cy: (y + 1) * TS - 2 };
    if (def.block === 'rect') {
      for (let yy = y; yy < y + def.bh; yy++) for (let xx = x; xx < x + def.bw; xx++) block[yy * W + xx] = 2;
      p.cx = (x + def.bw / 2) * TS; p.cy = (y + def.bh) * TS - 2;
    } else {
      for (const [dx, dy] of def.block) block[(y + dy) * W + (x + dx)] = 2;
      if (def.block.length > 1) { const mx = Math.max(...def.block.map((b) => b[0])), my = Math.max(...def.block.map((b) => b[1])); p.cx = (x + (mx + 1) / 2) * TS; p.cy = (y + my + 1) * TS - 2; }
    }
    if (p.opts.ox) p.cx += p.opts.ox;
    if (p.opts.oy) { p.drawOy = p.opts.oy; }
    return p;
  });
  const m = { id: placeId, P, W, H, ter, block, props, pw: W * TS, ph: H * TS };
  cache.set(placeId, m);
  return m;
}

export const terAt = (m, tx, ty) => (tx < 0 || ty < 0 || tx >= m.W || ty >= m.H ? null : m.ter[ty * m.W + tx]);
export function blockedTile(m, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= m.W || ty >= m.H) return true;
  return m.block[ty * m.W + tx] !== 0;
}
// Fuß-Box des Helden (in Pixeln) gegen Blockaden prüfen
export function blockedAt(m, px, py) {
  const hw = 5, hh = 3;
  for (const [x, y] of [[px - hw, py - hh], [px + hw, py - hh], [px - hw, py + hh], [px + hw, py + hh]]) {
    if (x < 0 || y < 0 || x >= m.pw || y >= m.ph) return 'edge';
    if (blockedTile(m, Math.floor(x / TS), Math.floor(y / TS))) return true;
  }
  return false;
}

// A* auf Kacheln (8 Richtungen, Diagonale nur wenn beide Nachbarn frei)
export function findPath(m, sx, sy, tx, ty) {
  if (blockedTile(m, tx, ty)) return null;
  const W = m.W, N = W * m.H;
  const g = new Float32Array(N).fill(Infinity), f = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1);
  const open = new Set();
  const s = sy * W + sx, t = ty * W + tx;
  g[s] = 0; f[s] = Math.hypot(tx - sx, ty - sy); open.add(s);
  const closed = new Uint8Array(N);
  let guard = 0;
  while (open.size && guard++ < 5000) {
    let cur = -1, best = Infinity;
    for (const i of open) if (f[i] < best) { best = f[i]; cur = i; }
    if (cur === t) break;
    open.delete(cur); closed[cur] = 1;
    const cx = cur % W, cy = (cur / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (blockedTile(m, nx, ny)) continue;
      if (dx && dy && (blockedTile(m, cx + dx, cy) || blockedTile(m, cx, cy + dy))) continue;
      const ni = ny * W + nx;
      if (closed[ni]) continue;
      const ng = g[cur] + (dx && dy ? 1.414 : 1);
      if (ng < g[ni]) { g[ni] = ng; from[ni] = cur; f[ni] = ng + Math.hypot(tx - nx, ty - ny); open.add(ni); }
    }
  }
  if (from[t] < 0 && s !== t) return null;
  const path = [];
  for (let i = t; i !== -1 && i !== s; i = from[i]) path.push([(i % W + 0.5) * TS, (((i / W) | 0) + 0.5) * TS]);
  return path.reverse();
}

// Ausgang an einer Kante, auf die der Held gerade läuft
export function exitAt(m, px, py) {
  const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
  for (const e of m.P.exits) {
    if (e.side === 'n' && py < 6 && tx >= e.from[0] && tx <= e.from[1]) return e;
    if (e.side === 's' && py > m.ph - 6 && tx >= e.from[0] && tx <= e.from[1]) return e;
    if (e.side === 'w' && px < 6 && ty >= e.from[0] && ty <= e.from[1]) return e;
    if (e.side === 'e' && px > m.pw - 6 && ty >= e.from[0] && ty <= e.from[1]) return e;
  }
  return null;
}
// Mittelpunkt (Pixel) eines Ausgangs, für die Rand-Pfeile
export function exitAnchor(m, e) {
  const mid = (e.from[0] + e.from[1] + 1) / 2 * TS;
  if (e.side === 'n') return { x: mid, y: 10, dx: 0, dy: -1 };
  if (e.side === 's') return { x: mid, y: m.ph - 10, dx: 0, dy: 1 };
  if (e.side === 'w') return { x: 10, y: mid, dx: -1, dy: 0 };
  return { x: m.pw - 10, y: mid, dx: 1, dy: 0 };
}
