// Gegner-Sprites für die Kampfszene (gleiche Pixelgröße wie die Welt, Kampf läuft in 240×135).
import { Painter, shade } from './pixel.js';
import { hash2, vnoise } from '../core/util.js';
import { figureCanvas, LOOKS, HERO_LOOK, FIG_W, FIG_H } from './figure.js';

const OUT = [20, 14, 18];
const cache = new Map();

function paint(key, w, h, fn) {
  if (cache.has(key)) return cache.get(key);
  const p = new Painter(w, h); fn(p); p.outline(OUT);
  const c = p.toCanvas();
  cache.set(key, c);
  return c;
}

const ART = {
  wolf(f) {
    return paint('wolf' + f, 50, 36, (p) => {
      const fur = [96, 92, 90], dark = [64, 60, 62], belly = [130, 124, 118], eye = [230, 120, 50];
      const b = f ? 1 : 0;
      // Körper
      p.ell(24, 18 + b, 14, 7, (x, y, dx, dy) => shade(dy > 0.4 ? belly : fur, 1.1 - dy * 0.2 + (vnoise(x / 2, y / 2) - 0.5) * 0.3));
      // Hals/Kopf (links, schaut nach rechts zum Helden)
      p.ell(38, 12 + b, 7, 6, (x, y, dx, dy) => shade(fur, 1.15 - dy * 0.2));
      for (let k = 0; k < 7; k++) p.hline(42, 47 - Math.floor(k / 2), 13 + b + Math.floor(k / 2), k > 3 ? dark : fur); // Schnauze
      p.px(47, 13 + b, [30, 24, 24]);
      p.px(40, 10 + b, eye); p.px(41, 10 + b, eye);
      p.px(35, 5 + b, dark); p.px(36, 4 + b, dark); p.px(36, 5 + b, fur); p.px(39, 5 + b, dark); p.px(40, 4 + b, dark);
      // Beine
      for (const [x, o] of [[14, 0], [18, 1], [30, 1], [34, 0]]) for (let y = 23 + b; y < 33; y++) { p.px(x + (y > 29 ? o : 0), y, dark); p.px(x + 1 + (y > 29 ? o : 0), y, fur); }
      // Schwanz
      for (let k = 0; k < 9; k++) p.ell(10 - k, 14 - k * 0.6 + b, 2.2, 1.8, shade(fur, 0.9));
      // Asche-Glut im Fell
      for (let k = 0; k < 6; k++) p.px(14 + Math.floor(hash2(k, 4) * 20), 13 + Math.floor(hash2(k, 5) * 7) + b, [200, 90, 40]);
    });
  },
  slime(f) {
    return paint('slime' + f, 34, 28, (p) => {
      const g = [110, 150, 70];
      const sq = f ? 1 : 0;
      p.ell(17, 17 + sq, 13 + sq, 9 - sq, (x, y, dx, dy) => shade(g, 1.25 - dy * 0.4 + (vnoise(x / 3, y / 3) - 0.5) * 0.2));
      p.ell(17, 10 + sq * 2, 7, 5, (x, y, dx, dy) => shade(g, 1.3 - dy * 0.3));
      p.px(13, 14 + sq, [30, 40, 20]); p.px(14, 14 + sq, [30, 40, 20]); p.px(20, 14 + sq, [30, 40, 20]); p.px(21, 14 + sq, [30, 40, 20]);
      p.hline(15, 19, 19 + sq, [50, 70, 30]);
      p.px(11, 9 + sq * 2, [230, 255, 210]); p.px(12, 9 + sq * 2, [230, 255, 210]);
      for (let k = 0; k < 4; k++) p.ell(8 + k * 6, 25, 1.5, 1, shade(g, 0.8));
    });
  },
  crow(f) {
    return paint('crow' + f, 34, 30, (p) => {
      const bk = [44, 42, 56], hi = [80, 78, 100], bone = [222, 214, 196];
      p.ell(15, 17, 8, 6, (x, y, dx, dy) => shade(bk, 1.2 - dy * 0.3));
      p.ell(23, 11, 5, 4, (x, y, dx, dy) => shade(bk, 1.2 - dy * 0.3));
      p.hline(27, 31, 11, bone); p.hline(27, 29, 12, shade(bone, 0.8));
      p.px(24, 10, [230, 60, 50]);
      // Flügel (2 Frames)
      if (f) { for (let k = 0; k < 10; k++) p.line(12, 14, 2 + k, 2 + Math.floor(k / 3), k % 2 ? hi : bk); }
      else { for (let k = 0; k < 10; k++) p.line(12, 16, 2 + k, 22 - Math.floor(k / 3), k % 2 ? hi : bk); }
      // Knochenrippen
      for (const x of [12, 15, 18]) p.line(x, 15, x, 20, bone);
      p.line(13, 23, 12, 27, [120, 100, 60]); p.line(17, 23, 18, 27, [120, 100, 60]);
      for (let x = 5; x < 9; x++) p.px(x, 18 + (x % 2), bk);
    });
  },
  bandit(f) { return figure('wegelagerer', LOOKS.wegelagerer, f); },
  brute(f) { return figure('raufbold', LOOKS.raufbold, f); },
};

function figure(key, look, f) {
  return figureCanvas(key, look, { dir: 'right', frame: 0, moving: false, breath: f, wind: 0 });
}
export function heroBattleCanvas(f, pose, lantern) {
  return figureCanvas('hero', HERO_LOOK, { dir: 'left', frame: pose === 'walk' ? f * 2 + 1 : 0, moving: pose === 'walk', breath: f, wind: 0, lantern, pose: pose === 'attack' ? 'attack' : '' });
}
export function enemyCanvas(art, f) { return ART[art](f); }
export const FIGURE_SIZE = [FIG_W, FIG_H];

// Weiße Silhouette für Treffer-Blitz
const flashCache = new WeakMap();
export function flashOf(c) {
  if (flashCache.has(c)) return flashCache.get(c);
  const k = document.createElement('canvas'); k.width = c.width; k.height = c.height;
  const x = k.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#fff6e8'; x.fillRect(0, 0, k.width, k.height);
  flashCache.set(c, k);
  return k;
}
