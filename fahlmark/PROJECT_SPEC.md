# Fahlmark – Projektspezifikation (verdichtet)

Status-Werte in allen Dokumenten: NOT_STARTED · IN_PROGRESS · IMPLEMENTED_UNTESTED · TESTED_PASS · TESTED_FAIL · PARTIAL · BLOCKED

## Vision
Ein browserbasiertes 2.5D-Pixel-Dark-Fantasy-RPG (32×32-Raster, Draufsicht in 3/4-Perspektive, Vorbilder in Stimmung: Stoneshard, Eastward). Das Spiel ist an ein **Lifeboard** gekoppelt: echte Tageswerte (Schritte, Training, Rücken-Routine, Kochen, Essen, Haushalt, Nebenquest) erzeugen Bewegungspunkte (MP), Erfahrung und Attributpunkte. Das Spiel soll motivieren, ohne zu blockieren.

## Leitregeln
- **Kein Stillstand:** Fehlt ein einzelner Wert, ist das Spiel nie blockiert. Bekannte Kacheln sind immer kostenlos erreichbar.
- **Spoilerfrei:** Story, Orte und Gegner werden nur gezeigt, wenn sie freigeschaltet sind. Dieses Repository enthält keine Story-Spoiler.
- **Ehrlich:** Kein Feature gilt als fertig, das nicht getestet ist. Status steht in FEATURE_CHECKLIST.md.
- **Eigene Inhalte:** Grafik, Ton und Musik werden im Code erzeugt. Keine fremden oder geschützten Assets, keine bezahlten APIs.
- **Zugänglich:** Farben nie allein als Bedeutungsträger (immer Symbol oder Text dazu); „erledigt“ wird blau dargestellt.

## Lifeboard-Regeln
| Regel | Wert |
|---|---|
| Schrittziel (Basis) | 5.000 |
| Umrechnung | 1.000 Schritte = 1 MP |
| MP-Tagesdeckel | 10, +2 Bonus ab 10.000 Schritten (max. 12) |
| Neue Kachel | meist 2 MP (Ort kann abweichen), Erstbesuch |
| Bekannte Kachel | kostenlos |
| Wasserziel | 2,5 l |
| Training | 3× pro Woche, Rotation Rücken & Core → Kurzhantel & Board → Laufen |
| Täglich | Rücken-Routine, Essen eintragen, frisch kochen, Haushalt (bis 3), Nebenquest (Komfortzone oder Lernen) |
| Stufenkurve | XP bis zur nächsten Stufe = round(60 · L^1,45), Phase-1-Deckel Stufe 30 |

## Struktur
- Akt I mit 4 Kapiteln. Spätere Akte hängen sich als neue Kartenteile an, ohne alte Spielstände zu brechen.
- Biome: Start-Tal mit Dorf, Wälder, Flüsse, Gebirge mit Schnee und Schneesturm, Höhlen.
- Weltkarte aus lokalen Kacheln mit Rand-Pfeilen, Wegvorschau mit Kosten, Nebel des Unbekannten, Heldenmarker.
- Ort-Banner beim Betreten.

## Systeme (Gesamtumfang)
HUD · Tag/Nacht · Wetter · Licht und Dunkelheit · Rundenkampf · NPCs mit Berufen, Tagesplänen und Gedächtnis (inkl. „Arbeitsruf“ für späte Spieler, Sondergäste) · Heimstatt mit Ausbau · Reiselager · Rohstoffe mit Nachwachsen · Inventar · Kochen · Tränke · Handwerk · Handel mit Ruf und Schutz vor Arbitrage · Schatzsuchen · Dungeons · verstecktes Testgelände.

## Technik
Siehe ARCHITECTURE.md. Kurz: Vanilla-JS-Module, gebündelt zu einer einzelnen HTML-Datei, IndexedDB nach Bereichen, Autosave überall, feste Simulationsschritte, datengetriebene Registries mit Prüfung beim Start.

## Phasen
1. Fundament, HUD, Lifeboard, Inventar, Kampfkern, Testgelände
2. Startdorf, NPCs, Kapitel 1
3. Rohstoffe und Handwerk
4. Heimstatt, Beet, Reiselager
5. Kampf-Ausbau, Dungeons
6. Kapitel 2–4
7. Geräte-Synchronisation, Feinschliff, englische Oberfläche
