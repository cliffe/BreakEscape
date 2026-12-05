// Live probe for the ca10 lost bark: Anjali's follow-through bark after a wrong check_choice while a minigame is open past `done`.
// Usage: BE_SPRITE=... node probe-ca10-lostbark.mjs <gid> <port> <mode kiosk|control> <stayMs>
import { start, wg, ev } from './ca-r5-l1c-lib.mjs';
const [gid, port, mode, stayMs = '0'] = process.argv.slice(2);
const stay = Number(stayMs);
const h = await start(gid, port);
const log = [];
h.page.on('console', (m) => { const t = m.text(); if (/deferring bark|\[barks\]|Showing bark|Not scheduling|fires in|stale|held bark|Releasing/.test(t)) log.push({ ms: Date.now(), t: t.slice(0, 170) }); });
await ev(h, () => {
  window.__probe = { ev: [] }; const P = window.__probe; const now = () => Date.now();
  const names = ['out', 'there', 'asked', 'check_choice', 'moved', 'done'].map((n) => `kit_ca10_${n}`);
  const gv = () => window.gameState?.globalVariables || window.npcManager?.globalVariables || {};
  let prev = {};
  setInterval(() => { const g = gv(); for (const n of names) if (g[n] !== prev[n]) { P.ev.push({ ms: now(), k: 'global', n, v: g[n] }); prev[n] = g[n]; } }, 40);
  const wb = window.npcWorldBubbles; if (wb && !wb.__w) { const o = wb.say.bind(wb); wb.say = (id, t, opts) => { const r = o(id, t, opts); P.ev.push({ ms: now(), k: 'bubble-say', npc: id, msg: String(t).slice(0, 70) }); return r; }; wb.__w = 1; }
});
const poll = async (name, v, to = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < to) { if (await ev(h, ([n, v]) => (window.gameState?.globalVariables || {})[n] === v, [name, v])) return Date.now() - t0; await h.t(100); } return -1; };
const state = () => ev(h, () => ({ mg: window.__test.minigame.isActive(), id: window.__test.minigame.getState?.()?.id }));
await wg(h, 'kit_quiet', true); await wg(h, 'kit_defend_done', true); await h.t(300);
await wg(h, 'kit_ca10_out', true); await h.t(9000);
await wg(h, 'kit_ca10_check_choice', 'asked'); await h.t(1500);
if (mode === 'kiosk' || mode === 'chat') { await ev(h, (w) => window.__test.interact(w), mode === 'chat' ? 'kit_darren_price' : 'training_kiosk'); await h.t(1500); console.log('opened', JSON.stringify(await state())); }
await wg(h, 'kit_ca10_check_choice', 'paste');
const base = Date.now();
console.log('done after ms', await poll('kit_ca10_done', true, mode === 'kiosk' ? Math.max(1, stay) : 45000));
let closeAbs = null;
if (mode !== 'control') {
  await h.t(Math.max(0, stay - (Date.now() - base)));
  closeAbs = Date.now();
  // real X click on the dismissal UI, no scripted close
  const bb = await h.page.evaluate(() => { const b = [...document.querySelectorAll('.minigame-close-button')].find((e) => e.offsetParent !== null); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  console.log('close button at', JSON.stringify(bb));
  if (bb) await h.page.mouse.click(bb.x, bb.y);
  await h.t(600);
  console.log('after close', JSON.stringify(await state()));
}
await h.t(12000);
const P = await ev(h, () => window.__probe.ev);
for (const e of P) console.log(String(e.ms - base).padStart(7), e.k, e.n || '', e.v ?? '', e.msg || '', e.npc || '');
for (const l of log) console.log(String(l.ms - base).padStart(7), 'console', l.t);
if (closeAbs) console.log(String(closeAbs - base).padStart(7), 'CLOSE issued');
console.log('BARK anjali count', P.filter((e) => e.k === 'bubble-say' && /anjali/.test(e.npc || '')).length);
console.log('ERRS', JSON.stringify(h.errs.slice(0, 3)));
await h.browser.close();
