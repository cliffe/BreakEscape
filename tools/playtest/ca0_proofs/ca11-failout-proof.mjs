// Live proof of ca11 FULL fail-out: f = three failed rings, s = one failed ring then Stop calling, x = X after one ring then reopen and continue.
//   node ca11-failout-proof.mjs <f|s|x> <gameId> <port> <outDir>
// (header of ca11-wiring-proof.mjs reused)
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


const flipText = async () => ({ text: await txt(), btns: await btns(), g: await G() });
const failRing = async () => { await click('[data-key="row-0"]'); await click('.smk-ring'); };
if (part === 'f' || part === 's') {
  await openKiosk(); await click('.epr-start'); await click('.epr-launch'); await shot('00_scene');
  await failRing(); await shot('01_ring1'); step('ring1', { st: await tstate().then(s => s?.sheetMarker), btns: await btns() });
  if (part === 'f') {
    for (let i = 2; i <= 6; i++) {
      const s = await tstate().then(s => s?.sheetMarker);
      if (s?.status && s.status !== 'active') break;
      if (!(await L.page.$('.smk-ring'))) break;
      await failRing(); await shot(`0${i}_ring${i}`); step('ring' + i, { st: (await tstate())?.sheetMarker });
    }
  } else { await click('.smk-stop'); await shot('02_stopped'); step('stopped', { st: (await tstate())?.sheetMarker }); }
  step('over', { st: (await tstate())?.sheetMarker, text: await txt(), btns: await btns() }); await shot('05_over');
  await click('.smk-finish'); await sleep(1500);
  step('after-finish', await flipText()); await shot('06_flip_missed');
  const cp = await L.page.evaluate(() => (document.body.innerText.match(/missed|didn.t land|did not land/i) || [null])[0]);
  step('flip-missed-marker', { cp });
  const before = await G(); const postsBefore = L.posts.length;
  await reload('flip');
  await openKiosk(); await sleep(800);
  const after = await flipText(); step('kiosk-after-reload', after); await shot('07_flip_after_reload');
  step('state-holds', { sameGlobals: JSON.stringify(before) === JSON.stringify(after.g), noRing: !(await L.page.$('.smk-ring')), noPlayStageLaunch: !after.btns.some(b => /launch/i.test(b)) });
}
if (part === 'x') {
  await openKiosk(); await click('.epr-start'); await click('.epr-launch');
  await failRing(); step('ring1', { st: (await tstate())?.sheetMarker }); await shot('01_ring1');
  const g0 = await G();
  await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(1200);
  step('after-x', { which: await cWhich(), g: await G(), same: JSON.stringify(g0) === JSON.stringify(await G()) }); await shot('02_after_x');
  await openKiosk(); step('reopen', { text: await txt(), btns: await btns() }); await shot('03_reopen');
  const launched = await click('.epr-launch').then(() => true).catch(() => false);
  step('relaunch', { launched, st: (await tstate())?.sheetMarker, text: await txt() }); await shot('04_relaunch');
  // continue: right details this time
  await click('[data-key="row-0"]');
  for (const k of ['payrollNumber', 'dob', 'postcode']) await click(`[data-key="cell-${k}"]`);
  await click('.smk-ring'); step('landed', { st: (await tstate())?.sheetMarker }); await shot('05_landed');
  await click('.smk-finish'); await sleep(1500); step('after-finish', await flipText()); await shot('06_flip');
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`${part}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
