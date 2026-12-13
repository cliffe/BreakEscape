// t27_siem_long: the SIEM console held longer for the conference cut (t06 only scrolls for about 1.7 s). Alert stream scrolls slowly down, back up a little,
// the mouse hovers a row and ESCALATES one non-hidden row (it lands in the ESCALATED FOR REVIEW pane). CRIT and HIGH rows stay removed (display:none, re-applied every 80 ms) as in t06.
// Entry state: tools/video/takes/run-take.sh sis01 t27_siem_long "--start-room it_security_office --set briefing_played=true" "--hide-hud --zoom-step 1"   (fresh game)
// Marks: siem-open, siem-rects, siem_scroll1_start/end, hover-row, click:escalate, siem_scroll2_start/end, siem-closed, end.
import { sleep, prepare, sprite, interact, rectOf } from './_sis01.mjs';

const wait = async (page, sel, n = 60) => { for (let i = 0; i < n; i++) { if (await page.evaluate((s) => !!document.querySelector(s), sel)) return true; await sleep(100); } return false; };
const scrollTo = (page, sel, to, ms) => page.evaluate(({ sel, to, ms }) => new Promise((res) => { const e = document.querySelector(sel); if (!e) return res(null); const s0 = e.scrollTop, t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / ms); e.scrollTop = s0 + (to - s0) * k; if (k < 1) requestAnimationFrame(step); else res({ from: s0, to: e.scrollTop, max: e.scrollHeight - e.clientHeight }); }; requestAnimationFrame(step); }), { sel, to, ms });

export default async (page, bridge, mark) => {
  await sprite(page, mark);
  await prepare(page, bridge, mark);
  await interact(bridge, mark, 'siem_console');
  if (!await wait(page, '.siem-alert-list')) throw new Error('siem never opened');
  await sleep(400);
  const hide = () => page.evaluate(() => { let n = 0; for (const r of document.querySelectorAll('.siem-alert-row')) { if (/^(CRIT|HIGH)\b/.test((r.innerText || '').trim())) { r.style.display = 'none'; n++; } } return n; });
  const hiddenN = await hide();
  await page.evaluate(() => { window.__hideSiem = setInterval(() => { for (const r of document.querySelectorAll('.siem-alert-row')) if (/^(CRIT|HIGH)\b/.test((r.innerText || '').trim())) r.style.display = 'none'; }, 80); });
  await sleep(150);
  mark('siem-open'); mark('siem-hidden', { hidden: hiddenN });
  mark('siem-rects', { list: await rectOf(page, '.siem-alert-list'), queue: await rectOf(page, '.siem-queue-pane') });
  await sleep(1200);
  mark('siem_scroll1_start'); const s1 = await scrollTo(page, '.siem-alert-list', 360, 3500); mark('siem_scroll1_end', s1);
  await sleep(500);
  // hover a visible pending row (not the first), then escalate it with a real click
  const tgt = await page.evaluate(() => { const L = document.querySelector('.siem-alert-list').getBoundingClientRect();
    const rows = [...document.querySelectorAll('.siem-alert-row')].filter(r => r.style.display !== 'none' && r.querySelector('.siem-btn.escalate') && !r.querySelector('.siem-btn.escalate').disabled)
      .map(r => ({ r, b: r.getBoundingClientRect() })).filter(o => o.b.top > L.top + 40 && o.b.bottom < L.bottom - 20);
    const o = rows[Math.min(1, rows.length - 1)]; if (!o) return null; const e = o.r.querySelector('.siem-btn.escalate').getBoundingClientRect();
    return { row: { x: o.b.x + 60, y: o.b.y + o.b.height / 2 }, btn: { x: e.x + e.width / 2, y: e.y + e.height / 2 }, sev: (o.r.innerText || '').trim().split(/\s/)[0] }; });
  mark('target', tgt);
  if (tgt) {
    await page.mouse.move(tgt.row.x, tgt.row.y, { steps: 14 }); mark('hover-row'); await sleep(1100);
    await page.mouse.move(tgt.btn.x, tgt.btn.y, { steps: 10 }); await sleep(500);
    mark('click:escalate'); await page.mouse.click(tgt.btn.x, tgt.btn.y); await sleep(1800);
  }
  mark('siem_scroll2_start'); const s2 = await scrollTo(page, '.siem-alert-list', 120, 2000); mark('siem_scroll2_end', s2);
  await sleep(800);
  await page.evaluate(() => clearInterval(window.__hideSiem));
  await bridge.minigame.close().catch(() => {}); await sleep(600); mark('siem-closed');
  mark('end');
};
