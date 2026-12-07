// Partikel: Regen, Spritzer, Schnee, Höhlentropfen, Laub, Rauch, Fußspuren.
import { rnd } from '../core/rng.js';
import { live, windAt } from '../world/weather.js';
import { TS, terAt } from '../world/map.js';

export const P = { rain: [], splash: [], snow: [], drips: [], ripples: [], leaves: [], smoke: [], prints: [], sparks: [] };
export function clearParticles() { for (const k in P) P[k].length = 0; }

export function stepParticles(dt, T, m, cam, VW, VH, hero, events) {
  const out = live.env === 'outdoor';
  // Regen
  const rainN = Math.round(live.rain * (180 + live.storm * 60));
  while (out && P.rain.length < rainN) P.rain.push({ x: cam.x + rnd() * (VW + 80) - 40, y: cam.y - 20 + rnd() * VH, z: 30 + rnd() * 140, v: 230 + rnd() * 80 });
  if (P.rain.length > rainN) P.rain.length = rainN;
  for (const d of P.rain) {
    const w = windAt(d.x, d.y, T);
    d.x += w * 90 * dt; d.z -= d.v * dt;
    if (d.z <= 0) {
      const tx = Math.floor(d.x / TS), ty = Math.floor(d.y / TS), t = terAt(m, tx, ty);
      if (t) {
        if (t.water) P.ripples.push({ x: d.x, y: d.y, t: 0 });
        else if (P.splash.length < 120) P.splash.push({ x: d.x, y: d.y, t: 0 });
        if (hero && Math.abs(d.x - hero.x) < 6 && Math.abs(d.y - hero.y + 14) < 10) P.splash.push({ x: d.x, y: hero.y - 26, t: 0 }); // Schulter
      }
      d.x = cam.x + rnd() * (VW + 80) - 40; d.y = cam.y - 20 + rnd() * (VH + 20); d.z = 120 + rnd() * 60;
    }
  }
  for (const s of P.splash) s.t += dt;
  P.splash = P.splash.filter((s) => s.t < 0.18);
  for (const r of P.ripples) r.t += dt;
  P.ripples = P.ripples.filter((r) => r.t < 0.6);
  // Schnee
  const snowN = Math.round(live.snow * 160);
  while (out && P.snow.length < snowN) P.snow.push({ x: cam.x + rnd() * (VW + 120) - 60, y: cam.y + rnd() * VH, z: rnd() * 120, v: 14 + rnd() * 16, ph: rnd() * 6, s: rnd() < 0.2 ? 2 : 1 });
  if (P.snow.length > snowN) P.snow.length = snowN;
  for (const f of P.snow) {
    const w = windAt(f.x, f.y, T);
    f.x += (w * (60 + live.storm * 90) + Math.sin(T * 1.3 + f.ph) * 8) * dt;
    f.z -= f.v * (1 + live.storm) * dt; f.y += live.storm * 10 * dt;
    if (f.z <= 0 || f.x < cam.x - 80 || f.x > cam.x + VW + 80) { f.x = cam.x + rnd() * (VW + 120) - 60; f.y = cam.y + rnd() * VH; f.z = 60 + rnd() * 80; }
  }
  // Laub/Fetzen im starken Wind (nur draußen)
  if (out && live.windBase > 0.5 && live.snow < 0.05 && rnd() < dt * live.windBase * (live.snow > 0 ? 0 : 2.5) && P.leaves.length < 30) P.leaves.push({ x: cam.x - 10, y: cam.y + rnd() * VH, z: 10 + rnd() * 40, t: 0, c: rnd() < 0.5 ? '#8a6a2a' : '#6e7a34' });
  for (const l of P.leaves) { const w = windAt(l.x, l.y, T); l.x += (40 + w * 110) * dt; l.z += Math.sin(T * 4 + l.y) * 12 * dt; l.t += dt; }
  P.leaves = P.leaves.filter((l) => l.t < 8 && l.x < cam.x + VW + 20);
  // Höhlentropfen (nur an Tropfstellen, unterschiedlich häufig)
  if (live.env === 'cave' && m.props) {
    for (const pr of m.props) {
      if (pr.type !== 'tropfstelle') continue;
      pr._t = (pr._t ?? rnd() * pr.opts.rate) - dt;
      if (pr._t <= 0) {
        pr._t = pr.opts.rate * (0.6 + rnd() * 0.8);
        P.drips.push({ x: pr.cx + (rnd() - 0.5) * 10, y: pr.cy - 10, z: 70, v: 0, water: terAt(m, pr.x, pr.y)?.water });
      }
    }
  }
  for (const d of P.drips) {
    d.v += 420 * dt; d.z -= d.v * dt;
    if (d.z <= 0 && !d.done) { d.done = true; P.ripples.push({ x: d.x, y: d.y, t: 0, big: true }); events.push({ type: 'drip', x: d.x, y: d.y, water: d.water }); }
  }
  P.drips = P.drips.filter((d) => !d.done);
  // Rauch
  for (const s of P.smoke) { s.t += dt; s.y -= 9 * dt; s.x += (windAt(s.x, s.y, T) * 26 + 3) * dt; }
  P.smoke = P.smoke.filter((s) => s.t < 4);
  for (const s of P.sparks) { s.t += dt; s.y -= 20 * dt; s.x += Math.sin(s.t * 9 + s.ph) * 6 * dt + windAt(s.x, s.y, T) * 12 * dt; }
  P.sparks = P.sparks.filter((s) => s.t < 1.2);
  // Fußspuren altern
  for (const f of P.prints) f.t += dt;
  P.prints = P.prints.filter((f) => f.t < f.life);
}

export function addPrint(x, y, snow, dir) {
  if (P.prints.length > 260) P.prints.shift();
  P.prints.push({ x: Math.round(x), y: Math.round(y), t: 0, life: snow ? 40 : 16, snow, dir });
}

export function drawGroundParticles(ctx, cam) {
  for (const f of P.prints) {
    const a = 1 - f.t / f.life;
    ctx.fillStyle = f.snow ? `rgba(150,166,196,${0.85 * a})` : `rgba(52,38,28,${0.6 * a})`;
    ctx.fillRect(f.x - cam.x, f.y - cam.y, 2, 1);
  }
  for (const r of P.ripples) {
    const k = r.t / 0.6, rad = Math.round(1 + k * (r.big ? 5 : 3));
    ctx.fillStyle = `rgba(170,196,214,${0.7 * (1 - k)})`;
    const x = Math.round(r.x - cam.x), y = Math.round(r.y - cam.y);
    ctx.fillRect(x - rad, y, 1, 1); ctx.fillRect(x + rad, y, 1, 1); ctx.fillRect(x - rad + 1, y - 1, rad * 2 - 1, 1); ctx.fillRect(x - rad + 1, y + 1, rad * 2 - 1, 1);
  }
}

export function drawAirParticles(ctx, cam, T) {
  ctx.fillStyle = 'rgba(214,226,244,0.85)';
  for (const d of P.rain) {
    const x = Math.round(d.x - cam.x), y = Math.round(d.y - cam.y - d.z);
    const w = windAt(d.x, d.y, T);
    const sl = Math.round(w * 2);
    for (let k = 0; k < 6; k++) ctx.fillRect(x - Math.round(sl * k / 6), y - k, 1, 1);
  }
  ctx.fillStyle = 'rgba(200,214,232,0.9)';
  for (const s of P.splash) { const x = Math.round(s.x - cam.x), y = Math.round(s.y - cam.y); const k = s.t < 0.09 ? 1 : 2; ctx.fillRect(x - k, y - 1, 1, 1); ctx.fillRect(x + k, y - 1, 1, 1); if (k === 1) ctx.fillRect(x, y - 2, 1, 1); }
  for (const l of P.leaves) { ctx.fillStyle = l.c; ctx.fillRect(Math.round(l.x - cam.x), Math.round(l.y - cam.y - l.z), 2, 1); }
  ctx.fillStyle = 'rgba(190,210,230,0.9)';
  for (const d of P.drips) { const x = Math.round(d.x - cam.x), y = Math.round(d.y - cam.y - d.z); ctx.fillRect(x, y, 1, 2); }
  for (const s of P.smoke) { const a = Math.max(0, 0.5 - s.t / 8); ctx.fillStyle = `rgba(150,146,150,${a})`; const r = 1 + Math.floor(s.t * 1.2); ctx.fillRect(Math.round(s.x - cam.x - r / 2), Math.round(s.y - cam.y - r / 2), r, r); }
}
export function drawSnow(ctx, cam, bright) {
  const v = Math.round(110 + 140 * Math.min(1, bright));
  ctx.fillStyle = `rgb(${v},${v + 4},${Math.min(255, v + 12)})`;
  for (const f of P.snow) ctx.fillRect(Math.round(f.x - cam.x), Math.round(f.y - cam.y - f.z), f.s, f.s);
}
export function drawSparks(ctx, cam) {
  for (const s of P.sparks) { ctx.fillStyle = s.t < 0.5 ? '#ffd070' : '#d05a2a'; ctx.fillRect(Math.round(s.x - cam.x), Math.round(s.y - cam.y), 1, 1); }
}
