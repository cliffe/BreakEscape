// ca06 re-gate proof, step 3: step-away panel, Look up, the notice objective on screen, then the debrief (concept panel absent).
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca06-regate/tools/playtest/ca0_proofs/_pl.mjs';
import { prepare, openKiosk, buttons } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca06-regate/tools/video/takes/ca06/_ca06.mjs';
import { waitSel, pressSel } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca06-regate/tools/video/takes/_stepaway.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, +port, out);
const page = L.page;
const bridge = {
  getState: () => page.evaluate(() => window.__test.getState()),
  dismissBlockingUi: (l) => page.evaluate((x) => window.__test.dismissBlockingUi(x), l),
  interact: (id, o) => page.evaluate(([i, p]) => window.__test.interact(i, p), [id, o]),
  minigame: { close: () => page.evaluate(() => window.__test.minigame.close()) },
};
const log = (k, v) => console.log(k, typeof v === 'string' ? v : JSON.stringify(v));
const body = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
const mark = () => {};
await prepare(page, bridge); await sleep(400);
await openKiosk(page, bridge, mark); await sleep(1500);
log('LOOKUP', await waitSel(page, '.epr-look-up', 20000));
await L.shot('30_stepaway_panel');
log('PANEL', (await body()).slice(0, 900));
await pressSel(page, '.epr-look-up'); await sleep(1500);
await L.shot('31_after_lookup');
let g = ((await bridge.getState()).globals) || {};
log('G1', { out: g.kit_ca06_out, there: g.kit_ca06_there, caught: g.kit_key_caught });
const t0 = Date.now(); let seenObj = false;
while (Date.now() - t0 < 60000) {
  const b = await body();
  if (!seenObj && /Read the parking notice on the west wall of the training room/.test(b)) { seenObj = true; log('OBJ', b.slice(0, 300)); await L.shot('32_objective'); }
  if (/parking permit needs renewing|Is that new/.test(b)) { log('BARK', b.slice(0, 500)); await L.shot('33_bark'); break; }
  await sleep(500);
}
log('OBJ_SEEN', seenObj);
log('HUD', (await body()).slice(0, 400));
await sleep(6000);
await L.shot('34_beat');
log('BEAT', (await body()).slice(0, 700));
await L.browser.close();
