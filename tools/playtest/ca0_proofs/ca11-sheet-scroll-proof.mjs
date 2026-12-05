// ca11 D: does the 11-column sheet scroll sideways at small viewports? One fresh ca11_misdirected_data game.
//   node ca11-sheet-scroll-proof.mjs <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(500); };
await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500);
await click('.epr-start'); await click('.epr-launch');
const measure = () => L.page.evaluate(() => {
  const w = document.querySelector('.smk-sheet-wrap'), s = document.querySelector('.smk-sheet'), b = document.querySelector('.smk-body');
  const th = [...document.querySelectorAll('.smk-sheet thead th')].map(t => Math.round(t.getBoundingClientRect().width));
  const f = getComputedStyle(document.querySelector('.smk-th-btn, .smk-th'));
  return { wrapScroll: w.scrollWidth, wrapClient: w.clientWidth, overflow: w.scrollWidth > w.clientWidth, sheetW: Math.round(s.getBoundingClientRect().width), bodyOver: b.scrollWidth > b.clientWidth, docOver: document.documentElement.scrollWidth > innerWidth, th, font: f.fontFamily.slice(0, 60), fontSize: f.fontSize };
});
let bad = 0;
for (const [w, h] of [[1280, 720], [800, 600], [1366, 768], [1920, 1080]]) {
  await L.page.setViewportSize({ width: w, height: h }); await sleep(700);
  const m = await measure(); console.log(`${w}x${h}`, JSON.stringify(m));
  await L.shot(`sheet_${process.env.TAG || 'x'}_${w}x${h}`);
  await L.page.evaluate(() => document.querySelector('.smk-sheet-wrap')?.scrollIntoView({ block: 'center' })); await sleep(300);
  await L.shot(`sheet_${process.env.TAG || 'x'}_${w}x${h}_table`);
  if (m.overflow || m.bodyOver || m.docOver) bad++;
}
console.log('pageerrors', JSON.stringify(L.errs));
console.log(bad ? `SCROLLS at ${bad} size(s)` : 'FITS at all sizes');
await L.browser.close();
