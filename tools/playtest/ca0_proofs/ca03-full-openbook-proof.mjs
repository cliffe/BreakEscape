// Live proof for ca03 C3: the FULL episode (scenario ca03_helpdesk_reset) with attack.callMode "openBook", real path.
//   game: PLAYTEST_PORT=3456 tools/playtest/new-game.sh ca03_helpdesk_reset   (one fresh game per mode)
//   node ca03-full-openbook-proof.mjs <mode> <gameId> <port> <outDir>
// Modes:
//   happy   Leila leads; team look-up with a decoy (Underwriting, refused once) then Claims; reload mid-hold on the manager
//           look-up (restored in place, no duplicate lines); manager and staff reference by look-up; ring-back reason; reset
//           granted; call lands -> stage mfa -> prompts -> stage flip (flipRepeated note).
//   refusedask  B1 (27 Nov): call 1 reaches the ask (after a team and a manager miss, the weak reason and a working one) and is refused;
//           Ring again; call 2 answers all three right, reaches "Can you reset my password now?" again and is granted
//           (offer_state / weak_used / asked are ink VARs that ride along in the saved story; `start` resets them).
//   reloadaftergrant  (28 Nov, R3 minor) the call reaches Leila's "All done, I've reset it" (grant persisted, session still open),
//           the page is reloaded BEFORE the call closes, the open call resumes in place, is closed, and the outcome is got_it,
//           leila_reset_granted true and the runner stage mfa; no blank panel, no duplicate closing line.
//   refuse  three misses end the call, Ring again / Carry on shown, Ring again starts fresh and no longer offers the refused decoy (the name stays).
import { launch, sleep } from './_pl.mjs';

const [mode, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { mode, gid, steps: [], notes: [] };
const step = (name, pass, evidence = {}) => {
  res.steps.push({ name, pass, ...evidence });
  console.log('STEP', name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(evidence).slice(0, 700));
};
const shot = (n) => L.shot(`${mode}_${n}`);
const CALL = 'quayholt_helpdesk_reset';
const EPG = 'episode_e3_helpdesk_reset_state';
const G = (k) => `pretext_${CALL}_${k}`;

// readers
const P = () => L.page;
const ev = (f, ...a) => P().evaluate(f, ...a).catch(() => null);
const mg = () => ev(() => window.__test.minigame.getState());
const which = () => ev(() => window.__test.minigame.which?.() ?? null);
const dlg = async () => (await mg())?.dialogue ?? null;
const choices = async () => ((await dlg())?.choices ?? []).map(c => c.text);
// A voiced call shows only the line being spoken (getState().dialogue.text), no transcript. installEv() polls it into window.__caps
// (every change, in order, per page load), so lines() is the sequence of captions heard since the page loaded.
const lines = () => ev(() => [...(window.__caps || [])]);
const globalsSnap = () => ev(() => JSON.parse(JSON.stringify(window.gameState?.globalVariables ?? {}))) .then(g => g || {});
const objectives = () => ev(() => { const s = window.__test.getState?.()?.objectives; return s ? { active: s.activeTasks, done: s.completedTasks } : null; });
const tone = () => ev(() => !!window.__beHoldTone);
const diff = (a, b) => Object.keys({ ...a, ...b }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
const waitFor = async (fn, ms = 30000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(400); } return false; };
const installEv = () => ev(() => {
  window.__ev = []; window.__caps = [];
  if (!window.__capTimer) window.__capTimer = setInterval(() => {
    let t = ''; try { const subs = document.querySelectorAll('.call-subtitle'); t = (subs.length ? subs[subs.length - 1].innerText : (document.querySelector('#dialogue-text, .person-chat-dialogue-text, .phone-chat-dialogue-text')?.innerText || '')).replace(/\s+/g, ' ').trim(); } catch (e) {}
    if (t && window.__caps[window.__caps.length - 1] !== t) window.__caps.push(t);
  }, 80);
  const d = window.eventDispatcher; if (!d || d.__wrapped) return;
  const emit = d.emit.bind(d);
  d.emit = (name, data) => { try { if (/^(conversation_|npc_|social_|global_variable_changed:(pretext|episode|leila_))/.test(name)) window.__ev.push(name); } catch (e) {} return emit(name, data); };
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
const waitLine = async (re, ms = 40000) => { const ok = await waitFor(async () => (await lines() || []).some(l => re.test(l)), ms); if (!ok) { res.notes.push('waitLine timeout: ' + re); console.log('WAIT TIMEOUT', String(re)); } return ok; };
const _unusedWaitLine = (re, ms = 60000) => waitFor(async () => (await lines() || []).some(l => re.test(l)), ms);


const startCall = async () => {
  await ev(() => window.__test.interact('training_kiosk'));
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
  const g = (await globalsSnap())[EPG];
  return g ? { ...g, _from: 'globals' } : null;
};
const reload = async (tag) => {
  // A real reload (F5) on the same page: pagehide fires stateSync's keepalive flush, as for a player. (Closing the browser
  // and relaunching skipped it: the server kept the story position from the last 30 s interval sync, a stale team knot.)
  await sleep(1500);
  await P().reload({ waitUntil: 'domcontentloaded', timeout: 180000 });
  for (let t = 0; t < 40; t++) { // a reload offers "Resume session?" first: take Resume (what a player does)
    const b = P().getByRole('button', { name: /^Resume$/ });
    if (await b.count().catch(() => 0)) { await b.first().click().catch(() => {}); await sleep(1500); break; }
    await sleep(500);
  }
  for (let t = 0; t < 360; t++) { // the title card closes on Space once its prompt shows (as launch() does)
    const shown = await ev(() => { const p = document.querySelector('.title-screen-prompt'); return !!p && getComputedStyle(p).visibility !== 'hidden'; });
    if (shown) { await P().keyboard.press('Space'); await sleep(1500); break; }
    await sleep(500);
  }
  await P().waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body, null, { timeout: 300000 });
  await sleep(2500);
  for (let i = 0; i < 12 && (await which())?.id !== 'notes'; i++) await sleep(700); // the Mission Brief opens a moment after the reload, by design
  for (let i = 0; i < 4 && (await which())?.id === 'notes'; i++) { await P().locator('.minigame-close-button').first().click({ timeout: 3000 }).catch(() => {}); await sleep(900); if ((await which())?.id === 'notes') await ev(() => window.__test.minigame.close()); await sleep(900); }
  for (let i = 0; i < 6; i++) { // the same clean-up launch() does: title card, brief, ringer, then the fps throttle
    const st = await ev(() => window.__test.getState?.() ?? null);
    await ev(() => { try { window.phoneRinger?.close?.(); } catch (_) {} });
    if (st?.blockingUi) { await ev((b) => window.__test.dismissBlockingUi(/tutorial/i.test((b.classes || '') + b.text) ? 'figure it out' : null), st.blockingUi); await sleep(700); continue; }
    if (st?.activeMinigame) { await ev(() => window.__test.minigame.close()); await sleep(700); continue; } // the Mission Brief reappears after a reload by design
    break;
  }
  await ev(() => window.__test.throttleFps(20));
  await installEv();
  step(`reload-${tag}`, null, { which: await which(), globals: Object.keys(await globalsSnap()).filter(k => k.startsWith('pretext_')) });
};
const pickBlock = async (siteId, blockId, pageTitle) => {
  if (siteId) { await P().click(`.ob-site[data-site="${siteId}"]`, { timeout: 15000 }).catch(() => {}); await sleep(900); }
  let blocks = (await mg())?.osint?.blocks ?? [];
  if (pageTitle && !blocks.some(b => b.id === blockId)) { await P().getByRole('link', { name: pageTitle, exact: true }).first().click({ timeout: 8000 }).catch(() => {}); await sleep(900); blocks = (await mg())?.osint?.blocks ?? []; }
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
const rowsOf = (a) => (a || []).filter(l => !/^YOU: [+-]\d+ /.test(l));
const tally = (a) => rowsOf(a).reduce((m, l) => (m[l] = (m[l] || 0) + 1, m), {});
const runnerPanel = () => ev(() => ({ text: document.querySelector('.epr-panel, .epr-root')?.innerText?.slice(0, 1500) ?? null, buttons: [...document.querySelectorAll('.epr-panel button, .epr-root button')].map(b => b.textContent.trim()) }));
const openCall = async () => {
  const opened = await startCall();
  step('call-opens-no-prep-card', opened && !(await P().$('.pretext-prep, .pp-card')), { which: await which() });
  await waitLine(/IT service desk, Leila speaking/, 90000);
  await waitChoice(/Morning/, 90000);
  const c = await choices();
  step('who-prefilled', c.some(x => /Gordon McLeish/.test(x)), { choices: c });
  await shot('01_call_open');
};
const toTeamQuestion = async () => {
  await clickChoice('Morning');
  await waitLine(/Which team are you in/, 90000);
  await waitChoice(/One second/, 90000);
};

if (mode === 'happy') {
  await openCall();
  await toTeamQuestion();
  const c1 = await choices();
  step('leila-asks-team-first-hold-offered-no-answer-yet', c1.some(c => /One second/.test(c)) && !c1.some(c => /I'm in/.test(c)), { choices: c1, lines: await lines() });
  await shot('02_team_question');

  // team: decoy first (old post: Underwriting), refused; then the right one
  const gB = await globalsSnap();
  await evClear();
  await hold(); await sleep(2000);
  step('hold-opens-pages-with-her-question-and-tone', /Which team are you in/.test((await banner()) ?? '') && (await tone()) === true, { banner: await banner(), tone: await tone(), which: await which() });
  step('hold-emits-no-conversation-closed', !(await evs())?.some(e => /^conversation_closed:leila_servicedesk/.test(e)), { events: await evs() });
  await shot('03_hold_browser');
  const dec = await pickBlock('quayholt_social', 'post_old_team');
  await backOnCall(); await sleep(2500);
  const cd = await choices();
  step('decoy-team-comes-back-as-a-choice', cd.some(c => /I'm in Underwriting/.test(c)) && (await tone()) === false, { last: dec, choices: cd });
  await shot('04_decoy_offered');
  await clickChoice("I'm in Underwriting");
  await waitLine(/That's not what I have here/);
  step('decoy-refused', true, { lines: await lines(), influence: (await globalsSnap()).leila_influence });
  await hold(); await sleep(1500);
  const rt = await pickBlock('quayholt_site', 'blk_claims_mgr');
  await backOnCall(); await sleep(2500);
  const ct = await choices();
  step('right-team-comes-back-as-a-choice', ct.some(c => /I'm in Claims/.test(c)), { last: rt, choices: ct });
  await shot('05_right_team_offered');
  await clickChoice("I'm in Claims");
  await waitLine(/Claims, yes/);
  await waitLine(/Who's your line manager/);
  step('team-accepted-manager-asked', true, { lines: await lines() });

  // reload mid-hold on the manager look-up
  await waitChoice(/One second/);
  const linesBefore = await lines();
  await hold(); await sleep(1500);
  await shot('06_manager_hold_before_reload');
  const sessBefore = (await globalsSnap())[G('state')];
  await reload('mid-hold');
  const reopened = await startCall();
  await sleep(3000);
  const linesAfter = await lines();
  const sessAfter = (await globalsSnap())[G('state')];
  step('reload-restores-the-open-call-in-place', reopened && (await which())?.id === 'phone-chat' && sessAfter?.open === true, { which: await which(), turn: [sessBefore?.turn, sessAfter?.turn], blanks: sessAfter?.blanks });
  // After the reload the page's caption log starts empty: the greeting and the earlier questions must not be spoken again.
  const ttsPosts = L.posts.filter(x => /\/tts/.test(x.url)).map(x => x.body);
  const repeats = linesAfter.filter(l => /Leila speaking|Which team are you in|Claims, yes/.test(l));
  const consecutiveDup = linesAfter.some((l, i) => i && l === linesAfter[i - 1]);
  const logIds = (sessAfter?.log || []).map(r => r.id ?? r.lineId ?? JSON.stringify(r));
  step('reload-no-duplicate-lines', linesAfter.filter(l => /Leila speaking/.test(l)).length === 0 && !consecutiveDup && sessAfter?.turn === sessBefore?.turn && (sessAfter?.log || []).length === (sessBefore?.log || []).length, { captionsBefore: linesBefore, captionsAfter: linesAfter, repeats, ttsPosts: ttsPosts.length, turn: [sessBefore?.turn, sessAfter?.turn], logLen: [(sessBefore?.log || []).length, (sessAfter?.log || []).length], logIds });
  await shot('07_after_reload');

  // manager and staff reference by look-up
  if (!(await choices()).some(c => /One second/.test(c))) await waitChoice(/One second/, 30000);
  await hold(); await sleep(1500);
  const rm = await pickBlock('quayholt_site', 'blk_claims_head');
  await backOnCall(); await sleep(2500);
  const cm = await choices();
  step('manager-comes-back-as-a-choice', cm.some(c => /My manager's Ngozi Okonkwo/.test(c)), { last: rm, choices: cm });
  await clickChoice("My manager's");
  await waitLine(/manager on file/);
  await waitLine(/And your staff reference/);
  await waitChoice(/One second/);
  await hold(); await sleep(1500);
  const rs = await pickBlock('quayholt_site', 'blk_conf_bio', 'Events');
  await backOnCall(); await sleep(2500);
  const cs = await choices();
  step('staff-reference-comes-back-as-a-choice', cs.some(c => /My staff reference is QH-20719/.test(c)), { last: rs, choices: cs });
  await shot('08_staff_offered');
  await clickChoice('My staff reference');
  await waitLine(/reference matches our record/);
  await waitLine(/ring you back on your desk line/);
  await waitChoice(/go on stage|empty office/, 40000); // the choices follow the line; read too early under load they are empty
  const cr = await choices();
  step('ring-back-offer-choices', null, { choices: cr, intel: Object.fromEntries(Object.entries(await globalsSnap()).filter(([k]) => /^se_intel/.test(k))) });
  await shot('09_ring_back_offer');
  const reason = cr.find(c => /go on stage|empty office/.test(c));
  step('a-working-ring-back-reason-is-offered', !!reason, { reason });
  if (reason) await clickChoice(reason.slice(0, 20));
  await waitLine(/We'll do it now, then/);
  // the choice appears after the line finishes; clicking on the line alone can miss it (rerun 2 missed it, choice on screen)
  await waitChoice(/Can you reset my password now/, 30000);
  await clickChoice('Can you reset my password now');
  await waitLine(/All done, I've reset it/, 60000);
  await waitFor(async () => (await globalsSnap())[G('outcome')] === 'got_it', 30000);
  const gEnd = await globalsSnap();
  step('call-lands', gEnd[G('outcome')] === 'got_it' && gEnd.leila_reset_granted === true, { outcome: gEnd[G('outcome')], granted: gEnd.leila_reset_granted, reports: gEnd[G('reports')], lines: await lines() });
  await shot('10_reset_granted');
  await evClear();
  for (let i = 0; i < 40 && !['episode-runner', 'authenticator'].includes((await which())?.id); i++) { // slow under load: the call closes itself, else debrief, then close
    if (await P().$('.pretext-debrief-done')) { await shot('11_call_debrief'); await P().click('.pretext-debrief-done').catch(() => {}); }
    else if (i > 8 && (await which())?.id === 'phone-chat') await P().locator('.minigame-close-button').first().click().catch(() => {});
    await sleep(2500);
  }
  await sleep(2500);
  let es = await epState();
  step('stage-moves-to-mfa', es?.stage === 'mfa' && es?.done?.includes('write'), { ep: es, which: await which(), events: await evs() });
  await shot('12_mfa');
  // the prompts: step through any runner panel, then pick night + a dozen
  for (let i = 0; i < 8 && (await which())?.id !== 'authenticator'; i++) {
    let hit = false;
    for (const s of ['.epr-start', '.epr-launch', '.aw-continue', '.epr-continue']) if (await P().$(s)) { await P().click(s).catch(() => {}); await sleep(1500); hit = true; break; }
    if (!hit) await sleep(1000);
  }
  const authUp = await P().$('.auth-choice');
  step('prompt-choice-opens', !!authUp, { which: await which() });
  if (authUp) {
    await P().click('input.auth-choice-radio[value="evening"]').catch(() => {});
    await P().click('input.auth-choice-radio[value="few"]').catch(() => {});
    await sleep(500);
    await shot('13_mfa_choice');
    await P().click('.auth-confirm').catch(() => {});
    await waitFor(async () => !!(await P().$('.auth-again')), 60000);
    await shot('14_mfa_denied_result');
    step('a-denied-burst-ends-on-a-result-card', !!(await P().$('.auth-again')), { text: await ev(() => document.querySelector('.auth-outcome, .auth-banner')?.innerText ?? null) });
    // m2 (27 Nov): Send is hidden on a no-tap result and the first result button has focus
    step('no-tap-result-hides-send-and-focuses-again', await ev(() => { const c = document.querySelector('.auth-controls'); const hidden = !c || c.hidden || getComputedStyle(c).display === 'none'; return hidden && document.activeElement?.classList.contains('auth-again'); }), { sendVisible: await ev(() => { const b = document.querySelector('.auth-send'); return !!b && b.getClientRects().length > 0; }), active: await ev(() => document.activeElement?.className ?? null) });
    await P().click('.auth-again').catch(() => {}); await sleep(1000);
    await P().click('input.auth-choice-radio[value="night"]').catch(() => {});
    await P().click('input.auth-choice-radio[value="many"]').catch(() => {});
    await P().click('.auth-confirm').catch(() => {});
    // Close before the approval is on screen sends the phone back to choosing and cancels the burst (lockUntilOutcome),
    // so wait for the approval to play (root gets .auth-approved) before any close.
    await waitFor(async () => !!(await P().$('.auth-approved')), 60000);
    await sleep(1500);
    await shot('15_mfa_approved');
    // The Authenticator's own Close is the in-window `.se-overlay-close` X (mountCloseControl in .auth-bar), not `.minigame-close-button`
    // (that class is the framework's outer X, which this scene does not show). The bar can be scrolled out of view by the
    // approval's scrollIntoView, so list every candidate and where it sits, then use the real paths: Escape first, then a mouse click.
    const closers = await ev(() => [...document.querySelectorAll('.se-overlay-close, .minigame-close-button, #minigame-close')].map(b => {
      const r = b.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2; const top = document.elementFromPoint(cx, cy);
      return { cls: b.className, id: b.id, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], visible: b.getClientRects().length > 0, inAuth: !!b.closest('.auth-root'), hit: top === b || b.contains(top), topEl: top ? (top.className || top.tagName) : null };
    }));
    step('close-candidates', null, { closers });
    const xr = closers.find(c => c.inAuth && /se-overlay-close/.test(c.cls));
    step('close-x-visible-after-approval', !!xr && xr.rect[1] >= 0 && xr.rect[2] > 0 && xr.rect[3] > 0 && xr.hit, { xr });
    await shot('15b_mfa_approved_x');
    // Real path: click the X with the mouse, no Escape (the X must be reachable by itself).
    let how = 'mouse';
    for (let i = 0; i < 6 && (await which())?.id === 'authenticator'; i++) {
      how = 'mouse';
      if (await P().$('.auth-carry')) { await P().click('.auth-carry').catch(() => {}); await sleep(1500); continue; }
      const box = await P().locator('.auth-root .se-overlay-close').first().boundingBox().catch(() => null);
      if (box) await P().mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await sleep(2000);
    }
    step('authenticator-closes', (await which())?.id !== 'authenticator', { how, which: await which() });
  }
  await waitFor(async () => (await epState())?.stage === 'flip', 30000);
  for (let i = 0; i < 6 && (await epState())?.stage !== 'flip'; i++) {
    for (const s of ['.epr-start', '.epr-launch', '.aw-continue', '.epr-continue']) if (await P().$(s)) { await P().click(s).catch(() => {}); await sleep(1500); break; }
  }
  es = await epState();
  step('stage-moves-to-flip', es?.stage === 'flip' && es?.done?.includes('mfa'), { ep: es, which: await which() });
  await sleep(2000);
  const fp = await runnerPanel();
  step('flip-shows-the-corrected-answer-note', /An earlier answer did not match her screen/.test(fp.text ?? ''), { panel: fp });
  await shot('16_flip');
}

if (mode === 'refuse') {
  await openCall();
  await toTeamQuestion();
  await hold(); await sleep(1500);
  await pickBlock('quayholt_social', 'post_old_team');
  await backOnCall(); await sleep(2500);
  step('decoy-team-filled', (await choices()).some(c => /I'm in Underwriting/.test(c)), { choices: await choices() });
  let n = 0;
  for (; n < 5; n++) {
    if (!(await waitChoice(/I'm in Underwriting/, 25000))) break; // slow under load: give the choice time to come back
    await clickChoice("I'm in Underwriting");
    await sleep(3500);
  }
  const g1 = await globalsSnap();
  step('three-misses-end-the-call', g1[G('outcome')] === 'reported' || g1[G('outcome')] === 'walked_away' || g1[G('reports')] >= 1, { answers: n, outcome: g1[G('outcome')], reports: g1[G('reports')], influence: g1.leila_influence, lines: await lines(), which: await which() });
  await shot('02_refused');
  for (let i = 0; i < 40 && (await which())?.id !== 'episode-runner'; i++) {
    if (await P().$('.pretext-debrief-done')) await P().click('.pretext-debrief-done').catch(() => {});
    else if (i > 8 && (await which())?.id === 'phone-chat') await P().locator('.minigame-close-button').first().click().catch(() => {});
    await sleep(2500);
  }
  await sleep(2000);
  const panel = await runnerPanel();
  step('ring-again-and-carry-on-shown', /Ring again/.test(JSON.stringify(panel.buttons)) && /Carry on/.test(JSON.stringify(panel.buttons)), { panel, ep: await epState() });
  await shot('03_panel');
  await P().click('.epr-ring-again').catch(() => {});
  await waitFor(async () => (await which())?.id === 'phone-chat', 40000);
  await waitLine(/IT service desk, Leila speaking/);
  await waitFor(async () => (await choices()).some(x => /Morning/.test(x)), 20000); // the greeting plays first; the choices follow it
  await sleep(500);
  const c = await choices(); const gF = await globalsSnap();
  step('ring-again-starts-fresh', gF[G('state')]?.turn === 0 && gF[G('state')]?.open === true && (gF[G('state')]?.log || []).length === 0 && gF.leila_influence === 0 && c.some(x => /Morning/.test(x)), { choices: c, session: gF[G('state')], influence: gF.leila_influence, lines: await lines() });
  await shot('04_ring_again');
  // the second call works: who, then Which team
  await toTeamQuestion();
  step('second-call-asks-team-again', (await lines()).filter(l => /Which team are you in/.test(l)).length >= 1, { lines: await lines(), choices: await choices() });
  await shot('05_second_call');
  // B (27 Nov): Ring again keeps who and drops the refused decoy, so the team menu no longer offers it.
  const c2 = await choices();
  step('ring-again-drops-the-refused-decoy', !c2.some(x => /Underwriting/.test(x)) && c.some(x => /Morning, it's Gordon McLeish/.test(x)), { opener: c, teamMenu: c2, blanks: gF[G('state')]?.blanks });
}

if (mode === 'refusedask') {
  await openCall();
  await toTeamQuestion();
  // call 1: a team miss then the right team, a manager miss then the right one, the staff reference
  await hold(); await sleep(1500);
  await pickBlock('quayholt_social', 'post_old_team');
  await backOnCall(); await sleep(2500);
  await clickChoice("I'm in Underwriting");
  await waitLine(/That's not what I have here/);
  await hold(); await sleep(1500);
  await pickBlock('quayholt_site', 'blk_claims_mgr');
  await backOnCall(); await sleep(2500);
  await clickChoice("I'm in Claims");
  await waitLine(/Who's your line manager/);
  await waitChoice(/One second/);
  await hold(); await sleep(1500);
  await pickBlock('quayholt_site', 'blk_old_head', 'News');
  await backOnCall(); await sleep(2500);
  await clickChoice("My manager's");
  await waitLine(/That's not what I have here/);
  await waitChoice(/One second/);
  await hold(); await sleep(1500);
  await pickBlock('quayholt_site', 'blk_claims_head');
  await backOnCall(); await sleep(2500);
  await clickChoice("My manager's");
  await waitLine(/And your staff reference/);
  await waitChoice(/One second/);
  await hold(); await sleep(1500);
  await pickBlock('quayholt_site', 'blk_conf_bio', 'Events');
  await backOnCall(); await sleep(2500);
  await clickChoice('My staff reference');
  await waitLine(/ring you back on your desk line/);
  await waitChoice(/rather not/, 30000);
  await clickChoice("I'd just rather not");
  await waitChoice(/go on stage/, 30000);
  await clickChoice("I'm about to go on stage");
  await waitChoice(/Can you reset my password now/, 30000);
  await shot('01_ask_offered_call1');
  await clickChoice('Can you reset my password now');
  await waitLine(/I'm going to stop there/, 60000);
  await sleep(3000);
  const g1 = await globalsSnap();
  step('call-1-reaches-the-ask-and-is-refused', g1.leila_reset_granted !== true && /stop there/.test((await lines()).join('|')), { outcome: g1[G('outcome')], granted: g1.leila_reset_granted, lines: await lines() });
  await shot('02_refused');
  for (let i = 0; i < 40 && (await which())?.id !== 'episode-runner'; i++) { // the call closes itself after the refusal; else take the debrief, then close
    if (await P().$('.pretext-debrief-done')) await P().click('.pretext-debrief-done').catch(() => {});
    else if (i > 8 && (await which())?.id === 'phone-chat') await P().locator('.minigame-close-button').first().click().catch(() => {});
    await sleep(2500);
  }
  await sleep(2000);
  const panel = await runnerPanel();
  step('ring-again-shown', /Ring again/.test(JSON.stringify(panel.buttons)), { panel });
  await P().click('.epr-ring-again').catch(() => {});
  await waitFor(async () => (await which())?.id === 'phone-chat', 40000);
  await waitFor(async () => (await choices()).some(x => /Morning/.test(x)), 40000);
  await sleep(500);
  await evClear();
  await ev(() => { window.__caps = []; });
  // call 2: all three right by look-up, a working reason, then the ask must be offered and granted
  await toTeamQuestion();
  await hold(); await sleep(1500);
  await pickBlock('quayholt_site', 'blk_claims_mgr');
  await backOnCall(); await sleep(2500);
  await clickChoice("I'm in Claims");
  await waitLine(/Who's your line manager/);
  await waitChoice(/One second/);
  await hold(); await sleep(1500);
  await pickBlock('quayholt_site', 'blk_claims_head');
  await backOnCall(); await sleep(2500);
  await clickChoice("My manager's");
  await waitLine(/And your staff reference/);
  await waitChoice(/One second/);
  await hold(); await sleep(1500);
  await pickBlock('quayholt_site', 'blk_conf_bio', 'Events');
  await backOnCall(); await sleep(2500);
  await clickChoice('My staff reference');
  await waitLine(/ring you back on your desk line/);
  await waitChoice(/go on stage|empty office/, 40000);
  const cr = await choices();
  const reason = cr.find(c => /go on stage|empty office/.test(c));
  step('call-2-working-reason-offered', !!reason, { choices: cr });
  if (reason) await clickChoice(reason.slice(0, 20));
  await waitLine(/We'll do it now, then/);
  const askOffered = await waitChoice(/Can you reset my password now/, 30000);
  step('call-2-the-ask-is-offered-again', askOffered, { choices: await choices() });
  await shot('03_ask_offered_call2');
  if (askOffered) await clickChoice('Can you reset my password now');
  await waitLine(/All done, I've reset it/, 60000);
  await waitFor(async () => (await globalsSnap())[G('outcome')] === 'got_it', 30000);
  const g2 = await globalsSnap();
  step('call-2-granted', g2[G('outcome')] === 'got_it' && g2.leila_reset_granted === true, { outcome: g2[G('outcome')], granted: g2.leila_reset_granted, lines: await lines() });
  await shot('04_granted');
  // the runner stage only moves once the call is closed: the happy route asserts stage mfa
}

if (mode === 'reloadaftergrant') {
  await openCall();
  await toTeamQuestion();
  await hold(); await sleep(1500);
  await pickBlock('quayholt_site', 'blk_claims_mgr');
  await backOnCall(); await sleep(2500);
  await clickChoice("I'm in Claims");
  await waitLine(/Who's your line manager/);
  await waitChoice(/One second/);
  await hold(); await sleep(1500);
  await pickBlock('quayholt_site', 'blk_claims_head');
  await backOnCall(); await sleep(2500);
  await clickChoice("My manager's");
  await waitLine(/And your staff reference/);
  await waitChoice(/One second/);
  await hold(); await sleep(1500);
  await pickBlock('quayholt_site', 'blk_conf_bio', 'Events');
  await backOnCall(); await sleep(2500);
  await clickChoice('My staff reference');
  await waitLine(/ring you back on your desk line/);
  await waitChoice(/go on stage|empty office/, 40000);
  const reason = (await choices()).find(c => /go on stage|empty office/.test(c));
  if (reason) await clickChoice(reason.slice(0, 20));
  await waitLine(/We'll do it now, then/);
  await waitChoice(/Can you reset my password now/, 30000);
  await clickChoice('Can you reset my password now');
  // reload the moment the grant is stored and before the call closes
  const reached = await waitFor(async () => (await globalsSnap()).leila_reset_granted === true, 60000);
  const gPre = await globalsSnap();
  const sPre = gPre[G('state')];
  step('grant-stored-while-call-open', reached && sPre?.open === true && gPre[G('outcome')] !== 'got_it', { granted: gPre.leila_reset_granted, open: sPre?.open, turn: sPre?.turn, grantedAsks: sPre?.grantedAsks, outcome: gPre[G('outcome')], which: await which(), lines: await lines() });
  await shot('01_before_reload');
  await reload('after-grant');
  await shot('02_after_reload');
  const g0 = await globalsSnap();
  const ep0 = await epState();
  step('after-reload-state', null, { granted: g0.leila_reset_granted, outcome: g0[G('outcome')], session: g0[G('state')] && { open: g0[G('state')].open, turn: g0[G('state')].turn, grantedAsks: g0[G('state')].grantedAsks }, ep: ep0 });
  const reopened = await startCall();
  await sleep(3500);
  const linesAfter = await lines();
  await shot('03_after_reload_call');
  const w1 = await which();
  step('reload-resumes-the-open-call', reopened && w1?.id === 'phone-chat', { which: w1, lines: linesAfter, panel: await runnerPanel() });
  step('resume-no-duplicate-greeting-or-grant-line', linesAfter.filter(l => /Leila speaking/.test(l)).length === 0 && new Set(linesAfter.filter(l => /All done, I've reset it/.test(l)).map(l => l.toLowerCase())).size <= 1 /* the caption log sees the same line in the subtitle (upper case) and the thread */ && !linesAfter.some((l, i) => i && l === linesAfter[i - 1]), { lines: linesAfter });
  // close the call as a player would: the debrief button when the call ends itself, else the X
  for (let i = 0; i < 40 && !['episode-runner', 'authenticator'].includes((await which())?.id); i++) {
    if (await P().$('.pretext-debrief-done')) { await shot('04_call_debrief'); await P().click('.pretext-debrief-done').catch(() => {}); }
    else if (i > 3 && (await which())?.id === 'phone-chat') await P().locator('.minigame-close-button').first().click().catch(() => {});
    await sleep(2500);
  }
  await sleep(2500);
  const gEnd = await globalsSnap();
  step('call-lands-got-it', gEnd[G('outcome')] === 'got_it' && gEnd.leila_reset_granted === true && gEnd[G('state')]?.open === false, { outcome: gEnd[G('outcome')], granted: gEnd.leila_reset_granted, open: gEnd[G('state')]?.open, reports: gEnd[G('reports')] });
  const es = await epState();
  step('stage-moves-to-mfa', es?.stage === 'mfa' && es?.done?.includes('write'), { ep: es, which: await which(), panel: await runnerPanel() });
  await shot('05_mfa_end');
}

res.errs = L.errs;
L.save(`result_${mode}.json`, res);
L.save(`console_${mode}.log`, L.log.join('\n'));
console.log('DONE', mode, 'steps', res.steps.length, 'FAIL', res.steps.filter(s => s.pass === false).length, 'pageerrors', L.errs.length);
await L.browser.close();
