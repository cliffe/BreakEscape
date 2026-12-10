// Live proof of the ca12 persona fixes (R1209): defend shell ca12_visitor_tailgater_defend, two runs.
//   node ca12-p1209-proof.mjs <A|B|C> <gameId> <port> <outDir>
//   A = hi-vis "inspector" LET IN (Let them in); B = hi-vis REFUSED (Turn away); C = as B, but the debrief is closed with the kiosk X, not Finish. Every other call: tailgater, courier and
//   unlocked desk Report; expected client and forgot-badge Let them in. Game: BE_SPRITE=female_office_worker_v2 new-game.sh ca12_visitor_tailgater_defend (fresh).
// Shows: Thandiwe and Julian lines differ between runs; the m1 gate feedback (tailgater ticked "not on the list" only);
// the "Objective Complete" toast does not cover the result headline; the debrief puts "the tell most often missed" first.
import { launch, sleep } from './_pl.mjs';
const [part, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { part, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 1200)); };
const txt = () => L.page.evaluate(() => (document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 3000));
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 15000 }); await L.page.click(sel); await sleep(600); };
const shot = (n) => L.shot(`${part}_${n}`);
const clickBtn = async (re) => { const ok = await L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.getClientRects().length && new RegExp(r, 'i').test((b.innerText || '').trim())); if (b) { b.click(); return (b.innerText || '').trim(); } return null; }, re); await sleep(900); return ok; };
const btns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => `${b.className.split(' ')[0]}:${(b.innerText || '').trim()}`).filter(Boolean).slice(0, 40));
const G = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables ?? {}; return Object.fromEntries(Object.entries(g).filter(([k]) => /hivis|kit_ca12|_defend_(complete|percent)/i.test(k)).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v).slice(0, 160) : v])); });
const tstate = () => L.page.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).catch(() => null);
const clickText = t => L.page.evaluate(x => window.__test.minigame.clickText(x), t).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
const cWhich = () => L.page.evaluate(() => window.__test.minigame.which?.() ?? null).catch(() => null);
const cClose = async () => { for (let i = 0; i < 6 && (await cWhich()); i++) { await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(900); } };
const tapEntity = async (id) => {
  const pt = await L.page.evaluate((id) => {
    let s = null;
    for (const room of Object.values(window.rooms || {})) for (const o of Object.values(room.objects || {})) if (o && (o.scenarioData?.id === id || o.objectId === id)) s = o;
    if (!s) for (const room of Object.values(window.rooms || {})) for (const n of (room.npcSprites || [])) if (n?.npcId === id && n.active !== false) s = n;
    if (!s) { const m = window.npcManager; s = m?.getNPC?.(id)?.sprite ?? m?.npcs?.get?.(id)?.sprite ?? m?.npcs?.[id]?.sprite ?? null; }
    if (!s) return null;
    const cam = window.player.scene.cameras.main, c = document.querySelector('canvas').getBoundingClientRect();
    const wv = cam.worldView; return { x: c.x + (s.x - wv.x) * (c.width / wv.width), y: c.y + (s.y - wv.y) * (c.height / wv.height) };
  }, id);
  if (!pt) return { ok: false, reason: 'no-sprite' };
  await L.page.mouse.click(pt.x, pt.y); return { ok: true, pt };
};
const cDialogue = () => L.page.evaluate(() => window.__test.getState?.()?.dialogue ?? null).catch(() => null);
// Talk to an NPC until the conversation closes. Exit on Thanks or See you, otherwise take the first non-exit choice.
const cTalk = async npc => {
  await L.page.evaluate(id => window.__test.moveToNear(id), npc).catch(() => {});
  const it = await tapEntity(npc);
  await sleep(2500);
  const lines = []; let picks = 0;
  for (let k = 0; k < 60; k++) {
    const d = await cDialogue();
    if (!d) break;
    if (d.text) lines.push({ speaker: d.speaker ?? null, text: String(d.text).slice(0, 400) });
    if (d.awaitingChoice) {
      const opts = (d.choices || []).map(c => String(c.text ?? c.label ?? c));
      const exit = opts.findIndex(o => /^\d*\.?\s*(Thanks|See you)/i.test(o));
      const other = opts.findIndex((o, idx) => idx !== exit);
      const pick = (picks >= 8 || other < 0) ? exit : other;
      if (pick < 0) break;
      const label = opts[pick].replace(/^\d+\.\s*/, '');
      lines.push({ choice: label.slice(0, 40) });
      await L.page.evaluate(p => window.__test.minigame.choose(p), '^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 30)).catch(() => {});
      picks++; await sleep(700);
    } else {
      await L.page.evaluate(() => window.__test.waitForDialogue?.({ timeoutMs: 4000 })).catch(() => {});
      await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
      await sleep(500);
    }
  }
  await cClose();
  return { interact: it, lines };
};


const PLAN = { e12_call_tailgater: 'report', e12_call_expected_client: 'trust', e12_call_fire_inspector: part === 'A' ? 'trust' : 'delete',
  e12_call_courier_push: 'report', e12_call_forgot_badge: 'trust', e12_call_unlocked_desk: 'report' };
const kiosk = async () => { await L.page.evaluate(() => window.__test.moveToNear('training_kiosk')).catch(() => {}); const r = await tapEntity('training_kiosk'); await sleep(2500); step('kiosk-tap', r); if (!r?.ok || !(await cWhich())) step('kiosk-tap-FAILED-or-cant-reach', { which: await cWhich(), r }); };

// Welcome chat first: the host's line and the two bystanders before the round.
const pre = {};
for (const npc of ['kit_thandiwe_moyo', 'kit_julian_sallow']) { const t = await cTalk(npc); pre[npc] = { tap: t.interact, lines: t.lines.map(l => l.text || l.choice).slice(0, 8) }; }
step('0-bystanders-before-round', pre); await shot('00_before');
await kiosk(); step('1-kiosk', { text: await txt(), btns: await btns() }); await shot('01_kiosk');
await click('.epr-start'); await sleep(1000); step('1b-after-start', { btns: await btns() }); await shot('01b_brief');
await click('.epr-launch'); await sleep(2500);
await L.page.click('.tri-start', { timeout: 15000 }).catch(() => {}); await sleep(1500);
const t0 = await tstate();
const msgs = (t0?.triage?.messages ?? []).map(m => ({ id: m.id, subject: m.subject ?? null }));
step('2-inbox', { ids: msgs.map(m => m.id), btns: await btns() }); await shot('02_inbox');
const plan = [];
let __i = 0;
for (const m of msgs) {
  await L.page.evaluate((i) => { window.__ca12i = i; }, __i++);
  const v = PLAN[m.id] ?? 'report';
  const sub = await L.page.evaluate((id) => { const rows = [...document.querySelectorAll('.mail-row')]; const r = rows[window.__ca12i ?? 0]; r?.click(); return !!r; }, m.id).catch(() => false); await sleep(700);
  const actionBtns = await L.page.evaluate(() => [...document.querySelectorAll('.tri-verdict')].map(b => `${b.dataset.verdict}:${(b.innerText || '').trim().split('\n')[0]}`));
  await L.page.click(`.tri-verdict[data-verdict="${v}"]`, { timeout: 6000 }).catch(() => {}); await sleep(800);
  // tick chips: for the tailgater only "not on today's list" (the m1 gate), otherwise the first chip
  const chips = await L.page.evaluate(() => [...document.querySelectorAll('.tri-chip')].map(c => (c.innerText || '').trim()));
  const ticked = await L.page.evaluate((id) => { const cs = [...document.querySelectorAll('.tri-chip')]; const want = id === 'e12_call_tailgater' ? cs.find(c => /list|expected/i.test(c.innerText)) : cs.find(c => !c.classList.contains('tri-chip-none')); const i = want?.querySelector('input'); if (i) { i.click(); return (want.innerText || '').trim(); } return null; }, m.id).catch(() => null);
  if (m.id === 'e12_call_tailgater') await shot('03_tailgater_chips');
  for (let i = 0; i < 3 && await L.page.$('.tri-confirm'); i++) { await L.page.click('.tri-confirm').catch(() => {}); await sleep(900); }
  const after = ((await tstate())?.triage?.messages ?? []).find(x => x.id === m.id)?.verdict ?? null;
  const fb = await L.page.evaluate(() => (document.querySelector('.tri-read, .tri-reader, .tri-panel')?.innerText || '').replace(/\n+/g, ' | ').slice(0, 700));
  plan.push({ id: m.id, want: v, actionBtns, chips, ticked, answered: after, feedback: fb });
  if (m.id === 'e12_call_tailgater') await shot('04_tailgater_feedback');
  if (await L.page.$('.tri-next')) { await L.page.click('.tri-next').catch(() => {}); await sleep(900); }
}
step('3-answers', { plan });
// The result page (the debrief panel) is up now. Headline (.aw-band) + order of "the tell most often missed" against the cards.
const rect = (sel) => L.page.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), text: (e.innerText || '').slice(0, 120) }; }, sel);
// Toasts the way the game builds them: #notification-container > .notification. Poll every 100 ms, record rect and whether the debrief (.aw-band) was on screen at that moment.
await L.page.evaluate(() => { window.__toasts = []; const seen = new Set(); setInterval(() => { for (const e of document.querySelectorAll('#notification-container .notification')) { if (seen.has(e)) continue; seen.add(e); const b = e.getBoundingClientRect(); window.__toasts.push({ t: Math.round(performance.now()), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), text: (e.innerText || '').replace(/\n+/g, ' | ').slice(0, 120), debriefUp: !!document.querySelector('.aw-band'), endQuestionUp: !!document.querySelector('.ending-check-overlay') }); } }, 100); });
const order = await L.page.evaluate(() => { const w = document.querySelector('.aw-weakest'), c = document.querySelector('.aw-cards'); return { weakest: w?.innerText ?? null, weakestBeforeCards: !!(w && c && (w.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)), bandHeadline: document.querySelector('.aw-band-headline')?.innerText ?? null, bandScore: document.querySelector('.aw-band-score')?.innerText ?? null }; });
const band = await rect('.aw-band');
step('4-result-page', { order, band, toastsNow: await L.page.evaluate(() => window.__toasts), g: await G() }); await shot('05_result_headline');
if (!band) step('FAIL-no-aw-band', {});
// Close the debrief: Finish (A, B) or the kiosk X (C). The completion toast must show after the close, not over the band.
if (part === 'C') { const xb = await L.page.evaluate(() => { const b = [...document.querySelectorAll('.minigame-close-button, #minigame-close')].filter(b => b.getClientRects().length && b.getBoundingClientRect().width > 0).map(b => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: b.id, cls: b.className }; }); return b; }); step('5-X-candidates', { xb }); if (xb.length) await L.page.mouse.click(xb[0].x, xb[0].y); await sleep(900); }
else { const fin = await clickBtn('^finish$'); step('5-finish', { clicked: fin }); }
const frames = [];
for (let i = 0; i < 10; i++) {
  const eq = await L.page.evaluate(() => { const h = document.querySelector('.ending-check-heading'); return h ? { text: h.innerText, upper: getComputedStyle(h).textTransform } : null; });
  frames.push({ i, toasts: (await L.page.evaluate(() => window.__toasts)).length, bandUp: !!(await rect('.aw-band')), endQuestion: eq, minigame: await cWhich() });
  if (i === 1 || i === 4) await shot(`06_after_close_${i}`);
  if (eq && i >= 4) break;
  await sleep(1200);
}
step('5a-frames', { frames });
const toasts = await L.page.evaluate(() => window.__toasts);
const completeToast = toasts.filter(t => /complete/i.test(t.text));
const overBand = toasts.filter(t => t.debriefUp);
step('5b-toast', { toastsSeen: toasts.length, toasts: toasts.slice(0, 5), completeToastCount: completeToast.length, toastsWhileDebriefUp: overBand.length, PASS_notOverDebrief: overBand.length === 0 });
const endQ = await L.page.evaluate(() => { const h = document.querySelector('.ending-check-heading'); return h ? { text: h.innerText, upper: getComputedStyle(h).textTransform, buttons: [...document.querySelectorAll('.ending-check-buttons button')].map(b => b.innerText) } : null; });
step('5c-end-question', { endQ, PASS_episodeComplete: !!endQ && /episode complete/i.test(endQ.text) }); await shot('07_end_question');
await clickBtn('keep looking around'); await sleep(1500); await shot('08_after_keep_looking'); await sleep(2500); step('6b-toasts-after-keep-looking', { toasts: await L.page.evaluate(() => window.__toasts), visible: await L.page.evaluate(() => [...document.querySelectorAll('#notification-container .notification')].map(e => (e.innerText || '').replace(/\n+/g, ' | ').slice(0, 100))) }); await shot('08b_toasts');
step('6-after', { g: await G(), btns: await btns() });
// Bystanders after the round: this is where the hi-vis answer must show in their lines.
const post = {};
for (const npc of ['kit_thandiwe_moyo', 'kit_julian_sallow']) { const t = await cTalk(npc); post[npc] = t.lines.map(l => l.text || l.choice); await shot(`09_${npc}`); }
step('7-bystanders-after-round', post);
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`${part}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
