// Live proof for CA R5 E2c: sticky rows. Usage: node ca-r5-l1c-e2c-proof.mjs <sandbox|debrief|guess> <gameId> <port> <outDir>
// sandbox: ca19 fresh game, the Choices sandbox result Next button. debrief: ca01 defend, the debrief Finish row.
// guess: ca09 fresh game, the password guesser controls. Each at 1400x1000, 390x844 and a short 1000x500 viewport.
import { start, seedStage, openKiosk, shot, rectOf, clickText, ev, wg } from './ca-r5-l1c-lib.mjs';
const [mode, gid, port, out] = process.argv.slice(2);
const VIEWS = [['1400x1000', { width: 1400, height: 1000 }], ['390x844', { width: 390, height: 844 }], ['1000x500', { width: 1000, height: 500 }], ['800x320', { width: 800, height: 320 }], ['390x360', { width: 390, height: 360 }]];
const h = await start(gid, port, VIEWS[0][1]);
const ep = await seedStage(h, mode === 'sandbox' ? 'mistake' : mode === 'debrief' ? 'debrief' : 'guess',
  mode === 'guess' ? {} : {});
console.log(mode, ep.id);
await openKiosk(h);
let result = {};
if (mode === 'sandbox') {
  await clickText(h, /Make the choices/);
  await h.t(800);
  // pick the first option, press Check, so the result block with Next shows
  await h.page.evaluate(() => document.querySelector('.epr-sbx-radio')?.click());
  await h.t(300);
  await clickText(h, /Check|Next choice/, '.epr-sbx-confirm');
  await h.t(600);
  for (const [name, vp] of VIEWS) {
    await h.page.setViewportSize(vp); await h.t(700);
    result[name] = await rectOf(h, '.epr-sbx-confirm');
    result[name].scrollTop = await ev(h, () => document.querySelector('.epr-sbx-root')?.scrollTop);
    result[name].heading = await rectOf(h, '.epr-sbx-heading');
    await shot(h, out, `e2c_sandbox_${name}`);
  }
} else if (mode === 'debrief') {
  for (const [name, vp] of VIEWS) {
    await h.page.setViewportSize(vp); await h.t(700);
    result[name] = await rectOf(h, '.aw-finish');
    result[name].row = await rectOf(h, '.aw-finish-row');
    await shot(h, out, `e2c_debrief_${name}`);
  }
} else {
  await clickText(h, /Open the guesser/);
  await h.t(800);
  for (const [name, vp] of VIEWS) {
    await h.page.setViewportSize(vp); await h.t(700);
    result[name] = await rectOf(h, '.epr-gs-controls');
    await shot(h, out, `e2c_guess_${name}`);
  }
}
console.log(JSON.stringify(result, null, 1));
console.log('errs', h.errs.slice(0, 3));
await h.browser.close();
