// t08_dispatch_desk (r6, 28 Nov): the attacker seat at the shared dispatch PC. Entry state (kiosk through the episode state global, only the Brief done): the launch must read
// "Lunchtime at the dispatch desk" with "Open the dispatch PC".
//   tools/video/takes/run-take.sh ca17_acceptable_use_defend t08_dispatch_desk '--set episode_e17_acceptable_use_defend_state={"done":["brief"]} --set kit_quiet=true' "--hide-hud --zoom-step 1"
// Body: hold the play panel 3.0 s (spare footage); press "Open the dispatch PC" (`pc-open` when the desk is up). Shot clock t=0 is pc-open + 0.3 s. The cursor is parked at (40,40) until t=2.6;
// it moves 0.4 s to "Customers_all" and CLICKS at t=3.0; the look line is held 2.8 s (to 5.8); it moves 0.5 s to "Send this one" (5.8 to 6.3) and rests 0.5 s (to 6.8, the hover fill shows);
// `mousedown` at 6.8, held 0.2 s, `mouseup` at 7.0 = the cut. The Ridgeline Shield is never clicked. The tracker ("Ways in found") is hidden by CSS. In-page, just before mouse.up(), assert that
// no `.shd-summary` exists. Then the take keeps recording 1.5 s for the frame check only; "See what happened" is never pressed. Marks: kiosk-open, play-panel, pc-open, boxes, move:customers,
// look:customers, move:send, send-hover, send-down, send-up, summary-up, end.
import { sleep, prepare, openKiosk, pressButton, buttons, waitVisible, addCss, textShowing, checkSprite } from './_ca17.mjs';

export const HIDE = `.shd-tracker { display: none !important; }`;
export async function setup(page, bridge) {
  await prepare(page, bridge);
  await openKiosk(page, bridge, () => {});
  if (!(await textShowing(page, /Lunchtime at the dispatch desk/))) throw new Error('entry state wrong: launch heading is not "Lunchtime at the dispatch desk"; buttons: ' + JSON.stringify(await buttons(page)));
  if (!(await buttons(page)).some(b => /^Open the dispatch PC/.test(b))) throw new Error('no "Open the dispatch PC"');
  await addCss(page, HIDE);
  await sleep(500);
}
const box = (page, sel, re) => page.evaluate(([s, src]) => {
  const r = src ? new RegExp(src) : null;
  const e = [...document.querySelectorAll(s)].find(x => x.offsetParent && (!r || r.test(x.innerText || '')));
  if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
}, [sel, re && re.source]);
export default async (page, bridge, mark) => {
  await checkSprite(page, mark, { strict: false });
  mark('kiosk-open', { buttons: await buttons(page) });
  mark('play-panel'); await sleep(3000);
  await pressButton(page, /^Open the dispatch PC/);
  await waitVisible(page, '.shd-item');
  await page.mouse.move(40, 40);
  mark('pc-open');
  const t0 = Date.now() + 300;
  const at = async (ms) => { const w = t0 + ms - Date.now(); if (w > 0) await sleep(w); };
  await at(0);
  const pc = {
    bezel: await box(page, '.pc-monitor-bezel, .pc-monitor, [class*=pc-monitor]'),
    panel: await box(page, '.shd-panel'),
    customers: await box(page, '.shd-item', /Customers_all/),
    send: null,
    shield: await box(page, '.shd-item', /Ridgeline/),
    trackerDisplay: await page.evaluate(() => { const t = document.querySelector('.shd-tracker'); return t && getComputedStyle(t).display; }),
    intro: await page.evaluate(() => (document.querySelector('.shd-line') || {}).innerText)
  };
  mark('t0', pc);
  if (!pc.customers) throw new Error('no Customers_all item');
  if (pc.trackerDisplay !== 'none') throw new Error('tracker not hidden');
  if (await page.evaluate(() => !!document.querySelector('.shd-summary'))) throw new Error('summary already up');
  await at(2600);
  mark('move:customers');
  const N1 = 6; // 6 steps x 40 ms: the 8 x 50 ms loop ran to t=3.1 on its own (28 Nov), so the click came late whatever `at` said
  for (let i = 1; i <= N1; i++) { await page.mouse.move(40 + (pc.customers.cx - 40) * i / N1, 40 + (pc.customers.cy - 40) * i / N1); if (i < N1) await sleep(40); }
  await at(2900); // the click reaches the picture ~60 ms later (28 Nov), so the line shows at about t=3.0
  await page.mouse.click(pc.customers.cx, pc.customers.cy);
  mark('click:customers', { sinceT0: Date.now() - t0 });
  await waitVisible(page, '.shd-line', /Every customer/);
  mark('look:customers', { text: await page.evaluate(() => (document.querySelector('.shd-line') || {}).innerText) });
  pc.send = await box(page, '.shd-send');
  mark('send-box', pc.send); mark('panel-box', await box(page, '.shd-panel')); mark('frame:look');
  if (!pc.send) throw new Error('no Send button after the look');
  await at(5800);
  mark('move:send');
  const N2 = 10, cx0 = pc.customers.cx, cy0 = pc.customers.cy;
  for (let i = 1; i <= N2; i++) { await page.mouse.move(cx0 + (pc.send.cx - cx0) * i / N2, cy0 + (pc.send.cy - cy0) * i / N2); if (i < N2) await sleep(50); }
  mark('send-hover', { sinceT0: Date.now() - t0 });
  await at(6800);
  await page.mouse.down();
  mark('send-down', { sinceT0: Date.now() - t0 });
  await sleep(200);
  const preSummary = await page.evaluate(() => !!document.querySelector('.shd-summary'));
  if (preSummary) throw new Error('summary up before mouseup');
  mark('pre-up-no-summary', { ok: !preSummary });
  await page.mouse.up();
  mark('send-up', { sinceT0: Date.now() - t0 });
  await page.waitForSelector('.shd-summary', { timeout: 3000 }).then(() => mark('summary-up'), () => mark('summary-up-missing'));
  await sleep(1500);
  mark('end');
};
