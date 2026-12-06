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

const [mode, gid, port, out] = process.argv.slice(2); // mode: wait | back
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

// R1 M1 live proof (phone pretext, cached outcome line): ca03 refuse route. Three misses end the call as
// "reported"; Leila's cached outcome line is spoken, and the pretext finish card waits behind it.
//   wait: leave the line to play; the log must show "[pretext] finish card after N ms wait" with N > 0.
//   back: press the phone's back/X (real click) while the line plays; the card must appear and the chat stay open.
// Needs a fresh game per run (no global edits). Keyless server: the clip comes from tts_cache.
const pretextLogs = () => L.log.filter(l => /\[pretext\]|\[TTS\] Playing/.test(l)).map(l => l.slice(0, 220));
const card = () => ev(() => !!document.querySelector('.pretext-debrief-outcome'));
// wait mode: the three-miss route to "reported". The engine ends the call itself (social-influence endConversation
//   -> closeConversation -> _leavePretextCall), so the voice is stopped at once and the wait is ~0 ms: no phone route holds the
//   card behind a clip. back mode: a real click on the phone's close button while a line is playing.
await openCall();
if (mode === 'back') {
  const before = pretextLogs().filter(l => /Playing for leila/.test(l)).length;
  await ev((t) => window.__test.minigame.clickText(t), 'Morning');
  await waitFor(async () => pretextLogs().filter(l => /Playing for leila/.test(l)).length > before, 20000);
  await sleep(500);
  step('line-playing-no-card', !(await card()), { card: await card(), logs: pretextLogs().slice(-2) });
  await shot('back_1_line_playing');
  const tb = Date.now();
  await P().locator('.minigame-close-button').first().click().catch(() => {});
  await waitFor(card, 4000);
  step('back-pressed-card-drawn', await card(), { cardAfterMs: Date.now() - tb, which: await which(), logs: pretextLogs().slice(-3) });
  await shot('back_2_card');
} else {
  await toTeamQuestion();
  await hold(); await sleep(1500);
  await pickBlock('quayholt_social', 'post_old_team');
  await backOnCall(); await sleep(2500);
  for (let n = 0; n < 5; n++) {
    if (!(await waitChoice(/I'm in Underwriting/, 25000))) break;
    if ((await globalsSnap())[G('outcome')]) break;
    await clickChoice("I'm in Underwriting");
    await sleep(2500);
    if ((await globalsSnap())[G('outcome')]) break;
  }
  await waitFor(async () => !!(await globalsSnap())[G('outcome')], 30000);
  for (let i = 0; i < 40 && !(await card()); i++) await sleep(500);
  step('card-drawn', await card(), { outcome: (await globalsSnap())[G('outcome')], logs: pretextLogs().slice(-3) });
  await shot('wait_2_card');
}
step('chat-still-open', null, { which: await which() });
res.errs = L.errs; L.save('result-' + mode + '.json', res); L.save('console-' + mode + '.log', L.log.join('\n'));
console.log('LOGS', JSON.stringify(pretextLogs()));
await L.browser.close();
