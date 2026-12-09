// Live proof (CA0 ca07, R1209 F2/F3): a click on a stale choice after the beat lapsed leaves kit_ca07_call_choice 'silent';
// an in-time answer still sets it; the objectives panel shows the call task once, with the new title.
// Seed the game as in ca07-held-ask-proof.mjs, then:  node ca07-late-click-proof.mjs <gameId> <port> <outDir> <late|intime>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, mode] = process.argv.slice(2);
const L = await launch(gid, port, out);
const G = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables || {}; return { out: g.kit_ca07_out, asked: g.kit_ca07_asked, done: g.kit_ca07_done, choice: g.kit_ca07_call_choice }; });
const T0 = Date.now(); const el = () => Math.round((Date.now() - T0) / 1000);
let fails = 0; const step = (n, ok, o = {}) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', `[t+${el()}s]`, n, JSON.stringify(o).slice(0, 500)); };
const panel = () => L.page.evaluate(() => [...document.querySelectorAll('.objectives-panel .objective-aim, .objectives-panel .aim-item, .objectives-panel [class*=aim]')].length && ({
  tasks: [...document.querySelectorAll('.objectives-panel .task-title')].map(e => ({ t: e.textContent.trim(), cls: e.closest('[class*=task-]')?.className })),
  aims: [...document.querySelectorAll('.objectives-panel .aim-title')].map(e => e.textContent.trim()) })).catch(() => null);
const btns = () => L.page.evaluate(() => [...document.querySelectorAll('.person-chat-choice-button')].map(b => b.textContent.trim()));
try {
  await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(2500);
  const b = await L.page.waitForSelector('.epr-look-up', { timeout: 15000 }); await b.click(); await sleep(1500);
  await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
  let asked = false; for (let i = 0; i < 90 && !asked; i++) { await sleep(500); if ((await G()).asked === true) asked = true; }
  step('Graham asked', asked, await G());
  const pa = await panel(); console.log('PANEL before:', JSON.stringify(pa));
  await L.page.evaluate(() => window.__test.interact('kit_graham_whitfield')).catch(() => {}); await sleep(2500);
  let bl = await btns(); for (let i = 0; i < 20 && bl.length < 3; i++) { await sleep(500); bl = await btns(); } step('chat open with the 3 choices', bl.length === 3, bl);
  step('ink wrote asked on entry', (await G()).choice === 'asked', await G());
  await L.shot('01_chat_open');
  if (mode === 'intime') {
    await L.page.evaluate(() => [...document.querySelectorAll('.person-chat-choice-button')][0].click()); await sleep(2500);
    const g = await G(); step('in-time answer sets ringback', g.choice === 'ringback', g);
    await L.shot('02_after_answer');
  } else {
    let done = false; for (let i = 0; i < 200 && !done; i++) { await sleep(1000); const g = await G(); if (g.done === true) done = true; }
    let g = await G(); step('silence ended the beat: silent and done', done && g.choice === 'silent', g);
    const bl2 = await btns(); step('stale choices still on screen', bl2.length === 3, bl2);
    await L.shot('02_after_silence');
    await L.page.evaluate(() => [...document.querySelectorAll('.person-chat-choice-button')][1].click()); await sleep(2500);
    g = await G(); step('late click (Go ahead / pay) leaves silent', g.choice === 'silent', g);
    await L.shot('03_after_late_click');
    const txt = await L.page.evaluate(() => document.querySelector('.person-chat-container, .person-chat-minigame')?.innerText?.slice(0, 300) || null).catch(() => null);
    console.log('chat text after late click:', JSON.stringify(txt));
  }
  await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(1500);
  const p2 = await panel(); console.log('PANEL after:', JSON.stringify(p2));
  const rows = await L.page.evaluate(() => [...document.querySelectorAll('.objectives-panel *')].filter(e => e.children.length === 0 && /Graham|call out|listen in/i.test(e.textContent)).map(e => ({ cls: e.className, t: e.textContent.trim().slice(0, 120) })));
  console.log('PANEL rows mentioning call:', JSON.stringify(rows));
  const taskRows = rows.filter(r => /task-title/.test(r.cls) && /Graham Whitfield's desk/.test(r.t));
  step('task row appears once, new title', taskRows.length === 1 && /listen in/.test(taskRows[0].t) && !/sends you out/.test(taskRows[0].t), taskRows);
  L.save('result.json', { fails, errs: L.errs });
} catch (e) { fails++; console.log('ERROR', String(e).slice(0, 400)); }
console.log('FAILS', fails);
await L.browser.close();
