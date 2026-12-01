// Live proof: the lab's briefing room shows the hi-vis hook with no visitor lanyard or badge hook
// drawn over it, and the vest still goes into the kit when taken. Headless.
//   node tools/playtest/lpp-no-lanyard-proof.mjs <gameId> [port] [outDir]
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../node_modules/', import.meta.url).pathname);
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port = '3405', out = 'tmp/handover/lanyard'] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.route(u => new URL(u).pathname.endsWith('/tts'), r => r.request().method() === 'POST' ? r.abort() : r.continue());
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms?.briefing_room && window.player?.body, null, { timeout: 90000 });
await page.waitForTimeout(2500);
for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
const state = await page.evaluate(() => {
  const r = window.rooms.briefing_room;
  const objs = Object.values(r.objects || {});
  const textures = objs.filter(o => o.visible !== false).map(o => o.texture?.key);
  const scen = (window.gameScenario.rooms?.briefing_room?.objects || window.roomDataCache?.briefing_room?.objects || objs.map(o => o.scenarioData).filter(Boolean)).map(o => o.id);
  const vest = objs.find(o => o.scenarioData?.id === 'kit_hivis');
  return {
    scenarioHasLanyard: scen.includes('kit_lanyard'),
    badgeHookDrawn: textures.filter(k => /qdc_badge_hook/.test(k || '')).length,
    lanyardObjects: objs.filter(o => /lanyard/i.test(o.scenarioData?.name || '')).length,
    vest: vest ? { x: Math.round(vest.x), y: Math.round(vest.y), visible: vest.visible } : null,
  };
});
await page.screenshot({ path: `${out}/briefing_full.png` });
// Take the vest: it should land in the kit.
const took = await page.evaluate(async () => {
  const vest = Object.values(window.rooms.briefing_room.objects).find(o => o.scenarioData?.id === 'kit_hivis');
  if (window.__test?.interactWith) { try { await window.__test.interactWith('kit_hivis'); } catch (e) { return 'interact error: ' + e.message; } }
  else if (window.handleObjectInteraction) window.handleObjectInteraction(vest);
  return 'ok';
});
await page.waitForTimeout(2500);
for (let i = 0; i < 2; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
const inv = await page.evaluate(() => (window.inventory?.items || []).map(i => i?.scenarioData?.id).filter(Boolean));
console.log(JSON.stringify({ gid, ...state, took, vestInKit: inv.includes('kit_hivis_vest'), lanyardInKit: inv.includes('kit_lanyard'), inv, errs }));
await browser.close();
