// Wetter je Klimazone + Schneedecke/Nässe + Wind. Innenräume: kein Wind, kein Niederschlag.
import { weighted } from '../core/rng.js';
import { rnd } from '../core/rng.js';
import { clamp, vnoise } from '../core/util.js';

export const WEATHER = {
  klar: { name: 'Klar', sym: '☀', cloud: 0, rain: 0, snow: 0, storm: 0, wind: 0.25 },
  wolkig: { name: 'Wolkig', sym: '☁', cloud: 0.6, rain: 0, snow: 0, storm: 0, wind: 0.45 },
  regen: { name: 'Regen', sym: '☂', cloud: 0.9, rain: 1, snow: 0, storm: 0, wind: 0.6 },
  schnee: { name: 'Schnee', sym: '❄', cloud: 0.8, rain: 0, snow: 1, storm: 0, wind: 0.4 },
  schneesturm: { name: 'Schneesturm', sym: '✱', cloud: 1, rain: 0, snow: 1.6, storm: 1, wind: 1.5 },
};
const NEXT = {
  mild: { klar: { klar: 3, wolkig: 3, regen: 1 }, wolkig: { klar: 2, wolkig: 2, regen: 3 }, regen: { wolkig: 3, regen: 2, klar: 1 }, schnee: { wolkig: 1 }, schneesturm: { wolkig: 1 } },
  alpin: { klar: { klar: 2, wolkig: 3, schnee: 2 }, wolkig: { klar: 2, schnee: 3, wolkig: 1 }, schnee: { schnee: 2, schneesturm: 2, wolkig: 2 }, schneesturm: { schnee: 3, wolkig: 1 }, regen: { wolkig: 1 } },
};

// Simulation (feste Takte, in Spielminuten)
export function stepWeather(w, dMin) {
  for (const cl of ['mild', 'alpin']) {
    const c = w[cl];
    c.left -= dMin;
    if (c.left <= 0) {
      const tab = NEXT[cl][c.kind] || { klar: 1 };
      c.kind = weighted(Object.entries(tab).map(([k, v]) => ({ k, w: v }))).k;
      c.left = 60 + rnd() * 180;
    }
    const kind = w.forced || c.kind;
    const W = WEATHER[kind];
    // Schnee legt sich (ca. 40 Spielminuten bis dicht), schmilzt langsam; Nässe trocknet ab
    const snowRate = W.snow > 0 ? 0.025 * W.snow : (cl === 'alpin' ? -0.002 : -0.006);
    w.snow[cl] = clamp(w.snow[cl] + snowRate * dMin, cl === 'alpin' ? 0.35 : 0, 1);
    const wetRate = W.rain > 0 ? 0.03 : (W.snow > 0 ? 0 : -0.004);
    w.wet[cl] = clamp(w.wet[cl] + wetRate * dMin, 0, 1);
  }
}

export function weatherKind(w, climate) { return w.forced || w[climate].kind; }

// Darstellungs-Intensitäten (weich nachgeführt, damit Übergänge nicht springen)
export const live = { cloud: 0, rain: 0, snow: 0, storm: 0, windBase: 0.3, kind: 'klar', env: 'outdoor' };
export function easeLive(w, climate, env, dt) {
  const W = WEATHER[weatherKind(w, climate)];
  const out = env === 'outdoor';
  const k = Math.min(1, dt * 0.5);
  live.cloud += ((out ? W.cloud : 0) - live.cloud) * k;
  live.rain += ((out ? W.rain : 0) - live.rain) * k;
  live.snow += ((out ? W.snow : 0) - live.snow) * k;
  live.storm += ((out ? W.storm : 0) - live.storm) * k;
  live.windBase += ((out ? W.wind + (climate === 'alpin' ? 0.2 : 0) : 0) - live.windBase) * k;
  live.kind = weatherKind(w, climate); live.env = env;
}
export function snapLive(w, climate, env) { for (let i = 0; i < 40; i++) easeLive(w, climate, env, 1); }

// Wind an einer Stelle: Grundwind + Böen, die über die Karte wandern. Drinnen immer 0.
export function windAt(x, y, T) {
  if (live.env !== 'outdoor') return 0;
  const g = vnoise(x * 0.012 - T * 0.35, y * 0.02, 7);
  const gust = Math.max(0, g - 0.45) * 2.2;
  return live.windBase * (0.55 + gust) * (1 + 0.15 * Math.sin(T * 1.7));
}
