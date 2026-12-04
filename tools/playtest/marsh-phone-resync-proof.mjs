// Live proof (m06-tail m2): person-chat path. In test_social_deduction_a, pick up Marsh's phone, talk to Marsh,
// close and reopen (and reload): has_marsh_phone stays true and "[Give Marsh her phone]" is offered.
//   node tools/playtest/marsh-phone-resync-proof.mjs <gameId> <port> <outdir>
// Drive only a game made with: tools/playtest/new-game.sh test_social_deduction_a --set se_intel_a_marsh_pass=true --unlock a_cloakroom
// (the phone hangs in a_cloakroom, which is key-locked; the key hunt is not what this proves)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [gid, port, outdir] = process.argv.slice(2);
fs.mkdirSync(outdir, { recursive: true });
const url = `http://127.0.0.1:${port}/break_escape/games/${gid}`;
let bad = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) bad++; };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
page.on('pageerror', e => console.log('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
async function ready() {
  for (let i = 0; i < 60; i++) {
    if (await page.evaluate(() => !!window.game?.sys?.game?.loop && !!window.__test).catch(() => false)) break;
    const dr = await page.evaluate(() => window.__test?.dismissBlockingUi?.('Resume')).catch(() => null);
    if (dr?.reason === 'blocking-ui-has-no-buttons' || dr?.stillBlocked) await page.keyboard.press('Space');
    const pick = await page.$('[data-character="female_office_worker_v2"], [data-key="female_office_worker_v2"], [data-sprite="female_office_worker_v2"]');
    if (pick) { await pick.click().catch(() => {}); const go = await page.$('button:has-text("Start"), button:has-text("Confirm"), button:has-text("Play")'); if (go) await go.click().catch(() => {}); }
    await page.waitForTimeout(1000);
  }
  await page.waitForFunction(() => !!window.game?.sys?.game?.loop && !!window.__test, null, { timeout: 240000 });
  await page.evaluate(() => window.__test.throttleFps(20));
  await page.waitForTimeout(1500);
}

const snap = () => page.evaluate(() => {
  const mg = window.MinigameFramework.currentMinigame;
  const e = mg?.conversation?.engine || mg?.engine;
  const vs = e?.story?.variablesState;
  return { mg: mg?.constructor?.name || null,
    story: vs?.has_marsh_phone, gameState: window.gameState?.globalVariables?.has_marsh_phone,
    choices: (e?.story?.currentChoices || []).map(c => c.text),
    ui: Array.from(document.querySelectorAll('button')).map(b => b.textContent.trim()).filter(Boolean) };
});
const closeChat = async () => { await page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await page.waitForTimeout(1500); };
const chatOpen = () => page.evaluate(() => window.MinigameFramework?.currentMinigame?.constructor?.name === 'PersonChatMinigame').catch(() => false);
// Open Marsh's chat and wait for it (a slow machine, or the Mission Brief that returns after a reload, can swallow the first try).
const talk = async () => { let r = null; for (let t = 0; t < 4; t++) {
  await dismissBrief(); r = await act(() => window.__test.interact('ded_a_marsh'));
  for (let i = 0; i < 15 && !(await chatOpen()); i++) await page.waitForTimeout(1000);
  if (await chatOpen()) break; }
  await page.waitForTimeout(2500); return r; };
// Run a bridge call; if a late overlay or the intro chat blocks it, clear that and retry.
const act = async (fn, arg) => { let r = null; for (let i = 0; i < 6; i++) {
  r = await page.evaluate(fn, arg);
  if (r?.ok !== false || !/minigame-active|blocking-ui/.test(r.reason || '')) return r;
  await dismissBrief(); } return r; };
const offered = s => /Give Marsh her phone/.test(JSON.stringify(s.choices) + JSON.stringify(s.ui));
// Clear what a player meets on opening the game, in the order it appears. Found by probing: the session-resume
// overlay (Resume just hides it), then HaX's intro phone chat (timedConversation on game_loaded, once per game,
// skipIfGlobal a_briefed) opens over the title screen; choosing "Nothing for now." ends it and the Mission Brief
// (NotesMinigame, a Continue button) opens. After a reload only the Mission Brief returns. Calm = clear 3 times running.
const overlayUp = () => page.evaluate(() => (document.getElementById('session-resume-overlay')?.style.display || 'none') !== 'none').catch(() => false);
const dismissBrief = async () => { let calm = 0; for (let i = 0; i < 40 && calm < 3; i++) {
  if (await overlayUp()) { calm = 0; await page.evaluate(() => document.getElementById('session-resume-btn')?.click()); await page.waitForTimeout(1500); continue; }
  const m = await page.evaluate(() => window.MinigameFramework?.currentMinigame?.constructor?.name).catch(() => null);
  if (!m) { calm++; await page.waitForTimeout(1500); continue; }
  calm = 0;
  if (m === 'TitleScreenMinigame') await page.keyboard.press('Space');
  else if (m === 'PhoneChatMinigame') {
    const r = await page.evaluate(() => window.__test.minigame.chooseMatching(/Nothing for now/i)).catch(() => null);
    if (!r?.ok) await page.evaluate(() => window.__test.minigame.close()).catch(() => {});
  } else if (m === 'NotesMinigame') {
    const done = await page.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find(x => /^continue$/i.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); return !!b; });
    if (!done) await page.evaluate(() => window.__test.minigame.close()).catch(() => {});
  } else await page.evaluate(() => window.__test.minigame.close()).catch(() => {});
  await page.waitForTimeout(1500); } };

await page.goto(url, { waitUntil: 'domcontentloaded' });
await ready();
// Scenario guard: refuse to mutate a game that is not a test_social_deduction_a game (the brief text is the marker).
const scenarioBrief = await page.evaluate(() => window.gameScenario?.scenario_brief || '');
if (!scenarioBrief.includes('Ashcombe Society')) {
  console.log('REFUSED: game ' + gid + ' is not a test_social_deduction_a game (scenario_brief does not match); make one with new-game.sh');
  await browser.close();
  process.exit(2);
}
await dismissBrief();
console.log('room', JSON.stringify(await page.evaluate(() => window.__test.getState?.()?.player?.room ?? null)));
await dismissBrief();
console.log('to door', JSON.stringify(await act(() => window.__test.moveToNear('door:a_hall->a_cloakroom'))).slice(0, 160));
for (let i = 0; i < 3; i++) {
  const er = await act(() => window.__test.enterRoom('a_cloakroom'));
  console.log('enter', i, JSON.stringify(er).slice(0, 700));
  if (er?.ok) break;
  await dismissBrief();
}
console.log('mv', JSON.stringify(await act(() => window.__test.moveToNear('a_marsh_phone'))).slice(0, 200));
const pk = await act(() => window.__test.interact('a_marsh_phone'));
console.log('pickup', JSON.stringify(pk).slice(0, 300));
await page.waitForTimeout(2000);
let g = await page.evaluate(() => window.gameState.globalVariables.has_marsh_phone);
check(g === true, 'picking up the phone set has_marsh_phone (gameState)');
await dismissBrief();
console.log('back', JSON.stringify(await act(() => window.__test.enterRoom('a_hall'))).slice(0, 400));
console.log('talk', JSON.stringify(await talk()).slice(0, 200));
let s = await snap(); console.log('1 first open', JSON.stringify(s));
check(s.mg === 'PersonChatMinigame', 'Marsh opened in person-chat');
check(s.story === true && s.gameState === true, 'first open: story and gameState has_marsh_phone true');
await page.screenshot({ path: `${outdir}/1-first-open.png` });
// ask the favour so marsh_asked is set, the precondition for "[Give Marsh her phone]"
let ask = null;
for (let i = 0; i < 12; i++) {   // the choices only show once the greeting has finished typing
  ask = await page.evaluate(() => window.__test.minigame.chooseMatching(/Do you need anything/i));
  if (ask?.ok) break;
  await page.waitForTimeout(2000);
}
console.log('ask', JSON.stringify(ask).slice(0, 200));
await page.waitForTimeout(3000);
s = await snap(); console.log('2 after ask', JSON.stringify(s));
await page.screenshot({ path: `${outdir}/2-after-ask.png` });
// a few continue clicks until the hub is back
for (let i = 0; i < 8 && !offered(s); i++) {
  const c = await page.evaluate(() => window.__test.minigame.chooseIndex(1)).catch(() => null);
  await page.waitForTimeout(1500); s = await snap();
}
console.log('2b', JSON.stringify(s));
check(offered(s), '[Give Marsh her phone] is offered after the ask');
await closeChat();
// reopen (cached engine, observer attached)
for (const n of [3, 4]) {
  console.log('talk', JSON.stringify(await talk()).slice(0, 120));
  s = await snap(); console.log(`${n} reopen`, JSON.stringify(s));
  check(s.story === true && s.gameState === true, `reopen ${n - 2}: story and gameState has_marsh_phone stay true`);
  check(offered(s), `reopen ${n - 2}: [Give Marsh her phone] is offered`);
  await page.screenshot({ path: `${outdir}/${n}-reopen.png` });
  await closeChat();
}
// a held-item resync trigger: nothing to flip; check after a sync too
await page.waitForTimeout(4000);
await page.evaluate(() => window.stateSync?.sync?.());
await page.waitForTimeout(3000);
// reload
await page.reload({ waitUntil: 'domcontentloaded' });
await ready();
await dismissBrief();
console.log('gs after reload', JSON.stringify(await page.evaluate(() => window.gameState.globalVariables.has_marsh_phone)));
console.log('talk', JSON.stringify(await talk()).slice(0, 120));
s = await snap(); console.log('5 after reload', JSON.stringify(s));
check(s.story === true && s.gameState === true, 'after reload: story and gameState has_marsh_phone true');
check(offered(s), 'after reload: [Give Marsh her phone] is offered');
await page.screenshot({ path: `${outdir}/5-after-reload.png` });
await closeChat();
console.log(bad ? `FAILED ${bad}` : 'ALL OK');
await browser.close();
process.exit(bad ? 1 : 0);
