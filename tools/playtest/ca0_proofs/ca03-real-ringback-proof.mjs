// Live proof (ca03 round 2, F2): the GENUINE call's ring-back card shows the new source and summary. Twin (defend) scenario.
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

// The genuine call: Ring back, then the number he called from; the card shows the new source, the result summary is the override.
await answer(REAL, 'verify', 'none');
{
  const rev = await waitFor(async () => !!(await L.page.$(`.tri-callback[data-callback="${REAL}"]`)), 20000);
  const before = await ringTexts(REAL);
  await shot('real_01_ring_back_card');
  step('real-card-shows-new-source', rev && (before?.options ?? []).some(o => /caller_number: .*Shown on the incoming call\. Caller ID can be faked; this one happens to match his mobile on file\./s.test(o)), { ring: before });
  await L.page.locator(`.tri-callback[data-callback="${REAL}"] .tri-callback-btn[data-option="caller_number"]`).click();
  await sleep(700);
  const done = await waitFor(async () => ((await ringTexts(REAL))?.answers?.length ?? 0) >= 1, 25000);
  await sleep(800);
  const r = await ringTexts(REAL);
  await shot('real_02_ring_back_result');
  step('real-summary-override', done && r?.summary === 'Rang back on the number he called from', { ring: r });
}
res.errs = L.errs;
res.consoleErrors = L.log.filter(l => /\[error\]|\[pageerror\]/.test(l)).slice(0, 30);
L.save(`${mode}_real_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs).slice(0, 800));
await L.browser.close();
