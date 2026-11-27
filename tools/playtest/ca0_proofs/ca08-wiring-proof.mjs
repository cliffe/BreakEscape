// Live proof of ca08's wiring (play stage, quiet hour, both globals, reload, Anjali, rehearsal kiosk, debrief sentence).
//   game: tools/playtest/new-game.sh ca08_after_the_click (fresh; no rows added)
//   node ca08-wiring-proof.mjs <part> <gameId> <port> <outDir>   part = play | rest (rest reopens a game that finished play)
import { launch, sleep } from './_pl.mjs';
const [part, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { part, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 600)); };
const G = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables ?? {}; return Object.fromEntries(Object.entries(g).filter(([k]) => /ca08|kit_|first_hour|episode/i.test(k))); });
const btns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim()).filter(Boolean).slice(0, 30));
const txt = () => L.page.evaluate(() => (document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 900));
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(500); };
const shot = (n) => L.shot(`${part}_${n}`);
const openKiosk = async () => { const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); step('reload-' + tag, await G()); };
if (part === 'play') {
  await openKiosk(); step('brief', { btns: await btns() }); await shot('00_brief');
  await click('.epr-start'); step('play-panel', { text: await txt() }); await shot('01_play_panel');
  await click('.epr-launch'); await sleep(600);
  step('scene', { badge: await L.page.evaluate(() => !!document.querySelector('.epr-tc-badge img.epr-tc-avatar')), btns: await btns() }); await shot('02_hour_open');
  for (const id of ['read', 'rule', 'copy', 'reply', 'reset', 'phone']) { await click(`[data-action="${id}"]`); if (id === 'copy') await shot('03_mid_hour'); }
  await shot('04_count'); step('count', { g: await G(), btns: await btns() });
  await click('.epr-tc-take'); await sleep(800); await shot('05_seat');
  await click('[data-mode="tell"]'); await sleep(1800); await shot('06_replay_tell');
  step('before-continue', await G());
  await click('.epr-tc-continue'); await sleep(1800);
  step('after-continue', { g: await G(), text: await txt() }); await shot('07_after_continue');
  await reload('after-continue');
  await openKiosk(); step('kiosk-after-reload', { text: await txt() }); await shot('08_kiosk_after_reload');
}
if (part === 'rest') {
  const mg = () => L.page.evaluate(() => { const m = window.MinigameFramework?.currentMinigame; return { cls: m?.constructor?.name, active: window.__test.getState?.()?.activeMinigame ?? null }; });
  await openKiosk(); step('kiosk', { text: await txt() }); await shot('00_kiosk');
  const who = process.env.WHO || 'kiosk';
  if (who === 'kiosk') { await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && /^look up/i.test(b.innerText)); b?.click(); }); }
  else { await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose?.()); await sleep(900); const r = await L.page.evaluate(() => window.__test.interact('anjali_rao')); step('interact-anjali', r); }
  await sleep(2500);
  step('after-open', { mg: await mg(), text: await txt() }); await shot('01_after_open');
  const dlg = () => L.page.evaluate(() => { const d = window.__test.getState?.()?.dialogue ?? null; return d ? { speaker: d.speaker ?? null, text: String(d.text ?? d.currentText ?? '').slice(0, 260), choices: (d.choices ?? []).map(c => c.text ?? c.label ?? String(c)) } : null; }).catch(() => null);
  for (let i = 0; i < 24; i++) {
    await L.page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 5000 })).catch(() => {});
    const d = await dlg(); step('line' + i, d); if (i % 5 === 0) await shot('02_chat_' + i);
    if (!d) break;
    if (d.choices?.length) { const r = await L.page.evaluate((t) => window.__test.minigame.clickText(t), d.choices[0]).catch(() => null); step('pick', { t: d.choices[0], r: JSON.stringify(r).slice(0, 80) }); }
    else await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
    await sleep(700);
  }
  await sleep(9000); step('after-chat-wait', { mg: await mg(), text: await txt() }); await shot('03_after_wait');
  step('end', { mg: await mg(), g: await G(), text: await txt() }); await shot('03_end');
}
if (part === 'defend') {
  await openKiosk(); step('kiosk', { text: await txt(), btns: await btns() }); await shot('00_kiosk');
  for (const re of ['^carry on', '^continue', '^start', '^go on|^begin|^open']) { const ok = await L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(r, 'i').test(b.innerText)); if (!b) return false; b.click(); return true; }, re); step('press ' + re, { ok }); await sleep(900); step('now', { text: (await txt()).slice(0, 300), btns: await btns() }); }
  await shot('01_defend_or_flip');
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`${part}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
