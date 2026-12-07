// Schlanke Prüfungen für Fahlmark (Phase 1). Aufruf: node tests/run.js
// Öffnet die gebaute index.html in Chromium und prüft Kernregeln über window.__fm.api.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '../index.html');

const results = [];
const check = (id, name, ok, info = '') => { results.push({ id, name, ok: !!ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${name}${info ? '  · ' + info : ''}`); };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const wait = (ms) => p.waitForTimeout(ms);

  await p.goto(URL); await wait(900);
  check('T01', 'Start ohne Fehler, Registries gültig', await ev(() => !!window.__fm.api && document.getElementById('fatal').hidden) && errs.length === 0, errs[0] || '');

  // Lifeboard-Regeln
  const mp = await ev(() => { const L = window.__fm.api.LBS; return [2999, 5000, 9999, 10000, 30000].map((s) => L.mpOfDay({ steps: s })); });
  check('T02', 'MP aus Schritten (1.000 = 1 MP, Deckel 10, +2 ab 10.000)', JSON.stringify(mp) === '[2,5,9,12,12]', JSON.stringify(mp));
  const fut = await ev(() => { const d = new Date(); d.setDate(d.getDate() + 2); const k = d.toISOString().slice(0, 10); return window.__fm.api.LBS.setDay(k, { steps: 5000 }); });
  check('T03', 'Keine Einträge in der Zukunft', fut === false);
  const today = await ev(() => { const { LBS, mpInfo } = window.__fm.api; const d = new Date(); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; LBS.setDay(k, { steps: 7000, water: 2500 }); return { bal: mpInfo(window.__fm.G.story).balance, lv: LBS.totals().level ?? null }; });
  check('T04', 'Tageswert ergibt MP-Guthaben im Spielstand', today.bal === 7, JSON.stringify(today));

  // Testgelände betreten, Spielstand vorher merken (Isolation)
  const storyBefore = await ev(() => JSON.stringify(window.__fm.G.story));
  await p.keyboard.press('F9'); await wait(900);
  check('T05', 'Testgelände per F9 erreichbar', await ev(() => window.__fm.G.state.slot === 'sandbox' && window.__fm.G.mode === 'world'));
  const banner = await ev(() => { const el = document.getElementById('banner'); return !el.hidden && el.textContent; });
  check('T06', 'Ort-Banner erscheint beim Betreten', !!banner && banner.includes('Prüfwiese'), String(banner).slice(0, 40));

  // Reise: neue Kachel kostet, bekannte ist frei
  const trav = await ev(() => {
    const { api, G } = window.__fm; const s = G.state;
    s.sb.infiniteMP = false; s.sb.mp = 10; delete s.world.visited.test_gipfel;
    const ex = api.getMap('test_wiese').P.exits.find((e) => e.to === 'test_gipfel');
    const c1 = api.exitInfo(ex).cost; api.doTravel(ex, c1); return { c1, mp: G.state.sb.mp };
  });
  await wait(1200);
  const back = await ev(() => { const { api, G } = window.__fm; const ex = api.getMap('test_gipfel').P.exits.find((e) => e.to === 'test_wiese'); return { place: G.state.world.place, cost: api.exitInfo(ex).cost }; });
  check('T07', 'Neue Kachel kostet MP, Rückweg ist frei', trav.c1 === 3 && trav.mp === 7 && back.place === 'test_gipfel' && back.cost === 0, JSON.stringify({ ...trav, ...back }));
  const poor = await ev(() => { const { api, G } = window.__fm; G.state.sb.mp = 1; delete G.state.world.visited.test_hoehle; const ex = api.getMap('test_wiese').P.exits.find((e) => e.to === 'test_hoehle'); const before = G.state.sb.mp; api.doTravel(ex, 2); return before === G.state.sb.mp; });
  check('T08', 'Zu wenig MP: nichts wird abgebucht', poor);

  // Inventar: keine Vervielfältigung, atomar
  const inv = await ev(() => {
    const { api, G } = window.__fm; const I = api.Inv;
    const total = (s) => { let n = 0; for (const st of [...s.inv.slots, ...Object.values(s.storage).flatMap((c) => c.slots)]) if (st) n += st.n; return n; };
    api.tx('t', (s) => { s.inv.slots.fill(null); I.add(s, 'heilkraut', 7); I.add(s, 'stein', 3); });
    const n0 = total(G.state);
    api.tx('t', (s) => I.move(s, { bag: 'inv', i: 0 }, { bag: 'kiste_test', i: 4 }, 4));
    api.tx('t', (s) => I.move(s, { bag: 'inv', i: 1 }, { bag: 'inv', i: 0 }));
    api.tx('t', (s) => I.move(s, { bag: 'kiste_test', i: 4 }, { bag: 'inv', i: 1 }));
    const n1 = total(G.state);
    const r = api.tx('t', (s) => { I.add(s, 'stein', 2); I.add(s, 'schwert_rost', 99); });
    const n2 = total(G.state);
    return { n0, n1, n2, failed: !r.ok, kraut: I.count(G.state, 'heilkraut') + I.count(G.state, 'heilkraut', 'kiste_test') };
  });
  check('T09', 'Verschieben zwischen Rucksack und Truhe ohne Verlust/Duplikat', inv.n0 === inv.n1 && inv.kraut === 7, JSON.stringify(inv));
  check('T10', 'Fehlgeschlagene Buchung ändert nichts (atomar)', inv.failed && inv.n2 === inv.n1);

  // Umgebung: kein Wind drinnen, kein Regen in der Höhle
  await ev(() => { const { api, G } = window.__fm; G.state.weather.forced = 'regen'; api.enterPlace('test_stube', 5.5 * 32, 6 * 32); });
  await wait(1500);
  const inside = await ev(() => ({ wind: window.__fm.api.windAt(100, 100, 5), rain: window.__fm.live.rain, n: window.__fm.PART.rain.length }));
  check('T11', 'Drinnen: kein Wind, kein Regen', inside.wind === 0 && inside.rain < 0.01 && inside.n === 0, JSON.stringify(inside));
  await ev(() => window.__fm.api.enterPlace('test_hoehle', 3 * 32, 7.6 * 32)); await wait(1500);
  const cave = await ev(() => ({ wind: window.__fm.api.windAt(100, 100, 5), rain: window.__fm.live.rain, n: window.__fm.PART.rain.length }));
  check('T12', 'Höhle: kein Regen, kein Wind', cave.wind === 0 && cave.rain < 0.01 && cave.n === 0, JSON.stringify(cave));
  await ev(() => { const { api, G } = window.__fm; G.state.weather.forced = 'regen'; api.enterPlace('test_wiese', 11.5 * 32, 9.5 * 32); }); await wait(2000);
  const outside = await ev(() => ({ rain: window.__fm.live.rain, n: window.__fm.PART.rain.length }));
  check('T13', 'Draußen regnet es bei Regenwetter', outside.rain > 0.3 && outside.n > 0, JSON.stringify(outside));
  await ev(() => { window.__fm.G.state.weather.forced = null; });

  // Kampf: Sieg
  const fightRun = async (enc, key, prep) => {
    await ev(([e]) => window.__fm.api.fight(e), [enc]); await wait(2600);
    await ev(prep);
    for (let i = 0; i < 60; i++) {
      const st = await ev(() => { const B = window.__fm.api.battleState(); return B ? (document.getElementById('bDone') ? 'end' : 'run') : 'none'; });
      if (st !== 'run') break;
      await ev(([k]) => window.__fm.api.battleKey(k), [key]); await wait(350);
    }
    const end = await ev(() => document.querySelector('#bMenu .bEnd h3')?.textContent || null);
    await ev(() => document.getElementById('bDone')?.click()); await wait(1200);
    return end;
  };
  const xp0 = await ev(() => window.__fm.G.state.char.xpGame);
  const win = await fightRun('t_wolf', '1', () => { const B = window.__fm.api.battleState(); for (const u of B.units) { if (u.side === 'enemy') u.hp = 1; else { u.hp = u.maxHp = 999; } } });
  const xp1 = await ev(() => ({ xp: window.__fm.G.state.char.xpGame, mode: window.__fm.G.mode }));
  check('T14', 'Kampf: Sieg gibt XP und kehrt in die Welt zurück', win === 'Sieg!' && xp1.xp > xp0 && xp1.mode === 'world', JSON.stringify({ win, xp0, ...xp1 }));
  const fled = await fightRun('t_wolf', '4', () => { const B = window.__fm.api.battleState(); B.units[0].spd = 99; B.units[0].hp = B.units[0].maxHp = 999; });
  check('T15', 'Kampf: Flucht endet sauber', fled === 'Entkommen' && (await ev(() => window.__fm.G.mode)) === 'world', String(fled));
  const lost = await fightRun('t_wolf', '1', () => { const B = window.__fm.api.battleState(); B.units[0].hp = 1; B.units[0].def = 0; for (const u of B.units) if (u.side === 'enemy') { u.hp = u.maxHp = 999; u.atk = 99; } });
  const afterLost = await ev(() => { const s = window.__fm.G.state; return { hp: s.char.hp, max: window.__fm.api.sheet(s).maxHp }; });
  check('T16', 'Kampf: Niederlage im Testgelände heilt voll, kein Hängenbleiben', lost === 'Niederlage' && afterLost.hp === afterLost.max, JSON.stringify({ lost, ...afterLost }));

  // Isolation: Spielstand unverändert
  const storyAfter = await ev(() => JSON.stringify(window.__fm.G.story));
  check('T17', 'Testgelände verändert den Spielstand nicht', storyBefore === storyAfter);

  // Speichern + Neuladen
  await ev(() => { window.__fm.api.tx('t', (s) => { s.char.gold = 777; }); });
  await ev(() => window.__fm.api.flush('test'));
  await p.reload(); await wait(1000);
  const persisted = await ev(() => { const d = new Date(); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return { gold: window.__fm.G.sandbox.char.gold, steps: window.__fm.G.lb.days[k]?.steps }; });
  check('T18', 'Speichern und Neuladen behält Testgelände und Lifeboard', persisted.gold === 777 && persisted.steps === 7000, JSON.stringify(persisted));

  // Export/Import-Prüfung
  const imp = await ev(() => { const { api } = window.__fm; const ok = api.validateImport(api.exportSave()); const bad1 = api.validateImport('{"a":1}'); const o = JSON.parse(api.exportSave()); o.story.char.gold = -5; const bad2 = api.validateImport(JSON.stringify(o)); const o2 = JSON.parse(api.exportSave()); o2.story.inv.slots[0] = { id: 'gibtsnicht', n: 1 }; const bad3 = api.validateImport(JSON.stringify(o2)); return [ok.ok, bad1.ok, bad2.ok, bad3.ok]; });
  check('T19', 'Import prüft Format, Werte und Gegenstände', JSON.stringify(imp) === '[true,false,false,false]', JSON.stringify(imp));

  // Leistung
  await p.keyboard.press('F9'); await wait(2500);
  const ms = await ev(() => window.__fm.loop.stats.frameMs);
  check('T20', 'Bildzeit unter 16 ms (Headless)', ms < 16, ms.toFixed(1) + ' ms');
  check('T21', 'Keine Konsolenfehler im ganzen Lauf', errs.length === 0, errs.slice(0, 3).join(' | '));

  await b.close();
  const pass = results.filter((r) => r.ok).length;
  console.log(`\n${pass}/${results.length} bestanden`);
  require('fs').writeFileSync(path.resolve(__dirname, 'last-run.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
  process.exit(pass === results.length ? 0 : 1);
})();
