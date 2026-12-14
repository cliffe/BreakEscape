// t12c_phone_voicemail: the Ward 7 desk phone: open, REAL click on Ravi's voicemail row, hold while it plays (about 7 s), close. Voice heard marks via watchVoice.
// Entry state: tools/video/takes/run-take.sh sis01 t12c_phone_voicemail "--set briefing_played=true" "--hide-hud --zoom-step 1"
// Marks: phone-open, row-rect, click:voicemail, phone-after (panel text), voice (lines), closed, end.
import { sleep, watchVoice, prepare, sprite } from './_sis01b.mjs';
import { openPhone } from './t12_desk_phone.mjs';
export async function setup(page, bridge) { await prepare(page, bridge, () => {}); }
export default async (page, bridge, mark) => {
  await sprite(page, mark);
  const vw = await watchVoice(page, mark);
  mark('start-hold'); await sleep(1200);
  await openPhone(page, bridge, mark);
  await sleep(1800);
  const r = await page.evaluate(() => { const els = [...document.querySelectorAll('[class*=phone] *')].filter(e => /Ravi/.test(e.textContent || '') && e.children.length < 6 && e.getBoundingClientRect().height > 20); els.sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height); const e = els[els.length > 1 ? 1 : 0]; if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, cls: String(e.className).slice(0, 60) }; });
  mark('row-rect', r); if (!r) throw new Error('voicemail row not found');
  await page.mouse.move(r.x, r.y, { steps: 10 }); await sleep(400); mark('click:voicemail'); await page.mouse.click(r.x, r.y);
  await sleep(7000); await vw.drain();
  mark('phone-after', { text: await page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 400)) });
  mark('voice', vw.lines.map(l => l.text.slice(0, 80)));
  await bridge.minigame.close().catch(() => {}); await sleep(400); mark('closed');
  await vw.stop(); mark('end');
};
