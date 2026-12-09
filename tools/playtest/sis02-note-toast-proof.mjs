// Live proof: reading the sis02 "NIS Notification Form" (readDisplay gameDisplay) raises ONE
// "Note Added" toast, on the first read and not again on later reads. Every gameAlert call is
// recorded with its stack, so a double call from two sites shows as two entries.
//   node tools/playtest/sis02-note-toast-proof.mjs --port 3616 --game 17509 [--out dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const a = process.argv.slice(2);
const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const port = arg('--port', '3616'), game = arg('--game'), out = arg('--out', 'tmp/sis02-note-toast');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errs = [];
page.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', String(e).slice(0, 200)); });
await page.addInitScript(() => {
  window.__alerts = [];
  // Every .notification toast element that ever enters the DOM with the note text
  window.__toastEls = [];
  const t0 = performance.now();
  new MutationObserver(ms => ms.forEach(m => {
    m.addedNodes.forEach(n => {
      if (n.nodeType === 1 && n.classList?.contains('notification') && /NIS Notification Form/.test(n.textContent)) { n.__t = performance.now(); window.__toastEls.push({ addedAt: Math.round(n.__t - t0), removedAfterMs: null, node: n }); }
    });
    m.removedNodes.forEach(n => { const e = window.__toastEls.find(x => x.node === n); if (e) e.removedAfterMs = Math.round(performance.now() - n.__t); });
  })).observe(document, { childList: true, subtree: true });
  let real;
  Object.defineProperty(window, 'gameAlert', {
    configurable: true,
    get() { return real && ((...args) => { window.__alerts.push({ text: String(args[0]), title: args[2], stack: new Error().stack.split('\n').slice(2, 6).map(s => s.trim().replace(/\(.*\/js\//, '(')) }); return real(...args); }); },
    set(v) { real = v; }
  });
});
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${game}?skip_resume=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
await page.evaluate(() => window.__test.throttleFps(20));
async function settle() {
  for (let i = 0; i < 20; i++) {
    const s = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
    if (s === 'title-screen') { await page.keyboard.press('Enter'); await page.waitForTimeout(400); continue; }
    if (s) { await page.evaluate(() => window.__test.minigame.close().catch(() => {})); await page.waitForTimeout(400); continue; }
    const d = await page.evaluate(() => window.__test.dismissBlockingUi('No').catch(() => ({ nothingToDismiss: true })));
    if (d.nothingToDismiss) return;
    await page.waitForTimeout(400);
  }
}
await settle();
const count = () => page.evaluate(() => window.__alerts.filter(x => x.title === 'Note Added').length);
const noteCount = () => page.evaluate(() => (window.gameState.notes || []).filter(n => n.title === 'NIS Notification Form').length);
async function closeX() {
  const x = page.locator('.game-display-close, .game-display-overlay .close, [class*=game-display] [class*=close]').first();
  if (await x.count()) await x.click(); else await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}
const result = [];
for (let read = 1; read <= 3; read++) {
  const r = await page.evaluate(() => window.__test.interact('nis_notification_form'));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/read${read}.png` });
  const open = await page.evaluate(() => [...document.querySelectorAll('.notification')].filter(e => /NIS Notification Form/.test(e.textContent)).length);
  result.push({ read, ok: r.ok, noteAddedCalls: await count(), notesHeld: await noteCount(), toastsVisibleWhileFormOpen: open });
  await closeX();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/read${read}-closed.png` });
  result[result.length - 1].toastsVisibleAfterClose = await page.evaluate(() => [...document.querySelectorAll('.notification')].filter(e => /NIS Notification Form/.test(e.textContent)).length);
}
console.log(JSON.stringify(result));
console.log(JSON.stringify(await page.evaluate(() => window.__alerts.filter(x => x.title === 'Note Added')), null, 1));
console.log('toastElementsCreated', JSON.stringify(await page.evaluate(() => window.__toastEls.map(({ node, ...e }) => e))));
console.log('pageErrors', errs.length);
await browser.close();
