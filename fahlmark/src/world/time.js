// Spielzeit: 1 echte Sekunde = 1 Spielminute (ein Spieltag ≈ 24 Minuten).
import { clamp, smooth } from '../core/util.js';

export const MIN_PER_SEC = 1;

export const hourOf = (min) => ((min / 60) % 24 + 24) % 24;
export const dayOf = (min) => Math.floor(min / 1440) + 1;

export function phaseOf(min) {
  const h = hourOf(min);
  if (h >= 5 && h < 9) return { id: 'morgen', name: 'Morgen' };
  if (h >= 9 && h < 17) return { id: 'tag', name: 'Tag' };
  if (h >= 17 && h < 21) return { id: 'abend', name: 'Abend' };
  return { id: 'nacht', name: 'Nacht' };
}

export function clockText(min) {
  const h = Math.floor(hourOf(min)), m = Math.floor(((min % 60) + 60) % 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

// Sonnenstand: Tageslicht 0..1, Sonnenrichtung (für Schatten) und Lichtfarbe
export function sunAt(min) {
  const h = hourOf(min);
  let dl;
  if (h < 5) dl = 0;
  else if (h < 7.5) dl = smooth((h - 5) / 2.5);
  else if (h < 18) dl = 1;
  else if (h < 21) dl = 1 - smooth((h - 18) / 3);
  else dl = 0;
  // Sonne wandert von Osten (6 Uhr) nach Westen (20 Uhr)
  const t = clamp((h - 6) / 14, 0, 1);
  const az = Math.PI * t;           // 0 = Osten, PI = Westen
  const elev = Math.sin(Math.PI * t); // 0 am Horizont, 1 mittags
  // Lichtfarbe: Morgen-/Abendröte, Mittag neutral, Nacht bläulich (Mond)
  const warm = clamp(1 - elev * 1.6, 0, 1) * dl;
  const day = [1 - 0.02 * warm, 1 - 0.18 * warm, 1 - 0.38 * warm];
  const night = [0.16, 0.19, 0.33];
  const col = [0, 1, 2].map((i) => night[i] + (day[i] - night[i]) * dl);
  return { dl, az, elev, col, warm };
}
