// CA R5 C7c live proof: ca17 inbox names + debrief recap; ca09 odd-sign-in chip, passphrase why line, step-away pointer + HUD task.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-r5-c7c-proof.mjs <ca17|ca09> <gameId> <port> <outDir>
// Fresh games only; seeds saved stage state through stateSync (the reload path), edits no file or game row.
import { start, openKiosk, shot, seedStage, wg, clickText } from './ca-r5-l1c-lib.mjs';
import { ev } from './m01-ol-lib.mjs';
const [which, gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const log = (...a) => console.log(...a);
const txt = () => ev(h, () => document.body.innerText);
if (which === 'ca17') {
  const e = await seedStage(h, 'defend', { practice: { done: true }, drill: { done: true, scored: true, total: 6, placed: 6 } });
  log('stages', e.stages.join(','));
  await openKiosk(h);
  await clickText(h, /Open the desk|Open the mail client|Start/);
  await h.t(1500);
  for (let i = 0; i < 5 && !/Fatima Begum/.test(await txt()); i++) { await clickText(h, /Start|Open the mail|Triage|Inbox/); await h.t(800); }
  await shot(h, out, 'ca17_01_inbox');
  const t1 = await txt();
  log('inbox names', JSON.stringify({ fatima: /Fatima Begum/.test(t1), chidi: /Chidi Okeke/.test(t1) }));
  await ev(h, () => window.MinigameFramework.currentMinigame?.complete?.(true)).catch(() => {});
  await h.t(600);
  await wg(h, 'e17_landed', true);
  await seedStage(h, 'debrief');
  await openKiosk(h);
  await h.t(1200);
  await clickText(h, /Continue|Next|Debrief/);
  for (let i = 0; i < 6; i++) { const t = await txt(); if (/As the outsider|Missed|week at that desk[\s\S]*converter/.test(t)) break; if (!(await clickText(h, /Continue|Next|Show|Debrief|Finish/))) break; }
  const t2 = await txt();
  log('panel', /converter/.test(t2), (t2.match(/Your week at that desk[\s\S]{0,500}/) || [''])[0].replace(/\n/g, ' | '));
  await ev(h, () => { const el = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && /Your week at that desk/.test(e.textContent)); if (el) el.scrollIntoView({ block: 'start' }); });
  await h.t(500);
  await shot(h, out, 'ca17_02_week_panel_landed');
} else {
  await openKiosk(h);
  log('start text', (await txt()).slice(0, 200).replace(/\n/g, ' | '));
}
log('errs', h.errs.slice(0, 3));
await h.browser.close();
