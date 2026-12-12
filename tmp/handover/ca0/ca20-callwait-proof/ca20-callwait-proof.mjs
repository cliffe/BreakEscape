// ca20 call-waiting live proof (burst 2). Keyless server on :3831 from the ca/ca20-call-waiting worktree.
// Game row 22000 (created for this run with BE_SPRITE=female_office_worker_v2).
// Route: ca20_trap_done seeded (attacker placement), kiosk debrief to "Go to the café", Zainab's cafe_day chat,
// enter café, real mouse tap on Kofi (cafe_barista), stay in the chat past ca20_t_call (120 s after cafe_open),
// close the chat with its X, then Answer the banner.
// Usage: node ca20-callwait-proof.mjs [gameId]
import fs from 'node:fs';
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tools/playtest/ca0_proofs/_pl.mjs';

const GID = process.argv[2] || '22000';
const PORT = 3831;
const OUT = '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/ca0/ca20-callwait-proof';
const L = await launch(GID, PORT, OUT, { keepRinger: true });
const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const R = { gid: GID, port: PORT, steps: [], notes: [] };
const log = (n, o = {}) => { R.steps.push({ t: Date.now(), n, ...o }); console.log(n, JSON.stringify(o).slice(0, 300)); fs.writeFileSync(`${OUT}/run.json`, JSON.stringify({ ...R, errs: L.errs.slice(0, 10) }, null, 1)); };
const btns = () => ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 20));
const clickAny = async (re) => { const ok = await ev((s) => { const rx = new RegExp(s, 'i'); const els = [...document.querySelectorAll('button,[role=button],label,li,div')].filter(e => e.offsetParent && rx.test((e.innerText || '').trim()) && (e.innerText || '').trim().length < 160); els.sort((a, b) => a.innerText.length - b.innerText.length); if (!els[0]) return false; els[0].click(); return true; }, re); await sleep(1000); return ok; };
const GV = (keys) => ev((ks) => { const G = window.gameState.globalVariables; const o = {}; for (const k of ks) o[k] = G[k]; return o; }, keys);
const dialogueOpen = () => ev(() => { const s = window.__test.getState(); return { open: !!s.dialogue, awaitingChoice: !!s.dialogue?.awaitingChoice, minigame: s.activeMinigame?.id || null }; });
const sndCounts = () => ev(() => { const a = window.__snd || []; return { vibrate: a.filter(x => x.n === 'phone_vibrate').map(x => x.t), ringtone: a.filter(x => x.n === 'phone_ringtone').map(x => x.t) }; });
const pillState = () => ev(() => { const p = document.querySelector('#phone-ring-layer .incoming-call-waiting'); if (!p) return null; const r = p.getBoundingClientRect(); return { text: (p.innerText || '').replace(/\s+/g, ' ').trim(), hasAnswerButton: !!p.querySelector('.incoming-call-answer'), visible: r.width > 0 && r.height > 0, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; });
const bannerState = () => ev(() => { const b = document.querySelector('#phone-ring-layer .incoming-call-answer'); const box = document.querySelector('#phone-ring-layer .incoming-call'); return { answerVisible: !!(b && b.getClientRects().length), answerText: b ? (b.innerText || '').trim() : null, waiting: !!document.querySelector('#phone-ring-layer .incoming-call-waiting'), boxClass: box ? box.className : null }; });

// Install the sound spy before anything plays. Logs names and times only.
log('spy', await ev(() => { window.__snd = []; const sm = window.soundManager; if (!sm || typeof sm.play !== 'function') return { ok: false }; const orig = sm.play.bind(sm); sm.play = (n, ...a) => { window.__snd.push({ t: Date.now(), n }); return orig(n, ...a); }; return { ok: true }; }));
log('throttle', { thr: L.thr });

// Phase 1: kiosk debrief to the café (same route as the ca20 proofs in tools/playtest/ca0_proofs/ca20-c12-part11.mjs).
await ev(() => window.stateSync.writeGlobal('ca20_trap_done', true)); await sleep(500);
await ev(() => window.__test.minigame.close?.()); await sleep(500);
await ev(() => window.__test.interact('training_kiosk')); await sleep(2500);
for (let i = 0; i < 14; i++) {
  const bs = await btns();
  if (bs.some(b => /^Go to the café$/i.test(b))) break;
  if (bs.includes("Skip the attacker's side")) { await clickAny("^Skip the attacker's side$"); continue; }
  if (bs.includes('Start')) { await clickAny('^Start$'); continue; }
  if (bs.includes('Make the choices')) { await clickAny('^Make the choices$'); continue; }
  if (bs.includes('Next choice')) { await clickAny('Take the seat with its back'); await clickAny('Ring the service desk now'); await clickAny('^Next choice$'); continue; }
  if (bs.includes('See where they led')) { await clickAny('Ring the service desk now'); await clickAny('^See where they led$'); continue; }
  await clickAny('^(Continue|Next|Next choice|See where they led)$');
}
log('go-to-cafe', { clicked: await clickAny('^Go to the café$') });
await sleep(2500);

// Phase 2: Zainab's cafe_day chat sets ca20_cafe_open (starts the ca20_t_call timer).
for (let i = 0; i < 8; i++) {
  const s = await ev(() => window.__test.getState()); const d = s?.dialogue; if (!d) break;
  if (d.awaitingChoice) { await ev(() => window.__test.minigame.choose(/Will do/)); await sleep(1500); continue; }
  await ev(() => window.__test.minigame.continue()); await sleep(1200);
}
const open0 = await GV(['ca20_cafe_open', 'ca20_call_due', 'ca20_cafe_done']);
const tCafeOpen = Date.now();
log('cafe-open', { ...open0 });

// Phase 3: enter the café and walk to Kofi.
const enter = await ev(() => window.__test.enterRoom('cafe', { timeoutMs: 40000 }));
await sleep(2000);
await L.shot('01_in_cafe');
const kofi = await ev(() => { const hits = []; for (const room of Object.values(window.rooms || {})) for (const n of (room.npcSprites || [])) if (n && /barista|kofi/i.test(String(n.npcId))) hits.push(String(n.npcId)); return [...new Set(hits)]; });
log('enter-cafe', { ok: enter?.ok, kofiIds: kofi });
const kofiId = Array.isArray(kofi) && kofi.length ? kofi[0] : 'cafe_barista';
await ev((id) => window.__test.moveToNear(id), kofiId).catch(() => {});
await sleep(3500);
const tapPoint = () => ev((id) => { let s = null; for (const room of Object.values(window.rooms || {})) for (const n of (room.npcSprites || [])) if (n?.npcId === id && n.active !== false) s = n; if (!s) return null; const cam = window.player.scene.cameras.main, c = document.querySelector('canvas').getBoundingClientRect(); const wv = cam.worldView; return { x: c.x + (s.x - wv.x) * (c.width / wv.width), y: c.y + (s.y - wv.y) * (c.height / wv.height), dx: Math.round(window.player.x - s.x), dy: Math.round(window.player.y - s.y) }; }, kofiId);
let tap = null; let dlg = null;
for (let i = 0; i < 3 && !(dlg?.open); i++) {
  tap = await tapPoint();
  if (!tap || tap.err) { log('tap-no-point', { tap }); break; }
  await page.mouse.click(tap.x, tap.y);
  await sleep(2500);
  dlg = await dialogueOpen();
}
log('tap-kofi', { kofiId, tap, dialogue: dlg });
await L.shot('02_chat_with_kofi');

// Phase 4: stay in the chat. Sample every 5 s until the pill shows, then hold well past ca20_t_call (120 s after cafe_open).
let pill = null; let samples = [];
for (let i = 0; i < 60; i++) {
  const G = await GV(['ca20_call_due']); const d = await dialogueOpen(); pill = await pillState(); const c = await sndCounts();
  samples.push({ secs: Math.round((Date.now() - tCafeOpen) / 1000), due: G.ca20_call_due, chatOpen: d.open, pill: !!pill, vib: c.vibrate.length, ring: c.ringtone.length });
  if (pill && pill.visible) break;
  await sleep(5000);
}
log('wait-for-pill', { samples: samples.slice(-4), pill });
const tPill = Date.now();
await L.shot('03_pill_100pct_chat_open');
await page.setViewportSize({ width: 390, height: 844 }); await sleep(1500);
await L.shot('04_pill_phone_size_chat_open');
await page.setViewportSize({ width: 1280, height: 800 }); await sleep(1500);
const pillDuringChat = await pillState(); const dChat = await dialogueOpen(); const cDuring = await sndCounts();
log('pill-during-chat', { pill: pillDuringChat, dialogue: dChat, vib: cDuring.vibrate.length, ring: cDuring.ringtone.length });
// Hold the chat open until 150 s after cafe_open, sampling every 10 s.
while (Date.now() - tCafeOpen < 150000) { await sleep(10000); const c = await sndCounts(); const d = await dialogueOpen(); samples.push({ secs: Math.round((Date.now() - tCafeOpen) / 1000), chatOpen: d.open, vib: c.vibrate.length, ring: c.ringtone.length, pill: !!(await pillState()) }); }
const holdEnd = await sndCounts(); const dHold = await dialogueOpen();
const G150 = await GV(['ca20_call_due', 'ca20_call_ended', 'ca20_laptop_hold']);
log('hold-past-timer', { secsSinceCafeOpen: Math.round((Date.now() - tCafeOpen) / 1000), chatStillOpen: dHold.open, globals: G150, vibrateTimes: holdEnd.vibrate.length, ringtoneTimes: holdEnd.ringtone.length, pillStillUp: !!(await pillState()) });
const tDue = await ev(() => null);

// Phase 5: close the chat with its real X (fallback: minigame.close).
const xb = await ev(() => [...document.querySelectorAll('.minigame-close-button, #minigame-close')].filter(b => b.getClientRects().length && b.getBoundingClientRect().width > 0).map(b => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: b.id, cls: b.className }; }));
const tClose = Date.now();
if (xb.length) await page.mouse.click(xb[0].x, xb[0].y); else await ev(() => window.__test.minigame.close?.());
await sleep(3000);
const dAfterClose = await dialogueOpen();
log('closed-chat', { via: xb.length ? 'real-x' : 'minigame.close', xCandidates: xb.length, dialogue: dAfterClose });
await L.shot('05_after_close_answer_banner');
const banner = await bannerState(); const cAfter = await sndCounts();
const ringtoneAfterClose = cAfter.ringtone.filter(t => t >= tClose - 500);
log('banner-after-close', { banner, ringtoneAfterClose: ringtoneAfterClose.length, vibrateTotal: cAfter.vibrate.length });

// Phase 6: answer.
const ansPt = await ev(() => { const b = document.querySelector('#phone-ring-layer .incoming-call-answer'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
if (ansPt && !ansPt.err) await page.mouse.click(ansPt.x, ansPt.y);
await sleep(3500);
const afterAnswer = await ev(() => { const s = window.__test.getState(); return { dialogue: !!s.dialogue, minigame: s.activeMinigame?.id || null, ringLayerLeft: !!document.querySelector('#phone-ring-layer .incoming-call') }; });
await L.shot('06_after_answer');
log('answered', { ansPt, afterAnswer });

// Summary of buzz and ringtone timing.
const finalSnd = await sndCounts();
R.summary = {
  vibrateCount: finalSnd.vibrate.length,
  vibrateSecsSinceCafeOpen: finalSnd.vibrate.map(t => Math.round((t - tCafeOpen) / 1000)),
  ringtoneCount: finalSnd.ringtone.length,
  ringtoneSecsSinceCafeOpen: finalSnd.ringtone.map(t => Math.round((t - tCafeOpen) / 1000)),
  pillDuringChat: pillDuringChat,
  chatOpenDuringHold: dHold.open,
  secsCafeOpenToClose: Math.round((tClose - tCafeOpen) / 1000),
  errs: L.errs.slice(0, 5),
};
fs.writeFileSync(`${OUT}/run.json`, JSON.stringify({ ...R, errs: L.errs.slice(0, 10) }, null, 1));
console.log('SUMMARY', JSON.stringify(R.summary));
await L.browser.close();
