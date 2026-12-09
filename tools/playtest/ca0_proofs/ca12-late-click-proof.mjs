// Live proof (CA0 ca12, LATECLICK_R1 M1): Camila's door question is left open; the 150 s kit_ca12_done timer fires; a click on
// "Of course, go on through." must not write letin (before the fix nothing lapsed "asked" while her chat was open).
// Game: tools/playtest/new-game.sh ca12_visitor_tailgater --set 'episode_e12_visitor_tailgater_state={"done":["brief","osint","write","flip","defend"]}'
//   --set episode_e12_visitor_tailgater_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e12_visitor_tailgater_defend_percent=60
//   --set kit_quiet=true --set ca12_world_on=true --set ca12_runner_go=true
//   node ca12-late-click-proof.mjs <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const G = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables || {}; return { out: g.kit_ca12_out, there: g.kit_ca12_visitor_there, done: g.kit_ca12_done, choice: g.kit_ca12_door_choice }; });
const btns = () => L.page.evaluate(() => [...document.querySelectorAll('.person-chat-choice-button')].map(b => b.textContent.trim()));
const T0 = Date.now(); const el = () => Math.round((Date.now() - T0) / 1000);
let fails = 0; const step = (n, ok, o = {}) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', `[t+${el()}s]`, n, JSON.stringify(o).slice(0, 500)); };
try {
  await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(2500);
  const b = await L.page.waitForSelector('.epr-look-up', { timeout: 15000 }); await b.click(); await sleep(1500);
  await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
  let there = false; for (let i = 0; i < 280 && !there; i++) { await sleep(500); if ((await G()).there === true) there = true; }
  step('Camila at the door (visitor_there)', there, await G());
  await sleep(500);
  await L.page.evaluate(() => window.__test.interact('kit_camila_ospina')).catch(() => {}); await sleep(2500);
  let bl = await btns(); for (let i = 0; i < 20 && bl.length < 3; i++) { await sleep(500); bl = await btns(); }
  step('chat open with 3 choices', bl.length === 3, bl);
  step('ink wrote asked', (await G()).choice === 'asked', await G());
  await L.shot('01_chat_open');
  let done = false; for (let i = 0; i < 200 && !done; i++) { await sleep(1000); if ((await G()).done === true) done = true; }
  let g = await G(); step('150 s timer set done; choice still asked', done && g.choice === 'asked', g);
  const bl2 = await btns(); step('stale choices still on screen', bl2.length === 3, bl2);
  await L.page.evaluate(() => [...document.querySelectorAll('.person-chat-choice-button')].find(b => /go on through/.test(b.textContent)).click()); await sleep(2500);
  g = await G(); step('late click on "go on through" does not write letin', g.choice === 'asked', g);
  await L.shot('02_after_late_click');
  console.log('chat text:', JSON.stringify(await L.page.evaluate(() => document.querySelector('.person-chat-container, .person-chat-minigame')?.innerText?.slice(0, 300) || null).catch(() => null)));
  L.save('result.json', { fails, errs: L.errs });
} catch (e) { fails++; console.log('ERROR', String(e).slice(0, 400)); }
console.log('FAILS', fails);
await L.browser.close();
