// probe_inbox: DRY PROBE (not a take) for the ca11 r2 script's t06. Entry state: {"done":["brief","play","flip"],"practice":{"done":true}}.
// Opens the inbox, Start, logs the rows (count, text), opens the 08:52 and 09:35 cards and logs their text and boxes. Verb buttons are never pressed.
import { sleep, prepare, openKiosk, pressButton, buttons } from './_ca11.mjs';
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }
export default async (page, bridge, mark) => {
  await openKiosk(page, bridge, mark);
  mark('kiosk-buttons', { b: await buttons(page), t: await page.evaluate(() => (document.querySelector('.minigame-container')?.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 900)) });
  mark('frame:kiosk');
  await pressButton(page, /Open the inbox/); await sleep(900);
  mark('kiosk-buttons2', { b: await buttons(page), t: await page.evaluate(() => (document.querySelector('.minigame-container')?.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 900)) });
  await pressButton(page, /^Start$/); await sleep(1500);
  await page.mouse.move(1500, 1000);
  mark('rows', await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => (e.innerText || '').replace(/\s+/g, ' ').slice(0, 110))));
  mark('row_boxes', await page.$$eval('.mail-row', els => els.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })));
  mark('client-box', await page.evaluate(() => { const c = document.querySelector('.mail-client'); const r = c && c.getBoundingClientRect(); return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null; }));
  mark('selected-row', await page.evaluate(() => { const s = document.querySelector('.mail-row.selected'); return s ? (s.innerText || '').replace(/\s+/g, ' ').slice(0, 80) : null; }));
  mark('frame:list'); await sleep(1200);
  mark('open-0852', { ok: await page.evaluate(() => { const r = [...document.querySelectorAll('.mail-row')].find(e => e.offsetParent && /Sam says he's deleted it/i.test(e.innerText)); if (!r) return false; r.click(); return true; }) }); await sleep(900);
  mark('card-0852', await page.evaluate(() => { const c = document.querySelector('.mail-client'); return (c.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 1800); }));
  mark('frame:card-0852');
  mark('line-box', await page.evaluate(() => { const els = [...document.querySelectorAll('.mail-client *')].filter(e => e.offsetParent && /do we still need to tell anyone/i.test(e.innerText || '') && ![...e.children].some(c => /do we still need to tell anyone/i.test(c.innerText || ''))); return els.map(e => { const r = e.getBoundingClientRect(); return { cls: String(e.className).slice(0, 40), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), text: (e.innerText || '').slice(0, 300) }; }); }));
  await sleep(800);
  const ok = await page.evaluate(() => { const r = [...document.querySelectorAll('.mail-row')].find(e => e.offsetParent && /Confirm bank details/i.test(e.innerText)); if (!r) return false; r.click(); return true; });
  mark('open-0935', { ok }); await sleep(900);
  mark('card-0935', await page.evaluate(() => { const c = document.querySelector('.mail-client'); return (c.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 1800); }));
  mark('line-box-0935', await page.evaluate(() => { const els = [...document.querySelectorAll('.mail-client *')].filter(e => e.offsetParent && /CL-40217/.test(e.innerText || '') && ![...e.children].some(c => /CL-40217/.test(c.innerText || ''))); return els.map(e => { const r = e.getBoundingClientRect(); return { cls: String(e.className).slice(0, 40), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), text: (e.innerText || '').slice(0, 300) }; }); }));
  mark('frame:card-0935');
  mark('end');
};
