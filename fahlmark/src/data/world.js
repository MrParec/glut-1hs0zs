// Gelände, Objekte (Props) und Orte/Kacheln.
import { Terrains, Props, Places, Dialogs } from './registry.js';

// Geländearten. ch = Zeichen in den Kachel-Layouts.
// sound: Untergrund-Geräusch, wall: 2.5D-Wand (blockiert), snow/wet: reagiert auf Wetter
Terrains.add('gras', { ch: '.', sound: 'gras', snow: true, wet: true });
Terrains.add('hochgras', { ch: ',', sound: 'gras', snow: true, wet: true, tall: true });
Terrains.add('weg', { ch: ':', sound: 'erde', snow: true, wet: true, puddle: true, prints: true });
Terrains.add('pflaster', { ch: '=', sound: 'stein', snow: true, wet: true, puddle: true });
Terrains.add('wasser', { ch: 'w', sound: 'wasser', block: true, water: true });
Terrains.add('sand', { ch: 's', sound: 'kies', snow: true, wet: true });
Terrains.add('matsch', { ch: 'm', sound: 'matsch', snow: true, wet: true, puddle: true, prints: true });
Terrains.add('fels', { ch: 'r', sound: 'stein', snow: true, wet: true });
Terrains.add('felswand', { ch: 'R', sound: 'stein', block: true, wall: 'fels' });
Terrains.add('hoehlenboden', { ch: 'c', sound: 'stein', wet: false });
Terrains.add('hoehlenwand', { ch: 'C', sound: 'stein', block: true, wall: 'hoehle' });
Terrains.add('dielen', { ch: 'f', sound: 'holz' });
Terrains.add('innenwand', { ch: 'X', sound: 'holz', block: true, wall: 'innen' });
Terrains.add('schneeboden', { ch: 'n', sound: 'schnee', snow: true, baseSnow: true, prints: true });

// Props: w/h in Kacheln für die Blockade (ab Ankerkachel nach links/oben), light = Lichtquelle
Props.add('baum', { block: [[0, 0]], caster: { w: 18, h: 56 }, sway: true });
Props.add('tanne', { block: [[0, 0]], caster: { w: 16, h: 60 }, sway: true });
Props.add('busch', { block: [], caster: { w: 20, h: 14 }, sway: true });
Props.add('fels_klein', { block: [[0, 0]], caster: { w: 22, h: 14 } });
Props.add('findling', { block: [[0, 0], [1, 0]], caster: { w: 40, h: 26 } });
Props.add('haus', { block: 'rect', bw: 5, bh: 4, caster: { w: 160, h: 96 }, door: { dx: 2, dy: 3 } });
Props.add('laterne_pfahl', { block: [[0, 0]], light: { r: 70, col: [255, 190, 110], night: true, flicker: 0.05, dy: -30 }, caster: { w: 4, h: 34 } });
Props.add('lagerfeuer', { block: [[0, 0]], light: { r: 90, col: [255, 150, 70], flicker: 0.2, dy: -6 }, interact: 'feuer' });
Props.add('schild', { block: [[0, 0]], interact: 'schild', caster: { w: 14, h: 22 } });
Props.add('kampfpfahl', { block: [[0, 0]], interact: 'kampfpfahl', caster: { w: 12, h: 30 } });
Props.add('truhe', { block: [[0, 0]], interact: 'truhe' });
Props.add('npc_raufbold', { block: [[0, 0]], interact: 'npc', npc: 'raufbold', caster: { w: 12, h: 30 } });
Props.add('schlafender_schleim', { block: [[0, 0]], interact: 'schleim' });
Props.add('bett', { block: [[0, 0], [0, 1]], interact: 'bett' });
Props.add('tisch', { block: [[0, 0], [1, 0]] });
Props.add('hocker', { block: [] });
Props.add('kamin', { block: [[0, 0], [1, 0]], light: { r: 96, col: [255, 140, 60], flicker: 0.25, dy: -8 } });
Props.add('regal', { block: [[0, 0], [1, 0]] });
Props.add('kerze', { block: [], light: { r: 46, col: [255, 200, 130], flicker: 0.12, dy: -14 } });
Props.add('fass', { block: [[0, 0]] });
Props.add('stalagmit', { block: [[0, 0]] });
Props.add('kristall', { block: [[0, 0]], light: { r: 60, col: [120, 170, 255], pulse: 0.15, dy: -10 } });
Props.add('tropfstelle', { block: [], invisible: true });
Props.add('steinmann', { block: [[0, 0]], interact: 'schild', caster: { w: 14, h: 24 } });

// Kachel-Layouts (je Zeile gleich lang; wird beim Start validiert)
const WIESE = [
  '...........::...........',
  '..,,.......::...........',
  '.,,,.......::...........',
  '..,........::...........',
  '...........::..===......',
  '...........::...=.......',
  '...........::...=.......',
  '...........:::::::::::::',
  '..........,:::::::::::::',
  '..,,...........,,.......',
  '..sssss........,,,......',
  '.sswwwssmm......,.......',
  '.swwwwwsmmm.............',
  '.sswwwss..............,.',
  '..sssss.......,,,.......',
  '........................',
];
const HOEHLE = [
  'CCCCCCCCCCCCCCCCCCCCCCCC',
  'CCCCCCCCCCCCCCCCCCCCCCCC',
  'CCCcccccCCCCCCCcccccCCCC',
  'CCcccccccCCCCCcccccccCCC',
  'CCcccccccccccccccccccCCC',
  'CCccccrrcccccccccccccCCC',
  'CcccccrrrcccCCCccccccCCC',
  'cccccccccccCCCCCcccccCCC',
  'cccccccccccCCCCCcccccccC',
  'CcccccccccccCCCcccccccCC',
  'CCcccccccccccccccccCCCCC',
  'CCCccccwwwcccccccccCCCCC',
  'CCCCcccwwwwccccccCCCCCCC',
  'CCCCCcccccccccCCCCCCCCCC',
  'CCCCCCCCCCCCCCCCCCCCCCCC',
  'CCCCCCCCCCCCCCCCCCCCCCCC',
];
const GIPFEL = [
  'RRRRRRRRRRRRRRRRRRRRRRRR',
  'RRRRRRRnnnnnnnRRRRRRRRRR',
  'RRRRRnnnnrrnnnnnnRRRRRRR',
  'RRRRnnnrrrrrnnnnnnnRRRRR',
  'RRRnnnnnrrnnnnnnnnnnRRRR',
  'RRnnnnnnnnnnnRRnnnnnnRRR',
  'RRnnnrrnnnnnRRRRnnnnnRRR',
  'RnnnnrrrnnnnnRRnnnnnnnRR',
  'RnnnnnnnnnnnnnnnnnrrnnRR',
  'RRnnnnnnn::nnnnnnrrrnnRR',
  'RRRnnnnnn::nnnnnnnnnnRRR',
  'RRRRnnnnn::nnnnnnnnRRRRR',
  'RRRRRnnnn::::nnnnRRRRRRR',
  'RRRRRR..:::::...RRRRRRRR',
  'RRRRRR....::.....RRRRRRR',
  'RRRRRRRRRRR::RRRRRRRRRRR',
];
const STUBE = [
  'XXXXXXXXXXXX',
  'XXXXXXXXXXXX',
  'XffffffffffX',
  'XffffffffffX',
  'XffffffffffX',
  'XffffffffffX',
  'XffffffffffX',
  'XffffffffffX',
  'XXXXXffXXXXX',
];

// Orte. env: outdoor | indoor | cave. climate: mild | alpin. sandbox: nur Testgelände.
Places.add('test_wiese', {
  name: 'Prüfwiese', sub: 'Abseits jeder Karte', env: 'outdoor', climate: 'mild', sandbox: true,
  layout: WIESE, grid: [0, 1], cost: 0, music: 'welt',
  props: [
    ['baum', 1, 3], ['baum', 4, 1], ['baum', 8, 2], ['baum', 20, 1], ['baum', 22, 4], ['baum', 19, 10], ['baum', 21, 13],
    ['baum', 1, 15], ['baum', 10, 14], ['baum', 22, 15], ['baum', 6, 5], ['baum', 3, 7], ['tanne', 9, 0], ['tanne', 14, 13],
    ['busch', 7, 8], ['busch', 13, 10], ['busch', 18, 9], ['fels_klein', 9, 13], ['findling', 20, 6],
    ['haus', 14, 0, { to: 'test_stube', entry: [5.5, 7.2] }],
    ['laterne_pfahl', 14, 5], ['schild', 10, 6, { text: 'Prüfwiese. Was hier passiert, zählt nicht für deine Geschichte. Probier ruhig alles aus.' }],
    ['kampfpfahl', 6, 6], ['lagerfeuer', 4, 9], ['truhe', 13, 4], ['npc_raufbold', 19, 12],
  ],
  exits: [
    { side: 'n', from: [11, 12], to: 'test_gipfel', entry: [11.5, 14.2] },
    { side: 'e', from: [7, 8], to: 'test_hoehle', entry: [1, 7.6] },
  ],
  spawn: [11.5, 9.5],
});
Places.add('test_stube', {
  name: 'Prüfstube', sub: 'Drinnen ist es still', env: 'indoor', climate: 'mild', sandbox: true, parent: 'test_wiese',
  layout: STUBE, cost: 0, music: 'welt',
  props: [['kamin', 2, 1], ['regal', 6, 1], ['bett', 9, 2], ['tisch', 4, 4], ['hocker', 3, 5], ['hocker', 6, 5], ['kerze', 4, 4, { ox: 12, oy: -15 }], ['fass', 1, 6], ['truhe', 10, 6]],
  exits: [{ side: 's', from: [5, 6], to: 'test_wiese', entry: [16.5, 4.8], door: true }],
  spawn: [5.5, 7],
});
Places.add('test_hoehle', {
  name: 'Prüfhöhle', sub: 'Hier tropft es, aber es regnet nie', env: 'cave', climate: 'mild', sandbox: true,
  layout: HOEHLE, grid: [1, 1], cost: 2, music: 'hoehle',
  props: [
    ['kristall', 18, 3], ['kristall', 20, 8], ['stalagmit', 5, 3], ['stalagmit', 15, 10], ['stalagmit', 9, 9],
    ['tropfstelle', 6, 4, { rate: 1.4 }], ['tropfstelle', 14, 9, { rate: 2.6 }], ['tropfstelle', 8, 11, { rate: 1.0 }], ['tropfstelle', 19, 5, { rate: 3.5 }],
    ['schlafender_schleim', 17, 10],
  ],
  // Tropfzonen: nur hier tropft es, unterschiedlich stark
  exits: [{ side: 'w', from: [7, 8], to: 'test_wiese', entry: [22.4, 7.6] }],
  spawn: [1.5, 7.6],
});
Places.add('test_gipfel', {
  name: 'Prüfgipfel', sub: 'Wo der Schneesturm wohnt', env: 'outdoor', climate: 'alpin', sandbox: true,
  layout: GIPFEL, grid: [0, 0], cost: 3, music: 'welt',
  props: [['tanne', 7, 12], ['tanne', 15, 13], ['findling', 14, 3], ['steinmann', 10, 4, { text: 'Ein Steinmann. Jemand hat hier oben ausgeharrt und sich die Zeit mit Stapeln vertrieben.' }], ['fels_klein', 4, 8], ['fels_klein', 18, 10]],
  exits: [{ side: 's', from: [11, 12], to: 'test_wiese', entry: [11.5, 1.2] }],
  spawn: [11.5, 13.5],
});

// Dialog des Test-Raufbolds: zeigt, wie ein Gespräch in einen Kampf kippt.
Dialogs.add('raufbold', {
  start: 'a',
  nodes: {
    a: { who: 'Brack', text: ['Na, wen haben wir denn da? Noch so ein Prüfling mit sauberen Stiefeln.', 'Du schon wieder. Hast du nichts Besseres zu tun, als mich anzustarren?'],
      choices: [
        { t: 'Ich wollte nur vorbei.', go: 'b' },
        { t: 'Hübsche Narbe. Hat dich ein Huhn erwischt?', go: 'c' },
        { t: 'Bis später, Brack.', end: true },
      ] },
    b: { who: 'Brack', text: ['Vorbei? Hier kommt keiner vorbei, ohne Wegzoll zu zahlen. Fünf Münzen.'],
      choices: [{ t: 'Zahlen (5 Gold)', go: 'd', cost: { gold: 5 } }, { t: 'Vergiss es.', go: 'c' }] },
    c: { who: 'Brack', text: ['Ha! Und jetzt zeige ich dir, warum du hier nicht vorbeikommst!'], fight: 't_raufbold', remember: 'beleidigt' },
    d: { who: 'Brack', text: ['Geht doch. Siehst gar nicht so dumm aus, wie du riechst.'], remember: 'bezahlt', end: true },
  },
  // Gedächtnis-Begrüßungen
  memory: {
    besiegt: 'Du schon wieder... Mein Kiefer tut immer noch weh. Geh einfach.',
    bezahlt: 'Mein Lieblingskunde! Heute ist der Wegzoll übrigens gleich geblieben. Noch.',
    beleidigt: 'Das mit dem Huhn vergesse ich dir nicht.',
  },
});
