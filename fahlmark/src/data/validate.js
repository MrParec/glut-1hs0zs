// Prüft alle Registrierungen beim Start (und in Tests). Gibt eine Liste von Fehlern zurück.
import { Items, Enemies, Skills, Statuses, LootTables, Encounters, Places, Props, Terrains, Dialogs } from './registry.js';
import { HERO_SKILLS } from './combat.js';

export function validateRegistries({ hasPainter } = {}) {
  const err = [];
  const chars = new Map(Terrains.all().map((t) => [t.ch, t]));
  for (const it of Items.all()) {
    if (!it.icon?.p) err.push(`Item ${it.id}: kein Symbol`);
    else if (hasPainter && !hasPainter(it.icon.p)) err.push(`Item ${it.id}: unbekannter Symbol-Maler ${it.icon.p}`);
    if (!(it.stack >= 1)) err.push(`Item ${it.id}: ungültige Stapelgröße`);
    if (it.use?.buff && !Statuses.has(it.use.buff.id)) err.push(`Item ${it.id}: unbekannter Effekt ${it.use.buff.id}`);
  }
  for (const lt of LootTables.all()) for (const r of lt.rolls) if (!Items.has(r.item)) err.push(`Beute ${lt.id}: unbekanntes Item ${r.item}`);
  for (const e of Enemies.all()) {
    if (!LootTables.has(e.loot)) err.push(`Gegner ${e.id}: unbekannte Beute ${e.loot}`);
    for (const [s] of e.skills) if (!Skills.has(s)) err.push(`Gegner ${e.id}: unbekannte Fähigkeit ${s}`);
  }
  for (const s of Skills.all()) if (s.apply && !Statuses.has(s.apply.id)) err.push(`Fähigkeit ${s.id}: unbekannter Status ${s.apply.id}`);
  for (const s of HERO_SKILLS) if (!Skills.has(s)) err.push(`Heldenfähigkeit ${s} fehlt`);
  for (const en of Encounters.all()) for (const e of en.enemies) if (!Enemies.has(e)) err.push(`Begegnung ${en.id}: unbekannter Gegner ${e}`);
  for (const d of Dialogs.all()) {
    if (!d.nodes[d.start]) err.push(`Dialog ${d.id}: Startknoten fehlt`);
    for (const [k, n] of Object.entries(d.nodes)) {
      if (n.fight && !Encounters.has(n.fight)) err.push(`Dialog ${d.id}/${k}: unbekannter Kampf ${n.fight}`);
      for (const c of n.choices || []) if (!c.end && !d.nodes[c.go]) err.push(`Dialog ${d.id}/${k}: Ziel ${c.go} fehlt`);
    }
  }
  for (const p of Places.all()) {
    const W = p.layout[0].length, H = p.layout.length;
    p.layout.forEach((row, y) => { if (row.length !== W) err.push(`Ort ${p.id}: Zeile ${y} hat ${row.length} statt ${W} Zeichen`); for (const ch of row) if (!chars.has(ch)) err.push(`Ort ${p.id}: unbekanntes Gelände "${ch}"`); });
    const walk = (x, y) => { const r = p.layout[Math.floor(y)]; if (!r) return false; const t = chars.get(r[Math.floor(x)]); return t && !t.block; };
    for (const [type, x, y, opts] of p.props) {
      if (!Props.has(type)) { err.push(`Ort ${p.id}: unbekanntes Objekt ${type}`); continue; }
      if (x < 0 || y < 0 || x >= W || y >= H) err.push(`Ort ${p.id}: ${type} außerhalb der Karte`);
      if (opts?.to && !Places.has(opts.to)) err.push(`Ort ${p.id}: Tür führt zu unbekanntem Ort ${opts.to}`);
    }
    for (const e of p.exits) {
      if (!Places.has(e.to)) { err.push(`Ort ${p.id}: Ausgang zu unbekanntem Ort ${e.to}`); continue; }
      const to = Places.get(e.to);
      const ok = (() => { const r = to.layout[Math.floor(e.entry[1])]; const t = r && chars.get(r[Math.floor(e.entry[0])]); return t && !t.block; })();
      if (!ok) err.push(`Ort ${p.id}: Ankunftspunkt in ${e.to} ist nicht begehbar`);
      if (!!to.sandbox !== !!p.sandbox) err.push(`Ort ${p.id}: Testgelände und echte Welt dürfen nicht verbunden sein`);
      for (let k = e.from[0]; k <= e.from[1]; k++) {
        const [x, y] = e.side === 'n' ? [k, 0] : e.side === 's' ? [k, H - 1] : e.side === 'w' ? [0, k] : [W - 1, k];
        if (!walk(x + 0.5, y + 0.5)) err.push(`Ort ${p.id}: Ausgang ${e.side} bei ${x},${y} ist nicht begehbar`);
      }
    }
    if (!walk(p.spawn[0], p.spawn[1])) err.push(`Ort ${p.id}: Startpunkt nicht begehbar`);
    if (p.parent && !Places.has(p.parent)) err.push(`Ort ${p.id}: unbekannter Elternort`);
  }
  return err;
}
