// Live proof for the ca19 Niamh reconcile: Niamh's step-away bark on screen, then Darren's restart answer
// (real chat) and the flip haul. Fresh game only.
// Usage: BE_SPRITE=female_office_worker_v2 node probe-ca19-niamh-haul.mjs <gid> <port> <outDir> <choice monday|now|tonight|none>
import { open, ev, converse } from './m01-ol-lib.mjs';
import { seedStage, openKiosk, shot, wg } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out, choice] = process.argv.slice(2);
const h = await open(gid, port);
await h.page.setViewportSize({ width: 1400, height: 1000 });
await ev(h, () => window.__test.throttleFps?.(20));
const res = { choice, bubbles: [] };
await ev(h, () => {
  window.__bub = [];
  const wb = window.npcWorldBubbles;
  if (wb && !wb.__w) { const o = wb.say.bind(wb); wb.say = (id, t, opts) => { window.__bub.push({ npc: id, msg: String(t) }); return o(id, t, opts); }; wb.__w = 1; }
});
const gv = (n) => ev(h, (n) => (window.gameState?.globalVariables || {})[n], n);
const poll = async (fn, to) => { const t0 = Date.now(); while (Date.now() - t0 < to) { if (await fn()) return true; await h.t(250); } return false; };
await wg(h, 'kit_quiet', true);
await wg(h, 'kit_ca19_out', true);
const niamh = await poll(async () => (await ev(h, () => window.__bub)).some((b) => /niamh/.test(b.npc)), 60000);
res.niamhBark = niamh;
if (niamh) { await h.t(600); await shot(h, out, `bark_${choice}`); }
if (choice !== 'none') {
  res.there = await poll(async () => (await gv('kit_ca19_there')) === true, 90000);
  await h.t(7000);
  res.interact = await ev(h, () => window.__test.interact('kit_darren_price'));
  await h.t(1500);
  res.menu = await ev(h, () => window.__test.getState().interactionMenu ?? null);
  const pick = { monday: "Monday's fine", now: 'restart it now', tonight: 'for tonight' }[choice];
  res.conv = await converse(h, pick, 20);
  await h.t(800);
}
res.restart_choice = await gv('kit_ca19_restart_choice');
res.bubbles = await ev(h, () => window.__bub);
await seedStage(h, 'flip', { sent: { kind: 'guess' } });
await openKiosk(h);
await h.t(1500);
res.haul = await ev(h, () => document.querySelector('.aw-flip-haul')?.innerText ?? null);
res.flipText = await ev(h, () => document.querySelector('.aw-flip')?.innerText?.slice(0, 1500) ?? null);
await shot(h, out, `haul_${choice}`);
res.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/result_${choice}.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ ...res, bubbles: res.bubbles.length, flipText: undefined }, null, 1));
await h.browser.close();
