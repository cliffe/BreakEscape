// Live proof driver: node drive.mjs <game_url> <tag> [ca15|other]. Sticky Continue footer on the kiosk "Where it led" screen.
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/')('playwright');
const ROOT = new URL('../../../../../', import.meta.url).pathname;
const { sleep, prepare, openKiosk, pressButton, pressEl, buttons } = await import(ROOT + 'tools/video/takes/ca15/_ca15.mjs');
const [url, tag, mode = 'ca15'] = process.argv.slice(2);
const OUT = new URL('./proof/', import.meta.url).pathname;
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
page.on('pageerror', e => console.log('E:', String(e).slice(0, 200)));
const bridge = {
  getState: () => page.evaluate(() => window.__test.getState()),
  dismissBlockingUi: (l) => page.evaluate((l) => window.__test.dismissBlockingUi(l), l),
  minigame: { close: () => page.evaluate(() => window.__test.minigame.close()) },
  interact: (id, o) => page.evaluate(([id, o]) => window.__test.interact(id, o), [id, o]),
};
const metrics = async (label) => page.evaluate((label) => {
  const body = document.querySelector('.epr-body'); const row = document.querySelector('.aw-continue-row');
  const cards = [...document.querySelectorAll('.aw-montage-beat, .aw-montage-beats > *')]; const last = cards[cards.length - 1];
  const br = body?.getBoundingClientRect(), rr = row?.getBoundingClientRect(), lr = last?.getBoundingClientRect();
  return { label, vw: innerWidth, vh: innerHeight, bodyScroll: body && [body.scrollTop, body.scrollHeight, body.clientHeight], bodyBottom: br?.bottom, rowTop: rr?.top, rowBottom: rr?.bottom, lastCardBottom: lr?.bottom, lastCardClear: lr && rr ? lr.bottom <= rr.top + 0.5 : null, rowRadius: row && getComputedStyle(row).borderRadius, rowPos: row && getComputedStyle(row).position };
}, label);
const shot = async (name) => { await page.screenshot({ path: OUT + `${tag}_${name}.png` }); };
const sizes = [[1920, 1080, 'wide'], [360, 740, 'narrow']];
const scrollShots = async (stage) => {
  for (const [w, h, n] of sizes) {
    await page.setViewportSize({ width: w, height: h }); await sleep(700);
    await page.evaluate(() => { const e = document.querySelector('.epr-body'); if (e) e.scrollTop = 0; }); await sleep(300);
    console.log(JSON.stringify(await metrics(`${stage}_${n}_top`))); await shot(`${stage}_${n}_top`);
    await page.evaluate(() => { const e = document.querySelector('.epr-body'); if (e) e.scrollTop = e.scrollHeight; }); await sleep(300);
    console.log(JSON.stringify(await metrics(`${stage}_${n}_bottom`))); await shot(`${stage}_${n}_bottom`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 }); await sleep(500);
};
await page.goto(url + '?skip_resume=1', { waitUntil: 'domcontentloaded', timeout: 300000 });
await page.waitForFunction(() => !!window.__test, null, { timeout: 120000 });
await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 60000 })).catch(() => {});
await page.evaluate(() => window.__test.throttleFps && window.__test.throttleFps(20));
await prepare(page, bridge);
await openKiosk(page, bridge);
await sleep(500);
if (mode === 'ca15') {
  await scrollShots('brief_a');
  await pressButton(page, /^Start$/); await sleep(900);
  await scrollShots('brief_b');
  await pressButton(page, /Make the choices/); await sleep(1000);
  for (const [re, n] of [[/^Send the (pack|client files) to your personal email/, 1], [/^Ask IT for an approved team channel/, 2], [/^Plug the visitor's (USB )?stick into your (work )?laptop/, 3], [/^Hold off, and ask IT/, 4]]) {
    await pressEl(page, re); await sleep(700);
    if (n < 4) { await pressButton(page, /^Next/); await sleep(900); }
  }
  await pressButton(page, /See where they led/); await sleep(1200);
  await scrollShots('worldbeat');
  await pressButton(page, /Skip this part/); await sleep(1500);
  await scrollShots('whereitled');
  await pressButton(page, /^Continue/); await sleep(1000);
  await scrollShots('after_continue');
} else {
  await scrollShots('first');
  await pressButton(page, /^Start$/); await sleep(900);
  await scrollShots('second');
}
console.log('buttons', JSON.stringify((await buttons(page)).slice(0, 8)));
await b.close();
