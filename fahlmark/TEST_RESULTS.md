# Testergebnisse

## Lauf vom 2026-12-07 (v0.1.0 · Phase 1)

Umgebung: Chromium headless (Playwright), gebaute index.html.

| Nr. | Prüfung | Ergebnis | Detail |
|---|---|---|---|
| T01 | Start ohne Fehler, Registries gültig | TESTED_PASS |  |
| T02 | MP aus Schritten (1.000 = 1 MP, Deckel 10, +2 ab 10.000) | TESTED_PASS | [2,5,9,12,12] |
| T03 | Keine Einträge in der Zukunft | TESTED_PASS |  |
| T04 | Tageswert ergibt MP-Guthaben im Spielstand | TESTED_PASS | {"bal":7,"lv":null} |
| T05 | Testgelände per F9 erreichbar | TESTED_PASS |  |
| T06 | Ort-Banner erscheint beim Betreten | TESTED_PASS | PrüfwieseAbseits jeder Karte · neu entde |
| T07 | Neue Kachel kostet MP, Rückweg ist frei | TESTED_PASS | {"c1":3,"mp":7,"place":"test_gipfel","cost":0} |
| T08 | Zu wenig MP: nichts wird abgebucht | TESTED_PASS |  |
| T09 | Verschieben zwischen Rucksack und Truhe ohne Verlust/Duplikat | TESTED_PASS | {"n0":10,"n1":10,"n2":10,"failed":true,"kraut":7} |
| T10 | Fehlgeschlagene Buchung ändert nichts (atomar) | TESTED_PASS |  |
| T11 | Drinnen: kein Wind, kein Regen | TESTED_PASS | {"wind":0,"rain":0,"n":0} |
| T12 | Höhle: kein Regen, kein Wind | TESTED_PASS | {"wind":0,"rain":0,"n":0} |
| T13 | Draußen regnet es bei Regenwetter | TESTED_PASS | {"rain":0.9999999999996705,"n":180} |
| T14 | Kampf: Sieg gibt XP und kehrt in die Welt zurück | TESTED_PASS | {"win":"Sieg!","xp0":0,"xp":18,"mode":"world"} |
| T15 | Kampf: Flucht endet sauber | TESTED_PASS | Entkommen |
| T16 | Kampf: Niederlage im Testgelände heilt voll, kein Hängenbleiben | TESTED_PASS | {"lost":"Niederlage","hp":58,"max":58} |
| T17 | Testgelände verändert den Spielstand nicht | TESTED_PASS |  |
| T18 | Speichern und Neuladen behält Testgelände und Lifeboard | TESTED_PASS | {"gold":777,"steps":7000} |
| T19 | Import prüft Format, Werte und Gegenstände | TESTED_PASS | [true,false,false,false] |
| T20 | Bildzeit unter 16 ms (Headless) | TESTED_PASS | 3.6 ms |
| T21 | Keine Konsolenfehler im ganzen Lauf | TESTED_PASS |  |

**21 von 21 bestanden.**

## Sichtprüfung
Alle Szenen aus TEST_PLAN.md angesehen. Behoben während der Prüfung: Wolkenschatten als grobe Rechtecke (jetzt fein, im Schneesturm aus), Schneedecke mit Rastermuster (jetzt Rauschen), Felswände im Schnee ohne Kontur (jetzt Schneekappe, Verwehung, Kante), Laterne zu schwach, kleine Knöpfe in Fenstern verrutscht (Namenskonflikt einer CSS-Klasse).
