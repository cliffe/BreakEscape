// ca06 re-gate proof, items a, b, c: seeded fresh game -> defend triage (Dermot tick, barrier reported) -> step-away cue -> Look up -> objective.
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
const plan = [
  [/Dermot/i, 'Report', true, 'a'], [/barrier/i, 'Report', true, 'barrier'], [/ASAParcels/i, 'Report', false, ''], [/Shauna/i, 'Trust', false, ''],
  [/canteen/i, 'Trust', false, ''], [/IT Service Desk/i, 'Report', false, ''],
];
let n = 0;
for (const [re, verdict, tick, tag] of plan) {
  n++;
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ')));
  const idx = rows.findIndex(r => re.test(r));
  if (idx < 0) { log('NOROW', String(re)); continue; }
  await page.evaluate((i) => [...document.querySelectorAll('.mail-row')].filter(e => e.offsetParent)[i].click(), idx); await sleep(1000);
  await page.evaluate((v) => [...document.querySelectorAll('.tri-verdict')].find(b => b.innerText.trim().startsWith(v))?.click(), verdict); await sleep(1200);
  log('CHIPS_' + n, await page.$$eval('label.tri-chip', els => els.filter(e => e.offsetParent).map(e => e.innerText.trim())));
  if (tick) {
    const els = await page.$$('label.tri-chip:not(.tri-chip-none)'); let k = 0;
    for (const el of els) {
      const t = (await el.innerText()).trim();
      if (!(await el.isVisible())) continue;
      if (tag === 'a' ? /^Someone I know is texting/.test(t) : k < 2) { await el.click(); k++; await sleep(300); }
    }
    await sleep(500);
  }
  if (tag) await L.shot(`${String(n).padStart(2, '0')}_${tag}_ticked`);
  await clickBtn(/^Confirm/); await sleep(1500);
  const fb = await txt();
  log('FEEDBACK_' + n, fb.slice(Math.max(0, fb.indexOf('Trust Report Delete Verify'))).slice(0, 1400));
  if (tag) await L.shot(`${String(n).padStart(2, '0')}_${tag}_feedback`);
  log('BUTTONS_' + n, (await buttons(page)).filter(b => b.length < 40));
  await clickBtn(/^(Next|Continue|Got it|OK)\b/); await sleep(1000);
}
await L.shot('20_after_sort'); log('AFTERSORT', (await txt()).slice(0, 1800)); log('BUTTONS_END', (await buttons(page)).filter(b => b.length < 50));
for (let i = 0; i < 8; i++) {
  const b = (await buttons(page)).find(x => /^(See|Finish|Done|Continue|Next|Result|Review)/i.test(x));
  if (!b) break; log('PRESS', b);
  await page.evaluate((t) => [...document.querySelectorAll('button')].find(x => x.offsetParent && x.innerText.trim() === t)?.click(), b); await sleep(1500);
  await L.shot(`21_adv_${i}`); log('ADV_' + i, (await txt()).slice(0, 900));
}
const st = await bridge.getState(); const g = st.globals || {};
log('GLOBALS', { kit_key_caught: g.kit_key_caught, kit_defend_done: g.kit_defend_done, kit_quiet: g.kit_quiet, state: g.episode_e6_texts_and_qr_state });
log('BODYTXT', (await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 2500));
await L.browser.close();
