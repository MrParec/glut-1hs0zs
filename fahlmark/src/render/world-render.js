// Szene einer Kachel zeichnen: Boden → Schatten → Objekte (Y-sortiert) → Wetter → Licht → Leuchtpixel → Szenen-Hinweise.
import { makeCanvas } from './pixel.js';
import { buildGround, snowLayer, wetLayer, drawWaterSparkle } from './terrain.js';
import { propSprite, drawFlame, drawSmallFlame, NPC_PROP_LOOK } from './props-art.js';
import { figureCanvas, HERO_LOOK, LOOKS, FIG_AX, FIG_AY, lanternOffset } from './figure.js';
import { applyLight, lightLevelAt } from './light.js';
import { P, drawGroundParticles, drawAirParticles, drawSparks, drawSnow } from './particles.js';
import { drawText, textWidth } from './font.js';
import { TS, terAt, exitAnchor } from '../world/map.js';
import { live, windAt } from '../world/weather.js';
import { hash2 } from '../core/util.js';
import { rnd } from '../core/rng.js';
import { Items } from '../data/registry.js';

let shadowC = null;
export const lastFrame = { lights: [], ambient: [1, 1, 1], heroLight: 0, dark: false };

export function cameraFor(m, hero, VW, VH) {
  let x = hero.x - VW / 2, y = hero.y - 12 - VH / 2;
  if (m.pw <= VW) x = (m.pw - VW) / 2; else x = Math.max(0, Math.min(m.pw - VW, x));
  if (m.ph <= VH) y = (m.ph - VH) / 2; else y = Math.max(0, Math.min(m.ph - VH, y));
  return { x: Math.round(x), y: Math.round(y) };
}

export function renderWorld(ctx, VW, VH, R) {
  const { m, s, hero, cam, T, sun, settings } = R;
  const env = m.P.env, out = env === 'outdoor';
  ctx.fillStyle = env === 'indoor' ? '#0c0a0a' : '#000';
  ctx.fillRect(0, 0, VW, VH);
  const g = buildGround(m);
  ctx.drawImage(g.canvas, -cam.x, -cam.y);
  const climate = m.P.climate;
  if (out) {
    const wl = wetLayer(m, s.weather.wet[climate]); if (wl) ctx.drawImage(wl, -cam.x, -cam.y);
    const sl = snowLayer(m, s.weather.snow[climate]); if (sl) ctx.drawImage(sl, -cam.x, -cam.y);
  }
  drawWaterSparkle(ctx, m, cam.x, cam.y, VW, VH, T);
  drawTallGrass(ctx, m, cam, VW, VH, T, out ? s.weather.snow[climate] : 0);
  drawGroundParticles(ctx, cam);

  // Schatten (Sonne)
  const shA = out ? 0.34 * sun.dl * (1 - live.cloud * 0.65) : 0;
  if (shA > 0.02) drawShadows(ctx, m, hero, cam, VW, VH, sun, shA);

  // Objekte + Figuren nach Y sortiert
  const list = [];
  for (const pr of m.props) {
    if (pr.def.invisible) continue;
    if (pr.cx < cam.x - 120 || pr.cx > cam.x + VW + 120 || pr.cy < cam.y - 20 || pr.cy > cam.y + VH + 160) continue;
    list.push({ y: pr.cy, pr });
  }
  list.push({ y: hero.y, hero: true });
  list.sort((a, b) => a.y - b.y);
  const lights = [];
  const emits = [];
  for (const it of list) {
    if (it.hero) { drawHero(ctx, hero, cam, T, s, emits); continue; }
    drawProp(ctx, it.pr, cam, T, sun, env, lights, emits, s, R);
  }
  drawAirParticles(ctx, cam, T);

  // Lichtquellen sammeln
  for (const pr of m.props) {
    const L = pr.def.light;
    if (!L) continue;
    if (L.night && out && sun.dl > 0.7) continue;
    let I = 1;
    if (L.flicker) I *= 1 - L.flicker * (0.5 + 0.5 * Math.sin(T * 13 + pr.idx * 3) * Math.sin(T * 7.3 + pr.idx));
    if (L.pulse) I *= 1 - L.pulse * (0.5 + 0.5 * Math.sin(T * 1.6 + pr.idx));
    if (L.night && out) I *= Math.min(1, (0.75 - sun.dl) * 3);
    lights.push({ x: pr.cx, y: pr.cy + (pr.drawOy || 0) + (L.dy || 0), r: L.r, col: L.col.map((v) => v / 255), I });
  }
  const heroL = heroLight(s, hero, T);
  if (heroL) lights.push(heroL);

  let ambient;
  if (env === 'cave') ambient = [0.085, 0.08, 0.11];
  else if (env === 'indoor') ambient = [0.26 + 0.3 * sun.dl, 0.23 + 0.28 * sun.dl, 0.22 + 0.24 * sun.dl];
  else { const k = 1 - 0.2 * live.cloud - 0.12 * live.storm; ambient = sun.col.map((v) => v * k); }
  // Dunkelheits-Regel: ohne Licht im Dunkeln nur ein winziger Sichtkreis
  const lvl = lightLevelAt(hero.x, hero.y - 10, ambient, lights);
  const dark = lvl < 0.12 && !heroL;
  if (dark) lights.push({ x: hero.x, y: hero.y - 10, r: 26, col: [0.6, 0.62, 0.75], I: 0.32 });
  lastFrame.lights = lights; lastFrame.ambient = ambient; lastFrame.dark = dark; lastFrame.level = lvl;

  if (!settings.noLight) {
    const fog = out ? Math.min(0.9, live.storm * 0.8 + Math.max(0, live.snow - 0.2) * 0.12) : 0;
    applyLight(ctx, VW, VH, { ambient, lights, camX: cam.x, camY: cam.y, T, cloudShadow: out ? Math.max(0, 4 * live.cloud * (1 - live.cloud) - live.storm * 2 - live.snow) * sun.dl : 0, fog, fogCol: [214, 222, 234], heroX: hero.x, heroY: hero.y - 12 });
  }
  // Leuchtpixel (unbeleuchtet)
  for (const e of emits) {
    if (e.night) { const a = env === 'outdoor' ? Math.max(0, Math.min(1, (0.8 - sun.dl) * 2)) : 1; if (a <= 0) continue; ctx.globalAlpha = a; }
    if (e.c) ctx.drawImage(e.c, e.x, e.y);
    if (e.flame) drawFlame(ctx, e.x, e.y, T, e.big, e.seed);
    if (e.small) drawSmallFlame(ctx, e.x, e.y, T, e.seed);
    if (e.lanternPx) { ctx.fillStyle = '#ffe9a0'; ctx.fillRect(e.x, e.y, 1, 3); }
    ctx.globalAlpha = 1;
  }
  drawSparks(ctx, cam);
  if (P.snow.length) drawSnow(ctx, cam, (ambient[0] + ambient[1] + ambient[2]) / 3 + 0.2);
  // Rand-Pfeile
  for (const ex of m.P.exits) drawExitArrow(ctx, m, ex, cam, T, R.exitInfo?.(ex), R.hoverExit === ex);
  // Interaktions-Hinweis
  if (R.prompt) drawPrompt(ctx, R.prompt, cam);
  if (R.target) { ctx.fillStyle = 'rgba(240,220,160,0.8)'; const x = Math.round(R.target.x - cam.x), y = Math.round(R.target.y - cam.y); const k = Math.floor(T * 6) % 2; ctx.fillRect(x - 3 - k, y, 2, 1); ctx.fillRect(x + 2 + k, y, 2, 1); ctx.fillRect(x, y - 2 - k, 1, 2); ctx.fillRect(x, y + 1 + k, 1, 2); }
}

function drawTallGrass(ctx, m, cam, VW, VH, T, snow) {
  const x0 = Math.max(0, Math.floor(cam.x / TS)), y0 = Math.max(0, Math.floor(cam.y / TS));
  const x1 = Math.min(m.W - 1, Math.floor((cam.x + VW) / TS)), y1 = Math.min(m.H - 1, Math.floor((cam.y + VH) / TS) + 1);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const t = terAt(m, tx, ty);
    if (!t.tall) continue;
    for (let k = 0; k < 9; k++) {
      const bx = tx * TS + Math.floor(hash2(tx, ty, k) * 30), by = ty * TS + 4 + Math.floor(hash2(tx, ty, k + 30) * 27);
      const w = windAt(bx, by, T);
      const sway = w * 2.2 + Math.sin(T * 3 + bx * 0.3) * 0.4 * (w + 0.2);
      for (let b = -1; b <= 1; b++) {
        const h = 4 + Math.floor(hash2(bx, by, b + 5) * 3);
        for (let i = 0; i < h; i++) {
          const off = Math.round(sway * (i / h) * (i / h) + b * (i / h) * 1.2);
          ctx.fillStyle = i === h - 1 && snow > 0.5 ? '#e6ecf4' : i > h - 3 ? (b ? '#7ea258' : '#8cb064') : (b ? '#4e7034' : '#5a7e3c');
          ctx.fillRect(bx + b - cam.x + off, by - i - cam.y, 1, 1);
        }
      }
    }
  }
}

function drawShadows(ctx, m, hero, cam, VW, VH, sun, alpha) {
  if (!shadowC || shadowC.w !== VW || shadowC.h !== VH) shadowC = makeCanvas(VW, VH);
  const sc = shadowC.ctx;
  sc.clearRect(0, 0, VW, VH);
  sc.fillStyle = '#0c0e18';
  const dx = -Math.cos(sun.az), dy = 0.32;
  const lenF = Math.min(1.6, 0.35 + (1 - sun.elev) * 1.3);
  const cast = (bx, by, w, h, canopy) => {
    const len = Math.max(4, h * lenF);
    const steps = Math.ceil(len);
    for (let t = 0; t <= steps; t++) {
      const k = t / steps;
      let ww = w * (canopy ? (k < 0.45 ? 0.22 : Math.sin(Math.min(1, (k - 0.45) / 0.55) * Math.PI) * 1.0 + 0.1) : 1 - k * 0.45);
      ww = Math.max(1, Math.round(ww));
      const x = Math.round(bx + dx * t - cam.x), y = Math.round(by + dy * t - cam.y);
      sc.fillRect(x - (ww >> 1), y - 1, ww, 3);
    }
  };
  for (const pr of m.props) {
    const c = pr.def.caster;
    if (!c) continue;
    if (pr.cx < cam.x - 200 || pr.cx > cam.x + VW + 200 || pr.cy < cam.y - 60 || pr.cy > cam.y + VH + 60) continue;
    if (pr.type === 'haus') { for (let k = -2; k <= 2; k++) cast(pr.cx + k * 30, pr.cy - 2, 34, 60, false); continue; }
    cast(pr.cx, pr.cy, c.w, c.h, pr.type === 'baum' || pr.type === 'tanne');
  }
  cast(hero.x, hero.y, 9, 26, false);
  ctx.globalAlpha = alpha;
  ctx.drawImage(shadowC.c, 0, 0);
  ctx.globalAlpha = 1;
}

function drawProp(ctx, pr, cam, T, sun, env, lights, emits, s, R) {
  const look = NPC_PROP_LOOK[pr.type];
  if (look) {
    const mem = s.npcs[pr.def.npc];
    const c = figureCanvas(look, LOOKS[look], { dir: R.npcFacing?.(pr) || 'down', frame: 0, moving: false, breath: Math.sin(T * 2 + pr.idx) > 0.3 ? 1 : 0, wind: windAt(pr.cx, pr.cy, T) });
    ctx.drawImage(c, Math.round(pr.cx - FIG_AX - cam.x), Math.round(pr.cy + 2 - FIG_AY - cam.y));
    void mem;
    return;
  }
  if (pr.type === 'schlafender_schleim' && s.flags['schleim_' + pr.idx]) return;
  const sp = propSprite(pr.type, pr.idx * 7 + pr.x * 13 + pr.y, pr.opts);
  if (!sp) return;
  const x = Math.round(pr.cx - sp.ax - cam.x), y = Math.round(pr.cy + (pr.drawOy || 0) - sp.ay - cam.y);
  if (pr.type === 'schlafender_schleim') { const b = Math.sin(T * 1.5 + pr.idx) > 0 ? 1 : 0; ctx.drawImage(sp.c, x, y + b); if (Math.floor(T) % 3 === 0) drawText(ctx, 'Z', x + 22, y - 8 - Math.floor((T % 1) * 4), '#cfe6c0', 1); return; }
  ctx.drawImage(sp.c, x, y);
  if (sp.crown) {
    const w = windAt(pr.cx, pr.cy - 40, T);
    const ph = pr.idx * 1.7;
    for (const [y0, y1, f] of sp.bands) {
      const off = Math.round((w * 2.6 + Math.sin(T * 2.2 + ph) * 0.6 * (w + 0.15)) * f);
      ctx.drawImage(sp.crown, 0, y0, sp.w, y1 - y0, x + off, y + y0, sp.w, y1 - y0);
    }
  }
  if (sp.emit) emits.push({ c: sp.emit, x, y, night: !!sp.emitNight });
  if (pr.type === 'haus' && env === 'outdoor') {
    const a = Math.max(0, Math.min(1, (0.8 - sun.dl) * 2));
    if (a > 0) for (const wx of [45, 131]) lights.push({ x: pr.cx - sp.ax + wx, y: pr.cy - sp.ay + 120, r: 46, col: [1, 0.72, 0.4], I: 0.8 * a });
    if (Math.random() < 0.05 && sp.smoke) P.smoke.push({ x: pr.cx - sp.ax + sp.smoke[0], y: pr.cy - sp.ay + sp.smoke[1], t: 0 });
  }
  if (sp.fire) {
    emits.push({ flame: true, x: x + sp.fire[0], y: y + sp.fire[1], big: !!sp.fireBig, seed: pr.idx });
    if (rnd() < 0.08) P.sparks.push({ x: pr.cx - sp.ax + sp.fire[0] + (rnd() - 0.5) * 6, y: pr.cy - sp.ay + sp.fire[1] - 8, t: 0, ph: rnd() * 6 });
    if (env === 'outdoor' && rnd() < 0.06) P.smoke.push({ x: pr.cx, y: pr.cy - 22, t: 0 });
  }
  if (sp.flame) emits.push({ small: true, x: x + sp.flame[0], y: y + sp.flame[1], seed: pr.idx });
}

function drawHero(ctx, hero, cam, T, s, emits) {
  const lantern = !!(s.char.equip.licht && s.char.lightOn);
  const c = figureCanvas('hero', HERO_LOOK, { dir: hero.dir, frame: hero.frame, moving: hero.moving, breath: Math.sin(T * 2.4) > 0.35 ? 1 : 0, wind: windAt(hero.x, hero.y - 12, T), lantern });
  const x = Math.round(hero.x - FIG_AX - cam.x), y = Math.round(hero.y - FIG_AY - cam.y);
  ctx.drawImage(c, x, y);
  if (lantern) {
    const o = lanternOffset(hero.dir);
    const it = Items.get(s.char.equip.licht.id);
    if (it.id === 'fackel') emits.push({ small: true, x: x + FIG_AX + o.x, y: y + FIG_AY + o.y - 1, seed: 3 });
    else emits.push({ lanternPx: true, x: x + FIG_AX + o.x, y: y + FIG_AY + o.y - 1 });
  }
}

function heroLight(s, hero, T) {
  const e = s.char.equip.licht;
  if (!e || !s.char.lightOn) return null;
  const L = Items.get(e.id).equip.light;
  const o = lanternOffset(hero.dir);
  const fl = e.id === 'fackel' ? 1 - 0.12 * (0.5 + 0.5 * Math.sin(T * 17) * Math.sin(T * 5.3)) : 1;
  return { x: hero.x + o.x, y: hero.y + o.y, r: L.r, col: L.col.map((v) => v / 255), I: 1.35 * fl, hero: true };
}

function drawExitArrow(ctx, m, ex, cam, T, info, hover) {
  const a = exitAnchor(m, ex);
  const bob = Math.round(Math.sin(T * 4) * 1.5);
  const x = Math.round(a.x - cam.x + a.dx * bob), y = Math.round(a.y - cam.y + a.dy * bob);
  const col = info?.known ? '#d8dccc' : '#f0c860';
  const dark = '#1a1410';
  // Chevron (gestuft, mit Kontur)
  const pts = [];
  for (let i = 0; i < 6; i++) for (let w = 0; w < 3; w++) {
    const along = -i + w, across = i;
    pts.push([along, across], [along, -across]);
  }
  const map = (u, v) => (a.dx !== 0 ? [x + u * a.dx, y + v] : [x + v, y + u * a.dy]);
  ctx.fillStyle = dark;
  for (const [u, v] of pts) { const [px, py] = map(u, v); ctx.fillRect(px - 1, py - 1, 3, 3); }
  ctx.fillStyle = hover ? '#fff4d0' : col;
  for (const [u, v] of pts) { const [px, py] = map(u, v); ctx.fillRect(px, py, 1, 1); }
}

function drawPrompt(ctx, pr, cam) {
  const txt = '[E] ' + pr.text;
  const w = textWidth(txt) + 6;
  const x = Math.round(pr.x - cam.x - w / 2), y = Math.round(pr.y - cam.y - 12);
  ctx.fillStyle = 'rgba(14,10,12,0.86)'; ctx.fillRect(x, y, w, 11);
  ctx.fillStyle = '#6a5636'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + 10, w, 1);
  drawText(ctx, txt, x + 3, y + 2, '#f0e2c0', 1, null);
}
