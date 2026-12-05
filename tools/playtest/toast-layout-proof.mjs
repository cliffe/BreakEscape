// Live proof for the toast layout fixes: (1) a toast over the open phone keeps a readable width,
// (2) two toasts about 6 s apart stack with a gap instead of overlapping.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/toast-layout-proof.mjs <gameId> <port> <outDir>
// Use a test scenario with a phone in the tray (test_bark_bubbles). Fresh game from new-game.sh only.
import { start, shot, ev } from './ca-r5-l1c-lib.mjs';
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
console.log(JSON.stringify(R, null, 1));
console.log('errs', JSON.stringify(h.errs.slice(0, 5)));
await h.browser.close();
