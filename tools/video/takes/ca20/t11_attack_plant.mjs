// t11_attack_plant: the attacker half, room part then console part. Fresh game, no --set flags:
//   tools/video/takes/run-take.sh ca20 t11_attack_plant "" "--hide-hud --zoom-step 1"
// Setup (before recording): kiosk -> "Plant the box" -> Zainab's chat -> into the café. Recording starts in the café with the box not yet hidden.
// Marks: plant-box (screen position of the plant; cx = fraction of 1920 for the window clamp), box-hidden (script: 1.5 to 3.0 s into attack_room), console-open, scan-shown,
//   row-shown (pre-chosen "BeanBarrow Guest" + "Accept page", no click), frame:console, page-pick (the "Sign-in page" click), preview-box, frame:signin, clone-start, console-box, end.
// Keep out: HUD (--hide-hud), NPC bubbles (hidden), the "More below" cue (hidden), the preview's address bar, "exercise" (asserted below).
import { sleep, prepare } from './_ca20.mjs';
import { frameCafe, toCafe, hides, screenOfObject, hideBox, openConsole, cloneSteps } from './_attack.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await toCafe(page, bridge, () => {}); await frameCafe(page); await hides(page); }

export async function run(page, bridge, mark, { narrowed = false } = {}) {
  if (!narrowed) {
    mark('plant-box', await screenOfObject(page, 'cafe', 'cafe_window_plant'));
    mark('frame:room'); await sleep(1500);
    await hideBox(page, bridge, mark);                  // box-hidden
    mark('frame:room-hidden');
  }
  await openConsole(page, bridge, mark);                // console-open
  await cloneSteps(page, mark, { narrowed });           // scan-shown ... clone-start
  await sleep(1800);
  const bad = await page.evaluate(() => /exercise|break escape/i.test(document.body.innerText) ? document.body.innerText.match(/exercise|break escape/i)[0] : null);
  mark('keepout-proof', { forbiddenWord: bad });
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: false });
