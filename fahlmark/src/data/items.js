// Item-Katalog. icon = Malanweisung für den 32×32-Ikonenmaler (render/icons.js).
import { Items } from './registry.js';

const M = (id, name, icon, extra = {}) => Items.add(id, { name, cat: 'material', stack: 50, value: 1, icon, desc: '', ...extra });

// Rohstoffe & Materialien
M('holz', 'Holz', { p: 'log' }, { desc: 'Ein ordentlicher Scheit. Brennt, baut, splittert.', value: 2 });
M('brett', 'Brett', { p: 'plank' }, { desc: 'Gesägt und halbwegs gerade.', value: 4 });
M('stock', 'Stock', { p: 'stick' }, { desc: 'Für Werkzeuge. Oder zum Herumfuchteln.', value: 1 });
M('faser', 'Pflanzenfaser', { p: 'fiber' }, { desc: 'Zäh genug für Seile und Verbände.', value: 1 });
M('stein', 'Bruchstein', { p: 'stone' }, { desc: 'Kalt, grau, verlässlich.', value: 1 });
M('kohle', 'Kohle', { p: 'ore', rock: '#3a3a40', fleck: '#121216' }, { desc: 'Schwarz und staubig. Hält das Feuer am Leben.', value: 3 });
M('kupfererz', 'Kupfererz', { p: 'ore', rock: '#5d544c', fleck: '#d07a3a' }, { desc: 'Grünlich angelaufene Adern im Stein.', value: 5 });
M('eisenerz', 'Eisenerz', { p: 'ore', rock: '#57525a', fleck: '#a8634a' }, { desc: 'Schwer in der Hand, rostrot gesprenkelt.', value: 8 });
M('golderz', 'Golderz', { p: 'ore', rock: '#5a5148', fleck: '#f2c84b' }, { desc: 'Es glitzert. Natürlich willst du mehr davon.', value: 20 });
M('kupferbarren', 'Kupferbarren', { p: 'bar', c: '#c8743c' }, { desc: 'Geschmolzen und gegossen.', value: 14 });
M('eisenbarren', 'Eisenbarren', { p: 'bar', c: '#9aa0aa' }, { desc: 'Solide Grundlage für jede Klinge.', value: 22 });
M('goldbarren', 'Goldbarren', { p: 'bar', c: '#f0c040' }, { desc: 'Zu weich für Waffen, perfekt für Neid.', value: 60 });
M('heilkraut', 'Heilkraut', { p: 'herb', c: '#5fa35a' }, { desc: 'Riecht nach Wiese und Hoffnung.', value: 3, cat: 'ingredient' });
M('pilz', 'Braunkappe', { p: 'mushroom', c: '#8a5a32' }, { desc: 'Essbar. Ziemlich sicher.', value: 2, cat: 'ingredient' });
M('beeren', 'Waldbeeren', { p: 'berry', c: '#5a3a9a' }, { desc: 'Süß, klein, färben die Finger.', value: 2, cat: 'ingredient', use: { stamina: 4 } });
M('wolfsfell', 'Aschwolf-Fell', { p: 'pelt', c: '#6e6a66' }, { desc: 'Grau wie kalte Glut. Gerber zahlen dafür.', value: 6, cat: 'loot' });
M('schleimgel', 'Modergel', { p: 'gel', c: '#7aa04a' }, { desc: 'Klebt. Riecht. Alchemisten lieben es.', value: 4, cat: 'loot' });
M('knochen', 'Krähenknochen', { p: 'bone' }, { desc: 'Hohl und leicht. Irgendwer bastelt damit.', value: 3, cat: 'loot' });
M('muenzbeutel', 'Speckiger Münzbeutel', { p: 'pouch' }, { desc: 'Gehörte mal einem Wegelagerer. Jetzt dir.', value: 0, cat: 'loot', use: { gold: 15 }, stack: 20 });

// Nahrung & Tränke
Items.add('brot', { name: 'Kanten Brot', cat: 'food', stack: 20, value: 3, icon: { p: 'bread' }, desc: 'Hart, aber ehrlich.', use: { hp: 10, stamina: 10 } });
Items.add('eintopf', { name: 'Pilzeintopf', cat: 'food', stack: 10, value: 9, icon: { p: 'stew', c: '#8a5a32' }, desc: 'Warm von innen. Gibt eine Weile Kraft.', use: { hp: 20, stamina: 25, buff: { id: 'satt', turns: 0, minutes: 120 } } });
Items.add('heiltrank', { name: 'Kleiner Heiltrank', cat: 'potion', stack: 10, value: 12, icon: { p: 'potion', c: '#c43c3c' }, desc: 'Schmeckt nach Eisen und Kräutern. Heilt 35 Leben.', use: { hp: 35 } });
Items.add('manatrank', { name: 'Kleiner Manatrank', cat: 'potion', stack: 10, value: 14, icon: { p: 'potion', c: '#3c6ac4' }, desc: 'Kribbelt hinter den Augen. Gibt 25 Mana zurück.', use: { mana: 25 } });
Items.add('ausdauertrank', { name: 'Kräutertonikum', cat: 'potion', stack: 10, value: 10, icon: { p: 'potion', c: '#c4a23c' }, desc: 'Bitter, wirkt aber. Gibt 30 Ausdauer zurück.', use: { stamina: 30 } });
Items.add('mutwasser', { name: 'Mutwasser', cat: 'potion', stack: 10, value: 16, icon: { p: 'flask', c: '#d0602a' }, desc: 'Brennt im Hals. Für drei Runden schlägst du härter zu.', use: { buff: { id: 'mut', turns: 3 } }, combatOnly: true });

// Licht
Items.add('fackel', { name: 'Fackel', cat: 'light', stack: 10, value: 2, icon: { p: 'torch' }, desc: 'Brennt etwa drei Stunden. Rußt.', equip: { slot: 'licht', light: { r: 80, col: [255, 170, 80], burnMinutes: 180 } } });
Items.add('laterne', { name: 'Laterne', cat: 'light', stack: 1, value: 25, icon: { p: 'lantern' }, desc: 'Ein ruhiges Licht, das nicht ausgeht.', equip: { slot: 'licht', light: { r: 104, col: [255, 200, 130] } } });

// Werkzeuge (für Phase 3 vorbereitet, schon ausrüst- und ansehbar)
Items.add('axt_stein', { name: 'Steinaxt', cat: 'tool', stack: 1, value: 6, icon: { p: 'axe', c: '#8a8a8a' }, desc: 'Fällt Bäume. Langsam.', tool: { kind: 'axt', tier: 1 }, durability: 60 });
Items.add('hacke_stein', { name: 'Steinspitzhacke', cat: 'tool', stack: 1, value: 6, icon: { p: 'pick', c: '#8a8a8a' }, desc: 'Für Stein, Kohle und Kupfer.', tool: { kind: 'hacke', tier: 1 }, durability: 60 });

// Waffen & Rüstung
Items.add('schwert_rost', { name: 'Rostiges Kurzschwert', cat: 'weapon', stack: 1, value: 5, icon: { p: 'sword', c: '#9a7a5a' }, desc: 'Hat schon bessere Tage gesehen. Schneidet trotzdem.', equip: { slot: 'waffe', atk: 3 }, durability: 80 });
Items.add('schwert_eisen', { name: 'Eisenschwert', cat: 'weapon', stack: 1, value: 40, icon: { p: 'sword', c: '#c8ccd4' }, desc: 'Gut ausbalanciert. Ein Schmied hat sich Mühe gegeben.', equip: { slot: 'waffe', atk: 7 }, durability: 140 });
Items.add('wams_leder', { name: 'Lederwams', cat: 'armor', stack: 1, value: 18, icon: { p: 'vest', c: '#7a5232' }, desc: 'Riecht nach Gerberei. Hält Kratzer ab.', equip: { slot: 'ruestung', def: 3 }, durability: 100 });
Items.add('amulett_kraehe', { name: 'Krähenfeder-Anhänger', cat: 'trinket', stack: 1, value: 30, icon: { p: 'amulet', c: '#3a3a52' }, desc: 'Macht dich ein bisschen flinker.', equip: { slot: 'schmuck', spd: 2 } });

export const EQUIP_SLOTS = [
  ['waffe', 'Waffe'], ['ruestung', 'Rüstung'], ['licht', 'Licht'], ['schmuck', 'Schmuck'],
];
export const CAT_LABEL = {
  material: 'Material', ingredient: 'Zutat', loot: 'Beute', food: 'Essen', potion: 'Trank', light: 'Licht',
  tool: 'Werkzeug', weapon: 'Waffe', armor: 'Rüstung', trinket: 'Schmuck', quest: 'Besonderes',
};
