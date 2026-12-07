// Lifeboard-Regeln: aus echten Tageswerten werden MP, XP und Grundwerte.
// Alles wird aus den Tagesdaten abgeleitet (idempotent): Nachträge und Korrekturen
// rechnen sauber neu, nichts wird doppelt gutgeschrieben.
import { SideQuests } from './registry.js';

export const LB_RULES = {
  stepGoal: 5000,          // Basis-Tagesziel
  stepsPerMP: 1000,        // 1.000 Schritte = 1 MP
  mpDailyCap: 10,          // aus Schritten höchstens 10 MP pro Tag ...
  mpOverBonusAt: 10000,    // ... plus Bonus ab 10.000 Schritten
  mpOverBonus: 2,          // = höchstens 12 MP pro Tag
  waterGoal: 2500,
  trainingsPerWeek: 3,
  newTileCost: 2,          // Standardkosten für eine neue Kachel
};

// XP-Werte für echte Taten (pro Tag)
export const LB_XP = {
  stepGoal: 20, stepExtraPer1000: 5, stepExtraMax: 25,
  water: 10, mobility: 15, side: 15, meal: 5, mealMax: 2, cook: 15,
  house: 8, houseMax: 3, training: 40, trainingMax: 2, app: 5, appMax: 4,
};

// Haushalts-Aufgaben (Chips)
export const HOUSE_TASKS = [
  ['abwasch', 'Abwasch'], ['muell', 'Müll raus'], ['saugen', 'Saugen'], ['wischen', 'Wischen'], ['putzen', 'Bad/Küche putzen'], ['waesche', 'Wäsche'], ['aufraeumen', 'Aufräumen'],
];

// Trainings-Rotation wie im bisherigen Tracker
export const TRAININGS = [
  { id: 'core', type: 'Rücken & Core', why: 'Gesäß und tiefe Bauchmuskeln stark, Hüftbeuger lang. Das richtet das Becken auf.',
    ex: (r, s) => [['Glute Bridge', r(12)], ['Dead Bug', r(6) + '/Seite'], ['Bird Dog', r(6) + '/Seite'], ['Unterarmstütz', s(20)], ['Hüftbeuger dehnen', '45 s/Seite']] },
  { id: 'db', type: 'Kurzhantel & Board', why: 'Ganzkörper mit Hantel und Liegestütz-Board. Rücken gerade, Bauch fest.',
    ex: (r, s) => [['Goblet Squat', r(10)], ['Einarmiges Rudern', r(8) + '/Seite'], ['Liegestütz am Board', r(6)], ['Rumänisches Kreuzheben, leicht', r(10)], ['Hollow Hold', s(15)]] },
  { id: 'run', type: 'Laufen', why: 'Gehen und Laufen im Wechsel. Tempo so, dass du noch reden kannst.',
    ex: (r, s, runs) => [['Einlaufen: zügig gehen', '5 min'], ['Laufen', Math.min(1 + Math.floor(runs / 2), 10) + ' min'], ['Gehen', '2 min'], ['Wiederholen', '6 Runden'], ['Auslaufen: gehen', '5 min']] },
];
export const MOBILITY = [['Katze-Kuh', '10×'], ['Hüftbeuger dehnen (Ausfallschritt-Kniestand)', '45 s/Seite'], ['Glute Bridge', '15×'], ['Dead Bug', '10×'], ['Kindhaltung', '45 s']];

// Tägliche Komfortzonen-/Lern-Nebenquests
const SQ = [
  ['liegestuetz', '10 Liegestütze am Stück (Knie erlaubt)', 'koerper'],
  ['lesen', '10 Seiten lesen', 'geist'],
  ['skill', '20 Minuten einen Skill üben (Sprache, Instrument, Zeichnen …)', 'geist'],
  ['treppe', 'Treppe statt Aufzug, mindestens 3 Stockwerke', 'koerper'],
  ['spaziergang', '10 Minuten Spaziergang direkt nach dem Essen', 'koerper'],
  ['gemuese', 'Gemüse zu jeder Mahlzeit', 'koerper'],
  ['suess', 'Heute keine Süßgetränke', 'disziplin'],
  ['kniebeugen', '20 Kniebeugen über den Tag verteilt', 'koerper'],
  ['dehnen', 'Vor dem Schlafen 5 Minuten dehnen', 'koerper'],
  ['handy', 'Handy 1 Stunde vor dem Schlafen weglegen', 'disziplin'],
  ['bewerbung', 'Eine Bewerbung rausschicken', 'karriere'],
  ['ausgabe', 'Eine geplante Ausgabe bewusst streichen', 'disziplin'],
  ['rezept', 'Ein neues Rezept ausprobieren', 'geist'],
  ['aufraeumen15', '15 Minuten aufräumen', 'disziplin'],
  ['anrufen', 'Jemanden anrufen, mit dem du lange nicht gesprochen hast', 'geist'],
  ['kalt', '30 Sekunden kalt duschen am Ende', 'disziplin'],
  ['neues', 'Etwas Neues lernen und es jemandem erklären', 'geist'],
  ['laufweg', 'Einen Weg, den du sonst fährst, zu Fuß gehen', 'koerper'],
  ['notizen', '3 Dinge aufschreiben, die heute gut liefen', 'geist'],
  ['planche', '3× 20 Sekunden Hollow Hold', 'koerper'],
];
for (const [id, text, area] of SQ) SideQuests.add(id, { text, area });

// XP-Kurve: Bedarf für Level L → L+1 steigt spürbar, aber nicht absurd.
export const xpForNext = (L) => Math.round(60 * Math.pow(L, 1.45));
export const LEVEL_CAP_PHASE1 = 30;

// Grundwerte: Punkte aus echten Taten → Attributsstufe. Kosten steigen sanft.
export const ATTRS = [
  ['kra', 'Kraft', 'aus Training'],
  ['aus', 'Ausdauer', 'aus Schritten'],
  ['gei', 'Geist', 'aus Nebenquests und Lernen'],
  ['vit', 'Vitalität', 'aus Kochen, Wasser, Rücken-Routine und Haushalt'],
];
export const ATTR_BASE = 3;
export const attrCost = (cur) => 20 + 10 * (cur - ATTR_BASE); // Punkte für die nächste Stufe
