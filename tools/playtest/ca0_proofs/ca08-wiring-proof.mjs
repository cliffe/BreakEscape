// Live proof of ca08's wiring (play stage, quiet hour, both globals, reload, Anjali, rehearsal kiosk, debrief sentence).
//   game: tools/playtest/new-game.sh ca08_after_the_click (fresh; no rows added)
//   node ca08-wiring-proof.mjs <part> <gameId> <port> <outDir>   part = play | rest (rest reopens a game that finished play)
import { launch, sleep } from './_pl.mjs';
const [part, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { part, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 600)); };
const G = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables ?? {}; return Object.fromEntries(Object.entries(g).filter(([k]) => /ca08|kit_|first_hour|episode/i.test(k))); });
const btns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim()).filter(Boolean).slice(0, 30));
const txt = () => L.page.evaluate(() => (document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 900));
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(500); };
const shot = (n) => L.shot(`${part}_${n}`);
const openKiosk = async () => { const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); step('reload-' + tag, await G()); };
if (part === 'play') {
  // A fresh game opens on the Mission Brief (Continue button); close it before walking to the kiosk.
  for (let i = 0; i < 4; i++) { const ok = await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && /^(continue|open the first hour)$/i.test((b.innerText || '').trim())); if (!b) return false; b.click(); return true; }); if (!ok) break; await sleep(900); }
  await openKiosk(); step('brief', { btns: await btns() }); await shot('00_brief');
  // The first-hour stage shows an "Open the first hour" button once the kiosk is open; press it before the play panel.
  await L.page.getByRole('button', { name: /^open the first hour$/i }).first().click({ timeout: 8000 }).catch((e) => step('open-first-hour-miss', { e: String(e).slice(0, 120) })); await sleep(1200);
  await sleep(2500); step('pre-start', { cls: await L.page.evaluate(() => [...new Set([...document.querySelectorAll('body *')].filter(e => e.offsetParent && /epr|minigame|kiosk|tri-/.test(e.className?.toString() || '')).map(e => e.className.toString().slice(0, 60)))].slice(0, 30)), text: await txt() }); await shot('00b_pre_start');
  await L.page.locator('.epr-start').first().click({ timeout: 3000 }).catch(() => step('no-epr-start', {})); step('play-panel', { text: await txt() }); await shot('01_play_panel');
  await L.page.locator('.epr-launch').first().click({ timeout: 3000 }).catch(() => step('no-epr-launch', {})); await sleep(600);
  step('scene', { badge: await L.page.evaluate(() => !!document.querySelector('.epr-tc-badge img.epr-tc-avatar')), btns: await btns() }); await shot('02_hour_open');
  // Hana's avatar: the DOM img(s) for her and the network status of their character requests.
  step('hana-avatar', { imgs: await L.page.evaluate(() => [...document.querySelectorAll('img')].filter(i => /hana/i.test(i.src)).map(i => ({ src: i.src.replace(/^https?:\/\/[^/]+/, ''), complete: i.complete, naturalWidth: i.naturalWidth }))), responses: L.imgs.filter(i => /hana/i.test(i.url)) });
  for (const id of ['read', 'rule', 'copy', 'reply', 'reset', 'phone']) { await click(`[data-action="${id}"]`); if (id === 'copy') await shot('03_mid_hour'); }
  await shot('04_count'); step('count', { g: await G(), btns: await btns() });
  await click('.epr-tc-take'); await sleep(800); await shot('05_seat');
  await click('[data-mode="tell"]'); await sleep(1800); await shot('06_replay_tell');
  step('before-continue', await G());
  await click('.epr-tc-continue'); await sleep(1800);
  step('after-continue', { g: await G(), text: await txt() }); await shot('07_after_continue');
  await reload('after-continue');
  await openKiosk(); step('kiosk-after-reload', { text: await txt() }); await shot('08_kiosk_after_reload');
}
if (part === 'clock') {
  // caepfix A: a mailbox rule shows the same time in the hour log and in "What Hana did".
  for (let i = 0; i < 4; i++) { const ok = await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && /^(continue|open the first hour)$/i.test((b.innerText || '').trim())); if (!b) return false; b.click(); return true; }); if (!ok) break; await sleep(900); }
  await openKiosk();
  await L.page.getByRole('button', { name: /^open the first hour$/i }).first().click({ timeout: 8000 }).catch(() => {}); await sleep(3500);
  await L.page.locator('.epr-start').first().click({ timeout: 3000 }).catch(() => {});
  await L.page.locator('.epr-launch').first().click({ timeout: 3000 }).catch(() => {}); await sleep(600);
  const rows = (sel) => L.page.evaluate((q) => [...document.querySelectorAll(q + ' li')].map((li) => li.innerText.replace(/\s+/g, ' ').trim()), sel);
  for (const id of ['read', 'rule']) await click(`[data-action="${id}"]`);
  const hour = await rows('.epr-tc-log'); step('hour-log', { hour }); await shot('10_hour_log');
  for (const id of ['copy', 'reply', 'reset', 'phone']) await click(`[data-action="${id}"]`);
  await click('.epr-tc-take'); await sleep(800);
  for (const mode of ['tell', 'let']) { await click(`[data-mode="${mode}"]`); await sleep(1800); step('replay-' + mode, { rows: await rows('.epr-tc-replay-log') }); await shot('11_replay_' + mode); }
}
if (part === 'rest') {
  const mg = () => L.page.evaluate(() => { const m = window.MinigameFramework?.currentMinigame; return { cls: m?.constructor?.name, active: window.__test.getState?.()?.activeMinigame ?? null }; });
  await openKiosk(); step('kiosk', { text: await txt() }); await shot('00_kiosk');
  const who = process.env.WHO || 'kiosk';
  if (who === 'kiosk') { await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && /^look up/i.test(b.innerText)); b?.click(); }); }
  else { await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose?.()); await sleep(900); const r = await L.page.evaluate(() => window.__test.interact('anjali_rao')); step('interact-anjali', r); }
  await sleep(2500);
  step('after-open', { mg: await mg(), text: await txt() }); await shot('01_after_open');
  const dlg = () => L.page.evaluate(() => { const d = window.__test.getState?.()?.dialogue ?? null; return d ? { speaker: d.speaker ?? null, text: String(d.text ?? d.currentText ?? '').slice(0, 260), choices: (d.choices ?? []).map(c => c.text ?? c.label ?? String(c)) } : null; }).catch(() => null);
  for (let i = 0; i < 24; i++) {
    await L.page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 5000 })).catch(() => {});
    const d = await dlg(); step('line' + i, d); if (i % 5 === 0) await shot('02_chat_' + i);
    if (!d) break;
    if (d.choices?.length) { const r = await L.page.evaluate((t) => window.__test.minigame.clickText(t), d.choices[0]).catch(() => null); step('pick', { t: d.choices[0], r: JSON.stringify(r).slice(0, 80) }); }
    else await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
    await sleep(700);
  }
  // Step 1: poll every 500 ms for up to 10 s after the chat ends for an open minigame (the kiosk episode runner).
  const chatEnd = Date.now(); let openAt = null;
  while (Date.now() - chatEnd < 10000) { const m = await mg(); if (m.active) { openAt = Date.now() - chatEnd; break; } await sleep(500); }
  step('after-chat-wait', { pollMs: Date.now() - chatEnd, openAtMs: openAt, mg: await mg(), text: await txt() }); await shot('03_after_wait');
  step('end', { mg: await mg(), g: await G(), text: await txt() }); await shot('03_end');
}
if (part === 'defend') {
  await openKiosk(); step('kiosk', { text: await txt(), btns: await btns() }); await shot('00_kiosk');
  for (const re of ['^carry on', '^continue', '^start', '^go on|^begin|^open']) { const ok = await L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(r, 'i').test(b.innerText)); if (!b) return false; b.click(); return true; }, re); step('press ' + re, { ok }); await sleep(900); step('now', { text: (await txt()).slice(0, 300), btns: await btns() }); }
  await shot('01_defend_or_flip');
}
// Steps 2 and 3: drive the defend inbox (6 messages). Report the genuine item "Planned maintenance on the claims system" (verdictPoints.report 30),
// reload mid-sort and check nothing repeats, answer the rest (the four takeover signs and the colleague's slip -> Report), finish, read the debrief.
// The defend inbox holds the six items of the main scenario's e8_used_account set (Ayaan's inbox), not Hana's twin.
if (part === 'defendrun') {
  // Defend inbox = main scenario's e8 items (scenarios/ca08_after_the_click/scenario.json.erb). Target: e8_maintenance (genuine, verdictPoints.report 30; the slip now scores full on Report).
  const PLAN = { 'I think I\'ve sent something to the wrong client': 'report', 'Sign-in prompt': 'report', 'Your settlement payment': 'report', 'Your claims system password was reset': 'report', 'Your files are locked': 'report', 'Planned maintenance on the claims system, Saturday 08:00 to 12:00': 'report' };
  const TARGET = 'Planned maintenance on the claims system, Saturday 08:00 to 12:00';
  const SAY = "Reporting when you're unsure is always fine. Here, answering it or checking first scored more.";
  const pressText = (re) => L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(r, 'i').test((b.innerText || '').trim())); if (!b) return false; b.click(); return true; }, re);
  const triText = () => L.page.evaluate(() => (document.querySelector('.tri-sort, .tri-items, .minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 1500));
  // Exact leaf text first; then the smallest visible element containing the subject (rows can wrap it in a kind label such as "Web page").
  const selectSubject = (s) => L.page.evaluate((subj) => { const all = [...document.querySelectorAll('body *')].filter(e => e.offsetParent); let el = all.find(e => e.children.length === 0 && (e.textContent || '').trim() === subj); if (!el) el = all.filter(e => (e.textContent || '').includes(subj) && (e.textContent || '').length < subj.length + 60).sort((a, b) => a.textContent.length - b.textContent.length)[0]; if (!el) return false; (el.closest('button,li,[role=option],[role=listitem],[role=button]') || el).click(); return true; }, s);
  const verdict = (v) => L.page.evaluate((vv) => { const b = document.querySelector(`.tri-verdict.verdict-${vv}`); if (!b || !b.offsetParent) return false; b.click(); return true; }, v);
  const confirmSheets = async () => { for (let i = 0; i < 3; i++) { const open = await L.page.evaluate(() => !!document.querySelector('.tri-sheet')); if (!open) return; await L.page.evaluate(() => document.querySelector('.tri-confirm')?.click()); await sleep(700); } };
  const answer = async (s, v) => { const sel = await selectSubject(s); await sleep(500); const ok = sel && await verdict(v); await sleep(500); await confirmSheets(); await sleep(500); step('answer ' + s, { sel, ok, v }); return ok; };
  await openKiosk(); await sleep(800);
  for (let i = 0; i < 6; i++) { const ok = (await pressText('^continue$')) || (await pressText('^open the inbox$')) || (await pressText('^start$')); if (!ok) break; await sleep(1200); }
  step('inbox-open', { text: (await triText()).slice(0, 400) }); await shot('defendrun_00_inbox');
  // Step 2 part A: report the genuine target first.
  await answer(TARGET, 'report'); await shot('defendrun_01_target_reported');
  step('target-locked', { text: (await triText()).slice(0, 900) });
  // Step 3: reload mid-sort.
  await reload('mid-sort');
  await openKiosk(); await sleep(800);
  for (let i = 0; i < 6; i++) { const ok = (await pressText('^continue$')) || (await pressText('^open the inbox$')) || (await pressText('^start$')); if (!ok) break; await sleep(1200); }
  step('after-reload-inbox', { text: (await triText()).slice(0, 900) }); await shot('defendrun_02_after_reload');
  // Finish the other five.
  for (const s of Object.keys(PLAN)) { if (s === TARGET) continue; await answer(s, PLAN[s]); }
  await shot('defendrun_03_all_answered');
  await L.page.evaluate(() => document.querySelector('.tri-finish')?.click()); await sleep(1500);
  for (let i = 0; i < 6; i++) { const ok = (await pressText('^(see result|next|continue|see the result|finish)')) ; await sleep(1200); if (!ok) break; }
  let found = false; let snippet = null;
  for (let i = 0; i < 40 && !found; i++) { const t = await L.page.evaluate(() => document.body.innerText); if (t.includes(SAY)) { found = true; snippet = t.slice(t.indexOf(SAY) - 200, t.indexOf(SAY) + SAY.length + 80); } else { await pressText('^(see result|next|continue|see the result|finish|debrief)'); await sleep(800); } }
  await shot('defendrun_04_debrief');
  step('debrief', { found, snippet });
}
// Debrief part (added): defendrun stopped at the "Before the debrief" gate, whose buttons are "Look up" and "Carry on".
// Reopens the kiosk on the same game (answers persist), presses the gate, and records the debrief text and whether SAY shows.
if (part === 'debrief') {
  const SAY = "Reporting when you're unsure is always fine. Here, answering it or checking first scored more.";
  const pressExact = (re) => L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(r, 'i').test((b.innerText || '').trim())); if (!b) return false; b.click(); return true; }, re);
  await openKiosk(); await sleep(800);
  step('kiosk-debrief', { text: (await txt()).slice(0, 600) }); await shot('debrief_00_kiosk');
  let found = false; let snippet = null;
  // Each pass: answer an open dialogue (Anjali's Look-up chat), press a gate button, or reopen the kiosk if nothing is open.
  for (let i = 0; i < 60 && !found; i++) {
    const t = await L.page.evaluate(() => document.body.innerText);
    if (t.includes(SAY)) { found = true; snippet = t.slice(Math.max(0, t.indexOf(SAY) - 300), t.indexOf(SAY) + SAY.length + 120); break; }
    const st = await L.page.evaluate(() => { const s = window.__test.getState?.() ?? {}; return { mg: window.MinigameFramework?.currentMinigame?.constructor?.name ?? null, dlg: s.dialogue ? { choices: (s.dialogue.choices ?? []).map(c => c.text ?? c.label ?? String(c)) } : null }; }).catch(() => ({}));
    if (st.dlg?.choices?.length) { await L.page.evaluate((c) => window.__test.minigame.clickText(c), st.dlg.choices[0]).catch(() => null); }
    else if (st.dlg) { await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); }
    else if (!(await pressExact('^(look up|see result|see the result|next|continue|finish|debrief)$')) && !st.mg) { await openKiosk(); }
    if (i % 5 === 0) step('pass' + i, { mg: st.mg, dlg: !!st.dlg, text: (await txt()).slice(0, 200) });
    await sleep(1500);
  }
  await shot('debrief_01_result');
  step('debrief-text', { text: (await L.page.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 2000) });
  step('debrief', { found, snippet });
}
// Slice B proof: the debrief cost line follows the marked-down report. One fresh ca08_after_the_click game per variant.
//   slipdebrief:  slip Report (full marks), maintenance Trust   -> expect no .aw-genuine-cost
//   maintdebrief: slip Trust, maintenance Report (30)           -> expect the costReport text
//   bothdebrief:  slip Report, maintenance Report               -> expect the costReport text
const SLICE_B = { slipdebrief: { slip: 'report', maint: 'trust' }, maintdebrief: { slip: 'trust', maint: 'report' }, bothdebrief: { slip: 'report', maint: 'report' } };
if (SLICE_B[part]) {
  const V = SLICE_B[part];
  const SLIP = 'I think I\'ve sent something to the wrong client', MAINT = 'Planned maintenance on the claims system, Saturday 08:00 to 12:00';
  const PLAN = { [SLIP]: V.slip, 'Sign-in prompt': 'report', 'Your settlement payment': 'report', 'Your claims system password was reset': 'report', 'Your files are locked': 'report', [MAINT]: V.maint };
  const pressText = (re) => L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(r, 'i').test((b.innerText || '').trim())); if (!b) return false; b.click(); return true; }, re);
  const selectSubject = (s) => L.page.evaluate((subj) => { const all = [...document.querySelectorAll('body *')].filter(e => e.offsetParent); let el = all.find(e => e.children.length === 0 && (e.textContent || '').trim() === subj); if (!el) el = all.filter(e => (e.textContent || '').includes(subj) && (e.textContent || '').length < subj.length + 60).sort((a, b) => a.textContent.length - b.textContent.length)[0]; if (!el) return false; (el.closest('button,li,[role=option],[role=listitem],[role=button]') || el).click(); return true; }, s);
  const verdict = (v) => L.page.evaluate((vv) => { const b = document.querySelector(`.tri-verdict.verdict-${vv}`); if (!b || !b.offsetParent) return false; b.click(); return true; }, v);
  const confirmSheets = async () => { for (let i = 0; i < 3; i++) { const open = await L.page.evaluate(() => !!document.querySelector('.tri-sheet')); if (!open) return; await L.page.evaluate(() => document.querySelector('.tri-confirm')?.click()); await sleep(700); } };
  const answer = async (s, v) => { const sel = await selectSubject(s); await sleep(500); const ok = sel && await verdict(v); await sleep(500); await confirmSheets(); await sleep(500); step('answer ' + s, { sel, ok, v }); return ok; };
  await openKiosk(); await sleep(800);
  for (let i = 0; i < 6; i++) { const ok = (await pressText('^continue$')) || (await pressText('^open the inbox$')) || (await pressText('^start$')); if (!ok) break; await sleep(1200); }
  for (const [s, v] of Object.entries(PLAN)) await answer(s, v);
  // Tone and points of each real item before finishing.
  step('triage-state', await L.page.evaluate(() => {
    const mg = window.MinigameFramework?.currentMinigame;
    const tri = mg?.getTestState?.()?.triage ?? null;
    if (!tri) return null;
    // Per card: the verdict, its tone as the game judges it, and the points the scorer gives it (the minigame's _scoreOne).
    const cards = (mg.messages ?? []).map((m) => {
      const a = mg.answers?.get?.(m.id) ?? null;
      let tone = null; try { tone = a ? mg._verdictTone?.(m, a.verdict) ?? null : null; } catch { tone = null; }
      // The comparison panel only holds percentages, so ask the minigame's own per-item scorer (the one the review cards use).
      let per = null; try { per = mg._scoreOne?.(m) ?? null; } catch { per = null; }
      return { id: m.id, verdict: a?.verdict ?? null, tone, points: per?.verdictPoints ?? null, score: per?.score ?? null };
    });
    return { ...JSON.parse(JSON.stringify(tri)), cards };
  }).catch(() => null));
  await L.page.evaluate(() => document.querySelector('.tri-finish')?.click()); await sleep(1500);
  step('result-genuine-flagged', { text: await L.page.evaluate(() => document.querySelector('.tri-genuine-flagged')?.innerText ?? null) });
  // Pass the "Before the debrief" gate; stop as soon as the debrief has built .aw-genuine.
  let found = false;
  for (let i = 0; i < 60 && !found; i++) {
    if (await L.page.evaluate(() => !!document.querySelector('.aw-genuine'))) { found = true; break; }
    const st = await L.page.evaluate(() => { const s = window.__test.getState?.() ?? {}; return { mg: window.MinigameFramework?.currentMinigame?.constructor?.name ?? null, dlg: s.dialogue ? { choices: (s.dialogue.choices ?? []).map(c => c.text ?? c.label ?? String(c)) } : null }; }).catch(() => ({}));
    if (st.dlg?.choices?.length) { await L.page.evaluate((c) => window.__test.minigame.clickText(c), st.dlg.choices[0]).catch(() => null); }
    else if (st.dlg) { await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); }
    else if (!(await pressText('^(look up|see result|see the result|next|continue|finish|debrief)$')) && !st.mg) { await openKiosk(); }
    await sleep(1500);
  }
  const rec = await L.page.evaluate(() => { const g = document.querySelector('.aw-genuine'); if (!g) return null; return { text: g.innerText, items: [...g.querySelectorAll('li.aw-genuine-item')].map(li => ({ id: li.dataset.genuineId, text: li.innerText })), flagged: g.querySelector('.aw-genuine-flagged')?.innerText ?? null, cost: g.querySelector('.aw-genuine-cost')?.innerText ?? null, why: g.querySelector('.aw-genuine-why')?.innerText ?? null, page: document.body.innerText.slice(0, 3000) }; });
  step('aw-genuine', { found, variant: part, ...rec });
  await shot('slicebdebrief_1280x800');
  await L.page.setViewportSize({ width: 390, height: 844 }); await sleep(600); await L.page.evaluate(() => document.querySelector('.aw-genuine')?.scrollIntoView()); await shot('slicebdebrief_390x844');
  res.sliceB = rec;
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`${part}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
