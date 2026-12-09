// Live proof (askcue3): the second ask cue is gated on the colleague being in view (not on a closed panel), and ca06 has one.
//   mode "ca05popup": ca05 after Look up: a popup (the kiosk) is open from ~12 s; the reminder still shows over it at ~30 s.
//   mode "ca05away":  ca05 after Look up: at ~12 s the view is moved off Darren and currentPlayerRoom set to another room (ca05 has one room,
//                     so leaving is simulated on the view facts only); at ~31 s no second cue; at ~36 s the view returns and the cue fires within a second or two.
//   mode "ca06":      ca06 after Look up: Zainab asks, the player never talks to her and opens a popup; the reminder shows at ~57 s (2/3 of the 85 s done delay).
// Seed (tools/playtest/new-game.sh <mission> --set ...): episode_<id>_state={"done":[...stages before defend...]} episode_<id>_defend_complete=true
//   kit_defend_done=true kit_attack_done=true episode_<id>_defend_percent=60 kit_quiet=true. BE_SPRITE=female_office_worker_v2 when creating the game.
//   node ca0x-askcue3-proof.mjs <gameId> <port> <outDir> <ca05popup|ca05away|ca06>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, mode] = process.argv.slice(2);
const six = mode === 'ca06';
const P = six ? 'kit_ca06' : 'kit_ca05', CH = six ? 'kit_ca06_notice_choice' : 'kit_ca05_prompt_choice', WHO = six ? 'Zainab Hussain' : 'Darren Price';
const L = await launch(gid, port, out);
const T0 = Date.now(); const el = () => ((Date.now() - T0) / 1000).toFixed(1);
let fails = 0; const step = (n, ok, o = {}) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', `[t+${el()}s]`, n, JSON.stringify(o).slice(0, 500)); };
const G = () => L.page.evaluate(([p, ch]) => { const g = window.gameState?.globalVariables || {}; return { out: g[p + '_out'], there: g[p + '_there'], asked: g[p + '_asked'], done: g[p + '_done'], choice: g[ch] }; }, [P, CH]);
const mini = () => L.page.evaluate(() => window.__test.getState?.()?.activeMinigame ?? null).catch(() => null);
const nCues = () => L.page.evaluate(() => ({ cues: window.__cues.length, toasts: window.__toasts.map(x => x.a[0]) }));
try {
  await L.page.evaluate(() => {
    window.__cues = []; const f = window.askCue.fire.bind(window.askCue);
    window.askCue.fire = (id, o) => { window.__cues.push({ t: Date.now(), id, o }); return f(id, o); };
    const n = window.showNotification; window.__toasts = [];
    window.showNotification = (...a) => { window.__toasts.push({ t: Date.now(), a: a.slice(0, 2) }); return n(...a); };
  });
  step('start: out not yet set', (await G()).out !== true, await G());
  await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(2500);
  const btn = await L.page.waitForSelector('.epr-look-up', { timeout: 15000 }); await btn.click(); await sleep(800);
  await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
  let asked = false; for (let i = 0; i < 160 && !asked; i++) { await sleep(250); if ((await G()).asked === true) asked = true; }
  const tAsk = Date.now();
  step(`${WHO} asked`, asked, await G());
  await sleep(1500); await L.shot('01_first_cue');
  step('one cue so far, a toast naming her/him', (await nCues()).cues === 1 && new RegExp(`${WHO} is asking you something`).test((await nCues()).toasts[0] || ''), await nCues());
  const at = (s) => sleep(Math.max(0, s * 1000 - (Date.now() - tAsk)));
  const popup = async () => { await L.page.evaluate(() => window.__test.interact('training_kiosk')).catch(() => {}); await sleep(1500); };
  const secs = () => ((Date.now() - tAsk) / 1000).toFixed(1);
  if (mode === 'ca05popup' || mode === 'ca06') {
    await at(12); await popup();
    step('a popup is open over the ask', !!(await mini()), { mini: await mini() });
    const want = six ? 56.7 : 30;
    await at(want - 2); step(`still one cue just before ${want} s`, (await nCues()).cues === 1, { ...(await nCues()), atS: secs() });
    await at(want + 1.5);
    const c2 = await nCues();
    step(`second cue at ~${want} s, over the open popup`, c2.cues === 2 && !!(await mini()), { ...c2, atS: secs(), mini: await mini() });
    console.log('cue times since ask (s):', JSON.stringify(await L.page.evaluate((t) => window.__cues.map(c => ((c.t - t) / 1000).toFixed(1)), tAsk)));
    step('choice still unanswered', (await G()).choice === '', await G());
    await L.shot('02_second_cue_over_popup');
    if (six) { await at(88); const g = await G(); step('done set at ~85 s (the window the reminder is 2/3 of)', g.done === true, { ...g, atS: secs() }); }
  } else if (mode === 'ca05away') {
    await at(12);
    await L.page.evaluate(() => { const c = window.game?.scene?.scenes?.find(s => s.cameras?.main && s.sys.isActive())?.cameras.main || window.player.scene.cameras.main;
      window.__cam = c; c.stopFollow(); window.__scroll = [c.scrollX, c.scrollY]; c.setScroll(20000, 20000); window.__room = window.currentPlayerRoom; window.currentPlayerRoom = 'elsewhere_room'; });
    await sleep(600);
    const facts = await L.page.evaluate(() => window.npcWorldBubbles.viewFacts('kit_darren_price'));
    step('view facts say Darren is out of view', facts.onCamera === false && facts.npcRoom !== facts.playerRoom, facts);
    await L.shot('02_away');
    await at(31.5);
    const c = await nCues();
    step('no second cue at 31 s while away', c.cues === 1 && (await G()).choice === '', { ...c, atS: secs() });
    await at(36);
    await L.page.evaluate(() => { const c = window.__cam; c.setScroll(...window.__scroll); c.startFollow(window.player, true); window.currentPlayerRoom = window.__room; });
    const tBack = Date.now();
    let fired = false; for (let i = 0; i < 12 && !fired; i++) { await sleep(500); if ((await nCues()).cues === 2) fired = true; }
    step('back in view (window still open): the reminder fires', fired && (await G()).choice === '', { ...(await nCues()), afterS: ((Date.now() - tBack) / 1000).toFixed(1), atS: secs() });
    await L.shot('03_back');
    await at(47); step('lapsed to silent at ~45 s', (await G()).choice === 'silent', await G());
  }
  L.save('result.json', { fails, mode, errs: L.errs });
} catch (e) { fails++; console.log('ERROR', String(e).slice(0, 500)); await L.shot('99_error').catch(() => {}); }
console.log('FAILS', fails, 'pageerrors', L.errs.length, L.errs.slice(0, 3));
await L.browser.close();
process.exit(fails ? 1 : 0);
