// Kampfdaten: Status-Effekte, Fähigkeiten, Gegner, Beute, Begegnungen.
import { Statuses, Skills, Enemies, LootTables, Encounters } from './registry.js';

// Status-Effekte. sym = farbunabhängiges Symbol (auch für Rot-Grün-Schwäche lesbar).
Statuses.add('brennen', { name: 'Brennen', sym: '🔥', icon: 'fire', dot: 4, turns: 3, bad: true, desc: 'Verliert jede Runde 4 Leben.' });
Statuses.add('gift', { name: 'Vergiftet', sym: '☠', icon: 'poison', dot: 3, turns: 4, bad: true, desc: 'Verliert jede Runde 3 Leben.' });
Statuses.add('benommen', { name: 'Benommen', sym: '✷', icon: 'stun', skip: true, turns: 1, bad: true, desc: 'Setzt den nächsten Zug aus.' });
Statuses.add('blutung', { name: 'Blutung', sym: '◆', icon: 'bleed', dot: 2, turns: 3, bad: true, desc: 'Verliert jede Runde 2 Leben.' });
Statuses.add('schutz', { name: 'Wachsam', sym: '⛨', icon: 'shield', def: 4, turns: 2, bad: false, desc: '+4 Verteidigung.' });
Statuses.add('mut', { name: 'Mutig', sym: '▲', icon: 'up', atkMul: 1.3, turns: 3, bad: false, desc: 'Schlägt 30 % härter zu.' });
// Welt-Zustände (außerhalb des Kampfes)
Statuses.add('satt', { name: 'Satt', sym: '◉', icon: 'food', world: true, bad: false, desc: 'Ausdauer erholt sich schneller.' });
Statuses.add('dunkel', { name: 'Stockfinster', sym: '◐', icon: 'dark', world: true, bad: true, desc: 'Ohne Licht siehst du kaum etwas und kommst nur langsam voran.' });
Statuses.add('nass', { name: 'Durchnässt', sym: '≈', icon: 'wet', world: true, bad: false, desc: 'Regen. Nichts Schlimmes, nur ungemütlich.' });
Statuses.add('erschoepft', { name: 'Erschöpft', sym: '▼', icon: 'down', world: true, bad: true, desc: 'Keine Ausdauer mehr. Rasten oder essen hilft.' });

// Fähigkeiten. kind: phys | magic | self. cost: {sta|mana}
Skills.add('wuchtschlag', { name: 'Wuchtschlag', kind: 'phys', mult: 1.6, cost: { sta: 8 }, target: 'enemy', desc: 'Ein schwerer Hieb mit vollem Gewicht. Kostet 8 Ausdauer.' });
Skills.add('funkenstoss', { name: 'Funkenstoß', kind: 'magic', mult: 1.25, ignoreDef: 0.5, cost: { mana: 6 }, apply: { id: 'brennen', chance: 0.35 }, target: 'enemy', desc: 'Ein Stoß aus Funken. Kann Brennen verursachen. Kostet 6 Mana.' });
Skills.add('wachsam', { name: 'Wachsamkeit', kind: 'self', cost: { mana: 4 }, apply: { id: 'schutz', chance: 1 }, target: 'self', desc: 'Zwei Runden lang +4 Verteidigung. Kostet 4 Mana.' });
Skills.add('durchatmen', { name: 'Durchatmen', kind: 'self', cost: {}, restore: { sta: 18, hp: 4 }, target: 'self', desc: 'Kurz sammeln: +18 Ausdauer, +4 Leben. Kostet den Zug.' });
// Gegner-Fähigkeiten
Skills.add('biss', { name: 'Biss', kind: 'phys', mult: 1.0, target: 'enemy' });
Skills.add('ansprung', { name: 'Ansprung', kind: 'phys', mult: 1.35, apply: { id: 'blutung', chance: 0.3 }, target: 'enemy' });
Skills.add('schleimspritzer', { name: 'Schleimspritzer', kind: 'magic', mult: 0.8, apply: { id: 'gift', chance: 0.5 }, target: 'enemy' });
Skills.add('picken', { name: 'Picken', kind: 'phys', mult: 0.9, target: 'enemy' });
Skills.add('hieb', { name: 'Hieb', kind: 'phys', mult: 1.1, target: 'enemy' });
Skills.add('tritt', { name: 'Dreckiger Tritt', kind: 'phys', mult: 0.7, apply: { id: 'benommen', chance: 0.25 }, target: 'enemy' });
Skills.add('kopfnuss', { name: 'Kopfnuss', kind: 'phys', mult: 0.9, apply: { id: 'benommen', chance: 0.15 }, target: 'enemy' });

export const HERO_SKILLS = ['wuchtschlag', 'funkenstoss', 'wachsam', 'durchatmen'];

// Gegner. art = Malanweisung für render/enemies.js
Enemies.add('aschwolf', { name: 'Aschwolf', hp: 34, atk: 7, def: 2, spd: 9, xp: 18, gold: [0, 2], loot: 'l_wolf', skills: [['biss', 3], ['ansprung', 1]], art: 'wolf', fleeOk: true });
Enemies.add('moderschleim', { name: 'Moderschleim', hp: 28, atk: 5, def: 4, spd: 3, xp: 12, gold: [0, 1], loot: 'l_schleim', skills: [['biss', 1], ['schleimspritzer', 2]], art: 'slime', fleeOk: true });
Enemies.add('knochenkraehe', { name: 'Knochenkrähe', hp: 18, atk: 5, def: 1, spd: 12, xp: 10, gold: [0, 1], loot: 'l_kraehe', skills: [['picken', 1]], art: 'crow', fleeOk: true });
Enemies.add('wegelagerer', { name: 'Wegelagerer', hp: 46, atk: 8, def: 3, spd: 6, xp: 26, gold: [4, 10], loot: 'l_bandit', skills: [['hieb', 3], ['tritt', 1]], art: 'bandit', fleeOk: true });
Enemies.add('raufbold', { name: 'Raufbold Brack', hp: 40, atk: 6, def: 2, spd: 5, xp: 15, gold: [2, 5], loot: 'l_raufbold', skills: [['hieb', 2], ['kopfnuss', 1]], art: 'brute', fleeOk: true });

LootTables.add('l_wolf', { rolls: [{ item: 'wolfsfell', chance: 0.6, n: [1, 1] }, { item: 'knochen', chance: 0.15, n: [1, 1] }] });
LootTables.add('l_schleim', { rolls: [{ item: 'schleimgel', chance: 0.7, n: [1, 2] }, { item: 'heilkraut', chance: 0.2, n: [1, 1] }] });
LootTables.add('l_kraehe', { rolls: [{ item: 'knochen', chance: 0.6, n: [1, 1] }, { item: 'beeren', chance: 0.2, n: [1, 2] }] });
LootTables.add('l_bandit', { rolls: [{ item: 'muenzbeutel', chance: 0.4, n: [1, 1] }, { item: 'brot', chance: 0.3, n: [1, 1] }, { item: 'heiltrank', chance: 0.15, n: [1, 1] }] });
LootTables.add('l_raufbold', { rolls: [{ item: 'brot', chance: 0.5, n: [1, 1] }, { item: 'mutwasser', chance: 0.25, n: [1, 1] }] });

Encounters.add('t_wolf', { name: 'Ein Aschwolf', enemies: ['aschwolf'], bg: 'wiese' });
Encounters.add('t_rudel', { name: 'Zwei Aschwölfe', enemies: ['aschwolf', 'aschwolf'], bg: 'wiese' });
Encounters.add('t_gemischt', { name: 'Schleim und Krähen', enemies: ['knochenkraehe', 'moderschleim', 'knochenkraehe'], bg: 'wiese' });
Encounters.add('t_bandit', { name: 'Wegelagerer', enemies: ['wegelagerer'], bg: 'wiese' });
Encounters.add('t_hoehle', { name: 'Etwas in der Dunkelheit', enemies: ['moderschleim', 'moderschleim'], bg: 'hoehle' });
Encounters.add('t_raufbold', { name: 'Raufbold Brack', enemies: ['raufbold'], bg: 'wiese' });
