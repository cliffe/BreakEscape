// Live check: a game made with new-game.sh --set priya_s_visible=true shows priya_s (npcVisibility seeded).
//   node tools/playtest/set-mapping-proof.mjs --port 3002 --game 15846
import { chromium } from 'playwright';
const a = process.argv.slice(2);
const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const url = `http://127.0.0.1:${arg('--port', 3002)}/break_escape/games/${arg('--game')}`;
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || process.env.CHROMIUM || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errs = []; page.on('pageerror', e => errs.push(String(e)));
await page.goto(url);
await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
await page.waitForTimeout(4000);
const r = await page.evaluate(() => {
  const e = window.npcManager.npcs.get('priya_s');
  return { gv: window.gameState.globalVariables.priya_s_visible, registered: !!e, isVisible: e?.isVisible,
    spriteVisible: e?.sprite?.visible, hidden: window.npcManager.isHiddenByMapping('priya_s'),
    saved: window.gameState?.savedNpcVisibility ?? null };
});
console.log(JSON.stringify(r), 'pageerrors', errs.length);
await browser.close();
process.exit(r.registered && r.isVisible !== false && r.spriteVisible !== false && errs.length === 0 ? 0 : 1);
