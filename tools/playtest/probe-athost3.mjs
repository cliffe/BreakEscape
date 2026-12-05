// Read-only live probe: does a bark on kit_caXX_at_host survive when the player is in a minigame/chat at that moment.
// Usage: BE_SPRITE=... node probe-athost.mjs <ep ca09|ca15> <gid> <port> <mode kiosk|chat|control> <stayMs> [flow]
import { start, wg, ev } from './ca-r5-l1c-lib.mjs';
const [ep, gid, port, mode, stayMs = '0', flow = 'main'] = process.argv.slice(2);
const stay = Number(stayMs);
const R = mode === 'real' || mode === 'realkiosk';
const h = await start(gid, port);
const log = [];
h.page.on('console', (m) => {
  const t = m.text();
  if (/deferring bark|\[barks\]|Showing bark|Not scheduling|fires in|stale|held bark|⏳|💬/.test(t)) log.push({ ms: Date.now(), src: 'console', t: t.slice(0, 160) });
});
await ev(h, (ep) => {
  window.__probe = { ev: [], ep };
  const P = window.__probe; const now = () => Date.now();
  const names = ['out','note_up','asked','note_choice','to_host','at_host','done','sent','stick_choice','at_tray','chidi_go','chidi_there','chidi_sent','chidi_at_host'].map((n) => `kit_${ep}_${n}`);
  const gv = () => window.gameState?.globalVariables || window.npcManager?.globalVariables || window.__test.getState().globals || {};
  let prev = {};
  setInterval(() => { const g = gv(); for (const n of names) { if (g[n] !== prev[n]) { P.ev.push({ ms: now(), k: 'global', n, v: g[n] }); prev[n] = g[n]; } } }, 40);
  const bs = window.barkSystem;
  if (bs && !bs.__w) { const o = bs.showBark.bind(bs); bs.showBark = (p) => { P.ev.push({ ms: now(), k: 'showBark', npc: p?.npcId, msg: String(p?.message || p?.text || '').slice(0, 70), stillValid: typeof p?.stillValid === 'function' ? p.stillValid() : null }); return o(p); }; bs.__w = 1; }
  const wb = window.npcWorldBubbles; if (wb && !wb.__w) { const o = wb.say.bind(wb); wb.say = (id, t, opts) => { const r = o(id, t, opts); P.ev.push({ ms: now(), k: 'bubble-say', npc: id, msg: String(t).slice(0, 70), handle: !!r }); return r; }; wb.__w = 1; }
  setInterval(() => { const q = window.barkSystem?.deferredBarkQueue?.length || 0; if (q !== P.q) { P.ev.push({ ms: now(), k: 'deferredQ', v: q }); P.q = q; } }, 40);
  let snapPrev = '';
  setInterval(() => { const b = window.barkSystem; if (!b) return; const w = window; const s = JSON.stringify({ conv: w.currentConversationMinigameType || null, wp: !!(document.getElementById('laptop-popup')?.style.display || '') && document.getElementById('laptop-popup')?.style.display !== 'none', holds: !!w.MinigameFramework?.holdsBarks?.(), call: !!w.phoneRinger?.callActive?.(), drain: !!b.isDrainingDeferred, q: b.deferredBarkQueue.length, sd: b._shouldDefer(), tut: (() => { try { return !!w.getTutorialManager?.()?.isPromptOpen?.(); } catch (e) { return 'err'; } })(), dlg: Array.from(document.querySelectorAll('.tutorial-prompt-overlay, .tutorial-overlay .tutorial-panel, .game-confirm-overlay, #game-menu-overlay.visible, #player-preferences-modal, .ending-check-overlay, .success-screen-overlay')).filter((e) => getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden').map((e) => e.className || e.id).join('|'), cur: w.MinigameFramework?.currentMinigame?._sceneType || null, end: !!w.MinigameFramework?.currentMinigame?._ending }); if (s !== snapPrev) { P.ev.push({ ms: now(), k: 'inputs', msg: s }); snapPrev = s; } }, 40);
  let pm = null; setInterval(() => { const a = !!window.__test.minigame.isActive(); if (a !== pm) { P.ev.push({ ms: now(), k: 'minigame', v: a, msg: window.__test.minigame.getState?.()?.id || '' }); pm = a; } }, 40);
  new MutationObserver((muts) => { for (const m of muts) { for (const n of m.addedNodes) if (n.classList?.contains('npc-bark')) P.ev.push({ ms: now(), k: 'bubble+', msg: n.textContent.slice(0, 70) }); for (const n of m.removedNodes) if (n.classList?.contains('npc-bark')) P.ev.push({ ms: now(), k: 'bubble-', msg: n.textContent.slice(0, 70) }); } }).observe(document.body, { childList: true, subtree: true });
}, ep);
const has = await ev(h, () => !!window.barkSystem);
console.log('barkSystem', has);
const poll = async (name, v, to = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < to) { const ok = await ev(h, ([n, v]) => { const g = window.gameState?.globalVariables || window.npcManager?.globalVariables || {}; return g[n] === v; }, [name, v]); if (ok) return Date.now() - t0; await h.t(100); } return -1; };
const open = async (what) => { await ev(h, (w) => window.__test.interact(w), what); await h.t(1500); };
const state = () => ev(h, () => ({ mg: window.__test.minigame.isActive(), id: window.__test.minigame.getState?.()?.id, room: window.__test.getState().room }));
console.log('start', JSON.stringify(await state()));
const K = (n) => `kit_${ep}_${n}`;
if (ep === 'ca09') {
  await wg(h, 'kit_quiet', true); await wg(h, 'kit_defend_done', true); await h.t(300);
  await wg(h, K('out'), true); await h.t(300);
  if (R) await wg(h, K('note_seen'), true);
  if (R) await wg(h, K('note_up'), true);
  await h.t(9000);
  if (!R) { await wg(h, K('note_choice'), 'asked'); await h.t(1500); }   // answered-ask state, as after the real chat opens: no lingering ask bubble. Let Chidi's own barks finish so they are not queued ahead of the Nilesh bark
}
if (ep === 'ca09' && mode === 'kiosk' && !process.env.OPENAT) await open('training_kiosk');
if (ep === 'ca09' && mode === 'chat') await open('nilesh_solanki');
if (R) {
  console.log('asked after', await poll(K('asked'), true, 15000), JSON.stringify(await state()));
  await open('kit_chidi_okeke');
  console.log('chat', JSON.stringify(await ev(h, () => { const s = window.__test.minigame.getState(); return { id: s?.id, text: (s?.text || '').slice(0, 200), controls: (s?.controls || []).map((c) => c.label || c.text).slice(0, 8) }; })));
  for (let i = 0; i < 6; i++) {
    const cs = await ev(h, () => (window.__test.minigame.getState()?.controls || []).map((c) => c.label || c.text));
    console.log('controls', JSON.stringify(cs));
    if (cs.some((c) => /take that note down/i.test(c))) break;
    await h.page.keyboard.press('Space'); await h.t(900);
  }
  await ev(h, () => window.__probe.ev.push({ ms: Date.now(), k: 'pressed-1' })); await h.page.keyboard.press('1'); const clicked = true;
  if (mode === 'realkiosk') { const t0 = Date.now(); while (Date.now() - t0 < 20000 && (await state()).mg) await h.t(40); await ev(h, () => { window.__probe.ev.push({ ms: Date.now(), k: 'kiosk-interact' }); window.__test.interact('training_kiosk'); }); }
  console.log('clicked', clicked);
}
if (ep === 'ca15') {
  await wg(h, 'kit_quiet', true); await wg(h, 'kit_defend_done', true); await h.t(300);
  await wg(h, K('out'), true); await h.t(9000);
  if (flow === 'main') {
    if (!process.env.OPENAFTER) { if (mode === 'kiosk') await open('training_kiosk'); if (mode === 'chat') await open('nilesh_solanki'); }
    await wg(h, K('stick_choice'), 'handin');
    if (process.env.OPENAFTER) { console.log('sent after', await poll(K('sent'), true, 10000)); if (mode === 'kiosk') await ev(h, (w) => window.__test.interact(w), 'training_kiosk'); await h.t(300); }
  } else {
    await wg(h, K('stick_choice'), 'leave');
    const tS = await poll(K('chidi_sent'), true, 40000); console.log('chidi_sent after', tS);
    if (mode === 'kiosk') await open('training_kiosk');
    if (mode === 'chat') await open('nilesh_solanki');
  }
}
console.log('opened', mode, JSON.stringify(await state()));
if (ep === 'ca09' && !R) {
  await wg(h, K('note_choice'), 'mention');
  if (process.env.OPENAT && mode === 'kiosk') {
    const tt = await poll(K('to_host'), true, 5000); console.log('to_host after', tt);
    await h.t(Number(process.env.OPENAT));
    console.log('at_host already?', await ev(h, (n) => (window.gameState?.globalVariables || {})[n] === true, K('at_host')));
    await ev(h, () => { window.__probe.ev.push({ ms: Date.now(), k: 'kiosk-interact' }); window.__test.interact('training_kiosk'); });
    await h.t(300); console.log('opened2', JSON.stringify(await state()));
  }
}
const tAt = flow === 'chidi' ? await poll(K('chidi_at_host'), true, 45000) : R ? (await poll(K('at_host'), true, 45000)) : await poll(K(flow === 'chidi' ? 'chidi_at_host' : 'at_host'), true, 45000);
console.log('at_host after ms', tAt);
const tAtAbs = Date.now(); var closeAbs = null;
if (mode === 'real') { await h.t(2000); } else if (mode !== 'control') {
  await h.t(stay);
  closeAbs = Date.now();
  console.log('closing', JSON.stringify(await state()));
  await ev(h, () => { try { window.__test.minigame.close(); } catch (e) {} });
  await h.t(400);
  if (!process.env.NOESC) { await h.page.keyboard.press('Escape'); await h.t(300); }
  console.log('after close', JSON.stringify(await state()));
}
await h.t(12000);
const P = await ev(h, () => window.__probe.ev);
const base = (P.find((e) => e.k === 'global' && /at_host$/.test(e.n) && e.v === true) || { ms: tAtAbs }).ms;
for (const e of P) console.log(String((e.ms - base)).padStart(7), e.k, e.n || '', e.v ?? '', e.msg || '', e.npc || '', e.stillValid ?? '');
for (const l of log) console.log(String(l.ms - base).padStart(7), 'console', l.t);
if (closeAbs) console.log(String(closeAbs - base).padStart(7), 'CLOSE issued');
console.log('DIAG', JSON.stringify(await ev(h, () => { const b = window.barkSystem; return { draining: b.isDrainingDeferred, q: b.deferredBarkQueue.length, shouldDefer: b._shouldDefer(), cur: window.MinigameFramework?.currentMinigame?.constructor?.name || null, convType: window.currentConversationMinigameType, holds: window.MinigameFramework?.holdsBarks?.(), phoneCall: window.phoneRinger?.callActive?.() }; })));
console.log('ERRS', JSON.stringify(h.errs.slice(0, 3)));
await h.browser.close();
