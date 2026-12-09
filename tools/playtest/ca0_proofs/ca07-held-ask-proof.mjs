// Live proof (CA0 ca07): with the 145 s backstop gone, a held ask from Graham is delivered once the minigame closes, and the beat ends after it.
// Entry state is seeded (skips attack and defend): tools/playtest/new-game.sh ca07_voice_ceo --set episode_e7_voice_ceo_state={"done":["brief","osint","write","flip","defend"]}
//   --set episode_e7_voice_ceo_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e7_voice_ceo_defend_percent=60 --set kit_quiet=true
//   node ca07-held-ask-proof.mjs <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const G = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables || {}; return { out: g.kit_ca07_out, there: g.kit_ca07_there, asked: g.kit_ca07_asked, done: g.kit_ca07_done, choice: g.kit_ca07_call_choice, moved: g.kit_ca07_moved }; });
const mini = () => L.page.evaluate(() => window.__test.getState?.()?.activeMinigame ?? null).catch(() => null);
const T0 = Date.now(); const el = () => Math.round((Date.now() - T0) / 1000);
let fails = 0; const step = (n, ok, o = {}) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', `[t+${el()}s]`, n, JSON.stringify(o).slice(0, 400)); };
try {
  step('start: out not yet set', (await G()).out !== true, await G());
  const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(2500);
  await L.shot('01_kiosk_step_away_card');
  const btn = await L.page.waitForSelector('.epr-look-up', { timeout: 15000 });
  await btn.click(); const tLook = Date.now();
  // The kiosk closes on Look up. Open it again at once, so a minigame is open when kit_ca07_there flips (1.5 s after out) and when the ask would fire (5.5 s later).
  await sleep(300);
  let reopened = false;
  for (let i = 0; i < 6 && !reopened; i++) {
    await L.page.evaluate(() => window.__test.interact('training_kiosk')).catch(() => {}); await sleep(900);
    reopened = !!(await mini());
  }
  step('kiosk reopened (minigame open) after Look up', reopened, { mini: await mini(), g: await G() });
  await sleep(4000);
  const g1 = await G();
  step('out and there are true, ask not yet delivered while the minigame is open', g1.out === true && g1.there === true && g1.asked !== true && g1.done !== true, g1);
  await L.shot('02_minigame_open_ask_held');
  // wait past 145 s from out with the minigame still open
  const tHold = 160000 - (Date.now() - tLook);
  console.log('holding the minigame open for', Math.round(tHold / 1000), 's more');
  for (let waited = 0; waited < tHold; waited += 20000) {
    await sleep(Math.min(20000, tHold - waited));
    const g = await G(); console.log(`  [t+${el()}s] since out ${Math.round((Date.now() - tLook) / 1000)}s`, JSON.stringify(g), 'mini', await mini());
  }
  const g2 = await G();
  step('after >145 s with the minigame open: done still false, asked still false', (Date.now() - tLook) > 146000 && g2.done !== true && g2.asked !== true, { sinceOutS: Math.round((Date.now() - tLook) / 1000), ...g2 });
  await L.shot('03_after_145s_still_held');
  // close the minigame; Graham should now ask
  await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
  const tClose = Date.now();
  let asked = false;
  for (let i = 0; i < 80 && !asked; i++) { await sleep(500); if ((await G()).asked === true) asked = true; }
  const g3 = await G();
  step('minigame closed: Graham asks (kit_ca07_asked true)', asked, { afterCloseS: ((Date.now() - tClose) / 1000).toFixed(1), ...g3 });
  step('ask delivered before done (done not set at the moment of asking)', g3.done !== true, g3);
  await sleep(1500); await L.shot('04_graham_asks');
  const bubble = await L.page.evaluate(() => { const w = window.npcWorldBubbles; const s = w?.says?.get?.('kit_graham_whitfield'); return s ? (s.pages || [])[s.page] : null; }).catch(() => null);
  console.log('Graham bubble text:', bubble);
  // the beat ends after the ask: the 85 s timer from asked (or an answer) sets done
  let done = false;
  for (let i = 0; i < 130 && !done; i++) { await sleep(1000); if ((await G()).done === true) done = true; }
  const g4 = await G();
  step('beat ends after the ask (kit_ca07_done true)', done, g4);
  await sleep(2500); await L.shot('05_after_done');
  const st = await L.page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null);
  console.log('state after done:', JSON.stringify({ mini: st?.activeMinigame, blocking: st?.blockingUi?.text?.slice(0, 120) }));
  L.save('result.json', { fails, log: L.log.slice(-40), errs: L.errs });
} catch (e) {
  fails++; console.log('ERROR', String(e).slice(0, 400)); await L.shot('99_error').catch(() => {});
}
console.log('fails', fails, 'pageerrors', L.errs.length, L.errs.slice(0, 3));
await L.browser.close();
process.exit(fails ? 1 : 0);
