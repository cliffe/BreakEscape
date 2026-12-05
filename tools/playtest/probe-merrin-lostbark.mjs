// Live probe for the Merrin Sallow lost-bark fix (ca14 Delphine, ca18 Ama): the wrong-answer follow-through bark while a
// minigame is open past `done`. Fresh games only; state is driven through stateSync.writeGlobal, the close is a real X click.
// Usage: BE_SPRITE=... node probe-merrin-lostbark.mjs <gid> <port> <ca14|ca18> <mode normal|late|lateheld|right> <stayMs>
import { start, wg, ev } from './ca-r5-l1c-lib.mjs';
const [gid, port, ep, mode, stayMs = '0'] = process.argv.slice(2);
const stay = Number(stayMs);
const C = { ca14: { choice: 'kit_ca14_photo_choice', wrong: 'post', right: 'crop', speaker: /delphine/ }, ca18: { choice: 'kit_ca18_reset_choice', wrong: 'save', right: 'words', speaker: /ama/ } }[ep];
const h = await start(gid, port);
const log = [];
h.page.on('console', (m) => { const t = m.text(); if (/deferring bark|\[barks\]|Showing bark|Not scheduling|fires in|stale|held bark|Releasing/.test(t)) log.push({ ms: Date.now(), t: t.slice(0, 170) }); });
await ev(h, ([ep]) => {
  window.__probe = { ev: [] }; const P = window.__probe; const now = () => Date.now();
  const names = ['out', 'there', 'asked', ep === 'ca14' ? 'photo_choice' : 'reset_choice', 'moved', 'done'].map((n) => `kit_${ep}_${n}`);
  const gv = () => window.gameState?.globalVariables || window.npcManager?.globalVariables || {};
  let prev = {};
  setInterval(() => { const g = gv(); for (const n of names) if (g[n] !== prev[n]) { P.ev.push({ ms: now(), k: 'global', n, v: g[n] }); prev[n] = g[n]; } }, 40);
  const wb = window.npcWorldBubbles; if (wb && !wb.__w) { const o = wb.say.bind(wb); wb.say = (id, t, opts) => { const r = o(id, t, opts); P.ev.push({ ms: now(), k: 'bubble-say', npc: id, msg: String(t).slice(0, 90) }); return r; }; wb.__w = 1; }
}, [ep]);
const poll = async (name, v, to = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < to) { if (await ev(h, ([n, v]) => (window.gameState?.globalVariables || {})[n] === v, [name, v])) return Date.now() - t0; await h.t(100); } return -1; };
const state = () => ev(h, () => ({ mg: window.__test.minigame.isActive(), id: window.__test.minigame.getState?.()?.id }));
await wg(h, 'kit_quiet', true); await wg(h, 'kit_defend_done', true); await h.t(300);
await wg(h, `kit_${ep}_out`, true); await h.t(300);
// the real ask: asked flag + choice 'asked' (starts t_tail 45 s and the t_done backstop 85 s from here)
await wg(h, `kit_${ep}_asked`, true); await wg(h, C.choice, 'asked');
const base = Date.now();                                   // t=0 is the ask; all printed times are relative to it
const answerAt = mode === 'normal' || mode === 'right' ? 4000 : 78000;   // late answers: bark at +8 s lands after the 85 s backstop
if (mode === 'lateheld') { await h.t(70000 - (Date.now() - base)); await ev(h, () => window.__test.interact('training_kiosk')); await h.t(1500); console.log('opened', JSON.stringify(await state())); }
await h.t(Math.max(0, answerAt - (Date.now() - base)));
await wg(h, C.choice, mode === 'right' ? C.right : C.wrong);
console.log('answered at ms', Date.now() - base);
console.log('done after ms', await poll(`kit_${ep}_done`, true, 60000) + (Date.now() - base) - 0);
let closeAbs = null;
if (mode === 'lateheld') {
  await h.t(Math.max(0, 100000 - (Date.now() - base)));
  closeAbs = Date.now();
  const bb = await h.page.evaluate(() => { const b = [...document.querySelectorAll('.minigame-close-button')].find((e) => e.offsetParent !== null); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  console.log('close button at', JSON.stringify(bb));
  if (bb) await h.page.mouse.click(bb.x, bb.y);
  await h.t(600);
  console.log('after close', JSON.stringify(await state()));
}
await h.t(14000);
await h.page.screenshot({ path: process.env.SHOT || `/tmp/${ep}-${mode}.png` });
const P = await ev(h, () => window.__probe.ev);
for (const e of P) console.log(String(e.ms - base).padStart(7), e.k, e.n || '', e.v ?? '', e.msg || '', e.npc || '');
for (const l of log) console.log(String(l.ms - base).padStart(7), 'console', l.t);
if (closeAbs) console.log(String(closeAbs - base).padStart(7), 'CLOSE issued');
console.log('FOLLOW-THROUGH bark count', P.filter((e) => e.k === 'bubble-say' && C.speaker.test(e.npc || '') && /Odd\.|attackers|Good call/.test(e.msg || '')).length);
console.log('ERRS', JSON.stringify(h.errs.slice(0, 3)));
await h.browser.close();
