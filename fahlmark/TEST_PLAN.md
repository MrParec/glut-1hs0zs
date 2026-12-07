# Testplan

## Grundsatz
Schlank: Pro Änderung laufen nur die Prüfungen, die sie berühren, plus ein kurzer Start-Test. Der volle Lauf (`node tests/run.js`, rund 1 Minute) vor jeder Auslieferung einer neuen Phase oder eines Kapitels. Jeder behobene Fehler bekommt eine Prüfung, damit er nicht zurückkommt.

## Automatisch (`tests/run.js`)
| Nr. | Prüfung |
|---|---|
| T01 | Start ohne Fehler, alle Registries gültig |
| T02 | Schritte → MP: 2.999 → 2, 5.000 → 5, 9.999 → 9, 10.000 → 12, 30.000 → 12 |
| T03 | Lifeboard nimmt keine Tage in der Zukunft an |
| T04 | Tageswert ergibt MP-Guthaben im Spielstand |
| T05 | Testgelände per F9 erreichbar |
| T06 | Ort-Banner erscheint |
| T07 | Neue Kachel kostet MP, Rückweg frei |
| T08 | Zu wenig MP: keine Abbuchung |
| T09 | Rucksack ↔ Truhe ohne Verlust oder Duplikat |
| T10 | Fehlgeschlagene Buchung ändert nichts |
| T11 | Drinnen kein Wind, kein Regen |
| T12 | Höhle kein Regen, kein Wind |
| T13 | Draußen regnet es bei Regenwetter |
| T14 | Kampf: Sieg gibt XP, zurück in die Welt |
| T15 | Kampf: Flucht endet sauber |
| T16 | Kampf: Niederlage im Testgelände heilt voll |
| T17 | Testgelände verändert den echten Spielstand nicht |
| T18 | Speichern und Neuladen behält Werte |
| T19 | Import lehnt falsches Format, negative Werte und unbekannte Gegenstände ab |
| T20 | Bildzeit unter 16 ms |
| T21 | Keine Konsolenfehler im ganzen Lauf |

## Sichtprüfung (Bildschirmfotos)
Tag am Haus · Abend am Lagerfeuer · Nacht mit Regen · Schneesturm am Gipfel · Höhle ohne und mit Licht · Stube · Kampf · Rucksack · Lifeboard · Karte · Testgelände-Werkzeuge.

## Noch offen (manuell durch Spielen)
Ton und Musik anhören · Touch auf dem Handy · Tastenbelegung ändern · Gespräch, das in einen Kampf kippt · Fähigkeiten und Items im Kampf · Ziehen und Ablegen im Rucksack mit der Maus.
