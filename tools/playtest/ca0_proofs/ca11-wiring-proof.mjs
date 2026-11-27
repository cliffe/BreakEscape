// Live proof of ca11's full episode wiring (brief, notepad play stage, X, reload, flip, defend) on the REAL path.
//   game: tools/playtest/new-game.sh ca11_misdirected_data (fresh)
//   node ca11-wiring-proof.mjs <part> <gameId> <port> <outDir>   part = a (brief..flip) | b (defend onward) | c (forward reported) | d (neither reported) | e (forward not reported, Payroll notice reported) | v (forward not reported, Payroll notice VERIFIED: also sets kit_ca11_payroll_caught)
import { launch, sleep } from './_pl.mjs';
const [part, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { part, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 900)); };
const G = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables ?? {}; return Object.fromEntries(Object.entries(g).filter(([k]) => /ca11|kit_|episode_e11/i.test(k)).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v).slice(0, 160) : v])); });
const btns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => `${b.className.split(' ')[0]}:${(b.innerText || '').trim()}`).filter(Boolean).slice(0, 30));
const txt = () => L.page.evaluate(() => (document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 1200));
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(500); };
const shot = (n) => L.shot(`${part}_${n}`);
const openKiosk = async () => { const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const hook = () => L.page.evaluate(() => { if (window.__barks) return; window.__barks = []; const bs = window.barkSystem, orig = bs.showBark.bind(bs); bs.showBark = (p) => { window.__barks.push({ t: Math.round(performance.now()), npc: p?.npcId, text: (p?.message || p?.text || '').slice(0, 90), cont: !!p?.continuation }); return orig(p); }; });
const barks = () => L.page.evaluate(() => (window.__barks || []).filter(b => !b.cont));
const clickBtn = async (re) => { const ok = await L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.getClientRects().length && new RegExp(r, 'i').test((b.innerText || '').trim())); if (b) { b.click(); return (b.innerText || '').trim(); } return null; }, re); await sleep(900); return ok; };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); step('reload-' + tag, await G()); };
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

if (part === 'a') {
  await openKiosk(); step('brief', { text: await txt(), btns: await btns() }); await shot('00_brief');
  await click('.epr-start'); step('play-panel', { text: await txt() }); await shot('01_play_panel');
  await click('.epr-launch'); step('scene', { text: await txt() }); await shot('02_scene');
  // X test: pick a row, jot, ring once with only a name, close with X
  await click('[data-key="row-0"]'); await click('[data-key="cell-hours"]'); await click('.smk-ring'); await shot('03_call1_failed');
  step('before-x', await G());
  await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(900);
  step('after-x', await G()); await shot('04_after_x');
  await reload('after-x');
  await openKiosk(); step('kiosk-after-x-reload', { text: await txt(), btns: await btns() });
  await click('.epr-launch').catch(() => {}); step('scene-fresh', { text: await txt() }); await shot('05_scene_fresh');
  // real run: right details
  await click('[data-key="row-0"]');
  for (const k of ['payrollNumber', 'dob', 'postcode']) await click(`[data-key="cell-${k}"]`);
  await shot('06_pad'); await click('.smk-ring'); await shot('07_landed');
  step('landed-end', { text: await txt(), g: await G() });
  await click('.smk-finish'); await sleep(1500);
  step('after-finish', { g: await G(), text: await txt() }); await shot('08_flip');
  await reload('flip');
  await openKiosk(); step('kiosk-after-flip-reload', { text: await txt(), btns: await btns() }); await shot('09_flip_after_reload');
}
if (part === 'b') {
  await hook(); await openKiosk(); await hook();
  step('flip-open', { text: await txt(), btns: await btns() });
  step('click-continue', await clickBtn('^continue')); await sleep(2500);
  step('after-continue', { text: await txt(), btns: await btns(), barks: await barks() }); await shot('00_after_continue');
  await click('.epr-launch'); step('sender-open', { text: await txt(), btns: await btns() }); await shot('01_sender');
  for (const k of ['dob', 'postcode', 'mobile', 'startDate', 'nokPhone']) await click(`[data-key="col-${k}"]`);
  await click('[data-key="rcpt-whitlow"]'); await shot('02_external_warning');
  step('warning', { text: await L.page.evaluate(() => document.querySelector('.smk-warning')?.innerText ?? null) });
  await click('[data-key="rcpt-whitaker"]'); await click('[data-key="send"]'); await sleep(800);
  step('result', { text: await txt(), btns: await btns() }); await shot('03_result');
  step('barks-after-send', await barks());
  step('click-done', await clickBtn('^(done|carry on|continue|finish)')); await sleep(2500);
  step('after-practice', { text: await txt(), btns: await btns(), barks: await barks(), g: await G() }); await shot('04_after_practice');
  await reload('mid-defend'); await hook();
  await openKiosk(); await sleep(1500); await hook();
  step('kiosk-after-reload', { text: await txt(), btns: await btns(), barks: await barks() }); await shot('05_after_reload');
}
if (part === 'r') { // reload check only, on a game where part d already finished (not-reported path)
  await hook();
  for (let k = 0; k < 10; k++) { const c = await clickBtn('^close$'); if (c) { step('r1-closed-end-card-after-reload', { c }); break; } await sleep(700); }
  const t3 = await cTalk('tomasz_wisniewski'); await shot('r_tomasz_after_reload');
  step('r2-tomasz-after-reload', { repeats: t3.lines.filter(l => /Yusuf asked whether a deleted file still needed telling/.test(l.text || '')).length, lines: t3.lines.slice(0, 6) });
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
if (['c', 'd', 'e', 'v'].includes(part)) {
  // Part E (forward deleted, Payroll notice reported: the kit_ca11_payroll_caught variant); D now deletes both.
  // Parts C (reported path, game 13928: inbox, debrief, Tomasz and Yusuf) and D (not-reported path on a
  // second fresh game: play, practice, inbox with the forward deleted, Tomasz and Yusuf).
  await hook(); await openKiosk(); await hook();
  step(`${part}0-kiosk`, { text: await txt(), btns: await btns() });
  if (['c', 'd', 'e', 'v'].includes(part)) { // All parts land Priya's details and practise first; only the forward's verdict differs.
    await click('.epr-start'); await click('.epr-launch');
    await click('[data-key="row-0"]');
    for (const k of ['payrollNumber', 'dob', 'postcode']) await click(`[data-key="cell-${k}"]`);
    await click('.smk-ring'); await click('.smk-finish'); await sleep(1500);
    step('d1-played-landed', { g: await G() });
    await clickBtn('^continue'); await sleep(1200);
    await click('.epr-launch'); // Open the sheet (practice)
    for (const k of ['dob', 'postcode', 'mobile', 'startDate', 'nokPhone']) await click(`[data-key="col-${k}"]`);
    await click('[data-key="rcpt-whitaker"]'); await click('[data-key="send"]'); await sleep(800);
    await clickBtn('^(done|carry on|continue|finish)'); await sleep(2500);
    await click('.epr-launch'); // Open the inbox
    step('d1b-inbox-open', { text: await txt() });
  } else {
    await click('.epr-launch').catch(() => {}); // Open the inbox
  }
  await sleep(1500);
  // Inbox: the seven items. Routine two get Trust; the forward gets Report in C and Delete in D.
  const mode = part === 'c' ? 'report' : part === 'd' ? 'delete' : part === 'v' ? 'v' : 'e';
  const ib = await cInbox(mode);
  await shot(`${part}_01_inbox_after`);
  step(`${part}1-inbox`, { mode, count: ib.msgs.length, msgs: ib.msgs.map(m => m.id), plan: ib.plan, sixItems: ib.msgs.length === 6, forwardPresent: ib.msgs.some(m => m.id === 'e11_wrong_sam_breach') });
  for (let k = 0; k < 6; k++) { const b = await clickBtn('^(see result|finish|see the debrief|continue|carry on|done|next)'); if (!b) break; await sleep(900); }
  await sleep(1200);
  // The episode-end card ("MISDIRECTED DATA: FINISHED") can cover the room; close it before the NPC talks (seen in part D r2).
  // The card appears a few seconds after the last inbox click, so poll for it.
  for (let k = 0; k < 8; k++) { const closedCard = await clickBtn('^close$'); if (closedCard) { step(`${part}2a-closed-end-card`, { closedCard }); break; } await sleep(700); }
  await shot(`${part}_02_after_inbox`);
  step(`${part}2-after-inbox`, { text: await txt(), g: await G() });
  await cClose();
  // The awareness window ("Episode finished", Close with X) can stay open after the inbox and cover the room (part D, r2).
  await L.page.evaluate(() => { const x = document.querySelector('.minigame-close-button'); if (x && x.getClientRects().length) x.click(); }).catch(() => {});
  await sleep(900);
  // The end card only opens once no minigame has been open for a second (success-screen.js busy()), so it appears AFTER the
  // episode window is closed above, not before. Poll for it again here and press Close (the earlier loop ran too early in D).
  for (let k = 0; k < 10; k++) { const closedCard = await clickBtn('^close$'); if (closedCard) { step(`${part}2b-closed-end-card-after-window`, { closedCard }); break; } await sleep(700); }
  await cClose();
  step(`${part}2c-clear`, { btns: await btns(), which: await cWhich() });
  // Tomasz: the sign-off. Expect the reported or not-reported first line, then the landed or missed second line.
  const t1 = await cTalk('tomasz_wisniewski'); await shot(`${part}_03_tomasz1`);
  const tl = t1.lines.map(l => l.text || '').join(' | ');
  const exp = part === 'c'
    ? { first: /You and Yusuf brought me that misdirected file/, second: /You got through Payroll's phone check yourself/ }
    : (part === 'e' || part === 'v')
      ? { first: /Yusuf asked whether a deleted file still needed telling/, second: /You flagged Payroll's notice, so that change was checked before Friday/, neg: /a bank change stood until Friday/ }
      : { first: /Yusuf asked whether a deleted file still needed telling/, second: /You saw yourself how few details/ };
  step(`${part}3-tomasz-signoff`, { first: exp.first.test(tl), second: exp.second.test(tl), noStoodLine: exp.neg ? !exp.neg.test(tl) : undefined, lines: t1.lines.slice(0, 10), g: await G() });
  const t2 = await cTalk('tomasz_wisniewski'); await shot(`${part}_04_tomasz2`);
  const repeats = t2.lines.filter(l => exp.first.test(l.text || '')).length;
  step(`${part}3b-tomasz-signoff-once`, { repeatsOnSecondTalk: repeats, lines: t2.lines.slice(0, 6) });
  // Yusuf chat knot (ca11 knot, keyed on kit_key_caught).
  const y = await cTalk('kit_yusuf_demir'); await shot(`${part}_05_yusuf`);
  const yl = y.lines.map(l => l.text || '').join(' | ');
  const yexp = part === 'c' ? /Telling Tomasz with me the same day/ : /Next time I won't ask/;
  step(`${part}4-yusuf-chat`, { ok: yexp.test(yl), lines: y.lines.slice(0, 8) });
  // Barks: each of Yusuf's post-defend barks should appear at most once. Bark 3 belongs to the reported path,
  // bark 4 to the not-reported path.
  const bk = await barks();
  const bcount = s => bk.filter(b => b.text === s).length;
  // Reload check: reload (launch closes the Mission Brief), talk to Tomasz again, no sign-off repeat.
  await reload(`${part}-final`); await hook();
  // A reload shows the end card once more (success-screen.js); close it before talking.
  for (let k = 0; k < 10; k++) { const c = await clickBtn('^close$'); if (c) { step(`${part}6a-closed-end-card-after-reload`, { c }); break; } await sleep(700); }
  const t3 = await cTalk('tomasz_wisniewski'); await shot(`${part}_06_tomasz_after_reload`);
  step(`${part}6-tomasz-after-reload`, { repeats: t3.lines.filter(l => exp.first.test(l.text || '')).length, lines: t3.lines.slice(0, 6) });
  step(`${part}5-barks`, { barks: bk, c3: bcount('Glad we said it the same day. Payroll got there before Friday.'), c4: bcount("Sam said he'd deleted it, so it felt finished. It isn't.") });
}
L.save(`${part}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
