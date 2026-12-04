// ca06 re-gate proof, part 1: seeded fresh game 16231 -> kiosk defend triage -> Dermot text.
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca06-regate/tools/playtest/ca0_proofs/_pl.mjs';
import { prepare, openKiosk, buttons, pressButton } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca06-regate/tools/video/takes/ca06/_ca06.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, +port, out);
const page = L.page;
const bridge = {
  getState: () => page.evaluate(() => window.__test.getState()),
  dismissBlockingUi: (l) => page.evaluate((x) => window.__test.dismissBlockingUi(x), l),
  interact: (id, o) => page.evaluate(([i, p]) => window.__test.interact(i, p), [id, o]),
  minigame: { close: () => page.evaluate(() => window.__test.minigame.close()) },
};
const mark = (l, d) => console.log('MARK', l, d ? JSON.stringify(d).slice(0, 300) : '');
await prepare(page, bridge); await sleep(400);
await openKiosk(page, bridge, mark); await sleep(1500);
await L.shot('01_kiosk_defend');
console.log('BUTTONS', JSON.stringify(await buttons(page)));
const bs = await buttons(page);
const launchB = bs.find(b => /^Open the /i.test(b));
if (launchB) { await pressButton(page, new RegExp('^' + launchB.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$')); await sleep(1000); }
console.log('BUTTONS2', JSON.stringify(await buttons(page)));
await pressButton(page, /^Start$/); await sleep(1500);
const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 100)));
console.log('ROWS', JSON.stringify(rows));
await L.shot('02_list');
const dr = rows.findIndex(r => /Dermot/i.test(r));
console.log('DERMOT', dr);
await page.evaluate((i) => [...document.querySelectorAll('.mail-row')].filter(e => e.offsetParent)[i].click(), dr);
await sleep(1200);
await L.shot('03_dermot');
console.log('CARD', await page.evaluate(() => document.querySelector('.mail-client')?.innerText.replace(/\s+/g, ' ').slice(0, 1500)));
await page.evaluate(() => [...document.querySelectorAll('.tri-verdict')].find(b => /^Report/.test(b.innerText.trim())).click());
await sleep(1500);
await L.shot('04_dermot_report');
console.log('AFTER', await page.evaluate(() => document.querySelector('.mail-client')?.innerText.replace(/\s+/g, ' ').slice(0, 2500)));
console.log('TELLS', JSON.stringify(await page.$$eval('[class*="tri-"] input, [class*="tri-"] label, [class*="tell"]', els => els.filter(e => e.offsetParent).map(e => e.tagName + '.' + e.className + ':' + (e.innerText||'').trim().slice(0, 100)))));
console.log('BUTTONS4', JSON.stringify(await buttons(page)));
await L.browser.close();
