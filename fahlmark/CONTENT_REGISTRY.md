# Inhalts-Register

Alle Inhalte liegen in `src/data/` und werden beim Start geprüft. IDs sind stabil und dürfen nach Veröffentlichung nicht umbenannt werden (Spielstände verweisen darauf).

| Registry | Anzahl (Phase 1) | Datei |
|---|---|---|
| Items | 33 | `items.js` |
| Gegner | 5 | `combat.js` |
| Fähigkeiten | 11 (4 Held, 7 Gegner) | `combat.js` |
| Zustände | 10 (6 Kampf, 4 Welt) | `combat.js` |
| Beutetabellen | 5 | `combat.js` |
| Begegnungen | 6 | `combat.js` |
| Gelände | 14 | `world.js` |
| Objekte | 24 | `world.js` |
| Orte | 4 (nur Testgelände) | `world.js` |
| Dialoge | 1 (Testfigur) | `world.js` |
| Nebenquests | 20 | `lifeboard.js` |

## Items (IDs)
Material: holz, brett, stock, faser, stein, kohle, kupfererz, eisenerz, golderz, kupferbarren, eisenbarren, goldbarren
Kräuter und Beute: heilkraut, pilz, beeren, wolfsfell, schleimgel, knochen, muenzbeutel
Essen und Tränke: brot, eintopf, heiltrank, manatrank, ausdauertrank, mutwasser
Licht: fackel, laterne
Werkzeug: axt_stein, hacke_stein
Ausrüstung: schwert_rost, schwert_eisen, wams_leder, amulett_kraehe

## Orte (Testgelände, nicht Teil der Welt)
test_wiese, test_stube, test_hoehle, test_gipfel

Inhalte der echten Welt werden erst eingetragen, wenn sie gebaut sind. Story-Inhalte stehen nicht in diesem Repository.
