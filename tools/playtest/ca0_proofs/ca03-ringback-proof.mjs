// Live proof for the ca03 TWIN (defend) on the REAL path: bootstrap, server sync, reload.
//   game: tools/playtest/new-game.sh ca03_helpdesk_reset_defend
//   node ca03-ringback-proof.mjs <gameId> <port> <outDir>
// Steps: push SMS on the early push item -> X mid-step leaves no record -> answer the impostor call (Ring back)
//   -> ring-back in the call's card (shown straight after Confirm; feedback is immediate) (the number the caller gave, then Gordon's directory entry)
//   -> reload: state holds and nothing repeats.
// The full variant and the pretext-prep stage are NOT driven here (another agent is rewriting that flow).
// Triage state is window.__test.minigame.getState().triage (messages, step, sheet ...); the ring-back lines are
// DOM text in .tri-callback-answer, not dialogue overlays. Audio is not checked; text, globals and DOM are.
import { launch, sleep } from './_pl.mjs';

const [gid, port, out] = process.argv.slice(2);
const mode = 'twin';
let L = await launch(gid, port, out);
const res = { mode, gid, steps: [], errs: [] };
const step = (name, pass, evidence = {}) => {
  res.steps.push({ name, pass, ...evidence });
  console.log('STEP', name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(evidence).slice(0, 600));
};
const shot = n => L.shot(`${mode}_${n}`);
const IMP = 'e3_call_gordon_impostor', REAL = 'e3_call_gordon_real';

// ── readers ─────────────────────────────────────────────────────────────────
const mg = () => L.page.evaluate(() => window.__test.minigame.getState()).catch(() => null);
const triage = async () => (await mg())?.triage ?? null;
const which = () => L.page.evaluate(() => window.__test.minigame.which?.() ?? null).catch(() => null);
const globalsSnap = () => L.page.evaluate(() => JSON.parse(JSON.stringify(window.gameState?.globalVariables ?? {}))).catch(() => ({}));
const diff = (a, b) => Object.keys({ ...a, ...b }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
const ringTexts = (id) => L.page.evaluate((i) => {
  const w = document.querySelector(`.tri-callback[data-callback="${i}"]`);
  if (!w) return null;
  return {
    dialled: [...w.querySelectorAll('.tri-callback-dialled')].map(n => n.textContent),
    answers: [...w.querySelectorAll('.tri-callback-answer')].map(n => n.textContent),
    ringing: !!w.querySelector('.tri-callback-ringing'),
    options: [...w.querySelectorAll('.tri-callback-btn')].map(b => `${b.dataset.option}: ${b.textContent}`),
    amber: w.classList.contains('tri-callback-amber'),
    summary: w.querySelector('.tri-callback-summary')?.textContent ?? null
  };
}, id).catch(() => null);
const waitFor = async (fn, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(400); } return false; };
const ctlLabels = async () => ((await mg())?.controls ?? []).map(c => c.label.split('\n')[0]);

// ── drivers ─────────────────────────────────────────────────────────────────
const openTriage = async () => {
  await L.page.evaluate(() => window.__test.interact('training_kiosk')).catch(() => {});
  for (let i = 0; i < 40; i++) {
    if ((await which())?.id === 'inbox-triage') break;
    let hit = false;
    for (const s of ['.epr-start', '.epr-launch', '.aw-continue', '.epr-pst-land']) {
      if (await L.page.$(s)) { await L.page.click(s).catch(() => {}); await sleep(1000); hit = true; break; }
    }
    if (!hit) await sleep(800);
  }
  const ok = (await which())?.id === 'inbox-triage';
  if (ok && await L.page.$('.tri-start')) { await L.page.click('.tri-start'); await sleep(1200); }
  return ok;
};
const rowIndex = async (id) => ((await triage())?.messages ?? []).findIndex(m => m.id === id);
const selectMsg = async (id) => { const i = await rowIndex(id); await L.page.locator('.mail-row').nth(i).click({ timeout: 15000 }); await sleep(700); return i; };
const answer = async (id, verdict, chips) => {
  await selectMsg(id);
  await L.page.click(`.tri-verdict[data-verdict="${verdict}"]`, { timeout: 15000 });
  await sleep(500);
  if (await L.page.$('.tri-confirm')) {
    if (chips === 'none') await L.page.click('.tri-chip-none');
    else for (let k = 0, n = await L.page.locator('.tri-chip:not(.tri-chip-none)').count(); k < n; k++) await L.page.locator('.tri-chip:not(.tri-chip-none)').nth(k).click();
    await L.page.click('.tri-confirm');
    await sleep(800);
  }
};
const reload = async (tag) => {
  await sleep(3000); // let stateSync flush
  await L.browser.close();
  L = await launch(gid, port, out);
  step(`reload-${tag}`, null, { room: await L.page.evaluate(() => window.__test?.getState?.()?.room ?? null) });
};

// ════════════════════════════════════════════════════════════════════════════
const opened = await openTriage();
step('triage-open', opened, { which: await which(), controls: (await ctlLabels()).slice(0, 8) });
let t0 = await triage();
step('queue-listed', (t0?.messages?.length ?? 0) === 4, { setId: t0?.setId, step: t0?.step, messages: t0?.messages?.map(m => [m.id, m.kind]) });
await shot('01_triage_open');

// 1. Push SMS on the early push item.
{
  await selectMsg('e3_push_early');
  const pane = await L.page.evaluate(() => document.querySelector('[data-kind-surface]')?.innerText ?? '').catch(() => '');
  const from = /Quayholt IT/.test(pane), body = /Approve the next prompt/i.test(pane);
  step('push-sms-quayholt-it', from && body, { surface: (await triage())?.surface, pane: pane.slice(0, 400) });
  await shot('02_push_sms');
}

// 4. X mid-step leaves no record: open the flag sheet on a call, then X.
{
  await selectMsg(IMP);
  await L.page.click('.tri-verdict[data-verdict="verify"]');
  await sleep(600);
  const sheetOpen = (await triage())?.sheet?.open === true;
  const g0 = await globalsSnap();
  await shot('03_mid_step_sheet');
  await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
  await sleep(1500);
  const afterFirstX = { which: (await which())?.id ?? null, sheet: (await triage())?.sheet?.open ?? null };
  if (afterFirstX.which) { await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(1500); } // first X may only drop the sheet
  const closed = !(await which())?.id;
  const g1 = await globalsSnap();
  step('x-mid-step-closes-and-writes-no-globals', sheetOpen && closed && diff(g0, g1).length === 0, { sheetOpen, afterFirstX, closed, changedGlobals: diff(g0, g1) });
  await reload('after-x');
  await openTriage();
  const t = await triage();
  step('x-mid-step-leaves-no-record', t?.answered === 0 && t.messages.every(m => !m.verdict && !m.action), { answered: t?.answered, step: t?.step, verdicts: t?.messages?.map(m => m.verdict) });
  await shot('04_after_x_reload');
}

// Answer the impostor call with Ring back. This set gives feedback straight after Confirm, so the ring-back
// card (which number do you ring?) appears under the call in the reader pane.
await answer(IMP, 'verify', 'all');
{
  const rev = await waitFor(async () => !!(await L.page.$(`.tri-callback[data-callback="${IMP}"]`)), 20000);
  const t = await triage();
  step('ring-back-card-after-confirm', rev, { answered: t?.answered, ring: await ringTexts(IMP), prompt: await L.page.evaluate(() => document.querySelector('.tri-callback-lead')?.textContent ?? null) });
  await shot('05_ring_back_card');
}

// 2a. Ring the number the caller gave (impostor): ring_caller line, global set, amber.
const gA = await globalsSnap();
{
  const btn = L.page.locator(`.tri-callback[data-callback="${IMP}"] .tri-callback-btn[data-option="caller_number"]`);
  const label = await btn.innerText({ timeout: 15000 }).catch(() => null);
  step('label-the-number-the-caller-gave', /07700 900356/.test(label ?? '') && /Read out by the caller/.test(label ?? ''), { button: label });
  await btn.click();
  await sleep(700);
  step('ringing-shown', (await ringTexts(IMP))?.ringing === true, { ring: await ringTexts(IMP) });
  const done = await waitFor(async () => ((await ringTexts(IMP))?.answers?.length ?? 0) >= 1, 25000);
  const r = await ringTexts(IMP);
  const g = await globalsSnap();
  await shot('07_ring_caller_number');
  step('ring-caller-line-plays', done && /Everything I told you is right/.test(r?.answers?.[0] ?? ''), { ring: r });
  step('ring-caller-amber-note', r?.amber === true, { amber: r?.amber });
  step('global-ca03_rang_caller_number-true', g.ca03_rang_caller_number === true, { before: gA.ca03_rang_caller_number, after: g.ca03_rang_caller_number, changed: diff(gA, g) });
}
// 2b. Gordon's directory entry (offered straight after): the real Gordon's line.
{
  const btn = L.page.locator(`.tri-callback[data-callback="${IMP}"] .tri-callback-btn[data-option="directory"]`);
  const label = await btn.innerText({ timeout: 15000 }).catch(() => null);
  step('label-gordons-directory-entry', /Desk 4417/.test(label ?? '') && /Directory/.test(label ?? ''), { button: label });
  await btn.click();
  const done = await waitFor(async () => ((await ringTexts(IMP))?.answers?.length ?? 0) >= 2, 25000);
  const r = await ringTexts(IMP);
  await shot('08_ring_directory');
  step('ring-gordon-line-plays', done && /Gordon McLeish\. No, I haven't rung the service desk/.test(r?.answers?.[1] ?? ''), { ring: r });
  step('directory-ends-ring-offers', (r?.options?.length ?? 1) === 0, { options: r?.options, summary: r?.summary });
}

// 3. Reload after the ring: state holds, nothing repeats.
{
  const saved = async () => { const g = await globalsSnap(); const st = g.episode_e3_helpdesk_reset_defend_state; return (st?.defendProgress ?? []).map(a => ({ id: a.id, verdict: a.verdict, rang: a.rang ?? null })); };
  const savedBefore = await saved();
  const before = { ring: await ringTexts(IMP), t: (await triage())?.messages?.map(m => [m.id, m.action, m.verdict]), g: await globalsSnap() };
  await reload('after-ring');
  L.posts.length = 0;
  const ok = await openTriage();
  await sleep(2500);
  await selectMsg(IMP);
  await sleep(1500);
  const after = { ring: await ringTexts(IMP), t: (await triage())?.messages?.map(m => [m.id, m.action, m.verdict]), g: await globalsSnap(), step: (await triage())?.step };
  await shot('09_after_reload');
  const savedAfter = await saved();
  step('reload-nonvacuous-before', (before.ring?.answers?.length ?? 0) === 2 && (before.t ?? []).length === 4 && before.t.some(m => m[2] === 'verify'), { answersBefore: before.ring?.answers?.length, msgs: before.t?.length, savedDefendProgress: savedBefore });
  step('reload-state-holds', ok && JSON.stringify(before.ring?.dialled) === JSON.stringify(after.ring?.dialled) && JSON.stringify(before.ring?.answers) === JSON.stringify(after.ring?.answers) && JSON.stringify(before.t) === JSON.stringify(after.t), { openedAgain: ok, savedDefendProgressAfter: savedAfter, note: 'rang is dropped by episode-model.js cleanAnswerList if savedDefendProgress has no rang', step: after.step, dialledAfter: after.ring?.dialled, answersAfter: after.ring?.answers, msgsAfter: after.t });
  const tts = L.posts.filter(p => /tts/i.test(p.url));
  step('reload-nothing-repeats', after.ring?.ringing === false && !(await L.page.$('.tri-callback-ringing')) && tts.length === 0 && after.g.ca03_rang_caller_number === true, { ringing: after.ring?.ringing, ttsPosts: tts.length, ringGlobal: after.g.ca03_rang_caller_number, globalsChangedByReload: diff(before.g, after.g) });
}

res.errs = L.errs;
res.consoleErrors = L.log.filter(l => /\[error\]|\[pageerror\]/.test(l)).slice(0, 30);
L.save(`${mode}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs).slice(0, 800));
await L.browser.close();
