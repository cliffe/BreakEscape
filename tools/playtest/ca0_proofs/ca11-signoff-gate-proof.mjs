// Live proof (CA0 ca11 round 4): Tomasz's sign-off waits for the debrief. Full episode: play, practise, sort the inbox, then
// Look up at the gate; Tomasz says only the waiting line (no outcome); the printout beat runs; after the debrief he signs off once;
// page.reload() and a re-talk give no repeat. Twin (T): finish defend, close the kiosk before the debrief, waiting line; finish the debrief, sign-off.
//   game: tools/playtest/new-game.sh ca11_misdirected_data   (or ca11_misdirected_data_defend with part T)
//   node ca11-signoff-gate-proof.mjs <F|T> <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [part, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { part, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 900)); };
const G = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables ?? {}; const o = Object.fromEntries(Object.entries(g).filter(([k]) => /ca11|kit_|episode_e11/i.test(k)).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v).slice(0, 160) : v])); const st = g.episode_e11_misdirected_data_state ?? g.episode_e11_misdirected_data_defend_state ?? {}; o.__stage = st.stage ?? null; o.__done = st.done ?? null; o.__debriefSeen = st.debriefSeen === true; o.__stepAwayPicked = Object.keys(st).filter(k => /picked/i.test(k)); return o; }).catch(() => ({}));
const btns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => `${b.className.split(' ')[0]}:${(b.innerText || '').trim()}`).filter(Boolean).slice(0, 30));
const txt = () => L.page.evaluate(() => (document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 1200));
const click = async (sel) => { try { await L.page.waitForSelector(sel, { timeout: 8000 }); } catch (e) { step('click-timeout ' + sel, { text: await txt(), btns: await btns(), g: await G() }); await shot('click_timeout'); L.save(`${part}_result.json`, res); throw e; } await L.page.click(sel); await sleep(500); };
const shot = (n) => L.shot(`${part}_${n}`);
const openKiosk = async () => { for (let i = 0; i < 3; i++) { const st = await L.page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null); if (st?.blockingUi) { await L.page.evaluate(() => window.__test.dismissBlockingUi(null)).catch(() => {}); await sleep(800); } else break; } const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const hook = () => L.page.evaluate(() => { if (window.__barks) return; window.__barks = []; const bs = window.barkSystem, orig = bs.showBark.bind(bs); bs.showBark = (p) => { window.__barks.push({ t: Math.round(performance.now()), npc: p?.npcId, text: (p?.message || p?.text || '').slice(0, 90), cont: !!p?.continuation }); return orig(p); }; });
const barks = () => L.page.evaluate(() => (window.__barks || []).filter(b => !b.cont));
const clickBtn = async (re) => { const ok = await L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.getClientRects().length && new RegExp(r, 'i').test((b.innerText || '').trim())); if (b) { b.click(); return (b.innerText || '').trim(); } return null; }, re); await sleep(900); return ok; };
// Parts C and D helpers (inbox-triage and dialogue test bridge, same calls ca16 uses).
const tstate = () => L.page.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).catch(() => null);
const clickText = t => L.page.evaluate(x => window.__test.minigame.clickText(x), t).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
const cWhich = () => L.page.evaluate(() => window.__test.minigame.which?.() ?? null).catch(() => null);
const cClose = async () => { for (let i = 0; i < 6 && (await cWhich()); i++) { await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(900); } };
const cDialogue = () => L.page.evaluate(() => window.__test.getState?.()?.dialogue ?? null).catch(() => null);
// Sort the inbox: Trust the two routine items, Report the rest, except the forward (Report or Delete by mode).
// Press Start on the brief tab first (messages exist only after it, as ca16's triStart does). The engine keeps the
// messages at triage.messages in test state. Verdict buttons are .tri-verdict[data-verdict]; a sheet with
// "What made you say that?" chips opens for some verdicts, so tick one chip if present, then Confirm.
const cInbox = async mode => {
  await L.page.click('.tri-start', { timeout: 8000 }).catch(() => {}); await sleep(1200);
  const t0 = await tstate();
  const msgs = (t0?.triage?.messages ?? []).map(m => ({ id: m.id, subject: m.subject ?? null }));
  const plan = [];
  for (const m of msgs) {
    const v = /cardigan|rota/.test(m.id) ? 'Trust' : (m.id === 'e11_wrong_sam_breach' && (mode === 'delete' || mode === 'e' || mode === 'v')) ? 'Delete' : (m.id === 'e11_payroll_notice' && mode === 'delete') ? 'Delete' : (m.id === 'e11_payroll_notice' && mode === 'v') ? 'Verify' : 'Report';
    const sub = await clickText(m.subject ?? m.id); await sleep(600);
    let how = 'verdict';
    if (await L.page.$('.tri-choice-option')) { await L.page.click('.tri-choice-option').catch(() => {}); how = 'choice'; }
    else { await L.page.click(`.tri-verdict[data-verdict="${v.toLowerCase()}"]`, { timeout: 4000 }).catch(() => {}); }
    await sleep(700);
    const ticked = await L.page.evaluate(() => { const c = document.querySelector('.tri-chips input[type=checkbox]'); if (c) { c.click(); return true; } return false; }).catch(() => false);
    for (let i = 0; i < 3 && await L.page.$('.tri-confirm'); i++) { await L.page.click('.tri-confirm').catch(() => {}); await sleep(800); }
    const after = ((await tstate())?.triage?.messages ?? []).find(x => x.id === m.id)?.verdict ?? null;
    plan.push({ id: m.id, verdict: v, how, subjectOk: sub?.ok ?? sub, ticked, answered: after });
    if (await L.page.$('.tri-next')) { await L.page.click('.tri-next').catch(() => {}); await sleep(600); }
  }
  return { msgs, plan };
};
// Talk to an NPC until the conversation closes. Exit on Thanks or See you, otherwise take the first non-exit choice.
const cTalk = async npc => {
  await L.page.evaluate(id => window.__test.moveToNear(id), npc).catch(() => {});
  const it = await L.page.evaluate(id => window.__test.interact(id), npc).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
  await sleep(1200);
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
  return { interact: it?.ok ?? null, lines };
};


// page.reload(): the same game, no relaunch. Space for the title card, then close the Mission Brief that reappears (intended).
const reload = async (tag) => {
  await sleep(2500);
  await L.page.reload({ waitUntil: 'domcontentloaded' });
  for (let t = 0; t < 400; t++) {
    const ready = await L.page.evaluate(() => !!(window.gameScenario && window.rooms && window.__test && window.player?.body)).catch(() => false);
    if (ready) break;
    const shown = await L.page.evaluate(() => { const p = document.querySelector('.title-screen-prompt'); return !!p && getComputedStyle(p).visibility !== 'hidden'; }).catch(() => false);
    if (shown) await L.page.keyboard.press('Space').catch(() => {});
    await sleep(750);
  }
  await sleep(2500);
  await L.page.evaluate(f => window.__test.throttleFps(f), 20).catch(() => {});
  for (let i = 0; i < 6; i++) {
    const st = await L.page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null);
    if (st?.blockingUi) { await L.page.evaluate(b => window.__test.dismissBlockingUi(null)).catch(() => {}); await sleep(700); continue; }
    if (st?.activeMinigame) { await clickBtn('^continue$'); await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(700); continue; }
    break;
  }
  step('reload-' + tag, await G());
};
const dismissUi = async () => { /* the success screen waits for holds and idle (success-screen.js) and opens once per load: wait up to 8 s for it, close it as a player would */ for (let t = 0; t < 16; t++) { const up = await L.page.evaluate(() => { const el = document.getElementById('scenario-success-screen'); if (el) { (document.getElementById('success-screen-close') || {}).click?.(); window.closeSuccessScreen?.(); return true; } return false; }).catch(() => false); if (up) { await sleep(800); break; } await sleep(500); } for (let i = 0; i < 4; i++) { const st = await L.page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null); if (!st?.blockingUi) break; const hit = await L.page.evaluate(() => { const b = document.querySelector('#success-screen-close, #session-resume-btn'); if (b) { b.click(); return b.id; } return null; }).catch(() => null); if (!hit) await L.page.evaluate(() => window.__test.dismissBlockingUi(null)).catch(() => {}); await sleep(800); } };
const WAIT = { F: "Your place at the kiosk is saved. Go back when you're ready, and we'll talk after.", T: "There's a little left at the kiosk. Finish that first, then come and find me." }[part];
const OUTCOME = /brought me that misdirected file|Yusuf asked whether|Yusuf's message asking|Nobody did, so a bank change|You flagged Payroll|isn't the end of it|never closes a case|doesn't close it/;
const LESSON = /bring it to me the same day/;
const heard = (t) => t.lines.map(l => l.text || '').join(' | ');
const tomasz = async (tag) => { await dismissUi(); const t = await cTalk('tomasz_wisniewski'); await shot(`tomasz_${tag}`); const h = heard(t); const st = await L.page.evaluate(() => { const s = window.__test.getState?.() ?? {}; return { blockingUi: s.blockingUi ?? null, mg: s.activeMinigame ?? null, dlg: !!s.dialogue }; }).catch(() => null); return { interact: t.interact, st, h, waits: h.includes(WAIT), outcome: OUTCOME.test(h), lesson: LESSON.test(h), lines: t.lines.slice(0, 8) }; };
const debrief = async () => {
  await dismissUi();
  // The debrief view has a Finish button (debrief-view.js); Finish completes the stage and shows the "Episode finished" panel, then the bar's Close.
  for (let i = 0; i < 40; i++) {
    const g = await G();
    if (g.__debriefSeen || (g.__done || []).includes?.('debrief')) break;
    await L.page.evaluate(() => { const sc = document.querySelector('.epr-body, .episode-runner, .minigame-container'); (sc || document.body).querySelectorAll('*').forEach(e => { if (e.scrollHeight > e.clientHeight + 4) e.scrollTop = e.scrollHeight; }); }).catch(() => {});
    const hit = await clickBtn('^(finish|continue|next)$');
    if (!hit) await sleep(900);
  }
  await sleep(1200);
  await shot('debrief_finished');
  for (let k = 0; k < 3; k++) { const c = await clickBtn('^close$'); if (!c) break; await sleep(900); }
  await cClose(); await sleep(1500);
};
await hook();
if (part === 'F') {
  await openKiosk();
  await click('.epr-start'); await click('.epr-launch');
  await click('[data-key="row-0"]');
  for (const k of ['payrollNumber', 'dob', 'postcode']) await click(`[data-key="cell-${k}"]`);
  await click('.smk-ring'); await click('.smk-finish'); await sleep(1500);
  await clickBtn('^continue'); await sleep(1200);
  await click('.epr-launch');
  for (const k of ['dob', 'postcode', 'mobile', 'startDate', 'nokPhone']) await click(`[data-key="col-${k}"]`);
  await click('[data-key="rcpt-whitaker"]'); await click('[data-key="send"]'); await sleep(800);
  await clickBtn('^(done|carry on|continue|finish)'); await sleep(2500);
  await click('.epr-launch'); await sleep(1500);
  const ib = await cInbox('report');
  step('F1-inbox', { plan: ib.plan.map(p => `${p.id}:${p.answered}`) });
  for (let k = 0; k < 6; k++) { const b = await clickBtn('^(see result|finish|see the debrief|next)'); if (!b) break; await sleep(900); }
  let b0 = []; for (let i = 0; i < 40; i++) { b0 = await btns(); if (b0.some(b => /look up/i.test(b))) break; await sleep(700); }
  await shot('F_00_gate');
  step('F2-gate', { btns: b0, g: await G() });
  const lu = await clickBtn('^look up'); step('F3-look-up', { lu, g: await G() });
  await cClose(); await sleep(1500);
  const g1 = await G();
  step('F3b-globals', { defend_done: g1.kit_defend_done, quiet: g1.kit_quiet, out: g1.kit_ca11_out, done: g1.kit_ca11_done });
  const w1 = await tomasz('1_after_look_up');
  step('F4-tomasz-after-look-up-waits', { pass: w1.waits && !w1.outcome && !w1.lesson, ...w1 });
  // let the printout beat run to its end
  let beatDone = false; for (let i = 0; i < 60; i++) { if ((await G()).kit_ca11_done === true) { beatDone = true; break; } await sleep(2000); }
  step('F5-beat-done', { beatDone, g: await G() });
  await cClose(); await sleep(800);
  const w2 = await tomasz('2_after_beat_before_debrief');
  step('F6-tomasz-after-beat-still-waits', { pass: w2.waits && !w2.outcome && !w2.lesson, ...w2 });
  await dismissUi(); await openKiosk(); await sleep(1200); step('F7-kiosk-reopen', { text: (await txt()).slice(0, 300), btns: await btns() });
  await debrief();
  const g2 = await G(); step('F8-after-debrief', { quiet: g2.kit_quiet, host_said: g2.kit_ca11_host_said, st: String(g2.episode_e11_misdirected_data_state).slice(0, 200) });
  const s1 = await tomasz('3_signoff');
  step('F9-tomasz-signoff-after-debrief', { pass: !s1.waits && /brought me that misdirected file/.test(s1.h), ...s1 });
  const s2 = await tomasz('4_retalk');
  step('F10-retalk-lesson-no-repeat', { pass: !s2.waits && !OUTCOME.test(s2.h) && s2.lesson, ...s2 });
  await reload('final');
  for (let k = 0; k < 6; k++) { if (await clickBtn('^close$')) break; await sleep(600); }
  await dismissUi(); await sleep(1500);
  const s3 = await tomasz('5_after_reload');
  step('F11-after-reload-no-repeat', { pass: !s3.waits && !OUTCOME.test(s3.h), ...s3 });
}
if (part === 'T') {
  await openKiosk();
  await click('.epr-start'); await click('.epr-launch');
  for (const k of ['dob', 'postcode', 'mobile', 'startDate', 'nokPhone']) await click(`[data-key="col-${k}"]`);
  await click('[data-key="rcpt-whitaker"]'); await click('[data-key="send"]'); await sleep(800);
  await clickBtn('^(done|carry on|continue|finish)'); await sleep(2500);
  await click('.epr-launch'); await sleep(1500);
  const ib = await cInbox('report');
  step('T1-inbox', { plan: ib.plan.map(p => `${p.id}:${p.answered}`) });
  for (let k = 0; k < 6; k++) { const b = await clickBtn('^(see result|see the debrief|next)'); if (!b) break; await sleep(900); }
  await sleep(1500);
  step('T2-after-inbox', { text: (await txt()).slice(0, 300), btns: await btns(), g: await G() });
  await shot('T_01_pre_debrief'); await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(1200); await cClose(); await sleep(800);
  const g1 = await G(); step('T2b-globals', { defend_done: g1.kit_defend_done, quiet: g1.kit_quiet });
  const w1 = await tomasz('1_kiosk_closed_before_debrief');
  step('T3-tomasz-waits', { pass: w1.waits && !w1.outcome && !w1.lesson, ...w1 });
  await dismissUi(); await openKiosk(); await sleep(1200); step('T4-kiosk-reopen', { text: (await txt()).slice(0, 300), btns: await btns() });
  await debrief();
  const g2 = await G(); step('T5-after-debrief', { quiet: g2.kit_quiet });
  const s1 = await tomasz('2_signoff');
  step('T6-tomasz-signoff', { pass: !s1.waits && /brought me that misdirected file/.test(s1.h) && /"He's deleted it" doesn't close it/.test(s1.h), ...s1 });
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`${part}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
