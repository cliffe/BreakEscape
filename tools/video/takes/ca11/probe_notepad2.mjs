// probe_notepad2: DRY PROBE (not a take). Measures the notepad's ancestor chain (bezel, scroller), how far the log is below the fold after the first call,
// whether scrolling the panel body can show the stall lines, and whether narrowPanel makes the panel fit a 1080 px wide 1:1 crop. No globals set.
import { sleep, prepare, openKiosk, pressButton, narrowPanel } from './_ca11.mjs';
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(500); }
const chain = (page) => page.evaluate(() => {
  const out = []; let e = document.querySelector('.smk-root');
  while (e && e !== document.body) { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); out.push({ cls: String(e.className).slice(0, 50), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), ov: cs.overflowY, sT: Math.round(e.scrollTop), sH: e.scrollHeight, cH: e.clientHeight }); e = e.parentElement; }
  return out;
});
const clickKey = (page, key) => page.evaluate((k) => { const b = [...document.querySelectorAll('button[data-key]')].find(x => x.dataset.key === k && x.offsetParent); if (!b) return false; b.click(); return true; }, key);
export default async (page, bridge, mark) => {
  await openKiosk(page, bridge, mark);
  await pressButton(page, /^Start$/); await sleep(900);
  await pressButton(page, /Open the notepad/); await sleep(1200);
  mark('chain-first', await chain(page));
  await page.evaluate(() => { const b = [...document.querySelectorAll('.smk-pick')].find(x => /Priya Nair/.test(x.innerText)); b.click(); });
  await sleep(500);
  for (const k of ['payrollNumber', 'dob', 'hours', 'rate']) { await clickKey(page, 'cell-' + k); await sleep(300); }
  mark('chain-padded', await chain(page));
  await clickKey(page, 'ring'); await sleep(900);
  mark('chain-ring1', await chain(page));
  mark('frame:ring1-natural'); await sleep(300);
  // try to show the call log with the pad: scroll the body so the log's last line is at the bottom of the panel
  const sc = await page.evaluate(() => { const l = document.querySelector('.smk-log'); const r = document.querySelector('.smk-root'); let s = l; while (s && s !== document.body) { const cs = getComputedStyle(s); if (/(auto|scroll)/.test(cs.overflowY) && s.scrollHeight > s.clientHeight + 2) break; s = s.parentElement; } if (!s || s === document.body) return null; s.scrollTop = s.scrollHeight; return { cls: String(s.className), sT: Math.round(s.scrollTop), sH: s.scrollHeight, cH: s.clientHeight }; });
  mark('scrolled', sc); await sleep(400); mark('frame:ring1-scrolled-bottom'); await sleep(300);
  // find the log's box in that state
  mark('log-box', await page.evaluate(() => { const r = document.querySelector('.smk-log').getBoundingClientRect(); const p = document.querySelector('.smk-pad').getBoundingClientRect(); return { log: [r.y, r.height].map(Math.round), pad: [p.y, p.height].map(Math.round) }; }));
  // narrow test (1:1 needs <= 1080 px): the bezel is the ancestor 2-3 levels above .smk-root
  await page.evaluate(() => { let s = document.querySelector('.smk-root'); while (s && s !== document.body) { if (s.scrollTop) s.scrollTop = 0; s = s.parentElement; } });
  const sel = await page.evaluate(() => { let e = document.querySelector('.smk-root'); const names = []; while (e && e !== document.body) { names.push(String(e.className).split(/\s+/)[0]); e = e.parentElement; } return names; });
  mark('ancestor-classes', sel);
  mark('end');
};
