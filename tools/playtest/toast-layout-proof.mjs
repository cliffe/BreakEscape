// Live proof for the toast layout fixes: (1) a toast over the open phone keeps a readable width,
// (2) two toasts about 6 s apart stack with a gap instead of overlapping.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/toast-layout-proof.mjs <gameId> <port> <outDir>
// Use a test scenario with a phone in the tray (test_bark_bubbles). Fresh game from new-game.sh only.
import { writeFileSync } from 'node:fs';
import { start, shot, ev } from './ca-r5-l1c-lib.mjs';
import { dismiss } from './m01-ol-lib.mjs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port, { width: 1280, height: 720 });
const rects = () => ev(h, () => [...document.querySelectorAll('#notification-container .notification')].map((e) => {
  const r = e.getBoundingClientRect(); return { msg: (e.querySelector('.notification-message')?.textContent || '').slice(0, 24), left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), op: getComputedStyle(e).opacity };
}));
const overlap = (rs) => { let o = 0; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (a.left < b.left + b.w && b.left < a.left + a.w && a.top < b.top + b.h && b.top < a.top + a.h) o++; } return o; };
const R = {};
// 'warning' shows over an open panel (info and success are held until it closes)
const fire = (m, type = 'warning') => ev(h, ([m, type]) => window.showNotification(m, type, 'Agent HaX', 12000), [m, type]);
const bark = (m) => ev(h, (m) => window.barkSystem.showBark({ npcId: 'kim_phone', npcName: 'Agent HaX', message: m, text: m, npcType: 'phone' }), m);
// Sample every frame: the lowest bottom edge of any text against the next one's top edge
await ev(h, () => {
  window.__ov = { max: 0, frames: 0 };
  const f = () => {
    const els = [...document.querySelectorAll('#npc-bark-container .npc-bark, #notification-container .notification')].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0).sort((a, b) => a.top - b.top);
    for (let i = 0; i + 1 < els.length; i++) { const o = els[i].bottom - els[i + 1].top; if (o > window.__ov.max) window.__ov.max = Math.round(o); if (o > 0.5) window.__ov.frames++; }
    requestAnimationFrame(f);
  };
  f();
});
// A0: two phone texts (barks), the second arriving as the first leaves (the exit slide ran 20 px into it)
await bark('Agent HaX: the ward radioed Mr Pryce in Bed 4. The ventilator is out of sync and nobody is coming. Get there.');
await h.t(8400);
await bark('Agent HaX: Escrow is running. Eight more hours on paper. Bed 4 needs someone on the bag.');
await h.t(1200);
R.A0_overlapPx = await ev(h, () => window.__ov);
await shot(h, out, 'A0-two-texts-exit');
await h.t(11000);
// A: two toasts 6 s apart, no panel
await fire('Agent HaX: the ward radioed Mr Pryce in Bed 4. The ventilator is out of sync and nobody is coming. Get there.');
await h.t(6000);
await fire('Agent HaX: Escrow is running. Eight more hours on paper. Bed 4 needs someone on the bag.');
for (const t of [0, 400, 1500]) { await h.t(t ? 400 : 100); R['A_' + t] = await rects(); }
R.A_overlaps = overlap(R.A_1500);
R.A_overlapPx = await ev(h, () => window.__ov);
await shot(h, out, 'A-two-toasts-6s');
await ev(h, () => { document.querySelectorAll('#notification-container .notification-close').forEach((b) => b.click()); });
await h.t(800);
// B: phone open
const op = await ev(h, () => window.__test.openInventoryItem('phone'));
R.openPhone = JSON.stringify(op).slice(0, 120);
await h.t(1500);
// The m02 case: the terminal-themed phone is a wide 16:10 console (880 px at 1280), which leaves the lane 164 px
await ev(h, () => document.querySelector('.phone-messages-container')?.classList.add('phone-terminal-theme'));
await h.t(600);
await fire('Agent HaX: Hospital ransomware is spreading. Get to the console and pick a restore method before the beds fail.');
await h.t(900);
R.B = await rects();
R.B_phone = await ev(h, () => { const p = document.querySelector('[data-minigame="phone-chat"]'); const r = p?.getBoundingClientRect(); return r ? { left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width) } : null; });
R.B_minW = R.B.length ? Math.min(...R.B.map((r) => r.w)) : 0;
await shot(h, out, 'B-phone-open-toast');
// C: two toasts 6 s apart over the phone, then both during the exit
await h.t(6000);
await fire('Agent HaX: Escrow is running. Eight more hours on paper. Bed 4 needs someone on the bag.');
await h.t(900);
R.C = await rects();
R.C_overlaps = overlap(R.C);
R.C_overlapPx = await ev(h, () => window.__ov);
await shot(h, out, 'C-phone-open-two-toasts');
const overlapNums = (sel) => ev(h, (sel) => {
  const ts = [...document.querySelectorAll('#notification-container .notification')].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0);
  const hits = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && ts.some((t) => t.left < r.right && r.left < t.right && t.top < r.bottom && r.top < t.bottom));
  let px = 0; for (const r of [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect())) for (const t of ts) px += Math.max(0, Math.min(t.right, r.right) - Math.max(t.left, r.left)) * Math.max(0, Math.min(t.bottom, r.bottom) - Math.max(t.top, r.top));
  return { elements: hits.length, px: Math.round(px), toasts: ts.map((t) => [Math.round(t.left), Math.round(t.top), Math.round(t.right), Math.round(t.bottom)]) };
}, sel);
const closeToasts = async () => { await ev(h, () => document.querySelectorAll('#notification-container .notification-close').forEach((b) => b.click())); await h.t(900); };
// Does the toast touch the newest message (the last bubble), and which side/width did it take?
const newestState = () => ev(h, () => {
  const ts = [...document.querySelectorAll('#notification-container .notification')].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0);
  const hit = (r) => ts.some((t) => t.left < r.right && r.left < t.right && t.top < r.bottom && r.top < t.bottom);
  const th = document.querySelector('.phone-messages-container')?.getBoundingClientRect();
  const vis = [...document.querySelectorAll('.phone-messages-container .message-bubble')].map((e) => e.getBoundingClientRect()).filter((r) => th && r.bottom > th.top && r.top < th.bottom);
  const sp = window.__hudLanes?.notifySpot;
  return { hudZoom: getComputedStyle(document.documentElement).getPropertyValue('--hud-zoom').trim(), spot: sp && { name: sp.name, rung: sp.rung, side: sp.side, width: sp.width }, toasts: ts.map((t) => [t.left, t.top, t.right, t.bottom].map(Math.round)),
    visibleBubbles: vis.length, bubblesHit: vis.filter(hit).length, newestCovered: vis.length ? hit(vis[vis.length - 1]) : null,
    xHit: [...document.querySelectorAll('[data-minigame="phone-chat"] .minigame-close-button')].some((e) => hit(e.getBoundingClientRect())) };
});
const fillThread = (n) => ev(h, (n) => {
  const ui = window.MinigameFramework.currentMinigame.ui;
  for (let i = 0; i < n; i++) ui.addMessage('npc', `Message ${i + 1}: the ward radioed Mr Pryce in Bed 4. The ventilator is out of sync and nobody is coming to fix it, so I need you at the console before the next shift change, please.`, true);
  ui.addChoices([{ text: 'Restore from the offline backup and check the hashes before anything goes live.' }, { text: 'Pay the ransom, the ventilator cannot wait.' }]);
}, n);
// D: the terminal-themed phone on a real thread, with long (20 to 25 word) texts and a choice set.
// The thread is opened through the contact row; the texts and choices go through the phone UI's own
// addMessage / addChoices. The toast must miss every message bubble and choice button.
await ev(h, () => document.querySelectorAll('#notification-container .notification-close').forEach((b) => b.click()));
await h.t(800);
await ev(h, () => document.querySelector('[data-minigame="phone-chat"] .contact-item')?.click());
await h.t(2000);
await ev(h, () => {
  const ui = window.MinigameFramework.currentMinigame.ui;
  ui.addMessage('npc', 'The ward radioed Mr Pryce in Bed 4. The ventilator is out of sync and nobody is coming to fix it, so I need you at the console before the next shift change, please.', true);
  ui.addMessage('npc', 'Escrow is running. Eight more hours on paper, and every minute we wait another bed goes onto manual checks. Pick the restore method that keeps the backups clean and tell me what you find.', true);
  ui.addChoices([{ text: 'Restore from the offline backup and check the hashes before anything goes live.' }, { text: 'Pay the ransom, the ventilator cannot wait for a full restore of every ward.' }, { text: 'Ask the ward manager which beds depend on the encrypted server before choosing.' }]);
});
await h.t(2500);
R.D_phone = await ev(h, () => { const r = document.querySelector('.phone-messages-container').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; });
await fire('Agent HaX: Hospital ransomware is spreading. Get to the console and pick a restore method before the beds fail.');
await h.t(1200);
R.D_textCount = await ev(h, () => document.querySelectorAll('.phone-messages-container .message-text').length);
R.D_choiceCount = await ev(h, () => document.querySelectorAll('.phone-messages-container .choice-button').length);
R.D_overlap_message_text = await overlapNums('.phone-messages-container .message-text');
R.D_overlap_message_bubble = await overlapNums('.phone-messages-container .message-bubble');
R.D_overlap_choices = await overlapNums('.phone-messages-container .choice-button');
R.D_overlap_close = await overlapNums('[data-minigame="phone-chat"] .minigame-close-button');
R.D_lane = await ev(h, () => window.__hudLanes?.lanes?.notify);
await shot(h, out, 'D-terminal-thread-toast');
R.D_short = await newestState();
await closeToasts();
// D2: a full thread (9 long texts fill the scroller), then one toast and a second 6 s later
await fillThread(7);
await h.t(1500);
await fire('Agent HaX: Hospital ransomware is spreading. Get to the console and pick a restore method before the beds fail.');
await h.t(1200);
R.D2_full_one = await newestState();
await shot(h, out, 'D2-full-thread-one-toast');
await h.t(6000);
await fire('Agent HaX: Escrow is running. Eight more hours on paper. Bed 4 needs someone on the bag.');
await h.t(1200);
R.D2_full_two = await newestState();
await shot(h, out, 'D2-full-thread-two-toasts');
await ev(h, () => document.querySelectorAll('#notification-container .notification-close').forEach((b) => b.click()));
await h.t(600);
await ev(h, () => window.MinigameFramework?.endMinigame?.(false));
await h.t(1200);
// E: the HUD zoom through the real setting (be_display_settings + reload; a resize would reset the
// zoom, main.js:363). Each case asserts --hud-zoom reads back before anything is measured.
const setZoom = async (w, hh, hudStep, zoomStep) => {
  await h.page.setViewportSize({ width: w, height: hh });
  await ev(h, ([hudStep, zoomStep]) => localStorage.setItem('be_display_settings', JSON.stringify({ theme: null, hudStep, zoomStep, healthStyle: 'hearts' })), [hudStep, zoomStep]);
  await h.page.reload({ waitUntil: 'domcontentloaded' });
  await h.page.waitForFunction(() => window.gameScenario && window.__test && window.player, null, { timeout: 90000 });
  await h.t(3000);
  for (let i = 0; i < 3; i++) { await dismiss(h); await h.t(400); }
  await ev(h, () => window.__test.throttleFps?.(20));
  await h.t(800);
  return ev(h, () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-zoom')));
};
for (const [w, hh, hudStep, zoomStep, want] of [[1200, 800, 1, 1, 2], [1280, 720, 0, 0, 1]]) {
  const got = await setZoom(w, hh, hudStep, zoomStep);
  const k = `E_${w}x${hh}_z${want}`;
  R[k + '_zoomReadBack'] = got;
  if (got !== want) { R[k] = { error: `--hud-zoom read ${got}, wanted ${want}` }; continue; }
  // E1: no panel, a long info toast: the lane keeps clear of the objectives panel
  await fire('Agent HaX: the ward radioed Mr Pryce in Bed 4. The ventilator is out of sync.', 'info');
  await h.t(1200);
  R[k] = await ev(h, () => {
    const o = document.querySelector('.objectives-panel')?.getBoundingClientRect();
    const ts = [...document.querySelectorAll('#notification-container .notification')].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0);
    const ob = o && [Math.round(o.left), Math.round(o.top), Math.round(o.right), Math.round(o.bottom)];
    const over = o ? ts.reduce((a, t) => a + Math.max(0, Math.min(t.right, o.right) - Math.max(t.left, o.left)) * Math.max(0, Math.min(t.bottom, o.bottom) - Math.max(t.top, o.top)), 0) : 0;
    return { objectives: ob, lane: window.__hudLanes?.lanes?.notify, toasts: ts.map((t) => [Math.round(t.left), Math.round(t.top), Math.round(t.right), Math.round(t.bottom)]), overlapPxWithObjectives: Math.round(over) };
  });
  await shot(h, out, k);
  await closeToasts();
  // E2: terminal phone, short thread then a full thread, a warning over it: the newest message stays clear
  await ev(h, () => window.__test.openInventoryItem('phone'));
  await h.t(1500);
  await ev(h, () => document.querySelector('.phone-messages-container')?.classList.add('phone-terminal-theme'));
  await h.t(500);
  await ev(h, () => document.querySelector('[data-minigame="phone-chat"] .contact-item')?.click());
  await h.t(2500);
  await ev(h, () => window.MinigameFramework.currentMinigame.ui.addMessage('npc', 'The ward radioed Mr Pryce in Bed 4. The ventilator is out of sync and nobody is coming to fix it, so I need you at the console before the next shift change, please.', true));
  await h.t(1000);
  await fire('Agent HaX: Hospital ransomware is spreading. Get to the console and pick a restore method before the beds fail.');
  await h.t(1200);
  R[k + '_phoneShort'] = await newestState();
  await shot(h, out, k + '-phone-short');
  await closeToasts();
  await fillThread(7);
  await h.t(1500);
  await fire('Agent HaX: Hospital ransomware is spreading. Get to the console and pick a restore method before the beds fail.');
  await h.t(1200);
  R[k + '_phoneFull'] = await newestState();
  await shot(h, out, k + '-phone-full');
  await closeToasts();
  await ev(h, () => window.MinigameFramework?.endMinigame?.(false));
  await h.t(800);
}
await ev(h, () => localStorage.removeItem('be_display_settings'));
writeFileSync(`${out}/proof-results.json`, JSON.stringify(R, null, 1));
console.log(JSON.stringify(R, null, 1));
console.log('errs', JSON.stringify(h.errs.slice(0, 5)));
await h.browser.close();
