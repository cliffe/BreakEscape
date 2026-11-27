// Live proof for the ca16 wiring (insider risk) on the REAL path: bootstrap, server sync, reload.
//   full game: tools/playtest/new-game.sh ca16_insider_risk        (fresh game each run)
//   twin game: tools/playtest/new-game.sh ca16_insider_risk_defend (fresh game each run)
//   node ca16-wiring-proof.mjs <fullGid> <twinGid> <port> <outDir>
// Full: board after flip ("Their seat") -> Finish -> reload -> Anjali talk 1 -> reload -> Anjali talk 2
//       -> triage (Reuben = Trust, the phish offer = Delete, the rest = Report) -> concern form -> debrief.
// Twin: triage (Reuben = Trust) -> Anjali talk -> boot check.
// Every step records what happened and the run carries on. Errors and state go in the result JSON.
import fs from 'node:fs';
import { launch, sleep } from './_pl.mjs';

const [fullGid, twinGid, port, out] = process.argv.slice(2);
const res = { steps: [], errs: [], dumps: {} };
const step = (name, pass, ev = {}) => {
  res.steps.push({ name, pass, ...ev });
  console.log(name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(ev).slice(0, 700));
};
const scrub = s => (typeof s === 'string' ? s : JSON.stringify(s) ?? String(s)).slice(0, 500);

let L = null;
let curGid = null;
const boot = async gid => { curGid = gid; L = await launch(gid, port, out); L.page.on('pageerror', e => res.errs.push(String(e).slice(0, 300))); };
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

// Relaunch and keep the same game; the world comes back without any minigame open.
const reload = async tag => {
  await sleep(2500); // let stateSync flush
  await L.browser.close();
  await boot(curGid);
  step(`reload-${tag}`, null, { which: await wid(), episode: (await tstate())?.episode ?? null });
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
    if (d.text) lines.push({ speaker: d.speaker ?? null, text: String(d.text).slice(0, 400) });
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
  return { moveTo: mv?.ok ?? null, interact: it?.ok ?? null, interactReason: it?.reason ?? null, lines };
};

// ════════════════════════════════════════════════════════════════════════════
// FULL GAME
// ════════════════════════════════════════════════════════════════════════════
L = null;
await boot(fullGid);
const k0 = await openKiosk();
step('0-open-training-kiosk', k0?.ok !== false, { reply: scrub(k0) });

// Step 1: the reply board opens after the flip, with the "Their seat" step label.
const onBoard = await advance(async () => (await wid()) === 'reply-board', 90);
const label = await bodyHas('Their seat');
const st1 = await tstate();
await shot('01_board_open');
step('1a-reply-board-after-flip', onBoard, { which: await wid(), episode: st1?.episode ?? null, replyBoard: st1?.replyBoard ?? null });
step('1b-step-label-their-seat', label, { label });

if (onBoard) {
  const drv = await driveBoard(90);
  await sleep(1500);
  const after = await wid();
  const st2 = await tstate();
  await shot('02_after_finish');
  step('1c-finish-moves-on', drv.ended && after !== 'reply-board', { acts: drv.acts.slice(-14), actsCount: drv.acts.length, which: after, episode: st2?.episode ?? null });
}

// Reload holds: the board must not come back.
await reload('after-finish');
await sleep(1500);
const afterReload = await wid();
const stR = await tstate();
step('1d-reload-holds', afterReload !== 'reply-board', { which: afterReload, episode: stR?.episode ?? null, room: await L.page.evaluate(() => window.__test?.getState?.()?.room ?? null) });
await shot('03_after_reload');

// Step 4: Anjali, talk 1 after the play stage.
const a1 = await talk('anjali_rao', 'talk1');
await shot('04_anjali_talk1_end');
const g1 = await globalsSnap();
const signOff = 'And that offer: one of them told us. That\'s all it took.';
const saw1 = a1.lines.filter(l => l.text && l.text.includes('one of them told us')).length;
step('4a-anjali-talk1-signoff', null, { interact: a1.interact, interactReason: a1.interactReason, signOffLines: saw1, offerSaidVar: g1.kit_ca16_offer_said ?? null, lines: a1.lines.slice(0, 30) });

await reload('before-talk2');
const a2 = await talk('anjali_rao', 'talk2');
await shot('05_anjali_talk2_end');
const saw2 = a2.lines.filter(l => l.text && l.text.includes('one of them told us')).length;
step('4b-anjali-talk2-no-repeat', saw2 === 0, { signOffLinesTalk2: saw2, interact: a2.interact, interactReason: a2.interactReason, lines: a2.lines.slice(0, 30) });

// Step 2 and 3: triage (defend stage). Open the kiosk and get to the inbox.
await openKiosk();
const inTriage = await advance(async () => (await wid()) === 'inbox-triage', 60);
const t0 = await tstate();
await shot('06_triage_open');
const msgs0 = (t0?.messages ?? []).map(m => ({ id: m.id, subject: m.subject }));
step('2a-inbox-shows', inTriage && msgs0.length > 0, { which: await wid(), count: msgs0.length, msgs: msgs0 });

// Reuben item: wrong verdict (Trust).
const reuben = msgs0.find(m => /two minutes/i.test(m.subject || ''));
if (reuben) {
  await clickText(reuben.subject); await sleep(700);
  const tr = await clickText('Trust'); await sleep(1200);
  await shot('07_reuben_trust');
  const body = await bodyText();
  const rightCall = 'Decline, and send him to the service desk';
  const tellsOk = body.includes('What this request was:');
  step('2b-reuben-wrong-verdict-card', body.includes(rightCall), { clickTrust: tr?.ok ?? tr, rightCallShown: body.includes(rightCall), tellsHeadingUsesTellsLabel: tellsOk, reubenSaysTwoMinutes: body.includes('two minutes') });
} else {
  step('2b-reuben-wrong-verdict-card', false, { reason: 'no Reuben message in triage state', msgs: msgs0 });
}

// Step 3: the phish offer is stopped (Delete) and not reported. Everything else is Report, except Reuben (Trust, above).
const tNow = await tstate();
const pending = (tNow?.messages ?? []).filter(m => !(tNow?.triage?.answered && m.answered));
const verdicts = [];
for (const m of msgs0) {
  if (reuben && m.id === reuben.id) continue;
  const isOffer = /offer|interested|remote access|25%/i.test(String(m.subject || '')) || /offer/i.test(String(m.id || ''));
  await clickText(m.subject); await sleep(600);
  const v = await clickText(isOffer ? 'Delete' : 'Report');
  verdicts.push({ id: m.id, isOffer, ok: v?.ok ?? v });
  await sleep(700);
}
await sleep(1200);
await shot('08_triage_done');
step('3a-stopped-not-reported-stop', null, { verdicts, which: await wid(), triage: (await tstate())?.triage ?? null });
// Concern form and debrief: let the runner step forward.
const afterTriage = await advance(async () => { const w = await wid(); return w !== 'inbox-triage' && w !== null; }, 40);
await shot('09_after_triage');
const w9 = await wid();
step('5-concern-form-open', w9 === 'concern-form' || w9 === 'concern', { which: w9, afterTriage, concern: (await tstate())?.concernForm ? { factChips: (await tstate()).concernForm.factChips?.length, conclusions: (await tstate()).concernForm.conclusionChips } : null });
res.dumps.concernButtons = await L.page.evaluate(() => [...document.querySelectorAll('button,[data-chip],[data-id],[class*=cf-]')].filter(e => e.offsetParent).map(e => (e.className?.baseVal ?? e.className) + ' :: ' + (e.innerText || '').trim().slice(0, 60) + ' :: ' + (e.dataset ? JSON.stringify(e.dataset).slice(0, 80) : '')).slice(0, 80)).catch(() => []);
await shot('10_concern_form');

fs.writeFileSync(`${out}/ca16_full_result.json`, JSON.stringify({ res, lines: { anjali1: a1.lines, anjali2: a2.lines } }, null, 1));
await L.browser.close();
console.log('FULL DONE errs', JSON.stringify(res.errs).slice(0, 400));

// ════════════════════════════════════════════════════════════════════════════
// TWIN GAME
// ════════════════════════════════════════════════════════════════════════════
await boot(twinGid);
await openKiosk();
const tw = await advance(async () => (await wid()) === 'inbox-triage', 60);
const twMsgs = ((await tstate())?.messages ?? []).map(m => ({ id: m.id, subject: m.subject }));
await shot('20_twin_triage');
step('6a-twin-boots-inbox-shows', tw && twMsgs.length > 0, { which: await wid(), count: twMsgs.length, msgs: twMsgs });
const twReuben = twMsgs.find(m => /two minutes/i.test(m.subject || ''));
if (twReuben) {
  await clickText(twReuben.subject); await sleep(600);
  await clickText('Trust'); await sleep(1000);
}
// Finish the twin triage: Report for the rest, then talk to Anjali.
for (const m of twMsgs) {
  if (twReuben && m.id === twReuben.id) continue;
  await clickText(m.subject); await sleep(500);
  await clickText('Report'); await sleep(600);
}
await sleep(1200);
await closeAll();
await shot('21_twin_after_triage');
const tAnj = await talk('anjali_rao', 'twin');
await shot('22_twin_anjali');
const twinHit = tAnj.lines.some(l => l.text && l.text.includes('Even two minutes on your login'));
step('6b-twin-anjali-two-minutes-line', twinHit, { interact: tAnj.interact, lines: tAnj.lines.slice(0, 30) });

fs.writeFileSync(`${out}/ca16_twin_result.json`, JSON.stringify({ res: { steps: res.steps.filter(s => s.name.startsWith('6')) }, lines: tAnj.lines }, null, 1));
await L.browser.close();
console.log('TWIN DONE');
