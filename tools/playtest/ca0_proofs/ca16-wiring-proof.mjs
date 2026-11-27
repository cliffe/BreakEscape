// Live proof for the ca16 wiring (insider risk) on the REAL path: bootstrap, server sync, reload.
//   full game: tools/playtest/new-game.sh ca16_insider_risk        (fresh game each run)
//   twin game: tools/playtest/new-game.sh ca16_insider_risk_defend (fresh game each run)
//   node ca16-wiring-proof.mjs <fullGid> <twinGid> <port> <outDir>
// Full: board after flip -> reload -> concern form (a) -> triage (b) -> debrief (c) -> defend -> Anjali, reload, Anjali (d).
//       -> triage (Reuben = Trust, the phish offer = Delete, the rest = Report) -> concern form -> debrief.
// Twin: concern form if it opens -> triage (Reuben = Trust) -> defend -> Anjali (e).
// Every step records what happened and the run carries on. Errors and state go in the result JSON.
import fs from 'node:fs';
import { sleep } from './_pl.mjs';
import { chromium } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/playwright/index.mjs';

const [fullGid, twinGid, port, out] = process.argv.slice(2);
const res = { steps: [], errs: [], dumps: {} };
const step = (name, pass, ev = {}) => {
  res.steps.push({ name, pass, ...ev });
  console.log(name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(ev).slice(0, 700));
};
const scrub = s => (typeof s === 'string' ? s : JSON.stringify(s) ?? String(s)).slice(0, 500);

let L = null;
let curGid = null;
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
// Own boot (the shared launcher gives up after 90 s and never presses a key). The title screen waits for
// Space and the game takes about 100 s to reach ready on this server, so wait up to ~6 min and press Space
// every 12 s until the scene is ready. Then the same dismissals as the shared launcher, 20 fps throttle.
const boot = async gid => {
  curGid = gid;
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: EXEC });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', e => res.errs.push(String(e).slice(0, 300)));
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  const t0 = Date.now();
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    await sleep(3000);
    if (i % 4 === 3) await page.keyboard.press('Space').catch(() => {});
    ready = await page.evaluate(() => !!(window.gameScenario && window.rooms && window.__test && window.player?.body)).catch(() => false);
  }
  if (!ready) throw new Error(`game ${gid} not ready after ${Math.round((Date.now() - t0) / 1000)} s`);
  res.steps.push({ name: `boot-ready-${gid}`, pass: true, secs: Math.round((Date.now() - t0) / 1000) });
  await sleep(2500);
  for (let i = 0; i < 6; i++) {
    const st = await page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null);
    await page.evaluate(() => { try { window.phoneRinger?.close?.(); } catch (_) {} });
    if (st?.blockingUi) { await page.evaluate(b => window.__test.dismissBlockingUi(/tutorial/i.test((b.classes || '') + b.text) ? 'figure it out' : null), st.blockingUi).catch(() => {}); await sleep(700); continue; }
    if (st?.activeMinigame) { await page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(700); continue; }
    break;
  }
  await page.evaluate(() => { const o = document.getElementById('game-menu-overlay'); if (o?.classList.contains('visible')) o.querySelector('button')?.click(); });
  await sleep(500);
  await page.evaluate(f => window.__test.throttleFps(f), 20);
  L = { browser, page, out, shot: async n => { const f = `${out}/${n}.png`; await page.screenshot({ path: f }); return f; } };
};
const shot = n => L.shot(n).catch(() => null);
const bodyHas = s => L.page.evaluate(t => document.body.innerText.includes(t), s).catch(() => false);
const bodyText = () => L.page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ')).catch(() => '');
const which = () => L.page.evaluate(() => window.__test.minigame.which?.() ?? null).catch(() => null);
const wid = async () => { const w = await which(); return w && typeof w === 'object' ? w.id : (w ?? null); };
const tstate = () => L.page.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).catch(() => null);
const globalsSnap = () => L.page.evaluate(() => JSON.parse(JSON.stringify(window.gameState?.globalVariables ?? {}))).catch(() => ({}));
const dialogue = () => L.page.evaluate(() => window.__test.getState?.()?.dialogue ?? null).catch(() => null);
const clickText = t => L.page.evaluate(x => window.__test.minigame.clickText(x), t).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
const sleepMs = ms => sleep(ms);

const openKiosk = async () => {
  const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')).catch(e => ({ ok: false, error: String(e) }));
  await sleep(1500);
  return r;
};

// Clear whatever minigame is open (used before walking about, and before a reload check).
const closeAll = async () => {
  for (let i = 0; i < 6 && (await which()); i++) {
    await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    await sleep(900);
  }
};

// Close the Mission Brief notebook that reappears after every reload (intended engine behaviour).
const closeBrief = async () => {
  for (let i = 0; i < 6; i++) {
    const w = await wid();
    const st = await L.page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null);
    if (!w && !st?.blockingUi) return true;
    if (w === 'notes' || (w && /note/i.test(String(w)))) {
      const cont = await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && /^continue$/i.test(x.innerText.trim())); if (b) { b.click(); return true; } return false; }).catch(() => false);
      if (!cont) await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    } else if (st?.blockingUi) {
      await L.page.evaluate(b => window.__test.dismissBlockingUi(null), st.blockingUi).catch(() => {});
    } else {
      await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    }
    await sleep(900);
  }
  return !(await wid());
};
const stripCard = () => L.page.evaluate(() => document.body.innerText).catch(() => '');
// Inbox triage: press Start on the brief tab (messages exist only after that), return the brief text and the messages.
const triStart = async () => {
  const briefText = await L.page.evaluate(() => document.querySelector('.tri-brief')?.innerText.replace(/\n+/g, ' | ') ?? '').catch(() => '');
  const started = await clickSel('.tri-start');
  await sleep(1200);
  const msgs = (((await tstate())?.triage?.messages) ?? []).map(m => ({ id: m.id, kind: m.kind ?? null, subject: m.subject ?? null, who: m.who ?? null }));
  return { briefText, started, msgs };
};
const triSelect = async m => {
  await clickText(m.subject || m.who || m.id); await sleep(700);
  return (await tstate())?.triage?.selectedId === m.id;
};
const triConfirm = async () => {
  for (let i = 0; i < 3; i++) {
    const open = (await tstate())?.triage?.sheet?.open;
    if (!open) return true;
    await clickSel('.tri-confirm'); await sleep(800);
  }
  return !(await tstate())?.triage?.sheet?.open;
};
// Give one message a verdict ('trust' | 'report' | 'delete'); choice cards take their first option.
const triVerdict = async (m, verdict) => {
  const sel = await triSelect(m);
  if (await L.page.$('.tri-choice-option')) { await clickSel('.tri-choice-option'); await sleep(800); return { sel, how: 'choice' }; }
  const r = await clickSel(`.tri-verdict[data-verdict="${verdict}"]`);
  await sleep(700);
  const conf = await triConfirm();
  return { sel, click: r, confirmed: conf, answered: ((await tstate())?.triage?.messages ?? []).find(x => x.id === m.id)?.verdict ?? null };
};
// The "Before the debrief" gate (Look up / Carry on): Carry on continues straight into the debrief.
const carryOn = async () => {
  for (let i = 0; i < 20; i++) {
    const hit = await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && /^carry on$/i.test(x.innerText.trim())); if (b) { b.click(); return true; } return false; }).catch(() => false);
    if (hit) { await sleep(1200); return true; }
    await sleep(700);
  }
  return false;
};
// The "episode done" popup (Return to missions / Close) shows once the debrief is finished; Close it so the room is playable.
const closeEnd = async () => {
  for (let i = 0; i < 8; i++) {
    const hit = await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && /^close$/i.test(x.innerText.trim())); if (b) { b.click(); return true; } return false; }).catch(() => false);
    if (hit) { await sleep(900); return true; }
    await sleep(500);
  }
  return false;
};
const triNext = async () => { await clickSel('.tri-next', 1500); await sleep(600); };

// Relaunch and keep the same game; the world comes back without any minigame open.
const reload = async tag => {
  await sleep(2500); // let stateSync flush
  await L.browser.close();
  await boot(curGid);
  const whichBefore = await wid();
  const closed = await closeBrief();
  step(`reload-${tag}`, null, { whichBeforeClose: whichBefore, briefClosed: closed, whichAfterClose: await wid() });
};

// Click the runner's own buttons (sandbox choices, start, launch, continue, land) until `until()` holds.
const advance = async (until, max = 80) => {
  for (let i = 0; i < max; i++) {
    if (await until()) return true;
    const sbx = await L.page.$('.epr-sbx-confirm');
    if (sbx) {
      await L.page.click('.epr-sbx-option-label').catch(() => {});
      await sleep(300);
      await L.page.click('.epr-sbx-confirm').catch(() => {});
      await sleep(900);
      continue;
    }
    let clicked = false;
    for (const s of ['.epr-start', '.epr-launch', '.aw-continue', '.epr-pst-land']) {
      if (await L.page.$(s)) { await L.page.click(s).catch(() => {}); await sleep(900); clicked = true; break; }
    }
    if (!clicked) await sleep(700);
  }
  return await until();
};

// Board driver: the reply-board play scene. Picks a row, then an ask, submits, and follows each
// prompt through (send, see, next, finish). Returns the actions taken, so the report shows what was driven.
const driveBoard = async (max = 80) => {
  const acts = [];
  const pickedRows = new Set();
  const pickedAsks = new Set();
  const enabled = s => L.page.evaluate(sel => { const e = document.querySelector(sel); return !!e && e.offsetParent !== null && !e.disabled; }, s).catch(() => false);
  for (let i = 0; i < max; i++) {
    if ((await wid()) !== 'reply-board') return { ended: true, acts };
    if (await enabled('.rb-finish')) { await L.page.click('.rb-finish'); acts.push('finish'); await sleep(1500); continue; }
    if (await enabled('.rb-see')) { await L.page.click('.rb-see'); acts.push('see'); await sleep(700); continue; }
    if (await enabled('.rb-next')) { await L.page.click('.rb-next'); acts.push('next'); await sleep(700); continue; }
    if (await enabled('.rb-submit')) { await L.page.click('.rb-submit'); acts.push('submit'); await sleep(900); continue; }
    if (await enabled('.rb-send')) { await L.page.click('.rb-send'); acts.push('send'); await sleep(700); continue; }
    const row = await L.page.evaluate(skip => {
      const vis = e => e.offsetParent !== null;
      const r = [...document.querySelectorAll('.rb-option')].find(e => vis(e) && !skip.includes(e.dataset.slot));
      if (r) { r.click(); return r.dataset.slot; }
      return null;
    }, [...pickedRows]);
    if (row) { pickedRows.add(row); acts.push(`row:${row}`); await sleep(400); }
    const ask = await L.page.evaluate(skip => {
      const vis = e => e.offsetParent !== null;
      const a = [...document.querySelectorAll('.rb-ask')].find(e => vis(e) && !skip.includes(e.dataset.ask));
      if (a) { a.click(); return a.dataset.ask; }
      return null;
    }, [...pickedAsks]);
    if (ask) { pickedAsks.add(ask); acts.push(`ask:${ask}`); await sleep(400); }
    if (!row && !ask) { await sleep(800); acts.push('wait'); }
  }
  return { ended: false, acts };
};

// Talk to an NPC: walk over, open the conversation, take the first non-exit choice up to 8 times, then the exit.
const talk = async (npc, tag) => {
  const mv = await L.page.evaluate(id => window.__test.moveToNear(id), npc).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
  const it = await L.page.evaluate(id => window.__test.interact(id), npc).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
  await sleep(1200);
  const lines = [];
  let picks = 0;
  for (let k = 0; k < 60; k++) {
    const d = await dialogue();
    if (!d) break;
    if (d.text && lines[lines.length - 1]?.text !== String(d.text).slice(0, 400)) lines.push({ speaker: d.speaker ?? null, text: String(d.text).slice(0, 400) });
    if (d.awaitingChoice) {
      const opts = (d.choices || []).map(c => String(c.text ?? c.label ?? c));
      const exit = opts.findIndex(o => /^\d*\.?\s*Thanks/i.test(o));
      const other = opts.findIndex((o, idx) => idx !== exit);
      const pickIdx = (picks >= 8 || other < 0) ? exit : other;
      if (pickIdx < 0) break;
      const label = opts[pickIdx].replace(/^\d+\.\s*/, '').slice(0, 40);
      lines.push({ choice: label });
      await L.page.evaluate(p => window.__test.minigame.choose(p), '^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 30)).catch(() => {});
      picks++;
      await sleep(700);
    } else {
      await L.page.evaluate(() => window.__test.waitForDialogue?.({ timeoutMs: 4000 })).catch(() => {});
      await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
      await sleep(500);
    }
  }
  await closeAll();
  return { moveTo: mv?.ok ?? null, moveReason: mv?.reason ?? mv?.error ?? null, interact: it?.ok ?? null, interactReason: it?.reason ?? null, lines };
};


// ── r2 additions: concern form, triage, debrief, post-defend Anjali, twin ──
const quoteCheck = s => ({ straight: (s.match(/['"]/g) || []).length, curly: (s.match(/[‘’“”]/g) || []).length, straightSamples: (s.match(/.{0,25}['"].{0,25}/g) || []).slice(0, 4) });
const cfText = () => L.page.evaluate(() => ({
  feedback: [...document.querySelectorAll('.cf-feedback-line')].map(e => e.innerText.trim()),
  stage: (document.querySelector('.cf-root')?.innerText ?? '').replace(/\n+/g, ' | '),
})).catch(() => ({ feedback: [], stage: '' }));
const clickSel = (s, t = 4000) => L.page.click(s, { timeout: t }).then(() => true, e => String(e).slice(0, 160));
const chipClick = id => clickSel(`[data-chip="${id}"].cf-chip`);
const cfVisible = () => L.page.evaluate(() => !!document.querySelector('.cf-check')).catch(() => false);
const defendDoneKeys = async () => {
  const g = await globalsSnap();
  return Object.entries(g).filter(([k, v]) => v === true && /defend.*complete$/.test(k)).map(([k]) => k);
};
const stateKeys = async () => {
  const g = await globalsSnap();
  const pick = {};
  for (const [k, v] of Object.entries(g)) if (/kit_key_caught|kit_ca16|defend.*complete|episode_e16/.test(k)) pick[k] = v;
  return pick;
};
// Drive the concern form: Start, tick the chips, Check, read the feedback; optionally untick a verdict and Check again; then Done.
const runConcern = async (tag, facts, conclusions) => {
  const r = { tag, steps: {} };
  r.steps.start = await clickSel('.cf-start');
  await sleep(800);
  r.steps.picked = [];
  for (const id of [...facts, ...conclusions]) r.steps.picked.push([id, await chipClick(id)]);
  await sleep(500);
  r.steps.check1 = await clickSel('.cf-check');
  await sleep(900);
  const t1 = await cfText();
  r.feedbackWithVerdict = t1.feedback;
  r.stageAfterCheck1 = quoteCheck(t1.stage);
  r.feedbackQuotes1 = t1.feedback.map(quoteCheck);
  r.stageSnippet1 = t1.stage.slice(0, 700);
  await shot(`${tag}_cf_check1`);
  if (conclusions.length) {
    for (const id of conclusions) r.steps.untick = await chipClick(id);
    await sleep(500);
    r.steps.check2 = await clickSel('.cf-check');
    await sleep(900);
    const t2 = await cfText();
    r.feedbackFactsOnly = t2.feedback;
    r.feedbackQuotes2 = t2.feedback.map(quoteCheck);
    r.stageAfterCheck2 = quoteCheck(t2.stage);
  }
  r.steps.done = await clickSel('.cf-finish');
  r.stateAfter = (await tstate())?.concernForm ?? null;
  await sleep(1200);
  return r;
};

// ════════════════════════════════════════════════════════════════════════════
// FULL GAME
// ════════════════════════════════════════════════════════════════════════════
L = null;
await boot(fullGid);
const k0 = await openKiosk();
step('0-open-training-kiosk', k0?.ok !== false, { reply: scrub(k0) });

// Reply board (passes already; driven as before).
const onBoard = await advance(async () => (await wid()) === 'reply-board', 90);
const st1 = await tstate();
await shot('01_board_open');
step('1a-reply-board-after-flip', onBoard, { which: await wid(), replyBoard: st1?.replyBoard ?? null });
if (onBoard) {
  const drv = await driveBoard(90);
  await sleep(1500);
  const after = await wid();
  await shot('02_after_finish');
  step('1c-finish-moves-on', drv.ended && after !== 'reply-board', { acts: drv.acts.slice(-6), which: after });
}
await reload('after-finish');
const afterReload = await wid();
step('1d-reload-holds', afterReload !== 'reply-board' && afterReload !== 'notes', { which: afterReload, room: await L.page.evaluate(() => window.__test?.getState?.()?.room ?? null) });

// Reopen the kiosk to enter defend. (a) Concern form first: Start, facts plus a verdict chip, Check; untick the verdict, Check; Done.
await openKiosk();
const onConcern = await advance(async () => (await wid()) === 'concern-form' || (await cfVisible()), 60);
await shot('10_concern_before_start');
if (onConcern) {
  const cf = await runConcern('full', ['fc_offer_what', 'fc_offer_when', 'fc_offer_where'], ['cc_ross']);
  await shot('11_concern_after_done');
  const fbLine = cf.feedbackWithVerdict.join(' | ');
  const fbLine2 = (cf.feedbackFactsOnly || []).join(' | ');
  const quotesOk = cf.feedbackQuotes1.every(q => q.straight === 0) && (cf.feedbackQuotes2 || []).every(q => q.straight === 0);
  const curly = [...cf.feedbackQuotes1, ...(cf.feedbackQuotes2 || [])].reduce((n, q) => n + q.curly, 0);
  const stageClean = cf.stageAfterCheck1.straight === 0;
  res.dumps.concernForm = cf;
  step('2a-concern-form-feedback-no-straight-quotes', !!fbLine && quotesOk && stageClean,
    { feedbackWithVerdict: fbLine, feedbackFactsOnly: fbLine2, straightQuotesInFeedback: quotesOk ? 0 : 'see dumps.concernForm', curlyInFeedback: curly, stageQuotes: cf.stageAfterCheck1, doneClicked: cf.steps.done, picked: cf.steps.picked, stateAfter: cf.stateAfter });
} else {
  step('2a-concern-form-feedback-no-straight-quotes', false, { reason: 'concern form never opened', which: await wid() });
}

// (b) Triage opens after the form, on the brief tab. Press Start, then read the messages.
const inTriage = await advance(async () => (await wid()) === 'inbox-triage', 60);
const tsB = inTriage ? await triStart() : { briefText: '', started: null, msgs: [] };
const msgsB = tsB.msgs;
await shot('06_triage_open');
res.dumps.fullTriageBrief = tsB.briefText;
step('2b-triage-opens-after-form', inTriage && msgsB.length > 0, { which: await wid(), startClicked: tsB.started, count: msgsB.length, msgs: msgsB, briefText: tsB.briefText.slice(0, 500) });
const reuben = msgsB.find(m => /two minutes/i.test(m.subject || ''));
const offer = msgsB.find(m => m.id === 'e16_offer');
if (reuben) {
  const v = await triVerdict(reuben, 'trust');
  await shot('07_reuben_trust');
  const cardRaw = await stripCard();
  const i = cardRaw.indexOf('What this request was:');
  const card = i < 0 ? null : cardRaw.slice(i, i + 1200).replace(/\n+/g, ' | ');
  step('2c-reuben-review-card', i >= 0 && /two minutes/.test(card || ''), { verdictResult: v, tellsLabelShown: i >= 0, cardExcerpt: (card || '').slice(0, 600), rightCallShown: cardRaw.includes('Decline, and send him to the service desk') });
  await triNext();
} else {
  step('2c-reuben-review-card', false, { reason: 'no Reuben message', msgs: msgsB });
}
if (offer) {
  const v = await triVerdict(offer, 'delete');
  step('2d-offer-deleted', v.answered === 'delete', { label: offer.subject || offer.who, result: v });
  await triNext();
}

// (c) Finish the triage (Report for the rest), then find the debrief.
for (const m of msgsB) {
  if ((reuben && m.id === reuben.id) || (offer && m.id === offer.id)) continue;
  await triVerdict(m, 'report');
  await triNext();
}
await sleep(1000);
const tDone = await tstate();
step('3a-triage-verdicts-state', null, { answers: (tDone?.triage?.messages ?? []).map(m => [m.id, m.verdict]), step: tDone?.triage?.step ?? null, which: await wid() });
const carried = await carryOn();
const dbg = await advance(async () => /Stopped but not reported/.test(await bodyText()), 70);
await shot('08_debrief');
const dbText = await bodyText();
const stopM = dbText.match(/Stopped but not reported[^|]*/);
step('3c-stopped-not-reported-line', dbg && !!stopM && /: 1\b/.test(stopM[0]), { carriedOn: carried, line: stopM ? stopM[0] : null, expectedFor: 'offer deleted, not reported (n=1)', debriefHasStoppedNotReported: dbg });

// (d) After defend completes: Anjali talk, reload, Anjali talk again.
const defDone = await advance(async () => (await defendDoneKeys()).length > 0, 60);
const defKeys = await defendDoneKeys();
step('4-defend-complete-flag', defDone, { keys: defKeys });
await closeAll();
const endClosed = await closeEnd();
await closeAll();
const a1 = await talk('anjali_rao', 'talk1');
await shot('04_anjali_talk1_end');
const sign1 = a1.lines.filter(l => l.text && l.text.includes('one report warned everyone else')).length;
const g1 = await globalsSnap();
step('4a-anjali-talk1-signoff-once', sign1 === 1, { endPopupClosed: endClosed, signOffLines: sign1, offerSaidVar: g1.kit_ca16_offer_said ?? null, lines: a1.lines.slice(0, 20) });

await reload('before-talk2');
const gR = await globalsSnap();
step('4b-offer-said-persists-reload', gR.kit_ca16_offer_said === true, { kit_ca16_offer_said: gR.kit_ca16_offer_said ?? null, state: await stateKeys() });
await closeEnd();
await closeAll();
const a2 = await talk('anjali_rao', 'talk2');
await shot('05_anjali_talk2_end');
const sign2 = a2.lines.filter(l => l.text && l.text.includes('one report warned everyone else')).length;
step('4c-anjali-talk2-no-repeat', sign2 === 0 && a2.lines.some(l => l.text), { interact: a2.interact, interactReason: a2.interactReason, moveReason: a2.moveReason, which: await wid(), signOffLinesTalk2: sign2, lines: a2.lines.slice(0, 20) });

fs.writeFileSync(`${out}/ca16_full_result.json`, JSON.stringify({ res, lines: { anjali1: a1.lines, anjali2: a2.lines } }, null, 1));
await L.browser.close();
console.log('FULL DONE errs', JSON.stringify(res.errs).slice(0, 400));

// ════════════════════════════════════════════════════════════════════════════
// TWIN GAME
// ════════════════════════════════════════════════════════════════════════════
if (process.env.SKIP_TWIN) process.exit(0);
await boot(twinGid);
await closeBrief();
await openKiosk();
await advance(async () => (await wid()) === 'concern-form' || (await wid()) === 'inbox-triage' || (await cfVisible()), 60);
if ((await wid()) === 'concern-form' || (await cfVisible())) {
  const cfT = await runConcern('twin', ['fc_offer_what', 'fc_offer_when', 'fc_offer_where'], []);
  res.dumps.twinConcern = cfT;
}
const tw = await advance(async () => (await wid()) === 'inbox-triage', 60);
const tsT = tw ? await triStart() : { briefText: '', started: null, msgs: [] };
const twMsgs = tsT.msgs;
await shot('20_twin_triage');
const briefCount = (tsT.briefText.match(/(\d+)\s+messages?/) || [])[1] ?? null;
step('6a-twin-boots-inbox-shows', tw && twMsgs.length > 0, { which: await wid(), startClicked: tsT.started, count: twMsgs.length, msgs: twMsgs, briefText: tsT.briefText.slice(0, 500), briefCount });
const twReuben = twMsgs.find(m => /two minutes/i.test(m.subject || ''));
if (twReuben) { await triVerdict(twReuben, 'trust'); await triNext(); }
for (const m of twMsgs) {
  if (twReuben && m.id === twReuben.id) continue;
  await triVerdict(m, m.id === 'e16_offer' ? 'delete' : 'report'); await triNext();
}
await sleep(1000);
const twCarried = await carryOn();
const twDeb = await advance(async () => /Stopped but not reported/.test(await bodyText()), 60);
res.dumps.twinDebriefStopped = (await bodyText()).match(/Stopped but not reported[^|]*/)?.[0] ?? null;
const twDef = await advance(async () => (await defendDoneKeys()).length > 0, 70);
await shot('21_twin_after_triage');
step('6b-twin-defend-complete', twDef, { keys: await defendDoneKeys(), state: await stateKeys() });
await closeAll();
await closeEnd();
await closeAll();
const tAnj = await talk('anjali_rao', 'twin');
await shot('22_twin_anjali');
const twinHit = tAnj.lines.some(l => l.text && l.text.includes('Even two minutes on your login'));
step('6c-twin-anjali-two-minutes-line', twinHit, { interact: tAnj.interact, interactReason: tAnj.interactReason, moveTo: tAnj.moveTo, moveReason: tAnj.moveReason, twinDebriefStopped: res.dumps.twinDebriefStopped, state: await stateKeys(), lines: tAnj.lines.slice(0, 20) });

fs.writeFileSync(`${out}/ca16_twin_result.json`, JSON.stringify({ res: { steps: res.steps.filter(s => s.name.startsWith('6')), dumps: res.dumps }, lines: tAnj.lines }, null, 1));
await L.browser.close();
console.log('TWIN DONE');
