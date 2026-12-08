// CA engine 4 live proof: ca14 defend drill and privacy panel write fixed-name globals. Fresh game only.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-eng-be-4-proof.mjs <ca14 gameId> <port> <outDir>
import { start, seedStage, openKiosk, shot, clickText } from './ca-r5-l1c-lib.mjs';
import { ev } from './m01-ol-lib.mjs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const log = (...a) => console.log(...a);
const e = await seedStage(h, 'defend');
const P = `episode_${e.id}_defend_`;
const globals = () => ev(h, (P) => Object.fromEntries(Object.entries(window.gameState.globalVariables).filter(([k]) => k.startsWith(P) && /drill|privacy/.test(k))), P);
const text = () => ev(h, () => document.body.innerText.replace(/\s+/g, ' ').slice(0, 900));
const scene = () => ev(h, () => window.MinigameFramework.currentMinigame?._sceneType);
const launch = async () => { await clickText(h, /^(?!.*Back).*(Open|Begin|Sort|Settings|privacy)/i); await h.t(900); };
log('episode', e.id, 'before', JSON.stringify(await globals()));
await openKiosk(h);
await h.t(800);
await shot(h, out, '4_01_launch');
log('launch text', (await text()).slice(0, 300));
await launch();
log('scene', await scene());
if ((await scene()) === 'sort-drill') {
  await clickText(h, /^\s*Start\s*$/); await h.t(700);
  const bins = await h.page.$$('.sd-bin-btn');
  if (bins.length) { await bins[0].click(); await h.t(600); }
  await h.page.click('.se-overlay-close'); await h.t(600);
  const leave = await h.page.$('.sd-close-leave');
  if (leave) { await leave.click(); await h.t(1200); }
  log('after part-way X scene', await scene(), 'globals', JSON.stringify(await globals()));
  await shot(h, out, '4_02_after_partway_close');
  await openKiosk(h); await h.t(800);
  await launch();
  await clickText(h, /^\s*Start\s*$/); await h.t(700);
  for (let i = 0; i < 40; i++) {
    if (await h.page.$('.sd-finish')) break;
    if (await clickText(h, /^\s*(Next card|See where they went)\s*$/i)) { await h.t(400); continue; }
    const b = await h.page.$$('.sd-bin-btn');
    if (b.length && await b[0].isVisible().catch(() => false)) { await b[0].click().catch(() => {}); await h.t(600); } else break;
  }
  await shot(h, out, '4_03_drill_summary');
  log('summary text', (await text()).slice(0, 300));
  const fin = await h.page.$('.sd-finish');
  if (fin) { await fin.click(); await h.t(1200); }
  log('after finish scene', await scene(), 'globals', JSON.stringify(await globals()));
}
await shot(h, out, '4_04_after_drill');
log('text', (await text()).slice(0, 300));
await launch();
log('scene', await scene());
if ((await scene()) === 'privacy-panel') {
  await shot(h, out, '4_05_privacy');
  const first = await h.page.$('.pp-setting button, .pp-setting input');
  if (first) { await first.click(); await h.t(500); }
  await h.page.click('.pp-done'); await h.t(1200);
  log('after privacy done scene', await scene(), 'globals', JSON.stringify(await globals()));
  await shot(h, out, '4_06_after_privacy');
}
log('errs', h.errs.slice(0, 4));
await h.browser.close();
