// t02_first_hour: the first hour in Hana Novak's account ("takeover clock" panel). Script ca08_trailer_script_r6.md (FINAL), take t02_first_hour. It feeds topic, hour_a, hour_b, hour_c
// and landed (and every 9:16 and 1:1 inset of them: those are crops of this one take, the bezel is 720 px wide already).
// Entry state: fresh game, the brief stage done so the kiosk opens on "Open the first hour":
//   tools/video/takes/run-take.sh ca08_after_the_click t02_first_hour \
//     "--set episode_e8_after_the_click_state={\"done\":[\"brief\"]}" "--hide-hud --zoom-step 1"
// Timeline (take clock = marks; all pointer actions are page.mouse by coordinates taken from element boxes, never click(selector), which scrolls on its own):
//   open the kiosk, press "Open the first hour"; mark hour-up when .epr-tc-root renders.
//   scroll hold installed (capture-phase scroll listener on document: scrollTop is put back to the target inside the scroll event, before the next paint; a rAF sampler counts
//   any PAINTED frame whose scrollTop differs from the target = scroll_off). Target 0 from hour-up; mark scroll_set with every box.
//   hold 7.0 s from scroll_set; hover "Read her recent mail" 0.8 s, click (act-read); hold 3.4 s; hover rule 0.8 s, click (act-rule); hold 0.5 s;
//   hover reply (click is act-rule + 1.31 s: act-reply); hold 2.1 s after act-reply; set the scroll target to the copy button's value (mark scroll_target; boxes taken after);
//   hold 0.77 s; hover copy 0.8 s, click (act-copy = act-reply + 3.67 s); hold 4.5 s; release the hold; hover phone 0.8 s, click (act-phone); hold 1.0 s;
//   hover reset 0.8 s, click (act-reset); mark end-up when .epr-tc-end renders; hold 6.0 s, press nothing.
// Marks: kiosk-open, hour-up, scroll_set(+boxes), snap:<moment> (every box of that layout), act-*, scroll_target, scroll_release, end-up, scroll_off (each offending frame),
//   scroll_summary, interval:* (measured gaps between actions), asserts, end.
// Asserts at the end: heading "You had the whole hour in Hana's account." and counters 60, 1, 1, 1, 1, never (the take throws after the hold if they differ).
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, waitVisible, spriteCheck } from './_ca08.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); await page.mouse.move(1700, 1000); }

const SNAP = () => {
  const q = (s) => document.querySelector(s);
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }; };
  const txt = (e) => e ? (e.innerText || '').replace(/\s+/g, ' ').trim() : null;
  const root = q('.epr-tc-root');
  const notes = [...document.querySelectorAll('.epr-tc-note, .epr-tc-log li, .epr-tc-actions *')].filter(e => /Two more things|Replies skip|New bank details|Client records|A way back in/.test(e.innerText || '') && !e.querySelector('.epr-tc-note, li, .epr-tc-action')).map(e => ({ cls: String(e.className), text: txt(e), box: box(e) }));
  const hanaLine = q('.epr-tc-hana-line'); const hanaStatus = q('.epr-tc-hana-status');
  return {
    root: root && { ...box(root), scrollTop: root.scrollTop, scrollHeight: root.scrollHeight, clientHeight: root.clientHeight },
    bezel: box(q('.minigame-game-container')), container: box(q('.minigame-container')),
    hana: box(q('.epr-tc-hana')), hanaName: box(q('.epr-tc-hana-name')), hanaStatus: { text: txt(hanaStatus), box: box(hanaStatus) }, hanaLine: { text: txt(hanaLine), box: box(hanaLine) },
    clock: { text: txt(q('.epr-tc-clock')), box: box(q('.epr-tc-clock')) }, time: { text: txt(q('.epr-tc-time')), box: box(q('.epr-tc-time')) }, left: { text: txt(q('.epr-tc-left')), box: box(q('.epr-tc-left')) },
    log: box(q('.epr-tc-log')), rows: [...document.querySelectorAll('.epr-tc-row')].map(r => ({ text: txt(r), box: box(r), note: box(r.querySelector('.epr-tc-note')) })), notes,
    actionsBox: box(q('.epr-tc-actions')),
    actions: [...document.querySelectorAll('.epr-tc-action')].map(b => ({ id: b.dataset.action, text: txt(b), disabled: b.disabled, box: box(b) })),
    closeX: box(q('.minigame-close-button, #minigame-close, .se-overlay-close')),
    end: q('.epr-tc-end') ? { box: box(q('.epr-tc-end')), heading: { text: txt(q('.epr-tc-end-heading')), box: box(q('.epr-tc-end-heading')) }, count: { box: box(q('.epr-tc-count')), rows: [...document.querySelectorAll('.epr-tc-count-row')].map(r => ({ text: txt(r), box: box(r) })) }, real: { text: txt(q('.epr-tc-real')), box: box(q('.epr-tc-real')) }, buttons: [...document.querySelectorAll('.epr-tc-controls button')].map(b => ({ text: txt(b), box: box(b) })) } : null,
  };
};

export default async (page, bridge, mark) => {
  await spriteCheck(page, mark);
  const T = {};                                        // epoch ms of each action
  const waitUntil = async (t) => { const w = t - Date.now(); if (w > 0) await sleep(w); };
  let mx = 1700, my = 1000;
  const snap = async (name, extra) => { const s = await page.evaluate(SNAP); mark('snap:' + name, { ...s, ...(extra || {}) }); return s; };
  const actionBox = async (re) => page.evaluate((src) => {
    const b = [...document.querySelectorAll('.epr-tc-action')].find(x => new RegExp(src, 'i').test(x.innerText)); if (!b) return null;
    const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, id: b.dataset.action, disabled: b.disabled };
  }, re.source);
  // Travel (eased, about 0.5 s of it) to the centre of the box, rest on it, click at tClick (epoch ms). Pointer by coordinates only.
  const hoverClick = async (name, re, tStart, tClick, { prep } = {}) => {
    await waitUntil(tStart);
    if (prep) await prep();
    const bx = await actionBox(re); if (!bx) throw new Error('no action ' + name + '; buttons ' + JSON.stringify(await buttons(page)));
    if (bx.disabled) throw new Error('action ' + name + ' is disabled');
    const s = await snap(name + '-hover', { actionBox: bx });
    const px = bx.x + bx.w / 2, py = bx.y + bx.h / 2; const x0 = mx, y0 = my; const tt0 = Date.now(); const travel = Math.min(520, tClick - tt0 - 150);
    for (;;) { const f = Math.min(1, (Date.now() - tt0) / travel); const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; await page.mouse.move(x0 + (px - x0) * e, y0 + (py - y0) * e); if (f >= 1) break; await sleep(16); }
    mx = px; my = py; mark('hover-' + name, { x: Math.round(px), y: Math.round(py) });
    await waitUntil(tClick); await page.mouse.down(); await page.mouse.up(); T[name] = Date.now(); mark('act-' + name, { x: Math.round(px), y: Math.round(py), hoverMs: T[name] - tStart });
    return s;
  };

  await openKiosk(page, bridge, mark); mark('kiosk-open');
  if (!(await waitButton(page, /Open the first hour/, 10000))) throw new Error('kiosk is not on "Open the first hour"; buttons: ' + JSON.stringify(await buttons(page)));
  await sleep(400);
  await pressButton(page, /Open the first hour/);
  await waitVisible(page, '.epr-tc-root');
  const tUp = Date.now(); mark('hour-up'); mark('frame:hour-up');

  // Scroll hold: target 0. Capture-phase scroll listener (works if the game rebuilds the root); rAF sampler for painted frames that differ.
  await page.evaluate(() => {
    const H = window.__hold = { on: true, t: 0, jumps: 0, firstJump: null, off: [], frames: 0 };
    document.addEventListener('scroll', (ev) => { const r = document.querySelector('.epr-tc-root'); if (!H.on || !r || ev.target !== r) return; if (r.scrollTop !== H.t) { H.jumps++; if (!H.firstJump) H.firstJump = { was: r.scrollTop, ts: performance.timeOrigin + performance.now() }; r.scrollTop = H.t; } }, true);
    const tick = () => { const r = document.querySelector('.epr-tc-root'); H.frames++; if (H.on && r && Math.abs(r.scrollTop - H.t) > 0.5) H.off.push({ ts: performance.timeOrigin + performance.now(), scrollTop: r.scrollTop, target: H.t }); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    const r0 = document.querySelector('.epr-tc-root'); if (r0) r0.scrollTop = 0;
  });
  const S = Date.now();
  const s0 = await snap('scroll_set'); mark('scroll_set', { target: 0, root: s0.root, bezel: s0.bezel, hana: s0.hana, clock: s0.clock, rows: s0.rows, closeX: s0.closeX, actions: s0.actions });

  // read: hold 7.0 s, hover 0.8 s, click
  await hoverClick('read', /Read her recent mail/, S + 7000, S + 7800);
  await sleep(150); await snap('after-read');
  // rule: hold 3.4 s, hover 0.8 s, click
  await hoverClick('rule', /Add a mailbox rule/, T.read + 3400, T.read + 4200);
  await sleep(150); await snap('after-rule');
  // reply: hold 0.5 s, hover; click is act-rule + 1.31 s
  await hoverClick('reply', /Reply in the settlement thread/, T.rule + 500, T.rule + 1310);
  mark('interval:rule-to-reply', { s: (T.reply - T.rule) / 1000 });
  await sleep(150); await snap('after-reply');
  // hold 2.1 s after act-reply, then set the scroll target to the copy button's value (smallest scrollTop that shows the button whole, 6 px clear)
  await waitUntil(T.reply + 2100);
  const tgt = await page.evaluate(() => {
    const H = window.__hold; const r = document.querySelector('.epr-tc-root'); const b = [...document.querySelectorAll('.epr-tc-action')].find(x => /Copy the claims folder/i.test(x.innerText));
    const rr = r.getBoundingClientRect(); const bb = b.getBoundingClientRect();
    const rootBottom = rr.y + r.clientHeight + (parseFloat(getComputedStyle(r).borderTopWidth) || 0); const need = Math.max(0, Math.ceil(bb.bottom + 6 - rootBottom + r.scrollTop));
    const before = { scrollTop: r.scrollTop, btnTop: bb.top, btnBottom: bb.bottom, rootBottom, scrollHeight: r.scrollHeight, clientHeight: r.clientHeight, max: r.scrollHeight - r.clientHeight };
    const s = Math.min(need, before.max); H.t = s; r.scrollTop = s; return { s, need, before };
  });
  T.target = Date.now(); mark('scroll_target', tgt); await sleep(120); await snap('target', { target: tgt.s });
  // copy: hold 0.77 s after the set, hover 0.8 s, click (= act-reply + 3.67 s)
  await hoverClick('copy', /Copy the claims folder/, T.target + 770, T.reply + 3670);
  mark('interval:reply-to-copy', { s: (T.copy - T.reply) / 1000 });
  await sleep(150); await snap('after-copy');
  // hold 4.5 s, release the hold, bring the phone button into view (the game's own focus scroll does the same on a real click), hover, click
  await hoverClick('phone', /Add your own phone/, T.copy + 4500, T.copy + 5300, { prep: async () => {
    const st = await page.evaluate(() => { const H = window.__hold; H.on = false; const r = document.querySelector('.epr-tc-root'); const b = [...document.querySelectorAll('.epr-tc-action')].find(x => /Add your own phone/i.test(x.innerText)); const before = r.scrollTop; if (b) b.scrollIntoView({ block: 'nearest' }); return { before, after: r.scrollTop }; });
    mark('scroll_release', st); await sleep(60);
  } });
  await sleep(150); await snap('after-phone');
  // hold 1.0 s, hover reset 0.8 s, click
  await hoverClick('reset', /forgot password/, T.phone + 1000, T.phone + 1800, { prep: async () => {
    const st = await page.evaluate(() => { const r = document.querySelector('.epr-tc-root'); const b = [...document.querySelectorAll('.epr-tc-action')].find(x => /forgot password/i.test(x.innerText)); const before = r.scrollTop; if (b) b.scrollIntoView({ block: 'nearest' }); return { before, after: r.scrollTop }; });
    mark('scroll_reset_view', st); await sleep(60);
  } });
  await waitVisible(page, '.epr-tc-end', null, 8000); const tEnd = Date.now(); mark('end-up'); mark('frame:end-up');
  await sleep(300); const se = await snap('end');
  await waitUntil(tEnd + 6000);
  // scroll evidence
  const ev = await page.evaluate(() => { const H = window.__hold; return { jumps: H.jumps, firstJump: H.firstJump, off: H.off.slice(0, 40), offN: H.off.length, frames: H.frames }; });
  for (const o of ev.off) mark('scroll_off', o, o.ts);
  mark('scroll_summary', { jumps: ev.jumps, firstJump: ev.firstJump, paintedFramesOff: ev.offN, rafFrames: ev.frames, target: tgt.s });
  mark('intervals', { read_to_rule: (T.rule - T.read) / 1000, rule_to_reply: (T.reply - T.rule) / 1000, reply_to_copy: (T.copy - T.reply) / 1000, copy_to_phone: (T.phone - T.copy) / 1000, phone_to_reset: (T.reset - T.phone) / 1000, hourUp_to_read: (T.read - tUp) / 1000, scrollSet_to_read: (T.read - S) / 1000 });
  // asserts
  const e = se.end; const rows = e ? e.count.rows.map(r => r.text) : [];
  const want = [/Minutes in the account.*60/i, /Messages sent in her name.*1\b/i, /Systems reached.*1\b/i, /Records copied.*1\b/i, /Ways back in.*1\b/i, /rang the desk.*never/i];
  const ok = !!e && /You had the whole hour in Hana's account\./.test(e.heading.text || '') && want.every((re, i) => re.test(rows[i] || ''));
  mark('asserts', { ok, heading: e && e.heading.text, rows });
  mark('end');
  if (!ok) throw new Error('end panel does not read as expected: ' + JSON.stringify({ heading: e && e.heading.text, rows }));
};
