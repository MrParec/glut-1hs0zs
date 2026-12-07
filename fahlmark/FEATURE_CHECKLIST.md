# Feature-Checkliste

Stand: Phase 1 (v0.1.0). „Getestet“ heißt: automatische Prüfung in `tests/run.js` (Nummer in Klammern) oder Sichtprüfung per Bildschirmfoto (SP).

## Fundament
| Feature | Status |
|---|---|
| Eigenständige Einzeldatei, Build mit esbuild | TESTED_PASS (T01) |
| Fester Simulationstakt, Lücken gekappt, Tasten los bei Fokusverlust | IMPLEMENTED_UNTESTED |
| Registries mit stabilen IDs, Prüfung beim Start | TESTED_PASS (T01) |
| Ereignissystem mit Schutz gegen Endlosschleifen | IMPLEMENTED_UNTESTED |
| IndexedDB nach Bereichen, Autosave inkl. beim Verlassen | TESTED_PASS (T18) |
| Export/Import mit Prüfung | TESTED_PASS (T19) |
| Atomare Buchungen (`tx`) | TESTED_PASS (T10) |

## HUD und Oberfläche
| Feature | Status |
|---|---|
| Porträt mit Stufenabzeichen, Leben/Ausdauer/Mana, MP | TESTED_PASS (SP) |
| Wetteranzeige, Zustands-Symbole | TESTED_PASS (SP) |
| Iconleiste: Rucksack, Karte, Quests, Kodex (mit Hinweis-Punkt), Tagebuch, Charakter/Lifeboard, Menü | TESTED_PASS (SP) |
| Ort-Banner beim Betreten | TESTED_PASS (T06) |
| Tastenbelegung änderbar mit Konfliktwarnung | IMPLEMENTED_UNTESTED |
| Lautstärke, Oberflächengröße, große Schrift, weniger Bewegung, kein Blitzen | IMPLEMENTED_UNTESTED |
| Englische Oberfläche | NOT_STARTED |

## Lifeboard
| Feature | Status |
|---|---|
| Neuaufbau aus dem bisherigen Tracker, frischer Start | TESTED_PASS (SP) |
| Schritte → MP (Deckel, Bonus) | TESTED_PASS (T02, T04) |
| Keine Einträge in der Zukunft | TESTED_PASS (T03) |
| Wasser, Rücken-Routine, Essen, Kochen, Haushalt, Nebenquest | IMPLEMENTED_UNTESTED |
| Training 3×/Woche mit Rotation | IMPLEMENTED_UNTESTED |
| XP-Kurve, Stufe, Attributpunkte | IMPLEMENTED_UNTESTED |
| Verlauf und Nachtragen vergangener Tage | IMPLEMENTED_UNTESTED |
| Synchronisation mit Handy/Google | NOT_STARTED |

## Welt und Atmosphäre
| Feature | Status |
|---|---|
| Lokale Kacheln mit Rand-Pfeilen und Wegvorschau | TESTED_PASS (T07) |
| Neue Kachel kostet MP, bekannte frei, zu wenig MP bucht nichts ab | TESTED_PASS (T07, T08) |
| Weltkarte mit Nebel und Heldenmarker | PARTIAL (nur Testgelände-Karte) |
| Tag/Nacht mit Sonnenstand und Schatten | TESTED_PASS (SP) |
| Lichtquellen (Laterne, Fackel, Feuer, Kerzen) | TESTED_PASS (SP) |
| Dunkelheit ohne Licht: Warnung, langsamer, schlechter treffen | TESTED_PASS (SP) |
| Wind nur draußen | TESTED_PASS (T11, T12) |
| Regen, Schnee, Schneesturm; kein Regen in Höhlen, Tropfen dort | TESTED_PASS (T11–T13, SP) |
| Fußspuren, Schrittgeräusche je Untergrund | IMPLEMENTED_UNTESTED |
| Musik und Umgebungston (Web Audio) | IMPLEMENTED_UNTESTED (nicht abgehört) |
| Startdorf, echte Welt, Kapitel 1 | NOT_STARTED (Phase 2) |

## Kampf
| Feature | Status |
|---|---|
| Übergang mit Musikwechsel, Zugreihenfolge sichtbar | TESTED_PASS (SP) |
| Angriff, Fähigkeiten, Items, Flucht | PARTIAL (Angriff und Flucht getestet) |
| Sieg mit XP/Gold/Beute | TESTED_PASS (T14) |
| Flucht ohne Hängenbleiben | TESTED_PASS (T15) |
| Niederlage fair (Testgelände: voll geheilt) | TESTED_PASS (T16) |
| Gespräch kippt in Kampf (Testfigur) | IMPLEMENTED_UNTESTED |

## Inventar
| Feature | Status |
|---|---|
| Rucksack 24 Plätze, Truhe, Ziehen/Stapeln/Tauschen | TESTED_PASS (T09) |
| Ausrüstung (Waffe, Rüstung, Licht, Schmuck) | IMPLEMENTED_UNTESTED |
| Item-Katalog mit 32×32-Symbolen | TESTED_PASS (SP) |

## Testgelände
| Feature | Status |
|---|---|
| Versteckt (F9 oder 5× auf den Schriftzug) | TESTED_PASS (T05) |
| Werkzeuge: Zeit, Wetter, Licht, Werte, MP, Items, Kämpfe, Lifeboard-Simulator, Teleport | TESTED_PASS (SP) |
| Verändert den echten Spielstand nicht | TESTED_PASS (T17) |

## Spätere Phasen
NPCs mit Tagesplänen und Gedächtnis, Arbeitsruf, Sondergäste · Rohstoffe mit Nachwachsen · Handwerk, Kochen, Tränke · Heimstatt und Reiselager · Handel und Ruf · Dungeons, Schatzsuchen: alle NOT_STARTED.
