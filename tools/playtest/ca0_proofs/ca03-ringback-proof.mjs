// Live proof for ca03 on the REAL path (bootstrap, server sync, reload at each step).
//   games: tools/playtest/new-game.sh ca03_helpdesk_reset (mode full)
//          tools/playtest/new-game.sh ca03_helpdesk_reset_defend (mode twin)
//   node ca03-ringback-proof.mjs <full|twin> <gameId> <port> <outDir>
// full: write (skipped if it cannot be driven) -> mfa (deny, Send again, X, reload, approve) -> flip -> defend
//       -> push SMS on the early push item -> ring-back (caller number, then number on file) -> reload.
// twin: defend -> push SMS -> ring-back (caller number, then number on file) -> reload.
// Each step records what happened and the run carries on. Audio is not checked; dialogue text is.
import fs from 'node:fs';
import { launch, sleep } from './_pl.mjs';

const [mode, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { mode, gid, steps: [], errs: [] };
const step = (name, pass, evidence = {}) => {
  res.steps.push({ name, pass, ...evidence });
  console.log(name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(evidence).slice(0, 500));
};
const shot = n => L.shot(`${mode}_${n}`);
const scrub = s => (typeof s === 'string' ? s : JSON.stringify(s)).slice(0, 400);

// ── page readers ────────────────────────────────────────────────────────────
const which = () => L.page.evaluate(() => window.__test.minigame.which?.() ?? null).catch(() => null);
const testState = () => L.page.evaluate(() => {
  const m = window.MinigameFramework?.currentMinigame;
  return m?.getTestState?.() ?? null;
}).catch(() => null);
const authState = async () => (await testState())?.authenticator ?? null;
const globalsSnap = () => L.page.evaluate(() => JSON.parse(JSON.stringify(window.gameState?.globalVariables ?? {}))).catch(() => ({}));
const ringGlobal = async () => (await globalsSnap())?.ca03_rang_caller_number ?? null;
const dialogueNow = () => L.page.evaluate(() => {
  const d = window.__test.getState?.()?.dialogue ?? null;
  return d ? { speaker: d.speaker ?? null, text: String(d.text ?? d.currentText ?? '').slice(0, 300), awaitingChoice: d.awaitingChoice ?? null, choices: (d.choices ?? []).map(c => c.text ?? c.label ?? String(c)).slice(0, 6), raw: JSON.stringify(d).slice(0, 300) } : null;
}).catch(() => null);
const bodyHas = (s) => L.page.evaluate(t => document.body.innerText.includes(t), s).catch(() => false);
const triageMsgs = () => L.page.evaluate(() => {
  const s = window.MinigameFramework?.currentMinigame?.getTestState?.();
  return (s?.messages ?? []).map(m => ({ id: m.id, kind: m.kind, who: m.who, subject: m.subject, action: m.action ?? null, verdict: m.verdict ?? null }));
}).catch(() => []);

// ── drivers ─────────────────────────────────────────────────────────────────
const sel = async (s, ms = 8000) => { try { await L.page.waitForSelector(s, { timeout: ms }); await L.page.click(s); await sleep(900); return true; } catch (e) { return false; } };
const clickText = async (t) => L.page.evaluate(x => window.__test.minigame.clickText(x), t).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
const openKiosk = async () => { const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')).catch(e => ({ ok: false, error: String(e) })); await sleep(1500); return r; };
const reload = async (tag) => {
  await sleep(2500); // let stateSync flush
  await L.browser.close();
  L = await launch(gid, port, out);
  await openKiosk();
  step(`reload-${tag}`, null, { room: await L.page.evaluate(() => window.__test?.getState?.()?.room ?? null) });
};
// Click the runner's own buttons until `until()` holds, or give up.
const advance = async (until, max = 40) => {
  for (let i = 0; i < max; i++) {
    if (await until()) return true;
    let clicked = false;
    for (const s of ['.epr-start', '.epr-launch', '.aw-continue', '.epr-pst-land']) {
      if (await L.page.$(s)) { await L.page.click(s).catch(() => {}); await sleep(900); clicked = true; break; }
    }
    if (!clicked) await sleep(700);
  }
  return await until();
};
const triageOpen = async () => (await which()) === 'inbox-triage' || !!(await testState())?.triage;
const authOpen = async () => !!(await authState());
const waitFor = async (fn, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(300); } return false; };

// Ring one call from the triage queue. `option` is the callback option's label, e.g. the number the caller gave.
async function ringCall(idFragment, option, tag) {
  const msgs = await triageMsgs();
  const m = msgs.find(x => String(x.id).includes(idFragment));
  if (!m) { step(`${tag}-message-found`, false, { idFragment, ids: msgs.map(x => x.id) }); return { lines: [] }; }
  await clickText(m.subject);
  await sleep(700);
  const ringRes = await clickText('Ring back');
  await sleep(900);
  const prompt = await bodyHas('Which number do you ring?');
  const pick = await clickText(option);
  await sleep(900);
  const lines = [];
  for (let k = 0; k < 14; k++) {
    const r = await L.page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 6000 })).catch(() => null);
    const d = await dialogueNow();
    if (d) lines.push({ speaker: d.speaker, text: d.text, awaitingChoice: d.awaitingChoice });
    if (!d) break;
    if (d.awaitingChoice) break;
    await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
    await sleep(500);
  }
  return { m: m.id, ringRes, prompt, pick, lines };
}

// ════════════════════════════════════════════════════════════════════════════
const open = await openKiosk();
step('opened-kiosk', open?.ok !== false, { result: scrub(open) });

if (mode === 'full') {
  // Get to the mfa stage. The write stage is a pretext call; this stops if the call cannot be driven.
  const atMfa = await advance(authOpen, 60);
  step('reached-mfa-prompt', atMfa, { which: await which(), stage: scrub(await testState()).slice(0, 200) });
  if (atMfa) {
    // Round 1: morning, two or three prompts. Result must be "deny" with no finish.
    await clickText('Mid-morning'); await clickText('Two or three'); await clickText('Start sending prompts');
    const denied = await waitFor(async () => (await authState())?.decision?.outcomeShown === true, 20000);
    const a1 = await authState();
    await shot('01_deny_outcome');
    step('deny-outcome-shown', denied && a1?.decision?.result === 'deny', { result: a1?.decision?.result, outcomeShown: a1?.decision?.outcomeShown, finished: a1?.finished, banner: await bodyHas('Denied. He taps No') });

    // Send again: back to the choice panel, not finished.
    await clickText('Send again');
    const back = await waitFor(async () => (await authState())?.decision?.outcomeShown === false, 8000);
    step('send-again-returns-to-choice', back, { decision: (await authState())?.decision ?? null });
    await shot('02_after_send_again');

    // Round 2 again (deny), then X. X must write nothing.
    await clickText('Mid-morning'); await clickText('Two or three'); await clickText('Start sending prompts');
    await waitFor(async () => (await authState())?.decision?.outcomeShown === true, 20000);
    const g0 = await globalsSnap();
    await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    await sleep(1200);
    const g1 = await globalsSnap();
    const changed = Object.keys({ ...g0, ...g1 }).filter(k => JSON.stringify(g0[k]) !== JSON.stringify(g1[k]));
    step('x-writes-nothing', changed.length === 0, { changedGlobals: changed.slice(0, 20) });
    await shot('03_after_x');

    // Reload mid-step: the runner must reopen on the mfa stage (not flip, not defend).
    await reload('mid-mfa');
    const heading = await L.page.evaluate(() => document.querySelector('.epr-heading, .aw-flip .aw-heading')?.textContent ?? null).catch(() => null);
    const launchLabel = await L.page.evaluate(() => document.querySelector('.epr-launch')?.textContent ?? null).catch(() => null);
    step('reload-returns-to-mfa', launchLabel !== null, { heading, launchLabel, flipShown: await bodyHas('Sign-in prompt') });
    await shot('04_after_reload');
    await sel('.epr-launch');
    const reopened = await waitFor(authOpen, 8000);
    step('mfa-reopened-after-reload', reopened, { which: await which() });

    // Real finish: evening, a dozen prompts -> approve. Finished.
    await clickText('Late evening'); await clickText('A dozen'); await clickText('Start sending prompts');
    const approved = await waitFor(async () => (await authState())?.approvedAt !== null && (await authState())?.approvedAt !== undefined, 40000);
    await sleep(1500);
    const a2 = await authState();
    step('approve-is-real-finish', approved, { approvedAt: a2?.approvedAt ?? null, result: a2?.decision?.result ?? null, finished: a2?.finished ?? null });
    await shot('05_approved');
    await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    await sleep(1200);
    const flip = await advance(async () => (await L.page.$('.aw-flip')) !== null || (await L.page.$('.aw-continue')) !== null, 20);
    step('flip-after-approve', flip, { flipShown: await L.page.$('.aw-flip') !== null });
    await clickText('Continue');
    await sel('.aw-continue');
  }
}

// Defend stage: triage queue (both modes).
const inTriage = await advance(triageOpen, 60);
step('triage-open', inTriage, { which: await which() });
await shot(`${mode === 'full' ? '06' : '01'}_triage_open`);

// Push SMS on the early push item.
{
  const msgs = await triageMsgs();
  const push = msgs.find(m => m.kind === 'push');
  step('early-push-item-listed', !!push, { pushes: msgs.filter(m => m.kind === 'push').map(m => ({ id: m.id, subject: m.subject })) });
  if (push) {
    await clickText(push.subject);
    await sleep(700);
    const smsShown = await bodyHas('Quayholt IT');
    const smsText = await bodyHas('approve the next prompt');
    step('push-sms-quayholt-it-visible', smsShown && smsText, { smsFrom: smsShown, smsText, subject: push.subject });
    await shot(`${mode === 'full' ? '07' : '02'}_push_sms`);
  }
}

// Ring-back, the number the caller gave (impostor call). Expect ring_caller then Darren's ring-first line.
const g_before = await ringGlobal();
const impostor = await ringCall('gordon_impostor', 'The number the caller gave', `${mode}-impostor-caller`);
await shot(`${mode === 'full' ? '08' : '03'}_ring_caller_number`);
const sawCaller = impostor.lines.some(l => /Everything I told you is right|Gordon McLeish, yes/.test(l.text));
const sawDarren = impostor.lines.some(l => /rang the number the caller gave you first/.test(l.text)) || await waitFor(() => bodyHas('rang the number the caller gave you first'), 6000);
step('ring-caller-line-plays', sawCaller, { lines: impostor.lines.map(l => `${l.speaker ?? ''}: ${l.text}`).slice(0, 6), ring: impostor.ringRes, prompt: impostor.prompt, pick: impostor.pick });
step('darren-ring-first-line-follows', sawDarren, { darrenSeen: sawDarren });
const g_after = await ringGlobal();
step('global-ca03_rang_caller_number-true', g_after === true, { before: g_before, after: g_after });

// Ring-back, number on file (real call). Expect ring_gordon.
const onFile = await ringCall('gordon_real', "Gordon's directory entry", `${mode}-on-file`);
await shot(`${mode === 'full' ? '09' : '04'}_ring_on_file`);
const sawGordon = onFile.lines.some(l => /Yes, that's me|Gordon McLeish\. No, I haven't/.test(l.text));
step('ring-gordon-line-plays', sawGordon, { lines: onFile.lines.map(l => `${l.speaker ?? ''}: ${l.text}`).slice(0, 6), ring: onFile.ringRes, prompt: onFile.prompt, pick: onFile.pick });

// Reload after ringing: state holds and nothing repeats.
const triBefore = await triageMsgs();
await reload('after-ring');
await advance(triageOpen, 60);
await sleep(2500);
const triAfter = await triageMsgs();
const dAfter = await dialogueNow();
const same = JSON.stringify(triBefore.map(m => [m.id, m.action, m.verdict])) === JSON.stringify(triAfter.map(m => [m.id, m.action, m.verdict]));
step('reload-after-ring-state-holds', same, { triBefore: triBefore.map(m => [m.id, m.action]), triAfter: triAfter.map(m => [m.id, m.action]) });
step('reload-after-ring-nothing-repeats', dAfter === null, { dialogueAfterReload: dAfter, ringGlobal: await ringGlobal() });
await shot(`${mode === 'full' ? '10' : '05'}_after_reload`);

res.errs = L.errs;
res.consoleErrors = L.log.filter(l => /\[error\]|\[pageerror\]/.test(l)).slice(0, 30);
L.save(`${mode}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs).slice(0, 800));
await L.browser.close();
