// CA R5 C9 live proofs. mode ca17: seed the debrief stage on a fresh ca17 defend game and read every debrief panel for the reworded ask-first line.
// mode ca06: on a fresh ca06 defend game open the triage, pick the car-park permit QR, report it with all its red flags ticked, read the feedback note.
//   node ca06-ca17-c9-proof.mjs <ca17|ca06> <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [mode, gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const press = async (re) => { const ok = await ev((s) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(s, 'i').test(b.innerText)); if (!b) return false; b.click(); return true; }, re); await sleep(900); return ok; };
const btns = () => ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 20));
const res = { gid, mode };
const open = async () => { res.interact = await ev(() => window.__test.interact('training_kiosk')); await sleep(1800); };
if (mode === 'ca17') {
  const ep = await ev(() => { const e = window.gameScenario.social.awarenessEpisode; return { id: e.id, stages: e.stages }; });
  const at = ep.stages.indexOf('debrief');
  await ev(([id, st, at]) => window.stateSync.writeGlobal(`episode_${id}_state`, { v: 1, done: st.slice(0, at), stage: 'debrief' }), [ep.id, ep.stages, at]); await sleep(500);
  await open();
  res.panels = [];
  for (let i = 0; i < 12; i++) {
    const t = await body(); res.panels.push({ i, btns: await btns(), text: t.slice(0, 2500) }); await L.shot(`ca17_debrief_${i}`);
    const nb = (await btns()).find(x => /^(Continue|Next|See|Done|Finish)/i.test(x)); if (!nb) break;
    if (/^Finish/i.test(nb)) break;
    await press('^' + nb.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  }
  const all = res.panels.map(p => p.text).join(' ');
  res.hasNew = /Ask first was for the handful where the rules genuinely leave it open/.test(all);
  res.hasOld = /Ask first is the answer the cards kept coming back to/.test(all);
  res.pass = res.hasNew && !res.hasOld;
} else {
  await open();
  for (const s of ['.epr-start', '.epr-launch', '.tri-start']) { await page.click(s, { timeout: 4000 }).catch(() => {}); await sleep(1200); }
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => (e.innerText || '').replace(/\s+/g, ' ').slice(0, 80)));
  res.rows = rows; await L.shot('ca06_01_inbox');
  const idx = rows.findIndex(r => /car park/i.test(r)); res.permitIdx = idx;
  await page.locator('.mail-row').nth(idx).click(); await sleep(900); await L.shot('ca06_02_permit_open');
  res.openText = (await body()).slice(0, 1800);
  await page.click('.tri-verdict[data-verdict="report"]'); await sleep(800);
  res.chips = await page.$$eval('.tri-chip', els => els.map(e => (e.innerText || '').trim()));
  await L.shot('ca06_03_chips');
  res.ticked = await ev(() => { let n = 0; for (const inp of document.querySelectorAll('.tri-chips input[type=checkbox]')) { const lab = (inp.closest('label')?.innerText || '').trim(); if (/Nothing looks/i.test(lab)) continue; if (/taped|address|code|scan|pay|Monday|clamp|urgen|rush|lookalike|similar|different|tarrowby-parking|unexpected/i.test(lab)) { inp.click(); n++; } } return n; });
  await L.shot('ca06_04_ticked');
  await page.click('.tri-confirm').catch(() => {}); await sleep(1000);
  if (await page.$('.tri-confirm')) { await page.click('.tri-confirm').catch(() => {}); await sleep(1000); }
  const t = await body(); res.feedback = t.slice(0, 3000); await L.shot('ca06_05_feedback');
  res.hasClamp = /clamped/i.test(t); res.hasNote = /on-screen|says|Vehicles not set up may be clamped|make you scan now/i.test(t);
  res.pass = /Vehicles not set up may be clamped/.test(t);
}
res.errs = L.errs.slice(0, 5); L.save(`${mode}_result.json`, res); console.log(JSON.stringify(res, null, 1).slice(0, 5000));
await L.browser.close();
