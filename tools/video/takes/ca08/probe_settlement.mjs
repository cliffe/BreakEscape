// probe_settlement: DRY PROBE (not a take) for the ca08 r2 script's t04c_settlement. Entry state: {"done":["brief","play","flip"]}.
// Open the inbox, Start, list the rows (text, boxes), click the "Your settlement payment" row, log the card text, the body box, the verdict boxes and screenshots.
// No verdict is hovered or pressed; the cursor is parked on another row of the list.
import { sleep, prepare, openKiosk, pressButton, buttons, waitVisible } from './_ca08.mjs';
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }
const boxOf = (page, sel, re) => page.evaluate(([s, src]) => [...document.querySelectorAll(s)].filter(e => e.offsetParent && (!src || new RegExp(src, 'i').test(e.innerText || ''))).map(e => { const r = e.getBoundingClientRect(); return { cls: String(e.className).slice(0, 40), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 160) }; }), [sel, re && re.source]);
export default async (page, bridge, mark) => {
  await openKiosk(page, bridge, mark);
  await pressButton(page, /Open the inbox/); await sleep(900);
  await pressButton(page, /^Start$/); await sleep(1500);
  await page.mouse.move(1500, 1000);
  mark('rows', await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => (e.innerText || '').replace(/\s+/g, ' ').slice(0, 120))));
  mark('row_boxes', await boxOf(page, '.mail-row'));
  mark('client-box', await boxOf(page, '.mail-client'));
  mark('header', await page.evaluate(() => (document.querySelector('.mail-client')?.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 300)));
  mark('frame:list'); await sleep(1200);
  const pt = await page.evaluate(() => { const r = [...document.querySelectorAll('.mail-row')].find(e => e.offsetParent && /Your settlement payment/i.test(e.innerText)); if (!r) return null; const b = r.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  mark('settlement-row', { pt });
  if (!pt) throw new Error('no settlement row');
  await page.mouse.move(pt.x, pt.y, { steps: 12 }); await sleep(400);
  const t0 = Date.now(); await page.mouse.click(pt.x, pt.y);
  await waitVisible(page, '.tri-verdict'); mark('card-open', { msAfterClick: Date.now() - t0 });
  await sleep(300);
  // park the cursor on a different list row (the script: parked on the list)
  const pk = await page.evaluate(() => { const r = [...document.querySelectorAll('.mail-row')].filter(e => e.offsetParent && !/Your settlement payment/i.test(e.innerText))[0]; const b = r.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await page.mouse.move(pk.x, pk.y, { steps: 8 }); await sleep(900);
  mark('card-text', await page.evaluate(() => (document.querySelector('.mail-client')?.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 2200)));
  mark('card-boxes', await boxOf(page, '.mail-client *', /./).then(a => a.filter(x => x.h > 10 && x.w > 100).slice(0, 60)));
  mark('verdict-boxes', await boxOf(page, '.tri-verdict'));
  mark('selected-row', await boxOf(page, '.mail-row.selected'));
  mark('hovered', await page.evaluate(() => [...document.querySelectorAll(':hover')].map(e => String(e.className).slice(0, 40))));
  mark('frame:card'); await sleep(1000); mark('frame:card2');
  mark('end');
};
