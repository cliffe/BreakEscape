// Live proof for CA R5 C10 (ca18): the urgency tick scores as a caught flag on both fakes. Fresh game only.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-r5-c10-triage-proof.mjs <gameId> <port> <outDir> <tag> [seedDefend]
import { start, seedStage, openKiosk, shot, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out, tag, seed] = process.argv.slice(2);
const h = await start(gid, port, { width: 1400, height: 1000 });
if (seed) await seedStage(h, 'defend', {});
await openKiosk(h);
const click = (src, sel) => h.page.evaluate(([src, sel]) => { const b = [...document.querySelectorAll(sel)].find(e => new RegExp(src, 'i').test(e.textContent) && e.offsetParent !== null); if (b) { b.click(); return true; } return false; }, [src, sel]);
await click('^Start$', 'button'); await h.t(1500);
await click('^Open the inbox', 'button'); await h.t(1000);
await click('^Start$', 'button.tri-start'); await h.t(1000);
const plan = [
  ['briefly locked', 'trust', []],
  ['locked - act now', 'report', ['lockout message', 'look-alike', 'hurry']],
  ['New sign-in to your account', 'trust', []],
  ['blocked a suspicious sign-in', 'report', ['sign-in alert', 'look-alike', 'hurry']],
  ['Free breach checker', 'report', ['breach checker']],
  ['found in a breach', 'trust', []],
];
for (const [subj, verdict, chips] of plan) {
  await click(subj.replace(/[-]/g, '\\-'), '.mail-row'); await h.t(500);
  const ok = await click('^' + verdict, '.tri-verdict'); await h.t(500);
  for (const c of chips) await h.page.evaluate((src) => [...document.querySelectorAll('.tri-chip')].find(l => new RegExp(src, 'i').test(l.textContent))?.querySelector('input')?.click(), c);
  await h.t(300);
  if (verdict !== 'trust') await click('^Confirm', '.tri-confirm');
  await h.t(600);
  if (chips.length) { const fb = await ev(h, () => document.querySelector('.mail-reader').innerText); writeFileSync(`${out}/ca18_${tag}_fb_${subj.replace(/\W+/g, '_')}.txt`, fb); await shot(h, out, `ca18_${tag}_fb_${subj.replace(/\W+/g, '_')}`); console.log(fb.slice(-900)); }
  console.log(subj, ok, (await ev(h, () => document.querySelector('.tri-live')?.innerText?.slice(0, 160) ?? '')));
  if (subj !== plan[plan.length - 1][0]) { await click('Next|See', '.tri-next'); await h.t(500); }
}
await click('See result', '.tri-next'); await h.t(1500);
await shot(h, out, `ca18_${tag}_after_sort`);
const st = await ev(h, () => ({ steps: [...document.querySelectorAll('.tri-step')].map(s => s.className + ':' + s.textContent), btns: [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.className.split(' ')[0] + '|' + b.textContent.trim().slice(0, 30)).slice(-8) }));
console.log(JSON.stringify(st));
const res = await ev(h, () => {
  const cards = [...document.querySelectorAll('.tri-review-card')];
  return cards.map(c => ({ id: c.dataset.messageId, flags: [...c.querySelectorAll('.tri-flags li')].map(l => l.innerText), notFlag: [...c.querySelectorAll('.tri-false-flags li')].map(l => l.innerText) }));
});
writeFileSync(`${out}/ca18_triage_${tag}.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
for (const id of ['e18_lockout_fake', 'e18_signin_fake']) {
  const el = await h.page.$(`.tri-review-card[data-message-id="${id}"]`);
  if (el) { await el.scrollIntoViewIfNeeded(); await h.t(300); await shot(h, out, `ca18_${tag}_${id}`); }
}
console.log('errs', h.errs.slice(0, 4));
await h.browser.close();
