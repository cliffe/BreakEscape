// Live proof of the ca17 persona R1209 fixes (M1 dock/card reach at 1400x1000 and 1280x720, M2 re-run, m1, m2) and the R1 review minors
// (m1 chip words, m4 find copy, m5 chips below 560px, m6 slip vs held styling).
//   node ca17-p1209-proof.mjs <gameId> <port> <outDir>      (BE_SPRITE=female_office_worker_v2 is set by the caller; no DB rows are edited)
// One headless browser. The game is a fresh new-game.sh game; the kiosk opens at the seeded stage (the reload path).
import { start, seedStage, openKiosk, shot, ev, rectOf } from '../ca-r5-l1c-lib.mjs';
import fs from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const h = await start(gid, port, { width: 1400, height: 1000 });
const res = { gid, checks: [] };
const rec = (name, v) => { res.checks.push({ name, ...v }); console.log(name, JSON.stringify(v)); };
const clickSel = async (sel) => { await h.page.waitForSelector(sel, { timeout: 8000 }); await h.page.click(sel); await h.t(500); };
const geo = (sel) => ev(h, (sel) => {
  const el = document.querySelector(sel); const dock = document.querySelector('.shd-dock');
  if (!el) return null;
  const r = el.getBoundingClientRect(); const d = dock ? dock.getBoundingClientRect() : null;
  const frame = (document.querySelector('.shd-root')?.parentElement || document.body).getBoundingClientRect();
  return { top: Math.round(r.top), bottom: Math.round(r.bottom), dockTop: d ? Math.round(d.top) : null, dockH: d ? Math.round(d.height) : null, frameBottom: Math.round(frame.bottom), clearOfDock: d ? r.bottom <= d.top + 1 : true, inFrame: r.bottom <= frame.bottom + 1 };
}, sel);
const sizes = [[1400, 1000], [1280, 720]];
const setPicksQuick = async (picks) => { for (const [c, o] of Object.entries(picks)) { await h.page.click(`[data-call-id="${c}"]`); await h.page.click(`.shd-callcard [data-option-id="${o}"]`); } await h.t(300); };

// ---- M1, desk PC (play stage) ----
for (const [w, hh] of sizes) {
  await h.page.setViewportSize({ width: w, height: hh }); await h.t(400);
  await seedStage(h, 'play');
  await openKiosk(h);
  await clickSel('.epr-launch').catch(() => {});
  await h.t(1200);
  for (const id of ['conv', 'shield', 'mail', 'drive']) await h.page.click(`[data-item-id="${id}"]`).catch(() => {});
  await h.t(600);
  await shot(h, out, `pc_${w}x${hh}`);
  rec(`pc ${w}x${hh} send`, { send: await geo('.shd-send'), leave: await geo('.shd-leave') });
  await ev(h, () => window.MinigameFramework.currentMinigame?.requestClose?.()); await h.t(800);
  await ev(h, () => { try { window.MinigameFramework.currentMinigame?.requestClose?.(); } catch (e) {} });
  await h.t(500);
}

// ---- M1, week first view ----
for (const [w, hh] of sizes) {
  await h.page.setViewportSize({ width: w, height: hh }); await h.t(400);
  await seedStage(h, 'defend', {});
  await openKiosk(h);
  await clickSel('.epr-launch').catch(() => {});
  await h.t(1500);
  await shot(h, out, `week_${w}x${hh}`);
  rec(`week ${w}x${hh} first view`, { firstOpt: await geo('.shd-callcard .shd-opt:last-child'), run: await geo('.shd-run'), dock: await geo('.shd-dock') });
  await ev(h, () => window.MinigameFramework.currentMinigame?.requestClose?.()); await h.t(800);
}


// ---- R1 review m5: the five chips below 560px (compact monitor), picks that make the longest chip words ----
const chipGeo = () => ev(h, () => {
  const chips = [...document.querySelectorAll('.shd-tile')];
  const tops = chips.map((c) => Math.round(c.closest('.shd-tilecell').getBoundingClientRect().top));
  const lbl = chips.map((c) => { const e = c.querySelector('.shd-tilecall'); const d = c.querySelector('.shd-tileday'); return { text: e.textContent, day: d.textContent, clipped: e.scrollWidth > e.clientWidth + 1, dayClipped: d.scrollWidth > d.clientWidth + 1, h: Math.round(e.getBoundingClientRect().height), lh: parseFloat(getComputedStyle(e).lineHeight) || 0, chipW: Math.round(c.getBoundingClientRect().width), labelW: e.scrollWidth, chipInner: c.clientWidth, chipOverflow: c.scrollWidth > c.clientWidth }; });
  const dock = document.querySelector('.shd-dock').getBoundingClientRect();
  const frame = (document.querySelector('.shd-root')?.parentElement || document.body).getBoundingClientRect();
  return { oneRow: new Set(tops).size === 1, tops, lbl, dockH: Math.round(dock.height), dockInFrame: dock.bottom <= frame.bottom + 1 };
});
for (const [w, hh] of (process.env.CHIP_SIZES ? JSON.parse(process.env.CHIP_SIZES) : [[1400, 1000], [520, 800], [420, 800], [375, 740], [360, 740]])) {
  await h.page.setViewportSize({ width: w, height: hh }); await h.t(500);
  await seedStage(h, 'defend', {});
  await openKiosk(h);
  await clickSel('.epr-launch').catch(() => {});
  await h.t(1500);
  rec(`chips ${w}x${hh} unset`, await chipGeo());
  await setPicksQuick({ protection: 'pause', converter: 'portal', signin: 'hers', file: 'drive', screen: 'lock' });   // the six-letter labels: Paused, Portal, Locked
  await shot(h, out, `chips_${w}x${hh}`);
  const setGeo = await chipGeo();
  setGeo.noChipOverflow = setGeo.lbl.every((l) => !l.chipOverflow && !l.clipped && !l.dayClipped);
  rec(`chips ${w}x${hh} set`, setGeo);
  if (!setGeo.noChipOverflow) { console.error(`FAIL: a chip overflows at ${w}px`); process.exitCode = 1; }
  await ev(h, () => window.MinigameFramework.currentMinigame?.requestClose?.()); await h.t(800);
}

// ---- M2 / m1 / m2 at 1400x1000 ----
await h.page.setViewportSize({ width: 1400, height: 1000 }); await h.t(400);
await seedStage(h, 'defend', {});
await openKiosk(h);
await clickSel('.epr-launch').catch(() => {});
await h.t(1200);
const setPicks = async (picks) => { for (const [c, o] of Object.entries(picks)) { await h.page.click(`[data-call-id="${c}"]`); await h.page.click(`.shd-callcard [data-option-id="${o}"]`); } await h.t(300); };
const SAFE = { protection: 'keep', converter: 'portal', signin: 'mine', file: 'drive', screen: 'lock' };
await setPicks(SAFE);
await shot(h, out, 'week_all_set');
await clickSel('.shd-run'); await h.t(600);
await shot(h, out, 'run1_top');
const scrollTop = () => ev(h, () => { const r = document.querySelector('.shd-results'); const b = r.getBoundingClientRect(); const f = document.querySelector('.shd-root').parentElement.getBoundingClientRect(); return { resultsTopInFrame: Math.round(b.top - f.top), carryVisible: (() => { const c = document.querySelector('.shd-carry').getBoundingClientRect(); return c.bottom <= f.bottom; })() }; });
rec('m1 run1 results at top', await scrollTop());
const txt = () => ev(h, () => ({ days: [...document.querySelectorAll('.shd-reply')].map((n) => n.textContent), visits: [...document.querySelectorAll('.shd-visit')].map((n) => `${n.dataset.visitId}:${n.className.includes('shd-got') ? 'got' : 'held'}`), finds: [...document.querySelectorAll('.shd-find')].map((n) => n.textContent) }));
const r1 = await txt(); rec('m2 run1 lines', r1);
rec('m4 run1 find labels', await ev(h, () => [...document.querySelectorAll('.shd-find')].map((n) => ({ id: n.dataset.findId, tick: n.querySelector('.shd-tick').textContent, ask: n.querySelector('.shd-ask').textContent.trim(), line: n.querySelector('p')?.textContent || null }))));
await clickSel('.shd-rerun'); await h.t(500);
await shot(h, out, 'rerun_back_to_calls');
rec('m2 rerun returns to Monday', await ev(h, () => ({ day: document.querySelector('.shd-day')?.textContent, set: document.querySelectorAll('.shd-tile.shd-set').length })));
await setPicks({ signin: 'hers', file: 'desktop', screen: 'leave' });
await clickSel('.shd-run'); await h.t(600);
await shot(h, out, 'run2_top');
const r2 = await txt(); rec('m2 run2 lines', r2);
rec('m4 run2 find labels', await ev(h, () => [...document.querySelectorAll('.shd-find')].map((n) => ({ id: n.dataset.findId, tick: n.querySelector('.shd-tick').textContent, text: n.textContent, ticked: n.classList.contains('shd-ticked') }))));
rec('m6 slip vs held styling', await ev(h, () => { const st = (n) => { const c = getComputedStyle(n); return { cls: n.className, tag: n.querySelector('.shd-replytag')?.textContent, borderLeft: c.borderLeftWidth + ' ' + c.borderLeftColor, bg: c.backgroundColor, radius: c.borderRadius, tagBorder: getComputedStyle(n.querySelector('.shd-replytag')).borderColor, font: c.fontFamily.slice(0, 40) }; }; return { slip: [...document.querySelectorAll('.shd-replyslip')].map(st), held: [...document.querySelectorAll('.shd-replyheld')].map(st) }; }));
await shot(h, out, 'run2_days_styling');
rec('run2 differs from run1', { differs: JSON.stringify(r1) !== JSON.stringify(r2), wednesdaySlip: r2.days.find((d) => d.startsWith('Wednesday')) });
await ev(h, () => { document.querySelector('.shd-results').scrollIntoView({ block: 'end' }); }); await h.t(300);
await shot(h, out, 'run2_bottom_buttons');
res.errs = h.errs;
fs.writeFileSync(`${out}/result.json`, JSON.stringify(res, null, 1));
console.log('ERRS', JSON.stringify(h.errs));
await h.browser.close();
