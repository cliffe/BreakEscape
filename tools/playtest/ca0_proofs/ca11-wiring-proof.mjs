// Live proof of ca11's full episode wiring (brief, notepad play stage, X, reload, flip, defend) on the REAL path.
//   game: tools/playtest/new-game.sh ca11_misdirected_data (fresh)
//   node ca11-wiring-proof.mjs <part> <gameId> <port> <outDir>   part = a (brief..flip) | b (defend onward)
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
const clickBtn = async (re) => { const ok = await L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(r, 'i').test((b.innerText || '').trim())); if (b) { b.click(); return (b.innerText || '').trim(); } return null; }, re); await sleep(900); return ok; };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); step('reload-' + tag, await G()); };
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
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`${part}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
