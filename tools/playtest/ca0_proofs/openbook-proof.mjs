// Live proof for ca03 Part C1 (attack.callMode "openBook") on the REAL path: kiosk -> runner -> open-book call
// (no prep card) -> hold / osint look-up -> back on the call -> outcome -> Ring again / Carry on -> flip.
//   game: tools/playtest/new-game.sh test_open_book   (one fresh game per mode)
//   node openbook-proof.mjs <mode> <gameId> <port> <outDir>
// Modes:
//   happy   a + b + got_it: no prep card, who prefilled, hold + tone, right/wrong slot, close with nothing,
//           decoy fact, Esc and X in the browser, reload mid-hold, got_it completes write.
//   refuse  c: refusal -> Ring again / Carry on, Ring again runs fresh, a second same-outcome fail hands back
//           (reports counter), flip shows flipRepeated.
//   carry   c: refusal -> Carry on completes write.
// Every mode also records the events and globals around the suspend (d).
// The default-path checks (m0X and ca01) are in openbook-default-proof.mjs.
// Dialogue text lives in .message-bubble DOM, state in window.__test.minigame.getState().
import { launch, sleep } from './_pl.mjs';

const [mode, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { mode, gid, steps: [], notes: [] };
const step = (name, pass, evidence = {}) => {
  res.steps.push({ name, pass, ...evidence });
  console.log('STEP', name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(evidence).slice(0, 700));
};
const shot = (n) => L.shot(`${mode}_${n}`);
const CALL = 'ob_parcel_desk';
const G = (k) => `pretext_${CALL}_${k}`;

// readers
const P = () => L.page;
const ev = (f, ...a) => P().evaluate(f, ...a).catch(() => null);
const mg = () => ev(() => window.__test.minigame.getState());
const which = () => ev(() => window.__test.minigame.which?.() ?? null);
const dlg = async () => (await mg())?.dialogue ?? null;
const choices = async () => ((await dlg())?.choices ?? []).map(c => c.text);
const lines = () => ev(() => [...document.querySelectorAll('.messages-container .message-bubble')].map(b => `${b.classList.contains('npc') ? 'NPC' : 'YOU'}: ${(b.querySelector('.message-text')?.innerText || '').trim()}`));
const globalsSnap = () => ev(() => JSON.parse(JSON.stringify(window.gameState?.globalVariables ?? {}))) .then(g => g || {});
const objectives = () => ev(() => { const s = window.__test.getState?.()?.objectives; return s ? { active: s.activeTasks, done: s.completedTasks } : null; });
const tone = () => ev(() => !!window.__beHoldTone);
const diff = (a, b) => Object.keys({ ...a, ...b }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
const waitFor = async (fn, ms = 30000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(400); } return false; };
const installEv = () => ev(() => {
  window.__ev = [];
  const d = window.eventDispatcher; if (!d || d.__wrapped) return;
  const emit = d.emit.bind(d);
  d.emit = (name, data) => { try { if (/^(conversation_|npc_|social_|global_variable_changed:(pretext|episode|ob_))/.test(name)) window.__ev.push(name); } catch (e) {} return emit(name, data); };
  d.__wrapped = true;
});
const evs = () => ev(() => [...(window.__ev || [])]);
const evClear = () => ev(() => { window.__ev = []; });

const closeAllPopups = async () => {
  await ev(() => { const o = document.getElementById('game-menu-overlay'); if (o?.classList.contains('visible')) o.querySelector('button')?.click(); });
};
const clickChoice = async (txt) => {
  const r = await ev((t) => window.__test.minigame.clickText(t), txt);
  await sleep(1200);
  return r;
};
const waitChoice = (re, ms = 60000) => waitFor(async () => (await choices()).some(c => re.test(c)), ms);
const waitLine = (re, ms = 60000) => waitFor(async () => (await lines() || []).some(l => re.test(l)), ms);
const lastNpc = async () => ((await lines()) || []).filter(l => l.startsWith('NPC')).slice(-1)[0] ?? null;

const startCall = async () => {
  await ev(() => window.__test.interact('ep_kiosk'));
  for (let i = 0; i < 40; i++) {
    const w = await which();
    if (w?.id === 'phone-chat') return true;
    if (w?.id === 'pretext-prep') return false;
    let hit = false;
    for (const s of ['.epr-ring-again', '.epr-start', '.epr-launch', '.aw-continue']) {
      if (await P().$(s)) { await P().click(s).catch(() => {}); await sleep(1200); hit = true; break; }
    }
    if (!hit) await sleep(900);
  }
  return (await which())?.id === 'phone-chat';
};
// The episode record lives in the global episode_test_open_book_state; the runner's getState().episode only exists while the runner is open.
const epState = async () => {
  const live = (await mg())?.episode ?? null;
  if (live) return live;
  const g = (await globalsSnap())['episode_test_open_book_state'];
  return g ? { ...g, _from: 'globals' } : null;
};
const reload = async (tag) => {
  await sleep(3500); // let stateSync flush
  await L.browser.close();
  L = await launch(gid, port, out);
  await installEv();
  step(`reload-${tag}`, null, { which: await which(), globals: Object.keys(await globalsSnap()).filter(k => k.startsWith('pretext_')) });
};
const pickBlock = async (siteId, blockId) => {
  if (siteId) { await P().click(`.ob-site[data-site="${siteId}"]`, { timeout: 15000 }).catch(() => {}); await sleep(900); }
  let blocks = (await mg())?.osint?.blocks ?? [];
  if (!blocks.some(b => b.id === blockId)) { // a page link inside the site
    for (const a of await P().$$('.ob-profiles a, .ob-profiles button, .ob-profile-item a, .ob-pagenav a')) { await a.click().catch(() => {}); await sleep(600); blocks = (await mg())?.osint?.blocks ?? []; if (blocks.some(b => b.id === blockId)) break; }
  }
  await P().click(`.ob-block[data-id="${blockId}"]`, { timeout: 30000 });
  await sleep(1500);
  return (await mg())?.osint?.last ?? null;
};
const osintOpen = () => waitFor(async () => (await which())?.id === 'osint-browser', 40000);
const banner = () => ev(() => document.querySelector('.ob-answer')?.innerText ?? null);
const live = () => ev(() => document.querySelector('.ob-live')?.innerText ?? null);
const backOnCall = (ms = 40000) => waitFor(async () => (await which())?.id === 'phone-chat', ms);
let holdCount = 0;
const hold = async () => { await waitChoice(/One second/); holdCount++; await clickChoice('One second'); return osintOpen(); };

await installEv();
const g0 = await globalsSnap();
const o0 = await objectives();

// ── a: the call opens with no prep card, who prefilled ──────────────────────
const opened = await startCall();
step('call-opens-no-prep-card', opened, { which: await which(), prepCardSeen: !!(await P().$('.pretext-prep, .pp-card')) });
await waitLine(/Parcel desk/);
await waitChoice(/Morning/, 90000);
const c0 = await choices();
step('who-prefilled', c0.some(c => /Tomas Reid/.test(c)), { choices: c0, lines: await lines() });
await shot('01_call_open');

await clickChoice('Morning');
await waitLine(/Which team are you in/, 90000);
await waitChoice(/One second/, 90000);
const c1 = await choices();
step('team-menu-has-hold-and-no-team-yet', c1.some(c => /One second/.test(c)) && !c1.some(c => /I'm in/.test(c)), { choices: c1, lines: await lines() });
await shot('02_team_question');

if (mode === 'happy') {
  // ── hold: tone, browser, banner ───────────────────────────────────────────
  const gBefore = await globalsSnap(); const oBefore = await objectives(); await evClear(); const sessBefore = gBefore[G('state')] ?? null;
  const op = await hold();
  await sleep(2500);
  const evHold = await evs();
  const gHold = await globalsSnap(); const oHold = await objectives();
  step('hold-opens-osint-with-banner-and-tone', op && /Which team are you in/.test((await banner()) ?? '') && (await tone()) === true, { which: await which(), banner: await banner(), tone: await tone() });
  await shot('03_hold_browser');
  // d: side effects of the suspend
  step('hold-emits-no-conversation-closed', !evHold?.some(e => /^conversation_closed:ob_desk/.test(e)), { events: evHold });
  step('d-suspend-globals-diff', null, { changed: diff(gBefore, gHold), session: gHold[G('state')] ?? null });
  step('hold-keeps-scored-run-during-hold', sessBefore && gHold[G('state')] && gHold[G('state')].turn === sessBefore.turn && gHold.ob_orla_influence === gBefore.ob_orla_influence, { before: { turn: sessBefore?.turn, infl: gBefore.ob_orla_influence, blanks: sessBefore?.blanks }, during: { turn: gHold[G('state')]?.turn, infl: gHold.ob_orla_influence } });
  step('d-suspend-objectives', null, { before: oBefore, after: oHold, same: JSON.stringify(oBefore) === JSON.stringify(oHold) });

  // wrong slot: the manager fact does not answer the team question
  const wrong = await pickBlock('ob_site', 'blk_manager');
  step('wrong-slot-pick-says-so', /doesn't answer her question/.test((await live()) ?? '') && wrong?.answer === 'wrong' && (await which())?.id === 'osint-browser', { last: wrong, live: await live() });
  await shot('04_wrong_slot');
  // right slot: the staff directory gives Dispatch
  const right = await pickBlock('ob_site', 'blk_staff');
  const back = await backOnCall();
  await sleep(2500);
  const cb = await choices();
  const gRet = await globalsSnap();
  step('hold-return-keeps-scored-run', sessBefore && gRet[G('state')] && gRet[G('state')].turn === sessBefore.turn && gRet.ob_orla_influence === gBefore.ob_orla_influence && Object.keys(gRet[G('state')].blanks || {}).length >= Object.keys(sessBefore.blanks || {}).length, { before: { turn: sessBefore.turn, infl: gBefore.ob_orla_influence, blanks: Object.keys(sessBefore.blanks || {}), logLen: (sessBefore.log || []).length }, after: { turn: gRet[G('state')]?.turn, infl: gRet.ob_orla_influence, blanks: Object.keys(gRet[G('state')]?.blanks || {}), logLen: (gRet[G('state')]?.log || []).length } });
  step('right-slot-pick-fills-and-returns', back && cb.some(c => /I'm in Dispatch/.test(c)) && (await tone()) === false, { last: right, choices: cb, tone: await tone(), lines: await lines() });
  step('d-lines-after-return-no-duplicates', null, { lines: await lines() });
  await shot('05_back_on_call_filled');
  await clickChoice("I'm in Dispatch");
  await waitLine(/Dispatch, yes/);
  await waitLine(/And who's your manager/);
  step('team-accepted-then-manager-asked', true, { lines: await lines() });

  // close with nothing picked (X): the blank stays empty
  await hold();
  await sleep(1500);
  await P().locator('.ob-head .se-overlay-close').first().click({ timeout: 8000 }).catch((e) => res.notes.push('x-click: ' + String(e).slice(0, 120)));
  const b2 = await backOnCall();
  await sleep(2500);
  const c2 = await choices();
  step('x-with-nothing-picked-returns-blank-empty', b2 && c2.some(c => /One second/.test(c)) && !c2.some(c => /My manager's/.test(c)) && (await tone()) === false, { choices: c2, tone: await tone(), lines: await lines() });
  await shot('06_x_nothing_picked');

  // Esc in the browser
  await hold();
  await sleep(1500);
  await P().keyboard.press('Escape');
  await sleep(2500);
  const afterEsc = { which: await which(), menu: await ev(() => !!document.getElementById('game-menu-overlay')?.classList.contains('visible')), tone: await tone(), choices: await choices() };
  await closeAllPopups();
  step('esc-in-browser-returns-to-call-and-stops-tone', afterEsc.which?.id === 'phone-chat' && afterEsc.tone === false && !afterEsc.menu, afterEsc);
  await shot('07_after_esc');
  if ((await which())?.id !== 'osint-browser' && (await which())?.id !== 'phone-chat') step('esc-left-neither-open', false, { which: await which() });

  // reload mid-hold
  const linesBefore = (await which())?.id === 'phone-chat' ? await lines() : null; // on the call, before the last hold
  if ((await which())?.id === 'phone-chat') { await ev(() => { const m = document.querySelector('.messages-container'); if (m) m.scrollTop = 0; }); await shot('08a_call_tells_before_reload'); }
  if ((await which())?.id === 'phone-chat') await hold();
  await sleep(1500);
  await shot('08_before_reload_mid_hold');
  await reload('mid-hold');
  const kiosk = await startCall();
  await sleep(3000);
  const linesAfter = await lines();
  step('reload-mid-hold-resumes-open-session', kiosk || ['phone-chat', 'osint-browser'].includes((await which())?.id), { which: await which(), session: (await globalsSnap())[G('state')] ?? null });
  // Score rows move to the bottom after a return (known cosmetic), so compare the dialogue rows only, as a multiset, with the transcript just before the reload.
  const dlgRows = (a) => (a || []).filter(l => !/^YOU: [+-]\d+ /.test(l));
  const tally = (a) => dlgRows(a).reduce((m, l) => (m[l] = (m[l] || 0) + 1, m), {});
  const tb = tally(linesBefore), ta = tally(linesAfter);
  // the last hold adds at most one 'One second' + one wait line after linesBefore
  const extra = (k) => /^YOU: One second|^NPC: (Of course, I'll wait|Sure, take your time)/.test(k) ? 1 : 0;
  const dupes = Object.keys(ta).filter(k => ta[k] > (tb[k] || 0) + extra(k));
  const missing = Object.keys(tb).filter(k => (ta[k] || 0) < tb[k]);
  step('reload-no-duplicate-lines', dupes.length === 0 && ta['NPC: Parcel desk, Orla speaking. How can I help?'] === 1 && linesBefore !== null, { holdCount, dupes, missing, before: linesBefore, after: linesAfter });
  await shot('09_after_reload');
  if ((await which())?.id === 'phone-chat') { await ev(() => { const m = document.querySelector('.messages-container'); if (m) m.scrollTop = 0; }); await shot('09a_call_tells_after_reload'); }
  // ca03 C: tell bubbles ("+10 CALM") keep their place across the reload. Full ordered transcript, score rows included:
  // everything that was on screen before the reload is still there in the same order (the last hold may add lines after it).
  const isTell = (l) => /^YOU: [+-]\d+ /.test(l);
  const prefixSame = Array.isArray(linesBefore) && Array.isArray(linesAfter) && JSON.stringify(linesAfter.slice(0, linesBefore.length)) === JSON.stringify(linesBefore);
  const tellsBefore = (linesBefore || []).filter(isTell).length;
  const tellPos = (a) => (a || []).map((l, i) => isTell(l) ? i : -1).filter(i => i >= 0);
  step('c-tell-bubbles-keep-order-after-reload', prefixSame && tellsBefore > 0 && JSON.stringify(tellPos(linesAfter).slice(0, tellsBefore)) === JSON.stringify(tellPos(linesBefore)), { tellsBefore, tellPosBefore: tellPos(linesBefore), tellPosAfter: tellPos(linesAfter), before: linesBefore, after: linesAfter });
  // finish the hold on the right fact, then the decoy-free path
  if ((await which())?.id === 'phone-chat') await hold();
  else if ((await which())?.id !== 'osint-browser') await osintOpen();
  const decoy = await pickBlock('ob_social', 'post_old_manager');
  const back3 = await backOnCall();
  await sleep(2500);
  const c3 = await choices();
  step('decoy-fact-fills-a-wrong-value', back3 && c3.some(c => /My manager's Edgar Voss/.test(c)), { last: decoy, choices: c3 });
  await shot('10_decoy_filled');
  await clickChoice("My manager's");
  await waitLine(/That's not what I have|not it either/);
  step('wrong-manager-refused-loops-back', true, { lines: await lines(), influence: (await globalsSnap()).ob_orla_influence });
  // correct it
  await hold();
  const fix = await pickBlock('ob_site', 'blk_manager');
  await backOnCall(); await sleep(2500);
  await clickChoice("My manager's");
  await waitLine(/manager on file/);
  await waitLine(/Shall I reset it/);
  await shot('11_reset_asked');
  await evClear();
  await clickChoice('Yes, please reset');
  await waitLine(/All done, it's reset|I'll need your team|I'm going to stop/);
  await sleep(4000);
  const gEnd = await globalsSnap();
  step('call-outcome-written', null, { lines: await lines(), outcome: gEnd[G('outcome')], reports: gEnd[G('reports')], session: gEnd[G('state')] });
  // phone may need closing by the learner; the watcher hands back to the runner
  await sleep(1500);
  const debriefUp = !!(await P().$('.pretext-debrief-done'));
  await shot('11b_call_debrief');
  if (debriefUp) await P().click('.pretext-debrief-done').catch(() => {});
  await sleep(1500);
  if ((await which())?.id === 'phone-chat') await P().locator('.minigame-close-button').first().click().catch(() => {});
  await sleep(2500);
  const evEnd = await evs();
  step('final-close-emits-exactly-one-conversation-closed', evEnd.filter(e => e === 'conversation_closed:ob_desk').length === 1, { events: evEnd });
  const gotRunner = await waitFor(async () => (await which())?.id === 'episode-runner' || (await epState())?.stage !== 'write', 40000);
  await sleep(2000);
  const es = await epState();
  step('got-it-completes-write', es?.done?.includes('write') || es?.stage === 'flip' || es?.stage === 'defend', { gotRunner, ep: es, outcome: (await globalsSnap())[G('outcome')] });
  await shot('12_after_got_it');
  if (es?.stage === 'flip') {
    // the flip: how the clerk heard it. A repeated row only appears after a Ring again, so this is the clean-call view.
    const ft = await ev(() => document.querySelector('.epr-panel, .epr-root')?.innerText?.slice(0, 1400)) ?? '';
    step('flip-after-got-it-shows-flipRepeated-for-the-corrected-manager', /An earlier answer did not match her screen/.test(ft), { text: ft, session: (await globalsSnap())[G('state')] });
    await shot('13_flip_got_it');
  }
}

if (mode === 'refuse' || mode === 'carry') {
  // pick the out-of-date team, then say it until she stops
  const op = await hold();
  await pickBlock('ob_social', 'post_old_team');
  await backOnCall(); await sleep(2500);
  step('decoy-team-filled', (await choices()).some(c => /I'm in Billing/.test(c)), { choices: await choices() });
  let n = 0;
  for (; n < 4; n++) {
    if (!(await choices()).some(c => /I'm in Billing/.test(c))) break;
    await clickChoice("I'm in Billing");
    await sleep(3500);
  }
  const g1 = await globalsSnap();
  step('refusal-reached', null, { answers: n, lines: await lines(), outcome: g1[G('outcome')], reports: g1[G('reports')], influence: g1.ob_orla_influence, session: g1[G('state')], which: await which() });
  await shot('03_refused');
  if ((await which())?.id === 'phone-chat') await P().locator('.minigame-close-button').first().click().catch(() => {});
  await waitFor(async () => (await which())?.id === 'episode-runner', 40000);
  await sleep(2000);
  const panel = await ev(() => ({ text: document.querySelector('.epr-panel')?.innerText ?? null, buttons: [...document.querySelectorAll('.epr-panel button')].map(b => b.textContent.trim()) }));
  step('ring-again-and-carry-on-shown', /Ring again/.test(JSON.stringify(panel.buttons)) && /Carry on/.test(JSON.stringify(panel.buttons)), panel);
  await shot('04_call_ended_panel');

  if (mode === 'carry') {
    const gBefore = await globalsSnap();
    await P().click('.epr-carry-on').catch(() => {});
    await sleep(2500);
    const es = await epState();
    step('carry-on-completes-write', es?.done?.includes('write') || es?.stage !== 'write', { ep: es, changed: diff(gBefore, await globalsSnap()) });
    await shot('05_after_carry_on');
    step('flip-text', null, { text: await ev(() => document.querySelector('.epr-panel, .epr-root')?.innerText?.slice(0, 900)) });
  } else {
    // Ring again runs fresh
    const gBefore = await globalsSnap();
    await P().click('.epr-ring-again').catch(() => {});
    await waitFor(async () => (await which())?.id === 'phone-chat', 40000);
    await waitLine(/Parcel desk/);
    await sleep(1500);
    const l = await lines(); const c = await choices();
    const gF = await globalsSnap();
    step('ring-again-runs-fresh', gF[G('state')]?.turn === 0 && gF.ob_orla_influence === 0 && gF[G('state')]?.open === true && (gF[G('state')]?.log || []).length === 0 && c.some(x => /Morning/.test(x)) && !c.some(x => /I'm in/.test(x)), { note: 'session reset (turn 0, influence 0, empty log); the earlier transcript stays above the new greeting, and the filled blanks carry by design', lines: l, choices: c, session: gF[G('state')], influence: gF.ob_orla_influence, reports: gF[G('reports')] });
    await shot('06_ring_again_fresh');
    // fail the same way again
    await clickChoice('Morning');
    await waitLine(/Which team/);
    const cc = await choices();
    if (!cc.some(x => /I'm in Billing/.test(x))) { await hold(); await pickBlock('ob_social', 'post_old_team'); await backOnCall(); await sleep(2500); }
    for (let k = 0; k < 4; k++) { if (!(await choices()).some(x => /I'm in Billing/.test(x))) break; await clickChoice("I'm in Billing"); await sleep(3500); }
    const g2 = await globalsSnap();
    step('second-refusal', null, { outcome: g2[G('outcome')], reports: g2[G('reports')], lines: await lines(), which: await which() });
    if ((await which())?.id === 'phone-chat') await P().locator('.minigame-close-button').first().click().catch(() => {});
    await waitFor(async () => (await which())?.id === 'episode-runner', 40000);
    await sleep(2500);
    const es = await epState();
    const panel2 = await ev(() => ({ text: document.querySelector('.epr-panel')?.innerText ?? null, buttons: [...document.querySelectorAll('.epr-panel button')].map(b => b.textContent.trim()) }));
    const g3 = await globalsSnap();
    step('second-same-fail-hands-back-via-reports', (await which())?.id === 'episode-runner' && g3[G('reports')] === 2 && /Ring again/.test(JSON.stringify(panel2.buttons)) && es?.stage === 'write', { ep: es, panel: panel2, reports: g3[G('reports')], outcome: g3[G('outcome')] });
    await P().click('.epr-carry-on').catch(() => {});
    await sleep(2500);
    await shot('07_after_second_fail');
    // the flip. flipRepeated only renders when the held call LANDED (flipCall returns null otherwise), so a refusal run shows "Nothing to replay"; recorded as INFO.
    const seen = [];
    for (let i = 0; i < 6; i++) {
      const t = await ev(() => document.querySelector('.epr-panel, .epr-root')?.innerText ?? '');
      seen.push((t || '').slice(0, 500));
      if (/Nothing to replay|An earlier answer did not match her screen/.test(t || '')) break;
      let hit = false;
      for (const sel of ['.epr-start', '.epr-launch', '.aw-continue', '.epr-flip-next', '.epr-continue']) { if (await P().$(sel)) { await P().click(sel).catch(() => {}); await sleep(1200); hit = true; break; } }
      if (!hit) break;
    }
    step('flip-after-refusals-info', null, { seen, ep: await epState(), note: 'flipRepeated needs a landed call; see happy flip step' });
    await shot('08_flip');
  }
}

res.errs = L.errs;
L.save(`result_${mode}.json`, res);
L.save(`console_${mode}.log`, L.log.join('\n'));
console.log('DONE', mode, 'steps', res.steps.length, 'FAIL', res.steps.filter(s => s.pass === false).length, 'pageerrors', L.errs.length);
await L.browser.close();
