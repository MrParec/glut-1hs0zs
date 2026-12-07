// Dialoge mit Gedächtnis: NPCs erinnern sich an Entscheidungen; Gespräche können in einen Kampf kippen.
import { h, $ } from './dom.js';
import { Dialogs } from '../data/registry.js';
import { G, tx, TxError, addJournal } from '../state/store.js';
import { pick } from '../core/rng.js';
import { sfx } from '../audio/audio.js';
import { emit } from '../core/events.js';

let cur = null;
export const dialogOpen = () => !!cur;

export function startDialog(npcId) {
  const D = Dialogs.get(npcId);
  const mem = G.state.npcs[npcId] || { met: 0, mem: {} };
  cur = { npcId, D, node: D.start, greet: null };
  // Erinnerung an frühere Begegnungen
  const lastFlag = mem.last;
  if (lastFlag && D.memory[lastFlag]) cur.greet = D.memory[lastFlag];
  tx('NPC getroffen', (s) => { s.npcs[npcId] = { ...mem, met: (mem.met || 0) + 1 }; }, { silent: false });
  $('#dialog').hidden = false;
  show();
}

function show() {
  const node = cur.D.nodes[cur.node];
  const mem = G.state.npcs[cur.npcId];
  const box = $('#dialog');
  box.innerHTML = '';
  let text = node.text.length > 1 && mem.met > 1 ? node.text[1] : node.text[0];
  if (cur.greet && cur.node === cur.D.start) text = cur.greet + ' ' + (node.text[1] || '');
  box.append(h('div', { class: 'dWho' }, node.who), h('div', { class: 'dText' }, text));
  const list = h('div', { class: 'dChoices' });
  if (node.fight || node.end) {
    list.append(h('button', { class: 'btn primary', onclick: () => finishNode(node) }, node.fight ? 'Kampf!' : 'Weiter'));
  } else {
    node.choices.forEach((c, i) => list.append(h('button', { class: 'btn', onclick: () => choose(c) }, `${i + 1}. ${c.t}`)));
  }
  box.append(list);
  list.querySelector('button')?.focus();
}

function choose(c) {
  sfx('click');
  if (c.cost?.gold) {
    const r = tx('Dialog-Kosten', (s) => { if (s.char.gold < c.cost.gold) throw new TxError('Du hast nicht genug Gold.'); s.char.gold -= c.cost.gold; });
    if (!r.ok) { $('#dialog .dText').textContent = r.error + ' Brack grinst nur.'; return; }
    sfx('coin');
  }
  if (c.end) return close();
  cur.node = c.go; cur.greet = null;
  show();
}

function finishNode(node) {
  const npc = cur.npcId;
  if (node.remember) tx('Erinnerung', (s) => { s.npcs[npc].mem[node.remember] = true; s.npcs[npc].last = node.remember; addJournal(s, rememberText(npc, node.remember)); });
  const fight = node.fight;
  close();
  if (fight) emit('dialog:fight', { enc: fight, npc });
}
function rememberText(npc, flag) {
  return { bezahlt: 'Brack hat Wegzoll kassiert. Fünf Münzen weniger, ein Freund mehr?', beleidigt: 'Brack fand den Witz mit dem Huhn nicht lustig.' }[flag] || 'Ein Gespräch mit ' + npc + '.';
}
export function close() { cur = null; $('#dialog').hidden = true; }
export function dialogKey(k) {
  if ($('#dialog').hidden) return false;
  const n = Number(k);
  const btns = [...document.querySelectorAll('#dialog .dChoices button')];
  if (n >= 1 && n <= btns.length) { btns[n - 1].click(); return true; }
  if (k === 'Escape') { close(); return true; }
  return false;
}
void pick;
