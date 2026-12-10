// Live proof (CA0 stepaway): the held-ask-aware backstop on ca05_signin_pages (heldAskAware).
//   mode "ask":      hold the kiosk open past 145 s from out: done stays false (the backstop no longer cuts the held ask), then close
//                    the minigame and Darren asks; the beat then ends after the ask.
//   mode "fallback": hold the kiosk open for good: done is still false at 160 s, and the 300 s fallback (kit_ca05_t_done_late) sets it.
// Entry state is seeded (skips the attack and defend rounds):
//   tools/playtest/new-game.sh ca05_signin_pages --set episode_e5_signin_pages_state={"done":["brief","osint","build","write","flip","defend"]}
//   --set episode_e5_signin_pages_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e5_signin_pages_defend_percent=60 --set kit_quiet=true
//   node ca05-held-ask-aware-proof.mjs <gameId> <port> <outDir> <ask|fallback>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, mode] = process.argv.slice(2);
const L = await launch(gid, port, out);
const G = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables || {}; return { out: g.kit_ca05_out, there: g.kit_ca05_there, asked: g.kit_ca05_asked, done: g.kit_ca05_done, choice: g.kit_ca05_prompt_choice }; });
const mini = () => L.page.evaluate(() => window.__test.getState?.()?.activeMinigame ?? null).catch(() => null);
const T0 = Date.now(); const el = () => Math.round((Date.now() - T0) / 1000);
let fails = 0; const step = (n, ok, o = {}) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', `[t+${el()}s]`, n, JSON.stringify(o).slice(0, 400)); };
const holdTo = async (tLook, secs) => {
  const ms = secs * 1000 - (Date.now() - tLook);
  for (let waited = 0; waited < ms; waited += 20000) {
    await sleep(Math.min(20000, ms - waited));
    console.log(`  [t+${el()}s] since out ${Math.round((Date.now() - tLook) / 1000)}s`, JSON.stringify(await G()), 'mini', await mini());
  }
};
try {
  step('start: out not yet set', (await G()).out !== true, await G());
  await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(2500);
  await L.shot('01_kiosk_step_away_card');
  const btn = await L.page.waitForSelector('.epr-look-up', { timeout: 15000 });
  await btn.click(); const tLook = Date.now();
  // The kiosk closes on Look up. Open it again at once so a minigame is open while there flips (4 s after out) and the ask would fire.
  await sleep(300);
  let reopened = false;
  for (let i = 0; i < 6 && !reopened; i++) {
    await L.page.evaluate(() => window.__test.interact('training_kiosk')).catch(() => {}); await sleep(900);
    reopened = !!(await mini());
  }
  step('kiosk reopened (minigame open) after Look up', reopened, { mini: await mini(), g: await G() });
  await sleep(8000);
  const g1 = await G();
  step('out and there true, ask not yet delivered while the minigame is open', g1.out === true && g1.there === true && g1.asked !== true && g1.done !== true, g1);
  await L.shot('02_minigame_open_ask_held');
  await holdTo(tLook, 160);
  const g2 = await G();
  step('after >145 s with the minigame open: done false, asked false', (Date.now() - tLook) > 146000 && g2.done !== true && g2.asked !== true, { sinceOutS: Math.round((Date.now() - tLook) / 1000), ...g2 });
  await L.shot('03_after_145s_still_held');
  if (mode === 'fallback') {
    await holdTo(tLook, 296);
    const g3 = await G();
    step('at ~296 s the fallback has not fired yet', g3.done !== true, g3);
    let done = false;
    for (let i = 0; i < 30 && !done; i++) { await sleep(1000); if ((await G()).done === true) done = true; }
    const g4 = await G();
    step('300 s fallback sets done with the minigame still open and no ask', done && g4.asked !== true && !!(await mini()), { sinceOutS: Math.round((Date.now() - tLook) / 1000), mini: await mini(), ...g4 });
    await sleep(2500); await L.shot('04_fallback_done');
  } else {
    await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    const tClose = Date.now();
    let asked = false;
    for (let i = 0; i < 80 && !asked; i++) { await sleep(500); if ((await G()).asked === true) asked = true; }
    const g3 = await G();
    step('minigame closed: Darren asks (kit_ca05_asked true)', asked, { afterCloseS: ((Date.now() - tClose) / 1000).toFixed(1), ...g3 });
    step('ask delivered before done', g3.done !== true, g3);
    await sleep(1500); await L.shot('04_darren_asks');
    const bubble = await L.page.evaluate(() => { const w = window.npcWorldBubbles; const s = w?.says?.get?.('kit_darren_price'); return s ? (s.pages || [])[s.page] : null; }).catch(() => null);
    console.log('Darren bubble text:', bubble);
    let done = false;
    for (let i = 0; i < 200 && !done; i++) { await sleep(1000); if ((await G()).done === true) done = true; }
    const g4 = await G();
    step('beat ends after the ask (kit_ca05_done true)', done, g4);
    await sleep(2500); await L.shot('05_after_done');
  }
  L.save('result.json', { fails, mode, log: L.log.slice(-40), errs: L.errs });
} catch (e) {
  fails++; console.log('ERROR', String(e).slice(0, 400)); await L.shot('99_error').catch(() => {});
}
console.log('fails', fails, 'pageerrors', L.errs.length, L.errs.slice(0, 3));
await L.browser.close();
process.exit(fails ? 1 : 0);
