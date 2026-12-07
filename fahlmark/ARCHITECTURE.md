# Architektur

## Aufbau
- `src/` – ES-Module, keine Fremdbibliotheken.
- `build.mjs` – bündelt mit esbuild (IIFE) und schreibt **eine** eigenständige `index.html` (CSS und JS eingebettet).
- `dev.html` – lädt die Module direkt (Entwicklung).
- `tests/run.js` – Playwright-Prüfungen gegen die gebaute Datei.

Bauen: `ESBUILD=<pfad zu esbuild> node build.mjs`

## Module
| Ordner | Inhalt |
|---|---|
| `core/` | `loop` (fester Takt 50 Hz, max. 10 Schritte, große Lücken gekappt), `input` (Tastenbelegung, alle Tasten los bei Fokusverlust), `events` (Warteschlange, max. 500 Ereignisse pro Durchlauf gegen Endlosschleifen), `rng`, `util` |
| `data/` | Registries mit stabilen IDs (`/^[a-z0-9_]+$/`, Duplikate verboten): Items, Gegner, Fähigkeiten, Zustände, Beute, Begegnungen, Gelände, Objekte, Orte, Dialoge, Nebenquests. `validate.js` prüft alle Verweise beim Start; ein Fehler stoppt mit Klartext-Meldung. |
| `state/` | `store` (Spielstände Story, Testgelände, Lifeboard; `tx()` = atomare Buchung: Kopie → Änderung → Invarianten prüfen → tauschen), `inventory`, `lifeboard` (alle Werte aus Tagesdaten abgeleitet, idempotent), `character`, `save` |
| `world/` | `map` (Karten aus Zeichen-Layouts, Kollision, A*-Wegfindung), `time` (1 echte Sekunde = 1 Spielminute, Sonnenstand), `weather` (Markov-Kette je Klima, sanfte Übergänge, Wind nur draußen) |
| `render/` | Pixel-Maler, Bodenbild pro Ort einmal gemalt, Schnee- und Nässe-Schichten zwischengespeichert, Objekt-Sprites, Figur aus Einzelteilen, Partikel, Licht-Durchgang (Lichtpuffer, gestufte Lichtkegel, Nebel), Kampfgrafik |
| `audio/` | Web-Audio-Synthese: Musik (Welt, Höhle, Kampf), Umgebungsgeräusche, Schritte je Untergrund |
| `combat/` | `combat` (Regeln, rein), `battle-scene` (Darstellung, Menü, Ergebnis per `tx`) |
| `ui/` | HUD, Fenster (Rucksack, Karte, Quests, Kodex, Tagebuch, Charakter/Lifeboard, Menü), Dialoge, Testgelände-Werkzeuge, Einstellungen |

## Speichern
- IndexedDB `fahlmark`, Stores: `meta`, `player`, `tiles`, `homestead`, `npcs`, `regrowth`, `progress`, `lifeboard`.
- localStorage nur für kleine Oberflächen-Einstellungen (`fahlmark-ui-v1`).
- Autosave: nach Änderungen (600 ms gebündelt), Lifeboard (400 ms), alle 15 s, beim Verlassen (`visibilitychange`, `pagehide`, `beforeunload`).
- Schreibzugriffe laufen nacheinander; eine Revisionsnummer verhindert, dass ältere Stände neuere überschreiben.
- Export/Import als JSON mit Prüfung (Format, Version, Gegenstände, Orte, Werte, Invarianten).
- Testgelände hat einen eigenen Spielstand und ist mit der echten Welt nicht verbunden (beim Start geprüft).

## Darstellung
Interne Auflösung 480×270, ganzzahlig hochskaliert. Kampf 240×135. Kachelgröße 32 px.
Reihenfolge je Bild: Boden → Schnee/Nässe → Schatten → Objekte und Figuren (nach Y sortiert) → Partikel → Licht → leuchtende Pixel → Schneeflocken → Hinweise.

## Prüf-Schnittstelle
`window.__fm.api` stellt Funktionen für automatische Tests bereit. Sie ist keine Spielfunktion.
