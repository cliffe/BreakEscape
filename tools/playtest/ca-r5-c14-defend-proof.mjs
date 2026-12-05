// CA R5 C14 live proof (items 2 and 4) on a fresh ca15_shadow_it game: Swap Shop wording (intro, launch, done), then the inbox hint.
// Usage: node ca-r5-c14-defend-proof.mjs <gameId> <port> <outDir> --fresh-game
import { start, seedStage, openKiosk, shot, text, buttons, clickText, ev } from './ca-r5-c14-proof-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!process.argv.includes('--fresh-game')) { console.error('pass --fresh-game'); process.exit(2); }
const h = await start(gid, port);
const R = { gid, log: [] };
const snap = async (k) => { const t = await text(h); R.log.push({ k, t }); await shot(h, out, k); return t; };
await seedStage(h, 'defend');
await openKiosk(h);
await h.t(1000);
await snap('i2_01_swapshop_intro');
await clickText(h, /Open the Swap Shop/); await h.t(900);
await snap('i2_02_swapshop_launch');
await clickText(h, /^\s*Start\s*$/); await h.t(900);
// Pick bin 1 for every card so some miss and the miss line shows. Next-type buttons first, since the bins stay on screen after a pick.
for (let i = 0; i < 20; i++) {
  const t = await text(h);
  if (/You matched all|You went through/.test(t)) break;
  const ok = await clickText(h, /^\s*(Next card|See where they went)\s*$/i);
  if (ok) { await h.t(500); continue; }
  const bins = await h.page.$$('.sd-bin-btn');
  if (bins.length && await bins[0].isVisible().catch(() => false)) { await bins[0].click().catch(() => {}); await h.t(700); }
  else { R.log.push({ k: 'stuck', bs: await buttons(h) }); break; }
}
R.swapDone = await snap('i2_03_swapshop_done');
R.item2 = {
  introHas: /This part isn't scored\./.test(R.log[0].t),
  launchHas: /This part isn't scored\./.test(R.log[1].t),
  doneHas: /This part isn't scored\./.test(R.swapDone),
  noOld: !/Nothing here is marked/.test(R.log.map((x) => x.t).join('\n'))
};
// Onwards to the inbox.
for (let i = 0; i < 8; i++) {
  R.log.push({ k: `onward_${i}`, t: (await text(h)).slice(-300), bs: await buttons(h) });
  if (await h.page.$('[class*=tri-]')) break;
  const ok = await clickText(h, /^\s*(Continue|Next|Start|Begin|Open the inbox|Open|Go on|Carry on|Done|Ready)\b/i);
  if (!ok) break;
  await h.t(900);
}
await snap('i4_01_inbox_start');
R.inboxButtons = await buttons(h);
const hints = await ev(h, () => (document.documentElement.textContent.match(/[^\n.]*I'd just (bin|delete) it\./g) || []));
R.item4 = { hints };
await snap('i4_02_inbox_hint');
await clickText(h, /^\s*Start\s*$/); await h.t(1500);
R.item4.inMessageHints = await ev(h, () => [...document.querySelectorAll('.tri-verdict-hint')].map((e) => e.textContent.trim()));
R.item4.firstMessage = (await text(h)).slice(0, 600);
await snap('i4_03_inbox_list');
await ev(h, () => { const e = [...document.querySelectorAll('*')].filter((x) => x.children.length < 6 && /padded envelope came in/.test(x.textContent || '')).pop(); (e?.closest('button, li, [role=button], [class*=row]') || e)?.click(); });
await h.t(1500);
R.item4.inMessageHints = await ev(h, () => [...document.querySelectorAll('.tri-verdict-hint')].map((e) => e.textContent.trim()));
R.item4.openMessage = (await text(h)).slice(0, 900);
R.item4.openButtons = await buttons(h);
await snap('i4_04_physical_stick_actions');
R.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/i2_i4_result.json`, JSON.stringify(R, null, 1));
console.log(JSON.stringify({ item2: R.item2, item4: R.item4, inboxButtons: R.inboxButtons, errs: R.errs }));
await h.browser?.close?.();
process.exit(0);
