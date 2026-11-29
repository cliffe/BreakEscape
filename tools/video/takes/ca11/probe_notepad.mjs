// probe_notepad: DRY PROBE (not a take) for the ca11 r2 script's t03n. Opens the kiosk from a fresh game, goes Brief -> notepad, and walks the
// t03n sequence (Priya Nair row, jot payroll number / date of birth / hours / rate, ring, swap rate for postcode, ring), logging the on-screen
// strings and the panel/sheet boxes at each step. Screenshots at every step. No globals set.
import { sleep, prepare, openKiosk, pressButton, buttons } from './_ca11.mjs';
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(500); }
const boxes = (page) => page.evaluate(() => {
  const sel = ['.minigame-container', '.minigame-modal', '.epr-kiosk-bezel', '.epr-panel', '.smk-root', '.smk-layout', '.smk-left', '.smk-sheet-wrap', '.smk-sheet', '.smk-right', '.smk-log', '.smk-end', '.smk-goal', '.smk-actions'];
  const out = {};
  for (const s of sel) { const e = document.querySelector(s); if (!e || !e.offsetParent && s !== '.minigame-container') { continue; } const r = e.getBoundingClientRect(); out[s] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), sw: e.scrollWidth, sh: e.scrollHeight }; }
  const ths = [...document.querySelectorAll('.smk-sheet thead th')].map(t => t.innerText.trim());
  out.cols = ths.length; out.colNames = ths;
  return out;
});
const text = (page) => page.evaluate(() => { const r = document.querySelector('.smk-root') || document.querySelector('.minigame-container') || document.body; return (r.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 1800); });
const clickKey = (page, key) => page.evaluate((k) => { const b = [...document.querySelectorAll('button[data-key]')].find(x => x.dataset.key === k && x.offsetParent); if (!b) return false; b.click(); return true; }, key);
export default async (page, bridge, mark) => {
  await openKiosk(page, bridge, mark);
  mark('kiosk-buttons', { b: await buttons(page) });
  mark('kiosk-text', { t: await page.evaluate(() => (document.querySelector('.minigame-container')?.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 1200)) });
  mark('frame:kiosk-open');
  await pressButton(page, /^Start$/); await sleep(900);
  mark('after-start', { b: await buttons(page), t: await page.evaluate(() => (document.querySelector('.minigame-container')?.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 1200)) });
  mark('frame:after-start');
  await pressButton(page, /notepad|Open the/i); await sleep(1200);
  mark('notepad-first', { b: await buttons(page), boxes: await boxes(page), t: await text(page) });
  mark('frame:notepad-first'); await sleep(500);
  mark('frame:notepad-first-b');
  // pick Priya Nair's row by name
  const picked = await page.evaluate(() => { const b = [...document.querySelectorAll('.smk-pick')].find(x => /Priya Nair/.test(x.innerText)); if (!b) return null; b.click(); return b.dataset.key; });
  mark('row-pick', { picked }); await sleep(800); mark('frame:row-picked');
  for (const k of ['payrollNumber', 'dob', 'hours', 'rate']) { const ok = await clickKey(page, 'cell-' + k); mark('jot_' + k, { ok }); await sleep(600); }
  mark('padded', { boxes: await boxes(page), t: await text(page) }); mark('frame:pad-four');
  await sleep(800);
  mark('ring1-click', { ok: await clickKey(page, 'ring') }); await sleep(900);
  mark('frame:after-ring1'); mark('ring1', { boxes: await boxes(page), t: await text(page), b: await buttons(page) });
  // swap rate out, postcode in
  mark('swap-out', { ok: await clickKey(page, 'cell-rate') }); await sleep(600);
  mark('swap-in', { ok: await clickKey(page, 'cell-postcode') }); await sleep(600); mark('frame:after-swap');
  mark('ring2-click', { ok: await clickKey(page, 'ring') }); await sleep(1200);
  mark('frame:after-ring2'); mark('ring2', { boxes: await boxes(page), t: await text(page), b: await buttons(page) });
  await sleep(1500);
  const fin = await clickKey(page, 'finish'); mark('finish-click', { ok: fin }); await sleep(1500);
  mark('frame:after-finish'); mark('after-finish', { b: await buttons(page), t: await page.evaluate(() => (document.querySelector('.minigame-container')?.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 1500)) });
  await sleep(1500);
  mark('flip-b', { b: await buttons(page) });
  mark('end');
};
