// ca06 re-gate proof, continuation: finish the two unsorted rows, then the step-away panel, Look up and the objective.
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca06-regate/tools/playtest/ca0_proofs/_pl.mjs';
import { prepare, openKiosk, buttons } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca06-regate/tools/video/takes/ca06/_ca06.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, +port, out);
const page = L.page;
const bridge = {
  getState: () => page.evaluate(() => window.__test.getState()),
  dismissBlockingUi: (l) => page.evaluate((x) => window.__test.dismissBlockingUi(x), l),
  interact: (id, o) => page.evaluate(([i, p]) => window.__test.interact(i, p), [id, o]),
  minigame: { close: () => page.evaluate(() => window.__test.minigame.close()) },
};
const log = (k, v) => console.log(k, typeof v === 'string' ? v : JSON.stringify(v));
const txt = (sel = '.mail-client') => page.evaluate((s) => (document.querySelector(s)?.innerText || '').replace(/\s+/g, ' '), sel);
const clickBtn = (re) => page.evaluate((src) => { const r = new RegExp(src, 'i'); const b = [...document.querySelectorAll('button')].find(x => x.offsetParent && !x.disabled && r.test(x.innerText.trim())); if (b) b.click(); return !!b; }, re.source);
const mark = () => {};
await prepare(page, bridge); await sleep(400);
await openKiosk(page, bridge, mark); await sleep(1500);
await clickBtn(/^Open the /); await sleep(1000);
await clickBtn(/^Start$/); await sleep(1500);
log('RESUME', (await buttons(page)).filter(b => b.length < 40));
for (const re of [/ASAParcels/i, /IT Service Desk/i]) {
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ')));
  const idx = rows.findIndex(r => re.test(r));
  if (idx < 0) { log('NOROW', String(re)); continue; }
  await page.evaluate((i) => [...document.querySelectorAll('.mail-row')].filter(e => e.offsetParent)[i].click(), idx); await sleep(1000);
  await page.evaluate(() => [...document.querySelectorAll('.tri-verdict')].find(b => b.innerText.trim().startsWith('Report'))?.click()); await sleep(1200);
  const els = await page.$$('label.tri-chip:not(.tri-chip-none)'); let k = 0;
  for (const el of els) { if (await el.isVisible() && k < 1) { await el.click(); k++; await sleep(300); } }
  await clickBtn(/^Confirm/); await sleep(1500);
  log('DONE_ROW', String(re));
  await clickBtn(/^Next message/); await sleep(1000);
}
await L.shot('20_after_sort'); log('AFTERSORT', (await txt()).slice(0, 600)); log('BUTTONS_END', (await buttons(page)).filter(b => b.length < 50));
for (let i = 0; i < 10; i++) {
  const bs = await buttons(page);
  const b = bs.find(x => /^(See|Finish|Done|Continue|Next|Result|Review|Close|Back to)/i.test(x) && !/^Next message/.test(x)) || bs.find(x => /^Next message/.test(x));
  if (!b) break;
  log('PRESS', b);
  await page.evaluate((t) => [...document.querySelectorAll('button')].find(x => x.offsetParent && x.innerText.trim() === t)?.click(), b); await sleep(1500);
  await L.shot('21_adv_' + i); log('ADV_' + i, (await txt()).slice(0, 700));
  if (await page.$('.epr-look-up')) break;
}
const g = ((await bridge.getState()).globals) || {};
log('GLOBALS', { kit_key_caught: g.kit_key_caught, kit_defend_done: g.kit_defend_done, kit_quiet: g.kit_quiet });
log('BODYTXT', (await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 3000));
await L.shot('22_state_end');
await L.browser.close();
