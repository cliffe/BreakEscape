// Live proof of the ca08 TWIN (ca08_after_the_click_defend): Verify on the client reply sets kit_key_caught and Anjali's sign-off says the caught line; the new stranger's-side concept card.
//   node ca08-twin-verify-proof.mjs v <twinGameId> <port> <outDir>
//   game: tools/playtest/new-game.sh ca08_after_the_click_defend (fresh)
//   node ca11-wiring-proof.mjs <part> <gameId> <port> <outDir>   part = a (brief..flip) | b (defend onward) | c (forward reported) | d (neither reported) | e (forward not reported, Payroll notice reported) | v (forward not reported, Payroll notice VERIFIED: also sets kit_ca11_payroll_caught)
import { launch, sleep } from './_pl.mjs';
const [part, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { part, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 900)); };
const G = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables ?? {}; return Object.fromEntries(Object.entries(g).filter(([k]) => /ca08|kit_|episode_e8/i.test(k)).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v).slice(0, 160) : v])); });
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



await hook();
if (part === 'v') {
await openKiosk(); step('1-kiosk', { text: (await txt()).slice(0, 500), btns: await btns() }); await shot('00_kiosk');
for (let i = 0; i < 6; i++) { if (await L.page.$('.tri-start')) break; const ok = await clickBtn('^(continue|open the inbox|start|carry on)$'); if (!ok) break; await sleep(800); }
await L.page.click('.tri-start', { timeout: 8000 }).catch(() => {}); await sleep(1200);
const t0 = await tstate();
const msgs = (t0?.triage?.messages ?? []).map(m => ({ id: m.id, subject: m.subject ?? null }));
const plan = [];
for (const m of msgs) {
  const vd = /expiry|docs/.test(m.id) ? 'Trust' : m.id === 'e8b_client_reply' ? 'Verify' : 'Report';
  const sub = await clickText(m.subject ?? m.id); await sleep(600);
  await L.page.click(`.tri-verdict[data-verdict="${vd.toLowerCase()}"]`, { timeout: 4000 }).catch(() => {});
  await sleep(700);
  const ticked = await L.page.evaluate(() => { const c = document.querySelector('.tri-chips input[type=checkbox]'); if (c) { c.click(); return true; } return false; }).catch(() => false);
  for (let i = 0; i < 3 && await L.page.$('.tri-confirm'); i++) { await L.page.click('.tri-confirm').catch(() => {}); await sleep(800); }
  const after = ((await tstate())?.triage?.messages ?? []).find(x => x.id === m.id)?.verdict ?? null;
  plan.push({ id: m.id, verdict: vd, subjectOk: sub?.ok ?? sub, ticked, answered: after });
  if (await L.page.$('.tri-next')) { await L.page.click('.tri-next').catch(() => {}); await sleep(600); }
}
step('2-inbox', { plan }); await shot('01_inbox_after');
let cardShot = false; const CARD = "The same inbox, from the stranger's side";
const seeCard = async (tag) => { if (cardShot) return; const t = await L.page.evaluate(() => document.body.innerText); if (!t.includes(CARD)) return; cardShot = true; step('3c-concept-card', { tag, snippet: t.slice(t.indexOf(CARD), t.indexOf(CARD) + 800) }); await L.page.evaluate((c) => { const e = [...document.querySelectorAll('body *')].find(x => x.children.length === 0 && (x.textContent || '').trim() === c); e?.scrollIntoView({ block: 'center' }); }, CARD); await sleep(500); await shot('02c_concept_card'); };
for (let k = 0; k < 14; k++) { await seeCard('pre' + k); const ok = await clickBtn('^(finish|see result|see the result|next|continue|look up|carry on|more)'); await sleep(900); await seeCard('post' + k); if (!ok) break; }
step('3-after-finish', { g: await G(), cardShot }); await shot('03_end');
}
// Part w: the game is already finished (part v). Reopen the kiosk, read the debrief again for the concept cards, then talk to Anjali.
if (part === 'w') {
  await openKiosk(); step('w1-kiosk', { text: (await txt()).slice(0, 300), btns: await btns() });
  await clickBtn('^read the debrief again'); await sleep(1200); await shot('w00_debrief');
  let found = false;
  for (let k = 0; k < 16 && !found; k++) {
    const t = await L.page.evaluate(() => document.body.innerText);
    if (t.includes("The same inbox, from the stranger's side")) { found = true; step('w2-concept-card', { snippet: t.slice(t.indexOf("The same inbox"), t.indexOf("The same inbox") + 800) }); await L.page.evaluate(() => { const e = [...document.querySelectorAll('body *')].find(x => x.children.length === 0 && /^The same inbox, from the stranger's side$/.test((x.textContent || '').trim())); e?.scrollIntoView({ block: 'center' }); }); await sleep(600); await shot('w01_concept_card'); break; }
    if (!(await clickBtn('^(next|continue|see more|more)'))) await sleep(500);
  }
  if (!found) { step('w2-card-missing', { text: (await txt()).slice(0, 1200), btns: await btns() }); await shot('w01_missing'); }
  for (let k = 0; k < 8; k++) { if (await clickBtn('^close$')) break; await sleep(700); }
  await cClose();
  const near = await L.page.evaluate(() => window.__test.moveToNear('anjali_rao')).catch(e => String(e).slice(0, 200)); step('w3-move', { near });
  const a = await cTalk('anjali_rao'); await shot('w02_anjali');
  const al = a.lines.map(l => l.text || '').join(' ');
  step('w4-anjali', { interact: a.interact, caughtLine: /You reported that client reply fast/.test(al), unreportedLine: /Unreported, the account stays open/.test(al), lines: a.lines.slice(0, 8) });
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`${part}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
