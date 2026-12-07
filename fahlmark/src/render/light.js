// Licht-Durchgang: Umgebungslicht (Tageszeit/Wetter/Ort) + Lichtquellen, gestuft und
// gerastert (keine weichen Verläufe), danach Sicht im Schneesturm.
import { BAYER4, vnoise } from '../core/util.js';

let buf = null, W = 0, H = 0;
// vorberechnetes, kachelbares Rauschen für treibenden Schnee-Dunst
const NZ = 128, noiseTex = new Float32Array(NZ * NZ);
for (let y = 0; y < NZ; y++) for (let x = 0; x < NZ; x++) {
  const f = (a, b, s) => vnoise(a, b, s);
  noiseTex[y * NZ + x] = (f(x / 16, y / 16, 31) * 0.6 + f(x / 6, y / 6, 32) * 0.4);
}
const STEPS = 10;

export function applyLight(ctx, VW, VH, opt) {
  if (!buf || W !== VW || H !== VH) { buf = new Float32Array(VW * VH * 3); W = VW; H = VH; }
  const [ar, ag, ab] = opt.ambient;
  // Wolkenschatten (grobes Raster, nur draußen bei Tag)
  const cs = opt.cloudShadow || 0;
  for (let y = 0; y < VH; y += 2) {
    for (let x = 0; x < VW; x += 2) {
      let f = 1;
      if (cs > 0.02) {
        const n = vnoise((x + opt.camX) / 90 + opt.T * 0.02, (y + opt.camY) / 70, 21);
        f = n > 0.6 ? 1 - cs * 0.28 : n > 0.56 ? 1 - cs * 0.14 : 1;
      }
      const r = ar * f, g = ag * f, b = ab * f;
      for (let yy = y; yy < y + 2 && yy < VH; yy++) for (let xx = x; xx < x + 2 && xx < VW; xx++) {
        const j = (yy * VW + xx) * 3; buf[j] = r; buf[j + 1] = g; buf[j + 2] = b;
      }
    }
  }
  // Lichtquellen
  for (const L of opt.lights) {
    const lx = L.x - opt.camX, ly = L.y - opt.camY, r = L.r;
    const x0 = Math.max(0, Math.floor(lx - r)), x1 = Math.min(VW - 1, Math.ceil(lx + r));
    const y0 = Math.max(0, Math.floor(ly - r * 0.8)), y1 = Math.min(VH - 1, Math.ceil(ly + r * 0.8));
    if (x0 > x1 || y0 > y1) continue;
    const [cr, cg, cb] = L.col, I = L.I;
    for (let y = y0; y <= y1; y++) {
      const dy = (y - ly) / 0.8;
      for (let x = x0; x <= x1; x++) {
        const dx = x - lx, d = Math.sqrt(dx * dx + dy * dy) / r;
        if (d >= 1) continue;
        let f = (1 - d); f = f * f * (1.6 - 0.6 * f);
        // gestuft + Bayer-Raster
        f = Math.floor(f * STEPS + BAYER4[(y & 3) * 4 + (x & 3)]) / STEPS;
        if (f <= 0) continue;
        const i = (y * VW + x) * 3;
        buf[i] += cr * f * I; buf[i + 1] += cg * f * I; buf[i + 2] += cb * f * I;
      }
    }
  }
  // Anwenden
  const img = ctx.getImageData(0, 0, VW, VH), d = img.data;
  const fog = opt.fog || 0, fogCol = opt.fogCol || [220, 226, 236];
  const hx = opt.heroX - opt.camX, hy = opt.heroY - opt.camY;
  const ox = Math.floor(opt.camX - opt.T * 40) & 1023, oy = Math.floor(opt.camY + opt.T * 6) & 1023;
  for (let y = 0, p = 0, i = 0; y < VH; y++) {
    for (let x = 0; x < VW; x++, p += 4, i += 3) {
      const lr = Math.min(buf[i], 1.35), lg = Math.min(buf[i + 1], 1.35), lb = Math.min(buf[i + 2], 1.35);
      let r = d[p] * lr, g = d[p + 1] * lg, b = d[p + 2] * lb;
      if (fog > 0) {
        const dist = Math.hypot(x - hx, (y - hy) * 1.3);
        const nz = noiseTex[(((y + oy) & (NZ - 1)) * NZ) + ((x + ox) & (NZ - 1))];
        const k = Math.min(1, Math.max(0, (dist - 26) / 140 + (nz - 0.5) * 0.5)) * fog;
        const q = Math.floor(k * 6) / 6;
        if (q > 0) { const l = Math.max(0.35, (lr + lg + lb) / 3); r += (fogCol[0] * l - r) * q; g += (fogCol[1] * l - g) * q; b += (fogCol[2] * l - b) * q; }
      }
      d[p] = r > 255 ? 255 : r; d[p + 1] = g > 255 ? 255 : g; d[p + 2] = b > 255 ? 255 : b;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// Wie hell ist es an einer Stelle (für die Dunkelheits-Regel)?
export function lightLevelAt(x, y, ambient, lights) {
  let v = (ambient[0] + ambient[1] + ambient[2]) / 3;
  for (const L of lights) { const d = Math.hypot(x - L.x, (y - L.y) / 0.8) / L.r; if (d < 1) v += (1 - d) * (1 - d) * L.I * 0.8; }
  return v;
}
